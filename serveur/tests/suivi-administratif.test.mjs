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
  suiviLister: () => Object.values(PI), suiviLire: (id) => PI[id] || null, suiviEcrire: (p) => { PI[p.id] = { ...p }; }, suiviSupprimer: (id) => { delete PI[id]; },
  suiviNoter: (piece, chantier, qui, action, detail) => { H.push({ piece, chantier, qui, action, detail, quand: Date.now() }); }, suiviHistorique: (id) => H.filter((h) => h.piece === id),
  noter: (qui, action, detail) => { J.push({ qui, action, detail }); },
};
const compte = (email, profil, ex = {}) => ({ email, profil, droits: droitsDe(profil, ex) });
const dir = compte("dir@x.test", "direction"), sec = compte("sec@x.test", "secretaire"), cond = compte("cond@x.test", "conducteur"), condOuvert = compte("cond2@x.test", "conducteur", { administratif: true }), chef = compte("chef@x.test", "chef", { administratif: true, documents: true });
const refuse = (statut) => (e) => e instanceof SuiviRefuse && e.statut === statut;
const JOUR = Date.parse("2026-12-03T10:00:00Z"); // « aujourd'hui » fixe pour les calculs d'échéance

// --- qui entre : la secrétaire et la direction ; le conducteur seulement si la direction le lui accorde ; jamais le chef
await assert.rejects(lireSuivi(coffre, chef), refuse(403)); await assert.rejects(lireSuivi(coffre, cond), refuse(403));
for (const action of ["initialiser", "creer", "modifier", "supprimer", "modele"]) { await assert.rejects(agirSuivi(coffre, chef, { action, chantier: "c1aaaaaa" }), refuse(403), `chef : ${action}`); await assert.rejects(agirSuivi(coffre, cond, { action, chantier: "c1aaaaaa" }), refuse(403), `conducteur : ${action}`); }
assert.equal((await lireSuivi(coffre, condOuvert)).chantiers.length, 2);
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
assert.deepEqual(v.droits, { ecrire: true, modele: false, supprimer: false });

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
assert.ok(!("montant" in PI[id]), "aucun montant n'est enregistré");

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

// --- un chantier retiré de la liste ne remonte plus ses pièces
P.chantiers = [P.chantiers[0]];
assert.ok((await lireSuivi(coffre, sec, JOUR)).pieces.every((p) => p.chantier === "c1aaaaaa"));
assert.equal(situation({ etat: "recu", type: "marche", echeance: "" }).cle, "recu");
console.log("suivi administratif des chantiers : conforme");
