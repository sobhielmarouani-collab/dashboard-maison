// Contrôle simple, sans IA : aucun secret ne doit se trouver dans le dépôt (il est public).
// Cherche les formes connues de clés et de jetons dans les fichiers suivis par git.
// Lancement : node outils/verifier-secrets.mjs
import { readFileSync } from "node:fs";
import { execFileSync } from "node:child_process";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";

const racine = join(dirname(fileURLToPath(import.meta.url)), "..");
const MOTIFS = [
  ["clé Anthropic", /sk-ant-[A-Za-z0-9_-]{20,}/],
  ["clé Google (API)", /AIza[0-9A-Za-z_-]{35}/],
  ["secret client Google", /GOCSPX-[0-9A-Za-z_-]{20,}/],
  ["jeton d'accès Google", /ya29\.[0-9A-Za-z_-]{30,}/],
  ["jeton GitHub", /gh[pousr]_[0-9A-Za-z]{30,}/],
  ["clé privée", /-----BEGIN (?:RSA |EC |OPENSSH )?PRIVATE KEY-----/],
  ["jeton Cloudflare probable", /\bCLOUDFLARE_API_TOKEN\s*[=:]\s*["']?[A-Za-z0-9_-]{30,}/],
];
const fichiers = execFileSync("git", ["ls-files"], { cwd: racine, encoding: "utf8" }).split("\n").filter((f) => f && !/\.(png|jpe?g|webp|ico|woff2?|pdf)$/i.test(f) && !f.startsWith("serveur/node_modules/") && f !== "serveur/package-lock.json");
let trouves = 0;
for (const f of fichiers) {
  let texte;
  try { texte = readFileSync(join(racine, f), "utf8"); } catch { continue; }
  for (const [nom, motif] of MOTIFS) {
    if (f === "outils/verifier-secrets.mjs") continue;
    const m = texte.match(motif);
    if (m) { trouves++; console.log(`SECRET PROBABLE  ${f} : ${nom} (${m[0].slice(0, 8)}…)`); }
  }
}
console.log(`${fichiers.length} fichier(s) contrôlé(s), ${trouves} secret(s) probable(s).`);
process.exit(trouves ? 1 : 0);
