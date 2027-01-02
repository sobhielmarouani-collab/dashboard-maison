// Test de non-régression du serveur SIGMA. Données entièrement fictives. Lancement : npm test (dans serveur/).
// Comptes déjà en place le jour d'une mise en ligne (décisions 50 et 52), pour TOUS les profils :
//   - un compte créé par la version précédente garde exactement ses droits d'avant ;
//   - il ne reçoit aucune permission nouvelle tant que la direction n'a pas enregistré sa fiche avec la page actuelle ;
//   - il ne perd rien non plus : qui avait le droit « finances » garde exactement les gestes qu'il permettait (consulter,
//     importer, corriger, valider, supprimer), sans la validation comptable ni l'autorisation de paiement, qui n'existaient pas ;
//   - chaque permission nouvelle s'accorde une par une, et n'ouvre que ce qu'elle nomme ;
//   - une page plus ancienne restée ouverte ne peut rien accorder, ni rien effacer.
// Tout passe par la vraie porte d'entrée du serveur : listes, détail, fichier d'origine, historique, actions.
import assert from "node:assert/strict";
const serveur = (await import(new URL("../src/index.js", import.meta.url).href)).default;
const { droitsDe, DROITS, NOUVEAUX, aConfigurer, ACCORDABLES, HERITES_FINANCES } = await import(new URL("../src/comptes.js", import.meta.url).href);
const { evaluerAlertes } = await import(new URL("../src/alertes.js", import.meta.url).href);

/*
 * Les droits de la version en production, profil par profil : la référence à ne pas dépasser sans décision.
 * Recopiés de la table des droits de la production ; si un droit d'origine change d'office, ce test doit échouer.
 */
const AVANT = {
  conducteur: ["chantiers", "affectations", "livraisons"],
  secretaire: ["facturation", "administratif", "documents", "personnel_admin"],
  chef: ["chantiers", "affectations", "livraisons"],
};
const ORIGINE = ["administration", "finances", "actualites", "facturation", "montants", "administratif", "documents", "personnel_admin", "chantiers", "affectations", "livraisons"];
assert.deepEqual(Object.keys(DROITS).filter((k) => !DROITS[k].nouveau), ORIGINE, "les droits d'origine sont ceux de la production, dans le même ordre");
assert.deepEqual(NOUVEAUX, ["an_consultation", "an_import", "an_saisie", "an_avis", "an_validation", "an_comptable", "an_paiement", "an_suppression", "suivi_admin", "prorata", "appels_offres", "communication"], "liste des permissions nouvelles");
for (const cle of NOUVEAUX) assert.deepEqual(DROITS[cle].par_defaut, [], `${cle} : jamais accordée d'office, à aucun profil`);
// une case « Facturation » cochée pour un conducteur avant que la fenêtre lui soit ouverte ne vaut pas accord
assert.equal(droitsDe("conducteur", { _revu: true, facturation: true, montants: true }).facturation, false, "ancienne case : fenêtre fermée");
assert.equal(droitsDe("conducteur", { _revu: true, facturation: true, _facturation_decidee: true }).facturation, true, "décidée par la direction : ouverte");
assert.equal(droitsDe("secretaire", { _revu: true }).facturation, true, "la secrétaire garde son droit d'avant");
for (const [profil, attendus] of Object.entries(AVANT)) {
  const d = droitsDe(profil, {});
  assert.deepEqual(Object.keys(d).filter((k) => d[k]), attendus, `${profil} : exactement ses droits d'avant, rien de plus`);
}
assert.ok(Object.values(droitsDe("direction")).every(Boolean), "la direction a tout");

const ANCIEN = "{}"; // tel que la version précédente l'a écrit : aucun réglage
const COMPTES = {
  "cond@example.com": { profil: "conducteur", droits: ANCIEN },
  "sec@example.com": { profil: "secretaire", droits: ANCIEN },
  "chef@example.com": { profil: "chef", droits: JSON.stringify({ _chantiers: ["c1aaaaaa"] }) },
  // exceptions déjà accordées par la direction avec la version précédente : conservées telles quelles
  "cond-finances@example.com": { profil: "conducteur", droits: JSON.stringify({ finances: true }) },
  "sec-montants@example.com": { profil: "secretaire", droits: JSON.stringify({ montants: true, documents: false }) },
};
const PARTAGE = {
  chantiers: [{ id: "c1aaaaaa", nom: "[ESSAI] Opération A", lieu: "Ville A" }, { id: "c2aaaaaa", nom: "[ESSAI] Opération B", lieu: "Ville B" }],
  livraisons: [{ chantier: "[ESSAI] Opération A", materiaux: "Béton", fournisseur: "[ESSAI] Fournisseur A", date: "2026-11-20" }],
};
const ligne = (chantier, ht) => ({ libelle: "[ESSAI] ligne", ht, chantier, categorie: "Béton", confiance: "sur" });
const facture = (id, lignes, ht, ttc) => ({ id, hash: "h" + id, fichier: id + ".pdf", taille: 30, fournisseur: "[ESSAI] Fournisseur A", cle: "essaifournisseura", numero: "N-" + id, date: "2026-11-15", type: "facture", total_ht: ht, total_ttc: ttc, etat: "a_valider", auto: 0, motifs: "[]", lignes: JSON.stringify(lignes), remarque: "[ESSAI] remarque interne", cree: 1, maj: 1, par: "essai", suivi: "{}" });
const FACTURES = {
  fa1entiere: facture("fa1entiere", [ligne("c1aaaaaa", 600), ligne("c1aaaaaa", 400)], 1000, 1200),
  fa2mixte00: facture("fa2mixte00", [ligne("c1aaaaaa", 300), ligne("c2aaaaaa", 700)], 1000, 1200),
  fa3autre00: facture("fa3autre00", [ligne("c2aaaaaa", 500)], 500, 600),
};
const PIECES = [{ id: "p1aaaaaaaa", chantier: "c1aaaaaa", type: "marche", libelle: "[ESSAI] Marché", tiers: "", etat: "signe", date: "2026-11-01", echeance: "", prevue: "", effective: "", lien: "", drive_id: "", note: "", cree: 1, modifie: 1, par: "essai", retenue: "{}" }];
const journal = [], ALERTES = [], AVIS = [], REG = {};
const T0 = Date.parse("2026-11-01T10:00:00Z"); let horloge = T0; // date de dernière modification des fiches
let courant = null, entreDeux = null, lectures = 0;
const base = {
  lireSession: async () => courant,
  // « entreDeux » simule un autre enregistrement qui arrive juste après la lecture de la fiche et avant son écriture
  lireCompte: async (e) => { const l = COMPTES[e] ? { email: e, nom: "Essai", actif: 1, modifie: T0, ...COMPTES[e] } : null; if (entreDeux) { const f = entreDeux; entreDeux = null; f(); } return l; },
  listerComptes: async () => Object.entries(COMPTES).map(([email, c]) => ({ email, nom: "Essai", actif: 1, cree: 1, modifie: T0, ...c })),
  // comme le vrai coffre : avec « attendu », vérification et écriture d'un seul geste ; refus sans rien écrire si la fiche a changé
  ecrireCompte: async (email, nom, profil, actif, droits, attendu) => { if (attendu !== undefined && (COMPTES[email] ? COMPTES[email].modifie ?? T0 : null) !== attendu) return false; COMPTES[email] = { profil, droits, actif: actif ? 1 : 0, nom, modifie: ++horloge }; return true; },
  noter: async (qui, action, detail) => { journal.push(`${action} · ${detail}`); },
  lirePartage: async (c) => (PARTAGE[c] ? { valeur: JSON.stringify(PARTAGE[c]), modifie: 1 } : null),
  anLireFiches: async () => [], anListerRegles: async () => [], lireReglage: async (c) => REG[c] ?? null, ecrireReglage: async (c, v) => { REG[c] = v; },
  // alertes et notifications en mémoire : le même coffre sert aux routes et au calcul, comme en vrai
  alertesLister: async (pour) => ALERTES.filter((x) => !pour || x.pour === pour).map((x) => ({ ...x })),
  alerteEcrire: async (x) => { const i = ALERTES.findIndex((y) => y.cle === x.cle && y.pour === x.pour); if (i >= 0) ALERTES[i] = { ...ALERTES[i], ...x }; else ALERTES.push({ ...x }); },
  creerAvis: async (pour, texte) => { AVIS.push({ pour, texte }); },
  alerteLire: async (cle, pour) => { const x = ALERTES.find((y) => y.cle === cle && y.pour === pour); return x ? { ...x } : null; },
  besoinsComptes: async (cle, adresses, maintenant) => { let avant = {}; try { avant = JSON.parse(REG[cle] || "{}"); } catch {} const suite = {}; for (const x of adresses) suite[x] = avant[x] > 0 ? avant[x] : maintenant; REG[cle] = JSON.stringify(suite); return suite; },
  anListerFactures: async () => ({ factures: Object.values(FACTURES), suite: null }), anLireFacture: async (id) => { lectures++; return FACTURES[id] || null; },
  anLireFichier: async () => ["JVBERi0xLjQK"], anLireHistorique: async () => [{ quand: 1, qui: "essai", action: "Importée", detail: "" }],
  suiviLister: async () => PIECES, suiviLire: async (id) => PIECES.find((p) => p.id === id) || null, suiviHistorique: async () => [],
  listerTaches: async () => [], lireTaches: async () => [],
};
const coffre = new Proxy(base, { get: (o, cle) => o[cle] || (async () => null) });
const env = { ORIGINES_AUTORISEES: "https://essai.example", ADRESSES_AUTORISEES: "patron@example.com", ANTHROPIC_API_KEY: "k", COFFRE: { idFromName: () => "id", get: () => coffre } };
async function appel(chemin, email, corps) {
  courant = email;
  const init = { method: corps ? "POST" : "GET", headers: { Origin: "https://essai.example", Authorization: "Bearer " + "a".repeat(40) } };
  if (corps) { init.body = JSON.stringify(corps); init.headers["Content-Type"] = "application/json"; }
  const r = await serveur.fetch(new Request("https://serveur.example" + chemin, init), env, { waitUntil() {} });
  let json = null; try { json = await r.json(); } catch {}
  return { statut: r.status, json };
}
const IDS = Object.keys(FACTURES);
const fiche = (email) => JSON.parse(COMPTES[email].droits || "{}");
// la page actuelle de gestion des comptes (formulaire 2) ; « ancienne » = une page d'une version précédente restée ouverte
// elle envoie la version de la fiche qu'elle a affichée (« vu »), lue comme le ferait la liste des comptes
const vu = (email) => (COMPTES[email] ? COMPTES[email].modifie ?? T0 : null);
const page = async (corps) => {
  const r = await appel("/comptes", "patron@example.com", { formulaire: 2, vu: vu(corps.email), nom: "Essai", actif: true, ...corps });
  assert.equal(r.statut, 200, JSON.stringify(r.json));
  // la réponse confirme ce qui a été écrit : numéro de formulaire, adresse, version de la fiche relue, état actif, décision ou non
  const w = r.json.enregistre, e = corps.email.toLowerCase();
  assert.deepEqual([r.json.formulaire, w.email, w.modifie, w.actif, typeof w.decision], [2, e, COMPTES[e].modifie, COMPTES[e].actif !== 0, "boolean"], "confirmation de l'enregistrement");
  return r;
};
// une ancienne page (ou une demande directe sans le numéro de formulaire actuel) : toujours refusée, rien n'est écrit, rien n'est lu
const ancienne = async (corps) => { const image = JSON.stringify(COMPTES), n = journal.length; const r = await appel("/comptes", "patron@example.com", { nom: "Essai", actif: true, ...corps }); assert.equal(r.statut, 409, JSON.stringify(corps).slice(0, 90)); assert.equal(r.json.erreur, "Cette page de gestion des comptes est d'une version ancienne : rien n'a été enregistré. Rechargez la page, puis recommencez."); assert.deepEqual([r.json.code, r.json.formulaire], ["page_ancienne", 2], "le refus porte un code que la page reconnaît, et le numéro attendu"); assert.equal(JSON.stringify(COMPTES), image, "aucune fiche touchée"); assert.equal(journal.length, n, "rien au journal"); return r; };
// état d'une fiche tel qu'un code plus ancien l'aurait laissé (retour arrière) : écrit directement, sans passer par la route
const commeAvant = (email, profil, droits = {}) => { COMPTES[email] = { profil, droits: JSON.stringify(droits), modifie: ++horloge }; };
const ACTIONS = ["importer", "facture", "soumettre", "reprendre", "retourner", "appliquer", "ecarter", "comptable", "paiement", "supprimer", "etat", "avis", "proposer", "chantier", "parametres", "regle_supprimer"];

