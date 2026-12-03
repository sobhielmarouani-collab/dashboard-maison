// Copie l'interface dans essai/public pour que SIGMA TEST la serve lui-même.
// Le fichier sw.js n'est pas copié : pas de mise en cache hors connexion dans l'essai, pour toujours voir la dernière version.
import { cpSync, mkdirSync, rmSync, existsSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const ici = dirname(fileURLToPath(import.meta.url));
const racine = join(ici, "..", "..");
const sortie = join(ici, "public");
rmSync(sortie, { recursive: true, force: true });
mkdirSync(sortie, { recursive: true });
for (const f of ["index.html", "analytique.html", "suivi.html", "manifest.webmanifest", "logo-signature.png", "sigma-5.jpg", "sigma-directeur-2.jpg", "sigma-conducteur.png", "sigma-administratif.png", "sigma-chef-chantier.png", "icones"]) {
  if (existsSync(join(racine, f))) cpSync(join(racine, f), join(sortie, f), { recursive: true });
}
// page de sauvegarde chiffrée : elle n'existe que dans SIGMA TEST
cpSync(join(ici, "sauvegarde.html"), join(sortie, "sauvegarde.html"));
console.log("Interface copiée pour SIGMA TEST.");
