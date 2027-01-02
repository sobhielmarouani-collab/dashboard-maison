/*
 * Suivi administratif des chantiers : les pièces attendues pour chaque chantier (marché, avenants, ordres de
 * service, assurances et attestations, agréments de sous-traitance, délégations de paiement, PPSPS, OPR,
 * réception, réserves, DOE, DGD, retenues de garantie), leur état, leurs échéances et leur historique.
 *
 * Règles tenues ici, côté serveur :
 *   - une personne limitée à certains chantiers (conducteur de travaux) ne voit et ne modifie que ceux-là :
 *     aucun chantier autorisé = rien ;
 *   - lecture et écriture exigent le droit « suivi_admin » (distinct du droit historique « administratif ») ; le modèle de liste et la suppression d'une pièce
 *     exigent le droit « administration » (direction). Un chef de chantier n'a jamais ces droits ;
 *   - SIGMA ne garde aucun document : seulement un lien vers Google Drive et l'identifiant Drive du fichier ou
 *     du dossier, qui ne change pas quand on le renomme ou le déplace. SIGMA n'ouvre, ne déplace ni ne modifie
 *     rien dans Drive : les permissions restent celles de Google Workspace ;
 *   - retenues de garantie : montant initial, restitutions partielles, reste à restituer, réception, caution
 *     bancaire et mainlevée, relances, justificatifs. Les montants ne sont montrés et modifiés qu'avec le
 *     droit « montants » ; sans lui, on suit les dates et les étapes, jamais les sommes ;
 *   - la date prévisionnelle de restitution est toujours saisie ou confirmée par une personne : le serveur ne
 *     propose qu'une suggestion (réception + un an), jamais une échéance contractuelle imposée ;
 *   - aucune relance n'est envoyée : les échéances sont calculées et listées, rien de plus ;
 *   - chaque création, modification ou suppression est inscrite à l'historique, avec son auteur.
 */
import { uneFois } from "./envois.js";
import { chantiersPermis } from "./comptes.js";

const DROIT = "suivi_admin";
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

