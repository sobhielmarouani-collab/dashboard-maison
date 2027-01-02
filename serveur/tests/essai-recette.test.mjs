// Test de non-régression du serveur SIGMA. Données entièrement fictives. Lancement : npm test (dans serveur/).
// Outils de recette de SIGMA TEST : seconde base, état, export, et migration d'une base au format de la production.
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { createHash, createHmac } from "node:crypto";
import { baseMemoire } from "./base-memoire.mjs";
const R = new URL("../src/", import.meta.url).href;
const { Coffre, nomBase, routeRecette, MASQUES, CleEtatAbsente, BaseEssaiInconnue } = await import(R + "essai-recette.js");
const { Coffre: CoffreProduction } = await import(new URL("./ancien/coffre-production.js", import.meta.url).href);
const serveur = (await import(R + "index.js")).default;
const CLE = "k".repeat(40); // clé fictive des empreintes
const ESSAI = { MODE_TEST: "1", BASE_ESSAI: "principal", CLE_ETAT_ESSAI: CLE };

// --- choix de la base : « principal » partout, sauf la seule base de recette, et seulement dans l'essai
assert.equal(nomBase({}), "principal"); assert.equal(nomBase({ BASE_ESSAI: "recette-a4" }), "principal", "ignoré en production");
assert.equal(nomBase({ MODE_TEST: "1", BASE_ESSAI: "recette-a4" }), "recette-a4");
// trois bases de recette admises, nommées une à une ; rien d'approchant ne passe, et jamais de repli sur la base d'origine
assert.deepEqual((await import(R + "essai-recette.js")).BASES_ESSAI, ["recette-a4", "recette-a5", "recette-validation", "recette-lot-b"]);
assert.equal(nomBase({ MODE_TEST: "1", BASE_ESSAI: "recette-a5" }), "recette-a5"); assert.equal(nomBase({ BASE_ESSAI: "recette-a5" }), "principal", "hors de SIGMA TEST : réglage ignoré");
for (const v of ["recette-a", "recette-a50", "recette-a5 ", "RECETTE-A5", "recette_a5", "recette-a4,recette-a5", ["recette-a5"], { 0: "recette-a5" }]) assert.throws(() => nomBase({ MODE_TEST: "1", BASE_ESSAI: v }), (await import(R + "essai-recette.js")).BaseEssaiInconnue, `valeur ${JSON.stringify(v)}`);
// aucun repli : dans SIGMA TEST, un réglage absent ou vide n'ouvre rien ; « principal » s'écrit en toutes lettres
for (const v of ["", undefined, null]) assert.throws(() => nomBase({ MODE_TEST: "1", BASE_ESSAI: v }), (e) => e instanceof BaseEssaiInconnue && /absent/.test(e.message), `réglage ${JSON.stringify(v)}`);
assert.throws(() => nomBase({ MODE_TEST: "1" }), BaseEssaiInconnue, "ligne oubliée : arrêt, pas la base d'origine");
assert.equal(nomBase({ MODE_TEST: "1", BASE_ESSAI: "principal" }), "principal");
// toute autre valeur est une erreur : jamais de repli silencieux sur la base d'origine (défaut P11)
for (const v of ["recette-a6", "Recette-A4", " recette-a4", "recette-a4 ", " ", "Principal", " principal", "principal2", 0, false, true, 1, ["recette-a4"], {}]) assert.throws(() => nomBase({ MODE_TEST: "1", BASE_ESSAI: v }), BaseEssaiInconnue, `valeur refusée : ${JSON.stringify(v)}`);
for (const v of ["recette-a6", "principal", 0, ["recette-a4"]]) assert.equal(nomBase({ BASE_ESSAI: v }), "principal", "hors essai, le réglage reste ignoré quelle que soit sa valeur");

// --- une base au format de la production (le fichier coffre.js de la version en ligne), remplie par son propre code
const m = baseMemoire();
const ancien = new CoffreProduction(m.ctx, {});
ancien.ecrireCompte("chef.essai@example.com", "[ESSAI] Chef", "chef", 1, JSON.stringify({ _chantiers: ["essaiaaa0001"] }));
ancien.ecrirePartage("chantiers", JSON.stringify([{ id: "essaiaaa0001", nom: "[ESSAI] Résidence A" }]), "patron@example.com");
ancien.creerTache("[ESSAI] Commander le béton", "patron@example.com", "chef.essai@example.com", "haute", "2026-12-10");
ancien.creerTache("[ESSAI] Relancer le sous-traitant", "patron@example.com", "patron@example.com", "normale", "");
ancien.noter("patron@example.com", "Compte créé", "essai"); ancien.creerAvis("chef.essai@example.com", "[ESSAI] Nouvelle tâche");
ancien.creerSession("EMPREINTE-DE-SESSION-A-NE-JAMAIS-EXPORTER", "patron@example.com", Date.now() + 1e6);
ancien.enregistrerAgenda("patron@example.com", "JETON-GOOGLE-CHIFFRE-A-NE-JAMAIS-EXPORTER", "x");
const outil = (env = ESSAI) => ({ sql: m.sql, ctx: m.ctx, env });
const lire = (complet, env) => Coffre.prototype.essaiLire.call(outil(env), complet, "recette-a4");
// le jeu « ancien » : seulement en essai, seulement dans la base de recette, une seule fois
assert.throws(() => Coffre.prototype.essaiJeuAncien.call(outil({}), "recette-a4"), /Réservé/);
assert.throws(() => Coffre.prototype.essaiJeuAncien.call(outil(), "principal"), /Réservé/, "jamais dans la base de test d'origine");
Coffre.prototype.essaiJeuAncien.call(outil(), "recette-a4");
assert.throws(() => Coffre.prototype.essaiJeuAncien.call(outil(), "recette-a4"), /Déjà chargé/);
await assert.rejects(lire(false, {}), /Réservé/, "aucun état hors de SIGMA TEST");

