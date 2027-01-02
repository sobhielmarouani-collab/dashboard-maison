// Appels d'offres : direction et personnes autorisées, états et retours, envois répétés et postes simultanés. Aucun réseau, données fictives.
// Depuis la racine : node --import ./serveur/tests/enregistrer.mjs serveur/tests/offres.test.mjs
import assert from "node:assert/strict";
import { baseMemoire } from "./base-memoire.mjs";
import { Coffre } from "../src/coffre.js";
import { agirOffre, lireOffres } from "../src/offres.js";

const base = baseMemoire(), vrai = new Coffre(base.ctx, {});
const coffre = new Proxy(vrai, { get: (o, k) => (typeof o[k] === "function" ? async (...a) => o[k](...a) : o[k]) });
const direction = { email: "direction@example.com", profil: "direction", droits: { appels_offres: true } };
const refus = (statut, motif, code) => (e) => { assert.equal(e.statut, statut, e.message); assert.match(e.message, motif); if (code) assert.equal(e.code, code); return true; };
let n = 0;
const cle = () => String(++n).padStart(12, "0");
const agir = (corps, compte = direction) => agirOffre(coffre, compte, { cle: cle(), ...corps });
const tous = async () => (await lireOffres(coffre, direction)).dossiers;
const un = async (id) => (await tous()).find((x) => x.id === id);
const auj = new Intl.DateTimeFormat("fr-CA", { timeZone: "Europe/Paris" }).format(new Date());
const demain = new Date(Date.parse(auj) + 864e5).toISOString().slice(0, 10);
const FICHE = { nom: "École fictive", lot: "Gros œuvre", client: "Commune fictive", remise: demain, heure: "12:00", montant: 85000000, etape: 0, manque: ["Attestation URSSAF", " Attestation  URSSAF ", "", "Mémoire"], visite: "a_faire", visite_le: "", delai: "10 mois", penalites: "", retenue: "5 %", variantes: "oui", action: "", qui: "", lien: "", note: "" };

// fermé sans le droit accordé par la direction, et toujours au chef de chantier
for (const [profil, droits] of [["secretaire", { administration: true, finances: true }], ["conducteur", {}], ["chef", { appels_offres: true }], [undefined, { appels_offres: true }]]) {
  const autre = { email: "x@example.com", profil, droits };
  await assert.rejects(lireOffres(coffre, autre), refus(403, /non autorisé/));
  await assert.rejects(agir({ action: "creer", fiche: FICHE }, autre), refus(403, /non autorisé/));
}
assert.equal((await tous()).length, 0);

// création : lignes en double ou vides retirées, même envoi compté une fois
const envoi = { action: "creer", fiche: FICHE, cle: cle() };
const { id } = await agirOffre(coffre, direction, envoi);
assert.deepEqual(await agirOffre(coffre, direction, envoi), { deja: true });
assert.equal((await tous()).length, 1);
let d = await un(id);
assert.deepEqual([d.statut, d.rev, d.manque], ["cours", 1, ["Attestation URSSAF", "Mémoire"]]);
await assert.rejects(agirOffre(coffre, direction, { action: "creer", fiche: FICHE }), refus(400, /version ancienne/));

// saisies refusées, puis le strict minimum accepté
for (const [champ, valeur, motif] of [["nom", " ", /Nom/], ["remise", "", /remise/], ["remise", "2027-02-30", /remise/], ["heure", "25:00", /Heure/], ["montant", 12.5, /Montant/], ["montant", 0, /Montant/], ["montant", -5, /Montant/], ["etape", 5, /Étape/], ["etape", "1", /Étape/], ["manque", "x", /manque/], ["manque", Array.from({ length: 16 }, (_, i) => `p${i}`), /15 lignes/], ["visite", "peut-être", /Visite/], ["variantes", "x", /Variantes/], ["lien", "https://ailleurs.example/x", /Google Drive/], ["lien", "javascript:alert(1)", /Google Drive/]])
  await assert.rejects(agir({ action: "creer", fiche: { ...FICHE, [champ]: valeur } }), refus(400, motif), champ);
const mini = (await agir({ action: "creer", fiche: { nom: "Mini", remise: auj, etape: 0, manque: [] } })).id;
assert.deepEqual([(await un(mini)).montant, (await un(mini)).visite, (await un(mini)).lot], [null, "", ""], "rien n'est deviné");

