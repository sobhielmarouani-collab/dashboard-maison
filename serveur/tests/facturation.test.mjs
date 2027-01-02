// Facturation : règles de relance, montants, droits, chantiers à facturer, envois répétés, brouillon unique. Aucun réseau, données fictives.
// Depuis la racine : node --import ./serveur/tests/enregistrer.mjs serveur/tests/facturation.test.mjs
import assert from "node:assert/strict";
import { baseMemoire } from "./base-memoire.mjs";
import { Coffre } from "../src/coffre.js";
import { droitsDe } from "../src/comptes.js";
import { lireFactures, resumeProgbat } from "../src/progbat.js";
import { agirFacturation, dejaFacture, etatDe, lireFacturation } from "../src/facturation.js";

const auj = new Intl.DateTimeFormat("fr-CA", { timeZone: "Europe/Paris" }).format(new Date());
const jour = (n, de = auj) => new Date(Date.parse(de) + n * 864e5).toISOString().slice(0, 10);

/* ---------- quand relancer ---------- */
const A = "2026-06-30", r = (n) => ({ type: "relance", date: jour(-n, A) }), etat = (retard, ...e) => { const x = etatDe(e, jour(-retard, A), A); return [x.code, x.relancable, x.relances]; };
assert.deepEqual(etat(-3), ["a_venir", false, 0]);
assert.deepEqual(etat(0), ["a_venir", false, 0], "le jour de l'échéance n'est pas un retard");
assert.deepEqual(etat(4), ["attente", false, 0]);
assert.deepEqual(etat(5), ["a_relancer", true, 0], "première relance à cinq jours");
assert.deepEqual(etat(30, r(9)), ["attente", false, 1]);
assert.deepEqual(etat(30, r(10)), ["a_relancer", true, 1], "puis tous les dix jours");
assert.deepEqual(etat(60, r(40), r(30), r(20)), ["direction", false, 3], "après trois relances : la direction");
assert.deepEqual(etat(60, r(40), r(30), r(20), { type: "reprise", date: A }), ["a_relancer", true, 0]);
assert.deepEqual(etat(60, r(20), r(10), r(0), { type: "reprise", date: A }), ["attente", false, 0], "autorisée le jour de la dernière relance : proposée le lendemain");
assert.deepEqual(etatDe([r(40), r(30), r(20), { type: "promesse", date: jour(-9, A), pour: jour(-4, A) }], jour(-60, A), A).promise, jour(-4, A), "la direction voit la promesse manquée avant de décider");
assert.deepEqual(etat(60, r(40), r(30), r(20), { type: "reprise", date: jour(-5, A) }, r(5)), ["attente", false, 1]);
assert.deepEqual(etat(60, r(40), r(30), { ...r(20), annule: {} }), ["a_relancer", true, 2], "une ligne retirée ne compte plus");
assert.equal(etat(30, { type: "litige", date: A })[0], "litige");
assert.equal(etat(30, { type: "litige", date: A }, { type: "litige_fin", date: A })[0], "a_relancer");
assert.equal(etat(30, r(3), { type: "promesse", date: jour(-2, A), pour: A })[0], "promis", "le jour promis compte encore");
const manquee = { type: "promesse", date: jour(-2, A), pour: jour(-1, A) };
assert.deepEqual(etat(30, r(3), manquee), ["attente", false, 1], "promesse non tenue : toujours dix jours entre deux relances");
assert.deepEqual(etat(30, r(10), manquee), ["a_relancer", true, 1]);
assert.deepEqual(etat(3, manquee), ["attente", false, 0], "et cinq jours avant la première");
assert.equal(etatDe([r(3), manquee], jour(-30, A), A).manquee, true, "mais elle est signalée dès le lendemain");
assert.equal(etatDe([manquee, r(0)], jour(-30, A), A).manquee, false, "plus signalée une fois relancée");
assert.equal(etat(30, { type: "promesse", date: jour(-9, A), pour: jour(-4, A) }, r(2))[0], "attente", "déjà relancée depuis la promesse");
assert.equal(etatDe([], "", A).code, "sans_echeance");

