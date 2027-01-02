// Test de non-régression du serveur SIGMA. Données entièrement fictives. Lancement : npm test (dans serveur/).
// Gestion analytique : ce que chaque profil peut faire et ne peut pas faire, et le circuit de validation.
import assert from "node:assert/strict";
const R = new URL("../src/", import.meta.url).href;
const { lireAnalytique: lireEnsemble, lireFactures, agirAnalytique, lireOriginal, lireHistorique, analytiquePourSigma, AnalytiqueRefuse } = await import(R + "analytique.js");
const { droitsDe, validerCompte, PageAncienne, porteeAnalytique, chantiersPermis } = await import(R + "comptes.js");

const P = { chantiers: [{ id: "c1aaaaaa", nom: "Opération A", lieu: "Ville A" }, { id: "c2aaaaaa", nom: "Opération B", lieu: "" }], livraisons: [{ chantier: "Opération A", materiaux: "Béton C25", fournisseur: "Béton Essai", date: "2026-11-23", statut: "recue" }, { chantier: "opération b", materiaux: "Nacelle", date: "2026-11-25", statut: "prevue" }, { chantier: "Autre opération", materiaux: "Hors périmètre" }] };
const F = {}, FI = {}, RG = {}, H = [], REG = {}, AV = [];
const FICHES = { c1aaaaaa: { id: "c1aaaaaa", adresse: "", reference: "", alias: "[]", marche: 500000, budgets: '{"Béton":90000}', archive: 0 } };
const coffre = {
  listerComptes: () => [{ email: "sec@x.test", nom: "Sec", profil: "secretaire", actif: 1, droits: JSON.stringify({ an_import: true, an_saisie: true, _revu: true }) }, { email: "cond@x.test", nom: "Cond", profil: "conducteur", actif: 1, droits: JSON.stringify({ an_avis: true, _revu: true }) }, { email: "chef@x.test", nom: "Chef", profil: "chef", actif: 1, droits: "{}" }],
  creerAvis: (pour, texte) => { AV.push({ pour, texte }); },
  lirePartage: (c) => (P[c] ? { valeur: JSON.stringify(P[c]), modifie: 1 } : null), ecrirePartage: (c, v) => { P[c] = JSON.parse(v); },
  lireReglage: (c) => REG[c] ?? null, ecrireReglage: (c, v) => { REG[c] = v; }, noter: () => {}, noterConso: async () => {},
  anLireFiches: () => Object.values(FICHES), anEcrireFiche: (id, adresse, reference, alias, marche, budgets, archive) => { FICHES[id] = { id, adresse, reference, alias, marche, budgets, archive }; },
  totalConso: () => ({ nombre: 0, entree: 0 }), compterDemande: () => ({ accepte: true }), anTotaux(){ const v=Object.values(F).filter(f=>f.etat==="validee"), par=(l,k)=>Object.values(l.reduce((m,x)=>{ const c=JSON.stringify(k(x)); (m[c]||={...k(x),total:0}).total+=x.ht??x.total_ht; return m; },{})).sort((x,y)=>y.total-x.total); return { validees:{n:v.length,total:v.reduce((s,f)=>s+f.total_ht,0)}, attente:Object.values(F).filter(f=>["a_valider","doublon"].includes(f.etat)).length, fournisseurs:par(v,f=>({fournisseur:f.fournisseur})).slice(0,6), affectations:par(v.flatMap(f=>JSON.parse(f.lignes)),l=>({chantier:l.chantier,categorie:l.categorie})) }; }, remplacerPartage(c,attendue,v){ if((this.lirePartage(c)?.valeur??null)!==attendue) return false; this.ecrirePartage(c,v); return true; }, anListerFactures: () => ({ factures: Object.values(F), suite: null }), anLireFacture: (id) => F[id] || null, anFactureParHash: (h) => { const f = Object.values(F).find((x) => x.hash === h); return f ? { id: f.id, fournisseur: f.fournisseur, numero: f.numero } : null; },
  anDoublon: () => null, anEcrireFacture: (f, maj, suivi) => { F[f.id] = { suivi: "{}", ...(F[f.id] || {}), ...f, maj: 1, ...(suivi ? { suivi: suivi.neuf } : {}) }; return true; }, anEtat: (id, e, vue, suivi) => { F[id].etat = e; F[id].suivi = suivi; return true; }, anSuivi: (id, v) => { F[id].suivi = v; return true; },
  anAvoirRelie: (cle, num, id) => Object.values(F).some((f) => f.id !== id && f.cle === cle && f.numero.toLowerCase() === num.toLowerCase() && JSON.parse(f.suivi || "{}").avoir_de),
  anLier: (l) => { for (const x of l) { F[x.id].etat = x.etat; F[x.id].suivi = x.suivi; } return true; },
  anSupprimerFacture: (id) => { delete F[id]; }, anEcrireFichier: (h, p) => { FI[h] = p; }, anLireFichier: (h) => FI[h] || null,
  anListerRegles: () => Object.values(RG), anLireRegle: (c) => RG[c] || null, anEcrireRegle: (cle, fournisseur, chantier, categorie) => { RG[cle] = { cle, fournisseur, chantier, categorie }; }, anSupprimerRegle: (c) => { delete RG[c]; },
  anNoter: (facture, qui, action, detail) => { H.push({ facture, qui, action, detail }); }, anLireHistorique: (id) => H.filter((h) => h.facture === id),
};
let reponseIA = {};
globalThis.fetch = async () => new Response(JSON.stringify({ id: "m", type: "message", role: "assistant", model: "x", content: [{ type: "tool_use", id: "t", name: "enregistrer_facture", input: reponseIA }], stop_reason: "tool_use", usage: { input_tokens: 1, output_tokens: 1 } }), { status: 200, headers: { "content-type": "application/json" } });
const env = { ANTHROPIC_API_KEY: "test", ADRESSES_AUTORISEES: "dir@x.test" };
const compte = (email, profil, exceptions = {}) => ({ email, profil, droits: droitsDe(profil, { ...exceptions, _revu: true }), chantiers: null }); // fiches décidées par la direction
const dir = compte("dir@x.test", "direction"), sec = compte("sec@x.test", "secretaire", { an_import: true, an_saisie: true }), cond = { ...compte("cond@x.test", "conducteur", { an_avis: true }), portee: { tous: true, a_confirmer: false, chantiers: [] } }, chef = compte("chef@x.test", "chef", { an_saisie: true, an_avis: true, an_validation: true });
const secDeleguee = compte("sec2@x.test", "secretaire", { an_validation: true });
const pdf = (n) => "JVBERi0xLjQK" + "A".repeat(200) + n;
const refuse = (statut) => (e) => e instanceof AnalytiqueRefuse && e.statut === statut;
const lireAnalytique = async (c, k) => ({ ...(await lireEnsemble(c, k)), ...(await lireFactures(c, k)) }); // comme la route
const agir = (c, corps) => agirAnalytique(env, coffre, c, ["facture", "etat", "corbeille", "supprimer", "comptable", "paiement", "visa", "refuser"].includes(corps.action) ? { maj: F[corps.id]?.maj ?? 1, dernier_avis: JSON.parse(F[corps.id]?.suivi || "{}").avis?.at(-1).quand || 0, ...corps } : corps);
const suivi = (id) => JSON.parse(F[id].suivi || "{}");

