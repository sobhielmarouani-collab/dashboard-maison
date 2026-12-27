/*
 * Agenda commun aux quatre postes (lot A). Propre à SIGMA : aucune synchronisation avec Google Agenda (décision 105).
 * Les routes /agenda/* existantes (agenda Google de chacun) ne changent pas.
 *
 * Règles, appliquées ici côté serveur (décision 90, précisée en V3) :
 *   - Direction : voit tout ; crée, modifie et supprime tout rendez-vous.
 *   - Conducteur : voit les rendez-vous de ses chantiers et ceux où il est invité ;
 *     crée réunions, livraisons et visites sur ses chantiers ; modifie ou supprime ceux qu'il a créés.
 *   - Chef de chantier : lecture seule ; voit les rendez-vous de ses chantiers affectés et ceux où il est invité.
 *   - Secrétaire : voit le détail des rendez-vous administratifs, de ceux qu'elle a créés et de ceux où elle est invitée ;
 *     des autres, seulement les plages occupées, sans titre, ni lieu, ni chantier, ni liste des participants ;
 *     pour coordonner, elle choisit UNE personne et voit ses seules plages occupées (« Disponibilités de… »),
 *     sans savoir avec qui elle est ;
 *     crée et modifie les rendez-vous administratifs.
 *   - Un conflit horaire (deux rendez-vous qui se chevauchent pour un même participant) est signalé,
 *     jamais corrigé tout seul : rien n'est déplacé sans action humaine. Un rendez-vous en conflit n'est
 *     enregistré qu'après la confirmation explicite de la personne (confirmer_conflit), sinon il est refusé (409) sans rien écrire.
 *   - Chaque création, modification ou suppression prévient les participants (notification interne) et est tracée.
 */
import { chantiersPermis, listerComptes } from "./comptes.js";
import { peutDonner } from "./taches.js";
import { uneFois } from "./envois.js";

export class AgendaRefuse extends Error {
  constructor(message, statut = 400) {
    super(message);
    this.statut = statut;
  }
}

export const GENRES_RDV = { reunion: "Réunion", livraison: "Livraison", visite: "Visite", administratif: "Administratif" };
const MOMENT = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/;
const JOUR = /^\d{4}-\d{2}-\d{2}$/;

const texte = (v, max) => String(v ?? "").replace(/[\u0000-\u001f<>]/g, " ").replace(/\s+/g, " ").trim().slice(0, max);

async function annuaire(env, coffre) {
  const comptes = (await listerComptes(env, coffre)).filter((c) => c.actif);
  return { comptes, noms: Object.fromEntries(comptes.map((c) => [c.email, c.nom || (c.proprietaire ? "Direction" : c.email.split("@")[0])])) };
}

async function listeChantiers(coffre) {
  const l = await coffre.lirePartage("chantiers");
  try {
    const v = l ? JSON.parse(l.valeur) : [];
    return Array.isArray(v) ? v : [];
  } catch {
    return [];
  }
}

/* Chantiers de la personne : null = tous. Sans le droit « chantiers » : aucun, comme partout ailleurs dans SIGMA. */
function mesChantiers(compte) {
  if (compte.profil !== "direction" && !compte.droits?.chantiers) return new Set();
  if (compte.profil === "direction" || compte.profil === "secretaire") return null;
  if (compte.profil === "chef") return new Set(Array.isArray(compte.chantiers) ? compte.chantiers : []);
  return chantiersPermis(compte);
}

const participantsDe = (r) => {
  try {
    const l = JSON.parse(r.participants || "[]");
    return Array.isArray(l) ? l : [];
  } catch {
    return [];
  }
};

/* Niveau de lecture d'un rendez-vous pour cette personne : "detail", "occupe" ou null (invisible). */
function lecture(compte, r, chantiers) {
  const moi = compte.email;
  const invite = participantsDe(r).includes(moi) || r.auteur === moi;
  if (compte.profil === "direction") return "detail";
  if (invite) return "detail";
  if (compte.profil === "secretaire") return r.genre === "administratif" ? "detail" : "occupe";
  if (r.chantier && (chantiers === null || chantiers.has(r.chantier))) return "detail";
  return null;
}

function peutEcrire(compte, genre, chantier, chantiers) {
  if (compte.profil === "direction") return true;
  if (compte.profil === "secretaire") return genre === "administratif" && (!chantier || chantiers === null || chantiers.has(chantier));
  if (compte.profil === "conducteur") return genre !== "administratif" && !!chantier && (chantiers === null || chantiers.has(chantier));
  return false; // chef de chantier : lecture seule
}