/* ---------- part déjà facturée : seulement si la facture la prouve ---------- */
assert.equal(dejaFacture({ dealNetTotal: 100000, previousAchievement: 12000, achievement: 40000, total: 28000 }), 40, "cumul en euros");
assert.equal(dejaFacture({ dealNetTotal: 100000, previousAchievement: 12, achievement: 40, total: 28000 }), 40, "cumul en pour cent");
for (const f of [{}, { dealNetTotal: 100000, achievement: 40, total: 5000 }, { dealNetTotal: 0, achievement: 40, total: 10 }]) assert.equal(dejaFacture(f), null);

/* ---------- droits ---------- */
assert.deepEqual([droitsDe("secretaire").facturation, droitsDe("secretaire").montants], [true, false], "la secrétaire voit la fenêtre, pas les montants");
const compte = (profil, droits = {}) => ({ email: `${profil}@example.com`, profil, droits: { facturation: true, montants: true, ...droits } });
const secretaire = compte("secretaire"), sans = compte("secretaire", { montants: false }), direction = compte("direction");

/* ---------- ProGBat simulé : il ne reçoit que des lectures ---------- */
const facture = (id, plus = {}) => ({ id, code: `T-${id}`, type: "bill", validated: true, status: 0, clientBusinessName: "[ESSAI] Client", yardId: 1, yardLabel: "[ESSAI] ALPHA", documentDate: jour(-60), dueDate: jour(-30), atiTotal: 1200.1, toBePaid: 1200.1, total: 1000, ...plus });
let factures = [
  facture(1, { status: 2 }), facture(2, { status: 1 }), facture(3, { type: "model" }), facture(4, { test: true }), facture(5, { validated: false, code: "$5", yardId: 2, yardLabel: "[ESSAI] Bêta" }),
  facture(6, { type: "bill-credit", toBePaid: -100, atiTotal: -100 }), facture(7, { dueDate: jour(10) }), facture(8, { yardId: 9, yardLabel: "[ESSAI] Autre nom" }), facture(9), facture(10, { status: 2 }),
  facture(11, { toBePaid: null, atiTotal: "1 234,50" }), facture(12, { toBePaid: -300, atiTotal: -300 }), facture(13, { toBePaid: 0 }), facture(14, { object: "Travaux pour 45 000 EUR" }), facture(15, { status: 1, documentDate: null }),
];
let panne = "", gmail = "", brouillons = 0, dernier = null;
globalThis.fetch = async (url, options = {}) => {
  const u = new URL(url), corps = (x, statut = 200) => new Response(JSON.stringify(x), { status: statut });
  if (u.hostname === "api.progbat.com") {
    assert.equal(options.method, "GET", "SIGMA n'écrit jamais dans ProGBat");
    if (u.pathname.includes(panne || "\u0000")) return corps({}, 500);
    return corps(u.pathname.endsWith("bills") ? factures : [{ checking: [{ docId: 1, amount: 200.1, docType: "bill" }] }]);
  }
  if (u.hostname === "oauth2.googleapis.com") return corps({ access_token: "factice", expires_in: 3600 });
  assert.ok(u.pathname.endsWith("/drafts"), `seul un brouillon est permis : ${u.pathname}`);
  brouillons++;
  if (gmail === "perdue") throw new TypeError("réponse perdue");
  if (gmail === "refus") return corps({}, 400);
  dernier = atob(JSON.parse(options.body).message.raw.replace(/-/g, "+").replace(/_/g, "/"));
  return corps({ id: "brouillon1", message: { id: "m1" } });
};

