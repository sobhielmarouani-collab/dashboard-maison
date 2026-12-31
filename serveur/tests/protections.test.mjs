// Protections contre les pertes de données et les dépenses, sur la vraie base SQLite en mémoire. Aucun réseau, données fictives.
// Depuis la racine : node --import ./serveur/tests/enregistrer.mjs serveur/tests/protections.test.mjs
import assert from "node:assert/strict";
import { baseMemoire } from "./base-memoire.mjs";
import { Coffre } from "../src/coffre.js";
import { ecrirePartage, ecrirePhoto, lirePartage, modifierListe } from "../src/partage.js";
import { agirAnalytique as agirBrut, analytiquePourSigma, lireAnalytique, lireFactures, lireHistorique, lireOriginal } from "../src/analytique.js";
import { exigerQuota, lireConsommation } from "../src/conso.js";
import { programmeArrete, reglerProgramme, surveillerProgramme, traitementProgramme } from "../src/proactif.js";
import { verifierAction } from "../src/dashboard.js";
import { agirTache } from "../src/taches.js";
import { agirIdee } from "../src/idees.js";
import { agirAgendaCommun } from "../src/agenda-commun.js";
import { agirSuivi } from "../src/suivi.js";
import { aujourdhuiParis } from "../src/agenda.js";

const base = baseMemoire(), vrai = new Coffre(base.ctx, {});
// comme sur Cloudflare, chaque appel à la base est asynchrone : les demandes simultanées s'entrelacent vraiment
const coffre = new Proxy(vrai, { get: (o, k) => (typeof o[k] === "function" ? async (...a) => o[k](...a) : o[k]) });
// comme la page : la version et le dernier avis affichés partent avec la demande, sauf si l'essai les fixe lui-même
const agirAnalytique = (env, c, compte, corps) => {
  const f = ["etat", "corbeille", "supprimer", "comptable", "paiement", "visa", "refuser"].includes(corps.action) && vrai.anLireFacture(corps.id);
  return agirBrut(env, c, compte, f ? { maj: f.maj, dernier_avis: JSON.parse(f.suivi || "{}").avis?.at(-1).quand || 0, ...corps } : corps);
};
const sql = (q, ...v) => base.sql.exec(q, ...v).toArray();
const droits = { chantiers: true, livraisons: true, affectations: true, finances: true, administration: true,
  an_import: true, an_saisie: true, an_avis: true, an_validation: true, an_comptable: true, an_paiement: true, an_suppression: true };
const direction = { email: "direction@example.com", profil: "direction", proprietaire: true, droits };
const direction2 = { ...direction, email: "direction2@example.com", proprietaire: false };
const refus = (statut, motif) => (e) => { assert.equal(e.statut, statut, e.message); assert.match(e.message, motif); return true; };
const changer = (...changements) => ecrirePartage(coffre, direction, { cle: "chantiers", changements });
const chantiers = async () => (await lirePartage(coffre, direction, ["chantiers"])).listes.chantiers.lignes;
const ligne = async (id) => (await chantiers()).find((c) => c.id === id);

/* ---------- listes partagées ---------- */
await changer({ apres: { id: "essaiaaa0001", nom: "[ESSAI] Alpha", avancement: 40 } }, { apres: { id: "essaiaaa0002", nom: "[ESSAI] Bêta" } });
await Promise.all(Array.from({ length: 6 }, (_, i) => changer({ apres: { id: "simultane" + i, nom: "[ESSAI] " + i } })));
assert.equal((await chantiers()).length, 8, "six ajouts simultanés : aucun perdu");

const vue = await ligne("essaiaaa0001");
await changer({ avant: vue, apres: { ...vue, avancement: 55 } });
await changer({ avant: vue, apres: { ...vue, lieu: "Albi" } });
assert.deepEqual([(await ligne("essaiaaa0001")).avancement, (await ligne("essaiaaa0001")).lieu], [55, "Albi"], "deux champs différents : les deux changements restent");
await assert.rejects(changer({ avant: vue, apres: { ...vue, avancement: 70 } }), refus(409, /modifié entre-temps/));
await assert.rejects(changer({ avant: vue, apres: null }), refus(409, /modifié entre-temps/));
assert.equal((await ligne("essaiaaa0001")).avancement, 55, "le même champ n'est pas écrasé");
await assert.rejects(ecrirePartage(coffre, direction, { cle: "chantiers", lignes: [] }), refus(409, /page est ancienne/));
await assert.rejects(ecrirePartage(coffre, { ...direction, droits: {} }, { cle: "chantiers", changements: [{ avant: vue, apres: null }] }), refus(403, /non autorisé/));
for (const changements of [undefined, [], [{}], [{ avant: vue }], [{ apres: null }], [null]]) await assert.rejects(ecrirePartage(coffre, direction, { cle: "chantiers", changements }), refus(400, /invalide/));
const avantLot = JSON.stringify(await chantiers());
await assert.rejects(changer({ apres: { nom: "[ESSAI] Moitié" } }, { avant: vue, apres: { ...vue, avancement: 1 } }), refus(409, /./));
assert.equal(JSON.stringify(await chantiers()), avantLot, "un lot refusé n'est pas enregistré à moitié");

const beta = await ligne("essaiaaa0002");
await ecrirePhoto(coffre, direction, { id: beta.id, image: "data:image/jpeg;base64,AAAA" });
await ecrirePhoto(coffre, direction, { id: vue.id, image: "data:image/jpeg;base64,AAAA" });
await changer({ avant: beta, apres: null });
await changer({ avant: beta, apres: null }); // réponse perdue, demande répétée
await assert.rejects(changer({ avant: beta, apres: { ...beta, avancement: 9 } }), refus(409, /supprimé entre-temps/));
assert.deepEqual(sql("SELECT id FROM photos").map((p) => p.id), [vue.id], "seule l'image du chantier supprimé part");
assert.match(sql("SELECT detail FROM journal WHERE action = 'Ligne supprimée'")[0].detail, /\[ESSAI\] Bêta/, "la ligne supprimée reste lisible au journal");

const saine = sql("SELECT valeur FROM partage WHERE cle = 'chantiers'")[0].valeur;
vrai.ecrirePartage("chantiers", saine.slice(0, -3), "essai");
await assert.rejects(changer({ apres: { nom: "[ESSAI] Neuf" } }), refus(500, /illisible/));
await assert.rejects(agirAnalytique({}, coffre, direction, { action: "chantier", nom: "[ESSAI] Neuf" }), refus(500, /illisible/));
assert.deepEqual((await lirePartage(coffre, direction, ["chantiers"])).refuses, ["chantiers"]);
assert.equal(sql("SELECT valeur FROM partage WHERE cle = 'chantiers'")[0].valeur, saine.slice(0, -3), "une liste abîmée n'est jamais remplacée par une liste vide");
vrai.ecrirePartage("chantiers", saine, "essai");
await assert.rejects(modifierListe(coffre, "chantiers", "essai", (l) => [...l, ...Array(200).fill({})]), refus(400, /trop longue/));


