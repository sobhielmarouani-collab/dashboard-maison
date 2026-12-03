// Test de non-régression du serveur SIGMA. Données entièrement fictives. Lancement : npm test (dans serveur/).
// Alertes et rappels : niveaux, jalons, destinataires, états, absence de doublon, remontée, clôture automatique.
import assert from "node:assert/strict";
const R = new URL("../src/", import.meta.url).href;
const { evaluerAlertes, lireAlertes, agirAlerte, lireHistoriqueAlerte, jalonAtteint, nomJalon, reglesAlertes, JALONS, NIVEAUX, AlerteRefusee } = await import(R + "alertes.js");
const { compteDe } = await import(R + "comptes.js");

const env = { ADRESSES_AUTORISEES: "dir@x.test" };
const COMPTES = [
  { email: "sec@x.test", nom: "Sec", profil: "secretaire", actif: 1, droits: "{}" },
  { email: "cond@x.test", nom: "Cond", profil: "conducteur", actif: 1, droits: JSON.stringify({ administratif: true, _tous_chantiers: false, _chantiers_an: ["c2aaaaaa"] }) },
  { email: "chef@x.test", nom: "Chef", profil: "chef", actif: 1, droits: JSON.stringify({ _chantiers: ["c1aaaaaa"] }) },
  { email: "parti@x.test", nom: "Parti", profil: "secretaire", actif: 0, droits: "{}" },
];
const P = { chantiers: [{ id: "c1aaaaaa", nom: "Opération A" }, { id: "c2aaaaaa", nom: "Opération B" }] };
let PIECES = [], FACTURES = [], TACHES = [];
const A = new Map(), H = [], AVIS = [], REG = {}, J = [];
const coffre = {
  lireCompte: async (e) => COMPTES.find((c) => c.email === e) || null, listerComptes: async () => COMPTES,
  lirePartage: (c) => (P[c] ? { valeur: JSON.stringify(P[c]) } : null), lireReglage: (c) => REG[c] ?? null, ecrireReglage: (c, v) => { REG[c] = v; },
  suiviLister: () => PIECES, anListerFactures: () => FACTURES, listerTaches: () => TACHES,
  alertesLister: (pour) => [...A.values()].filter((a) => !pour || a.pour === pour).map((a) => ({ ...a })), alerteLire: (cle, pour) => (A.has(`${cle}|${pour}`) ? { ...A.get(`${cle}|${pour}`) } : null),
  alerteEcrire: (a) => { A.set(`${a.cle}|${a.pour}`, { ...a, remontee: a.remontee ? 1 : 0 }); }, alerteNoter: (cle, pour, qui, action, detail) => { H.push({ cle, pour, qui, action, detail }); }, alertesHistorique: (cle, pour) => H.filter((h) => h.cle === cle && h.pour === pour),
  creerAvis: (pour, texte) => { AVIS.push({ pour, texte }); }, noter: (qui, action, detail) => { J.push({ qui, action, detail }); },
};
const jour = (j) => Date.parse(`${j}T09:00:00Z`);
const piece = (id, chantier, plus) => ({ id, chantier, type: "attestation", libelle: "Attestation URSSAF", tiers: "Sous-traitant A", etat: "recu", echeance: "", prevue: "", effective: "", retenue: "{}", cree: jour("2026-10-01"), ...plus });
const de = (pour) => [...A.values()].filter((a) => a.pour === pour);
const refuse = (statut) => (e) => e instanceof AlerteRefusee && e.statut === statut;
const [dir, sec, cond, chef] = await Promise.all(["dir@x.test", "sec@x.test", "cond@x.test", "chef@x.test"].map((e) => compteDe(env, coffre, e)));

