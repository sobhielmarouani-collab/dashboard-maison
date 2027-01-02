/*
 * Facturation : ce que les clients doivent encore, les relances, et les chantiers à facturer dans le mois.
 *
 * Règles tenues ici, côté serveur :
 *   - les factures et les règlements viennent de ProGBat, en lecture seule. SIGMA n'établit et ne modifie aucune facture ;
 *     il ne garde que le suivi (échanges, chantier relié, « rien à facturer ») ;
 *   - ouverte à la direction, et aux secrétaires et conducteurs qui ont le droit « facturation » ; un conducteur ne voit et ne
 *     traite que ses chantiers autorisés, et ne relie aucun chantier ProGBat. Sans le droit « montants », aucune somme ne sort d'ici et aucune relance ne se prépare ;
 *   - première relance à partir de 5 jours de retard, puis une tous les 10 jours ; après trois relances le dossier revient à la
 *     direction, seule à pouvoir en autoriser d'autres. Pas de relance pendant un litige ou avant la date d'une promesse ;
 *     une promesse non tenue est signalée dès le lendemain, mais ne raccourcit pas ces délais ;
 *   - aucune relance n'est envoyée : au plus, un brouillon est déposé dans le Gmail de la personne qui la prépare ;
 *   - l'état d'une facture se déduit toujours de ses échanges : retirer une ligne notée par erreur remet l'état d'avant.
 */
import { AgendaNonRelie } from "./agenda.js";
import { chantiersPermis, listerComptes } from "./comptes.js";
import { uneFois } from "./envois.js";
import { creerBrouillon } from "./gmail.js";
import { estEssai } from "./essai.js";
import { lireFactures, ProgbatNonConfigure } from "./progbat.js";

export const DELAI_PREMIERE = 5, DELAI_SUIVANTE = 10, RELANCES_MAX = 3;
const ECHANGES_MAX = 200;

export class FacturationRefuse extends Error {
  constructor(message, statut = 400, code) {
    super(message);
    this.statut = statut;
    this.code = code;
  }
}

const aujourdhui = () => new Intl.DateTimeFormat("fr-CA", { timeZone: "Europe/Paris" }).format(new Date());
const plus = (jour, n) => new Date(Date.parse(`${jour}T00:00:00Z`) + n * 864e5).toISOString().slice(0, 10);
const ecart = (a, b) => Math.round((Date.parse(`${a}T00:00:00Z`) - Date.parse(`${b}T00:00:00Z`)) / 864e5);
const estJour = (v) => /^\d{4}-\d{2}-\d{2}$/.test(String(v ?? "")) && !Number.isNaN(Date.parse(`${v}T00:00:00Z`)) && plus(v, 0) === v;
const jourDe = (v) => (estJour(String(v ?? "").slice(0, 10)) ? String(v).slice(0, 10) : "");
const jourFr = (j) => j.split("-").reverse().join("/");
const propre = (v, max) => String(v ?? "").replace(/[\u0000-\u001f\u007f]/g, " ").replace(/\s+/g, " ").trim().slice(0, max);
const cents = (v) => Math.round((Number(v) || 0) * 100);
const euros = (c) => `${(c / 100).toLocaleString("fr-FR", { minimumFractionDigits: 2, maximumFractionDigits: 2 })} €`;
const memeNom = (v) => propre(v, 200).normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, " ").trim();
const estAvoir = (f) => /credit/.test(f.type || "");
const estBrouillon = (f) => !f.validated || String(f.code || "").startsWith("$");
const lireJson = (t) => { try { return JSON.parse(t) || {}; } catch { return {}; } };

function exiger(compte) {
  if (!["direction", "secretaire", "conducteur"].includes(compte?.profil) || compte.droits?.facturation !== true) throw new FacturationRefuse("Accès non autorisé : la direction peut vous ouvrir la facturation.", 403);
}

// une tâche donnée à quelqu'un d'autre suit la règle des tâches (voir taches.js)
const peutDemander = (compte) => compte.profil === "direction" || compte.droits.communication === true;

