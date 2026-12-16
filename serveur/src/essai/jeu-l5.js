const COUVERTES = new Set([
  "comptes", "preferences", "partage", "taches", "idees", "photos", "avis", "journal", "briefings",
  "an_fiches", "an_factures", "an_fichiers", "an_regles", "an_historique",
  "adm_pieces", "adm_historique", "alertes", "alertes_historique",
]);
const EXCLUES = new Set(["sessions", "demandes", "conso", "propositions",
  "l5_seances", "l5_attentes", "l5_morceaux"]);
const REGLAGES_METIER = new Set(["actualites.rubriques", "analytique:parametres", "suivi:modele",
  "alertes:regles", "proactif:programme:reglages", "conso:seuil_mensuel", "alertes:comptes-a-configurer"]);
const REGLAGES_TECHNIQUES = new Set(["alertes:dernier", "proactif:programme:journal"]);

export const empreinteApprouvee = (valeur) => typeof valeur === "string" && /^[a-f0-9]{64}$/.test(valeur);

export function instantaneR5(sql) {
  const contenu = [];
  const tables = sql.exec("SELECT name, sql FROM sqlite_master WHERE type = 'table' ORDER BY name").toArray();
  for (const { name, sql: structure } of tables) {
    if (/^(sqlite_|_cf_)/.test(name) || EXCLUES.has(name)) continue;
    if (name === "agenda_google") {
      if (sql.exec("SELECT count(*) AS nombre FROM agenda_google").one().nombre !== 0) return null;
      contenu.push([name, structure, []]);
      continue;
    }
    if (name === "reglages") {
      const cles = sql.exec("SELECT cle FROM reglages ORDER BY cle").toArray();
      const lignes = [];
      for (const { cle } of cles) {
        if (REGLAGES_TECHNIQUES.has(cle) || cle.startsWith("essai:") ||
            cle.startsWith("proactif:programme:essais:")) continue;
        if (!REGLAGES_METIER.has(cle) && !cle.startsWith("proactif:instantane:")) return null;
        lignes.push(sql.exec("SELECT * FROM reglages WHERE cle = ?", cle).one());
      }
      contenu.push([name, structure, lignes]);
      continue;
    }
    if (!COUVERTES.has(name)) return null;
    // Le schéma fait partie de l'empreinte, ainsi que chaque colonne et chaque ligne.
    contenu.push([name, structure, sql.exec(`SELECT * FROM "${name}" ORDER BY rowid`).toArray()]);
  }
  return JSON.stringify(contenu, (_, valeur) => valeur instanceof ArrayBuffer
    ? Array.from(new Uint8Array(valeur)) : valeur);
}
