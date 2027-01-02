/*
 * Compte prorata : les dépenses communes d'un chantier, partagées entre les entreprises présentes. Un compte par chantier.
 *
 * Règles tenues ici, côté serveur (décisions 52, 86, 98 et 100) :
 *   - la direction gère, avec les personnes à qui elle accorde le droit « prorata » (un conducteur : ses chantiers autorisés
 *     seulement) ; aucun accès pour le chef de chantier ;
 *   - aucune règle de répartition n'est supposée : elle est choisie à l'ouverture du compte, d'après sa convention ;
 *   - deux modes : SIGNATURE tient le compte (« gestionnaire »), ou y participe et suit les appels reçus ;
 *   - tout est en centimes entiers et en millièmes de pour cent. L'écart d'arrondi reste à SIGNATURE, gestionnaire :
 *     la somme des parts est toujours exactement le total ;
 *   - la répartition est toujours recalculée sur l'ensemble du compte : un avenant ou une dépense corrigée après un
 *     appel se régularise à l'appel suivant, en plus ou en moins ;
 *   - dépenses, appels et règlements sont en TTC, comme les factures. Les marchés restent en HT : ils ne servent qu'à
 *     calculer les parts ;
 *   - chaque dépense porte le HT et la TVA de sa facture, taux par taux : le TTC en découle. Une dépense saisie avant ce
 *     détail garde son TTC et reste « TVA à compléter » : aucun taux n'est deviné ;
 *   - règle « Pourcentage du marché » : chaque entreprise, sauf SIGNATURE, doit un pourcentage de son marché HT, avenants
 *     compris, en plusieurs appels égaux, facturés par SIGNATURE avec TVA. Un avenant se régularise à l'appel suivant, en
 *     plus ou en moins. Les dépenses ne changent rien à ce montant : elles se comparent seulement à lui. SIGMA ne fait pas la facture : il note son numéro ;
 *   - une entreprise qui n'a pas réglé au décompte général : le maître d'ouvrage retient la somme sur son DGD, puis la
 *     verse à SIGNATURE. Notée, la retenue solde l'entreprise et permet la clôture ; son versement se note aussi après ;
 *   - rien n'est envoyé : SIGMA prépare les montants, la personne les envoie ;
 *   - un compte clôturé ne change plus, sauf réouverture motivée ;
 *   - les factures ne sont pas encore rapprochées de la gestion analytique : la règle d'écriture attend l'avis de
 *     l'expert-comptable. Aucun chiffre analytique n'est donc touché ici.
 */
import { chantiersPermis } from "./comptes.js";
import { uneFois } from "./envois.js";
import { lienDrive } from "./suivi.js";

export class ProrataRefuse extends Error {
  constructor(message, statut = 400, code = undefined) {
    super(message);
    this.statut = statut;
    if (code) this.code = code;
  }
}

export const BASES = { initial: "Marché de départ", avenants: "Marché avec avenants", fixe: "Taux fixes", pourcentage: "Pourcentage du marché" };
const TVA_APPEL = 20000; // factures d'appel de SIGNATURE
export const ENTIER = 100000; // 100 % en millièmes de pour cent
export const TAUX_TVA = [20000, 10000, 5500, 2100, 0]; // en millièmes de pour cent ; 0 : facture sans TVA
// une facture arrondit la TVA ligne par ligne : on garde la sienne à 1 % du HT près, entre 5 centimes et un euro
const ecartTva = (ht) => Math.min(100, Math.max(5, Math.abs(ht) / 100));
const MAX_MONTANT = 1e12, MAX = { entreprises: 60, depenses: 1000, appels: 100, reglements: 2000, recus: 200, retenues: 200 };

const propre = (v, max) => String(v ?? "").replace(/[\u0000-\u001f\u007f]/g, " ").replace(/\s+/g, " ").trim().slice(0, max);
const aujourdhui = (maintenant = Date.now()) => new Intl.DateTimeFormat("fr-CA", { timeZone: "Europe/Paris" }).format(new Date(maintenant));
const identifiant = () => crypto.randomUUID().replace(/-/g, "").slice(0, 12);
const euros = (c) => `${(c / 100).toLocaleString("fr-FR", { minimumFractionDigits: 2 })} €`;
const jourFr = (d) => d.split("-").reverse().join("/");
const pourCent = (v) => `${(v / 1000).toLocaleString("fr-FR", { maximumFractionDigits: 3 })} %`;

function jour(v, nom, vide = false) {
  if (vide && (v === "" || v === undefined || v === null)) return "";
  const d = String(v ?? "");
  const t = Date.parse(`${d}T00:00:00Z`);
  if (!/^\d{4}-\d{2}-\d{2}$/.test(d) || Number.isNaN(t) || new Date(t).toISOString().slice(0, 10) !== d) throw new ProrataRefuse(`${nom} : date à renseigner.`);
  return d;
}
function centimes(v, nom, { negatif = false, zero = false } = {}) {
  if (!Number.isSafeInteger(v) || Math.abs(v) > MAX_MONTANT || (!negatif && v < 0) || (!zero && v === 0)) throw new ProrataRefuse(`${nom} : montant à vérifier.`);
  return v;
}
function taux(v, nom, max = ENTIER) {
  if (!Number.isSafeInteger(v) || v < 0 || v > max) throw new ProrataRefuse(`${nom} : pourcentage à vérifier.`);
  return v;
}
function texte(v, max, nom) {
  const t = propre(v, max);
  if (!t) throw new ProrataRefuse(`${nom} : à renseigner.`);
  return t;
}
function lien(v) {
  try { return lienDrive(v).lien; } catch (e) { throw new ProrataRefuse(e.message); }
}
/* Le détail d'une facture : une ligne par taux de TVA. */
function lignesTva(l) {
  if (!Array.isArray(l)) throw new ProrataRefuse("Cette page est d'une version ancienne. Rechargez-la, puis recommencez.");
  if (!l.length || l.length > TAUX_TVA.length) throw new ProrataRefuse("Indiquez le montant HT et le taux de TVA de la facture.");
  const vus = new Set();
  return l.map((x) => {
    const t = x?.taux;
    if (!TAUX_TVA.includes(t)) throw new ProrataRefuse("Choisissez le taux de TVA écrit sur la facture.");
    if (vus.has(t)) throw new ProrataRefuse(`Le taux de ${pourCent(t)} est noté deux fois : additionnez ses montants sur une seule ligne.`);
    vus.add(t);
    const ht = centimes(x.ht, "Montant HT", { negatif: true }), tva = centimes(x.tva, "TVA", { negatif: true, zero: true });
    const juste = Math.sign(ht) * Math.round((Math.abs(ht) * (t / 100)) / 1000);
    if (t ? tva * Math.sign(ht) < 0 || Math.abs(tva - juste) > ecartTva(ht) : tva) throw new ProrataRefuse(t ? `TVA à vérifier : ${pourCent(t)} de ${euros(ht)} font ${euros(juste)}, pas ${euros(tva)}.` : "Sans TVA, le montant de la TVA doit rester vide.");
    return { taux: t, ht, tva };
  });
}
const ttc = (l) => l.reduce((t, x) => t + x.ht + x.tva, 0);
const detailTva = (x) => (x.tva ? `${euros(x.montant)} TTC (${x.tva.map((t) => `${euros(t.ht)} HT, ${t.taux ? `TVA ${pourCent(t.taux)} ${euros(t.tva)}` : "sans TVA"}`).join(" ; ")})` : `${euros(x.montant)} TTC`);