/* ---------- factures ---------- */
const lignes = (ht) => JSON.stringify([{ libelle: "Essai", ht, chantier: vue.id, categorie: "Béton", confiance: "sur" }]);
const facture = (id, etat = "validee", ht = 100) => ({ id, hash: "h" + id, fichier: id + ".pdf", taille: 10, fournisseur: "[ESSAI] F", cle: "essai", numero: id, date: "2026-12-01", type: "facture", total_ht: ht, total_ttc: ht, etat, auto: 0, motifs: "[]", lignes: lignes(ht), par: "essai" });
for (let i = 0; i < 2301; i++) vrai.anEcrireFacture(facture("f" + i));
let lot = await lireFactures(coffre, direction), lues = [...lot.factures], tours = 1;
while (lot.suite) { lot = await lireFactures(coffre, direction, lot.suite); lues.push(...lot.factures); tours++; }
assert.deepEqual([tours, lues.length, new Set(lues.map((f) => f.id)).size], [2, 2301, 2301], "au-delà de 2 000 factures, aucune n'est oubliée ni comptée deux fois");
assert.match((await analytiquePourSigma(coffre, direction)).replace(/\s/g, " "), /2301 factures fournisseurs validées, 230 100 € HT/);
assert.ok(!("factures" in (await lireAnalytique(coffre, direction))));

const f0 = vrai.anLireFacture("f0"), corps = { action: "facture", id: "f0", maj: f0.maj, lignes: JSON.parse(f0.lignes) };
const [un, deux] = await Promise.allSettled([1, 2].map((n) => agirAnalytique({}, coffre, direction, { ...corps, numero: "N" + n })));
assert.deepEqual([un.status, deux.status].sort(), ["fulfilled", "rejected"], "deux corrections simultanées : une seule passe, l'autre est prévenue");
await assert.rejects(agirAnalytique({}, coffre, direction, corps), refus(409, /modifiée entre-temps/));
await assert.rejects(agirAnalytique({}, coffre, direction, { ...corps, maj: undefined }), refus(409, /rechargez/), "une ancienne page n'écrase pas une correction");
await assert.rejects(agirAnalytique({}, coffre, direction, { action: "chantier", id: vue.id, nom: "[ESSAI] Ancien" }), refus(409, /rechargez/));

vrai.anEcrireFichier("hf1", "JVBERi0x");
await agirAnalytique({}, coffre, direction2, { action: "supprimer", id: "f1" });
assert.equal(vrai.anLireFacture("f1").etat, "corbeille");
assert.match((await analytiquePourSigma(coffre, direction)).replace(/\s/g, " "), /2300 factures/);
assert.equal((await lireOriginal(coffre, direction, "f1")).pdf, "JVBERi0x", "le PDF reste dans la corbeille");
await assert.rejects(agirAnalytique({}, coffre, direction, { action: "facture", id: "f1", lignes: [] }), refus(409, /corbeille/));
await assert.rejects(agirAnalytique({}, coffre, direction2, { action: "supprimer_definitivement", id: "f1" }), refus(403, /propriétaire/));
await assert.rejects(agirAnalytique({}, coffre, direction, { action: "supprimer_definitivement", id: "f2" }), refus(409, /corbeille/));
assert.equal((await agirAnalytique({}, coffre, direction2, { action: "etat", id: "f1", etat: "a_valider" })).facture.etat, "a_valider");
await agirAnalytique({}, coffre, direction, { action: "corbeille", id: "f1" });
assert.deepEqual(await agirAnalytique({}, coffre, direction, { action: "supprimer_definitivement", id: "f1" }), { supprimee: "f1" });
assert.deepEqual([vrai.anLireFacture("f1"), sql("SELECT * FROM an_fichiers WHERE hash = 'hf1'").length], [null, 0]);
assert.ok(vrai.anLireHistorique("f1").some((h) => h.action === "Supprimée définitivement"), "l'historique survit à la facture");

const fiche = (await lireAnalytique(coffre, direction)).chantiers.find((c) => c.id === vue.id);
await agirAnalytique({}, coffre, direction, { action: "chantier", ...fiche, avant: fiche, marche: 1000 });
await assert.rejects(agirAnalytique({}, coffre, direction, { action: "chantier", ...fiche, avant: fiche, marche: 2000 }), refus(409, /modifié entre-temps/));

/* ---------- plafonds de dépense ---------- */
const env = { PLAFOND_VOIX_MOIS: "1000", PLAFOND_FACTURES_MOIS: "3", ADRESSES_AUTORISEES: direction.email };
const jour = aujourdhuiParis(), ancien = `${Number(jour.slice(0, 4)) - 1}-01-15`;
vrai.noterConso(ancien, "voix", 1, 5000, 0);
assert.equal(await exigerQuota(env, coffre, "a@example.com", "voix"), "", "un mois passé ne compte pas");
vrai.noterConso(jour, "voix", 1, 850, 0);
assert.ok((await lireConsommation(env, coffre)).alertes.some((a) => /85 % de son plafond/.test(a)));
vrai.noterConso(jour, "voix", 1, 150, 0);
assert.match(await exigerQuota(env, coffre, "a@example.com", "voix"), /plafond du mois/);
assert.equal(await exigerQuota({ PLAFOND_VOIX_MOIS: "abc" }, coffre, "a@example.com", "voix"), "", "réglage illisible : plafond par défaut");
assert.match(await exigerQuota({ PLAFOND_VOIX_MOIS: "0" }, coffre, "a@example.com", "voix"), /plafond du mois/, "zéro coupe l'usage");
for (let i = 0; i < 200; i++) assert.equal(await exigerQuota({}, coffre, "a@example.com", "facture"), "");
assert.match(await exigerQuota({}, coffre, "a@example.com", "facture"), /200 demandes par heure/);
assert.equal(await exigerQuota({}, coffre, "b@example.com", "facture"), "", "la limite horaire est par personne");
vrai.noterConso(jour, "facture", 3, 0, 0);
globalThis.fetch = async () => assert.fail("aucun appel payant après le plafond");
await assert.rejects(agirAnalytique(env, coffre, direction, { action: "importer", nom: "a.pdf", pdf: "JVBERi0x" }), refus(429, /plafond du mois/));

