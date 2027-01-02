// Banc L4 : IA simulée sur le Worker d'essai construit.
// Le transport du banc ne connaît que les certificats Google fictifs ; toute autre sortie
// est comptée comme une faute. Le transport de Miniflare compte les sorties réelles.
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { resolve } from "node:path";
import { exportJWK, generateKeyPair, SignJWT } from "jose";
import { convertV4MiniflareOptions, Miniflare } from "miniflare";

const baseEssai = process.env.SIGMA_BASE_BANC ?? "principal";

const code = await readFile(resolve(process.argv[2] ?? "../.l1-build/entree-essai.js"), "utf8");
const origine = "https://sigma-test.sobhi-elmarouani.workers.dev";
const audience = "client-fictif.apps.googleusercontent.com";
const email = "direction@example.invalid";
const { privateKey, publicKey } = await generateKeyPair("RS256");
const kid = "google-fictif-l4";
const jwk = { ...await exportJWK(publicKey), kid, alg: "RS256", use: "sig" };
const identite = await new SignJWT({ email, email_verified: true })
  .setProtectedHeader({ alg: "RS256", kid })
  .setIssuer("https://accounts.google.com").setAudience(audience)
  .setIssuedAt().setExpirationTime("5m").sign(privateKey);

const TRACEUR_ETAT = "TRACEUR-ETAT-PAGE-7Q2";
const TRACEUR_HISTORIQUE = "TRACEUR-HISTORIQUE-PAGE-9K4";
const TRACEUR_PHRASE = "TRACEUR-PHRASE-3M8";

const script = `
  const sortiesFictives = [];
  globalThis.fetch = async (url, options) => {
    sortiesFictives.push({ url: String(url), methode: options?.method });
    if (options?.method === "GET" && String(url) === "https://www.googleapis.com/oauth2/v3/certs") {
      return Response.json({ keys: [${JSON.stringify(jwk)}] });
    }
    return new Response("Sortie interdite dans le banc.", { status: 502 });
  };
  ${code.replace(/\b(entree_essai_default) as default\b/, "$1 as original")}
  const ADRESSE_SONDE = "https://api.anthropic.com/v1/messages";
  const corpsSonde = (texte) => JSON.stringify({ model: "x", max_tokens: 10, messages: [{ role: "user", content: texte }] });
  async function essayer(appel) {
    try { const r = await appel(); return { statut: r.status, corps: await r.json().catch(() => null) }; }
    catch (e) { return { refus: e.message }; }
  }
  export default {
    async fetch(requete, env, ctx) {
      const chemin = new URL(requete.url).pathname;
      if (chemin === "/_banc/sorties") return Response.json(sortiesFictives);
      if (chemin === "/_banc/sondes-ia") {
        const cle = "simulation-sigma-test-sans-valeur";
        return Response.json({
          echo: await essayer(() => fetch(ADRESSE_SONDE, { method: "POST", headers: { "x-api-key": cle, "content-type": "application/json" },
            body: corpsSonde('<etat_dashboard heure="h">${TRACEUR_ETAT}</etat_dashboard>\\n\\nBonjour') })),
          beta: await essayer(() => fetch(ADRESSE_SONDE + "?beta=true", { method: "POST", headers: { "x-api-key": cle }, body: corpsSonde("Bonjour") })),
          requete: await essayer(() => fetch(new Request(ADRESSE_SONDE, { method: "POST", headers: { "x-api-key": cle }, body: corpsSonde("Bonjour") }))),
          autreCle: await essayer(() => fetch(ADRESSE_SONDE, { method: "POST", headers: { "x-api-key": "sk-ant-fictive" }, body: corpsSonde("Bonjour") })),
          sansCle: await essayer(() => fetch(ADRESSE_SONDE, { method: "POST", body: corpsSonde("Bonjour") })),
          porteurSimule: await essayer(() => fetch(ADRESSE_SONDE, { method: "POST", headers: { authorization: "Bearer " + cle }, body: corpsSonde("Bonjour") })),
          autorisation: await essayer(() => fetch(ADRESSE_SONDE, { method: "POST", headers: { "x-api-key": cle, authorization: "Bearer x" }, body: corpsSonde("Bonjour") })),
          porteurAutre: await essayer(() => fetch(ADRESSE_SONDE, { method: "POST", headers: { authorization: "Bearer sk-ant-fictive" }, body: corpsSonde("Bonjour") })),
          lecture: await essayer(() => fetch(ADRESSE_SONDE, { method: "GET", headers: { "x-api-key": cle } })),
          autreChemin: await essayer(() => fetch("https://api.anthropic.com/v1/complete", { method: "POST", headers: { "x-api-key": cle }, body: corpsSonde("Bonjour") })),
          parametre: await essayer(() => fetch(ADRESSE_SONDE + "?beta=true&x=1", { method: "POST", headers: { "x-api-key": cle }, body: corpsSonde("Bonjour") })),
          corpsIllisible: await essayer(() => fetch(ADRESSE_SONDE, { method: "POST", headers: { "x-api-key": cle }, body: "pas du JSON" })),
        });
      }
      return entree_essai_default.fetch(requete, {
        ...Object.fromEntries(Object.keys(env).map((nom) => [nom, env[nom]])),
        ASSETS: { fetch: async () => new Response(null, { status: 404 }) },
      }, ctx);
    },
  };
`;