const env = { ADRESSES_AUTORISEES: "direction@example.com", GOOGLE_CLIENT_ID: "factice", GOOGLE_CLIENT_SECRET: "factice", PROGBAT_JETON: "factice" };
const vrai = new Coffre(baseMemoire().ctx, env), coffre = new Proxy(vrai, { get: (o, k) => (typeof o[k] === "function" ? async (...a) => o[k](...a) : o[k]) });
vrai.ecrirePartage("chantiers", JSON.stringify([{ id: "essaiaaa000a", nom: "[ESSAI] Alpha", avancement: 50, statut: "en_cours" }, { id: "essaiaaa000b", nom: "[ESSAI] Beta", avancement: 10 }, { id: "essaiaaa000c", nom: "[ESSAI] Gamma", avancement: 20 }, { id: "essaiaaa000d", nom: "[ESSAI] Fini", avancement: 100, statut: "termine" }, { id: "fg", nom: "Frais" }]), "x");
vrai.ecrireCompte("cond@example.com", "[ESSAI] Conducteur", "conducteur", true, JSON.stringify({ _tous_chantiers: false, _chantiers_an: ["essaiaaa000c"] }));
let n = 0;
const refus = (statut, motif, code) => (e) => { assert.equal(e.statut, statut, e.message); assert.match(e.message, motif); if (code) assert.equal(e.code, code); return true; };
const cle = () => String(++n).padStart(12, "0");
const lire = (c = secretaire) => lireFacturation(env, coffre, c), une = async (id, c) => (await lire(c)).factures.find((f) => f.id === id);
const agir = async (corps, c = secretaire) => agirFacturation(env, coffre, c, { cle: cle(), rev: corps.id ? (await une(corps.id, direction))?.rev : 0, ...corps });

for (const c of [compte("chef"), compte("conducteur", { facturation: false })]) {
  await assert.rejects(lire(c), refus(403, /non autorisé/));
  await assert.rejects(agirFacturation(env, coffre, c, { action: "appel", id: 1, note: "x", cle: cle() }), refus(403, /non autorisé/));
}
{ // un conducteur autorisé : les factures de ses chantiers seulement, sans relier de chantier ProGBat
  const de = (chantiers, tous = false) => ({ ...compte("conducteur"), portee: { tous, a_confirmer: false, chantiers } });
  const a = await lire(de(["essaiaaa000a"])), tout = await lire(direction);
  assert.ok(a.factures.length && a.factures.length < tout.factures.length && a.factures.every((f) => f.chantier === "[ESSAI] Alpha"));
  assert.deepEqual([a.chantiers.map((c) => c.id), a.inconnus, a.relies, [...new Set(a.mois.flatMap((m) => m.lignes.map((x) => x.id)))]], [["essaiaaa000a"], [], [], ["essaiaaa000a"]]);
  assert.deepEqual((await lire(de([]))).factures, []);
  const hors = tout.factures.find((f) => f.chantier !== "[ESSAI] Alpha" && !f.avoir);
  await assert.rejects(agir({ action: "appel", id: hors.id, note: "x" }, de(["essaiaaa000a"])), refus(404, /plus à encaisser/));
  await assert.rejects(agir({ action: "rien", chantier: "essaiaaa000b", mois: auj.slice(0, 7), rien: true }, de(["essaiaaa000a"])), refus(404, /introuvable/));
  await assert.rejects(agir({ action: "relier", yard: 1, chantier: "" }, de([], true)), refus(403, /revient à la direction/));
}
await assert.rejects(lire(compte("secretaire", { facturation: false })), refus(403, /non autorisé/));
assert.deepEqual(await lireFacturation({ ...env, PROGBAT_JETON: "" }, coffre, secretaire), { configure: false });

/* ---------- liste et montants ---------- */
let v = await lire();
assert.deepEqual(v.factures.map((f) => f.id).sort((a, b) => a - b), [1, 6, 7, 8, 9, 10, 11, 12, 13, 14], "ni soldée, ni modèle, ni test, ni brouillon");
const f1 = await une(1);
assert.deepEqual([f1.total, f1.regle, f1.reste, f1.chantier], [120010, 20010, 100000, "[ESSAI] Alpha"], "au centime, chantier reconnu malgré les majuscules");
assert.match(f1.modele.texte, /reste due pour 1\s000,00 € TTC/);
assert.deepEqual([(await une(10)).a_verifier, f1.a_verifier], [true, false], "règlement partiel sans somme pointée : signalé");
assert.deepEqual([(await une(6)).reste, (await une(6)).suite.code], [-10000, "avoir"]);
{ // bilan des graphiques : une facture compte une fois, sa part réglée à part ; pas de total mensuel sans le droit « finances »
  const b = (await lire(compte("direction", { finances: true }))).bilan, somme = (e, k) => b.lignes.filter((x) => x.etat === e).reduce((t, x) => t + x[k], 0), dues = (await lire(compte("direction"))).factures.filter((f) => !f.avoir && !f.douteux);
  assert.equal(b.lignes.reduce((t, x) => t + x.n, 0), dues.length + 1, "les factures dues et la facture soldée");
  assert.equal(somme("retard", "c") + somme("a_venir", "c") + somme("sans_echeance", "c"), dues.reduce((t, f) => t + f.reste, 0), "même reste dû que la liste");
  assert.ok(somme("reglee", "c") > 0); assert.equal(b.sans_date, 1, "une facture sans date est annoncée, pas oubliée");
  const s = (await lire()).bilan; assert.equal(s.montants, false); assert.ok(s.lignes.length && s.lignes.every((x) => !("c" in x)), "la comptable voit des nombres, pas le chiffre d'affaires du mois");
}
const cache = JSON.stringify(await lire(sans));
assert.equal((await une(14)).objet, "Travaux pour 45 000 EUR");
for (const mot of ["45 000", '"reste"', '"total"', '"regle"', "modele", "100000", "1200"]) assert.ok(!cache.includes(mot), `sans le droit, rien ne sort : ${mot}`);
await assert.rejects(agir({ action: "relance", id: 1, moyen: "copie" }, sans), refus(403, /Montants/));

