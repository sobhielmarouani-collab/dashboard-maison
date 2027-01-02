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
// une fiche disparue entre l'affichage et l'enregistrement : refus, rien n'est recréé
assert.equal(coffre.ecrireCompte("disparu@x.test", "D", "secretaire", true, "{}", 12345), false);
assert.equal(lire("disparu@x.test"), null);

// dates de naissance des besoins « compte à configurer » : lues, mises à jour et écrites d'un seul geste
const CLE = "alertes:comptes-a-configurer";
assert.deepEqual(coffre.besoinsComptes(CLE, ["a@x.test", "b@x.test"], 1000), { "a@x.test": 1000, "b@x.test": 1000 });
// un second calcul arrivé juste après, avec une autre heure, reçoit les mêmes dates : la même alerte, pas une seconde
assert.deepEqual(coffre.besoinsComptes(CLE, ["a@x.test", "b@x.test"], 2000), { "a@x.test": 1000, "b@x.test": 1000 });
// besoin disparu : oublié ; revenu : nouvelle date ; les autres gardent la leur
assert.deepEqual(coffre.besoinsComptes(CLE, ["b@x.test"], 3000), { "b@x.test": 1000 });
assert.deepEqual(coffre.besoinsComptes(CLE, ["a@x.test", "b@x.test"], 4000), { "a@x.test": 4000, "b@x.test": 1000 });
assert.deepEqual(JSON.parse(coffre.lireReglage(CLE)), { "a@x.test": 4000, "b@x.test": 1000 });
// réglage illisible ou trafiqué : on repart proprement
coffre.ecrireReglage(CLE, "[1,2"); assert.deepEqual(coffre.besoinsComptes(CLE, ["a@x.test"], 5000), { "a@x.test": 5000 });
coffre.ecrireReglage(CLE, JSON.stringify({ "a@x.test": "hier", "b@x.test": -4 })); assert.deepEqual(coffre.besoinsComptes(CLE, ["a@x.test", "b@x.test"], 6000), { "a@x.test": 6000, "b@x.test": 6000 });
// ----- désactivation d'urgence : l'état actif et les sessions, rien d'autre
{
  const brut = (e) => db.prepare("SELECT profil, actif, droits, nom FROM comptes WHERE email = ?").get(e);
  const sessions = (e) => db.prepare("SELECT COUNT(*) AS n FROM sessions WHERE email = ?").get(e).n;
  coffre.ecrireCompte("u1@x.test", "U1", "conducteur", true, '{"finances":true}');
  coffre.ecrireCompte("u2@x.test", "U2", "secretaire", true, '{"_revu":true,"an_paiement":true}');
  coffre.ecrireCompte("d1@x.test", "D1", "direction", true, "{}");
  for (const [e, n] of [["u1@x.test", "s1"], ["u1@x.test", "s2"], ["u2@x.test", "s3"], ["d1@x.test", "s4"]]) coffre.creerSession(n, e, Date.now() + 1e6);
  const v0 = lire("u1@x.test").modifie;
  assert.equal(coffre.desactiverCompte("u1@x.test", 1), "fait");
  assert.deepEqual({ ...brut("u1@x.test") }, { profil: "conducteur", actif: 0, droits: '{"finances":true}', nom: "U1" }, "ni droits, ni profil, ni nom touchés ; aucune marque de décision ajoutée");
  assert.ok(lire("u1@x.test").modifie > v0, "la version de la fiche change : un écran resté ouvert sur cette fiche sera refusé");
  assert.deepEqual([sessions("u1@x.test"), sessions("u2@x.test"), sessions("d1@x.test")], [0, 1, 1], "sessions de ce compte fermées, pas celles des autres");
  // déjà inactif : reste inactif (jamais de réactivation), sessions refermées s'il en restait
  coffre.creerSession("s5", "u1@x.test", Date.now() + 1e6);
  assert.equal(coffre.desactiverCompte("u1@x.test", 1), "deja");
  assert.deepEqual([brut("u1@x.test").actif, sessions("u1@x.test")], [0, 0]);
  assert.equal(coffre.desactiverCompte("inconnu@x.test", 1), "inconnu");
  // dernier compte de direction actif : refusé, rien n'est touché, pas même ses sessions
  assert.equal(coffre.desactiverCompte("d1@x.test", 0, true), "dernier");
  assert.deepEqual([brut("d1@x.test").actif, sessions("d1@x.test")], [1, 1]);
  // avec un propriétaire, ou une autre direction active, il se désactive
  coffre.ecrireCompte("d2@x.test", "D2", "direction", true, "{}");
  assert.equal(coffre.desactiverCompte("d1@x.test", 0, true), "fait");
  assert.equal(coffre.desactiverCompte("d2@x.test", 0, true), "dernier", "d2 est maintenant le dernier");
  coffre.ecrireCompte("d3@x.test", "D3", "direction", false, "{}");
  assert.equal(coffre.desactiverCompte("d2@x.test", 0, true), "dernier", "une direction inactive ne compte pas");
  assert.equal(coffre.desactiverCompte("d2@x.test", 1, true), "fait");
  assert.equal(coffre.desactiverCompte("u2@x.test", 0), "fait", "un compte qui n'est pas de direction ne dépend pas de cette règle");
  assert.equal(brut("u2@x.test").droits, '{"_revu":true,"an_paiement":true}');
}
console.log("coffre : enregistrement d'une fiche de compte vérifié et écrit d'un seul geste");
