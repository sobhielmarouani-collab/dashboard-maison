// Test de non-régression du serveur SIGMA. Données entièrement fictives. Lancement : npm test (dans serveur/).
// Comptes déjà en place le jour d'une mise en ligne (décision 50) : un Conducteur de travaux créé avant le choix
// des chantiers n'obtient AUCUN accès aux fonctions limitées par chantier tant que la direction n'a pas enregistré
// sa fiche. Tout passe par la vraie porte d'entrée du serveur : listes, détail, fichier d'origine, historique, actions.
import assert from "node:assert/strict";
const serveur = (await import(new URL("../src/index.js", import.meta.url).href)).default;
const { droitsDe, porteeAnalytique } = await import(new URL("../src/comptes.js", import.meta.url).href);

// Tels que la version en production les a écrits : aucun réglage de chantiers dans la fiche.
const ANCIEN = "{}";
const COMPTES = {
  "ancien@x.fr": { profil: "conducteur", droits: ANCIEN },
  // un conducteur à qui la direction avait déjà ouvert les finances : il gardait et garde la lecture d'ensemble
  "ancien-finances@x.fr": { profil: "conducteur", droits: JSON.stringify({ finances: true }) },
  // un conducteur à qui la direction aurait ouvert le suivi administratif, sans avoir choisi ses chantiers
  "ancien-administratif@x.fr": { profil: "conducteur", droits: JSON.stringify({ administratif: true }) },
  "secr@x.fr": { profil: "secretaire", droits: ANCIEN },
};
const PARTAGE = {
  chantiers: [{ id: "c1aaaaaa", nom: "[ESSAI] Opération A", lieu: "Ville A" }, { id: "c2aaaaaa", nom: "[ESSAI] Opération B", lieu: "Ville B" }],
  livraisons: [{ chantier: "[ESSAI] Opération A", materiaux: "Béton", fournisseur: "[ESSAI] Fournisseur A", date: "2026-11-20" }],
};
const ligne = (chantier, ht) => ({ libelle: "[ESSAI] ligne", ht, chantier, categorie: "Béton", confiance: "sur" });
const facture = (id, lignes, ht, ttc) => ({ id, hash: "h" + id, fichier: id + ".pdf", taille: 30, fournisseur: "[ESSAI] Fournisseur A", cle: "essaifournisseura", numero: "N-" + id, date: "2026-11-15", type: "facture", total_ht: ht, total_ttc: ttc, etat: "a_valider", auto: 0, motifs: "[]", lignes: JSON.stringify(lignes), remarque: "[ESSAI] remarque interne", cree: 1, maj: 1, par: "essai", suivi: "{}" });
const FACTURES = {
  fa1entiere: facture("fa1entiere", [ligne("c1aaaaaa", 600), ligne("c1aaaaaa", 400)], 1000, 1200), // entièrement sur le chantier A
  fa2mixte00: facture("fa2mixte00", [ligne("c1aaaaaa", 300), ligne("c2aaaaaa", 700)], 1000, 1200),
  fa3autre00: facture("fa3autre00", [ligne("c2aaaaaa", 500)], 500, 600),
};
const PIECES = [{ id: "p1aaaaaaaa", chantier: "c1aaaaaa", type: "marche", libelle: "[ESSAI] Marché", tiers: "", etat: "signe", date: "2026-11-01", echeance: "", prevue: "", effective: "", lien: "", drive_id: "", note: "", cree: 1, modifie: 1, par: "essai", retenue: "{}" }];
const journal = [];
let courant = null;
const base = {
  lireSession: async () => courant,
  lireCompte: async (e) => (COMPTES[e] ? { email: e, nom: "Essai", actif: 1, ...COMPTES[e] } : null),
  listerComptes: async () => Object.entries(COMPTES).map(([email, c]) => ({ email, nom: "Essai", actif: 1, cree: 1, modifie: 1, ...c })),
  noter: async (qui, action, detail) => { journal.push(`${action} · ${detail}`); },
  lirePartage: async (c) => (PARTAGE[c] ? { valeur: JSON.stringify(PARTAGE[c]), modifie: 1 } : null),
  anLireFiches: async () => [], anListerRegles: async () => [], lireReglage: async () => null,
  anListerFactures: async () => Object.values(FACTURES), anLireFacture: async (id) => FACTURES[id] || null,
  anLireFichier: async () => ["JVBERi0xLjQK"], anLireHistorique: async () => [{ quand: 1, qui: "essai", action: "Importée", detail: "" }],
  suiviLister: async () => PIECES, suiviLire: async (id) => PIECES.find((p) => p.id === id) || null, suiviHistorique: async () => [],
  ecrireCompte: async (email, nom, profil, actif, droits) => { COMPTES[email] = { profil, droits, actif: actif ? 1 : 0, nom }; },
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

// --- avant : ce que la version en production accorde à un conducteur. Aucun droit « finances », donc aucune
// gestion analytique (elle n'y est ouverte qu'à ce droit). C'est le niveau à ne pas dépasser sans décision.
assert.equal(droitsDe("conducteur", {}).finances, false, "un conducteur n'a pas les finances d'office");
assert.equal(droitsDe("conducteur", {}).administratif, false, "ni le suivi administratif");

// --- après la mise en ligne, sans aucun geste de la direction : rien n'est ouvert
{
  const vue = await appel("/analytique", "ancien@x.fr");
  assert.equal(vue.statut, 403, "compte ancien : la gestion analytique reste fermée, comme en production");
  const brut = JSON.stringify(vue.json);
  for (const interdit of ["factures", "chantiers", "categories", "fa1entiere", "1200", "remarque interne", "Fournisseur A", "Opération"]) assert.ok(!brut.includes(interdit), `rien ne doit transparaître : ${interdit}`);
  // la page ne lui propose pas le module : le droit d'avis n'a pas d'objet sans chantier
  const session = await appel("/session", "ancien@x.fr");
  assert.equal(session.statut, 200);
  assert.equal(session.json.droits.an_avis, false, "aucun droit d'avis affiché tant qu'aucun chantier n'est autorisé");
  assert.ok(!["an_saisie", "an_validation", "an_comptable", "an_paiement", "an_suppression", "finances"].some((d) => session.json.droits[d]), "aucun autre droit analytique");
  for (const id of IDS) {
    assert.equal((await appel("/analytique/pdf?id=" + id, "ancien@x.fr")).statut, 403, `fichier d'origine de ${id} par son adresse directe`);
    assert.equal((await appel("/analytique/historique?id=" + id, "ancien@x.fr")).statut, 403, `historique de ${id} par son adresse directe`);
    assert.equal((await appel("/analytique", "ancien@x.fr", { action: "avis", id, sens: "favorable" })).statut, 403, `avis sur ${id}`);
    assert.equal((await appel("/analytique", "ancien@x.fr", { action: "proposer", id, ligne: 0, chantier: "c1aaaaaa" })).statut, 403, `proposition sur ${id}`);
  }
  // les actions réservées à d'autres droits restent refusées, comme avant
  for (const action of ["importer", "facture", "soumettre", "reprendre", "retourner", "comptable", "paiement", "supprimer", "chantier", "parametres", "etat", "appliquer", "ecarter", "regle_supprimer"]) assert.equal((await appel("/analytique", "ancien@x.fr", { action, id: "fa1entiere" })).statut, 403, `action ${action}`);
  // une facture qui n'existe pas reçoit le même refus qu'une facture hors de ses chantiers : rien à deviner
  for (const chemin of ["/analytique/pdf?id=inexistante", "/analytique/historique?id=inexistante"]) assert.equal((await appel(chemin, "ancien@x.fr")).statut, 403, chemin);
  for (const action of ["avis", "proposer", "etat", "facture", "soumettre", "comptable", "action-inconnue"]) assert.equal((await appel("/analytique", "ancien@x.fr", { action, id: "inexistante", sens: "favorable", etat: "rejetee" })).statut, 403, `${action} sur une facture inexistante`);
  // suivi administratif : fermé au conducteur, comme en production où il n'existait pas
  for (const chemin of ["/suivi", "/suivi/historique?id=p1aaaaaaaa"]) assert.equal((await appel(chemin, "ancien@x.fr")).statut, 403, chemin);
}

// --- un compte ancien à qui le suivi administratif a été ouvert sans choix de chantiers : aucune pièce de chantier
{
  const vue = await appel("/suivi", "ancien-administratif@x.fr");
  assert.equal(vue.statut, 200);
  assert.ok(!JSON.stringify(vue.json).includes("p1aaaaaaaa"), "aucune pièce tant que les chantiers ne sont pas choisis");
  assert.equal((await appel("/suivi/historique?id=p1aaaaaaaa", "ancien-administratif@x.fr")).statut, 403);
}

// --- ce qui existait déjà est conservé : le droit « finances » accordé par la direction garde la lecture d'ensemble
{
  const vue = await appel("/analytique", "ancien-finances@x.fr");
  assert.equal(vue.statut, 200);
  assert.equal(vue.json.factures.length, 3, "finances : lecture d'ensemble inchangée");
  assert.equal((await appel("/analytique", "secr@x.fr")).json.factures.length, 3, "secrétaire : inchangé");
}

// --- la direction voit ce qui reste à choisir
{
  const liste = await appel("/comptes", "patron@x.fr");
  assert.equal(liste.statut, 200);
  const c = liste.json.comptes.find((x) => x.email === "ancien@x.fr");
  assert.deepEqual(c.portee, { tous: false, a_confirmer: true, chantiers: [] }, "fiche marquée à confirmer, sans aucun chantier");
}

// --- seule une fiche enregistrée par la direction ouvre quelque chose, et seulement ce qu'elle a coché.
// Tout passe par la vraie route d'enregistrement des comptes.
const fiche = (email) => JSON.parse(COMPTES[email].droits || "{}");
const enregistrer = async (corps) => { const r = await appel("/comptes", "patron@x.fr", { nom: "Essai", profil: "conducteur", actif: true, ...corps }); assert.equal(r.statut, 200, JSON.stringify(r.json)); return r; };
{
  // une demande qui ne porte pas le choix des chantiers ne décide rien : le compte reste « à confirmer », sans chantier.
  // C'est ce qu'envoie une page de la version précédente restée ouverte (nom modifié, compte désactivé puis réactivé).
  await enregistrer({ email: "ancien@x.fr", nom: "Nouveau nom" });
  await enregistrer({ email: "ancien@x.fr", actif: false }); await enregistrer({ email: "ancien@x.fr", actif: true });
  assert.deepEqual(fiche("ancien@x.fr"), {}, "aucun choix écrit à la place de la direction");
  assert.deepEqual(porteeAnalytique("conducteur", fiche("ancien@x.fr")), { tous: false, a_confirmer: true, chantiers: [] });
  // les anciens champs d'une page restée ouverte, case « tous » cochée comprise, n'accordent rien
  await enregistrer({ email: "ancien@x.fr", tous_chantiers: true, chantiers_an: ["c1aaaaaa", "c2aaaaaa"] });
  assert.deepEqual(fiche("ancien@x.fr"), {}, "ancienne page : « tous les chantiers » n'est pas accordé");
  assert.equal((await appel("/analytique", "ancien@x.fr")).statut, 403);
  // des droits glissés dans la demande ne changent pas le périmètre
  await enregistrer({ email: "ancien@x.fr", droits: { _tous_chantiers: true, _chantiers_an: ["c1aaaaaa"], constructor: true, administration: true } });
  assert.deepEqual(fiche("ancien@x.fr"), {}, "clés internes ou réservées ignorées");

  // la direction enregistre la fiche sans rien cocher : décision prise, aucun chantier, module toujours fermé
  await enregistrer({ email: "ancien@x.fr", portee: { decision: "liste", chantiers: [] } });
  assert.deepEqual(porteeAnalytique("conducteur", fiche("ancien@x.fr")), { tous: false, a_confirmer: false, chantiers: [] });
  assert.equal((await appel("/analytique", "ancien@x.fr")).statut, 403);

  // un chantier coché : ses lignes seulement ; fichier d'origine seulement pour la facture entièrement sur ce chantier
  await enregistrer({ email: "ancien@x.fr", portee: { decision: "liste", chantiers: ["c1aaaaaa", "c1aaaaaa", "../x", "<x>", 7] } });
  assert.deepEqual(fiche("ancien@x.fr"), { _tous_chantiers: false, _chantiers_an: ["c1aaaaaa"] });
  assert.equal((await appel("/session", "ancien@x.fr")).json.droits.an_avis, true, "un chantier autorisé : le droit d'avis prend effet");
  const vue = (await appel("/analytique", "ancien@x.fr")).json;
  assert.deepEqual(vue.chantiers.map((c) => c.id), ["c1aaaaaa"]);
  assert.deepEqual(vue.factures.map((f) => f.id).sort(), ["fa1entiere", "fa2mixte00"]);
  assert.ok(vue.factures.every((f) => f.lignes.every((l) => l.chantier === "c1aaaaaa")), "aucune ligne d'un autre chantier");
  const mixte = vue.factures.find((f) => f.id === "fa2mixte00");
  assert.deepEqual([mixte.total_ht, mixte.total_ttc, mixte.pdf, mixte.remarque], [300, 0, false, ""], "facture partielle : ni total de la facture, ni fichier, ni remarque");
  assert.equal((await appel("/analytique/pdf?id=fa1entiere", "ancien@x.fr")).statut, 200);
  assert.equal((await appel("/analytique/pdf?id=fa2mixte00", "ancien@x.fr")).statut, 403, "fichier d'une facture partagée avec un autre chantier");
  assert.equal((await appel("/analytique/pdf?id=fa3autre00", "ancien@x.fr")).statut, 403, "fichier d'une facture d'un autre chantier");
  assert.equal((await appel("/analytique/historique?id=fa3autre00", "ancien@x.fr")).statut, 403);
  // même réponse, mot pour mot, pour une facture hors de ses chantiers et pour une facture qui n'existe pas
  for (const chemin of ["/analytique/pdf?id=", "/analytique/historique?id="]) assert.deepEqual(await appel(chemin + "fa3autre00", "ancien@x.fr"), await appel(chemin + "inexistante", "ancien@x.fr"), chemin);
  for (const action of ["avis", "proposer", "supprimer", "etat"]) assert.deepEqual(await appel("/analytique", "ancien@x.fr", { action, id: "fa3autre00", sens: "favorable" }), await appel("/analytique", "ancien@x.fr", { action, id: "inexistante", sens: "favorable" }), action);

  // une fois le choix fait, une demande qui ne le porte pas le conserve (désactivation, ancienne page) au lieu de l'effacer
  await enregistrer({ email: "ancien@x.fr", nom: "Encore un nom" });
  await enregistrer({ email: "ancien@x.fr", tous_chantiers: true });
  assert.deepEqual(fiche("ancien@x.fr"), { _tous_chantiers: false, _chantiers_an: ["c1aaaaaa"] }, "choix conservé, et pas élargi par une ancienne page");

  // « tous les chantiers » : seulement si la direction l'a coché, et c'est écrit en clair dans le journal
  journal.length = 0;
  await enregistrer({ email: "ancien@x.fr", portee: { decision: "tous" } });
  assert.deepEqual(fiche("ancien@x.fr"), { _tous_chantiers: true });
  assert.ok(journal.some((l) => /accès à tous les chantiers/.test(l)), "décision « tous les chantiers » lisible dans le journal");
  assert.equal((await appel("/analytique", "ancien@x.fr")).json.factures.length, 3);
  await enregistrer({ email: "ancien@x.fr", actif: true });
  assert.deepEqual(fiche("ancien@x.fr"), { _tous_chantiers: true }, "« tous » conservé quand la demande ne porte pas le choix");

  // changement de profil : le choix des chantiers ne suit pas, et ne revient pas tout seul
  await enregistrer({ email: "ancien@x.fr", profil: "secretaire" });
  assert.deepEqual(fiche("ancien@x.fr"), {}, "secrétaire : aucun réglage de chantiers");
  await enregistrer({ email: "ancien@x.fr", profil: "conducteur" });
  assert.deepEqual(porteeAnalytique("conducteur", fiche("ancien@x.fr")), { tous: false, a_confirmer: true, chantiers: [] }, "redevenu conducteur : à choisir de nouveau, aucun chantier");
  assert.equal((await appel("/analytique", "ancien@x.fr")).statut, 403);

  // un compte créé aujourd'hui sans choix de chantiers n'a rien non plus
  await enregistrer({ email: "nouveau@x.fr" });
  assert.deepEqual(fiche("nouveau@x.fr"), {});
  assert.equal((await appel("/analytique", "nouveau@x.fr")).statut, 403);
  delete COMPTES["nouveau@x.fr"];
  COMPTES["ancien@x.fr"] = { profil: "conducteur", droits: ANCIEN };
}

// --- un compte ancien désactivé n'entre nulle part
COMPTES["ancien@x.fr"].actif = 0;
for (const chemin of ["/analytique", "/session", "/suivi", "/alertes"]) assert.equal((await appel(chemin, "ancien@x.fr")).statut, 401, `${chemin} : compte désactivé`);
delete COMPTES["ancien@x.fr"].actif;

// --- une fiche abîmée ou bricolée n'ouvre rien non plus
for (const droits of ['{"_tous_chantiers":"oui"}', '{"_tous_chantiers":1}', '{"_chantiers_an":["c1aaaaaa"]}', '{"_tous_chantiers":null,"_chantiers_an":["c1aaaaaa","c2aaaaaa"]}', "pas du json", "[]", ""]) {
  COMPTES["ancien@x.fr"].droits = droits;
  assert.equal((await appel("/analytique", "ancien@x.fr")).statut, 403, `fiche ${droits || "(vide)"} : module fermé`);
  assert.equal((await appel("/analytique/pdf?id=fa1entiere", "ancien@x.fr")).statut, 403, `fiche ${droits || "(vide)"} : aucun fichier`);
}
COMPTES["ancien@x.fr"].droits = ANCIEN;

console.log("comptes déjà en place : aucun accès par chantier sans décision de la direction");