/* ---------- règles de relance ---------- */

/* L'état d'une facture en retard ou à venir, d'après ses échanges (du plus ancien au plus récent) et la date du jour. */
export function etatDe(echanges, echeance, a) {
  const l = echanges.filter((x) => !x.annule);
  const dernier = (...types) => l.findLast((x) => types.includes(x.type));
  const depuis = l.findLastIndex((x) => x.type === "reprise");
  const relances = l.slice(depuis + 1).filter((x) => x.type === "relance"), derniere = l.findLast((x) => x.type === "relance");
  const retard = echeance ? Math.max(0, ecart(a, echeance)) : 0;
  const promesse = dernier("promesse"), n = relances.length;
  const manquee = !!promesse && promesse.pour < a && (!derniere || derniere.date <= promesse.pour);
  const etat = (code, texte, detail = "", relancable = false) => ({ code, texte, detail, relancable, retard, relances: n, manquee, promise: manquee ? promesse.pour : "" });
  if (dernier("litige", "litige_fin")?.type === "litige") return etat("litige", "Pas de relance tant que le litige est ouvert", "Suivi par la direction");
  if (promesse && promesse.pour >= a) return etat("promis", `Vérifier le règlement le ${jourFr(promesse.pour)}`, `Promesse notée le ${jourFr(promesse.date)}`);
  if (!echeance) return etat("sans_echeance", "Échéance à compléter dans ProGBat");
  if (!retard) return etat("a_venir", `Rien à faire avant le ${jourFr(echeance)}`);
  if (n >= RELANCES_MAX) return etat("direction", "Décision de la direction", `${n} relances sans règlement`);
  const des = !derniere ? plus(echeance, DELAI_PREMIERE) : depuis >= 0 && !n ? (derniere.date === a ? plus(a, 1) : a) : plus(derniere.date, DELAI_SUIVANTE);
  const detail = manquee ? `Promesse du ${jourFr(promesse.pour)} non tenue` : derniere ? `Dernière relance le ${jourFr(derniere.date)}` : "Aucune relance pour l'instant";
  return des <= a ? etat("a_relancer", `Relance ${n + 1} à envoyer`, detail, true) : etat("attente", `Relance ${n + 1} à partir du ${jourFr(des)}`, detail);
}

/* Une relance ne se retire que par la direction ; une promesse, un litige ou une reprise, par la direction ou la personne qui l'a noté. */
const peutRetirer = (compte, x) => compte.profil === "direction" || (x.type !== "relance" && (x.type === "appel" || x.qui === compte.email));

/* Texte proposé, à relire. Le ton se durcit un peu, jamais de menace ni de pénalité calculée. */
function modele(f, n) {
  const quoi = `la facture ${f.numero} du ${jourFr(f.emise)}${f.objet || f.chantier ? ` (${[f.chantier, f.objet.replace(/^[A-Z](?=[a-z])/, (c) => c.toLowerCase())].filter(Boolean).join(", ")})` : ""}`;
  const debut = n === 1 ? `Sauf erreur de notre part, ${quoi} reste due pour ${euros(f.reste)} TTC. Elle était à régler le ${jourFr(f.echeance)}.`
    : `Malgré ${n === 2 ? "notre relance" : "nos relances"}, ${quoi} reste due pour ${euros(f.reste)} TTC. Elle était à régler le ${jourFr(f.echeance)}.`;
  const demande = n < 3 ? "Pouvez-vous nous indiquer la date prévue du règlement ? Si une pièce vous manque, dites-le-nous, nous vous l'envoyons aussitôt."
    : "Merci de nous indiquer sous huit jours la date du règlement, ou ce qui le bloque. Sans réponse, notre direction reprendra contact avec vous.";
  return { objet: `${n === 1 ? "" : `Relance ${n} : `}facture ${f.numero} en attente de règlement`.replace(/^f/, "F"), texte: `Bonjour,\n\n${debut}\n\n${demande}\n\nSi le règlement est déjà parti, ne tenez pas compte de ce message.\n\nCordialement,\nSIGNATURE` };
}

