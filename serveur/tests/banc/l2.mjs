import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { readFile } from "node:fs/promises";
import { resolve } from "node:path";
import { convertV4MiniflareOptions, Miniflare } from "miniflare";
import { ECRITURES_AB, ecritureOuverte, environnementLecture, INVENTAIRE_L2 } from "../../src/essai/politique-l2.js";

const baseEssai = process.env.SIGMA_BASE_BANC ?? "principal";

const source = (fichier) => readFile(new URL(`../../src/${fichier}`, import.meta.url), "utf8");
const routeur = (await source("index.js")).match(/const ROUTES = \{([\s\S]*?)\n\};/)[1];
const routesRecette = (await source("essai-recette.js")).match(/const ROUTES_RECETTE = \{([^}]+)\}/)[1];
const routesLotB = (await source("lot-b/stockage.js")).match(/const ROUTES_LOT_B = \{([^}]+)\}/)[1];
const declaration = routeur.replace("...ROUTES_RECETTE,", routesRecette).replace("...ROUTES_LOT_B,", routesLotB);
const routes = [...declaration.matchAll(/"(\/[^"]*)"\s*:\s*("(?:GET|POST)"|\["(?:GET|POST)"(?:,\s*"(?:GET|POST)")*\])/g)];
const motifs = routes.flatMap(([, chemin, methodes]) =>
  [...methodes.matchAll(/"(GET|POST)"/g)].map(([, methode]) => `${methode} ${chemin}`));
