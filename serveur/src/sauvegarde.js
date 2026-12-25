/*
 * Sauvegarde de la base, lue par morceaux par la page sauvegarde.html. Lecture seule.
 * La base ne sort jamais d'un bloc : chaque appel reste court. Le repère change dès qu'une ligne est écrite ou que
 * l'objet redémarre ; la page recommence si deux morceaux n'ont pas le même.
 */
const TAILLE_MORCEAU = 1_000_000;
// Accès en cours et jetons Google : inutiles après une restauration (chacun se reconnecte), dangereux dans un fichier.
const SANS_LIGNES = ["sessions", "demandes", "propositions", "agenda_google"];

const exposable = (v) => (v instanceof ArrayBuffer ? { binaire: btoa(String.fromCharCode(...new Uint8Array(v))) } : v);
const objets = (sql) => sql.exec("SELECT type, name, sql FROM sqlite_master WHERE sql IS NOT NULL ORDER BY rowid").toArray()
  .filter((o) => !/^(_cf_|sqlite_)/.test(o.name));

export const repere = (sql, vie) => `${vie}:${sql.exec("SELECT total_changes() AS n").one().n}`;

export function plan(sql) {
  const tous = objets(sql);
  let numerotation = [];
  try { numerotation = sql.exec("SELECT name, seq FROM sqlite_sequence ORDER BY name").toArray(); } catch { /* aucune table numérotée */ }
  return {
    tables: tous.filter((o) => o.type === "table").map((t) => ({
      nom: t.name, sql: t.sql, exclue: SANS_LIGNES.includes(t.name),
      colonnes: sql.exec(`PRAGMA table_info("${t.name}")`).toArray().map((c) => c.name),
      lignes: SANS_LIGNES.includes(t.name) ? 0 : sql.exec(`SELECT COUNT(*) AS n FROM "${t.name}"`).one().n,
    })),
    index: tous.filter((o) => o.type === "index").map((o) => o.sql),
    numerotation,
  };
}

/* Lignes suivant le rang « apres ». suite : rang à redemander, ou null quand la table est finie. */
export function morceau(sql, table, apres) {
  if (SANS_LIGNES.includes(table) || !objets(sql).some((o) => o.type === "table" && o.name === table)) return null;
  const lignes = [];
  let taille = 0, suite = null;
  for (const { _rang, ...ligne } of sql.exec(`SELECT rowid AS _rang, * FROM "${table}" WHERE rowid > ? ORDER BY rowid`, apres)) {
    const valeurs = Object.values(ligne).map(exposable);
    lignes.push(valeurs);
    taille += JSON.stringify(valeurs).length;
    if (taille >= TAILLE_MORCEAU) { suite = _rang; break; }
  }
  return { lignes, suite };
}
