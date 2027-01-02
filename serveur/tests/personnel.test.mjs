// Personnel : droits par profil, renseignements refusés, envois répétés, postes simultanés, départ et reprise, ancienne liste d'un appareil. Aucun réseau, données fictives.
// Depuis la racine : node --import ./serveur/tests/enregistrer.mjs serveur/tests/personnel.test.mjs
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { baseMemoire } from "./base-memoire.mjs";
import { Coffre } from "../src/coffre.js";
import { droitsDe } from "../src/comptes.js";
import { agirPersonnel, lirePersonnel } from "../src/personnel.js";

const base = baseMemoire(), vrai = new Coffre(base.ctx, {});
const coffre = new Proxy(vrai, { get: (o, k) => (typeof o[k] === "function" ? async (...a) => o[k](...a) : o[k]) });
const compte = (profil, droits = droitsDe(profil)) => ({ email: `${profil}@example.com`, profil, droits });
const direction = compte("direction"), secretaire = compte("secretaire");
const refus = (statut, motif, code) => (e) => { assert.equal(e.statut, statut, e.message); assert.match(e.message, motif); if (code) assert.equal(e.code, code); return true; };
let n = 0;
const cle = () => String(++n).padStart(12, "0");
const agir = (corps, qui = secretaire) => agirPersonnel(coffre, qui, { cle: cle(), ...corps });
const tous = async () => (await lirePersonnel(coffre, secretaire)).fiches;
const un = async (id) => (await tous()).find((x) => x.id === id);
const auj = new Intl.DateTimeFormat("fr-CA", { timeZone: "Europe/Paris" }).format(new Date());
const decale = (j) => new Date(Date.parse(auj) + j * 864e5).toISOString().slice(0, 10);
const chantiers = (l) => vrai.sql.exec("INSERT OR REPLACE INTO partage (cle, valeur, modifie, auteur) VALUES ('chantiers', ?, 1, 'x')", JSON.stringify(l));
chantiers([{ id: "fg", nom: "Frais généraux" }, { id: "aaaaaa111111", nom: "[ESSAI] Résidence" }]);
const HAB = { nom: "CACES R489", fin: decale(30), lien: "https://drive.google.com/file/d/1QwErTyUiOpAsDfGh/view" };
const FICHE = { nom: " [ESSAI]  Ouvrier A ", fonction: "Maçon", statut: "interimaire", agence: "[ESSAI] Agence", equipe: "Équipe 1", chantier: "aaaaaa111111", entree: decale(-100), situation: "chantier", note: "ligne 1\r\nligne 2", habilitations: [HAB] };

// droits : la secrétaire sans le droit, et les profils de chantier même avec le droit, sont refusés par le serveur
for (const qui of [compte("conducteur", { personnel_admin: true, administration: true }), compte("chef", { personnel_admin: true }), compte("secretaire", { personnel_admin: false }), compte(undefined, {})]) {
  await assert.rejects(lirePersonnel(coffre, qui), refus(403, /non autorisé/));
  await assert.rejects(agir({ action: "creer", fiche: FICHE }, qui), refus(403, /non autorisé/));
}
assert.deepEqual([(await lirePersonnel(coffre, direction)).peut_supprimer, (await lirePersonnel(coffre, secretaire)).peut_supprimer], [true, false]);
assert.deepEqual((await lirePersonnel(coffre, secretaire)).chantiers, [{ id: "aaaaaa111111", nom: "[ESSAI] Résidence" }]);

// création : même envoi compté une fois
const envoi = { action: "creer", fiche: FICHE, cle: cle() };
const { id } = await agirPersonnel(coffre, secretaire, envoi);
assert.deepEqual(await agirPersonnel(coffre, secretaire, envoi), { deja: true });
assert.equal((await tous()).length, 1);
let d = await un(id);
assert.deepEqual([d.nom, d.agence, d.chantier_nom, d.note, d.parti, d.rev, d.habilitations], ["[ESSAI] Ouvrier A", "[ESSAI] Agence", "[ESSAI] Résidence", "ligne 1\nligne 2", false, 1, [HAB]]);
await assert.rejects(agirPersonnel(coffre, secretaire, { action: "creer", fiche: FICHE }), refus(400, /version ancienne/));

