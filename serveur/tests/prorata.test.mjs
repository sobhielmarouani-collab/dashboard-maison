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
assert.equal(droitsDe({ profil: "conducteur", droits: { prorata: true } }).prorata, false, "jamais d'office au conducteur");
assert.equal(droitsDe({ profil: "chef", droits: { prorata: true } }).prorata, false);
vrai.ecrirePartage("chantiers", JSON.stringify([{ id: "ca", nom: "[ESSAI] Alpha" }, { id: "cb", nom: "[ESSAI] Bêta" }, { id: "fg", nom: "Frais" }]), "test");
for (const c of [{ email: "x", profil: "chef", droits: { prorata: true } }, { email: "x", profil: "conducteur", droits: {} }]) {
  await assert.rejects(lireProrata(coffre, c), refus(403, /non autorisé/));
  await assert.rejects(agir({ action: "ouvrir", mode: "gestionnaire", base: "initial" }, c), refus(403, /non autorisé/));
}
{ // un conducteur autorisé : ses chantiers seulement, en lecture comme en écriture ; sans chantier confirmé, rien
  const cond = (portee) => ({ email: "c@example.com", profil: "conducteur", droits: { prorata: true }, portee });
  const beta = cond({ tous: false, a_confirmer: false, chantiers: ["cb"] });
  assert.deepEqual((await lireProrata(coffre, beta)).chantiers.map((c) => c.id), ["cb"]);
  await assert.rejects(agir({ action: "ouvrir", mode: "gestionnaire", base: "initial" }, beta), refus(403, /chantiers autorisés/));
  await agir({ action: "ouvrir", chantier: "cb", mode: "participant", part: 1000 }, beta);
  assert.ok((await lireProrata(coffre, beta, "cb")).compte && !(await lireProrata(coffre, cond({ tous: false, a_confirmer: false, chantiers: ["ca"] }), "cb")).compte, "le compte d'un autre chantier ne sort pas");
  await agir({ action: "supprimer", chantier: "cb" }, beta);
  assert.deepEqual((await lireProrata(coffre, cond({ tous: true, a_confirmer: true, chantiers: [] }))).chantiers, []);
}
await assert.rejects(lireProrata(coffre, { ...secretaire, droits: {} }), refus(403, /non autorisé/));
assert.equal((await lireProrata(coffre, direction)).droits.ecrire, true, "la direction gère aussi le compte");
await agir({ action: "ouvrir", chantier: "cb", mode: "gestionnaire", base: "initial" }, direction);
await agir({ action: "supprimer", chantier: "cb" }, direction);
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
assert.deepEqual(c.calcul.lignes.map((x) => x.commun + x.seule), [60001, 25000, 20000]);
assert.deepEqual(c.calcul.lignes.map((x) => x.reste), [0, 30000, 24000], "HT partagé, TVA en plus ; SIGNATURE ne s'appelle pas");

/* ---------- appel de fonds ---------- */
await assert.rejects(agir({ action: "appeler", version: c.version - 1, echeance: plus(20) }), refus(409, /changé/, "change"));
await assert.rejects(agir({ action: "appeler", version: c.version, echeance: plus(-1) }), refus(400, /passée/));
const memeCle = { action: "appeler", version: c.version, echeance: plus(20), cle: cle() };
await agir(memeCle);
assert.equal((await agir(memeCle)).deja, true, "le même envoi n'ajoute pas un deuxième appel");
c = await lire();
assert.equal(c.appels.length, 1);
assert.deepEqual([c.calcul.appele, c.calcul.encaisse, c.calcul.a_appeler], [54000, 0, 0]);
assert.deepEqual([c.appels[0].lignes, c.appels[0].montants], [{ [a.id]: 30000, [b.id]: 24000 }, { [a.id]: { ht: 25000, tva: 5000 }, [b.id]: { ht: 20000, tva: 4000 } }]);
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
assert.equal(c.appels[0].restes[a.id], 20000, "règlement partiel");
await assert.rejects(regler(a.id, 10000, { reste: 25000 }), refus(409, /autre poste/, "change"), "le même règlement noté sur deux postes");
await assert.rejects(regler(a.id, 25000), refus(409, /trop-perçu/, "confirmer"));
await regler(a.id, 25000, { confirmer: true });
c = await lire();
assert.deepEqual([c.appels[0].restes[a.id], c.calcul.rendre], [-5000, 5000]);
await assert.rejects(regler(a.id, -6000), refus(409, /dépasse/, "confirmer"));
await regler(a.id, -5000);
await regler(b.id, 24000);
c = await lire();
assert.deepEqual([c.calcul.encaisse, c.calcul.rendre, c.calcul.retard], [54000, 0, 0]);
await assert.rejects(agir({ action: "appel_retirer", id: p1 }), refus(400, /déjà un règlement/));