// --- jalons
assert.deepEqual(JALONS, [-30, -15, -7, -1, 0, 1, 3, 7]); assert.deepEqual(NIVEAUX, ["information", "important", "urgent", "critique"]);
assert.deepEqual([-30, -1, 0, 3].map(nomJalon), ["J-30", "J-1", "Jour J", "J+3"]);
assert.equal(jalonAtteint(JALONS, "2026-12-31", "2026-11-30"), null, "avant J-30 : rien"); assert.equal(jalonAtteint(JALONS, "2026-12-31", "2026-12-01"), -30);
assert.equal(jalonAtteint(JALONS, "2026-12-31", "2026-12-20"), -15); assert.equal(jalonAtteint(JALONS, "2026-12-31", "2026-12-31"), 0); assert.equal(jalonAtteint(JALONS, "2026-12-31", "2027-02-01"), 7);

// --- une pièce qui expire le 31 décembre, sur un chantier que le conducteur ne suit pas
PIECES = [piece("p1", "c1aaaaaa", { echeance: "2026-12-31" })];
assert.deepEqual(await evaluerAlertes(env, coffre, jour("2026-11-20")), { creees: 0, rappels: 0, rouvertes: 0, remontees: 0, cloturees: 0 }, "avant le premier jalon : aucune alerte");
let b = await evaluerAlertes(env, coffre, jour("2026-12-01"));
assert.equal(b.creees, 1);
assert.deepEqual(de("sec@x.test").map((a) => [a.niveau, a.jalon, a.etat]), [["information", "-30", "nouvelle"]]);
assert.equal(de("cond@x.test").length, 0, "chantier non autorisé pour le conducteur : pas d'alerte"); assert.equal(de("chef@x.test").length, 0, "sans le droit : pas d'alerte");
assert.equal(de("dir@x.test").length, 0, "la direction ne reçoit que les remontées"); assert.equal(de("parti@x.test").length, 0, "compte désactivé : rien");
assert.deepEqual(AVIS.map((x) => x.pour), ["sec@x.test"]);
// relancé le même jour, dix fois : aucun doublon, aucune seconde notification
for (let i = 0; i < 10; i++) b = await evaluerAlertes(env, coffre, jour("2026-12-01") + i * 60000);
assert.deepEqual([b.creees, b.rappels, A.size, AVIS.length], [0, 0, 1, 1], "jamais deux fois la même notification");
// chaque nouveau jalon : un rappel, un seul, avec son niveau
const suite = [["2026-12-16", "-15", "important"], ["2026-12-24", "-7", "important"], ["2026-12-30", "-1", "urgent"], ["2026-12-31", "0", "urgent"], ["2027-01-01", "1", "critique"]];
for (const [j, jalon, niveau] of suite) { b = await evaluerAlertes(env, coffre, jour(j)); assert.equal(b.rappels, 1, j); assert.deepEqual([de("sec@x.test")[0].jalon, de("sec@x.test")[0].niveau], [jalon, niveau], j); await evaluerAlertes(env, coffre, jour(j) + 3600000); }
assert.equal(AVIS.length, 6, "une notification par jalon, pas davantage");
assert.match(AVIS.at(-1).texte, /^Rappel J\+1 \(critique\)/);