/* ---------- briefings arrêtés, IA muette ---------- */
const a = (h) => Date.parse(`2026-12-03T${String(h - 1).padStart(2, "0")}:00:00Z`); // jeudi, heure de Paris
const avis = () => sql("SELECT texte FROM avis WHERE pour = ?", direction.email).map((x) => x.texte);
vrai.noterConso("2026-12-02", "passage", 1, 0, 0);
sql("DELETE FROM conso WHERE type = 'passage' AND jour > '2026-12-02'");
assert.equal(await programmeArrete(coffre, a(9)), "", "avant 11 h, le passage de la veille suffit");
await surveillerProgramme(env, coffre, a(10));
assert.equal(avis().length, 0);
for (let i = 0; i < 3; i++) await surveillerProgramme(env, coffre, a(12));
assert.equal(avis().filter((t) => /ne se déclenchent plus/.test(t)).length, 1, "une seule alerte par jour");
await reglerProgramme(coffre, { actif: false });
assert.equal(await programmeArrete(coffre, a(12)), "", "arrêt volontaire : pas d'alerte");
await reglerProgramme(coffre, { actif: true });
await reglerProgramme(coffre, { utilisateur: { email: direction.email, jours_en_plus: [jour] } }); // vrai aussi un week-end ou un jour férié
await reglerProgramme(coffre, { actif: false });
assert.ok((await lireConsommation(env, coffre)).utilisateurs.every((u) => !u.aujourdhui), "briefings arrêtés : aucune heure annoncée");
await reglerProgramme(coffre, { actif: true });
assert.ok((await lireConsommation(env, coffre)).utilisateurs.find((u) => u.email === direction.email).aujourdhui, "l'écran de consommation dit le briefing du jour");
assert.equal(await programmeArrete(coffre, a(12)), "", "remise en marche : on attend le prochain passage");

let meteo = 0;
globalThis.fetch = async (u) => { if (/open-meteo/.test(String(u))) meteo++; return new Response("{}", { status: 503 }); };
const l = await traitementProgramme({ ...env, ANTHROPIC_API_KEY: "fictive" }, coffre, a(6));
vrai.ecrireCompte("conducteur@example.com", "[ESSAI] Conducteur", "conducteur", true, "{}");
assert.equal((await traitementProgramme({ ...env, ANTHROPIC_API_KEY: "fictive" }, coffre, a(7))).pour, "conducteur@example.com");
assert.equal(l.etat, "ok", "météo et IA en panne : le briefing part quand même");
assert.ok(meteo > 0);
assert.equal(avis().filter((t) => /L'IA n'a pas répondu/.test(t)).length, 1, "deux échecs le même jour : une seule alerte");

/* ---------- droits, corbeille et circuit de validation ensemble ---------- */
const profil = (email, p, droitsP, plus = {}) => ({ email: email + "@example.com", profil: p, droits: droitsP, chantiers: null, ...plus });
const saisie = profil("saisie", "secretaire", { an_saisie: true }), comptable = profil("comptable", "secretaire", { an_comptable: true });
const conduc = profil("conduc", "conducteur", { an_avis: true, chantiers: true }, { portee: { tous: false, a_confirmer: false, chantiers: [vue.id] }, chantiers: [vue.id] });
const toutes = async (c) => { const l = []; let lot = await lireFactures(coffre, c); l.push(...lot.factures); while (lot.suite) { lot = await lireFactures(coffre, c, lot.suite); l.push(...lot.factures); } return l; };
const autreChantier = (await chantiers()).find((c) => c.id !== vue.id).id;
vrai.anEcrireFacture({ ...facture("mixte"), lignes: JSON.stringify([{ libelle: "Ici", ht: 60, chantier: vue.id, categorie: "Béton" }, { libelle: "Ailleurs", ht: 40, chantier: autreChantier, categorie: "Béton" }]) });
const vueConduc = await toutes(conduc);
assert.ok(vueConduc.length > 2000 && vueConduc.every((f) => f.lignes.every((l) => l.chantier === vue.id)), "chaque lot est limité aux chantiers de la personne");
assert.equal(vueConduc.find((f) => f.id === "mixte").total_ht, 60);
const avisRendu = await agirAnalytique({}, coffre, conduc, { action: "avis", id: "mixte", sens: "favorable" });
assert.deepEqual([avisRendu.facture.total_ht, avisRendu.facture.lignes.length], [60, 1], "la réponse d'une action est limitée comme la liste");

vrai.anEcrireFacture(facture("jetee", "a_valider"));
await assert.rejects(agirAnalytique({}, coffre, saisie, { action: "corbeille", id: "jetee" }), refus(403, /non autorisé/));
await agirAnalytique({}, coffre, direction, { action: "corbeille", id: "jetee" });
assert.ok((await toutes(direction)).some((f) => f.id === "jetee"));
for (const c of [saisie, comptable, conduc]) assert.ok(!(await toutes(c)).some((f) => f.etat === "corbeille"), "corbeille invisible sans le droit de supprimer");
await assert.rejects(agirAnalytique({}, coffre, saisie, { action: "etat", id: "jetee", etat: "a_valider" }), refus(403, /non autorisé/));
for (const corps of [{ action: "soumettre" }, { action: "retourner", motif: "x" }, { action: "avis", sens: "favorable" }, { action: "paiement" }]) await assert.rejects(agirAnalytique({}, coffre, direction, { ...corps, id: "jetee" }), refus(409, /corbeille/));

const p3 = () => vrai.anLireFacture("f3"), circuitDe = (id) => JSON.parse(vrai.anLireFacture(id).suivi || "{}");
await agirAnalytique({}, coffre, comptable, { action: "comptable", id: "f3" });
const affichee = p3().maj;
await agirAnalytique({}, coffre, direction, { action: "facture", id: "f3", maj: affichee, total_ht: 100, numero: "CORRIGE", lignes: JSON.parse(p3().lignes) });
await assert.rejects(agirAnalytique({}, coffre, direction, { action: "paiement", id: "f3", maj: affichee }), refus(409, /modifiée entre-temps/), "pas de paiement sur un contenu qui a changé depuis l'affichage");
assert.ok(!circuitDe("f3").paiement);
// la seconde demande part à tous les moments possibles de la première
const decaler = (n, un, deux) => Promise.allSettled([un(), (async () => { for (let k = 0; k < n; k++) await null; return deux(); })()]);
for (let i = 10; i < 30; i++) {
  await agirAnalytique({}, coffre, comptable, { action: "comptable", id: "f" + i });
  const { maj } = vrai.anLireFacture("f" + i);
  await decaler(i - 10, () => agirAnalytique({}, coffre, direction, { action: "facture", id: "f" + i, maj, total_ht: 999 }), () => agirAnalytique({}, coffre, direction, { action: "paiement", id: "f" + i, maj }));
  const f = vrai.anLireFacture("f" + i);
  assert.ok(!(f.total_ht === 999 && circuitDe("f" + i).paiement), "jamais un paiement autorisé sur un montant modifié au même moment");
}
const suiviAvant = p3().maj;
await agirAnalytique({}, coffre, direction, { action: "avis", id: "f3", sens: "favorable" });
await agirAnalytique({}, coffre, direction, { action: "facture", id: "f3", maj: suiviAvant, numero: "SUITE" });
assert.equal(circuitDe("f3").avis.length, 1, "un avis donné pendant une correction ne la fait pas refuser et n'est pas perdu");

