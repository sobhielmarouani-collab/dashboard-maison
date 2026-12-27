/*
 * Tâches partagées entre les postes.
 * Règles, appliquées ici côté serveur :
 *   - chacun voit les tâches qu'il a reçues et celles qu'il a données ; la direction voit tout ;
 *   - chacun peut se créer une tâche ; la direction peut en donner une à n'importe qui, le conducteur de travaux
 *     à un chef de chantier ; une personne qui a la permission « communication » (accordée personne par personne
 *     par la direction, jamais d'office) à toute autre personne ; personne d'autre ne peut en donner ;
 *   - un envoi est une tâche, un message ou une demande de document : même circuit, même suivi, même réponse ;
 *   - le destinataire confirme la prise en charge, peut donner un point d'avancement, puis coche la tâche ;
 *     à chaque étape, celui qui l'a donnée reçoit un avis (cloche, et Sigma le lui annonce) ;
 *   - une tâche est cochée par son destinataire (ou la direction) ;
 *   - modifier ou supprimer : celui qui l'a donnée, ou la direction ;
 *   - une tâche terminée est gardée (rayée à l'écran), elle n'est pas effacée.
 * Lot A (circuit de validation) :
 *   - une tâche donnée par quelqu'un d'autre n'est pas close par son destinataire : « terminer » la met « à valider » ;
 *   - seule la personne qui l'a donnée la valide, ou la renvoie avec un motif obligatoire (le destinataire est averti) ;
 *     si son compte est désactivé, la direction le fait à sa place, sinon la tâche resterait bloquée ;
 *   - une tâche qu'on s'est donnée à soi-même se termine directement.
 */
import { compteDe, listerComptes, PROFILS } from "./comptes.js";

const PRIORITES = ["normale", "haute", "urgente"];
const GENRES = { tache: "Nouvelle tâche", message: "Nouveau message", document: "Demande de document" };
const nettoyerGenre = (v) => (Object.hasOwn(GENRES, v) ? v : "tache");

export class TacheRefusee extends Error {
  constructor(message, statut = 400) {
    super(message);
    this.statut = statut;
  }
}

function nettoyerTexte(v) {
  const t = String(v ?? "").replace(/[\u0000-\u001f<>]/g, " ").replace(/\s+/g, " ").trim().slice(0, 200);
  if (!t) throw new TacheRefusee("Tâche vide.");
  return t;
}

async function empreinte(texte) {
  const octets = new Uint8Array(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(texte)));
  return Array.from(octets, (o) => o.toString(16).padStart(2, "0")).join("");
}

function nettoyerPriorite(v) {
  const n = typeof v === "string" ? PRIORITES.indexOf(v) : Number(v);
  return n === 1 || n === 2 ? n : 0;
}

function nettoyerLimite(v) {
  const t = String(v ?? "");
  if (!t) return "";
  if (!/^\d{4}-\d{2}-\d{2}$/.test(t) || Number.isNaN(Date.parse(t))) throw new TacheRefusee("Date limite invalide.");
  return t;
}

/* Qui valide ou renvoie : l'auteur ; la direction seulement si l'auteur n'a plus de compte actif. Jamais le destinataire. */
const peutValider = (compte, t, noms) => t.pour !== compte.email && (t.auteur === compte.email || (compte.profil === "direction" && !noms[t.auteur]));

function presenter(t, noms, compte) {
  return {
    validable: peutValider(compte, t, noms),
    id: t.id, texte: t.texte, auteur: t.auteur, pour: t.pour,
    auteur_nom: noms[t.auteur] || t.auteur.split("@")[0], pour_nom: noms[t.pour] || t.pour.split("@")[0],
    priorite: PRIORITES[t.priorite] || "normale", limite: t.limite || "", fait: !!t.fait, fait_le: t.fait || null, cree: t.cree,
    pris: !!t.pris, pris_le: t.pris || null, note: t.note || "", genre: nettoyerGenre(t.genre),
    // lot A : circuit de validation par la personne qui a donné la tâche
    a_valider: !!t.a_valider && !t.fait, a_valider_le: t.a_valider || null, renvoi: t.renvoi || "", valide_par: t.valide_par || "",
    etat: t.fait ? "faite" : t.a_valider ? "a_valider" : t.renvoi ? "renvoyee" : t.pris ? "en_cours" : "a_prendre",
  };
}

