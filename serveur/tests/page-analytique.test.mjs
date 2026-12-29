// La page des factures, dans un vrai Chrome, sur le vrai serveur (Miniflare). Aucun réseau, données fictives, plusieurs postes à la fois.
// Depuis la racine : node --import ./serveur/tests/enregistrer.mjs serveur/tests/page-analytique.test.mjs [nom d'une étape]
// Chrome : variable CHROME, ou emplacement habituel. Sans Chrome le test est sauté et le dit ; sur GitHub, il échoue.
import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { createHash } from "node:crypto";
import { existsSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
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
let numero = 0, ferme = false, retard = () => 0, coupure = () => ""; const attendus = new Map(), exceptions = [], envois = [];
const cdp = (method, params = {}, sessionId) => new Promise((ok) => { attendus.set(++numero, ok); ws.send(JSON.stringify({ id: numero, method, params, sessionId })); });
ws.onmessage = async (e) => {
  const m = JSON.parse(e.data); if (m.id) return attendus.get(m.id)(m.result ?? m.error);
  if (m.method === "Runtime.exceptionThrown") exceptions.push(m.params.exceptionDetails.exception?.description || m.params.exceptionDetails.text);
  if (m.method !== "Fetch.requestPaused" || ferme) return;
  const { requestId, request: q } = m.params, u = new URL(q.url), rendre = (responseCode, corps, type) => cdp("Fetch.fulfillRequest", { requestId, responseCode, responseHeaders: [{ name: "content-type", value: type }], body: Buffer.from(corps).toString("base64") }, m.sessionId);
  if (u.origin !== O) return cdp("Fetch.failRequest", { requestId, errorReason: "ConnectionReset" }, m.sessionId);
  if (["/analytique.html", "/suivi.html", "/charte-fenetres.css"].includes(u.pathname)) return rendre(200, readFileSync(join(racine, u.pathname)), u.pathname.endsWith("css") ? "text/css" : "text/html");
  if (/\.\w+$/.test(u.pathname)) return rendre(404, "", "text/plain");
  const corps = q.method === "POST" ? q.postData ?? (await cdp("Fetch.getRequestPostData", { requestId }, m.sessionId)).postData : undefined;
  if (corps) envois.push(JSON.parse(corps));
  const panne = corps ? coupure(JSON.parse(corps)) : coupure({ action: "liste" }), rompre = () => cdp("Fetch.failRequest", { requestId, errorReason: "ConnectionReset" }, m.sessionId);
  if (panne === "avant") return rompre();
  try {
    const r = await mf.dispatchFetch(q.url, { method: q.method, headers: { Authorization: q.headers.Authorization || q.headers.authorization || "", "Content-Type": "application/json" }, body: corps }), rendu = await r.text();
    const pause = retard(corps ? JSON.parse(corps) : { action: "liste" }); await (typeof pause === "number" ? attente(pause) : pause); await (panne === "après" ? rompre() : panne === "milieu" ? rendre(200, rendu.slice(0, rendu.length >> 1), "application/json") : rendre(r.status, rendu, "application/json"));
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
    message: async (re) => { await p.quand("document.getElementById('message').classList.contains('ouvert')", "un message"); const t = await p.texte("message"); assert.match(t, re); await p.clic("[data-compris]"); },
    /* une vraie souris et un vrai clavier : le navigateur décide lui-même ce qui reçoit le geste */
    souris: async (q) => { await p.quand(`document.querySelector(${J(q)})`); const { x, y } = await ev(`(()=>{const e=document.querySelector(${J(q)});e.scrollIntoView({block:'center'});const r=e.getBoundingClientRect();return {x:r.x+r.width/2,y:r.y+r.height/2}})()`); for (const type of ["mousePressed", "mouseReleased"]) await cdp("Input.dispatchMouseEvent", { type, x, y, button: "left", clickCount: 1 }, s); },
    taille: async (width, height, mobile = false) => { await cdp("Emulation.setDeviceMetricsOverride", { width, height, deviceScaleFactor: 1, mobile }, s); await attente(80); },
    aller: (page) => cdp("Page.navigate", { url: O + page }, s),
    /* boutons de la zone qu'autre chose recouvre, une fois amenés au milieu de l'écran */
    caches: (zone) => ev(`[...document.querySelectorAll(${J(zone)})].filter(e=>e.getClientRects().length&&!e.disabled&&!e.closest('[inert]')).filter(e=>{e.scrollIntoView({block:'center'});const r=e.getBoundingClientRect(),v=document.elementFromPoint(r.x+r.width/2,r.y+r.height/2);return !v||!e.contains(v)}).map(e=>e.textContent)`),
    /* l'horloge de la page avance : pas d'attente réelle entre deux gestes */
    plusTard: () => ev("(n=>{Date.now=()=>n()+650})(Date.now.bind(Date))"),
    frappe: (text) => cdp("Input.insertText", { text }, s),
    silence: async () => { await p.calme(); assert.equal(await p.texte("message"), "", "aucun message attendu"); },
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
  async "facture ouverte depuis le tableau de bord : sans recharger, sans perdre une saisie"() {
    await banc("poser", facture("w2")); const p = await avec("direction", "w1"); await p.taper(NUMERO, "EN COURS"); await p.ev("window.memePage=1;location.hash='#facture=w2'"); await p.quand("document.querySelector('#fiche h2')?.textContent==='w2.pdf'"); await p.calme();
    await p.ev("location.hash='#facture=w1'"); await p.quand("document.querySelector('#fiche h2')?.textContent==='w1.pdf'"); assert.deepEqual([await p.valeur(NUMERO), await p.ev("window.memePage")], ["EN COURS", 1]);
    await p.ev("location.hash='#facture=absente'"); await p.message(/n'est plus dans la liste/); assert.equal(await p.valeur(NUMERO), "EN COURS");
  },
  async "soumission refusée : ni fausse alerte, ni fiche morte"() {
    const p = await avec("saisie", "c1", "a_valider"); await p.taper(TOTAL, "150"); retard = (c) => (c.action === "soumettre" ? 500 : 0); await p.clic("#soumettre");
    await p.quand("document.querySelector('[data-champ=total_ht]').value==='150'&&/Enregistrement/.test(document.getElementById('etat-serveur').textContent)"); await attente(250); assert.doesNotMatch(await p.texte("fiche"), /autre poste/);
    await p.message(/Soumission impossible/); retard = () => 0; assert.doesNotMatch(await p.texte("fiche"), /autre poste/); assert.equal((await lire("c1")).total_ht, 150);
    await p.taper(TOTAL, "100"); await p.taper(NUMERO, "SECONDE"); await p.clic("#soumettre"); await p.quand("/Soumise à validation par/.test(document.getElementById('fiche').textContent)"); await p.silence(); const f = await lire("c1"); assert.deepEqual([f.numero, f.total_ht, !!f.suivi.soumise], ["SECONDE", 100, true]);
  },
  async "réseau lent : ce qui est tapé pendant un envoi reste"() {
    await banc("poser", facture("d2")); const p = await avec("direction", "d1"); let repondre; const tenue = new Promise((ok) => (repondre = ok)); retard = (c) => (c.action === "facture" ? tenue : 0);
    await p.taper(NUMERO, "UN"); await p.souris("#garder"); await p.souris("#valider"); await p.souris(NUMERO); await p.frappe("PERDU"); assert.equal(await p.valeur(NUMERO), "UN", "fiche figée pendant l'envoi : on voit que rien ne s'écrit"); await p.ouvrir("d2"); await p.taper(NUMERO, "DEUX"); await p.ev("document.querySelector('[data-champ=numero]').setSelectionRange(2,2)"); repondre();
    await garde(p); retard = () => 0; assert.equal(envois.filter((c) => c.id === "d1" && c.action === "facture").length, 1, "un second geste ne part pas en douce"); await p.silence();
    assert.deepEqual([await p.valeur(NUMERO), await p.ev("document.activeElement.getAttribute('data-champ')+document.activeElement.selectionStart")], ["DEUX", "numero2"], "la frappe et le curseur restent en place");
    assert.match(await p.ev("document.querySelector('#page tr[data-facture=d2]').textContent"), /Non enregistrée/); await p.image("saisie-gardee");
    await p.clic("#garder"); await garde(p); await p.ouvrir("d1"); assert.equal(await p.ev("document.getElementById('fiche').inert"), false); assert.equal(await p.valeur(NUMERO), "UN"); await p.silence(); assert.deepEqual([(await lire("d1")).numero, (await lire("d2")).numero], ["UN", "DEUX"]);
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
  async "abandonner : un seul vrai clic, et l'avis en cours reste"() {
    const p = await avec("direction", "m1"); await p.souris(NUMERO); await p.frappe("ZZ"); await p.souris("#avis-texte"); await p.frappe("Non livré"); await p.souris(NUMERO); await p.frappe("YY"); await p.souris("#saisie [data-abandon]");
    assert.deepEqual([await p.valeur(NUMERO), await p.valeur("#avis-texte")], ["N-m1", "Non livré"]); assert.equal(await p.ev("(()=>{const e=new Event('beforeunload',{cancelable:true});window.dispatchEvent(e);return e.defaultPrevented})()"), true, "un avis commencé aussi retient la page"); await p.taper("#avis-texte", ""); assert.equal(await p.ev("(()=>{const e=new Event('beforeunload',{cancelable:true});window.dispatchEvent(e);return e.defaultPrevented})()"), false);
  },
  async "proposition : on n'applique pas sur une saisie en cours, et rien ne la défait"() {
    const p = await avec("direction", "n1", "a_valider"); await collegue("conducteur", "n1", { action: "proposer", lignes: [{ n: 0, chantier: "essaiaaa0001", categorie: "Location" }] }); await p.recharger(); await p.taper(NUMERO, "X"); await p.clic("#prop-appliquer"); await p.message(/sans l'enregistrer/); await p.clic("#saisie [data-abandon]");
    retard = (c) => (c.action === "appliquer" ? 500 : 0); await p.souris("#prop-appliquer"); await p.souris(NUMERO); await p.frappe("9"); await p.quand("document.querySelector('[data-k=categorie]').value==='Location'"); retard = () => 0; await p.taper(NUMERO, "Y"); await p.clic("#garder"); await garde(p); const f = await lire("n1"); assert.deepEqual([f.numero, f.lignes[0].categorie], ["Y", "Location"]);
    await p.ev("document.getElementById('memoriser').click()"); await p.clic("#valider"); await garde(p); assert.equal(await p.ev("document.getElementById('memoriser').checked"), false, "mémoriser ne vaut que pour une validation");
  },
  async "facture disparue : la saisie se retrouve, avis et proposition compris"() {
    await banc("poser", facture("p2", "a_valider")); const p = await avec("saisie", "p1", "a_valider"); await p.taper(NUMERO, "RETROUVE-MOI"); await p.ouvrir("p2"); assert.match(await p.texte("page"), /Saisie commencée/); await collegue("direction", "p1", { action: "facture", valider: true }); await p.recharger(); await p.image("saisies-commencees");
    await p.clic('button[data-facture="p1"]'); assert.match(await p.texte("fiche"), /ne vous est plus ouverte.*RETROUVE-MOI/s); await p.clic("#fiche [data-abandon]"); assert.doesNotMatch(await p.texte("page"), /Saisie commencée/);
    const c = await avec("conducteur", "q1", "a_valider"); await c.taper("#avis-sens", "contestation"); await c.taper("#avis-texte", "Trop cher"); await c.taper('[data-prop-cat="0"]', "Location"); await c.taper('[data-prop-cat="0"]', "Béton"); await c.taper('[data-prop-cat="0"]', "Location");
    await collegue("direction", "q1", { action: "facture", numero: "AUTRE" }); await c.ev("document.querySelector('[data-vue=factures]').click()"); await relire(c); assert.equal(await c.valeur('[data-prop-cat="0"]'), "Location", "lignes inchangées : le choix reste");
    await collegue("direction", "q1", { action: "facture", lignes: [{ libelle: "Autre ligne", ht: 100, chantier: "essaiaaa0001", categorie: "Béton" }] }); await relire(c); assert.match(await c.texte("fiche"), /vos choix d'affectation ne leur correspondaient plus/); await c.taper('[data-prop-cat="0"]', "Location");
    await collegue("direction", "q1", { action: "corbeille" }); await relire(c); assert.match(await c.texte("fiche"), /ne vous est plus ouverte.*Trop cher.*Autre ligne → Location/s); await c.image("avis-retrouve");
  },
  async "messages : rien n'est recouvert ni perdu"() {
    const p = await avec("direction", "r1", "a_valider"); await p.clic("#retourner"); await p.taper("#retour-motif", "Montant faux"); await collegue("direction", "r1", { action: "facture", numero: "BOUGE" }); await p.clic("#retourner-oui"); await p.message(/modifiée entre-temps/); assert.equal(await p.valeur("#retour-motif"), "Montant faux"); await p.clic("#retourner-oui"); await p.quand("/Retournée pour correction/.test(document.getElementById('fiche').textContent)"); assert.equal(await p.texte("voile"), "");
    await banc("poser", facture("r2")); await collegue("direction", "r2", { action: "comptable" }); await p.recharger(); await p.ouvrir("r2"); retard = (c) => (c.action === "etat" ? 400 : 0); await p.clic('[data-etat="doublon"]'); await p.clic('[data-vue="chantiers"]'); await p.clic('[data-fiche-chantier=""]'); await p.taper('#form-chantier [name="nom"]', "Mon chantier"); await p.message(/validation comptable de cette facture est annulée/); retard = () => 0; assert.equal(await p.valeur('#form-chantier [name="nom"]'), "Mon chantier");
  },
  async "deux règles oubliées de suite"() {
    const p = await avec("direction", "s1"); for (const n of ["Un", "Deux"]) { await banc("poser", facture("s" + n, "validee", { fournisseur: n })); await banc("anEcrireRegle", "regle" + n, n, "essaiaaa0001", ""); } await p.recharger(); await p.clic('[data-vue="fournisseurs"]'); await p.quand("document.querySelectorAll('[data-oublier^=regle]').length===2"); retard = (c) => (c.action === "regle_supprimer" ? 200 : 0); await p.ev("document.querySelectorAll('[data-oublier^=regle]').forEach(b=>b.click())"); await p.quand("!document.querySelector('[data-oublier^=regle]')"); retard = () => 0;
  },
  async "connexion coupée : rien n'est perdu, rien n'est faussement annoncé"() {
    const p = await avec("direction", "t1"); await collegue("direction", "t1", { action: "comptable" }); await p.recharger();
    await p.taper(NUMERO, "JAMAIS PARTI"); coupure = () => "avant"; await p.clic("#garder"); await p.message(/connexion a été coupée.*Ce que vous avez tapé est gardé/); assert.equal(await p.valeur(NUMERO), "JAMAIS PARTI"); coupure = () => ""; await p.clic("#garder"); await p.message(/annulée/); assert.equal((await lire("t1")).numero, "JAMAIS PARTI");
    await collegue("direction", "t1", { action: "comptable" }); await p.recharger(); await p.taper(NUMERO, "RÉPONSE PERDUE"); coupure = (c) => (c.action === "facture" ? "après" : ""); await p.clic("#garder"); await p.message(/C'est enregistré.*annulée/); coupure = () => ""; assert.deepEqual([await p.valeur(NUMERO), (await lire("t1")).numero], ["RÉPONSE PERDUE", "RÉPONSE PERDUE"]); assert.doesNotMatch(await p.texte("fiche"), /autre poste|non enregistrés/);
    await p.taper(NUMERO, "TOUT PERDU"); let n = 0; coupure = (c) => (c.action === "facture" ? "après" : "avant"); await p.clic("#garder"); await p.message(/On ne sait pas/); coupure = () => ""; await p.clic("#garder"); await garde(p); await p.silence(); assert.equal((await lire("t1")).numero, "TOUT PERDU");
    coupure = () => "avant"; await p.recharger(); await p.quand("/Liste non mise à jour/.test(document.getElementById('etat-serveur').textContent)"); assert.equal(await p.valeur(NUMERO), "TOUT PERDU", "la liste déjà affichée reste à l'écran"); coupure = () => ""; await p.recharger();
    await p.taper(NUMERO, "MÊME SAISIE"); await collegue("direction", "t1", { action: "facture", numero: "MÊME SAISIE" }); await p.recharger(); assert.doesNotMatch(await p.texte("fiche"), /autre poste|non enregistrés/); await p.clic("#garder"); await garde(p); await p.silence();
  },
  async "réponse coupée en son milieu : jamais prise pour une réussite"() {
    const p = await avec("direction", "h1"); let n = 0; coupure = (c) => (c.action === "facture" && !n++ ? "milieu" : ""); await p.taper(NUMERO, "MILIEU"); await p.clic("#garder"); await garde(p); await p.silence(); assert.deepEqual([await p.valeur(NUMERO), (await lire("h1")).numero], ["MILIEU", "MILIEU"], "la liste relue confirme l'enregistrement");
    const avant = await p.ev("document.querySelectorAll('#page tr[data-facture]').length"); await p.taper(NUMERO, "GARDE"); coupure = () => "milieu"; await p.clic("#garder"); await p.message(/On ne sait pas si/); assert.deepEqual([await p.valeur(NUMERO), await p.ev("document.querySelectorAll('#page tr[data-facture]').length")], ["GARDE", avant], "ni liste vidée ni saisie perdue");
  },
  async "chantier : réponse perdue puis nouvel envoi, ni doublon ni faux refus"() {
    const p = await avec("direction", "h2"), noms = async (x) => (await p.ev("window.__classeurAnalytique()")).chantiers.filter((l) => l[0] === x), envoyer = () => p.ev("document.querySelector('#form-chantier').requestSubmit()"), ferme = () => p.quand("!document.getElementById('voile').classList.contains('ouvert')"), remplir = (k, v) => p.ev(`document.querySelector('#form-chantier').elements[${JSON.stringify(k)}].value=${JSON.stringify(v)}`);
    await p.clic('[data-vue="chantiers"]'); let n = 0; coupure = (c) => (c.action === "chantier" && !n++ ? "après" : ""); await p.clic('[data-fiche-chantier=""]'); const neuf = await p.ev("document.querySelector('#form-chantier').getAttribute('data-nouveau')"); await remplir("nom", "[ESSAI] Neuf"); await remplir("marche", "1000"); await envoyer(); await p.message(/rien ne sera créé en double/); assert.equal(await p.ev("document.querySelector('#form-chantier').elements.nom.value"), "[ESSAI] Neuf"); await envoyer(); await ferme(); assert.equal((await noms("[ESSAI] Neuf")).length, 1);
    n = 0; await p.clic(`[data-voir-chantier="${neuf}"]`); await p.clic(`[data-fiche-chantier="${neuf}"]`); await remplir("marche", "250000"); await envoyer(); await p.message(/rien ne sera créé en double/); await envoyer(); await ferme(); await p.silence(); const l = (await p.ev("window.__classeurAnalytique()")).chantiers.filter((x) => x[3] === 250000); assert.equal(l.length, 1);
    n = 0; await p.clic(`[data-fiche-chantier="${neuf}"]`); await remplir("marche", "3000"); await envoyer(); await p.message(/rien ne sera créé en double/); await remplir("marche", "4000"); await envoyer(); await ferme(); await p.silence(); assert.equal((await noms("[ESSAI] Neuf"))[0][3], 4000, "une correction après coupure n'est pas un conflit");
  },
  async "le redessin garde le défilement de la liste"() {
    for (let i = 0; i < 40; i++) await banc("poser", facture("u" + i)); const p = await avec("direction", "u3"); await p.ev("document.querySelector('.defile').scrollTop=300"); await p.recharger(); assert.equal(await p.ev("document.querySelector('.defile').scrollTop"), 300);
  },
  async "une liste dépassée ne recouvre pas un enregistrement"() {
    const p = await avec("direction", "k1"); retard = (c) => (c.action === "liste" ? 600 : 0); const r = p.recharger(); await attente(150); await p.taper(NUMERO, "NEUF"); await p.clic("#garder"); await p.quand("/N-k1|NEUF/.test(document.querySelector('#page tr[data-facture=k1]').textContent)"); await r; await attente(1300); retard = () => 0; await p.calme();
    assert.deepEqual([await p.valeur(NUMERO), (await lire("k1")).numero], ["NEUF", "NEUF"]); assert.doesNotMatch(await p.texte("fiche"), /autre poste/);
  },
  async "chantier supprimé : montré, gardé, jamais signé"() {
    const p = await avec("direction", "z1", "validee", { ligne: { chantier: "essaiaaa0003" } }); await banc("sansChantier", "essaiaaa0003"); await p.recharger(); assert.equal(await p.ev("document.querySelector('[data-k=chantier]').selectedOptions[0].textContent"), "Chantier supprimé"); assert.match(await p.texte("controle"), /1 ligne sur un chantier supprimé/); await p.image("chantier-supprime");
    await p.clic(COMPTA); await p.message(/chantier supprimé du tableau de bord/); await p.clic("#garder"); await garde(p); assert.deepEqual([(await lire("z1")).etat, (await lire("z1")).lignes[0].chantier], ["validee", "essaiaaa0003"]); await p.clic("#valider"); await p.message(/chantier supprimé/);
    const C = (await p.ev("window.__classeurAnalytique()")).chantiers, validees = await p.ev("window.__classeurAnalytique().lignes.filter(l=>l[8]==='Validée').reduce((s,l)=>s+l[7],0)"); assert.match(C.at(-1)[0], /Chantiers supprimés/); assert.equal(C.slice(1).reduce((s, l) => s + l[5], 0), validees, "export par chantier : tout est compté"); await p.clic('[data-vue="synthese"]'); assert.match(await p.texte("page"), /Chantiers supprimés/); await p.image("synthese"); await p.clic('[data-vue="factures"]');
    await p.taper('[data-k="chantier"]', "essaiaaa0002"); await p.clic("#garder"); await garde(p); await p.clic(COMPTA); await p.quand(`document.querySelector(${JSON.stringify(PAYER)})`);
  },
  async "un message qui dure ne cache aucun bouton, et se ferme sans rien déclencher"() {
    const p = await avec("direction", "y1"), avis = "document.getElementById('etat-serveur')"; coupure = () => "avant";
    for (const [l, h, m] of [[1440, 900], [1240, 800], [1000, 700], [390, 844, true]]) {
      await p.taille(l, h, m); await p.recharger(); await p.quand(avis + ".className==='non'"); assert.deepEqual(await p.caches("#fiche button, #menu button"), [], l + " px"); await p.image("message-" + l);
      const n = envois.length; await p.souris("#etat-serveur"); assert.equal(await p.texte("etat-serveur"), "", "refermé"); await attente(80); assert.equal(envois.length, n, "rien ne part dessous");
    }
    await p.taille(1440, 900); await p.recharger(); await p.quand(avis + ".className==='non'"); assert.ok(await p.ev(avis + ".getBoundingClientRect().right<=document.getElementById('page').getBoundingClientRect().left"), "grand écran : sous le menu"); await p.ev("document.dispatchEvent(new KeyboardEvent('keydown',{key:'Escape'}))"); assert.equal(await p.texte("etat-serveur"), "", "refermé au clavier");
    assert.notEqual(await p.ev("getComputedStyle(" + avis + ").display"), "none", "zone annoncée par les lecteurs d'écran");
  },
  async "fiche chantier et motif de retour : jamais fermés sans prévenir"() {
    const p = await avec("direction", "x1", "soumise"), ouverte = () => p.ev("!!document.querySelector('#voile.ouvert')"), CH = '#form-chantier [name=reference]';
    await p.clic("#retourner"); await p.taper("#retour-motif", "motif"); await p.ev("document.dispatchEvent(new KeyboardEvent('keydown',{key:'Escape'}))"); await p.ev("document.dispatchEvent(new KeyboardEvent('keydown',{key:'Escape'}))"); assert.ok(await ouverte()); assert.match(await p.texte("voile"), /pas enregistré/); await p.plusTard(); await p.ev("document.dispatchEvent(new KeyboardEvent('keydown',{key:'Escape'}))"); assert.ok(!(await ouverte()));
    await p.clic('[data-vue="chantiers"]'); await p.clic('[data-fiche-chantier=""]'); await p.clic("#voile [data-fermer]"); assert.ok(!(await ouverte()), "sans saisie : fermée du premier coup");
    await p.clic('[data-fiche-chantier=""]'); await p.taper(CH, "R1"); await p.clic("#voile [data-fermer]"); assert.equal(await p.valeur(CH), "R1"); await p.taper(CH, "R2"); assert.doesNotMatch(await p.texte("voile"), /pas enregistré/); await p.plusTard(); await p.clic("#voile [data-fermer]"); assert.ok(await ouverte(), "prévenu de nouveau après une frappe"); await p.plusTard(); await p.clic("#voile [data-fermer]"); assert.ok(!(await ouverte()));
  },
  async "suivi : une saisie n'est jamais perdue sans prévenir"() {
    const p = await poste("direction"), NOTE = "#f-piece [name=note]", ouverte = () => p.ev("!!document.querySelector('#voile.ouvert')"), echap = (repeat = false) => p.ev(`document.dispatchEvent(new KeyboardEvent('keydown',{key:'Escape',repeat:${repeat}}))`), piece = (nom) => p.ev(`[...document.querySelectorAll('[data-piece]')].find(e=>e.textContent.includes(${JSON.stringify(nom)})).click()`);
    await p.aller("/suivi.html"); await p.quand("document.querySelector('#initialiser')"); if (!(await p.ev("document.querySelector('[data-piece]')?1:0"))) await p.clic("#initialiser"); await p.quand("document.querySelectorAll('[data-piece]').length>5"); await p.quand("document.getElementById('etat-serveur').textContent===''");
    await piece("OPR"); await p.taper(NOTE, "double geste"); await echap(); await echap(); await echap(true); assert.ok(await ouverte(), "deux gestes collés n'en font qu'un"); assert.match(await p.texte("f-msg"), /pas enregistré/);
    await p.plusTard(); await echap(true); assert.ok(await ouverte(), "touche maintenue"); await p.clic("[data-histo]"); assert.ok(!(await ouverte()) || (await p.quand("/Historique de la pièce/.test(document.getElementById('voile').textContent)"), true), "second geste : l'historique s'ouvre"); await p.clic("#voile [data-fermer]"); assert.ok(!(await ouverte()));
    await piece("OPR"); await p.taper(NOTE, "historique"); await p.clic("[data-histo]"); await attente(150); assert.equal(await p.valeur(NOTE), "historique", "l'historique ne remplace pas une saisie sans prévenir");
    coupure = (c) => (c.action === "liste" ? "" : "avant"); await p.ev("document.getElementById('f-piece').requestSubmit()"); await p.quand("/connexion a été coupée/.test(document.getElementById('f-msg').textContent)"); coupure = () => ""; await p.plusTard(); await echap(); assert.ok(await ouverte(), "avertissement remis après un refus"); await p.plusTard(); await echap(); assert.ok(!(await ouverte()));
    retard = (c) => (c.action === "modifier" ? 500 : 0); await piece("DOE"); await p.taper(NOTE, "en route"); await p.ev("document.getElementById('f-piece').requestSubmit()"); await echap(); assert.match(await p.texte("f-msg"), /L'envoi n'est pas terminé/); await p.quand("!document.querySelector('#voile.ouvert')", "fermée une fois enregistrée"); retard = () => 0;
    await piece("Retenue de garantie"); await p.taper(NOTE, "tapée à côté"); await p.taper("#rg-caution", "REF-1"); await p.taper("#rg-relance", "[ESSAI] appel"); await p.clic("#rg-relancer"); await p.quand("/\\[ESSAI\\] appel/.test(document.getElementById('bloc-retenue').textContent)"); assert.deepEqual([await p.valeur(NOTE), await p.valeur("#rg-caution"), await p.valeur("#rg-relance")], ["tapée à côté", "REF-1", ""], "une relance notée garde le reste de la saisie");
    await p.ev("document.getElementById('f-piece').requestSubmit()"); await p.quand("/Le reste de votre saisie/.test(document.getElementById('f-msg').textContent)"); assert.deepEqual([await p.valeur("#rg-caution"), await p.ev(`document.querySelector(${JSON.stringify(NOTE)}).defaultValue`)], ["REF-1", "tapée à côté"]); await p.clic("#rg-enregistrer"); await p.quand("document.getElementById('rg-caution')?.defaultValue==='REF-1'"); await echap(); assert.ok(!(await ouverte()), "tout est enregistré : fermée du premier coup");
    await p.quand("document.getElementById('etat-serveur').textContent===''"); await p.clic("#relance"); await echap(); assert.ok(!(await ouverte()), "texte non modifié"); await p.clic("#relance"); await p.taper("#relance-texte", "mon texte"); await echap(); assert.ok(await ouverte()); assert.match(await p.texte("etat-serveur"), /pas copié/); await p.plusTard(); await echap(); assert.ok(!(await ouverte()));
  },
  async "suivi : ce qui est tapé pendant un envoi, à côté d'un envoi ou après une coupure"() {
    const p = await poste("direction"), NOTE = "#f-piece [name=note]", ouverte = () => p.ev("!!document.querySelector('#voile.ouvert')"), fermerFiche = async () => { await p.ev("document.dispatchEvent(new KeyboardEvent('keydown',{key:'Escape'}))"); await p.plusTard(); await p.ev("document.dispatchEvent(new KeyboardEvent('keydown',{key:'Escape'}))"); assert.ok(!(await ouverte())); }, piece = (nom) => p.ev(`[...document.querySelectorAll('[data-piece]')].find(e=>e.textContent.includes(${JSON.stringify(nom)})).click()`);
    await p.aller("/suivi.html"); await p.quand("document.querySelectorAll('[data-ch]').length>1"); await p.clic("[data-ch=essaiaaa0002]"); await p.clic("#initialiser"); await p.quand("document.querySelectorAll('[data-piece]').length>5&&document.getElementById('etat-serveur').textContent===''");
    await p.clic("#ajouter"); await p.quand("document.querySelector('#f-piece [name=type]')"); await p.ev("(()=>{const t=document.querySelector('#f-piece [name=type]');t.value='marche';t.dispatchEvent(new Event('change',{bubbles:true}))})()"); await p.taper("#f-piece [name=libelle]", "[ESSAI] Neuve"); retard = (c) => (c.action === "creer" ? 400 : 0); coupure = (c) => (c.action === "creer" ? "après" : ""); const n = envois.length;
    await p.ev("document.getElementById('f-piece').requestSubmit()"); assert.ok(await p.ev(`document.querySelector(${JSON.stringify(NOTE)}).disabled`), "fiche neuve : figée pendant l'envoi"); await p.ev("document.getElementById('f-piece').requestSubmit()"); await p.quand("/connexion a été coupée/.test(document.getElementById('f-msg').textContent)"); assert.ok(!(await p.ev(`document.querySelector(${JSON.stringify(NOTE)}).disabled`))); assert.equal(envois.slice(n).filter((c) => c.action === "creer").length, 1, "un seul envoi");
    await p.ev("document.dispatchEvent(new KeyboardEvent('keydown',{key:'Escape'}))"); assert.match(await p.texte("f-msg"), /On ne sait pas/); retard = () => 0; coupure = () => ""; await p.ev("document.getElementById('f-piece').requestSubmit()"); await p.quand("!document.querySelector('#voile.ouvert')"); assert.equal(await p.ev("[...document.querySelectorAll('[data-piece]')].filter(e=>e.textContent.includes('[ESSAI] Neuve')).length"), 1, "aucun doublon");
    await piece("OPR"); retard = (c) => (c.action === "liste" ? 300 : 0); await p.clic("[data-histo]"); await p.taper(NOTE, "tapée avant l'historique"); await p.quand("/Historique non ouvert/.test(document.getElementById('f-msg').textContent)"); assert.equal(await p.valeur(NOTE), "tapée avant l'historique"); await fermerFiche();
    await piece("OPR"); await p.clic("[data-histo]"); await fermerFiche(); await piece("DOE"); await p.taper(NOTE, "autre fiche"); await attente(450); assert.equal(await p.valeur(NOTE), "autre fiche", "un historique en retard ne remplace pas une autre fiche"); retard = () => 0; await fermerFiche();
    await piece("Retenue de garantie"); await p.taper("#rg-montant", "1000"); await p.clic("#rg-enregistrer"); await p.quand("document.getElementById('rg-r-montant')"); await p.taper("#rg-caution", "REF-9"); await p.taper("#rg-relance", "courrier"); await p.taper("#rg-r-montant", "500"); await p.taper("#rg-r-note", "acompte"); await p.taper("#rg-j-nom", "scan"); await p.clic("#rg-enregistrer"); await p.quand("document.getElementById('rg-caution')?.defaultValue==='REF-9'");
    assert.deepEqual([await p.valeur("#rg-relance"), await p.valeur("#rg-r-montant"), await p.valeur("#rg-r-note"), await p.valeur("#rg-j-nom")], ["courrier", "500", "acompte", "scan"], "enregistrer la retenue garde ce qui ne part pas"); await fermerFiche();
    await piece("Retenue de garantie"); await p.taper("#rg-caution", "REF-10"); await p.taper("#rg-relance", "à côté"); coupure = (c) => (c.action === "retenue" ? "avant" : ""); const r = envois.length; for (let i = 0; i < 2; i++) { await p.clic("#rg-enregistrer"); await p.quand("/connexion a été coupée/.test(document.getElementById('f-msg').textContent)"); await p.ev("document.getElementById('f-msg').textContent=''"); } coupure = () => ""; await p.clic("#rg-enregistrer"); await p.quand("document.getElementById('rg-caution')?.defaultValue==='REF-10'");
    const partis = envois.slice(r).filter((c) => c.action === "retenue").map(({ cle, ...c }) => JSON.stringify(c)); assert.equal(partis.length, 3); assert.equal(new Set(partis).size, 1, "après une coupure, le même contenu repart"); assert.deepEqual([Object.keys(JSON.parse(partis[0])).sort(), JSON.parse(partis[0]).caution], [["action", "caution", "id"], { reference: "REF-10" }], "seul le champ changé part : un autre poste n'est pas écrasé"); assert.equal(await p.valeur("#rg-relance"), "à côté"); await fermerFiche();
    await piece("Retenue de garantie"); await p.taper(NOTE, "note seule"); await p.taper("#rg-montant", "777"); coupure = (c) => (c.action === "modifier" ? "avant" : ""); await p.ev("document.getElementById('f-piece').requestSubmit()"); await p.quand("/connexion a été coupée/.test(document.getElementById('f-msg').textContent)"); coupure = () => ""; assert.deepEqual(await p.ev("Object.keys(document.getElementById('f-piece').incertains)"), ["note"], "un champ qui n'est pas parti n'est pas incertain"); await fermerFiche(); await p.clic("#etat-serveur");
    /* restitution et relance reçues par le serveur, réponse perdue : un autre enregistrement passe, puis on recommence comme l'écran le dit */
    const lignes = (t) => p.ev(`document.getElementById('bloc-retenue').textContent.split(${JSON.stringify(t)}).length-1`), coupe = async (action, bouton) => { coupure = (c) => (c.action === action ? "après" : ""); await p.clic(bouton); await p.quand("/connexion a été coupée/.test(document.getElementById('f-msg').textContent)"); coupure = () => ""; };
    await piece("Retenue de garantie"); await p.taper("#rg-r-date", "2026-12-02"); await p.taper("#rg-r-montant", "300"); await p.taper("#rg-r-note", "UNIQUE-R"); await p.taper("#rg-relance", "UNIQUE-L"); await coupe("restitution", "#rg-restituer"); await coupe("relance", "#rg-relancer");
    await p.taper("#rg-caution", "REF-11"); await p.clic("#rg-enregistrer"); await p.quand("document.getElementById('rg-caution')?.defaultValue==='REF-11'"); await p.taper(NOTE, "entre-temps"); await p.ev("document.getElementById('f-piece').requestSubmit()"); await p.quand("/Le reste de votre saisie/.test(document.getElementById('f-msg').textContent)"); assert.deepEqual([await p.valeur("#rg-r-montant"), await p.valeur("#rg-relance")], ["300", "UNIQUE-L"]);
    await p.clic("#rg-restituer"); await p.quand("document.getElementById('rg-r-montant').value===''"); await p.clic("#rg-relancer"); await p.quand("document.getElementById('rg-relance').value===''"); assert.deepEqual([await lignes("UNIQUE-R"), await lignes("UNIQUE-L")], [1, 1], "refait après un autre enregistrement : compté une seule fois");
    await p.taper("#rg-relance", "UNIQUE-L"); await p.clic("#rg-relancer"); await p.quand("document.getElementById('rg-relance').value===''"); assert.equal(await lignes("UNIQUE-L"), 2, "une nouvelle relance voulue passe"); await fermerFiche(); await p.ev("document.getElementById('etat-serveur').click()");
    await p.quand("document.getElementById('etat-serveur').textContent===''"); await p.clic("#relance"); await p.taper("#relance-texte", "mon texte"); await fermerFiche(); assert.equal(await p.texte("etat-serveur"), "", "l'avis part avec la fenêtre");
    for (const [secours, attendu] of [[true, /^Texte copié/], [false, /^Copie impossible/]]) { await p.clic("#relance"); await p.taper("#relance-texte", "copie " + secours); await p.ev(`navigator.clipboard.writeText=()=>Promise.reject(Error("refus"));document.execCommand=()=>${secours}`); await p.clic("#copier"); await p.quand(`${attendu}.test(document.getElementById('etat-serveur').textContent)`); await p.ev("document.dispatchEvent(new KeyboardEvent('keydown',{key:'Escape'}))"); assert.equal(await ouverte(), !secours, "copié : fermé du premier coup ; pas copié : prévenu"); if (!secours) { await p.plusTard(); await p.ev("document.dispatchEvent(new KeyboardEvent('keydown',{key:'Escape'}))"); } }
  },
  async "fiche chantier et motif de retour : un envoi lent ou coupé"() {
    const p = await avec("direction", "x2", "soumise"), ouverte = () => p.ev("!!document.querySelector('#voile.ouvert')"), CH = '#form-chantier [name=reference]', echap = (repeat = false) => p.ev(`document.dispatchEvent(new KeyboardEvent('keydown',{key:'Escape',repeat:${repeat}}))`);
    await p.clic("#retourner"); await p.taper("#retour-motif", "motif lent"); await echap(); await p.plusTard(); await echap(true); assert.ok(await ouverte(), "touche maintenue : la fenêtre reste"); retard = (c) => (c.action === "retourner" || c.action === "chantier" ? 500 : 0);
    await p.clic("#retourner-oui"); assert.ok(await p.ev("document.getElementById('retour-motif').disabled")); await echap(); assert.match(await p.texte("voile"), /L'envoi n'est pas terminé/); await p.plusTard(); await echap(); assert.ok(!(await ouverte()));
    const fiche = async (id) => { await p.clic('[data-vue="chantiers"]'); await p.clic(`[data-voir-chantier="${id}"]`); await p.clic(`[data-fiche-chantier="${id}"]`); };
    await fiche("essaiaaa0002"); await p.taper(CH, "autre fiche"); await p.quand("/Facture retournée/.test(document.getElementById('etat-serveur').textContent)"); assert.equal(await p.valeur(CH), "autre fiche", "la réponse d'un motif ne ferme pas une autre fenêtre");
    await p.ev("document.getElementById('form-chantier').requestSubmit()"); await echap(); await p.plusTard(); await echap(); await fiche("essaiaaa0001"); await p.taper(CH, "encore une"); await p.quand("/Chantier enregistré/.test(document.getElementById('etat-serveur').textContent)"); assert.equal(await p.valeur(CH), "encore une");
    const n = envois.length; await p.ev("document.getElementById('form-chantier').requestSubmit()"); await echap(); await p.plusTard(); await echap(); await fiche("essaiaaa0001"); await p.taper(CH, "encore une"); await p.ev("document.getElementById('form-chantier').requestSubmit()"); await p.message(/encore en cours/); assert.ok(!(await p.ev("document.querySelector('[data-incertain]')?1:0"))); assert.equal(envois.slice(n).filter((c) => c.action === "chantier").length, 1); await p.calme(); await p.quand("/Chantier enregistré/.test(document.getElementById('etat-serveur').textContent)"); assert.equal(await p.valeur(CH), "encore une", "rouverte pendant son propre envoi : la saisie reste"); retard = () => 0;
    coupure = (c) => (c.action === "chantier" ? "avant" : ""); await p.ev("document.getElementById('form-chantier').requestSubmit()"); await p.message(/connexion a été coupée/); coupure = () => ""; await echap(); assert.match(await p.texte("voile"), /On ne sait pas si c'est enregistré/); assert.equal(await p.valeur(CH), "encore une"); await p.ev("document.getElementById('form-chantier').requestSubmit()"); await p.quand("!document.querySelector('#voile.ouvert')", "fermée une fois enregistrée");
  },
  async "suivi : chantiers accessibles à toute largeur, messages et défilement"() {
    const p = await poste("direction"), avis = "document.getElementById('etat-serveur')"; await p.aller("/suivi.html"); await p.quand("document.querySelectorAll('[data-piece]').length>5"); await p.quand(avis + ".textContent===''");
    for (const [l, menu] of [[1440, true], [821, true], [820, false], [800, false], [761, false], [760, false], [390, false]]) {
      await p.taille(l, 800, l < 500); assert.deepEqual(await p.ev("[...document.querySelectorAll('#rail-liste,#choix-tel')].map(e=>e.getClientRects().length>0)"), [menu, !menu], l + " px : le menu ou la liste déroulante"); assert.ok(await p.ev("document.documentElement.scrollWidth<=innerWidth&&document.querySelector('.rail').scrollWidth<=document.querySelector('.rail').clientWidth"), l + " px : rien ne sort"); await p.image("suivi-" + l);
    }
    await p.taille(1440, 600); await p.ev("document.getElementById('page').scrollTop=300"); await p.clic("[data-fam=fin], [data-fam]:nth-child(2)"); await p.clic("[data-fam='']"); assert.ok(await p.ev("document.getElementById('page').scrollTop") > 0, "un filtre garde la position"); await p.ev("document.getElementById('page').scrollTop=300"); await p.clic("[data-ch]:not([aria-current])"); assert.equal(await p.ev("document.getElementById('page').scrollTop"), 0, "un autre chantier s'ouvre en haut"); await p.clic("[data-ch]:not([aria-current])");
    if (!(await p.ev("document.querySelector('[data-piece]')"))) await p.clic("[data-ch]");
    for (const [l, h, m] of [[1440, 900], [1240, 800], [1000, 700], [390, 844, true]]) {
      await p.taille(l, h, m); coupure = (c) => (c.action === "liste" ? "" : "avant"); await p.clic("[data-piece]"); await p.taper("#f-piece [name=note]", "Essai " + l); await p.ev("document.getElementById('f-piece').requestSubmit()"); await p.quand(avis + ".className==='non'"); assert.deepEqual(await p.caches("#voile button"), [], l + " px, fiche"); await p.image("suivi-message-" + l);
      await p.ev("document.dispatchEvent(new KeyboardEvent('keydown',{key:'Escape'}))"); assert.match(await p.texte("f-msg"), /On ne sait pas si c'est enregistré/, "une saisie n'est pas jetée sans prévenir"); assert.equal(await p.valeur("#f-piece [name=note]"), "Essai " + l); await p.taper("#f-piece [name=note]", "Suite " + l); assert.equal(await p.texte("f-msg"), ""); await p.ev("document.querySelector('#voile [data-fermer]').click()"); assert.ok(await p.ev("!!document.querySelector('#voile.ouvert')"), "prévenu de nouveau après une frappe"); await p.plusTard();
      await p.ev("document.dispatchEvent(new KeyboardEvent('keydown',{key:'Escape'}))"); assert.ok(await p.ev("!document.querySelector('#voile.ouvert')&&" + avis + ".textContent!==''"), "Échap ferme d'abord la fiche"); assert.deepEqual(await p.caches("#page button, #rail-liste button"), [], l + " px, page"); const n = envois.length; await p.souris("#etat-serveur"); assert.equal(await p.texte("etat-serveur"), ""); assert.equal(envois.length, n);
    }
    await p.taille(1440, 900); await p.clic("#ajouter"); await p.quand("document.querySelector('#voile.ouvert #f-piece')"); await p.clic("#voile [data-fermer]"); assert.ok(await p.ev("!document.querySelector('#voile.ouvert')"), "fiche neuve sans saisie : fermée du premier coup");
    for (const [l, h, m, texte, non] of [[390, 600, true, "Enregistrement…", ""], [720, 450, false, "Enregistré.", ""], [390, 844, true, "Refus très long. ".repeat(30), "non"], [1440, 900, false, "Refus très long. ".repeat(30), "non"]]) {
      await p.taille(l, h, m); await p.clic("[data-piece]"); await p.ev(`(e=>{e.textContent=${JSON.stringify(texte)};e.className=${JSON.stringify(non)}})(${avis})`); assert.deepEqual(await p.caches("#voile button"), [], l + " px : " + texte.slice(0, 16)); await p.image("suivi-bref-" + l + "-" + h);
      await p.ev("document.dispatchEvent(new KeyboardEvent('keydown',{key:'Escape'}))"); assert.ok(await p.ev("!document.querySelector('#voile.ouvert')"), "sans saisie, Échap ferme tout de suite"); if (non) { await p.ev("document.dispatchEvent(new KeyboardEvent('keydown',{key:'Escape'}))"); assert.equal(await p.texte("etat-serveur"), "", "Échap ferme ensuite le message"); }
    }
  },
};
/* un compte sans import n'a pas de dépôt de fichier : on redemande la liste comme le ferait une demande refusée pour cause de version */
async function relire(p) { const id = await p.ev("document.querySelector('#avis-envoyer')?1:0"); assert.ok(id); await p.clic("#avis-envoyer"); await p.message(/modifiée entre-temps|introuvable|corbeille|non autorisé/); await p.calme(); }
async function avec(role, id, etat = "validee", plus) { if (etat) await banc("poser", facture(id, etat, plus)); const p = await poste(role); await p.ouvrir(id); return p; }

const minuterie = setTimeout(() => { console.log("ÉCHEC  délai dépassé", exceptions); ch.kill(); process.exit(1); }, 115000);
let echecs = 0, faites = 0;
for (const [nom, etape] of Object.entries(etapes)) {
  if (process.argv[2] && !nom.includes(process.argv[2])) continue;
  retard = () => 0; coupure = () => ""; faites++; const debut = Date.now();
  try { await etape(); console.log(`OK     ${nom} (${Date.now() - debut} ms)`); } catch (x) { echecs++; console.log(`ÉCHEC  ${nom} — ${x.stack?.split("\n").slice(0, 12).join("\n")}`); }
}
clearTimeout(minuterie); ferme = true;
if (exceptions.length) { echecs++; console.log("ÉCHEC  erreurs dans la page :", exceptions); }
const parti = new Promise((ok) => ch.once("exit", ok)); await cdp("Browser.close"); await Promise.race([Promise.all([parti, mf.dispose().catch(() => {})]), attente(5000)]);
try { rmSync(profil, { recursive: true, force: true, maxRetries: 5, retryDelay: 200 }); } catch {}
if (!faites) { echecs++; console.log("ÉCHEC  aucune étape ne porte ce nom :", process.argv[2]); }
console.log(echecs ? `Page des factures : ${echecs} défaut(s).` : "Page des factures : tout est conforme."); process.exit(echecs ? 1 : 0);
