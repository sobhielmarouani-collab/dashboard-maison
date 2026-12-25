// Outil de test : une vraie base SQLite en mémoire, présentée comme celle d'un Durable Object (sql.exec, toArray, one).
import { DatabaseSync } from "node:sqlite";

export function baseMemoire(chemin = ":memory:") {
  const db = new DatabaseSync(chemin);
  const exec = (requete, ...valeurs) => {
    let lignes = [];
    if (!valeurs.length && /;\s*\S/.test(requete.trim())) db.exec(requete); // plusieurs instructions d'un coup : la création des tables
    else lignes = db.prepare(requete).all(...valeurs).map((l) => ({ ...l }));
    return { toArray: () => lignes, one: () => lignes[0], [Symbol.iterator]: () => lignes[Symbol.iterator]() };
  };
  const transactionSync = fn => {
    db.exec("BEGIN");
    try {
      const resultat = fn();
      db.exec("COMMIT");
      return resultat;
    } catch (e) {
      db.exec("ROLLBACK");
      throw e;
    }
  };
  return { fermer: () => db.close(), sql: { exec }, ctx: { storage: { sql: { exec }, transactionSync }, id: { toString: () => "identifiant-de-test" } }, ecritures: () => db.prepare("SELECT total_changes() AS n").get().n };
}