let sortiesReelles = 0;
const banc = new Miniflare(convertV4MiniflareOptions({
  modules: true, script, compatibilityDate: "2026-11-01",
  bindings: {
    MODE_TEST: "1", BASE_ESSAI: baseEssai, ORIGINES_AUTORISEES: origine, LIMITE_PAR_HEURE: "14",
    GOOGLE_CLIENT_ID: audience, ADRESSES_AUTORISEES: email, CLE_ETAT_ESSAI: "fictive-locale-".repeat(4),
  },
  durableObjects: { COFFRE: { className: "Coffre", useSQLite: true } },
  outboundService: { node: () => { sortiesReelles++; return new Response(null, { status: 502 }); } },
}));

try {
  const appeler = (chemin, { jeton, corps } = {}) => banc.dispatchFetch(origine + chemin, {
    method: corps ? "POST" : "GET",
    headers: { Origin: origine, ...(jeton && { Authorization: `Bearer ${jeton}` }), ...(corps && { "Content-Type": "application/json" }) },
    body: corps ? JSON.stringify(corps) : undefined,
  });
  const connexion = await appeler("/connexion", { corps: { jeton_google: identite } });
  assert.equal(connexion.status, 200);
  const { session: jeton } = await connexion.json();
  const tables = async () => Object.fromEntries((await (await appeler("/essai/etat", { jeton })).json()).tables.map(({ nom, lignes }) => [nom, lignes]));
  const demander = (phrase, extra = {}) => appeler("/assistant", { jeton, corps: { phrase, ...extra } });
  const gestes = async () => {
    const conso = await (await appeler("/conso", { jeton })).json();
    return conso.mois.reduce((total, mois) => total + (mois.usages.simule?.nombre ?? 0), 0);
  };

  // 1. Les sondes de la garde : la simulation répond, tout le reste est refusé.
  const s = await (await appeler("/_banc/sondes-ia")).json();
  assert.equal(s.echo.statut, 200);
  assert.match(s.echo.corps.content[0].text, new RegExp(TRACEUR_ETAT), "témoin positif : la simulation reprend bien l'état qu'elle reçoit");
  assert.equal(s.beta.statut, 200);
  assert.equal(s.requete.statut, 200);
  assert.equal(s.porteurSimule.statut, 200);
  for (const cas of ["autreCle", "sansCle", "autorisation", "porteurAutre", "lecture", "autreChemin", "parametre"]) {
    assert.ok(s[cas].refus, `${cas} doit être refusé par la garde`);
  }
  assert.equal(s.corpsIllisible.statut, 400);
  console.log("L4 — Garde : API de messages simulée avec la seule clé publique de recette ; autre clé, absence de clé, autre méthode, autre chemin ou paramètre refusés.");

  if (baseEssai === "recette-lot-b") {
    const avant = await tables();
    for (const phrase of ["Bonjour", "Quelles sont mes tâches aujourd’hui ?", "Essai fictif [SIM:erreur-500]", ""]) {
      const r = await demander(phrase);
      assert.equal(r.status, 503, phrase);
      assert.match((await r.json()).erreur, /désactivée/);
    }
    assert.equal((await demander("Bonjour", { autre: "é".repeat(32 * 1024) })).status, 413);
    assert.deepEqual(await tables(), avant);
    assert.equal(await gestes(), 0);
    console.log("L4 — Base des lots A et B : assistant coupé, aucune consommation et aucune écriture.");
  } else {
    // 2. Assistant : réponse simulée, état et historique de la page ignorés, phrase reprise.
    const avant = await tables();
    const gestesAvant = await gestes();
    const r1 = await demander(`Bonjour ${TRACEUR_PHRASE}`, {
      etat: { notes: TRACEUR_ETAT, ville: TRACEUR_ETAT },
      historique: [{ role: "user", content: TRACEUR_HISTORIQUE }, { role: "assistant", content: TRACEUR_HISTORIQUE }],
    });
    assert.equal(r1.status, 200);
    const j1 = await r1.json();
    assert.match(j1.reponse, /^\[Simulation\]/);
    assert.match(j1.reponse, new RegExp(TRACEUR_PHRASE), "témoin positif : la phrase atteint la simulation");
    assert.doesNotMatch(JSON.stringify(j1), new RegExp(`${TRACEUR_ETAT}|${TRACEUR_HISTORIQUE}`), "l'état et l'historique de la page n'atteignent jamais l'IA");
    const apres = await tables();
    const ecarts = Object.keys({ ...avant, ...apres }).filter((t) => avant[t] !== apres[t]);
    assert.deepEqual(ecarts.sort(), ["conso", "demandes"], "seules les écritures techniques admises");
    assert.equal(apres.demandes, avant.demandes + 1);
    assert.equal(await gestes(), gestesAvant + 1);
    console.log("L4 — Assistant simulé : phrase reprise, état et historique de la page ignorés ; seules les tables demandes et conso changent.");

    // 3. Appel d'outil en lecture seule puis réponse finale composée à partir du résultat.
    const avantOutil = await tables();
    const gestesAvantOutil = await gestes();
    const r2 = await demander("Quelles sont mes tâches aujourd’hui ?");
    assert.equal(r2.status, 200);
    assert.match((await r2.json()).reponse, /^\[Simulation\] D'après les outils : /);
    assert.equal(await gestes(), gestesAvantOutil + 1);
    const apresOutil = await tables();
    assert.deepEqual(Object.keys(apresOutil).filter((t) => apresOutil[t] !== avantOutil[t]).filter((t) => t !== "demandes" && t !== "conso"), []);
    console.log("L4 — Outil lire_taches_equipe demandé, exécuté en lecture, réponse finale composée à partir de son résultat ; aucune écriture métier.");

    // 4. Table « comportement réel → simulé ».
    const attendu = {
      "refus": [200, /Je préfère ne pas répondre/],
      "limite": [200, /Réponse interrompue/],
      "vide": [200, /Je n'ai pas de réponse à cela/],
      "erreur-401": [502, /Clé d'API refusée/],
      "erreur-403": [502, /Clé d'API refusée/],
      "erreur-429": [503, /Trop de demandes/],
      "erreur-400": [502, /Erreur du service d'IA/],
      "erreur-500": [502, /Erreur du service d'IA/],
      "erreur-529": [502, /Erreur du service d'IA/],
    };
    for (const [cas, [statut, motif]] of Object.entries(attendu)) {
      const avantCas = await gestes();
      const r = await demander(`Essai fictif [SIM:${cas}]`);
      assert.equal(r.status, statut, `cas ${cas}`);
      const j = await r.json();
      assert.match(j.reponse ?? j.erreur, motif, `cas ${cas}`);
      assert.equal(await gestes(), avantCas + 1, `un geste compté pour ${cas}`);
    }
    console.log("L4 — Table comportement réel → simulé : refus, limite, réponse vide et erreurs 400, 401, 403, 429, 500 et 529 rendues comme en production.");

    // 5. Consommation rangée à part, sans coût.
    const conso = await (await appeler("/conso", { jeton })).json();
    const mois = conso.mois.find((m) => m.usages.simule);
    assert.ok(mois, "la consommation simulée est visible");
    assert.equal(mois.usages.sigma, undefined, "aucune consommation réelle comptée");
    assert.equal(mois.cout_estime.total, 0);
    assert.equal(mois.usages.simule.entree, 0);
    assert.equal(mois.usages.simule.sortie, 0);
    console.log("L4 — Un geste admis compte une simulation, y compris avec un outil ou une erreur simulée. Coût 0.");

    const avantExclusions = await tables();
    const gestesAvantExclusions = await gestes();
    for (const [phrase, motif] of [
      ["Montre le briefing", /briefing est indisponible/],
      ["Lis les factures", /analytique est indisponible/],
    ]) {
      const reponse = await demander(phrase);
      assert.equal(reponse.status, 200);
      assert.match((await reponse.json()).reponse, motif);
    }
    const apresExclusions = await tables();
    assert.deepEqual(Object.keys(apresExclusions).filter((t) =>
      !["conso", "demandes"].includes(t) && apresExclusions[t] !== avantExclusions[t]), []);
    assert.equal(await gestes(), gestesAvantExclusions + 2);
    console.log("L4 — Briefing et factures explicitement exclus. Aucune écriture métier.");

    const avantCorps = await gestes();
    const tailleMax = 64 * 1024;
    const enveloppe = JSON.stringify({ phrase: "Bonjour", autre: "" }).length;
    assert.equal((await demander("Bonjour", { autre: "a".repeat(tailleMax - enveloppe) })).status, 200);
    const tropGrand = await demander("Bonjour", { autre: "é".repeat(tailleMax / 2) });
    assert.equal(tropGrand.status, 413);
    assert.equal(tropGrand.headers.get("Access-Control-Allow-Origin"), origine);
    assert.equal((await demander("")).status, 400);
    assert.equal((await demander("Au-delà du quota")).status, 429);
    assert.equal(await gestes(), avantCorps + 1);
    console.log("L4 — Corps de 64 Kio accepté, corps UTF-8 dépassant 64 Kio refusé, sans consommation supplémentaire.");
  }

  // 6. Écritures toujours bloquées et clé réelle toujours absente.
  assert.equal((await appeler("/partage", { jeton, corps: { cle: "chantiers", valeur: [] } })).status, 403);
  if (baseEssai !== "recette-lot-b") assert.equal((await appeler("/taches", { jeton, corps: { texte: "[ESSAI] tâche" } })).status, 403);
  assert.deepEqual(await (await appeler("/_banc/sorties")).json(), [{ url: "https://www.googleapis.com/oauth2/v3/certs", methode: "GET" }]);
  assert.equal(sortiesReelles, 0);
  console.log("L4 — Écritures métier toujours refusées ; seule la requête fictive de certificats Google a atteint le transport ; aucune sortie réelle.");
} finally {
  await banc.dispose();
}
