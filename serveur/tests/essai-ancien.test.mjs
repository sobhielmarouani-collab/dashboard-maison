// Version « ancienne » de la recette A4 : le code de la production, avec les seules protections et outils de SIGMA TEST.
// Données entièrement fictives. Lancement : npm test (dans serveur/).
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { createHash } from "node:crypto";
import { baseMemoire } from "./base-memoire.mjs";
const R = new URL("../src/", import.meta.url).href;
const serveur = (await import(R + "index.js")).default;
const { verrouEssai, remplirEssai } = await import(R + "essai.js");
const { Coffre, nomBase } = await import(R + "essai-recette.js");
const ESSAI = { MODE_TEST: "1", CLE_ETAT_ESSAI: "k".repeat(40) };

// --- le fichier de la base est exactement celui de la production (version 4d3aba7)
assert.equal(createHash("sha256").update(readFileSync(new URL("../src/coffre.js", import.meta.url))).digest("hex"), "5e4ad99b604adbe7a01b82cae1c3a27e2f2b1270e3115f7d90bb02b1d714cc37", "coffre.js : celui de la production, à l'octet près");

// --- configuration : même Worker, même déclaration de base, et la base de recette
const t = JSON.parse(readFileSync(new URL("../wrangler.test.jsonc", import.meta.url), "utf8").replace(/^\s*\/\/.*$/gm, ""));
assert.equal(t.name, "sigma-test"); assert.deepEqual(t.migrations, [{ tag: "v1", new_sqlite_classes: ["Coffre"] }]); assert.deepEqual(t.durable_objects.bindings, [{ name: "COFFRE", class_name: "Coffre" }]);
assert.equal(t.vars.MODE_TEST, "1"); assert.equal(t.keep_vars, undefined); assert.deepEqual(t.secrets, { required: ["ANTHROPIC_API_KEY", "GOOGLE_CLIENT_ID", "ADRESSES_AUTORISEES", "CLE_ETAT_ESSAI"] }); assert.equal(t.vars.BASE_ESSAI, "recette-a4", "cette version ne doit jamais ouvrir la base de test d'origine");
assert.equal(nomBase(t.vars), "recette-a4"); assert.equal(nomBase({ BASE_ESSAI: "recette-a4" }), "principal");
for (const k of ["kv_namespaces", "r2_buckets", "d1_databases", "services", "queues", "routes", "route"]) assert.equal(t[k], undefined, k);

