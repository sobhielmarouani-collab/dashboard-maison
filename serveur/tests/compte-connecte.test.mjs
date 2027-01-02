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
const voile = (session, profil, serveur) => {
  const poses = {}, rangement = { [CLE]: session, "dashboard-profil": profil, "dashboard-maison-assistant": serveur };
  runInNewContext(amorce, { innerWidth: 1440, screen: { width: 1440, height: 900 }, document: { documentElement: { setAttribute: (k, v) => { poses[k] = v; }, removeAttribute() {} } }, localStorage: { getItem: k => rangement[k] ?? null } });
  return Object.keys(poses).find((k) => k === "data-attente" || k === "data-sorti");
};
const ouverte = JSON.stringify({ jeton: "x", email: "chef@example.invalid", expire: Date.now() + 1e6 }), de = nom => JSON.stringify({ profil: "conducteur", email: nom + "@example.invalid" });
assert.equal(voile(ouverte, de("chef"), "x"), undefined, "profil confirmé pour ce compte : écran montré");
assert.equal(voile(ouverte, de("conducteur"), "x"), "data-attente", "profil d'un autre compte : écran masqué");
assert.equal(voile(ouverte, null, "x"), "data-attente", "aucun profil confirmé : écran masqué");
for (const fermee of ['"sortie"', null, JSON.stringify({ ...JSON.parse(ouverte), expire: 1 })]) assert.equal(voile(fermee, de("chef"), "x"), "data-sorti", "page ouverte sans connexion : rien n'est montré, avant même l'affichage");
assert.equal(voile(null, null), undefined, "aucun serveur réglé : usage local");
for (const page of ["index.html", "analytique.html", "suivi.html", "prorata.html", "facturation.html", "offres.html", "personnel.html"]) {
  const html = readFileSync(new URL("../../" + page, import.meta.url), "utf8");
  assert.ok(html.includes('<script src="compte-connecte.js"></script>'), `${page} : suivi du compte chargé`);
  assert.match(html, /refus=window\.sigmaRefusCompte&&window\.sigmaRefusCompte\(\); if\(refus\) return Promise\.reject\(refus\);/, `${page} : envois protégés`);
}
assert.ok(readFileSync(new URL("../../sauvegarde.html", import.meta.url), "utf8").includes('<script src="compte-connecte.js"></script>'), "sauvegarde de la production");
// écran d'attente : le vrai code, de la réponse du serveur jusqu'à la relance automatique
const bloc = extrait(/ {4}function retenir\(j,email\)[\s\S]*?(?=\r?\n\s*\/\* ---- données partagées)/, "écran d'attente");
function accueilDe(session, garde) {
  const a = { session, rangement: {}, minuteries: [], appels: [], echelles: 0, serveur: "x", html: new Set(), elements: {}, applique: 0 };
  const element = (id) => (a.elements[id] ??= { textContent: "", hidden: false, addEventListener(_, f) { this.clic = f; }, click() { this.clique = (this.clique ?? 0) + 1; }, scrollIntoView() { this.vu = true; }, focus() { this.actif = true; } });
  const rien = () => {}, documentElement = { toggleAttribute: (k, v) => { a.html[v ? "add" : "delete"](k); }, hasAttribute: (k) => a.html.has(k), setAttribute: (k) => a.html.add(k) };
  const contexte = { $: element, document: { documentElement }, NOMS: { chef: "Chef", conducteur: "Conducteur", direction: "Direction" }, CLE_PROFIL: "profil", CLE_VOIR: "voir", reel: garde, verifie: 0, confirme: false, sortieEnCours: false, masque: () => a.html.has("data-attente") || a.html.has("data-sorti"), demarrerVeille: () => { a.ecoute = (a.ecoute ?? 0) + 1; }, couvrir: () => { a.couvert = (a.couvert ?? 0) + 1; },
    session: () => a.session, adresseServeur: () => a.serveur, ecrire: (k, v) => { a.rangement[k] = v; if (k === CLE && a.stocke) a.session = JSON.parse(v); }, restaurerAvatar: rien, iaSelonSession: rien, appliquer: () => { a.applique++; }, afficherCompte: () => { a.affiche = (a.affiche ?? 0) + 1; }, echelle: () => { a.echelles++; }, chefActif: () => false, admActif: () => false, admTel: () => false, aller: (v) => { a.vue = v; }, CLE_SESSION: CLE, location: { hash: "#accueil", reload: () => { a.recharge = (a.recharge ?? 0) + 1; } }, window: { addEventListener: (nom, g) => { a[nom] = g; } },
    appelServeur: () => new Promise((ok, ko) => a.appels.push({ ok, ko })), setTimeout: (f, delai) => { a.delai = delai; return a.minuteries.push(f); }, clearTimeout: rien, Date, Object, JSON };
  runInNewContext(bloc + ";this.lancer=()=>{attendre();verifier();}; this.compte=()=>afficherCompte(); this.lu=()=>reel;", contexte);
  a.lancer = contexte.lancer; a.compte = contexte.compte; a.lu = contexte.lu; a.c = contexte; a.e = element;
  a.fini = async () => { for (let i = 0; i < 6; i++) await null; };
  return a;
}
const chef = { jeton: "c", email: "chef@example.invalid" };
let a = accueilDe(chef, { profil: "conducteur", email: "conducteur@example.invalid" });
a.lancer(); assert.ok(a.html.has("data-attente"), "profil d'un autre compte : écran masqué"); assert.equal(a.e("compte-attente-email").textContent, chef.email);
a.appels[0].ko(new Error("coupé")); await a.fini();
assert.ok(a.html.has("data-attente")); assert.match(a.e("compte-attente-texte").textContent, /pas pu vérifier/); assert.equal(a.minuteries.length, 1, "nouvel essai prévu"); assert.equal(a.delai, 8000); assert.ok(a.couvert && !a.ecoute, "compte non confirmé : fenêtres et micro fermés");
a.minuteries[0](); assert.equal(a.appels.length, 2, "nouvel essai automatique");
a.appels[1].ok({ profil: "chef", nom: "C" }); await a.fini();
assert.ok(!a.html.has("data-attente"), "compte confirmé : écran montré"); assert.equal(a.ecoute, 1, "l'écoute permanente reprend sans toucher l'écran"); a.compte(); assert.equal(a.ecoute, 1); assert.equal(a.lu().profil, "chef");
assert.equal(JSON.parse(a.rangement.profil).email, chef.email, "profil gardé avec son adresse"); assert.equal(a.rangement.voir, "", "« voir comme » ne passe pas d'un compte à l'autre");
assert.equal(a.echelles, 0); assert.ok(!a.html.has("data-sorti")); a.session = null; a.compte(); assert.equal(a.echelles, 1, "la page est remesurée quand la bande paraît"); assert.ok(a.html.has("data-hors") && !a.e("compte-hors").hidden, "connexion expirée pendant le travail : bande, et la saisie reste"); assert.ok(!a.html.has("data-sorti")); assert.equal(a.applique, 2, "écran repeint");
a.e("compte-hors").clic(); assert.equal(a.vue, "reglages"); a.e("a-compte").vu = false; a.hashchange(); assert.ok(a.e("a-compte").vu && a.e("a-compte").actif, "amené jusqu'à la connexion");
a.session = chef; a.compte(); assert.ok(!a.html.has("data-hors") && a.e("compte-hors").hidden, "reconnecté : rappel retiré");
for (const [avant, attendu] of [["autre@example.invalid", ""], [chef.email, undefined]]) { a = accueilDe(chef, { profil: "direction", email: avant }); a.lancer(); a.appels[0].ok({ profil: "direction" }); await a.fini(); assert.equal(a.rangement.voir, attendu, "« voir comme » entre deux comptes Direction"); }
a = accueilDe(null, { profil: "direction", email: chef.email }); a.lancer(); assert.ok(a.html.has("data-sorti") && !a.html.has("data-hors") && a.e("compte-hors").hidden, "page ouverte sans connexion : écran de connexion seul"); assert.ok(a.couvert && !a.ecoute);
a.session = chef; a.compte(); assert.ok(!a.html.has("data-sorti"), "connecté : l'écran revient");
for (const nom of ["dire", "repondre"]) assert.match(accueil, new RegExp("function " + nom + "\\([a-z,]*\\)\\{\\r?\\n    if\\(masque\\(\\)\\) return;"), nom + " : rien n'est dit sans connexion");
a = accueilDe(null, {}); a.serveur = ""; a.lancer(); assert.ok(!a.html.has("data-hors") && !a.html.has("data-sorti") && a.e("compte-hors").hidden, "sans serveur réglé : ni bande ni écran de connexion");
// place de la bande : retirée de la hauteur sur ordinateur, réservée par la feuille de style ailleurs
const mesurer = (...attributs) => {
  const style = {}, offsetHeight = attributs.includes("encoche") ? 68 : 44, R = { clientWidth: 1600, clientHeight: 944, hasAttribute: (k) => attributs.includes(k), toggleAttribute() {} };
  runInNewContext(extrait(/function echelle\(\)\{[\s\S]*?\r?\n {2}\}/, "echelle") + ";echelle()", { document: { documentElement: R }, window: { innerWidth: 1600, innerHeight: 944 }, screen: { width: 1600, height: 1000 }, zoom: 1, Math, $: (id) => (id === "r-zoom" ? null : { style, offsetHeight }) });
  return [style.top, style.height];
};
assert.deepEqual(mesurer(), ["calc(50% + 0px)", "944px"]); assert.deepEqual(mesurer("data-hors"), ["calc(50% + 22px)", "900px"]); assert.equal(mesurer("data-hors", "data-essai")[0], "calc(50% + 35px)"); assert.equal(mesurer("data-hors", "encoche")[0], "calc(50% + 34px)", "tablette : la marge du haut fait partie de la bande");
for (const regle of ["width:auto;height:auto;padding:var(--marge-haut) 0 0;", "padding:calc(10px + var(--marge-haut)) 12px 0;", "--haut-hors:calc(44px + env(safe-area-inset-top));--haut-page:var(--haut-essai);--marge-haut:env(safe-area-inset-top)}", "html[data-tel] #chef .c-tete{border-top:var(--marge-haut) solid var(--sapin)}", "html[data-sorti] body *{visibility:hidden!important}", "html[data-hors]{--haut-page:calc(var(--haut-essai) + var(--haut-hors));--marge-haut:0px}", "html[data-hors] body{padding-top:var(--haut-page)}", "html[data-hors] #chef,html[data-hors] #adm,html[data-tel][data-hors] #scene{top:var(--haut-page)}", "html[data-tel] .app-bandeau:not(.app-maj){top:calc(var(--haut-page) + var(--marge-haut) + 10px)}"]) assert.ok(accueil.includes(regle), "place de la bande : " + regle);
a = accueilDe(chef, { profil: "chef", email: chef.email }); a.lancer(); assert.ok(!a.html.has("data-attente"), "compte déjà confirmé : pas d'attente");
a.appels[0].ok({ profil: "chef" }); await a.fini(); a.session = null; a.compte(); assert.ok(a.html.has("data-hors") && !a.html.has("data-sorti"), "expiration après confirmation : la saisie reste");
// connexion gardée sur l'appareil mais refusée par le serveur : fermée à distance, ou expirée avant d'être confirmée
for (const garde of [chef.email, "direction@example.invalid"]) { a = accueilDe(chef, { profil: "direction", email: garde }); a.lancer(); a.session = null; a.compte(); a.appels[0].ko(new Error("refusé")); await a.fini();
  assert.ok(a.html.has("data-sorti") && !a.html.has("data-hors") && !a.html.has("data-attente"), "connexion refusée : rien n'est montré"); assert.ok(a.couvert, "fenêtres et micro fermés"); }
