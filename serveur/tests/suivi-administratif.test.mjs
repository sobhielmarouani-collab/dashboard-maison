// Test de non-régression du serveur SIGMA. Données entièrement fictives. Lancement : npm test (dans serveur/).
// Suivi administratif des chantiers : droits par profil, états et échéances, liens Drive, historique.
import assert from "node:assert/strict";
const R = new URL("../src/", import.meta.url).href;
const { lireSuivi, agirSuivi, lireHistoriqueSuivi, lienDrive, situation, SuiviRefuse } = await import(R + "suivi.js");
const { droitsDe } = await import(R + "comptes.js");

const P = { chantiers: [{ id: "c1aaaaaa", nom: "Opération A", lieu: "Ville A", statut: "en_cours", dossier: "https://drive.google.com/drive/folders/1AbCdEfGhIjKlMnOpQrStUv" }, { id: "c2aaaaaa", nom: "Opération B" }] };
const PI = {}, H = [], REG = {}, J = [];
const coffre = {
  lirePartage: (c) => (P[c] ? { valeur: JSON.stringify(P[c]) } : null), lireReglage: (c) => REG[c] ?? null, ecrireReglage: (c, v) => { REG[c] = v; },
  suiviLister: () => Object.values(PI), suiviLire: (id) => PI[id] || null, suiviEcrire: (p) => { PI[p.id] = { ...p }; }, suiviSupprimer: (id) => { delete PI[id]; }, suiviRetenue: (id, v) => { PI[id].retenue = v; }, anLireFiches: () => [{ id: "c1aaaaaa", marche: 400000 }],
  suiviNoter: (piece, chantier, qui, action, detail) => { H.push({ piece, chantier, qui, action, detail, quand: Date.now() }); }, suiviHistorique: (id) => H.filter((h) => h.piece === id),
  noter: (qui, action, detail) => { J.push({ qui, action, detail }); },
};
const compte = (email, profil, ex = {}) => ({ email, profil, droits: droitsDe(profil, { ...ex, _revu: true }) }); // fiches décidées par la direction
const dir = compte("dir@x.test", "direction"), sec = compte("sec@x.test", "secretaire", { suivi_admin: true }), cond = compte("cond@x.test", "conducteur"), condOuvert = { ...compte("cond2@x.test", "conducteur", { suivi_admin: true }), portee: { tous: true, chantiers: [] } }, chef = compte("chef@x.test", "chef", { administratif: true, documents: true });
const refuse = (statut) => (e) => e instanceof SuiviRefuse && e.statut === statut;
const JOUR = Date.parse("2026-12-03T10:00:00Z"); // « aujourd'hui » fixe pour les calculs d'échéance

// --- qui entre : la secrétaire et la direction ; le conducteur seulement si la direction le lui accorde ; jamais le chef
await assert.rejects(lireSuivi(coffre, chef), refuse(403)); await assert.rejects(lireSuivi(coffre, cond), refuse(403));
for (const action of ["initialiser", "creer", "modifier", "supprimer", "modele"]) { await assert.rejects(agirSuivi(coffre, chef, { action, chantier: "c1aaaaaa" }), refuse(403), `chef : ${action}`); await assert.rejects(agirSuivi(coffre, cond, { action, chantier: "c1aaaaaa" }), refuse(403), `conducteur : ${action}`); }
assert.equal((await lireSuivi(coffre, condOuvert)).chantiers.length, 2, "conducteur à qui la direction a ouvert le suivi et tous les chantiers");
assert.equal(Object.keys(PI).length, 0, "rien n'a été écrit par un profil refusé");

