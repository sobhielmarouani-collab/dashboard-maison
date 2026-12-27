// Compte prorata : calcul, droits, appels, règlements, clôture, envois répétés et postes simultanés. Aucun réseau, données fictives.
// Depuis la racine : node --import ./serveur/tests/enregistrer.mjs serveur/tests/prorata.test.mjs
import assert from "node:assert/strict";
import { baseMemoire } from "./base-memoire.mjs";
import { Coffre } from "../src/coffre.js";
import { droitsDe } from "../src/comptes.js";
import { agirProrata, calculer, lireProrata, repartir, restes } from "../src/prorata.js";

const base = baseMemoire(), vrai = new Coffre(base.ctx, {});
const coffre = new Proxy(vrai, { get: (o, k) => (typeof o[k] === "function" ? async (...a) => o[k](...a) : o[k]) });
const secretaire = { email: "secretaire@example.com", profil: "secretaire", droits: { prorata: true } };
const direction = { email: "direction@example.com", profil: "direction", droits: { prorata: true } };
const refus = (statut, motif, code) => (e) => { assert.equal(e.statut, statut, e.message); assert.match(e.message, motif); if (code) assert.equal(e.code, code); return true; };
let n = 0;
const cle = () => String(++n).padStart(12, "0");
const agir = (corps, compte = secretaire) => agirProrata(coffre, compte, { cle: cle(), chantier: "ca", ...corps });
const lire = async (ch = "ca", compte = secretaire) => (await lireProrata(coffre, compte, ch)).compte;
const auj = new Intl.DateTimeFormat("fr-CA", { timeZone: "Europe/Paris" }).format(new Date());
const plus = (j) => new Date(Date.parse(auj) + j * 864e5).toISOString().slice(0, 10);

/* ---------- partage au centime ---------- */
assert.deepEqual(repartir(100, [1, 1, 1]), [34, 33, 33], "l'écart d'arrondi reste au gestionnaire");
assert.deepEqual(repartir(-100, [1, 1, 1]), [-34, -33, -33]);
for (let i = 0; i < 3000; i++) {
  const poids = Array.from({ length: 2 + (i % 12) }, () => 1 + Math.floor(Math.random() * 1e11)), total = Math.floor(Math.random() * 1e11) - 2e10;
  assert.equal(repartir(total, poids).reduce((a, x) => a + x, 0), total, "la somme des parts est toujours le total");
}

/* ---------- droits ---------- */
assert.equal(droitsDe({ profil: "secretaire" }).prorata, false, "fermé tant que la direction ne l'accorde pas");
assert.equal(droitsDe({ profil: "conducteur", droits: { prorata: true } }).prorata, false);
assert.equal(droitsDe({ profil: "chef", droits: { prorata: true } }).prorata, false);
vrai.ecrirePartage("chantiers", JSON.stringify([{ id: "ca", nom: "[ESSAI] Alpha" }, { id: "cb", nom: "[ESSAI] Bêta" }, { id: "fg", nom: "Frais" }]), "test");
for (const profil of ["conducteur", "chef"]) {
  await assert.rejects(lireProrata(coffre, { email: "x", profil, droits: { prorata: true } }), refus(403, /non autorisé/));
  await assert.rejects(agir({ action: "ouvrir", mode: "gestionnaire", base: "initial" }, { email: "x", profil, droits: { prorata: true } }), refus(403, /non autorisé/));
}
await assert.rejects(lireProrata(coffre, { ...secretaire, droits: {} }), refus(403, /non autorisé/));
await assert.rejects(agir({ action: "ouvrir", mode: "gestionnaire", base: "initial" }, direction), refus(403, /non autorisé/), "la Direction lit seulement");
await assert.rejects(agirProrata(coffre, secretaire, { action: "ouvrir", chantier: "ca", mode: "gestionnaire", base: "initial" }), refus(400, /version ancienne/));