/* ---------- lecture ---------- */

async function sources(env, coffre, forcer) {
  // SIGMA TEST n'a pas de jeton ProGBat : ses factures fictives sont fournies par le serveur d'essai, et par lui seul
  const lu = estEssai(env) && typeof env.FACTURES_ESSAI === "function" ? env.FACTURES_ESSAI(aujourdhui()) : await lireFactures(env, { forcer });
  const suivi = new Map((await coffre.facturationLister()).map((l) => [l.cle, { ...lireJson(l.donnees), rev: l.version }]));
  const chantiers = lireListe((await coffre.lirePartage("chantiers"))?.valeur);
  return { ...lu, suivi, chantiers };
}
function lireListe(t) {
  let l; try { l = JSON.parse(t || "[]"); } catch {}
  return (Array.isArray(l) ? l : []).filter((c) => c?.id && c.id !== "fg").map((c) => ({ id: String(c.id), nom: String(c.nom || ""), avancement: Math.min(100, Math.max(0, Number(c.avancement) || 0)), statut: String(c.statut || "") }));
}

/* Le chantier SIGMA d'un chantier ProGBat : celui choisi une fois pour toutes, sinon le seul qui porte le même nom. */
function relieur({ suivi, chantiers }) {
  const noms = new Map();
  for (const c of chantiers) { const n = memeNom(c.nom); if (n) noms.set(n, noms.has(n) ? null : c); }
  return (f) => {
    if (!f.yardId) return null;
    const choisi = suivi.get(`y:${f.yardId}`);
    if (choisi && "chantier" in choisi) return chantiers.find((c) => c.id === choisi.chantier) || null;
    return noms.get(memeNom(f.yardLabel)) || null;
  };
}

/* Ce qu'un compte peut voir : tout, ou seulement les factures reliées aux chantiers autorisés d'un conducteur. */
function pourCompte(src, compte) {
  const permis = chantiersPermis(compte);
  const conducteur = compte.profil === "conducteur";
  if (!permis && !conducteur) return src;
  const chantierDe = relieur(src);
  // « tous les chantiers » ne couvre pas ce qui n'est relié à aucun chantier : cela reste à la direction et à la comptable
  if (!permis) return { ...src, factures: src.factures.filter((f) => chantierDe(f)) };
  return { ...src, factures: src.factures.filter((f) => permis.has(chantierDe(f)?.id)), chantiers: src.chantiers.filter((c) => permis.has(c.id)) };
}

const nonRelies = (src, a) => {
  const chantierDe = relieur(src), l = new Map();
  for (const f of src.factures) if (f.yardId && !f.test && f.type !== "model" && !src.suivi.has(`y:${f.yardId}`) && !chantierDe(f) && (f.status !== 1 || jourDe(f.documentDate) >= plus(a, -400))) l.set(f.yardId, propre(f.yardLabel, 80) || `Chantier ProGBat ${f.yardId}`);
  return l;
};

/*
 * Un montant qui servirait à réclamer une somme fausse à un client : absent, illisible, négatif sur une facture ordinaire, ou
 * net à payer nul alors que la facture n'est pas soldée. La facture reste dans la liste, sans relance.
 */
function montantDouteux(f) {
  const lu = (v) => (v === null || v === undefined || v === "" ? null : Number(v)), net = lu(f.toBePaid), ttc = lu(f.atiTotal);
  return !(estAvoir(f) ? Math.abs(net ?? ttc) > 0 : (net ?? ttc) > 0) || Number.isNaN(ttc);
}

