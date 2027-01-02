// Test de non-régression du serveur SIGMA. Données entièrement fictives. Lancement : npm test (dans serveur/).
// SIGMA TEST : isolé de la production. Même avec des secrets de production saisis par erreur, rien de réel n'est joignable.
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
const R = new URL("../src/", import.meta.url).href;
const serveur = (await import(R + "index.js")).default;
const { verrouEssai, remplirEssai } = await import(R + "essai.js");

// --- le verrou : les deux secrets dangereux sont ignorés dans l'essai, et seulement dans l'essai
const prod = { GOOGLE_CLIENT_SECRET: "s", PROGBAT_JETON: "j", COFFRE: 1 };
assert.equal(verrouEssai(prod), prod, "en production, rien n'est touché");
const v = verrouEssai({ ...prod, MODE_TEST: "1" });
assert.deepEqual([v.GOOGLE_CLIENT_SECRET, v.PROGBAT_JETON, v.COFFRE, v.MODE_TEST], [undefined, undefined, 1, "1"]);
await assert.rejects(remplirEssai(prod, {}, { email: "x" }), /Réservé/, "les données fictives ne se chargent jamais en production");

// --- par la vraie porte d'entrée, avec des secrets de production présents par erreur
const coffre = new Proxy({ lireSession: async () => "patron@example.com" }, { get: (o, cle) => o[cle] || (async () => null) });
const env = { MODE_TEST: "1", BASE_ESSAI: "principal", ORIGINES_AUTORISEES: "https://sigma-test.example", ADRESSES_AUTORISEES: "patron@example.com", ANTHROPIC_API_KEY: "k", GOOGLE_CLIENT_ID: "id", GOOGLE_CLIENT_SECRET: "s", PROGBAT_JETON: "j", COFFRE: { idFromName: () => "id", get: () => coffre } };
const vrai = globalThis.fetch; const sortis = [];
globalThis.fetch = async (u) => { sortis.push(String(u?.url || u)); return new Response("{}", { status: 500 }); };
const appel = async (chemin, methode = "GET", e = env) => { const r = await serveur.fetch(new Request("https://sigma-test.example" + chemin, { method: methode, headers: { Origin: "https://sigma-test.example", Authorization: "Bearer " + "a".repeat(40), "Content-Type": "application/json" }, body: methode === "POST" ? "{}" : undefined }), e, { waitUntil() {} }); return [r.status, await r.json().catch(() => ({}))]; };
let [s, j] = await appel("/config");
assert.equal(j.agenda, null, "aucune liaison Google proposée"); assert.equal(j.test, true);
[s, j] = await appel("/agenda/relier", "POST"); assert.equal(s, 403);
[s, j] = await appel("/progbat"); assert.equal(j.configure, false, "ProGBat : non configuré, même avec un jeton présent");
[s, j] = await appel("/mails"); assert.ok(!j.messages || !j.messages.length, "aucun mail");
assert.deepEqual(sortis.filter((u) => /googleapis|progbat|gmail/i.test(u)), [], "aucun appel vers Google ni ProGBat");
// la route des données fictives n'existe pas hors de l'essai
[s] = await appel("/essai", "POST", { ...env, MODE_TEST: undefined }); assert.equal(s, 404);
globalThis.fetch = vrai;

// --- la configuration de test ne partage aucune ressource avec la production
const lire = (f) => JSON.parse(readFileSync(new URL("../" + f, import.meta.url), "utf8").replace(/^\s*\/\/.*$/gm, ""));
const t = lire("wrangler.test.jsonc"), p = lire("wrangler.jsonc");
assert.notEqual(t.name, p.name, "deux serveurs distincts"); assert.equal(t.vars.MODE_TEST, "1"); assert.equal(p.vars.MODE_TEST, undefined);
assert.ok(!t.vars.ORIGINES_AUTORISEES.includes("github.io"), "l'interface de production ne peut pas appeler le serveur de test");
assert.ok(!p.vars.ORIGINES_AUTORISEES.includes("sigma-test"), "l'interface de test ne peut pas appeler la production");
for (const c of [t, p]) { assert.deepEqual(c.durable_objects.bindings, [{ name: "COFFRE", class_name: "Coffre" }], "la base est celle du serveur lui-même (aucun script_name)"); for (const k of ["kv_namespaces", "r2_buckets", "d1_databases", "services", "queues", "routes", "route"]) assert.equal(c[k], undefined, k); }
const secretsDansFichier = Object.keys(t.vars).filter((k) => /CLE|KEY|SECRET|JETON|TOKEN/i.test(k));
assert.deepEqual(secretsDansFichier, [], "aucun secret dans le fichier de configuration");
console.log("SIGMA TEST : isolé de la production");