// --- droits d'office : aucune validation ni suppression pour la secrétaire, rien pour le chef
assert.deepEqual([sec.droits.an_saisie, sec.droits.an_validation, sec.droits.an_comptable, sec.droits.an_paiement, sec.droits.an_suppression, sec.droits.finances], [true, false, false, false, false, false]);
assert.deepEqual([cond.droits.an_avis, cond.droits.an_saisie, cond.droits.an_validation, cond.droits.finances], [true, false, false, false]);
assert.ok(Object.entries(chef.droits).filter(([k]) => k.startsWith("an_")).every(([, v]) => v === false), "aucun droit analytique pour un chef, même accordé par exception");

// --- chantiers autorisés d'un conducteur : aucun coché = aucun accès ; tous = permission explicite ; un compte d'avant la règle n'a aucun chantier
const FICHE = { formulaire: 2, email: "c@x.test", profil: "conducteur", droits: {} }; // la page actuelle de gestion des comptes
assert.deepEqual(validerCompte({}, { ...FICHE, portee: { decision: "liste", chantiers: ["c1aaaaaa", "c1aaaaaa", "<script>", 12] } }).exceptions, { _revu: true, _tous_chantiers: false, _chantiers_an: ["c1aaaaaa"] });
assert.deepEqual(validerCompte({}, { ...FICHE, portee: { decision: "liste", chantiers: [] } }).exceptions, { _revu: true, _tous_chantiers: false, _chantiers_an: [] }, "rien de coché : aucun chantier");
assert.throws(() => validerCompte({}, { email: "c@x.test", profil: "conducteur" }), PageAncienne, "sans le numéro de formulaire actuel : refusé");
assert.deepEqual(validerCompte({}, { ...FICHE, portee: { decision: "tous", chantiers: ["c1aaaaaa"] } }).exceptions, { _revu: true, _tous_chantiers: true });
assert.throws(() => validerCompte({}, { email: "c@x.test", profil: "conducteur", tous_chantiers: true, chantiers_an: ["c1aaaaaa"] }), PageAncienne, "une page restée ouverte n'accorde rien : elle est refusée");
assert.throws(() => validerCompte({}, { email: "c@x.test", profil: "conducteur", portee: { decision: "tous" } }), PageAncienne);
for (const decision of ["oui", true, "TOUS", "", null, 1]) for (const base of [FICHE]) assert.throws(() => validerCompte({}, { ...base, portee: { decision } }), /illisible/, "« tous » doit être un vrai choix : une valeur approximative est refusée, pas devinée");
for (const portee of [[], "tous", 1, true]) assert.throws(() => validerCompte({}, { ...FICHE, portee }), /illisible/);
assert.throws(() => validerCompte({}, { ...FICHE }), /manquant/, "la page actuelle doit toujours porter le choix des chantiers d'un conducteur");
for (const profil of ["chef", "secretaire"]) { const e = validerCompte({}, { formulaire: 2, email: "c@x.test", profil, droits: {}, portee: { decision: "tous", chantiers: ["c1aaaaaa"] } }).exceptions; assert.ok(!("_tous_chantiers" in e) && !("_chantiers_an" in e), profil); }
assert.deepEqual(porteeAnalytique("conducteur", {}), { tous: false, a_confirmer: true, chantiers: [] }, "compte d'avant la règle : aucun chantier tant que la direction n'a pas choisi (décision 50)");
assert.deepEqual(porteeAnalytique("conducteur", { _chantiers_an: ["c2aaaaaa"] }), { tous: false, a_confirmer: true, chantiers: [] }, "une liste sans décision enregistrée n'ouvre rien");
for (const faux of ["oui", 1, "true", null, {}]) assert.equal(porteeAnalytique("conducteur", { _tous_chantiers: faux }).tous, false, "« tous » n'est accordé que par un vrai oui enregistré");
assert.deepEqual(porteeAnalytique("conducteur", { _tous_chantiers: true }), { tous: true, a_confirmer: false, chantiers: [] });
assert.deepEqual(porteeAnalytique("conducteur", { _tous_chantiers: false }), { tous: false, a_confirmer: false, chantiers: [] });
assert.deepEqual(porteeAnalytique("conducteur", { _tous_chantiers: false, _chantiers_an: ["c2aaaaaa"] }), { tous: false, a_confirmer: false, chantiers: ["c2aaaaaa"] });
assert.equal(chantiersPermis({ portee: porteeAnalytique("conducteur", {}) }).size, 0, "compte d'avant la règle : ensemble vide, jamais « tous »");
assert.equal(chantiersPermis({ portee: { tous: true, a_confirmer: true, chantiers: [] } }).size, 0, "un réglage à confirmer n'ouvre jamais tous les chantiers, même mal formé");
assert.equal(chantiersPermis({ portee: { tous: "oui", chantiers: ["c1aaaaaa"] } }).size, 1, "« tous » approximatif : seulement la liste");
assert.equal(chantiersPermis({ portee: {} }).size, 0, "périmètre vide ou mal formé : aucun chantier");
assert.equal(chantiersPermis({ profil: "conducteur" }).size, 0, "conducteur sans réglage lisible : aucun chantier, jamais tous");
assert.equal(chantiersPermis({ profil: "secretaire" }), null); assert.equal(chantiersPermis({ profil: "direction" }), null);
assert.equal(porteeAnalytique("secretaire", { _chantiers_an: ["c2aaaaaa"] }), null);
assert.equal(chantiersPermis({ portee: { tous: false, chantiers: [] } }).size, 0); assert.equal(chantiersPermis({ portee: { tous: true, chantiers: [] } }), null); assert.equal(chantiersPermis({ chantiers: ["c1aaaaaa"] }).size, 1);

// --- le chef de chantier n'entre pas
await assert.rejects(lireAnalytique(coffre, chef), refuse(403));
for (const action of ["importer", "facture", "soumettre", "avis", "comptable", "paiement", "supprimer", "chantier", "parametres"]) await assert.rejects(agir(chef, { action, id: "x", pdf: pdf(0) }), refuse(403), `chef : ${action}`);

// --- la secrétaire importe : jamais de validation automatique, même si tout concorde
reponseIA = { lisible: true, type: "facture", fournisseur: "Béton Essai", numero: "FA-1", date: "2026-11-24", total_ht: 1000, total_ttc: 1200, lignes: [{ libelle: "Béton", montant_ht: 700, chantier: "c1aaaaaa", confiance: "sur", categorie: "Béton" }, { libelle: "Pompe", montant_ht: 300, chantier: "c1aaaaaa", confiance: "sur", categorie: "Location" }] };
const f1 = (await agir(sec, { action: "importer", nom: "fa1.pdf", pdf: pdf(1) })).facture;
assert.equal(f1.etat, "a_valider", "importée par la secrétaire : en attente, pas validée");
// la même facture importée par la direction est validée automatiquement, comme avant
const fDir = (await agir(dir, { action: "importer", nom: "fa-dir.pdf", pdf: pdf(9) })).facture;
assert.equal(fDir.etat, "validee");