// --- état E1 : aucune écriture, aucun contenu, aucune adresse
const avant = m.ecritures();
const E1 = await lire(false);
assert.equal(m.ecritures(), avant, "lire l'état n'écrit rien");
const texteE1 = JSON.stringify(E1);
for (const interdit of ["patron@example.com", "example.com", "Commander", "EMPREINTE-DE-SESSION", "JETON-GOOGLE", "\"donnees\":"]) assert.ok(!texteE1.includes(interdit), `l'état ne contient pas « ${interdit} »`);
assert.equal(E1.tables.length, 20, "les vingt tables de la production"); assert.deepEqual(E1.base, { nom: "recette-a4", identifiant: "identifiant-de-test" });
assert.deepEqual(Object.values(E1.controles), [0, 0, 0, 0, 0], "base d'origine cohérente");
const t1 = Object.fromEntries(E1.tables.map((t) => [t.nom, t]));
assert.deepEqual([t1.taches.lignes, t1.comptes.lignes, t1.an_factures.lignes, t1.an_fichiers.lignes, t1.sessions.lignes], [2, 2, 1, 2, 1]);

// --- la migration : le code actuel démarre sur cette base (A4)
const actuel = new Coffre(m.ctx, ESSAI);
const E2 = await actuel.essaiLire(false, "recette-a4");
const t2 = Object.fromEntries(E2.tables.map((t) => [t.nom, t]));
assert.deepEqual(E2.tables.map((t) => t.nom).filter((n) => !t1[n]).sort(), ["adm_historique", "adm_pieces", "agenda_commun", "alertes", "alertes_historique", "appels_offres", "envois", "facturation", "lignes_supprimees", "personnel", "prorata", "prorata_historique"], "douze tables nouvelles, pas une de plus");
for (const n of ["adm_historique", "adm_pieces", "alertes", "alertes_historique", "envois", "lignes_supprimees"]) assert.equal(t2[n].lignes, 0, `${n} naît vide`);
const ajoutees = [];
for (const t of E1.tables) {
  assert.ok(t2[t.nom], `table conservée : ${t.nom}`); assert.equal(t2[t.nom].lignes, t.lignes, `aucune ligne perdue ni ajoutée : ${t.nom}`);
  const c2 = Object.fromEntries(t2[t.nom].colonnes.map((c) => [c.nom, c]));
  for (const c of t.colonnes) assert.equal(c2[c.nom]?.empreinte, c.empreinte, `contenu intact : ${t.nom}.${c.nom}`);
  for (const c of t2[t.nom].colonnes) if (!t.colonnes.some((x) => x.nom === c.nom)) { ajoutees.push(`${t.nom}.${c.nom}`); assert.ok(c.obligatoire && c.defaut !== null, `colonne ajoutée avec une valeur par défaut : ${c.nom}`); }
}
assert.deepEqual(ajoutees.sort(), ["an_factures.suivi", "taches.a_valider", "taches.genre", "taches.renvoi", "taches.valide_par"], "colonnes ajoutées aux tables existantes (dont les trois du circuit de validation du lot A), toutes avec une valeur par défaut");
assert.ok(t2.adm_pieces.colonnes.some((c) => c.nom === "retenue"));
assert.deepEqual(E2.numerotation.filter((n) => E1.numerotation.some((x) => x.table === n.table)), E1.numerotation, "numérotation inchangée");
assert.deepEqual(Object.values(E2.controles), [0, 0, 0, 0, 0]);
// les données anciennes se lisent avec le code actuel, à leur valeur par défaut
assert.deepEqual(actuel.listerTaches("chef.essai@example.com").map((t) => [t.texte, t.genre]), [["[ESSAI] Commander le béton", "tache"]]);
assert.equal(actuel.anLireFacture("essaifac0001").suivi, "{}"); assert.equal(actuel.anLireFichier("essaihash0001"), "RklDSElFUiBGSUNUSUYgREUgUkVDRVRURQ==", "le fichier de la facture se reconstitue");
assert.equal(actuel.lireCompte("conducteur.essai@example.com").droits, "{}", "la fiche du conducteur n'est pas réécrite : « à confirmer » est calculé à la lecture");

// --- republier deux fois la même version (A6) : rien ne change, rien ne se dédouble
for (const passage of [1, 2]) {
  const E = await new Coffre(m.ctx, ESSAI).essaiLire(false, "recette-a4");
  assert.equal(E.structure, E2.structure, `structure identique, passage ${passage}`);
  assert.deepEqual(E.tables.map((t) => [t.nom, t.lignes, t.empreinte, t.doublons]), E2.tables.map((t) => [t.nom, t.lignes, t.empreinte, t.doublons]), `contenu identique, passage ${passage}`);
}
assert.ok(E2.tables.every((t) => !t.doublons), "aucun contenu en double");