async function annuaire(env, coffre) {
  const comptes = (await listerComptes(env, coffre)).filter((c) => c.actif);
  return { comptes, noms: Object.fromEntries(comptes.map((c) => [c.email, c.nom || (c.proprietaire ? "Direction" : c.email.split("@")[0])])) };
}

/* Ce que la personne connectée a le droit de voir. */
export async function lireTaches(env, coffre, compte) {
  const direction = compte.profil === "direction";
  const { comptes, noms } = await annuaire(env, coffre);
  const lignes = await coffre.listerTaches(direction ? null : compte.email);
  return {
    taches: lignes.map((t) => presenter(t, noms, compte)),
    avis: await coffre.lireAvis(compte.email),
    avis_recents: (await coffre.lireAvisRecents(compte.email)).map((a) => ({ id: a.id, quand: a.quand, texte: a.texte, lu: !!a.lu })),
    // la liste des personnes ne sert qu'à attribuer : elle n'est donnée qu'à la direction
    // (le conducteur de travaux ne reçoit que les chefs de chantier, seuls comptes auxquels il peut donner une tâche)
    personnes: comptes.filter((c) => c.email !== compte.email || direction).filter((c) => peutDonner(compte, c.profil)).map((c) => ({ email: c.email, nom: noms[c.email], profil: c.profil, profil_nom: PROFILS[c.profil] })),
    moi: compte.email,
  };
}

/*
 * Qui peut écrire à qui : la direction à tous ; une personne qui a le droit « communication » à tous ;
 * le conducteur de travaux aux chefs de chantier (et à tous si la direction lui accorde ce droit). Le destinataire répond
 * toujours par la prise en charge, le point d'avancement et la clôture : l'échange va donc dans les deux sens.
 */
const REFUS_DONNER = "Votre profil ne permet pas d'envoyer une tâche ou un message à cette personne.";
export function peutDonner(compte, profilDestinataire) {
  if (!profilDestinataire) return false;
  return compte.profil === "direction" || compte.droits?.communication === true || (compte.profil === "conducteur" && profilDestinataire === "chef");
}

