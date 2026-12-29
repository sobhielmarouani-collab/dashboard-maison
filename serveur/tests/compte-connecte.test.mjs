// Test de non-régression de l'interface SIGMA. Lancement : npm test (dans serveur/).
// Un onglet ouvert sous un compte ne doit jamais rester affiché, ni envoyer, au nom d'un autre compte connecté ailleurs.
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { runInNewContext } from "node:vm";
const code = readFileSync(new URL("../../compte-connecte.js", import.meta.url), "utf8");
const CLE = "dashboard-maison-session";
const compte = (nom, jeton = nom) => JSON.stringify({ jeton, email: nom + "@example.invalid", expire: 1 });
function onglet(depart) {
  const o = { valeur: depart, recharges: 0, arretes: 0 }, ecoutes = {};
  const cible = { addEventListener: (nom, f) => { ecoutes[nom] = f; } };
  const document = { ...cible, hidden: false }, window = { ...cible };
  runInNewContext(code, { window, document, location: { reload: () => { o.recharges++; } }, localStorage: { getItem: () => o.valeur }, setTimeout: f => f() });
  o.ailleurs = v => { o.valeur = v; ecoutes.storage({ key: CLE }); };
  o.ici = v => { o.valeur = v; ecoutes["sigma-lot-b-connexion"]({ stopImmediatePropagation: () => { o.arretes++; } }); };
  o.retour = () => ecoutes.visibilitychange();
  o.refus = () => window.sigmaRefusCompte();
  return o;
}
let o = onglet(compte("chef"));
o.retour(); assert.equal(o.recharges, 0); assert.equal(o.refus(), null);
o.ailleurs(compte("chef", "nouveau")); assert.equal(o.recharges, 0, "même compte reconnecté : la saisie reste");
o.ailleurs(null); assert.equal(o.recharges, 0, "connexion expirée : la saisie reste");
o.ailleurs(compte("conducteur")); assert.equal(o.recharges, 1, "autre compte : la page repart à neuf");
o = onglet(compte("chef")); o.ailleurs('"sortie"'); assert.equal(o.recharges, 1, "déconnexion : l'ancien profil disparaît");
o = onglet('"sortie"'); o.retour(); assert.equal(o.recharges, 0, "pas de rechargement en boucle"); assert.equal(o.refus(), null);
o.ici(compte("chef")); o.retour(); assert.deepEqual([o.recharges, o.arretes], [0, 0], "première connexion dans l'onglet");
// onglet endormi : l'avis du navigateur n'est pas arrivé, rien ne part au nom de l'autre compte
o.valeur = compte("conducteur"); assert.equal(o.refus()?.statut, 401); assert.equal(o.recharges, 1);
o = onglet(compte("chef")); o.valeur = null; o.ici(compte("conducteur")); assert.deepEqual([o.recharges, o.arretes], [1, 1], "autre compte connecté après une expiration");
for (const page of ["index.html", "analytique.html", "suivi.html", "prorata.html", "facturation.html"]) {
  const html = readFileSync(new URL("../../" + page, import.meta.url), "utf8");
  assert.ok(html.includes('<script src="compte-connecte.js"></script>'), `${page} : suivi du compte chargé`);
  assert.match(html, /refus=window\.sigmaRefusCompte&&window\.sigmaRefusCompte\(\); if\(refus\) return Promise\.reject\(refus\);/, `${page} : envois protégés`);
}
console.log("Compte connecté : changement, déconnexion, expiration et envois vérifiés");