/* ---------- calcul ---------- */

/* Partage « total » selon les poids, au centime. Le premier poids est celui du gestionnaire : il porte l'écart d'arrondi. */
export function repartir(total, poids) {
  if (total < 0) return repartir(-total, poids).map((x) => (x ? -x : 0));
  const somme = poids.reduce((a, p) => a + BigInt(p), 0n), t = BigInt(total);
  const parts = poids.map((p) => Number((2n * t * BigInt(p) + somme) / (2n * somme)));
  parts[0] += total - parts.reduce((a, x) => a + x, 0);
  return parts;
}

const poidsDe = (e, base) => (base === "fixe" ? e.taux : base === "avenants" || base === "pourcentage" ? e.marche + e.avenants : e.marche);
/* Ce qui empêche de calculer les parts : jamais de part inventée. */
export function manques(d) {
  const base = d.regle.base, l = [];
  if (base === "pourcentage" && !(d.regle.pourcent && d.regle.nombre)) l.push("Indiquez le pourcentage et le nombre d'appels dans la règle.");
  if (d.entreprises.length < 2) l.push("Ajoutez les entreprises qui participent au compte.");
  if (base === "pourcentage") {
    for (const e of d.entreprises) {
      const m = e.signature ? 1 : poidsDe(e, base);
      if (m < 0) l.push(`Les avenants en moins dépassent le marché : ${e.nom}.`);
      // marché annulé après un appel : l'entreprise ne doit plus rien, ce qui a été appelé lui revient
      if (!m && !d.appels.some((p) => p.detail?.[e.id])) l.push(`Montant du marché à renseigner : ${e.nom}.`);
    }
  } else if (base === "fixe") {
    const s = d.entreprises.reduce((a, e) => a + e.taux, 0);
    if (s !== ENTIER) l.push(`Les taux font ${(s / 1000).toLocaleString("fr-FR", { maximumFractionDigits: 3 })} % au lieu de 100 %.`);
  } else for (const e of d.entreprises) if (poidsDe(e, base) <= 0) l.push(`Montant du marché à renseigner : ${e.nom}.`);
  return l;
}

/* Ce qui reste dû (+) ou à rendre (−), par appel et par entreprise. Un règlement compte d'abord sur son appel ; ce qui est
   en trop (trop-perçu, régularisation en moins) se compense ensuite avec ce que la même entreprise doit encore, du plus
   ancien appel au plus récent. Une entreprise ne peut donc jamais devoir et être créditrice à la fois.
   « retenu » : ce que les retenues au DGD couvrent, appel par appel. Une retenue devenue trop forte est à rendre. */
function suivre(d) {
  const r = Object.fromEntries(d.appels.map((p) => [p.id, { ...p.lignes }]));
  for (const x of d.reglements) if (r[x.appel]) r[x.appel][x.entreprise] = (r[x.appel][x.entreprise] || 0) - x.montant;
  const retenu = Object.fromEntries(d.appels.map((p) => [p.id, {}]));
  for (const x of d.retenues || []) {
    let m = x.montant;
    const l = d.appels.filter((p) => p.lignes[x.entreprise]);
    for (const p of l) {
      const c = Math.min(m, Math.max(0, r[p.id][x.entreprise]));
      if (!c) continue;
      m -= c;
      r[p.id][x.entreprise] -= c;
      retenu[p.id][x.entreprise] = (retenu[p.id][x.entreprise] || 0) + c;
    }
    if (m && l.length) r[l.at(-1).id][x.entreprise] -= m;
  }
  for (const e of d.entreprises) {
    const l = d.appels.map((p) => r[p.id]).filter((x) => x[e.id]), plus = l.filter((x) => x[e.id] > 0);
    for (const moins of l.filter((x) => x[e.id] < 0)) for (const x of plus) {
      const c = Math.min(-moins[e.id], x[e.id]);
      moins[e.id] += c;
      x[e.id] -= c;
    }
  }
  return { restes: r, retenu };
}
export const restes = (d) => suivre(d).restes;
/* tout ce qu'une entreprise doit encore, tous appels confondus : c'est ce que le maître d'ouvrage peut retenir */
const solde = (du, e) => Object.values(du).reduce((t, l) => t + (l[e] || 0), 0);

/* « à demander » et « à rendre » ne se mélangent jamais : ce ne sont pas les mêmes entreprises */
const demandes = (l) => ({ a_appeler: l.reduce((t, x) => t + Math.max(0, x), 0), a_rendre: l.reduce((t, x) => t + Math.max(0, -x), 0) });

const avecTva = (ht) => { const tva = Math.sign(ht) * Math.round((Math.abs(ht) * (TVA_APPEL / 100)) / 1000); return { ht, tva, ttc: ht + tva }; };
/* Hors pourcentage, on partage le HT des dépenses : SIGNATURE récupère la TVA de ses fournisseurs et facture la sienne.
   Un compte qui a déjà un appel sans détail a été réparti en TTC : il le reste jusqu'au bout, sinon ses soldes changeraient. */
const enHt = (d) => d.regle.base !== "pourcentage" && d.appels.every((p) => p.detail);
/* compte resté en TTC : le HT et la TVA se déduisent de ce qui a été demandé */
const depuisTtc = (ttc) => { const ht = Math.sign(ttc) * Math.round((Math.abs(ttc) * ENTIER) / (ENTIER + TVA_APPEL)); return { ht, tva: ttc - ht, ttc }; };
/* Ce que doit une entreprise au pourcentage. Chaque appel est arrondi au centime comme sa facture, donc tous sont égaux ;
   un avenant signé après un appel se rattrape au suivant, ou par un appel de plus s'ils sont tous faits.
   « plan » : le nombre d'appels prévu, et ses changements en route (à partir de combien d'appels faits). Chaque changement
   répartit la fraction restante sur les appels restants, sans toucher à celle déjà appelée. */
