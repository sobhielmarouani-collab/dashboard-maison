// Version « ancienne » de la recette A4 : le code de la production, avec les seules protections et outils de SIGMA TEST.
// Données entièrement fictives. Lancement : npm test (dans serveur/).
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { createHash } from "node:crypto";
import { baseMemoire } from "./base-memoire.mjs";
const R = new URL("../src/", import.meta.url).href;
const serveur = (await import(R + "index.js")).default;
const { verrouEssai, remplirEssai } = await import(R + "essai.js");
const { Coffre, nomBase, BaseEssaiInconnue: BEI } = await import(R + "essai-recette.js"); const BaseEssaiInconnue = BEI;
const ESSAI = { MODE_TEST: "1", CLE_ETAT_ESSAI: "k".repeat(40) };

// --- le fichier de la base est exactement celui de la production (version 4d3aba7)
assert.equal(createHash("sha256").update(readFileSync(new URL("../src/coffre.js", import.meta.url))).digest("hex"), "5e4ad99b604adbe7a01b82cae1c3a27e2f2b1270e3115f7d90bb02b1d714cc37", "coffre.js : celui de la production, à l'octet près");

// --- configuration : même Worker, même déclaration de base, et la base de recette
const t = JSON.parse(readFileSync(new URL("../wrangler.test.jsonc", import.meta.url), "utf8").replace(/^\s*\/\/.*$/gm, ""));
assert.equal(t.name, "sigma-test"); assert.deepEqual(t.migrations, [{ tag: "v1", new_sqlite_classes: ["Coffre"] }]); assert.deepEqual(t.durable_objects.bindings, [{ name: "COFFRE", class_name: "Coffre" }]);
assert.equal(t.vars.MODE_TEST, "1"); assert.equal(t.keep_vars, undefined); assert.deepEqual(t.secrets, { required: ["ANTHROPIC_API_KEY", "GOOGLE_CLIENT_ID", "ADRESSES_AUTORISEES", "CLE_ETAT_ESSAI"] }); assert.equal(t.vars.BASE_ESSAI, "recette-a5", "cette version ne doit jamais ouvrir la base de test d'origine, ni la base de la recette du 6 décembre");
assert.equal(nomBase(t.vars), "recette-a5", "cette version est réglée sur la base de la recette A5"); assert.throws(() => nomBase({ BASE_ESSAI: "recette-a5" }), BaseEssaiInconnue, "hors de SIGMA TEST : cette version ne fonctionne pas du tout");
for (const v of ["recette-a4", "principal"]) assert.throws(() => nomBase({ MODE_TEST: "1", BASE_ESSAI: v }), (e) => e instanceof BaseEssaiInconnue && /recette-a5/.test(e.message), `${v} : refusée, seule recette-a5 s'ouvre`);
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
assert.ok(noms.length && noms.every((n) => n === "recette-a5"), "toutes les lectures vont à la base de la recette A5 : ni « principal » ni « recette-a4 » ne sont ouvertes");
// outils : Direction seulement dans l'essai ; « Introuvable » hors de l'essai
for (const profil of [null, "chef", "direction"]) for (const chemin of ["/essai/etat", "/essai/export"]) for (const b of ["recette-a4", "recette-a5"]) assert.equal((await appel(chemin, env(profil, { BASE_ESSAI: b })))[0], 503, "hors de SIGMA TEST : service arrêté, aucune base ouverte");
assert.equal((await appel("/essai/etat", env(null, E)))[0], 401);
for (const profil of ["chef", "secretaire", "conducteur"]) assert.equal((await appel("/essai/export", env(profil, E)))[0], 403);
[s, j] = await appel("/essai/etat", env("direction", E)); assert.deepEqual([s, j.base.nom], [200, "recette-a5"]);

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

