// Inventaire versionné du schéma, migrations comprises.
export const COLONNES_R5 = Object.freeze({
  adm_historique: ["id", "piece", "chantier", "quand", "qui", "action", "detail"],
  adm_pieces: ["id", "chantier", "type", "libelle", "tiers", "etat", "date", "echeance", "prevue", "effective", "lien", "drive_id", "note", "cree", "modifie", "par", "retenue"],
  agenda_commun: ["id", "titre", "genre", "chantier", "debut", "fin", "lieu", "participants", "auteur", "cree", "modifie"],
  agenda_google: ["email", "chiffre", "relie", "portee"],
  alertes: ["cle", "pour", "categorie", "source", "objet", "chantier", "niveau", "titre", "detail", "echeance", "etat", "jalon", "reporte", "remontee", "depuis", "cree", "modifie"],
  alertes_historique: ["id", "cle", "pour", "quand", "qui", "action", "detail"],
  an_factures: ["id", "hash", "fichier", "taille", "fournisseur", "cle", "numero", "date", "type", "total_ht", "total_ttc", "etat", "auto", "motifs", "lignes", "remarque", "cree", "maj", "par", "suivi"],
  an_fiches: ["id", "adresse", "reference", "alias", "marche", "budgets", "archive"],
  an_fichiers: ["hash", "n", "donnee"],
  an_historique: ["id", "facture", "quand", "qui", "action", "detail"],
  an_regles: ["cle", "fournisseur", "chantier", "categorie"],
  appels_offres: ["id", "donnees", "version", "modifie", "par"],
  avis: ["id", "pour", "quand", "texte", "lu"],
  briefings: ["pour", "jour", "texte", "auteur", "indisponibles", "depuis", "cree", "lu", "versions"],
  comptes: ["email", "nom", "profil", "actif", "droits", "cree", "modifie"],
  conso: ["jour", "type", "nombre", "entree", "sortie"],
  demandes: ["email", "quand"],
  envois: ["auteur", "cle", "contenu", "quand"],
  facturation: ["cle", "donnees", "version", "modifie", "par"],
  idees: ["id", "auteur", "auteur_nom", "texte", "quand", "etat"],
  journal: ["id", "quand", "auteur", "action", "detail"],
  l5_attentes: ["id", "seance", "echeance", "empreinte", "morceaux", "longueur", "autorisation", "etat"],
  l5_morceaux: ["attente", "position", "contenu"],
  l5_seances: ["id", "proprietaire", "session", "echeance", "plafond", "compteur", "active"],
  lignes_supprimees: ["liste", "id", "quand"],
  partage: ["cle", "valeur", "modifie", "auteur"],
  personnel: ["id", "donnees", "version", "modifie", "par"],
  photos: ["id", "donnee", "modifie", "auteur"],
  preferences: ["email", "cle", "valeur"],
  propositions: ["id", "email", "donnees", "expire"],
  prorata: ["chantier", "nom", "donnees", "version", "modifie", "par"],
  prorata_historique: ["id", "chantier", "quand", "qui", "action", "detail"],
  reglages: ["cle", "valeur"],
  sessions: ["empreinte", "email", "expire"],
  taches: ["id", "texte", "auteur", "pour", "priorite", "limite", "fait", "cree", "modifie", "pris", "note", "genre", "a_valider", "renvoi", "valide_par"],
});

const COUVERTES = new Set([
  "comptes", "preferences", "partage", "taches", "idees", "photos", "avis", "journal", "briefings",
  "an_fiches", "an_factures", "an_fichiers", "an_regles", "an_historique",
  "adm_pieces", "adm_historique", "alertes", "alertes_historique", "agenda_commun",
  "prorata", "prorata_historique", "facturation", "appels_offres", "personnel",
]);
// Nées après l'approbation du jeu fictif : vides, elles n'en changent pas l'empreinte ; une seule ligne la change.
const TUES_SI_VIDES = new Set(["prorata", "prorata_historique", "facturation", "appels_offres", "personnel"]);
const EXCLUES = new Set(["sessions", "demandes", "conso", "propositions",
  "l5_seances", "l5_attentes", "l5_morceaux",
  "envois", "lignes_supprimees"]); // des numéros seulement, aucun contenu saisi
const REGLAGES_METIER = new Set(["actualites.rubriques", "analytique:parametres", "suivi:modele",
  "alertes:regles", "proactif:programme:reglages", "conso:seuil_mensuel", "alertes:comptes-a-configurer"]);
const REGLAGES_TECHNIQUES = new Set(["alertes:dernier", "proactif:programme:journal"]);

export const empreinteApprouvee = (valeur) => typeof valeur === "string" && /^[a-f0-9]{64}$/.test(valeur);

const JEUX_FICTIFS_R5 = new Set([
  "5c4cd8061baf220f65a09980d6ed8028caec81a8562592967f05879304fc1896",
]);
export const jeuFictifR5Connu = (empreinte) => JEUX_FICTIFS_R5.has(empreinte);

export function instantaneR5(sql) {
  const contenu = [];
  const tables = sql.exec("SELECT name, sql FROM sqlite_master WHERE type = 'table' ORDER BY name").toArray();
  for (const { name, sql: structure } of tables) {
    if (/^(sqlite_|_cf_)/.test(name)) continue;
    const attendues = COLONNES_R5[name];
    const colonnes = sql.exec(`PRAGMA table_info("${name}")`).toArray().map((c) => c.name);
    if (!attendues || colonnes.length !== attendues.length ||
        colonnes.some((colonne, i) => colonne !== attendues[i])) return null;
    if (EXCLUES.has(name)) continue;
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
    if (TUES_SI_VIDES.has(name) && !sql.exec(`SELECT count(*) AS nombre FROM "${name}"`).one().nombre) continue;
    // Le schéma fait partie de l'empreinte, ainsi que chaque colonne et chaque ligne.
    contenu.push([name, structure, sql.exec(`SELECT * FROM "${name}" ORDER BY rowid`).toArray()]);
  }
  return JSON.stringify(contenu, (_, valeur) => valeur instanceof ArrayBuffer
    ? Array.from(new Uint8Array(valeur)) : valeur);
}
