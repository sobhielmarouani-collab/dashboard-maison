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
  ["jeton de rafraîchissement Google", /\b1\/\/[0-9A-Za-z_-]{40,}/],
  ["jeton GitHub", /\b(?:gh[pousr]_[0-9A-Za-z]{30,}|github_pat_[0-9A-Za-z_]{30,})/],
  ["clé privée", /-----BEGIN (?:[A-Z]+ )*PRIVATE KEY(?: BLOCK)?-----/],
  ["jeton signé (JWT)", /\beyJ[A-Za-z0-9_-]{15,}\.eyJ[A-Za-z0-9_-]{15,}\.[A-Za-z0-9_-]{10,}/],
  ["adresse contenant un mot de passe", /https?:\/\/[^\s\/:@"']{2,}:[^\s\/@"']{6,}@/],
  // Les secrets du projet et de Cloudflare, quelle que soit leur forme, dès qu'une vraie valeur leur est donnée.
  ["valeur donnée à un secret du projet", /\b(?:ANTHROPIC_API_KEY|GOOGLE_CLIENT_SECRET|GOOGLE_TTS_CLE|PROGBAT_JETON|CLOUDFLARE_API_TOKEN|CLOUDFLARE_API_KEY|CF_API_TOKEN)["']?\s*[=:]\s*["']?[A-Za-z0-9_\/+.-]{16,}/],
];
const fichiers = execFileSync("git", ["ls-files"], { cwd: racine, encoding: "utf8" }).split("\n").filter((f) => f && !/\.(png|jpe?g|webp|ico|woff2?|pdf)$/i.test(f) && !f.startsWith("serveur/node_modules/") && f !== "serveur/package-lock.json");
let trouves = 0, illisibles = 0;
for (const f of fichiers) {
  let texte;
  try { texte = readFileSync(join(racine, f), "utf8"); } catch { illisibles++; console.log(`ILLISIBLE  ${f}`); continue; }
  for (const [nom, motif] of MOTIFS) {
    if (f === "outils/verifier-secrets.mjs") continue;
    const m = texte.match(motif);
    if (m) { trouves++; console.log(`SECRET PROBABLE  ${f} : ${nom} (${m[0].slice(0, 8)}…)`); }
  }
}
console.log(`${fichiers.length} fichier(s) contrôlé(s), ${trouves} secret(s) probable(s).`);
if (illisibles) console.log(`${illisibles} fichier(s) illisible(s) : non contrôlé(s).`);
// Limites connues : ce contrôle ne voit ni l'historique, ni les images, ni les noms ou chiffres réels. La relecture reste nécessaire.
process.exit(trouves || illisibles ? 1 : 0);