// --- ce que la secrétaire voit : les factures à traiter et ses importations, pas la facture déjà validée de la direction
// (importer ou affecter ne donne pas la lecture de toutes les factures), et ni marché ni budget
const vueSec = await lireAnalytique(coffre, sec);
assert.deepEqual(vueSec.factures.map((f) => f.id), [f1.id]);
await assert.rejects(lireOriginal(coffre, sec, fDir.id), refuse(403), "PDF d'une facture validée : fermé à l'affectation seule");
await assert.rejects(agir(sec, { action: "etat", id: fDir.id, etat: "rejetee" }), refuse(403));
assert.ok(vueSec.chantiers.every((c) => c.marche === 0 && Object.keys(c.budgets).length === 0), "ni marché ni budget sans le droit finances");
assert.ok(!JSON.stringify(vueSec).includes("500000") && !JSON.stringify(vueSec).includes("90000"));
assert.deepEqual(vueSec.droits, { consultation: false, importer: true, saisie: true, avis: false, validation: false, comptable: false, paiement: false, suppression: false, finances: false });
assert.equal((await lireAnalytique(coffre, dir)).chantiers[0].marche, 500000, "la direction garde le marché");
await assert.rejects(analytiquePourSigma(coffre, sec), refuse(403));

// --- elle corrige et ventile sur deux chantiers, puis soumet
await agir(sec, { action: "facture", id: f1.id, lignes: [{ libelle: "Béton", ht: 700, chantier: "c1aaaaaa", categorie: "Béton" }, { libelle: "Pompe", ht: 300, chantier: "c2aaaaaa", categorie: "Location" }] });
assert.deepEqual(JSON.parse(F[f1.id].lignes).map((l) => l.chantier), ["c1aaaaaa", "c2aaaaaa"], "ventilation sur deux chantiers");
await assert.rejects(agir(sec, { action: "facture", id: f1.id, valider: true }), refuse(403), "la secrétaire ne valide pas");
assert.equal(F[f1.id].etat, "a_valider");
await agir(sec, { action: "soumettre", id: f1.id });
assert.equal(suivi(f1.id).soumise.qui, "sec@x.test");
await assert.rejects(agir(sec, { action: "soumettre", id: f1.id }), refuse(409));
await assert.rejects(agir(sec, { action: "facture", id: f1.id, numero: "X" }), refuse(409), "soumise : pas de modification sans la reprendre");
// une facture dont les totaux ne concordent pas ne peut pas être soumise
reponseIA = { lisible: true, type: "facture", fournisseur: "Loueur Essai", numero: "L-2", date: "2026-11-25", total_ht: 500, lignes: [{ libelle: "Nacelle", montant_ht: 300, chantier: "c2aaaaaa", confiance: "sur", categorie: "Location" }] };
const f2 = (await agir(sec, { action: "importer", nom: "l2.pdf", pdf: pdf(2) })).facture;
await assert.rejects(agir(sec, { action: "soumettre", id: f2.id }), refuse(400));

// --- ce qui reste interdit à la secrétaire
for (const [action, plus] of [["retourner", { motif: "x" }], ["comptable", {}], ["paiement", {}], ["supprimer", {}], ["avis", { sens: "favorable" }], ["chantier", { nom: "Z", marche: 1 }], ["parametres", { categories: ["A"] }], ["regle_supprimer", { cle: "x" }]]) {
  await assert.rejects(agir(sec, { action, id: f1.id, ...plus }), refuse(403), `secrétaire : ${action}`);
}
await assert.rejects(agir(sec, { action: "etat", id: fDir.id, etat: "a_valider" }), refuse(403), "défaire une validation est une décision de validation");
assert.ok(F[f1.id] && F[fDir.id], "aucune facture supprimée");

// --- le conducteur : dépenses des chantiers seulement, avis technique, rien d'autre
reponseIA = { lisible: true, type: "facture", fournisseur: "Assureur Essai", numero: "AS-3", date: "2026-11-26", total_ht: 4000, lignes: [{ libelle: "Assurance", montant_ht: 4000, chantier: "fg", confiance: "sur", categorie: "Frais généraux" }] };
const fFG = (await agir(sec, { action: "importer", nom: "as3.pdf", pdf: pdf(3) })).facture;
await agir(sec, { action: "facture", id: f2.id, total_ht: 500, lignes: [{ libelle: "Nacelle", ht: 300, chantier: "c2aaaaaa", categorie: "Location" }, { libelle: "Frais de dossier", ht: 200, chantier: "fg", categorie: "Frais généraux" }] });
const vueCond = await lireAnalytique(coffre, cond);
assert.ok(!vueCond.factures.some((f) => f.id === fFG.id), "une facture de frais généraux n'est pas montrée au conducteur");
const f2Cond = vueCond.factures.find((f) => f.id === f2.id);
assert.deepEqual(f2Cond.lignes.map((l) => l.chantier), ["c2aaaaaa"], "les lignes de frais généraux sont retirées");
assert.equal(f2Cond.total_ht, 300, "il ne voit que le montant de son chantier");
assert.deepEqual([f2Cond.pdf, f2Cond.partielle, f2Cond.total_ttc, f2Cond.remarque], [false, true, 0, ""], "facture partielle : pas de PDF, pas de total, pas de remarque");
// le PDF d'origine montrerait les frais généraux : refusé, y compris par lien direct ; l'historique ne livre pas le détail des autres
await assert.rejects(lireOriginal(coffre, cond, f2.id), refuse(403), "PDF d'une facture qui porte aussi des frais généraux");
assert.ok((await lireHistorique(coffre, cond, f2.id)).historique.every((h) => h.detail === "" && h.qui === ""), "historique d'une facture partielle : aucune ligne des autres en clair");
assert.equal(vueCond.factures.find((f) => f.id === f1.id).pdf, true, "facture entièrement sur ses chantiers : PDF ouvert");
await assert.rejects(analytiquePourSigma(coffre, cond), refuse(403), "l'assistant ne lui donne pas la synthèse analytique");
assert.ok(!JSON.stringify(vueCond).includes("4000") && !JSON.stringify(vueCond).includes("500000"));
assert.equal(vueCond.regles.length, 0);
await assert.rejects(lireOriginal(coffre, cond, fFG.id), refuse(403));
await assert.rejects(lireHistorique(coffre, cond, fFG.id), refuse(403));
assert.ok((await lireOriginal(coffre, cond, f1.id)).pdf.startsWith("JVBER"));
for (const [action, plus] of [["importer", { pdf: pdf(7) }], ["facture", { numero: "X" }], ["facture", { valider: true }], ["soumettre", {}], ["retourner", { motif: "x" }], ["comptable", {}], ["paiement", {}], ["supprimer", {}], ["etat", { etat: "rejetee" }]]) {
  await assert.rejects(agir(cond, { action, id: f1.id, ...plus }), refuse(403), `conducteur : ${action}`);
}
await assert.rejects(agir(cond, { action: "avis", id: fFG.id, sens: "favorable" }), refuse(403), "pas d'avis sur une facture qu'il ne voit pas");
await assert.rejects(agir(cond, { action: "avis", id: f1.id, sens: "reserve" }), refuse(400), "une réserve s'explique");
await agir(cond, { action: "avis", id: f1.id, sens: "reserve", texte: "Quantité à vérifier avec le bon de livraison" });
assert.equal(suivi(f1.id).avis[0].sens, "reserve");
assert.equal(F[f1.id].etat, "a_valider", "un avis n'est pas une validation");