function nettoyer(corps, comptesActifs, chantiersConnus) {
  const titre = texte(corps?.titre, 120);
  if (!titre) throw new AgendaRefuse("Titre manquant.");
  const genre = Object.hasOwn(GENRES_RDV, corps?.genre) ? corps.genre : null;
  if (!genre) throw new AgendaRefuse("Type de rendez-vous inconnu.");
  const debut = String(corps?.debut || ""), fin = String(corps?.fin || "");
  if (!MOMENT.test(debut) || !MOMENT.test(fin) || Number.isNaN(Date.parse(debut)) || Number.isNaN(Date.parse(fin))) throw new AgendaRefuse("Date ou heure invalide.");
  if (fin <= debut) throw new AgendaRefuse("La fin doit être après le début.");
  if (Date.parse(fin) - Date.parse(debut) > 14 * 3600 * 1000) throw new AgendaRefuse("Un rendez-vous dure au plus 14 heures.");
  const chantier = String(corps?.chantier || "");
  if (chantier && !chantiersConnus.has(chantier)) throw new AgendaRefuse("Chantier inconnu.");
  const emails = new Set(comptesActifs.map((c) => c.email));
  const participants = [...new Set((Array.isArray(corps?.participants) ? corps.participants : []).map((e) => String(e).trim().toLowerCase()))].slice(0, 20);
  if (participants.some((e) => !emails.has(e))) throw new AgendaRefuse("Participant inconnu ou désactivé.");
  return { titre, genre, chantier, debut, fin, lieu: texte(corps?.lieu, 120), participants };
}

const chevauche = (a, b) => a.debut < b.fin && b.debut < a.fin;

/* Conflits d'un rendez-vous avec les autres, pour des participants communs (auteur compris s'il participe). */
function conflitsDe(r, tous) {
  const p = new Set(participantsDe(r));
  return tous.filter((o) => o.id !== r.id && chevauche(r, o) && participantsDe(o).some((e) => p.has(e)));
}

export function verifierPeriode(du, au) {
  if (!JOUR.test(du || "") || !JOUR.test(au || "") || au < du) throw new AgendaRefuse("Période invalide.");
  if (Date.parse(au) - Date.parse(du) > 62 * 86400000) throw new AgendaRefuse("Période trop longue (deux mois au plus).");
}

export async function lireAgendaCommun(env, coffre, compte, du, au, dispo = "") {
  verifierPeriode(du, au);
  const [{ comptes, noms }, liste] = await Promise.all([annuaire(env, coffre), listeChantiers(coffre)]);
  const chantiers = mesChantiers(compte);
  const nomChantier = Object.fromEntries(liste.map((c) => [c.id, c.nom]));
  if (dispo && !comptes.some((c) => c.email === dispo)) dispo = "";
  const tous = await coffre.listerRendezVous(`${du}T00:00`, `${au}T23:59`);
  const rdv = [];
  for (const r of tous) {
    const niveau = lecture(compte, r, chantiers);
    if (!niveau) continue;
    const p = participantsDe(r);
    // un conflit n'est montré que pour les participants que la personne a le droit de voir
    const conflits = niveau === "detail" ? conflitsDe(r, tous).filter((o) => lecture(compte, o, chantiers)).map((o) => o.id) : [];
    if (niveau === "occupe") {
      // aucune liste de participants : seulement la plage ; « Disponibilités de… » ne montre que la personne choisie
      if (dispo) {
        if (p.includes(dispo)) rdv.push({ id: r.id, occupe: true, debut: r.debut, fin: r.fin, qui: noms[dispo] || dispo.split("@")[0] });
      } else rdv.push({ id: r.id, occupe: true, debut: r.debut, fin: r.fin });
      continue;
    }
    // un invité voit le rendez-vous, mais pas le nom d'un chantier qui ne lui est pas ouvert
    const chantier = chantiers === null || chantiers.has(r.chantier) ? r.chantier : "";
    rdv.push({
      id: r.id, titre: r.titre, genre: r.genre, genre_nom: GENRES_RDV[r.genre], chantier, chantier_nom: nomChantier[chantier] || "",
      debut: r.debut, fin: r.fin, lieu: r.lieu, participants: p, participants_noms: p.map((e) => noms[e] || e.split("@")[0]),
      auteur: r.auteur, modifiable: compte.profil === "direction" || (r.auteur === compte.email && peutEcrire(compte, r.genre, r.chantier, chantiers)), conflits,
    });
  }
  const genresPermis = Object.keys(GENRES_RDV).filter((g) => compte.profil === "direction" || (compte.profil === "secretaire" ? g === "administratif" : compte.profil === "conducteur" && g !== "administratif"));
  const peutCreer = compte.profil === "direction" || compte.profil === "secretaire" || (compte.profil === "conducteur" && (chantiers === null || chantiers.size > 0));
  return {
    rdv,
    peut_creer: peutCreer,
    genres: genresPermis.map((g) => ({ cle: g, nom: GENRES_RDV[g] })),
    chantiers: liste.filter((c) => chantiers === null || chantiers.has(c.id)).map((c) => ({ id: c.id, nom: c.nom })),
    // la liste des personnes ne sert qu'à inviter et à coordonner (décision 90) : ni profil, ni rien pour qui ne peut créer aucun rendez-vous
    personnes: !peutCreer ? [] : comptes.map((c) => ({ email: c.email, nom: noms[c.email] })),
    moi: compte.email,
  };
}