/* ---------- avenant après appel : régularisation, y compris à rendre ---------- */
const a2 = c.entreprises.find((e) => e.id === a.id);
await agir({ action: "regle", rev: c.regle.rev, base: "avenants", frais: 0, lien: "", date: "" });
await agir({ action: "entreprise_modifier", id: a2.id, rev: a2.rev, nom: a2.nom, lot: a2.lot, marche: a2.marche, avenants: 25000000, taux: a2.taux });
await assert.rejects(agir({ action: "entreprise_modifier", id: a2.id, rev: a2.rev, nom: "Autre", lot: "", marche: 1, avenants: 0, taux: 0 }), refus(409, /autre poste/, "change"), "la saisie d'un collègue n'est pas écrasée");
c = await lire();
assert.equal(c.calcul.lignes.reduce((t, x) => t + x.commun + x.seule, 0), 105001, "ce qui monte chez l'une descend chez les autres");
assert.ok(c.calcul.lignes[2].reste < 0);
for (const { reste, prochain: z } of c.calcul.lignes) assert.ok(z.ttc === reste && z.ht + z.tva === reste && Math.abs(z.tva - z.ht / 5) <= 0.5);
await agir({ action: "appeler", version: c.version, echeance: plus(5) });
c = await lire();
assert.equal(c.appels[1].lignes[b.id], c.appels[1].restes[b.id]);
assert.ok(c.a_traiter.some((x) => /à rendre à \[ESSAI\] Peinture/.test(x.texte)));