// la note garde ses lignes ; une visite notée faite garde sa date si elle est passée
const hier = new Date(Date.parse(auj) - 864e5).toISOString().slice(0, 10);
const visitee = (await agir({ action: "creer", fiche: { ...FICHE, note: "ligne 1\r\nligne 2\n- point", visite_le: hier } })).id;
await agir({ action: "visite", id: visitee, rev: 1 });
assert.deepEqual([(await un(visitee)).note, (await un(visitee)).visite_le], ["ligne 1\nligne 2\n- point", hier]);
await agir({ action: "supprimer", id: visitee, rev: 2 });

// gestes en un clic ; un second poste resté sur l'ancienne version n'écrase rien
await agir({ action: "etape", id, rev: 1, etape: 1 });
await assert.rejects(agir({ action: "etape", id, rev: 1, etape: 2 }), refus(409, /autre poste/, "change"));
await agir({ action: "recu", id, rev: 2, objet: "Mémoire" });
await assert.rejects(agir({ action: "recu", id, rev: 3, objet: "Mémoire" }), refus(409, /déjà notée/));
await agir({ action: "visite", id, rev: 3 });
d = await un(id);
assert.deepEqual([d.etape, d.manque, d.visite, d.visite_le], [1, ["Attestation URSSAF"], "faite", auj]);

// chaque état a son retour, et la fiche est gardée
const passe = async (action, statut, plus = {}) => { await agir({ action, id, rev: (await un(id)).rev, ...plus }); d = await un(id); assert.equal(d.statut, statut, action); };
const interdit = async (action) => assert.rejects(agir({ action, id, rev: (await un(id)).rev, date: auj }), refus(409, /plus dans cet état|plus en cours/), action);
await interdit("gagner");
await assert.rejects(agir({ action: "deposer", id, rev: d.rev, date: demain }), refus(400, /futur/));
await passe("deposer", "attente", { date: auj });
assert.equal(d.depose_le, auj);
await interdit("etape"); await interdit("sans_suite"); await interdit("deposer");
await passe("perdre", "perdu", { motif: "Trop cher" });
assert.deepEqual([d.motif, d.decide_le, d.depose_le], ["Trop cher", auj, auj]);
await agir({ action: "modifier", id, rev: d.rev, fiche: { ...FICHE, nom: "École renommée" } });
d = await un(id);
assert.deepEqual([d.nom, d.statut, d.motif], ["École renommée", "perdu", "Trop cher"], "corriger la fiche ne change pas le résultat");
await passe("attendre", "attente");
assert.deepEqual([d.motif, d.decide_le, d.depose_le], ["", "", auj]);
await passe("gagner", "gagne"); await passe("attendre", "attente"); await passe("reprendre", "cours");
assert.equal(d.depose_le, "");
await passe("sans_suite", "sans_suite"); await passe("reprendre", "cours");

// suppression : version exigée, l'autre dossier reste
await assert.rejects(agir({ action: "supprimer", id, rev: 1 }), refus(409, /autre poste/));
await agir({ action: "supprimer", id, rev: d.rev });
await assert.rejects(agir({ action: "etape", id, rev: d.rev, etape: 1 }), refus(404, /n'existe plus/));
assert.deepEqual((await tous()).map((x) => x.id), [mini]);
// avec le droit : tout, sauf la suppression
for (const profil of ["secretaire", "conducteur"]) {
  const autre = { email: profil + "@example.com", profil, droits: { appels_offres: true } }, vue = await lireOffres(coffre, autre);
  assert.deepEqual([vue.droits.supprimer, vue.dossiers.length], [false, 1]);
  await agir({ action: "etape", id: mini, rev: vue.dossiers[0].rev, etape: 1 }, autre);
  await assert.rejects(agir({ action: "supprimer", id: mini, rev: vue.dossiers[0].rev + 1 }, autre), refus(403, /Seule la direction/));
}
assert.equal((await lireOffres(coffre, direction)).droits.supprimer, true);
await assert.rejects(agir({ action: "creer", fiche: { ...FICHE, remise: "0202-01-05" } }), refus(400, /année à vérifier/));
await assert.rejects(agir({ action: "creer", fiche: { ...FICHE, lien: "https://drive.google.com/drive/folders/" + "a".repeat(400) } }), refus(400, /trop long/));
await assert.rejects(agir({ action: "toString", id: mini, rev: (await lireOffres(coffre, direction)).dossiers[0].rev }), refus(400, /inconnue/));
assert.match(vrai.lireJournal(50).map((l) => l.action).join(), /supprimé.*ajouté/s);
console.log("appels d'offres : tout est bon");
