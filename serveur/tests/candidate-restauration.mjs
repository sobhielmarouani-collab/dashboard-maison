import assert from "node:assert/strict";
import { readFileSync, writeFileSync } from "node:fs";
import { basename, join } from "node:path";
import { pathToFileURL } from "node:url";
import { ouvrir } from "../../outils/dechiffrer-sauvegarde-essai.mjs";
import { baseMemoire } from "./base-memoire.mjs";

const encode = texte => new TextEncoder().encode(texte);
const b64 = octets => Buffer.from(octets).toString("base64");

async function sauvegarder(exportTest, phrase, chemin) {
  const sel = crypto.getRandomValues(new Uint8Array(16));
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const iterations = 600_000;
  const brut = await crypto.subtle.importKey("raw", encode(phrase), "PBKDF2", false, ["deriveKey"]);
  const cle = await crypto.subtle.deriveKey({ name: "PBKDF2", hash: "SHA-256", salt: sel, iterations },
    brut, { name: "AES-GCM", length: 256 }, false, ["encrypt"]);
  const donnees = await crypto.subtle.encrypt({ name: "AES-GCM", iv }, cle, encode(JSON.stringify(exportTest)));
  writeFileSync(chemin, JSON.stringify({
    format: "sigma-test-export-chiffre-1", algorithme: "AES-256-GCM", base: exportTest.base.nom, quand: exportTest.quand,
    derivation: { nom: "PBKDF2", hachage: "SHA-256", iterations, sel: b64(sel) }, iv: b64(iv), donnees: b64(donnees),
  }), { flag: "wx" });
}

function restaurerFixture(m, exportTest, { sansLotB = false } = {}) {
  assert.equal(exportTest.base.nom, "recette-lot-b");
  const schemas = new Set(m.sql.exec("SELECT name FROM sqlite_master WHERE type='table'").toArray().map(r => r.name));
  const nom = identifiant => {
    assert.match(identifiant, /^[a-z][a-z0-9_]*$/);
    return '"' + identifiant + '"';
  };
  m.ctx.storage.transactionSync(() => {
    for (const t of exportTest.tables) {
      if (sansLotB && t.nom === "lot_b_documents") continue;
      assert.ok(schemas.has(t.nom));
      if (t.masque) {
        assert.deepEqual(t.donnees, [], "une table masquée ne reprend pas de lignes");
        continue;
      }
      const colonnes = m.sql.exec("PRAGMA table_info(" + nom(t.nom) + ")").toArray().map(r => r.name);
      assert.deepEqual(t.colonnes.map(c => c.nom), colonnes);
      assert.equal(t.lignes, t.donnees.length);
      m.sql.exec("DELETE FROM " + nom(t.nom));
      const sql = "INSERT INTO " + nom(t.nom) + " (" + colonnes.map(nom).join(",") + ") VALUES (" +
        colonnes.map(() => "?").join(",") + ")";
      for (const valeurs of t.donnees) m.sql.exec(sql, ...valeurs);
    }
    for (const n of exportTest.numerotation) {
      assert.ok(schemas.has(n.table) && Number.isInteger(n.dernier));
      m.sql.exec("DELETE FROM sqlite_sequence WHERE name = ?", n.table);
      m.sql.exec("INSERT INTO sqlite_sequence (name, seq) VALUES (?, ?)", n.table, n.dernier);
    }
  });
  assert.equal(m.sql.exec("PRAGMA integrity_check").one().integrity_check, "ok");
}

export async function repeterCandidate({ dossier, cheminAncien, exportTest, env, Coffre, worker, consulter, ouvrirSession }) {
  const chemin = join(dossier, "lot-ab-fictif.sauvegarde.json");
  const phrase = "phrase-fictive-" + crypto.randomUUID();
  await sauvegarder(exportTest, phrase, chemin);
  const octets = readFileSync(chemin);
  await assert.rejects(ouvrir(octets, "phrase volontairement incorrecte"));
  const altere = JSON.parse(octets);
  const contenu = Buffer.from(altere.donnees, "base64");
  contenu[0] ^= 1;
  altere.donnees = b64(contenu);
  await assert.rejects(ouvrir(encode(JSON.stringify(altere)), phrase));
  const sauvegarde = await ouvrir(octets, phrase);
  assert.deepEqual(sauvegarde.mauvaises, []);

  const original = join(dossier, "restauration-locale.sqlite");
  let m = baseMemoire(original);
  new Coffre(m.ctx, env);
  restaurerFixture(m, sauvegarde.x);
  assert.equal(m.sql.exec("SELECT COUNT(*) AS n FROM sessions").one().n, 0);
  m.fermer();
  m = baseMemoire(original);
  try {
    let c = new Coffre(m.ctx, env);
    const apres = await c.essaiLire(true, "recette-lot-b");
    const sansMasque = x => x.tables.filter(t => !t.masque).map(t => [t.nom,t.lignes,t.empreinte]);
    assert.deepEqual(sansMasque(apres), sansMasque(exportTest));
    await ouvrirSession(c);
    await consulter(worker, c, "recette-lot-b", true);

    const ancienne = await import(pathToFileURL(cheminAncien).href);
    const erreurBase = await ancienne.default.fetch(new Request("http://127.0.0.1/config"), {
      MODE_TEST: "1", BASE_ESSAI: "recette-lot-b", COFFRE: {
        idFromName: () => { throw Error("Le retour du code seul ne doit ouvrir aucune base."); },
      },
    });
    assert.equal(erreurBase.status, 503);

    // Revenir au couple version A + base A, sans remapper recette-a4 vers la base A+B.
    const envAncien = { ...env, BASE_ESSAI: "recette-a4", ANTHROPIC_API_KEY: undefined, GOOGLE_TTS_CLE: undefined };
    const avantRetour = m.sql.exec("SELECT * FROM lot_b_documents ORDER BY rowid").toArray();
    const baseA = baseMemoire(join(dossier, "retour-a-isole.sqlite"));
    try {
      const coffreA = new ancienne.Coffre(baseA.ctx, envAncien);
      restaurerFixture(baseA, sauvegarde.x, { sansLotB: true });
      await ouvrirSession(coffreA);
      await consulter(ancienne.default, coffreA, "recette-a4", false);
      assert.equal(baseA.sql.exec("SELECT name FROM sqlite_master WHERE name = 'lot_b_documents'").toArray().length, 0);
    } finally { baseA.fermer(); }
    assert.deepEqual(m.sql.exec("SELECT * FROM lot_b_documents ORDER BY rowid").toArray(), avantRetour);
    c = new Coffre(m.ctx, env);
    await consulter(worker, c, "recette-lot-b", true);
    console.log("Sauvegarde " + basename(chemin) + " · SHA-256 " + sauvegarde.empreinteFichier);
    console.log("Restauration : " + sansMasque(apres).length + " tables contrôlées par empreinte. Retour A sur une base A indépendante, puis A+B : données intactes. Code A seul avec la base B refusé.");
  } finally { m.fermer(); }
}