// --- la secrétaire pose la liste de départ d'un chantier : rien n'est posé deux fois
assert.equal((await agirSuivi(coffre, sec, { action: "initialiser", chantier: "c1aaaaaa" })).ajoutees, 10);
assert.equal((await agirSuivi(coffre, sec, { action: "initialiser", chantier: "c1aaaaaa" })).ajoutees, 0);
await assert.rejects(agirSuivi(coffre, sec, { action: "initialiser", chantier: "inconnu" }), refuse(404));
let v = await lireSuivi(coffre, sec, JOUR);
assert.equal(v.pieces.length, 10); assert.ok(v.pieces.every((p) => p.etat === "manquant" && p.chantier === "c1aaaaaa"));
assert.deepEqual([v.chantiers[0].attendues, v.chantiers[0].recues, v.chantiers[0].completude], [10, 0, 0]);
assert.equal(v.chantiers[1].completude, null, "un chantier sans liste n'a pas de taux inventé");
assert.equal(v.chantiers[0].dossier, "https://drive.google.com/drive/folders/1AbCdEfGhIjKlMnOpQrStUv");
assert.deepEqual(v.droits, { ecrire: true, modele: false, supprimer: false, montants: false }); assert.equal(v.retenues, null, "pas de totaux sans le droit montants");

// --- liste personnalisée par chantier : ajout, et « sans objet » qui sort la pièce du calcul
const id = (await agirSuivi(coffre, sec, { action: "creer", chantier: "c1aaaaaa", type: "attestation", libelle: "Attestation URSSAF", tiers: "Sous-traitant A", etat: "recu", date: "2026-06-01", echeance: "2026-11-30", lien: "https://drive.google.com/file/d/1ZyXwVuTsRqPoNmLkJiHg/view" })).id;
await agirSuivi(coffre, sec, { action: "creer", chantier: "c1aaaaaa", type: "agrement", tiers: "Sous-traitant B" });
await agirSuivi(coffre, sec, { action: "creer", chantier: "c1aaaaaa", type: "avenant", libelle: "Avenant n° 1", etat: "a_signer" });
const doe = Object.values(PI).find((p) => p.type === "doe");
await agirSuivi(coffre, sec, { action: "modifier", id: doe.id, etat: "sans_objet" });
const marche = Object.values(PI).find((p) => p.type === "marche");
await agirSuivi(coffre, sec, { action: "modifier", id: marche.id, etat: "recu", date: "2026-09-02" });
const assurance = Object.values(PI).find((p) => p.type === "assurance");
await agirSuivi(coffre, sec, { action: "modifier", id: assurance.id, etat: "recu", echeance: "2026-12-20" });
const retenue = Object.values(PI).find((p) => p.type === "retenue");
await agirSuivi(coffre, sec, { action: "modifier", id: retenue.id, etat: "demande", prevue: "2026-11-15" });
v = await lireSuivi(coffre, sec, JOUR);
const c1 = v.chantiers[0], par = (i) => v.pieces.find((p) => p.id === i);
assert.equal(c1.attendues, 12, "13 pièces moins une sans objet");
assert.equal(par(id).situation.cle, "expire", "reçue mais validité dépassée : expirée");
assert.equal(par(assurance.id).situation.cle, "bientot"); assert.equal(par(assurance.id).situation.jours, 17);
assert.equal(par(retenue.id).situation.cle, "expire", "restitution prévue dépassée et non constatée");
assert.deepEqual([c1.recues, c1.a_signer, c1.expirees], [2, 1, 2]); assert.equal(c1.completude, 17);
assert.equal(par(id).drive_id, "1ZyXwVuTsRqPoNmLkJiHg", "l'identifiant Drive est gardé à part du lien");
// à traiter : le critique d'abord, puis l'important
assert.deepEqual(v.a_traiter.map((x) => x.niveau).slice(0, 5), ["critique", "critique", "critique", "critique", "important"]);
assert.ok(v.a_traiter.some((x) => /Retenue de garantie à récupérer/.test(x.texte)) && v.a_traiter.some((x) => /Agrément de sous-traitance manquant · Sous-traitant B/.test(x.texte)));
// restitution constatée : la retenue est soldée
await agirSuivi(coffre, sec, { action: "modifier", id: retenue.id, effective: "2026-12-02" });
assert.equal((await lireSuivi(coffre, sec, JOUR)).pieces.find((p) => p.id === retenue.id).situation.cle, "recu");

