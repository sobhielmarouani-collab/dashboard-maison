// La page des factures, dans un vrai Chrome, sur le vrai serveur (Miniflare). Aucun réseau, données fictives, plusieurs postes à la fois.
// Depuis la racine : node --import ./serveur/tests/enregistrer.mjs serveur/tests/page-analytique.test.mjs [nom d'une étape]
// Chrome : variable CHROME, ou emplacement habituel. Sans Chrome le test est sauté et le dit ; sur GitHub, il échoue.
import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { createHash } from "node:crypto";
import { existsSync, mkdtempSync, readFileSync, writeFileSync } from "node:fs";
import { createRequire } from "node:module";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

const chrome = [process.env.CHROME, "/usr/bin/google-chrome", "/usr/bin/chromium", "C:/Program Files/Google/Chrome/Application/chrome.exe", "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome"].find((c) => c && existsSync(c));
if (!chrome) { console.log("Page des factures : NON VÉRIFIÉE, Chrome est introuvable sur ce poste."); process.exit(process.env.CI ? 1 : 0); }

const racine = fileURLToPath(new URL("../../", import.meta.url)), rq = createRequire(import.meta.url), module = await import(pathToFileURL(rq.resolve("miniflare")).href);
const { convertV4MiniflareOptions, Miniflare, Response: Reponse } = module.default?.Miniflare ? module.default : module;
const O = "https://sobhielmarouani-collab.github.io", mail = (r) => r + "@example.com", jeton = (r) => ("session-fictive-" + r).padEnd(43, "0");
const attente = (ms) => new Promise((ok) => setTimeout(ok, ms));

/* ---------- serveur ---------- */
const neutre = { name: "neutre", setup(b) { b.onLoad({ filter: /essai-recette\.js$/ }, ({ path }) => ({ contents: readFileSync(path, "utf8").replace(/^export const BASE_EXIGEE = "[a-z0-9-]+";$/m, "export const BASE_EXIGEE = null;"), loader: "js" })); } };
const { outputFiles } = await rq("esbuild").build({ entryPoints: [join(racine, "serveur/src/index.js")], bundle: true, write: false, format: "esm", target: "es2022", conditions: ["workerd", "worker", "browser"], external: ["cloudflare:*", "node:*"], logLevel: "error", plugins: [neutre] });
const chantiers = [["essaiaaa0001", "Alpha"], ["essaiaaa0002", "Bêta"], ["essaiaaa0003", "Gamma"]].map(([id, n]) => ({ id, nom: "[ESSAI] " + n, lieu: "Albi", avancement: 10, statut: "en_cours", dossier: "", photo: 0 }));
const comptes = [["conducteur", "conducteur", { an_avis: true, _tous_chantiers: false, _chantiers_an: ["essaiaaa0001"] }], ["saisie", "secretaire", { an_saisie: true }], ["valideur", "secretaire", { an_validation: true, an_comptable: true, an_saisie: false }]];
const facture = (id, etat = "validee", plus = {}) => ({ id, hash: "h" + id, fichier: id + ".pdf", taille: 10, fournisseur: "[ESSAI] F", cle: "e", numero: "N-" + id, date: "2026-12-01", type: "facture", total_ht: 100, total_ttc: 120, etat, auto: 0, motifs: "[]", par: "x", ...plus, lignes: JSON.stringify([{ libelle: "Essai", ht: 100, chantier: "essaiaaa0001", categorie: "Béton", confiance: "sur", ...plus.ligne }]) });
const enTete = `import w,{Coffre} from "./w.js"; export class Banc extends Coffre{
  preparer(d){ for(const [h,e] of d.sessions) this.creerSession(h,e,Date.now()+3600000); for(const [n,p,x] of d.comptes) this.ecrireCompte(n+"@example.com","[ESSAI] "+n,p,true,JSON.stringify({_revu:true,...x})); this.ecrirePartage("chantiers",JSON.stringify(d.chantiers),"x"); }
  poser(f){ this.anEcrireFacture(f); } lire(id){ const f=this.anLireFacture(id); return f&&{...f,lignes:JSON.parse(f.lignes),suivi:JSON.parse(f.suivi||"{}")}; } sansChantier(id){ this.ecrirePartage("chantiers",JSON.stringify(JSON.parse(this.lirePartage("chantiers").valeur).filter(c=>c.id!==id)),"x"); } histoire(id){ return this.anLireHistorique(id).map(h=>h.action); } }
export default { async fetch(r,env,ctx){ const c=env.COFFRE.get(env.COFFRE.idFromName("principal")); if(new URL(r.url).pathname==="/_banc"){ const [m,...a]=await r.json(); return Response.json(await c[m](...a)??null); } const h=new Headers(r.headers); h.set("Origin","${O}"); return w.fetch(new Request(r,{headers:h}),env,ctx); } }`;
const mf = new Miniflare(convertV4MiniflareOptions({ modules: [{ type: "ESModule", path: "banc.js", contents: enTete }, { type: "ESModule", path: "w.js", contents: outputFiles[0].text }], cf: false, compatibilityDate: "2026-11-01", bindings: { ORIGINES_AUTORISEES: O, ADRESSES_AUTORISEES: mail("direction"), JOURS_SESSION: "30" }, durableObjects: { COFFRE: { className: "Banc", useSQLite: true } }, outboundService: { node: () => new Reponse(null, { status: 502 }) } }));
const banc = async (...a) => (await mf.dispatchFetch(O + "/_banc", { method: "POST", body: JSON.stringify(a) })).json();
const appel = async (role, corps) => { const r = await mf.dispatchFetch(O + "/analytique", { method: "POST", headers: { Authorization: "Bearer " + jeton(role), "Content-Type": "application/json" }, body: JSON.stringify(corps) }); return { statut: r.status, ...(await r.json()) }; };
const lire = (id) => banc("lire", id);
/* le collègue, sur un autre poste : il a toujours la dernière version sous les yeux */
const collegue = async (role, id, corps) => { const f = await lire(id), r = await appel(role, { id, maj: f.maj, dernier_avis: f.suivi.avis?.at(-1).quand || 0, ...corps }); assert.equal(r.statut, 200, JSON.stringify(r)); return r; };
await banc("preparer", { sessions: ["direction", ...comptes.map((c) => c[0])].map((r) => [createHash("sha256").update(jeton(r)).digest("hex"), mail(r)]), comptes, chantiers });

