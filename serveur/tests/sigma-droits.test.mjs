// Test de non-régression du serveur SIGMA. Données entièrement fictives. Lancement : npm test (dans serveur/).
import assert from "node:assert/strict";
const { demanderAuModele } = await import(new URL("../src/modele.js", import.meta.url).href);
const { droitsDe } = await import(new URL("../src/comptes.js", import.meta.url).href);
let vus = [], tour = 0;
globalThis.fetch = async (u, o) => {
  const b = JSON.parse(o.body); vus.push(b); tour++;
  // au 1er tour, le modèle « triche » et appelle lire_progbat
  const content = tour === 1 ? [{ type: "tool_use", id: "t1", name: "lire_progbat", input: {} }] : [{ type: "text", text: "ok" }];
  return new Response(JSON.stringify({ id: "m", type: "message", role: "assistant", model: "x", content, stop_reason: tour === 1 ? "tool_use" : "end_turn", usage: { input_tokens: 1, output_tokens: 1 } }), { headers: { "content-type": "application/json" } });
};
const env = { ANTHROPIC_API_KEY: "k", PROGBAT_JETON: "j" };
for (const p of ["conducteur", "secretaire"]) {
  vus = []; tour = 0;
  await demanderAuModele(env, "quel est le chiffre d'affaires ?", [], {}, { compte: { profil: p, droits: droitsDe(p) } });
  const noms = vus[0].tools.map(t => t.name);
  assert.ok(!noms.includes("lire_progbat") && !noms.includes("lire_actualites"), p);
  assert.ok(Array.isArray(vus[0].system) && /n'a pas accès/.test(vus[0].system[1].text));
  const res = vus[1].messages.at(-1).content[0];
  assert.equal(res.content, "Non autorisé pour ce profil."); assert.equal(res.is_error, true);
}
vus = []; tour = 5;
await demanderAuModele(env, "bonjour", [], {}, { compte: { profil: "direction", droits: droitsDe("direction") } });
assert.equal(vus[0].tools.length, 8); assert.equal(typeof vus[0].system, "string");
console.log("Sigma OK");