// adresse et rôle : toujours ceux de la même connexion confirmée, dans les deux sens
const conducteur = { jeton: "k", email: "conducteur@example.invalid" };
for (const [de, vers, roleDe, roleVers] of [[chef, conducteur, "chef", "conducteur"], [conducteur, chef, "conducteur", "chef"]]) {
  a = accueilDe(de, { profil: roleDe, email: de.email }); a.lancer(); a.appels[0].ok({ email: de.email, profil: roleDe }); await a.fini(); assert.deepEqual([a.e("a-email").textContent, a.lu().profil], [de.email, roleDe]);
  a.session = vers; a.lancer(); assert.equal(a.recharge, 1, "autre compte, sans avis reçu : la page repart"); assert.equal(a.appels.length, 1);
  a = accueilDe(de, { profil: roleDe, email: de.email }); a.lancer(); a.session = vers; a.lancer(); assert.equal(a.appels.length, 2, "nouvelle connexion : question posée tout de suite"); a.appels[1].ok({ email: vers.email, profil: roleVers }); await a.fini();
  a.appels[0].ok({ email: de.email, profil: roleDe }); await a.fini(); assert.deepEqual([a.e("a-email").textContent, a.lu().email, a.lu().profil], [vers.email, vers.email, roleVers], "réponse tardive de l'ancien compte écartée"); assert.ok(!a.html.has("data-attente") && !a.recharge);
  a = accueilDe(de, { profil: roleDe, email: de.email }); a.lancer(); a.session = vers; a.appels[0].ko(new Error("coupé")); await a.fini(); assert.equal(a.appels.length, 2, "échec tardif : la nouvelle connexion est vérifiée"); }