// --- lecture : chacun ne voit que les siennes
const cle = de("sec@x.test")[0].cle;
REG["alertes:dernier"] = JSON.stringify({ quand: jour("2027-01-01") });
let v = await lireAlertes(env, coffre, sec, jour("2027-01-01") + 1000);
assert.deepEqual([v.alertes.length, v.nouvelles, v.par_niveau.critique], [1, 1, 1]); assert.equal(v.regles, undefined, "les règles ne sont montrées qu'à la direction");
assert.equal((await lireAlertes(env, coffre, chef, jour("2027-01-01") + 1000)).alertes.length, 0);
await assert.rejects(agirAlerte(env, coffre, chef, { action: "traitee", cle }), refuse(404), "on n'agit pas sur l'alerte d'un autre");
await assert.rejects(lireHistoriqueAlerte(coffre, cond, cle), refuse(404));
// lue, puis reportée : pas de rappel pendant le report, retour à l'échéance du report
await agirAlerte(env, coffre, sec, { action: "lue", cle }, jour("2027-01-01"));
assert.equal(de("sec@x.test")[0].etat, "lue");
await assert.rejects(agirAlerte(env, coffre, sec, { action: "reporter", cle, jusqu: "2027-01-01" }, jour("2027-01-01")), refuse(400), "pas de report à aujourd'hui");
await assert.rejects(agirAlerte(env, coffre, sec, { action: "reporter", cle, jusqu: "2027-01-10" }, jour("2027-01-01")), refuse(400), "critique : trois jours au plus");
await agirAlerte(env, coffre, sec, { action: "reporter", cle, jusqu: "2027-01-03", note: "Relance faite par téléphone" }, jour("2027-01-01"));
const avant = AVIS.length;
b = await evaluerAlertes(env, coffre, jour("2027-01-02"));
assert.deepEqual([b.rappels, b.rouvertes, AVIS.length], [0, 0, avant], "reportée : silence");
// --- le 4 janvier : report terminé, jalon J+3 atteint, toujours critique et non traitée → remontée à la direction, une fois
b = await evaluerAlertes(env, coffre, jour("2027-01-04"));
assert.deepEqual([b.rouvertes, b.rappels, b.remontees], [1, 1, 1]);
assert.deepEqual(de("dir@x.test").map((a) => [a.niveau, a.etat, a.remontee]), [["critique", "nouvelle", 1]]); assert.match(de("dir@x.test")[0].titre, /^Non traitée : /);
b = await evaluerAlertes(env, coffre, jour("2027-01-08"));
assert.equal(b.remontees, 0, "une seule remontée"); assert.equal(de("dir@x.test").length, 1); assert.equal(de("dir@x.test")[0].etat, "nouvelle", "la copie de la direction reste ouverte tant que rien n'est traité");
// --- traitée : plus aucun rappel, même si l'échéance reste dépassée
await agirAlerte(env, coffre, sec, { action: "traitee", cle, note: "Nouvelle attestation demandée" }, jour("2027-01-08"));
const n2 = AVIS.filter((x) => x.pour === "sec@x.test").length;
b = await evaluerAlertes(env, coffre, jour("2027-01-20"));
assert.equal(AVIS.filter((x) => x.pour === "sec@x.test").length, n2); assert.equal(de("sec@x.test")[0].etat, "traitee");
assert.equal(b.cloturees, 1, "traitée par la secrétaire : la copie de la direction se clôt"); assert.equal(de("dir@x.test")[0].etat, "cloturee");
await assert.rejects(agirAlerte(env, coffre, sec, { action: "reporter", cle, jusqu: "2027-01-25" }, jour("2027-01-20")), refuse(409));
const h = (await lireHistoriqueAlerte(coffre, sec, cle)).historique.map((x) => x.action);
for (const etape of ["Créée", "Rappel J-15", "Rappel Jour J", "Lue", "Reportée", "Report terminé", "Rappel J+3", "Remontée à la direction", "Traitée"]) assert.ok(h.includes(etape), `historique : ${etape}`);
// --- nouvelle attestation reçue, nouvelle échéance : une nouvelle alerte naîtra à son heure
PIECES = [piece("p1", "c1aaaaaa", { echeance: "2027-12-31" })];
b = await evaluerAlertes(env, coffre, jour("2027-01-21"));
assert.deepEqual([b.cloturees, b.creees, A.size], [0, 0, 2], "nouvelle échéance lointaine : rien de neuf pour l'instant");
b = await evaluerAlertes(env, coffre, jour("2027-12-01"));
assert.equal(b.creees, 1, "la nouvelle échéance donne une nouvelle alerte à son premier jalon"); assert.equal(de("sec@x.test").length, 2);