export async function agirTache(env, coffre, compte, corps) {
  const direction = compte.profil === "direction";
  const moi = compte.email;
  const action = String(corps?.action || "");
  const { noms } = await annuaire(env, coffre);
  const nomDe = (e) => noms[e] || e.split("@")[0];

  if (action === "lu") {
    await coffre.marquerAvisLus(moi);
    return;
  }

  if (action === "importer") {
    // reprise des tâches gardées jusque-là sur l'appareil : sans doublon avec ce qui existe déjà
    const liste = Array.isArray(corps?.taches) ? corps.taches.slice(0, 200) : [];
    const deja = new Set((await coffre.listerTaches(moi)).filter((t) => t.pour === moi).map((t) => t.texte.toLowerCase()));
    let n = 0;
    for (const x of liste) {
      let texte;
      try {
        texte = nettoyerTexte(x?.t ?? x?.texte);
      } catch {
        continue;
      }
      if (deja.has(texte.toLowerCase())) continue;
      deja.add(texte.toLowerCase());
      await coffre.creerTache(texte, moi, moi, 0, "", x?.f || x?.fait ? Date.now() : 0);
      n++;
    }
    if (n) await coffre.noter(moi, "Tâches reprises de l'appareil", `${n} tâche${n > 1 ? "s" : ""}`);
    return;
  }

  if (action === "creer") {
    const texte = nettoyerTexte(corps.texte);
    const pour = String(corps.pour || moi).trim().toLowerCase();
    if (pour !== moi) {
      const dest = await compteDe(env, coffre, pour);
      if (!peutDonner(compte, dest?.profil)) throw new TacheRefusee(REFUS_DONNER, 403);
      if (!dest) throw new TacheRefusee("Destinataire inconnu ou désactivé.");
    }
    const genre = pour === moi ? "tache" : nettoyerGenre(corps.genre);
    const tache = { texte, auteur: moi, pour, priorite: nettoyerPriorite(corps.priorite), limite: nettoyerLimite(corps.limite), genre };
    const envoi = typeof corps.cle === "string" && /^[a-z0-9]{12}$/.test(corps.cle) ? { cle: corps.cle, contenu: await empreinte(JSON.stringify(tache)) } : null;
    const recu = await coffre.envoyerTache(tache, envoi,
      pour !== moi ? `${GENRES[genre]} de ${nomDe(moi)} : ${texte}` : "",
      pour !== moi ? { action: { tache: "Tâche donnée", message: "Message envoyé", document: "Document demandé" }[genre], detail: `à ${pour} : ${texte}` } : null);
    if (recu === "autre") throw new TacheRefusee("Votre premier envoi a bien été enregistré, avec un autre contenu : regardez la liste. Pour ajouter aussi celui-ci, envoyez-le de nouveau.", 409);
    return;
  }

  const id = Number(corps?.id);
  const t = Number.isInteger(id) && id > 0 ? await coffre.lireTache(id) : null;
  // une tâche que la personne n'a pas le droit de voir est traitée comme inexistante
  if (!t || (!direction && t.pour !== moi && t.auteur !== moi)) throw new TacheRefusee("Tâche introuvable.", 404);

  if (action === "accepter") {
    if (t.pour !== moi) throw new TacheRefusee("Seul le destinataire peut prendre cette tâche en charge.", 403);
    if (t.pris || t.fait) return;
    await coffre.accepterTache(id);
    if (t.auteur !== moi) {
      await coffre.creerAvis(t.auteur, `${nomDe(moi)} a pris en charge : ${t.texte}`);
      await coffre.noter(moi, "Tâche prise en charge", t.texte);
    }
    return;
  }

  if (action === "note") {
    if (t.pour !== moi) throw new TacheRefusee("Seul le destinataire peut donner l'avancement de cette tâche.", 403);
    const note = String(corps.note ?? "").replace(/[\u0000-\u001f<>]/g, " ").replace(/\s+/g, " ").trim().slice(0, 200);
    if (note === (t.note || "")) return;
    await coffre.noterTache(id, note);
    if (!t.pris && !t.fait) await coffre.accepterTache(id); // donner des nouvelles vaut prise en charge
    if (t.auteur !== moi && note) await coffre.creerAvis(t.auteur, `${nomDe(moi)}, sur « ${t.texte} » : ${note}`);
    return;
  }

  // lot A : le destinataire termine ; si la tâche vient de quelqu'un d'autre, elle attend la validation de celui-ci
  const terminer = async () => {
    if (t.fait || t.a_valider) return;
    if (t.auteur === t.pour) {
      await coffre.cocherTache(id, true);
      return;
    }
    await coffre.terminerTache(id);
    await coffre.creerAvis(t.auteur, `${nomDe(moi)} a terminé, à valider : ${t.texte}`);
    await coffre.noter(moi, "Tâche terminée, à valider", t.texte);
  };

  if (action === "terminer") {
    if (t.pour !== moi) throw new TacheRefusee("Seul le destinataire peut terminer cette tâche.", 403);
    await terminer();
    return;
  }

  if (action === "valider" || action === "renvoyer") {
    if (!peutValider(compte, t, noms)) throw new TacheRefusee("Seule la personne qui a donné cette tâche peut la valider ou la renvoyer.", 403);
    if (!t.a_valider || t.fait) throw new TacheRefusee("Cette tâche n'attend pas de validation.", 409);
    if (action === "valider") {
      await coffre.validerTache(id, moi);
      await coffre.creerAvis(t.pour, `${nomDe(moi)} a validé : ${t.texte}`);
      await coffre.noter(moi, "Tâche validée", t.texte);
      return;
    }
    const motif = String(corps.motif ?? "").replace(/[\u0000-\u001f<>]/g, " ").replace(/\s+/g, " ").trim().slice(0, 200);
    if (motif.length < 3) throw new TacheRefusee("Le motif du renvoi est obligatoire.");
    await coffre.renvoyerTache(id, motif);
    await coffre.creerAvis(t.pour, `${nomDe(moi)} a renvoyé « ${t.texte} » : ${motif}`);
    await coffre.noter(moi, "Tâche renvoyée", `${t.texte} : ${motif}`);
    return;
  }

  if (action === "cocher") {
    if (!direction && t.pour !== moi) throw new TacheRefusee("Cette tâche est à cocher par son destinataire.", 403);
    const fait = corps.fait !== false;
    // le destinataire d'une tâche donnée par quelqu'un d'autre ne la clôt pas : elle passe « à valider »
    if (fait && t.pour === moi && t.auteur !== moi) {
      await terminer();
      return;
    }
    // personne ne clôt à la place du destinataire : celui qui a donné la tâche la valide une fois terminée
    if (fait && t.pour !== moi) throw new TacheRefusee("Cette tâche est terminée par son destinataire, puis validée par la personne qui l'a donnée.", 403);
    if (!!t.fait === fait) return;
    await coffre.cocherTache(id, fait);
    if (t.auteur !== moi) await coffre.creerAvis(t.auteur, fait ? `${nomDe(moi)} a terminé : ${t.texte}` : `${nomDe(moi)} a rouvert : ${t.texte}`);
    if (t.pour !== t.auteur) await coffre.noter(moi, fait ? "Tâche terminée" : "Tâche rouverte", t.texte);
    return;
  }

  if (!direction && t.auteur !== moi) throw new TacheRefusee("Seule la personne qui a donné cette tâche peut la modifier.", 403);

  if (action === "modifier") {
    const texte = corps.texte === undefined ? t.texte : nettoyerTexte(corps.texte);
    const priorite = corps.priorite === undefined ? t.priorite : nettoyerPriorite(corps.priorite);
    const limite = corps.limite === undefined ? t.limite : nettoyerLimite(corps.limite);
    let pour = t.pour;
    if (corps.pour !== undefined && String(corps.pour).trim().toLowerCase() !== t.pour) {
      pour = String(corps.pour).trim().toLowerCase();
      const dest = await compteDe(env, coffre, pour);
      if (pour !== moi && !peutDonner(compte, dest?.profil)) throw new TacheRefusee(REFUS_DONNER, 403);
      if (!dest) throw new TacheRefusee("Destinataire inconnu ou désactivé.");
      if (pour !== moi) await coffre.creerAvis(pour, `Nouvelle tâche de ${nomDe(moi)} : ${texte}`);
    } else if (t.pour !== moi && (texte !== t.texte || limite !== t.limite || priorite !== t.priorite)) {
      await coffre.creerAvis(t.pour, `Tâche modifiée par ${nomDe(moi)} : ${texte}`);
    }
    await coffre.modifierTache(id, texte, pour, priorite, limite);
    return;
  }

  if (action === "supprimer") {
    await coffre.supprimerTache(id);
    if (t.pour !== t.auteur) await coffre.noter(moi, "Tâche supprimée", `pour ${t.pour} : ${t.texte}`);
    return;
  }
  throw new TacheRefusee("Action inconnue.");
}