// --- P11 porté sur cette version : un réglage de base non reconnu arrête le service avant toute lecture
{
  const { BaseEssaiInconnue } = await import(R + "essai-recette.js");
  for (const v of ["recette-a6", "Recette-A5", " recette-a5", "recette-a50", "principal", 0, ["recette-a5"]]) assert.throws(() => nomBase({ MODE_TEST: "1", BASE_ESSAI: v }), BaseEssaiInconnue, `valeur ${JSON.stringify(v)}`);
  for (const v of [undefined, null, ""]) assert.throws(() => nomBase({ MODE_TEST: "1", BASE_ESSAI: v }), BaseEssaiInconnue, "aucun repli vers la base d'origine quand le réglage manque");
  for (const [methode, chemin] of [["GET", "/etat"], ["POST", "/comptes"], ["POST", "/essai"]]) assert.equal((await appel(chemin, env("direction", { ...E, BASE_ESSAI: undefined }), methode))[0], 503, "réglage absent : service arrêté");
  noms.length = 0;
  for (const chemin of ["/config", "/session", "/comptes", "/essai", "/essai/etat", "/essai/export", "/"]) for (const methode of ["GET", "POST"]) {
    const [st, corps] = await appel(chemin, env("direction", { ...E, BASE_ESSAI: "recette-a6" }), methode);
    assert.equal(st, 503, `${methode} ${chemin}`); assert.match(corps.erreur, /SIGMA TEST est arrêté/);
  }
  assert.deepEqual(noms, [], "aucune base ouverte");
  await assert.rejects(serveur.scheduled({ scheduledTime: Date.UTC(2026, 11, 4, 5, 0), cron: "*/5 3-8 * * *" }, env("direction", { ...E, BASE_ESSAI: "recette-a6" }), { waitUntil() {} }), BaseEssaiInconnue);
  assert.deepEqual(noms, []);
}
// --- chargeur de données fictives : seulement dans la base nommée ; l'accueil de cette version nomme « principal », donc il est refusé sur la base de recette
{
  const charger = async (corps) => { const r = await serveur.fetch(new Request("https://sigma-test.example/essai", { method: "POST", headers: { Origin: "https://sigma-test.example", Authorization: "Bearer " + "a".repeat(40), "Content-Type": "application/json" }, body: JSON.stringify(corps) }), env("direction", E), { waitUntil() {} }); return [r.status, await r.json().catch(() => null)]; };
  for (const corps of [{}, { base: "principal" }, { base: "recette-a4" }, { base: "RECETTE-A5" }, { base: ["recette-a5"] }, { base: null }]) { const [st, j2] = await charger(corps); assert.equal(st, 409, JSON.stringify(corps)); assert.match(j2.erreur, /Rien n'a été écrit/); }
  noms.length = 0;
  const [st, j2] = await charger({ base: "recette-a5" }); assert.deepEqual([st, j2.base], [200, "recette-a5"]);
  assert.ok(noms.every((n) => n === "recette-a5"), "le chargement n'ouvre que la base nommée");
  // non-direction : refusé ; hors de SIGMA TEST : introuvable
  for (const profil of ["chef", "secretaire", "conducteur"]) { const r = await serveur.fetch(new Request("https://sigma-test.example/essai", { method: "POST", headers: { Origin: "https://sigma-test.example", Authorization: "Bearer " + "a".repeat(40), "Content-Type": "application/json" }, body: JSON.stringify({ base: "recette-a5" }) }), env(profil, E), { waitUntil() {} }); assert.equal(r.status, 403, profil); }
  const hors = await serveur.fetch(new Request("https://sigma-test.example/essai", { method: "POST", headers: { Origin: "https://sigma-test.example", Authorization: "Bearer " + "a".repeat(40), "Content-Type": "application/json" }, body: JSON.stringify({ base: "principal" }) }), env("direction", { BASE_ESSAI: "recette-a5" }), { waitUntil() {} });
  assert.equal(hors.status, 503, "hors de SIGMA TEST : service arrêté, le chargeur ne s'exécute pas");
  // la page d'état de cette version charge dans la base de l'état lu, jamais sans l'avoir lu
  const pageEtat = readFileSync(new URL("../essai/sauvegarde.html", import.meta.url), "utf8");
  assert.ok(pageEtat.includes("body:JSON.stringify({base:baseLue})") && pageEtat.includes("if(!baseLue) return") && pageEtat.includes("baseLue=x.base.nom;"));
  const accueil = readFileSync(new URL("../../index.html", import.meta.url), "utf8");
  assert.ok(accueil.includes("appelServeur('/essai',{corps:{base:'principal'}})"), "le bouton de l'accueil ne peut pas charger dans la base de recette");
  assert.match((await import(R + "essai-recette.js")).OUTILS, /^8$/);
}
// --- grille de la recette A5 : ce que le serveur de cette version enregistre (la colonne « droits » attendue dans l'export)
{
  const { validerCompte, DROITS, droitsDe } = await import(R + "comptes.js");
  const accueil = readFileSync(new URL("../../index.html", import.meta.url), "utf8");
  // la page de cette version (celle de la production) n'a AUCUNE case de droits : elle n'envoie que adresse, nom, profil, état actif et chantiers
  assert.ok(!accueil.includes("data-droit") && /appelServeur\('\/comptes',\{corps:\{email:[^}]*profil:[^}]*actif:[^}]*chantiers:/.test(accueil) && !/appelServeur\('\/comptes',\{corps:\{[^}]*droits:/.test(accueil));
  const parLaPage = (profil, chantiers = []) => JSON.stringify(validerCompte({ ADRESSES_AUTORISEES: "patron@example.com" }, { email: "essai@example.com", nom: "ESSAI", profil, actif: true, chantiers }).exceptions);
  assert.equal(parLaPage("secretaire"), "{}", "secrétaire créée par la page");
  assert.equal(parLaPage("conducteur"), "{}", "conducteur créé par la page");
  assert.equal(parLaPage("chef", ["essaiaaa0001"]), '{"_chantiers":["essaiaaa0001"]}', "chef créé par la page, un chantier coché");
  // comptes « finances » : seulement par une demande directe au serveur (les deux commandes de la recette), jamais par la page
  const directe = (profil) => JSON.stringify(validerCompte({ ADRESSES_AUTORISEES: "patron@example.com" }, { email: "essai@example.com", nom: "ESSAI", profil, actif: true, chantiers: [], droits: { finances: true } }).exceptions);
  assert.equal(directe("secretaire"), '{"finances":true}'); assert.equal(directe("conducteur"), '{"finances":true}');
  assert.equal(droitsDe("conducteur", { finances: true }).finances, true);
  // cette version ne connaît aucune des permissions nouvelles : rien de tel ne peut être écrit par erreur
  for (const k of ["an_consultation", "an_import", "an_saisie", "an_avis", "an_validation", "suivi_admin", "communication"]) assert.equal(DROITS[k], undefined, k);
}
console.log("version ancienne pour la recette : conforme");
// --- règle du 7 décembre (20 h 22) : cette version n'ouvre que recette-a5 ; tout autre réglage arrête tout, traitements programmés compris
{
  const journaux = [], vraie = console.error; console.error = (...a) => journaux.push(a.join(" "));
  try {
    for (const b of [undefined, "", "principal", "recette-a4", "recette-a6", "Recette-A5", " recette-a5", ["recette-a5"]]) for (const mode of ["1", undefined]) {
      const e = env("direction", { ...E, MODE_TEST: mode, BASE_ESSAI: b }); noms.length = 0;
      for (const [methode, chemin] of [["GET", "/config"], ["GET", "/etat"], ["GET", "/comptes"], ["POST", "/comptes"], ["POST", "/essai"], ["GET", "/essai/etat"], ["GET", "/essai/export"], ["POST", "/essai/jeu-ancien"]]) {
        const [st, corps] = await appel(chemin, e, methode);
        assert.equal(st, 503, `${JSON.stringify(b)} ${mode} ${methode} ${chemin}`); assert.match(corps.erreur, /SIGMA TEST est arrêté/); assert.match(corps.erreur, /recette-a5/);
      }
      journaux.length = 0; let lance = 0;
      await assert.rejects(Promise.resolve().then(() => serveur.scheduled({ scheduledTime: Date.UTC(2026, 11, 8, 5, 0), cron: "*/5 3-8 * * *" }, e, { waitUntil() { lance++; } })), BaseEssaiInconnue);
      assert.equal(lance, 0); assert.ok(journaux.some((l) => /Programmé : SIGMA TEST est arrêté/.test(l) && /recette-a5/.test(l)), "traitement programmé : message explicite");
      assert.deepEqual(noms, [], `${JSON.stringify(b)} : aucune base ouverte, ni « principal » ni « recette-a4 »`);
    }
  } finally { console.error = vraie; }
  // l'outil « jeu ancien » (propre à recette-a4) est inerte : la seule base ouverte n'est jamais recette-a4
  const [st] = await appel("/essai/jeu-ancien", env("direction", E), "POST"); assert.equal(st, 409);
}
console.log("version ancienne n° 8 : seule recette-a5 s'ouvre");
