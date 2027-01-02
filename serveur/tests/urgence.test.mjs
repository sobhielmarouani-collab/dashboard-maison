// Test de non-régression du serveur SIGMA. Données entièrement fictives. Lancement : npm test (dans serveur/).
// Désactivation d'urgence d'un compte : par la vraie porte d'entrée du serveur et le VRAI coffre (SQLite en mémoire).
// Elle ne fait que désactiver et fermer les sessions ; elle est réservée à la direction, exige une confirmation tapée,
// ne touche à aucune permission, ne réactive jamais, protège le propriétaire et le dernier compte de direction.
import assert from "node:assert/strict";
import { DatabaseSync } from "node:sqlite";
const R = (f) => new URL("../src/" + f, import.meta.url).href;
const { Coffre } = await import(R("coffre.js"));
const { default: serveur } = await import(R("index.js"));
const { MINUTES_SESSION_URGENCE, MOT_URGENCE } = await import(R("urgence-page.js"));

const db = new DatabaseSync(":memory:");
const sql = { exec(requete, ...p) { if (!p.length && /;\s*\S/.test(requete)) { db.exec(requete); return { toArray: () => [], one: () => null }; } const s = db.prepare(requete); const l = /^\s*(SELECT|PRAGMA|WITH)/i.test(requete) || /RETURNING/i.test(requete) ? s.all(...p) : (s.run(...p), []); return { toArray: () => l, one: () => l[0], [Symbol.iterator]: () => l[Symbol.iterator]() }; } };
const vrai = new Coffre({ storage: { sql, transactionSync: (f) => f() }, blockConcurrencyWhile: async (f) => f() }, {});
// la session est simulée (qui est connecté), tout le reste est le vrai coffre ; on compte les écritures de comptes
let courant = null; const appels = [];
const coffre = new Proxy(vrai, { get: (o, k) => (k === "then" ? undefined : k === "lireSession" ? async () => courant : typeof o[k] === "function" ? (...a) => { appels.push(k); return o[k](...a); } : o[k]) });
const SERVEUR = "https://serveur.example", INTERFACE = "https://interface.example";
const env = { ORIGINES_AUTORISEES: INTERFACE, ADRESSES_AUTORISEES: "patron@example.com", GOOGLE_CLIENT_ID: "id-fictif", COFFRE: { idFromName: () => "id", get: () => coffre } };
const appel = async (chemin, email, corps, { origine = INTERFACE, methode, e = env, entetes = {} } = {}) => {
  courant = email; appels.length = 0;
  const init = { method: methode || (corps ? "POST" : "GET"), headers: { Authorization: "Bearer " + "a".repeat(40) } };
  if (origine) init.headers.Origin = origine;
  Object.assign(init.headers, entetes);
  if (corps) { init.body = JSON.stringify(corps); init.headers["Content-Type"] = "application/json"; }
  const r = await serveur.fetch(new Request(SERVEUR + chemin, init), e, { waitUntil() {} });
  const texte = await r.text(); let json = null; try { json = JSON.parse(texte); } catch {}
  return { statut: r.status, json, texte, entetes: r.headers };
};
const brut = (e) => db.prepare("SELECT profil, actif, droits, nom FROM comptes WHERE email = ?").get(e);
const sessions = (e) => db.prepare("SELECT COUNT(*) AS n FROM sessions WHERE email = ?").get(e).n;
const journal = () => db.prepare("SELECT action, detail FROM journal ORDER BY id").all().map((l) => `${l.action} · ${l.detail}`);
const image = () => JSON.stringify(db.prepare("SELECT email, profil, actif, droits, nom, modifie FROM comptes ORDER BY email").all());

vrai.ecrireCompte("cond@example.com", "CONDUCTEUR ESSAI", "conducteur", true, '{"finances":true}');
vrai.ecrireCompte("sec@example.com", "SECRETAIRE ESSAI", "secretaire", true, '{"_revu":true,"an_validation":true}');
vrai.ecrireCompte("chef@example.com", "CHEF ESSAI", "chef", true, '{"_chantiers":["c1aaaaaa"]}');
vrai.ecrireCompte("dir2@example.com", "DIRECTION 2", "direction", true, "{}");
vrai.ecrireCompte("parti@example.com", "PARTI", "secretaire", false, "{}");
// une fiche trafiquée qui prétend au droit d'administration : ce droit est réservé au profil direction, il ne lui est pas reconnu
// (le serveur vérifie en plus le profil lui-même : deux verrous, dont le second ne peut pas être atteint seul par une route)
vrai.ecrireCompte("admin@example.com", "SECRETAIRE ADMIN", "secretaire", true, '{"_revu":true,"administration":true}');
for (const [n, e] of [["s1", "cond@example.com"], ["s2", "cond@example.com"], ["s3", "sec@example.com"], ["s4", "dir2@example.com"]]) vrai.creerSession(n, e, Date.now() + 1e7);
const OK = (email) => ({ email, confirmation: `${MOT_URGENCE} ${email}` });