const planDe = (r) => (r.plan?.length ? r.plan : [{ des: 0, nombre: r.nombre }]);
function auPourcentage(d, e) {
  const du = BigInt(poidsDe(e, "pourcentage")) * BigInt(d.regle.pourcent), parts = [], plan = planDe(d.regle);
  let num = 1n, den = BigInt(ENTIER); // ce qui reste à répartir, en fraction du total dû
  plan.forEach((x, i) => {
    const appels = Math.max(1, x.nombre - x.des), faits = Math.min(appels, (plan[i + 1]?.des ?? Infinity) - x.des), par = den * BigInt(appels);
    for (let k = 0; k < faits; k++) parts.push(Number((2n * du * num + par) / (2n * par)));
    num *= BigInt(appels - faits);
    den = par;
  });
  const somme = (l) => l.reduce((s, x) => s + x, 0), rang = d.appels.length + 1;
  const prochain = avecTva(somme(parts.slice(0, rang)) - d.appels.reduce((s, p) => s + (p.detail?.[e.id]?.ht || 0), 0));
  return { du_ht: somme(parts), prochain, reste: prochain.ttc + somme(parts.slice(rang).map((x) => avecTva(x).ttc)) };
}

export function calculer(d, a) {
  const horsTaxe = enHt(d), sans = horsTaxe ? sansTva(d).length : 0, convention = manques(d);
  const manque = sans ? [...convention, `Complétez le HT et la TVA de ${sans > 1 ? `${sans} dépenses` : "la dépense enregistrée sans détail"}.`] : convention;
  const base = (x) => (horsTaxe ? (x.tva || []).reduce((t, y) => t + y.ht, 0) : x.montant), partage = d.depenses.filter((x) => x.qui === "toutes").reduce((t, x) => t + base(x), 0);
  const frais = Math.sign(partage) * Math.round((Math.abs(partage) * d.regle.frais) / ENTIER);
  const pct = d.regle.base === "pourcentage";
  const poids = d.entreprises.map((e) => poidsDe(e, d.regle.base)), communs = manque.length || pct ? null : repartir(partage + frais, poids);
  const somme = poids.reduce((t, x) => t + x, 0), du = restes(d);
  const lignes = d.entreprises.map((e, i) => {
    const seule = d.depenses.filter((x) => x.qui === e.id).reduce((t, x) => t + base(x), 0);
    let appele = 0, regle = 0, retard = 0, rendre = 0;
    for (const p of d.appels) {
      const m = p.lignes[e.id] || 0;
      appele += m;
      if (e.signature) { regle += m; continue; } // SIGNATURE avance les dépenses : sa part n'attend aucun règlement
      const reste = du[p.id][e.id] || 0;
      if (reste > 0 && p.echeance < a) retard += reste;
      if (reste < 0) rendre -= reste;
    }
    // une retenue au DGD n'est encaissée qu'une fois versée par le maître d'ouvrage
    const siennes = (d.retenues || []).filter((x) => x.entreprise === e.id), attendu = siennes.reduce((t, x) => t + (x.verse ? 0 : x.montant), 0);
    if (!e.signature) regle = d.reglements.reduce((t, x) => t + (x.entreprise === e.id ? x.montant : 0), 0) + siennes.reduce((t, x) => t + (x.verse ? x.montant : 0), 0);
    const part = communs && communs[i] + seule;
    // en HT, SIGNATURE garde sa part sans se l'appeler
    const prochain = !communs ? null : !horsTaxe ? depuisTtc(part - appele) : avecTva(e.signature ? 0 : part - d.appels.reduce((t, p) => t + (p.detail[e.id]?.ht || 0), 0));
    return { id: e.id, solde: e.signature ? 0 : solde(du, e.id), attendu, part: communs ? poids[i] / somme : null, commun: communs ? communs[i] : null, seule, appele, regle, retard, rendre, reste: prochain && prochain.ttc, ...(prochain && { prochain }), ...(pct && !manque.length && (e.signature ? { du_ht: 0, prochain: avecTva(0), reste: 0 } : auPourcentage(d, e))) };
  });
  const autres = lignes.filter((_, i) => !d.entreprises[i].signature), s = (l, k) => l.reduce((t, x) => t + (x[k] || 0), 0);
  // un total HT ou TVA partiel tromperait : rien tant qu'une dépense n'a pas son détail
  const detail = sansTva(d).length ? null : d.depenses.filter((x) => x.qui !== "hors").flatMap((x) => x.tva);
  return {
    manque, en_ht: horsTaxe, sans_tva: sans > 0 && !convention.length, frais, partage, lignes, ht: detail && s(detail, "ht"), tva: detail && s(detail, "tva"),
    total: d.depenses.filter((x) => x.qui !== "hors").reduce((t, x) => t + x.montant, 0),
    appele: s(autres, "appele"), encaisse: s(autres, "regle"), retard: s(autres, "retard"), rendre: s(autres, "rendre"), attendu: s(autres, "attendu"),
    ...(pct && !manque.length ? { du_ht: s(autres, "du_ht"), ...demandes(autres.map((x) => x.prochain.ttc)) } : communs ? demandes(autres.map((x) => x.reste)) : { a_appeler: null, a_rendre: null }),
  };
}