a = accueilDe(chef, { profil: "chef", email: chef.email }); a.lancer(); a.session = null; a.appels[0].ok({ email: chef.email, profil: "conducteur" }); await a.fini(); assert.equal(a.affiche, 1, "connexion expirée pendant la question : le bouton Google est proposé"); assert.equal(a.lu().profil, "chef", "réponse reçue après la fin de connexion : écartée");
a = accueilDe(chef, { profil: "chef", email: chef.email }); a.stocke = true; a.lancer(); a.appels[0].ok({ email: conducteur.email, profil: "conducteur" }); await a.fini(); assert.deepEqual([JSON.parse(a.rangement[CLE]).email, a.recharge, a.lu().profil], [conducteur.email, 1, "chef"], "adresse gardée différente de celle du serveur : corrigée, puis la page repart");
a = accueilDe(chef, { profil: "chef", email: chef.email }); a.lancer(); a.appels[0].ok({ email: conducteur.email, profil: "conducteur" }); await a.fini(); assert.ok(!a.recharge, "stockage refusé : pas de rechargement en boucle");
a = accueilDe(chef, { profil: "conducteur", email: conducteur.email }); a.lancer(); assert.ok(a.html.has("data-attente")); a.session = null; a.appels[0].ok({ email: chef.email, profil: "chef" }); await a.fini(); assert.ok(!a.html.has("data-attente") && a.html.has("data-sorti"), "connexion finie pendant la vérification : écran de connexion, pas d'attente sans fin");
a = accueilDe(chef, { profil: "chef", email: chef.email }); a.lancer(); a.lancer(); assert.equal(a.appels.length, 1, "même connexion : une seule question en 30 secondes"); a.session = conducteur; a.appels[0].ok({ email: chef.email, profil: "chef" }); await a.fini(); assert.equal(a.appels.length, 2, "réponse remplacée : la nouvelle connexion est vérifiée");
a = accueilDe(chef, { profil: "chef" }); a.lancer(); a.e("compte-quitter").clic(); assert.equal(a.e("a-sortir").clique, 1);
// déconnexion : masquée dès le clic, même si le serveur tarde, échoue, ou si la connexion disparaît entre-temps
a = accueilDe(chef, { profil: "chef", email: chef.email }); a.lancer();
runInNewContext(extrait(/ {2}\$\('a-sortir'\)\.addEventListener[\s\S]*?\r?\n {2}\}\);/, "déconnexion"), Object.assign(a.c, { historique: [], CLE_SESSION: CLE, location: { reload: () => { a.recharge = true; } } }));
a.c.appelServeur = () => new Promise((ok) => { a.reponse = ok; }); a.e("a-sortir").clic(); assert.ok(a.html.has("data-attente") && a.couvert, "masqué dès le clic"); assert.ok(a.e("compte-reessayer").disabled && a.e("compte-quitter").disabled);
a.appels[0].ko(new Error("coupé")); await a.fini(); assert.match(a.e("compte-attente-texte").textContent, /Déconnexion en cours/, "l'échec ne remplace pas le message de sortie"); assert.equal(a.minuteries.length, 0);
a.session = null; a.compte(); assert.ok(a.html.has("data-attente") && !a.html.has("data-sorti") && !a.html.has("data-hors")); assert.ok(!a.recharge);
a.reponse({}); await a.fini(); assert.ok(a.recharge); assert.equal(a.rangement[CLE], '"sortie"');
a.recharge = false; a.rangement = {}; a.c.appelServeur = () => Promise.reject(new Error("coupé")); a.e("a-sortir").clic(); await a.fini(); assert.ok(a.recharge && a.rangement[CLE] === '"sortie"', "déconnexion ratée : la personne n'est pas bloquée");
a.recharge = false; a.rangement = {}; a.c.window.sigmaCompteChange = () => true; a.c.appelServeur = () => { a.parti = true; return Promise.resolve(); }; a.e("a-sortir").clic(); await a.fini(); assert.ok(a.recharge && !a.parti && !a.rangement[CLE], "compte changé ailleurs : la page repart sans le déconnecter");
// réseau coupé à l'ouverture, profil déjà connu : l'écran reste, et la vérification est retentée jusqu'à la réponse
a = accueilDe(chef, { profil: "chef", email: chef.email }); a.lancer(); a.appels[0].ko(new Error("coupé")); await a.fini();
assert.ok(!a.html.has("data-attente") && !a.couvert); assert.equal(a.minuteries.length, 1, "nouvel essai prévu"); a.minuteries[0](); a.appels[1].ok({ profil: "chef" }); await a.fini();
a.session = null; a.compte(); assert.ok(a.html.has("data-hors") && !a.html.has("data-sorti") && !a.couvert, "expiration ensuite : bande, fenêtre et saisie gardées");
// écran « Connectez-vous » : bouton Google, refus, nouvel essai et adresse
{ const e = {}, el = (id) => (e[id] ??= { textContent: "", innerHTML: "", hidden: false, value: "", addEventListener(_, f) { this.f = f; }, requestSubmit() { this.envoye = el("a-url").value; el("a-msg").textContent = "Adresse refusée"; } });
  let google = async () => { throw new Error("coupé"); }; const boutons = [], rien = () => {}, tours = async () => { for (let i = 0; i < 6; i++) await null; };
  const c = { $: el, adresseServeur: () => "https://x", session: () => null, agendaGoogle: { evenements: [] }, afficherAgendaReglage: rien, chargerGoogle: () => google(), CLE_SESSION: CLE, historique: [], window: { addEventListener: rien, google: { accounts: { id: { renderButton: (b) => boutons.push(b) } } } }, appelServeur: async () => { throw Object.assign(new Error("non"), { statut: 403 }); } };
  runInNewContext(extrait(/ {2}function surJetonGoogle[\s\S]*?(?=\r?\n {2}\$\('a-form'\))/, "écran de connexion"), c);
  el("compte-relancer").hidden = true; c.afficherCompte(); await tours(); assert.match(el("compte-sorti-msg").textContent, /indisponible/); assert.equal(el("compte-relancer").hidden, false, "« Réessayer » proposé");
  google = async () => {}; el("compte-relancer").f(); await tours(); assert.ok(boutons.includes(el("compte-google")), "bouton Google"); assert.ok(el("compte-relancer").hidden); assert.equal(el("compte-sorti-msg").textContent, "");
  c.surJetonGoogle({}); await tours(); assert.match(el("compte-sorti-msg").textContent, /pas autorisé/, "refus dit à l'écran");
  el("compte-url").value = "https://y"; el("compte-adresse").f({ preventDefault: rien }); assert.equal(el("a-form").envoye, "https://y"); assert.equal(el("compte-sorti-msg").textContent, "Adresse refusée"); }
