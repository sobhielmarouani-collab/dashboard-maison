import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { convertV4MiniflareOptions, Miniflare } from "miniflare";

const baseEssai = process.env.SIGMA_BASE_BANC ?? "principal";

const code = await readFile(resolve(process.argv[2] ?? "../.l1-build/entree-essai.js"), "utf8");
const origine = "https://sigma-test.sobhi-elmarouani.workers.dev";
const bindings = { MODE_TEST: "1", BASE_ESSAI: baseEssai, ORIGINES_AUTORISEES: origine };
const journaux = [];
let sorties = 0;
const configuration = {
  name: "sigma-l1b", modules: true, script: code, compatibilityDate: "2026-11-01",
  bindings,
  durableObjects: { COFFRE: { className: "Coffre", useSQLite: true } },
  assets: {
    directory: fileURLToPath(new URL("../../essai/public/", import.meta.url)),
    binding: "ASSETS", run_worker_first: true,
    assetConfig: { html_handling: "none", not_found_handling: "none" },
  },
  handleStructuredLogs: (ligne) => journaux.push(ligne),
  outboundService: { node: () => { sorties++; return new Response("Sortie interdite par le banc", { status: 502 }); } },
};
const construireBanc = (options = {}) => new Miniflare(convertV4MiniflareOptions({ ...configuration, ...options }));
const codeProgramme = code.replace(/\b(entree_essai_default) as default\b/, "$1 as original") + `
  const emailFictif = "direction@example.invalid";
  export default {
    ...entree_essai_default,
    async fetch(requete, env, ctx) {
    const chemin = new URL(requete.url).pathname;
      if (chemin !== "/_banc/preparer" && chemin !== "/_banc/resultat") {
        return entree_essai_default.fetch(requete, env, ctx);
      }
      const base = env.COFFRE.get(env.COFFRE.idFromName(${JSON.stringify(baseEssai)}));
      if (new URL(requete.url).searchParams.has("controle-commun")) {
        const taches = [];
        await index_default.scheduled({}, env, { waitUntil: (tache) => taches.push(tache) });
        await Promise.all(taches);
        return new Response(null, { status: 204 });
      }
      if (chemin === "/_banc/preparer") {
        await base.ecrireCompte(emailFictif, "Direction fictive", "direction", true, "{}");
        await base.ecrireReglage("proactif:programme:reglages", JSON.stringify({
          actif: true, utilisateurs: { [emailFictif]: { heure: "00:00", jours: [0, 1, 2, 3, 4, 5, 6], feries: true } },
        }));
        await base.ecrirePartage("chantiers", JSON.stringify([
          { id: "chantier-fictif", nom: "Chantier fictif", lieu: "Commune fictive" },
        ]), emailFictif);
        return new Response(null, { status: 204 });
      }
      const journal = JSON.parse(await base.lireReglage("proactif:programme:journal"));
      const briefing = journal?.[0] ? await base.lireBriefing(emailFictif, journal[0].jour) : null;
      return Response.json({ journal, briefing });
    },
  };
`;
const banc = construireBanc();
try {
  const worker = await banc.getWorker("sigma-l1b");
  const page = await worker.fetch(origine + "/index.html");
  const contenu = await page.text();
  assert.equal(page.status, 200, contenu.slice(0, 1000));
  assert.match(contenu, /sigmaMeteoSimulee/);
  const original = await readFile(new URL("../../../index.html", import.meta.url), "utf8");
  assert.match(original, /<button\b[^>]*id="a-tester"[^>]*>Tester<\/button>/);
  assert.doesNotMatch(original, /SIGMA TEST — IA SIMULÉE/);
  assert.doesNotMatch(original, /id="a-essai-ecrit"/);
  const dessinBandeau = contenu.match(/document\.addEventListener\('DOMContentLoaded',function\(\)\{[^\n]*b\.id='essai-bandeau'[^\n]+?\}\);/)?.[0];
  assert.ok(dessinBandeau, "bandeau trouvé dans la page servie");
  let bandeau;
  const document = {
    addEventListener(_nom, rappeler) { rappeler(); },
    createElement() { return { setAttribute() {} }; },
    body: { appendChild(element) { bandeau = element; } },
  };
  new Function("document", dessinBandeau)(document);
  assert.equal(bandeau.textContent, "SIGMA TEST — IA SIMULÉE");
  const bouton = contenu.match(/<button\b[^>]*id="a-tester"[^>]*>/)?.[0];
  assert.match(bouton, /\bhidden\b/);
  assert.match(bouton, /\bdisabled\b/);
  assert.match(contenu, /#a-tester\[hidden\]\{display:none!important\}/);
  assert.match(contenu, /id="a-essai-ecrit"/);
  assert.match(contenu, /demanderServeur\('Quelles sont mes tâches aujourd’hui \?'\)/);
  console.log("L6 — Bandeau IA SIMULÉE rendu, bouton Tester masqué et désactivé sur la copie d’essai, page source inchangée.");

  const csp = page.headers.get("content-security-policy");
  const empreintes = JSON.parse(await readFile(new URL("../../essai/empreintes-csp.json", import.meta.url), "utf8"));
  for (const hash of empreintes["index.html"]) assert.ok(csp.includes(`'${hash}'`));
  assert.match(csp, /default-src 'none'.*https:\/\/accounts\.google\.com\/gsi\/client/);
  assert.match(csp, /report-uri \/essai\/csp/);
  assert.equal(page.headers.get("permissions-policy"), "microphone=(), camera=(), geolocation=()");
  assert.equal(page.headers.get("referrer-policy"), "no-referrer");
  assert.equal(page.headers.get("x-content-type-options"), "nosniff");
  assert.equal(page.headers.get("x-dns-prefetch-control"), "off");
  const fichier = await worker.fetch(origine + "/manifest.webmanifest");
  assert.equal(fichier.status, 200);
  await fichier.body?.cancel();
  for (const chemin of ["/index.html", "/manifest.webmanifest", "/essai/csp"]) {
    const refus = await worker.fetch("https://autre.example.invalid" + chemin);
    assert.equal(refus.status, 503);
    await refus.body?.cancel();
  }
  console.log("L1b — Pages et fichiers passent par le Worker ; CSP et en-têtes contrôlés, hôte étranger refusé.");

  for (let i = 0; i < 16; i++) {
    const r = await worker.fetch(origine + "/essai/csp", {
      method: "POST", body: '{"rapport":"contenu-fictif-non-journalise"}',
    });
    assert.equal(r.status, 204);
  }
  const traces = journaux.filter(({ message }) => message.includes('"evenement":"rapport-csp"'));
  const parMinute = new Map();
  for (const { timestamp, message } of traces) {
    assert.ok(!message.includes("contenu-fictif"));
    const minute = Math.floor(Number(timestamp) / 60_000);
    parMinute.set(minute, (parMinute.get(minute) ?? 0) + 1);
  }
  assert.ok(traces.length >= 10);
  assert.ok([...parMinute.values()].every((nombre) => nombre <= 10));
  console.log("L1b — 16 rapports CSP acceptés, 10 traces au maximum et aucun corps journalisé.");
} catch (erreur) {
  for (const { message } of journaux) console.error(message);
  throw erreur;
} finally {
  await banc.dispose();
}

const bancProgramme = {
  script: codeProgramme,
  name: undefined,
  assets: undefined,
  serviceBindings: { ASSETS: { node: () => new Response(null, { status: 404 }) } },
};
const programmeActif = construireBanc(bancProgramme);
try {
  assert.equal((await programmeActif.dispatchFetch(origine + "/_banc/preparer")).status, 204);
  assert.equal((await programmeActif.dispatchFetch(origine + "/_banc/preparer?controle-commun")).status, 204);
  const { journal, briefing } = await (await programmeActif.dispatchFetch(origine + "/_banc/resultat")).json();
  assert.equal(sorties, 0);
  if (baseEssai === "recette-lot-b") {
    assert.deepEqual({ journal, briefing }, { journal: null, briefing: null });
    console.log("L1b — Base des lots A et B : le programme commun est coupé, aucun briefing écrit malgré un réglage actif.");
  } else {
    assert.equal(journal[0].etat, "ok");
    assert.equal(briefing.auteur, "regles");
    assert.match(briefing.texte, /Commune fictive/);
    console.log("L1b — Témoin positif via le gestionnaire commun : briefing écrit sur Coffre SQLite fictif, météo simulée et aucune sortie.");
  }
} finally {
  await programmeActif.dispose();
}

for (const [nom, changements] of [
  ["mode absent", { MODE_TEST: undefined }],
  ["mode déformé", { MODE_TEST: "1 " }],
  ["base absente", { BASE_ESSAI: undefined }],
  ["base incompatible", { BASE_ESSAI: "recette-a4" }],
  ["origine incohérente", { ORIGINES_AUTORISEES: "https://site.github.io" }],
  ["clé IA présente", { ANTHROPIC_API_KEY: "cle-factice" }],
  ["secret de production présent", { GOOGLE_CLIENT_SECRET: "factice" }],
  ["liaison inattendue", { AUTRE_LIAISON: "factice" }],
]) {
  const variables = Object.fromEntries(Object.entries({ ...bindings, ...changements }).filter(([, v]) => v !== undefined));
  const avecCle = nom === "clé IA présente";
  const invalide = construireBanc({ ...(avecCle ? bancProgramme : {}), bindings: variables });
  try {
    const worker = await invalide.getWorker(avecCle ? undefined : "sigma-l1b");
    const reponse = await worker.fetch(origine + "/index.html");
    assert.equal(reponse.status, 503, nom);
    assert.match(await reponse.text(), /récupération L1b/, nom);
    if (avecCle) {
      assert.equal((await invalide.dispatchFetch(origine + "/_banc/preparer")).status, 204);
      await worker.scheduled({ scheduledTime: Date.now(), cron: "*/5 3-8 * * *" });
      const { journal } = await (await invalide.dispatchFetch(origine + "/_banc/resultat")).json();
      assert.equal(journal, null);
    }
  } finally {
    await invalide.dispose();
  }
}
assert.equal(sorties, 0);
console.log("L1b — Huit configurations invalides refusées ; une clé IA présente bloque aussi le programme.");
