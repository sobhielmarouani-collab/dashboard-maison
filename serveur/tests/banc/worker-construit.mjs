import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { readFile } from "node:fs/promises";
import { resolve } from "node:path";
import { Script } from "node:vm";
import { convertV4MiniflareOptions, Miniflare } from "miniflare";

const baseEssai = process.env.SIGMA_BASE_BANC ?? "principal";

const scriptPath = resolve(process.argv[2] ?? "../.l1-build/entree-essai.js");
const code = await readFile(scriptPath, "utf8");
const garde = code.indexOf('verrouiller("fetch", fetchGarde)');
assert.ok(garde >= 0);
assert.ok(code.indexOf("// src/index.js") > garde);
const lecturesAvantGarde = code.slice(0, garde).split("\n")
  .map((ligne) => ligne.replace(/^\s*\/\/.*|\s+\/\/.*$/, "").trim())
  .filter((ligne) => /\bfetch\b/.test(ligne));
assert.deepEqual(lecturesAvantGarde, ['var transport = globalThis.fetch.bind(globalThis);'],
  "Une référence supplémentaire à fetch figure avant le verrou.");
assert.doesNotMatch(code, /cloudflare:sockets|\bcaches\s*\./);
assert.ok(!/^\s*(?:globalThis|self)\.fetch\s*=/m.test(code.slice(garde)), "Réaffectation de fetch dans le fichier construit");
console.log("G14 — Seule la garde lit fetch avant son verrou ; le banc vérifie aussi cette lecture au démarrage.");

