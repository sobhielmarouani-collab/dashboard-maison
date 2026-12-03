/*
 * Suivi administratif des chantiers : les pièces attendues pour chaque chantier (marché, avenants, ordres de
 * service, assurances et attestations, agréments de sous-traitance, délégations de paiement, PPSPS, OPR,
 * réception, réserves, DOE, DGD, retenues de garantie), leur état, leurs échéances et leur historique.
 *
 * Règles tenues ici, côté serveur :
 *   - lecture et écriture exigent le droit « administratif » ; le modèle de liste et la suppression d'une pièce
 *     exigent le droit « administration » (direction). Un chef de chantier n'a jamais ces droits ;
 *   - SIGMA ne garde aucun document : seulement un lien vers Google Drive et l'identifiant Drive du fichier ou
 *     du dossier, qui ne change pas quand on le renomme ou le déplace. SIGMA n'ouvre, ne déplace ni ne modifie
 *     rien dans Drive : les permissions restent celles de Google Workspace ;
 *   - aucun montant n'est enregistré (une retenue de garantie est suivie par ses dates, pas par sa somme) ;
 *   - aucune relance n'est envoyée : les échéances sont calculées et listées, rien de plus ;
 *   - chaque création, modification ou suppression est inscrite à l'historique, avec son auteur.
 */
const DROIT = "administratif";
const FG = "fg";

export class SuiviRefuse extends Error {
  constructor(message, statut = 400) {
    super(message);
    this.statut = statut;
  }
}

export const FAMILLES = { marche: "Marché", sous_traitance: "Sous-traitance", securite: "Sécurité", cloture: "Clôture" };
/* Les types de pièces, leur famille, et si la pièce a une date de validité (elle peut alors expirer). */
export const TYPES = {
  marche: { nom: "Marché signé", famille: "marche" },
  avenant: { nom: "Avenant", famille: "marche" },
  os: { nom: "Ordre de service", famille: "marche" },
  assurance: { nom: "Assurance ou attestation", famille: "marche", validite: true },
  agrement: { nom: "Agrément de sous-traitance", famille: "sous_traitance" },
  delegation: { nom: "Délégation de paiement", famille: "sous_traitance" },
  attestation: { nom: "Attestation du sous-traitant", famille: "sous_traitance", validite: true },
  ppsps: { nom: "PPSPS", famille: "securite" },
  opr: { nom: "OPR", famille: "cloture" },
  reception: { nom: "Réception et procès-verbal", famille: "cloture" },
  reserve: { nom: "Réserves et levées de réserves", famille: "cloture" },
  doe: { nom: "DOE", famille: "cloture" },
  dgd: { nom: "DGD", famille: "cloture" },
  retenue: { nom: "Retenue de garantie", famille: "cloture", restitution: true },
  autre: { nom: "Autre document", famille: "marche" },
};
export const ETATS = { manquant: "Manquant", demande: "Demandé", a_signer: "À signer", recu: "Reçu", sans_objet: "Sans objet" };
/* Liste de départ d'un chantier, tant que la direction n'a pas enregistré la sienne. */
const MODELE = ["marche", "os", "assurance", "ppsps", "opr", "reception", "reserve", "doe", "dgd", "retenue"].map((type) => ({ type, libelle: TYPES[type].nom }));
const BIENTOT = 30; // jours avant l'échéance à partir desquels une pièce est signalée

const propre = (v, max) => String(v ?? "").replace(/[\u0000-\u001f\u007f]/g, " ").replace(/\s+/g, " ").trim().slice(0, max);
const jour = (v) => (/^\d{4}-\d{2}-\d{2}$/.test(String(v || "")) && !Number.isNaN(Date.parse(`${v}T00:00:00Z`)) ? String(v) : "");
const aujourdhui = (maintenant = Date.now()) => new Intl.DateTimeFormat("fr-CA", { timeZone: "Europe/Paris" }).format(new Date(maintenant));
const dans = (date, a) => Math.round((Date.parse(`${date}T00:00:00Z`) - Date.parse(`${a}T00:00:00Z`)) / 86400000);

function exiger(compte, droit = DROIT) {
  if (!compte?.droits?.[droit]) throw new SuiviRefuse("Accès non autorisé pour ce profil.", 403);
}

/*
 * Un lien vers Google Drive et rien d'autre. On en tire l'identifiant Drive (dossier ou fichier), gardé à part :
 * il reste valable si le document est renommé ou déplacé.
 */