// --- export : complet, mais sans clé de session, ni jeton, ni secret
const X = await actuel.essaiLire(true, "recette-a4"), texteX = JSON.stringify(X);
for (const interdit of ["EMPREINTE-DE-SESSION", "JETON-GOOGLE"]) assert.ok(!texteX.includes(interdit), `l'export ne contient pas « ${interdit} »`);
const tx = Object.fromEntries(X.tables.map((t) => [t.nom, t]));
assert.deepEqual([tx.sessions.lignes, tx.sessions.donnees.length, tx.sessions.masque], [1, 0, "lignes non exportées"], "sessions : comptées, jamais exportées");
assert.equal(tx.agenda_google.donnees.length, 1); assert.ok(tx.agenda_google.donnees[0].includes(null) && tx.agenda_google.donnees[0].includes("patron@example.com"));
assert.deepEqual(Object.keys(MASQUES).sort(), ["agenda_google", "demandes", "propositions", "sessions"]);
assert.equal(tx.taches.donnees.length, 2); assert.ok(texteX.includes("Commander le béton")); assert.ok(tx.taches.sql.startsWith("CREATE TABLE"));
// l'export porte des empreintes simples, recalculables à partir de son contenu ; l'état porte des empreintes salées
assert.deepEqual([X.empreintes, E2.empreintes], ["simples", "HMAC-SHA-256, clé propre à SIGMA TEST"]);
const simple = (v) => createHash("sha256").update(JSON.stringify(v)).digest("hex");
for (const t of X.tables) assert.equal(t.empreinte, simple(t.donnees), `export vérifiable, et rien de ce qui est masqué n'y laisse d'empreinte : ${t.nom}`);
assert.equal(tx.sessions.empreinte, simple([]), "sessions : aucune empreinte de leur contenu dans l'export");
assert.ok(tx.sessions.colonnes.every((c) => c.empreinte === simple([])), "… ni de leurs colonnes"); assert.equal(tx.agenda_google.colonnes.find((c) => c.nom === "chiffre").empreinte, simple([null]), "colonne masquée : aucune empreinte de son contenu");
// une empreinte simple d'une colonne à une seule valeur confirmerait une adresse devinée : l'état n'en contient aucune
const devinables = [["patron@example.com"], [["EMPREINTE-DE-SESSION-A-NE-JAMAIS-EXPORTER", "patron@example.com"]], [], "[]"].map(simple).concat(X.tables.map((t) => t.empreinte), X.tables.flatMap((t) => t.colonnes.map((c) => c.empreinte)));
const duEtat = new Set(E2.tables.flatMap((t) => [t.empreinte, ...t.colonnes.map((c) => c.empreinte)]));
assert.ok(devinables.every((h) => !duEtat.has(h)), "aucune empreinte de l'état n'est une empreinte simple");
// la clé est un secret propre à SIGMA TEST : autre clé, autres empreintes ; même clé, mêmes empreintes d'une version à l'autre
const avecCle = async (plus) => (await Coffre.prototype.essaiLire.call({ sql: m.sql, ctx: m.ctx, env: { MODE_TEST: "1", ...plus } }, false, "recette-a4")).tables.find((t) => t.nom === "comptes").empreinte;
const A = { CLE_ETAT_ESSAI: "a".repeat(40) }, B = { CLE_ETAT_ESSAI: "b".repeat(40) };
assert.notEqual(await avecCle(A), await avecCle(B)); assert.equal(await avecCle(A), await avecCle(A)); assert.equal(await avecCle({ CLE_ETAT_ESSAI: CLE }), t2.comptes.empreinte);
// … indépendante des autres secrets : les changer ne change rien
assert.equal(await avecCle({ ...A, ANTHROPIC_API_KEY: "x", GOOGLE_CLIENT_ID: "y", ADRESSES_AUTORISEES: "z" }), await avecCle(A));
// c'est bien un HMAC-SHA-256 de la liste des lignes, avec cette clé
assert.equal(await avecCle(A), createHmac("sha256", "a".repeat(40)).update(JSON.stringify(X.tables.find((t) => t.nom === "comptes").donnees)).digest("hex"));
// sans clé, ou avec une clé trop courte : aucun état (jamais d'empreinte simple par défaut) ; l'export, lui, n'en dépend pas
const autres = { ANTHROPIC_API_KEY: "a".repeat(60), GOOGLE_CLIENT_ID: "g".repeat(60), GOOGLE_CLIENT_SECRET: "s".repeat(60), ADRESSES_AUTORISEES: "d".repeat(60), PROGBAT_JETON: "p".repeat(60), GOOGLE_TTS_CLE: "t".repeat(60), ORIGINES_AUTORISEES: "o".repeat(60), BASE_ESSAI: "recette-a4" };
for (const plus of [{}, { CLE_ETAT_ESSAI: "" }, { CLE_ETAT_ESSAI: "courte" }, { CLE_ETAT_ESSAI: "c".repeat(31) }, autres, ...Object.entries(autres).map(([k, v]) => ({ [k]: v }))]) await assert.rejects(avecCle(plus), CleEtatAbsente, "aucun autre secret ne remplace la clé");
assert.match(E2.outils, /^\d+$/, "l'état dit la version des outils qui a répondu"); assert.equal(X.outils, E2.outils, "… l'export aussi");
// une clé trop courte n'est jamais complétée par un autre secret
await assert.rejects(avecCle({ ...autres, CLE_ETAT_ESSAI: "c".repeat(20) }), CleEtatAbsente);
assert.equal((await Coffre.prototype.essaiLire.call({ sql: m.sql, ctx: m.ctx, env: { MODE_TEST: "1" } }, true, "recette-a4")).nature, "export");
// une clé faite d'espaces est refusée
await assert.rejects(avecCle({ CLE_ETAT_ESSAI: " ".repeat(40) }), CleEtatAbsente);
// la clé n'apparaît ni dans l'état ni dans l'export
assert.ok(!JSON.stringify(E2).includes(CLE) && !texteX.includes(CLE) && !texteE1.includes(CLE));

