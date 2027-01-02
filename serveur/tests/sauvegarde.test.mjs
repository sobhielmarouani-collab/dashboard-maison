// Sauvegarde puis restauration complètes, sur le vrai serveur construit et des données fictives. Aucun réseau.
// Depuis la racine : node --import ./serveur/tests/enregistrer.mjs serveur/tests/sauvegarde.test.mjs
import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { mkdtempSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { DatabaseSync } from "node:sqlite";
import { build } from "esbuild";
import { convertV4MiniflareOptions, Miniflare } from "miniflare";
import { creerSauvegarde, lireSauvegarde } from "../../sauvegarde.js";
import { restaurer } from "../../outils/restaurer-sauvegarde.mjs";

const origine = "https://tableau.example", phrase = "phrase fictive de test";
const { outputFiles } = await build({ entryPoints: [fileURLToPath(new URL("../src/index.js", import.meta.url))], bundle: true, write: false, format: "esm", target: "es2022", conditions: ["workerd", "worker", "browser"], external: ["cloudflare:*", "node:*"] });
const banc = `import serveur, { Coffre } from "./serveur.js";
export class CoffreBanc extends Coffre {
  sql_(requete, ...v) { return this.sql.exec(requete, ...v).toArray(); }
  remplir(sessions, pdf) {
    for (const [empreinte, email] of sessions) this.creerSession(empreinte, email, Date.now() + 3600000);
    this.ecrireCompte("direction2@example.com", "[ESSAI] Direction", "direction", true, "{}");
    this.ecrireCompte("chef@example.com", "[ESSAI] Chef", "chef", true, '{"_chantiers":["essaiaaa0001"]}');
    this.ecrirePartage("chantiers", '[{"id":"essaiaaa0001","nom":"[ESSAI] Résidence É « 1 » 🏗"}]', "direction@example.com");
    for (let i = 0; i < 300; i++) this.creerTache("[ESSAI] Tâche " + i, "direction@example.com", "chef@example.com", 0, "");
    this.supprimerTache(300);
    for (let i = 0; i < 4; i++) for (let n = 0; n < 4; n++) this.sql.exec("INSERT INTO an_fichiers VALUES (?, ?, ?)", "essai" + i, n, pdf);
    this.sql.exec("INSERT INTO agenda_google (email, chiffre, relie) VALUES ('direction@example.com', 'JETON-A-NE-PAS-SORTIR', 1)");
  }
}
export default { async fetch(r, env, ctx) {
  const c = env.COFFRE.get(env.COFFRE.idFromName("principal")), chemin = new URL(r.url).pathname;
  if (chemin === "/_remplir") { const { sessions, pdf } = await r.json(); await c.remplir(sessions, pdf); return new Response("ok"); }
  if (chemin === "/_sql") return Response.json(await c.sql_(await r.text()));
  return serveur.fetch(r, env, ctx);
} };`;
const mf = new Miniflare(convertV4MiniflareOptions({
  modules: [{ type: "ESModule", path: "banc.js", contents: banc }, { type: "ESModule", path: "serveur.js", contents: outputFiles[0].text }],
  cf: false, compatibilityDate: "2026-11-01", compatibilityFlags: ["nodejs_compat"],
  bindings: { ORIGINES_AUTORISEES: origine, ADRESSES_AUTORISEES: "direction@example.com" },
  durableObjects: { COFFRE: { className: "CoffreBanc", useSQLite: true } },
  outboundService: { node: () => { throw new Error("Aucune sortie attendue."); } },
}));
const dossier = mkdtempSync(join(tmpdir(), "sigma-sauvegarde-"));
try {
  const jetons = { "direction@example.com": "proprietaire".padEnd(40, "0"), "direction2@example.com": "direction2".padEnd(40, "0"), "chef@example.com": "chef".padEnd(40, "0") };
  const pdf = "JVBERi0x".repeat(112500);
  await mf.dispatchFetch(origine + "/_remplir", { method: "POST", body: JSON.stringify({ pdf, sessions: Object.entries(jetons).map(([e, j]) => [createHash("sha256").update(j).digest("hex"), e]) }) });
  const sql = async (q) => (await mf.dispatchFetch(origine + "/_sql", { method: "POST", body: q })).json();
  const appeler = (email, p = {}) => mf.dispatchFetch(origine + "/sauvegarde?" + new URLSearchParams(p), { headers: { Origin: origine, ...(email && { Authorization: "Bearer " + jetons[email] }) } });
  let appels = 0;
  const lire = async (p) => { appels++; const r = await appeler("direction@example.com", p); assert.equal(r.status, 200); return r.json(); };

  for (const [email, statut] of [[null, 401], ["direction2@example.com", 403], ["chef@example.com", 403]]) {
    for (const p of [{}, { table: "comptes", apres: 0 }]) assert.equal((await appeler(email, p)).status, statut, `${email}`);
  }
  for (const table of ["sessions", "agenda_google", "sqlite_master", "x\" UNION SELECT 1--"]) assert.equal((await appeler("direction@example.com", { table, apres: 0 })).status, 400, table);

  const r = await creerSauvegarde(lire, phrase);
  assert.ok(appels > 20, "lecture par morceaux");
  const texte = r.fichier.join("");
  // décodé avant la recherche : un mot court peut apparaître par hasard dans un million de caractères en base 64, et un texte seulement encodé y serait invisible
  const [entete, ...blocs] = texte.trim().split("\n"), octets = Buffer.concat(blocs.flatMap((l) => l.split(".").map((x) => Buffer.from(x, "base64")))).toString("latin1");
  assert.ok(blocs.every((l) => /^[A-Za-z0-9+/]+=*\.[A-Za-z0-9+/]+=*$/.test(l)), "chaque ligne ne contient que deux blocs encodés, rien d'autre");
  assert.ok(octets.length > 500000, "le contenu est bien décodé");
  assert.ok(!/ESSAI|example\.com|JETON/.test(entete + octets), "aucun texte en clair dans la sauvegarde");
  const chemin = join(dossier, "restauree.sqlite");
  const resume = await restaurer(texte, phrase, chemin);
  assert.equal(resume.lignes, r.lignes);

  // Contenu identique, table par table ; accès et jetons absents.
  const db = new DatabaseSync(chemin);
  const tables = (await sql("SELECT name FROM sqlite_master WHERE type = 'table' AND name NOT LIKE 'sqlite%' AND name NOT LIKE '\\_cf%' ESCAPE '\\'")).map((t) => t.name);
  assert.ok(tables.length >= 20);
  for (const t of tables) {
    const restaure = db.prepare(`SELECT * FROM "${t}" ORDER BY rowid`).all().map((l) => ({ ...l }));
    if (["sessions", "demandes", "propositions", "agenda_google"].includes(t)) assert.deepEqual(restaure, [], t);
    else assert.deepEqual(restaure, await sql(`SELECT * FROM "${t}" ORDER BY rowid`), t);
  }
  // Le code du serveur s'ouvre sur la base restaurée et reprend la numérotation sans réutiliser un numéro supprimé.
  assert.equal(db.prepare("SELECT seq FROM sqlite_sequence WHERE name = 'taches'").get().seq, 300);
  db.close();
  const { baseMemoire } = await import("./base-memoire.mjs"), { Coffre } = await import("../src/coffre.js");
  const m = baseMemoire(chemin), coffre = new Coffre(m.ctx, {});
  assert.equal(coffre.listerComptes().length, 2);
  assert.equal(coffre.listerTaches("chef@example.com").length, 299);
  assert.equal(coffre.anLireFichier("essai3").length ?? 0, pdf.length * 4);
  m.fermer();

  await assert.rejects(restaurer(texte, phrase, chemin), /EEXIST/);
  const l = texte.split("\n");
  const abimer = (s) => s.slice(0, 40) + (s[40] === "A" ? "B" : "A") + s.slice(41);
  // restaurer() lit avec lireSauvegarde() : les deux sont éprouvés ensemble, pendant la suite du test
  const refusees = Promise.all([["phrase", texte, "une autre phrase"], ["modifié", [...l.slice(0, 5), abimer(l[5]), ...l.slice(6)].join("\n"), phrase],
    ["morceau retiré", [...l.slice(0, 5), ...l.slice(6)].join("\n"), phrase], ["ordre changé", [...l.slice(0, 5), l[6], l[5], ...l.slice(7)].join("\n"), phrase],
    ["fin retirée", [...l.slice(0, -2), ""].join("\n"), phrase], ["coupé", texte.slice(0, -20), phrase], ["en-tête", texte.replace(r.quand, "2020-01-01T00:00:00.000Z"), phrase]].map(async ([nom, mauvais, avec], i) => {
    const neuf = join(dossier, `refusee${i}.sqlite`);
    await assert.rejects(restaurer(mauvais, avec, neuf), Error, nom);
    assert.throws(() => readFileSync(neuf), /ENOENT/, `${nom} : aucune base partielle`);
  }));

  // Lecture par tranches quelconques, phrase accentuée tapée autrement, coupures réseau passagères ou durables.
  const tranches = function* () { for (let i = 0; i < texte.length; i += 99_991) yield texte.slice(i, i + 99_991); };
  assert.equal((await lireSauvegarde(tranches(), phrase, () => {})).lignes, r.lignes);
  await assert.rejects(lireSauvegarde("", phrase, () => {}), /pas une sauvegarde/);
  let coupures = 2;
  const capricieux = async (p) => { if (p.table === "photos" && coupures-- > 0) throw new TypeError("coupure"); return lire(p); };
  const accents = await creerSauvegarde(capricieux, "phrase été fictive".normalize("NFC"));
  assert.equal((await lireSauvegarde(accents.fichier, "phrase été fictive".normalize("NFD"), () => {})).lignes, r.lignes + 1, "une ligne de journal de plus");
  let refus = 0;
  await assert.rejects(creerSauvegarde(async () => { refus++; throw Object.assign(new Error("refusé"), { definitive: true }); }, phrase), /refusé/);
  assert.equal(refus, 1);

  // Ce que la restauration ne saurait pas refaire est refusé dès le départ ; le binaire volumineux passe.
  const { morceau, plan } = await import("../src/sauvegarde.js");
  const essai = (...ordres) => { const d = new DatabaseSync(":memory:"); for (const o of ordres) d.exec(o); return { exec: (q, ...v) => { const l = d.prepare(q).all(...v).map((x) => Object.fromEntries(Object.entries(x).map(([k, y]) => [k, y instanceof Uint8Array ? y.slice().buffer : y]))); return Object.assign(l, { toArray: () => l, one: () => l[0] }); } }; };
  for (const ordre of ["CREATE VIEW v AS SELECT 1", "CREATE TRIGGER g AFTER INSERT ON t BEGIN SELECT 1; END", "CREATE TABLE w (a TEXT PRIMARY KEY) WITHOUT ROWID", "CREATE TABLE m (Majuscule)", "CREATE TABLE c (a, b AS (a))"]) assert.throws(() => plan(essai("CREATE TABLE t (a)", ordre)), /pas pris en charge/, ordre);
  assert.throws(() => morceau(essai("CREATE TABLE t (a)", "INSERT INTO t VALUES (9e999)"), "t", 0, "x"), /trop grand/);
  assert.equal(JSON.parse(morceau(essai("CREATE TABLE t (a)", "INSERT INTO t VALUES (zeroblob(500000))"), "t", 0, "x")).lignes[0][0].binaire.length, 666668);

  // Une écriture pendant la lecture : on recommence ; si cela dure, aucun fichier n'est produit.
  let gene = 1;
  const derange = async (p) => { if (p.table === "photos" && gene-- > 0) await sql("UPDATE idees SET etat = etat"), await sql("INSERT INTO idees (auteur, auteur_nom, texte, quand) VALUES ('a', 'a', '[ESSAI]', 1)"); return lire(p); };
  assert.equal((await creerSauvegarde(derange, phrase)).lignes, r.lignes + 4, "une idée et trois lignes de journal de plus");
  gene = Infinity;
  await assert.rejects(creerSauvegarde(derange, phrase), /a changé pendant la lecture/);
  await assert.rejects(creerSauvegarde(lire, "court"), /trop courte/);
  // Un contenu non pris en charge est refusé avec son motif, lisible par la page.
  await sql("CREATE VIEW imprevue AS SELECT 1");
  const impossible = await appeler("direction@example.com");
  assert.deepEqual([impossible.status, impossible.headers.get("Access-Control-Allow-Origin")], [409, origine]);
  assert.match((await impossible.json()).erreur, /Sauvegarde impossible : « imprevue »/);
  await refusees;
  console.log(`Sauvegarde et restauration : ${resume.tables} tables, ${resume.lignes} lignes, fichier de ${(texte.length / 1e6).toFixed(1)} Mo ; contenu identique, altérations refusées.`);
} finally {
  await mf.dispose();
  rmSync(dossier, { recursive: true, force: true });
}