// ===== 1. Sans aucun geste de la direction : chaque compte a ses droits d'avant, et rien de nouveau =====
for (const email of ["cond@example.com", "sec@example.com", "chef@example.com", "cond-finances@example.com", "sec-montants@example.com"]) {
  const profil = COMPTES[email].profil, s = await appel("/session", email);
  assert.equal(s.statut, 200);
  assert.deepEqual(s.json.droits, droitsDe(profil, fiche(email)), `${email} : droits annoncés`);
  // aucune permission nouvelle — sauf, pour qui avait « finances », les gestes que ce droit permettait déjà en production
  const herites = email === "cond-finances@example.com" ? HERITES_FINANCES : [];
  for (const cle of NOUVEAUX) assert.equal(s.json.droits[cle], herites.includes(cle), `${email} : ${herites.includes(cle) ? "droit d'avant conservé" : "aucune permission nouvelle"} (${cle})`);
  for (const cle of AVANT[profil]) if (!(cle in fiche(email))) assert.equal(s.json.droits[cle], true, `${email} : garde ${cle}`);
  // les modules nouveaux lui restent fermés, quelle que soit l'adresse essayée
  if (!s.json.droits.finances) {
    assert.equal((await appel("/analytique", email)).statut, 403, `${email} : gestion analytique fermée`);
    for (const id of [...IDS, "inexistante"]) {
      assert.equal((await appel("/analytique/pdf?id=" + id, email)).statut, 403, `${email} : fichier ${id}`);
      assert.equal((await appel("/analytique/historique?id=" + id, email)).statut, 403, `${email} : historique ${id}`);
    }
    for (const action of [...ACTIONS, "inconnue"]) assert.equal((await appel("/analytique", email, { action, id: "fa1entiere", sens: "favorable", etat: "rejetee" })).statut, 403, `${email} : action ${action}`);
  }
  for (const chemin of ["/suivi", "/suivi/historique?id=p1aaaaaaaa"]) assert.equal((await appel(chemin, email)).statut, 403, `${email} : ${chemin}`);
  assert.equal((await appel("/suivi", email, { action: "creer", chantier: "c1aaaaaa", type: "marche", libelle: "x" })).statut, 403, `${email} : écriture dans le suivi`);
  for (const chemin of ["/comptes", "/journal", "/conso"]) assert.equal((await appel(chemin, email)).statut, 403, `${email} : ${chemin}`);
}
// le droit « administratif » d'origine de la secrétaire n'ouvre pas le suivi des pièces de chantier, qui est une permission nouvelle
assert.equal(droitsDe("secretaire", {}).administratif, true); assert.equal(droitsDe("secretaire", {}).suivi_admin, false);
// ce qui existait déjà est conservé : le droit « finances » accordé avant garde sa lecture d'ensemble de l'analytique
assert.equal((await appel("/analytique", "cond-finances@example.com")).json.factures.length, 3, "finances accordé avant : inchangé");
{
  // … et tous les gestes que « finances » permettait en production : aucun n'est refusé pour une question de droit ;
  // la validation comptable et l'autorisation de paiement, nées avec les permissions nouvelles, ne lui sont pas données
  const e = "cond-finances@example.com";
  assert.deepEqual(HERITES_FINANCES, ["an_consultation", "an_import", "an_saisie", "an_validation", "an_suppression"]);
  for (const action of ["importer", "facture", "soumettre", "retourner", "etat", "chantier", "parametres"]) assert.notEqual((await appel("/analytique", e, { action, id: "fa1entiere", etat: "inconnu", motif: "" })).statut, 403, `finances d'avant : ${action} reste permis`);
  for (const action of ["comptable", "paiement", "avis", "proposer"]) assert.equal((await appel("/analytique", e, { action, id: "fa1entiere", sens: "favorable" })).statut, 403, `finances d'avant : ${action} n'existait pas, n'est pas donné`);
  assert.equal((await appel("/analytique/pdf?id=fa3autre00", e)).statut, 200);
  const f = (await appel("/comptes", "patron@example.com")).json.comptes.find((c) => c.email === e);
  assert.deepEqual(f.herites, HERITES_FINANCES, "la fiche dit à la direction quels droits d'avant sont en jeu");
  assert.deepEqual(f.incompatibles, ["an_import", "an_saisie", "an_validation", "an_suppression"], "et lesquels ne font pas partie du profil conducteur");
  const sans = (await appel("/comptes", "patron@example.com")).json.comptes.find((c) => c.email === "sec@example.com");
  assert.deepEqual([sans.herites, sans.incompatibles], [[], []]);
  // une secrétaire qui avait « finances » : mêmes droits d'avant, tous compatibles avec son profil
  COMPTES["sec-finances@example.com"] = { profil: "secretaire", droits: JSON.stringify({ finances: true }) };
  const d = (await appel("/session", "sec-finances@example.com")).json.droits;
  assert.deepEqual(NOUVEAUX.filter((k) => d[k]), HERITES_FINANCES);
  const fs = (await appel("/comptes", "patron@example.com")).json.comptes.find((c) => c.email === "sec-finances@example.com");
  assert.deepEqual([fs.herites, fs.incompatibles], [HERITES_FINANCES, []]);
  // un droit « finances » retiré avant (exception à false) ne donne évidemment rien ; un chef n'hérite de rien
  assert.deepEqual(NOUVEAUX.filter((k) => droitsDe("secretaire", { finances: false })[k]), []);
  assert.deepEqual(NOUVEAUX.filter((k) => droitsDe("chef", { finances: true })[k]), []);
}
assert.deepEqual([(await appel("/session", "sec-montants@example.com")).json.droits.montants, (await appel("/session", "sec-montants@example.com")).json.droits.documents], [true, false], "exceptions d'avant conservées");

// ===== 2. La direction voit ce qui reste à configurer : liste, une alerte par compte, rien pour le chef =====
const coffreAlertes = coffre;
const aConf = () => ALERTES.filter((x) => x.categorie === "compte_a_configurer");
const ouvertes = () => aConf().filter((x) => ["nouvelle", "lue", "reportee"].includes(x.etat)).map((x) => x.objet).sort();
const unique = () => assert.equal(new Set(ouvertes()).size, ouvertes().length, "jamais deux alertes ouvertes pour le même compte : " + ouvertes());
{
  const liste = (await appel("/comptes", "patron@example.com")).json;
  const par = Object.fromEntries(liste.comptes.map((c) => [c.email, c]));
  assert.deepEqual([par["cond@example.com"].a_configurer, par["sec@example.com"].a_configurer, par["chef@example.com"].a_configurer, par["patron@example.com"].a_configurer], [true, true, false, undefined], "conducteur et secrétaire à configurer ; chef et direction non concernés");
  assert.deepEqual(par["cond@example.com"].portee, { tous: false, a_confirmer: true, chantiers: [] });
  assert.ok(liste.droits.an_import.nouveau && !liste.droits.facturation.nouveau, "la page sait quelles permissions sont nouvelles");
  assert.deepEqual(liste.accordables, ACCORDABLES, "… et lesquelles s'accordent à chaque profil");
  assert.deepEqual(ACCORDABLES.conducteur, ["an_consultation", "an_avis", "suivi_admin", "prorata", "appels_offres", "communication"], "conducteur : ni importation, ni affectation, ni validation, ni comptable, ni paiement, ni suppression");
  assert.ok(!ACCORDABLES.chef && !ACCORDABLES.secretaire.includes("an_avis"));
  assert.equal(aConfigurer("chef", {}), false); assert.equal(aConfigurer("direction", {}), false);

  // une alerte par compte actif à configurer, pour la direction seulement
  let bilan = await evaluerAlertes(env, coffreAlertes, Date.parse("2026-12-07T08:00:00Z"));
  assert.deepEqual(ouvertes(), ["cond-finances@example.com", "cond@example.com", "sec-finances@example.com", "sec-montants@example.com", "sec@example.com"], "une alerte par compte actif à configurer : " + JSON.stringify(bilan));
  assert.ok(aConf().every((x) => x.pour === "patron@example.com"), "pour la direction seulement");
  // ni nom ni adresse dans le texte de l'alerte ; l'écran de la direction retrouve le compte par « objet »
  for (const x of aConf()) { assert.match(x.titre, /^Permissions à configurer : un compte (conducteur de travaux|secrétaire de direction et comptable)$/); assert.ok(!/@|Essai/.test(x.titre + x.detail)); }
  // rien n'est écrit dans les notifications, seul chemin par lequel une alerte atteint l'assistant
  assert.deepEqual(AVIS, [], "aucune notification écrite pour cette catégorie");
  // ancienneté : comptée du jour où le besoin est constaté, pas de la date de la fiche (ici vieille de plus d'un mois)
  assert.ok(aConf().every((x) => x.niveau === "important" && x.echeance === "2026-12-07" && x.jalon === "0"), "naît « importante », jamais « urgente » d'emblée");
  bilan = await evaluerAlertes(env, coffreAlertes, Date.parse("2026-12-07T09:00:00Z"));
  assert.deepEqual([bilan.creees, bilan.rappels, aConf().length], [0, 0, 5], "second calcul : rien de neuf, aucune alerte en double");
  // elle n'atteint personne d'autre : ni par /alertes ni par la session
  for (const e of ["cond@example.com", "sec@example.com", "chef@example.com", "cond-finances@example.com"]) assert.ok(!JSON.stringify((await appel("/alertes", e)).json).includes("configurer"), `${e} ne reçoit pas cette alerte`);
  const vueDir = (await appel("/alertes", "patron@example.com")).json;
  assert.equal(vueDir.alertes.filter((x) => x.categorie === "compte_a_configurer").length, 5, "la direction les lit dans ses alertes, sans passer par l'écran d'une secrétaire");
  // un compte désactivé ne garde pas d'alerte ouverte ; réactivé et toujours à configurer, il en retrouve une, une seule
  COMPTES["sec-montants@example.com"].actif = 0;
  await evaluerAlertes(env, coffreAlertes, Date.parse("2026-12-07T09:10:00Z"));
  assert.ok(!ouvertes().includes("sec-montants@example.com"), "compte désactivé : alerte close");
  delete COMPTES["sec-montants@example.com"].actif;
  await evaluerAlertes(env, coffreAlertes, Date.parse("2026-12-07T09:20:00Z"));
  assert.ok(ouvertes().includes("sec-montants@example.com"), "compte réactivé, toujours à configurer : de nouveau signalé");
  unique();
  assert.ok((await appel("/comptes", "patron@example.com")).json.comptes.find((c) => c.email === "sec-montants@example.com").a_configurer, "il reste signalé dans la liste des comptes tant que sa fiche n'est pas enregistrée");
}

