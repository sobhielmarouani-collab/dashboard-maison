// Modules de chantier hors de l'essai : porte fermée sans réglage, puis vrais chantiers, équipes et lots tenus dans SIGMA. Noms fictifs.
import assert from "node:assert/strict";
import worker, { Coffre } from "../src/index.js";
import { baseMemoire } from "./base-memoire.mjs";

const origine = "https://pages.example.com", serveur = "https://serveur.example.com";
const env = { MODULES_CHANTIER: "1", ORIGINES_AUTORISEES: origine, ADRESSES_AUTORISEES: "direction@example.com" };
const m = baseMemoire();
m.ctx.storage.transactionSync = fn => {
  m.sql.exec("BEGIN");
  try { const r = fn(); m.sql.exec("COMMIT"); return r; }
  catch (e) { m.sql.exec("ROLLBACK"); throw e; }
};
const tables = () => m.sql.exec("SELECT name FROM sqlite_master WHERE name = 'lot_b_documents'").toArray().length;
new Coffre(m.ctx, {});
assert.equal(tables(), 0, "module fermé : aucune table créée");
const coffre = new Coffre(m.ctx, env);
env.COFFRE = { idFromName: nom => { assert.equal(nom, "principal"); return nom; }, get: () => coffre };

const [nord, sud, est] = ["chantiernord1", "chantiersud01", "chantierest01"];
const ligne = (id, nom, statut = "en_cours") => ({ id, nom, lieu: "", avancement: 10, statut, dossier: "", photo: 0 });
const chantiers = lignes => coffre.ecrirePartage("chantiers", JSON.stringify(lignes), "direction@example.com");
const liste = [ligne(nord, "Immeuble Nord"), ligne(sud, "Halle Sud"), ligne(est, "Quai Est", "termine")];
chantiers(liste);
coffre.ecrirePartage("planning", JSON.stringify([
  { id: "planning0001", chantier: "immeuble nord", lot: "Fondations", debut: "2026-12-01", fin: "2026-12-10" },
  { id: "planning0002", chantier: "Immeuble Nord", lot: "Fondations", debut: "2026-12-11", fin: "2026-12-12" },
  { id: "planning0003", chantier: "Halle Sud", lot: "Dallage", debut: "2026-12-01", fin: "2026-12-10" },
]), "direction@example.com");
const roles = {
  direction: ["direction", {}], chef: ["chef", { _chantiers: [nord, est] }], autre: ["chef", { _chantiers: [sud] }],
  conducteur: ["conducteur", { _tous_chantiers: false, _chantiers_an: [nord, est] }], tous: ["conducteur", { _tous_chantiers: true, _chantiers_an: [] }],
  aconfirmer: ["conducteur", {}], sec: ["secretaire", {}],
};
const jetons = {};
for (const [k, [profil, droits]] of Object.entries(roles)) {
  coffre.ecrireCompte(k + "@example.com", "Personne " + k, profil, 1, JSON.stringify(droits));
  jetons[k] = crypto.randomUUID();
  coffre.creerSession(Buffer.from(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(jetons[k]))).toString("hex"), k + "@example.com", Date.now() + 60_000);
}
async function appel(role, chemin, corps, statut = 200, environnement = env) {
  const r = await worker.fetch(new Request(serveur + chemin, { method: corps ? "POST" : "GET",
    headers: { Origin: origine, ...(role ? { Authorization: "Bearer " + jetons[role] } : {}) }, body: corps && JSON.stringify(corps) }), environnement);
  const json = await r.json();
  assert.equal(r.status, statut, role + " " + chemin + " " + JSON.stringify(json).slice(0, 300));
  return json;
}
const refus = async (...a) => { const avant = m.ecritures(); const r = await appel(...a); assert.equal(m.ecritures(), avant, "refus sans écriture"); return r; };
const eq = "/equipes-lot-b", pt = "/pointages-lot-b", rp = "/rapports-lot-b", sg = "/signalements-lot-b", av = "/avancement-lot-c";

// --- porte
for (const reglage of [undefined, "", "0", "oui", 1, true]) {
  const ferme = { ...env, MODULES_CHANTIER: reglage };
  assert.equal((await appel(null, "/config", undefined, 200, ferme)).lot_b, false);
  for (const chemin of [eq, pt, rp, sg, av]) await refus("direction", chemin, undefined, 404, ferme);
}
await refus("direction", eq, undefined, 404, { ...env, MODE_TEST: "1", BASE_ESSAI: "recette-a4" });
const config = await appel(null, "/config");
assert.deepEqual([config.lot_b, config.test], [true, false]);
assert.ok(!/recette/i.test((await appel("direction", "/briefing")).erreur ?? ""), "ouvrir les modules ne coupe pas l'IA");

