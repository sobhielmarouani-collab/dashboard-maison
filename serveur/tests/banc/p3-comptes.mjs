import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { readFile } from "node:fs/promises";
import { Miniflare, convertV4MiniflareOptions } from "miniflare";

const origine = "https://sigma-test.sobhi-elmarouani.workers.dev";
const base = process.env.SIGMA_BASE_BANC ?? "recette-validation";
const lotsAB = base === "recette-lot-b";
const route = "/essai/p3/comptes";
const direction = "direction@example.invalid";
const nonProprietaire = "direction-secondaire@example.invalid";
const jeton = "session-fictive-p3-proprietaire";
const autreJeton = "session-fictive-p3-secondaire";
const sha = (valeur) => createHash("sha256").update(valeur).digest("hex");
const liste = Object.fromEntries(["conducteur", "secretaire", "chef"].map((profil) => [profil, `${profil}@example.invalid`]));
const config = { P3_COMPTES: JSON.stringify(liste), P3_COMPTES_SHA256: sha(JSON.stringify(Object.entries(liste))) };

const script = `
import worker, { Coffre } from "./worker.js";
export class CoffreBanc extends Coffre {
  preparer() {
    this.creerSession(${JSON.stringify(sha(jeton))}, ${JSON.stringify(direction)}, Date.now() + 600000);
    this.ecrireCompte(${JSON.stringify(nonProprietaire)}, "Secondaire", "direction", true, "{}");
    this.creerSession(${JSON.stringify(sha(autreJeton))}, ${JSON.stringify(nonProprietaire)}, Date.now() + 600000);
  }
  conflit() { this.ecrireCompte(${JSON.stringify(liste.chef)}, "Existant", "chef", false, "{}"); }
  chantierExistant() { this.ecrirePartage("chantiers", "[]", "autre@example.invalid"); }
  avantProrata(nom = "[ESSAI] Secrétaire") { this.ecrireCompte(${JSON.stringify(liste.secretaire)}, nom, "secretaire", true, "{}"); }
  releve() { this.ecrirePartage("chantiers", JSON.stringify(JSON.parse(this.lirePartage("chantiers").valeur).map((c) => ({ ...c, avancement: 35 }))), "conducteur@example.invalid"); }
  journal() { return this.sql.exec("SELECT action, detail FROM journal").toArray(); }
  etat() { return { comptes: this.listerComptes(), chantiers: this.lirePartage("chantiers"), changements: this.sql.exec("SELECT total_changes() AS n").one().n }; }
}
export default {
  async fetch(requete, env, ctx) {
    const chemin = new URL(requete.url).pathname;
    const coffre = env.COFFRE.get(env.COFFRE.idFromName(${JSON.stringify(base)}));
    if (chemin === "/_banc/preparer") { await coffre.preparer(); return new Response(null, { status: 204 }); }
    if (chemin === "/_banc/conflit") { await coffre.conflit(); return new Response(null, { status: 204 }); }
    if (chemin === "/_banc/chantier") { await coffre.chantierExistant(); return new Response(null, { status: 204 }); }
    if (chemin === "/_banc/avant-prorata") { await coffre.avantProrata(); return new Response(null, { status: 204 }); }
    if (chemin === "/_banc/modifiee") { await coffre.avantProrata("Autre nom"); return new Response(null, { status: 204 }); }
    if (chemin === "/_banc/releve") { await coffre.releve(); return new Response(null, { status: 204 }); }
    if (chemin === "/_banc/journal") return Response.json(await coffre.journal());
    if (chemin === "/_banc/etat") return Response.json(await coffre.etat());
    return worker.fetch(requete, { ...env, ASSETS: { fetch: () => new Response(null, { status: 404 }) } }, ctx);
  },
};`;
const worker = await readFile(process.argv[2], "utf8");
let sorties = 0;

async function verifier(bindings, essai) {
  const banc = new Miniflare(convertV4MiniflareOptions({
    modules: [{ type: "ESModule", path: "banc.js", contents: script }, { type: "ESModule", path: "worker.js", contents: worker }],
    compatibilityDate: "2026-11-01",
    bindings: { MODE_TEST: "1", BASE_ESSAI: base, ORIGINES_AUTORISEES: origine, ADRESSES_AUTORISEES: direction, ...bindings },
    durableObjects: { COFFRE: { className: "CoffreBanc", useSQLite: true } },
    outboundService: { node: () => { sorties++; return new Response(null, { status: 502 }); } },
  }));
  try {
    const appeler = (chemin, options) => banc.dispatchFetch(origine + chemin, options);
    const post = (options = {}, chemin = route) => appeler(chemin, {
      method: "POST", headers: { Origin: origine, Authorization: `Bearer ${jeton}` }, ...options,
    });
    const etat = async () => (await appeler("/_banc/etat")).json();
    await appeler("/_banc/preparer");
    await essai({ appeler, post, etat });
  } finally {
    await banc.dispose();
  }
}