// --- liens : Google Drive seulement, jamais autre chose
assert.deepEqual(lienDrive("https://drive.google.com/drive/folders/1AbCdEfGhIjKlMnOpQrStUv?usp=sharing").drive_id, "1AbCdEfGhIjKlMnOpQrStUv");
assert.equal(lienDrive("https://drive.google.com/open?id=1AbCdEfGhIjKlMnOpQrStUv").drive_id, "1AbCdEfGhIjKlMnOpQrStUv");
for (const mauvais of ["http://drive.google.com/x", "https://exemple.test/doc", "javascript:alert(1)", "https://drive.google.com.exemple.test/d/1AbCdEfGhIjKl", "pas un lien"]) await assert.rejects(agirSuivi(coffre, sec, { action: "modifier", id, lien: mauvais }), refuse(400), mauvais);
assert.equal(PI[id].lien, "https://drive.google.com/file/d/1ZyXwVuTsRqPoNmLkJiHg/view", "un lien refusé ne remplace pas le lien enregistré");

// --- entrées nettoyées : type, état et dates inconnus refusés
await assert.rejects(agirSuivi(coffre, sec, { action: "creer", chantier: "c1aaaaaa", type: "inconnu" }), refuse(400));
await assert.rejects(agirSuivi(coffre, sec, { action: "modifier", id, etat: "valide_par_magie" }), refuse(400));
await assert.rejects(agirSuivi(coffre, sec, { action: "modifier", id, echeance: "31/12/2026" }), refuse(400));
await assert.rejects(agirSuivi(coffre, sec, { action: "modifier", id: "inconnu", etat: "recu" }), refuse(404));


