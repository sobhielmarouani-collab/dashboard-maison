import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { DatabaseSync } from "node:sqlite";
import { COLONNES_R5, instantaneR5 } from "../src/essai/jeu-l5.js";

function ouvrir() {
  const base = new DatabaseSync(":memory:");
  for (const nom of ["coffre.js", "essai/coffre-l5.js"]) {
    const source = readFileSync(new URL(`../src/${nom}`, import.meta.url), "utf8");
    base.exec(source.match(/this\.sql\.exec\(\x60([\s\S]*?)\x60\);/)[1]);
    for (const [, migration] of source.matchAll(/"(ALTER TABLE [^"]+)"/g)) base.exec(migration);
  }
  const sql = { exec: (requete, ...args) => {
    const preparee = base.prepare(requete);
    return { toArray: () => preparee.all(...args), one: () => preparee.get(...args) };
  } };
  return { base, sql };
}

test("R5 classe le schéma et détecte toute mutation d’une colonne métier testée", () => {
  const { base, sql } = ouvrir();
  try {
    const etat = JSON.parse(instantaneR5(sql));
    assert.deepEqual(Object.keys(COLONNES_R5), base.prepare(
      "SELECT name FROM sqlite_master WHERE type = 'table' AND name NOT LIKE 'sqlite_%' ORDER BY name",
    ).all().map(({ name }) => name));
    let mutations = 0;
    // vides, les tables nées après le jeu fictif n'entrent pas dans l'empreinte ; une ligne suffit à les y faire entrer
    assert.ok(!etat.some(([table]) => /^(prorata|facturation|appels_offres|personnel)/.test(table)));
    for (const table of [...etat.map(([t]) => t), "prorata", "prorata_historique", "facturation", "appels_offres", "personnel"]) {
      if (table === "agenda_google" || table === "reglages") continue;
      const colonnes = base.prepare(`PRAGMA table_info("${table}")`).all();
      const valeurs = colonnes.map(({ type }) => /INT|REAL/.test(type) ? 1 : type === "BLOB" ? Buffer.from([1]) : "TRACEUR-R5");
      base.prepare(`INSERT INTO "${table}" VALUES (${colonnes.map(() => "?").join(",")})`).run(...valeurs);
      const reference = instantaneR5(sql);
      assert.ok(reference, table);
      for (const [i, { name, type }] of colonnes.entries()) {
        base.exec("SAVEPOINT mutation");
        const suivante = /INT|REAL/.test(type) ? 2 : type === "BLOB" ? Buffer.from([2]) : "TRACEUR-R5-MODIFIE";
        assert.notDeepEqual(suivante, valeurs[i]);
        base.prepare(`UPDATE "${table}" SET "${name}" = ?`).run(suivante);
        assert.notEqual(instantaneR5(sql), reference, `${table}.${name}`);
        base.exec("ROLLBACK TO mutation; RELEASE mutation");
        mutations++;
      }
      base.exec(`DELETE FROM "${table}"`);
    }
    assert.equal(mutations, 184);
    console.log(`R5 — ${mutations} mutations indépendantes de colonnes métier détectées.`);

    let exclusions = 0;
    for (const table of ["sessions", "demandes", "conso", "propositions",
      "l5_seances", "l5_attentes", "l5_morceaux", "envois", "lignes_supprimees"]) {
      const colonnes = base.prepare(`PRAGMA table_info("${table}")`).all();
      const valeurs = colonnes.map(({ type }) => /INT|REAL/.test(type) ? 1 : type === "BLOB" ? Buffer.from([1]) : "TRACEUR-EXCLU");
      base.prepare(`INSERT INTO "${table}" VALUES (${colonnes.map(() => "?").join(",")})`).run(...valeurs);
      const empreinteSansDonneesTechniques = instantaneR5(sql);
      assert.ok(empreinteSansDonneesTechniques, table);
      for (const { name, type } of colonnes) {
        base.exec("SAVEPOINT exclusion");
        const suivante = /INT|REAL/.test(type) ? 2 : type === "BLOB" ? Buffer.from([2]) : `TRACEUR-EXCLU-${table}-${name}`;
        base.prepare(`UPDATE "${table}" SET "${name}" = ?`).run(suivante);
        assert.equal(instantaneR5(sql), empreinteSansDonneesTechniques, `${table}.${name}`);
        base.exec("ROLLBACK TO exclusion; RELEASE exclusion");
        exclusions++;
      }
      base.exec(`DELETE FROM "${table}"`);
    }
    assert.equal(exclusions, 39);
    console.log(`R5 — ${exclusions} mutations indépendantes de colonnes techniques exclues de l’empreinte.`);
    base.exec("INSERT INTO agenda_google (email,chiffre,relie) VALUES ('fictif@example.invalid','TRACEUR-AGENDA',1)");
    assert.equal(instantaneR5(sql), null);
    base.exec("DELETE FROM agenda_google");
    base.exec("INSERT INTO reglages VALUES ('alertes:dernier','TRACEUR-EXCLU')");
    const reference = instantaneR5(sql);
    base.exec("UPDATE reglages SET valeur = 'TRACEUR-EXCLU-2' WHERE cle = 'alertes:dernier'");
    assert.equal(instantaneR5(sql), reference);
    base.exec("INSERT INTO reglages VALUES ('actualites.rubriques','[]')");
    assert.notEqual(instantaneR5(sql), reference);
    base.exec("ALTER TABLE sessions ADD COLUMN non_classee TEXT");
    assert.equal(instantaneR5(sql), null);
  } finally { base.close(); }
});