// --- la direction retourne, la secrétaire corrige et soumet de nouveau, la direction valide
await assert.rejects(agir(dir, { action: "retourner", id: f1.id }), refuse(400), "un retour porte un motif");
await agir(dir, { action: "retourner", id: f1.id, motif: "Le poste pompe va sur l'opération A" });
assert.equal(suivi(f1.id).retour.motif, "Le poste pompe va sur l'opération A"); assert.equal(suivi(f1.id).soumise, null);
assert.equal((await lireAnalytique(coffre, sec)).factures.find((f) => f.id === f1.id).suivi.retour.qui, "dir@x.test", "la secrétaire voit la facture retournée");
await agir(sec, { action: "facture", id: f1.id, lignes: [{ libelle: "Béton", ht: 700, chantier: "c1aaaaaa", categorie: "Béton" }, { libelle: "Pompe", ht: 300, chantier: "c1aaaaaa", categorie: "Location" }] });
await agir(sec, { action: "soumettre", id: f1.id });
assert.equal(suivi(f1.id).retour, null);
await agir(dir, { action: "facture", id: f1.id, valider: true });
assert.equal(F[f1.id].etat, "validee"); assert.equal(suivi(f1.id).validee.qui, "dir@x.test"); assert.equal(suivi(f1.id).soumise, null);
await assert.rejects(agir(sec, { action: "facture", id: f1.id, numero: "X" }), refuse(409), "validée : la secrétaire ne la modifie plus");

// --- trois décisions distinctes, dans l'ordre : analytique, comptable, paiement
await assert.rejects(agir(dir, { action: "paiement", id: f1.id }), refuse(409), "pas de paiement sans validation comptable");
await assert.rejects(agir(dir, { action: "comptable", id: f2.id }), refuse(409), "pas de validation comptable sans validation analytique");
// l'accord du conducteur vient avant la comptabilité ; la secrétaire ne le donne pas
await assert.rejects(agir(dir, { action: "comptable", id: f1.id }), (e) => e.statut === 409 && /conducteur de travaux.*Opération A/.test(e.message));
await assert.rejects(agir(sec, { action: "visa", id: f1.id }), refuse(403)); await assert.rejects(agir(sec, { action: "refuser", id: f1.id, motif: "x", suite: "corriger" }), refuse(403));
await agir(cond, { action: "visa", id: f1.id }); assert.equal(suivi(f1.id).visas.c1aaaaaa.qui, "cond@x.test");
await agir(dir, { action: "comptable", id: f1.id });
assert.ok(suivi(f1.id).comptable && !suivi(f1.id).paiement, "valider en comptabilité n'autorise pas le paiement");
await agir(dir, { action: "paiement", id: f1.id });
assert.equal(suivi(f1.id).paiement.qui, "dir@x.test");
await assert.rejects(agir(dir, { action: "comptable", id: f1.id, retirer: true }), refuse(409));
// une facture remise à valider perd ses validations suivantes
await agir(dir, { action: "etat", id: f1.id, etat: "a_valider" });
assert.deepEqual([suivi(f1.id).validee, suivi(f1.id).comptable, suivi(f1.id).paiement], [null, null, null]);

// --- délégation individuelle : la validation analytique accordée à une personne ne donne rien d'autre
await agir(sec, { action: "soumettre", id: f1.id });
await agir(secDeleguee, { action: "facture", id: f1.id, valider: true });
assert.equal(F[f1.id].etat, "validee");
for (const action of ["comptable", "paiement", "supprimer", "parametres"]) await assert.rejects(agir(secDeleguee, { action, id: f1.id }), refuse(403), `déléguée : ${action}`);
assert.equal((await lireAnalytique(coffre, secDeleguee)).chantiers[0].marche, 0);

// --- historique : chaque étape y figure, avec son auteur
const hist = (await lireHistorique(coffre, dir, f1.id)).historique.map((h) => h.action);
for (const etape of ["Importée", "Soumise à validation", "Avis technique", "Retournée pour correction", "Validée", "Validation comptable", "Paiement autorisé", "Remise à valider"]) assert.ok(hist.includes(etape), `historique : ${etape}`);
assert.ok(H.every((h) => h.qui), "chaque ligne d'historique a un auteur");

