import assert from "node:assert/strict";
import { creerRegistrePointages } from "./pointages-lot-b.mjs";
import { creerRegistreRapports } from "./rapports-lot-b.mjs";

const pointages = creerRegistrePointages();
const rapports = creerRegistreRapports(pointages.effectifsPour);
const alpha = "essaiaaa0001";
const beta = "essaiaaa0002";
const date = "2026-12-13";
const lendemain = "2026-12-14";
const ecrire = (qui, corps) => pointages.traiter(qui, "POST", corps);
const effectifs = qui => rapports.traiter(qui, "GET").data.effectifs;
const feuille = { chantier: alpha, date, lignes: [480, 450, 0], version: 0 };

assert.equal(ecrire("chef1", { ...feuille, action: "brouillon" }).status, 200);
assert.deepEqual(effectifs("chef1"), []);
assert.deepEqual(effectifs("conducteur"), []);
assert.equal(ecrire("chef1", { ...feuille, action: "transmettre", version: 1 }).status, 200);
assert.equal(ecrire("chef2", { chantier: beta, date, lignes: [420], version: 0, action: "transmettre" }).status, 200);
assert.equal(ecrire("chef1", { ...feuille, date: lendemain, lignes: [0, 0, 0], action: "transmettre" }).status, 200);
assert.deepEqual(effectifs("chef1"), [{ chantier: alpha, date, effectif: 2 }, { chantier: alpha, date: lendemain, effectif: 0 }]);
assert.deepEqual(effectifs("chef2"), [{ chantier: beta, date, effectif: 1 }]);
assert.equal(rapports.traiter("secretaire", "GET").status, 403);
assert.equal(ecrire("secretaire", { chantier: alpha, date, version: 2, action: "verifier" }).status, 200);
assert.deepEqual(effectifs("conducteur"), [
  { chantier: alpha, date, effectif: 2 },
  { chantier: beta, date, effectif: 1 },
  { chantier: alpha, date: lendemain, effectif: 0 },
]);
console.log("Effectifs agrégés par chantier et date, brouillon exclu et zéro conservé.");
