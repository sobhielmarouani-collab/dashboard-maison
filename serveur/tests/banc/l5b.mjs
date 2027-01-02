import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { readFile, writeFile } from "node:fs/promises";
import { Miniflare, convertV4MiniflareOptions } from "miniflare";

const baseEssai = process.env.SIGMA_BASE_BANC ?? "principal";

const origine = "https://sigma-test.sobhi-elmarouani.workers.dev";
const proprietaire = "direction@example.invalid";
const jeton = (profil) => "session-fictive-l5b-" + profil;
const empreinte = (valeur) => createHash("sha256").update(valeur).digest("hex");
const profils = ["chef", "conducteur", "secretaire", "direction"];
const page = await readFile(new URL("../../essai/public/voir-comme.html", import.meta.url), "utf8");
const exemple = {};
const comptes = profils.map((profil) => ({
  profil, email: profil + "@example.com", empreinte: empreinte(jeton(profil)),
}));
const script = `
import worker, { Coffre } from "./worker.js";
export class CoffreBanc extends Coffre {
  initialiser({ comptes, proprietaire, empreinte }) {
    const fin = Date.now() + 600000;
    this.creerSession(empreinte, proprietaire, fin);
    for (const compte of comptes) {
      this.ecrireCompte(compte.email, compte.profil === "chef" ? "Camille — compte fictif" : "Profil fictif", compte.profil, true, "{}");
      this.creerSession(compte.empreinte, compte.email, fin);
    }
    for (const { email } of comptes) {
      this.sql.exec("INSERT INTO taches (texte,auteur,pour,cree,modifie) VALUES (?,?,?,?,?)",
        email === "chef@example.com" ? "[ESSAI] Vérifier le coffrage du plancher" : "Tâche fictive " + email, proprietaire, email, 0, 0);
    }
  }
  mesurer() { return this.sql.exec("SELECT total_changes() AS total").one().total; }
}
export default {
  async fetch(requete, env, ctx) {
    const chemin = new URL(requete.url).pathname;
    const base = env.COFFRE.get(env.COFFRE.idFromName(${JSON.stringify(baseEssai)}));
    if (chemin === "/_banc/init") { await base.initialiser(await requete.json()); return new Response(null, { status: 204 }); }
    if (chemin === "/_banc/mesurer") return Response.json(await base.mesurer());
    return worker.fetch(requete, { ...env, ASSETS: { fetch: async (req) => new URL(req.url).pathname === "/voir-comme.html"
      ? new Response(${JSON.stringify(page)}, { headers: { "Content-Type": "text/html; charset=utf-8" } })
      : new Response(null, { status: 404 }) } }, ctx);
  },
};
`;
let sorties = 0;
const banc = new Miniflare(convertV4MiniflareOptions({
  modules: [
    { type: "ESModule", path: "banc.js", contents: script },
    { type: "ESModule", path: "worker.js", contents: await readFile(process.argv[2], "utf8") },
  ],
  compatibilityDate: "2026-11-01",
  bindings: { MODE_TEST: "1", BASE_ESSAI: baseEssai, ORIGINES_AUTORISEES: origine, ADRESSES_AUTORISEES: proprietaire },
  durableObjects: { COFFRE: { className: "CoffreBanc", useSQLite: true } },
  outboundService: { node: () => { sorties++; return new Response(null, { status: 502 }); } },
}));
try {
  function appeler(chemin, profil = "proprietaire", options = {}) {
    return banc.dispatchFetch(origine + chemin, {
      ...options, headers: { Origin: origine, ...(profil && { Authorization: "Bearer " + jeton(profil) }) },
    });
  }
  const initialisation = await appeler("/_banc/init", null, {
    method: "POST", body: JSON.stringify({ comptes, proprietaire, empreinte: empreinte(jeton("proprietaire")) }),
  });
  assert.equal(initialisation.status, 204);
  const mesure = async () => (await appeler("/_banc/mesurer")).json();
  const avant = await mesure();
  const ecran = await appeler("/voir-comme.html", null);
  assert.equal(ecran.status, 200);
  assert.match(await ecran.text(), /<h1>Voir comme<\/h1>/);
  assert.match(ecran.headers.get("Content-Security-Policy"), /script-src 'self' 'sha256-/);
  const annuaire = async (profil) => appeler("/essai/voir-comme?vue=profils", profil);
  assert.equal((await annuaire(null)).status, 401);
  assert.equal((await annuaire("chef")).status, 403);
  const liste = await annuaire("proprietaire");
  assert.equal(liste.status, 200);
  exemple.profils = await liste.json();
  assert.deepEqual(exemple.profils.comptes.map(({ profil }) => profil).sort(), ["chef", "conducteur", "secretaire"]);
  const chemin = (cible, vue = "taches") => "/essai/voir-comme?" + new URLSearchParams({ cible, vue });
  const chef = chemin("chef@example.com");
  assert.equal((await appeler(chef, null)).status, 401);
  assert.equal((await appeler(chef, "chef")).status, 403);
  assert.equal((await appeler(chef, "direction")).status, 403);
  assert.equal((await appeler(chef, "proprietaire", { method: "POST" })).status, 405);
  assert.equal((await appeler(chemin("direction@example.com"))).status, 403);
  assert.equal((await appeler(chemin("chef@example.invalid"))).status, 400);
  assert.equal((await appeler(chemin("chef@example.com", "assistant"))).status, 400);
  for (const profil of profils.filter((p) => p !== "direction")) {
    for (const vue of ["taches", "partage", "analytique", "suivi", "alertes"]) {
      const reel = await appeler("/" + vue, profil);
      const apercu = await appeler(chemin(profil + "@example.com", vue));
      assert.equal(apercu.status, reel.status, `${profil} ${vue}`);
      if (reel.ok) {
        const donnees = await apercu.json();
        assert.deepEqual(donnees, await reel.json(), `${profil} ${vue}`);
        if (profil === "chef") exemple[vue] = { ok: true, donnees };
      }
      else {
        assert.equal(reel.status, 403, `${profil} ${vue}`);
        if (profil === "chef") exemple[vue] = { ok: false, donnees: await apercu.json() };
      }
    }
  }
  assert.equal(await mesure(), avant);
  assert.equal(sorties, 0);
  if (process.env.SIGMA_L5B_EXEMPLE) {
    await writeFile(process.env.SIGMA_L5B_EXEMPLE, JSON.stringify(exemple, null, 2) + "\n");
  }
  console.log("L5b — page et CSP, sélecteur Direction, 15 comparaisons de profils, 9 refus, zéro écriture et zéro sortie réseau.");
} finally {
  await banc.dispose();
}
