// Test de non-régression du serveur SIGMA. Données entièrement fictives. Lancement : npm test (dans serveur/).
// Le VRAI coffre (classe Coffre), sur une vraie base SQLite en mémoire : l'enregistrement d'une fiche de compte
// vérifie la version attendue et écrit d'un seul geste. Deux enregistrements partis du même écran : un seul passe.
import assert from "node:assert/strict";
import { DatabaseSync } from "node:sqlite";
const { Coffre } = await import(new URL("../src/coffre.js", import.meta.url).href);

const db = new DatabaseSync(":memory:");
const sql = {
  exec(requete, ...p) {
    // comme le stockage de Cloudflare : une ou plusieurs instructions, résultat lisible par toArray()
    if (!p.length && /;\s*\S/.test(requete)) { db.exec(requete); return { toArray: () => [], one: () => null }; }
    const s = db.prepare(requete);
    const lignes = /^\s*(SELECT|PRAGMA|WITH)/i.test(requete) || /RETURNING/i.test(requete) ? s.all(...p) : (s.run(...p), []);
    return { toArray: () => lignes, one: () => lignes[0], [Symbol.iterator]: () => lignes[Symbol.iterator]() };
  },
};
const coffre = new Coffre({ storage: { sql, transactionSync: (f) => f() }, blockConcurrencyWhile: async (f) => f() }, {});
const lire = (e) => coffre.lireCompte(e);

// création : « attendu » null = la fiche ne doit pas exister
assert.equal(coffre.ecrireCompte("a@x.test", "A", "secretaire", true, "{}", null), true);
const v1 = lire("a@x.test").modifie;
assert.equal(coffre.ecrireCompte("a@x.test", "A", "conducteur", true, '{"x":1}', null), false, "création sur une fiche existante : refusée");
assert.equal(lire("a@x.test").profil, "secretaire", "rien d'écrit après le refus");

// deux enregistrements partis de la même version : le premier passe, le second est refusé sans rien écrire
assert.equal(coffre.ecrireCompte("a@x.test", "A", "secretaire", true, '{"_revu":true}', v1), true);
const v2 = lire("a@x.test").modifie;
assert.ok(v2 > v1, "chaque écriture change la version de la fiche, même dans la même milliseconde");
assert.equal(coffre.ecrireCompte("a@x.test", "A", "secretaire", true, '{"_revu":true,"an_paiement":true}', v1), false, "version périmée : refusée");
assert.equal(lire("a@x.test").droits, '{"_revu":true}');
for (const faux of [0, "x", v2 - 1, v2 + 1, null]) assert.equal(coffre.ecrireCompte("a@x.test", "A", "secretaire", true, '{"_revu":true,"an_paiement":true}', faux), false, `version attendue ${faux} : refusée`);
assert.equal(lire("a@x.test").droits, '{"_revu":true}');
// une rafale dans la même milliseconde : chaque écriture réussie a sa propre version
let v = v2;
for (let i = 0; i < 50; i++) { assert.equal(coffre.ecrireCompte("a@x.test", "A", "secretaire", true, `{"n":${i}}`, v), true); const n = lire("a@x.test").modifie; assert.ok(n > v); v = n; }

// sans « attendu » (page plus ancienne, désactivation) : écriture simple, comme avant
assert.equal(coffre.ecrireCompte("b@x.test", "B", "chef", true, "{}"), true);
assert.equal(coffre.ecrireCompte("b@x.test", "B2", "chef", false, "{}"), true);
assert.deepEqual([lire("b@x.test").nom, lire("b@x.test").actif], ["B2", 0]);
assert.deepEqual(coffre.listerComptes().map((c) => c.email), ["b@x.test", "a@x.test"].sort((x, y) => (lire(x).profil + x).localeCompare(lire(y).profil + y)));
console.log("coffre : enregistrement d'une fiche de compte vérifié et écrit d'un seul geste");
