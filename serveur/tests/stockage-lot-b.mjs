import { mkdirSync, readFileSync, renameSync, writeFileSync, rmSync, openSync, closeSync, fsyncSync } from "node:fs";
import { dirname } from "node:path";
import { randomUUID } from "node:crypto";

export function ouvrirStockageLotB(chemin, construire) {
  let etat = { rapports: { rapports: [], avis: [] }, pointages: [], signalements: [] };
  try {
    const sauvegarde = JSON.parse(readFileSync(chemin, "utf8"));
    if (sauvegarde.version !== 1 || !Array.isArray(sauvegarde.etat?.rapports?.rapports) ||
        !Array.isArray(sauvegarde.etat?.rapports?.avis) || !Array.isArray(sauvegarde.etat?.pointages) ||
        !Array.isArray(sauvegarde.etat?.signalements)) {
      throw Error("Format de stockage du lot B incompatible.");
    }
    etat = sauvegarde.etat;
  } catch (e) {
    if (e.code !== "ENOENT") throw e;
  }
  mkdirSync(dirname(chemin), { recursive: true });

  return {
    traiter(url, qui, methode, corps) {
      const registres = construire(methode === "POST" ? structuredClone(etat) : etat);
      const resultat = registres.routes.get(url).traiter(qui, methode, corps);
      if (methode !== "POST" || resultat.status >= 300) return resultat;

      const suivant = registres.exporter();
      const temporaire = chemin + "." + randomUUID() + ".tmp";
      try {
        const fichier = openSync(temporaire, "wx");
        try {
          writeFileSync(fichier, JSON.stringify({ version: 1, etat: suivant }));
          fsyncSync(fichier);
        } finally { closeSync(fichier); }
        renameSync(temporaire, chemin);
      } catch (e) {
        try { rmSync(temporaire, { force: true }); } catch { /* Le fichier courant reste intact. */ }
        console.error("[lot B] Enregistrement local impossible :", e.code || e.message);
        return { status: 500, data: { message: "Enregistrement local impossible. La modification n’a pas été appliquée." } };
      }
      etat = suivant;
      return resultat;
    },
  };
}