/* ---------- retard ---------- */
const plusTard = await lireProrata(coffre, direction, "ca", Date.now() + 10 * 864e5);
assert.equal(plusTard.compte.calcul.retard, c.appels[1].lignes[a.id]);
assert.equal(plusTard.droits.ecrire, true);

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
const d0 = { mode: "gestionnaire", regle: { base: "fixe", frais: 5000 }, entreprises: [{ id: "s", signature: true, taux: 50000 }, { id: "x", taux: 50000 }], depenses: [{ id: "1", montant: 10550, tva: [{ taux: 5500, ht: 10000, tva: 550 }], qui: "toutes" }], appels: [], reglements: [] };
assert.deepEqual([calculer(d0, auj).frais, calculer(d0, auj).lignes[1].commun], [500, 5250]);
assert.deepEqual(calculer(d0, auj).lignes[1].prochain, { ht: 5250, tva: 1050, ttc: 6300 }, "5,5 % payés au fournisseur, 20 % facturés : le HT est couvert");
// un compte déjà appelé en TTC, sans détail, le reste : rien à régulariser, même avec une dépense sans TVA
const ancien = calculer({ ...d0, regle: { base: "fixe", frais: 0 }, depenses: [{ id: "1", montant: 10000, qui: "toutes" }], appels: [{ id: "1", no: 1, echeance: auj, lignes: { s: 5000, x: 5000 } }] }, auj);
assert.deepEqual([ancien.en_ht, ancien.manque, ancien.lignes.map((x) => [x.commun, x.reste])], [false, [], [[5000, 0], [5000, 0]]]);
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
  await assert.rejects(E({ action: "retenue_ajouter", id: x, reste: 33000, montant: 1, date: auj }, { ...secretaire, droits: {} }), refus(403, /non autorisé/));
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
  for (const [tva, motif] of [[undefined, /version ancienne/], [[], /montant HT/], [[null], /taux/], [[t(19600, 100, 20)], /taux/], [[t(20000, 100, 20), t(20000, 100, 20)], /deux fois/], [[t(20000, 100000, 2000)], /à vérifier/], [[t(20000, 10000, -2000)], /à vérifier/], [[t(20000, 100, -20)], /à vérifier/], [[t(20000, 500, 0)], /à vérifier/], [[t(20000, 100, 120)], /à vérifier/], [[t(0, 1000, 10)], /Sans TVA/], [[t(20000, 0, 20)], /HT/], [[t(20000, 100.5, 20)], /HT/], [[t(20000, "100", 20)], /HT/], [[t(20000, 100, null)], /TVA/], [[t(20000, 1000, 200), t(0, -1200, 0)], /Total/]])
    await assert.rejects(V({ ...base, tva }), refus(400, motif), JSON.stringify(tva));
  await assert.rejects(V({ ...base, montant: 5000 }), refus(400, /version ancienne/), "une page restée ouverte n'enregistre pas un TTC sans TVA");
  // une dépense d'avant : son total est gardé, les parts attendent son HT, se signale, et se complète sans changer son total par surprise
  const l = vrai.prorataLire("cf"), avant = JSON.parse(l.donnees), hors = avant.depenses[2];
  delete avant.depenses[0].tva; delete hors.tva;
  await coffre.prorataEcrire("cf", l.nom, JSON.stringify(avant), l.version, secretaire.email);
  k = await lv();
  assert.deepEqual([k.calcul.total, k.calcul.ht, k.calcul.tva], [16174, null, null]);
  assert.ok(k.a_traiter.some((x) => x.texte === "TVA à compléter" && /Facture/.test(x.detail)));
  assert.equal(k.verifications.find((v) => /TVA/.test(v.nom)).ok, false);
  assert.deepEqual([k.calcul.sans_tva, k.calcul.manque, k.calcul.a_appeler, k.a_traiter.filter((x) => /TVA/.test(x.texte)).length], [true, ["Complétez le HT et la TVA de la dépense enregistrée sans détail."], null, 1]);
  await assert.rejects(V({ action: "appeler", version: k.version, echeance: plus(1) }), refus(400, /Complétez le HT/));
  const { id, rev } = k.depenses[0], completer = (x) => V({ ...base, action: "depense_modifier", id, rev, ...x });
  await assert.rejects(completer({ tva: [t(20000, 10000, 2000)] }), refus(409, /172,80 € et devient 120,00 €/, "confirmer"));
  await completer({ tva: [t(20000, 10003, 2002), t(5500, 5000, 275)] });
  k = await lv();
  assert.deepEqual([k.calcul.total, k.calcul.ht, k.calcul.tva], [16174, 13998, 2176]);
  assert.equal(k.verifications.find((v) => /TVA/.test(v.nom)).ok, true, "une dépense hors du compte n'est pas réclamée");
  assert.deepEqual(k.calcul.lignes[1].prochain, { ht: 5599, tva: 1120, ttc: 6719 });
  // appel enregistré avant le calcul en HT : son HT et sa TVA se lisent, rien n'est écrit
  const v = vrai.prorataLire("cf"), vieux = JSON.parse(v.donnees), [s, x] = vieux.entreprises.map((e) => e.id);
  vieux.appels = [{ id: "vieux", no: 1, date: auj, echeance: auj, lignes: { [s]: 9704, [x]: 6470 } }];
  await coffre.prorataEcrire("cf", v.nom, JSON.stringify(vieux), v.version, secretaire.email);
  k = await lv();
  assert.deepEqual([k.calcul.en_ht, k.calcul.a_appeler, k.appels[0].montants[x], k.appels[0].detail], [false, 0, { ht: 5392, tva: 1078, ttc: 6470 }, undefined]);
  await V({ ...base, nature: "Suite", tva: [t(20000, 1000, 200)] });
  k = await lv(); await V({ action: "appeler", version: k.version, echeance: plus(1) });
  k = await lv();
  assert.deepEqual([k.calcul.en_ht, k.appels[1].lignes[x], k.appels[1].detail], [false, 480, undefined], "un compte ne change pas de calcul en route");
}