// --- conducteur : chantiers autorisés, livraisons, contestation, proposition d'affectation
const condA = { ...cond, portee: { tous: false, a_confirmer: false, chantiers: ["c1aaaaaa"] } };
// aucun chantier autorisé : rien, ni facture, ni chantier, ni livraison, ni PDF, ni avis
const condRien = { ...cond, portee: { tous: false, a_confirmer: false, chantiers: [] } };
await assert.rejects(lireAnalytique(coffre, condRien), refuse(403), "aucun chantier coché : le module lui-même reste fermé");
await assert.rejects(lireAnalytique(coffre, { ...cond, portee: undefined }), refuse(403), "conducteur sans réglage lisible : fermé");
for (const id of [f1.id, f2.id]) { await assert.rejects(lireOriginal(coffre, condRien, id), refuse(403)); await assert.rejects(lireHistorique(coffre, condRien, id), refuse(403)); await assert.rejects(agir(condRien, { action: "avis", id, sens: "favorable" }), refuse(403)); await assert.rejects(agir(condRien, { action: "proposer", id, lignes: [{ n: 0, chantier: "c1aaaaaa" }] }), refuse(403)); }
const vueA = await lireAnalytique(coffre, condA);
assert.deepEqual(vueA.chantiers.map((c) => c.id), ["c1aaaaaa"], "seulement ses chantiers autorisés");
assert.ok(vueA.factures.every((f) => f.lignes.every((l) => l.chantier === "c1aaaaaa")) && !vueA.factures.some((f) => f.id === f2.id), "aucune ligne d'un autre chantier");
assert.deepEqual(vueA.livraisons.map((l) => l.materiaux), ["Béton C25"], "livraisons de ses chantiers seulement");
assert.deepEqual((await lireAnalytique(coffre, cond)).livraisons.map((l) => l.chantier), ["c1aaaaaa", "c2aaaaaa"]);
assert.equal((await lireAnalytique(coffre, sec)).livraisons, undefined);
await assert.rejects(lireOriginal(coffre, condA, f2.id), refuse(403), "PDF d'une facture hors de ses chantiers");
await assert.rejects(agir(condA, { action: "avis", id: f2.id, sens: "favorable" }), refuse(403));
// contestation : motif obligatoire, la secrétaire et la direction sont prévenues, pas le chef
AV.length = 0;
await assert.rejects(agir(cond, { action: "avis", id: f2.id, sens: "contestation" }), refuse(400));
await agir(cond, { action: "avis", id: f2.id, sens: "contestation", texte: "Nacelle facturée deux jours de trop" });
assert.deepEqual(AV.map((x) => x.pour).sort(), ["dir@x.test", "sec@x.test"]);
assert.match(AV[0].texte, /erreur ou contestation signalée — Nacelle facturée deux jours de trop/);
assert.equal(F[f2.id].etat, "a_valider", "une contestation ne change pas l'état de la facture");
// proposition : jamais appliquée d'office ; hors de ses chantiers ou sans changement, refusée
const lignesAvant = F[f2.id].lignes;
await assert.rejects(agir(condA, { action: "proposer", id: f2.id, lignes: [{ n: 0, chantier: "c1aaaaaa" }] }), refuse(403), "facture hors de ses chantiers");
await assert.rejects(agir(cond, { action: "proposer", id: f2.id, lignes: [{ n: 1, chantier: "c1aaaaaa" }] }), refuse(400), "la ligne de frais généraux ne lui est pas visible");
await assert.rejects(agir(cond, { action: "proposer", id: f2.id, lignes: [{ n: 0, chantier: "c2aaaaaa" }] }), refuse(400), "aucun changement");
await assert.rejects(agir(cond, { action: "proposer", id: f2.id, lignes: [{ n: 0, chantier: "inconnu" }] }), refuse(400));
await assert.rejects(agir(sec, { action: "proposer", id: f2.id, lignes: [{ n: 0, chantier: "c1aaaaaa" }] }), refuse(403));
await agir(cond, { action: "proposer", id: f2.id, lignes: [{ n: 0, chantier: "c1aaaaaa", categorie: "Location" }, { n: 1, chantier: "c1aaaaaa" }], texte: "La nacelle a servi sur l'opération A" });
assert.equal(F[f2.id].lignes, lignesAvant, "la proposition ne modifie pas la facture");
assert.deepEqual(suivi(f2.id).proposition.lignes, [{ n: 0, chantier: "c1aaaaaa", categorie: "Location" }], "seule la ligne visible et réellement changée est retenue");
await assert.rejects(agir(cond, { action: "appliquer", id: f2.id }), refuse(403), "le conducteur n'applique pas sa propre proposition");
await assert.rejects(agir(chef, { action: "appliquer", id: f2.id }), refuse(403));
await agir(sec, { action: "appliquer", id: f2.id });
assert.deepEqual(JSON.parse(F[f2.id].lignes).map((l) => l.chantier), ["c1aaaaaa", "fg"], "la secrétaire applique : la ligne change, la ligne de frais généraux reste");
assert.equal(suivi(f2.id).proposition, null); assert.equal(F[f2.id].etat, "a_valider", "appliquer une proposition ne valide rien");
await assert.rejects(agir(sec, { action: "appliquer", id: f2.id }), refuse(409));
await agir(cond, { action: "proposer", id: f2.id, lignes: [{ n: 0, chantier: "c2aaaaaa" }] }); await agir(sec, { action: "ecarter", id: f2.id, motif: "Vérifié avec le bon de livraison" });
assert.deepEqual(JSON.parse(F[f2.id].lignes)[0].chantier, "c1aaaaaa");
await assert.rejects(agir(cond, { action: "proposer", id: f1.id, lignes: [{ n: 0, chantier: "c2aaaaaa" }] }), refuse(409), "facture validée : contestation, pas proposition");
const h2 = (await lireHistorique(coffre, dir, f2.id)).historique.map((h) => h.action);
for (const etape of ["Erreur ou contestation signalée", "Affectation proposée", "Proposition appliquée", "Proposition écartée"]) assert.ok(h2.includes(etape), `historique : ${etape}`);
// aucun accès aux marges, à la trésorerie ni aux paiements
for (const action of ["comptable", "paiement"]) await assert.rejects(agir(cond, { action, id: f1.id }), refuse(403));
assert.ok(vueA.chantiers.every((c) => c.marche === 0) && !JSON.stringify(vueA).includes("500000"));

// --- seule la suppression accordée supprime
await agir(dir, { action: "supprimer", id: fFG.id });
assert.equal(F[fFG.id].etat, "corbeille");

