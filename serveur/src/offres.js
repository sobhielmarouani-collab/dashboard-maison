/*
 * Appels d'offres : où en est chaque dossier de réponse, et ce qui lui manque.
 *
 * Règles tenues ici, côté serveur :
 *   - ouvert à la direction, et aux conducteurs et secrétaires à qui elle accorde le droit « appels_offres ». La suppression
 *     d'un dossier reste à la direction ;
 *   - tout est saisi à la main : SIGMA ne devine aucune clé de dossier, un champ vide reste « Non renseigné » ;
 *   - rien n'est envoyé ni déposé : la personne note ce qu'elle a fait ;
 *   - chaque changement d'état a son retour : déposé, gagné, perdu et sans suite se corrigent.
 */
import { uneFois } from "./envois.js";
import { lienDrive } from "./suivi.js";

export class OffreRefusee extends Error {
  constructor(message, statut = 400, code = undefined) {
    super(message);
    this.statut = statut;
    if (code) this.code = code;
  }
}

export const ETAPES = ["Analyse", "Chiffrage", "Mémoire", "Pièces", "Dépôt"];
const DOSSIERS_MAX = 1000, MANQUES_MAX = 15, MAX_MONTANT = 1e12;
// état de départ admis, état d'arrivée
const GESTES = {
  deposer: [["cours"], "attente", "Dossier déposé"],
  gagner: [["attente"], "gagne", "Obtenu"],
  perdre: [["attente"], "perdu", "Perdu"],
  sans_suite: [["cours"], "sans_suite", "Sans suite"],
  reprendre: [["attente", "sans_suite"], "cours", "Remis en cours"],
  attendre: [["gagne", "perdu"], "attente", "Remis en attente de réponse"],
};

const propre = (v, max) => String(v ?? "").replace(/[\u0000-\u001f\u007f]/g, " ").replace(/\s+/g, " ").trim().slice(0, max);
const texte = (v, max) => String(v ?? "").replace(/\r\n?/g, "\n").replace(/[\u0000-\u0009\u000b-\u001f\u007f]/g, " ").trim().slice(0, max);
const aujourdhui = () => new Intl.DateTimeFormat("fr-CA", { timeZone: "Europe/Paris" }).format(new Date());

function jour(v, nom, vide = false) {
  const d = String(v ?? "");
  if (vide && !d) return "";
  const t = Date.parse(`${d}T00:00:00Z`);
  if (!/^\d{4}-\d{2}-\d{2}$/.test(d) || Number.isNaN(t) || new Date(t).toISOString().slice(0, 10) !== d) throw new OffreRefusee(`${nom} : date à renseigner.`);
  if (d < "2000" || d > "2100") throw new OffreRefusee(`${nom} : année à vérifier.`);
  return d;
}
function choix(v, liste, nom) {
  const x = String(v ?? "");
  if (!liste.includes(x)) throw new OffreRefusee(`${nom} : choix à vérifier.`);
  return x;
}

function fiche(c) {
  const nom = propre(c?.nom, 120);
  if (!nom) throw new OffreRefusee("Nom du dossier : à renseigner.");
  const heure = String(c.heure ?? "");
  if (heure && !/^([01]\d|2[0-3]):[0-5]\d$/.test(heure)) throw new OffreRefusee("Heure limite à vérifier.");
  const montant = c.montant ?? null;
  if (montant !== null && (!Number.isSafeInteger(montant) || montant <= 0 || montant > MAX_MONTANT)) throw new OffreRefusee("Montant estimé à vérifier.");
  if (!Number.isInteger(c.etape) || !ETAPES[c.etape]) throw new OffreRefusee("Étape à vérifier.");
  if (!Array.isArray(c.manque)) throw new OffreRefusee("Ce qui manque : liste à vérifier.");
  const manque = [...new Set(c.manque.map((x) => propre(x, 100)).filter(Boolean))];
  if (manque.length > MANQUES_MAX) throw new OffreRefusee(`Ce qui manque : ${MANQUES_MAX} lignes au plus.`);
  const visite = choix(c.visite, ["", "non", "a_faire", "faite"], "Visite du site");
  let lien;
  if (String(c.lien ?? "").trim().length > 400) throw new OffreRefusee("Le lien Drive est trop long : copiez-le avec le bouton « Partager » de Google Drive.");
  try { lien = lienDrive(c.lien).lien; } catch (e) { throw new OffreRefusee(e.message); }
  return {
    nom, lot: propre(c.lot, 80), client: propre(c.client, 120), remise: jour(c.remise, "Date de remise"), heure, montant, etape: c.etape, manque,
    visite, visite_le: visite === "a_faire" || visite === "faite" ? jour(c.visite_le, "Date de la visite", true) : "",
    delai: propre(c.delai, 60), penalites: propre(c.penalites, 80), retenue: propre(c.retenue, 40), variantes: choix(c.variantes, ["", "oui", "non"], "Variantes"),
    action: propre(c.action, 200), qui: propre(c.qui, 60), lien, note: texte(c.note, 1000),
  };
}