/* factures d'appel faites dans le logiciel de facturation, dont le numéro n'est pas encore noté */
/* « 1 sur 3 » avec un pourcentage du marché, sinon le numéro. Le numéro n'est jamais réutilisé : après une suppression il ne suit plus le rang, l'historique garde alors les deux. */
const repere = (d, p) => {
  if (d.regle.base !== "pourcentage") return `n°\u00a0${p.no}`;
  const rang = d.appels.indexOf(p) + 1;
  return rang <= d.regle.nombre ? `${rang} sur ${d.regle.nombre}` : String(rang);
};
const repereTrace = (d, p) => repere(d, p) + (d.regle.base === "pourcentage" && d.appels.indexOf(p) + 1 !== p.no ? ` (n°\u00a0interne ${p.no})` : "");
const sansNumero = (d) => d.appels.flatMap((p) => Object.keys((p.factures && p.detail) || {}).filter((e) => !p.factures[e]).map((e) => ({ p, e })));
const sansTva = (d) => d.depenses.filter((x) => x.qui !== "hors" && !x.tva);
const sansFacture = (d) => d.depenses.filter((x) => x.qui !== "hors" && !x.lien);
/* Ce qui reste à faire avant de pouvoir clôturer. */
function verifications(d, c) {
  const du = restes(d), attente = d.appels.reduce((n, p) => n + d.entreprises.filter((e) => !e.signature && du[p.id][e.id]).length, 0);
  const st = sansTva(d).length, sj = sansFacture(d).length, ecart = c.lignes.reduce((t, x) => t + Math.abs(x.reste || 0), 0);
  return [
    { nom: "Le compte contient des dépenses", ok: d.depenses.some((x) => x.qui !== "hors") || d.appels.length > 0, detail: "Aucune dépense enregistrée" },
    { nom: "Les parts sont calculées", ok: !c.manque.length, detail: c.manque[0] || "" },
    { nom: "Toutes les factures sont reliées", ok: !sj, detail: `${sj} facture${sj > 1 ? "s" : ""} à joindre` },
    { nom: "La TVA de chaque dépense est renseignée", ok: !st, detail: `${st} dépense${st > 1 ? "s" : ""} à compléter` },
    { nom: "Tout a été appelé", ok: !c.manque.length && !ecart, detail: c.manque.length ? "Parts à compléter d'abord" : `${euros(ecart)} encore à appeler ou à régulariser` },
    ...(d.regle.base === "pourcentage" ? [{ nom: "Chaque facture d'appel a son numéro", ok: !sansNumero(d).length, detail: `${sansNumero(d).length} numéro${sansNumero(d).length > 1 ? "s" : ""} à noter` }] : []),
    { nom: "Tous les règlements sont soldés", ok: !attente, detail: `${attente} règlement${attente > 1 ? "s" : ""} en attente, ou retenue au DGD à noter` },
  ];
}
function verificationsRecus(d) {
  const np = d.recus.filter((x) => !x.paye).length, nc = d.recus.filter((x) => !x.conforme).length;
  return [
    { nom: "Le compte contient des appels", ok: d.recus.length > 0, detail: "Aucun appel reçu enregistré" },
    { nom: "Tous les appels reçus sont contrôlés", ok: !nc, detail: `${nc} appel${nc > 1 ? "s" : ""} à contrôler` },
    { nom: "Tous les appels reçus sont payés", ok: !np, detail: `${np} appel${np > 1 ? "s" : ""} à payer` },
  ];
}
/* sommes retenues au DGD, pas encore versées : suivies même après la clôture */
const aRecevoir = (d) => (d.retenues || []).filter((x) => !x.verse).map((x) => ({ texte: `${euros(x.montant)} à recevoir du maître d'ouvrage`, detail: `${d.entreprises.find((e) => e.id === x.entreprise)?.nom}, retenue au DGD`, vers: "appels" }));
function aTraiter(d, c, a) {
  if (d.cloture) return aRecevoir(d);
  const l = [];
  if (d.mode === "participant") {
    for (const x of d.recus) {
      if (!x.conforme) l.push({ texte: `${x.libelle} à contrôler`, detail: euros(x.montant), vers: "recus", id: x.id });
      if (!x.paye) l.push({ texte: `${x.libelle} à payer`, detail: x.echeance ? `${euros(x.montant)}, échéance du ${jourFr(x.echeance)}` : euros(x.montant), retard: !!x.echeance && x.echeance < a, vers: "recus", id: x.id });
    }
    return l;
  }
  for (const m of manques(d)) l.push({ texte: m, detail: "", vers: "convention" });
  const du = restes(d);
  for (const p of d.appels) for (const e of d.entreprises) {
    const reste = e.signature ? 0 : du[p.id][e.id] || 0;
    if (reste > 0 && p.echeance < a) l.push({ texte: `${e.nom} doit encore régler l'appel ${repere(d, p)}`, detail: `${euros(reste)}, échéance du ${jourFr(p.echeance)}`, retard: true, vers: "appels" });
    if (reste < 0) l.push({ texte: `${euros(-reste)} à rendre à ${e.nom}`, detail: `Appel ${repere(d, p)}`, vers: "appels" });
  }
  l.push(...aRecevoir(d));
  const sf = sansFacture(d);
  if (sf.length) l.push({ texte: sf.length > 1 ? `${sf.length} factures à joindre` : "Facture à joindre", detail: `${sf[0].nature}, ${euros(sf[0].montant)}${sf.length > 1 ? "…" : ""}`, vers: "depenses" });
  const st = sansTva(d);
  if (st.length) l.push({ texte: "TVA à compléter", detail: st.length > 1 ? `${st.length} dépenses` : `${st[0].nature}, ${euros(st[0].montant)}`, vers: "depenses" });
  const sn = sansNumero(d);
  if (sn.length) l.push({ texte: sn.length > 1 ? `${sn.length} factures d'appel à noter` : "Facture d'appel à noter", detail: `${d.entreprises.find((e) => e.id === sn[0].e)?.nom}, appel ${repere(d, sn[0].p)}${sn.length > 1 ? "…" : ""}`, vers: "appels" });
  if (c.lignes.some((x) => x.reste)) l.push({ texte: d.regle.base === "pourcentage" && d.appels.length < d.regle.nombre ? `Appel ${d.appels.length + 1} sur ${d.regle.nombre} à préparer` : "Un appel de fonds est à préparer", detail: c.a_appeler > 0 ? `${euros(c.a_appeler)} à demander aux entreprises` : "Des parts sont à régulariser", vers: "appels" });
  return l;
}

/* ---------- accès et lecture ---------- */

// la direction, et les personnes à qui elle accorde le droit « prorata » ; un conducteur, sur ses chantiers autorisés seulement
function exiger(compte) {
  if (!["direction", "secretaire", "conducteur"].includes(compte?.profil) || compte.droits?.prorata !== true) throw new ProrataRefuse("Accès non autorisé pour ce profil.", 403);
}
async function chantiers(coffre) {
  let l = [];
  try { l = JSON.parse((await coffre.lirePartage("chantiers"))?.valeur || "[]"); } catch {}
  return (Array.isArray(l) ? l : []).filter((c) => c && c.id && c.id !== "fg").map((c) => ({ id: String(c.id), nom: String(c.nom || "") }));
}

