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
  o.precedent = () => ecoutes.pageshow();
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
// retour à l'onglet, ou page reprise par le bouton Retour, sans avis du navigateur
for (const geste of ["retour", "precedent"]) { o = onglet(compte("chef")); o.valeur = '"sortie"'; o[geste](); assert.equal(o.recharges, 1, geste); }
o = onglet('"sortie"'); o.ici(compte("chef"));
// onglet endormi : l'avis du navigateur n'est pas arrivé, rien ne part au nom de l'autre compte
o.valeur = compte("conducteur"); assert.equal(o.refus()?.statut, 401); assert.equal(o.recharges, 1);
o = onglet(compte("chef")); o.valeur = null; o.ici(compte("conducteur")); assert.deepEqual([o.recharges, o.arretes], [1, 1], "autre compte connecté après une expiration");
// accueil : ce que le vrai code fait de la connexion rangée et du profil gardé sur l'appareil
const accueil = readFileSync(new URL("../../index.html", import.meta.url), "utf8");
const extrait = (re, quoi) => { const m = re.exec(accueil); assert.ok(m, `code introuvable : ${quoi}`); return m[0]; };
function oublier(depart) {
  const r = { v: depart };
  runInNewContext(extrait(/function oublierSession\(\)\{.*\}/, "oublierSession") + ";oublierSession()", { CLE_SESSION: CLE, historique: [], lire: () => r.v, ecrire: (_, v) => { r.v = v; } });
  return r.v;
}
assert.equal(oublier(compte("chef")), "");
assert.equal(oublier('"sortie"'), '"sortie"', "un refus tardif n'efface pas la marque de déconnexion");
assert.match(accueil, /ecrire\(CLE_SESSION,'"sortie"'\)/, "la déconnexion laisse sa marque");
assert.match(accueil, /&&s&&\(session\(\)\|\|s\)\.jeton===s\.jeton\)\{ oublierSession/, "un refus tardif ne ferme pas une autre connexion");
const amorce = extrait(/\(function\(\)\{ var R=document[\s\S]*?\}\)\(\);/, "amorce");
const voile = (session, profil) => {
  const poses = {}, rangement = { [CLE]: session, "dashboard-profil": profil };
  runInNewContext(amorce, { document: { documentElement: { setAttribute: (k, v) => { poses[k] = v; }, removeAttribute() {} } }, localStorage: { getItem: k => rangement[k] ?? null } });
  return "data-attente" in poses;
};
const ouverte = JSON.stringify({ jeton: "x", email: "chef@example.invalid", expire: Date.now() + 1e6 }), de = nom => JSON.stringify({ profil: "conducteur", email: nom + "@example.invalid" });
assert.equal(voile(ouverte, de("chef")), false, "profil confirmé pour ce compte : écran montré");
assert.equal(voile(ouverte, de("conducteur")), true, "profil d'un autre compte : écran masqué");
assert.equal(voile(ouverte, null), true, "aucun profil confirmé : écran masqué");
assert.equal(voile('"sortie"', de("chef")), false); assert.equal(voile(null, null), false, "premier usage sans connexion");
for (const page of ["index.html", "analytique.html", "suivi.html", "prorata.html", "facturation.html"]) {
  const html = readFileSync(new URL("../../" + page, import.meta.url), "utf8");
  assert.ok(html.includes('<script src="compte-connecte.js"></script>'), `${page} : suivi du compte chargé`);
  assert.match(html, /refus=window\.sigmaRefusCompte&&window\.sigmaRefusCompte\(\); if\(refus\) return Promise\.reject\(refus\);/, `${page} : envois protégés`);
}
for (const page of ["sauvegarde.html", "voir-comme.html"]) assert.ok(readFileSync(new URL("../essai/" + page, import.meta.url), "utf8").includes('<script src="compte-connecte.js"></script>'), page);
console.log("Compte connecté : changement, déconnexion, expiration et envois vérifiés");