// --- par la vraie porte d'entrée du serveur
const noms = [];
const faux = (profil) => new Proxy({ lireSession: async () => (profil ? "x@example.com" : null), lireCompte: async () => (profil && profil !== "direction" ? { email: "x@example.com", nom: "X", profil, actif: 1, droits: JSON.stringify({ administration: true }) } : null), essaiLire: async (c, n) => ({ nature: c ? "export" : "etat", base: { nom: n } }) }, { get: (o, cle) => o[cle] || (async () => null) });
const env = (profil, plus = {}) => ({ ORIGINES_AUTORISEES: "https://sigma-test.example", ADRESSES_AUTORISEES: profil === "direction" ? "x@example.com" : "autre@example.com", GOOGLE_CLIENT_ID: "id", COFFRE: { idFromName: (n) => (noms.push(n), n), get: () => faux(profil) }, ...plus });
const appel = async (chemin, e, methode = "GET") => { const r = await serveur.fetch(new Request("https://sigma-test.example" + chemin, { method: methode, headers: { Origin: "https://sigma-test.example", Authorization: "Bearer " + "a".repeat(40), "Content-Type": "application/json" }, body: methode === "POST" ? "{}" : undefined }), e, { waitUntil() {} }); return [r.status, await r.json().catch(() => ({}))]; };
// hors de SIGMA TEST : « Introuvable », pour tout le monde, Direction comprise, même avec le réglage de base présent
for (const profil of [null, "chef", "secretaire", "direction"]) for (const chemin of ["/essai/etat", "/essai/export", "/essai/jeu-ancien", "/essai"]) {
  const [s] = await appel(chemin, env(profil, { BASE_ESSAI: "recette-a4" }), chemin === "/essai/etat" || chemin === "/essai/export" ? "GET" : "POST");
  assert.equal(s, 404, `production, ${profil || "sans session"}, ${chemin}`);
}
assert.ok(noms.every((n) => n === "principal"), "en production, la base est toujours « principal »");
// dans SIGMA TEST : connexion exigée, Direction seulement, lecture seulement
assert.equal((await appel("/essai/etat", env(null, ESSAI)))[0], 401);
for (const profil of ["chef", "secretaire", "conducteur"]) for (const chemin of ["/essai/etat", "/essai/export"]) assert.equal((await appel(chemin, env(profil, ESSAI)))[0], 403, `${profil} ${chemin}`);
assert.equal((await appel("/essai/export", env("direction", ESSAI), "POST"))[0], 405);
noms.length = 0;
let [s, j] = await appel("/essai/etat", env("direction", ESSAI)); assert.deepEqual([s, j.nature, j.base.nom], [200, "etat", "principal"]);
[s, j] = await appel("/essai/export", env("direction", { ...ESSAI, BASE_ESSAI: "recette-a4" })); assert.deepEqual([s, j.nature, j.base.nom], [200, "export", "recette-a4"]);
assert.deepEqual([...new Set(noms)], ["principal", "recette-a4"]);
assert.equal((await appel("/essai/jeu-ancien", env("direction", ESSAI), "POST"))[0], 409, "jamais dans la base de test d'origine");
[s, j] = await appel("/essai/etat", env("direction", { MODE_TEST: "1", BASE_ESSAI: "principal" })); assert.equal(s, 409); assert.match(j.erreur, /CLE_ETAT_ESSAI/, "clé absente : message clair");
[s, j] = await appel("/essai/export", env("direction", { MODE_TEST: "1", BASE_ESSAI: "principal" })); assert.equal(s, 200, "l'export ne dépend pas de la clé");
// une clé trop courte n'est jamais recopiée dans la réponse ; rien de la clé ne part dans les journaux
const ecrits = [], voies = ["log", "error", "warn", "info", "debug"], vraies = Object.fromEntries(voies.map((v) => [v, console[v]]));
for (const v of voies) console[v] = (...a) => ecrits.push(a.map((x) => String(x?.stack || x)).join(" "));
const COURTE = "cle-courte-QZ7";
[s, j] = await appel("/essai/etat", env("direction", { MODE_TEST: "1", BASE_ESSAI: "principal", CLE_ETAT_ESSAI: COURTE })); assert.equal(s, 409); assert.ok(!JSON.stringify(j).includes(COURTE), "la réponse ne répète pas la clé");
await appel("/essai/etat", env("direction", ESSAI)); await appel("/essai/export", env("direction", ESSAI));
await Coffre.prototype.essaiLire.call({ sql: m.sql, ctx: m.ctx, env: ESSAI }, false, "recette-a4"); await Coffre.prototype.essaiLire.call({ sql: m.sql, ctx: m.ctx, env: { MODE_TEST: "1", CLE_ETAT_ESSAI: COURTE } }, false, "recette-a4").catch((e) => console.error("Recette :", e));
for (const v of voies) console[v] = vraies[v];
assert.ok(ecrits.length >= 2 && ecrits.every((l) => !l.includes(CLE) && !l.includes(COURTE)), "aucune clé dans les journaux");
// --- routage des pages : dans SIGMA TEST la racine mène à la page d'accueil, et les adresses de données ne sont jamais des pages
const racine = async (e) => { const r = await serveur.fetch(new Request("https://sigma-test.example/", { headers: { "Sec-Fetch-Site": "none" } }), e, { waitUntil() {} }); return [r.status, r.headers.get("Location")]; };
assert.deepEqual(await racine(env(null, ESSAI)), [302, "/index.html"]); assert.deepEqual(await racine(env(null)), [404, null], "en production, rien ne change");
// la redirection ne suit jamais une adresse fournie par l'appelant
for (const q of ["?vers=https://exemple.invalid", "?url=//exemple.invalid", "?next=/essai/export"]) { const r = await serveur.fetch(new Request("https://sigma-test.example/" + q), env(null, ESSAI), { waitUntil() {} }); assert.deepEqual([r.status, r.headers.get("Location")], [302, "/index.html"], q); }
assert.deepEqual((await routeRecette({}, {}, "/essai/export")), [{ erreur: "Introuvable." }, 404]);

