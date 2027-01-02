import { test } from "node:test";
import assert from "node:assert/strict";
import { reserverAppel, terminerReservation } from "../src/essai/reservation-l5.js";

test("une confirmation se réserve une fois dans la limite du plafond", () => {
  const contexte = { etat: "confirmee", compteur: 1, plafond: 2 };
  assert.deepEqual(reserverAppel(contexte), { etat: "reservee", variation: 1 });
  assert.equal(reserverAppel({ ...contexte, compteur: 2 }), null);
  assert.equal(reserverAppel({ ...contexte, etat: "reservee" }), null);
});

test("une relecture conforme valide un envoi unique", () => {
  const contexte = { etat: "reservee", memeSeance: true, relectureValide: true };
  const envoi = terminerReservation(contexte);
  assert.deepEqual(envoi, { etat: "envoyee", variation: 0 });
  assert.equal(terminerReservation({ ...contexte, etat: envoi.etat, relectureValide: false }), null);
});

test("une relecture invalide rend une seule unité de la même séance", () => {
  const contexte = { etat: "reservee", memeSeance: true, relectureValide: false };
  const restitution = terminerReservation(contexte);
  assert.deepEqual(restitution, { etat: "rendue", variation: -1 });
  assert.equal(terminerReservation({ ...contexte, etat: restitution.etat }), null);
  assert.equal(terminerReservation({ ...contexte, memeSeance: false }), null);
});