function facture(f, s, a) {
  const signe = estAvoir(f) ? -1 : 1, douteux = montantDouteux(f), regle = signe * cents(s.regle);
  const total = douteux ? cents(f.toBePaid) || cents(f.atiTotal) : signe * Math.abs(cents(f.toBePaid) || cents(f.atiTotal));
  const echeance = jourDe(f.dueDate), echanges = s.suivi?.echanges || [];
  const suite = estAvoir(f) ? { code: "avoir", texte: "Avoir à imputer dans ProGBat", detail: "", relancable: false, retard: 0, relances: 0 } : etatDe(echanges, echeance, a);
  // un litige, une promesse ou une décision attendue restent visibles, même si le montant est à vérifier
  if (douteux) Object.assign(suite, ["litige", "promis", "direction"].includes(suite.code) ? {} : { code: "verifier", texte: "Montant à vérifier dans ProGBat", detail: "Pas de relance tant que le montant n'est pas clair" }, { relancable: false });
  const situation = Number(f.situationNumber) > 0 ? `Situation n° ${Number(f.situationNumber)}` : "";
  return {
    id: f.id, numero: propre(f.code, 40), avoir: estAvoir(f), client: propre(f.clientBusinessName || f.clientName, 80) || "Client non renseigné",
    chantier: s.chantier?.nom || propre(f.yardLabel || f.businessLabel, 80), objet: estAvoir(f) ? "Avoir" : f.dgd ? "Décompte final" : /^advance/.test(f.type || "") ? "Acompte" : situation || propre(f.object, 80),
    objet_libre: !estAvoir(f) && !f.dgd && !/^advance/.test(f.type || "") && !situation, // texte tapé dans ProGBat : il peut contenir une somme
    emise: jourDe(f.documentDate), echeance, total, regle, reste: total - regle, suite,
    douteux, a_verifier: f.status === 2 && !regle, // réglée en partie selon ProGBat, mais aucun règlement pointé : le reste dû est trop élevé
    echanges: echanges.map((x) => ({ ...x })), adresse: s.suivi?.adresse || "", rev: s.suivi?.rev || 0,
  };
}

/* Factures validées qui ne sont pas soldées. Statuts ProGBat : 0 non réglée, 1 soldée, 2 réglée en partie (voir progbat.js). */
function ouvertes(src, a) {
  const chantierDe = relieur(src);
  return src.factures.filter((f) => !f.test && f.type !== "model" && !estBrouillon(f) && f.status !== 1)
    .map((f) => facture(f, { regle: src.regles.get(Number(f.id)) || 0, chantier: chantierDe(f), suivi: src.suivi.get(`f:${f.id}`) }, a))
    .filter((f) => f.douteux || (f.avoir ? f.reste < 0 : f.reste > 0));
}

/*
 * Bilan pour les graphiques : par mois de facture, ce qui est réglé, à venir ou en retard. Le montant total facturé par mois est
 * un chiffre d'affaires : sans le droit « finances », seulement des nombres de factures.
 */
function bilan(src, a, montants) {
  const cases = new Map(); let a_verifier = 0, sans_date = 0;
  const ajouter = (mois, etat, n, c) => { const k = `${mois} ${etat}`, x = cases.get(k) || { mois, etat, n: 0, c: 0 }; x.n += n; x.c += c; cases.set(k, x); };
  for (const f of src.factures) {
    const mois = jourDe(f.documentDate).slice(0, 7);
    if (f.test || f.type === "model" || estBrouillon(f) || estAvoir(f)) continue;
    if (!mois) { sans_date++; continue; }
    const total = Math.abs(cents(f.toBePaid) || cents(f.atiTotal));
    if (!total || (f.status !== 1 && montantDouteux(f))) { a_verifier++; continue; }
    const regle = f.status === 1 ? total : Math.min(total, Math.max(0, cents(src.regles.get(Number(f.id)) || 0))), echeance = jourDe(f.dueDate);
    if (regle === total) { ajouter(mois, "reglee", 1, total); continue; }
    if (regle) ajouter(mois, "reglee", 0, regle);
    ajouter(mois, !echeance ? "sans_echeance" : echeance < a ? "retard" : "a_venir", 1, total - regle);
  }
  return { montants, a_verifier, sans_date, lignes: [...cases.values()].sort((x, y) => (x.mois < y.mois ? -1 : 1)).map(({ c, ...x }) => (montants ? { ...x, c } : x)) };
}

