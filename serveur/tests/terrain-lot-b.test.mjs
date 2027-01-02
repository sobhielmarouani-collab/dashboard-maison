import assert from "node:assert/strict";
import { creerRegistrePointages } from "./pointages-lot-b.mjs";
import { creerRegistreSignalements } from "./signalements-lot-b.mjs";

const chantier = "essaiaaa0001";
const date = "2026-12-13";
{
  const { traiter } = creerRegistrePointages();
  const post = (qui, corps) => traiter(qui, "POST", { chantier, date, ...corps });
  const feuilles = qui => traiter(qui, "GET").data.feuilles;
  assert.equal(traiter(undefined, "GET").status, 403);
  assert.equal(traiter("conducteur", "GET").status, 403);
  const saisie = { action: "brouillon", version: 0, lignes: [480, 450, 0] };
  assert.equal(post("chef2", saisie).status, 403);
  assert.equal(post("chef1", { ...saisie, date: "2026-02-31" }).status, 400);
  assert.equal(post("chef1", { ...saisie, lignes: [480, -1, 0] }).status, 400);
  assert.equal(post("chef1", { ...saisie, lignes: [480, 450] }).status, 400);
  assert.equal(post("chef1", saisie).status, 200);
  assert.equal(feuilles("secretaire").length, 0);
  assert.equal(post("secretaire", { action: "verifier", version: 1 }).status, 409);
  assert.equal(post("chef1", { ...saisie, action: "transmettre" }).status, 409);
  assert.equal(post("chef1", { ...saisie, action: "transmettre", version: 1 }).status, 200);
  assert.equal(feuilles("chef2").length, 0);
  assert.equal(feuilles("secretaire")[0].lignes.reduce((a, n) => a + n, 0), 930);
  assert.equal(post("chef1", { ...saisie, version: 2 }).status, 409);
  assert.equal(post("chef1", { action: "verifier", version: 2 }).status, 403);
  assert.equal(post("secretaire", { action: "verifier", version: 2 }).status, 200);
  assert.equal(feuilles("chef1")[0].etat, "verifie");
}

{
  // avant la mise en place du contrôle : un brouillon passe par le Conducteur, une feuille déjà transmise reste vérifiable
  const avant = creerRegistrePointages(), saisie = { chantier, action: "brouillon", version: 0, lignes: [480, 450, 0] };
  avant.traiter("chef1", "POST", { ...saisie, date });
  avant.traiter("chef1", "POST", { ...saisie, date: "2026-12-12", action: "transmettre" });
  const { traiter } = creerRegistrePointages(avant.exporter(), { controleTerrain: true });
  assert.equal(traiter("chef1", "POST", { ...saisie, date, action: "transmettre", version: 1 }).status, 200);
  assert.equal(traiter("secretaire", "POST", { chantier, date, action: "verifier", version: 2 }).status, 409);
  assert.equal(traiter("secretaire", "POST", { chantier, date: "2026-12-12", action: "verifier", version: 1 }).status, 200);
}

{
  const { traiter } = creerRegistreSignalements();
  const post = (qui, corps) => traiter(qui, "POST", corps);
  const liste = qui => traiter(qui, "GET").data.signalements;
  assert.equal(traiter(undefined, "GET").status, 403);
  assert.equal(traiter("secretaire", "GET").status, 403);
  const saisie = { action: "signaler", chantier, titre: "Balisage déplacé", description: "À rétablir", type: "securite", priorite: "urgente" };
  assert.equal(post("chef2", saisie).status, 403);
  assert.equal(post("conducteur", saisie).status, 403);
  assert.equal(post("chef1", { ...saisie, titre: " " }).status, 400);
  assert.equal(post("chef1", { ...saisie, type: "autre" }).status, 400);
  assert.equal(post("chef1", { ...saisie, type: "panne" }).status, 201);
  assert.equal(post("chef1", { ...saisie, type: "anomalie" }).status, 201);
  const { id } = post("chef1", saisie).data;
  assert.equal(liste("chef2").length, 0);
  assert.equal(liste("conducteur")[0].id, id);
  assert.equal(post("chef1", { action: "prendre", id, version: 1 }).status, 403);
  assert.equal(post("conducteur", { action: "resoudre", id, version: 1 }).status, 409);
  assert.equal(post("conducteur", { action: "prendre", id, version: 1 }).status, 200);
  assert.equal(post("conducteur", { action: "resoudre", id, version: 1, note: "Rétabli" }).status, 409);
  assert.equal(post("conducteur", { action: "resoudre", id, version: 2, note: " " }).status, 400);
  assert.equal(post("conducteur", { action: "resoudre", id, version: 2, note: "Rétabli" }).status, 200);
  assert.deepEqual(liste("chef1")[0].historique.map(h => h.etat), ["transmis", "en_cours", "resolu"]);
  assert.equal(liste("chef1")[0].historique.at(-1).note, "Rétabli");
}
console.log("Pointages et signalements : parcours, données invalides, droits et transitions vérifiés.");