// --- équipes et lots : droits
const vus = async role => (await appel(role, eq)).chantiers.map(c => c.id);
assert.deepEqual(await vus("direction"), [nord, sud], "un chantier terminé ne se prépare plus");
assert.deepEqual(await vus("conducteur"), [nord]);
assert.deepEqual(await vus("tous"), [nord, sud]);
assert.deepEqual(await vus("aconfirmer"), []);
for (const role of ["chef", "sec"]) await refus(role, eq, undefined, 403);
const fiche = async (role, id) => (await appel(role, eq)).chantiers.find(c => c.id === id);
assert.deepEqual(await fiche("conducteur", nord), { id: nord, nom: "Immeuble Nord", equipe: [], lots: [], version: 0, planning: ["Fondations"] });

// sans équipe, pas de pointage vide
const jour = { chantier: nord, date: "2026-12-14" };
await refus("chef", pt, { ...jour, action: "transmettre", version: 0, equipe: [], lignes: [] }, 409);
const regler = { chantier: nord, version: 0, equipe: [" Alix  Fictif ", "Bao Fictif", ""], lots: [{ nom: "Gros œuvre" }, { nom: "Fondations" }] };
for (const [corps, statut] of [
  [{ ...regler, chantier: sud }, 403], [{ ...regler, chantier: est }, 403], [{ ...regler, equipe: "x" }, 400], [{ ...regler, equipe: ["Alix", "ALIX"] }, 400],
  [{ ...regler, lots: [{ nom: "Peinture" }, { nom: "peinture" }] }, 400], [{ ...regler, equipe: ["x".repeat(61)] }, 400], [{ ...regler, equipe: ["—"] }, 400],
  [{ ...regler, equipe: Array.from({ length: 61 }, (_, i) => "P" + i) }, 400], [{ ...regler, lots: [{ id: "inconnu", nom: "A" }] }, 409], [{ ...regler, version: 1 }, 409],
]) await refus("conducteur", eq, corps, statut);
let f = await appel("conducteur", eq, regler);
assert.deepEqual([f.equipe, f.lots, f.version], [["Alix Fictif", "Bao Fictif"], [{ id: "gros-oeuvre", nom: "Gros œuvre" }, { id: "fondations", nom: "Fondations" }], 1]);
await refus("conducteur", eq, regler); // réponse perdue, même envoi répété
await refus("direction", eq, regler, 409);

// --- pointage : les noms restent attachés aux heures
const feuille = async (role = "chef", date = jour.date) => (await appel(role, pt)).feuilles.find(x => x.date === date);
const saisie = { ...jour, action: "brouillon", version: 0, equipe: ["Alix Fictif", "Bao Fictif"], lignes: [480, 420] };
await refus("chef", pt, { ...saisie, equipe: undefined }, 409);
await refus("chef", pt, { ...saisie, equipe: ["Bao Fictif", "Alix Fictif"] }, 409);
await refus("autre", pt, saisie, 403);
await appel("chef", pt, saisie);
await appel("chef", pt, { ...saisie, date: "2026-12-11", action: "transmettre" });
// Alix part, Chloé arrive : même nombre de personnes, le piège d'un rangement par position
f = await appel("direction", eq, { chantier: nord, version: 1, equipe: ["Chloé Fictif", "Bao Fictif"], lots: f.lots });
const ouverte = await feuille();
assert.deepEqual([ouverte.equipe, ouverte.lignes], [["Alix Fictif", "Bao Fictif", "Chloé Fictif"], [480, 420, null]]);
await refus("chef", pt, { ...saisie, version: 1 }, 409);
await appel("chef", pt, { ...saisie, version: 1, equipe: ouverte.equipe, lignes: [0, 420, 450], action: "transmettre" });
const recues = (await appel("sec", pt)).feuilles;
assert.deepEqual(recues.map(x => [x.date, x.equipe, x.lignes, x.nomAuteur]), [
  ["2026-12-11", ["Alix Fictif", "Bao Fictif"], [480, 420], "Personne chef"],
  ["2026-12-14", ["Alix Fictif", "Bao Fictif", "Chloé Fictif"], [0, 420, 450], "Personne chef"],
]);
await appel("sec", pt, { ...jour, date: "2026-12-11", action: "verifier", version: 1 });

