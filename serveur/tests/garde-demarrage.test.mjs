import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { convertV4MiniflareOptions, Miniflare } from "miniflare";

const garde = await readFile(new URL("../src/essai/garde.js", import.meta.url), "utf8");
const simulations = await readFile(new URL("../src/essai/simulations.js", import.meta.url), "utf8");
// L4 : la garde importe aussi l'IA simulée ; la version source les assemble dans le même ordre que la construction.
const simulateurIa = await readFile(new URL("../src/essai/simulateur-ia.js", import.meta.url), "utf8");
const construit = process.argv[2] ? await readFile(process.argv[2], "utf8") : null;
const preparation = construit
  ? construit.replace(/\b(entree_essai_default) as default\b/, "$1 as original")
  : simulations.replaceAll(/^export /gm, "") + simulateurIa.replaceAll(/^export /gm, "") +
    garde.replaceAll(/^import .*;$/gm, "").replaceAll(/^export /gm, "");
let sortiesReelles = 0;
const banc = new Miniflare(convertV4MiniflareOptions({
  modules: true,
  compatibilityDate: "2026-11-01",
  durableObjects: { BASE: { className: "Base" } },
  outboundService: { node: () => { sortiesReelles++; return new Response("Sortie bloquée par le banc", { status: 502 }); } },
  script: `
    import { DurableObject as ObjetBanc } from "cloudflare:workers";
    let sorties = 0;
    let rediriger = false;
    let apresReponse;
    let programme;
    const traces = [];
    const informer = console.info;
    console.info = (ligne) => { traces.push(ligne); informer(ligne); };
    let lecturesFetch = 0;
    const transportBanc = async (url, options) => {
      sorties++;
      if (rediriger) return new Response(null, { status: 302, headers: { location: "https://interdit.invalid" } });
      return Response.json({ url, method: options.method, headers: options.headers, redirect: options.redirect });
    };
    Object.defineProperty(globalThis, "fetch", {
      configurable: true, get() { lecturesFetch++; return transportBanc; },
    });
    const prototypeGlobal = Object.getPrototypeOf(globalThis);
    if (!Object.hasOwn(prototypeGlobal, "fetch")) {
      Object.defineProperty(prototypeGlobal, "fetch", {
        configurable: true, get() { lecturesFetch++; return transportBanc; },
      });
    }
    ${preparation}
    if (lecturesFetch !== 1) throw new Error("Capture précoce ou multiple du transport réseau.");
    const interdit = "https://interdit.invalid/";
    async function refuse(entree, options) {
      try { await fetch(entree, options); } catch { return true; }
      return false;
    }
    export class Base extends ObjetBanc {
      constructor(ctx, env) {
        super(ctx, env);
        this.resultat = refuse(interdit);
      }
      async fetch() { return Response.json(await this.resultat); }
    }
    export default {
      async scheduled(event, env, ctx) {
        ctx.waitUntil(refuse(interdit).then((resultat) => { programme = resultat; }));
      },
      async fetch(request, env, ctx) {
        const url = new URL(request.url);
        const cible = url.pathname;
        if (cible === "/base") return env.BASE.getByName("garde").fetch("http://base.local");
        if (cible === "/apres") {
          ctx.waitUntil(refuse(interdit).then((resultat) => { apresReponse = resultat; }));
          return new Response(null, { status: 204 });
        }
        if (cible === "/resultat") return Response.json(apresReponse ?? null);
        if (cible === "/programme") return Response.json(programme ?? null);
        if (cible === "/sorties") return Response.json(sorties);
        if (cible === "/traces") return Response.json(traces);
        if (cible === "/variante") return Response.json(await refuse(url.searchParams.get("adresse")));
        if (cible === "/request") return Response.json(await refuse(new Request(interdit)));
        if (cible === "/prototype") {
          const fetchPrototype = Object.getPrototypeOf(globalThis).fetch;
          if (fetchPrototype !== fetch) return Response.json(false);
          try { await fetchPrototype(interdit); }
          catch (erreur) { return Response.json(erreur.message === "Sortie réseau interdite en recette."); }
          return Response.json(false);
        }
        if (cible === "/methode") return Response.json(await refuse(certificatsGoogle, { method: "POST", body: "fictif" }));
        if (cible === "/upgrade") return Response.json(await refuse(certificatsGoogle, { headers: { Upgrade: "websocket" } }));
        if (cible === "/websocket") {
          try { new WebSocket("wss://interdit.invalid/"); }
          catch (erreur) { return Response.json(erreur.message); }
          return Response.json(null);
        }
        if (cible === "/redirection") {
          rediriger = true;
          try { return Response.json(await refuse(certificatsGoogle)); }
          finally { rediriger = false; }
        }
        if (cible === "/simulation") return fetch("https://api.open-meteo.com/v1/forecast");
        if (cible === "/fige") {
          const avant = fetch;
          let refuse = false;
          try { globalThis.fetch = () => {}; } catch { refuse = true; }
          return Response.json(refuse && fetch === avant &&
            !Object.getOwnPropertyDescriptor(globalThis, "fetch").configurable);
        }
        try {
          return await fetch(cible === "/google"
            ? new Request("https://www.googleapis.com/oauth2/v3/certs", {
                headers: { authorization: "factice", cookie: "factice", referer: "https://factice.invalid" },
              })
            : new Request("https://interdit.invalid/?email=personne%40example.invalid", {
                method: "POST", headers: { authorization: "secret-factice" }, body: "contenu-factice",
              }));
        } catch {
          return new Response("refus", { status: 403 });
        }
      },
    };
  `,
}));