const publicLocal = new URL("../../essai/public/", import.meta.url);
const empreintes = JSON.parse(await readFile(new URL("../../essai/empreintes-csp.json", import.meta.url), "utf8"));
const ressourcesGoogle = new Set();
for (const [fichier, references] of Object.entries(empreintes)) {
  const html = await readFile(new URL(fichier, publicLocal), "utf8");
  assert.ok(!html.includes("\r"), `${fichier} doit être normalisé en LF après injection`);
  assert.doesNotMatch(html, /fonts\.googleapis\.com|radio-browser\.info|open-meteo\.com|rel=["'](?:preconnect|dns-prefetch|prefetch)["']/i);
  const scripts = [...html.matchAll(/<script\b(?![^>]*\bsrc\s*=)[^>]*>([\s\S]*?)<\/script\s*>/gi)];
  scripts.forEach(([, contenu], i) => new Script(contenu, { filename: `${fichier}-${i + 1}.js` }));
  assert.deepEqual(scripts.map(([, contenu]) =>
    `sha256-${createHash("sha256").update(contenu).digest("base64")}`), references);
  for (const [, adresse] of html.matchAll(/\b(?:src|poster)\s*=\s*["'](https?:\/\/[^"']+)/gi)) ressourcesGoogle.add(adresse);
  for (const [adresse] of html.matchAll(/https:\/\/accounts\.google\.com\/[^'"\s]+/g)) ressourcesGoogle.add(adresse);
}
assert.deepEqual([...ressourcesGoogle], ["https://accounts.google.com/gsi/client"]);
await assert.rejects(readFile(new URL("sw.js", publicLocal)), { code: "ENOENT" });
console.log("G15 — Copie de l’interface et empreintes CSP vérifiées.");

let sorties = 0;
const origineEssai = "https://sigma-test.sobhi-elmarouani.workers.dev";
const configuration = {
  modules: true,
  script: code,
  compatibilityDate: "2026-11-01",
  bindings: { MODE_TEST: "1", BASE_ESSAI: baseEssai, ORIGINES_AUTORISEES: origineEssai },
  durableObjects: { COFFRE: { className: "Coffre", useSQLite: true } },
  serviceBindings: { ASSETS: { node: () => new Response(null, { status: 404 }) } },
  outboundService: { node: () => { sorties++; return new Response("Sortie bloquée par le banc", { status: 502 }); } },
};
const banc = new Miniflare(convertV4MiniflareOptions(configuration));
try {
  const racine = await banc.dispatchFetch(origineEssai + "/", { redirect: "manual" });
  assert.equal(racine.status, 302);
  assert.equal(racine.headers.get("location"), "/index.html");
  const rapport = await banc.dispatchFetch(origineEssai + "/essai/csp", {
    method: "POST",
    body: '{"rapport":"fictif"}',
  });
  assert.equal(rapport.status, 204);
  assert.equal(sorties, 0);
  console.log("Worker construit — Chargement Miniflare et route CSP réussis, aucune sortie du banc.");
} finally {
  await banc.dispose();
}

// Exercer le SDK réellement embarqué. Cette sonde est ajoutée uniquement
// au script chargé en mémoire dans le banc, jamais au fichier construit.
assert.match(code, /\bvar Anthropic =/);
const sonde = new Miniflare(convertV4MiniflareOptions({
  ...configuration,
  script: code.replace(/\b(entree_essai_default) as default\b/, "$1 as original") + `
    export default {
      async fetch(requete, env, ctx) {
        const chemin = new URL(requete.url).pathname;
        if (chemin !== "/sonde-anthropic") {
          const email = "direction@example.invalid";
          const coffreFictif = {
            lireSession: async () => email,
            lireCompte: async () => ({ actif: 1, profil: "direction" }),
            lireReglage: async () => null,
            porteeAgenda: async () => PERIMETRES_MAIL[0],
          };
          jetonsAcces.set(email, { jeton: "factice", expire: Date.now() + 60000 });
          if (["/sonde-progbat", "/sonde-agenda", "/sonde-voix"].includes(chemin)) {
            try {
              if (chemin === "/sonde-progbat") {
                await resumeProgbat({ PROGBAT_JETON: "factice" }, { annee: 2026, forcer: true });
              } else if (chemin === "/sonde-agenda") {
                await lireEvenements(env, coffreFictif, email, "2026-12-14", "2026-12-14");
              } else {
                await synthetiser({ GOOGLE_TTS_CLE: "factice" }, { texte: "Fictif" });
              }
            }
            catch (erreur) { return Response.json({ erreur: erreur.message }); }
            return Response.json({ erreur: null });
          }
          if (chemin === "/sonde-meteo") {
            const lieux = await fetch("https://geocoding-api.open-meteo.com/v1/search?name=lieu-fictif");
            const meteo = await fetch("https://api.open-meteo.com/v1/forecast?latitude=0&longitude=0");
            return Response.json({ lieux: await lieux.json(), meteo: await meteo.json() });
          }
          return entree_essai_default.fetch(requete, {
            MODE_TEST: env.MODE_TEST, BASE_ESSAI: env.BASE_ESSAI, ORIGINES_AUTORISEES: env.ORIGINES_AUTORISEES,
            ASSETS: { fetch: async () => new Response(null, { status: 404 }) },
            COFFRE: { idFromName: (nom) => nom, get: () => coffreFictif },
          }, ctx);
        }
        const client = new Anthropic({ apiKey: "cle-factice", maxRetries: 0 });
        try {
          await client.messages.create({
            model: "modele-factice", max_tokens: 1,
            messages: [{ role: "user", content: "Fictif" }],
          });
        } catch (erreur) {
          // L4 : l'API de messages n'est servie qu'avec la clé simulée publique ; toute autre clé est refusée par la garde.
          return Response.json({ garde: erreur.cause?.message === "Clé d'IA inattendue en recette." });
        }
        return Response.json({ garde: false });
      },
    };
  `,
}));
try {
  const resultat = await sonde.dispatchFetch("http://localhost/sonde-anthropic");
  assert.deepEqual(await resultat.json(), { garde: true });
  assert.equal(sorties, 0);
  console.log("G11 — SDK Anthropic embarqué avec une clé autre que la clé simulée : refusé par la garde, aucune sortie du banc.");
  const appeler = (chemin, options) => sonde.dispatchFetch(origineEssai + chemin, {
    ...options,
    headers: {
      Origin: origineEssai,
      Authorization: "Bearer session-fictive-abcdef",
      "Content-Type": "application/json",
    },
  });
  const mails = await appeler("/mails");
  assert.equal(mails.status, 403);
  assert.match((await mails.json()).erreur, /écritures et les imports sont bloqués/);
  const voix = await appeler("/voix", { method: "POST", body: '{"texte":"Texte fictif"}' });
  assert.equal(voix.status, 403);
  assert.equal((await (await appeler("/sonde-voix")).json()).erreur, "Sortie réseau interdite en recette.");
  const progbat = await appeler("/progbat");
  assert.equal((await progbat.json()).configure, false);
  assert.equal((await (await appeler("/sonde-progbat")).json()).erreur, "Sortie réseau interdite en recette.");
  const agenda = await appeler("/agenda/evenements?debut=2026-12-14&fin=2026-12-14");
  assert.equal(agenda.status, 503);
  assert.match((await agenda.json()).erreur, /Agenda Google non configuré/);
  assert.equal((await (await appeler("/sonde-agenda")).json()).erreur, "Sortie réseau interdite en recette.");
  console.log("G12 — Gmail, agenda, voix et ProGBat refusés avec une réponse explicite.");

  const actualites = await appeler("/actualites");
  assert.equal(actualites.status, 200);
  assert.deepEqual((await actualites.json()).rubrique.articles.map(({ titre, lien, image }) => ({ titre, lien, image })), [
    { titre: "[ESSAI] Actualité fictive du bâtiment", lien: "", image: "" },
  ]);
  const meteo = await (await appeler("/sonde-meteo")).json();
  assert.equal(meteo.lieux.results[0].name, "Chantier fictif");
  assert.equal(meteo.meteo.current.temperature_2m, 15);
  console.log("G13 — Actualités et météo simulées, la copie de l’interface utilise les données fictives.");
  assert.equal(sorties, 0);
  console.log("G18 — Aucune requête au transport sortant Miniflare.");
} finally {
  await sonde.dispose();
}