let refusees = 0;
for (let i = 30; i < 90; i++) {
  const id = "f" + i, n = (i - 30) % 30, action = i < 60 ? { action: "etat", etat: "a_valider" } : { action: "corbeille" };
  const [avis, etat] = await decaler(n, () => agirAnalytique({}, coffre, conduc, { action: "avis", id, sens: "contestation", texte: "Quantité" }), () => agirAnalytique({}, coffre, direction, { ...action, id }));
  if (avis.status === "fulfilled") assert.equal(circuitDe(id).avis?.length, 1, "un avis accepté n'est jamais perdu quand l'état change au même moment");
  if (etat.status === "rejected") { assert.equal(etat.reason.statut, 409); refusees++; }
}
assert.ok(refusees > 0, "les deux demandes se sont vraiment croisées");
for (let i = 90; i < 120; i++) {
  const id = "f" + i;
  vrai.anEcrireFacture(facture(id, "a_valider"));
  const { maj } = vrai.anLireFacture(id);
  const [ecarter, valider] = await decaler(i - 90, () => agirAnalytique({}, coffre, saisie, { action: "etat", id, etat: "rejetee" }), () => agirAnalytique({}, coffre, direction, { action: "facture", id, maj, valider: true, lignes: JSON.parse(lignes(100)) }));
  if (valider.status === "fulfilled") assert.equal(vrai.anLireFacture(id).etat, "validee", "une validation n'est jamais défaite par quelqu'un qui n'a pas ce droit");
  else assert.equal(ecarter.status, "fulfilled");
}
const f4 = vrai.anLireFacture("f4").maj;
await agirAnalytique({}, coffre, direction, { action: "facture", id: "f4", maj: f4, numero: "NEUF" });
for (const action of [{ action: "etat", etat: "a_valider" }, { action: "corbeille" }]) await assert.rejects(agirAnalytique({}, coffre, direction, { ...action, id: "f4", maj: f4 }), refus(409, /modifiée entre-temps/), "une page dépassée ne change pas l'état");

const avis5 = () => circuitDe("f5").avis.at(-1).quand;
await agirAnalytique({}, coffre, conduc, { action: "avis", id: "f5", sens: "contestation", texte: "Non livré" });
await assert.rejects(agirAnalytique({}, coffre, comptable, { action: "comptable", id: "f5", dernier_avis: 0 }), refus(409, /avis a été ajouté/));
await agirAnalytique({}, coffre, comptable, { action: "comptable", id: "f5", dernier_avis: avis5() });
await assert.rejects(agirAnalytique({}, coffre, direction, { action: "paiement", id: "f5", dernier_avis: 0 }), refus(409, /avis a été ajouté/), "pas de paiement sans avoir vu une contestation");
await agirAnalytique({}, coffre, direction, { action: "paiement", id: "f5", dernier_avis: avis5() });
await agirAnalytique({}, coffre, direction, { action: "paiement", id: "f5", retirer: true, dernier_avis: 0 });

await agirAnalytique({}, coffre, direction, { action: "facture", id: "f5", maj: vrai.anLireFacture("f5").maj, lignes: [{ libelle: "Essai", ht: 100, chantier: "", categorie: "Béton" }] });
assert.deepEqual([vrai.anLireFacture("f5").etat, circuitDe("f5").comptable, circuitDe("f5").validee], ["a_valider", null, null], "une facture qui n'est plus validée perd ses validations");

// un accord ne vaut que pour le contenu approuvé
// (dès que le contenu a changé, l'accord du conducteur passe avant la comptabilité : la direction le donne ici à sa place)
const signer = async (id) => { const s = circuitDe(id); if (s.circuit === 2 && !Object.keys(s.visas || {}).length) await agirAnalytique({}, coffre, direction, { action: "visa", id, motif: "Essai" }); for (const action of ["comptable", "paiement"]) if (!circuitDe(id)[action]) await agirAnalytique({}, coffre, action === "paiement" ? direction : comptable, { action, id }); };
const enregistrer = (id, plus) => agirAnalytique({}, coffre, direction, { action: "facture", id, maj: vrai.anLireFacture(id).maj, ...plus });
const ligne6 = { ...JSON.parse(lignes(100))[0], confiance: "manuel" };
await signer("f6");
for (const valider of [false, true]) {
  await enregistrer("f6", { valider, fournisseur: "[ESSAI] F", numero: "f6", date: "2026-12-01", type: "facture", total_ht: 100, lignes: [ligne6] });
  assert.ok(circuitDe("f6").comptable && circuitDe("f6").paiement, "réenregistrer sans rien changer garde les accords");
}
for (const plus of [{ fournisseur: "[ESSAI] Autre" }, { numero: "F6B" }, { date: "2026-12-02" }, { total_ht: 120, lignes: [{ ...ligne6, ht: 120 }] }, { lignes: [{ ...ligne6, ht: 120, categorie: "Aciers" }] }, { lignes: [{ ...ligne6, ht: 120, categorie: "Aciers", chantier: autreChantier }] }, { total_ht: 120.01 }, { lignes: [{ ...ligne6, ht: 120, libelle: "Autre libellé", categorie: "Aciers", chantier: autreChantier }] }, { lignes: [{ ...ligne6, ht: 120.02, libelle: "Autre libellé", categorie: "Aciers", chantier: autreChantier }] }, { type: "avoir" }]) {
  for (const valider of [false, true]) {
    // un seul champ change la première fois ; ensuite, une modification validée dans le même geste
    await signer("f6");
    await enregistrer("f6", { ...plus, valider, ...(valider ? { numero: "V" + JSON.stringify(plus).length } : {}) });
    assert.deepEqual([vrai.anLireFacture("f6").etat, circuitDe("f6").comptable, circuitDe("f6").paiement], ["validee", null, null], `accords annulés : ${JSON.stringify(plus)}`);
    if (valider) assert.equal(circuitDe("f6").validee.qui, direction.email);
  }
}
await assert.rejects(agirAnalytique({}, coffre, direction, { action: "paiement", id: "f6" }), refus(409, /vient après/), "le paiement attend une nouvelle validation comptable");
assert.ok(vrai.anLireHistorique("f6").some((h) => h.action === "Validations annulées"));

