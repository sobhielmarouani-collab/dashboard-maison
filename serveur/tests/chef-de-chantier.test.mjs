// Test de non-régression du serveur SIGMA. Données entièrement fictives. Lancement : npm test (dans serveur/).
import assert from "node:assert/strict";
const R = new URL("../src/", import.meta.url).href;
const { droitsDe, porteeDe, validerCompte, compteDe, consignesProfil } = await import(R + "comptes.js");
const { lirePartage, ecrirePartage, lirePhotos, ecrirePhoto, PartageRefuse } = await import(R + "partage.js");
const { demanderAuModele } = await import(R + "modele.js");
const env = { ADRESSES_AUTORISEES: "patron@example.com", ANTHROPIC_API_KEY: "k", PROGBAT_JETON: "j" };
// --- compte
const v = validerCompte(env, { formulaire: 2, email: "Chef@example.com", nom: "Paul", profil: "chef", chantiers: ["aaaaaa111111", "bbbbbb222222", "<script>", 12], droits: { finances: true, montants: true, personnel_admin: true, chantiers: true } });
assert.deepEqual(v.exceptions, { _chantiers: ["aaaaaa111111", "bbbbbb222222"] }, "aucun droit financier accordable");
const d = droitsDe("chef", { finances: true, montants: true, facturation: true, personnel_admin: true, administration: true, an_saisie: true, an_avis: true, an_validation: true, an_comptable: true, an_paiement: true, an_suppression: true, communication: true, an_consultation: true, an_import: true, suivi_admin: true });
for (const k of ["finances", "montants", "facturation", "personnel_admin", "administratif", "documents", "actualites", "administration", "an_consultation", "an_import", "suivi_admin", "an_saisie", "an_avis", "an_validation", "an_comptable", "an_paiement", "an_suppression", "communication"]) assert.equal(d[k], false, k);
assert.ok(d.chantiers && d.livraisons && d.affectations);
assert.equal(porteeDe("conducteur", { _chantiers: ["aaaaaa111111"] }), null);
// droits inchangés pour les profils existants
assert.deepEqual(droitsDe("conducteur"), { administration: false, finances: false, actualites: false, facturation: false, montants: false, administratif: false, documents: false, personnel_admin: false, chantiers: true, affectations: true, livraisons: true, an_consultation: false, an_import: false, an_saisie: false, an_avis: false, an_validation: false, an_comptable: false, an_paiement: false, an_suppression: false, suivi_admin: false, communication: false }, "conducteur : ses droits d'origine, aucune permission nouvelle d'office");
assert.deepEqual(Object.values(droitsDe("direction")).every(Boolean), true);
assert.equal(droitsDe("secretaire").chantiers, false);
// --- coffre factice
const base = {
  chantiers: [{ id: "aaaaaa111111", nom: "Résidence Alpha", lieu: "", avancement: 40 }, { id: "bbbbbb222222", nom: "Clos Bêta" }, { id: "cccccc333333", nom: "Villa Gamma" }],
  alertes: [{ id: "al1al1", chantier: "résidence alpha", texte: "x" }, { id: "al2al2", chantier: "Villa Gamma", texte: "secret" }],
  planning: [{ id: "p1p1p1", chantier: "Villa Gamma", lot: "GO" }, { id: "p2p2p2", chantier: "Clos Bêta", lot: "GO" }],
  livraisons: [{ id: "l1l1l1", chantier: "", materiaux: "sans chantier" }, { id: "l2l2l2", chantier: "Résidence Alpha", materiaux: "aciers" }],
  affectations: [{ id: "f1f1f1", equipe: "A", chantier: "Villa Gamma" }],
  dossiers: [{ id: "d1d1d1", nom: "Comptabilité", acces: "tous" }],
};
let ecrit = 0;
const coffre = {
  lireCompte: async (e) => (e === "chef@example.com" ? { email: e, nom: "Paul", profil: "chef", actif: 1, droits: JSON.stringify({ _chantiers: ["aaaaaa111111"], finances: true }) } : e === "vide@example.com" ? { email: e, nom: "", profil: "chef", actif: 1, droits: "{}" } : e === "cond@example.com" ? { email: e, nom: "Max", profil: "conducteur", actif: 1, droits: "{}" } : null),
  lirePartage: async (c) => (base[c] ? { valeur: JSON.stringify(base[c]), modifie: 1 } : null),
  remplacerPartage: async () => { ecrit++; return true; },
  lirePhotos: async (ids) => Object.fromEntries(ids.map((i) => [i, "img"])), ecrirePhoto: async () => { ecrit++; }, supprimerPhoto: async () => { ecrit++; },
};
const chef = await compteDe(env, coffre, "chef@example.com"), vide = await compteDe(env, coffre, "vide@example.com"), cond = await compteDe(env, coffre, "cond@example.com"), patron = await compteDe(env, coffre, "patron@example.com");
assert.deepEqual(chef.chantiers, ["aaaaaa111111"]); assert.equal(chef.droits.finances, false); assert.equal(cond.chantiers, null); assert.equal(patron.chantiers, null);
const tout = Object.keys(base);
const l = (await lirePartage(coffre, chef, tout)).listes;
assert.deepEqual(l.chantiers.lignes.map((c) => c.nom), ["Résidence Alpha"]);
assert.deepEqual(l.alertes.lignes.map((c) => c.id), ["al1al1"], "alerte retrouvée malgré la casse et les accents");
assert.equal(l.planning.lignes.length, 0); assert.deepEqual(l.livraisons.lignes.map((c) => c.id), ["l2l2l2"]); assert.equal(l.affectations.lignes.length, 0); assert.equal(l.dossiers.lignes.length, 0);
assert.ok(!JSON.stringify(l).includes("Gamma") && !JSON.stringify(l).includes("Bêta"), "aucun autre chantier ne sort");
const lv = (await lirePartage(coffre, vide, tout)).listes;
assert.ok(Object.values(lv).every((x) => x.lignes.length === 0), "chef sans affectation : rien");
// profils existants : inchangés
const lc = (await lirePartage(coffre, cond, tout)).listes;
assert.equal(lc.chantiers.lignes.length, 3); assert.equal(lc.alertes.lignes.length, 2); assert.equal(lc.livraisons.lignes.length, 2); assert.equal(lc.dossiers.lignes.length, 1);
assert.equal((await lirePartage(coffre, patron, tout)).listes.chantiers.lignes.length, 3);
// écriture refusée au chef, toujours permise au conducteur
for (const cle of ["chantiers", "alertes", "livraisons", "planning", "affectations", "dossiers"]) await assert.rejects(ecrirePartage(coffre, chef, { cle, lignes: [] }), (e) => e instanceof PartageRefuse && e.statut === 403, cle);
assert.equal(ecrit, 0);
await ecrirePartage(coffre, cond, { cle: "alertes", changements: [{ apres: { chantier: "Résidence Alpha", texte: "[ESSAI] Garde-corps" } }] }); assert.equal(ecrit, 1);
// photos
assert.deepEqual(Object.keys((await lirePhotos(coffre, chef, ["aaaaaa111111", "cccccc333333"])).photos), ["aaaaaa111111"]);
await assert.rejects(ecrirePhoto(coffre, chef, { id: "aaaaaa111111", image: "" }), (e) => e.statut === 403);
assert.equal(Object.keys((await lirePhotos(coffre, cond, ["aaaaaa111111", "cccccc333333"])).photos).length, 2);
// Sigma : mêmes limites
let vus = [], tour = 0;
globalThis.fetch = async (u, o) => { const b = JSON.parse(o.body); vus.push(b); tour++; const content = tour === 1 ? [{ type: "tool_use", id: "t1", name: "lire_progbat", input: {} }] : [{ type: "text", text: "ok" }]; return new Response(JSON.stringify({ id: "m", type: "message", role: "assistant", model: "x", content, stop_reason: tour === 1 ? "tool_use" : "end_turn", usage: { input_tokens: 1, output_tokens: 1 } }), { headers: { "content-type": "application/json" } }); };
await demanderAuModele(env, "quelle est la marge du chantier Gamma ?", [], {}, { compte: chef });
const noms = vus[0].tools.map((t) => t.name);
assert.ok(!noms.includes("lire_progbat") && !noms.includes("lire_actualites") && !noms.includes("lire_analytique"), noms.join());
assert.match(vus[0].system[1].text, /Chef de chantier/); assert.match(vus[0].system[1].text, /chantiers qui lui sont affectés/);
assert.equal(vus[1].messages.at(-1).content[0].content, "Non autorisé pour ce profil.");
assert.match(consignesProfil(cond), /conducteur de travaux/); assert.doesNotMatch(consignesProfil(cond), /affectés/);
console.log("Chef de chantier : serveur OK");
// --- tâches : le conducteur peut donner une instruction à un chef, à personne d'autre
{
  const { agirTache, lireTaches, TacheRefusee } = await import(R + "taches.js");
  const crees = [], avis = [];
  const c2 = { ...coffre, listerComptes: async () => [{ email: "chef@example.com", nom: "Paul", profil: "chef", actif: 1, droits: "{}" }, { email: "cond@example.com", nom: "Max", profil: "conducteur", actif: 1, droits: "{}" }, { email: "sec@example.com", nom: "E", profil: "secretaire", actif: 1, droits: "{}" }],
    lireCompte: async (e) => (e === "sec@example.com" ? { email: e, nom: "E", profil: "secretaire", actif: 1, droits: "{}" } : coffre.lireCompte(e)),
    envoyerTache(t, _envoi, avis, journal) { this.creerTache(t.texte, t.auteur, t.pour, t.priorite, t.limite, 0, t.genre); if (avis) this.creerAvis(t.pour, avis); if (journal) this.noter?.(t.auteur, journal.action, journal.detail); return "creee"; },
    creerTache: async (...a) => crees.push(a), creerAvis: async (...a) => avis.push(a), noter: async () => {}, listerTaches: async () => [], lireAvis: async () => [], lireAvisRecents: async () => [] };
  await agirTache(env, c2, cond, { action: "creer", texte: "Vérifier les réservations", pour: "chef@example.com" });
  assert.equal(crees.length, 1); assert.equal(avis[0][0], "chef@example.com");
  await assert.rejects(agirTache(env, c2, cond, { action: "creer", texte: "x", pour: "sec@example.com" }), (e) => e instanceof TacheRefusee && e.statut === 403);
  await assert.rejects(agirTache(env, c2, cond, { action: "creer", texte: "x", pour: "patron@example.com" }), (e) => e.statut === 403);
  await assert.rejects(agirTache(env, c2, chef, { action: "creer", texte: "x", pour: "cond@example.com" }), (e) => e.statut === 403);
  await agirTache(env, c2, chef, { action: "creer", texte: "pour moi" }); assert.equal(crees.length, 2);
  await agirTache(env, c2, patron, { action: "creer", texte: "x", pour: "chef@example.com" }); assert.equal(crees.length, 3);
  assert.deepEqual((await lireTaches(env, c2, cond)).personnes.map((p) => p.email), ["chef@example.com"]);
  assert.equal((await lireTaches(env, c2, chef)).personnes.length, 0);
  assert.equal((await lireTaches(env, c2, patron)).personnes.length, 4);
  console.log("Instructions conducteur → chef OK");
}