export async function lireProrata(coffre, compte, choisi = "", maintenant = Date.now()) {
  exiger(compte);
  const permis = chantiersPermis(compte), a = aujourdhui(maintenant), [ch, lignes] = await Promise.all([chantiers(coffre), coffre.prorataLister()]);
  const comptes = new Map(lignes.map((l) => [l.chantier, { ...l, d: JSON.parse(l.donnees) }]));
  // un chantier supprimé garde son compte : des sommes restent à suivre
  const tous = [...ch, ...lignes.filter((l) => !ch.some((c) => c.id === l.chantier)).map((l) => ({ id: l.chantier, nom: l.nom, supprime: true }))].filter((c) => !permis || permis.has(c.id));
  const liste = tous.map((c) => {
    const l = comptes.get(c.id);
    if (!l) return { ...c, compte: null };
    const calc = l.d.mode === "gestionnaire" ? calculer(l.d, a) : null, faire = aTraiter(l.d, calc, a);
    return { ...c, compte: { mode: l.d.mode, clos: !!l.d.cloture, a_traiter: faire.length, retard: calc ? calc.retard : l.d.recus.filter((x) => !x.paye && x.echeance && x.echeance < a).reduce((t, x) => t + x.montant, 0) } };
  });
  const l = tous.some((c) => c.id === String(choisi || "")) ? comptes.get(String(choisi)) : null;
  let detail = null;
  if (l) {
    const noms = new Map((await coffre.listerComptes()).map((c) => [c.email, c.nom]));
    const g = l.d.mode === "gestionnaire", calc = g ? calculer(l.d, a) : null, { restes: du, retenu } = suivre(l.d);
    detail = {
      chantier: l.chantier, version: l.version, ...l.d, retenues: l.d.retenues || [], cloture: l.d.cloture && { date: l.d.cloture.date }, calcul: calc,
      appels: l.d.appels.map((p) => ({ ...p, repere: repere(l.d, p), montants: p.detail || Object.fromEntries(Object.entries(p.lignes).map(([e, m]) => [e, depuisTtc(m)])), retenu: retenu[p.id], restes: Object.fromEntries(l.d.entreprises.filter((e) => !e.signature).map((e) => [e.id, du[p.id][e.id] || 0])) })),
      a_traiter: aTraiter(l.d, calc, a),
      verifications: g ? verifications(l.d, calc) : verificationsRecus(l.d),
      // le nom de la personne, jamais son adresse
      historique: (await coffre.prorataHistorique(l.chantier)).map((h) => ({ ...h, qui: noms.get(h.qui) || String(h.qui).split("@")[0] })),
    };
  }
  return { droits: { ecrire: true }, aujourdhui: a, bases: BASES, taux_tva: TAUX_TVA, chantiers: liste, compte: detail };
}

/* ---------- écriture ---------- */

const vide = (mode, regle) => ({ mode, regle, entreprises: [], depenses: [], appels: [], reglements: [], retenues: [], recus: [], cloture: null });
const perimee = (quoi) => new ProrataRefuse(`${quoi} a changé sur un autre poste. Rien n'a été enregistré : vérifiez, puis recommencez.`, 409, "change");

export async function agirProrata(coffre, compte, corps) {
  exiger(compte);
  const permis = chantiersPermis(compte);
  if (permis && !permis.has(String(corps?.chantier || ""))) throw new ProrataRefuse("Ce chantier ne fait pas partie de vos chantiers autorisés.", 403);
  if (!/^[a-z0-9]{12}$/.test(String(corps?.cle ?? ""))) throw new ProrataRefuse("Cette page est d'une version ancienne. Rechargez-la, puis recommencez.");
  return uneFois(coffre, compte.email, corps, ProrataRefuse, (ecrire) => appliquer(coffre, ecrire, compte, corps));
}

