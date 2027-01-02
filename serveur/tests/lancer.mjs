// Lance tous les tests de non-régression du serveur, l'un après l'autre, et résume le résultat.
// Un test échoue s'il se termine en erreur (une vérification « assert » fausse, ou une exception).
import { readdirSync, readFileSync } from "node:fs";
import { spawnSync } from "node:child_process";
import { dirname, join } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

const ici = dirname(fileURLToPath(import.meta.url));
const fichiers = readdirSync(ici).filter((f) => f.endsWith(".test.mjs")).sort();
// Variante de recette : la base exigée est inscrite dans le code et la version refuse le chemin de production. Le test
// « base-exigee » s'exécute tel quel ; les autres s'exécutent sur le même code, cette seule constante neutralisée.
const exigee = (readFileSync(join(ici, "../src/essai-recette.js"), "utf8").match(/^export const BASE_EXIGEE = "([a-z0-9-]+)";$/m) || [])[1];
if (exigee) console.log(`Variante de recette : base exigée « ${exigee} ». Tests du chemin général lancés avec cette seule constante neutralisée.\n`);
let echecs = 0, sautes = 0;
for (const f of fichiers) {
  const debut = Date.now(), neutre = !!exigee && f !== "base-exigee.test.mjs";
  const r = spawnSync(process.execPath, ["--import", pathToFileURL(join(ici, "enregistrer.mjs")).href, join(ici, f)], { encoding: "utf8", timeout: 120000, env: { ...process.env, SIGMA_BASE_EXIGEE_NEUTRE: neutre ? "1" : "" } });
  const ok = r.status === 0, saute = ok && /NON VÉRIFIÉE/.test(r.stdout || "");
  if (saute) sautes++;
  if (!ok) echecs++;
  console.log(`${saute ? "SAUTÉ " : ok ? "RÉUSSI" : "ÉCHEC "}  ${f.replace(".test.mjs", "").padEnd(22)} ${String(Date.now() - debut).padStart(5)} ms${neutre ? "  (constante neutralisée)" : ""}`);
  if (saute) console.log(r.stdout.trim());
  if (!ok) console.log((r.stdout || "").split("\n").slice(-8).join("\n") + "\n" + (r.stderr || "").split("\n").slice(0, 25).join("\n"));
}
console.log(`\n${fichiers.length - echecs - sautes} réussi(s) sur ${fichiers.length}${sautes ? `, ${sautes} NON VÉRIFIÉ(S)` : ""}.`);
process.exit(echecs ? 1 : 0);
