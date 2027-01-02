// Contrôle simple, sans IA : chaque bloc <script> des pages de l'interface doit être du JavaScript valide.
// Lancement : node outils/verifier-interface.mjs
import { readFileSync, writeFileSync, mkdtempSync } from "node:fs";
import { spawnSync } from "node:child_process";
import { tmpdir } from "node:os";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";

const racine = join(dirname(fileURLToPath(import.meta.url)), "..");
const dossier = mkdtempSync(join(tmpdir(), "sigma-interface-"));
let erreurs = 0;
for (const page of ["index.html", "analytique.html", "suivi.html", "prorata.html", "facturation.html", "offres.html", "personnel.html"]) {
  const html = readFileSync(join(racine, page), "utf8");
  const blocs = [...html.matchAll(/<script(?![^>]*\bsrc=)[^>]*>([\s\S]*?)<\/script>/g)].map((m) => m[1]).filter((b) => b.trim());
  blocs.forEach((bloc, i) => {
    const fichier = join(dossier, `${page}-${i}.js`);
    writeFileSync(fichier, bloc);
    const r = spawnSync(process.execPath, ["--check", fichier], { encoding: "utf8" });
    if (r.status !== 0) { erreurs++; console.log(`ERREUR  ${page}, bloc ${i + 1}\n${(r.stderr || "").split("\n").slice(0, 6).join("\n")}`); }
  });
  console.log(`${page} : ${blocs.length} bloc(s) de script contrôlé(s)`);
}
process.exit(erreurs ? 1 : 0);