async function appliquer(coffre, ecrire, compte, corps) {
  const action = String(corps.action || ""), id = String(corps.chantier || ""), a = aujourdhui();
  const ligne = await coffre.prorataLire(id);
  // le nom suit celui du chantier : c'est lui qui reste affiché si le chantier est supprimé un jour
  const actuel = (await chantiers(coffre)).find((x) => x.id === id)?.nom;
  const garder = async (d, quoi, detail, nom = actuel ?? ligne?.nom) => {
    await ecrire.prorataEcrire(id, nom, JSON.stringify(d), ligne?.version || 0, compte.email);
    await ecrire.prorataNoter(id, compte.email, quoi, detail);
  };

  if (action === "ouvrir") {
    const c = (await chantiers(coffre)).find((x) => x.id === id);
    if (!c) throw new ProrataRefuse("Chantier inconnu.", 404);
    if (ligne) throw new ProrataRefuse("Ce chantier a déjà un compte prorata.", 409);
    if (corps.mode === "participant") {
      await garder(vide("participant", { base: "", frais: 0, part: taux(corps.part, "Part de SIGNATURE"), lien: "", date: "", rev: 1 }), "Compte ouvert", "SIGNATURE participe", c.nom);
    } else if (corps.mode === "gestionnaire") {
      if (!Object.hasOwn(BASES, corps.base)) throw new ProrataRefuse("Choisissez la règle de calcul écrite dans la convention.");
      const d = vide("gestionnaire", { base: corps.base, frais: 0, part: 0, pourcent: 0, nombre: 0, lien: "", date: "", rev: 1 });
      d.entreprises.push({ id: identifiant(), nom: "SIGNATURE", lot: "Gros œuvre", marche: 0, avenants: 0, taux: 0, signature: true, rev: 1 });
      await garder(d, "Compte ouvert", `SIGNATURE tient le compte. Règle : ${BASES[corps.base]}`, c.nom);
    } else throw new ProrataRefuse("Indiquez si SIGNATURE tient le compte ou y participe.");
    await ecrire.noter(compte.email, "Compte prorata ouvert", c.nom);
    return {};
  }

  if (!ligne) throw new ProrataRefuse("Ce chantier n'a pas de compte prorata.", 404);
  const d = JSON.parse(ligne.donnees);
  d.retenues ||= []; // comptes ouverts avant les retenues au DGD
  if (action === "rouvrir") {
    if (!d.cloture) throw new ProrataRefuse("Ce compte n'est pas clôturé.");
    const motif = texte(corps.motif, 200, "Motif de la réouverture");
    d.cloture = null;
    await garder(d, "Compte rouvert", motif);
    await ecrire.noter(compte.email, "Compte prorata rouvert", `${ligne.nom} : ${motif}`);
    return {};
  }
  const trouver = (l, quoi, cle = corps.id) => { const x = l.find((y) => y.id === String(cle || "")); if (!x) throw new ProrataRefuse(`${quoi} introuvable : la liste a peut-être changé.`, 404); return x; };
  const aJour = (x, quoi) => { if (corps.rev !== x.rev) throw perimee(quoi); };
  const nomDe = (e) => d.entreprises.find((x) => x.id === e)?.nom;
  // le maître d'ouvrage verse souvent après la clôture : c'est la seule ligne qui se note encore sur un compte clôturé
  if (action === "retenue_versee") {
    const x = trouver(d.retenues, "Retenue"), verse = jour(corps.verse, "Date du versement", true);
    aJour(x, "Cette retenue");
    if (verse > a) throw new ProrataRefuse("La date du versement est dans le futur.");
    if (verse && verse < x.date) throw new ProrataRefuse(`Le versement ne peut pas précéder la retenue, notée le ${jourFr(x.date)}.`);
    if (verse === x.verse) throw new ProrataRefuse(verse ? "Ce versement est déjà noté à cette date." : "Indiquez la date du versement.");
    x.verse = verse;
    x.rev += 1;
    await garder(d, verse ? "Retenue au DGD versée" : "Versement de la retenue annulé", `${nomDe(x.entreprise)}, ${euros(x.montant)}${verse ? `, le ${jourFr(verse)}` : ""}`);
    return {};
  }
  if (d.cloture) throw new ProrataRefuse("Ce compte est clôturé : il ne change plus.", 409);
  const vu = () => { if (corps.version !== ligne.version) throw perimee("Le compte"); };
  const place = (l, max) => { if (l.length >= max) throw new ProrataRefuse(`Limite atteinte pour ce compte (${max} lignes).`); };
  const retirer = (l, x) => l.splice(l.indexOf(x), 1);

  if (action === "supprimer") {
    if (d.depenses.length || d.appels.length || d.recus.length || d.entreprises.length > 1) throw new ProrataRefuse("Ce compte contient déjà des lignes : il ne peut plus être supprimé.");
    await ecrire.prorataSupprimer(id, ligne.version);
    await ecrire.prorataNoter(id, compte.email, "Compte supprimé", "Compte vide");
    await ecrire.noter(compte.email, "Compte prorata vide supprimé", ligne.nom);
    return {};
  }
  if (action === "regle") {
    aJour(d.regle, "La règle");
    const n = { ...d.regle, lien: lien(corps.lien), date: jour(corps.date, "Convention", true), rev: d.regle.rev + 1 };
    if (d.mode === "participant") n.part = taux(corps.part, "Part de SIGNATURE");
    else {
      if (!Object.hasOwn(BASES, corps.base)) throw new ProrataRefuse("Règle de calcul inconnue.");
      const pct = corps.base === "pourcentage";
      if (pct !== (d.regle.base === "pourcentage") && d.appels.length) throw new ProrataRefuse("Des appels de fonds suivent déjà l'autre règle : supprimez-les avant de changer.");
      if (pct && d.depenses.some((x) => !["toutes", "hors"].includes(x.qui))) throw new ProrataRefuse("Une dépense est à la charge d'une seule entreprise. Avec un pourcentage du marché, mettez-la d'abord au compte ou hors du compte.");
      n.base = corps.base;
      n.frais = pct ? 0 : taux(corps.frais, "Frais de gestion", 20000);
      n.pourcent = pct ? taux(corps.pourcent, "Pourcentage du marché", 20000) : 0;
      n.nombre = pct ? corps.nombre : 0;
      const faits = d.appels.length;
      n.plan = !pct || !faits ? [] : n.nombre === d.regle.nombre ? planDe(d.regle) : [...planDe(d.regle).filter((x) => x.des < faits), { des: faits, nombre: n.nombre }];
      if (pct && !n.pourcent) throw new ProrataRefuse("Pourcentage du marché : à renseigner.");
      if (pct && !(Number.isSafeInteger(n.nombre) && n.nombre >= 1 && n.nombre <= 24)) throw new ProrataRefuse("Nombre d'appels : entre 1 et 24.");
    }
    d.regle = n;
    await garder(d, "Règle modifiée", d.mode === "participant" ? `Part de SIGNATURE : ${pourCent(n.part)}` : n.base === "pourcentage" ? `${BASES[n.base]} : ${pourCent(n.pourcent)} en ${n.nombre} appel${n.nombre > 1 ? "s" : ""}` : `${BASES[n.base]}, frais de gestion ${pourCent(n.frais)}`);
    return {};
  }
  if (action === "cloturer") {
    vu();
    const v = d.mode === "gestionnaire" ? verifications(d, calculer(d, a)) : verificationsRecus(d), non = v.find((x) => !x.ok);
    if (non) throw new ProrataRefuse(`Clôture impossible. ${non.detail.replace(/\.$/, "")}.`);
    d.cloture = { date: a, par: compte.email };
    await garder(d, "Compte clôturé", "");
    await ecrire.noter(compte.email, "Compte prorata clôturé", ligne.nom);
    return {};
  }

  if (d.mode === "participant") {
    if (action === "recu_ajouter" || action === "recu_modifier") {
      const x = { libelle: texte(corps.libelle, 80, "Appel reçu"), date: jour(corps.date, "Date de l'appel"), echeance: jour(corps.echeance, "Échéance", true), montant: centimes(corps.montant, "Montant de l'appel", { negatif: true }), conforme: corps.conforme === true, paye: jour(corps.paye, "Paiement", true), lien: lien(corps.lien) };
      if (x.paye > a) throw new ProrataRefuse("La date du paiement est dans le futur.");
      if (action === "recu_ajouter") { place(d.recus, MAX.recus); d.recus.push({ id: identifiant(), ...x, rev: 1 }); }
      else { const y = trouver(d.recus, "Appel reçu"); aJour(y, "Cet appel"); Object.assign(y, x, { rev: y.rev + 1 }); }
      await garder(d, action === "recu_ajouter" ? "Appel reçu ajouté" : "Appel reçu modifié", `${x.libelle}, ${euros(x.montant)}${x.paye ? `, payé le ${jourFr(x.paye)}` : ""}`);
      return {};
    }
    if (action === "recu_retirer") {
      const y = trouver(d.recus, "Appel reçu"); aJour(y, "Cet appel");
      retirer(d.recus, y);
      await garder(d, "Appel reçu supprimé", [y.libelle, euros(y.montant), `du ${jourFr(y.date)}`, y.lien].filter(Boolean).join(", "));
      return {};
    }
    throw new ProrataRefuse("Action inconnue pour ce compte.");
  }

  if (action === "entreprise_ajouter" || action === "entreprise_modifier") {
    const y = action === "entreprise_modifier" ? trouver(d.entreprises, "Entreprise") : null;
    if (y) aJour(y, "Cette entreprise");
    const x = { nom: y?.signature ? "SIGNATURE" : texte(corps.nom, 80, "Nom de l'entreprise"), lot: propre(corps.lot, 80), marche: centimes(corps.marche, "Marché", { zero: true }), avenants: centimes(corps.avenants, "Avenants", { zero: true, negatif: true }), taux: taux(corps.taux, "Taux") };
    if (d.regle.base === "pourcentage" && !y?.signature && x.marche + x.avenants < 0) throw new ProrataRefuse("Les avenants en moins dépassent le marché de départ : vérifiez les deux montants.");
    if (d.entreprises.some((e) => e !== y && e.nom.toLowerCase() === x.nom.toLowerCase() && e.lot.toLowerCase() === x.lot.toLowerCase())) throw new ProrataRefuse("Cette entreprise est déjà dans le compte avec ce lot.", 409);
    if (y) Object.assign(y, x, { rev: y.rev + 1 });
    else { place(d.entreprises, MAX.entreprises); d.entreprises.push({ id: identifiant(), ...x, rev: 1 }); }
    await garder(d, y ? "Entreprise modifiée" : "Entreprise ajoutée", `${x.nom}, marché ${euros(x.marche)}, avenants ${euros(x.avenants)}`);
    return {};
  }
  if (action === "entreprise_retirer") {
    const y = trouver(d.entreprises, "Entreprise"); aJour(y, "Cette entreprise");
    if (y.signature) throw new ProrataRefuse("SIGNATURE tient le compte : elle ne peut pas en être retirée.");
    if (d.depenses.some((x) => x.qui === y.id) || d.appels.some((p) => p.lignes[y.id])) throw new ProrataRefuse("Cette entreprise a déjà une dépense ou un appel : elle reste dans le compte.");
    retirer(d.entreprises, y);
    await garder(d, "Entreprise retirée", y.nom);
    return {};
  }
  if (action === "depense_ajouter" || action === "depense_modifier") {
    const y = action === "depense_modifier" ? trouver(d.depenses, "Dépense") : null;
    if (y) aJour(y, "Cette dépense");
    const qui = String(corps.qui || "");
    if (!["toutes", "hors"].includes(qui)) {
      trouver(d.entreprises, "Entreprise", qui);
      if (d.regle.base === "pourcentage") throw new ProrataRefuse("Avec un pourcentage du marché, une dépense est payée par le compte ou gardée hors du compte.");
    }
    const tva = lignesTva(corps.tva);
    const x = { date: jour(corps.date, "Date de la dépense"), nature: texte(corps.nature, 80, "Dépense"), montant: centimes(ttc(tva), "Total de la facture", { negatif: true }), tva, qui, fournisseur: propre(corps.fournisseur, 80), numero: propre(corps.numero, 40), lien: lien(corps.lien) };
    const m = (t) => t.toLowerCase().replace(/[^a-z0-9]/g, "");
    // une facture déjà confirmée en deux lignes ne redemande rien tant que ses références ne changent pas
    const facture = (z) => `${m(z.numero)}|${m(z.fournisseur)}`, lienNeuf = x.lien && x.lien !== y?.lien, numeroNeuf = m(x.numero) && (!y || facture(x) !== facture(y));
    const meme = d.depenses.find((z) => z !== y && ((lienNeuf && z.lien === x.lien) || (numeroNeuf && facture(z) === facture(x))));
    const alertes = [
      meme && `Cette facture est déjà dans le compte : ${meme.nature}, ${euros(meme.montant)}. Confirmez seulement si elle doit être partagée en deux lignes.`,
      // compléter la TVA d'une ancienne dépense ne doit pas changer son total sans qu'on le voie
      y && !y.tva && y.montant !== x.montant && `Le total TTC était de ${euros(y.montant)} et devient ${euros(x.montant)}. Confirmez seulement si c'est bien celui de la facture.`,
    ].filter(Boolean);
    if (alertes.length && corps.confirmer !== true) throw new ProrataRefuse(alertes.join(" "), 409, "confirmer");
    if (y) Object.assign(y, x, { rev: y.rev + 1 });
    else { place(d.depenses, MAX.depenses); d.depenses.push({ id: identifiant(), ...x, rev: 1 }); }
    await garder(d, y ? "Dépense modifiée" : "Dépense ajoutée", `${x.nature}, ${detailTva(x)}, ${qui === "toutes" ? (d.regle.base === "pourcentage" ? "payée par le compte" : "partagée") : qui === "hors" ? "hors du compte" : `${d.entreprises.find((e) => e.id === qui).nom} seule`}`);
    return {};
  }
  if (action === "depense_retirer") {
    const y = trouver(d.depenses, "Dépense"); aJour(y, "Cette dépense");
    retirer(d.depenses, y);
    await garder(d, "Dépense supprimée", [y.nature, detailTva(y), `du ${jourFr(y.date)}`, y.fournisseur, y.numero && `facture ${y.numero}`, y.lien].filter(Boolean).join(", "));
    return {};
  }
  if (action === "appeler") {
    vu(); // les montants enregistrés sont ceux que la personne vient de relire
    const c = calculer(d, a), echeance = jour(corps.echeance, "Date limite de règlement");
    if (c.manque.length) throw new ProrataRefuse(c.manque[0]);
    if (echeance < a) throw new ProrataRefuse("La date limite de règlement est déjà passée.");
    const pct = d.regle.base === "pourcentage", l = c.lignes.filter((x) => x.prochain.ttc);
    const lignes = Object.fromEntries(l.map((x) => [x.id, x.prochain.ttc]));
    if (!c.lignes.some((x) => x.reste)) throw new ProrataRefuse("Rien à appeler : tout l'a déjà été.");
    place(d.appels, MAX.appels);
    const no = Math.max(d.dernier_appel || 0, ...d.appels.map((p) => p.no)) + 1; // un numéro déjà donné ne resservira pas : l'appel supprimé a pu être envoyé
    d.dernier_appel = no;
    d.appels.push({ id: identifiant(), no, date: a, echeance, lignes, ...((pct || c.en_ht) && { detail: Object.fromEntries(l.map((x) => [x.id, { ht: x.prochain.ht, tva: x.prochain.tva }])) }), ...(pct && { factures: {} }) });
    await garder(d, `Appel ${repereTrace(d, d.appels.at(-1))} enregistré`, `${euros(c.a_appeler)} à demander${c.a_rendre ? `, ${euros(c.a_rendre)} en faveur d'entreprises` : ""}, à régler avant le ${jourFr(echeance)}`);
    return {};
  }
  if (action === "facture_noter") {
    const p = trouver(d.appels, "Appel de fonds", corps.appel), e = trouver(d.entreprises, "Entreprise", corps.entreprise), numero = propre(corps.numero, 40);
    if (!p.factures || !p.detail?.[e.id]) throw new ProrataRefuse("Aucune facture n'est attendue pour cette entreprise sur cet appel.");
    const avant = p.factures[e.id] || "";
    if (String(corps.avant ?? "") !== avant) throw perimee("Le numéro de cette facture");
    if (numero === avant) throw new ProrataRefuse(numero ? "Ce numéro est déjà noté." : "Numéro de facture : à renseigner.");
    // « F 12 », « f-12 » et « F12 » sont le même numéro ; 1-11 et 11-1 non
    const m = (t) => (t.toLowerCase().match(/[a-z]+|\d+/g) || [t]).join("-");
    if (numero && d.appels.some((q) => Object.entries(q.factures || {}).some(([k, v]) => (q !== p || k !== e.id) && m(v) === m(numero)))) throw new ProrataRefuse("Ce numéro est déjà noté pour une autre facture de ce compte.", 409);
    if (numero) p.factures[e.id] = numero; else delete p.factures[e.id];
    await garder(d, numero ? "Facture d'appel notée" : "Numéro de facture effacé", `${e.nom}, appel ${repereTrace(d, p)}, ${numero || avant}${numero && avant ? `, à la place de ${avant}` : ""}`);
    return {};
  }
  if (action === "appel_retirer") {
    const p = trouver(d.appels, "Appel de fonds");
    if (p !== d.appels.at(-1)) throw new ProrataRefuse("Seul le dernier appel peut être supprimé.");
    if (d.reglements.some((r) => r.appel === p.id)) throw new ProrataRefuse("Cet appel a déjà un règlement : retirez-le d'abord.");
    if (Object.keys(suivre(d).retenu[p.id]).length) throw new ProrataRefuse("Cet appel est couvert par une retenue au DGD : retirez-la d'abord.");
    if (Object.keys(p.factures || {}).length) throw new ProrataRefuse("Une facture est déjà notée sur cet appel : effacez d'abord son numéro.");
    const nom = repereTrace(d, p);
    retirer(d.appels, p);
    if (d.regle.plan?.length) d.regle.plan = d.regle.plan.map((x) => ({ ...x, des: Math.min(x.des, d.appels.length) })).filter((x, i, l) => x.des !== l[i + 1]?.des);
    await garder(d, `Appel ${nom} supprimé`, "Ses montants redeviennent à appeler");
    return {};
  }
  if (action === "reglement") {
    const p = trouver(d.appels, "Appel de fonds", corps.appel), e = trouver(d.entreprises, "Entreprise", corps.entreprise);
    if (e.signature || !p.lignes[e.id]) throw new ProrataRefuse("Cette entreprise n'a rien à régler sur cet appel.");
    const montant = centimes(corps.montant, "Règlement", { negatif: true }), date = jour(corps.date, "Date du règlement"), reste = restes(d)[p.id][e.id] || 0;
    if (corps.reste !== reste) throw perimee("Ce qui reste dû par cette entreprise");
    if (date > a) throw new ProrataRefuse("La date du règlement est dans le futur.");
    // reçu (+) d'une entreprise qui doit, ou rendu (−) à une entreprise créditrice ; dépasser reste possible, mais voulu
    if ((montant > 0 ? montant > Math.max(0, reste) : montant < Math.min(0, reste)) && corps.confirmer !== true) throw new ProrataRefuse(montant > 0 ? `Ce règlement dépasse de ${euros(montant - Math.max(0, reste))} ce qui reste dû. Confirmez pour le garder en trop-perçu.` : `Ce remboursement dépasse de ${euros(Math.min(0, reste) - montant)} ce qui est à rendre. Confirmez pour l'enregistrer.`, 409, "confirmer");
    place(d.reglements, MAX.reglements);
    d.reglements.push({ id: identifiant(), appel: p.id, entreprise: e.id, date, montant });
    await garder(d, montant > 0 ? "Règlement reçu" : "Remboursement fait", `${e.nom}, appel ${repereTrace(d, p)}, ${euros(Math.abs(montant))}, le ${jourFr(date)}`);
    return {};
  }
  if (action === "reglement_retirer") {
    const r = trouver(d.reglements, "Règlement");
    retirer(d.reglements, r);
    await garder(d, "Règlement retiré", `${d.entreprises.find((e) => e.id === r.entreprise)?.nom}, ${euros(r.montant)}, du ${jourFr(r.date)}`);
    return {};
  }
  if (action === "retenue_ajouter") {
    const e = trouver(d.entreprises, "Entreprise"), montant = centimes(corps.montant, "Retenue"), date = jour(corps.date, "Date de la retenue");
    const reste = e.signature ? 0 : solde(restes(d), e.id);
    if (corps.reste !== reste) throw perimee("Ce qui reste dû par cette entreprise");
    if (reste <= 0) throw new ProrataRefuse("Cette entreprise ne doit plus rien : il n'y a rien à retenir.");
    if (montant > reste) throw new ProrataRefuse(`La retenue dépasse ce que l'entreprise doit encore : ${euros(reste)}.`);
    if (date > a) throw new ProrataRefuse("La date de la retenue est dans le futur.");
    place(d.retenues, MAX.retenues);
    d.retenues.push({ id: identifiant(), entreprise: e.id, date, montant, verse: "", rev: 1 });
    await garder(d, "Retenue au DGD notée", `${e.nom}, ${euros(montant)}, le ${jourFr(date)}`);
    return {};
  }
  if (action === "retenue_retirer") {
    const x = trouver(d.retenues, "Retenue");
    aJour(x, "Cette retenue");
    retirer(d.retenues, x);
    await garder(d, "Retenue au DGD retirée", `${nomDe(x.entreprise)}, ${euros(x.montant)}, du ${jourFr(x.date)}${x.verse ? `, versée le ${jourFr(x.verse)}` : ""}`);
    return {};
  }
  throw new ProrataRefuse("Action inconnue.");
}