// --- verrou : les secrets de production sont ignorés, pour les demandes et pour le traitement programmé
const v = verrouEssai({ GOOGLE_CLIENT_SECRET: "s", PROGBAT_JETON: "j", MODE_TEST: "1" });
assert.deepEqual([v.GOOGLE_CLIENT_SECRET, v.PROGBAT_JETON], [undefined, undefined]);
const noms = [], sortis = [], vrai = globalThis.fetch;
globalThis.fetch = async (u) => { sortis.push(String(u?.url || u)); return new Response("{}", { status: 500 }); };
const faux = (profil) => new Proxy({ lireSession: async () => (profil ? "x@x.fr" : null), lireCompte: async () => (profil && profil !== "direction" ? { email: "x@x.fr", nom: "X", profil, actif: 1, droits: JSON.stringify({ administration: true }) } : null), listerComptes: async () => [], essaiLire: async (c, n) => ({ nature: c ? "export" : "etat", base: { nom: n } }) }, { get: (o, cle) => o[cle] || (async () => null) });
const env = (profil, plus = {}) => ({ ORIGINES_AUTORISEES: "https://sigma-test.example", ADRESSES_AUTORISEES: profil === "direction" ? "x@x.fr" : "autre@x.fr", ANTHROPIC_API_KEY: "k", GOOGLE_CLIENT_ID: "id", GOOGLE_CLIENT_SECRET: "s", PROGBAT_JETON: "j", COFFRE: { idFromName: (n) => (noms.push(n), n), get: () => faux(profil) }, ...plus });
const appel = async (chemin, e, methode = "GET") => { const r = await serveur.fetch(new Request("https://sigma-test.example" + chemin, { method: methode, headers: { Origin: "https://sigma-test.example", Authorization: "Bearer " + "a".repeat(40), "Content-Type": "application/json" }, body: methode === "POST" ? "{}" : undefined }), e, { waitUntil() {} }); return [r.status, await r.json().catch(() => ({}))]; };
const E = { ...t.vars, ORIGINES_AUTORISEES: "https://sigma-test.example", CLE_ETAT_ESSAI: "k".repeat(40) };
assert.equal(t.assets.html_handling, "none", "une page ne répond qu'à son adresse exacte");
let [s, j] = await appel("/config", env("direction", E)); assert.equal(j.agenda, null); assert.equal(j.test, true);
[s] = await appel("/agenda/relier", env("direction", E), "POST"); assert.equal(s, 403);
[s, j] = await appel("/progbat", env("direction", E)); assert.equal(j.configure, false, "ProGBat injoignable, même avec un jeton présent");
await appel("/mails", env("direction", E)); await appel("/agenda/evenements", env("direction", E));
const attente = []; await serveur.scheduled({ scheduledTime: Date.UTC(2026, 11, 4, 5, 0), cron: "*/5 3-8 * * *" }, env("direction", E), { waitUntil: (p) => attente.push(p) }); await Promise.allSettled(attente);
assert.deepEqual(sortis.filter((u) => /googleapis\.com\/(calendar|gmail)|oauth2|progbat/i.test(u)), [], "aucun appel vers l'agenda, les mails ni ProGBat");
globalThis.fetch = vrai;
assert.ok(noms.length && noms.every((n) => n === "recette-a4"), "toutes les lectures vont à la base de recette");
// outils : Direction seulement dans l'essai ; « Introuvable » hors de l'essai
for (const profil of [null, "chef", "direction"]) for (const chemin of ["/essai/etat", "/essai/export"]) assert.equal((await appel(chemin, env(profil, { BASE_ESSAI: "recette-a4" })))[0], 404);
assert.equal((await appel("/essai/etat", env(null, E)))[0], 401);
for (const profil of ["chef", "secretaire", "conducteur"]) assert.equal((await appel("/essai/export", env(profil, E)))[0], 403);
[s, j] = await appel("/essai/etat", env("direction", E)); assert.deepEqual([s, j.base.nom], [200, "recette-a4"]);

// --- sur une vraie base : le code de la production crée ses vingt tables, les données fictives se chargent, l'état et l'export se lisent
const m = baseMemoire(); const c = new Coffre(m.ctx, ESSAI);
await remplirEssai(ESSAI, c, { email: "patron@x.fr" });
c.essaiJeuAncien("recette-a4"); c.creerSession("CLE-A-NE-PAS-EXPORTER", "patron@x.fr", Date.now() + 1e6);
const etat = await c.essaiLire(false, "recette-a4"), parNom = Object.fromEntries(etat.tables.map((x) => [x.nom, x]));
assert.equal(etat.tables.length, 20, "les vingt tables de la production, aucune de plus");
for (const absente of ["adm_pieces", "alertes"]) assert.equal(parNom[absente], undefined);
assert.ok(!parNom.taches.colonnes.some((x) => x.nom === "genre") && !parNom.an_factures.colonnes.some((x) => x.nom === "suivi"), "ancien format : pas encore les colonnes nouvelles");
assert.deepEqual([parNom.taches.lignes, parNom.an_factures.lignes, parNom.an_fichiers.lignes, parNom.comptes.lignes], [2, 1, 2, 1]);
assert.deepEqual(Object.values(etat.controles), [0, 0, 0, 0, 0]);
const texte = JSON.stringify(etat); for (const interdit of ["patron@x.fr", "example.com", "ESSAI"]) assert.ok(!texte.includes(interdit), "l'état ne contient aucun contenu");
assert.ok(!JSON.stringify(await c.essaiLire(true, "recette-a4")).includes("CLE-A-NE-PAS-EXPORTER"));
console.log("version ancienne pour la recette : conforme");
