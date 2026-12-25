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
const kid = "google-fictif";
const jwk = { ...await exportJWK(publicKey), kid, alg: "RS256", use: "sig" };
const identite = await new SignJWT({ email, email_verified: true })
  .setProtectedHeader({ alg: "RS256", kid })
  .setIssuer("https://accounts.google.com")
  .setAudience(audience)
  .setIssuedAt()
  .setExpirationTime("5m")
  .sign(privateKey);

// L'exécution du Worker construit remplace seulement le transport Google et
// la liaison de fichiers du banc. La session utilise le véritable Coffre SQLite.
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
  export default {
    async fetch(requete, env, ctx) {
      const chemin = new URL(requete.url).pathname;
      if (chemin === "/_banc/sorties") return Response.json(sortiesFictives);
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
    MODE_TEST: "1", BASE_ESSAI: baseEssai, ORIGINES_AUTORISEES: origine,
    GOOGLE_CLIENT_ID: audience, ADRESSES_AUTORISEES: email, CLE_ETAT_ESSAI: "fictive-locale-".repeat(4),
  },
  durableObjects: { COFFRE: { className: "Coffre", useSQLite: true } },
  outboundService: { node: () => { sortiesReelles++; return new Response(null, { status: 502 }); } },
}));

try {
  const appeler = (chemin, { jeton, corps } = {}) => banc.dispatchFetch(origine + chemin, {
    method: corps ? "POST" : "GET",
    headers: {
      Origin: origine,
      ...(jeton && { Authorization: `Bearer ${jeton}` }),
      ...(corps && { "Content-Type": "application/json" }),
    },
    body: corps ? JSON.stringify(corps) : undefined,
  });
  const config = await appeler("/config");
  assert.equal(config.status, 200);
  assert.equal((await config.json()).client_id, audience);

  const invalide = await appeler("/connexion", { corps: { jeton_google: "jeton-fictif-invalide" } });
  assert.equal(invalide.status, 401);

  const connexion = await appeler("/connexion", { corps: { jeton_google: identite } });
  assert.equal(connexion.status, 200);
  const { session: jeton } = await connexion.json();
  assert.ok(jeton);
  const session = await appeler("/session", { jeton });
  assert.equal(session.status, 200);
  assert.equal((await session.json()).email, email);

  const etat = await appeler("/essai/etat", { jeton });
  assert.equal(etat.status, 200);
  const etatApresConnexion = await etat.json();
  assert.equal(etatApresConnexion.base.nom, baseEssai);
  const secondeConnexion = await appeler("/connexion", { corps: { jeton_google: identite } });
  assert.equal(secondeConnexion.status, 200);
  const { session: autreJeton } = await secondeConnexion.json();
  assert.notEqual(autreJeton, jeton);
  const etatApresSecondeConnexion = await (await appeler("/essai/etat", { jeton: autreJeton })).json();
  const sansSessions = ({ tables }) => tables.filter(({ nom }) => nom !== "sessions");
  assert.deepEqual(sansSessions(etatApresSecondeConnexion), sansSessions(etatApresConnexion));
  assert.equal(etatApresConnexion.tables.find(({ nom }) => nom === "sessions").lignes, 1);
  assert.equal(etatApresSecondeConnexion.tables.find(({ nom }) => nom === "sessions").lignes, 2);
  const actualites = await appeler("/actualites", { jeton });
  assert.equal(actualites.status, 200);
  assert.match((await actualites.json()).rubrique.articles[0].titre, /^\[ESSAI\]/);
  const assistant = await appeler("/assistant", { jeton, corps: { phrase: "Essai fictif" } });
  // L4 : sans clé réelle, l'assistant répond par l'IA simulée, sans sortie réseau.
  // Dans la base des lots A et B, toute fonction IA est coupée, même simulée.
  if (baseEssai === "recette-lot-b") {
    assert.equal(assistant.status, 503);
    assert.match((await assistant.json()).erreur, /désactivée/);
  } else {
    assert.equal(assistant.status, 200);
    assert.match((await assistant.json()).reponse, /^\[Simulation\]/);
  }
  assert.equal((await appeler("/deconnexion", { jeton, corps: {} })).status, 200);
  assert.equal((await appeler("/session", { jeton })).status, 401);
  assert.equal((await appeler("/session", { jeton: autreJeton })).status, 200);
  assert.deepEqual(await (await appeler("/_banc/sorties")).json(), [
    { url: "https://www.googleapis.com/oauth2/v3/certs", methode: "GET" },
  ]);
  assert.equal(sortiesReelles, 0);
  console.log("L3 — Configuration, connexion signée fictive, session, état de la base et actualités valides sans clé IA.");
  console.log("L2+L3 — Jeton invalide refusé, seconde connexion limitée à la table des sessions, révocation isolée vérifiée.");
  console.log("L2+L3+L4 — Assistant " + (baseEssai === "recette-lot-b" ? "coupé" : "servi par l'IA simulée") + " sans clé réelle. Seul le transport Google fictif a été appelé.");
} finally {
  await banc.dispose();
}