assert.equal(declaration.replace(/"\/[^"]*"\s*:\s*(?:"(?:GET|POST)"|\["(?:GET|POST)"(?:,\s*"(?:GET|POST)")*\])\s*,?/g, "").trim(), "");
assert.equal(INVENTAIRE_L2["POST /essai/p3/comptes"], "inscription-p3");
assert.deepEqual([...motifs, "POST /essai/p3/comptes"].sort(), Object.keys(INVENTAIRE_L2).sort());
console.log(`L2 — ${motifs.length} couples méthode/route recensés, aucun couple orphelin.`);

const ecrituresSQL = [
  "constructor", "creerSession", "lireSession", "ecrireCompte", "ecrirePreference", "ecrirePartage",
  "anEcrireFiche", "anEcrireFacture", "anEtat", "alerteEcrire", "alerteNoter", "suiviEcrire",
  "suiviRetenue", "suiviSupprimer", "suiviNoter", "prorataEcrire", "prorataSupprimer", "prorataNoter", "facturationEcrire", "offresEcrire", "offresSupprimer", "personnelEcrire", "personnelSupprimer", "anSuivi", "anLier", "anSupprimerFacture", "anEcrireFichier",
  "anEcrireRegle", "anSupprimerRegle", "anNoter", "ecrireBriefing", "marquerBriefingLu", "noterConso",
  "creerIdee", "etatIdee", "supprimerIdee", "ecrirePhoto", "supprimerPhoto",
  "remplacerPartage", "ecrireLot", "creerTache", "modifierTache", "cocherTache", "accepterTache", "noterTache", "supprimerTache",
  "terminerTache", "validerTache", "renvoyerTache", "creerRendezVous", "modifierRendezVous", "supprimerRendezVous",
  "creerAvis", "marquerAvisLus", "noter", "desactiverCompte", "ecrireReglage", "enregistrerAgenda", "creerProposition",
  "prendreProposition", "supprimerAgenda", "supprimerSession", "fermerAutresSessions", "couperAcces", "compterDemande", "essaiJeuAncien",
];
const ecrituresTrouvees = [];
for (const fichier of ["coffre.js", "essai-recette.js"]) {
  const texte = await source(fichier);
  const methodes = [...texte.matchAll(/^  (?:async )?(\w+)\(/gm)];
  for (const [i, methode] of methodes.entries()) {
    const corps = texte.slice(methode.index, methodes[i + 1]?.index ?? texte.length);
    if (/\b(?:INSERT(?: OR \w+)? INTO|UPDATE\s+\w+\s+SET|DELETE FROM|CREATE TABLE|ALTER TABLE)\b/i.test(corps)) {
      ecrituresTrouvees.push(methode[1]);
    }
  }
}
assert.deepEqual(ecrituresTrouvees.sort(), ecrituresSQL.sort());
console.log(`L2 — ${ecrituresSQL.length} méthodes avec SQL d’écriture recensées dans le Coffre commun et ses outils.`);

for (const geste of Object.keys(ECRITURES_AB)) {
  assert.equal(INVENTAIRE_L2[geste], "refus", `${geste} : refusé par défaut`);
  assert.equal(ecritureOuverte({ MODE_TEST: "1", BASE_ESSAI: "recette-lot-b" }, geste), true);
  for (const env of [{}, { MODE_TEST: "1" }, { BASE_ESSAI: "recette-lot-b" }, { MODE_TEST: "0", BASE_ESSAI: "recette-lot-b" },
    ...["principal", "recette-a4", "recette-a5", "recette-validation", "recette-lot-b "].map((base) => ({ MODE_TEST: "1", BASE_ESSAI: base }))]) {
    assert.equal(ecritureOuverte(env, geste), false, `${geste} : ${JSON.stringify(env)}`);
  }
}
// Suivi : même par appel direct au Coffre, rien ne s'écrit hors des deux gestes et du chantier ouverts.
const ecritsSuivi = [], base = new Proxy({}, { get: (_, methode) => (...valeurs) => { ecritsSuivi.push([methode, ...valeurs]); } });
const coffreSuivi = (action, nom = "recette-lot-b") => environnementLecture({ MODE_TEST: "1", BASE_ESSAI: nom, COFFRE: { idFromName: (n) => n, get: () => base } }, "POST /suivi", action).COFFRE.get("base");
const alpha = { id: "p", chantier: "essaiaaa0001" }, beta = { id: "p", chantier: "essaiaaa0002" };
coffreSuivi("modifier").suiviEcrire(alpha); coffreSuivi("initialiser").ecrireLot("a", {}, [["suiviEcrire", [alpha]], ["suiviNoter", ["p", alpha.chantier]]]);
assert.equal(ecritsSuivi.length, 2);
for (const interdit of [
  () => coffreSuivi("modifier").suiviEcrire(beta), () => coffreSuivi("modifier").suiviEcrire(), () => coffreSuivi("modifier").suiviNoter("p", beta.chantier),
  ...["creer", "supprimer", "modele", "retenue", "restitution", "", undefined].map((action) => () => coffreSuivi(action).suiviEcrire(alpha)),
  () => coffreSuivi("modifier").ecrireLot("a", {}, [["suiviEcrire", [alpha]], ["suiviNoter", ["p", beta.chantier]]]), () => coffreSuivi("modifier").ecrireLot("a", {}, []),
  () => coffreSuivi("modifier").ecrireLot("a", {}, [["suiviEcrire", [alpha]], ["suiviRetenue", ["p", "{}"]]]),
  ...["suiviSupprimer", "suiviRetenue", "ecrireReglage", "ecrirePartage", "noter", "ecrireCompte"].map((methode) => () => coffreSuivi("modifier")[methode]("p")),
  () => coffreSuivi("modifier", "recette-validation").suiviEcrire(alpha),
]) assert.throws(interdit, /indisponible en recette/, String(interdit));
assert.equal(ecritsSuivi.length, 2);
console.log("L2 — Suivi : deux gestes sur le chantier Alpha ; tout autre appel direct refusé.");
const appelsLotB = [];
const vueLecture = environnementLecture({ COFFRE: { idFromName: (nom) => nom, get: () => ({ lotB: (...args) => appelsLotB.push(args) }) } }, "lecture").COFFRE.get("base");
vueLecture.lotB("compte", "/rapports-lot-b", "GET", "corps ignoré");
assert.throws(() => vueLecture.lotB("compte", "/rapports-lot-b", "POST", {}), /non autorisée/);
vueLecture.lotB("compte", "/pointages-lot-b", "GET", { du: "2026-12-01", action: "verifier" });
assert.deepEqual(appelsLotB, [["compte", "/rapports-lot-b", "GET", { du: undefined, au: undefined }], ["compte", "/pointages-lot-b", "GET", { du: "2026-12-01", au: undefined }]]);
console.log("L2 — Lot B : lecture transmise sans corps, écriture refusée même par appel direct.");

const scriptPath = resolve(process.argv[2] ?? "../.l1-build/entree-essai.js");
const construit = await readFile(scriptPath, "utf8");
const classeCoffre = construit.match(/\b(Coffre\d*) as Coffre\b/)?.[1];
assert.ok(classeCoffre, "Classe du Coffre de recette exportée");
const empreinteSession = (valeur) => createHash("sha256").update(valeur).digest("hex");
const active = "session-fictive-active-1234";
const expiree = "session-fictive-expiree-1234";
const origine = "https://sigma-test.sobhi-elmarouani.workers.dev";
const script = construit.replace(/\b(Coffre\d*) as Coffre\b/, "$1 as originalCoffre")
  .replace(/\b(entree_essai_default) as default\b/, "$1 as original") + `
  export class CoffreBanc extends ${classeCoffre} {
    preparer() {
      const email = "direction@example.invalid";
      this.ecrireCompte(email, "Direction fictive", "direction", true, "{}");
      this.creerSession("${empreinteSession(active)}", email, Date.now() + 3600000);
      this.creerSession("${empreinteSession(expiree)}", email, Date.now() - 3600000);
      this.ecrireReglage("proactif:programme:reglages", JSON.stringify({
        actif: true, utilisateurs: { [email]: { heure: "00:00", jours: [0, 1, 2, 3, 4, 5, 6], feries: true } },
      }));
      this.ecrirePartage("chantiers", JSON.stringify([{ id: "chantier-fictif", nom: "Fictif", lieu: "Commune fictive" }]), email);
    }
    mesurer() {
      return this.sql.exec("SELECT total_changes() AS changements, (SELECT count(*) FROM sessions) AS sessions, (SELECT count(*) FROM briefings) AS briefings, (SELECT count(*) FROM conso) AS conso, (SELECT count(*) FROM demandes) AS demandes").toArray()[0];
    }
  }
  export default {
    ...entree_essai_default,
    async fetch(requete, env, ctx) {
      const chemin = new URL(requete.url).pathname;
      if (chemin === "/_banc/preparer" || chemin === "/_banc/mesurer") {
        const base = env.COFFRE.get(env.COFFRE.idFromName(${JSON.stringify(baseEssai)}));
        if (chemin === "/_banc/preparer") await base.preparer();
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
  const worker = await banc.getWorker();
  const appeler = (chemin, methode = "GET", corps, jeton = active) => banc.dispatchFetch(origine + chemin, {
    method: methode,
    headers: { Origin: origine, Authorization: `Bearer ${jeton}`, "Content-Type": "application/json" },
    body: corps,
  });
  const avant = await (await appeler("/_banc/preparer")).json();
  const pieges = JSON.stringify({
    action: "importer", texte: "[ESSAI] adresse, téléphone, IBAN et numéro d’entreprise",
    email: "temoin@example.invalid", telephone: "0612345678",
    iban: "FR7612345678901234567890123", siret: "12345678901234", adresse: "123 rue Exemple",
    photo: "contenu-fictif", fichier: "document-fictif.pdf",
    phrase: "Phrase fictive", etat: "TRACEUR_ETAT", historique: "TRACEUR_HISTORIQUE", ville: "TRACEUR_VILLE",
  });
  for (const [cle, regle] of Object.entries(INVENTAIRE_L2)) {
    if (regle !== "refus") continue;
    const [methode, chemin] = cle.split(" ");
    // Dans la base des lots A et B, ces gestes sont ouverts et contrôlés par ecritures-ab.mjs ; sans session, rien ne passe.
    if (ecritureOuverte({ MODE_TEST: "1", BASE_ESSAI: baseEssai }, cle)) {
      assert.equal((await appeler(chemin, methode, pieges, "session-inconnue-0123456789")).status, 401, cle);
      continue;
    }
    const r = await appeler(chemin, methode, methode === "POST" ? pieges : undefined);
    assert.equal(r.status, 403, cle);
    assert.doesNotMatch(await r.text(), /TRACEUR|temoin@example|0612345678/);
  }
  for (const chemin of ["/essai/restaurer", "/restore", "/essai/import", "/route-inconnue"]) {
    assert.equal((await appeler(chemin, "POST", pieges)).status, 404);
  }
  for (const methode of ["GET", "POST", "OPTIONS"]) {
    assert.equal((await appeler("/essai/p3/comptes", methode)).status, 404);
  }
  // L4 : l'assistant est ouvert en simulation ; un corps illisible est réduit à une phrase vide et refusé
  // avant toute écriture ou tout appel à l'IA simulée.
  // Dans la base des lots A et B, toute fonction IA est coupée avant même la lecture du corps.
  const iaCoupee = baseEssai === "recette-lot-b";
  assert.equal((await appeler("/assistant", "POST", "{invalide")).status, iaCoupee ? 503 : 400, "Corps illisible : phrase vide, aucun appel");
  console.log("L2 — Refus des écritures, imports et contenus piégés sans décodage ni transmission.");
  for (const [cle, regle] of Object.entries(INVENTAIRE_L2)) {
    if (regle !== "lecture") continue;
    const chemin = cle.slice(4);
    const r = await appeler(chemin === "/agenda-commun" ? chemin + "?du=2026-12-14&au=2026-12-20" : chemin);
    const j = await r.json();
    // Ce compte est une Direction : le lot B lui est refusé ; hors de sa base, il n'existe pas.
    if (/-lot-[bc]$/.test(chemin)) assert.equal(r.status, baseEssai !== "recette-lot-b" ? 404 : chemin === "/equipes-lot-b" ? 200 : 403, chemin); // la Direction tient les équipes
    else if (chemin === "/briefing" && iaCoupee) assert.equal(r.status, 503, chemin);
    else if (chemin.startsWith("/agenda/")) assert.equal(r.status, 503, chemin);
    else if (chemin.endsWith("/historique") || chemin === "/analytique/pdf") assert.ok(r.status < 500, chemin);
    else assert.equal(r.status, 200, chemin);
    if (chemin === "/briefing" && !iaCoupee) assert.equal(j.briefing, null);
    if (chemin === "/conso") assert.equal(j.reglages_programme.actif, false);
  }
  assert.equal((await appeler("/session", "GET", undefined, expiree)).status, 401);
  assert.deepEqual(await (await appeler("/_banc/mesurer")).json(), avant);
  console.log("L2 — Lectures métier, mesures et session expirée sans changement SQLite.");
  for (let i = 0; i < 72; i++) {
    await worker.scheduled({ scheduledTime: Date.UTC(2026, 11, 14, 3, i * 5), cron: "*/5 3-8 * * *" });
  }
  assert.deepEqual(await (await appeler("/_banc/mesurer")).json(), avant);
  assert.equal(sorties, 0);
  console.log("L2 — 72 passages planifiés malgré un réglage actif en base : 0 changement SQLite, 0 sortie.");
  assert.deepEqual(await (await appeler("/sessions/fermer", "POST")).json(), { ok: true, fermees: 0 });
  assert.equal((await appeler("/session")).status, 200);
  assert.equal((await appeler("/deconnexion", "POST")).status, 200);
  assert.equal((await appeler("/session")).status, 401);
  const apresDeconnexion = await (await appeler("/_banc/mesurer")).json();
  // deux lignes : la session expirée du même compte, effacée par la fermeture des autres connexions, puis la session active
  assert.deepEqual(apresDeconnexion, { ...avant, sessions: avant.sessions - 2, changements: avant.changements + 2 });
  console.log("L2 — Déconnexion explicite : seulement la révocation de la session concernée.");
} finally {
  await banc.dispose();
}