// --- autres sources, autres destinataires
A.clear(); AVIS.length = 0;
PIECES = [piece("p2", "c2aaaaaa", { type: "retenue", libelle: "Retenue de garantie", etat: "demande", prevue: "2027-03-10", retenue: JSON.stringify({ montant: 1000, restitutions: [{ montant: 400 }] }) }), piece("p3", "c2aaaaaa", { type: "retenue", etat: "demande", prevue: "2027-03-01", retenue: JSON.stringify({ montant: 1000, restitutions: [{ montant: 1000 }] }) }), piece("p4", "c2aaaaaa", { type: "agrement", libelle: "Agrément de sous-traitance", etat: "manquant", cree: jour("2027-03-01") })];
FACTURES = [{ id: "f1", etat: "a_valider", fournisseur: "Fournisseur A", numero: "N-1", suivi: JSON.stringify({ retour: { quand: jour("2027-02-27"), qui: "dir@x.test", motif: "x" } }) }, { id: "f2", etat: "a_valider", fournisseur: "Fournisseur B", numero: "N-2", suivi: JSON.stringify({ soumise: { quand: jour("2027-03-01"), qui: "sec@x.test" } }) }, { id: "f3", etat: "validee", fournisseur: "C", suivi: "{}" }];
TACHES = [{ id: 7, texte: "Rapporter les bons de livraison", pour: "chef@x.test", auteur: "sec@x.test", limite: "2027-02-27", fait: 0 }, { id: 8, texte: "Faite", pour: "chef@x.test", limite: "2027-02-01", fait: 5 }, { id: 9, texte: "Pas encore en retard", pour: "chef@x.test", limite: "2027-03-05", fait: 0 }];
await evaluerAlertes(env, coffre, jour("2027-03-02"));
const cat = (pour) => de(pour).map((a) => a.categorie).sort();
assert.deepEqual(cat("sec@x.test"), ["facture_retournee", "piece_manquante", "retenue_restitution"], "la retenue soldée ne déclenche rien");
assert.deepEqual(cat("cond@x.test"), ["piece_manquante", "retenue_restitution"], "le conducteur : son chantier autorisé seulement, pas les factures");
assert.deepEqual(cat("chef@x.test"), ["tache_retard"]); assert.equal(de("chef@x.test")[0].niveau, "urgent", "J+3 de retard");
assert.deepEqual(cat("dir@x.test"), ["facture_a_valider"], "personne d'autre ne valide : la direction la reçoit");
assert.equal(de("sec@x.test").find((a) => a.categorie === "facture_retournee").niveau, "urgent");
assert.ok(AVIS.every((x) => !/1000|400/.test(x.texte)), "aucun montant dans une notification");
// la tâche est faite, la facture corrigée : clôture automatique
TACHES[0].fait = 1; FACTURES[0].suivi = "{}";
b = await evaluerAlertes(env, coffre, jour("2027-03-03"));
assert.equal(b.cloturees, 2); assert.equal(de("chef@x.test")[0].etat, "cloturee");
// un droit retiré : l'alerte se clôt chez la personne qui n'a plus à la voir
COMPTES[1].droits = JSON.stringify({ administratif: false });
b = await evaluerAlertes(env, coffre, jour("2027-03-03") + 1000);
assert.ok(de("cond@x.test").every((a) => a.etat === "cloturee"));

// --- règles : la direction seule ; jalons parmi les huit permis ; une catégorie coupée ne crée plus rien
await assert.rejects(agirAlerte(env, coffre, sec, { action: "regles", regles: {} }), refuse(403));
await agirAlerte(env, coffre, dir, { action: "regles", regles: { piece_manquante: { actif: false }, retenue_restitution: { jalons: [-15, 0, 99, "x", -15] }, inconnue: { actif: true } } });
const r = await reglesAlertes(coffre);
assert.deepEqual([r.piece_manquante.actif, r.retenue_restitution.jalons, r.piece_validite.jalons.length, "inconnue" in r], [false, [-15, 0], 8, false]);
assert.ok((await lireAlertes(env, coffre, dir, jour("2027-03-03") + 2000)).regles.tache_retard);
A.clear(); await evaluerAlertes(env, coffre, jour("2027-03-04"));
assert.ok(!cat("sec@x.test").includes("piece_manquante"), "catégorie coupée par la direction");
assert.ok(J.some((x) => /Règles d'alertes/.test(x.action)));
console.log("alertes et rappels : conformes");
