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
assert.deepEqual(NOUVEAUX, ["an_consultation", "an_import", "an_saisie", "an_avis", "an_validation", "an_comptable", "an_paiement", "an_suppression", "suivi_admin", "communication"], "liste des permissions nouvelles");
for (const cle of NOUVEAUX) assert.deepEqual(DROITS[cle].par_defaut, [], `${cle} : jamais accordée d'office, à aucun profil`);
for (const [profil, attendus] of Object.entries(AVANT)) {
  const d = droitsDe(profil, {});
  assert.deepEqual(Object.keys(d).filter((k) => d[k]), attendus, `${profil} : exactement ses droits d'avant, rien de plus`);
}
assert.ok(Object.values(droitsDe("direction")).every(Boolean), "la direction a tout");

const ANCIEN = "{}"; // tel que la version précédente l'a écrit : aucun réglage
const COMPTES = {
  "cond@x.fr": { profil: "conducteur", droits: ANCIEN },
  "sec@x.fr": { profil: "secretaire", droits: ANCIEN },
  "chef@x.fr": { profil: "chef", droits: JSON.stringify({ _chantiers: ["c1aaaaaa"] }) },
  // exceptions déjà accordées par la direction avec la version précédente : conservées telles quelles
  "cond-finances@x.fr": { profil: "conducteur", droits: JSON.stringify({ finances: true }) },
  "sec-montants@x.fr": { profil: "secretaire", droits: JSON.stringify({ montants: true, documents: false }) },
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
  anListerFactures: async () => Object.values(FACTURES), anLireFacture: async (id) => { lectures++; return FACTURES[id] || null; },
  anLireFichier: async () => ["JVBERi0xLjQK"], anLireHistorique: async () => [{ quand: 1, qui: "essai", action: "Importée", detail: "" }],
  suiviLister: async () => PIECES, suiviLire: async (id) => PIECES.find((p) => p.id === id) || null, suiviHistorique: async () => [],
  listerTaches: async () => [], lireTaches: async () => [],
};
const coffre = new Proxy(base, { get: (o, cle) => o[cle] || (async () => null) });
const env = { ORIGINES_AUTORISEES: "https://essai.example", ADRESSES_AUTORISEES: "patron@x.fr", ANTHROPIC_API_KEY: "k", COFFRE: { idFromName: () => "id", get: () => coffre } };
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
const page = async (corps) => { const r = await appel("/comptes", "patron@x.fr", { formulaire: 2, vu: vu(corps.email), nom: "Essai", actif: true, ...corps }); assert.equal(r.statut, 200, JSON.stringify(r.json)); return r; };
const ancienne = async (corps) => { const r = await appel("/comptes", "patron@x.fr", { nom: "Essai", actif: true, ...corps }); assert.equal(r.statut, 200, JSON.stringify(r.json)); return r; };
const ACTIONS = ["importer", "facture", "soumettre", "reprendre", "retourner", "appliquer", "ecarter", "comptable", "paiement", "supprimer", "etat", "avis", "proposer", "chantier", "parametres", "regle_supprimer"];