// ===== la page : servie par le serveur, sans session ni origine, sans donnée, verrouillée =====
{
  const p = await appel("/urgence", null, null, { origine: null });
  assert.equal(p.statut, 200); assert.match(p.entetes.get("content-type"), /^text\/html/); assert.equal(p.entetes.get("cache-control"), "no-store");
  const csp = p.entetes.get("content-security-policy");
  assert.match(csp, /default-src 'none'/); assert.match(csp, /frame-ancestors 'none'/); assert.match(csp, /form-action 'none'/); assert.match(csp, /connect-src 'self' https:\/\/accounts\.google\.com\/gsi\//);
  assert.ok(!/script-src[^;]*'unsafe-inline'/.test(csp) && /script-src 'nonce-[A-Za-z0-9+/=]{20,}'/.test(csp), "aucun script hors de celui de la page (jeton à usage unique)");
  assert.equal(p.entetes.get("x-frame-options"), "DENY");
  const p2 = await appel("/urgence", null, null, { origine: null });
  assert.notEqual(csp, p2.entetes.get("content-security-policy"), "jeton différent à chaque réponse");
  assert.ok(!/example\.com|CONDUCTEUR|id-fictif|Bearer [a-z0-9]/.test(p.texte), "la page ne contient ni compte, ni identifiant, ni jeton");
  assert.ok(p.texte.includes("/urgence/desactiver") && p.texte.includes("Elle ne modifie aucune permission, ne réactive jamais un compte"));
  assert.deepEqual(appels, [], "servir la page ne lit rien dans le coffre");
  for (const methode of ["POST", "PUT", "DELETE"]) assert.equal((await appel("/urgence", "patron@example.com", null, { methode, origine: INTERFACE })).statut, 405);
  // le script de la page est du JavaScript valide (aucun autre outil ne le lit) et ne construit jamais de HTML à partir de données
  const script = p.texte.match(/<script nonce="[^"]+">([\s\S]*)<\/script>/)[1];
  const { Script } = await import("node:vm"); new Script(script);
  assert.ok(!/innerHTML|document\.write|eval\(|insertAdjacentHTML/.test(script), "données écrites par textContent seulement");
  assert.ok(script.includes("duree:'courte'") && script.includes("$('go').disabled=!(e&&$('mot').value.trim()===mot);"), "session courte demandée ; bouton inactif tant que le mot n'est pas tapé");
}

// ===== comme un vrai navigateur : une lecture de la page vers sa propre adresse n'annonce PAS d'origine, elle dit « same-origin » =====
{
  const meme = { origine: null, entetes: { "Sec-Fetch-Site": "same-origin" } };
  assert.equal((await appel("/config", null, null, meme)).statut, 200, "la page d'urgence lit /config sans en-tête Origin");
  assert.equal((await appel("/urgence/comptes", "patron@example.com", null, meme)).statut, 200, "et la liste des comptes");
  assert.equal((await appel("/urgence/comptes", "cond@example.com", null, meme)).statut, 403, "toujours réservé à la direction");
  assert.equal((await appel("/urgence/comptes", null, null, meme)).statut, 401, "toujours sous session");
  // ce repli ne vaut pour aucune autre route, ni pour une autre valeur de l'en-tête, ni sans lui
  for (const chemin of ["/comptes", "/session", "/journal", "/analytique", "/taches", "/partage", "/alertes"]) assert.equal((await appel(chemin, "patron@example.com", null, meme)).statut, 403, `${chemin} : fermé sans origine`);
  for (const site of ["cross-site", "same-site", "none", ""]) assert.equal((await appel("/urgence/comptes", "patron@example.com", null, { origine: null, entetes: { "Sec-Fetch-Site": site } })).statut, 403, `Sec-Fetch-Site: ${site}`);
  assert.equal((await appel("/urgence/comptes", "patron@example.com", null, { origine: "https://ailleurs.example", entetes: { "Sec-Fetch-Site": "same-origin" } })).statut, 403, "une origine étrangère annoncée l'emporte");
}

// ===== session courte pour la page d'urgence =====
{
  assert.equal(MINUTES_SESSION_URGENCE, 20);
  const source = (await import("node:fs")).readFileSync(new URL("../src/index.js", import.meta.url), "utf8");
  assert.ok(source.includes('corps.duree === "courte" ? MINUTES_SESSION_URGENCE * 60 * 1000 :'), "la connexion honore la durée courte");
}

// ===== origines : l'adresse du serveur lui-même n'est admise que pour les routes de la page d'urgence =====
{
  for (const chemin of ["/urgence/comptes", "/config"]) assert.equal((await appel(chemin, "patron@example.com", null, { origine: SERVEUR })).statut, 200, `${chemin} depuis la page d'urgence`);
  for (const chemin of ["/comptes", "/session", "/journal", "/analytique", "/taches", "/partage", "/alertes", "/briefing", "/conso"]) assert.equal((await appel(chemin, "patron@example.com", null, { origine: SERVEUR })).statut, 403, `${chemin} : fermé à cette origine`);
  assert.equal((await appel("/comptes", "patron@example.com", { formulaire: 2, email: "x@example.com", profil: "secretaire", droits: {} }, { origine: SERVEUR })).statut, 403);
  for (const origine of ["https://ailleurs.example", "https://serveur.example.attaquant.example", "http://serveur.example", null]) for (const chemin of ["/urgence/comptes", "/urgence/desactiver"]) {
    const r = await appel(chemin, "patron@example.com", chemin.endsWith("desactiver") ? OK("cond@example.com") : null, { origine });
    assert.equal(r.statut, 403, `${chemin} depuis ${origine}`);
  }
  assert.equal(brut("cond@example.com").actif, 1);
}

// ===== réservé à la direction, vérifié par le serveur =====
{
  const avant = image();
  for (const qui of ["cond@example.com", "sec@example.com", "chef@example.com", "admin@example.com"]) for (const origine of [INTERFACE, SERVEUR]) {
    assert.equal((await appel("/urgence/comptes", qui, null, { origine })).statut, 403, `${qui} : liste fermée`);
    const r = await appel("/urgence/desactiver", qui, OK("dir2@example.com"), { origine });
    assert.equal(r.statut, 403, `${qui} : désactivation fermée`); assert.ok(!appels.includes("desactiverCompte"));
  }
  for (const qui of [null, "parti@example.com", "inconnu@example.com"]) assert.equal((await appel("/urgence/desactiver", qui, OK("cond@example.com"))).statut, 401, `${qui} : connexion requise`);
  assert.equal(image(), avant, "aucune fiche touchée par les refus"); assert.deepEqual(journal(), []);
  // la liste : le strict nécessaire, comptes actifs seulement, aucun droit
  const l = (await appel("/urgence/comptes", "patron@example.com")).json;
  assert.deepEqual(l.comptes.map((c) => c.email).sort(), ["admin@example.com", "chef@example.com", "cond@example.com", "dir2@example.com", "sec@example.com"]);
  assert.ok(l.comptes.every((c) => Object.keys(c).sort().join() === "email,nom,profil") && l.mot === "DESACTIVER");
}

// ===== confirmation explicite exigée ; demandes illisibles refusées ; rien n'est fait =====
{
  const avant = image();
  for (const corps of [{ email: "cond@example.com" }, { email: "cond@example.com", confirmation: "DESACTIVER" }, { email: "cond@example.com", confirmation: "desactiver cond@example.com" }, { email: "cond@example.com", confirmation: "DESACTIVER sec@example.com" }, { email: "cond@example.com", confirmation: true }, { email: "cond@example.com", confirmation: ["DESACTIVER cond@example.com"] }, { email: ["cond@example.com"], confirmation: "DESACTIVER cond@example.com" }, { confirmation: "DESACTIVER " }, {}, { email: "x".repeat(400) + "@example.com", confirmation: "DESACTIVER x" }]) {
    const r = await appel("/urgence/desactiver", "patron@example.com", corps);
    assert.equal(r.statut, 400, JSON.stringify(corps).slice(0, 80)); assert.ok(!appels.includes("desactiverCompte"));
  }
  assert.equal((await appel("/urgence/desactiver", "patron@example.com", null, { methode: "GET" })).statut, 405);
  assert.equal((await appel("/urgence/comptes", "patron@example.com", {}, { methode: "POST" })).statut, 405);
  assert.equal(image(), avant); assert.deepEqual(journal(), []);
}

// ===== la désactivation : l'état actif et les sessions, rien d'autre =====
{
  const avant = { ...brut("cond@example.com") };
  let r = await appel("/urgence/desactiver", "patron@example.com", OK("cond@example.com"), { origine: SERVEUR });
  assert.deepEqual([r.statut, r.json], [200, { ok: true, email: "cond@example.com", etat: "desactive", google: "aucun" }]);
  assert.deepEqual({ ...brut("cond@example.com") }, { ...avant, actif: 0 }, "profil, droits et nom intacts ; aucune marque de décision ajoutée");
  assert.ok(!appels.includes("ecrireCompte"), "la fiche n'est pas réécrite");
  assert.deepEqual([sessions("cond@example.com"), sessions("sec@example.com"), sessions("dir2@example.com")], [0, 1, 1], "sessions du compte fermées, les autres intactes");
  assert.equal((await appel("/session", "cond@example.com")).statut, 401, "plus aucun accès, aussitôt");
  // une nouvelle connexion lui est fermée aussi : un compte inactif n'est reconnu par aucune route (la connexion elle-même
  // n'est pas appelée ici : elle interrogerait le service de connexion Google, et les tests ne sortent pas du poste)
  const { compteDe } = await import(R("comptes.js"));
  assert.equal(await compteDe(env, vrai, "cond@example.com"), null);
  assert.deepEqual(journal(), ["Désactivation d'urgence · cond@example.com · compte désactivé, sessions fermées · aucune permission modifiée"]);
  // le compte reste « à configurer » pour plus tard : la désactivation n'a rien validé
  const { listerComptes } = await import(R("comptes.js"));
  const f = (await listerComptes(env, vrai)).find((c) => c.email === "cond@example.com");
  assert.deepEqual([f.actif, f.a_configurer, f.droits.finances], [false, true, true]);
  // jamais de réactivation : le refaire ne change rien, et aucune demande à cette route ne réactive
  vrai.creerSession("s9", "cond@example.com", Date.now() + 1e7);
  r = await appel("/urgence/desactiver", "patron@example.com", { ...OK("cond@example.com"), actif: true, profil: "direction", droits: { finances: true }, formulaire: 2 });
  assert.deepEqual([r.statut, r.json.etat, brut("cond@example.com").actif, brut("cond@example.com").profil, sessions("cond@example.com")], [200, "deja_inactif", 0, "conducteur", 0]);
  // casse et espaces de l'adresse : même compte ; adresse inconnue : 404
  r = await appel("/urgence/desactiver", "patron@example.com", { email: "  SEC@Example.com ", confirmation: "DESACTIVER sec@example.com" });
  assert.deepEqual([r.statut, brut("sec@example.com").actif, brut("sec@example.com").droits], [200, 0, '{"_revu":true,"an_validation":true}']);
  assert.equal((await appel("/urgence/desactiver", "patron@example.com", OK("personne@example.com"))).statut, 404);
}

// ===== comptes de direction : seul un propriétaire les désactive ; le propriétaire lui-même ne se désactive pas ici =====
{
  vrai.ecrireCompte("dir3@example.com", "DIRECTION 3", "direction", true, "{}");
  vrai.ecrireCompte("ouvrier@example.com", "OPERATIONNEL", "chef", true, "{}");
  vrai.creerSession("s7", "dir3@example.com", Date.now() + 1e7);
  // une direction non propriétaire : ni une autre direction, ni elle-même, ni le propriétaire ; le refus est écrit au journal
  const avant = image();
  for (const cible of ["dir3@example.com", "dir2@example.com", " DIR3@Example.com "]) {
    const e = cible.trim().toLowerCase();
    const r = await appel("/urgence/desactiver", "dir2@example.com", { email: cible, confirmation: `${MOT_URGENCE} ${e}` });
    assert.deepEqual([r.statut, r.json.code], [403, "direction_reservee"], cible);
  }
  let r = await appel("/urgence/desactiver", "dir2@example.com", OK("patron@example.com"));
  assert.equal(r.statut, 409); assert.match(r.json.erreur, /propriétaire/);
  assert.equal(image(), avant, "aucune fiche touchée"); assert.deepEqual([sessions("dir3@example.com"), sessions("dir2@example.com")], [1, 1]);
  assert.ok(journal().includes("Désactivation d'urgence refusée · dir3@example.com · compte de direction : réservé au propriétaire"));
  // sa liste ne lui montre aucune direction ; celle du propriétaire les montre
  assert.deepEqual((await appel("/urgence/comptes", "dir2@example.com")).json.comptes.map((c) => c.email).sort(), ["admin@example.com", "chef@example.com", "ouvrier@example.com"]);
  assert.ok((await appel("/urgence/comptes", "patron@example.com")).json.comptes.some((c) => c.email === "dir3@example.com"));
  // elle désactive toujours un compte opérationnel
  r = await appel("/urgence/desactiver", "dir2@example.com", OK("ouvrier@example.com"));
  assert.deepEqual([r.statut, brut("ouvrier@example.com").actif], [200, 0]);
  // le propriétaire désactive une direction ; personne ne désactive le propriétaire ici, pas même lui
  r = await appel("/urgence/desactiver", "patron@example.com", OK("dir3@example.com"));
  assert.deepEqual([r.statut, brut("dir3@example.com").actif, sessions("dir3@example.com")], [200, 0, 0]);
  r = await appel("/urgence/desactiver", "patron@example.com", OK("patron@example.com")); assert.equal(r.statut, 409);
  // le coffre lui-même refuse une direction si la demande ne vient pas d'un propriétaire : profil vérifié et écriture d'un seul geste
  // (un compte opérationnel promu direction juste avant n'est donc pas désactivé par une non-propriétaire)
  vrai.ecrireCompte("promu@example.com", "PROMU", "direction", true, "{}"); vrai.creerSession("s8", "promu@example.com", Date.now() + 1e7);
  for (const par of [false, undefined, "oui", 1]) assert.equal(vrai.desactiverCompte("promu@example.com", 5, par), "reserve");
  vrai.ecrireCompte("ancienne-dir@example.com", "ANCIENNE", "direction", false, "{}");
  assert.equal(vrai.desactiverCompte("ancienne-dir@example.com", 5, false), "reserve", "direction inactive : pas touchée non plus");
  assert.deepEqual([brut("promu@example.com").actif, sessions("promu@example.com")], [1, 1]);
  // ceinture de sécurité du coffre : sans aucun propriétaire déclaré, le dernier compte de direction actif reste protégé
  vrai.desactiverCompte("promu@example.com", 1, true);
  assert.equal(vrai.desactiverCompte("dir2@example.com", 0, true), "dernier");
  assert.deepEqual([brut("dir2@example.com").actif, sessions("dir2@example.com")], [1, 1]);
}

// ===== changement de profil et désactivation au même moment : vraies sessions, demandes lancées ensemble =====
// Invariant : une direction non propriétaire ne désactive jamais un compte de direction, et une promotion préparée sur
// une fiche que la désactivation vient de changer ne réactive jamais le compte (elle est refusée comme fiche périmée).
{
  const { createHash } = await import("node:crypto");
  const envVrai = { ...env, COFFRE: { idFromName: () => "id", get: () => vrai } };
  const jetons = { "patron@example.com": "p".repeat(40), "dir4@example.com": "q".repeat(40) };
  for (const [e, j] of Object.entries(jetons)) vrai.creerSession(createHash("sha256").update(j).digest("hex"), e, Date.now() + 1e7);
  vrai.ecrireCompte("dir4@example.com", "DIRECTION 4", "direction", true, "{}");
  const demande = (chemin, email, corps) => serveur.fetch(new Request(SERVEUR + chemin, { method: "POST", headers: { Origin: INTERFACE, Authorization: "Bearer " + jetons[email], "Content-Type": "application/json" }, body: JSON.stringify(corps) }), envVrai, { waitUntil() {} }).then(async (r) => ({ statut: r.status, json: await r.json().catch(() => null) }));
  const promotion = (cible) => ({ formulaire: 2, email: cible, nom: "CIBLE", profil: "direction", actif: true, chantiers: [], droits: {}, vu: db.prepare("SELECT modifie FROM comptes WHERE email = ?").get(cible).modifie });
  const desactivation = (cible) => ({ email: cible, confirmation: `${MOT_URGENCE} ${cible}` });
  for (const ordre of ["promotion d'abord", "désactivation d'abord", "ensemble"]) for (let i = 0; i < 5; i++) {
    const cible = `cible${i}-${ordre.length}@example.com`;
    vrai.ecrireCompte(cible, "CIBLE", "chef", true, "{}");
    const corpsP = promotion(cible), corpsD = desactivation(cible);
    let p, d;
    if (ordre === "promotion d'abord") { p = await demande("/comptes", "patron@example.com", corpsP); d = await demande("/urgence/desactiver", "dir4@example.com", corpsD); }
    else if (ordre === "désactivation d'abord") { d = await demande("/urgence/desactiver", "dir4@example.com", corpsD); p = await demande("/comptes", "patron@example.com", corpsP); }
    else [p, d] = i % 2 ? await Promise.all([demande("/comptes", "patron@example.com", corpsP), demande("/urgence/desactiver", "dir4@example.com", corpsD)]) : (await Promise.all([demande("/urgence/desactiver", "dir4@example.com", corpsD), demande("/comptes", "patron@example.com", corpsP)])).reverse();
    const fin = brut(cible);
    // jamais une direction désactivée par une non-propriétaire
    assert.ok(!(fin.profil === "direction" && fin.actif === 0), `${ordre} ${i} : direction désactivée par une non-propriétaire`);
    if (fin.profil === "direction") { assert.deepEqual([p.statut, d.statut, d.json?.code], [200, 403, "direction_reservee"], `${ordre} ${i}`); assert.equal(fin.actif, 1); }
    else { assert.deepEqual([d.statut, fin.actif, fin.profil], [200, 0, "chef"], `${ordre} ${i}`); assert.deepEqual([p.statut, p.json?.code], [409, "fiche_perimee"], `${ordre} ${i} : la promotion préparée avant la désactivation est refusée, le compte n'est pas réactivé`); }
  }
  // une direction non propriétaire ne promeut pas non plus, même au même moment qu'une désactivation
  const cible = "cible-np@example.com"; vrai.ecrireCompte(cible, "CIBLE", "chef", true, "{}");
  const [p, d] = await Promise.all([demande("/comptes", "dir4@example.com", promotion(cible)), demande("/urgence/desactiver", "dir4@example.com", desactivation(cible))]);
  assert.deepEqual([p.statut, p.json?.code, d.statut, brut(cible).profil, brut(cible).actif], [403, "direction_reservee", 200, "chef", 0]);
}
// ===== compte désactivé : son accès Google (agenda, mails) est effacé de SIGMA dans le même geste, puis retiré chez Google =====
{
  const { relierAgenda } = await import(R("agenda.js"));
  const envG = { ...env, GOOGLE_CLIENT_SECRET: "factice" };
  const fetchReel = globalThis.fetch, revoques = [];
  let google = () => new Response("{}", { status: 200 });
  const identite = (email) => "x." + Buffer.from(JSON.stringify({ email, email_verified: true })).toString("base64url") + ".x";
  let auMilieu = () => {};
  globalThis.fetch = async (url, o) => {
    const u = String(url), p = new URLSearchParams(String(o?.body || ""));
    if (u.endsWith("/token")) { auMilieu(); return Response.json({ id_token: identite(p.get("code")), refresh_token: "durable-" + p.get("code"), access_token: "court", expires_in: 3600, scope: "https://www.googleapis.com/auth/calendar.events" }); }
    if (u.endsWith("/revoke")) { revoques.push(p.get("token")); return google(); }
    throw new Error("sortie imprévue : " + u);
  };
  const lie = (e) => db.prepare("SELECT COUNT(*) AS n FROM agenda_google WHERE email = ?").get(e).n;
  const relier = async (e) => { vrai.ecrireCompte(e, "GOOGLE", "secretaire", true, "{}"); await relierAgenda(envG, vrai, e, e); assert.equal(lie(e), 1); };
  try {
    await relier("reste@example.com");
    // les quatre réponses possibles de Google : dans tous les cas SIGMA n'a plus rien
    const cas = [["g1", () => new Response("{}", { status: 200 }), "retire"], ["g2", () => Response.json({ error: "invalid_token" }, { status: 400 }), "retire"],
      ["g3", () => new Response("panne", { status: 503 }), "non_confirme"], ["g4", () => { throw new Error("réseau coupé"); }, "non_confirme"]];
    for (const [n, reponse, attendu] of cas) {
      const e = n + "@example.com"; await relier(e); google = reponse; revoques.length = 0;
      const r = await appel("/urgence/desactiver", "patron@example.com", OK(e), { e: envG });
      assert.deepEqual([r.statut, r.json.google, lie(e), brut(e).actif], [200, attendu, 0, 0], n);
      assert.deepEqual(revoques, ["durable-" + e], "le jeton durable de cette personne, et lui seul");
      assert.ok(journal().slice(-2)[0].startsWith("Désactivation d'urgence · " + e), "désactivation écrite au journal avant la réponse de Google");
      assert.equal(journal().at(-1), attendu === "retire" ? `Accès Google retiré · ${e} · effacé de Sigmabat et retiré chez Google` : `Accès Google effacé de Sigmabat · ${e} · retrait chez Google non confirmé`);
    }
    google = () => new Response("{}", { status: 200 });
    // par la gestion des comptes : même chose ; une fiche enregistrée active garde son accès
    await relier("g5@example.com");
    const fiche = (actif) => ({ formulaire: 2, email: "g5@example.com", nom: "GOOGLE", profil: "secretaire", actif, chantiers: [], droits: {}, vu: db.prepare("SELECT modifie FROM comptes WHERE email = 'g5@example.com'").get().modifie });
    revoques.length = 0;
    let r = await appel("/comptes", "patron@example.com", fiche(true), { e: envG });
    assert.deepEqual([r.statut, r.json.enregistre.google, lie("g5@example.com"), revoques.length], [200, "aucun", 1, 0]);
    // fiche périmée : rien n'est désactivé, rien n'est retiré
    r = await appel("/comptes", "patron@example.com", { ...fiche(false), vu: 1 }, { e: envG });
    assert.deepEqual([r.statut, lie("g5@example.com"), revoques.length], [409, 1, 0]);
    r = await appel("/comptes", "patron@example.com", fiche(false), { e: envG });
    assert.deepEqual([r.statut, r.json.enregistre.google, lie("g5@example.com")], [200, "retire", 0]);
    assert.deepEqual(revoques, ["durable-g5@example.com"]);
    // compte désactivé avant cette version, accès encore gardé : réenregistrer la fiche inactive suffit à le retirer
    assert.equal(vrai.enregistrerAgenda("g5@example.com", "illisible", ""), false, "le coffre ne garde rien pour un compte inactif");
    db.exec("INSERT INTO agenda_google (email, chiffre, relie, portee) VALUES ('g5@example.com', 'illisible', 1, '')");
    r = await appel("/comptes", "patron@example.com", fiche(false), { e: envG });
    assert.deepEqual([r.statut, r.json.enregistre.google, lie("g5@example.com")], [200, "non_confirme", 0]);
    // le même compte par la page d'urgence : proposé parce qu'un accès reste gardé, effacé sans toucher à la fiche (toujours « à configurer »)
    await relier("g7@example.com"); db.exec("UPDATE comptes SET actif = 0, droits = '{\"finances\":true}' WHERE email = 'g7@example.com'");
    const proposes = async (qui) => (await appel("/urgence/comptes", qui)).json.comptes.filter((c) => c.inactif).map((c) => c.email);
    assert.deepEqual(await proposes("patron@example.com"), ["g7@example.com"], "les comptes inactifs sans accès gardé ne sont pas proposés");
    const ficheG7 = JSON.stringify(brut("g7@example.com"));
    r = await appel("/urgence/desactiver", "patron@example.com", OK("g7@example.com"), { e: envG });
    assert.deepEqual([r.statut, r.json.etat, r.json.google, lie("g7@example.com"), JSON.stringify(brut("g7@example.com"))], [200, "deja_inactif", "retire", 0, ficheG7]);
    assert.deepEqual(await proposes("patron@example.com"), []);
    // une direction inactive encore reliée n'est montrée qu'au propriétaire
    await relier("dirh@example.com"); vrai.ecrireCompte("dirh@example.com", "DIRECTION H", "direction", true, "{}"); db.exec("UPDATE comptes SET actif = 0 WHERE email = 'dirh@example.com'");
    assert.deepEqual([await proposes("dir2@example.com"), await proposes("patron@example.com")], [[], ["dirh@example.com"]]);
    // refus : une direction non propriétaire ne retire rien à une direction
    await relier("dirg@example.com"); vrai.ecrireCompte("dirg@example.com", "DIRECTION G", "direction", true, "{}"); revoques.length = 0;
    r = await appel("/urgence/desactiver", "dir2@example.com", OK("dirg@example.com"), { e: envG });
    assert.deepEqual([r.statut, lie("dirg@example.com"), revoques.length], [403, 1, 0]);
    // désactivé pendant qu'il reliait son compte Google : l'accès tout juste obtenu ne reste pas
    vrai.ecrireCompte("g6@example.com", "GOOGLE", "secretaire", true, "{}");
    auMilieu = () => vrai.desactiverCompte("g6@example.com", 1, true);
    r = await appel("/agenda/relier", "g6@example.com", { code: "g6@example.com" }, { e: envG });
    assert.deepEqual([r.statut, lie("g6@example.com"), revoques], [401, 0, ["durable-g6@example.com"]]);
    assert.ok(!appels.includes("supprimerAgenda"), "le jeton n'a jamais été gardé, même un instant");
    // le propriétaire relie toujours son compte, même si une vieille fiche inactive porte son adresse
    auMilieu = () => {}; vrai.ecrireCompte("patron@example.com", "PATRON", "secretaire", false, "{}");
    r = await appel("/agenda/relier", "patron@example.com", { code: "patron@example.com" }, { e: envG });
    assert.deepEqual([r.statut, lie("patron@example.com"), (await proposes("patron@example.com")).includes("patron@example.com")], [200, 1, false]);
    db.exec("DELETE FROM comptes WHERE email = 'patron@example.com'");
    assert.equal(lie("reste@example.com"), 1, "l'accès des autres personnes est intact");
  } finally { globalThis.fetch = fetchReel; }
}

// ===== appareil perdu ou volé : chacun, propriétaire compris, ferme ses autres connexions, jamais celles d'un autre =====
{
  const { createHash } = await import("node:crypto");
  const envVrai = { ...env, COFFRE: { idFromName: () => "id", get: () => vrai } };
  const ouvrir = (jeton, e, expire = Date.now() + 1e7) => vrai.creerSession(createHash("sha256").update(jeton).digest("hex"), e, expire);
  const j = (l) => l.repeat(40), demande = async (chemin, jeton, corps, origine = SERVEUR, methode = "POST") => {
    const r = await serveur.fetch(new Request(SERVEUR + chemin, { method: methode, headers: { Origin: origine, ...(jeton ? { Authorization: "Bearer " + jeton } : {}), ...(corps ? { "Content-Type": "application/json" } : {}) }, body: corps ? JSON.stringify(corps) : undefined }), envVrai, { waitUntil() {} });
    return { statut: r.status, json: await r.json() };
  };
  db.exec("DELETE FROM sessions"); vrai.ecrireCompte("voisin@example.com", "VOISIN", "chef", true, "{}");
  ouvrir(j("A"), "patron@example.com"); ouvrir(j("B"), "patron@example.com"); ouvrir(j("C"), "patron@example.com"); ouvrir(j("D"), "voisin@example.com"); ouvrir(j("E"), "voisin@example.com");
  assert.equal((await demande("/session", j("B"), null, INTERFACE, "GET")).statut, 200, "l'appareil volé est connecté");
  const avant = image();
  // l'adresse écrite dans la demande ne compte pas : seules les connexions de la personne connectée sont fermées
  let r = await demande("/sessions/fermer", j("A"), { email: "voisin@example.com" });
  assert.deepEqual([r.statut, r.json], [200, { ok: true, fermees: 2 }]);
  for (const k of ["B", "C"]) assert.equal((await demande("/session", j(k), null, INTERFACE, "GET")).statut, 401, "l'appareil volé n'a plus aucun accès");
  for (const k of ["A", "D", "E"]) assert.equal((await demande("/session", j(k), null, INTERFACE, "GET")).statut, 200, "cette connexion et celles des autres restent ouvertes");
  assert.equal(journal().at(-1), "Autres connexions fermées · 2 connexion(s) du même compte, fermée(s) par la personne elle-même");
  // refait sans rien à fermer : rien de plus au journal ; depuis l'interface aussi, sans corps ; sans session ou depuis un autre site : refusé
  const lignes = journal().length;
  r = await demande("/sessions/fermer", j("A"), null, INTERFACE); assert.deepEqual([r.statut, r.json.fermees, journal().length], [200, 0, lignes]);
  assert.equal((await demande("/sessions/fermer", null)).statut, 401); assert.equal((await demande("/sessions/fermer", j("D"), {}, "https://ailleurs.example")).statut, 403);
  assert.equal((await demande("/sessions/fermer", j("D"), null, SERVEUR, "GET")).statut, 405);
  assert.equal(sessions("voisin@example.com"), 2, "aucun refus n'a fermé quoi que ce soit"); assert.equal(image(), avant, "aucune fiche touchée");
}
console.log("désactivation d'urgence : réservée à la direction, confirmée, limitée à l'état actif et aux sessions");
