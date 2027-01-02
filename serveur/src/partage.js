/*
 * Listes partagées entre les postes : chantiers, alertes, affectations, livraisons, planning…
 * Chaque liste est un petit tableau gardé dans le Coffre. Pour chacune, le droit exigé est vérifié ici,
 * côté serveur, en lecture comme en écriture. Tout ce qui arrive est nettoyé champ par champ :
 * rien d'autre que les champs prévus n'est enregistré.
 */
const texte = (max = 80, requis = false) => ({ type: "texte", max, requis });
const choix = (...valeurs) => ({ type: "choix", valeurs });
const nombre = (min, max) => ({ type: "nombre", min, max });
const date = (requis = false) => ({ type: "date", requis });
const lien = () => ({ type: "lien" });

export const LISTES = {
  chantiers: { droit: "chantiers", champs: { nom: texte(60, true), lieu: texte(60), avancement: nombre(0, 100), statut: choix("en_cours", "preparation", "finition", "arret", "termine"), dossier: lien(), photo: nombre(0, 9999999999999) } }, // photo : repère de version de l'image gardée à part (table photos), 0 = pas d'image
  // raccourcis vers les dossiers de l'entreprise : lisibles par tous les comptes (sauf les lignes réservées à la direction), modifiables par la direction seule
  dossiers: {
    droit: null,
    ecriture: "administration",
    champs: { nom: texte(40, true), detail: texte(60), lien: lien(), icone: choix("dossier", "bouclier", "document", "casque", "personnes", "plan", "boite"), acces: choix("tous", "direction") },
    visible: (compte, ligne) => compte.profil === "direction" || ligne.acces !== "direction",
  },
  alertes: { droit: "chantiers", champs: { chantier: texte(60, true), texte: texte(200, true), niveau: choix("bloquant", "attention") } },
  planning: { droit: "chantiers", champs: { chantier: texte(60, true), lot: texte(60, true), debut: date(true), fin: date(true) } },
  affectations: { droit: "affectations", champs: { equipe: texte(60, true), chantier: texte(60, true), effectif: nombre(0, 99) } },
  livraisons: { droit: "livraisons", champs: { date: date(true), fournisseur: texte(60), materiaux: texte(100, true), chantier: texte(60), statut: choix("prevue", "confirmee", "retard", "livree") } },
};
const LIGNES_MAX = 200;

export class PartageRefuse extends Error {
  constructor(message, statut = 400) {
    super(message);
    this.statut = statut;
  }
}

