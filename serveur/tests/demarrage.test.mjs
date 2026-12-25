// Le serveur de production démarre réellement dans le moteur de Cloudflare et ouvre sa base. Les autres tests passent par
// Node, et la construction sans publication n'exécute rien : aucun des deux ne voit un point d'entrée refusé au démarrage.
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { build } from "esbuild";
import { convertV4MiniflareOptions, Miniflare } from "miniflare";

const reglages = JSON.parse(readFileSync(new URL("../wrangler.jsonc", import.meta.url), "utf8").replace(/^\s*\/\/.*$/gm, ""));
const { outputFiles } = await build({ entryPoints: [fileURLToPath(new URL("../" + reglages.main, import.meta.url))], bundle: true, write: false, format: "esm", target: "es2022", conditions: ["workerd", "worker", "browser"], external: ["cloudflare:*", "node:*"], logLevel: "error" });
const mf = new Miniflare(convertV4MiniflareOptions({
  modules: [{ type: "ESModule", path: "index.js", contents: outputFiles[0].text }],
  cf: false, compatibilityDate: reglages.compatibility_date, compatibilityFlags: reglages.compatibility_flags ?? [],
  bindings: { ...reglages.vars, ADRESSES_AUTORISEES: "direction@example.com" },
  durableObjects: { COFFRE: { className: "Coffre", useSQLite: true } },
  outboundService: { node: () => { throw new Error("Aucune sortie attendue."); } },
}));
try {
  const r = await mf.dispatchFetch("https://serveur.example/taches", { headers: { Origin: reglages.vars.ORIGINES_AUTORISEES, Authorization: "Bearer " + "x".repeat(43) } });
  assert.equal(r.status, 401, "session inconnue refusée après lecture de la base");
  console.log("Le serveur de production démarre et ouvre sa base.");
} finally {
  await mf.dispose();
}
