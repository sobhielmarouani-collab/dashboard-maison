// Contrôle une sauvegarde de SIGMA et la restaure dans une base SQLite neuve, sur ce poste. Ne contacte aucun serveur.
// Usage : node outils/restaurer-sauvegarde.mjs <sauvegarde> [<base neuve.sqlite>]
// La phrase secrète est demandée sans être affichée (un script peut la fournir dans SIGMA_PHRASE).
// La base obtenue est en clair : la garder hors du dépôt et la supprimer après usage.
import { closeSync, createReadStream, openSync, unlinkSync } from "node:fs";
import { DatabaseSync } from "node:sqlite";
import { pathToFileURL } from "node:url";
import { lireSauvegarde } from "../sauvegarde.js";

const nom = (n) => { if (!/^[a-z][a-z0-9_]*$/.test(n)) throw new Error("Nom de table ou de colonne inattendu."); return `"${n}"`; };
const valeur = (v) => (v && typeof v === "object" ? Buffer.from(v.binaire, "base64") : v);

export async function restaurer(source, phrase, chemin) {
  closeSync(openSync(chemin, "wx")); // jamais d'écrasement d'une base existante
  const db = new DatabaseSync(chemin);
  try {
    db.exec("BEGIN");
    let plan;
    const ajouts = new Map();
    const resume = await lireSauvegarde(source, phrase, (m) => {
      if (m.plan) {
        plan = m.plan;
        for (const t of plan.tables) {
          if (!/^CREATE TABLE /i.test(t.sql)) throw new Error("Structure inattendue.");
          db.exec(t.sql);
          ajouts.set(t.nom, db.prepare(`INSERT INTO ${nom(t.nom)} (${t.colonnes.map(nom)}) VALUES (${t.colonnes.map(() => "?")})`));
        }
      } else for (const l of m.lignes) ajouts.get(m.table).run(...l.map(valeur));
    });
    for (const sql of plan.index) db.exec(sql);
    if (plan.numerotation.length) db.exec("DELETE FROM sqlite_sequence");
    for (const { name, seq } of plan.numerotation) db.prepare("INSERT INTO sqlite_sequence (name, seq) VALUES (?, ?)").run(name, seq);
    for (const t of plan.tables) if (db.prepare(`SELECT COUNT(*) AS n FROM ${nom(t.nom)}`).get().n !== t.lignes) throw new Error(`Table ${t.nom} incomplète.`);
    if (db.prepare("PRAGMA integrity_check").get().integrity_check !== "ok") throw new Error("Contrôle d'intégrité en échec.");
    db.exec("COMMIT");
    db.close();
    return resume;
  } catch (e) {
    db.close();
    unlinkSync(chemin);
    throw e;
  }
}

function demanderPhrase() {
  const { stdin, stderr } = process;
  if (!stdin.isTTY) throw new Error("Phrase secrète absente.");
  stderr.write("Phrase secrète (non affichée) : ");
  stdin.setRawMode(true).setEncoding("utf8").resume();
  return new Promise((ok, non) => {
    let phrase = "";
    const finir = (suite) => { stdin.setRawMode(false).pause().removeListener("data", lire); stderr.write("\n"); suite(); };
    const lire = (touches) => {
      for (const t of touches) {
        if (t === "\r" || t === "\n") return finir(() => ok(phrase));
        if (t === "\u0003") return finir(() => non(new Error("Abandon.")));
        phrase = t === "\b" || t === "\u007f" ? [...phrase].slice(0, -1).join("") : phrase + t;
      }
    };
    stdin.on("data", lire);
  });
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const [fichier, base] = process.argv.slice(2);
  if (!fichier) { console.error("Usage : node outils/restaurer-sauvegarde.mjs <sauvegarde> [<base neuve.sqlite>]"); process.exit(2); }
  try {
    const phrase = process.env.SIGMA_PHRASE || (await demanderPhrase()), texte = createReadStream(fichier, "utf8");
    const r = base ? await restaurer(texte, phrase, base) : await lireSauvegarde(texte, phrase, () => {});
    console.log(`Sauvegarde du ${r.quand} : complète, ${r.tables} tables, ${r.lignes} lignes.${base ? ` Restaurée dans ${base}.` : ""}`);
  } catch (e) { console.error(e.message); process.exit(1); }
}
