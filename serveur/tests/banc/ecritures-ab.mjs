// Écritures des lots A et B sur le Worker d'essai construit, dans la seule base « recette-lot-b ».
// Données fictives ; aucune sortie réseau. Chaque refus est aussi mesuré dans SQLite.
import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { readFile } from "node:fs/promises";
import { convertV4MiniflareOptions, Miniflare } from "miniflare";
import { ECRITURES_AB, INVENTAIRE_L2 } from "../../src/essai/politique-l2.js";

const baseEssai = "recette-lot-b";
assert.equal(process.env.SIGMA_BASE_BANC, baseEssai, "Ce banc ne concerne que la base des lots A et B.");
const construit = await readFile(process.argv[2], "utf8");
const classe = construit.match(/\b(Coffre\d*) as Coffre\b/)?.[1];
assert.ok(classe, "Classe du Coffre de recette exportée");
const origine = "https://sigma-test.sobhi-elmarouani.workers.dev";
const alpha = "essaiaaa0001", beta = "essaiaaa0002";
const profils = {
  direction: ["direction", {}],
  conducteur: ["conducteur", { _revu: true, _tous_chantiers: false, _chantiers_an: [alpha] }],
  aConfirmer: ["conducteur", {}],
  chef: ["chef", { _chantiers: [alpha] }],
  autreChef: ["chef", { _chantiers: [beta] }],
  secretaire: ["secretaire", {}],
  gestionnaire: ["secretaire", { prorata: true, montants: true, _revu: true }],
  suiviBureau: ["secretaire", { suivi_admin: true, _revu: true }],
  suiviAlpha: ["conducteur", { suivi_admin: true, _revu: true, _tous_chantiers: false, _chantiers_an: [alpha] }],
};
const emailDe = (role) => `${role.toLowerCase()}@example.invalid`;
const jetonDe = (role) => `session-fictive-${role}`.padEnd(32, "0");
const comptes = Object.entries(profils).map(([role, [profil, droits]]) => ({
  email: emailDe(role), profil, droits: JSON.stringify(droits),
  session: createHash("sha256").update(jetonDe(role)).digest("hex"),
}));

const script = construit.replace(/\b(Coffre\d*) as Coffre\b/, "$1 as originalCoffre")
  .replace(/\b(entree_essai_default) as default\b/, "$1 as original") + `
  export class CoffreBanc extends ${classe} {
    preparer(comptes) {
      for (const { email, profil, droits, session } of comptes) {
        this.ecrireCompte(email, "[ESSAI] " + profil, profil, true, droits);
        this.creerSession(session, email, Date.now() + 3600000);
      }
      this.ecrirePartage("chantiers", JSON.stringify([
        { id: "${alpha}", nom: "[ESSAI] Alpha" }, { id: "${beta}", nom: "[ESSAI] Bêta" },
      ]), "${emailDe("direction")}");
      for (const [id, chantier] of [["pieceautre01", "${beta}"], ["pieceperdue1", "essaiaaa0009"]]) this.suiviEcrire({ id, chantier, type: "retenue", libelle: "[ESSAI] Retenue",
        tiers: "", etat: "manquant", date: "", echeance: "", prevue: "", effective: "", lien: "", drive_id: "", note: "", cree: 1, modifie: 1, par: "" });
    }
    mesurer() {
      const tables = this.sql.exec("SELECT name FROM sqlite_master WHERE type = 'table' AND name NOT LIKE 'sqlite_%' AND name NOT LIKE '\\\\_cf\\\\_%' ESCAPE '\\\\' ORDER BY name").toArray();
      return {
        changements: this.sql.exec("SELECT total_changes() AS n").one().n,
        contenu: Object.fromEntries(tables.map(({ name }) => [name, JSON.stringify(this.sql.exec('SELECT * FROM "' + name + '"').toArray())])),
      };
    }
  }
  export default {
    async fetch(requete, env, ctx) {
      const chemin = new URL(requete.url).pathname;
      if (chemin.startsWith("/_banc/")) {
        const base = env.COFFRE.get(env.COFFRE.idFromName("${baseEssai}"));
        if (chemin === "/_banc/preparer") await base.preparer(await requete.json());
        return Response.json(await base.mesurer());
      }
      return entree_essai_default.fetch(requete, env, ctx);
    },
  };
`;
let sorties = 0;
const banc = new Miniflare(convertV4MiniflareOptions({
  modules: true, script, compatibilityDate: "2026-11-01",
  bindings: { MODE_TEST: "1", BASE_ESSAI: baseEssai, ORIGINES_AUTORISEES: origine, CLE_ETAT_ESSAI: "f".repeat(40) },
  durableObjects: { COFFRE: { className: "CoffreBanc", useSQLite: true } },
  serviceBindings: { ASSETS: { node: () => new Response(null, { status: 404 }) } },
  outboundService: { node: () => { sorties++; return new Response(null, { status: 502 }); } },
}));