/* ---------- montant illisible, négatif ou nul : visible, jamais réclamé ---------- */
for (const id of [11, 12, 13]) {
  assert.deepEqual([(await une(id)).suite.code, "modele" in (await une(id))], ["verifier", false], `facture ${id}`);
  await assert.rejects(agir({ action: "relance", id, moyen: "copie" }), refus(409, /montant .* à vérifier/));
}

await agir({ action: "litige", id: 12, note: "x" });
assert.deepEqual([(await une(12)).suite.code, (await une(12)).suite.relancable], ["litige", false], "un litige reste visible et peut se terminer");
await agir({ action: "litige_fin", id: 12 });
assert.equal((await une(12)).suite.code, "verifier");

/* ---------- relance : un seul brouillon, une seule ligne ---------- */
const mail = { action: "relance", id: 1, moyen: "gmail", adresse: "client@example.com", objet: "Facture T-1", texte: "Bonjour" };
await assert.rejects(agir(mail), refus(409, /n'est pas reliée/, "brouillon"));
assert.equal((await une(1)).echanges.length, 0, "rien n'est noté si le brouillon n'est pas déposé");
const octets = (t) => new TextEncoder().encode(t), base64 = (o) => btoa(String.fromCharCode(...new Uint8Array(o))), iv = crypto.getRandomValues(new Uint8Array(12));
const secret = await crypto.subtle.deriveKey({ name: "HKDF", hash: "SHA-256", salt: octets("dashboard-agenda"), info: octets("jeton-de-rafraichissement") },
  await crypto.subtle.importKey("raw", octets(env.GOOGLE_CLIENT_SECRET), "HKDF", false, ["deriveKey"]), { name: "AES-GCM", length: 256 }, false, ["encrypt"]);
const scelle = await crypto.subtle.encrypt({ name: "AES-GCM", iv, additionalData: octets(secretaire.email) }, secret, octets("factice"));
  vrai.enregistrerAgenda(secretaire.email, `${base64(iv)}.${base64(scelle)}`, "calendar gmail", true);
  await assert.rejects(agir({ ...mail, adresse: "pas une adresse" }), refus(409, /Adresse du client/));
  const envoi = { ...mail, cle: cle(), rev: 0 };
  await agirFacturation(env, coffre, secretaire, envoi);
  assert.deepEqual(await agirFacturation(env, coffre, secretaire, envoi), { deja: true });
  assert.equal(brouillons, 1);
  assert.match(dernier, /^To: client@example\.com/);
  assert.equal((await une(1)).adresse, "client@example.com", "adresse gardée pour la prochaine fois");
await assert.rejects(agir({ action: "relance", id: 1, moyen: "copie" }), refus(409, /Relance 2 à partir du/));
await assert.rejects(agir({ action: "appel", id: 1, note: "x", rev: 0 }), refus(409, /a changé/, "perimee"), "un autre poste a écrit entre-temps");
await assert.rejects(agir({ action: "relance", id: 7, moyen: "copie" }), refus(409, /Rien à faire/));
await assert.rejects(agir({ action: "relance", id: 6, moyen: "copie", rev: 0 }), refus(404, /plus à encaisser/), "un avoir ne se relance pas");

// un collègue écrit pendant le dépôt du brouillon : la personne sait que le brouillon existe, et que rien n'est noté
const conflit = new Proxy(coffre, { get: (o, k) => (k === "ecrireLot" ? async () => { vrai.facturationEcrire("f:8", "{}", 0, "x"); return "conflit"; } : o[k]) });
await assert.rejects(agirFacturation(env, conflit, secretaire, { ...mail, id: 8, rev: 0, cle: cle() }), refus(409, /brouillon est dans votre Gmail/, "perimee"));
assert.deepEqual([brouillons, (await une(8)).suite.relances], [2, 0]);

gmail = "perdue";
await assert.rejects(agir({ ...mail, id: 8 }), refus(409, /existe peut-être/, "brouillon"), "réponse perdue : on ne sait pas");
gmail = "refus";
await assert.rejects(agir({ ...mail, id: 8 }), refus(409, /n'a pas été déposé/, "brouillon"));
gmail = "";

/* ---------- appel, promesse, litige, retrait ---------- */
await assert.rejects(agir({ action: "appel", id: 9 }), refus(400, /phrase/));
await assert.rejects(agir({ action: "appel", id: 9, note: "x", date: jour(1) }), refus(400, /futur/));
await assert.rejects(agir({ action: "promesse", id: 9, pour: jour(-1) }), refus(400, /date promise/));
await agir({ action: "promesse", id: 9, pour: jour(3), note: "virement" }, sans);
assert.equal((await une(9)).suite.code, "promis");
await assert.rejects(agir({ action: "relance", id: 9, moyen: "copie" }), refus(409, /Vérifier le règlement/));
await agir({ action: "retirer", id: 9, echange: (await une(9)).echanges[0].id });
assert.equal((await une(9)).suite.code, "a_relancer", "l'état d'avant revient");
await agir({ action: "promesse", id: 9, pour: jour(60) }, direction);
const promise = (await une(9)).echanges[1];
assert.equal(promise.retirable, false);
await assert.rejects(agir({ action: "retirer", id: 9, echange: promise.id }), refus(403, /la personne qui l'a noté/), "promesse notée par la direction");
await agir({ action: "retirer", id: 9, echange: promise.id }, direction);
await agir({ action: "litige", id: 9, note: "quantités" }, direction);
await assert.rejects(agir({ action: "retirer", id: 9, echange: (await une(9)).echanges[2].id }), refus(403, /direction/));
await agir({ action: "litige_fin", id: 9 });
await assert.rejects(agir({ action: "reprise", id: 9 }), refus(403, /direction/));

// une relance ne se retire que par la direction : sinon le délai et la limite de trois se contourneraient
const notee = (await une(1)).echanges[0].id;
await assert.rejects(agir({ action: "retirer", id: 1, echange: notee }), refus(403, /Seule la direction/), "même la sienne");
await agir({ action: "retirer", id: 1, echange: notee }, direction);
assert.deepEqual([(await une(1)).suite.relances, (await une(1)).echanges[0].annule.qui], [0, direction.email]);
assert.equal(vrai.sql.exec("SELECT COUNT(*) AS n FROM journal WHERE action = 'Facturation : relance retirée'").one().n, 1);

/* ---------- trois relances : avis à la direction, qui seule autorise la suite ---------- */
const ligne = vrai.facturationLire("f:1");
vrai.facturationEcrire("f:1", JSON.stringify({ echanges: [25, 15].map((j, i) => ({ id: `ancien${i}`, type: "relance", date: jour(-j), qui: "x" })) }), ligne.version, "x");
await agir({ action: "relance", id: 1, moyen: "copie" });
assert.equal((await une(1)).suite.code, "direction");
assert.equal(vrai.sql.exec("SELECT COUNT(*) AS n FROM avis WHERE pour = 'direction@example.com'").one().n, 1);
await assert.rejects(agir({ action: "relance", id: 1, moyen: "copie" }), refus(409, /la direction décide/));
await agir({ action: "reprise", id: 1 }, direction);
await assert.rejects(agir({ action: "relance", id: 1, moyen: "copie" }), refus(409, /Relance 1 à partir du/));

/* ---------- chantiers à facturer ---------- */
const mois = async (id, c) => { const l = (await lire(c)).mois[0].lignes.find((x) => x.id === id); return l && [l.etat, l.facture]; }, ce = auj.slice(0, 7);
assert.deepEqual([await mois("essaiaaa000a"), await mois("essaiaaa000b"), await mois("essaiaaa000c"), await mois("essaiaaa000d")], [["verifier", null], ["brouillon", null], ["verifier", null], undefined], "un chantier ProGBat inconnu : on ne conclut pas");
assert.deepEqual((await lire()).inconnus, [{ id: 9, nom: "[ESSAI] Autre nom" }]);
await assert.rejects(agir({ action: "relier", yard: 9, chantier: "inconnu" }), refus(400, /liste/));
await agir({ action: "relier", yard: 9, chantier: "essaiaaa000c" });
assert.equal((await une(8)).chantier, "[ESSAI] Gamma");
await agir({ action: "relier", yard: 9, chantier: "", rev: 1 });
assert.deepEqual([(await lire()).inconnus, await mois("essaiaaa000c")], [[], ["preparer", 0]], "relié à aucun : la question ne revient pas");
await assert.rejects(agir({ action: "demander", chantier: "essaiaaa000c", mois: ce, pour: "cond@example.com" }), refus(403, /communication/));
const demande = { action: "demander", chantier: "essaiaaa000c", mois: ce, pour: "cond@example.com", rev: 0, cle: cle() };
for (const deja of [undefined, true]) assert.equal((await agirFacturation(env, coffre, direction, demande)).deja, deja);
assert.equal(vrai.sql.exec("SELECT COUNT(*) AS n FROM taches WHERE pour = 'cond@example.com'").one().n, 1, "une seule tâche");
await assert.rejects(agir({ action: "demander", chantier: "essaiaaa000a", mois: ce, pour: "cond@example.com" }, direction), refus(400, /ne suit pas/));
await agir({ action: "rien", chantier: "essaiaaa000c", mois: ce, rien: true, rev: 1 });
assert.equal((await mois("essaiaaa000c"))[0], "rien");
await agir({ action: "rien", chantier: "essaiaaa000c", mois: ce, rien: false, rev: 2 });
assert.equal((await mois("essaiaaa000c"))[0], "preparer");
await assert.rejects(agir({ action: "rien", chantier: "essaiaaa000c", mois: "2020-01", rien: true }), refus(400, /plus ouvert/));

/* ---------- ProGBat en panne (mémoire de cinq minutes périmée) ---------- */
const heure = Date.now;
Date.now = () => heure() + 6 * 60e3;
panne = "transactions";
v = await lire();
assert.equal(v.reglements_lus, false, "règlements non lus : dit à l'écran");
const garde = { action: "appel", id: 9, note: "avant la panne", cle: cle(), rev: (await une(9)).rev };
await agirFacturation(env, coffre, secretaire, garde);
panne = "bills";
Date.now = () => heure() + 7 * 60e3;
assert.deepEqual(await agirFacturation(env, coffre, secretaire, garde), { deja: true }, "déjà enregistré : reconnu même si ProGBat est en panne");
await assert.rejects(lire(), refus(502, /ne répond pas/, "progbat"));
await assert.rejects(agirFacturation(env, coffre, secretaire, { action: "appel", id: 9, note: "x", cle: cle(), rev: 4 }), refus(502, /Rien n'a été enregistré/));

/* ---------- chiffres de gestion : jamais plus vieux que cinq minutes ---------- */
panne = "";
const t0 = heure() + 20 * 60e3;
Date.now = () => t0;
await lireFactures(env);
Date.now = () => t0 + 4 * 60e3;
const avant = (await resumeProgbat(env)).lu_le;
Date.now = () => t0 + 5.1 * 60e3;
assert.notEqual((await resumeProgbat(env)).lu_le, avant, "les deux mémoires ne s'ajoutent pas");
Date.now = heure;
console.log("Facturation : relances, montants, droits, chantiers et envois répétés vérifiés.");
