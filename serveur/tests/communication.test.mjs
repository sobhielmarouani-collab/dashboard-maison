// Test de non-régression du serveur SIGMA. Données entièrement fictives. Lancement : npm test (dans serveur/).
// Communication interne : qui peut écrire à qui (tâche, message, demande de document), et la réponse du destinataire.
import assert from "node:assert/strict";
const R = new URL("../src/", import.meta.url).href;
const { agirTache, lireTaches, tachePourSigma, TacheRefusee } = await import(R + "taches.js");
const { compteDe } = await import(R + "comptes.js");

const env = { ADRESSES_AUTORISEES: "dir@x.test" };
const LIGNES = [
  { email: "sec@x.test", nom: "Sec", profil: "secretaire", actif: 1, droits: JSON.stringify({ communication: true, _revu: true }) },
  { email: "cond@x.test", nom: "Cond", profil: "conducteur", actif: 1, droits: "{}" },
  { email: "chef@x.test", nom: "Chef", profil: "chef", actif: 1, droits: JSON.stringify({ communication: true, _chantiers: [] }) },
  { email: "sec2@x.test", nom: "Sans", profil: "secretaire", actif: 1, droits: JSON.stringify({ communication: false }) },
  { email: "cond2@x.test", nom: "Avec", profil: "conducteur", actif: 1, droits: JSON.stringify({ communication: true, _revu: true, _tous_chantiers: false, _chantiers_an: [] }) },
  { email: "parti@x.test", nom: "Parti", profil: "conducteur", actif: 0, droits: "{}" },
];
const T = [], avis = [], journal = [];
const coffre = {
  lireCompte: async (e) => LIGNES.find((l) => l.email === e) || null, listerComptes: async () => LIGNES,
  // lot A : le destinataire d'une tâche donnée par un autre la termine « à valider »
  terminerTache: async (i) => { const t = T.find((x) => x.id === i); t.a_valider = Date.now(); },
  envoyerTache(t, _envoi, avis, journal) { this.creerTache(t.texte, t.auteur, t.pour, t.priorite, t.limite, 0, t.genre); if (avis) this.creerAvis(t.pour, avis); if (journal) this.noter?.(t.auteur, journal.action, journal.detail); return "creee"; },
  creerTache: async (texte, auteur, pour, priorite, limite, fait = 0, genre = "tache") => { T.push({ id: T.length + 1, texte, auteur, pour, priorite, limite, fait, genre, pris: 0, note: "", cree: 1 }); return T.length; },
  lireTache: async (id) => T.find((t) => t.id === id) || null, listerTaches: async (e) => T.filter((t) => !e || t.pour === e || t.auteur === e),
  accepterTache: async (id) => { T.find((t) => t.id === id).pris = 1; }, noterTache: async (id, n) => { T.find((t) => t.id === id).note = n; }, cocherTache: async (id, f) => { T.find((t) => t.id === id).fait = f ? 1 : 0; },
  creerAvis: async (pour, texte) => avis.push({ pour, texte }), lireAvis: async () => [], lireAvisRecents: async () => [], noter: async (qui, action, detail) => journal.push({ qui, action, detail }),
  creerProposition: async () => {},
};
const c = (e) => compteDe(env, coffre, e);
const [dir, sec, cond, chef, sec2, cond2] = await Promise.all(["dir@x.test", "sec@x.test", "cond@x.test", "chef@x.test", "sec2@x.test", "cond2@x.test"].map(c));
const refuse = (statut) => (e) => e instanceof TacheRefusee && e.statut === statut;
const envoyer = (qui, pour, genre, texte = "Essai") => agirTache(env, coffre, qui, { action: "creer", texte, pour, genre });

// --- droits d'office
assert.equal(sec.droits.communication, true); assert.equal(cond.droits.communication, false); assert.equal(sec2.droits.communication, false); assert.equal(cond2.droits.communication, true);
assert.equal(chef.droits.communication, false, "le droit n'est jamais accordé à un chef de chantier, même par exception");

