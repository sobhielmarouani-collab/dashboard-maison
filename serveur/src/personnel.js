/*
 * Personnel : qui travaille dans l'entreprise, où, et quelles habilitations arrivent à leur fin.
 *
 * Règles tenues ici, côté serveur :
 *   - ouvert à la direction, et à la secrétaire qui a le droit « personnel_admin » ; jamais à un conducteur ni à un chef,
 *     même si ce droit leur a été donné. Seule la direction supprime une fiche ;
 *   - la fiche n'accepte que les renseignements listés dans CHAMPS. Salaire, numéro de sécurité sociale, coordonnées
 *     bancaires, adresse personnelle ou motif médical n'ont pas de place ici : tout autre champ est refusé ;
 *   - rien n'est deviné : un champ vide reste « Non renseigné » ;
 *   - une personne partie garde sa fiche, et peut être reprise.
 */
import { uneFois } from "./envois.js";
import { lienDrive } from "./suivi.js";

export class PersonnelRefuse extends Error {
  constructor(message, statut = 400, code = undefined) {
    super(message);
    this.statut = statut;
    if (code) this.code = code;
  }
}

const FICHES_MAX = 1000, HABILITATIONS_MAX = 20, NOMS_MAX = 200;
const SITUATIONS = ["chantier", "bureau", "conge", "absent"];
const CHAMPS = ["nom", "fonction", "statut", "agence", "equipe", "chantier", "entree", "situation", "note", "habilitations"];
const CHAMPS_HABILITATION = ["nom", "fin", "lien"];

const propre = (v, max) => String(v ?? "").replace(/[\u0000-\u001f\u007f]/g, " ").replace(/\s+/g, " ").trim().slice(0, max);
const texte = (v, max) => String(v ?? "").replace(/\r\n?/g, "\n").replace(/[\u0000-\u0009\u000b-\u001f\u007f]/g, " ").trim().slice(0, max);
const aujourdhui = () => new Intl.DateTimeFormat("fr-CA", { timeZone: "Europe/Paris" }).format(new Date());
const memeNom = (v) => propre(v, 80).normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();

function jour(v, nom, vide = false) {
  const d = String(v ?? "");
  if (vide && !d) return "";
  const t = Date.parse(`${d}T00:00:00Z`);
  if (!/^\d{4}-\d{2}-\d{2}$/.test(d) || Number.isNaN(t) || new Date(t).toISOString().slice(0, 10) !== d) throw new PersonnelRefuse(`${nom} : date à renseigner.`);
  return d;
}
function choix(v, liste, nom) {
  const x = String(v ?? "");
  if (!liste.includes(x)) throw new PersonnelRefuse(`${nom} : choix à vérifier.`);
  return x;
}
function seulement(objet, champs) {
  if (!objet || typeof objet !== "object" || Array.isArray(objet)) throw new PersonnelRefuse("Fiche à vérifier.");
  if (Object.keys(objet).some((k) => !champs.includes(k))) throw new PersonnelRefuse("Cette fiche contient un renseignement que Sigmabat ne garde pas. Rien n'a été enregistré.");
}
/* Une longue suite de chiffres dans un texte libre est presque toujours un numéro de sécurité sociale ou de compte bancaire. */
function sansNumero(...textes) {
  /* Dates et téléphones sont retirés d'abord, seulement s'ils ne sont pas un morceau d'une suite plus longue. */
  const reste = (t) => String(t).replace(/[\u00a0\u202f\u2009]/g, " ").replace(/2[AB]/gi, "20")
    .replace(/(?<!\d[./-]?)(?:(?:0?[1-9]|[12]\d|3[01])[./-](?:0?[1-9]|1[0-2])[./-](?:(?:19|20)\d\d|\d\d)|(?:19|20)\d\d-\d\d-\d\d)(?![./-]?\d)/g, "/")
    .replace(/(?<!\d[ .-]{0,3})0[1-9](?:[ .-]?\d\d){4}(?:[ .-]{0,3}0[1-9](?:[ .-]?\d\d){4})*(?![ .-]{0,3}\d)/g, "/");
  if (textes.some((t) => /(?:\d(?: {0,3}|[.-])){13}/.test(reste(t)))) throw new PersonnelRefuse("Un numéro de sécurité sociale ou de compte bancaire ne doit pas être écrit ici. Rien n'a été enregistré.");
}