assert.equal((await mf.dispatchFetch(O + "/analytique", { headers: { Authorization: "Bearer " + jeton("direction") } })).status, 200, "le serveur d'essai répond");

/* ---------- Chrome ---------- */
const profil = mkdtempSync(join(tmpdir(), "sigma-page-"));
const ch = spawn(chrome, ["--headless=new", "--remote-debugging-port=0", "--user-data-dir=" + profil, "--no-first-run", "--host-resolver-rules=MAP * ~NOTFOUND, EXCLUDE 127.0.0.1", ...(process.env.CI ? ["--no-sandbox"] : []), "about:blank"], { stdio: ["ignore", "ignore", "pipe"] });
const adresse = await new Promise((ok) => { let t = ""; ch.stderr.on("data", (d) => { t += d; const m = /ws:\/\/\S+/.exec(t); if (m) ok(m[0]); }); });
const ws = new WebSocket(adresse); await new Promise((ok) => (ws.onopen = ok));
let numero = 0, ferme = false, retard = () => 0; const attendus = new Map(), exceptions = [], envois = [];
const cdp = (method, params = {}, sessionId) => new Promise((ok) => { attendus.set(++numero, ok); ws.send(JSON.stringify({ id: numero, method, params, sessionId })); });
ws.onmessage = async (e) => {
  const m = JSON.parse(e.data); if (m.id) return attendus.get(m.id)(m.result ?? m.error);
  if (m.method === "Runtime.exceptionThrown") exceptions.push(m.params.exceptionDetails.exception?.description || m.params.exceptionDetails.text);
  if (m.method !== "Fetch.requestPaused" || ferme) return;
  const { requestId, request: q } = m.params, u = new URL(q.url), rendre = (responseCode, corps, type) => cdp("Fetch.fulfillRequest", { requestId, responseCode, responseHeaders: [{ name: "content-type", value: type }], body: Buffer.from(corps).toString("base64") }, m.sessionId);
  if (u.origin !== O) return cdp("Fetch.failRequest", { requestId, errorReason: "ConnectionReset" }, m.sessionId);
  if (u.pathname === "/analytique.html") return rendre(200, readFileSync(join(racine, "analytique.html")), "text/html");
  if (/\.\w+$/.test(u.pathname)) return rendre(404, "", "text/plain");
  const corps = q.method === "POST" ? q.postData ?? (await cdp("Fetch.getRequestPostData", { requestId }, m.sessionId)).postData : undefined;
  if (corps) envois.push(JSON.parse(corps));
  try {
    const r = await mf.dispatchFetch(q.url, { method: q.method, headers: { Authorization: q.headers.Authorization || q.headers.authorization || "", "Content-Type": "application/json" }, body: corps }), rendu = await r.text();
    await attente(retard(corps ? JSON.parse(corps) : { action: "liste" })); await rendre(r.status, rendu, "application/json");
  } catch (x) { if (!ferme) throw x; }
};
async function poste(role) {
  const { browserContextId } = await cdp("Target.createBrowserContext"), { targetId } = await cdp("Target.createTarget", { url: "about:blank", browserContextId }), { sessionId: s } = await cdp("Target.attachToTarget", { targetId, flatten: true });
  await cdp("Page.enable", {}, s); await cdp("Runtime.enable", {}, s); await cdp("Fetch.enable", { patterns: [{ urlPattern: "*" }] }, s); await cdp("Emulation.setFocusEmulationEnabled", { enabled: true }, s);
  await cdp("Emulation.setDeviceMetricsOverride", { width: 1440, height: 1000, deviceScaleFactor: 1, mobile: false }, s);
  const memoire = { "dashboard-maison-assistant": O, "dashboard-maison-session": JSON.stringify({ jeton: jeton(role), email: mail(role), expire: Date.now() + 3e6 }) };
  await cdp("Page.addScriptToEvaluateOnNewDocument", { source: `for(const [k,v] of ${JSON.stringify(Object.entries(memoire))}) try{ localStorage.setItem(k,v); }catch(e){}` }, s);
  await cdp("Page.navigate", { url: O + "/analytique.html" }, s);
  const ev = async (x) => { const r = await cdp("Runtime.evaluate", { expression: x, awaitPromise: true, returnByValue: true, userGesture: true }, s); if (r.exceptionDetails) throw Error(x.slice(0, 120) + " : " + r.exceptionDetails.exception?.description); return r.result.value; };
  const J = JSON.stringify, p = {
    ev,
    async quand(x, quoi = x) { for (const fin = Date.now() + 6000; Date.now() < fin; await attente(25)) if (await ev(`!!(${x})`).catch(() => false)) return; throw Error(`${role}, attendu : ${quoi}`); },
    calme: () => p.quand("!/Chargement|Enregistrement/.test(document.getElementById('etat-serveur').textContent)"),
    clic: async (q) => { await p.quand(`document.querySelector(${J(q)})`); await ev(`document.querySelector(${J(q)}).click()`); },
    texte: (i) => ev(`document.getElementById(${J(i)}).textContent`), valeur: (q) => ev(`document.querySelector(${J(q)}).value`),
    taper: async (q, v) => { await p.quand(`document.querySelector(${J(q)})`); await ev(`(()=>{const i=document.querySelector(${J(q)});i.focus();i.value=${J(v)};i.dispatchEvent(new Event('input',{bubbles:true}));i.dispatchEvent(new Event('change',{bubbles:true}))})()`); },
    message: async (re) => { await p.quand("document.getElementById('voile').classList.contains('ouvert')", "un message"); const t = await p.texte("voile"); assert.match(t, re); await p.clic("[data-fermer]"); },
    silence: async () => { await p.calme(); assert.equal(await p.texte("voile"), "", "aucun message attendu"); },
    ouvrir: async (id) => { await p.clic(`#page [data-facture="${id}"]`); await p.quand(`document.querySelector('#fiche h2')?.textContent===${J(id + ".pdf")}`); },
    /* un fichier refusé suffit : la page recharge sa liste, comme à la fin d'un import */
    recharger: async () => { await ev("(()=>{const t=new DataTransfer();t.items.add(new File(['x'],'note.txt',{type:'text/plain'}));const i=document.getElementById('fichiers');i.files=t.files;i.dispatchEvent(new Event('change',{bubbles:true}))})()"); await p.quand("/Chargement/.test(document.getElementById('etat-serveur').textContent)").catch(() => {}); await p.calme(); },
    image: async (nom) => writeFileSync(join(process.env.SIGMA_IMAGES || profil, nom + ".png"), Buffer.from((await cdp("Page.captureScreenshot", { format: "png" }, s)).data, "base64")),
  };
  await p.clic('[data-vue="factures"]'); await p.quand("document.querySelector('#page h1')&&!/Chargement/.test(document.getElementById('etat-serveur').textContent)"); await p.clic('[data-vue="factures"]');
  return p;
}

