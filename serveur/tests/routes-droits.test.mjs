// Test de non-régression du serveur SIGMA. Données entièrement fictives. Lancement : npm test (dans serveur/).
// Passe par la vraie porte d'entrée du serveur : chaque route sensible doit refuser elle-même un profil sans le droit.
import assert from "node:assert/strict";
const serveur = (await import(new URL("../src/index.js", import.meta.url).href)).default;

const COMPTES = {
  "chef@example.com": { profil: "chef", droits: JSON.stringify({ _chantiers: ["aaaaaa111111"], finances: true, administration: true }) },
  "cond@example.com": { profil: "conducteur", droits: "{}" },
  "secr@example.com": { profil: "secretaire", droits: "{}" },
};
let courant = null;
const base = {
  lireSession: async () => courant,
  lireCompte: async (e) => (COMPTES[e] ? { email: e, nom: "Essai", actif: 1, ...COMPTES[e] } : null),
};
const coffre = new Proxy(base, { get: (o, cle) => o[cle] || (async () => null) });
const env = {
  ORIGINES_AUTORISEES: "https://essai.example", ADRESSES_AUTORISEES: "patron@example.com", ANTHROPIC_API_KEY: "k",
  COFFRE: { idFromName: () => "id", get: () => coffre },
};
async function appel(chemin, email, methode = "GET") {
  courant = email;
  const entetes = { Origin: "https://essai.example" };
  if (email !== undefined) entetes.Authorization = "Bearer " + "a".repeat(40);
  const r = await serveur.fetch(new Request("https://serveur.example" + chemin, { method: methode, headers: entetes }), env, { waitUntil() {} });
  return r.status;
}

const RESERVEES = { "/comptes": "administration", "/journal": "administration", "/conso": "administration", "/appels-offres": "administration", "/progbat": "finances" };
for (const chemin of Object.keys(RESERVEES)) {
  for (const email of Object.keys(COMPTES)) assert.equal(await appel(chemin, email), 403, `${chemin} doit refuser ${email}`);
}
// Le chef de chantier n'accède pas non plus aux actualités, même si une exception tente de le lui accorder.
assert.equal(await appel("/actualites", "chef@example.com"), 403, "/actualites doit refuser le chef");
// La gestion analytique refuse un profil sans aucun droit analytique, par sa vraie porte d'entrée.
for (const chemin of ["/analytique", "/analytique/pdf?id=x", "/analytique/historique?id=x"]) assert.equal(await appel(chemin, "chef@example.com"), 403, `${chemin} doit refuser le chef`);
// Le suivi administratif des chantiers est fermé au chef et au conducteur (sauf droit accordé par la direction).
for (const chemin of ["/suivi", "/suivi/historique?id=x", "/prorata", "/facturation", "/personnel"]) for (const email of ["chef@example.com", "cond@example.com"]) assert.equal(await appel(chemin, email), 403, `${chemin} doit refuser ${email}`);
// Sans session, ou avec un compte inconnu ou désactivé : aucune route protégée ne répond.
for (const chemin of [...Object.keys(RESERVEES), "/partage", "/taches", "/briefing", "/analytique/historique", "/photos", "/idees", "/preferences", "/suivi", "/prorata", "/facturation", "/personnel", "/alertes", "/alertes/historique?cle=x"]) {
  assert.equal(await appel(chemin, undefined), 401, `${chemin} sans session`);
  assert.equal(await appel(chemin, "inconnu@example.com"), 401, `${chemin} avec un compte inconnu`);
}
// Une origine non autorisée est refusée avant tout.
courant = "patron@example.com";
const r = await serveur.fetch(new Request("https://serveur.example/conso", { headers: { Origin: "https://ailleurs.example", Authorization: "Bearer " + "a".repeat(40) } }), env, { waitUntil() {} });
assert.equal(r.status, 403, "origine non autorisée");
console.log("routes et droits : tout est conforme");