// contre-validation sur le vrai coffre : demandes simultanées
{
  const suivi2 = (id, plus = {}) => vrai.anSuivi(id, JSON.stringify({ circuit: 2, validee: { qui: "x", quand: 1 }, ...plus })), etat = (id) => circuitDe(id);
  for (let i = 0; i < 20; i++) {
    const id = "cv" + i; vrai.anEcrireFacture(facture(id)); suivi2(id); const { maj } = vrai.anLireFacture(id);
    await decaler(i, () => agirAnalytique({}, coffre, direction, { action: "facture", id, maj, total_ht: 999, lignes: JSON.parse(lignes(999)) }), () => agirAnalytique({}, coffre, conduc, { action: "visa", id, maj }));
    assert.ok(!(vrai.anLireFacture(id).total_ht === 999 && Object.keys(etat(id).visas || {}).length), "jamais un accord du conducteur sur un montant modifié au même moment");
    const r = "cr" + i; vrai.anEcrireFacture(facture(r)); suivi2(r, { visas: { [vue.id]: { qui: "x", quand: 1 } }, comptable: { qui: "x", quand: 1 } }); const m = vrai.anLireFacture(r).maj;
    await decaler(i, () => agirAnalytique({}, coffre, conduc, { action: "refuser", id: r, maj: m, motif: "Non livré", suite: "avoir", montant: 10 }), () => agirAnalytique({}, coffre, direction, { action: "paiement", id: r, maj: m }));
    assert.ok(!(etat(r).litige && etat(r).paiement), "jamais un paiement autorisé sur une facture refusée au même moment");
  }
  // le même avoir relié à deux factures au même moment : une seule l'obtient, et aucun lien à moitié écrit
  for (let i = 0; i < 20; i++) {
    const [un, deux, av] = ["lu" + i, "ld" + i, "la" + i]; for (const id of [un, deux]) { vrai.anEcrireFacture(facture(id)); suivi2(id, { litige: { id: "l" + id, sens: "avoir", motif: "x", attendu: 100, qui: "x", quand: 1, suites: [], avoirs: [] } }); }
    vrai.anEcrireFacture({ ...facture(av, "a_valider"), type: "avoir", total_ht: -100, lignes: lignes(-100) });
    const relier = (id) => agirAnalytique({}, coffre, saisie, { action: "litige_avoir", id, litige: "l" + id, lie: av }), r = await decaler(i, () => relier(un), () => relier(deux));
    assert.equal(r.filter((x) => x.status === "fulfilled").length, 1); const gagnante = r[0].status === "fulfilled" ? un : deux, autre = gagnante === un ? deux : un;
    assert.deepEqual([etat(av).avoir_de.id, etat(gagnante).litige, etat(autre).litige.avoirs.length], [gagnante, null, 0]);
  }
}

// réenregistrer une facture dont la catégorie n'est plus dans les réglages, ou n'a jamais existé, ou dont un texte finit par une espace
for (const [id, l] of [["f7", { ...ligne6, categorie: "Ancienne" }], ["f8", { libelle: "Essai", ht: 100, chantier: vue.id }], ["f9", { ...ligne6, libelle: "x".repeat(159) + " " }]]) {
  vrai.anEcrireFacture({ ...facture(id), lignes: JSON.stringify([l]) });
  await signer(id);
  await enregistrer(id, { lignes: [l] });
  assert.ok(circuitDe(id).paiement, "accords gardés : rien n'a changé");
  assert.equal(JSON.parse(vrai.anLireFacture(id).lignes)[0].categorie, l.categorie || "", "la catégorie n'est pas remplacée en silence");
}

// une page d'avant la mise à jour ne dit pas ce que la personne a vu : elle ne signe pas et ne change pas l'état
vrai.anEcrireFacture(facture("vieille"));
for (const corps of [{ action: "comptable", maj: undefined }, { action: "comptable", dernier_avis: undefined }, { action: "etat", etat: "doublon", maj: undefined }, { action: "corbeille", maj: undefined }, { action: "supprimer", maj: undefined }]) await assert.rejects(agirAnalytique({}, coffre, direction, { ...corps, id: "vieille" }), refus(409, /avant la dernière mise à jour/));
await signer("vieille");
await assert.rejects(agirAnalytique({}, coffre, direction, { action: "paiement", id: "vieille", dernier_avis: undefined }), refus(409, /avant la dernière mise à jour/));
await assert.rejects(agirAnalytique({}, coffre, direction, { action: "paiement", id: "vieille", maj: undefined }), refus(409, /avant la dernière mise à jour/));
const etapesVues = (await lireHistorique(coffre, conduc, "vieille")).historique.map((h) => h.action);
assert.ok(!etapesVues.some((x) => /comptable|aiement/.test(x)), "l'historique ne dit pas au conducteur ce que sa fiche lui cache");
const conduc2 = { ...conduc, email: "conduc2@example.com" }, historique = async (c) => (await lireHistorique(coffre, c, "suite")).historique.map((h) => h.action);
vrai.anEcrireFacture(facture("suite", "a_valider"));
await agirAnalytique({}, coffre, direction, { action: "facture", id: "suite", maj: vrai.anLireFacture("suite").maj, numero: "S" });
await agirAnalytique({}, coffre, conduc, { action: "proposer", id: "suite", lignes: [{ n: 0, chantier: vue.id, categorie: "Aciers" }] });
await agirAnalytique({}, coffre, direction, { action: "ecarter", id: "suite" });
assert.deepEqual(await historique(conduc), ["Proposition écartée", "Affectation proposée", "Modifiée"], "la suite donnée à sa proposition, et les étapes de la facture");
assert.deepEqual(await historique(conduc2), ["Modifiée"], "rien sur la proposition d'un autre");

const vu = vrai.anLireFacture("vieille");
assert.equal(vrai.anEtat("vieille", "doublon", { maj: vu.maj - 1, suivi: vu.suivi }, "{}"), false, "contenu changé entre la lecture et l'écriture : rien n'est écrit");
assert.equal(vrai.anLireFacture("vieille").etat, "validee");
for (let n = 0; n < 20; n++) {
  const etat = n % 2 ? "doublon" : "a_valider", { maj } = vrai.anLireFacture("vieille");
  const clics = await decaler(n, ...[1, 2].map(() => () => agirAnalytique({}, coffre, direction, { action: "etat", id: "vieille", etat, maj })));
  assert.deepEqual(clics.map((c) => c.status), ["fulfilled", "fulfilled"], "un double clic n'annonce pas un faux refus");
}