// --- lots : renommer garde le suivi, retirer puis remettre le retrouve
const lot = async (nom, role = "conducteur") => (await appel(role, av)).chantiers.find(c => c.id === nord).lots.find(l => l.nom === nom);
await appel("chef", av, { chantier: nord, lot: "fondations", action: "proposer", version: 0, avancement: 60, note: "Semelles" });
const sansFondations = { chantier: nord, version: 2, equipe: f.equipe, lots: [{ id: "gros-oeuvre", nom: "Maçonnerie" }] };
assert.match((await refus("conducteur", eq, sansFondations, 409)).message, /proposition d'avancement/);
await appel("conducteur", av, { chantier: nord, lot: "fondations", action: "valider", version: 1 });
await appel("conducteur", av, { chantier: nord, lot: "gros-oeuvre", action: "relever", version: 0, avancement: 25, note: "Visite" });
await appel("conducteur", eq, sansFondations);
assert.equal((await lot("Maçonnerie")).avancement, 25);
assert.equal(await lot("Fondations"), undefined);
f = await appel("conducteur", eq, { ...sansFondations, version: 3, lots: [{ id: "gros-oeuvre", nom: "Maçonnerie" }, { nom: "fondations" }, { nom: "Gros œuvre" }] });
assert.deepEqual(f.lots.map(l => l.id), ["gros-oeuvre", "fondations", "gros-oeuvre-2"], "un nouveau lot ne reprend jamais le suivi d'un autre");
assert.equal((await lot("fondations")).avancement, 60);

// --- rapports et signalements : vrais chantiers, auteur nommé, aucun nom d'équipe envoyé
const { id: rapport } = await appel("chef", rp, { ...jour, action: "transmettre", travaux: "Coulage" });
await appel("chef", sg, { chantier: nord, action: "signaler", type: "panne", priorite: "normale", titre: "Pompe", description: "Arrêt" }, 201);
const [lus, signales] = [await appel("conducteur", rp), await appel("conducteur", sg)];
assert.deepEqual([lus.rapports[0].id, lus.rapports[0].nomAuteur, lus.avis.length, signales.signalements[0].nomAuteur], [rapport, "Personne chef", 1, "Personne chef"]);
assert.equal((await appel("tous", rp)).rapports.length, 1);
assert.ok(!/Bao/.test(JSON.stringify([lus, signales])));
for (const [chemin, corps] of [[rp, { action: "transmettre", travaux: "x", date: jour.date }], [sg, { action: "signaler", type: "panne", priorite: "normale", titre: "x", description: "x" }],
  [pt, { ...saisie }]]) assert.match((await refus("chef", chemin, { ...corps, chantier: est }, 409)).message, /terminé/);

// --- chantier terminé, puis retiré de la liste : les heures et les rapports restent lisibles
chantiers(liste.map(c => c.id === nord ? { ...c, statut: "termine" } : c));
assert.equal((await appel("sec", pt)).feuilles.length, 2);
assert.equal((await appel("conducteur", av)).chantiers.length, 0);
await appel("sec", pt, { ...jour, action: "verifier", version: 2 });
chantiers(liste.filter(c => c.id !== nord));
const apres = await appel("sec", pt);
assert.deepEqual([apres.feuilles.length, apres.chantiers.find(c => c.id === nord).nom], [2, "Immeuble Nord (retiré de la liste)"]);
assert.equal((await appel("conducteur", rp)).rapports.length, 1);
await refus("chef", pt, { ...saisie, date: "2026-12-15" }, 409);
assert.ok(coffre.lireJournal().some(l => l.action === "Équipe et lots modifiés"));

// --- essai : une feuille saisie avant les équipes réelles garde ses noms fictifs
{
  const { creerRegistrePointages } = await import("../src/lot-b/pointages.js");
  const ancienne = ["essaiaaa0001/2026-12-01", { chantier: "essaiaaa0001", date: "2026-12-01", auteur: "c", etat: "transmis", version: 1, lignes: [480, 0, 60] }];
  const site = { id: "essaiaaa0001", nom: "[ESSAI]", equipe: ["Autre Fictif"], configure: true };
  const r = creerRegistrePointages([ancienne], { chantiers: [site], portee: () => [site.id], profil: () => "secretaire" }).traiter("s", "GET");
  assert.deepEqual(r.data.feuilles[0].equipe, ["Lina Essai", "Hugo Essai", "Maya Essai"]);
}
console.log("Modules de chantier : porte, équipes, lots, noms figés, chantier terminé ou retiré, contrôlés en réglage de production.");