function nettoyerLigne(champs, brut, rang) {
  const ligne = { id: /^[a-z0-9]{6,16}$/.test(String(brut?.id || "")) ? String(brut.id) : crypto.randomUUID().replace(/-/g, "").slice(0, 12) };
  for (const [cle, c] of Object.entries(champs)) {
    const v = brut?.[cle];
    if (c.type === "texte") {
      const t = String(v ?? "").replace(/[\u0000-\u001f<>]/g, " ").replace(/\s+/g, " ").trim().slice(0, c.max);
      if (c.requis && !t) throw new PartageRefuse(`Ligne ${rang} : « ${cle} » est vide.`);
      ligne[cle] = t;
    } else if (c.type === "choix") {
      ligne[cle] = c.valeurs.includes(v) ? v : c.valeurs[0];
    } else if (c.type === "nombre") {
      const n = Math.round(Number(v));
      ligne[cle] = Number.isFinite(n) ? Math.min(c.max, Math.max(c.min, n)) : c.min;
    } else if (c.type === "lien") {
      // seul un lien https est gardé (dossier Google Drive, par exemple)
      const t = String(v ?? "").trim().slice(0, 300);
      ligne[cle] = /^https:\/\/[^\s<>"'`]+$/.test(t) ? t : "";
    } else if (c.type === "date") {
      const t = String(v ?? "");
      const ok = /^\d{4}-\d{2}-\d{2}$/.test(t) && !Number.isNaN(Date.parse(t));
      if (!ok && (c.requis || t)) throw new PartageRefuse(`Ligne ${rang} : date invalide.`);
      ligne[cle] = ok ? t : "";
    }
  }
  return ligne;
}

/* Une liste illisible n'est jamais prise pour une liste vide : y ajouter une ligne effacerait toutes les autres. */
function decoder(l) {
  let lignes = [];
  try {
    if (l) lignes = JSON.parse(l.valeur);
  } catch {
    lignes = null;
  }
  if (!Array.isArray(lignes)) throw new PartageRefuse("Cette liste est illisible sur le serveur. Rien n'a été modifié : prévenez le responsable de Sigmabat.", 500);
  return lignes;
}

async function lireListe(coffre, cle) {
  const l = await coffre.lirePartage(cle);
  return { lignes: decoder(l), modifie: l?.modifie || null };
}

/*
 * Relit la liste, applique la modification et n'enregistre que si personne n'a écrit entre-temps ; sinon recommence
 * sur la liste à jour. « modifier » reçoit les lignes actuelles et renvoie les nouvelles.
 */
export async function modifierListe(coffre, cle, auteur, modifier, suites = () => []) {
  for (let essai = 0; essai < 8; essai++) {
    const l = await coffre.lirePartage(cle);
    const avant = decoder(l), lignes = modifier(avant);
    if (lignes.length > LIGNES_MAX) throw new PartageRefuse(`Liste trop longue : ${LIGNES_MAX} lignes au plus.`);
    const ecrite = await coffre.remplacerPartage(cle, l?.valeur ?? null, JSON.stringify(lignes), auteur, suites(avant));
    if (ecrite?.supprimee) throw Object.assign(new PartageRefuse(`${nomDe(lignes.find((x) => x.id === ecrite.supprimee))} a été supprimé entre-temps. Rien n'a été enregistré. Pour le remettre, enregistrez-le de nouveau.`, 409), { supprimee: true });
    if (ecrite) return;
  }
  throw new PartageRefuse("Trop de modifications en même temps. Recommencez dans un instant.", 409);
}

export const listeChantiersBrute = async (coffre) => (await lireListe(coffre, "chantiers")).lignes;

const simple = (t) => String(t || "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, " ").trim();

/*
 * Portée d'un chef de chantier : identifiants et noms des chantiers qui lui sont affectés.
 * Renvoie null pour les autres profils (pas de restriction par chantier).
 */
export async function porteeChantiers(coffre, compte) {
  if (!Array.isArray(compte?.chantiers)) return null;
  const tous = await listeChantiersBrute(coffre).catch(() => []); // liste illisible : aucun chantier montré
  const miens = tous.filter((c) => compte.chantiers.includes(c.id));
  return { ids: new Set(miens.map((c) => c.id)), noms: new Set(miens.map((c) => simple(c.nom)).filter(Boolean)) };
}

/* Ne garde que les lignes des chantiers affectés. Les autres listes de l'entreprise ne sont pas montrées. */
function limiter(cle, lignes, portee) {
  if (cle === "chantiers") return lignes.filter((c) => portee.ids.has(c.id));
  if (LISTES[cle].champs.chantier) return lignes.filter((x) => portee.noms.has(simple(x.chantier)));
  return [];
}

/* Listes demandées, limitées à celles que la personne a le droit de lire. */
export async function lirePartage(coffre, compte, cles) {
  const listes = {};
  const refuses = [];
  const portee = await porteeChantiers(coffre, compte);
  for (const cle of cles) {
    const def = LISTES[cle];
    if (!def) continue;
    if (def.droit && !compte.droits[def.droit]) {
      refuses.push(cle);
      continue;
    }
    let lignes, modifie;
    try {
      ({ lignes, modifie } = await lireListe(coffre, cle));
    } catch (e) {
      console.error("Liste illisible :", cle);
      refuses.push(cle);
      continue;
    }
    if (def.visible) lignes = lignes.filter((x) => def.visible(compte, x));
    if (portee) lignes = limiter(cle, lignes, portee);
    listes[cle] = { lignes, modifie };
  }
  return { listes, refuses };
}

const CONFLIT = "a été modifié entre-temps sur un autre poste. Rien n'a été enregistré : vérifiez la liste à jour, puis recommencez.";
const nomDe = (l) => `« ${l.nom || l.texte || l.lot || l.equipe || l.materiaux || "cette ligne"} »`;

/*
 * Une ligne à la fois : { apres } ajoute, { avant, apres } modifie, { avant, apres: null } supprime.
 * « avant » est la ligne telle que la personne l'a vue. Seuls les champs qu'elle a changés sont écrits ; si l'un d'eux
 * a changé ailleurs depuis, rien n'est écrasé et la demande est refusée.
 */
function appliquer(champs, lignes, { avant, apres }) {
  const id = String(avant?.id || apres?.id || "");
  const i = lignes.findIndex((l) => l.id === id);
  const actuelle = lignes[i] && nettoyerLigne(champs, lignes[i], i + 1);
  const cles = Object.keys(champs);
  if (!avant) {
    const neuve = nettoyerLigne(champs, apres, lignes.length + 1);
    if (!actuelle) return [...lignes, neuve];
    if (cles.every((k) => actuelle[k] === neuve[k])) return lignes; // même ajout reçu deux fois après une coupure
    throw new PartageRefuse(`${nomDe(actuelle)} ${CONFLIT}`, 409);
  }
  const vue = nettoyerLigne(champs, avant, i + 1);
  if (!apres) {
    if (!actuelle) return lignes;
    if (cles.some((k) => actuelle[k] !== vue[k])) throw new PartageRefuse(`${nomDe(actuelle)} ${CONFLIT}`, 409);
    return lignes.filter((l) => l.id !== id);
  }
  if (!actuelle) throw new PartageRefuse(`${nomDe(vue)} a été supprimé entre-temps sur un autre poste. Rien n'a été enregistré.`, 409);
  const voulue = nettoyerLigne(champs, { ...apres, id }, i + 1);
  const changes = cles.filter((k) => voulue[k] !== vue[k]);
  if (changes.some((k) => actuelle[k] !== vue[k] && actuelle[k] !== voulue[k])) throw new PartageRefuse(`${nomDe(actuelle)} ${CONFLIT}`, 409);
  return lignes.map((l) => (l.id === id ? { ...actuelle, ...Object.fromEntries(changes.map((k) => [k, voulue[k]])) } : l));
}

/* Applique des changements ligne par ligne, après vérification du droit. La liste entière n'est jamais remplacée. */
export async function ecrirePartage(coffre, compte, corps) {
  const cle = String(corps?.cle || "");
  const def = LISTES[cle];
  if (!def) throw new PartageRefuse("Liste inconnue.", 404);
  if (!compte.droits[def.ecriture || def.droit]) throw new PartageRefuse("Accès non autorisé pour ce profil.", 403);
  if (Array.isArray(compte.chantiers)) throw new PartageRefuse("Cette liste se modifie depuis le poste du conducteur de travaux ou de la direction.", 403);
  // une page ouverte avant la mise à jour envoie encore toute la liste : l'accepter effacerait ce qu'elle n'a pas vu
  if (corps.lignes) throw new PartageRefuse("Cette page est ancienne : rechargez-la, puis recommencez. Rien n'a été enregistré.", 409);
  const objet = (x) => x && typeof x === "object" && !Array.isArray(x);
  const changements = Array.isArray(corps.changements) ? corps.changements : [];
  if (!changements.length || changements.length > LIGNES_MAX || !changements.every((c) => objet(c) && (objet(c.avant) || !c.avant) && (objet(c.apres) || (c.avant && c.apres === null)))) throw new PartageRefuse("Modification invalide.");
  // l'image et la trace au journal partent avec la ligne : une suppression interrompue n'est jamais faite à moitié
  const suites = (lignes) => changements.filter((c) => !c.apres && lignes.some((l) => l.id === String(c.avant.id))).flatMap((c) => [
    ...(cle === "chantiers" && ID_LIGNE.test(c.avant.id) ? [["supprimerPhoto", [c.avant.id]]] : []),
    ["noter", [compte.email, "Ligne supprimée", `${cle} : ${JSON.stringify(nettoyerLigne(def.champs, c.avant, 1))}`]], // de quoi la ressaisir
  ]);
  await modifierListe(coffre, cle, compte.email, (lignes) => changements.reduce((l, c) => appliquer(def.champs, l, c), lignes), suites);
}

/*
 * Images des chantiers : une vignette par chantier, gardée à part de la liste pour ne pas l'alourdir.
 * Même droit que la liste des chantiers, en lecture comme en écriture.
 */
const PHOTO_MAX = 150000; // caractères : la page réduit l'image avant l'envoi
const ID_LIGNE = /^[a-z0-9]{6,16}$/;

const idsChantiers = async (coffre) => (await lireListe(coffre, "chantiers")).lignes.map((x) => x.id);

export async function lirePhotos(coffre, compte, ids) {
  if (!compte.droits[LISTES.chantiers.droit]) throw new PartageRefuse("Accès non autorisé pour ce profil.", 403);
  const portee = await porteeChantiers(coffre, compte);
  const propres = ids.filter((i) => ID_LIGNE.test(i) && (!portee || portee.ids.has(i))).slice(0, 12);
  return { photos: propres.length ? await coffre.lirePhotos(propres) : {} };
}

export async function ecrirePhoto(coffre, compte, corps) {
  if (!compte.droits[LISTES.chantiers.droit] || Array.isArray(compte.chantiers)) throw new PartageRefuse("Accès non autorisé pour ce profil.", 403);
  const id = String(corps?.id || "");
  if (!ID_LIGNE.test(id) || !(await idsChantiers(coffre)).includes(id)) throw new PartageRefuse("Chantier inconnu.", 404);
  const image = String(corps?.image || "");
  if (!image) {
    await coffre.supprimerPhoto(id);
    return { ok: true };
  }
  if (image.length > PHOTO_MAX || !/^data:image\/(jpeg|webp|png);base64,[A-Za-z0-9+/]+=*$/.test(image)) throw new PartageRefuse("Image refusée : format ou taille non acceptés.");
  await coffre.ecrirePhoto(id, image, compte.email);
  return { ok: true };
}