export async function agirAgendaCommun(env, coffre, compte, corps) {
  if (compte.profil === "chef") throw new AgendaRefuse("Le chef de chantier consulte l'agenda sans le modifier.", 403);
  return uneFois(coffre, compte.email, corps, AgendaRefuse, (ecrire) => appliquer(env, coffre, ecrire, compte, corps));
}

/* « coffre » lit, « ecrire » écrit. */
async function appliquer(env, coffre, ecrire, compte, corps) {
  const action = String(corps?.action || "");
  const [{ comptes, noms }, liste] = await Promise.all([annuaire(env, coffre), listeChantiers(coffre)]);
  const chantiers = mesChantiers(compte);
  const nomDe = (e) => noms[e] || e.split("@")[0];
  // le titre est un texte libre : il n'est écrit dans l'avis que si la personne a le droit d'envoyer un message au participant
  const prevenir = async (r, phrase, sauf) => {
    const titre = (e) => (peutDonner(compte, comptes.find((c) => c.email === e)?.profil) ? ` : ${r.titre}` : "");
    for (const e of r.participants) if (e !== sauf) await ecrire.creerAvis(e, `${phrase}${titre(e)}, le ${r.debut.slice(8, 10)}/${r.debut.slice(5, 7)} à ${r.debut.slice(11)}`);
  };
  const avertissement = async (r, id) => {
    const autour = await coffre.listerRendezVous(r.debut.slice(0, 10) + "T00:00", r.fin.slice(0, 10) + "T23:59");
    const c = conflitsDe({ ...r, id, participants: JSON.stringify(r.participants) }, autour);
    return c.length ? `Conflit horaire pour ${[...new Set(c.flatMap((o) => participantsDe(o).filter((e) => r.participants.includes(e))))].map(nomDe).join(", ")}. Rien n'a été déplacé.` : "";
  };
  // conflit : rien n'est écrit tant que la personne n'a pas confirmé vouloir le conserver
  const verifierConflit = async (r, id) => {
    const a = await avertissement(r, id);
    if (a && corps?.confirmer_conflit !== true) throw new AgendaRefuse(a.replace("Rien n'a été déplacé.", "Rien n'est enregistré : confirmez pour conserver ce rendez-vous malgré le conflit."), 409);
    return a;
  };

  if (action === "creer") {
    const r = nettoyer(corps, comptes, new Set(liste.map((c) => c.id)));
    if (!peutEcrire(compte, r.genre, r.chantier, chantiers)) throw new AgendaRefuse("Votre profil ne permet pas de créer ce rendez-vous.", 403);
    const conflit = await verifierConflit(r, 0);
    const id = await ecrire.creerRendezVous(r, compte.email);
    await prevenir(r, `Nouveau rendez-vous de ${nomDe(compte.email)}`, compte.email);
    await ecrire.noter(compte.email, "Rendez-vous créé", `${r.titre} (${r.debut})`);
    return { id, avertissement: conflit ? "Conservé malgré le conflit horaire, à votre demande. Rien n'a été déplacé." : "" };
  }

  const id = Number(corps?.id);
  const ancien = Number.isInteger(id) && id > 0 ? await coffre.lireRendezVous(id) : null;
  // un rendez-vous que la personne ne voit pas en détail est traité comme inexistant
  if (!ancien || lecture(compte, ancien, chantiers) !== "detail") throw new AgendaRefuse("Rendez-vous introuvable.", 404);
  if (compte.profil !== "direction" && (ancien.auteur !== compte.email || !peutEcrire(compte, ancien.genre, ancien.chantier, chantiers))) {
    throw new AgendaRefuse("Seule la personne qui a créé ce rendez-vous, ou la direction, peut le modifier.", 403);
  }

  if (action === "modifier") {
    const r = nettoyer(corps, comptes, new Set(liste.map((c) => c.id)));
    if (!peutEcrire(compte, r.genre, r.chantier, chantiers)) throw new AgendaRefuse("Votre profil ne permet pas ce rendez-vous.", 403);
    const conflit = await verifierConflit(r, id);
    await ecrire.modifierRendezVous(id, r);
    await prevenir({ ...r, participants: [...new Set([...r.participants, ...participantsDe(ancien)])] }, `Rendez-vous modifié par ${nomDe(compte.email)}`, compte.email);
    await ecrire.noter(compte.email, "Rendez-vous modifié", `${r.titre} (${r.debut})`);
    return { id, avertissement: conflit ? "Conservé malgré le conflit horaire, à votre demande. Rien n'a été déplacé." : "" };
  }

  if (action === "supprimer") {
    await ecrire.supprimerRendezVous(id);
    await prevenir({ titre: ancien.titre, debut: ancien.debut, participants: participantsDe(ancien) }, `Rendez-vous annulé par ${nomDe(compte.email)}`, compte.email);
    await ecrire.noter(compte.email, "Rendez-vous annulé", `${ancien.titre} (${ancien.debut})`);
    return { id };
  }
  throw new AgendaRefuse("Action inconnue.");
}
