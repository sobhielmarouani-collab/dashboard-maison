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
await refus("chef", pt, { ...jour, action: "transmettre", version: 0, equipe: [], lignes: [] }, 400);
const regler = { chantier: nord, version: 0, equipe: [" Alix  Fictif ", "Bao Fictif", ""], lots: [{ nom: "Gros œuvre" }, { nom: "Fondations" }] };
for (const [corps, statut] of [
  [{ ...regler, chantier: sud }, 403], [{ ...regler, chantier: est }, 403], [{ ...regler, equipe: "x" }, 400], [{ ...regler, equipe: ["Alix", "ÀLIX"] }, 400],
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
await refus("chef", pt, { ...saisie, equipe: ["Bao Fictif", "Renfort"] }, 409);
for (const equipe of [[...saisie.equipe, "alix fictif"], [...saisie.equipe, " "], [...saisie.equipe, "x".repeat(61)]]) await refus("chef", pt, { ...saisie, equipe, lignes: [1, 2, 3] }, 400);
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
await appel("conducteur", pt, { ...jour, date: "2026-12-11", action: "controler", version: 1 });
await appel("sec", pt, { ...jour, date: "2026-12-11", action: "verifier", version: 2 });

// --- le Chef ajoute une personne présente ce jour-là ; un nom dont l'écriture est corrigée reste la même personne
const renfort = { ...jour, date: "2026-12-10", action: "brouillon", version: 0, equipe: ["Chloé Fictif", "Bao Fictif", "Intérim <b>Fictif</b>"], lignes: [60, 120, 180] };
await appel("chef", pt, renfort);
f = await appel("direction", eq, { chantier: nord, version: 2, equipe: ["CHLOE Fictif", "Bao Fictif"], lots: f.lots });
const reprise = await feuille("chef", renfort.date);
assert.deepEqual([reprise.equipe, reprise.lignes], [["CHLOE Fictif", "Bao Fictif", "Intérim b Fictif /b"], [60, 120, 180]]);
await appel("chef", pt, { ...renfort, version: 1, equipe: ["Bao Fictif", "CHLOE Fictif", "Dana Fictif"], lignes: [120, 60, 30], action: "transmettre" });
assert.deepEqual((await feuille("sec", renfort.date)).horsEquipe, ["Dana Fictif"]);
await appel("conducteur", pt, { ...jour, date: renfort.date, action: "controler", version: 2 });
await appel("sec", pt, { ...jour, date: renfort.date, action: "verifier", version: 3 });

// --- période de la Secrétaire : seules les feuilles vérifiées sont filtrées, une feuille en attente reste visible
{
  const dates = async (role, q) => (await appel(role, pt + q)).feuilles.map(x => x.date).sort();
  assert.deepEqual(await dates("sec", ""), ["2026-12-10", "2026-12-11", "2026-12-14"]);
  assert.deepEqual(await dates("sec", "?du=2026-12-11&au=2026-12-11"), ["2026-12-11", "2026-12-14"]);
  assert.deepEqual(await dates("sec", "?du=2020-01-01&au=2020-01-31"), ["2026-12-14"]);
  assert.deepEqual(await dates("chef", "?du=2020-01-01&au=2020-01-31"), ["2026-12-10", "2026-12-11", "2026-12-14"]);
  for (const q of ["?du=x", "?du=2026-02-31", "?du=2026-12-02&au=2026-12-01"]) await refus("sec", pt + q, undefined, 400);
}
// --- brouillon où la même personne figure sous deux écritures
{
  const { creerRegistrePointages } = await import("../src/lot-b/pointages.js");
  const lire = (equipe, lignes, actuelle) => {
    const doc = ["c/2026-12-01", { chantier: "c", date: "2026-12-01", auteur: "x", etat: "brouillon", version: 1, equipe, lignes }];
    const r = creerRegistrePointages([doc], { chantiers: [{ id: "c", equipe: actuelle, configure: true }], portee: () => ["c"], profil: () => "chef" });
    const f = r.traiter("x", "GET").data.feuilles[0];
    const envoi = r.traiter("x", "POST", { chantier: "c", date: f.date, version: 1, action: "transmettre", equipe: f.equipe, lignes: f.lignes.map(m => m ?? 0) });
    assert.equal(envoi.status, 200, envoi.data.message);
    return [f.equipe, f.lignes];
  };
  assert.deepEqual(lire(["Ana", "Bob", "ANA"], [480, 420, 0], ["ANA", "Bob"]), [["ANA", "Bob"], [480, 420]]);
  assert.deepEqual(lire(["Ana", "ANA"], [0, 420], ["ANA"]), [["ANA"], [420]]);
  assert.deepEqual(lire(["Ana", "ANA"], [480, 420], ["ANA"]), [["ANA", "ANA (2)"], [480, 420]]);
  assert.deepEqual(lire(["Ana", "ANA", "ANA (2)"], [1, 2, 3], []), [["Ana", "ANA (3)", "ANA (2)"], [1, 2, 3]]);
}
// --- photos : JPEG sans aucune métadonnée
{
  const { photoPrepareeValide } = await import("../src/lot-b/photos-rapports.js");
  const seg = (type, ...o) => [0xff, type, (o.length + 2) >> 8, (o.length + 2) & 255, ...o];
  const jfif = (vx = 0) => seg(0xe0, 74, 70, 73, 70, 0, 1, 1, 0, 0, 1, 0, 1, vx, 0), cadre = (h, l) => seg(0xc0, 8, h >> 8, h & 255, l >> 8, l & 255, 1, 1, 17, 0);
  const scan = [...seg(0xda, 1, 1, 0, 0, 63, 0), 1, 2, 0xff, 0, 3, 0xff, 0xd0, 4], debut = [0xff, 0xd8], fin = [0xff, 0xd9];
  const valide = (...m) => photoPrepareeValide("data:image/jpeg;base64," + Buffer.from(m.flat()).toString("base64"));
  assert.equal(valide(debut, jfif(), cadre(960, 1280), scan, fin), true);
  for (const [nom, ...m] of [["Exif", debut, seg(0xe1, 69, 120, 105, 102, 0, 0), cadre(9, 9), scan, fin], ["commentaire", debut, jfif(), seg(0xfe, 65), cadre(9, 9), scan, fin],
    ["Exif après l'image", debut, cadre(9, 9), scan, seg(0xe1, 69), fin], ["vignette", debut, jfif(1), cadre(9, 9), scan, fin], ["trop grande", debut, cadre(1281, 9), scan, fin],
    ["octets en trop", debut, cadre(9, 9), scan, fin, 1], ["coupée", debut, cadre(9, 9), scan], ["sans image", debut, cadre(9, 9), fin], ["vide", []]]) assert.equal(valide(...m), false, nom);
  assert.equal(photoPrepareeValide("data:image/jpeg;base64," + "A".repeat(800_000)), false);
}

// --- lots : renommer garde le suivi, retirer puis remettre le retrouve
const lot = async (nom, role = "conducteur") => (await appel(role, av)).chantiers.find(c => c.id === nord).lots.find(l => l.nom === nom);
await appel("chef", av, { chantier: nord, lot: "fondations", action: "proposer", version: 0, avancement: 60, note: "Semelles" });
const sansFondations = { chantier: nord, version: 3, equipe: f.equipe, lots: [{ id: "gros-oeuvre", nom: "Maçonnerie" }] };
assert.match((await refus("conducteur", eq, sansFondations, 409)).message, /proposition d'avancement/);
await appel("conducteur", av, { chantier: nord, lot: "fondations", action: "valider", version: 1 });
await appel("conducteur", av, { chantier: nord, lot: "gros-oeuvre", action: "relever", version: 0, avancement: 25, note: "Visite" });
await appel("conducteur", eq, sansFondations);
assert.equal((await lot("Maçonnerie")).avancement, 25);
assert.equal(await lot("Fondations"), undefined);
f = await appel("conducteur", eq, { ...sansFondations, version: 4, lots: [{ id: "gros-oeuvre", nom: "Maçonnerie" }, { nom: "fondations" }, { nom: "Gros œuvre" }] });
assert.deepEqual(f.lots.map(l => l.id), ["gros-oeuvre", "fondations", "gros-oeuvre-2"], "un nouveau lot ne reprend jamais le suivi d'un autre");
assert.equal((await lot("fondations")).avancement, 60);

// deux lots ont porté le même nom : c'est le dernier retiré qui revient ; une proposition renvoyée ne bloque pas le retrait
{
  const { creerRegistreEquipes } = await import("../src/lot-b/equipes.js");
  let etat = [], lots = [];
  const regle = (...l) => { const r = creerRegistreEquipes(etat, { chantiers: [{ id: "c", nom: "C", equipe: [], lots }], portee: () => ["c"] });
    const x = r.traiter("d", "POST", { chantier: "c", version: etat[0]?.[1].version ?? 0, equipe: [], lots: l }); assert.equal(x.status, 200, x.data.message); etat = r.exporter(); return lots = x.data.lots; };
  regle({ nom: "Peinture" }, { nom: "Sols" }); regle({ id: "sols", nom: "Sols" }); regle({ id: "sols", nom: "Peinture" }); regle();
  assert.deepEqual(regle({ nom: "Peinture" }), [{ id: "sols", nom: "Peinture" }]);
  assert.deepEqual(regle({ nom: "Zone A+" }, { nom: "Zone A-" }, { nom: "Дом" }).map(l => l.id), ["zone-a", "zone-a-2", "lot"]);
}
await appel("chef", av, { chantier: nord, lot: "gros-oeuvre-2", action: "proposer", version: 0, avancement: 5, note: "Essai" });
await appel("conducteur", av, { chantier: nord, lot: "gros-oeuvre-2", action: "renvoyer", version: 1, motif: "À revoir" });
await appel("conducteur", eq, { chantier: nord, version: 5, equipe: f.equipe, lots: f.lots.slice(0, 2) });

// --- rapports et signalements : vrais chantiers, auteur nommé, aucun nom d'équipe envoyé
const { id: rapport } = await appel("chef", rp, { ...jour, action: "transmettre", travaux: "Coulage" });
await appel("chef", sg, { chantier: nord, action: "signaler", type: "panne", priorite: "normale", titre: "Pompe", description: "Arrêt" }, 201);
const [lus, signales] = [await appel("conducteur", rp), await appel("conducteur", sg)];
assert.deepEqual([lus.rapports[0].id, lus.rapports[0].nomAuteur, lus.avis.length, signales.signalements[0].nomAuteur], [rapport, "Personne chef", 1, "Personne chef"]);
assert.equal((await appel("tous", rp)).rapports.length, 1);
assert.ok(!/Bao/.test(JSON.stringify([lus, signales])));
const recu = await appel("sec", pt);
assert.ok(!/@/.test(JSON.stringify([signales, lus.rapports, recu, await appel("chef", pt)])), "aucune adresse envoyée aux pages");
assert.deepEqual(Object.keys(recu.chantiers[0]).sort(), ["configure", "equipe", "ferme", "id", "nom"]);
for (const [chemin, corps] of [[rp, { action: "transmettre", travaux: "x", date: jour.date }], [sg, { action: "signaler", type: "panne", priorite: "normale", titre: "x", description: "x" }],
  [pt, { ...saisie }]]) assert.match((await refus("chef", chemin, { ...corps, chantier: est }, 409)).message, /terminé/);

// --- chantier terminé, puis retiré de la liste : les heures et les rapports restent lisibles
chantiers(liste.map(c => c.id === nord ? { ...c, statut: "termine" } : c));
assert.equal((await appel("sec", pt)).feuilles.length, 3);
assert.equal((await appel("conducteur", av)).chantiers.length, 0);
await appel("conducteur", pt, { ...jour, action: "controler", version: 2 });
await appel("sec", pt, { ...jour, action: "verifier", version: 3 });
chantiers(liste.filter(c => c.id !== nord));
const apres = await appel("sec", pt);
assert.deepEqual([apres.feuilles.length, apres.chantiers.find(c => c.id === nord).nom], [3, "Immeuble Nord (retiré de la liste)"]);
assert.equal((await appel("conducteur", rp)).rapports.length, 1);
await refus("chef", pt, { ...saisie, date: "2026-12-15" }, 409);
assert.ok(coffre.lireJournal().some(l => l.action === "Équipe et lots modifiés"));

// jamais réglé, puis supprimé : son nom reste ; une liste illisible se dit sans rien écrire
await appel("autre", rp, { chantier: sud, date: jour.date, action: "transmettre", travaux: "Dalle" });
chantiers([ligne(est, "Quai Est", "termine")]);
assert.ok((await appel("tous", rp)).chantiers.some(c => c.nom === "Halle Sud (retiré de la liste)"));
for (const valeur of ["null", "{}", "[null]", "[{"]) {
  coffre.ecrirePartage("chantiers", valeur, "x");
  for (const [role, chemin] of [["direction", eq], ["sec", pt], ["chef", rp], ["chef", sg], ["chef", av]]) assert.match((await refus(role, chemin, undefined, 500)).message, /illisible/);
}
chantiers(liste);
coffre.ecrirePartage("planning", "null", "x");
assert.deepEqual((await fiche("direction", nord)).planning, []);

// --- essai : une feuille saisie avant les équipes réelles garde ses noms fictifs
{
  const { creerRegistrePointages } = await import("../src/lot-b/pointages.js");
  const ancienne = ["essaiaaa0001/2026-12-01", { chantier: "essaiaaa0001", date: "2026-12-01", auteur: "c", etat: "transmis", version: 1, lignes: [480, 0, 60] }];
  const site = { id: "essaiaaa0001", nom: "[ESSAI]", equipe: ["Autre Fictif"], configure: true };
  const r = creerRegistrePointages([ancienne], { chantiers: [site], portee: () => [site.id], profil: () => "secretaire" }).traiter("s", "GET");
  assert.deepEqual(r.data.feuilles[0].equipe, ["Lina Essai", "Hugo Essai", "Maya Essai"]);
}
console.log("Modules de chantier : porte, équipes, lots, noms figés, chantier terminé ou retiré, contrôlés en réglage de production.");