assert.match(accueil, /<p id="compte-sorti-msg" role="status">Un instant…<\/p>/);
for (const regle of ["#compte-attente,#compte-sorti{position:fixed;inset:0;z-index:199;display:none;", "html[data-attente] body *,html[data-sorti] body *{visibility:hidden!important}html[data-attente] #compte-attente,html[data-sorti] #compte-sorti{display:grid}html[data-attente] #compte-attente,html[data-attente] #compte-attente *,html[data-sorti] #compte-sorti,html[data-sorti] #compte-sorti *,"]) assert.ok(accueil.includes(regle), "écran seul visible : " + regle.slice(0, 60));
assert.match(accueil, /function demarrerVeille\(\)\{\s*clearTimeout\(relance\);\s*if\([^\n]*\|\|masque\(\)\) return;/, "micro fermé sans connexion");
for (const [attribut, attendu] of [["data-sorti", true], ["data-attente", true], ["data-hors", false]]) {
  const c = { fermees: 0, coupes: 0, suiteTactile: true, enParole: true, tParole: 1, clearInterval: () => { c.minuterie = true; }, $: () => ({ classList: { remove: () => {} } }), reco: { abort: () => { c.micro = true; } }, window: { speechSynthesis: 1 }, speechSynthesis: { cancel: () => { c.voix = !c.enParole; } }, arreterVeille: () => { c.coupes++; }, document: { documentElement: { hasAttribute: (k) => k === attribut }, querySelectorAll: (q) => (q === "dialog[open]" ? [{ close: () => { c.fermees++; } }] : []) } };
  runInNewContext(extrait(/ {2}function masque\(\)\{[^\n]*\n {2}function couvrir\(\)\{[^\n]*/, "masque et couvrir") + ";this.m=masque();couvrir();", c); assert.equal(c.m, attendu, attribut); assert.deepEqual([c.fermees, c.coupes], [1, 1]);
  assert.ok(c.micro && c.voix && c.minuterie && !c.suiteTactile, "micro et phrase en cours arrêtés");
}
assert.match(accueil, /appliquer\(\); attendre\(\); verifier\(\);/, "contrôle dès l'ouverture");
assert.match(accueil, /'pf-profil-nom'\)\.textContent=session\(\)\?NOMS\[reel\.profil\]:'Non connecté'/);
assert.match(accueil, /addEventListener\('storage',function\(e\)\{ if\(e\.key===CLE_SESSION\) afficherCompte\(\); \}\)/, "l'accueil suit la connexion des autres onglets");
for (const page of ["sauvegarde.html", "voir-comme.html"]) assert.ok(readFileSync(new URL("../essai/" + page, import.meta.url), "utf8").includes('<script src="compte-connecte.js"></script>'), page);
assert.match(accueil, /if\(ecoute\|\|!Reco\|\|sansMicro\|\|masque\(\)\) return;/); assert.match(accueil, /classList\.remove\('ecoute'\); if\(masque\(\)\) return;/, "rien de ce qui a été entendu n'est repris après la déconnexion");
// réseau coupé à l'ouverture : les fenêtres du Chef attendent la réponse, au lieu de rester « Pas en service »
const demande = extraitDe(readFileSync(new URL("../../session-lot-b.js", import.meta.url), "utf8"));
function extraitDe(source) { const m = /const serveurLotB[\s\S]*?(?=\r?\n\/\/ Deux écritures)/.exec(source); assert.ok(m); return m[0]; }
function terrain(reponses) {
  const t = { appels: 0, attente: false, ecoutes: new Set(), session: { jeton: "c", expire: Date.now() + 1e6 } };
  const window = { addEventListener: (nom, f) => (nom === "storage" ? (t.stockage = f) : t.ecoutes.add(f)), removeEventListener: (_, f) => t.ecoutes.delete(f) };
  runInNewContext("let panneauxOuverts=false;const pageEssai=()=>true;" + demande + ";this.ouverts=()=>panneauxOuverts", t.c = { window, AbortController, Event: class { constructor(nom) { this.nom = nom; } }, document: { dispatchEvent: (e) => { t.avis = (t.avis ?? 0) + (e.nom === "sigma-lot-b-connexion"); }, documentElement: { setAttribute: () => { t.attente = true; }, removeAttribute: () => { t.attente = false; } } }, localStorage: { getItem: () => JSON.stringify(t.session) }, setTimeout: (f, d) => { if (d === 45000) t.couper = f; else { t.relance = f; t.delai = d; } }, clearTimeout() {}, Promise, Date, JSON,
    fetch: async (_, o) => { t.appels++; const r = reponses.shift(); if (r === "muet") return new Promise((_, ko) => o.signal.addEventListener("abort", () => ko(new Error("délai")))); if (!r) throw new TypeError("Failed to fetch"); return { ok: r[0] < 300, status: r[0], json: async () => r[1] }; } });
  t.demander = () => window.sigmaLotBWorker(); t.fini = async () => { for (let i = 0; i < 20; i++) await null; };
  return t;
}
const config = [200, { lot_b: true, test: true }], profilChef = [200, { profil: "chef", email: "chef@example.invalid" }];
let t = terrain([null, [502], config, null, config, profilChef]), recu = [];
for (let i = 0; i < 2; i++) void t.demander().then((p) => recu.push(p?.profil)); await t.fini();
assert.deepEqual([t.appels, t.attente, recu.length, t.delai], [1, true, 0, 8000], "coupé : on attend, une seule demande pour tous");
t.relance(); await t.fini(); [...t.ecoutes][0](); await t.fini(); assert.equal(recu.length, 0); t.relance(); await t.fini();
assert.deepEqual([recu, t.attente, t.ecoutes.size, t.c.ouverts()], [["chef", "chef"], false, 0, true], "réseau revenu : les boutons s'ouvrent sans recharger la page");
t = terrain([config, [401]]); assert.equal(await t.demander(), null); assert.equal(t.appels, 2, "refus du serveur : pas de nouvel essai");
t = terrain([[200, {}]]); assert.equal(await t.demander(), null); assert.equal(t.appels, 1, "modules non ouverts : pas de nouvel essai");
t = terrain([null]); let ancien = "attend"; void t.demander().then((p) => { ancien = p; }); await t.fini(); t.session = { ...t.session, jeton: "autre" }; t.relance(); await t.fini(); assert.deepEqual([ancien, t.appels], [null, 1], "autre compte connecté : l'ancienne demande s'arrête");
t = terrain([config, [401]]); assert.deepEqual(await Promise.all([t.demander(), t.demander(), t.demander()]), [null, null, null], "refus reçu par plusieurs fenêtres à la fois : aucune erreur"); assert.equal(t.appels, 2);
// serveur muet : la demande est abandonnée, puis refaite
t = terrain(["muet", config, profilChef]); recu = []; void t.demander().then((p) => recu.push(p?.profil)); await t.fini(); assert.ok(!t.attente);
t.couper(); await t.fini(); assert.ok(t.attente, "serveur muet : « En attente du réseau »"); t.relance(); await t.fini(); assert.deepEqual([recu, t.appels], [["chef"], 3]);
// reconnexion pendant l'attente : nouvelle demande avec la nouvelle connexion, et l'indication reste tant que le réseau manque
t = terrain([null, null, config, profilChef]); recu = []; void t.demander().then((p) => recu.push(p)); await t.fini(); const premiere = t.relance; t.session = { ...t.session, jeton: "neuf" };
void t.demander().then((p) => recu.push(p?.jeton)); await t.fini(); const seconde = t.relance; premiere(); await t.fini(); assert.deepEqual([recu, t.attente], [[null], true], "l'ancienne demande ne retire pas l'indication de la nouvelle");
seconde(); await t.fini(); assert.deepEqual([recu, t.attente], [[null, "neuf"], false]);
// l'ancienne demande aboutit après la reconnexion : une seule des deux réponses ouvre les fenêtres
t = terrain([config, config, profilChef, profilChef]); recu = []; void t.demander().then((p) => recu.push(p?.jeton)); t.session = { ...t.session, jeton: "neuf" };
void t.demander().then((p) => recu.push(p?.jeton)); await t.fini(); await t.fini(); assert.deepEqual(recu.filter(Boolean), ["neuf"], "pas de fenêtre en double"); await t.demander(); assert.equal(t.appels, 4, "la réponse de la nouvelle connexion est gardée");
// alertes du Conducteur : aucune perdue, aucune répétée entre la bande et la carte
for (const [bloquants, autres] of [[0, 0], [0, 4], [1, 0], [1, 5], [2, 1], [3, 0], [6, 4]]) {
  const e = {}, al = [...Array(bloquants).keys()].map((i) => ({ id: "b" + i, niveau: "bloquant", chantier: "C", texte: "t" })).concat([...Array(autres).keys()].map((i) => ({ id: "s" + i, niveau: "attention", chantier: "C", texte: "t" })));
  const c = { nd: "", al, $: (id) => (e[id] ??= { previousSibling: {} }), NIVEAUX: { bloquant: ["", ""], attention: ["", ""] }, vide: (t) => t, esc: String, alertePlanning: () => [], alerteDates: String, alPoser: (z, h) => { z.html = h; } };
  runInNewContext(extrait(/var bq=nd\?\[\][\s\S]*?autres points bloquants'\)\+'<\/button>':''\)\);/, "alertes du Conducteur"), c);
  const ids = (z) => [...z.html.matchAll(/data-alerte="(\w+)"/g)].map((m) => m[1]), bande = ids(e["cd-bloq"]), carte = ids(e.al), n = Math.min(bloquants, 2);
  assert.equal(e["cd-bloq"].hidden, !bloquants); assert.deepEqual(bande, ["b0", "b1"].slice(0, n)); assert.ok(!carte.some((i) => bande.includes(i)), "aucune répétée"); assert.equal(carte.length, Math.min(3, al.length - n));
  assert.equal(e["al-nb"].textContent, al.length - n ? "(" + (al.length - n) + ")" : "", "le total compte celles qui ne tiennent pas"); assert.equal(e["al-nb"].previousSibling.data, n ? "Autres alertes " : "Alertes chantier ");
}
// l'ancienne demande échoue après la nouvelle réponse : elle ne remet pas l'indication
t = terrain(["muet", config, profilChef]); void t.demander(); await t.fini(); const abandon = t.couper; t.session = { ...t.session, jeton: "neuf" }; await t.demander(); abandon(); await t.fini(); assert.ok(!t.attente, "aucune attente affichée une fois connecté");
t = terrain([null, config, profilChef]); void t.demander(); await t.fini(); const autreOnglet = (v) => t.stockage({ key: CLE, newValue: v });
for (const v of ['"sortie"', null, "", "{", JSON.stringify({ jeton: "x", expire: 1 })]) autreOnglet(v); t.stockage({ key: "autre", newValue: JSON.stringify(t.session) }); assert.equal(t.avis, undefined);
autreOnglet(JSON.stringify(t.session)); assert.equal(t.avis, 1, "même compte reconnecté dans un autre onglet : les fenêtres du Chef repartent");
t.relance(); await t.fini(); autreOnglet(JSON.stringify(t.session)); assert.equal(t.avis, 1, "fenêtres déjà ouvertes : rien ne bouge, la saisie reste");
// coupure visible sur les accueils Chef et Secrétaire
{ const e = { hidden: null }, poses = {}; const c = { navigator: { onLine: false }, $: () => e, document: { documentElement: { toggleAttribute: (k, v) => { poses[k] = v; } } } };
  runInNewContext(extrait(/function reseau\(\)\{.*\}/, "reseau") + ";reseau()", c); assert.deepEqual([e.hidden, poses["data-coupe"]], [false, true]); c.navigator.onLine = true; c.reseau(); assert.deepEqual([e.hidden, poses["data-coupe"]], [true, false]); }
{ const ecoutes = {}, etats = [], c = { navigator: { onLine: true }, $: () => ({}), window: { addEventListener: (n, f) => { ecoutes[n] = f; } }, document: { documentElement: { toggleAttribute: (_, v) => etats.push(v) } } };
  runInNewContext(extrait(/function reseau\(\)\{.*\}\r?\n.*reseau\(\);/, "écoute du réseau"), c); c.navigator.onLine = false; ecoutes.offline(); c.navigator.onLine = true; ecoutes.online(); assert.deepEqual(etats, [false, true, false], "la coupure et le retour sont suivis"); }
{ const pastille = (onLine) => { const c = { navigator: { onLine }, chefSync: "ok", etatDonnees: "", esc: String, ci: () => "", CI: {} }; runInNewContext(extrait(/function chefSyncHtml\(\)\{[\s\S]*?\r?\n {4}\}/, "état du réseau du Chef") + ";this.h=chefSyncHtml()", c); return c.h; };
  assert.match(pastille(false), /c-coupe"[^>]*><span>Hors connexion</); assert.match(pastille(true), /class="c-masque-tel">Synchronisé</); }
assert.match(accueil, /window\.addEventListener\('offline',function\(\)\{ if\(chefActif\(\)\) chefDessiner\(\); \}\)/); assert.match(accueil, /<span class="droite"><span class="a-pastille a-coupe" role="status"[^>]*>Hors connexion<\/span>/);
for (const regle of ["html:not([data-coupe]) #adm .a-coupe,html[data-coupe] #adm .a-coupe+.a-pastille{display:none}", 'data-etat="Pas en service"]::after{content:"En attente du réseau"!important}', "(e[0]==='nuage'?'':' class=\"c-masque-tel\"')"]) assert.ok(accueil.includes(regle), regle);
console.log("Compte connecté : changement, déconnexion, expiration et envois vérifiés");