/* ---------- ouverture ---------- */
await assert.rejects(agir({ action: "ouvrir", chantier: "inconnu", mode: "gestionnaire", base: "initial" }), refus(404, /inconnu/));
await assert.rejects(agir({ action: "ouvrir", mode: "gestionnaire" }), refus(400, /règle de calcul/), "aucune règle par défaut");
await agir({ action: "ouvrir", mode: "gestionnaire", base: "initial" });
await assert.rejects(agir({ action: "ouvrir", mode: "participant", part: 1000 }), refus(409, /déjà un compte/));
let c = await lire();
assert.deepEqual(c.entreprises.map((e) => [e.nom, e.signature]), [["SIGNATURE", true]]);
assert.equal(c.calcul.a_appeler, null, "aucune part inventée tant que les marchés manquent");
const sig = c.entreprises[0];
await agir({ action: "entreprise_modifier", id: sig.id, rev: sig.rev, lot: "Gros œuvre", marche: 60000000, avenants: 0, taux: 60000 });
const ent = async (nom, marche, taux) => { await agir({ action: "entreprise_ajouter", nom, lot: "Lot", marche, avenants: 0, taux }); return (await lire()).entreprises.find((e) => e.nom === nom); };
const a = await ent("[ESSAI] Plomberie", 25000000, 25000), b = await ent("[ESSAI] Peinture", 15000000, 15000);
await assert.rejects(ent("[essai] PEINTURE", 1, 1), refus(409, /déjà dans le compte/));

/* ---------- dépenses ---------- */
const sans = (ht) => [{ taux: 0, ht, tva: 0 }]; // facture sans TVA : le TTC est le HT
const dep = ({ montant = 100001, ...x }) => agir({ action: "depense_ajouter", date: plus(-10), nature: "Benne", tva: sans(montant), qui: "toutes", fournisseur: "Fournisseur fictif", numero: "", lien: "", ...x });
await dep({ numero: "F-1" });
await assert.rejects(dep({ numero: "f 1" }), refus(409, /déjà dans le compte/, "confirmer"));
await dep({ nature: "Casse", montant: 5000, qui: b.id, numero: "F-1", confirmer: true });
await dep({ nature: "Erreur", montant: 777, qui: "hors" });
for (const x of [{ montant: 1.5 }, { montant: "12" }, { montant: 0 }, { date: "2026-02-30" }, { nature: " " }, { lien: "https://exemple.fr/a" }]) await assert.rejects(dep(x), refus(400, /./));
await assert.rejects(dep({ qui: "inconnue" }), refus(404, /introuvable/));
c = await lire();
assert.equal(c.calcul.total, 105001);
assert.equal(c.calcul.lignes.reduce((t, x) => t + x.commun + x.seule, 0), 105001);
assert.deepEqual(c.calcul.lignes.map((x) => x.reste), [60001, 25000, 20000]);

/* ---------- appel de fonds ---------- */
await assert.rejects(agir({ action: "appeler", version: c.version - 1, echeance: plus(20) }), refus(409, /changé/, "change"));
await assert.rejects(agir({ action: "appeler", version: c.version, echeance: plus(-1) }), refus(400, /passée/));
const memeCle = { action: "appeler", version: c.version, echeance: plus(20), cle: cle() };
await agir(memeCle);
assert.equal((await agir(memeCle)).deja, true, "le même envoi n'ajoute pas un deuxième appel");
c = await lire();
assert.equal(c.appels.length, 1);
assert.deepEqual([c.calcul.appele, c.calcul.encaisse, c.calcul.a_appeler], [45000, 0, 0]);
await assert.rejects(agir({ action: "appeler", version: c.version, echeance: plus(20) }), refus(400, /Rien à appeler/));
await assert.rejects(agir({ action: "entreprise_retirer", id: a.id, rev: a.rev }), refus(400, /reste dans le compte/));

