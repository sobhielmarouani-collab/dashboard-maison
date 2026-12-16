import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { createHash } from "node:crypto";
import { Miniflare, convertV4MiniflareOptions } from "miniflare";

const baseEssai = process.env.SIGMA_BASE_BANC ?? "principal";

const worker = await readFile(process.argv[2], "utf8");
const inventaire = await readFile(new URL("../../src/essai/jeu-l5.js", import.meta.url), "utf8");
const origine = "https://sigma-test.sobhi-elmarouani.workers.dev";
const jeu = JSON.parse(await readFile(new URL("../../essai/jeux/l5-r5-direction-taches.json", import.meta.url), "utf8"));
const direction = jeu.direction;
const chef = jeu.chef.email;
const jetonDirection = "session-fictive-direction-l5";
const jetonChef = "session-fictive-chef-l5";
const sessionBis = "session-fictive-direction-bis";
const hash = (texte) => createHash("sha256").update(texte).digest("hex");

const bancScript = `
import worker, { Coffre } from "./worker.js";
import { instantaneR5 } from "./jeu.js";
let approuve;
export class CoffreBanc extends Coffre {
  initialiser(sessions, jeu) {
    for (const [empreinte, email] of sessions) this.sql.exec("INSERT INTO sessions VALUES (?, ?, ?)",
      empreinte, email, Date.now() + 600000);
    this.sql.exec("INSERT INTO comptes VALUES (?, ?, 'chef', 1, '{}', 0, 0)", jeu.chef.email, jeu.chef.nom);
    this.sql.exec("INSERT INTO taches (texte,auteur,pour,cree,modifie) VALUES (?,?,?,?,?)", jeu.tache.texte, jeu.direction, jeu.chef.email, jeu.tache.cree, jeu.tache.modifie);
    this.sql.exec("INSERT INTO reglages VALUES ('alertes:dernier',?)", jeu.traceurTechnique);
    return instantaneR5(this.sql);
  }
  modifier(type) {
    if (type === "technique") this.sql.exec("UPDATE reglages SET valeur = 'TRACEUR-TECHNIQUE-MODIFIE' WHERE cle = 'alertes:dernier'");
    if (type === "mutation") this.sql.exec("UPDATE taches SET texte = 'modifié'");
    if (type === "retablir") this.sql.exec("UPDATE taches SET texte = 'TRACEUR-METIER'");
    if (type === "expirer") this.sql.exec("UPDATE l5_attentes SET echeance = 0 WHERE etat = 'attente'");
    if (type === "reglage-inconnu") this.sql.exec("INSERT INTO reglages VALUES ('inconnu','fiche')");
  }
}
export default {
  async fetch(requete, env, ctx) {
    const chemin = new URL(requete.url).pathname;
    const coffre = env.COFFRE.get(env.COFFRE.idFromName(${JSON.stringify(baseEssai)}));
    if (chemin === "/_banc/initialiser") {
      const { sessions, jeu } = await requete.json();
      const etat = await coffre.initialiser(sessions, jeu);
      const hache = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(etat));
      const calculee = Array.from(new Uint8Array(hache), o => o.toString(16).padStart(2, "0")).join("");
      if (calculee !== jeu.empreinteMetier) return Response.json({ calculee }, { status: 409 });
      approuve = jeu.empreinteMetier;
      return Response.json({ etat });
    }
    const vue = { COFFRE: env.COFFRE, MODE_TEST: "1", BASE_ESSAI: ${JSON.stringify(baseEssai)},
      ORIGINES_AUTORISEES: "${origine}", ADRESSES_AUTORISEES: "${direction}",
      CLE_ETAT_ESSAI: "fictive-locale-".repeat(4),
      ASSETS: { fetch: async () => new Response(null, { status: 404 }) },
      L5_JEU_APPROUVE: approuve, L5_JUSQU: new Date(Date.now() + 600000).toISOString() };
    if (chemin === "/_banc/modifier") {
      await coffre.modifier(await requete.text());
      return new Response(null, { status: 204 });
    }
    if (chemin === "/_banc/cron") {
      await worker.scheduled({}, vue, ctx);
      return new Response(null, { status: 204 });
    }
    return worker.fetch(requete, vue, ctx);
  },
};
`;
let sorties = 0;
const banc = new Miniflare(convertV4MiniflareOptions({
  modules: [
    { type: "ESModule", path: "banc.js", contents: bancScript },
    { type: "ESModule", path: "worker.js", contents: worker },
    { type: "ESModule", path: "jeu.js", contents: inventaire },
  ],
  compatibilityDate: "2026-11-01",
  bindings: { MODE_TEST: "1", CLE_ETAT_ESSAI: "fictive-locale-".repeat(4) },
  durableObjects: { COFFRE: { className: "CoffreBanc", useSQLite: true } },
  outboundService: { node: () => { sorties++; return new Response(null, { status: 502 }); } },
}));