// ===== 3. Une page plus ancienne restée ouverte, ou une demande directe sans le numéro de formulaire : refusée, toujours =====
{
  const { FORMULAIRE } = await import(new URL("../src/comptes.js", import.meta.url).href);
  const liste = (await appel("/comptes", "patron@example.com")).json;
  assert.equal(liste.formulaire, FORMULAIRE);
  // la page actuelle et le serveur portent le même numéro : si l'un change sans l'autre, ce test le dit
  const { readFileSync } = await import("node:fs");
  assert.ok(readFileSync(new URL("../../index.html", import.meta.url), "utf8").includes(`var FORMULAIRE_PAGE=${FORMULAIRE};`), "la page porte le numéro de formulaire que le serveur attend");
  // garde-fous d'affichage (défauts déjà rencontrés, que le contrôle de syntaxe de la page ne voit pas)
  {
    const accueil = readFileSync(new URL("../../index.html", import.meta.url), "utf8"), analytique = readFileSync(new URL("../../analytique.html", import.meta.url), "utf8");
    // une règle générale de la page barre et grise « case cochée + span » : le libellé d'un droit ne doit jamais être un span placé juste après sa case
    assert.match(accueil, /input:checked\+span\{[^}]*line-through/, "la règle générale existe toujours");
    const ligne = accueil.slice(accueil.indexOf("function ligne(k,note,couleur)"), accueil.indexOf("function majHorsProfil"));
    assert.ok(ligne.includes('data-droit="') && !/<input type="checkbox" data-droit=[^>]*> ?<span/.test(ligne) && /margin-top:2px"> <div>/.test(ligne), "droit coché : jamais barré");
    // la page analytique recopie « vue » : sans cela, ni la note de vue limitée ni le bon titre ne s'affichent
    assert.ok(analytique.includes("if(typeof j.vue==='string') D.vue=j.vue;") && analytique.includes("[D.vue]") && analytique.includes("D.vue==='chantiers'"), "la page analytique lit la vue donnée par le serveur");
    // le message d'un refus est placé en tête de la fiche, et la case « finances » d'un conducteur n'existe que s'il le détient déjà
    assert.ok(accueil.includes('<p id="cp-avis" hidden role="alert"') && accueil.includes("k==='finances'&&p==='conducteur'&&!finAvant"));
    // enregistrement : le numéro de formulaire et la version affichée partent toujours ; la compatibilité est vérifiée avant l'envoi ;
    // « Compte enregistré » n'est écrit qu'après la confirmation du serveur ; le message d'un refus ramène la fiche en haut
    const enr = accueil.slice(accueil.indexOf("function enregistrerCompte(){"), accueil.indexOf("/* le refus porte un code") > 0 ? undefined : accueil.indexOf("function ouvrirCompte(k)"));
    assert.ok(enr.includes("var corps={formulaire:FORMULAIRE_PAGE,vu:cpVu,email:"), "la demande porte le numéro de formulaire et la version affichée");
    assert.ok(enr.indexOf("if(!compatible(v)){") > 0 && enr.indexOf("if(!compatible(v)){") < enr.indexOf("appelServeur('/comptes',{corps:corps})"), "compatibilité vérifiée avant l'envoi");
    assert.ok(enr.indexOf("if(!(compatible(j)&&w&&w.email===adresse&&typeof w.modifie==='number'&&w.actif===actif)){") > 0 && enr.indexOf("Compte enregistré.") > enr.indexOf("if(!(compatible(j)&&w"), "jamais « Compte enregistré » sans confirmation du serveur");
    assert.equal(accueil.split("'Compte enregistré.'").length - 1, 1, "un seul endroit écrit « Compte enregistré. »");
    assert.ok(/function avisFiche\(t\)\{[^}]*\$\('cp-msg'\)\.textContent=t; hautFiche\(\);/.test(accueil) && accueil.includes("if(e.scrollTop) e.scrollTop=0;"), "le message d'un refus est aussi écrit en bas et la fiche est ramenée en haut");
    // avertissement au changement de profil d'un compte « finances » ; cloche : une seule ligne pour tous les comptes à configurer
    assert.ok(accueil.includes("var perd=cpFiche&&cpFiche.profil!==p&&cpFiche.droits&&cpFiche.droits.finances===true;") && accueil.includes("(perd?'<b style=\"color:var(--orange)\">Changement de profil :"));
    assert.ok(accueil.includes("al.length+' comptes actifs ont des permissions à configurer'") && !accueil.includes("alertesDirection():[]).forEach(function(a){ l.push("));
    // la compatibilité se juge sur le numéro annoncé par le serveur, rien d'autre ; après une simple activation, jamais « Compte enregistré »
    assert.ok(accueil.includes("function compatible(j){ return !!j&&j.formulaire===FORMULAIRE_PAGE; }") && accueil.includes("$('cp-msg').textContent=w.decision?'Compte enregistré.':(actif?'Compte réactivé.':'Compte désactivé.')+' Aucune décision sur ses permissions n\\'a été enregistrée"));
    assert.ok(accueil.includes("return /^https:\\/\\//.test(b)?'<a href=") && accueil.includes("avisFiche((modif?'Rien n\\'a été enregistré : cette fiche a été modifiée entre-temps"), "lien d'urgence seulement en https ; refus pour fiche périmée dit en tête de fiche");
    assert.ok(accueil.includes("b.disabled=!ok; $('cp-bascule').hidden=ok;") && accueil.includes("if(z.code==='page_ancienne'){"), "bouton désactivé et bandeau quand page et serveur diffèrent");
  }
  // tout ce qu'une ancienne page pouvait faire est refusé : permissions, droits d'origine, nom, désactivation, profil, création
  lectures = 0;
  for (const corps of [
    { email: "sec@example.com", profil: "secretaire", droits: Object.fromEntries(NOUVEAUX.map((c) => [c, true])) },
    { email: "cond@example.com", profil: "conducteur", tous_chantiers: true, chantiers_an: ["c1aaaaaa"], droits: { an_avis: true, suivi_admin: true, communication: true } },
    { email: "cond@example.com", profil: "conducteur", droits: { _revu: true, _tous_chantiers: true, constructor: true, administration: true } },
    { email: "sec@example.com", profil: "secretaire", nom: "Autre", droits: { montants: true } },
    { email: "sec@example.com", profil: "secretaire", actif: false }, { email: "sec@example.com", profil: "secretaire", nom: "Encore" }, { email: "sec@example.com", profil: "secretaire", droits: {} },
    { email: "cond@example.com", profil: "conducteur", droits: { finances: true } }, { email: "sec@example.com", profil: "conducteur", droits: { finances: true } }, { email: "sec@example.com", profil: "direction" },
    { email: "neuf@example.com", profil: "conducteur", droits: { finances: true } }, { email: "neuf@example.com", profil: "secretaire" },
    { formulaire: 1, email: "sec@example.com", profil: "secretaire", droits: {} }, { formulaire: "2", email: "sec@example.com", profil: "secretaire", droits: {} }, { formulaire: [2], email: "sec@example.com", profil: "secretaire", droits: {} }, { formulaire: 3, email: "sec@example.com", profil: "secretaire", droits: {} }, { formulaire: null, email: "sec@example.com", profil: "secretaire", droits: {} },
    { email: ["sec@example.com"], profil: "secretaire" }, { profil: "secretaire" }, {},
  ]) await ancienne(corps);
  assert.ok(!COMPTES["neuf@example.com"], "aucune création par une ancienne page");
  assert.ok((await appel("/comptes", "patron@example.com")).json.comptes.find((c) => c.email === "sec@example.com").a_configurer, "toujours à configurer");
  // la fonction de contrôle elle-même refuse, même appelée sans passer par la route
  const { validerCompte, PageAncienne } = await import(new URL("../src/comptes.js", import.meta.url).href);
  assert.throws(() => validerCompte(env, { email: "sec@example.com", profil: "secretaire", droits: {} }, null), PageAncienne);
  // demandes illisibles : refusées avec un message lisible, rien n'est écrit
  for (const corps of [{ formulaire: 2, email: ["sec@example.com"], profil: "secretaire" }, { formulaire: 2, email: { toString: 1 }, profil: "secretaire" }, { formulaire: 2, email: "x".repeat(5000) + "@example.com", profil: "secretaire" }, { formulaire: 2, profil: "secretaire" }, { formulaire: 2, email: "cond@example.com", profil: "conducteur" }, { formulaire: 2, email: "cond@example.com", profil: "conducteur", portee: "tous" }, { formulaire: 2, email: "sec@example.com", profil: "secretaire" }, { formulaire: 2, email: "cond@example.com", profil: "conducteur", droits: {}, portee: { decision: "liste", chantiers: ["c1aaaaaa", "zz999999"] } }, { formulaire: 2, email: "cond@example.com", profil: "conducteur", portee: { decision: "oui" } }]) {
    const r = await appel("/comptes", "patron@example.com", typeof corps.email === "string" ? { ...corps, vu: vu(corps.email) } : corps);
    assert.equal(r.statut, 400, JSON.stringify(corps).slice(0, 80));
    assert.ok(!/Cannot|undefined|\[object/.test(r.json.erreur), "message lisible : " + r.json.erreur);
  }
  assert.deepEqual([fiche("cond@example.com"), fiche("sec@example.com")], [{}, {}], "aucune écriture après un refus");
}

// ===== 4. Secrétaire : chaque permission nouvelle s'accorde seule et n'ouvre que ce qu'elle nomme =====
{
  const sec = async (droits) => { await page({ email: "sec@example.com", profil: "secretaire", droits }); return (await appel("/session", "sec@example.com")).json.droits; };
  // fiche enregistrée sans rien cocher : décision prise, toujours rien de nouveau, ses droits d'avant intacts
  let d = await sec({});
  assert.deepEqual(fiche("sec@example.com"), { _revu: true });
  assert.deepEqual(Object.keys(d).filter((k) => d[k]), AVANT.secretaire, "rien de coché : exactement ses droits d'avant");
  assert.equal((await appel("/analytique", "sec@example.com")).statut, 403);
  assert.equal((await appel("/comptes", "patron@example.com")).json.comptes.find((c) => c.email === "sec@example.com").a_configurer, false, "décision enregistrée : plus à configurer");
  // l'alerte de la direction est close par l'enregistrement lui-même, sans attendre un calcul ni l'écran de quelqu'un
  assert.ok(!ouvertes().includes("sec@example.com"), "alerte close dès l'enregistrement de la fiche");
  assert.ok(ouvertes().includes("cond@example.com"), "les autres restent ouvertes");

  // consultation seule : lit tout, ne modifie rien
  d = await sec({ an_consultation: true });
  assert.deepEqual(NOUVEAUX.filter((k) => d[k]), ["an_consultation"]);
  let vue = await appel("/analytique", "sec@example.com");
  assert.deepEqual([vue.statut, vue.json.factures.length], [200, 3]);
  assert.deepEqual(vue.json.droits, { consultation: true, importer: false, saisie: false, avis: false, validation: false, comptable: false, paiement: false, suppression: false, finances: false });
  assert.equal((await appel("/analytique/pdf?id=fa1entiere", "sec@example.com")).statut, 200);
  lectures = 0;
  for (const action of ACTIONS) assert.equal((await appel("/analytique", "sec@example.com", { action, id: "fa1entiere", sens: "favorable", etat: "rejetee", pdf: "x", nom: "a.pdf" })).statut, 403, `consultation seule : ${action} refusée`);
  assert.equal(lectures, 0, "action refusée pour une question de droit : aucune facture n'est lue en base");
  assert.equal((await appel("/suivi", "sec@example.com")).statut, 403, "la consultation analytique n'ouvre pas le suivi administratif");

  // importation seule : peut importer, pas affecter ni soumettre, ni valider
  d = await sec({ an_import: true });
  assert.deepEqual(NOUVEAUX.filter((k) => d[k]), ["an_import"]);
  for (const action of ACTIONS.filter((x) => x !== "importer")) assert.equal((await appel("/analytique", "sec@example.com", { action, id: "fa1entiere", sens: "favorable", etat: "rejetee" })).statut, 403, `importation seule : ${action} refusée`);
  assert.notEqual((await appel("/analytique", "sec@example.com", { action: "importer" })).statut, 403, "importation seule : l'importation n'est pas refusée pour une question de droit");

  // affectation seule : ne peut pas importer, ni valider, ni comptabiliser, ni autoriser un paiement, ni supprimer
  d = await sec({ an_saisie: true });
  assert.deepEqual(NOUVEAUX.filter((k) => d[k]), ["an_saisie"]);
  for (const action of ["importer", "retourner", "comptable", "paiement", "supprimer", "avis", "proposer", "chantier", "parametres"]) assert.equal((await appel("/analytique", "sec@example.com", { action, id: "fa1entiere", sens: "favorable" })).statut, 403, `affectation seule : ${action} refusée`);
  assert.notEqual((await appel("/analytique", "sec@example.com", { action: "soumettre", id: "fa1entiere" })).statut, 403, "affectation : soumettre est permis");

  // l'autorisation de paiement est à la direction : cochée ou déjà écrite dans une fiche, elle ne donne rien
  d = await sec({ an_paiement: true });
  assert.deepEqual(NOUVEAUX.filter((k) => d[k]), []); assert.ok(!("an_paiement" in fiche("sec@example.com")));
  assert.equal(droitsDe("secretaire", { _revu: true, an_paiement: true }).an_paiement, false); assert.equal(droitsDe("direction").an_paiement, true);
  // validation analytique et validation comptable : deux permissions distinctes
  for (const [droit, permise, refusees] of [["an_validation", "retourner", ["importer", "comptable", "paiement", "supprimer"]], ["an_comptable", "comptable", ["importer", "soumettre", "retourner", "paiement", "supprimer"]]]) {
    d = await sec({ [droit]: true });
    assert.deepEqual(NOUVEAUX.filter((k) => d[k]), [droit]);
    for (const action of refusees) assert.equal((await appel("/analytique", "sec@example.com", { action, id: "fa1entiere" })).statut, 403, `${droit} seul : ${action} refusée`);
    assert.notEqual((await appel("/analytique", "sec@example.com", { action: permise, id: "fa1entiere", motif: "essai" })).statut, 403, `${droit} : ${permise} n'est pas refusée pour une question de droit`);
  }

  // importer ou affecter ne donne pas la lecture de toutes les factures
  FACTURES.fa3autre00.etat = "validee"; FACTURES.fa2mixte00.suivi = JSON.stringify({ importee: { qui: "sec@example.com", quand: 1 } });
  d = await sec({ an_import: true });
  vue = await appel("/analytique", "sec@example.com");
  assert.deepEqual(vue.json.factures.map((f) => f.id), ["fa2mixte00"], "importation seule : ses propres importations, rien d'autre");
  for (const id of ["fa1entiere", "fa3autre00", "inexistante"]) for (const chemin of ["/analytique/pdf?id=", "/analytique/historique?id="]) assert.deepEqual(await appel(chemin + id, "sec@example.com"), await appel(chemin + "inexistante", "sec@example.com"), `importation seule : ${chemin}${id} fermé, sans rien révéler`);
  assert.equal((await appel("/analytique/pdf?id=fa2mixte00", "sec@example.com")).statut, 200);
  d = await sec({ an_saisie: true });
  vue = await appel("/analytique", "sec@example.com");
  assert.deepEqual(vue.json.factures.map((f) => f.id).sort(), ["fa1entiere", "fa2mixte00"], "affectation seule : les factures à traiter, pas celle déjà validée");
  assert.equal((await appel("/analytique/pdf?id=fa3autre00", "sec@example.com")).statut, 403);
  for (const action of ["facture", "etat", "soumettre", "appliquer"]) assert.equal((await appel("/analytique", "sec@example.com", { action, id: "fa3autre00", etat: "a_valider" })).statut, 403, `affectation seule : ${action} sur une facture validée`);
  assert.ok(vue.json.chantiers.every((c) => !c.marche && !Object.keys(c.budgets || {}).length), "ni marché ni budget");
  d = await sec({ an_import: true, an_saisie: true });
  assert.equal((await appel("/analytique", "sec@example.com")).json.factures.length, 2);
  FACTURES.fa3autre00.etat = "a_valider"; FACTURES.fa2mixte00.suivi = "{}";
  // l'avis technique est une fonction de conducteur : il ne s'accorde pas à une secrétaire, même coché
  d = await sec({ an_avis: true });
  assert.deepEqual([fiche("sec@example.com"), NOUVEAUX.filter((k) => d[k])], [{ _revu: true }, []], "avis technique : pas pour ce profil");

  // suivi administratif des chantiers : permission à part ; les montants restent liés au droit « montants »
  d = await sec({ suivi_admin: true });
  assert.deepEqual(NOUVEAUX.filter((k) => d[k]), ["suivi_admin"]);
  vue = await appel("/suivi", "sec@example.com");
  assert.equal(vue.statut, 200);
  assert.ok(JSON.stringify(vue.json).includes("p1aaaaaaaa"));
  assert.equal(vue.json.droits.montants, false, "suivi sans le droit montants : pas de sommes");
  assert.equal((await appel("/analytique", "sec@example.com")).statut, 403, "le suivi administratif n'ouvre pas l'analytique");

  // communication : permission à part
  d = await sec({ communication: true });
  assert.deepEqual(NOUVEAUX.filter((k) => d[k]), ["communication"]);
  d = await sec({});
  assert.equal(d.communication, false, "décochée : retirée");

  // le journal dit la décision avec les noms des permissions, pas des codes
  journal.length = 0;
  await sec({ an_import: true, an_saisie: true });
  assert.ok(journal.some((l) => /accordé : Analytique : importer des factures/.test(l) && !/an_import|_revu/.test(l)), "journal lisible : " + journal.join(" | "));
  // une fois réglée, la fiche ne peut être ni modifiée ni désactivée par une ancienne page
  await ancienne({ email: "sec@example.com", profil: "secretaire", actif: false }); await ancienne({ email: "sec@example.com", profil: "secretaire", droits: { an_validation: true, an_import: false } });
  assert.deepEqual(fiche("sec@example.com"), { an_import: true, an_saisie: true, _revu: true }, "décision intacte");
}

// ===== 5. Conducteur : mêmes règles, et tout ce qui est par chantier exige en plus des chantiers autorisés =====
{
  const cond = (corps) => page({ email: "cond@example.com", profil: "conducteur", ...corps });
  // l'avis accordé sans aucun chantier n'ouvre rien : le module reste fermé et la page ne le propose pas
  await cond({ droits: { an_avis: true }, portee: { decision: "liste", chantiers: [] } });
  assert.deepEqual(fiche("cond@example.com"), { _revu: true, an_avis: true, _tous_chantiers: false, _chantiers_an: [] });
  assert.equal((await appel("/session", "cond@example.com")).json.droits.an_avis, false);
  assert.equal((await appel("/analytique", "cond@example.com")).statut, 403);
  // des chantiers sans la permission d'avis n'ouvrent rien non plus
  await cond({ droits: {}, portee: { decision: "tous" } });
  assert.equal((await appel("/analytique", "cond@example.com")).statut, 403, "« tous les chantiers » sans permission : rien");
  assert.equal((await appel("/suivi", "cond@example.com")).statut, 403);

  // avis + un chantier : ses lignes seulement ; fichier d'origine seulement pour la facture entièrement sur ce chantier
  await cond({ droits: { an_avis: true }, portee: { decision: "liste", chantiers: ["c1aaaaaa", "c1aaaaaa", "../x", "<x>", 7] } });
  assert.deepEqual(fiche("cond@example.com"), { _revu: true, an_avis: true, _tous_chantiers: false, _chantiers_an: ["c1aaaaaa"] });
  const vue = (await appel("/analytique", "cond@example.com")).json;
  assert.deepEqual(vue.chantiers.map((c) => c.id), ["c1aaaaaa"]);
  assert.deepEqual(vue.factures.map((f) => f.id).sort(), ["fa1entiere", "fa2mixte00"]);
  assert.ok(vue.factures.every((f) => f.lignes.every((l) => l.chantier === "c1aaaaaa")), "aucune ligne d'un autre chantier");
  const mixte = vue.factures.find((f) => f.id === "fa2mixte00");
  assert.deepEqual([mixte.total_ht, mixte.total_ttc, mixte.pdf, mixte.remarque], [300, 0, false, ""], "facture partielle : ni total de la facture, ni fichier, ni remarque");
  assert.equal((await appel("/analytique/pdf?id=fa1entiere", "cond@example.com")).statut, 200);
  for (const id of ["fa2mixte00", "fa3autre00"]) assert.equal((await appel("/analytique/pdf?id=" + id, "cond@example.com")).statut, 403, `fichier de ${id}`);
  // même réponse, mot pour mot, pour une facture hors de ses chantiers et pour une facture qui n'existe pas
  for (const chemin of ["/analytique/pdf?id=", "/analytique/historique?id="]) assert.deepEqual(await appel(chemin + "fa3autre00", "cond@example.com"), await appel(chemin + "inexistante", "cond@example.com"), chemin);
  for (const action of ["avis", "proposer", "supprimer", "etat", "importer", "soumettre"]) assert.deepEqual(await appel("/analytique", "cond@example.com", { action, id: "fa3autre00", sens: "favorable" }), await appel("/analytique", "cond@example.com", { action, id: "inexistante", sens: "favorable" }), action);

  // consultation : les dépenses de ses chantiers, de la même façon bornée ; aucune action, pas même un avis
  await cond({ droits: { an_consultation: true }, portee: { decision: "liste", chantiers: ["c1aaaaaa"] } });
  {
    const v = (await appel("/analytique", "cond@example.com")).json;
    assert.deepEqual(v.factures.map((f) => f.id).sort(), ["fa1entiere", "fa2mixte00"]);
    assert.ok(v.factures.every((f) => f.lignes.every((l) => l.chantier === "c1aaaaaa")) && v.chantiers.every((c) => c.id === "c1aaaaaa" && !c.marche), "consultation d'un conducteur : ses chantiers seulement, ni marché ni budget");
    assert.equal((await appel("/analytique/pdf?id=fa2mixte00", "cond@example.com")).statut, 403);
    for (const action of ACTIONS) assert.equal((await appel("/analytique", "cond@example.com", { action, id: "fa1entiere", sens: "favorable", etat: "rejetee", pdf: "x" })).statut, 403, `consultation d'un conducteur : ${action} refusée`);
    // « tous les chantiers » : toujours des lignes de chantier seulement, jamais une lecture d'ensemble
    await cond({ droits: { an_consultation: true }, portee: { decision: "tous" } });
    FACTURES.fafg000000 = facture("fafg000000", [ligne("fg", 900)], 900, 1080);
    const t = (await appel("/analytique", "cond@example.com")).json;
    assert.ok(!t.factures.some((f) => f.id === "fafg000000") && t.factures.length === 3, "frais généraux : jamais montrés à un conducteur");
    assert.equal((await appel("/analytique/pdf?id=fafg000000", "cond@example.com")).statut, 403);
    delete FACTURES.fafg000000;
    // consultation sans aucun chantier : rien
    await cond({ droits: { an_consultation: true }, portee: { decision: "liste", chantiers: [] } });
    assert.equal((await appel("/analytique", "cond@example.com")).statut, 403);
    assert.equal((await appel("/session", "cond@example.com")).json.droits.an_consultation, false);
  }
  // ce qui ne s'accorde pas à un conducteur ne s'enregistre pas, même coché et envoyé par la page actuelle
  await cond({ droits: { an_import: true, an_saisie: true, an_validation: true, an_comptable: true, an_paiement: true, an_suppression: true, an_avis: true }, portee: { decision: "tous" } });
  assert.deepEqual(fiche("cond@example.com"), { _revu: true, an_avis: true, _tous_chantiers: true });
  {
    const d = (await appel("/session", "cond@example.com")).json.droits;
    assert.deepEqual(NOUVEAUX.filter((k) => d[k]), ["an_avis"]);
    // et une fiche qui les porterait quand même (écrite à la main) ne les donne pas
    COMPTES["cond@example.com"].droits = JSON.stringify({ _revu: true, an_avis: true, an_paiement: true, an_suppression: true, an_validation: true, _historiques: ["an_validation"], _tous_chantiers: true });
    const d2 = (await appel("/session", "cond@example.com")).json.droits;
    assert.deepEqual(NOUVEAUX.filter((k) => d2[k]), ["an_avis"], "hors profil et sans le droit « finances » d'avant : jamais");
    for (const action of ["paiement", "supprimer", "retourner", "comptable"]) assert.equal((await appel("/analytique", "cond@example.com", { action, id: "fa1entiere", motif: "x" })).statut, 403);
  }

  // suivi administratif : seulement les pièces de ses chantiers autorisés
  await cond({ droits: { suivi_admin: true }, portee: { decision: "liste", chantiers: ["c2aaaaaa"] } });
  assert.ok(!JSON.stringify((await appel("/suivi", "cond@example.com")).json).includes("p1aaaaaaaa"), "pièce d'un chantier non autorisé : invisible");
  assert.equal((await appel("/suivi/historique?id=p1aaaaaaaa", "cond@example.com")).statut, 403);
  await cond({ droits: { suivi_admin: true }, portee: { decision: "liste", chantiers: ["c1aaaaaa"] } });
  assert.ok(JSON.stringify((await appel("/suivi", "cond@example.com")).json).includes("p1aaaaaaaa"));

  // une ancienne page ne peut ni effacer ni élargir le choix
  await ancienne({ email: "cond@example.com", profil: "conducteur", nom: "Encore un nom", tous_chantiers: true });
  assert.deepEqual(fiche("cond@example.com"), { suivi_admin: true, _revu: true, _tous_chantiers: false, _chantiers_an: ["c1aaaaaa"] });

  // « tous les chantiers » : seulement si la direction l'a coché, et c'est écrit en clair dans le journal
  journal.length = 0;
  await cond({ droits: { an_avis: true }, portee: { decision: "tous" } });
  assert.ok(journal.some((l) => /accès à tous les chantiers/.test(l)), "décision lisible dans le journal");
  assert.equal((await appel("/analytique", "cond@example.com")).json.factures.length, 3);

  // changement de profil : ni les permissions nouvelles ni les chantiers ne suivent, et rien ne revient tout seul
  await page({ email: "cond@example.com", profil: "secretaire", droits: {} });
  assert.deepEqual(fiche("cond@example.com"), { _revu: true });
  // la fiche revient à l'état « jamais décidée » (ce que laisserait un code plus ancien après un retour arrière) : à configurer de nouveau, rien d'accordé
  commeAvant("cond@example.com", "conducteur");
  assert.equal((await appel("/analytique", "cond@example.com")).statut, 403);
  await evaluerAlertes(env, coffre, Date.now());
  // le besoin est revenu : l'alerte de la direction réapparaît d'elle-même (une nouvelle, la première reste close)
  assert.ok(ouvertes().includes("cond@example.com"), "nouvelle configuration nécessaire : alerte de nouveau ouverte");
  assert.equal(aConf().filter((x) => x.objet === "cond@example.com").length, 2, "une alerte close, une ouverte");
  unique();
}

// ===== 6. Chef de chantier : jamais de permission nouvelle, même cochée par la page actuelle =====
{
  await page({ email: "chef@example.com", profil: "chef", chantiers: ["c1aaaaaa"], droits: Object.fromEntries([...NOUVEAUX, "finances", "montants"].map((c) => [c, true])), portee: { decision: "tous" } });
  assert.deepEqual(fiche("chef@example.com"), { _chantiers: ["c1aaaaaa"] });
  const d = (await appel("/session", "chef@example.com")).json.droits;
  assert.deepEqual(Object.keys(d).filter((k) => d[k]), AVANT.chef);
  for (const chemin of ["/analytique", "/suivi"]) assert.equal((await appel(chemin, "chef@example.com")).statut, 403);
}

// ===== 7. Fiches abîmées, comptes désactivés, comptes créés aujourd'hui =====
for (const droits of ['{"an_avis":true,"an_consultation":true,"an_paiement":true,"_tous_chantiers":true}', '{"_tous_chantiers":"oui","an_avis":"oui"}', '{"an_avis":1,"an_saisie":"true"}', '{"_chantiers_an":["c1aaaaaa"]}', "pas du json", "[]", "", '{"_revu":"oui","an_import":null}']) {
  COMPTES["cond@example.com"] = { profil: "conducteur", droits };
  assert.equal((await appel("/analytique", "cond@example.com")).statut, 403, `fiche ${droits || "(vide)"} : module fermé`);
  assert.equal((await appel("/analytique/pdf?id=fa1entiere", "cond@example.com")).statut, 403);
  const d = (await appel("/session", "cond@example.com")).json.droits;
  assert.ok(NOUVEAUX.every((k) => d[k] === false), `fiche ${droits || "(vide)"} : aucune permission nouvelle`);
}
COMPTES["cond@example.com"] = { profil: "conducteur", droits: JSON.stringify({ an_avis: true, _revu: true, _tous_chantiers: true }), actif: 0 };
for (const chemin of ["/analytique", "/session", "/suivi", "/alertes"]) assert.equal((await appel(chemin, "cond@example.com")).statut, 401, `${chemin} : compte désactivé`);
// un compte créé aujourd'hui par la page actuelle, sans rien cocher : ses droits de profil, rien de nouveau, rien à configurer
await page({ email: "nouveau@example.com", profil: "secretaire", droits: {} });
{
  const d = (await appel("/session", "nouveau@example.com")).json.droits;
  assert.deepEqual(Object.keys(d).filter((k) => d[k]), AVANT.secretaire);
  assert.equal((await appel("/comptes", "patron@example.com")).json.comptes.find((c) => c.email === "nouveau@example.com").a_configurer, false);
}

// ===== 7 bis. Écran périmé : la page actuelle ne peut pas décider à partir d'une fiche qui a changé entre-temps =====
{
  await page({ email: "nouveau@example.com", profil: "secretaire", droits: { an_consultation: true } });
  const ancienneVue = vu("nouveau@example.com");
  await page({ email: "nouveau@example.com", profil: "secretaire", droits: {} }); // une autre personne de la direction retire la permission
  // le premier écran, resté ouvert, tente de la remettre avec trois autres : refusé, rien n'est écrit
  let r = await appel("/comptes", "patron@example.com", { formulaire: 2, vu: ancienneVue, email: "nouveau@example.com", profil: "secretaire", droits: { an_consultation: true, an_validation: true, an_paiement: true } });
  assert.equal(r.statut, 409, "fiche modifiée entre-temps : refus");
  assert.match(r.json.erreur, /Rechargez la liste/);
  assert.deepEqual(fiche("nouveau@example.com"), { _revu: true }, "aucune écriture après le refus");
  // sans la version affichée, ou avec une valeur inventée : refusé aussi
  for (const v of [undefined, null, 0, "x", T0 - 1]) assert.equal((await appel("/comptes", "patron@example.com", { formulaire: 2, vu: v, email: "nouveau@example.com", profil: "secretaire", droits: { an_paiement: true } })).statut, 409, `vu = ${v}`);
  // créer un compte dont l'adresse existe déjà : refusé au lieu d'écraser la fiche existante
  r = await appel("/comptes", "patron@example.com", { formulaire: 2, email: "sec@example.com", profil: "conducteur", portee: { decision: "tous" }, droits: { an_avis: true } });
  assert.equal(r.statut, 409, "création sur une adresse existante : refus");
  assert.equal(COMPTES["sec@example.com"].profil, "secretaire");
  // la fiche rechargée s'enregistre normalement
  await page({ email: "nouveau@example.com", profil: "secretaire", droits: { an_consultation: true } });
  assert.deepEqual(fiche("nouveau@example.com"), { an_consultation: true, _revu: true });
  delete COMPTES["nouveau@example.com"];
}

// ===== 8. Droits détenus avant (« finances ») : la direction décide en toutes lettres, rien ne se perd en silence, rien ne revient =====
{
  const H = Object.fromEntries(HERITES_FINANCES.map((c) => [c, true]));
  const HORS = ["an_import", "an_saisie", "an_validation", "an_suppression"];
  const droitsDeSession = async (e) => { const d = (await appel("/session", e)).json.droits; return [...(d.finances ? ["finances"] : []), ...NOUVEAUX.filter((k) => d[k])]; };
  // une demande de la page actuelle qui ne dit rien de ces droits est refusée : pas de perte silencieuse
  for (const droits of [{ finances: true }, { finances: true, an_consultation: true }, {}]) {
    const r = await appel("/comptes", "patron@example.com", { formulaire: 2, vu: vu("sec-finances@example.com"), email: "sec-finances@example.com", profil: "secretaire", droits });
    assert.equal(r.statut, 400); assert.match(r.json.erreur, /Droits détenus avant : la décision manque pour « /);
  }
  assert.deepEqual(fiche("sec-finances@example.com"), { finances: true }, "rien d'écrit après le refus");
  await ancienne({ email: "sec-finances@example.com", profil: "secretaire", nom: "Autre nom", droits: { finances: true } });
  // secrétaire : la direction les maintient tous → écrits en clair, exactement les mêmes gestes qu'avant, rien de plus
  journal.length = 0;
  await page({ email: "sec-finances@example.com", profil: "secretaire", droits: { finances: true, ...H } });
  assert.deepEqual(fiche("sec-finances@example.com"), { finances: true, ...H, _revu: true });
  assert.deepEqual(await droitsDeSession("sec-finances@example.com"), ["finances", ...HERITES_FINANCES], "maintenus : ni perte ni ajout");
  assert.ok(!journal.some((l) => /retirés|non repris/.test(l)), "rien de retiré : rien de tel au journal");
  // … ou en retire : une ligne du journal à part, courte, jamais coupée par la limite de 500 caractères
  COMPTES["sec-finances@example.com"] = { profil: "secretaire", droits: JSON.stringify({ finances: true }) };
  journal.length = 0;
  await page({ email: "sec-finances@example.com", profil: "secretaire", droits: { finances: true, ...H, an_suppression: false, an_validation: false } });
  assert.equal(journal[0], "Droits détenus avant retirés · sec-finances@example.com · validation analytique, suppression de factures", journal.join(" | "));
  assert.ok(journal.every((l, n) => n === 0 || !/retirés/.test(l)) && journal[0].length < 200);
  assert.deepEqual(await droitsDeSession("sec-finances@example.com"), ["finances", "an_consultation", "an_import", "an_saisie"]);
  // retirer « finances » lui-même est dit aussi
  journal.length = 0;
  await page({ email: "sec-finances@example.com", profil: "secretaire", droits: { finances: false, an_consultation: true, an_import: true, an_saisie: true } });
  assert.equal(journal[0], "Droits détenus avant retirés · sec-finances@example.com · droit global « finances »");

  // ----- conducteur qui avait « finances » : quatre de ces droits ne font pas partie du profil conducteur (signalé dans la fiche).
  // La direction peut les maintenir, avec le droit « finances » dont ils viennent…
  await page({ email: "cond-finances@example.com", profil: "conducteur", droits: { finances: true, ...H }, portee: { decision: "liste", chantiers: [] } });
  assert.deepEqual(fiche("cond-finances@example.com"), { finances: true, ...H, _revu: true, _historiques: HORS, _tous_chantiers: false, _chantiers_an: [] });
  assert.deepEqual(await droitsDeSession("cond-finances@example.com"), ["finances", ...HERITES_FINANCES], "maintenus par décision : exactement comme avant");
  assert.equal((await appel("/analytique", "cond-finances@example.com")).json.factures.length, 3);
  for (const action of ["comptable", "paiement"]) assert.equal((await appel("/analytique", "cond-finances@example.com", { action, id: "fa1entiere" })).statut, 403, "jamais de validation comptable ni d'autorisation de paiement");
  let f = (await appel("/comptes", "patron@example.com")).json.comptes.find((c) => c.email === "cond-finances@example.com");
  assert.deepEqual([f.a_configurer, f.herites, f.incompatibles, f.droits.finances], [false, [], HORS, true], "la fiche continue de signaler ce qui est hors profil");
  await ancienne({ email: "cond-finances@example.com", profil: "conducteur", nom: "Renommé", droits: { finances: true } });
  // sur une fiche déjà décidée aussi, chaque droit maintenu doit être dit : une demande qui en oublie un est refusée
  {
    const r = await appel("/comptes", "patron@example.com", { formulaire: 2, vu: vu("cond-finances@example.com"), email: "cond-finances@example.com", profil: "conducteur", droits: { finances: true, an_consultation: true, an_import: true, an_saisie: true, an_validation: true }, portee: { decision: "liste", chantiers: [] } });
    assert.equal(r.statut, 400); assert.match(r.json.erreur, /la décision manque pour « suppression de factures »/);
  }
  // … elle peut en retirer un : c'est écrit, et il ne pourra plus être accordé à ce conducteur
  journal.length = 0;
  await page({ email: "cond-finances@example.com", profil: "conducteur", droits: { finances: true, ...H, an_suppression: false }, portee: { decision: "liste", chantiers: [] } });
  assert.equal(journal[0], "Droits détenus avant retirés · cond-finances@example.com · suppression de factures");
  assert.deepEqual(fiche("cond-finances@example.com")._historiques, ["an_import", "an_saisie", "an_validation"]);
  await page({ email: "cond-finances@example.com", profil: "conducteur", droits: { finances: true, ...H }, portee: { decision: "liste", chantiers: [] } });
  assert.equal((await appel("/session", "cond-finances@example.com")).json.droits.an_suppression, false, "retiré une fois : ne revient pas");
  // … ils ne valent qu'avec « finances » : ce droit retiré, les droits hors profil tombent avec lui, tout est écrit, et le conducteur est borné à ses chantiers
  journal.length = 0;
  await page({ email: "cond-finances@example.com", profil: "conducteur", droits: { finances: false, ...H }, portee: { decision: "liste", chantiers: ["c1aaaaaa"] } });
  assert.equal(journal[0], "Droits détenus avant retirés · cond-finances@example.com · droit global « finances », importation de factures, contrôle et affectation des factures, validation analytique");
  assert.deepEqual(fiche("cond-finances@example.com"), { an_consultation: true, _revu: true, _tous_chantiers: false, _chantiers_an: ["c1aaaaaa"] });
  const v = (await appel("/analytique", "cond-finances@example.com")).json;
  assert.deepEqual([v.factures.length, v.factures.every((x) => x.lignes.every((l) => l.chantier === "c1aaaaaa"))], [2, true], "sans « finances » : un conducteur comme les autres");

  // ----- « finances » ne s'accorde plus à neuf à un conducteur, et rien de retiré ne revient, par aucun chemin de la page actuelle
  const TOUT = { finances: true, ...Object.fromEntries(NOUVEAUX.map((c) => [c, true])) };
  const P = { decision: "tous" };
  // 1. le conducteur à qui « finances » vient d'être retiré : le recocher ne rend rien
  await page({ email: "cond-finances@example.com", profil: "conducteur", droits: TOUT, portee: P });
  assert.deepEqual(await droitsDeSession("cond-finances@example.com"), ["an_consultation", "an_avis", "suivi_admin", "prorata", "appels_offres", "communication"], "retiré : jamais réactivé");
  assert.equal(fiche("cond-finances@example.com").finances, undefined);
  // 2. aller-retour de profil (secrétaire, chef, direction) : au retour en conducteur, ni « finances » ni droit hors profil
  for (const detour of ["secretaire", "chef", "direction"]) {
    await page({ email: "cond-finances@example.com", profil: detour, droits: TOUT });
    await page({ email: "cond-finances@example.com", profil: "conducteur", droits: TOUT, portee: P });
    assert.deepEqual(await droitsDeSession("cond-finances@example.com"), ["an_consultation", "an_avis", "suivi_admin", "prorata", "appels_offres", "communication"], `aller-retour par ${detour} : rien ne revient`);
    assert.deepEqual([fiche("cond-finances@example.com").finances, fiche("cond-finances@example.com")._historiques], [undefined, undefined]);
  }
  // 3. un conducteur qui ne l'a jamais eu, un conducteur neuf, une secrétaire « finances » qui devient conducteur : jamais « finances »
  await page({ email: "cond@example.com", profil: "conducteur", droits: TOUT, portee: P });
  await page({ email: "neuf-cond@example.com", profil: "conducteur", droits: TOUT, portee: P });
  await page({ email: "neuf-cond@example.com", profil: "conducteur", droits: TOUT, portee: P });
  for (const e of ["cond@example.com", "neuf-cond@example.com"]) assert.deepEqual(await droitsDeSession(e), ["an_consultation", "an_avis", "suivi_admin", "prorata", "appels_offres", "communication"], `${e} : « finances » non accordable à neuf à un conducteur`);
  for (const action of ["importer", "facture", "retourner", "supprimer", "comptable", "paiement", "chantier", "parametres"]) assert.equal((await appel("/analytique", "neuf-cond@example.com", { action, id: "fa1entiere", motif: "x" })).statut, 403);
  assert.ok((await appel("/analytique", "neuf-cond@example.com")).json.chantiers.every((c) => !c.marche && !Object.keys(c.budgets || {}).length), "ni marché ni budget");
  await page({ email: "sec-f2@example.com", profil: "secretaire", droits: { finances: true } });
  assert.deepEqual(await droitsDeSession("sec-f2@example.com"), ["finances"], "une secrétaire peut toujours recevoir « finances » ; un compte neuf n'hérite de rien");
  journal.length = 0;
  await page({ email: "sec-f2@example.com", profil: "conducteur", droits: TOUT, portee: P });
  assert.deepEqual(await droitsDeSession("sec-f2@example.com"), ["an_consultation", "an_avis", "suivi_admin", "prorata", "appels_offres", "communication"], "devenue conducteur : « finances » ne suit pas");
  assert.equal(journal[0], "Droits détenus avant non repris (changement de profil) · sec-f2@example.com · droit global « finances »", journal.join(" | "));
  // 4. changement de profil d'un compte « finances » jamais décidé : les droits d'avant ne suivent pas, et c'est écrit
  commeAvant("vieux-sec@example.com", "secretaire", { finances: true });
  journal.length = 0;
  await page({ email: "vieux-sec@example.com", profil: "conducteur", droits: {}, portee: { decision: "liste", chantiers: [] } });
  assert.equal(journal[0], "Droits détenus avant non repris (changement de profil) · vieux-sec@example.com · droit global « finances », consultation des factures, importation de factures, contrôle et affectation des factures, validation analytique, suppression de factures");
  assert.deepEqual(await droitsDeSession("vieux-sec@example.com"), []);
  // 5. une fiche trafiquée ne ressuscite pas un droit hors profil sans « finances »
  assert.equal(droitsDe("conducteur", { _revu: true, an_validation: true, _historiques: ["an_validation"] }).an_validation, false);
  assert.equal(droitsDe("conducteur", { _revu: true, finances: true, an_validation: true }).an_validation, false, "sans la marque de maintien : non");
  assert.equal(droitsDe("conducteur", { _revu: true, finances: true, an_validation: true, an_import: true, _historiques: ["an_import"] }).an_validation, false, "maintenu pour un autre droit seulement : non");
  assert.equal(droitsDe("conducteur", { _revu: true, finances: true, an_validation: true, an_import: true, _historiques: ["an_import"] }).an_import, true);
  assert.equal(droitsDe("conducteur", { _revu: true, finances: true, an_validation: false, _historiques: ["an_validation"] }).an_validation, false, "maintenu mais décoché : non");
  assert.equal(droitsDe("conducteur", { _revu: true, finances: true, an_paiement: true, _historiques: ["an_paiement"] }).an_paiement, false, "le paiement n'a jamais été un droit d'avant");
  for (const e of ["neuf-cond@example.com", "sec-f2@example.com", "vieux-sec@example.com"]) delete COMPTES[e];

  // toutes les fiches enregistrées : plus aucune alerte ouverte, sans qu'aucun écran n'ait relancé de calcul
  await page({ email: "sec-montants@example.com", profil: "secretaire", droits: { montants: true, documents: false } });
  assert.deepEqual(fiche("sec-montants@example.com"), { montants: true, documents: false, _revu: true }, "ses exceptions d'avant sont conservées par l'enregistrement");
  await page({ email: "cond@example.com", profil: "conducteur", droits: {}, portee: { decision: "liste", chantiers: [] } });
  assert.deepEqual(ouvertes(), [], "toutes les fiches enregistrées : plus aucune alerte ouverte");
  assert.ok(!AVIS.some((x) => /configurer/i.test(x.texte)), "aucune notification écrite, à aucun moment");
}

// ===== 9. Deux enregistrements en même temps : un seul passe (vérification et écriture d'un seul geste) =====
{
  await page({ email: "double@example.com", profil: "secretaire", droits: {} });
  const v0 = vu("double@example.com");
  // l'autre enregistrement arrive après la lecture de la fiche par le serveur et avant son écriture
  entreDeux = () => { COMPTES["double@example.com"] = { ...COMPTES["double@example.com"], droits: JSON.stringify({ _revu: true, an_consultation: true }), modifie: ++horloge }; };
  const r = await appel("/comptes", "patron@example.com", { formulaire: 2, vu: v0, email: "double@example.com", profil: "secretaire", droits: { an_paiement: true } });
  assert.equal(r.statut, 409, "le second enregistrement est refusé par le coffre lui-même");
  assert.match(r.json.erreur, /Rechargez la liste des comptes, vérifiez, puis recommencez\.$/);
  assert.ok(!/\.\./.test(r.json.erreur), "pas de double point");
  assert.deepEqual(fiche("double@example.com"), { _revu: true, an_consultation: true }, "la fiche de l'autre enregistrement est intacte");
  // même chose à la création : deux créations de la même adresse en même temps
  entreDeux = () => { COMPTES["double2@example.com"] = { profil: "conducteur", droits: "{}", modifie: ++horloge }; };
  assert.equal((await appel("/comptes", "patron@example.com", { formulaire: 2, email: "double2@example.com", profil: "secretaire", droits: { an_paiement: true } })).statut, 409);
  assert.equal(COMPTES["double2@example.com"].profil, "conducteur");
  // un compte supprimé entre-temps : message dédié
  const disparu = await appel("/comptes", "patron@example.com", { formulaire: 2, vu: 12345, email: "disparu@example.com", profil: "secretaire", droits: {} });
  assert.deepEqual([disparu.statut, disparu.json.erreur], [409, "Ce compte n'existe plus. Rechargez la liste des comptes."]);
  delete COMPTES["double@example.com"]; delete COMPTES["double2@example.com"];
}

// ===== 10. Ancienneté de l'alerte : « importante » à la naissance du besoin, « urgente » sept jours après =====
{
  ALERTES.length = 0; for (const k of Object.keys(REG)) delete REG[k];
  COMPTES["tard@example.com"] = { profil: "secretaire", droits: "{}", modifie: Date.parse("2025-01-01T00:00:00Z") }; // fiche très ancienne
  const t = Date.parse("2027-03-01T08:00:00Z");
  await evaluerAlertes(env, coffre, t);
  let x = aConf().find((y) => y.objet === "tard@example.com");
  assert.deepEqual([x.niveau, x.echeance, x.cle], ["important", "2027-03-01", `comptes:tard@example.com:a-configurer:${t}`]);
  await evaluerAlertes(env, coffre, t + 6 * 86400000);
  assert.equal(aConf().find((y) => y.objet === "tard@example.com").niveau, "important");
  await evaluerAlertes(env, coffre, t + 7 * 86400000);
  assert.equal(aConf().find((y) => y.objet === "tard@example.com").niveau, "urgent", "sept jours après la naissance du besoin");
  assert.equal(aConf().filter((y) => y.objet === "tard@example.com").length, 1, "toujours la même alerte");
  assert.ok(!AVIS.some((y) => /configurer/i.test(y.texte)), "les rappels non plus n'écrivent aucune notification");
  // la direction ne peut ni la « traiter » ni la clore à la main : elle se ferme par l'enregistrement de la fiche
  const cle = aConf().find((y) => y.objet === "tard@example.com").cle;
  for (const action of ["traitee", "cloturer"]) { const r = await appel("/alertes", "patron@example.com", { action, cle }); assert.equal(r.statut, 409, action); assert.match(r.json.erreur, /se ferme d'elle-même/); }
  assert.equal((await appel("/alertes", "patron@example.com", { action: "lue", cle })).statut, 200, "la marquer lue reste possible");
  assert.deepEqual(ouvertes(), ["tard@example.com"]);
  // close autrement alors que le besoin dure (règle coupée puis remise, retour à une version précédente) : rouverte au calcul suivant
  for (const etat of ["cloturee", "traitee"]) {
    ALERTES.find((y) => y.cle === cle).etat = etat;
    const b = await evaluerAlertes(env, coffre, t + 8 * 86400000);
    assert.deepEqual([ouvertes(), b.rouvertes, aConf().length], [["tard@example.com"], 1, 1], `close (${etat}) alors que le compte reste à configurer : rouverte, sans doublon`);
  }
  // deux calculs lancés en même temps au premier constat : une seule alerte par compte
  ALERTES.length = 0; for (const k of Object.keys(REG)) delete REG[k];
  COMPTES["tard2@example.com"] = { profil: "conducteur", droits: "{}" };
  await Promise.all([evaluerAlertes(env, coffre, t + 9 * 86400000), evaluerAlertes(env, coffre, t + 9 * 86400000 + 37)]);
  assert.deepEqual([aConf().length, ouvertes()], [2, ["tard2@example.com", "tard@example.com"]], "calculs simultanés : une alerte par compte, pas deux");
  delete COMPTES["tard2@example.com"];
  delete COMPTES["tard@example.com"];
}

// ===== 11. « finances » détenu avant : sa décision aussi doit être dite (son retrait est sans retour pour un conducteur) =====
{
  const H = Object.fromEntries(HERITES_FINANCES.map((c) => [c, true]));
  commeAvant("cf@example.com", "conducteur", { finances: true });
  const P = { decision: "liste", chantiers: [] };
  let r = await appel("/comptes", "patron@example.com", { formulaire: 2, vu: vu("cf@example.com"), email: "cf@example.com", profil: "conducteur", droits: { ...H }, portee: P });
  assert.equal(r.statut, 400); assert.match(r.json.erreur, /la décision manque pour « droit global « finances » »/);
  assert.deepEqual(fiche("cf@example.com"), { finances: true }, "rien d'écrit");
  await page({ email: "cf@example.com", profil: "conducteur", droits: { finances: true, ...H }, portee: P });
  // fiche décidée : toujours exigé
  r = await appel("/comptes", "patron@example.com", { formulaire: 2, vu: vu("cf@example.com"), email: "cf@example.com", profil: "conducteur", droits: { ...H }, portee: P });
  assert.equal(r.statut, 400); assert.equal(fiche("cf@example.com").finances, true, "« finances » omis : refusé, pas retiré");
  // une secrétaire décidée qui l'a : même exigence ; qui ne l'a pas : rien à dire
  await page({ email: "sf@example.com", profil: "secretaire", droits: { finances: true } });
  assert.equal((await appel("/comptes", "patron@example.com", { formulaire: 2, vu: vu("sf@example.com"), email: "sf@example.com", profil: "secretaire", droits: {} })).statut, 400);
  await page({ email: "sf@example.com", profil: "secretaire", droits: { finances: false } });
  await page({ email: "sf@example.com", profil: "secretaire", droits: {} });
  delete COMPTES["cf@example.com"]; delete COMPTES["sf@example.com"];
}

// ===== 12. Désactiver ou réactiver un compte jamais décidé n'est pas une décision =====
{
  ALERTES.length = 0; for (const k of Object.keys(REG)) delete REG[k];
  commeAvant("nd@example.com", "conducteur", { finances: true });
  await evaluerAlertes(env, coffre, Date.now());
  assert.deepEqual(ouvertes(), ["nd@example.com"]);
  const avant = COMPTES["nd@example.com"].droits;
  // désactivation depuis la fiche, cases affichées envoyées telles quelles, et même un changement de profil glissé dans la demande
  journal.length = 0;
  let r = await page({ email: "nd@example.com", profil: "secretaire", actif: false, droits: Object.fromEntries(NOUVEAUX.map((c) => [c, true])) });
  assert.equal(r.json.enregistre.decision, false, "le serveur dit que ce n'est pas une décision");
  assert.deepEqual([COMPTES["nd@example.com"].droits, COMPTES["nd@example.com"].profil, COMPTES["nd@example.com"].actif], [avant, "conducteur", 0], "seul l'état actif a changé : ni droits, ni profil, ni marque de décision");
  assert.deepEqual(journal, ["Compte désactivé · nd@example.com · Conducteur de travaux · permissions non décidées : le compte reste à configurer"]);
  assert.deepEqual(ouvertes(), [], "compte inactif : pas d'alerte ouverte");
  assert.equal((await appel("/session", "nd@example.com")).statut, 401, "compte désactivé : plus aucun accès");
  // une désactivation sans aucune décision sur les droits d'avant passe (elle ne retire rien)
  // réactivation : toujours à configurer, droits d'avant intacts, alerte de nouveau ouverte
  r = await page({ email: "nd@example.com", profil: "conducteur", actif: true, droits: {}, portee: { decision: "tous" } });
  assert.equal(r.json.enregistre.decision, false);
  assert.deepEqual([COMPTES["nd@example.com"].droits, COMPTES["nd@example.com"].actif], [avant, 1]);
  const f = (await appel("/comptes", "patron@example.com")).json.comptes.find((c) => c.email === "nd@example.com");
  assert.deepEqual([f.a_configurer, f.herites, f.portee.a_confirmer], [true, HERITES_FINANCES, true], "réactivé sans décision : de nouveau signalé à configurer");
  assert.deepEqual(ouvertes(), ["nd@example.com"]);
  // même refus de fiche périmée que pour toute écriture
  assert.equal((await appel("/comptes", "patron@example.com", { formulaire: 2, vu: T0 - 5, email: "nd@example.com", profil: "conducteur", actif: false, droits: {} })).statut, 409);
  assert.equal(COMPTES["nd@example.com"].actif, 1);
  // l'enregistrement de la fiche, lui, est la décision
  r = await page({ email: "nd@example.com", profil: "conducteur", droits: { finances: true, ...Object.fromEntries(HERITES_FINANCES.map((c) => [c, true])) }, portee: { decision: "liste", chantiers: [] } });
  assert.equal(r.json.enregistre.decision, true); assert.deepEqual(ouvertes(), []);
  // un compte décidé : la désactivation est un enregistrement ordinaire, sa décision est conservée
  r = await page({ email: "nd@example.com", profil: "conducteur", actif: false, droits: { finances: true, ...Object.fromEntries(HERITES_FINANCES.map((c) => [c, true])) }, portee: { decision: "liste", chantiers: [] } });
  assert.deepEqual([r.json.enregistre.decision, r.json.enregistre.actif, fiche("nd@example.com")._revu], [true, false, true]);
  delete COMPTES["nd@example.com"];
}

// ===== 13. Reporter l'alerte ne retire ni la mention « à configurer » ni le rappel du briefing =====
{
  ALERTES.length = 0; for (const k of Object.keys(REG)) delete REG[k];
  commeAvant("rp@example.com", "secretaire");
  await evaluerAlertes(env, coffre, Date.now());
  const cle = aConf().find((y) => y.objet === "rp@example.com").cle;
  const demain = new Date(Date.now() + 5 * 86400000).toISOString().slice(0, 10);
  const r = await appel("/alertes", "patron@example.com", { action: "reporter", cle, jusqu: demain, date: demain, reporte: demain });
  assert.equal(r.statut, 200, JSON.stringify(r.json));
  assert.equal(ALERTES.find((y) => y.cle === cle).etat, "reportee");
  assert.ok((await appel("/comptes", "patron@example.com")).json.comptes.find((c) => c.email === "rp@example.com").a_configurer, "alerte reportée : le compte reste signalé à configurer");
  const { collecter } = await import(new URL("../src/proactif.js", import.meta.url).href);
  const b = await collecter(env, coffre, { email: "patron@example.com", profil: "direction", droits: droitsDe("direction"), chantiers: null }).catch((e) => ({ erreur: e }));
  if (!b.erreur) assert.match(b.rappel, /compte actif reste à configurer|comptes actifs restent à configurer/, "alerte reportée : le rappel du briefing demeure");
  await evaluerAlertes(env, coffre, Date.now() + 1000);
  assert.equal(ALERTES.find((y) => y.cle === cle).etat, "reportee", "le report est respecté par le calcul suivant");
  assert.ok(!AVIS.some((y) => /configurer/i.test(y.texte)), "aucune notification écrite, réouvertures et reports compris");
  delete COMPTES["rp@example.com"];
}

// ===== 14. Comptes de direction : seul un propriétaire les crée, les modifie, les désactive, attribue ou retire ce profil =====
{
  // patron@example.com est propriétaire (réglage du serveur) ; dir2 est une direction ordinaire, créée par lui
  await page({ email: "dir2@example.com", profil: "direction", droits: {} });
  await page({ email: "dir3@example.com", profil: "direction", droits: {} });
  await page({ email: "op@example.com", profil: "secretaire", droits: {} });
  const liste = async (qui) => (await appel("/comptes", qui)).json;
  assert.deepEqual([(await liste("patron@example.com")).moi, (await liste("dir2@example.com")).moi], [{ proprietaire: true }, { proprietaire: false }]);
  const par = async (qui, corps) => appel("/comptes", qui, { formulaire: 2, vu: vu(corps.email), nom: "Essai", actif: true, droits: {}, ...corps });
  const image = () => JSON.stringify(COMPTES);
  let avant = image(); journal.length = 0;
  for (const [quoi, corps] of [
    ["créer une direction", { email: "neuve@example.com", profil: "direction" }],
    ["modifier une autre direction", { email: "dir3@example.com", profil: "direction", nom: "Autre" }],
    ["désactiver une autre direction", { email: "dir3@example.com", profil: "direction", actif: false }],
    ["retirer le profil direction à une autre", { email: "dir3@example.com", profil: "secretaire" }],
    ["se modifier soi-même", { email: "dir2@example.com", profil: "direction", nom: "Moi" }],
    ["se désactiver soi-même", { email: "dir2@example.com", profil: "direction", actif: false }],
    ["se retirer le profil direction", { email: "dir2@example.com", profil: "conducteur", portee: { decision: "tous" } }],
    ["attribuer le profil direction à un compte opérationnel", { email: "op@example.com", profil: "direction" }],
    ["attribuer le profil direction, casse et espaces", { email: "  OP@Example.com ", profil: "direction" }],
    ["modifier le propriétaire", { email: "patron@example.com", profil: "direction" }],
    ["rétrograder le propriétaire", { email: "patron@example.com", profil: "chef" }],
    ["créer un compte à l'adresse du propriétaire en autre casse", { email: "PATRON@example.com", profil: "secretaire" }],
  ]) {
    const r = await par("dir2@example.com", corps);
    assert.ok(r.statut === 403 || (r.statut === 400 && /propriétaire/.test(r.json.erreur)), `direction non propriétaire, ${quoi} : refusé (${r.statut} ${r.json.erreur})`);
    assert.equal(image(), avant, `${quoi} : aucune fiche touchée`);
  }
  assert.deepEqual(journal, [], "rien au journal");
  // profil envoyé sous une forme qui « deviendrait » direction une fois convertie en texte : refusé, pour créer comme pour promouvoir
  for (const profil of [["direction"], [["direction"]], { toString: "direction" }, ["direction", "x"], " direction", "direction ", "DIRECTION", "direction\u0000", 0, null, true]) {
    for (const email of ["neuve2@example.com", "op@example.com", "dir3@example.com", "dir2@example.com"]) {
      const r = await par("dir2@example.com", { email, profil });
      assert.ok([400, 403].includes(r.statut), `profil ${JSON.stringify(profil)} sur ${email} : ${r.statut}`); assert.equal(image(), avant, `profil ${JSON.stringify(profil)} sur ${email} : rien d'écrit`);
    }
    // même le propriétaire n'écrit pas un profil qui n'est pas un texte exact
    const r = await par("patron@example.com", { email: "neuve2@example.com", profil }); assert.equal(r.statut, 400, `propriétaire, profil ${JSON.stringify(profil)}`); assert.equal(image(), avant);
  }
  {
    const { validerCompte } = await import(new URL("../src/comptes.js", import.meta.url).href);
    for (const profil of [["direction"], ["secretaire"], { toString: () => "direction" }, "__proto__", "constructor", "toString"]) assert.throws(() => validerCompte(env, { formulaire: 2, email: "z@example.com", profil, droits: {} }, null), /Profil inconnu/, JSON.stringify(profil));
  }
  // variantes de contournement : profil en autre casse ou type, version périmée, fiche périmée — jamais d'écriture
  for (const corps of [{ email: "dir3@example.com", profil: "Direction" }, { email: "dir3@example.com", profil: ["direction"] }, { email: "dir3@example.com", profil: "secretaire", vu: 1 }, { email: "dir3@example.com" }, { email: "op@example.com", profil: "direction", vu: 1 }]) {
    const r = await par("dir2@example.com", corps);
    assert.ok([400, 403, 409].includes(r.statut), JSON.stringify(corps)); assert.equal(image(), avant);
  }
  // l'ancienne page n'y change rien (elle est refusée avant) ; un non-direction n'atteint même pas la route
  assert.equal((await appel("/comptes", "dir2@example.com", { email: "dir3@example.com", profil: "secretaire" })).statut, 409);
  assert.equal((await appel("/comptes", "op@example.com", { formulaire: 2, email: "op@example.com", profil: "direction", droits: {} })).statut, 403);
  assert.equal(image(), avant);
  // le statut de propriétaire ne s'obtient par aucune demande : il vient du réglage du serveur, et rien dans une fiche ne le donne
  for (const droits of [{ proprietaire: true }, { administration: true, proprietaire: true, _proprietaire: true }]) await par("dir2@example.com", { email: "op@example.com", profil: "secretaire", droits, proprietaire: true });
  assert.deepEqual([(await liste("op@example.com")).moi, (await liste("dir2@example.com")).moi.proprietaire, (await appel("/session", "dir2@example.com")).json.profil], [undefined, false, "direction"]);
  assert.ok(!/proprietaire/.test(COMPTES["op@example.com"].droits));
  // une direction non propriétaire gère toujours les comptes opérationnels
  let r = await par("dir2@example.com", { email: "op@example.com", profil: "secretaire", droits: { an_consultation: true } });
  assert.equal(r.statut, 200, JSON.stringify(r.json)); assert.equal(fiche("op@example.com").an_consultation, true);
  r = await par("dir2@example.com", { email: "op2@example.com", profil: "chef", chantiers: [] }); assert.equal(r.statut, 200);
  r = await par("dir2@example.com", { email: "op@example.com", profil: "conducteur", portee: { decision: "liste", chantiers: [] } }); assert.equal(r.statut, 200, "changer un profil opérationnel pour un autre : permis");
  // le propriétaire, lui, peut tout cela — sauf toucher à un propriétaire
  for (const corps of [{ email: "dir3@example.com", profil: "direction", nom: "Renommée" }, { email: "dir3@example.com", profil: "direction", actif: false }, { email: "dir3@example.com", profil: "direction", actif: true }, { email: "dir3@example.com", profil: "secretaire" }, { email: "op2@example.com", profil: "direction" }]) assert.equal((await par("patron@example.com", corps)).statut, 200, JSON.stringify(corps));
  r = await par("patron@example.com", { email: "patron@example.com", profil: "secretaire" });
  assert.equal(r.statut, 400); assert.match(r.json.erreur, /propriétaire/);
  // la page : profil « Direction » et bouton « Modifier » d'une direction réservés au propriétaire (le serveur refuse de toute façon)
  const { readFileSync } = await import("node:fs");
  const accueil = readFileSync(new URL("../../index.html", import.meta.url), "utf8");
  assert.ok(accueil.includes("o.disabled=!proprietaire();") && accueil.includes("c.profil==='direction'&&!proprietaire()?'<small"));
  for (const e of ["dir2@example.com", "dir3@example.com", "op@example.com", "op2@example.com"]) delete COMPTES[e];
}

console.log("comptes déjà en place, tous profils : aucune permission nouvelle sans décision de la direction");