/* ---------- règlements ---------- */
const p1 = c.appels[0].id;
const du = async (appel, e) => (await lire()).appels.find((p) => p.id === appel)?.restes[e];
const regler = async (entreprise, montant, plusieurs = {}) => agir({ action: "reglement", appel: p1, entreprise, montant, date: auj, reste: await du(plusieurs.appel || p1, entreprise), ...plusieurs });
await assert.rejects(regler(sig.id, 100), refus(400, /rien à régler/));
await assert.rejects(regler(a.id, 100, { date: plus(2) }), refus(400, /futur/));
await regler(a.id, 10000);
c = await lire();
assert.equal(c.appels[0].restes[a.id], 15000, "règlement partiel");
await assert.rejects(regler(a.id, 10000, { reste: 25000 }), refus(409, /autre poste/, "change"), "le même règlement noté sur deux postes");
await assert.rejects(regler(a.id, 20000), refus(409, /trop-perçu/, "confirmer"));
await regler(a.id, 20000, { confirmer: true });
c = await lire();
assert.deepEqual([c.appels[0].restes[a.id], c.calcul.rendre], [-5000, 5000]);
await assert.rejects(regler(a.id, -6000), refus(409, /dépasse/, "confirmer"));
await regler(a.id, -5000);
await regler(b.id, 20000);
c = await lire();
assert.deepEqual([c.calcul.encaisse, c.calcul.rendre, c.calcul.retard], [45000, 0, 0]);
await assert.rejects(agir({ action: "appel_retirer", id: p1 }), refus(400, /déjà un règlement/));

/* ---------- avenant après appel : régularisation, y compris à rendre ---------- */
const a2 = c.entreprises.find((e) => e.id === a.id);
await agir({ action: "regle", rev: c.regle.rev, base: "avenants", frais: 0, lien: "", date: "" });
await agir({ action: "entreprise_modifier", id: a2.id, rev: a2.rev, nom: a2.nom, lot: a2.lot, marche: a2.marche, avenants: 25000000, taux: a2.taux });
await assert.rejects(agir({ action: "entreprise_modifier", id: a2.id, rev: a2.rev, nom: "Autre", lot: "", marche: 1, avenants: 0, taux: 0 }), refus(409, /autre poste/, "change"), "la saisie d'un collègue n'est pas écrasée");
c = await lire();
assert.equal(c.calcul.lignes.reduce((t, x) => t + x.reste, 0), 0, "ce qui monte chez l'une descend chez les autres");
assert.ok(c.calcul.lignes[2].reste < 0);
await agir({ action: "appeler", version: c.version, echeance: plus(5) });
c = await lire();
assert.equal(c.appels[1].lignes[b.id], c.appels[1].restes[b.id]);
assert.ok(c.a_traiter.some((x) => /à rendre à \[ESSAI\] Peinture/.test(x.texte)));

/* ---------- retard ---------- */
const plusTard = await lireProrata(coffre, direction, "ca", Date.now() + 10 * 864e5);
assert.equal(plusTard.compte.calcul.retard, c.appels[1].lignes[a.id]);
assert.equal(plusTard.droits.ecrire, false);

/* ---------- clôture ---------- */
await assert.rejects(agir({ action: "cloturer", version: c.version }), refus(400, /Clôture impossible/));
for (const x of c.depenses.filter((d) => d.qui !== "hors")) await agir({ action: "depense_modifier", ...x, lien: `https://drive.google.com/file/d/fictif-${x.id}-0000000000/view` });
for (const e of [a.id, b.id]) await regler(e, c.appels[1].restes[e], { appel: c.appels[1].id });
c = await lire();
assert.deepEqual(c.verifications.map((v) => v.ok), [true, true, true, true, true, true]);
await agir({ action: "cloturer", version: c.version });
await assert.rejects(dep({}), refus(409, /clôturé/));
assert.deepEqual((await lire()).a_traiter, []);
await assert.rejects(agir({ action: "rouvrir", motif: "" }), refus(400, /Motif/));
await agir({ action: "rouvrir", motif: "Facture oubliée" });
assert.equal((await lire()).cloture, null);
assert.ok((await lire()).historique.some((h) => h.action === "Compte rouvert" && h.detail === "Facture oubliée"));
// l'historique montre le nom de la personne, sinon le début de son adresse, jamais l'adresse entière
assert.ok((await lire()).historique.every((h) => h.qui === "secretaire"));
vrai.ecrireCompte(secretaire.email, "[ESSAI] Camille", "secretaire", true, "{}");
assert.ok((await lire("ca", direction)).historique.every((h) => h.qui === "[ESSAI] Camille"));

