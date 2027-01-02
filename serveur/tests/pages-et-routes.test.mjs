// Test de non-régression du serveur SIGMA. Lancement : npm test (dans serveur/).
// Aucune page servie par SIGMA TEST ne peut prendre l'adresse d'une route du serveur (incident 16). Sans moteur Cloudflare.
// Écrit par le contrôle Qualité de la recette.
import assert from "node:assert/strict";
import { readFileSync, readdirSync, statSync } from "node:fs";
import { spawnSync } from "node:child_process";
import { join } from "node:path";
import { pathToFileURL, fileURLToPath } from "node:url";
const S = fileURLToPath(new URL("..", import.meta.url));
const conf = JSON.parse(readFileSync(join(S, "wrangler.test.jsonc"), "utf8").replace(/^\s*\/\/.*$/gm, ""));
// 1. les fichiers réellement servis : on lance la préparation, comme le fait la construction
assert.equal(spawnSync(process.execPath, [join(S, "essai/preparer.mjs")], { encoding: "utf8" }).status, 0);
const dossier = join(S, conf.assets.directory);
const parcourir = (d, p = "") => readdirSync(d).flatMap((f) => (statSync(join(d, f)).isDirectory() ? parcourir(join(d, f), `${p}/${f}`) : [`${p}/${f}`]));
const fichiers = parcourir(dossier);
assert.ok(fichiers.includes("/index.html") && fichiers.includes("/suivi.html") && fichiers.includes("/analytique.html") && fichiers.includes("/prorata.html") && fichiers.includes("/facturation.html") && fichiers.includes("/offres.html") && fichiers.includes("/personnel.html") && fichiers.includes("/sauvegarde.html"), "les pages sont servies");
// 2. les adresses que Cloudflare donne à chaque fichier, selon html_handling (documentation Cloudflare, constatée en local)
const mode = conf.assets.html_handling ?? "auto-trailing-slash";
const adresses = (f) => {
  const a = new Set([f]);
  if (mode !== "none" && f.endsWith(".html")) { const s = f.slice(0, -5); a.add(s); a.add(s + "/"); if (s.endsWith("/index")) { a.add(s.slice(0, -6) || "/"); a.add(s.slice(0, -5)); } }
  return [...a];
};
// 3. une adresse est une route si le serveur d'essai répond autre chose que « Introuvable » (la table des routes n'est pas exportée)
const serveur = (await import(pathToFileURL(join(S, "src/index.js")).href)).default;
const env = { MODE_TEST: "1", BASE_ESSAI: "principal", ORIGINES_AUTORISEES: "https://sigma-test.example", COFFRE: { idFromName: () => "id", get: () => ({}) } };
const estRoute = async (chemin) => { for (const m of ["GET", "POST"]) { const r = await serveur.fetch(new Request("https://sigma-test.example" + chemin, { method: m, headers: { Origin: "https://sigma-test.example" } }), env, { waitUntil() {} }); if (r.status !== 404) return true; } return false; };
assert.equal(await estRoute("/suivi"), true); assert.equal(await estRoute("/inexistant"), false); // le détecteur détecte
const heurts = [];
for (const f of fichiers) for (const a of adresses(f)) if (a !== "/" && (await estRoute(a))) heurts.push(`${f} servi à ${a}`);
assert.deepEqual(heurts, [], "une page prend l'adresse d'une route de données");
// 4. rien qui fasse passer une page avant ou à la place d'une route
assert.equal(conf.assets.not_found_handling, "none");
assert.equal(conf.assets.run_worker_first, true);
assert.equal(conf.assets.binding, "ASSETS");
// 5. chaque page ouverte par l'interface existe à son adresse exacte
const liens = [...readFileSync(join(dossier, "index.html"), "utf8").matchAll(/window\.open\('([a-z-]+\.html)#?'/g)].map((m) => "/" + m[1]);
assert.ok(liens.length >= 2); for (const l of liens) assert.ok(adresses(l).includes(l) && fichiers.includes(l), `page ouverte mais non servie : ${l}`);
console.log(`Pages et routes : ${fichiers.length} fichiers, aucun heurt (html_handling = ${mode})`);