// --- retenue de garantie : dates et étapes pour la secrétaire ; les sommes seulement avec le droit « montants »
const secM = compte("sec3@x.test", "secretaire", { suivi_admin: true, montants: true });
const rg = retenue.id; PI[rg].effective = ""; PI[rg].prevue = "2026-11-15";
await agirSuivi(coffre, sec, { action: "retenue", id: rg, reception: "2025-11-15", caution: { reference: "CB-TEST-1", date: "2025-12-01" } });
await assert.rejects(agirSuivi(coffre, sec, { action: "retenue", id: rg, montant: 20000 }), refuse(403), "sans le droit montants, pas de somme");
await assert.rejects(agirSuivi(coffre, sec, { action: "restitution", id: rg, montant: 100 }), refuse(403));
await assert.rejects(agirSuivi(coffre, secM, { action: "restitution", id: rg, montant: 100 }), refuse(400), "pas de restitution sans montant initial");
await agirSuivi(coffre, secM, { action: "retenue", id: rg, montant: 20000 });
for (const mauvais of [-5, "abc", 0, 999999999999]) await assert.rejects(agirSuivi(coffre, secM, { action: "restitution", id: rg, montant: mauvais }), refuse(400), String(mauvais));
await agirSuivi(coffre, secM, { action: "restitution", id: rg, montant: 5000, date: "2026-11-20", note: "Premier versement" });
await assert.rejects(agirSuivi(coffre, secM, { action: "restitution", id: rg, montant: 15000.01 }), refuse(400), "jamais plus que le reste");
await assert.rejects(agirSuivi(coffre, secM, { action: "retenue", id: rg, montant: 4000 }), refuse(400), "le montant initial ne descend pas sous le déjà restitué");
await assert.rejects(agirSuivi(coffre, sec, { action: "retenue", id: marche.id, reception: "2026-01-01" }), refuse(404), "action réservée aux retenues");
let vm = await lireSuivi(coffre, secM, JOUR), pr = vm.pieces.find((p) => p.id === rg);
assert.deepEqual([pr.retenue.montant, pr.retenue.restitue, pr.retenue.restant, pr.retenue.soldee], [20000, 5000, 15000, false]);
assert.deepEqual([pr.retenue.reception, pr.retenue.caution.reference, pr.retenue.restitutions.length], ["2025-11-15", "CB-TEST-1", 1]);
assert.equal(pr.situation.cle, "expire", "restitution prévue dépassée, reste dû : échue");
assert.deepEqual(vm.retenues.total, { initial: 20000, restitue: 5000, restant: 15000, echu: 15000, prochain: 0 }); assert.deepEqual(vm.retenues.par_chantier.map((x) => [x.chantier, x.restant]), [["c1aaaaaa", 15000]]);
assert.equal(vm.retenues.marches, undefined, "le marché du chantier n'est donné qu'avec le droit finances"); assert.equal((await lireSuivi(coffre, dir, JOUR)).retenues.marches.c1aaaaaa, 400000);
// la même retenue vue sans le droit montants : aucune somme nulle part
const vs = await lireSuivi(coffre, sec, JOUR), ps = vs.pieces.find((p) => p.id === rg);
assert.ok(!("montant" in ps.retenue) && !("restant" in ps.retenue) && ps.retenue.restitutions.every((x) => !("montant" in x)) && vs.retenues === null);
assert.ok(!/20000|15000|5000/.test(JSON.stringify(vs)), "aucun montant ne sort du serveur sans le droit");
assert.ok(H.filter((h) => h.piece === rg).every((h) => !/\d{4,}(?!-)/.test(h.detail.replace(/\d{4}-\d{2}-\d{2}/g, ""))), "aucune somme dans l'historique");
// échéance proche, suggestion contrôlable, relances, justificatifs
PI[rg].prevue = "2026-12-20"; vm = await lireSuivi(coffre, secM, JOUR);
assert.deepEqual([vm.retenues.total.echu, vm.retenues.total.prochain], [0, 15000], "à réclamer dans les 30 jours");
PI[rg].prevue = ""; assert.equal((await lireSuivi(coffre, sec, JOUR)).pieces.find((p) => p.id === rg).retenue.prevue_suggeree, "2026-11-15", "suggestion : réception + un an, jamais imposée");
assert.equal(PI[rg].prevue, "", "la suggestion n'est pas enregistrée d'office");
await agirSuivi(coffre, sec, { action: "relance", id: rg, note: "Courrier au maître d'ouvrage" });
await agirSuivi(coffre, sec, { action: "justificatif", id: rg, libelle: "PV de réception", lien: "https://drive.google.com/file/d/1QwErTyUiOpAsDfGh/view" });
await assert.rejects(agirSuivi(coffre, sec, { action: "justificatif", id: rg, lien: "https://exemple.test/x" }), refuse(400));
const pj = (await lireSuivi(coffre, sec, JOUR)).pieces.find((p) => p.id === rg).retenue;
assert.deepEqual([pj.relances.length, pj.relances[0].qui, pj.justificatifs[0].drive_id], [1, "sec@x.test", "1QwErTyUiOpAsDfGh"]);
// solde : la restitution du reste fixe la date effective et clôt la retenue
await agirSuivi(coffre, secM, { action: "restitution", id: rg, montant: 15000, date: "2026-12-02" });
vm = await lireSuivi(coffre, secM, JOUR); pr = vm.pieces.find((p) => p.id === rg);
assert.deepEqual([pr.retenue.restant, pr.retenue.soldee, pr.effective, pr.situation.cle], [0, true, "2026-12-02", "recu"]); assert.equal(vm.retenues.total.restant, 0);
await assert.rejects(agirSuivi(coffre, secM, { action: "restitution_retirer", id: rg, rang: 0 }), refuse(403), "retirer une restitution : direction seulement");
await agirSuivi(coffre, dir, { action: "restitution_retirer", id: rg, rang: 1 });
assert.equal((await lireSuivi(coffre, dir, JOUR)).pieces.find((p) => p.id === rg).retenue.restant, 15000);
for (const etape of ["Retenue de garantie modifiée", "Restitution partielle", "Relance notée", "Justificatif ajouté", "Restitution : retenue soldée", "Restitution retirée"]) assert.ok(H.some((h) => h.piece === rg && h.action === etape), `historique : ${etape}`);
await assert.rejects(agirSuivi(coffre, chef, { action: "restitution", id: rg, montant: 1 }), refuse(403));