/*
 * Part déjà facturée d'un marché, en pour cent. ProGBat ne documente pas l'unité de « achievement » : on ne la retient que si
 * les autres montants de la même facture la prouvent (cumul en euros, ou en pour cent du marché). Sinon : null, à vérifier.
 */
export function dejaFacture(f) {
  const marche = Number(f.dealNetTotal), cumul = Number(f.achievement), avant = Number(f.previousAchievement) || 0, periode = Number(f.total);
  if (!(marche > 0 && cumul > 0 && periode > 0)) return null;
  const proche = (x) => Math.abs(x - periode) <= Math.max(1, marche * 0.002);
  const euro = proche(cumul - avant) && cumul <= marche * 1.001, cent = cumul <= 100 && proche(((cumul - avant) / 100) * marche);
  return euro === cent ? null : Math.round(euro ? (cumul / marche) * 100 : cumul);
}

function duMois(src, mois, conducteurs, orphelins) {
  const chantierDe = relieur(src), parChantier = new Map();
  for (const f of src.factures) {
    if (f.test || f.type === "model" || estAvoir(f)) continue;
    const c = chantierDe(f);
    if (c) parChantier.set(c.id, [...(parChantier.get(c.id) || []), f]);
  }
  return src.chantiers.filter((c) => c.statut !== "termine" || (parChantier.get(c.id) || []).some(estBrouillon)).map((c) => {
    const l = parChantier.get(c.id) || [], note = src.suivi.get(`m:${c.id}:${mois}`) || {};
    const valides = l.filter((f) => !estBrouillon(f)).sort((x, y) => (jourDe(x.documentDate) < jourDe(y.documentDate) ? 1 : -1)), derniere = valides[0];
    // plusieurs marchés sur le même chantier : la part facturée de l'un ne dit rien de l'ensemble
    // aucune facture reliée : 0 % seulement si aucun chantier ProGBat ne reste à relier, sinon on ne sait pas
    const facture = !derniere ? (orphelins ? null : 0) : new Set(valides.map((f) => f.quoteId ?? "")).size === 1 ? dejaFacture(derniere) : null;
    const etat = valides.some((f) => jourDe(f.documentDate).startsWith(mois)) ? "facture"
      : l.some(estBrouillon) ? "brouillon"
      : valides.some((f) => f.dgd) ? "solde"
      : note.rien || (!c.avancement && !derniere) ? "rien"
      : facture === null ? "verifier"
      : c.avancement > facture ? "preparer" : "rien";
    return {
      id: c.id, nom: c.nom, client: propre(derniere?.clientBusinessName || derniere?.clientName || l[0]?.clientBusinessName, 80), avancement: c.avancement, facture, etat,
      derniere: derniere ? { numero: propre(derniere.code, 40), date: jourDe(derniere.documentDate) } : null,
      note: !!note.rien, demande: note.demande || null, rev: note.rev || 0,
      conducteurs: conducteurs.filter((p) => p.portee?.tous || p.portee?.chantiers?.includes(c.id)).map((p) => ({ email: p.email, nom: p.nom || p.email.split("@")[0] })),
    };
  });
}

const moisAvant = (m) => plus(`${m}-01`, -1).slice(0, 7);
const conducteursDe = async (env, coffre) => (await listerComptes(env, coffre)).filter((p) => p.actif && p.profil === "conducteur");

