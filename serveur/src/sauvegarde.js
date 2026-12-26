/*
 * Sauvegarde de la base, lue par morceaux par la page sauvegarde.html. Lecture seule.
 * La base ne sort jamais d'un bloc : chaque appel reste court. Le repère change dès qu'une ligne est écrite ou que
 * l'objet redémarre ; la page recommence si deux morceaux n'ont pas le même.
 */
const TAILLE_MORCEAU = 1_000_000;
// Accès en cours et jetons Google : inutiles après une restauration (chacun se reconnecte), dangereux dans un fichier.
const SANS_LIGNES = ["sessions", "demandes", "propositions", "agenda_google"];

function exposable(v) {
  if (v instanceof ArrayBuffer) {
    const o = new Uint8Array(v);
    let s = "";
    for (let i = 0; i < o.length; i += 32768) s += String.fromCharCode.apply(null, o.subarray(i, i + 32768));
    return { binaire: btoa(s) };
  }
  // au-delà, le nombre lu est déjà arrondi : mieux vaut aucune sauvegarde qu'une sauvegarde fausse
  if (typeof v === "number" && Math.abs(v) > Number.MAX_SAFE_INTEGER) throw new Error("Sauvegarde impossible : nombre trop grand.");
  return v;
}
const objets = (sql) => sql.exec("SELECT type, name, sql FROM sqlite_master WHERE sql IS NOT NULL ORDER BY rowid").toArray()
  .filter((o) => !/^(_cf_|sqlite_)/.test(o.name));

export const repere = (sql, vie) => `${vie}:${sql.exec("SELECT total_changes() AS n").one().n}`;

/* Refuse d'emblée ce que la restauration ne saurait pas refaire à l'identique. */
function verifier(sql, tous) {
  const simple = /^[a-z][a-z0-9_]*$/;
  for (const o of tous) {
    const colonnes = o.type === "table" ? sql.exec(`PRAGMA table_xinfo("${o.name}")`).toArray() : [];
    if (!["table", "index"].includes(o.type) || !simple.test(o.name) || /^CREATE VIRTUAL|WITHOUT\s+ROWID/i.test(o.sql) || colonnes.some((c) => c.hidden || !simple.test(c.name))) {
      throw new Error(`Sauvegarde impossible : « ${o.name} » n'est pas pris en charge.`);
    }
  }
}

export function plan(sql) {
  const tous = objets(sql);
  verifier(sql, tous);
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

/* Lignes suivant le rang « apres », en JSON déjà écrit : le Worker, au temps de calcul très limité, le transmet tel quel.
   suite : rang à redemander, ou null quand la table est finie. */
export function morceau(sql, table, apres, repere) {
  if (SANS_LIGNES.includes(table) || !objets(sql).some((o) => o.type === "table" && o.name === table)) return null;
  const lignes = [];
  let taille = 0, suite = null;
  for (const { _rang, ...ligne } of sql.exec(`SELECT rowid AS _rang, * FROM "${table}" WHERE rowid > ? ORDER BY rowid`, apres)) {
    const texte = JSON.stringify(Object.values(ligne).map(exposable));
    lignes.push(texte);
    taille += texte.length;
    if (taille >= TAILLE_MORCEAU) { suite = _rang; break; }
  }
  return `{"repere":${JSON.stringify(repere)},"suite":${suite},"lignes":[${lignes.join(",")}]}`;
}