/* ---------- outils de Sigma : mêmes règles que pour la page, appliquées par agirTache et lireTaches ---------- */

const simple = (t) => String(t || "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, " ").trim();

/* Trouve la personne désignée à l'oral : « moi », un profil (« le conducteur », « la secrétaire ») ou un prénom. */
async function trouverPersonne(env, coffre, compte, designation) {
  const d = simple(designation);
  if (!d || ["moi", "moi meme", "me", "mes taches"].includes(d)) return { email: compte.email };
  const { comptes, noms } = await annuaire(env, coffre);
  const autres = comptes.filter((c) => c.email !== compte.email);
  // la liste des comptes n'est donnée qu'à ceux à qui la personne peut écrire
  const joignables = autres.filter((c) => peutDonner(compte, c.profil));
  let trouves = [];
  if (/\bchef/.test(d)) trouves = autres.filter((c) => c.profil === "chef");
  else if (/conduct|chantier|travaux/.test(d)) trouves = autres.filter((c) => c.profil === "conducteur");
  else if (/secretai|assistant|administrati/.test(d)) trouves = autres.filter((c) => c.profil === "secretaire");
  else if (/direct|gerant|patron/.test(d)) trouves = autres.filter((c) => c.profil === "direction");
  if (!trouves.length) trouves = autres.filter((c) => { const n = simple(noms[c.email]), l = simple(c.email.split("@")[0]); return (n && (n === d || d.split(" ").includes(n))) || l === d; });
  // on ne nomme jamais une personne à qui le demandeur ne peut pas écrire
  if (trouves.length && !trouves.some((c) => peutDonner(compte, c.profil))) throw new TacheRefusee(REFUS_DONNER, 403);
  trouves = trouves.filter((c) => peutDonner(compte, c.profil));
  if (trouves.length === 1) return { email: trouves[0].email, nom: noms[trouves[0].email], profil: PROFILS[trouves[0].profil], cle: trouves[0].profil };
  if (!trouves.length) throw new TacheRefusee(`Personne introuvable : « ${String(designation).slice(0, 40)} ».${joignables.length ? ` Personnes à qui vous pouvez écrire : ${joignables.map((c) => `${noms[c.email]} (${PROFILS[c.profil]})`).join(", ")}.` : ""}`);
  throw new TacheRefusee(`Plusieurs personnes correspondent : ${trouves.map((c) => noms[c.email]).join(", ")}. Demande laquelle.`);
}

const DUREE_ATTENTE = 10 * 60 * 1000;
const cleAttente = (email) => `tache:${email}`;

/*
 * Une tâche pour quelqu'un d'autre n'est pas créée tout de suite : elle est mise en attente (10 minutes),
 * Sigma la répète et demande « je confirme ? ». Elle n'est enregistrée que par confirmerTachePourSigma.
 * Renvoie { texte, attente } : attente vaut true quand une confirmation est demandée.
 */
export async function tachePourSigma(env, coffre, compte, entree) {
  const qui = await trouverPersonne(env, coffre, compte, entree?.destinataire);
  if (qui.email !== compte.email) {
    if (!peutDonner(compte, qui.cle)) throw new TacheRefusee(REFUS_DONNER, 403);
    const donnees = { pour: qui.email, nom: qui.nom, profil: qui.profil, texte: nettoyerTexte(entree?.texte), priorite: nettoyerPriorite(entree?.priorite), limite: nettoyerLimite(entree?.limite) };
    await coffre.creerProposition(cleAttente(compte.email), compte.email, JSON.stringify(donnees), Date.now() + DUREE_ATTENTE);
    return {
      attente: true,
      texte: `Rien n'est encore enregistré. Tâche prête pour ${qui.nom} (${qui.profil}) : « ${donnees.texte} »${donnees.limite ? `, à faire avant le ${donnees.limite}` : ""}${donnees.priorite ? `, priorité ${PRIORITES[donnees.priorite]}` : ""}. Répète-la en une phrase et demande à l'utilisateur s'il confirme. Seulement quand il aura répondu oui, appelle confirmer_tache.`,
    };
  }
  await agirTache(env, coffre, compte, { action: "creer", texte: entree?.texte, pour: qui.email, priorite: entree?.priorite, limite: entree?.limite || "" });
  return { attente: false, texte: `Tâche enregistrée pour vous : ${nettoyerTexte(entree?.texte)}${entree?.limite ? `, à faire avant le ${entree.limite}` : ""}.` };
}

/* L'utilisateur a dit oui (ou non) : la tâche en attente est enregistrée (ou abandonnée). Usage unique. */
export async function confirmerTachePourSigma(env, coffre, compte, entree) {
  const brut = await coffre.prendreProposition(cleAttente(compte.email), compte.email);
  if (entree?.annuler === true) return "Tâche abandonnée, rien n'a été enregistré.";
  if (!brut) throw new TacheRefusee("Aucune tâche en attente de confirmation (ou délai de 10 minutes dépassé) : redemande la tâche.");
  const d = JSON.parse(brut);
  await agirTache(env, coffre, compte, { action: "creer", texte: d.texte, pour: d.pour, priorite: d.priorite, limite: d.limite });
  return `Tâche enregistrée pour ${d.nom} (${d.profil}), qui la voit sur son écran : ${d.texte}.`;
}

const jourFr = (ms) => new Intl.DateTimeFormat("fr-FR", { timeZone: "Europe/Paris", weekday: "long", day: "numeric", month: "long" }).format(new Date(ms));

function etatTache(t) {
  if (t.fait) return `terminée ${jourFr(t.fait_le)}`;
  if (t.a_valider) return `terminée ${jourFr(t.a_valider_le)}, en attente de validation`;
  return (t.pris ? `prise en charge ${jourFr(t.pris_le)}` : "pas encore prise en charge") + (t.note ? ` ; dernier point : ${t.note}` : "");
}

export async function tachesPourSigma(env, coffre, compte) {
  const { taches, avis } = await lireTaches(env, coffre, compte);
  const moi = compte.email;
  const ligne = (t) => `- ${t.texte}${t.limite ? ` | avant le ${t.limite}` : ""}${t.priorite !== "normale" ? ` | priorité ${t.priorite}` : ""} | ${etatTache(t)}`;
  const recues = taches.filter((t) => t.pour === moi && !t.fait).slice(0, 20);
  const donnees = taches.filter((t) => t.pour !== moi).slice(0, 30);
  const parPersonne = {};
  for (const t of donnees) (parPersonne[t.pour_nom] ||= []).push(t);
  return [
    recues.length ? `Tâches que vous avez à faire (${recues.length}) :\n${recues.map((t) => ligne(t) + (t.auteur !== moi ? ` | donnée par ${t.auteur_nom}` : "")).join("\n")}` : "Vous n'avez aucune tâche à faire.",
    ...Object.entries(parPersonne).map(([nom, l]) => `Tâches confiées à ${nom} (${l.filter((t) => !t.fait).length} en cours, ${l.filter((t) => t.fait).length} terminées récemment) :\n${l.map(ligne).join("\n")}`),
    avis.length ? `Avis non lus :\n${avis.map((a) => `- ${a.texte}`).join("\n")}` : "",
  ].filter(Boolean).join("\n\n");
}

/*
 * Le destinataire fait avancer une tâche à la voix : « je prends la tâche béton », « la vérification des quantités est terminée ».
 * La tâche est retrouvée par quelques mots de son texte, parmi celles que la personne a reçues.
 */
export async function suivrePourSigma(env, coffre, compte, entree) {
  const action = String(entree?.action || "");
  if (!["accepter", "terminer", "rouvrir", "note"].includes(action)) throw new TacheRefusee("Action inconnue : accepter, terminer, rouvrir ou note.");
  const moi = compte.email;
  const miennes = (await coffre.listerTaches(moi)).filter((t) => t.pour === moi && (action === "rouvrir" ? t.fait : !t.fait));
  if (!miennes.length) throw new TacheRefusee(action === "rouvrir" ? "Aucune tâche terminée récemment." : "Vous n'avez aucune tâche en cours.");
  const mots = simple(entree?.tache).split(" ").filter((m) => m.length > 2);
  const note = (t) => { const x = simple(t.texte); return mots.filter((m) => x.includes(m)).length; };
  let trouvees = mots.length ? miennes.map((t) => [note(t), t]).filter((x) => x[0] > 0).sort((a, b) => b[0] - a[0]) : [];
  if (trouvees.length > 1 && trouvees[0][0] > trouvees[1][0]) trouvees = [trouvees[0]];
  if (!trouvees.length && miennes.length === 1 && !mots.length) trouvees = [[1, miennes[0]]];
  if (trouvees.length !== 1) throw new TacheRefusee(`${trouvees.length ? "Plusieurs tâches correspondent" : "Tâche non reconnue"}. Demande laquelle parmi : ${(trouvees.length ? trouvees.map((x) => x[1]) : miennes).slice(0, 8).map((t) => `« ${t.texte} »`).join(", ")}.`);
  const t = trouvees[0][1];
  const { noms } = await annuaire(env, coffre);
  const qui = t.auteur === moi ? "" : ` ${noms[t.auteur] || "La direction"} en est averti.`;
  if (action === "accepter") {
    await agirTache(env, coffre, compte, { action: "accepter", id: t.id });
    return `Prise en charge enregistrée pour « ${t.texte} ».${qui}`;
  }
  if (action === "note") {
    await agirTache(env, coffre, compte, { action: "note", id: t.id, note: entree?.note });
    return `Point d'avancement enregistré sur « ${t.texte} ».${qui}`;
  }
  await agirTache(env, coffre, compte, { action: "cocher", id: t.id, fait: action === "terminer" });
  if (action === "terminer" && t.auteur !== moi) return `Tâche « ${t.texte} » marquée terminée : elle attend la validation de ${noms[t.auteur] || "la personne qui l'a donnée"}, qui en est averti.`;
  return `Tâche « ${t.texte} » ${action === "terminer" ? "marquée terminée" : "rouverte"}.${qui}`;
}

/* Avis non lus à faire annoncer par Sigma : une fois remis à Sigma, ils sont considérés comme lus (la cloche garde l'historique). */
export async function avisPourSigma(coffre, compte) {
  const avis = await coffre.lireAvis(compte.email);
  if (!avis.length) return "";
  await coffre.marquerAvisLus(compte.email);
  return avis.slice(0, 6).reverse().map((a) => `- ${a.texte}`).join("\n");
}