// --- suppression et modèle : réservés à la direction ; l'historique survit à la suppression
await assert.rejects(agirSuivi(coffre, sec, { action: "supprimer", id }), refuse(403));
await assert.rejects(agirSuivi(coffre, sec, { action: "modele", modele: [{ type: "marche" }] }), refuse(403));
assert.ok(PI[id]);
await agirSuivi(coffre, dir, { action: "modele", modele: [{ type: "marche", libelle: "Marché signé" }, { type: "ppsps" }, { type: "inconnu" }] });
assert.equal((await agirSuivi(coffre, dir, { action: "initialiser", chantier: "c2aaaaaa" })).ajoutees, 2, "le modèle de la direction s'applique aux chantiers suivants");
await agirSuivi(coffre, dir, { action: "supprimer", id });
assert.ok(!PI[id]);
const hist = (await lireHistoriqueSuivi(coffre, dir, id)).historique.map((h) => h.action);
assert.deepEqual(hist, ["Pièce ajoutée", "Pièce supprimée"]);
assert.ok(H.every((h) => h.qui && h.action) && H.some((h) => /état : Manquant → Reçu/.test(h.detail)), "chaque changement d'état est tracé avec son auteur");
assert.ok(J.some((j) => /supprimée/.test(j.action)) && J.some((j) => /Modèle/.test(j.action)), "suppression et modèle inscrits au journal de la direction");
await assert.rejects(lireHistoriqueSuivi(coffre, chef, id), refuse(403));

// --- conducteur limité à certains chantiers : il ne voit et ne modifie que ceux-là ; aucun chantier = rien
const condB = { ...condOuvert, portee: { tous: false, chantiers: ["c2aaaaaa"] } }, condRien = { ...condOuvert, portee: { tous: false, chantiers: [] } };
const vB = await lireSuivi(coffre, condB, JOUR);
assert.deepEqual(vB.chantiers.map((c) => c.id), ["c2aaaaaa"]); assert.ok(vB.pieces.length && vB.pieces.every((p) => p.chantier === "c2aaaaaa") && vB.a_traiter.every((x) => x.chantier === "c2aaaaaa"));
await assert.rejects(agirSuivi(coffre, condB, { action: "modifier", id: marche.id, etat: "manquant" }), refuse(404), "pièce d'un chantier non autorisé");
await assert.rejects(agirSuivi(coffre, condB, { action: "creer", chantier: "c1aaaaaa", type: "os" }), refuse(404));
await assert.rejects(agirSuivi(coffre, condB, { action: "initialiser", chantier: "c1aaaaaa" }), refuse(404));
await assert.rejects(lireHistoriqueSuivi(coffre, condB, marche.id), refuse(403));
assert.equal(PI[marche.id].etat, "recu");
const vR = await lireSuivi(coffre, condRien, JOUR);
assert.deepEqual([vR.chantiers.length, vR.pieces.length, vR.a_traiter.length], [0, 0, 0], "aucun chantier coché : aucun accès");

// --- un chantier retiré de la liste ne remonte plus ses pièces
P.chantiers = [P.chantiers[0]];
assert.ok((await lireSuivi(coffre, sec, JOUR)).pieces.every((p) => p.chantier === "c1aaaaaa"));
assert.equal(situation({ etat: "recu", type: "marche", echeance: "" }).cle, "recu");
console.log("suivi administratif des chantiers : conforme");