vrai.anEcrireFacture(facture("contestee"));
await agirAnalytique({}, coffre, conduc, { action: "avis", id: "contestee", sens: "contestation", texte: "Non livré" });
for (let i = 0; i < 15; i++) await agirAnalytique({}, coffre, conduc, { action: "avis", id: "contestee", sens: "favorable" });
assert.deepEqual([circuitDe("contestee").avis[0].sens, circuitDe("contestee").avis.length], ["contestation", 11], "une contestation n'est pas chassée par des avis favorables");

// chantier supprimé du tableau de bord : gardé tel quel, mais ni validé, ni soumis, ni signé
const perdue = [{ ...ligne6, chantier: "chantierdisparu" }], perdu = refus(409, /chantier supprimé/);
vrai.anEcrireFacture({ ...facture("perdue"), lignes: JSON.stringify(perdue) });
await assert.rejects(agirAnalytique({}, coffre, comptable, { action: "comptable", id: "perdue" }), perdu);
await enregistrer("perdue", { lignes: perdue });
assert.deepEqual([vrai.anLireFacture("perdue").etat, JSON.parse(vrai.anLireFacture("perdue").lignes)[0].chantier], ["validee", "chantierdisparu"]);
await assert.rejects(enregistrer("perdue", { lignes: perdue, valider: true }), perdu);
await assert.rejects(enregistrer("f6", { lignes: perdue, valider: true }), /sans chantier/, "un chantier inconnu ne s'ajoute pas à une autre facture");
vrai.anSuivi("perdue", JSON.stringify({ comptable: { qui: "x", quand: 1 } }));
await assert.rejects(agirAnalytique({}, coffre, direction, { action: "paiement", id: "perdue" }), perdu);
assert.deepEqual((await agirAnalytique({}, coffre, direction, { action: "etat", id: "perdue", etat: "a_valider" })).annulees, ["comptable"], "la réponse dit les accords annulés");
await assert.rejects(agirAnalytique({}, coffre, saisie, { action: "soumettre", id: "perdue" }), perdu);

vrai.anEcrireFichier("hjetee", "JVBERi0x");
for (const lire of [lireOriginal, lireHistorique]) {
  await assert.rejects(lire(coffre, comptable, "jetee"), refus(404, /introuvable/), "PDF et historique d'une facture jetée : fermés sans le droit");
  await assert.rejects(lire(coffre, conduc, "jetee"), refus(403, /non autorisé/));
  assert.ok(await lire(coffre, direction, "jetee"));
}

for (let i = 120; i < 150; i++) {
  const id = "f" + i;
  await agirAnalytique({}, coffre, direction, { action: "etat", id, etat: "a_valider" });
  await agirAnalytique({}, coffre, conduc, { action: "proposer", id, lignes: [{ n: 0, chantier: vue.id, categorie: "Aciers" }] });
  const { maj } = vrai.anLireFacture(id);
  const [corr] = await decaler(29 - (i - 120), () => agirAnalytique({}, coffre, direction, { action: "facture", id, maj, numero: "GARDE" }), () => agirAnalytique({}, coffre, saisie, { action: "appliquer", id }));
  if (corr.status === "fulfilled") assert.equal(vrai.anLireFacture(id).numero, "GARDE", "appliquer une proposition n'efface pas une correction");
  const autre = "f" + (i + 30);
  await agirAnalytique({}, coffre, direction, { action: "etat", id: autre, etat: "a_valider" });
  await agirAnalytique({}, coffre, conduc, { action: "proposer", id: autre, lignes: [{ n: 0, chantier: vue.id, categorie: "Aciers" }] });
  const [avis] = await decaler(i - 120, () => agirAnalytique({}, coffre, conduc, { action: "avis", id: autre, sens: "favorable" }), () => agirAnalytique({}, coffre, saisie, { action: "appliquer", id: autre }));
  if (avis.status === "fulfilled") assert.equal(circuitDe(autre).avis?.length, 1, "appliquer une proposition n'efface pas un avis");
}

/* ---------- un envoi répété après une coupure ---------- */
const envTaches = { ADRESSES_AUTORISEES: "direction@example.com" };
vrai.ecrireCompte("chef@example.com", "[ESSAI] Chef", "chef", true, "{}");
const envoyer = (corps, qui = direction) => agirTache(envTaches, coffre, qui, { action: "creer", texte: "[ESSAI] Couler la dalle", pour: "chef@example.com", ...corps });
const nb = (q) => sql(`SELECT COUNT(*) AS n FROM ${q}`)[0].n;
const comptes = () => [nb("taches WHERE texte LIKE '[ESSAI] Couler%'"), nb("avis WHERE pour = 'chef@example.com' AND texte LIKE '%Couler%'"), nb("journal WHERE detail LIKE '%Couler%'")];
await Promise.all([envoyer({ cle: "envoi0000001" }), envoyer({ cle: "envoi0000001" })]);
await envoyer({ cle: "envoi0000001" });
assert.deepEqual(comptes(), [1, 1, 1], "la même tâche envoyée trois fois : une tâche, un avis, une ligne au journal");
await assert.rejects(envoyer({ cle: "envoi0000001", texte: "[ESSAI] Couler le mur" }), refus(409, /premier envoi a bien été enregistré/));
assert.equal(comptes()[0], 1);
await envoyer({ cle: "envoi0000001" }, direction2);
await envoyer({ cle: "envoi0000002" });
await envoyer({});
await envoyer({ cle: { a: 1 } });
assert.equal(comptes()[0], 5, "autre personne, autre envoi ou page d'avant la mise à jour : la tâche est bien créée");
for (const t of sql("SELECT id FROM taches WHERE texte LIKE '[ESSAI] Couler%'")) await agirTache(envTaches, coffre, direction, { action: "supprimer", id: t.id });
await envoyer({ cle: "envoi0000001" });
assert.equal(comptes()[0], 0, "une tâche supprimée ne revient pas par un ancien envoi");

const N = (n) => "envoi" + String(n).padStart(7, "0"), deuxFois = async (f) => { await Promise.all([f(), f()]); await f(); };
const idee = (cle, texte = "[ESSAI] Ranger le dépôt") => agirIdee(coffre, direction, { action: "creer", texte, cle });
await deuxFois(() => idee(N(10)));
await assert.rejects(idee(N(10), "[ESSAI] Autre idée"), refus(409, /premier envoi/));
await idee(N(11));
assert.equal(nb("idees"), 2, "idée : renvoyée, une seule ; retapée volontairement, une deuxième");