try {
  const refus = await banc.dispatchFetch("http://localhost/interdit");
  assert.equal(refus.status, 403);
  const appeler = async (chemin) => (await banc.dispatchFetch("http://localhost" + chemin)).json();
  const traces = await appeler("/traces");
  assert.equal(traces.length, 1);
  const trace = JSON.parse(traces[0]);
  assert.deepEqual(Object.keys(trace).sort(), ["chemin", "decision", "evenement", "id"]);
  assert.equal(trace.decision, "refuse");
  assert.equal(trace.chemin, "hors-liste");
  assert.equal(trace.evenement, "garde-reseau");
  assert.match(trace.id, /^[\da-f-]{36}$/);
  console.log("G1 G16 — Sortie refusée, une seule trace structurée sans contenu, adresse ni secret.");
  const google = await banc.dispatchFetch("http://localhost/google");
  assert.deepEqual(await google.json(), {
    url: "https://www.googleapis.com/oauth2/v3/certs",
    method: "GET",
    headers: { accept: "application/json" },
    redirect: "manual",
  });
  const fige = await banc.dispatchFetch("http://localhost/fige");
  assert.equal(await fige.json(), true);
  console.log("G7 G10 — Adresse Google admise par transport fictif, en-têtes épurés, fetch verrouillé.");
  for (const adresse of [
    "https://sous.www.googleapis.com/oauth2/v3/certs",
    "https://WWW.googleapis.com/oauth2/v3/certs",
    "https://www.googleapis.com./oauth2/v3/certs",
    "https://www.googleapis.com:443/oauth2/v3/certs",
    "https://www.googleapis.com/oauth2/v3/certs/",
    "https://www.googleapis.com/oauth2/v3/certs?x=1",
  ]) assert.equal(await appeler("/variante?adresse=" + encodeURIComponent(adresse)), true);
  console.log("G6 — Six variantes textuelles refusées.");
  assert.equal(await appeler("/base"), true);
  const worker = await banc.getWorker();
  await worker.scheduled({ scheduledTime: Date.now(), cron: "*/5 3-8 * * *" });
  assert.equal(await appeler("/programme"), true);
  assert.equal((await banc.dispatchFetch("http://localhost/apres")).status, 204);
  assert.equal(await appeler("/resultat"), true);
  console.log("G2 G3 G4 — Refus dans le passage planifié, waitUntil et le constructeur de la base.");
  assert.equal(await appeler("/request"), true);
  assert.equal(await appeler("/prototype"), true);
  console.log("L1b — Accès par le prototype verrouillé ; le binaire ne lit le transport natif qu’une fois au démarrage.");
  assert.equal(await appeler("/methode"), true);
  assert.equal(await appeler("/upgrade"), true);
  assert.equal(await appeler("/websocket"), "Connexion WebSocket interdite en recette.");
  assert.equal(await appeler("/redirection"), true);
  assert.equal((await appeler("/simulation")).current.temperature_2m, 15);
  assert.equal(await appeler("/sorties"), 2);
  assert.equal(sortiesReelles, 0);
  console.log("G5 G8 G9 — Request interdite, 3xx, en-tête Upgrade et constructeur WebSocket refusés.");
} finally {
  await banc.dispose();
}