const preparer = readFileSync(new URL("../essai/preparer.mjs", import.meta.url), "utf8");
const pagesServies = [...new Set([...preparer.matchAll(/"([a-z-]+\.html)"/g)].map((x) => x[1]))];
// --- configuration : même Worker, même déclaration de base dans toutes les versions ; rien de l'essai dans le fichier de production
const lireConf = (f) => JSON.parse(readFileSync(new URL("../" + f, import.meta.url), "utf8").replace(/^\s*\/\/.*$/gm, ""));
const t = lireConf("wrangler.test.jsonc"), p = lireConf("wrangler.jsonc");
assert.equal(t.assets.html_handling, "none", "une page ne répond qu'à son adresse exacte : sinon suivi.html prend l'adresse /suivi, celle des données");
assert.equal(p.assets, undefined, "la production ne sert aucune page");
// les pages qui portent le nom d'une adresse de données : c'est pour elles que le réglage ci-dessus est obligatoire
const routesServeur = [...readFileSync(new URL("../src/index.js", import.meta.url), "utf8").split("const ROUTES = {")[1].split("};")[0].matchAll(/"(\/[a-z\/-]*)":/g)].map((x) => x[1]);
assert.ok(routesServeur.includes("/suivi") && routesServeur.includes("/assistant") && routesServeur.length > 30);
assert.deepEqual(pagesServies.map((f) => "/" + f.replace(/\.html$/, "")).filter((a) => routesServeur.includes(a)).sort(), ["/analytique", "/facturation", "/personnel", "/prorata", "/sauvegarde", "/suivi"], "toute nouvelle page homonyme d'une adresse de données doit être examinée");
assert.equal(t.keep_vars, undefined, "le fichier reste la seule source des variables : un réglage retiré (BASE_ESSAI) doit vraiment disparaître");
assert.deepEqual(t.secrets, { required: ["GOOGLE_CLIENT_ID", "ADRESSES_AUTORISEES", "CLE_ETAT_ESSAI"] }, "la publication exige uniquement les trois secrets de recette");
assert.ok(!Object.hasOwn(t.vars, "ANTHROPIC_API_KEY"), "aucune valeur IA par défaut dans la configuration");
assert.ok(!JSON.stringify(t.secrets).includes("PROGBAT") && !JSON.stringify(t.secrets).includes("CLIENT_SECRET"), "jamais les secrets de production");
assert.equal(t.define.__SIGMA_BASE_ESSAI__, JSON.stringify(t.vars.BASE_ESSAI));
assert.equal(t.name, "sigma-test"); assert.deepEqual(t.migrations, [{ tag: "v1", new_sqlite_classes: ["Coffre"] }], "déclaration de la base : ne jamais la changer");
assert.deepEqual(t.durable_objects.bindings, [{ name: "COFFRE", class_name: "Coffre" }]);
assert.ok(["principal", "recette-a4", "recette-a5", "recette-validation", "recette-lot-b"].includes(t.vars.BASE_ESSAI), "la configuration de SIGMA TEST nomme toujours sa base : une ligne oubliée ferait échouer ce test, puis arrêterait le service"); assert.equal(p.vars.BASE_ESSAI, undefined); assert.equal(p.vars.MODE_TEST, undefined);
assert.equal(readFileSync(new URL("../src/coffre.js", import.meta.url), "utf8").includes("essai"), false, "coffre.js ne contient rien de l'essai");
// --- les détecteurs détectent : chaque contrôle d'intégrité, le compteur de doublons, l'ordre des lignes
const { remplirEssai } = await import(R + "essai.js");
const neuve = () => { const b = baseMemoire(); return [b, new Coffre(b.ctx, ESSAI)]; };
{
  const [b, c] = neuve(); const zero = await c.essaiLire(false, "principal");
  assert.deepEqual(zero.controles, { factures_sans_fichier: 0, fichiers_sans_facture: 0, fichiers_incomplets: 0, factures_meme_fichier: 0, comptes_profil_inconnu: 0 }); assert.deepEqual(zero.reperes, { historique_de_pieces_absentes: 0 });
  const facture = (id, hash) => b.sql.exec("INSERT INTO an_factures (id, hash, fichier, cree, maj) VALUES (?, ?, 'x.pdf', 1, 1)", id, hash);
  facture("f1", "h-sans-fichier");                                                        // une facture sans fichier
  b.sql.exec("INSERT INTO an_fichiers (hash, n, donnee) VALUES ('h-orphelin', 0, 'x')");   // un fichier sans facture
  facture("f2", "h-troue"); b.sql.exec("INSERT INTO an_fichiers (hash, n, donnee) VALUES ('h-troue', 1, 'x')"); // un fichier dont le premier morceau manque
  facture("f3", "h-double"); facture("f4", "h-double"); b.sql.exec("INSERT INTO an_fichiers (hash, n, donnee) VALUES ('h-double', 0, 'x')"); // deux factures pour un fichier
  c.ecrireCompte("x@example.com", "X", "stagiaire", 1, "{}");                             // un profil qui n'existe pas
  c.suiviNoter("piece-absente", "essaiaaa0001", "x", "Créée", "");                        // l'historique d'une pièce qui n'existe plus
  const e = await c.essaiLire(false, "principal");
  assert.deepEqual(e.controles, { factures_sans_fichier: 1, fichiers_sans_facture: 1, fichiers_incomplets: 1, factures_meme_fichier: 1, comptes_profil_inconnu: 1 }, "chaque contrôle voit son anomalie");
  assert.deepEqual(e.reperes, { historique_de_pieces_absentes: 1 });
  for (let i = 0; i < 3; i++) b.sql.exec("INSERT INTO avis (pour, quand, texte, lu) VALUES ('x@example.com', 5, 'même texte', 0)");
  assert.equal((await c.essaiLire(false, "principal")).tables.find((t) => t.nom === "avis").doublons, 2, "trois fois le même contenu : deux doublons");
}
{
  // la même colonne dans un autre ordre n'a pas la même empreinte : c'est ce qui permet de relier deux tables ligne à ligne
  const col = async (ordre) => { const [b, c] = neuve(); for (const t of ordre) b.sql.exec("INSERT INTO avis (pour, quand, texte, lu) VALUES ('x@example.com', 5, ?, 0)", t); return (await c.essaiLire(false, "principal")).tables.find((t) => t.nom === "avis").colonnes.find((x) => x.nom === "texte").empreinte; };
  assert.notEqual(await col(["a", "b"]), await col(["b", "a"])); assert.equal(await col(["a", "b"]), await col(["a", "b"]));
}
{
  // ce que le chargement fictif écrit, en un appel ; un second appel se voit
  const [b, c] = neuve(); await remplirEssai(ESSAI, c, { email: "patron@example.com" });
  let e = await c.essaiLire(true, "principal"); const de = (n) => e.tables.find((t) => t.nom === n);
  assert.deepEqual(["partage", "taches", "adm_pieces", "adm_historique", "journal"].map((n) => de(n).lignes), [5, 2, 9, 9, 1]);
  assert.equal(e.tables.reduce((n, t) => n + t.lignes, 0), 26, "rien d'autre n'est écrit");
  assert.deepEqual(e.numerotation, [{ table: "adm_historique", dernier: 9 }, { table: "journal", dernier: 1 }, { table: "taches", dernier: 2 }]);
  const col = (n, nom) => { const t = de(n), i = t.colonnes.findIndex((x) => x.nom === nom); return t.donnees.map((l) => l[i]); };
  for (const [n, nom] of [["taches", "texte"], ["adm_pieces", "libelle"]]) assert.ok(col(n, nom).every((v) => v.startsWith("[ESSAI] ")), `${n} : tout est marqué [ESSAI]`);
  assert.ok(JSON.parse(col("partage", "valeur")[col("partage", "cle").indexOf("chantiers")]).every((x) => x.nom.startsWith("[ESSAI] ")), "chantiers marqués [ESSAI]");
  assert.deepEqual(col("adm_historique", "piece"), col("adm_pieces", "id"), "une ligne d'historique par pièce, dans le même ordre");
  assert.equal(de("adm_historique").colonnes.find((x) => x.nom === "piece").empreinte, de("adm_pieces").colonnes.find((x) => x.nom === "id").empreinte, "… ce que montre l'égalité des empreintes de colonnes");
  assert.deepEqual(e.reperes, { historique_de_pieces_absentes: 0 });
  await remplirEssai(ESSAI, c, { email: "patron@example.com" }); e = await c.essaiLire(false, "principal");
  assert.deepEqual(["taches", "adm_historique", "journal"].map((n) => e.tables.find((t) => t.nom === n).lignes), [4, 18, 2], "un second chargement se voit dans les nombres");
}