export async function lireFacturation(env, coffre, compte, { forcer = false } = {}) {
  exiger(compte);
  let src;
  try { src = await sources(env, coffre, forcer); } catch (e) {
    if (e instanceof ProgbatNonConfigure) return { configure: false };
    console.error("Facturation, lecture de ProGBat :", e?.message || e);
    throw new FacturationRefuse("ProGBat ne répond pas pour le moment. Vos échanges notés sont gardés. Réessayez dans quelques minutes.", 502, "progbat");
  }
  const a = aujourdhui(), inconnus = nonRelies(src, a), relie = compte.profil !== "conducteur";
  src = pourCompte(src, compte);
  const voir = compte.droits.montants === true, direction = compte.profil === "direction", mois = a.slice(0, 7);
  const l = ouvertes(src, a).sort((x, y) => (x.echeance || "9") < (y.echeance || "9") ? -1 : 1), conducteurs = await conducteursDe(env, coffre);
  return {
    configure: true, aujourdhui: a, lu_le: src.lu_le, reglements_lus: src.reglements_lus, factures_completes: src.factures_completes, essai: estEssai(env),
    droits: { montants: voir, direction, demander: peutDemander(compte) },
    factures: l.map((f) => {
      const { total, regle, reste, objet, objet_libre, ...sans } = f, relancable = f.suite.relancable && voir;
      return { ...sans, echanges: f.echanges.map((x) => ({ ...x, retirable: !x.annule && peutRetirer(compte, x) })), objet: objet_libre && !voir ? "" : objet, suite: { ...f.suite, relancable }, ...(voir ? { total, regle, reste } : {}), ...(relancable ? { modele: modele(f, f.suite.relances + 1) } : {}) };
    }),
    bilan: bilan(src, a, voir && compte.droits.finances === true),
    mois: [mois, moisAvant(mois)].map((m) => ({ cle: m, lignes: duMois(src, m, conducteurs, inconnus.size > 0) })),
    chantiers: src.chantiers.map(({ id, nom }) => ({ id, nom })),
    inconnus: !relie ? [] : [...inconnus].map(([id, nom]) => ({ id, nom })),
    relies: !relie ? [] : [...src.suivi].filter(([k]) => k.startsWith("y:")).map(([k, s]) => ({ id: Number(k.slice(2)), chantier: s.chantier, nom: s.nom || "", rev: s.rev })),
  };
}

/* ---------- gestes ---------- */

// les seuls échecs qui prouvent qu'aucun brouillon n'a été créé ; pour tous les autres, on ne sait pas
const REFUS_SUR = /^(Gmail a répondu 4|L'accès aux mails|Google (ne répond pas|n'a pas répondu)|Objet du message|Le texte du message)/;

export async function agirFacturation(env, coffre, compte, corps) {
  exiger(compte);
  if (!/^[a-z0-9]{12}$/.test(String(corps?.cle ?? ""))) throw new FacturationRefuse("Cette page est d'une version ancienne. Rechargez-la, puis recommencez.");
  const memoire = {}; // brouillon déjà déposé par ce geste, à dire si la ligne a changé pendant ce temps
  // ProGBat est lu dans le geste : un envoi déjà enregistré est reconnu avant, même si ProGBat est en panne
  const lire = () => sources(env, coffre, false).catch((e) => {
    throw new FacturationRefuse(e instanceof ProgbatNonConfigure ? "ProGBat n'est pas relié à Sigmabat." : "ProGBat ne répond pas pour le moment. Rien n'a été enregistré : réessayez dans quelques minutes.", e instanceof ProgbatNonConfigure ? 409 : 502, "progbat");
  });
  return uneFois(coffre, compte.email, corps, FacturationRefuse, async (ecrire) => appliquer({ env, coffre, ecrire, compte, corps, src: pourCompte(await lire(), compte), memoire }));
}

const perimee = (brouillon) => new FacturationRefuse(`${brouillon ? "Le brouillon est dans votre Gmail, mais la relance n'est pas notée : cette" : "Cette"} ligne a changé entre-temps. Elle vient d'être relue : vérifiez, puis recommencez.`, 409, "perimee");