const rdv = (plus) => agirAgendaCommun(envTaches, coffre, direction, { action: "creer", titre: "[ESSAI] Réunion", genre: "reunion", chantier: "", debut: "2026-12-14T14:00", fin: "2026-12-14T15:00", participants: ["direction@example.com", "chef@example.com"], cle: N(20), ...plus });
await rdv();
await rdv();
await rdv({ confirmer_conflit: true });
assert.deepEqual([nb("agenda_commun"), nb("avis WHERE texte LIKE 'Nouveau rendez-vous%'")], [1, 1], "un rendez-vous renvoyé n'est ni en double, ni en conflit avec lui-même");
await assert.rejects(rdv({ cle: N(21) }), refus(409, /Conflit horaire/));
await assert.rejects(rdv({ titre: "[ESSAI] Autre" }), (e) => e.statut === 409 && e.code === "deja_recu");
await rdv({ cle: N(21), confirmer_conflit: true });
await rdv({ cle: N(21), confirmer_conflit: true });
assert.equal(nb("agenda_commun"), 2, "conservé malgré le conflit, une seule fois");

const suivi = (corps) => agirSuivi(coffre, { ...direction, droits: { ...droits, administratif: true, suivi_admin: true, montants: true } }, corps);
await deuxFois(() => suivi({ action: "creer", chantier: vue.id, type: "retenue", libelle: "[ESSAI] Retenue", cle: N(30) }));
assert.deepEqual([nb("adm_pieces"), nb("adm_historique")], [1, 1], "pièce : une seule, une ligne d'historique");
const rg = sql("SELECT id FROM adm_pieces")[0].id, detail = () => JSON.parse(vrai.suiviLire(rg).retenue);
await suivi({ action: "retenue", id: rg, montant: 10000 });
await deuxFois(() => suivi({ action: "restitution", id: rg, montant: 4000, date: "2026-12-01", cle: N(31) }));
assert.deepEqual(detail().restitutions.map((x) => x.montant), [4000], "une restitution renvoyée n'est comptée qu'une fois");
await deuxFois(() => suivi({ action: "restitution", id: rg, montant: 6000, date: "2026-12-02", cle: N(32) }));
assert.deepEqual([detail().restitutions.length, vrai.suiviLire(rg).effective], [2, "2026-12-02"], "le renvoi de la restitution qui solde n'est pas pris pour un dépassement");
await deuxFois(() => suivi({ action: "restitution_retirer", id: rg, rang: 0, cle: N(33) }));
assert.deepEqual(detail().restitutions.map((x) => x.montant), [6000], "un retrait renvoyé n'en retire pas une autre");
await assert.rejects(suivi({ action: "restitution_retirer", id: rg, rang: 0, vue: { date: "2026-12-01", montant: 4000 } }), refus(409, /liste a changé/));
assert.equal(detail().restitutions.length, 1, "une fiche dépassée ne retire pas la ligne d'à côté");
await deuxFois(() => suivi({ action: "relance", id: rg, note: "[ESSAI] Appel", cle: N(34) }));
await deuxFois(() => suivi({ action: "justificatif", id: rg, libelle: "[ESSAI] PV", lien: "https://drive.google.com/file/d/1QwErTyUiOpAsDfGh/view", cle: N(35) }));
assert.deepEqual([detail().relances.length, detail().justificatifs.length], [1, 1]);
await deuxFois(() => suivi({ action: "initialiser", chantier: vue.id, cle: N(36) }));
assert.equal(nb("(SELECT 1 FROM adm_pieces GROUP BY type, libelle HAVING COUNT(*) > 1)"), 0, "liste de départ : aucune pièce en double");
const panne = vrai.suiviNoter; vrai.suiviNoter = () => { throw new Error("panne simulée"); };
await assert.rejects(suivi({ action: "relance", id: rg, note: "[ESSAI] Courrier", cle: N(37) }), /panne simulée/);
vrai.suiviNoter = panne;
assert.equal(detail().relances.length, 1, "écriture interrompue : rien n'est gardé à moitié");
await suivi({ action: "relance", id: rg, note: "[ESSAI] Courrier", cle: N(37) });
assert.equal(detail().relances.length, 2, "et le même envoi peut être refait");