/* Les chantiers que ce compte peut suivre : tous, ou seulement ses chantiers autorisés. */
async function chantiers(coffre, compte) {
  const permis = chantiersPermis(compte);
  let l = [];
  try { l = JSON.parse((await coffre.lirePartage("chantiers"))?.valeur || "[]"); } catch {}
  return (Array.isArray(l) ? l : []).filter((c) => c && c.id && c.id !== FG && (!permis || permis.has(String(c.id)))).map((c) => ({ id: String(c.id), nom: String(c.nom || ""), lieu: String(c.lieu || ""), statut: String(c.statut || ""), dossier: /^https:\/\/(drive|docs)\.google\.com\//.test(String(c.dossier || "")) ? String(c.dossier) : "" }));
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
    if (p.effective || chiffres(p, a).soldee) return { cle: "recu", jours: null };
    if (p.prevue) { const j = dans(p.prevue, a); return { cle: j < 0 ? "expire" : j <= BIENTOT ? "bientot" : p.etat, jours: j }; }
    return { cle: p.etat, jours: null };
  }
  if (p.echeance) { const j = dans(p.echeance, a); if (j < 0) return { cle: "expire", jours: j }; if (j <= BIENTOT && p.etat === "recu") return { cle: "bientot", jours: j }; return { cle: p.etat, jours: j }; }
  return { cle: p.etat, jours: null };
}

/* ---------- retenues de garantie ---------- */
const arrondi = (v) => Math.round((Number(v) || 0) * 100) / 100;
const lireRetenue = (p) => { try { const o = JSON.parse(p?.retenue || "{}"); return o && typeof o === "object" && !Array.isArray(o) ? o : {}; } catch { return {}; } };
const plusUnAn = (d) => (jour(d) ? `${Number(d.slice(0, 4)) + 1}${d.slice(4)}`.replace(/-02-29$/, "-02-28") : "");
/* Les chiffres d'une retenue : initial, restitué, reste, et ce qui est échu ou bientôt à réclamer. */
function chiffres(p, a) {
  const r = lireRetenue(p);
  const initial = arrondi(r.montant), restitue = arrondi((r.restitutions || []).reduce((t, x) => t + (Number(x.montant) || 0), 0));
  const restant = Math.max(0, arrondi(initial - restitue));
  const j = p.prevue ? dans(p.prevue, a) : null;
  return { initial, restitue, restant, soldee: initial > 0 && restant === 0, echu: restant > 0 && j !== null && j < 0 ? restant : 0, prochain: restant > 0 && j !== null && j >= 0 && j <= BIENTOT ? restant : 0 };
}
/* Ce qu'une personne voit d'une retenue : toujours les dates et les étapes ; les sommes seulement avec le droit « montants ». */
function retenuePour(p, a, montants) {
  const r = lireRetenue(p), c = chiffres(p, a);
  return {
    reception: r.reception || "", prevue_suggeree: r.reception && !p.prevue ? plusUnAn(r.reception) : "",
    caution: { reference: r.caution?.reference || "", date: r.caution?.date || "", mainlevee: r.caution?.mainlevee || "" },
    relances: (r.relances || []).slice(-20), justificatifs: r.justificatifs || [],
    restitutions: (r.restitutions || []).map((x) => (montants ? x : { id: x.id, date: x.date, note: x.note })),
    ...(montants ? { montant: c.initial, restitue: c.restitue, restant: c.restant } : {}),
    soldee: c.soldee,
  };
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
  const [ch, m, lignes] = await Promise.all([chantiers(coffre, compte), modele(coffre), coffre.suiviLister()]);
  const connus = new Set(ch.map((c) => c.id));
  const montants = !!compte.droits.montants;
  const gardees = lignes.filter((p) => connus.has(p.chantier));
  const pieces = gardees.map((p) => ({ ...presenter(p, a), ...(p.type === "retenue" ? { retenue: retenuePour(p, a, montants) } : {}) }));
  // totaux des retenues : par chantier et pour l'entreprise, réservés au droit « montants »
  let retenues = null;
  if (montants) {
    const z = () => ({ initial: 0, restitue: 0, restant: 0, echu: 0, prochain: 0 });
    const total = z(), par = new Map();
    for (const p of gardees.filter((x) => x.type === "retenue" && x.etat !== "sans_objet")) {
      const c = chiffres(p, a), t = par.get(p.chantier) || z();
      for (const k of Object.keys(t)) { t[k] = arrondi(t[k] + c[k]); total[k] = arrondi(total[k] + c[k]); }
      par.set(p.chantier, t);
    }
    retenues = { total, par_chantier: ch.filter((c) => par.has(c.id)).map((c) => ({ chantier: c.id, nom: c.nom, ...par.get(c.id) })) };
    // donnée financière déjà saisie ailleurs : le marché du chantier, pour aider à contrôler le montant (droit « finances »)
    if (compte.droits.finances) {
      try { const f = new Map((await coffre.anLireFiches()).map((x) => [x.id, Number(x.marche) || 0])); retenues.marches = Object.fromEntries(ch.filter((c) => f.get(c.id) > 0).map((c) => [c.id, f.get(c.id)])); } catch {}
    }
  }
  const noms = Object.fromEntries(ch.map((c) => [c.id, c.nom]));
  return {
    droits: { ecrire: true, modele: !!compte.droits.administration, supprimer: !!compte.droits.administration, montants },
    retenues,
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
  const p = await coffre.suiviLire(String(id || ""));
  const permis = chantiersPermis(compte);
  if (permis && !(p && permis.has(p.chantier))) throw new SuiviRefuse("Accès non autorisé pour ce profil.", 403);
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
/* Un retrait se fait par rang : la page joint la ligne qu'elle affichait, pour ne jamais en retirer une autre. */
const memeLigne = (x, vue) => {
  if (vue && typeof vue === "object" && (x.id !== vue.id || Object.entries(vue).some(([k, v]) => x[k] !== v))) throw new SuiviRefuse("La liste a changé depuis son affichage. Rien n'a été retiré : vérifiez, puis recommencez.", 409);
};
const resume = (p) => `${p.libelle}${p.tiers ? ` (${p.tiers})` : ""}`;

export async function agirSuivi(coffre, compte, corps) {
  exiger(compte);
  return uneFois(coffre, compte.email, corps, SuiviRefuse, (ecrireEnBase) => appliquer(coffre, ecrireEnBase, compte, corps));
}

/* « coffre » lit, « ecrireEnBase » écrit. */
async function appliquer(coffre, ecrireEnBase, compte, corps, essai = 0) {
  const action = String(corps?.action || "");
  const ch = await chantiers(coffre, compte);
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
      await ecrireEnBase.suiviEcrire(p);
      await ecrireEnBase.suiviNoter(p.id, c.id, compte.email, "Pièce attendue", resume(p));
      n++;
    }
    return { ajoutees: n };
  }
  if (action === "creer") {
    const c = ch.find((x) => x.id === String(corps.chantier || ""));
    if (!c) throw new SuiviRefuse("Chantier inconnu.", 404);
    if ((await coffre.suiviLister()).filter((p) => p.chantier === c.id).length >= 200) throw new SuiviRefuse("Ce chantier a déjà 200 pièces suivies.");
    const p = { id: identifiant(), chantier: c.id, ...nettoyer(corps), cree: m, modifie: m, par: compte.email };
    await ecrireEnBase.suiviEcrire(p);
    await ecrireEnBase.suiviNoter(p.id, c.id, compte.email, "Pièce ajoutée", `${resume(p)} : ${ETATS[p.etat]}`);
    return { id: p.id };
  }
  if (action === "modifier") {
    const avant = await coffre.suiviLire(String(corps.id || ""));
    if (!avant || !ch.some((c) => c.id === avant.chantier)) throw new SuiviRefuse("Pièce introuvable.", 404);
    const n = nettoyer(corps, avant);
    const change = ["libelle", "tiers", "etat", "date", "echeance", "prevue", "effective", "lien", "note"].filter((k) => (avant[k] || "") !== n[k]);
    if (!change.length) return {};
    if ((await ecrireEnBase.suiviEcrire({ ...avant, ...n, modifie: m, par: compte.email }, avant)) === false) {
      if (essai < 8) return appliquer(coffre, ecrireEnBase, compte, corps, essai + 1); // changée entre-temps : seuls les champs envoyés s'y appliquent
      throw new SuiviRefuse("Cette pièce est en cours de modification sur un autre poste. Rien n'a été enregistré : recommencez.", 409);
    }
    const NOMS = { libelle: "intitulé", tiers: "entreprise", etat: "état", date: "date", echeance: "échéance", prevue: "restitution prévue", effective: "restitution effective", lien: "lien Drive", note: "note" };
    await ecrireEnBase.suiviNoter(avant.id, avant.chantier, compte.email, "Pièce modifiée", change.map((k) => (k === "etat" ? `état : ${ETATS[avant.etat]} → ${ETATS[n.etat]}` : k === "lien" || k === "note" || k === "libelle" || k === "tiers" ? NOMS[k] : `${NOMS[k]} : ${avant[k] || "—"} → ${n[k] || "—"}`)).join(" ; "));
    return {};
  }
  if (["retenue", "restitution", "restitution_retirer", "relance", "justificatif", "justificatif_retirer"].includes(action)) {
    const p = await coffre.suiviLire(String(corps.id || ""));
    if (!p || p.type !== "retenue" || !ch.some((c) => c.id === p.chantier)) throw new SuiviRefuse("Retenue de garantie introuvable.", 404);
    const r = lireRetenue(p), a = aujourdhui(m);
    // deux lignes identiques d'avant les identifiants ne se distinguent pas : chaque écriture en donne un à celles qui n'en ont pas
    const nommer = (l) => (l || []).map((x) => (x.id ? x : { id: identifiant(), ...x }));
    const ecrire = async (n) => {
      n = { ...n, restitutions: nommer(n.restitutions), justificatifs: nommer(n.justificatifs) };
      if ((await ecrireEnBase.suiviRetenue(p.id, JSON.stringify(n), p)) === false) throw new SuiviRefuse("Cette retenue vient d'être modifiée sur un autre poste. Rien n'a été enregistré : vérifiez, puis recommencez.", 409);
    };
    const noter = (quoi, detail = "") => ecrireEnBase.suiviNoter(p.id, p.chantier, compte.email, quoi, detail);
    const dateOu = (v, defaut = "") => { if (v === undefined || v === "") return defaut; if (!jour(v)) throw new SuiviRefuse("Date illisible : attendu AAAA-MM-JJ."); return v; };
    const somme = (v) => { const n = Number(v); if (!Number.isFinite(n) || n <= 0 || n > 100000000) throw new SuiviRefuse("Montant illisible."); return arrondi(n); };
    if (action === "retenue") {
      const n = { ...r, reception: dateOu(corps.reception, corps.reception === "" ? "" : r.reception || ""), caution: { reference: propre(corps.caution?.reference ?? r.caution?.reference, 60), date: dateOu(corps.caution?.date, corps.caution?.date === "" ? "" : r.caution?.date || ""), mainlevee: dateOu(corps.caution?.mainlevee, corps.caution?.mainlevee === "" ? "" : r.caution?.mainlevee || "") } };
      const change = [];
      if (corps.montant !== undefined) {
        exiger(compte, "montants");
        const nouveau = corps.montant === "" || Number(corps.montant) === 0 ? 0 : somme(corps.montant);
        const restitue = arrondi((r.restitutions || []).reduce((t, x) => t + (Number(x.montant) || 0), 0));
        if (nouveau && nouveau < restitue) throw new SuiviRefuse("Le montant initial ne peut pas être inférieur à ce qui a déjà été restitué.");
        if (nouveau !== arrondi(r.montant)) { n.montant = nouveau; change.push("montant initial"); }
      }
      if (n.reception !== (r.reception || "")) change.push(`réception : ${r.reception || "—"} → ${n.reception || "—"}`);
      if (n.caution.reference !== (r.caution?.reference || "") || n.caution.date !== (r.caution?.date || "")) change.push("caution bancaire");
      if (n.caution.mainlevee !== (r.caution?.mainlevee || "")) change.push(`mainlevée de la caution : ${n.caution.mainlevee || "—"}`);
      if (!change.length) return {};
      await ecrire(n);
      await noter("Retenue de garantie modifiée", change.join(" ; ")); // les sommes ne sont pas écrites dans l'historique
      return {};
    }
    if (action === "restitution") {
      exiger(compte, "montants");
      const c = chiffres(p, a);
      if (!c.initial) throw new SuiviRefuse("Renseignez d'abord le montant initial de la retenue.");
      const montant = somme(corps.montant);
      if (montant > c.restant) throw new SuiviRefuse("Cette restitution dépasse le montant restant à restituer.");
      const d = dateOu(corps.date, a);
      await ecrire({ ...r, restitutions: [...(r.restitutions || []), { date: d, montant, note: propre(corps.note, 120) }].slice(-50) });
      // une restitution qui solde la retenue fixe la date de restitution effective, corrigeable ensuite
      if (montant === c.restant && !p.effective) await ecrireEnBase.suiviEcrire({ ...p, effective: d, modifie: m, par: compte.email });
      await noter(montant === c.restant ? "Restitution : retenue soldée" : "Restitution partielle", `le ${d}`);
      return {};
    }
    if (action === "restitution_retirer") {
      exiger(compte, "administration");
      const l = [...(r.restitutions || [])], i = Number(corps.rang);
      if (!Number.isInteger(i) || !l[i]) throw new SuiviRefuse("Restitution introuvable.", 404);
      memeLigne(l[i], corps.vue);
      const [x] = l.splice(i, 1);
      await ecrire({ ...r, restitutions: l });
      await noter("Restitution retirée", `celle du ${x.date}`);
      return {};
    }
    if (action === "relance") {
      const note = propre(corps.note, 200);
      await ecrire({ ...r, relances: [...(r.relances || []), { date: dateOu(corps.date, a), qui: compte.email, note }].slice(-50) });
      await noter("Relance notée", note); // SIGMA n'envoie rien : la relance est faite par la personne, puis consignée ici
      return {};
    }
    if (action === "justificatif") {
      const l = lienDrive(corps.lien);
      if (!l.lien) throw new SuiviRefuse("Indiquez le lien Google Drive du justificatif.");
      await ecrire({ ...r, justificatifs: [...(r.justificatifs || []), { libelle: propre(corps.libelle, 80) || "Justificatif", lien: l.lien, drive_id: l.drive_id }].slice(-30) });
      await noter("Justificatif ajouté", propre(corps.libelle, 80));
      return {};
    }
    const l = [...(r.justificatifs || [])], i = Number(corps.rang);
    if (!Number.isInteger(i) || !l[i]) throw new SuiviRefuse("Justificatif introuvable.", 404);
    memeLigne(l[i], corps.vue);
    const [x] = l.splice(i, 1);
    await ecrire({ ...r, justificatifs: l });
    await noter("Justificatif retiré", x.libelle);
    return {};
  }
  if (action === "supprimer") {
    exiger(compte, "administration");
    const avant = await coffre.suiviLire(String(corps.id || ""));
    if (!avant || !ch.some((c) => c.id === avant.chantier)) throw new SuiviRefuse("Pièce introuvable.", 404);
    await ecrireEnBase.suiviSupprimer(avant.id);
    await ecrireEnBase.suiviNoter(avant.id, avant.chantier, compte.email, "Pièce supprimée", resume(avant));
    await ecrireEnBase.noter(compte.email, "Pièce supprimée (suivi administratif)", resume(avant));
    return {};
  }
  if (action === "modele") {
    exiger(compte, "administration");
    const l = (Array.isArray(corps.modele) ? corps.modele : []).filter((x) => x && Object.hasOwn(TYPES, x.type)).slice(0, 40).map((x) => ({ type: x.type, libelle: propre(x.libelle, 80) || TYPES[x.type].nom }));
    if (!l.length) throw new SuiviRefuse("Le modèle doit contenir au moins une pièce.");
    await ecrireEnBase.ecrireReglage("suivi:modele", JSON.stringify(l));
    await ecrireEnBase.noter(compte.email, "Modèle de pièces modifié (suivi administratif)", `${l.length} pièces`);
    return {};
  }
  throw new SuiviRefuse("Action inconnue.");
}