try {
  const appeler = (chemin, corps, jeton = jetonDirection) => banc.dispatchFetch(origine + chemin, {
    method: corps === undefined ? "GET" : "POST", body: corps === undefined ? undefined : JSON.stringify(corps),
    headers: { Origin: origine, ...(jeton && { Authorization: `Bearer ${jeton}` }) },
  });
  const faire = async (operation, corps, statut = 200, jeton) => {
    const r = await appeler("/essai/l5/" + operation, corps, jeton);
    const texte = await r.text();
    assert.equal(r.status, statut, `${operation} : ${texte}`);
    return JSON.parse(texte);
  };
  const changer = (type) => banc.dispatchFetch(origine + "/_banc/modifier", { method: "POST", body: type });

  const initialisation = await appeler("/_banc/initialiser", {
    jeu, sessions: [[hash(jetonDirection), direction], [hash(jetonChef), chef], [hash(sessionBis), direction]],
  });
  const { etat, calculee } = await initialisation.json();
  assert.equal(initialisation.status, 200, `Empreinte calculée : ${calculee}`);
  assert.equal(hash(etat), jeu.empreinteMetier);
  console.log("L5-R5 — Empreinte du jeu fictif :", hash(etat));
  assert.match(etat, /TRACEUR-METIER/);
  assert.doesNotMatch(etat, /TRACEUR-TECHNIQUE/);
  const ouverture = { minutes: 5, plafond: 2 };
  await faire("ouvrir", ouverture, 401, null);
  await faire("ouvrir", ouverture, 403, jetonChef);
  const { seance } = await faire("ouvrir", ouverture, 201);
  await faire("ouvrir", ouverture, 409);
  await changer("technique");
  const attente = await faire("preparer", { seance, phrase: "TRACEUR-NAVIGATEUR", etat: "TRACEUR-NAVIGATEUR" });
  const ref = { seance, id: attente.id };
  await faire("consulter", ref, 409, sessionBis);
  const vue = await faire("consulter", ref);
  assert.equal(hash(vue.corps), attente.empreinte);
  assert.match(vue.corps, /TRACEUR-METIER/);
  assert.doesNotMatch(vue.corps, /TRACEUR-NAVIGATEUR|TRACEUR-TECHNIQUE/);
  for (const chemin of ["/essai/export", "/essai/etat"]) {
    const inspection = await appeler(chemin);
    assert.equal(inspection.status, 200);
    const donnees = await inspection.json();
    const masquee = donnees.tables.find((t) => t.nom === "l5_morceaux");
    assert.equal(masquee.lignes, 1);
    assert.deepEqual(masquee.colonnes, []);
    assert.deepEqual(masquee.donnees ?? [], []);
  }

  const confirmation = { ...ref, empreinteCourte: attente.empreinte.slice(0, 12), nombre: 1 };
  await faire("confirmer", { ...confirmation, nombre: 2 }, 400);
  await faire("confirmer", { ...confirmation, empreinteCourte: "000000000000" }, 409);
  const autorisation = await faire("confirmer", confirmation);
  await faire("confirmer", confirmation, 409);
  await changer("mutation");
  await faire("preparer", { seance }, 409);
  await faire("envoyer", { ...ref, ...autorisation }, 409);
  await changer("retablir");
  assert.deepEqual(await faire("envoyer", { ...ref, ...autorisation }), { envoyee: true, transport: "fictif", statut: 200 });
  await faire("envoyer", { ...ref, ...autorisation }, 409);

  const echue = await faire("preparer", { seance });
  await changer("expirer");
  const cron = await appeler("/_banc/cron");
  assert.equal(cron.status, 204);
  await faire("consulter", { seance, id: echue.id }, 409);
  const aFermer = await faire("preparer", { seance });
  await faire("fermer", { seance }, 409, sessionBis);
  assert.deepEqual(await faire("fermer", { seance }), { fermee: true });
  await faire("consulter", { seance, id: aFermer.id }, 409);
  const final = await (await appeler("/essai/etat")).json();
  assert.equal(final.tables.find((t) => t.nom === "l5_morceaux").lignes, 0);
  await changer("reglage-inconnu");
  const nouvelle = await faire("ouvrir", ouverture, 201);
  await faire("preparer", { seance: nouvelle.seance }, 409);
  assert.equal(sorties, 0);
  console.log("L5 routes — Direction propriétaire, relecture, confirmation unique, masquage, mutation R5, purge programmée et clôture vérifiés sur le Worker construit. Aucune sortie réseau.");
} finally {
  await banc.dispose();
}