// --- la secrétaire écrit à la direction, au conducteur et au chef : tâche, message, demande de document
await envoyer(sec, "dir@x.test", "message", "Le dossier assurance est prêt");
await envoyer(sec, "cond@x.test", "document", "Merci de transmettre le PV de réception");
await envoyer(sec, "chef@x.test", "tache", "Rapporter les bons de livraison");
assert.deepEqual(T.map((t) => t.genre), ["message", "document", "tache"]);
assert.deepEqual(avis.map((a) => a.pour), ["dir@x.test", "cond@x.test", "chef@x.test"]);
assert.match(avis[0].texte, /^Nouveau message de Sec/); assert.match(avis[1].texte, /^Demande de document de Sec/); assert.match(avis[2].texte, /^Nouvelle tâche de Sec/);
assert.deepEqual(journal.map((j) => j.action), ["Message envoyé", "Document demandé", "Tâche donnée"], "chaque envoi est inscrit au journal");
await envoyer(sec, "cond@x.test", "n'importe quoi"); assert.equal(T.at(-1).genre, "tache", "un genre inconnu redevient une tâche");

// --- refus : destinataire inconnu ou désactivé, profils sans le droit
await assert.rejects(envoyer(sec, "inconnu@x.test", "message"), refuse(403));
await assert.rejects(envoyer(sec, "parti@x.test", "message"), refuse(403), "un compte désactivé ne reçoit rien");
await assert.rejects(envoyer(sec2, "dir@x.test", "message"), refuse(403), "secrétaire à qui le droit a été retiré");
await assert.rejects(envoyer(chef, "sec@x.test", "message"), refuse(403));
await assert.rejects(envoyer(chef, "cond@x.test", "document"), refuse(403));
await assert.rejects(envoyer(cond, "sec@x.test", "message"), refuse(403), "le conducteur garde sa règle d'origine");
await assert.rejects(envoyer(cond, "dir@x.test", "message"), refuse(403));
await envoyer(cond, "chef@x.test", "tache"); // inchangé
await envoyer(cond2, "sec@x.test", "document"); // droit accordé par la direction
await envoyer(dir, "sec@x.test", "message");
const n = T.length;

// --- qui chacun peut choisir comme destinataire
const emails = async (qui) => (await lireTaches(env, coffre, qui)).personnes.map((p) => p.email).sort();
assert.deepEqual(await emails(sec), ["chef@x.test", "cond2@x.test", "cond@x.test", "dir@x.test", "sec2@x.test"]);
assert.deepEqual(await emails(cond), ["chef@x.test"]);
assert.deepEqual(await emails(chef), []); assert.deepEqual(await emails(sec2), []);
assert.ok(!(await emails(sec)).includes("parti@x.test"));

// --- chacun ne voit que ce qu'il a envoyé ou reçu
assert.ok((await lireTaches(env, coffre, chef)).taches.every((t) => t.pour === "chef@x.test" || t.auteur === "chef@x.test"));
assert.equal((await lireTaches(env, coffre, sec)).taches.find((t) => t.pour === "cond@x.test").genre, "document");

// --- la réponse : le destinataire prend en charge, répond, clôt ; l'expéditrice est prévenue à chaque fois
avis.length = 0;
const demande = T.find((t) => t.genre === "document" && t.pour === "cond@x.test");
await assert.rejects(agirTache(env, coffre, chef, { action: "note", id: demande.id, note: "x" }), refuse(404), "un tiers ne voit pas l'échange");
await assert.rejects(agirTache(env, coffre, sec, { action: "note", id: demande.id, note: "x" }), refuse(403), "seul le destinataire répond");
await agirTache(env, coffre, cond, { action: "accepter", id: demande.id });
await agirTache(env, coffre, cond, { action: "note", id: demande.id, note: "Je vous l'envoie demain matin" });
await agirTache(env, coffre, cond, { action: "cocher", id: demande.id });
assert.deepEqual(avis.map((a) => a.pour), ["sec@x.test", "sec@x.test", "sec@x.test"]);
assert.match(avis[1].texte, /Je vous l'envoie demain matin/);

// --- par l'assistant : même règle, et l'annuaire n'est pas révélé à qui ne peut écrire à personne
await assert.rejects(tachePourSigma(env, coffre, chef, { destinataire: "le conducteur", texte: "x" }), refuse(403));
const erreur = await tachePourSigma(env, coffre, chef, { destinataire: "Zzz", texte: "x" }).catch((e) => e.message);
assert.ok(!/Sec|Cond|secrétaire|Conducteur/i.test(erreur), "aucun nom de compte donné au chef : " + erreur);
assert.equal((await tachePourSigma(env, coffre, sec, { destinataire: "le chef de chantier", texte: "Rapporter les clés" })).attente, true, "l'assistant demande toujours confirmation avant d'envoyer");
assert.equal(T.length, n, "rien n'est envoyé sans confirmation");
console.log("communication interne : conforme");