await verifier(config, async ({ appeler, post, etat }) => {
  const avant = await etat();
  assert.equal((await post({ method: "GET" })).status, 405);
  assert.equal((await post({ headers: { Origin: origine } })).status, 401);
  assert.equal((await post({ headers: { Origin: origine, Authorization: "Bearer session-fictive-inexistante" } })).status, 401);
  assert.equal((await post({ headers: { Origin: origine, Authorization: `Bearer ${autreJeton}` } })).status, 403);
  assert.equal((await post({ headers: { Origin: "https://example.invalid", Authorization: `Bearer ${jeton}` } })).status, 403);
  assert.equal((await post({ body: "{}" })).status, 400);
  assert.equal((await post({}, route + "?profil=chef")).status, 400);
  assert.equal((await post({}, "/comptes")).status, 403);
  assert.deepEqual(await etat(), avant);

  const concurents = await Promise.all([post(), post()]);
  assert.deepEqual(concurents.map(({ status }) => status).sort(), [200, 201]);
  const apres = await etat();
  assert.equal(apres.changements - avant.changements, lotsAB ? 4 : 3);
  const droits = Object.fromEntries(apres.comptes.filter(({ email }) => email !== nonProprietaire).map((c) => [c.profil, JSON.parse(c.droits)]));
  if (lotsAB) {
    assert.deepEqual(droits, { conducteur: { _tous_chantiers: false, _chantiers_an: ["essaiaaa0001"] }, chef: { _chantiers: ["essaiaaa0001"] }, secretaire: { prorata: true, montants: true, _revu: true } });
    const chantiers = JSON.parse(apres.chantiers.valeur);
    assert.deepEqual(chantiers.map(({ id }) => id), ["essaiaaa0001", "essaiaaa0002"]);
    assert.ok(chantiers.every(({ nom, lieu }) => nom.startsWith("[ESSAI] ") && lieu.startsWith("[ESSAI] ")));
  } else {
    assert.deepEqual(droits, { conducteur: { _tous_chantiers: false }, chef: {}, secretaire: {} });
    assert.equal(apres.chantiers, null);
  }
  assert.deepEqual(Object.fromEntries(apres.comptes.filter(({ email }) => email !== nonProprietaire)
    .map(({ email, profil, actif }) => { assert.equal(actif, 1); return [profil, email]; })), liste);
  assert.deepEqual(await (await post()).json(), { inscrits: 3, ajoutes: 0 });
  assert.deepEqual(await etat(), apres);
  if (lotsAB) {
    await appeler("/_banc/releve");
    assert.equal((await post()).status, 200, "un relevé d'avancement n'empêche pas de préparer à nouveau");
    assert.ok(JSON.parse((await etat()).chantiers.valeur).every((c) => c.avancement === 35));
    const droitsSecretaire = async () => (await etat()).comptes.find((c) => c.profil === "secretaire").droits;
    await appeler("/_banc/avant-prorata");
    assert.deepEqual(await (await post()).json(), { inscrits: 3, ajoutes: 0, completes: 1 }, "la page peut dire que des droits ont été ajoutés");
    assert.deepEqual(JSON.parse(await droitsSecretaire()), { prorata: true, montants: true, _revu: true }, "fiche d'avant le compte prorata : complétée");
    assert.equal((await post()).status, 200);
    assert.deepEqual(await (await appeler("/_banc/journal")).json(), [{ action: "Droit accordé", detail: "[ESSAI] Secrétaire : compte prorata et montants des factures" }], "noté une seule fois");
    await appeler("/_banc/modifiee");
    assert.equal((await post()).status, 409);
    assert.equal(await droitsSecretaire(), "{}", "fiche changée depuis : refus, rien n'est écrit");
  }
});

await verifier({}, async ({ post, etat }) => {
  const avant = await etat();
  assert.equal((await post()).status, 404);
  assert.deepEqual(await etat(), avant);
});

await verifier({ ...config, P3_COMPTES: JSON.stringify({ ...liste, chef: "autre@example.invalid" }) }, async ({ post, etat }) => {
  const avant = await etat();
  assert.equal((await post()).status, 409);
  assert.deepEqual(await etat(), avant);
});

await verifier(config, async ({ appeler, post, etat }) => {
  await appeler("/_banc/conflit");
  const avant = await etat();
  assert.equal((await post()).status, 409);
  assert.deepEqual(await etat(), avant);
});

if (lotsAB) await verifier(config, async ({ appeler, post, etat }) => {
  await appeler("/_banc/chantier");
  const avant = await etat();
  assert.equal((await post()).status, 409, "chantiers déjà présents et différents : rien n'est remplacé");
  assert.deepEqual(await etat(), avant);
});

assert.equal(sorties, 0);
console.log("P3 — inscriptions atomiques et idempotentes, refus d’accès et de liste altérée, conflit sans écriture, zéro sortie réseau.");