async function appliquer({ env, coffre, ecrire, compte, corps, src, memoire }) {
  const a = aujourdhui(), action = String(corps.action || ""), direction = compte.profil === "direction";
  const note = propre(corps.note, 300);
  const lue = async (cle) => { const l = await coffre.facturationLire(cle); if ((l?.version || 0) !== (Number(corps.rev) || 0)) throw perimee(memoire.brouillon); return l ? lireJson(l.donnees) : {}; };
  const garder = (cle, donnees) => ecrire.facturationEcrire(cle, JSON.stringify(donnees), Number(corps.rev) || 0, compte.email);

  if (action === "relier") {
    if (compte.profil === "conducteur") throw new FacturationRefuse("Relier un chantier ProGBat revient à la direction ou à la secrétaire de direction.", 403);
    const yard = Number(corps.yard), f = src.factures.find((x) => Number(x.yardId) === yard);
    if (!Number.isSafeInteger(yard) || !f) throw new FacturationRefuse("Chantier ProGBat introuvable.", 404);
    const c = corps.chantier === "" ? null : src.chantiers.find((x) => x.id === corps.chantier);
    if (corps.chantier !== "" && !c) throw new FacturationRefuse("Choisissez un chantier de la liste.");
    await lue(`y:${yard}`);
    await garder(`y:${yard}`, { chantier: c?.id || "", nom: propre(f.yardLabel, 80) });
    await ecrire.noter(compte.email, "Facturation : chantier relié", `${propre(f.yardLabel, 80)} : ${c?.nom || "aucun chantier Sigmabat"}`);
    return {};
  }

  if (action === "rien" || action === "demander") {
    const c = src.chantiers.find((x) => x.id === corps.chantier), mois = String(corps.mois || "");
    if (!c) throw new FacturationRefuse("Chantier introuvable.", 404);
    if (![a.slice(0, 7), moisAvant(a.slice(0, 7))].includes(mois)) throw new FacturationRefuse("Ce mois n'est plus ouvert : rechargez la page.");
    const cle = `m:${c.id}:${mois}`, d = await lue(cle);
    if (action === "rien") {
      await garder(cle, { ...d, rien: corps.rien === true });
      return {};
    }
    if (!peutDemander(compte)) throw new FacturationRefuse("Donner une tâche à un conducteur demande le droit « communication », accordé par la direction.", 403);
    const pour = (await conducteursDe(env, coffre)).find((p) => p.email === corps.pour && (p.portee?.tous || p.portee?.chantiers?.includes(c.id)));
    if (!pour) throw new FacturationRefuse("Ce conducteur ne suit pas ce chantier.");
    const texte = `Mettre à jour l'avancement de ${c.nom} pour la facturation du ${mois.slice(5)}/${mois.slice(0, 4)}`;
    await garder(cle, { ...d, demande: { date: a, nom: pour.nom || pour.email.split("@")[0] } });
    await ecrire.creerTache(texte, compte.email, pour.email, 1, "", 0, "tache");
    await ecrire.creerAvis(pour.email, `Nouvelle tâche de la facturation : ${texte}`);
    await ecrire.noter(compte.email, "Tâche donnée", `à ${pour.email} : ${texte}`);
    return {};
  }

  const f = ouvertes(src, a).find((x) => x.id === corps.id);
  if (!f || f.avoir) throw new FacturationRefuse("Cette facture n'est plus à encaisser : elle a peut-être été réglée.", 404);
  const cle = `f:${f.id}`, d = await lue(cle), echanges = Array.isArray(d.echanges) ? d.echanges : [], etat = etatDe(echanges, f.echeance, a);
  if (echanges.length >= ECHANGES_MAX) throw new FacturationRefuse(`Limite atteinte pour cette facture (${ECHANGES_MAX} échanges).`);
  const ajouter = async (type, plus = {}, donnees = {}) => {
    await garder(cle, { ...d, ...donnees, numero: f.numero, echanges: [...echanges, { id: corps.cle, type, date: a, note, qui: compte.email, quand: Date.now(), ...plus }] });
    return {};
  };
  const exigerNote = (quoi) => { if (!note) throw new FacturationRefuse(`${quoi} : écrivez une phrase.`); };

  switch (action) {
    case "appel": {
      exigerNote("Appel");
      const date = corps.date || a;
      if (!estJour(date) || date > a) throw new FacturationRefuse("La date de l'appel ne peut pas être dans le futur.");
      return ajouter("appel", { date });
    }
    case "promesse": {
      const pour = String(corps.pour || "");
      if (!estJour(pour) || pour < a || pour > plus(a, 365)) throw new FacturationRefuse("Indiquez la date promise, aujourd'hui ou plus tard.");
      return ajouter("promesse", { pour });
    }
    case "litige":
      if (etat.code === "litige") throw new FacturationRefuse("Un litige est déjà ouvert sur cette facture.", 409);
      exigerNote("Litige");
      return ajouter("litige");
    case "litige_fin":
      if (etat.code !== "litige") throw new FacturationRefuse("Aucun litige n'est ouvert sur cette facture.", 409);
      return ajouter("litige_fin");
    case "reprise":
      if (!direction) throw new FacturationRefuse("Après trois relances, c'est la direction qui décide de la suite.", 403);
      if (etat.code !== "direction") throw new FacturationRefuse("Cette facture n'attend pas de décision de la direction.", 409);
      return ajouter("reprise");
    case "retirer": {
      const x = echanges.find((e) => e.id === corps.echange && !e.annule);
      if (!x) throw new FacturationRefuse("Cet échange est déjà retiré.", 404);
      if (!peutRetirer(compte, x)) throw new FacturationRefuse(x.type === "relance" ? "Seule la direction peut retirer une relance. Demandez-lui de le faire." : "Seules la direction ou la personne qui l'a noté peuvent retirer cette ligne.", 403);
      await garder(cle, { ...d, echanges: echanges.map((e) => (e === x ? { ...e, annule: { qui: compte.email, quand: Date.now() } } : e)) });
      if (x.type === "relance") await ecrire.noter(compte.email, "Facturation : relance retirée", `${f.numero}, relance du ${jourFr(x.date)} notée par ${x.qui}`);
      return {};
    }
    case "relance": {
      if (compte.droits.montants !== true) throw new FacturationRefuse("Pour relancer, il faut le droit « Montants des factures ». La direction peut l'accorder.", 403);
      if (f.douteux) throw new FacturationRefuse("Le montant de cette facture est à vérifier dans ProGBat avant toute relance.", 409);
      if (!etat.relancable) throw new FacturationRefuse(etat.code === "direction" ? "Trois relances sont déjà parties : la direction décide de la suite." : `${etat.texte}.`, 409);
      if (echanges.some((x) => x.type === "relance" && !x.annule && x.date === a)) throw new FacturationRefuse("Une relance est déjà notée aujourd'hui pour cette facture.", 409);
      const gmail = corps.moyen === "gmail", n = etat.relances + 1;
      let adresse = d.adresse || "";
      if (gmail && estEssai(env)) throw new FacturationRefuse("Gmail est fermé sur SIGMA TEST : copiez le texte.", 409, "brouillon");
      if (gmail) {
        try {
          memoire.brouillon = await creerBrouillon(env, coffre, compte.email, { destinataire: corps.adresse, objet: corps.objet, texte: corps.texte });
        } catch (e) {
          throw new FacturationRefuse(e instanceof AgendaNonRelie ? "Votre boîte Gmail n'est pas reliée à Sigmabat : reliez-la dans « Réglages », ou copiez le texte. Rien n'a été noté."
            : /destinataire/.test(e?.message) ? "Adresse du client manquante ou incorrecte. Rien n'a été noté."
            : REFUS_SUR.test(e?.message) ? `Le brouillon n'a pas été déposé : ${propre(e.message, 160)} Rien n'a été noté.`
            : "Gmail n'a pas confirmé : le brouillon existe peut-être. Regardez vos brouillons Gmail avant de recommencer. La relance n'est pas notée.", 409, "brouillon");
        }
      }
      if (gmail) adresse = memoire.brouillon.destinataire;
      await ajouter("relance", { n, moyen: gmail ? "gmail" : "copie" }, { adresse });
      if (n === RELANCES_MAX) for (const p of await listerComptes(env, coffre)) if (p.actif && p.profil === "direction" && p.email !== compte.email) {
        await ecrire.creerAvis(p.email, `Facturation : ${f.numero}, ${f.client}. Trois relances sans règlement, la décision vous revient.`);
      }
      return {};
    }
    default: throw new FacturationRefuse("Action inconnue.");
  }
}