/* ---------- étapes ---------- */
const NUMERO = '[data-champ="numero"]', TOTAL = '[data-champ="total_ht"]', PAYER = '[data-circuit="paiement"]:not([data-retirer])', COMPTA = '[data-circuit="comptable"]:not([data-retirer])', garde = (p) => p.quand("/^(Enregistré|Affectation validée)/.test(document.getElementById('etat-serveur').textContent)", "Enregistré");
const etapes = {
  async "on signe ce qui est affiché"() {
    const p = await avec("direction", "a1"); await collegue("direction", "a1", { action: "comptable" }); await p.recharger();
    await collegue("direction", "a1", { action: "facture", fournisseur: "[ESSAI] AUTRE", total_ht: 9999, lignes: [{ libelle: "Essai", ht: 9999, chantier: "essaiaaa0001", categorie: "Béton" }] }); await collegue("direction", "a1", { action: "comptable" });
    await p.clic(PAYER); await p.message(/modifiée entre-temps/); assert.ok(!(await lire("a1")).suivi.paiement);
    await p.recharger(); assert.equal(await p.valeur(TOTAL), "9999"); assert.match(await p.texte("fiche"), /Voici la version à jour/); await p.image("version-a-jour");
    await p.clic(PAYER); await p.quand("document.querySelector('[data-circuit=paiement][data-retirer]')"); await p.silence(); assert.ok((await lire("a1")).suivi.paiement);
    await p.taper(NUMERO, "MIEN"); await collegue("direction", "a1", { action: "facture", numero: "AILLEURS" }); await p.recharger(); await p.clic("#avis-envoyer"); await p.message(/modifiée entre-temps/); assert.equal((await lire("a1")).suivi.avis, undefined, "pas d'avis favorable sur un contenu qui n'est pas celui affiché");
  },
  async "un avis en cours survit à l'enregistrement et à un rechargement"() {
    const p = await avec("direction", "b1"); await p.taper(NUMERO, "CORRIGE"); await p.taper("#avis-sens", "contestation"); await p.taper("#avis-texte", "Non livré");
    await p.clic("#garder"); await garde(p); await p.recharger(); assert.deepEqual([await p.valeur("#avis-sens"), await p.valeur("#avis-texte")], ["contestation", "Non livré"]);
    await p.clic("#avis-envoyer"); await p.quand("/contestation signalée/.test(document.getElementById('fiche').textContent)"); const f = await lire("b1"); assert.deepEqual([f.numero, f.suivi.avis.map((a) => [a.sens, a.texte])], ["CORRIGE", [["contestation", "Non livré"]]]);
    assert.deepEqual([await p.valeur("#avis-sens"), await p.valeur("#avis-texte")], ["favorable", ""]);
    for (let i = 0; i < 3; i++) await collegue("conducteur", "b1", { action: "avis", sens: "favorable" }); await p.recharger(); assert.match(await p.texte("fiche"), /Non livré/, "une contestation reste affichée");
  },
  async "soumission refusée : ni fausse alerte, ni fiche morte"() {
    const p = await avec("saisie", "c1", "a_valider"); await p.taper(TOTAL, "150"); retard = (c) => (c.action === "soumettre" ? 500 : 0); await p.clic("#soumettre");
    await p.quand("document.querySelector('[data-champ=total_ht]').value==='150'&&/Enregistrement/.test(document.getElementById('etat-serveur').textContent)"); await attente(250); assert.doesNotMatch(await p.texte("fiche"), /autre poste/);
    await p.message(/Soumission impossible/); retard = () => 0; assert.doesNotMatch(await p.texte("fiche"), /autre poste/); assert.equal((await lire("c1")).total_ht, 150);
    await p.taper(TOTAL, "100"); await p.taper(NUMERO, "SECONDE"); await p.clic("#soumettre"); await p.quand("/Soumise à validation par/.test(document.getElementById('fiche').textContent)"); await p.silence(); const f = await lire("c1"); assert.deepEqual([f.numero, f.total_ht, !!f.suivi.soumise], ["SECONDE", 100, true]);
  },
  async "réseau lent : ce qui est tapé pendant un envoi reste"() {
    await banc("poser", facture("d2")); const p = await avec("direction", "d1"); retard = (c) => (c.action === "facture" ? 700 : 0);
    await p.taper(NUMERO, "UN"); await p.clic("#garder"); await p.clic("#garder"); await p.taper(NUMERO, "UN-SUITE"); await p.ouvrir("d2"); await p.taper(NUMERO, "DEUX"); await p.ev("document.querySelector('[data-champ=numero]').setSelectionRange(2,2)");
    await garde(p); retard = () => 0; assert.equal(envois.filter((c) => c.id === "d1" && c.action === "facture").length, 1, "un double clic n'envoie qu'une fois"); await p.silence();
    assert.deepEqual([await p.valeur(NUMERO), await p.ev("document.activeElement.getAttribute('data-champ')+document.activeElement.selectionStart")], ["DEUX", "numero2"], "la frappe et le curseur restent en place");
    assert.match(await p.ev("document.querySelector('#page tr[data-facture=d1]').textContent"), /Non enregistrée/); await p.image("saisie-gardee");
    await p.clic("#garder"); await garde(p); await p.ouvrir("d1"); assert.equal(await p.valeur(NUMERO), "UN-SUITE"); await p.clic("#garder"); await p.quand("!document.querySelector('#fiche [data-abandon]')"); await p.silence(); assert.deepEqual([(await lire("d1")).numero, (await lire("d2")).numero], ["UN-SUITE", "DEUX"]);
  },
  async "une saisie en cours bloque les décisions, et s'abandonne"() {
    const p = await avec("direction", "e1"); await p.taper(NUMERO, "ESSAI");
    for (const q of [COMPTA, '[data-etat="doublon"]', "#supprimer"]) { await p.clic(q); await p.message(/sans l'enregistrer\. Enregistrez/); } const f = await lire("e1"); assert.deepEqual([f.etat, f.numero, f.suivi.comptable], ["validee", "N-e1", undefined]);
    assert.equal(await p.ev("(()=>{const e=new Event('beforeunload',{cancelable:true});window.dispatchEvent(e);return e.defaultPrevented})()"), true, "fermer la page prévient"); await p.clic("#saisie [data-abandon]"); assert.equal(await p.valeur(NUMERO), "N-e1");
    await p.taper(TOTAL, "100,0"); await p.taper(TOTAL, "100"); await p.clic("#ajouter-ligne"); await p.clic('[data-oter="1"]'); await p.clic(COMPTA); await p.quand(`document.querySelector(${JSON.stringify(PAYER)})`, "rien n'a changé : pas de blocage");
    const v = await avec("valideur", "e2", "a_valider"); await v.taper(NUMERO, "VAL"); await v.clic("#retourner"); await v.message(/Validez l'affectation pour enregistrer/); await v.clic("#valider"); await garde(v); assert.deepEqual([(await lire("e2")).numero, (await lire("e2")).etat], ["VAL", "validee"]);
  },
  async "modifiée, soumise, jetée ou validée ailleurs pendant la frappe"() {
    const p = await avec("saisie", "g1", "a_valider"); await p.taper(NUMERO, "MIEN"); await collegue("saisie", "g1", { action: "soumettre" }); await p.recharger(); assert.match(await p.texte("fiche"), /soumise à validation sur un autre poste pendant votre saisie/); await p.image("soumise-ailleurs");
    await p.clic("#reprendre"); await p.quand("!document.querySelector('#fiche fieldset').disabled"); assert.equal(await p.valeur(NUMERO), "MIEN"); await p.clic("#garder"); await garde(p); assert.equal((await lire("g1")).numero, "MIEN");
    await p.taper(NUMERO, "ENCORE"); await collegue("direction", "g1", { action: "facture", numero: "COLLEGUE" }); await p.recharger(); assert.match(await p.texte("fiche"), /ne pourra pas être enregistrée/); await p.clic("#garder"); await p.message(/modifiée entre-temps/); assert.equal(await p.valeur(NUMERO), "ENCORE"); await p.clic("#fiche [data-abandon]"); assert.equal(await p.valeur(NUMERO), "COLLEGUE");
    await p.taper(NUMERO, "PERDU ?"); await collegue("direction", "g1", { action: "corbeille" }); await p.recharger(); assert.match(await p.texte("fiche"), /ne vous est plus ouverte.*PERDU \?/s); await p.image("disparue"); await collegue("direction", "g1", { action: "etat", etat: "a_valider" }); await p.recharger(); assert.equal(await p.valeur(NUMERO), "PERDU ?"); await p.clic("#garder"); await garde(p); await p.silence(); assert.equal((await lire("g1")).numero, "PERDU ?");
  },
  async "corbeille : restaurer après un changement fait ailleurs"() {
    const p = await avec("direction", "h1"); await p.taper(NUMERO, "GARDE"); await collegue("direction", "h1", { action: "corbeille" }); await p.recharger(); assert.match(await p.texte("fiche"), /Votre saisie est gardée/); await p.clic("[data-restaurer]"); await p.quand("document.querySelector('[data-champ=numero]')"); await p.silence(); assert.equal(await p.valeur(NUMERO), "GARDE"); await p.clic("#garder"); await garde(p); assert.deepEqual([(await lire("h1")).numero, (await lire("h1")).etat], ["GARDE", "a_valider"]);
    await p.clic("#supprimer"); await p.quand("!document.querySelector('#supprimer')"); assert.equal((await lire("h1")).etat, "corbeille"); await p.silence();
  },
  async "toute annulation d'accord est annoncée"() {
    const p = await avec("direction", "i1"); await collegue("direction", "i1", { action: "comptable" }); await collegue("direction", "i1", { action: "paiement" });
    await p.taper(NUMERO, "X"); await p.clic("#garder"); await p.message(/comptable et l'autorisation de paiement de cette facture sont annulées/); assert.ok(!(await lire("i1")).suivi.paiement);
    await p.clic(COMPTA); await p.quand(`document.querySelector(${JSON.stringify(PAYER)})`); await p.clic('[data-etat="doublon"]'); await p.message(/validation comptable de cette facture est annulée/);
    await banc("poser", facture("i2", "a_valider")); await collegue("conducteur", "i2", { action: "proposer", lignes: [{ n: 0, chantier: "essaiaaa0001", categorie: "Location" }] }); await collegue("direction", "i2", { action: "facture", valider: true }); for (const action of ["comptable", "paiement"]) await collegue("direction", "i2", { action });
    await p.recharger(); await p.ouvrir("i2"); await p.clic("#prop-appliquer"); await p.message(/sont annulées/); assert.equal((await banc("histoire", "i2"))[0], "Validations annulées");
  },
  async "catégorie retirée ou absente : gardée, et le détail retombe sur le total"() {
    await banc("poser", facture("j2", "validee", { ligne: { categorie: undefined } })); const p = await avec("direction", "j1", "validee", { ligne: { categorie: "Ancienne" } }); await collegue("direction", "j1", { action: "comptable" }); await p.clic("#garder"); await garde(p); await p.silence(); const f = await lire("j1"); assert.deepEqual([f.lignes[0].categorie, !!f.suivi.comptable], ["Ancienne", true]);
    const { chantiers: C } = await p.ev("window.__classeurAnalytique()"), l = C.find((x) => /Alpha/.test(x[0])); assert.ok(C[0].includes("Ancienne") && C[0].includes("Sans catégorie")); assert.equal(l.slice(7).reduce((s, v) => s + v, 0), l[5], "export : le détail vaut le total");
    await p.ev("document.querySelector('[data-vue=chantiers]').click()"); assert.match(await p.texte("page"), /Ancienne—100\s€.*Sans catégorie—100\s€/s); await p.image("categories");
    await banc("poser", facture("j3", "a_valider", { ligne: { categorie: "Ancienne" } })); const c = await avec("conducteur", "j3", null); await c.taper("#prop-texte", "Voir"); await c.clic("#prop-envoyer"); await c.message(/Aucune correction proposée/); await c.taper('[data-prop-cat="0"]', "Location"); await c.clic("#avis-envoyer"); await c.quand("/Avis technique favorable/.test(document.getElementById('fiche').textContent)"); assert.deepEqual([await c.valeur('[data-prop-cat="0"]'), await c.valeur("#prop-texte")], ["Location", "Voir"], "donner un avis garde la proposition en cours");
    await c.clic("#prop-envoyer"); await c.quand("/Affectation proposée/.test(document.getElementById('fiche').textContent)"); assert.equal((await lire("j3")).suivi.proposition.lignes[0].categorie, "Location"); assert.equal(await c.valeur("#prop-texte"), "");
  },
  async "une liste dépassée ne recouvre pas un enregistrement"() {
    const p = await avec("direction", "k1"); retard = (c) => (c.action === "liste" ? 600 : 0); const r = p.recharger(); await attente(150); await p.taper(NUMERO, "NEUF"); await p.clic("#garder"); await p.quand("/N-k1|NEUF/.test(document.querySelector('#page tr[data-facture=k1]').textContent)"); await r; await attente(1300); retard = () => 0; await p.calme();
    assert.deepEqual([await p.valeur(NUMERO), (await lire("k1")).numero], ["NEUF", "NEUF"]); assert.doesNotMatch(await p.texte("fiche"), /autre poste/);
  },
  async "chantier supprimé : montré, gardé, jamais signé"() {
    const p = await avec("direction", "z1", "validee", { ligne: { chantier: "essaiaaa0003" } }); await banc("sansChantier", "essaiaaa0003"); await p.recharger(); assert.equal(await p.ev("document.querySelector('[data-k=chantier]').selectedOptions[0].textContent"), "Chantier supprimé"); assert.match(await p.texte("controle"), /1 ligne\(s\) sur un chantier supprimé/); await p.image("chantier-supprime");
    await p.clic(COMPTA); await p.message(/chantier supprimé du tableau de bord/); await p.clic("#garder"); await garde(p); assert.deepEqual([(await lire("z1")).etat, (await lire("z1")).lignes[0].chantier], ["validee", "essaiaaa0003"]); await p.clic("#valider"); await p.message(/chantier supprimé/);
    await p.taper('[data-k="chantier"]', "essaiaaa0002"); await p.clic("#garder"); await garde(p); await p.clic(COMPTA); await p.quand(`document.querySelector(${JSON.stringify(PAYER)})`);
  },
};
async function avec(role, id, etat = "validee", plus) { if (etat) await banc("poser", facture(id, etat, plus)); const p = await poste(role); await p.ouvrir(id); return p; }

const minuterie = setTimeout(() => { console.log("ÉCHEC  délai dépassé", exceptions); ch.kill(); process.exit(1); }, 100000);
let echecs = 0;
for (const [nom, etape] of Object.entries(etapes)) {
  if (process.argv[2] && !nom.includes(process.argv[2])) continue;
  retard = () => 0; const debut = Date.now();
  try { await etape(); console.log(`OK     ${nom} (${Date.now() - debut} ms)`); } catch (x) { echecs++; console.log(`ÉCHEC  ${nom} — ${x.stack?.split("\n").slice(0, 12).join("\n")}`); }
}
clearTimeout(minuterie); ferme = true;
if (exceptions.length) { echecs++; console.log("ÉCHEC  erreurs dans la page :", exceptions); }
await cdp("Browser.close"); await Promise.race([mf.dispose().catch(() => {}), attente(5000)]);
console.log(echecs ? `Page des factures : ${echecs} défaut(s).` : "Page des factures : tout est conforme."); process.exit(echecs ? 1 : 0);