/* ---------- postes simultanés ---------- */
const avant = (await lire()).depenses.length;
await Promise.all(Array.from({ length: 5 }, (_, i) => dep({ nature: `Simultanée ${i}` })));
assert.equal((await lire()).depenses.length, avant + 5, "cinq ajouts simultanés : aucun perdu");

/* ---------- frais de gestion et taux fixes ---------- */
const d0 = { mode: "gestionnaire", regle: { base: "fixe", frais: 5000 }, entreprises: [{ id: "s", signature: true, taux: 50000 }, { id: "x", taux: 50000 }], depenses: [{ id: "1", montant: 10000, qui: "toutes" }], appels: [], reglements: [] };
assert.deepEqual([calculer(d0, auj).frais, calculer(d0, auj).lignes[1].commun], [500, 5250]);
d0.entreprises[1].taux = 40000;
assert.match(calculer(d0, auj).manque[0], /90 % au lieu de 100 %/);

/* ---------- compensation : jamais en retard et à rendre à la fois ---------- */
const lignes = (x) => ({ lignes: { s: 0, ...x } });
const d1 = { ...d0, entreprises: [{ id: "s", signature: true, taux: 40000 }, { id: "x", taux: 40000 }, { id: "y", taux: 20000 }], depenses: [], appels: [{ id: "1", no: 1, echeance: "2026-01-01", ...lignes({ x: 400, y: 200 }) }, { id: "2", no: 2, echeance: "2026-02-01", ...lignes({ x: -400, y: -200 }) }] };
assert.deepEqual([calculer(d1, auj).retard, calculer(d1, auj).rendre], [0, 0], "dépense annulée après l'appel : personne ne doit rien");
const d2 = { ...d1, appels: [d1.appels[0], { ...d1.appels[1], ...lignes({ x: 200 }) }], reglements: [{ appel: "1", entreprise: "x", montant: 600 }] };
assert.deepEqual(restes(d2), { 1: { s: 0, x: 0, y: 200 }, 2: { s: 0, x: 0 } }, "le trop-perçu couvre l'appel suivant");
const d3 = { ...d1, reglements: [{ appel: "1", entreprise: "x", montant: 100 }] };
assert.deepEqual([calculer(d3, auj).retard, calculer(d3, auj).rendre], [0, 100]);