// ce que la fiche ne garde jamais, et les saisies à vérifier
for (const champ of ["salaire", "taux_horaire", "securite_sociale", "iban", "adresse", "motif_medical", "depart"]) await assert.rejects(agir({ action: "creer", fiche: { ...FICHE, [champ]: "x" } }), refus(400, /ne garde pas/), champ);
for (const [champ, valeur, motif] of [["nom", " ", /Nom/], ["statut", "stagiaire", /Statut/], ["situation", "malade", /Situation/], ["chantier", "inconnu", /Chantier/], ["chantier", "fg", /Chantier/], ["entree", "2027-02-30", /entrée/], ["note", "1 99 12 99 999 999 99", /sécurité sociale/], ["note", "FR76 1234 5678 9012 3456", /bancaire/], ["habilitations", "x", /liste/], ["habilitations", Array(21).fill(HAB), /20 lignes/], ["habilitations", [{ ...HAB, nom: "" }], /nom/], ["habilitations", [{ ...HAB, fin: "demain" }], /validité/], ["habilitations", [{ ...HAB, lien: "https://ailleurs.example/x" }], /Google Drive/], ["habilitations", [{ ...HAB, lien: "javascript:alert(1)" }], /Google Drive/], ["habilitations", [{ ...HAB, medecin: "x" }], /ne garde pas/]])
  await assert.rejects(agir({ action: "creer", fiche: { ...FICHE, [champ]: valeur } }), refus(400, motif), champ);
assert.equal((await tous()).length, 1);
const mini = (await agir({ action: "creer", fiche: { nom: "[ESSAI] Mini", agence: "oubliée", note: "du 2026-12-01 au 2027-01-15, tél. 01 02 03 04 05" } })).id;
d = await un(mini);
assert.deepEqual([d.statut, d.agence, d.chantier, d.situation, d.habilitations], ["", "", "", "", []], "rien n'est deviné ; pas d'agence sans intérim");

// un second poste resté sur l'ancienne version n'écrase rien
await agir({ action: "situation", id, rev: 1, situation: "conge" });
await assert.rejects(agir({ action: "situation", id, rev: 1, situation: "bureau" }, direction), refus(409, /autre poste/, "change"));
await assert.rejects(agir({ action: "situation", id, rev: 2, situation: "" }), refus(400, /Situation/));
// un chantier retiré de la liste reste sur la fiche, avec son nom
chantiers([]);
await agir({ action: "modifier", id, rev: 2, fiche: { ...FICHE, fonction: "Coffreur" } });
d = await un(id);
assert.deepEqual([d.fonction, d.chantier, d.chantier_nom, d.rev], ["Coffreur", "aaaaaa111111", "[ESSAI] Résidence", 3]);