function habilitation(h) {
  seulement(h, CHAMPS_HABILITATION);
  const nom = propre(h.nom, 100);
  if (!nom) throw new PersonnelRefuse("Habilitation : nom à renseigner.");
  let lien;
  try { lien = lienDrive(h.lien).lien; } catch (e) { throw new PersonnelRefuse(`${nom} : ${e.message}`); }
  return { nom, fin: jour(h.fin, `${nom}, fin de validité`, true), lien };
}

function fiche(c, chantiers, avant) {
  seulement(c, CHAMPS);
  const nom = propre(c.nom, 80);
  if (!nom) throw new PersonnelRefuse("Nom : à renseigner.");
  const habilitations = c.habilitations ?? [];
  if (!Array.isArray(habilitations)) throw new PersonnelRefuse("Habilitations : liste à vérifier.");
  if (habilitations.length > HABILITATIONS_MAX) throw new PersonnelRefuse(`Habilitations : ${HABILITATIONS_MAX} lignes au plus.`);
  // un chantier supprimé depuis reste sur la fiche tant qu'on n'en choisit pas un autre
  const id = String(c.chantier ?? ""), connu = chantiers.find((x) => x.id === id);
  if (id && !connu && id !== avant?.chantier) throw new PersonnelRefuse("Chantier : choix à vérifier.");
  const statut = choix(c.statut, ["", "salarie", "interimaire"], "Statut"), entree = jour(c.entree, "Date d'entrée", true);
  if (entree && avant?.depart && entree > avant.depart) throw new PersonnelRefuse("La date d'entrée est après la date de départ.");
  const f = {
    nom, fonction: propre(c.fonction, 80), statut, agence: statut === "interimaire" ? propre(c.agence, 80) : "", equipe: propre(c.equipe, 60),
    chantier: id, chantier_nom: id ? connu?.nom ?? avant.chantier_nom : "", entree, situation: choix(c.situation, ["", ...SITUATIONS], "Situation"),
    note: texte(c.note, 300), habilitations: habilitations.map(habilitation),
  };
  sansNumero(f.nom, f.fonction, f.agence, f.equipe, f.note, ...f.habilitations.map((h) => h.nom));
  return f;
}

function exigerAcces(compte) {
  if (!["direction", "secretaire"].includes(compte?.profil) || compte.droits?.personnel_admin !== true) throw new PersonnelRefuse("Accès non autorisé : le personnel est réservé à la direction et à la secrétaire autorisée.", 403);
}

async function listeChantiers(coffre) {
  let l = [];
  try { l = JSON.parse((await coffre.lirePartage("chantiers"))?.valeur || "[]"); } catch {}
  return (Array.isArray(l) ? l : []).filter((c) => c && c.id && c.id !== "fg").map((c) => ({ id: String(c.id), nom: String(c.nom || "") }));
}

export async function lirePersonnel(coffre, compte) {
  exigerAcces(compte);
  const a = aujourdhui(), [chantiers, lignes] = await Promise.all([listeChantiers(coffre), coffre.personnelLister()]);
  const noms = new Map(chantiers.map((c) => [c.id, c.nom]));
  const fiches = lignes.map((l) => {
    const d = JSON.parse(l.donnees);
    return { ...d, chantier_nom: noms.get(d.chantier) ?? d.chantier_nom, id: l.id, rev: l.version, parti: !!d.depart && d.depart <= a };
  });
  return { aujourdhui: a, chantiers, peut_supprimer: compte.profil === "direction", fiches };
}

export async function agirPersonnel(coffre, compte, corps) {
  exigerAcces(compte);
  if (!/^[a-z0-9]{12}$/.test(String(corps?.cle ?? ""))) throw new PersonnelRefuse("Cette page est d'une version ancienne. Rechargez-la, puis recommencez.");
  return uneFois(coffre, compte.email, corps, PersonnelRefuse, (ecrire) => appliquer(coffre, ecrire, compte, corps));
}

/*
 * Les prénoms gardés jusqu'ici dans un navigateur. L'identifiant vient du prénom : reprendre la liste deux fois, ou
 * depuis deux postes au même moment, ne crée jamais deux fiches, même si la première a été renommée entre-temps.
 */