/* ---------- retenue au DGD : solde l'entreprise, clôture possible, versement noté même après ---------- */
const d4 = { ...d2, reglements: [], retenues: [{ id: "r", entreprise: "x", montant: 500, verse: "" }] };
assert.deepEqual([restes(d4)[1].x, restes(d4)[2].x], [0, 100], "du plus ancien appel au plus récent");
assert.deepEqual([calculer(d4, auj).encaisse, calculer(d4, auj).attendu], [0, 500], "retenu n'est pas encaissé");
const d5 = { ...d4, appels: [d2.appels[0], { ...d2.appels[1], ...lignes({ x: -50 }) }], retenues: [{ ...d4.retenues[0], montant: 400 }] };
assert.deepEqual([calculer(d5, auj).rendre, calculer(d5, auj).lignes[1].solde], [50, -50], "une régularisation après la retenue est à rendre");
vrai.ecrirePartage("chantiers", JSON.stringify([{ id: "ce", nom: "[ESSAI] Epsilon" }]), "test");
{
  const E = (x, qui) => agir({ chantier: "ce", ...x }, qui), le = () => lire("ce");
  await E({ action: "ouvrir", mode: "gestionnaire", base: "fixe" });
  let q = await le();
  await E({ action: "entreprise_modifier", id: q.entreprises[0].id, rev: 1, lot: "", marche: 0, avenants: 0, taux: 60000 });
  await E({ action: "entreprise_ajouter", nom: "X", lot: "", marche: 0, avenants: 0, taux: 40000 });
  await E({ action: "depense_ajouter", date: auj, nature: "Benne", tva: [{ taux: 20000, ht: 100000, tva: 20000 }], qui: "toutes", lien: "https://drive.google.com/file/d/fictif-benne-0000000000/view" });
  q = await le(); await E({ action: "appeler", version: q.version, echeance: plus(3) });
  q = await le();
  const x = q.entreprises[1].id, noter = (m, plus = {}) => E({ action: "retenue_ajouter", id: x, reste: 33000, montant: m, date: auj, ...plus });
  await E({ action: "reglement", appel: q.appels[0].id, entreprise: x, montant: 15000, date: auj, reste: 48000 });
  await assert.rejects(noter(33000, { reste: 48000 }), refus(409, /autre poste/, "change"));
  await assert.rejects(noter(33001), refus(400, /dépasse/));
  await assert.rejects(noter(-1), refus(400, /montant/));
  await assert.rejects(noter(33000, { date: plus(1) }), refus(400, /futur/));
  await assert.rejects(noter(33000, { id: q.entreprises[0].id, reste: 0 }), refus(400, /rien à retenir/));
  await assert.rejects(E({ action: "retenue_ajouter", id: x, reste: 33000, montant: 1, date: auj }, direction), refus(403, /non autorisé/));
  q = await le(); await assert.rejects(E({ action: "cloturer", version: q.version }), refus(400, /retenue au DGD/));
  await noter(33000);
  q = await le();
  assert.deepEqual([q.appels[0].restes[x], q.appels[0].retenu[x], q.calcul.encaisse, q.calcul.attendu], [0, 33000, 15000, 33000]);
  await E({ action: "cloturer", version: q.version });
  q = await le();
  const r = q.retenues[0], versee = (verse, rev) => E({ action: "retenue_versee", id: r.id, rev, verse });
  assert.match(q.a_traiter[0].texte, /à recevoir du maître d'ouvrage/, "suivie après la clôture");
  await assert.rejects(E({ action: "retenue_retirer", id: r.id, rev: 1 }), refus(409, /clôturé/));
  await assert.rejects(versee(plus(1), 1), refus(400, /futur/));
  await assert.rejects(versee(plus(-1), 1), refus(400, /précéder/));
  await versee(auj, 1);
  await assert.rejects(versee("", 1), refus(409, /autre poste/, "change"));
  q = await le();
  assert.deepEqual([q.calcul.encaisse, q.calcul.attendu, q.a_traiter.length, !!q.cloture], [48000, 0, 0, true]);
  await versee("", 2);
  assert.equal((await le()).calcul.attendu, 33000, "un versement noté par erreur s'annule");
  assert.ok(!JSON.stringify(await lireProrata(coffre, direction, "ce")).includes(secretaire.email), "aucune adresse entière envoyée à la page");
  await E({ action: "rouvrir", motif: "Essai" });
  q = await le(); assert.equal(q.retenues.length, 1);
  await E({ action: "retenue_retirer", id: r.id, rev: 3 });
  assert.equal((await le()).calcul.lignes[1].solde, 33000);
}

/* ---------- tout annulé après un appel : le compte se clôture, un numéro d'appel ne ressert jamais ---------- */
vrai.ecrirePartage("chantiers", JSON.stringify([{ id: "cb", nom: "[ESSAI] Bêta" }, { id: "cd", nom: "[ESSAI] Delta" }]), "test");
const D = (x) => agir({ chantier: "cd", ...x }), ld = () => lire("cd");
await D({ action: "ouvrir", mode: "gestionnaire", base: "fixe" });
let z = await ld();
await D({ action: "entreprise_modifier", id: z.entreprises[0].id, rev: 1, lot: "", marche: 0, avenants: 0, taux: 50000 });
await D({ action: "entreprise_ajouter", nom: "X", lot: "", marche: 0, avenants: 0, taux: 50000 });
await D({ action: "depense_ajouter", date: auj, nature: "Erreur", tva: sans(1000), qui: "toutes" });
for (const no of [1, 2]) { z = await ld(); await D({ action: "appeler", version: z.version, echeance: plus(3) }); z = await ld(); assert.equal(z.appels[0].no, no); if (no === 1) await D({ action: "appel_retirer", id: z.appels[0].id }); }
await D({ action: "depense_retirer", id: z.depenses[0].id, rev: 1 });
z = await ld();
await D({ action: "appeler", version: z.version, echeance: plus(3) });
z = await ld();
await D({ action: "cloturer", version: z.version });

/* ---------- HT et TVA des dépenses ---------- */
{
  vrai.ecrirePartage("chantiers", JSON.stringify([{ id: "cb", nom: "[ESSAI] Bêta" }, { id: "cf", nom: "[ESSAI] Zêta" }]), "test");
  const V = (x) => agir({ chantier: "cf", ...x }), lv = () => lire("cf");
  await V({ action: "ouvrir", mode: "gestionnaire", base: "fixe" });
  let k = await lv();
  await V({ action: "entreprise_modifier", id: k.entreprises[0].id, rev: 1, lot: "", marche: 0, avenants: 0, taux: 60000 });
  await V({ action: "entreprise_ajouter", nom: "X", lot: "", marche: 0, avenants: 0, taux: 40000 });
  const base = { action: "depense_ajouter", date: auj, nature: "Facture", qui: "toutes" }, t = (taux, ht, tva) => ({ taux, ht, tva });
  // plusieurs taux ; la TVA de la facture est gardée même arrondie autrement ; un avoir est en moins
  await V({ ...base, montant: 999, tva: [t(20000, 10003, 2002), t(5500, 5000, 275)] });
  await V({ ...base, nature: "Avoir", tva: [t(10000, -1005, -101)] });
  await V({ ...base, nature: "Hors", qui: "hors", tva: [t(20000, 100, 20)] });
  k = await lv();
  assert.deepEqual(k.depenses.map((x) => x.montant), [17280, -1106, 120], "le TTC vient du détail, jamais de la page");
  assert.deepEqual([k.calcul.ht, k.calcul.tva, k.calcul.total], [13998, 2176, 16174]);
  assert.ok(k.historique.some((h) => /172,80 € TTC \(100,03 € HT, TVA 20 % 20,02 € ; 50,00 € HT, TVA 5,5 % 2,75 €\)/.test(h.detail)));
  for (const [tva, motif] of [[undefined, /version ancienne/], [[], /montant HT/], [[null], /taux/], [[t(19600, 100, 20)], /taux/], [[t(20000, 100, 20), t(20000, 100, 20)], /deux fois/], [[t(20000, 100000, 2000)], /à vérifier/], [[t(20000, 10000, -2000)], /à vérifier/], [[t(0, 1000, 10)], /Sans TVA/], [[t(20000, 0, 20)], /HT/], [[t(20000, 100.5, 20)], /HT/], [[t(20000, "100", 20)], /HT/], [[t(20000, 100, null)], /TVA/], [[t(20000, 1000, 200), t(0, -1200, 0)], /Total/]])
    await assert.rejects(V({ ...base, tva }), refus(400, motif), JSON.stringify(tva));
  await assert.rejects(V({ ...base, montant: 5000 }), refus(400, /version ancienne/), "une page restée ouverte n'enregistre pas un TTC sans TVA");
  // une dépense d'avant : elle compte toujours en TTC, se signale, et se complète sans changer son total par surprise
  const l = vrai.prorataLire("cf"), avant = JSON.parse(l.donnees), hors = avant.depenses[2];
  delete avant.depenses[0].tva; delete hors.tva;
  await coffre.prorataEcrire("cf", l.nom, JSON.stringify(avant), l.version, secretaire.email);
  k = await lv();
  assert.deepEqual([k.calcul.total, k.calcul.ht, k.calcul.tva], [16174, null, null]);
  assert.ok(k.a_traiter.some((x) => x.texte === "TVA à compléter" && /Facture/.test(x.detail)));
  assert.equal(k.verifications.find((v) => /TVA/.test(v.nom)).ok, false);
  const { id, rev } = k.depenses[0], completer = (x) => V({ ...base, action: "depense_modifier", id, rev, ...x });
  await assert.rejects(completer({ tva: [t(20000, 10000, 2000)] }), refus(409, /172,80 € et devient 120,00 €/, "confirmer"));
  await completer({ tva: [t(20000, 10003, 2002), t(5500, 5000, 275)] });
  k = await lv();
  assert.deepEqual([k.calcul.total, k.calcul.ht, k.calcul.tva], [16174, 13998, 2176]);
  assert.equal(k.verifications.find((v) => /TVA/.test(v.nom)).ok, true, "une dépense hors du compte n'est pas réclamée");
}

/* ---------- SIGNATURE participante ---------- */
await agir({ action: "ouvrir", chantier: "cb", mode: "participant", part: 1500 });
const recu = { chantier: "cb", libelle: "Appel 1", date: plus(-40), echeance: plus(-10), montant: 90000, conforme: false, paye: "", lien: "" };
await agir({ action: "recu_ajouter", ...recu });
await assert.rejects(agir({ action: "appeler", chantier: "cb", version: 1, echeance: plus(3) }), refus(400, /inconnue/));
let pb = await lire("cb");
assert.equal(pb.a_traiter.length, 2);
assert.equal((await lireProrata(coffre, secretaire)).chantiers.find((x) => x.id === "cb").compte.retard, 90000);
await assert.rejects(agir({ action: "cloturer", chantier: "cb", version: pb.version }), refus(400, /à contrôler/));
await assert.rejects(agir({ action: "recu_modifier", ...recu, id: pb.recus[0].id, rev: 1, conforme: true, paye: plus(3) }), refus(400, /futur/));
await agir({ action: "recu_modifier", ...recu, id: pb.recus[0].id, rev: 1, conforme: true, paye: auj });
pb = await lire("cb");
await agir({ action: "cloturer", chantier: "cb", version: pb.version });

/* ---------- chantier supprimé, compte vide supprimable ---------- */
vrai.ecrirePartage("chantiers", JSON.stringify([{ id: "cc", nom: "[ESSAI] Gamma" }]), "test");
const tout = await lireProrata(coffre, secretaire, "ca");
assert.equal(tout.chantiers.find((x) => x.id === "ca").supprime, true, "le compte d'un chantier supprimé reste visible");
assert.ok(tout.compte);
await agir({ action: "ouvrir", chantier: "cc", mode: "participant", part: 0 });
await assert.rejects(agir({ action: "cloturer", chantier: "cc", version: 1 }), refus(400, /Aucun appel/));
await agir({ action: "supprimer", chantier: "cc" });
assert.equal(await lire("cc"), null);
await assert.rejects(agir({ action: "supprimer" }), refus(400, /déjà des lignes/));
console.log("compte prorata : tout est bon");