function exiger(compte) {
  if (!["direction", "conducteur", "secretaire"].includes(compte?.profil) || compte.droits?.appels_offres !== true) throw new OffreRefusee("Accès non autorisé : la direction peut vous ouvrir les appels d'offres.", 403);
}

export async function lireOffres(coffre, compte) {
  exiger(compte);
  const dossiers = (await coffre.offresLister()).map((l) => ({ ...JSON.parse(l.donnees), id: l.id, rev: l.version }));
  return { aujourdhui: aujourdhui(), etapes: ETAPES, droits: { supprimer: compte.profil === "direction" }, dossiers };
}

export async function agirOffre(coffre, compte, corps) {
  exiger(compte);
  if (!/^[a-z0-9]{12}$/.test(String(corps?.cle ?? ""))) throw new OffreRefusee("Cette page est d'une version ancienne. Rechargez-la, puis recommencez.");
  return uneFois(coffre, compte.email, corps, OffreRefusee, (ecrire) => appliquer(coffre, ecrire, compte, corps));
}

async function appliquer(coffre, ecrire, compte, corps) {
  const action = String(corps.action || ""), a = aujourdhui();
  if (action === "creer") {
    if ((await coffre.offresLister()).length >= DOSSIERS_MAX) throw new OffreRefusee(`Limite atteinte : ${DOSSIERS_MAX} dossiers.`);
    const d = { ...fiche(corps.fiche), statut: "cours", depose_le: "", decide_le: "", motif: "" };
    const id = crypto.randomUUID().replace(/-/g, "").slice(0, 12);
    await ecrire.offresEcrire(id, JSON.stringify(d), 0, compte.email);
    await ecrire.noter(compte.email, "Appel d'offres ajouté", d.nom);
    return { id };
  }

  const id = String(corps.id || ""), ligne = await coffre.offresLire(id);
  if (!ligne) throw new OffreRefusee("Ce dossier n'existe plus.", 404);
  if (ligne.version !== corps.rev) throw new OffreRefusee("Ce dossier a changé sur un autre poste. Rien n'a été enregistré : vérifiez, puis recommencez.", 409, "change");
  const d = JSON.parse(ligne.donnees);
  const garder = (suite) => ecrire.offresEcrire(id, JSON.stringify({ ...d, ...suite }), ligne.version, compte.email);

  if (action === "modifier") {
    await garder(fiche(corps.fiche));
    return { id };
  }
  if (action === "supprimer") {
    if (compte.profil !== "direction") throw new OffreRefusee("Seule la direction peut supprimer un dossier. Utilisez plutôt « Ne pas répondre ».", 403);
    await ecrire.offresSupprimer(id, ligne.version);
    await ecrire.noter(compte.email, "Appel d'offres supprimé", d.nom);
    return {};
  }
  if (Object.hasOwn(GESTES, action)) {
    const [depuis, vers, quoi] = GESTES[action];
    if (!depuis.includes(d.statut)) throw new OffreRefusee("Ce dossier n'est plus dans cet état : vérifiez la liste.", 409);
    const suite = { statut: vers, motif: ["perdu", "sans_suite"].includes(vers) ? propre(corps.motif, 200) : "", decide_le: "" };
    if (action === "deposer") {
      suite.depose_le = jour(corps.date, "Date du dépôt");
      if (suite.depose_le > a) throw new OffreRefusee("La date du dépôt ne peut pas être dans le futur.");
    } else if (vers === "cours") suite.depose_le = "";
    else if (vers !== "attente") suite.decide_le = a;
    await garder(suite);
    await ecrire.noter(compte.email, `Appel d'offres : ${quoi.toLowerCase()}`, d.nom);
    return { id };
  }

  if (d.statut !== "cours") throw new OffreRefusee("Ce dossier n'est plus en cours : vérifiez la liste.", 409);
  if (action === "etape") {
    if (!Number.isInteger(corps.etape) || !ETAPES[corps.etape]) throw new OffreRefusee("Étape à vérifier.");
    await garder({ etape: corps.etape });
    return { id };
  }
  if (action === "recu") {
    const objet = propre(corps.objet, 100);
    if (!d.manque.includes(objet)) throw new OffreRefusee("Cette ligne est déjà notée.", 409);
    await garder({ manque: d.manque.filter((x) => x !== objet) });
    return { id };
  }
  if (action === "visite") {
    if (d.visite !== "a_faire") throw new OffreRefusee("Aucune visite n'est à faire pour ce dossier.", 409);
    await garder({ visite: "faite", visite_le: d.visite_le && d.visite_le <= a ? d.visite_le : a });
    return { id };
  }
  throw new OffreRefusee("Action inconnue.");
}