/* second envoi parti pendant que le premier s'écrit, et gestes de deux personnes sur la même retenue */
const lent = (attente) => new Proxy(vrai, { get: (o, k) => (typeof o[k] === "function" ? async (...a) => { await new Promise((ok) => setTimeout(ok, attente)); const x = o[k](...a); await new Promise((ok) => setTimeout(ok, attente)); return x; } : o[k]) });
const admin = { ...direction, droits: { ...droits, administratif: true, suivi_admin: true, montants: true } };
const remettre = (l) => { const d = detail(); vrai.suiviRetenue(rg, JSON.stringify({ ...d, montant: 10000, restitutions: l })); };
for (let retard = 1; retard < 40; retard += 4) {
  const deux = (f) => Promise.all([f(lent(2)), new Promise((ok) => setTimeout(ok, retard)).then(() => f(lent(2)))]), k = (n) => N(1000 + retard * 10 + n);
  remettre([]);
  await deux((c) => agirSuivi(c, admin, { action: "restitution", id: rg, montant: 10000, date: "2026-12-03", cle: k(1) }));
  assert.equal(detail().restitutions.length, 1, "restitution qui solde, décalage " + retard);
  await deux((c) => agirSuivi(c, admin, { action: "restitution_retirer", id: rg, rang: 0, cle: k(2) }));
  const debut = "2027-02-" + String(1 + (retard - 1) / 4).padStart(2, "0"), avantRdv = nb("agenda_commun");
  await deux((c) => agirAgendaCommun(envTaches, c, direction, { action: "creer", titre: "[ESSAI] Décalé", genre: "reunion", chantier: "", debut: debut + "T09:00", fin: debut + "T10:00", participants: ["direction@example.com"], cle: k(3) }));
  assert.equal(nb("agenda_commun"), avantRdv + 1);
  const relances = detail().relances.length;
  await Promise.all([agirSuivi(lent(2), admin, { action: "restitution", id: rg, montant: 4000, date: "2026-12-03", cle: k(4) }),
    new Promise((ok) => setTimeout(ok, retard)).then(() => agirSuivi(lent(2), { ...admin, email: "sec@example.com" }, { action: "relance", id: rg, note: "[ESSAI] En même temps", cle: k(5) }))]);
  assert.deepEqual([detail().restitutions.length, detail().relances.length], [1, relances + 1], "restitution et relance simultanées : les deux restent, décalage " + retard);
  remettre([]);
  const sept = await Promise.allSettled(["direction@example.com", "sec@example.com"].map((email, i) => new Promise((ok) => setTimeout(ok, i * retard)).then(() => agirSuivi(lent(2), { ...admin, email }, { action: "restitution", id: rg, montant: 7000, date: "2026-12-03", cle: k(6) }))));
  assert.deepEqual([sept.filter((x) => x.status === "fulfilled").length, detail().restitutions.length], [1, 1], "deux fois 7 000 sur 10 000 : une acceptée, l'autre refusée");
  remettre([]);
  const sans = await Promise.allSettled([1000, 2000].map((montant) => agirSuivi(lent(2), admin, { action: "restitution", id: rg, montant, date: "2026-12-03" })));
  assert.equal(detail().restitutions.length, sans.filter((x) => x.status === "fulfilled").length, "sans numéro : jamais « ok » pour une restitution perdue");
}
/* pièce modifiée pendant la restitution qui solde ; deux restitutions identiques retirées par deux postes */
for (let retard = 0; retard < 24; retard += 3) {
  remettre([]);
  vrai.suiviEcrire({ ...vrai.suiviLire(rg), effective: "", note: "" });
  await Promise.all([agirSuivi(lent(2), admin, { action: "restitution", id: rg, montant: 10000, date: "2026-12-03", cle: N(3000 + retard) }),
    new Promise((ok) => setTimeout(ok, retard)).then(() => agirSuivi(lent(2), { ...admin, email: "sec@example.com" }, { action: "modifier", id: rg, note: "[ESSAI] note" }))]);
  assert.deepEqual([vrai.suiviLire(rg).effective, vrai.suiviLire(rg).note, detail().restitutions.length], ["2026-12-03", "[ESSAI] note", 1], "décalage " + retard);
}
remettre([]);
for (const n of [1, 2]) await suivi({ action: "restitution", id: rg, montant: 1000, date: "2026-12-04", cle: N(3100 + n) });
const [premiere] = detail().restitutions;
const retraits = await Promise.allSettled(["direction@example.com", "sec@example.com"].map((email) => agirSuivi(lent(2), { ...admin, email }, { action: "restitution_retirer", id: rg, rang: 0, vue: premiere, cle: N(3110) })));
assert.deepEqual([retraits.filter((x) => x.status === "fulfilled").length, detail().restitutions.length], [1, 1], "deux lignes identiques : une seule retirée");
// lignes d'avant les identifiants : deux anciennes, puis une ancienne et une nouvelle
const ancienne = { date: "2026-12-04", montant: 1000, note: "" };
for (const [i, lignes] of [[ancienne, ancienne], [ancienne, { id: "nouvelle", ...ancienne }]].entries()) {
  remettre(lignes);
  const r = [];
  for (const email of ["direction@example.com", "sec@example.com"]) r.push(await agirSuivi(coffre, { ...admin, email }, { action: "restitution_retirer", id: rg, rang: 0, vue: ancienne, cle: N(3120 + i) }).then(() => "ok", (e) => e.statut));
  assert.deepEqual([r, detail().restitutions.length], [["ok", 409], 1], "anciennes lignes identiques : une seule retirée");
}
const jourRdv = { titre: "[ESSAI] Modifié", genre: "reunion", chantier: "", debut: "2027-03-01T09:00", fin: "2027-03-01T10:00", participants: ["chef@example.com"] };
const { id: idRdv } = await agirAgendaCommun(envTaches, coffre, direction, { action: "creer", ...jourRdv });
await deuxFois(() => agirAgendaCommun(envTaches, coffre, direction, { action: "modifier", id: idRdv, ...jourRdv, fin: "2027-03-01T11:00", cle: N(60) }));
await deuxFois(() => agirAgendaCommun(envTaches, coffre, direction, { action: "supprimer", id: idRdv, cle: N(61) }));
assert.deepEqual(["modifié", "annulé"].map((m) => nb(`avis WHERE pour = 'chef@example.com' AND texte LIKE 'Rendez-vous ${m}%Modifié%'`)), [1, 1], "modifier ou supprimer deux fois : un seul avis");
await deuxFois(() => suivi({ action: "supprimer", id: rg, cle: N(62) }));
assert.equal((await suivi({ action: "supprimer", id: rg, cle: N(62) })).deja, true, "la page sait que rien de neuf n'a été écrit");

const gamma = { id: "essaiaaa0077", nom: "[ESSAI] Gamma", lieu: "", avancement: 0, statut: "en_cours", dossier: "", photo: 0 };
await changer({ apres: gamma });
await changer({ apres: gamma });
await changer({ avant: gamma, apres: null });
await changer({ avant: gamma, apres: null });
assert.equal(nb("journal WHERE action = 'Ligne supprimée' AND detail LIKE '%Gamma%'"), 1, "suppression renvoyée : une seule ligne au journal");
await assert.rejects(changer({ apres: gamma }), refus(409, /Gamma.*a été supprimé/));
const zeta = { ...gamma, id: "essaiaaa0079", nom: "[ESSAI] Zêta" };
await changer({ apres: zeta });
await ecrirePhoto(coffre, direction, { id: zeta.id, image: "data:image/jpeg;base64,AAAA" });
const noterAvant = vrai.noter; vrai.noter = () => { throw new Error("panne simulée"); };
await assert.rejects(changer({ avant: zeta, apres: null }), /panne simulée/);
vrai.noter = noterAvant;
assert.ok(await ligne(zeta.id), "suppression interrompue : le chantier est encore là");
await changer({ avant: zeta, apres: null });
assert.deepEqual([nb("photos WHERE id = 'essaiaaa0079'"), nb("journal WHERE detail LIKE '%Zêta%'")], [0, 1], "refaite : image partie, trace au journal");
const parFiche = { action: "chantier", nouveau: "essaiaaa0088", nom: "[ESSAI] Delta", lieu: "", budgets: {} };
await agirAnalytique({}, coffre, direction, parFiche);
await agirAnalytique({}, coffre, direction, parFiche);
await changer({ avant: await ligne("essaiaaa0088"), apres: null });
await assert.rejects(agirAnalytique({}, coffre, direction, parFiche), refus(409, /a été supprimé.*fermez cette fenêtre/));
assert.deepEqual([await ligne("essaiaaa0077"), await ligne("essaiaaa0088")], [undefined, undefined], "un chantier supprimé ne revient par aucun des deux écrans");
await changer({ apres: { ...gamma, id: "essaiaaa0078" } });
assert.equal((await ligne("essaiaaa0078")).nom, gamma.nom, "le même nom peut être ressaisi volontairement");

/* ---------- la voix ne supprime pas un chantier ---------- */
const ecran = { chantiers: [{ nom: "[ESSAI] Alpha", avancement: 1 }], taches: [], agenda: [] };
const v = verifierAction(ecran, { type: "supprimer_chantier", donnees: { chantier: "alpha" } });
assert.deepEqual([ecran.chantiers.length, v.action.type], [1, "supprimer_chantier"]);
assert.match(v.compte_rendu, /RIEN N'EST SUPPRIMÉ/);
console.log("Protections : tout est conforme.");
base.fermer();