export function lienDrive(valeur) {
  const v = propre(valeur, 400);
  if (!v) return { lien: "", drive_id: "" };
  let u;
  try { u = new URL(v); } catch { throw new SuiviRefuse("Le lien doit être une adresse Google Drive complète (https://…)."); }
  if (u.protocol !== "https:" || !["drive.google.com", "docs.google.com"].includes(u.hostname)) throw new SuiviRefuse("Seuls les liens Google Drive sont acceptés.");
  const m = u.pathname.match(/\/(?:folders|d)\/([A-Za-z0-9_-]{10,})/);
  const id = m ? m[1] : /^[A-Za-z0-9_-]{10,}$/.test(u.searchParams.get("id") || "") ? u.searchParams.get("id") : "";
  return { lien: u.toString(), drive_id: id };
}

async function chantiers(coffre) {
  let l = [];
  try { l = JSON.parse((await coffre.lirePartage("chantiers"))?.valeur || "[]"); } catch {}
  return (Array.isArray(l) ? l : []).filter((c) => c && c.id && c.id !== FG).map((c) => ({ id: String(c.id), nom: String(c.nom || ""), lieu: String(c.lieu || ""), statut: String(c.statut || ""), dossier: /^https:\/\/(drive|docs)\.google\.com\//.test(String(c.dossier || "")) ? String(c.dossier) : "" }));
}

async function modele(coffre) {
  let m = null;
  try { m = JSON.parse((await coffre.lireReglage("suivi:modele")) || "null"); } catch {}
  const l = (Array.isArray(m) ? m : []).filter((x) => x && TYPES[x.type]).map((x) => ({ type: x.type, libelle: propre(x.libelle, 80) || TYPES[x.type].nom }));
  return l.length ? l : MODELE;
}

/* L'état montré : celui qui est saisi, corrigé par l'échéance (une pièce reçue dont la validité est passée est expirée). */
export function situation(p, a = aujourdhui()) {
  if (p.etat === "sans_objet") return { cle: "sans_objet", jours: null };
  if (p.type === "retenue") {
    if (p.effective) return { cle: "recu", jours: null };
    if (p.prevue) { const j = dans(p.prevue, a); return { cle: j < 0 ? "expire" : j <= BIENTOT ? "bientot" : p.etat, jours: j }; }
    return { cle: p.etat, jours: null };
  }
  if (p.echeance) { const j = dans(p.echeance, a); if (j < 0) return { cle: "expire", jours: j }; if (j <= BIENTOT && p.etat === "recu") return { cle: "bientot", jours: j }; return { cle: p.etat, jours: j }; }
  return { cle: p.etat, jours: null };
}

const presenter = (p, a) => ({ id: p.id, chantier: p.chantier, type: p.type, famille: TYPES[p.type]?.famille || "marche", libelle: p.libelle, tiers: p.tiers, etat: p.etat, date: p.date, echeance: p.echeance, prevue: p.prevue, effective: p.effective, lien: p.lien, drive_id: p.drive_id, note: p.note, modifie: p.modifie, par: p.par, situation: situation(p, a) });

/* Ce qui demande une action, du plus pressé au moins pressé. Sert à l'écran et, plus tard, aux relances du moteur proactif. */
export function aTraiter(pieces, noms = {}) {
  const l = [];
  for (const p of pieces) {
    const s = p.situation, ch = noms[p.chantier] || "";
    const qui = p.tiers ? ` · ${p.tiers}` : "";
    if (s.cle === "expire") l.push({ piece: p.id, chantier: p.chantier, chantier_nom: ch, niveau: "critique", texte: p.type === "retenue" ? `Retenue de garantie à récupérer${qui}` : `${p.libelle} expiré${qui}`, detail: p.type === "retenue" ? `Restitution prévue le ${p.prevue}` : `Échéance dépassée depuis ${-s.jours} jour${-s.jours > 1 ? "s" : ""}`, jours: s.jours });
    else if (s.cle === "manquant" && ["agrement", "delegation", "ppsps", "attestation", "assurance"].includes(p.type)) l.push({ piece: p.id, chantier: p.chantier, chantier_nom: ch, niveau: "critique", texte: `${p.libelle} manquant${qui}`, detail: "À obtenir avant intervention", jours: null });
    else if (s.cle === "bientot") l.push({ piece: p.id, chantier: p.chantier, chantier_nom: ch, niveau: "important", texte: p.type === "retenue" ? `Retenue de garantie${qui}` : `${p.libelle}${qui}`, detail: p.type === "retenue" ? `Restitution prévue dans ${s.jours} jour${s.jours > 1 ? "s" : ""}` : `Expire dans ${s.jours} jour${s.jours > 1 ? "s" : ""}`, jours: s.jours });
    else if (s.cle === "a_signer") l.push({ piece: p.id, chantier: p.chantier, chantier_nom: ch, niveau: "important", texte: `${p.libelle} à faire signer${qui}`, detail: p.date ? `Daté du ${p.date}` : "", jours: null });
    else if (s.cle === "demande") l.push({ piece: p.id, chantier: p.chantier, chantier_nom: ch, niveau: "information", texte: `${p.libelle} demandé${qui}`, detail: "En attente de réception", jours: null });
  }
  const ordre = { critique: 0, important: 1, information: 2 };
  return l.sort((x, y) => ordre[x.niveau] - ordre[y.niveau] || (x.jours ?? 9999) - (y.jours ?? 9999));
}

export async function lireSuivi(coffre, compte, maintenant = Date.now()) {
  exiger(compte);
  const a = aujourdhui(maintenant);
  const [ch, m, lignes] = await Promise.all([chantiers(coffre), modele(coffre), coffre.suiviLister()]);
  const connus = new Set(ch.map((c) => c.id));
  const pieces = lignes.filter((p) => connus.has(p.chantier)).map((p) => presenter(p, a));
  const noms = Object.fromEntries(ch.map((c) => [c.id, c.nom]));
  return {
    droits: { ecrire: true, modele: !!compte.droits.administration, supprimer: !!compte.droits.administration },
    aujourdhui: a,
    familles: FAMILLES,
    types: Object.fromEntries(Object.entries(TYPES).map(([k, t]) => [k, { nom: t.nom, famille: t.famille, validite: !!t.validite, restitution: !!t.restitution }])),
    etats: ETATS,
    modele: m,
    chantiers: ch.map((c) => {
      const l = pieces.filter((p) => p.chantier === c.id && p.etat !== "sans_objet");
      const recues = l.filter((p) => p.situation.cle === "recu" || p.situation.cle === "bientot").length;
      return { ...c, attendues: l.length, recues, manquantes: l.filter((p) => ["manquant", "demande"].includes(p.situation.cle)).length, a_signer: l.filter((p) => p.situation.cle === "a_signer").length, expirees: l.filter((p) => p.situation.cle === "expire").length, completude: l.length ? Math.round((recues / l.length) * 100) : null };
    }),
    pieces,
    a_traiter: aTraiter(pieces, noms),
  };
}

export async function lireHistoriqueSuivi(coffre, compte, id) {
  exiger(compte);
  return { historique: await coffre.suiviHistorique(String(id || "")) };
}

function nettoyer(corps, avant = {}) {
  const type = Object.hasOwn(TYPES, corps.type) ? corps.type : avant.type;
  if (!type) throw new SuiviRefuse("Type de pièce inconnu.");
  const etat = corps.etat === undefined ? avant.etat || "manquant" : Object.hasOwn(ETATS, corps.etat) ? corps.etat : null;
  if (!etat) throw new SuiviRefuse("État inconnu.");
  const d = (cle) => (corps[cle] === undefined ? avant[cle] || "" : jour(corps[cle]));
  for (const cle of ["date", "echeance", "prevue", "effective"]) if (corps[cle] && !jour(corps[cle])) throw new SuiviRefuse("Date illisible : attendu AAAA-MM-JJ.");
  const l = corps.lien === undefined ? { lien: avant.lien || "", drive_id: avant.drive_id || "" } : lienDrive(corps.lien);
  return {
    type,
    libelle: propre(corps.libelle ?? avant.libelle, 80) || TYPES[type].nom,
    tiers: propre(corps.tiers ?? avant.tiers, 60),
    etat,
    date: d("date"), echeance: d("echeance"), prevue: TYPES[type].restitution ? d("prevue") : "", effective: TYPES[type].restitution ? d("effective") : "",
    lien: l.lien, drive_id: l.drive_id,
    note: propre(corps.note ?? avant.note, 300),
  };
}

const identifiant = () => crypto.randomUUID().replace(/-/g, "").slice(0, 16);
const resume = (p) => `${p.libelle}${p.tiers ? ` (${p.tiers})` : ""}`;

export async function agirSuivi(coffre, compte, corps) {
  exiger(compte);
  const action = String(corps?.action || "");
  const ch = await chantiers(coffre);
  const m = Date.now();
  if (action === "initialiser") {
    // pose sur un chantier les pièces du modèle qui n'y sont pas encore ; n'efface et ne remplace jamais rien
    const c = ch.find((x) => x.id === String(corps.chantier || ""));
    if (!c) throw new SuiviRefuse("Chantier inconnu.", 404);
    const deja = (await coffre.suiviLister()).filter((p) => p.chantier === c.id);
    let n = 0;
    for (const x of await modele(coffre)) {
      if (deja.some((p) => p.type === x.type && p.libelle === x.libelle)) continue;
      const p = { id: identifiant(), chantier: c.id, ...nettoyer({ type: x.type, libelle: x.libelle, etat: "manquant" }), cree: m, modifie: m, par: compte.email };
      await coffre.suiviEcrire(p);
      await coffre.suiviNoter(p.id, c.id, compte.email, "Pièce attendue", resume(p));
      n++;
    }
    return { ajoutees: n };
  }
  if (action === "creer") {
    const c = ch.find((x) => x.id === String(corps.chantier || ""));
    if (!c) throw new SuiviRefuse("Chantier inconnu.", 404);
    if ((await coffre.suiviLister()).filter((p) => p.chantier === c.id).length >= 200) throw new SuiviRefuse("Ce chantier a déjà 200 pièces suivies.");
    const p = { id: identifiant(), chantier: c.id, ...nettoyer(corps), cree: m, modifie: m, par: compte.email };
    await coffre.suiviEcrire(p);
    await coffre.suiviNoter(p.id, c.id, compte.email, "Pièce ajoutée", `${resume(p)} : ${ETATS[p.etat]}`);
    return { id: p.id };
  }
  if (action === "modifier") {
    const avant = await coffre.suiviLire(String(corps.id || ""));
    if (!avant || !ch.some((c) => c.id === avant.chantier)) throw new SuiviRefuse("Pièce introuvable.", 404);
    const n = nettoyer(corps, avant);
    const change = ["libelle", "tiers", "etat", "date", "echeance", "prevue", "effective", "lien", "note"].filter((k) => (avant[k] || "") !== n[k]);
    if (!change.length) return {};
    await coffre.suiviEcrire({ ...avant, ...n, modifie: m, par: compte.email });
    const NOMS = { libelle: "intitulé", tiers: "entreprise", etat: "état", date: "date", echeance: "échéance", prevue: "restitution prévue", effective: "restitution effective", lien: "lien Drive", note: "note" };
    await coffre.suiviNoter(avant.id, avant.chantier, compte.email, "Pièce modifiée", change.map((k) => (k === "etat" ? `état : ${ETATS[avant.etat]} → ${ETATS[n.etat]}` : k === "lien" || k === "note" || k === "libelle" || k === "tiers" ? NOMS[k] : `${NOMS[k]} : ${avant[k] || "—"} → ${n[k] || "—"}`)).join(" ; "));
    return {};
  }
  if (action === "supprimer") {
    exiger(compte, "administration");
    const avant = await coffre.suiviLire(String(corps.id || ""));
    if (!avant) throw new SuiviRefuse("Pièce introuvable.", 404);
    await coffre.suiviSupprimer(avant.id);
    await coffre.suiviNoter(avant.id, avant.chantier, compte.email, "Pièce supprimée", resume(avant));
    await coffre.noter(compte.email, "Pièce supprimée (suivi administratif)", resume(avant));
    return {};
  }
  if (action === "modele") {
    exiger(compte, "administration");
    const l = (Array.isArray(corps.modele) ? corps.modele : []).filter((x) => x && Object.hasOwn(TYPES, x.type)).slice(0, 40).map((x) => ({ type: x.type, libelle: propre(x.libelle, 80) || TYPES[x.type].nom }));
    if (!l.length) throw new SuiviRefuse("Le modèle doit contenir au moins une pièce.");
    await coffre.ecrireReglage("suivi:modele", JSON.stringify(l));
    await coffre.noter(compte.email, "Modèle de pièces modifié (suivi administratif)", `${l.length} pièces`);
    return {};
  }
  throw new SuiviRefuse("Action inconnue.");
}