/* ---------- pourcentage du marché ---------- */
{
  vrai.ecrirePartage("chantiers", JSON.stringify([{ id: "cb", nom: "[ESSAI] Bêta" }, { id: "cg", nom: "[ESSAI] Êta" }]), "test");
  const P = (x) => agir({ chantier: "cg", ...x }), lp = () => lire("cg"), qui = (k, nom) => k.entreprises.findIndex((e) => e.nom === nom);
  await P({ action: "ouvrir", mode: "gestionnaire", base: "pourcentage" });
  let k = await lp();
  assert.match(k.calcul.manque[0], /pourcentage et le nombre/);
  const regle = { action: "regle", base: "pourcentage", frais: 5000, pourcent: 1500, nombre: 3, lien: "", date: "" };
  for (const [x, motif] of [[{ pourcent: 0 }, /à renseigner/], [{ pourcent: undefined }, /pourcentage/], [{ nombre: 0 }, /entre 1 et 24/], [{ nombre: 2.5 }, /entre 1 et 24/], [{ nombre: null }, /entre 1 et 24/]]) await assert.rejects(P({ ...regle, rev: 1, ...x }), refus(400, motif));
  await P({ ...regle, rev: 1 });
  // 100 001,00 € : 1,5 % = 1 500,015 €, soit 500,005 € par appel, arrondi à 500,01 € comme sur la facture
  for (const [nom, marche, avenants] of [["A", 9000100, 1000000], ["B", 5000000, 0]]) await P({ action: "entreprise_ajouter", nom, lot: "", marche, avenants, taux: 0 });
  k = await lp();
  assert.deepEqual([k.calcul.manque, k.regle.frais], [[], 0], "le marché de SIGNATURE n'est pas demandé");
  assert.deepEqual(k.calcul.lignes.map((x) => x.prochain), [{ ht: 0, tva: 0, ttc: 0 }, { ht: 50001, tva: 10000, ttc: 60001 }, { ht: 25000, tva: 5000, ttc: 30000 }]);
  assert.deepEqual([k.calcul.du_ht, k.calcul.a_appeler, k.calcul.lignes[1].reste], [225003, 90001, 180003]);
  await assert.rejects(P({ action: "depense_ajouter", date: auj, nature: "Casse", tva: sans(1000), qui: k.entreprises[1].id }), refus(400, /payée par le compte/));
  await P({ action: "depense_ajouter", date: auj, nature: "Benne", tva: [{ taux: 20000, ht: 300000, tva: 60000 }], qui: "toutes" });
  const appeler = async () => { k = await lp(); await P({ action: "appeler", version: k.version, echeance: plus(30) }); k = await lp(); return k.appels.at(-1); };
  let p = await appeler();
  const A = k.entreprises[1].id, B = k.entreprises[2].id;
  // appel supprimé puis refait : il reste le premier sur trois, seul l'historique garde le numéro interne
  await P({ action: "appel_retirer", id: p.id }); p = await appeler();
  assert.deepEqual([p.no, p.repere], [2, "1 sur 3"]);
  assert.deepEqual(k.historique.slice(0, 3).map((x) => x.action.replace(/\u00a0/g, " ")), ["Appel 1 sur 3 (n° interne 2) enregistré", "Appel 1 sur 3 supprimé", "Appel 1 sur 3 enregistré"]);
  assert.match(k.a_traiter.find((x) => /factures d'appel/.test(x.texte)).detail, /, appel 1 sur 3…$/);
  assert.deepEqual([p.lignes, p.detail], [{ [A]: 60001, [B]: 30000 }, { [A]: { ht: 50001, tva: 10000 }, [B]: { ht: 25000, tva: 5000 } }], "les dépenses ne changent pas l'appel");
  assert.ok(k.a_traiter.some((x) => x.texte === "Appel 2 sur 3 à préparer") && k.a_traiter.some((x) => x.texte === "2 factures d'appel à noter"));
  await assert.rejects(P({ ...regle, rev: 2, base: "initial" }), refus(400, /supprimez-les/));
  // numéro de facture : une seule fois, jamais par-dessus celui d'un collègue
  const noter = (e, numero, avant = "", appel = p.id) => P({ action: "facture_noter", appel, entreprise: e, numero, avant });
  await noter(A, "F-1");
  await assert.rejects(noter(B, "f 1"), refus(409, /autre facture/));
  await assert.rejects(noter(A, "F-2"), refus(409, /changé/, "change"));
  await assert.rejects(noter(B, " "), refus(400, /à renseigner/));
  await assert.rejects(noter(k.entreprises[0].id, "F-3"), refus(400, /Aucune facture/));
  await assert.rejects(P({ action: "appel_retirer", id: p.id }), refus(400, /facture est déjà notée/));
  await noter(A, "", "F-1"); await noter(A, "2026-1-11"); await noter(B, "2026-11-1"); await noter(B, "", "2026-11-1"); await noter(B, "F12"); await assert.rejects(noter(A, "f-12", "2026-1-11"), refus(409, /autre facture/)); await noter(B, "", "F12"); await noter(A, "F-1", "2026-1-11"); await noter(B, "F-2");
  // avenant signé entre deux appels : rattrapé au suivant, en plus ou en moins
  const e = (await lp()).entreprises[2];
  await P({ action: "entreprise_modifier", ...e, avenants: -4000000 });
  p = await appeler();
  assert.deepEqual(p.detail[B], { ht: 2 * 5000 - 25000, tva: -3000 });
  await noter(A, "F-3"); await noter(B, "AV-1");
  p = await appeler();
  assert.deepEqual(p.detail, { [A]: { ht: 50001, tva: 10000 }, [B]: { ht: 5000, tva: 1000 } });
  await noter(A, "F-4");
  assert.ok(k.calcul.lignes.every((x) => x.reste === 0));
  await assert.rejects(P({ action: "appeler", version: (await lp()).version, echeance: plus(1) }), refus(400, /Rien à appeler/));
  k = await lp();
  assert.ok(k.appels.every((x) => JSON.stringify(x.montants) === JSON.stringify(x.detail)));
  assert.deepEqual(k.calcul.lignes.map((x) => x.appele), [0, 180003, 18000]);
  assert.equal(k.verifications.find((v) => /numéro/.test(v.nom)).ok, false);
  await noter(B, "F-5");
  // avenant signé après le dernier appel : un appel de plus, pour sa seule différence
  await P({ action: "entreprise_modifier", ...(await lp()).entreprises[2], avenants: -3000000 });
  p = await appeler();
  assert.deepEqual([p.no, p.repere, p.detail], [5, "4", { [B]: { ht: 15000, tva: 3000 } }]);
  await noter(B, "F-6");
  await P({ action: "depense_modifier", ...k.depenses[0], lien: "https://drive.google.com/file/d/fictif-benne-0000000000/view" });
  for (let i = 0; i < 9; i++) { k = await lp(); const q = k.appels.find((y) => y.restes[A] || y.restes[B]); if (!q) break; const x = q.restes[A] ? A : B; await P({ action: "reglement", appel: q.id, entreprise: x, montant: q.restes[x], reste: q.restes[x], date: auj }); }
  await P({ action: "cloturer", version: k.version });
  assert.equal(qui(k, "SIGNATURE"), 0);
}

/* nombre d'appels changé en route, marché annulé, avenants après un changement */
{
  vrai.ecrirePartage("chantiers", JSON.stringify([{ id: "cb", nom: "[ESSAI] Bêta" }, ...Array.from({ length: 8 }, (_, i) => ({ id: "n" + i, nom: "[ESSAI] N" + i }))]), "test");
  let no = 0;
  const compte = async (nombre, marche) => {
    const chantier = "n" + no++, F = (x) => agir({ chantier, ...x }), l = () => lire(chantier), regler = async (n) => F({ action: "regle", base: "pourcentage", frais: 0, pourcent: 1500, nombre: n, lien: "", date: "", rev: (await l()).regle.rev });
    await F({ action: "ouvrir", mode: "gestionnaire", base: "pourcentage" });
    await regler(nombre);
    await F({ action: "entreprise_ajouter", nom: "a", lot: "", marche, avenants: 0, taux: 0 });
    return { regler, avenants: async (avenants) => F({ action: "entreprise_modifier", ...(await l()).entreprises[1], avenants }), reste: async () => (await l()).calcul.lignes[1].reste, manque: async () => (await l()).calcul.manque,
      supprimer: async () => F({ action: "appel_retirer", id: (await l()).appels.at(-1).id }),
      appeler: async (n) => { const r = []; for (let i = 0; i < n; i++) { await F({ action: "appeler", version: (await l()).version, echeance: plus(1) }); r.push(Object.values((await l()).appels.at(-1).detail)[0]?.ht || 0); } return r; } };
  };
  let x = await compte(3, 10000000);
  assert.deepEqual(await x.appeler(2), [50000, 50000]);
  await x.regler(6);
  assert.deepEqual([await x.appeler(4), await x.reste()], [[12500, 12500, 12500, 12500], 0], "aucun avoir quand on ajoute des appels");
  x = await compte(3, 10000000);
  await x.appeler(2); await x.regler(6); await x.avenants(6000000);
  assert.deepEqual([await x.appeler(4), await x.reste()], [[80000, 20000, 20000, 20000], 0], "après un changement aussi, l'avenant se rattrape en une fois");
  x = await compte(3, 10000000);
  await x.appeler(2); await x.regler(6); await x.avenants(-10000000);
  assert.deepEqual([await x.appeler(1), await x.reste()], [[-100000], 0], "marché annulé : un seul avoir");
  await assert.rejects(x.avenants(-10000001), refus(400, /dépassent le marché/));
  x = await compte(4, 10000000);
  await x.appeler(2); await x.regler(2);
  assert.deepEqual([await x.appeler(1), await x.reste()], [[75000], 0], "moins d'appels que déjà faits : un dernier pour le solde");
  x = await compte(3, 10000100);
  await x.appeler(3);
  for (const n of [4, 2, 12, 3]) { await x.regler(n); assert.equal(await x.reste(), 0, "tout appelé : changer le nombre ne crée aucun centime"); }
  x = await compte(3, 10000000);
  await x.appeler(2); await x.regler(6); await x.supprimer();
  assert.deepEqual([await x.appeler(5), await x.reste()], [[20000, 20000, 20000, 20000, 20000], 0], "un appel supprimé après le changement se répartit aussi");
  x = await compte(3, 10000000);
  await x.appeler(1); await x.regler(5); await x.appeler(1); await x.regler(3);
  assert.deepEqual([await x.appeler(1), await x.reste()], [[75000], 0], "deux changements de suite");
  x = await compte(3, 0);
  assert.match((await x.manque())[0], /à renseigner : a/, "jamais appelée : un marché vide reste un oubli");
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
