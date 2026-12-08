// Test de non-régression du serveur SIGMA. Données entièrement fictives. Lancement : npm test (dans serveur/).
// Sujet : jours fériés français, en particulier les fêtes mobiles (lundi de Pâques, Ascension, lundi de Pentecôte).
import assert from "node:assert/strict";
const R0 = new URL("../src/", import.meta.url).href;
const { joursFeries, briefingPrevu, HORAIRES_PAR_DEFAUT } = await import(R0 + "proactif.js");

// Lundis de Pâques connus (calendrier officiel), dont des années où Pâques tombe en fin de mois ou en mars.
const LUNDIS_DE_PAQUES = { 2024: "2024-04-01", 2025: "2025-04-21", 2026: "2026-04-06", 2027: "2027-03-29", 2028: "2028-04-17", 2029: "2029-04-02", 2030: "2030-04-22", 2035: "2035-03-26", 2038: "2038-04-26" };
for (const [annee, date] of Object.entries(LUNDIS_DE_PAQUES)) {
  assert.ok(joursFeries(Number(annee)).includes(date), `lundi de Pâques ${annee} absent : ${date}`);
}

// Sur une longue période : onze jours fériés, et les trois fêtes mobiles tombent le bon jour de la semaine.
// Deux fêtes peuvent coïncider (Ascension le 8 mai en 2059) : on ne demande donc pas onze dates distinctes.
const jourSemaine = (d) => new Date(`${d}T12:00:00Z`).getUTCDay();
for (let annee = 2020; annee <= 2060; annee++) {
  const f = joursFeries(annee);
  assert.equal(f.length, 11, `${annee} : onze jours fériés attendus`);
  assert.ok(f.every((d) => /^\d{4}-\d{2}-\d{2}$/.test(d) && d.startsWith(String(annee))), `${annee} : dates bien formées`);
  assert.equal(jourSemaine(f[1]), 1, `${annee} : le lundi de Pâques est un lundi (${f[1]})`);
  assert.ok(f[1] >= `${annee}-03-23` && f[1] <= `${annee}-04-26`, `${annee} : lundi de Pâques dans la plage possible (${f[1]})`);
  assert.equal(jourSemaine(f[4]), 4, `${annee} : l'Ascension est un jeudi (${f[4]})`);
  assert.equal(jourSemaine(f[5]), 1, `${annee} : le lundi de Pentecôte est un lundi (${f[5]})`);
}

// Conséquence utile : pas de briefing le lundi de Pâques, sauf réglage « fériés » de la personne ; briefing le lundi suivant.
const reglages = { horaires: { ...HORAIRES_PAR_DEFAUT }, utilisateurs: { "a@x": {}, "b@x": { feries: true } } };
assert.equal(briefingPrevu(reglages, "a@x", "conducteur", "2026-04-06"), null);
assert.equal(briefingPrevu(reglages, "b@x", "conducteur", "2026-04-06"), HORAIRES_PAR_DEFAUT.conducteur);
assert.equal(briefingPrevu(reglages, "a@x", "conducteur", "2026-04-13"), HORAIRES_PAR_DEFAUT.conducteur);
console.log("jours fériés : lundi de Pâques présent de 2020 à 2060");