// départ et reprise : prévu, aujourd'hui, corrigé, annulé
await assert.rejects(agir({ action: "reprendre", id, rev: 3 }), refus(409, /Aucun départ/));
await assert.rejects(agir({ action: "partir", id, rev: 3, date: "" }), refus(400, /départ/));
await assert.rejects(agir({ action: "partir", id, rev: 3, date: decale(-101) }), refus(400, /avant la date d'entrée/));
await agir({ action: "partir", id, rev: 3, date: decale(1) });
assert.deepEqual([(await un(id)).parti, (await un(id)).depart], [false, decale(1)], "départ prévu : encore en poste");
await agir({ action: "partir", id, rev: 4, date: auj });
d = await un(id);
assert.deepEqual([d.parti, d.fonction, d.habilitations.length], [true, "Coffreur", 1], "partie, la fiche reste consultable");
await assert.rejects(agir({ action: "situation", id, rev: 5, situation: "chantier" }), refus(409, /partie/));
await assert.rejects(agir({ action: "modifier", id, rev: 5, fiche: { ...FICHE, entree: decale(1) } }), refus(400, /après la date de départ/));
await agir({ action: "modifier", id, rev: 5, fiche: FICHE });
assert.equal((await un(id)).depart, auj, "corriger la fiche garde le départ");
await agir({ action: "reprendre", id, rev: 6 });
d = await un(id);
assert.deepEqual([d.parti, d.depart, d.situation], [false, "", ""], "reprise : la situation est à redire");

// ancienne liste d'un appareil : une fiche par prénom, jamais de doublon, même redemandée, renommée ou envoyée par deux postes à la fois
const liste = [{ nom: "Essai Émile", situation: "chantier" }, { nom: "essai  emile", situation: "" }, { nom: "Essai Zoé", situation: "absent" }, { nom: "[essai] MINI", situation: "" }];
const deux = await Promise.all([agir({ action: "reprendre_liste", liste }), agir({ action: "reprendre_liste", liste }, direction)]);
assert.deepEqual(deux.map((x) => x.creees).sort(), [0, 2]);
assert.equal((await tous()).length, 4);
const zoe = (await tous()).find((x) => x.nom === "Essai Zoé");
assert.equal(zoe.situation, "absent");
await agir({ action: "modifier", id: zoe.id, rev: 1, fiche: { nom: "[ESSAI] Zoé Complet" } });
assert.deepEqual(await agir({ action: "reprendre_liste", liste }), { creees: 0, deja_la: 4 });
for (const mauvaise of [[], "x", Array(201).fill(liste[0]), [{ nom: "" }], [{ nom: "x", salaire: 1 }]]) await assert.rejects(agir({ action: "reprendre_liste", liste: mauvaise }), (e) => e.statut === 400);

// suppression : direction seulement, version exigée
d = await un(id);
await assert.rejects(agir({ action: "supprimer", id, rev: d.rev }), refus(403, /Seule la direction/));
await assert.rejects(agir({ action: "supprimer", id, rev: 1 }, direction), refus(409, /autre poste/));
await agir({ action: "supprimer", id, rev: d.rev }, direction);
for (const note of ["1.85.05.78.006.084.36", "1-85-05-78-006-084-36", "1\u00a085\u00a005\u00a078\u00a0006\u00a0084\u00a036", "1  85  05  78  006  084  36", "1.05.05.78.006.084.36", "1 05 05 78 006084 36", "1 85 05 2A 006 084 36", "FR76.1234.5678.9012.3456"]) await assert.rejects(agir({ action: "creer", fiche: { nom: "[ESSAI] Numéro", note } }), refus(400, /sécurité sociale/), note);
for (const note of ["du 01/12/2026 au 15/01/2027, tél. 01 02 03 04 05", "01 02 03 04 05 - 06 07 08 09 10", "01.12.26 06 12 34 56 78", "15-01-27 0612345678", "0612345678-0712345678", "06 12 34 56 78  07 12 34 56 78"]) await agir({ action: "creer", fiche: { nom: "[ESSAI] " + note.slice(0, 8), note } });
await assert.rejects(agir({ action: "situation", id, rev: d.rev, situation: "chantier" }), refus(404, /n'existe plus/));
await assert.rejects(agir({ action: "toString", id: mini, rev: 1 }), refus(400, /inconnue/));

// le journal garde le geste et le nom, sans situation, date ni note
const journal = vrai.lireJournal(100);
assert.match(journal.map((l) => l.action).join(), /supprimée.*départ noté.*situation changée.*ajoutée/s);
assert.ok(journal.every((l) => !/cong|absent|ligne 1|\d{4}-/i.test(l.detail)));

// la fenêtre et l'accueil : l'ancienne liste est seulement lue, l'entrée du menu ouvre la fenêtre
const page = readFileSync(new URL("../../personnel.html", import.meta.url), "utf8"), accueil = readFileSync(new URL("../../index.html", import.meta.url), "utf8");
assert.ok(!/setItem\('dashboard-maison-v3'|removeItem/.test(page), "rien n'est effacé sur l'appareil");
assert.ok(accueil.includes("['personnel','Personnel','']") && accueil.includes("window.ouvrirPersonnel=") && !accueil.includes('id="v-personnel"'));
assert.ok(/famille:\[\]/.test(accueil), "l'accueil réécrit l'ancienne liste avec le reste : sa clé doit rester connue");
assert.ok(accueil.includes("slice(1).replace(/^personnel$/,'')||'accueil')"), "une adresse finissant par #personnel ouvre l'accueil, pas un écran vide");
console.log("personnel : tout est bon");
