// Lance tous les tests de non-régression du serveur, l'un après l'autre, et résume le résultat.
// Un test échoue s'il se termine en erreur (une vérification « assert » fausse, ou une exception).
import { readdirSync } from "node:fs";
import { spawnSync } from "node:child_process";
import { dirname, join } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

const ici = dirname(fileURLToPath(import.meta.url));
const fichiers = readdirSync(ici).filter((f) => f.endsWith(".test.mjs")).sort();
let echecs = 0;
for (const f of fichiers) {
  const debut = Date.now();
  const r = spawnSync(process.execPath, ["--import", pathToFileURL(join(ici, "enregistrer.mjs")).href, join(ici, f)], { encoding: "utf8", timeout: 120000 });
  const ok = r.status === 0;
  if (!ok) echecs++;
  console.log(`${ok ? "RÉUSSI" : "ÉCHEC "}  ${f.replace(".test.mjs", "").padEnd(22)} ${String(Date.now() - debut).padStart(5)} ms`);
  if (!ok) console.log((r.stdout || "").split("\n").slice(-8).join("\n") + "\n" + (r.stderr || "").split("\n").slice(0, 25).join("\n"));
}
console.log(`\n${fichiers.length - echecs} réussi(s) sur ${fichiers.length}.`);
process.exit(echecs ? 1 : 0);