// ===== 1. Sans aucun geste de la direction : chaque compte a ses droits d'avant, et rien de nouveau =====
for (const email of ["cond@x.fr", "sec@x.fr", "chef@x.fr", "cond-finances@x.fr", "sec-montants@x.fr"]) {
  const profil = COMPTES[email].profil, s = await appel("/session", email);
  assert.equal(s.statut, 200);
  assert.deepEqual(s.json.droits, droitsDe(profil, fiche(email)), `${email} : droits annoncés`);
  // aucune permission nouvelle — sauf, pour qui avait « finances », les gestes que ce droit permettait déjà en production
  const herites = email === "cond-finances@x.fr" ? HERITES_FINANCES : [];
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
assert.equal((await appel("/analytique", "cond-finances@x.fr")).json.factures.length, 3, "finances accordé avant : inchangé");
{
  // … et tous les gestes que « finances » permettait en production : aucun n'est refusé pour une question de droit ;
  // la validation comptable et l'autorisation de paiement, nées avec les permissions nouvelles, ne lui sont pas données
  const e = "cond-finances@x.fr";
  assert.deepEqual(HERITES_FINANCES, ["an_consultation", "an_import", "an_saisie", "an_validation", "an_suppression"]);
  for (const action of ["importer", "facture", "soumettre", "retourner", "etat", "chantier", "parametres"]) assert.notEqual((await appel("/analytique", e, { action, id: "fa1entiere", etat: "inconnu", motif: "" })).statut, 403, `finances d'avant : ${action} reste permis`);
  for (const action of ["comptable", "paiement", "avis", "proposer"]) assert.equal((await appel("/analytique", e, { action, id: "fa1entiere", sens: "favorable" })).statut, 403, `finances d'avant : ${action} n'existait pas, n'est pas donné`);
  assert.equal((await appel("/analytique/pdf?id=fa3autre00", e)).statut, 200);
  const f = (await appel("/comptes", "patron@x.fr")).json.comptes.find((c) => c.email === e);
  assert.deepEqual(f.herites, HERITES_FINANCES, "la fiche dit à la direction quels droits d'avant sont en jeu");
  assert.deepEqual(f.incompatibles, ["an_import", "an_saisie", "an_validation", "an_suppression"], "et lesquels ne font pas partie du profil conducteur");
  const sans = (await appel("/comptes", "patron@x.fr")).json.comptes.find((c) => c.email === "sec@x.fr");
  assert.deepEqual([sans.herites, sans.incompatibles], [[], []]);
  // une secrétaire qui avait « finances » : mêmes droits d'avant, tous compatibles avec son profil
  COMPTES["sec-finances@x.fr"] = { profil: "secretaire", droits: JSON.stringify({ finances: true }) };
  const d = (await appel("/session", "sec-finances@x.fr")).json.droits;
  assert.deepEqual(NOUVEAUX.filter((k) => d[k]), HERITES_FINANCES);
  const fs = (await appel("/comptes", "patron@x.fr")).json.comptes.find((c) => c.email === "sec-finances@x.fr");
  assert.deepEqual([fs.herites, fs.incompatibles], [HERITES_FINANCES, []]);
  // un droit « finances » retiré avant (exception à false) ne donne évidemment rien ; un chef n'hérite de rien
  assert.deepEqual(NOUVEAUX.filter((k) => droitsDe("secretaire", { finances: false })[k]), []);
  assert.deepEqual(NOUVEAUX.filter((k) => droitsDe("chef", { finances: true })[k]), []);
}
assert.deepEqual([(await appel("/session", "sec-montants@x.fr")).json.droits.montants, (await appel("/session", "sec-montants@x.fr")).json.droits.documents], [true, false], "exceptions d'avant conservées");

// ===== 2. La direction voit ce qui reste à configurer : liste, une alerte par compte, rien pour le chef =====
const coffreAlertes = coffre;
const aConf = () => ALERTES.filter((x) => x.categorie === "compte_a_configurer");
const ouvertes = () => aConf().filter((x) => ["nouvelle", "lue", "reportee"].includes(x.etat)).map((x) => x.objet).sort();
const unique = () => assert.equal(new Set(ouvertes()).size, ouvertes().length, "jamais deux alertes ouvertes pour le même compte : " + ouvertes());
{
  const liste = (await appel("/comptes", "patron@x.fr")).json;
  const par = Object.fromEntries(liste.comptes.map((c) => [c.email, c]));
  assert.deepEqual([par["cond@x.fr"].a_configurer, par["sec@x.fr"].a_configurer, par["chef@x.fr"].a_configurer, par["patron@x.fr"].a_configurer], [true, true, false, undefined], "conducteur et secrétaire à configurer ; chef et direction non concernés");
  assert.deepEqual(par["cond@x.fr"].portee, { tous: false, a_confirmer: true, chantiers: [] });
  assert.ok(liste.droits.an_import.nouveau && !liste.droits.facturation.nouveau, "la page sait quelles permissions sont nouvelles");
  assert.deepEqual(liste.accordables, ACCORDABLES, "… et lesquelles s'accordent à chaque profil");
  assert.deepEqual(ACCORDABLES.conducteur, ["an_consultation", "an_avis", "suivi_admin", "communication"], "conducteur : ni importation, ni affectation, ni validation, ni comptable, ni paiement, ni suppression");
  assert.ok(!ACCORDABLES.chef && !ACCORDABLES.secretaire.includes("an_avis"));
  assert.equal(aConfigurer("chef", {}), false); assert.equal(aConfigurer("direction", {}), false);

  // une alerte par compte actif à configurer, pour la direction seulement
  let bilan = await evaluerAlertes(env, coffreAlertes, Date.parse("2026-12-07T08:00:00Z"));
  assert.deepEqual(ouvertes(), ["cond-finances@x.fr", "cond@x.fr", "sec-finances@x.fr", "sec-montants@x.fr", "sec@x.fr"], "une alerte par compte actif à configurer : " + JSON.stringify(bilan));
  assert.ok(aConf().every((x) => x.pour === "patron@x.fr"), "pour la direction seulement");
  // ni nom ni adresse dans le texte de l'alerte ; l'écran de la direction retrouve le compte par « objet »
  for (const x of aConf()) { assert.match(x.titre, /^Permissions à configurer : un compte (conducteur de travaux|secrétaire de direction)$/); assert.ok(!/@|Essai/.test(x.titre + x.detail)); }
  // rien n'est écrit dans les notifications, seul chemin par lequel une alerte atteint l'assistant
  assert.deepEqual(AVIS, [], "aucune notification écrite pour cette catégorie");
  // ancienneté : comptée du jour où le besoin est constaté, pas de la date de la fiche (ici vieille de plus d'un mois)
  assert.ok(aConf().every((x) => x.niveau === "important" && x.echeance === "2026-12-07" && x.jalon === "0"), "naît « importante », jamais « urgente » d'emblée");
  bilan = await evaluerAlertes(env, coffreAlertes, Date.parse("2026-12-07T09:00:00Z"));
  assert.deepEqual([bilan.creees, bilan.rappels, aConf().length], [0, 0, 5], "second calcul : rien de neuf, aucune alerte en double");
  // elle n'atteint personne d'autre : ni par /alertes ni par la session
  for (const e of ["cond@x.fr", "sec@x.fr", "chef@x.fr", "cond-finances@x.fr"]) assert.ok(!JSON.stringify((await appel("/alertes", e)).json).includes("configurer"), `${e} ne reçoit pas cette alerte`);
  const vueDir = (await appel("/alertes", "patron@x.fr")).json;
  assert.equal(vueDir.alertes.filter((x) => x.categorie === "compte_a_configurer").length, 5, "la direction les lit dans ses alertes, sans passer par l'écran d'une secrétaire");
  // un compte désactivé ne garde pas d'alerte ouverte ; réactivé et toujours à configurer, il en retrouve une, une seule
  COMPTES["sec-montants@x.fr"].actif = 0;
  await evaluerAlertes(env, coffreAlertes, Date.parse("2026-12-07T09:10:00Z"));
  assert.ok(!ouvertes().includes("sec-montants@x.fr"), "compte désactivé : alerte close");
  delete COMPTES["sec-montants@x.fr"].actif;
  await evaluerAlertes(env, coffreAlertes, Date.parse("2026-12-07T09:20:00Z"));
  assert.ok(ouvertes().includes("sec-montants@x.fr"), "compte réactivé, toujours à configurer : de nouveau signalé");
  unique();
  assert.ok((await appel("/comptes", "patron@x.fr")).json.comptes.find((c) => c.email === "sec-montants@x.fr").a_configurer, "il reste signalé dans la liste des comptes tant que sa fiche n'est pas enregistrée");
}

// ===== 3. Une page plus ancienne restée ouverte ne peut rien accorder ni rien décider =====
{
  await ancienne({ email: "sec@x.fr", profil: "secretaire", droits: Object.fromEntries(NOUVEAUX.map((c) => [c, true])) });
  assert.deepEqual(fiche("sec@x.fr"), {}, "permissions nouvelles envoyées par une ancienne page : ignorées, et le compte reste à configurer");
  await ancienne({ email: "cond@x.fr", profil: "conducteur", tous_chantiers: true, chantiers_an: ["c1aaaaaa"], droits: { an_avis: true, suivi_admin: true, communication: true } });
  assert.deepEqual(fiche("cond@x.fr"), {}, "ancienne page : ni permission, ni « tous les chantiers »");
  await ancienne({ email: "cond@x.fr", profil: "conducteur", droits: { _revu: true, _tous_chantiers: true, constructor: true, administration: true } });
  assert.deepEqual(fiche("cond@x.fr"), {}, "clés internes, réservées ou héritées : ignorées");
  // une ancienne page peut toujours faire ce qu'elle faisait : nom, désactivation, droits d'origine
  await ancienne({ email: "sec@x.fr", profil: "secretaire", nom: "Autre", droits: { montants: true } });
  assert.deepEqual(fiche("sec@x.fr"), { montants: true }, "un droit d'origine se règle comme avant");
  // une demande sans aucun réglage de droits (désactivation, changement de nom) ne remet pas les droits d'office
  await ancienne({ email: "sec@x.fr", profil: "secretaire", actif: false }); await ancienne({ email: "sec@x.fr", profil: "secretaire", nom: "Encore" });
  assert.deepEqual(fiche("sec@x.fr"), { montants: true }, "sans réglage de droits dans la demande : exceptions conservées");
  await ancienne({ email: "sec@x.fr", profil: "secretaire", droits: {} });
  assert.deepEqual(fiche("sec@x.fr"), {});
  assert.ok((await appel("/comptes", "patron@x.fr")).json.comptes.find((c) => c.email === "sec@x.fr").a_configurer, "toujours à configurer après une ancienne page");
  // demandes illisibles : refusées avec un message lisible, rien n'est écrit
  for (const corps of [{ email: ["sec@x.fr"], profil: "secretaire" }, { email: { toString: 1 }, profil: "secretaire" }, { email: "x".repeat(5000) + "@x.fr", profil: "secretaire" }, { profil: "secretaire" }, { formulaire: 2, email: "cond@x.fr", profil: "conducteur" }, { formulaire: 2, email: "cond@x.fr", profil: "conducteur", portee: "tous" }, { formulaire: 2, email: "sec@x.fr", profil: "secretaire" }, { formulaire: 2, email: "cond@x.fr", profil: "conducteur", droits: {}, portee: { decision: "liste", chantiers: ["c1aaaaaa", "zz999999"] } }, { email: "cond@x.fr", profil: "conducteur", portee: { decision: "oui" } }]) {
    const r = await appel("/comptes", "patron@x.fr", corps.formulaire === 2 ? { ...corps, vu: vu(corps.email) } : corps);
    assert.equal(r.statut, 400, JSON.stringify(corps).slice(0, 80));
    assert.ok(!/Cannot|undefined|\[object/.test(r.json.erreur), "message lisible : " + r.json.erreur);
  }
  assert.deepEqual([fiche("cond@x.fr"), fiche("sec@x.fr")], [{}, {}], "aucune écriture après un refus");
}

// ===== 4. Secrétaire : chaque permission nouvelle s'accorde seule et n'ouvre que ce qu'elle nomme =====
{
  const sec = async (droits) => { await page({ email: "sec@x.fr", profil: "secretaire", droits }); return (await appel("/session", "sec@x.fr")).json.droits; };
  // fiche enregistrée sans rien cocher : décision prise, toujours rien de nouveau, ses droits d'avant intacts
  let d = await sec({});
  assert.deepEqual(fiche("sec@x.fr"), { _revu: true });
  assert.deepEqual(Object.keys(d).filter((k) => d[k]), AVANT.secretaire, "rien de coché : exactement ses droits d'avant");
  assert.equal((await appel("/analytique", "sec@x.fr")).statut, 403);
  assert.equal((await appel("/comptes", "patron@x.fr")).json.comptes.find((c) => c.email === "sec@x.fr").a_configurer, false, "décision enregistrée : plus à configurer");
  // l'alerte de la direction est close par l'enregistrement lui-même, sans attendre un calcul ni l'écran de quelqu'un
  assert.ok(!ouvertes().includes("sec@x.fr"), "alerte close dès l'enregistrement de la fiche");
  assert.ok(ouvertes().includes("cond@x.fr"), "les autres restent ouvertes");

  // consultation seule : lit tout, ne modifie rien
  d = await sec({ an_consultation: true });
  assert.deepEqual(NOUVEAUX.filter((k) => d[k]), ["an_consultation"]);
  let vue = await appel("/analytique", "sec@x.fr");
  assert.deepEqual([vue.statut, vue.json.factures.length], [200, 3]);
  assert.deepEqual(vue.json.droits, { consultation: true, importer: false, saisie: false, avis: false, validation: false, comptable: false, paiement: false, suppression: false, finances: false });
  assert.equal((await appel("/analytique/pdf?id=fa1entiere", "sec@x.fr")).statut, 200);
  lectures = 0;
  for (const action of ACTIONS) assert.equal((await appel("/analytique", "sec@x.fr", { action, id: "fa1entiere", sens: "favorable", etat: "rejetee", pdf: "x", nom: "a.pdf" })).statut, 403, `consultation seule : ${action} refusée`);
  assert.equal(lectures, 0, "action refusée pour une question de droit : aucune facture n'est lue en base");
  assert.equal((await appel("/suivi", "sec@x.fr")).statut, 403, "la consultation analytique n'ouvre pas le suivi administratif");

  // importation seule : peut importer, pas affecter ni soumettre, ni valider
  d = await sec({ an_import: true });
  assert.deepEqual(NOUVEAUX.filter((k) => d[k]), ["an_import"]);
  for (const action of ACTIONS.filter((x) => x !== "importer")) assert.equal((await appel("/analytique", "sec@x.fr", { action, id: "fa1entiere", sens: "favorable", etat: "rejetee" })).statut, 403, `importation seule : ${action} refusée`);
  assert.notEqual((await appel("/analytique", "sec@x.fr", { action: "importer" })).statut, 403, "importation seule : l'importation n'est pas refusée pour une question de droit");

  // affectation seule : ne peut pas importer, ni valider, ni comptabiliser, ni autoriser un paiement, ni supprimer
  d = await sec({ an_saisie: true });
  assert.deepEqual(NOUVEAUX.filter((k) => d[k]), ["an_saisie"]);
  for (const action of ["importer", "retourner", "comptable", "paiement", "supprimer", "avis", "proposer", "chantier", "parametres"]) assert.equal((await appel("/analytique", "sec@x.fr", { action, id: "fa1entiere", sens: "favorable" })).statut, 403, `affectation seule : ${action} refusée`);
  assert.notEqual((await appel("/analytique", "sec@x.fr", { action: "soumettre", id: "fa1entiere" })).statut, 403, "affectation : soumettre est permis");

  // validation analytique, validation comptable, autorisation de paiement : trois permissions distinctes
  for (const [droit, permise, refusees] of [["an_validation", "retourner", ["importer", "comptable", "paiement", "supprimer"]], ["an_comptable", "comptable", ["importer", "soumettre", "retourner", "paiement", "supprimer"]], ["an_paiement", "paiement", ["importer", "soumettre", "retourner", "comptable", "supprimer"]]]) {
    d = await sec({ [droit]: true });
    assert.deepEqual(NOUVEAUX.filter((k) => d[k]), [droit]);
    for (const action of refusees) assert.equal((await appel("/analytique", "sec@x.fr", { action, id: "fa1entiere" })).statut, 403, `${droit} seul : ${action} refusée`);
    assert.notEqual((await appel("/analytique", "sec@x.fr", { action: permise, id: "fa1entiere", motif: "essai" })).statut, 403, `${droit} : ${permise} n'est pas refusée pour une question de droit`);
  }

  // importer ou affecter ne donne pas la lecture de toutes les factures
  FACTURES.fa3autre00.etat = "validee"; FACTURES.fa2mixte00.suivi = JSON.stringify({ importee: { qui: "sec@x.fr", quand: 1 } });
  d = await sec({ an_import: true });
  vue = await appel("/analytique", "sec@x.fr");
  assert.deepEqual(vue.json.factures.map((f) => f.id), ["fa2mixte00"], "importation seule : ses propres importations, rien d'autre");
  for (const id of ["fa1entiere", "fa3autre00", "inexistante"]) for (const chemin of ["/analytique/pdf?id=", "/analytique/historique?id="]) assert.deepEqual(await appel(chemin + id, "sec@x.fr"), await appel(chemin + "inexistante", "sec@x.fr"), `importation seule : ${chemin}${id} fermé, sans rien révéler`);
  assert.equal((await appel("/analytique/pdf?id=fa2mixte00", "sec@x.fr")).statut, 200);
  d = await sec({ an_saisie: true });
  vue = await appel("/analytique", "sec@x.fr");
  assert.deepEqual(vue.json.factures.map((f) => f.id).sort(), ["fa1entiere", "fa2mixte00"], "affectation seule : les factures à traiter, pas celle déjà validée");
  assert.equal((await appel("/analytique/pdf?id=fa3autre00", "sec@x.fr")).statut, 403);
  for (const action of ["facture", "etat", "soumettre", "appliquer"]) assert.equal((await appel("/analytique", "sec@x.fr", { action, id: "fa3autre00", etat: "a_valider" })).statut, 403, `affectation seule : ${action} sur une facture validée`);
  assert.ok(vue.json.chantiers.every((c) => !c.marche && !Object.keys(c.budgets || {}).length), "ni marché ni budget");
  d = await sec({ an_import: true, an_saisie: true });
  assert.equal((await appel("/analytique", "sec@x.fr")).json.factures.length, 2);
  FACTURES.fa3autre00.etat = "a_valider"; FACTURES.fa2mixte00.suivi = "{}";
  // l'avis technique est une fonction de conducteur : il ne s'accorde pas à une secrétaire, même coché
  d = await sec({ an_avis: true });
  assert.deepEqual([fiche("sec@x.fr"), NOUVEAUX.filter((k) => d[k])], [{ _revu: true }, []], "avis technique : pas pour ce profil");

  // suivi administratif des chantiers : permission à part ; les montants restent liés au droit « montants »
  d = await sec({ suivi_admin: true });
  assert.deepEqual(NOUVEAUX.filter((k) => d[k]), ["suivi_admin"]);
  vue = await appel("/suivi", "sec@x.fr");
  assert.equal(vue.statut, 200);
  assert.ok(JSON.stringify(vue.json).includes("p1aaaaaaaa"));
  assert.equal(vue.json.droits.montants, false, "suivi sans le droit montants : pas de sommes");
  assert.equal((await appel("/analytique", "sec@x.fr")).statut, 403, "le suivi administratif n'ouvre pas l'analytique");

  // communication : permission à part
  d = await sec({ communication: true });
  assert.deepEqual(NOUVEAUX.filter((k) => d[k]), ["communication"]);
  d = await sec({});
  assert.equal(d.communication, false, "décochée : retirée");

  // le journal dit la décision avec les noms des permissions, pas des codes
  journal.length = 0;
  await sec({ an_import: true, an_saisie: true });
  assert.ok(journal.some((l) => /accordé : Analytique : importer des factures/.test(l) && !/an_import|_revu/.test(l)), "journal lisible : " + journal.join(" | "));
  // une fois réglées, une ancienne page ne peut ni retirer ni ajouter une permission nouvelle
  await ancienne({ email: "sec@x.fr", profil: "secretaire", actif: false }); await ancienne({ email: "sec@x.fr", profil: "secretaire", droits: { an_validation: true, an_import: false } });
  assert.deepEqual(fiche("sec@x.fr"), { an_import: true, an_saisie: true, _revu: true }, "réglage conservé par une ancienne page");
}

// ===== 5. Conducteur : mêmes règles, et tout ce qui est par chantier exige en plus des chantiers autorisés =====
{
  const cond = (corps) => page({ email: "cond@x.fr", profil: "conducteur", ...corps });
  // l'avis accordé sans aucun chantier n'ouvre rien : le module reste fermé et la page ne le propose pas
  await cond({ droits: { an_avis: true }, portee: { decision: "liste", chantiers: [] } });
  assert.deepEqual(fiche("cond@x.fr"), { _revu: true, an_avis: true, _tous_chantiers: false, _chantiers_an: [] });
  assert.equal((await appel("/session", "cond@x.fr")).json.droits.an_avis, false);
  assert.equal((await appel("/analytique", "cond@x.fr")).statut, 403);
  // des chantiers sans la permission d'avis n'ouvrent rien non plus
  await cond({ droits: {}, portee: { decision: "tous" } });
  assert.equal((await appel("/analytique", "cond@x.fr")).statut, 403, "« tous les chantiers » sans permission : rien");
  assert.equal((await appel("/suivi", "cond@x.fr")).statut, 403);

  // avis + un chantier : ses lignes seulement ; fichier d'origine seulement pour la facture entièrement sur ce chantier
  await cond({ droits: { an_avis: true }, portee: { decision: "liste", chantiers: ["c1aaaaaa", "c1aaaaaa", "../x", "<x>", 7] } });
  assert.deepEqual(fiche("cond@x.fr"), { _revu: true, an_avis: true, _tous_chantiers: false, _chantiers_an: ["c1aaaaaa"] });
  const vue = (await appel("/analytique", "cond@x.fr")).json;
  assert.deepEqual(vue.chantiers.map((c) => c.id), ["c1aaaaaa"]);
  assert.deepEqual(vue.factures.map((f) => f.id).sort(), ["fa1entiere", "fa2mixte00"]);
  assert.ok(vue.factures.every((f) => f.lignes.every((l) => l.chantier === "c1aaaaaa")), "aucune ligne d'un autre chantier");
  const mixte = vue.factures.find((f) => f.id === "fa2mixte00");
  assert.deepEqual([mixte.total_ht, mixte.total_ttc, mixte.pdf, mixte.remarque], [300, 0, false, ""], "facture partielle : ni total de la facture, ni fichier, ni remarque");
  assert.equal((await appel("/analytique/pdf?id=fa1entiere", "cond@x.fr")).statut, 200);
  for (const id of ["fa2mixte00", "fa3autre00"]) assert.equal((await appel("/analytique/pdf?id=" + id, "cond@x.fr")).statut, 403, `fichier de ${id}`);
  // même réponse, mot pour mot, pour une facture hors de ses chantiers et pour une facture qui n'existe pas
  for (const chemin of ["/analytique/pdf?id=", "/analytique/historique?id="]) assert.deepEqual(await appel(chemin + "fa3autre00", "cond@x.fr"), await appel(chemin + "inexistante", "cond@x.fr"), chemin);
  for (const action of ["avis", "proposer", "supprimer", "etat", "importer", "soumettre"]) assert.deepEqual(await appel("/analytique", "cond@x.fr", { action, id: "fa3autre00", sens: "favorable" }), await appel("/analytique", "cond@x.fr", { action, id: "inexistante", sens: "favorable" }), action);

  // consultation : les dépenses de ses chantiers, de la même façon bornée ; aucune action, pas même un avis
  await cond({ droits: { an_consultation: true }, portee: { decision: "liste", chantiers: ["c1aaaaaa"] } });
  {
    const v = (await appel("/analytique", "cond@x.fr")).json;
    assert.deepEqual(v.factures.map((f) => f.id).sort(), ["fa1entiere", "fa2mixte00"]);
    assert.ok(v.factures.every((f) => f.lignes.every((l) => l.chantier === "c1aaaaaa")) && v.chantiers.every((c) => c.id === "c1aaaaaa" && !c.marche), "consultation d'un conducteur : ses chantiers seulement, ni marché ni budget");
    assert.equal((await appel("/analytique/pdf?id=fa2mixte00", "cond@x.fr")).statut, 403);
    for (const action of ACTIONS) assert.equal((await appel("/analytique", "cond@x.fr", { action, id: "fa1entiere", sens: "favorable", etat: "rejetee", pdf: "x" })).statut, 403, `consultation d'un conducteur : ${action} refusée`);
    // « tous les chantiers » : toujours des lignes de chantier seulement, jamais une lecture d'ensemble
    await cond({ droits: { an_consultation: true }, portee: { decision: "tous" } });
    FACTURES.fafg000000 = facture("fafg000000", [ligne("fg", 900)], 900, 1080);
    const t = (await appel("/analytique", "cond@x.fr")).json;
    assert.ok(!t.factures.some((f) => f.id === "fafg000000") && t.factures.length === 3, "frais généraux : jamais montrés à un conducteur");
    assert.equal((await appel("/analytique/pdf?id=fafg000000", "cond@x.fr")).statut, 403);
    delete FACTURES.fafg000000;
    // consultation sans aucun chantier : rien
    await cond({ droits: { an_consultation: true }, portee: { decision: "liste", chantiers: [] } });
    assert.equal((await appel("/analytique", "cond@x.fr")).statut, 403);
    assert.equal((await appel("/session", "cond@x.fr")).json.droits.an_consultation, false);
  }
  // ce qui ne s'accorde pas à un conducteur ne s'enregistre pas, même coché et envoyé par la page actuelle
  await cond({ droits: { an_import: true, an_saisie: true, an_validation: true, an_comptable: true, an_paiement: true, an_suppression: true, an_avis: true }, portee: { decision: "tous" } });
  assert.deepEqual(fiche("cond@x.fr"), { _revu: true, an_avis: true, _tous_chantiers: true });
  {
    const d = (await appel("/session", "cond@x.fr")).json.droits;
    assert.deepEqual(NOUVEAUX.filter((k) => d[k]), ["an_avis"]);
    // et une fiche qui les porterait quand même (écrite à la main) ne les donne pas
    COMPTES["cond@x.fr"].droits = JSON.stringify({ _revu: true, an_avis: true, an_paiement: true, an_suppression: true, an_validation: true, _historiques: ["an_validation"], _tous_chantiers: true });
    const d2 = (await appel("/session", "cond@x.fr")).json.droits;
    assert.deepEqual(NOUVEAUX.filter((k) => d2[k]), ["an_avis"], "hors profil et sans le droit « finances » d'avant : jamais");
    for (const action of ["paiement", "supprimer", "retourner", "comptable"]) assert.equal((await appel("/analytique", "cond@x.fr", { action, id: "fa1entiere", motif: "x" })).statut, 403);
  }

  // suivi administratif : seulement les pièces de ses chantiers autorisés
  await cond({ droits: { suivi_admin: true }, portee: { decision: "liste", chantiers: ["c2aaaaaa"] } });
  assert.ok(!JSON.stringify((await appel("/suivi", "cond@x.fr")).json).includes("p1aaaaaaaa"), "pièce d'un chantier non autorisé : invisible");
  assert.equal((await appel("/suivi/historique?id=p1aaaaaaaa", "cond@x.fr")).statut, 403);
  await cond({ droits: { suivi_admin: true }, portee: { decision: "liste", chantiers: ["c1aaaaaa"] } });
  assert.ok(JSON.stringify((await appel("/suivi", "cond@x.fr")).json).includes("p1aaaaaaaa"));

  // une ancienne page conserve le choix au lieu de l'effacer ou de l'élargir
  await ancienne({ email: "cond@x.fr", profil: "conducteur", nom: "Encore un nom", tous_chantiers: true });
  assert.deepEqual(fiche("cond@x.fr"), { suivi_admin: true, _revu: true, _tous_chantiers: false, _chantiers_an: ["c1aaaaaa"] });

  // « tous les chantiers » : seulement si la direction l'a coché, et c'est écrit en clair dans le journal
  journal.length = 0;
  await cond({ droits: { an_avis: true }, portee: { decision: "tous" } });
  assert.ok(journal.some((l) => /accès à tous les chantiers/.test(l)), "décision lisible dans le journal");
  assert.equal((await appel("/analytique", "cond@x.fr")).json.factures.length, 3);

  // changement de profil : ni les permissions nouvelles ni les chantiers ne suivent, et rien ne revient tout seul
  await page({ email: "cond@x.fr", profil: "secretaire", droits: {} });
  assert.deepEqual(fiche("cond@x.fr"), { _revu: true });
  await ancienne({ email: "cond@x.fr", profil: "conducteur" });
  assert.deepEqual(fiche("cond@x.fr"), {}, "redevenu conducteur par une ancienne page : à configurer de nouveau, rien d'accordé");
  assert.equal((await appel("/analytique", "cond@x.fr")).statut, 403);
  // le besoin est revenu : l'alerte de la direction réapparaît d'elle-même (une nouvelle, la première reste close)
  assert.ok(ouvertes().includes("cond@x.fr"), "nouvelle configuration nécessaire : alerte de nouveau ouverte");
  assert.equal(aConf().filter((x) => x.objet === "cond@x.fr").length, 2, "une alerte close, une ouverte");
  unique();
}

// ===== 6. Chef de chantier : jamais de permission nouvelle, même cochée par la page actuelle =====
{
  await page({ email: "chef@x.fr", profil: "chef", chantiers: ["c1aaaaaa"], droits: Object.fromEntries([...NOUVEAUX, "finances", "montants"].map((c) => [c, true])), portee: { decision: "tous" } });
  assert.deepEqual(fiche("chef@x.fr"), { _chantiers: ["c1aaaaaa"] });
  const d = (await appel("/session", "chef@x.fr")).json.droits;
  assert.deepEqual(Object.keys(d).filter((k) => d[k]), AVANT.chef);
  for (const chemin of ["/analytique", "/suivi"]) assert.equal((await appel(chemin, "chef@x.fr")).statut, 403);
}

// ===== 7. Fiches abîmées, comptes désactivés, comptes créés aujourd'hui =====
for (const droits of ['{"an_avis":true,"an_consultation":true,"an_paiement":true,"_tous_chantiers":true}', '{"_tous_chantiers":"oui","an_avis":"oui"}', '{"an_avis":1,"an_saisie":"true"}', '{"_chantiers_an":["c1aaaaaa"]}', "pas du json", "[]", "", '{"_revu":"oui","an_import":null}']) {
  COMPTES["cond@x.fr"] = { profil: "conducteur", droits };
  assert.equal((await appel("/analytique", "cond@x.fr")).statut, 403, `fiche ${droits || "(vide)"} : module fermé`);
  assert.equal((await appel("/analytique/pdf?id=fa1entiere", "cond@x.fr")).statut, 403);
  const d = (await appel("/session", "cond@x.fr")).json.droits;
  assert.ok(NOUVEAUX.every((k) => d[k] === false), `fiche ${droits || "(vide)"} : aucune permission nouvelle`);
}
COMPTES["cond@x.fr"] = { profil: "conducteur", droits: JSON.stringify({ an_avis: true, _revu: true, _tous_chantiers: true }), actif: 0 };
for (const chemin of ["/analytique", "/session", "/suivi", "/alertes"]) assert.equal((await appel(chemin, "cond@x.fr")).statut, 401, `${chemin} : compte désactivé`);
// un compte créé aujourd'hui par la page actuelle, sans rien cocher : ses droits de profil, rien de nouveau, rien à configurer
await page({ email: "nouveau@x.fr", profil: "secretaire", droits: {} });
{
  const d = (await appel("/session", "nouveau@x.fr")).json.droits;
  assert.deepEqual(Object.keys(d).filter((k) => d[k]), AVANT.secretaire);
  assert.equal((await appel("/comptes", "patron@x.fr")).json.comptes.find((c) => c.email === "nouveau@x.fr").a_configurer, false);
}

// ===== 7 bis. Écran périmé : la page actuelle ne peut pas décider à partir d'une fiche qui a changé entre-temps =====
{
  await page({ email: "nouveau@x.fr", profil: "secretaire", droits: { an_consultation: true } });
  const ancienneVue = vu("nouveau@x.fr");
  await page({ email: "nouveau@x.fr", profil: "secretaire", droits: {} }); // une autre personne de la direction retire la permission
  // le premier écran, resté ouvert, tente de la remettre avec trois autres : refusé, rien n'est écrit
  let r = await appel("/comptes", "patron@x.fr", { formulaire: 2, vu: ancienneVue, email: "nouveau@x.fr", profil: "secretaire", droits: { an_consultation: true, an_validation: true, an_paiement: true } });
  assert.equal(r.statut, 409, "fiche modifiée entre-temps : refus");
  assert.match(r.json.erreur, /Rechargez la liste/);
  assert.deepEqual(fiche("nouveau@x.fr"), { _revu: true }, "aucune écriture après le refus");
  // sans la version affichée, ou avec une valeur inventée : refusé aussi
  for (const v of [undefined, null, 0, "x", T0 - 1]) assert.equal((await appel("/comptes", "patron@x.fr", { formulaire: 2, vu: v, email: "nouveau@x.fr", profil: "secretaire", droits: { an_paiement: true } })).statut, 409, `vu = ${v}`);
  // créer un compte dont l'adresse existe déjà : refusé au lieu d'écraser la fiche existante
  r = await appel("/comptes", "patron@x.fr", { formulaire: 2, email: "sec@x.fr", profil: "conducteur", portee: { decision: "tous" }, droits: { an_avis: true } });
  assert.equal(r.statut, 409, "création sur une adresse existante : refus");
  assert.equal(COMPTES["sec@x.fr"].profil, "secretaire");
  // la fiche rechargée s'enregistre normalement
  await page({ email: "nouveau@x.fr", profil: "secretaire", droits: { an_consultation: true } });
  assert.deepEqual(fiche("nouveau@x.fr"), { an_consultation: true, _revu: true });
  delete COMPTES["nouveau@x.fr"];
}

// ===== 8. Droits détenus avant (« finances ») : la direction décide en toutes lettres, rien ne se perd en silence =====
{
  const H = Object.fromEntries(HERITES_FINANCES.map((c) => [c, true]));
  // une demande de la page actuelle qui ne dit rien de ces droits est refusée : pas de perte silencieuse
  for (const droits of [{ finances: true }, { finances: true, an_consultation: true }, {}]) {
    const r = await appel("/comptes", "patron@x.fr", { formulaire: 2, vu: vu("sec-finances@x.fr"), email: "sec-finances@x.fr", profil: "secretaire", droits });
    assert.equal(r.statut, 400); assert.match(r.json.erreur, /Droits détenus avant : la décision manque/);
  }
  assert.deepEqual(fiche("sec-finances@x.fr"), { finances: true }, "rien d'écrit après le refus");
  // une ancienne page ne décide rien : les droits d'avant restent tels quels
  await ancienne({ email: "sec-finances@x.fr", profil: "secretaire", nom: "Autre nom", droits: { finances: true } });
  assert.deepEqual(NOUVEAUX.filter((k) => (droitsDe("secretaire", fiche("sec-finances@x.fr")))[k]), HERITES_FINANCES);
  // secrétaire : la direction les maintient tous → écrits en clair, exactement les mêmes gestes qu'avant, rien de plus
  await page({ email: "sec-finances@x.fr", profil: "secretaire", droits: { finances: true, ...H } });
  assert.deepEqual(fiche("sec-finances@x.fr"), { finances: true, ...H, _revu: true });
  let d = (await appel("/session", "sec-finances@x.fr")).json.droits;
  assert.deepEqual(NOUVEAUX.filter((k) => d[k]), HERITES_FINANCES, "maintenus : ni perte ni ajout");
  // … ou en retire : c'est dit dans le journal
  journal.length = 0;
  COMPTES["sec-finances@x.fr"] = { profil: "secretaire", droits: JSON.stringify({ finances: true }) };
  await page({ email: "sec-finances@x.fr", profil: "secretaire", droits: { finances: true, ...H, an_suppression: false, an_validation: false } });
  assert.ok(journal.some((l) => /droits détenus avant retirés par cette décision : Analytique : valider définitivement[^;]*, Analytique : supprimer définitivement/.test(l)), journal.join(" | "));
  d = (await appel("/session", "sec-finances@x.fr")).json.droits;
  assert.deepEqual(NOUVEAUX.filter((k) => d[k]), ["an_consultation", "an_import", "an_saisie"]);

  // conducteur qui avait « finances » : quatre de ces droits ne font pas partie du profil conducteur (signalé dans la fiche).
  // La direction peut les maintenir, avec le droit « finances » dont ils viennent…
  await page({ email: "cond-finances@x.fr", profil: "conducteur", droits: { finances: true, ...H }, portee: { decision: "liste", chantiers: [] } });
  assert.deepEqual(fiche("cond-finances@x.fr"), { finances: true, ...H, _revu: true, _historiques: ["an_import", "an_saisie", "an_validation", "an_suppression"], _tous_chantiers: false, _chantiers_an: [] });
  d = (await appel("/session", "cond-finances@x.fr")).json.droits;
  assert.deepEqual(NOUVEAUX.filter((k) => d[k]), HERITES_FINANCES, "maintenus par décision : exactement comme avant");
  assert.equal((await appel("/analytique", "cond-finances@x.fr")).json.factures.length, 3);
  for (const action of ["comptable", "paiement"]) assert.equal((await appel("/analytique", "cond-finances@x.fr", { action, id: "fa1entiere" })).statut, 403, "jamais de validation comptable ni d'autorisation de paiement");
  let f = (await appel("/comptes", "patron@x.fr")).json.comptes.find((c) => c.email === "cond-finances@x.fr");
  assert.deepEqual([f.a_configurer, f.herites, f.incompatibles], [false, [], ["an_import", "an_saisie", "an_validation", "an_suppression"]], "la fiche continue de signaler ce qui est hors profil");
  // une ancienne page (changement de nom) conserve cette décision
  await ancienne({ email: "cond-finances@x.fr", profil: "conducteur", nom: "Renommé", droits: { finances: true } });
  d = (await appel("/session", "cond-finances@x.fr")).json.droits;
  assert.deepEqual(NOUVEAUX.filter((k) => d[k]), HERITES_FINANCES, "ancienne page : décision conservée");
  // … elle peut en retirer un : il ne pourra plus être accordé à ce conducteur
  await page({ email: "cond-finances@x.fr", profil: "conducteur", droits: { finances: true, ...H, an_suppression: false }, portee: { decision: "liste", chantiers: [] } });
  assert.deepEqual(fiche("cond-finances@x.fr")._historiques, ["an_import", "an_saisie", "an_validation"]);
  await page({ email: "cond-finances@x.fr", profil: "conducteur", droits: { finances: true, ...H }, portee: { decision: "liste", chantiers: [] } });
  assert.equal((await appel("/session", "cond-finances@x.fr")).json.droits.an_suppression, false, "retiré une fois : ne revient pas");
  // … et s'ils ne valent qu'avec « finances » : ce droit retiré, les droits hors profil tombent avec lui, la consultation reste bornée aux chantiers
  await page({ email: "cond-finances@x.fr", profil: "conducteur", droits: { finances: false, ...H }, portee: { decision: "liste", chantiers: ["c1aaaaaa"] } });
  assert.deepEqual(fiche("cond-finances@x.fr"), { an_consultation: true, _revu: true, _tous_chantiers: false, _chantiers_an: ["c1aaaaaa"] });
  const v = (await appel("/analytique", "cond-finances@x.fr")).json;
  assert.deepEqual([v.factures.length, v.factures.every((x) => x.lignes.every((l) => l.chantier === "c1aaaaaa"))], [2, true], "sans « finances » : un conducteur comme les autres");
  // une fiche trafiquée ne ressuscite pas un droit hors profil sans « finances »
  assert.equal(droitsDe("conducteur", { _revu: true, an_validation: true, _historiques: ["an_validation"] }).an_validation, false);
  assert.equal(droitsDe("conducteur", { _revu: true, finances: true, an_paiement: true, _historiques: ["an_paiement"] }).an_paiement, false, "le paiement n'a jamais été un droit d'avant");

  // toutes les fiches enregistrées : plus aucune alerte ouverte, sans qu'aucun écran n'ait relancé de calcul
  await page({ email: "sec-montants@x.fr", profil: "secretaire", droits: { montants: true, documents: false } });
  assert.deepEqual(fiche("sec-montants@x.fr"), { montants: true, documents: false, _revu: true }, "ses exceptions d'avant sont conservées par l'enregistrement");
  await page({ email: "cond@x.fr", profil: "conducteur", droits: {}, portee: { decision: "liste", chantiers: [] } });
  assert.deepEqual(ouvertes(), [], "toutes les fiches enregistrées : plus aucune alerte ouverte");
  assert.ok(!AVIS.some((x) => /configurer/i.test(x.texte)), "aucune notification écrite, à aucun moment");
}

// ===== 9. Deux enregistrements en même temps : un seul passe (vérification et écriture d'un seul geste) =====
{
  await page({ email: "double@x.fr", profil: "secretaire", droits: {} });
  const v0 = vu("double@x.fr");
  // l'autre enregistrement arrive après la lecture de la fiche par le serveur et avant son écriture
  entreDeux = () => { COMPTES["double@x.fr"] = { ...COMPTES["double@x.fr"], droits: JSON.stringify({ _revu: true, an_consultation: true }), modifie: ++horloge }; };
  const r = await appel("/comptes", "patron@x.fr", { formulaire: 2, vu: v0, email: "double@x.fr", profil: "secretaire", droits: { an_paiement: true } });
  assert.equal(r.statut, 409, "le second enregistrement est refusé par le coffre lui-même");
  assert.match(r.json.erreur, /Rechargez la liste des comptes, vérifiez, puis recommencez\.$/);
  assert.ok(!/\.\./.test(r.json.erreur), "pas de double point");
  assert.deepEqual(fiche("double@x.fr"), { _revu: true, an_consultation: true }, "la fiche de l'autre enregistrement est intacte");
  // même chose à la création : deux créations de la même adresse en même temps
  entreDeux = () => { COMPTES["double2@x.fr"] = { profil: "conducteur", droits: "{}", modifie: ++horloge }; };
  assert.equal((await appel("/comptes", "patron@x.fr", { formulaire: 2, email: "double2@x.fr", profil: "secretaire", droits: { an_paiement: true } })).statut, 409);
  assert.equal(COMPTES["double2@x.fr"].profil, "conducteur");
  // un compte supprimé entre-temps : message dédié
  const disparu = await appel("/comptes", "patron@x.fr", { formulaire: 2, vu: 12345, email: "disparu@x.fr", profil: "secretaire", droits: {} });
  assert.deepEqual([disparu.statut, disparu.json.erreur], [409, "Ce compte n'existe plus. Rechargez la liste des comptes."]);
  delete COMPTES["double@x.fr"]; delete COMPTES["double2@x.fr"];
}

// ===== 10. Ancienneté de l'alerte : « importante » à la naissance du besoin, « urgente » sept jours après =====
{
  ALERTES.length = 0; for (const k of Object.keys(REG)) delete REG[k];
  COMPTES["tard@x.fr"] = { profil: "secretaire", droits: "{}", modifie: Date.parse("2025-01-01T00:00:00Z") }; // fiche très ancienne
  const t = Date.parse("2027-03-01T08:00:00Z");
  await evaluerAlertes(env, coffre, t);
  let x = aConf().find((y) => y.objet === "tard@x.fr");
  assert.deepEqual([x.niveau, x.echeance, x.cle], ["important", "2027-03-01", `comptes:tard@x.fr:a-configurer:${t}`]);
  await evaluerAlertes(env, coffre, t + 6 * 86400000);
  assert.equal(aConf().find((y) => y.objet === "tard@x.fr").niveau, "important");
  await evaluerAlertes(env, coffre, t + 7 * 86400000);
  assert.equal(aConf().find((y) => y.objet === "tard@x.fr").niveau, "urgent", "sept jours après la naissance du besoin");
  assert.equal(aConf().filter((y) => y.objet === "tard@x.fr").length, 1, "toujours la même alerte");
  assert.ok(!AVIS.some((y) => /configurer/i.test(y.texte)), "les rappels non plus n'écrivent aucune notification");
  delete COMPTES["tard@x.fr"];
}

console.log("comptes déjà en place, tous profils : aucune permission nouvelle sans décision de la direction");