async function reprendreListe(coffre, ecrire, compte, liste) {
  if (!Array.isArray(liste) || !liste.length || liste.length > NOMS_MAX) throw new PersonnelRefuse("Liste de cet appareil à vérifier.");
  const lignes = await coffre.personnelLister();
  const ids = new Set(lignes.map((l) => l.id)), noms = new Set(lignes.map((l) => memeNom(JSON.parse(l.donnees).nom)));
  let creees = 0, deja = 0;
  for (const x of liste) {
    seulement(x, ["nom", "situation"]);
    const d = { ...fiche({ nom: x.nom, situation: x.situation }, []), depart: "" }, cle = memeNom(d.nom);
    const octets = new Uint8Array(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(`appareil:${cle}`)));
    const id = Array.from(octets.subarray(0, 6), (o) => o.toString(16).padStart(2, "0")).join("");
    if (ids.has(id) || noms.has(cle)) { deja++; continue; }
    if (ids.size >= FICHES_MAX) throw new PersonnelRefuse(`Limite atteinte : ${FICHES_MAX} fiches.`);
    ids.add(id); noms.add(cle); creees++;
    await ecrire.personnelEcrire(id, JSON.stringify(d), 0, compte.email);
  }
  if (creees) await ecrire.noter(compte.email, "Personnel : liste d'un appareil reprise", `${creees} fiche${creees > 1 ? "s" : ""}`);
  return { creees, deja_la: deja };
}

/* Le journal garde le geste et le nom, jamais la situation, les dates ni la note. */
async function appliquer(coffre, ecrire, compte, corps) {
  const action = String(corps.action || "");
  if (action === "reprendre_liste") return reprendreListe(coffre, ecrire, compte, corps.liste);
  if (action === "creer") {
    if ((await coffre.personnelLister()).length >= FICHES_MAX) throw new PersonnelRefuse(`Limite atteinte : ${FICHES_MAX} fiches.`);
    const d = { ...fiche(corps.fiche, await listeChantiers(coffre)), depart: "" };
    const id = crypto.randomUUID().replace(/-/g, "").slice(0, 12);
    await ecrire.personnelEcrire(id, JSON.stringify(d), 0, compte.email);
    await ecrire.noter(compte.email, "Fiche du personnel ajoutée", d.nom);
    return { id };
  }

  if (action === "supprimer" && compte.profil !== "direction") throw new PersonnelRefuse("Seule la direction peut supprimer une fiche.", 403);
  const id = String(corps.id || ""), ligne = await coffre.personnelLire(id);
  if (!ligne) throw new PersonnelRefuse("Cette fiche n'existe plus.", 404);
  if (ligne.version !== corps.rev) throw new PersonnelRefuse("Cette fiche a changé sur un autre poste. Rien n'a été enregistré : vérifiez, puis recommencez.", 409, "change");
  const d = JSON.parse(ligne.donnees), a = aujourdhui();
  const garder = async (suite, geste) => {
    await ecrire.personnelEcrire(id, JSON.stringify({ ...d, ...suite }), ligne.version, compte.email);
    await ecrire.noter(compte.email, geste, suite.nom ?? d.nom);
    return { id };
  };

  if (action === "modifier") return garder(fiche(corps.fiche, await listeChantiers(coffre), d), "Fiche du personnel modifiée");
  if (action === "situation") {
    if (d.depart && d.depart <= a) throw new PersonnelRefuse("Cette personne est partie : reprenez-la d'abord.", 409);
    return garder({ situation: choix(corps.situation, SITUATIONS, "Situation") }, "Personnel : situation changée");
  }
  if (action === "partir") {
    const depart = jour(corps.date, "Date de départ");
    if (d.entree && depart < d.entree) throw new PersonnelRefuse("La date de départ est avant la date d'entrée.");
    return garder({ depart }, "Personnel : départ noté");
  }
  if (action === "reprendre") {
    if (!d.depart) throw new PersonnelRefuse("Aucun départ n'est noté pour cette personne.", 409);
    return garder({ depart: "", situation: d.depart <= a ? "" : d.situation }, "Personnel : départ annulé");
  }
  if (action === "supprimer") {
    await ecrire.personnelSupprimer(id, ligne.version);
    await ecrire.noter(compte.email, "Fiche du personnel supprimée", d.nom);
    return {};
  }
  throw new PersonnelRefuse("Action inconnue.");
}