// --- « fichier déjà importé » : aucun détail de la facture existante pour qui n'a pas le droit de la voir
{
  reponseIA = { lisible: true, type: "facture", fournisseur: "Fournisseur Confidentiel", numero: "CONF-77", date: "2026-11-27", total_ht: 4321, total_ttc: 5185.2, lignes: [{ libelle: "Lot", montant_ht: 4321, chantier: "c2aaaaaa", confiance: "sur", categorie: "Matériaux" }] };
  const secrete = (await agir(dir, { action: "importer", nom: "confidentiel-chantier-c2.pdf", pdf: pdf(41) })).facture;
  await agir(dir, { action: "facture", id: secrete.id, valider: true });
  const importSeul = compte("imp@x.test", "secretaire", { an_import: true }), saisieSeule = compte("sai@x.test", "secretaire", { an_saisie: true, an_import: true });
  const sansDetail = (e) => e instanceof AnalytiqueRefuse && e.statut === 409 && e.message === "Ce fichier a déjà été importé." && !/Confidentiel|CONF|4321|5185|c2aaaaaa|confidentiel/i.test(e.message);
  // importation seule (facture d'un autre) et affectation seule (facture validée) : message générique
  await assert.rejects(agir(importSeul, { action: "importer", nom: "x.pdf", pdf: pdf(41) }), sansDetail);
  // importation ET affectation : la facture validée d'un autre lui est fermée, donc aucun détail non plus (la facture est relue entière pour en juger)
  await assert.rejects(agir(saisieSeule, { action: "importer", nom: "x.pdf", pdf: pdf(41) }), sansDetail);
  assert.deepEqual(Object.keys(coffre.anFactureParHash(F[secrete.id].hash)).sort(), ["fournisseur", "id", "numero"], "la recherche par empreinte ne rend qu'un extrait, comme le vrai coffre");
  // l'importation seule retrouve le détail de sa propre facture
  reponseIA = { ...reponseIA, fournisseur: "Mon Fournisseur", numero: "MIEN-1", total_ht: 10, total_ttc: 12, lignes: [{ libelle: "x", montant_ht: 10, chantier: "c1aaaaaa", confiance: "sur", categorie: "Matériaux" }] };
  await agir(importSeul, { action: "importer", nom: "mien.pdf", pdf: pdf(43) });
  await assert.rejects(agir(importSeul, { action: "importer", nom: "mien-bis.pdf", pdf: pdf(43) }), (e) => e.statut === 409 && /Mon Fournisseur, MIEN-1/.test(e.message));
  reponseIA = { ...reponseIA, fournisseur: "Fournisseur Confidentiel", numero: "CONF-77", total_ht: 4321, total_ttc: 5185.2, lignes: [{ libelle: "Lot", montant_ht: 4321, chantier: "c2aaaaaa", confiance: "sur", categorie: "Matériaux" }] };
  // qui voit la facture garde le détail utile
  await assert.rejects(agir(dir, { action: "importer", nom: "x.pdf", pdf: pdf(41) }), (e) => e.statut === 409 && /Fournisseur Confidentiel, CONF-77/.test(e.message));
  // même fournisseur, même numéro, même montant dans un autre fichier : le motif de doublon ne nomme pas l'autre facture
  coffre.anDoublon = (cle, num, t) => Object.values(F).find((f) => f.cle === cle && f.numero === num && Math.abs(f.total_ht - t) < 0.02 && f.etat !== "rejetee") || null;
  const double = (await agir(importSeul, { action: "importer", nom: "copie.pdf", pdf: pdf(42) })).facture;
  coffre.anDoublon = () => null;
  assert.equal(double.etat, "doublon");
  assert.ok(double.motifs.length && !JSON.stringify(double.motifs).includes("confidentiel-chantier-c2.pdf"), "motif sans le nom du fichier de l'autre facture : " + JSON.stringify(double.motifs));
  // l'affectation permet d'écarter une facture à traiter ou de la marquer en doublon, pas de la valider
  const tri = compte("tri@x.test", "secretaire", { an_saisie: true });
  await agir(tri, { action: "etat", id: double.id, etat: "rejetee" }); assert.equal(F[double.id].etat, "rejetee");
  await agir(tri, { action: "etat", id: double.id, etat: "doublon" }); assert.equal(F[double.id].etat, "doublon");
  await assert.rejects(agir(tri, { action: "etat", id: double.id, etat: "validee" }), (e) => e instanceof AnalytiqueRefuse);
  assert.equal(F[double.id].etat, "doublon");
}
// --- contre-validation : accord par chantier, refus, litige, avoir, facture refaite
{
  const L = (...l) => JSON.stringify(l.map(([ht, chantier]) => ({ libelle: "Essai", ht, chantier, categorie: "Béton", confiance: "sur" })));
  const poser = (id, plus = {}, s = { circuit: 2, validee: { qui: "dir@x.test", quand: 1 } }) => { F[id] = { id, hash: id, fichier: id + ".pdf", taille: 1, fournisseur: "SARL Béton Essai", cle: "x", numero: id.toUpperCase(), date: "2026-12-01", type: "facture", total_ht: 300, total_ttc: 360, etat: "validee", auto: 0, motifs: "[]", par: "x", maj: 1, lignes: L([300, "c1aaaaaa"]), suivi: JSON.stringify(s), ...plus }; return id; };
  const condB = { ...cond, email: "condb@x.test", portee: { tous: false, a_confirmer: false, chantiers: ["c2aaaaaa"] } };
  // plusieurs chantiers : chacun signe sa part, la comptabilité attend les deux ; les frais généraux ne demandent personne
  const d = poser("cv1", { lignes: L([100, "c1aaaaaa"], [100, "c2aaaaaa"], [100, "fg"]) });
  await agir(condA, { action: "visa", id: d }); assert.deepEqual(Object.keys(suivi(d).visas), ["c1aaaaaa"]);
  await assert.rejects(agir(condA, { action: "visa", id: d }), refuse(409), "sa part est déjà signée");
  await assert.rejects(agir(dir, { action: "comptable", id: d }), (e) => e.statut === 409 && /Opération B/.test(e.message) && !/Opération A/.test(e.message));
  const vB = (await lireAnalytique(coffre, condB)).factures.find((f) => f.id === d); assert.ok(!JSON.stringify(vB).includes("c1aaaaaa") && !JSON.stringify(vB).includes("cond@x.test"), "l'accord d'un autre chantier n'est pas montré");
  await assert.rejects(agir(dir, { action: "visa", id: d }), refuse(400), "à la place du conducteur : motif obligatoire");
  await assert.rejects(agir(secDeleguee, { action: "visa", id: d }), refuse(403));
  await agir(dir, { action: "visa", id: d, motif: "Conducteur en congé" }); assert.equal(suivi(d).visas.c2aaaaaa.remplace, "Conducteur en congé"); assert.ok(H.some((h) => h.facture === d && h.action === "Accord donné par la direction" && /Opération B : Conducteur en congé/.test(h.detail)));
  await agir(dir, { action: "comptable", id: d }); await assert.rejects(agir({ ...secDeleguee, droits: { ...secDeleguee.droits, an_paiement: true } }, { action: "paiement", id: d }), refuse(403), "la direction seule"); await agir(dir, { action: "paiement", id: d });
  await assert.rejects(agir(condA, { action: "refuser", id: d, motif: "Trop tard", suite: "corriger" }), refuse(409), "paiement déjà autorisé");
  assert.deepEqual((await agir(dir, { action: "facture", id: d, total_ht: 301, lignes: [{ libelle: "Essai", ht: 301, chantier: "c1aaaaaa", categorie: "Béton" }] })).annulees, ["conducteur", "comptable", "paiement"], "un contenu modifié annule tous les accords");
  assert.deepEqual([suivi(d).visas, suivi(d).comptable, suivi(d).paiement], [{}, null, null]);
  // rien à viser : frais généraux seuls, avoir, facture validée avant la règle ; elle prend la règle dès que son contenu change
  for (const [id, plus, s] of [["cv2", { lignes: L([300, "fg"]) }], ["cv3", { type: "avoir", total_ht: -300, lignes: L([-300, "c1aaaaaa"]) }], ["cv4", {}, {}]]) { poser(id, plus, s); await assert.rejects(agir(dir, { action: "visa", id, motif: "x" }), refuse(409)); await agir(dir, { action: "comptable", id }); await agir(dir, { action: "paiement", id }); assert.ok(suivi(id).paiement, id); }
  await agir(dir, { action: "facture", id: "cv4", numero: "CHANGE" }); assert.equal(suivi("cv4").circuit, 2); await assert.rejects(agir(dir, { action: "comptable", id: "cv4" }), refuse(409));
  // pas encore soumise : ni accord ni refus
  poser("cv5", { etat: "a_valider" }, { circuit: 2 }); for (const corps of [{ action: "visa" }, { action: "refuser", motif: "x", suite: "corriger" }]) await assert.rejects(agir(condA, { ...corps, id: "cv5" }), refuse(409));
  await agir(sec, { action: "soumettre", id: "cv5" }); await agir(condA, { action: "visa", id: "cv5" }); await agir(dir, { action: "facture", id: "cv5", valider: true }); assert.ok(suivi("cv5").visas.c1aaaaaa, "valider l'affectation sans rien changer garde l'accord");
  await agir(condA, { action: "visa", id: "cv5", retirer: true }); assert.deepEqual(suivi("cv5").visas, {});
  // refus, à corriger chez nous
  await assert.rejects(agir(condA, { action: "refuser", id: "cv5", suite: "corriger" }), refuse(400), "motif obligatoire"); await assert.rejects(agir(condA, { action: "refuser", id: "cv5", motif: "x" }), refuse(400), "suite obligatoire");
  await agir(condA, { action: "refuser", id: "cv5", motif: "Mauvais poste", suite: "corriger" }); assert.deepEqual([F.cv5.etat, suivi("cv5").retour.motif, suivi("cv5").soumise], ["a_valider", "Mauvais poste", null]);
  // le refus reste lisible par qui signe ensuite, même si la facture quitte les chantiers
  await agir(dir, { action: "facture", id: "cv5", valider: true, lignes: [{ libelle: "Essai", ht: 300, chantier: "fg", categorie: "Béton" }] }); assert.deepEqual([suivi("cv5").retour, suivi("cv5").refus.map((x) => x.motif)], [null, ["Mauvais poste"]]);
  // un conducteur borné n'apprend pas que l'autre avait signé, et sait seulement si la comptabilité et la direction ont signé
  const z = poser("cvz", { lignes: L([100, "c1aaaaaa"], [200, "c2aaaaaa"]) }); await agir(condB, { action: "visa", id: z }); assert.equal((await agir(condA, { action: "refuser", id: z, motif: "x", suite: "corriger" })).annulees, undefined);
  assert.ok(!(await lireHistorique(coffre, condA, z)).historique.some((h) => /Accord/.test(h.action)));
  const y = poser("cvy"); await agir(condA, { action: "visa", id: y }); await agir(dir, { action: "comptable", id: y }); await agir(dir, { action: "paiement", id: y }); const vy = (await lireAnalytique(coffre, condA)).factures.find((f) => f.id === y).suivi; assert.deepEqual([vy.comptable, vy.paiement], [{}, {}]);
  await assert.rejects(agir({ ...condB, droits: { ...condB.droits, finances: true } }, { action: "refuser", id: poser("cvx"), motif: "x", suite: "corriger" }), refuse(403), "aucun de ses chantiers");
  // refus avec avoir : tout est bloqué, la secrétaire suit, même si la facture était validée
  const e = poser("cv6"); await agir(condA, { action: "visa", id: e }); await agir(dir, { action: "comptable", id: e });
  await assert.rejects(agir(condA, { action: "refuser", id: e, motif: "Deux jours en trop", suite: "avoir", montant: 400 }), refuse(400), "plus que la facture"); await assert.rejects(agir(condA, { action: "refuser", id: e, motif: "x", suite: "avoir" }), refuse(400));
  AV.length = 0; assert.deepEqual((await agir(condA, { action: "refuser", id: e, motif: "Deux jours en trop", suite: "avoir", montant: "120,50" })).annulees, ["conducteur", "comptable"]);
  assert.deepEqual(AV.map((x) => x.pour).sort(), ["dir@x.test", "sec@x.test"]);
  for (const [qui, corps] of [[condA, { action: "visa" }], [dir, { action: "comptable" }], [dir, { action: "paiement" }], [dir, { action: "facture", valider: true }], [condA, { action: "refuser", motif: "x", suite: "corriger" }]]) await assert.rejects(agir(qui, { ...corps, id: e }), refuse(409), "litige ouvert : " + corps.action);
  const lit = () => suivi(e).litige, vu = async (c) => (await lireAnalytique(coffre, c)).factures.find((f) => f.id === e);
  assert.equal((await vu(sec)).suivi.litige.motif, "Deux jours en trop"); assert.deepEqual([(await vu(condA)).suivi.litige.motif, (await vu(cond)).suivi.litige.attendu], ["Deux jours en trop", 120.5]);
  const autre = (await lireAnalytique(coffre, { ...condA, email: "autre@x.test" })).factures.find((f) => f.id === e).suivi.litige; assert.ok(!("motif" in autre) && !("attendu" in autre) && !("qui" in autre), "un autre conducteur ne lit ni le motif ni le montant");
  const note = (corps) => agir(sec, { action: "litige_note", id: e, litige: lit().id, ...corps });
  for (const corps of [{ action: "etat", etat: "rejetee" }, { action: "etat", etat: "doublon" }, { action: "corbeille" }]) await assert.rejects(agir(dir, { ...corps, id: e }), refuse(409), "un litige ouvert ne quitte pas le suivi");
  await assert.rejects(note({ genre: "relance" }), refuse(409), "relancer avant d'avoir demandé"); await assert.rejects(note({ genre: "demande", le: "2999-01-01" }), refuse(400)); await assert.rejects(agir(condA, { action: "litige_note", id: e, litige: lit().id, genre: "demande" }), refuse(403));
  await note({ genre: "demande", le: "2026-12-02", texte: "Mail au service facturation" }); await note({ genre: "relance" }); await assert.rejects(note({ genre: "reponse" }), refuse(400)); await note({ genre: "reponse", texte: "Avoir envoyé" }); assert.deepEqual(lit().suites.map((s) => s.genre), ["demande", "relance", "reponse"]);
  await assert.rejects(agir(sec, { action: "litige_note", id: e, litige: "ancien", genre: "relance" }), refuse(409));
  await assert.rejects(agir(sec, { action: "litige_clore", id: e, litige: lit().id, motif: "x" }), refuse(403)); await assert.rejects(agir(condA, { action: "litige_clore", id: e, litige: lit().id, motif: "x" }), refuse(403), "une demande est partie : la direction tranche");
  // l'avoir : même fournisseur, négatif, pas déjà relié ; deux avoirs font le compte
  const avoir = (id, ht, plus = {}) => poser(id, { type: "avoir", etat: "a_valider", total_ht: ht, lignes: L([ht, "c1aaaaaa"]), fournisseur: "Béton Essai SAS", ...plus }, { circuit: 2 }), relier = (lie, c = sec) => agir(c, { action: "litige_avoir", id: e, litige: lit().id, lie });
  await assert.rejects(relier(avoir("av0", -120.5, { fournisseur: "Autre" })), refuse(400)); await assert.rejects(relier(avoir("av9", 120.5)), refuse(400)); await assert.rejects(relier(e), refuse(400)); await assert.rejects(relier(poser("cv7")), refuse(403), "facture validée d'un autre : fermée à la secrétaire");
  await relier(avoir("av1", -100)); assert.equal(lit().avoirs[0].ht, 100); assert.equal(suivi("av1").avoir_de.id, e); await assert.rejects(relier("av1"), refuse(409), "relié une seule fois");
  await assert.rejects(relier(avoir("av3", -20.5, { etat: "doublon" })), refuse(409), "doublon possible"); await assert.rejects(relier(avoir("av4", -20.5, { numero: "av1" })), refuse(409), "même numéro qu'un avoir déjà relié");
  await assert.rejects(agir(dir, { action: "facture", id: "av1", total_ht: -90 }), refuse(409), "un avoir relié ne change plus de montant"); await assert.rejects(agir(dir, { action: "corbeille", id: "av1" }), refuse(409)); await assert.rejects(agir(dir, { action: "etat", id: e, etat: "rejetee" }), refuse(409)); await assert.rejects(agir(dir, { action: "corbeille", id: e }), refuse(409));
  assert.deepEqual(await relier(avoir("av2", -20.5)), { supprimee: e }, "litige clos : la facture validée se referme pour la secrétaire"); assert.equal(suivi(e).litige, null); assert.equal(suivi(e).litiges[0].avoirs.length, 2);
  await assert.rejects(agir(dir, { action: "comptable", id: e }), refuse(409), "après l'avoir, le conducteur signe de nouveau"); await agir(condA, { action: "visa", id: e }); await agir(dir, { action: "comptable", id: e }); await agir(dir, { action: "paiement", id: e });
  await assert.rejects(agir(dir, { action: "litige_delier", id: e, lie: "av2" }), refuse(409)); await agir(dir, { action: "paiement", id: e, retirer: true });
  await agir(dir, { action: "litige_delier", id: e, lie: "av2" }); assert.deepEqual([lit().avoirs.map((x) => x.id), suivi("av2").avoir_de, suivi(e).comptable, suivi(e).visas], [["av1"], undefined, null, {}]);
  await agir(dir, { action: "litige_clore", id: e, litige: lit().id, motif: "Écart accepté" }); assert.equal(suivi(e).litiges.at(-1).clos.motif, "Écart accepté");
  // l'auteur retire son refus tant que rien n'est parti
  await agir(condA, { action: "refuser", id: e, motif: "Erreur de ma part", suite: "refaire" }); await agir(condA, { action: "litige_clore", id: e, litige: lit().id, motif: "Refus par erreur" }); assert.equal(lit(), null);
  // facture refaite : l'ancienne est écartée, la nouvelle suit tout le circuit ; le lien se défait des deux côtés
  const r = poser("cv8"); await agir(dir, { action: "refuser", id: r, motif: "TVA fausse", suite: "refaire" }); const lr = suivi(r).litige.id; poser("cv9", { etat: "doublon" }, { circuit: 2 });
  await assert.rejects(agir(sec, { action: "litige_avoir", id: r, litige: lr, lie: "av2" }), refuse(409)); await agir(sec, { action: "litige_remplacer", id: r, litige: lr, lie: "cv9" });
  assert.deepEqual([F[r].etat, suivi(r).remplacee_par.id, F.cv9.etat, suivi("cv9").remplace.motif], ["rejetee", "cv9", "a_valider", "TVA fausse"]); await assert.rejects(agir(dir, { action: "etat", id: r, etat: "a_valider" }), refuse(409)); await assert.rejects(agir(dir, { action: "corbeille", id: "cv9" }), refuse(409));
  await agir(dir, { action: "litige_delier", id: r, lie: "cv9" }); assert.deepEqual([F[r].etat, suivi(r).litige.id, suivi(r).remplacee_par, suivi("cv9").remplace], ["a_valider", lr, undefined, undefined]);
  // le fournisseur annule tout par un avoir au lieu de refaire la facture ; le lien retiré, on attend de nouveau la facture refaite
  await agir(sec, { action: "litige_avoir", id: r, litige: lr, lie: avoir("avt", -300) }); assert.deepEqual([suivi(r).litige, suivi(r).litiges.at(-1).attendu], [null, 300]); assert.ok(suivi(r).a_viser_depuis.c1aaaaaa > 1);
  // annulée en entier : plus rien à accorder ni à payer
  assert.equal((await lireAnalytique(coffre, dir)).factures.find((f) => f.id === r).suivi.annulee, true); for (const [qui, corps] of [[condA, { action: "visa" }], [dir, { action: "comptable" }], [dir, { action: "paiement" }], [condA, { action: "refuser", motif: "x", suite: "corriger" }]]) await assert.rejects(agir(qui, { ...corps, id: r }), (e) => e.statut === 409 && /annulée par un avoir/.test(e.message), corps.action);
  await agir(dir, { action: "litige_delier", id: r, lie: "avt" }); assert.deepEqual([suivi(r).litige.sens, suivi(r).litige.attendu, suivi(r).litige.converti], ["refaire", 0, undefined]);
  // un avoir de trop retiré : si le reste fait le compte, le litige se clôt
  const q = poser("cvq"); await agir(dir, { action: "refuser", id: q, motif: "x", suite: "avoir", montant: 100 }); for (const [id, ht] of [["aq1", -60], ["aq2", -100]]) await agir(dir, { action: "litige_avoir", id: q, litige: suivi(q).litige.id, lie: avoir(id, ht) });
  await agir(dir, { action: "litige_delier", id: q, lie: "aq1" }); assert.deepEqual([suivi(q).litige, suivi(q).litiges.at(-1).avoirs.map((x) => x.id)], [null, ["aq2"]]);
  // un second refus « à refaire » tient compte de l'avoir déjà reçu ; le même avoir ne sert pas à deux factures
  await agir(dir, { action: "refuser", id: q, motif: "y", suite: "refaire" }); const annuler = (id, ht, plus) => agir(dir, { action: "litige_avoir", id: q, litige: suivi(q).litige.id, lie: avoir(id, ht, plus) });
  await assert.rejects(annuler("aq3", -300), refuse(409)); await assert.rejects(annuler("aq4", -200, { numero: "AV1" }), refuse(409), "avoir relié à une autre facture"); await annuler("aq5", -200); assert.equal(suivi(q).litige, null);
  // un chantier qui revient sur la facture est une nouvelle demande, même si personne n'avait signé ; celui qui reste garde sa date
  const m = poser("cvm", { etat: "a_valider" }, { circuit: 2, soumise: { qui: "s", quand: 1 } }), vers = (c) => agir(dir, { action: "facture", id: m, lignes: [{ libelle: "Essai", ht: 300, chantier: c, categorie: "Béton" }] });
  await vers("c2aaaaaa"); assert.deepEqual(Object.keys(suivi(m).a_viser_depuis), ["c2aaaaaa"]); await vers("c1aaaaaa"); assert.ok(suivi(m).a_viser_depuis.c1aaaaaa > 1);
  // le conducteur ne demande pas plus que ce qu'il reste après les avoirs reçus
  const o = poser("cvo", {}, { circuit: 2, validee: { qui: "d", quand: 1 }, litiges: [{ id: "x", avoirs: [{ id: "y", ht: 200 }] }] }); await assert.rejects(agir(condA, { action: "refuser", id: o, motif: "x", suite: "avoir", montant: 300 }), refuse(400));
  // un avoir se corrige, il ne donne pas lieu à un autre avoir ; le chef n'a aucun de ces gestes
  await assert.rejects(agir(dir, { action: "refuser", id: "cv3", motif: "x", suite: "avoir", montant: 1 }), refuse(409)); poser("cva", { type: "avoir", total_ht: -5, lignes: L([-5, "c1aaaaaa"]) }); await assert.rejects(agir(dir, { action: "refuser", id: "cva", motif: "x", suite: "avoir", montant: 1 }), refuse(400));
  for (const action of ["visa", "refuser", "litige_note", "litige_avoir", "litige_remplacer", "litige_delier", "litige_clore"]) await assert.rejects(agir(chef, { action, id: e }), refuse(403), "chef : " + action);
  for (const etape of ["Refusée", "Demande envoyée au fournisseur", "Fournisseur relancé", "Réponse du fournisseur", "Avoir relié", "Litige clos", "Lien retiré"]) assert.ok(H.some((h) => h.facture === e && h.action === etape), "historique : " + etape);
}
// --- chantier créé dont la réponse s’est perdue : renvoyé tel quel, il est terminé ou reconnu, jamais doublé ni écrasé
{
  const neuf = { action: "chantier", nouveau: "essaineuf001", nom: "Neuf", lieu: "Albi", marche: 1000 }, combien = () => P.chantiers.filter((c) => c.id === "essaineuf001").length;
  await agir(dir, neuf); await agir(dir, neuf); assert.equal(combien(), 1);
  await agir(dir, { ...neuf, nouveau: ["essaineuf002"], nom: "Type refusé" }); assert.ok(P.chantiers.every((c) => typeof c.id === "string" && c.id !== "essaineuf002"), "un identifiant qui n'est pas un texte est ignoré");
  delete FICHES.essaineuf001; await agir(dir, neuf); assert.equal(FICHES.essaineuf001.marche, 1000, "la fiche manquante est écrite au second envoi");
  await assert.rejects(agir(dir, { ...neuf, marche: 2 }), refuse(409)); assert.equal(FICHES.essaineuf001.marche, 1000);
}
console.log("analytique : droits par profil et circuit de validation conformes");