// --- la page de sauvegarde lit la session comme le dashboard : {jeton, email, expire}, et n'envoie que le jeton
const lirePage = (f) => readFileSync(new URL("../../" + f, import.meta.url), "utf8");
const page = readFileSync(new URL("../essai/sauvegarde.html", import.meta.url), "utf8");
for (const [nom, texte] of [["index.html", lirePage("index.html")], ["analytique.html", lirePage("analytique.html")], ["sauvegarde.html", page]]) {
  assert.match(texte, /'dashboard-maison-session'/, `${nom} : même emplacement de session`);
  assert.match(texte, /s\.jeton&&s\.expire>Date\.now\(\)|s\.jeton==='string'&&s\.jeton&&s\.expire>Date\.now\(\)/, `${nom} : session lue comme un objet, expiration contrôlée`);
  assert.match(texte, /'Bearer '\+s\.jeton/, `${nom} : seul le jeton est envoyé`);
}
assert.ok(!/Bearer '\+jeton\b/.test(page) && !/Authorization:'Bearer '\+localStorage/.test(page), "jamais la valeur brute du rangement");
// --- toute page servie par SIGMA TEST porte le bandeau rouge, fenêtres secondaires comprises
assert.deepEqual(pagesServies.sort(), ["analytique.html", "facturation.html", "index.html", "offres.html", "personnel.html", "prorata.html", "sauvegarde.html", "suivi.html", "voir-comme.html"]);
for (const f of pagesServies) {
  const texte = f === "sauvegarde.html" ? page : f === "voir-comme.html"
    ? readFileSync(new URL("../essai/voir-comme.html", import.meta.url), "utf8") : lirePage(f);
  assert.ok(texte.includes("SIGMA TEST — ENVIRONNEMENT DE DÉVELOPPEMENT"), `${f} : bandeau de l'environnement de test`);
}
// le bandeau des fenêtres secondaires, exécuté pour de bon : présent à l'adresse de test, absent partout ailleurs
for (const f of ["analytique.html", "suivi.html", "prorata.html", "facturation.html", "offres.html", "personnel.html"]) {
  const texte = lirePage(f), debut = texte.indexOf("<script>/* SIGMA TEST seulement : bandeau permanent");
  assert.ok(debut > 0 && debut < texte.indexOf("<script>", debut + 10), `${f} : le bandeau est le premier script de la page`);
  const code = texte.slice(debut + "<script>".length, texte.indexOf("</script>", debut));
  const lancer = (hote) => { const poses = [], doc = { title: "T", body: { appendChild: (e) => poses.push(e) }, documentElement: { setAttribute: (a) => poses.push(a) }, createElement: () => ({ style: {}, setAttribute() {} }) }; new Function("location", "document", code)({ hostname: hote }, doc); return [poses.length, poses.find((e) => e && e.textContent)?.textContent || null, doc.title]; };
  assert.deepEqual(lancer("sigma-test.sobhi-elmarouani.workers.dev"), [2, "SIGMA TEST — ENVIRONNEMENT DE DÉVELOPPEMENT", "SIGMA TEST — T"], `${f} : bandeau à l'adresse de test`);
  for (const hote of ["sobhielmarouani-collab.github.io", "assistant-dashboard-travail.sobhi-elmarouani.workers.dev", "localhost", "pas-sigma-test.example"]) assert.deepEqual(lancer(hote), [0, null, "T"], `${f} : rien à l'adresse ${hote}`);
}
// --- défaut P11 : un réglage de base non reconnu arrête SIGMA TEST, sans ouvrir aucune base, pour toute demande
{
  // … et un réglage absent ou vide aussi : il n'existe aucun repli sur la base d'origine
  for (const mauvaise of ["recette-a6", "Recette-A4", " recette-a4", "Principal", "principal ", "principal2", 0, "", undefined, null]) {
    const e = env("direction", { MODE_TEST: "1", CLE_ETAT_ESSAI: "c".repeat(40), BASE_ESSAI: mauvaise });
    noms.length = 0;
    for (const chemin of ["/config", "/session", "/connexion", "/comptes", "/partage", "/taches", "/briefing", "/assistant", "/essai", "/essai/etat", "/essai/export", "/essai/jeu-ancien", "/alertes", "/adresse-inconnue"]) for (const methode of ["GET", "POST"]) {
      const [st, j] = await appel(chemin, e, methode);
      assert.equal(st, 503, `${JSON.stringify(mauvaise)} ${methode} ${chemin}`);
      assert.match(j.erreur, /BASE_ESSAI est absent ou n'est pas reconnu/);
    }
    const r = await serveur.fetch(new Request("https://sigma-test.example/", { headers: { "Sec-Fetch-Site": "none" } }), e, { waitUntil() {} });
    assert.equal(r.status, 503, "même la racine ne redirige pas");
    assert.deepEqual(noms, [], `${JSON.stringify(mauvaise)} : aucune base ouverte, ni la bonne ni celle d'origine`);
    // traitement programmé : il échoue visiblement, sans base ouverte, sans tâche lancée
    let lance = 0;
    await assert.rejects(Promise.resolve().then(() => serveur.scheduled({}, e, { waitUntil() { lance++; } })), BaseEssaiInconnue);
    assert.deepEqual([lance, noms], [0, []], "traitement programmé : rien n'est lancé, aucune base ouverte");
  }
  // hors de SIGMA TEST, le même réglage est ignoré : la production n'est pas concernée
  noms.length = 0;
  const [st] = await appel("/config", env("direction", { BASE_ESSAI: "recette-a6" }));
  assert.notEqual(st, 503);
  // réglage reconnu : le service répond, et c'est bien la base nommée qui est ouverte, elle seule
  for (const [reglage, attendue] of [["principal", "principal"], ["recette-a4", "recette-a4"], ["recette-a5", "recette-a5"]]) {
    noms.length = 0;
    const [s2, j2] = await appel("/essai/etat", env("direction", { MODE_TEST: "1", CLE_ETAT_ESSAI: "c".repeat(40), BASE_ESSAI: reglage }));
    assert.deepEqual([s2, j2.base.nom], [200, attendue]);
    assert.ok(noms.length && noms.every((n) => n === attendue), `seule la base ${attendue} est ouverte`);
  }
}
// --- chargeur de données fictives : seulement dans SIGMA TEST, seulement dans la base nommée en toutes lettres par la page
{
  const appels = [], ouvertes = [];
  const coffreEcoute = new Proxy({}, { get: (_, k) => (k === "then" ? undefined : async (...a) => { appels.push(k); return k === "lireSession" ? "x@example.com" : null; }) });
  const e = (plus = {}) => ({ ORIGINES_AUTORISEES: "https://sigma-test.example", ADRESSES_AUTORISEES: "x@example.com", GOOGLE_CLIENT_ID: "id", COFFRE: { idFromName: (n) => (ouvertes.push(n), n), get: () => coffreEcoute }, ...ESSAI, ...plus });
  const charger = async (corps, plus) => { appels.length = 0; ouvertes.length = 0; const r = await serveur.fetch(new Request("https://sigma-test.example/essai", { method: "POST", headers: { Origin: "https://sigma-test.example", Authorization: "Bearer " + "a".repeat(40), "Content-Type": "application/json" }, body: typeof corps === "string" ? corps : JSON.stringify(corps) }), e(plus), { waitUntil() {} }); return [r.status, await r.json().catch(() => null)]; };
  const ecritures = () => appels.filter((k) => !/^lire|^lister/.test(k));
  // sans nom de base, avec un autre nom, ou avec un nom mal formé : refus, aucune écriture, sur les deux bases
  for (const plus of [{}, { BASE_ESSAI: "recette-a4" }, { BASE_ESSAI: "recette-a5" }]) {
    const service = plus.BASE_ESSAI || "principal", autre = service === "principal" ? "recette-a5" : service === "recette-a5" ? "recette-a4" : "principal";
    for (const corps of [{}, { base: autre }, { base: "" }, { base: null }, { base: [service] }, { base: service.toUpperCase() }, { base: " " + service }, { base: 1 }, "pas du json", "[]"]) {
      const [st, j] = await charger(corps, plus);
      assert.equal(st, 409, `base ${service}, demande ${JSON.stringify(corps)} : refusée`);
      assert.match(j.erreur, /Rien n'a été écrit/);
      assert.deepEqual(ecritures(), [], `aucune écriture après le refus (${JSON.stringify(corps)})`);
    }
    // la base en service, nommée exactement : le chargement se fait, dans cette base et dans aucune autre, et la réponse la nomme
    const [st, j] = await charger({ base: service }, plus);
    assert.equal(st, 200, JSON.stringify(j)); assert.equal(j.base, service, "la réponse nomme la base remplie");
    assert.ok(ecritures().length > 0 && ouvertes.every((n) => n === service), `écrit dans ${service} seulement : ${[...new Set(ouvertes)]}`);
  }
  // hors de SIGMA TEST : introuvable, même en nommant une base ; réglage de base non reconnu : service arrêté, rien n'est ouvert
  let [st] = await charger({ base: "principal" }, { MODE_TEST: undefined });
  assert.equal(st, 404); assert.deepEqual(ecritures(), []);
  [st] = await charger({ base: "recette-a6" }, { BASE_ESSAI: "recette-a6" });
  assert.equal(st, 503); assert.deepEqual([appels, ouvertes], [[], []], "base non reconnue : aucune base ouverte, même nommée par la page");
  // les deux pages nomment la base : la page d'état celle que l'état vient de donner, l'accueil la base d'origine seulement
  const { readFileSync } = await import("node:fs");
  const pageEtat = readFileSync(new URL("../essai/sauvegarde.html", import.meta.url), "utf8"), accueil = readFileSync(new URL("../../index.html", import.meta.url), "utf8");
  assert.ok(pageEtat.includes("body:JSON.stringify({base:baseLue})") && pageEtat.includes("if(!baseLue) return"), "page d'état : charge dans la base de l'état lu, jamais sans l'avoir lu");
  assert.ok(accueil.includes("appelServeur('/essai',{corps:{base:'principal'}})") && !accueil.includes("appelServeur('/essai',{corps:{}})"), "accueil : base d'origine seulement");
}
console.log("outils de recette de SIGMA TEST : conformes");