try {
  const envoyer = (role, chemin, corps, entetes = {}) => banc.dispatchFetch(origine + chemin, {
    method: corps === undefined ? "GET" : "POST",
    headers: { Origin: origine, "Content-Type": "application/json", ...(role && { Authorization: `Bearer ${jetonDe(role)}` }), ...entetes },
    body: corps === undefined ? undefined : JSON.stringify(corps),
  });
  const appel = async (role, chemin, corps, statut = 200) => {
    const r = await envoyer(role, chemin, corps);
    const texte = await r.text();
    assert.equal(r.status, statut, `${role} ${chemin} ${corps?.action ?? ""} : ${texte.slice(0, 200)}`);
    return JSON.parse(texte);
  };
  const mesurer = async () => (await banc.dispatchFetch(origine + "/_banc/mesurer")).json();
  const sansEcriture = async (nom, action) => {
    const avant = await mesurer();
    await action();
    assert.deepEqual(await mesurer(), avant, `${nom} : aucune écriture`);
  };
  const depart = await (await banc.dispatchFetch(origine + "/_banc/preparer", { method: "POST", body: JSON.stringify(comptes) })).json();

  // Lot A : circuit d'une tâche.
  const tache = async (role, corps, statut) => (await appel(role, "/taches", corps, statut)).taches;
  for (let envoi = 0; envoi < 2; envoi++) await tache("conducteur", { action: "creer", cle: "envoi0000001", texte: "[ESSAI] Contrôler le coffrage", pour: emailDe("chef") });
  assert.equal((await tache("chef")).filter((t) => t.texte.includes("coffrage")).length, 1, "envoi répété : une seule tâche");
  const { id } = (await tache("chef")).find((t) => t.texte.includes("coffrage"));
  await tache("chef", { action: "accepter", id });
  await tache("chef", { action: "note", id, note: "[ESSAI] En cours" });
  await tache("chef", { action: "terminer", id });
  await sansEcriture("validation par le destinataire", () => tache("chef", { action: "valider", id }, 403));
  await tache("conducteur", { action: "renvoyer", id, motif: "[ESSAI] Photo manquante" });
  await tache("chef", { action: "terminer", id });
  await tache("conducteur", { action: "valider", id });
  assert.equal((await tache("chef")).find((t) => t.id === id).etat, "faite");
  await tache("chef", { action: "lu" });
  await tache("secretaire", { action: "creer", texte: "[ESSAI] Pour moi" });
  const personnelle = (await tache("secretaire")).find((t) => t.texte === "[ESSAI] Pour moi").id;
  await tache("secretaire", { action: "modifier", id: personnelle, priorite: "haute" });
  await tache("secretaire", { action: "cocher", id: personnelle });
  await tache("secretaire", { action: "supprimer", id: personnelle });
  await sansEcriture("secrétaire sans permission de communiquer", () =>
    tache("secretaire", { action: "creer", texte: "[ESSAI] Refusée", pour: emailDe("chef") }, 403));
  console.log("Lot A — Tâche donnée, prise, renvoyée, terminée et validée ; aucun droit nouveau pour la secrétaire.");

  // Lot A : agenda commun.
  const agenda = "/agenda-commun?du=2026-12-14&au=2026-12-20";
  const rdv = { titre: "[ESSAI] Réunion", genre: "reunion", chantier: alpha, debut: "2026-12-14T14:00", fin: "2026-12-14T15:00", participants: [emailDe("conducteur"), emailDe("chef")] };
  const cree = await appel("conducteur", agenda, { action: "creer", ...rdv });
  await appel("conducteur", agenda, { action: "modifier", ...rdv, id: cree.id, titre: "[ESSAI] Réunion déplacée", debut: "2026-12-14T13:00" });
  assert.equal((await appel("chef", agenda)).rdv[0].titre, "[ESSAI] Réunion déplacée");
  await sansEcriture("agenda, refus par profil", async () => {
    await appel("chef", agenda, { action: "supprimer", id: cree.id }, 403);
    await appel("secretaire", agenda, { action: "creer", ...rdv }, 403);
    await appel("conducteur", agenda, { action: "creer", ...rdv, chantier: beta }, 403);
    await appel("aConfirmer", agenda, { action: "creer", ...rdv }, 403);
    await appel("autreChef", agenda, { action: "creer", ...rdv }, 403);
  });
  await appel("conducteur", agenda, { action: "supprimer", id: cree.id });
  assert.deepEqual((await appel("direction", agenda)).rdv, []);
  console.log("Lot A — Rendez-vous créé, modifié et supprimé ; chef, secrétaire, chantier non autorisé et fiche à confirmer refusés.");

  // Lot B : rapport avec photo, pointage et signalement.
  const rp = "/rapports-lot-b", pt = "/pointages-lot-b", sg = "/signalements-lot-b";
  const png = await readFile(new URL("../../../photo-chantier-fictive.png", import.meta.url));
  const finExif = 45 + png.readUInt32BE(33);
  const image = (octets) => "data:image/png;base64," + octets.toString("base64");
  const photo = image(Buffer.concat([png.subarray(0, 33), png.subarray(finExif)]));
  const jour = { chantier: alpha, date: "2026-12-09" };
  const contenu = { ...jour, travaux: "[ESSAI] Coffrage", photos: [photo] };
  await sansEcriture("photo portant des données cachées", () =>
    appel("chef", rp, { ...contenu, action: "enregistrer", photos: [image(png)] }, 400));
  const rapport = (await appel("chef", rp, { ...contenu, action: "enregistrer" })).id;
  await appel("chef", rp, { id: rapport, ...contenu, action: "transmettre" });
  await sansEcriture("rapport, fiche à confirmer", async () => {
    assert.deepEqual((await appel("aConfirmer", rp)).rapports, []);
    const r = await envoyer("aConfirmer", rp, { id: rapport, action: "valider", version: 1 });
    assert.ok([403, 404].includes(r.status), `statut ${r.status}`);
    await r.body?.cancel();
  });
  await appel("conducteur", rp, { id: rapport, action: "valider", version: 1 });
  const lu = (await appel("conducteur", rp)).rapports[0];
  assert.equal(lu.etat, "valide");
  assert.equal((await appel("conducteur", rp, { action: "photo", id: rapport, photo: lu.photos[0] })).photo, photo);
  await appel("chef", pt, { ...jour, action: "transmettre", version: 0, lignes: [480, 450, 0] });
  await sansEcriture("pointage, conducteur", () => appel("conducteur", pt, { ...jour, action: "verifier", version: 1 }, 403));
  await sansEcriture("pointage, vérification avant contrôle", () => appel("secretaire", pt, { ...jour, action: "verifier", version: 1 }, 409));
  await appel("conducteur", pt, { ...jour, action: "renvoyer", version: 1, motif: "[ESSAI] Heures à revoir" });
  await sansEcriture("pointage, vérification après renvoi", () => appel("secretaire", pt, { ...jour, action: "verifier", version: 2 }, 409));
  await appel("chef", pt, { ...jour, action: "transmettre", version: 2, lignes: [480, 420, 0] });
  await appel("conducteur", pt, { ...jour, action: "controler", version: 3 });
  await appel("secretaire", pt, { ...jour, action: "verifier", version: 4 });
  assert.equal((await appel("secretaire", pt)).feuilles[0].etat, "verifie");
  const signal = (await appel("chef", sg, { chantier: alpha, action: "signaler", type: "panne", priorite: "urgente", titre: "[ESSAI] Pompe", description: "Arrêt fictif" }, 201)).id;
  await appel("conducteur", sg, { id: signal, action: "prendre", version: 1 });
  await appel("conducteur", sg, { id: signal, action: "resoudre", version: 2, note: "[ESSAI] Remplacée" });
  const av = "/avancement-lot-c", lot = { chantier: alpha, lot: "electricite" };
  await appel("chef", av, { ...lot, action: "proposer", version: 0, avancement: 20, note: "[ESSAI] Gaines" });
  await appel("conducteur", av, { ...lot, action: "valider", version: 1 });
  await appel("conducteur", av, { chantier: alpha, action: "relever", version: 0, avant: 0, avancement: 35, note: "[ESSAI] Visite" });
  const vus = (await appel("chef", "/partage?cles=chantiers")).listes.chantiers.lignes;
  assert.deepEqual(vus.map((c) => [c.id, c.avancement]), [[alpha, 35]], "le Chef voit le relevé au tableau de bord");
  await sansEcriture("avancement, autre chantier", () => appel("conducteur", av, { chantier: beta, action: "relever", version: 0, avancement: 1, note: "x" }, 403));
  console.log("Lot C — Avancement proposé, validé et relevé ; chantier non autorisé refusé.");
  const eq = "/equipes-lot-b", [fiche] = (await appel("conducteur", eq)).chantiers;
  assert.deepEqual([fiche.id, fiche.equipe.length, fiche.lots.length, fiche.version], [alpha, 3, 3, 0], "équipe et lots fictifs de départ");
  await appel("conducteur", eq, { chantier: alpha, version: 0, equipe: [...fiche.equipe, "[ESSAI] Renfort"], lots: fiche.lots });
  await sansEcriture("équipes, chantier non autorisé et profils exclus", async () => {
    await appel("conducteur", eq, { chantier: beta, version: 0, equipe: [], lots: [] }, 403);
    for (const role of ["chef", "secretaire"]) await appel(role, eq, { chantier: alpha, version: 1, equipe: [], lots: [] }, 403);
  });
  await sansEcriture("lots B et C, direction", async () => {
    for (const chemin of [rp, pt, sg, av]) await appel("direction", chemin, { action: "enregistrer" }, 403);
  });
  console.log("Lot B — Rapport et photo validés, pointage vérifié, signalement résolu ; profils et chantiers non autorisés refusés.");

  // Compte prorata : tenu par la Secrétaire qui en a le droit, lu par la Direction, fermé aux autres.
  const pr = "/prorata", numero = (n) => `prorata${String(n).padStart(5, "0")}`;
  let envois = 0;
  const prorata = (corps, role = "gestionnaire", statut = 200) => appel(role, pr, { cle: numero(++envois), chantier: alpha, ...corps }, statut);
  await sansEcriture("compte prorata, autres profils", async () => {
    for (const role of ["direction", "conducteur", "chef", "secretaire"]) await prorata({ action: "ouvrir", mode: "gestionnaire", base: "fixe" }, role, 403);
    for (const role of ["conducteur", "chef", "secretaire"]) await appel(role, pr, undefined, 403);
  });
  let { compte } = await prorata({ action: "ouvrir", mode: "gestionnaire", base: "fixe" });
  await prorata({ action: "entreprise_modifier", id: compte.entreprises[0].id, rev: 1, lot: "", marche: 0, avenants: 0, taux: 60000 });
  await prorata({ action: "entreprise_ajouter", nom: "[ESSAI] Entreprise", lot: "", marche: 0, avenants: 0, taux: 40000 });
  const depense = { action: "depense_ajouter", cle: "envoiprorata", date: "2026-12-09", nature: "[ESSAI] Benne", tva: [{ taux: 0, ht: 10000, tva: 0 }], qui: "toutes" };
  await prorata(depense);
  ({ compte } = await prorata(depense));
  assert.equal(compte.depenses.length, 1, "envoi répété : une seule dépense");
  ({ compte } = await prorata({ action: "appeler", version: compte.version, echeance: "2099-01-01" }));
  const autre = compte.entreprises[1].id, date = "2026-12-09";
  ({ compte } = await prorata({ action: "reglement", appel: compte.appels[0].id, entreprise: autre, montant: 4800, reste: 4800, date }));
  assert.deepEqual([compte.calcul.appele, compte.calcul.encaisse], [4800, 4800]);
  await prorata({ action: "ouvrir", chantier: beta, mode: "participant", part: 1000 });
  await prorata({ action: "supprimer", chantier: beta });
  const suivi = await appel("direction", pr + "?chantier=" + alpha);
  assert.equal(suivi.droits.ecrire, false);
  assert.equal(suivi.compte.depenses.length, 1);
  console.log("Compte prorata — Ouvert, dépense partagée, appel et règlement ; Direction en lecture, autres profils refusés.");

  // Facturation : factures inventées, suivi enregistré ; montants réservés à qui en a le droit, conducteur et chef refusés.
  const fa = "/facturation", facture = async (role) => (await appel(role, fa)).factures.find((f) => f.id === 902);
  await sansEcriture("facturation, autres profils", async () => {
    for (const role of ["conducteur", "chef"]) { await appel(role, fa, undefined, 403); await appel(role, fa, { action: "appel", cle: numero(++envois), id: 902, note: "x" }, 403); }
    assert.equal(Object.hasOwn(await facture("secretaire"), "reste"), false, "sans le droit « montants », aucune somme");
    await appel("secretaire", fa, { action: "relance", cle: numero(++envois), id: 902, rev: 0, moyen: "copie" }, 403);
    await appel("gestionnaire", fa, { action: "relance", cle: numero(++envois), id: 902, rev: 0, moyen: "gmail", adresse: "x@example.invalid", objet: "x", texte: "x" }, 409);
  });
  assert.equal((await facture("gestionnaire")).reste, 2816040);
  const relance = { action: "relance", cle: numero(++envois), id: 902, rev: 0, moyen: "copie" };
  await appel("gestionnaire", fa, relance);
  assert.equal((await appel("gestionnaire", fa, relance)).deja, true, "envoi répété : une seule relance");
  assert.equal((await facture("direction")).suite.relances, 1);
  console.log("Facturation — Relance notée une fois ; montants cachés sans le droit, Gmail fermé, conducteur et chef refusés.");

  // Appels d'offres : Direction seule ; un envoi répété ne crée qu'un dossier, un second poste est prévenu.
  const ao = "/appels-offres", modele = { nom: "[ESSAI] Crèche", remise: "2027-02-01", montant: 1000000, etape: 0, manque: ["DPGF"] };
  const offre = (corps, statut, role = "direction") => appel(role, ao, { cle: numero(++envois), ...corps }, statut);
  await sansEcriture("appels d'offres, autres profils", async () => {
    for (const role of ["conducteur", "chef", "secretaire", "gestionnaire"]) { await appel(role, ao, undefined, 403); await offre({ action: "creer", fiche: modele }, 403, role); }
  });
  const creation = { action: "creer", cle: numero(++envois), fiche: modele };
  await appel("direction", ao, creation);
  assert.equal((await appel("direction", ao, creation)).deja, true, "envoi répété : un seul dossier");
  const [dossier] = (await appel("direction", ao)).dossiers;
  await offre({ action: "recu", id: dossier.id, rev: dossier.rev, objet: "DPGF" });
  await sansEcriture("appels d'offres, second poste en retard", () => offre({ action: "etape", id: dossier.id, rev: dossier.rev, etape: 1 }, 409));
  assert.deepEqual((await appel("direction", ao)).dossiers.map((d) => [d.etape, d.manque]), [[0, []]]);
  console.log("Appels d'offres — Dossier ajouté une fois, second poste prévenu ; conducteur, chef et secrétaire refusés.");

  // Personnel : direction et secrétaire ; un envoi répété ne crée qu'une fiche, la secrétaire ne supprime pas.
  const pe = "/personnel", personne = { nom: "[ESSAI] Maçon", statut: "interimaire", agence: "[ESSAI] Agence", chantier: alpha, habilitations: [{ nom: "CACES", fin: "2027-02-01", lien: "" }] };
  const perso = (corps, statut, role = "secretaire") => appel(role, pe, { cle: numero(++envois), ...corps }, statut);
  await sansEcriture("personnel, profils refusés", async () => {
    for (const role of ["conducteur", "chef"]) { await appel(role, pe, undefined, 403); await perso({ action: "creer", fiche: personne }, 403, role); }
    await perso({ action: "creer", fiche: { ...personne, salaire: 1 } }, 400);
  });
  const arrivee = { action: "creer", cle: numero(++envois), fiche: personne };
  await appel("secretaire", pe, arrivee);
  assert.equal((await appel("secretaire", pe, arrivee)).deja, true, "envoi répété : une seule fiche");
  const [salarie] = (await appel("direction", pe)).fiches;
  await perso({ action: "situation", id: salarie.id, rev: salarie.rev, situation: "chantier" });
  await sansEcriture("personnel, second poste en retard et suppression par la secrétaire", async () => {
    await perso({ action: "situation", id: salarie.id, rev: salarie.rev, situation: "absent" }, 409);
    await perso({ action: "supprimer", id: salarie.id, rev: salarie.rev + 1 }, 403);
  });
  assert.deepEqual((await appel("secretaire", pe)).fiches.map((f) => f.situation), ["chantier"]);
  console.log("Personnel — Fiche ajoutée une fois, second poste prévenu, suppression réservée à la direction ; conducteur et chef refusés.");

  // Suivi administratif : liste de départ et modification des fiches du seul chantier Alpha ; tout autre geste refusé sans écriture.
  const su = "/suivi", cle = () => numero(++envois), fiches = async (role = "direction") => (await appel(role, su)).pieces.filter((p) => p.chantier === alpha);
  const liste = { action: "initialiser", chantier: alpha, cle: cle() };
  await sansEcriture("suivi, profils sans le droit", async () => {
    for (const role of ["chef", "aConfirmer", "conducteur", "secretaire", "gestionnaire"]) await appel(role, su, { ...liste, cle: cle() }, 403);
  });
  const creee = await appel("direction", su, liste);
  assert.equal(creee.ajoutees, 10);
  assert.equal(creee.chantiers.length, 2, "la réponse montre toujours tous les chantiers");
  await sansEcriture("suivi, liste renvoyée", async () => {
    assert.equal((await appel("direction", su, liste)).deja, true);
    assert.equal((await appel("direction", su, { ...liste, cle: cle() })).ajoutees, 0);
  });
  assert.equal((await fiches()).length, 10);
  const { id: piece } = (await fiches()).find((p) => p.type === "marche"), { id: retenue } = (await fiches()).find((p) => p.type === "retenue");
  const note = { action: "modifier", id: piece, note: "[ESSAI] Poste A", cle: cle() };
  const [un, deux] = await Promise.all([appel("direction", su, note), appel("direction", su, note)]);
  assert.equal([un, deux].filter((x) => x.deja).length, 1, "double-clic : un seul enregistrement");
  await appel("suiviBureau", su, { action: "modifier", id: piece, tiers: "[ESSAI] Poste B", cle: cle() });
  await appel("suiviAlpha", su, { action: "modifier", id: piece, etat: "demande" }); // sans numéro, comme une ancienne page
  const vue = (await fiches()).find((p) => p.id === piece);
  assert.deepEqual([vue.note, vue.tiers, vue.etat], ["[ESSAI] Poste A", "[ESSAI] Poste B", "demande"], "deux postes : aucun changement perdu");
  assert.equal((await appel("direction", su + "/historique?id=" + piece)).historique.filter((h) => h.action === "Pièce modifiée").length, 3);
  const drive = "https://drive.google.com/file/d/1QwErTyUiOpAsDfGh/view";
  await sansEcriture("suivi, gestes fermés", async () => {
    for (const [corps, statut] of [
      [{ action: "initialiser", chantier: beta }, 403], [{ action: "initialiser", chantier: "inconnu" }, 404],
      [{ action: "modifier", id: "pieceautre01", note: "x" }, 403], [{ action: "modifier", id: "pieceautre01", chantier: alpha, note: "x" }, 403], [{ action: "modifier", id: "pieceperdue1", note: "x" }, 404],
      [{ action: "creer", chantier: alpha, type: "autre", libelle: "x" }, 403], [{ action: "creer", chantier: beta, type: "autre", libelle: "x" }, 403],
      [{ action: "supprimer", id: piece }, 403], [{ action: "supprimer", id: "pieceautre01" }, 403],
      [{ action: "modele", modele: [{ type: "autre", libelle: "x" }] }, 403],
      [{ action: "retenue", id: retenue, montant: 100 }, 403], [{ action: "relance", id: retenue, note: "x" }, 403], [{ action: "justificatif", id: retenue, lien: drive }, 403],
      [{ action: "importer", cle: "chantiers", valeur: [] }, 400], [{}, 400], [{ action: ["creer"], chantier: alpha, type: "autre" }, 403],
    ]) for (const numerote of [false, true]) await appel("direction", su, { ...corps, ...(numerote && { cle: cle() }) }, statut);
    await appel("suiviAlpha", su, { action: "initialiser", chantier: beta }, 404);
    await appel("suiviAlpha", su, { action: "modifier", id: "pieceautre01", note: "x" }, 404);
    await appel("direction", su, { action: "modifier", id: piece, note: "x".repeat(70000) }, 413);
    const illisible = await banc.dispatchFetch(origine + su, { method: "POST", headers: { Origin: origine, Authorization: `Bearer ${jetonDe("direction")}` }, body: "{" });
    assert.equal(illisible.status, 400);
    await illisible.body?.cancel();
  });
  console.log("Suivi — Liste de départ et fiches d'Alpha ouvertes, double envoi compté une fois, deux postes gardés ; autres chantiers, ajouts, suppressions, retenues, modèle et imports refusés.");

  // Tout le reste demeure fermé, même pour la Direction ; seules les tables prévues ont changé.
  await sansEcriture("gestes fermés", async () => {
    for (const [geste, regle] of Object.entries(INVENTAIRE_L2)) {
      if (regle !== "refus" || Object.hasOwn(ECRITURES_AB, geste)) continue;
      const [methode, chemin] = geste.split(" ");
      const r = await envoyer("direction", chemin, methode === "POST" ? { action: "importer", cle: "chantiers", valeur: [] } : undefined);
      assert.equal(r.status, 403, geste);
      await r.body?.cancel();
    }
    for (const geste of Object.keys(ECRITURES_AB)) {
      const chemin = geste.slice(5);
      const sansSession = await envoyer(null, chemin, {});
      assert.equal(sansSession.status, 401, geste);
      await sansSession.body?.cancel();
      const etranger = await envoyer("chef", chemin, {}, { Origin: "https://autre.example.invalid" });
      assert.equal(etranger.status, 403, geste);
      await etranger.body?.cancel();
    }
  });
  const fin = await mesurer();
  assert.deepEqual(Object.keys(fin.contenu).filter((t) => fin.contenu[t] !== depart.contenu[t]).sort(),
    ["adm_historique", "adm_pieces", "appels_offres", "avis", "envois", "facturation", "journal", "lot_b_documents", "partage", "personnel", "prorata", "prorata_historique", "taches"]);
  const chantiers = (mesure) => JSON.parse(JSON.parse(mesure.contenu.partage)[0].valeur);
  assert.deepEqual(chantiers(fin), chantiers(depart).map((c) => c.id === alpha ? { ...c, avancement: 35 } : c));
  assert.equal(sorties, 0);
  console.log("Gestes fermés, sans session ou d'origine étrangère refusés ; comptes et droits intacts, un seul avancement de chantier modifié ; aucune sortie réseau.");
} finally {
  await banc.dispose();
}
