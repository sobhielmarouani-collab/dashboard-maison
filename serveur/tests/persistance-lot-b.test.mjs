import assert from "node:assert/strict";
import { readFileSync, mkdtempSync, rmSync } from "node:fs";
import { spawn } from "node:child_process";
import { once } from "node:events";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";

const dossier = mkdtempSync(join(tmpdir(), "sigma-lot-b-"));
const fichier = process.env.SIGMA_LOT_B_RECETTE_ETAT || join(dossier, "lot-b.json");
const cwd = fileURLToPath(new URL("../", import.meta.url));
let enfant;
let port;

async function demarrer() {
  enfant = spawn(process.execPath, ["--import", "./tests/enregistrer-lot-b.mjs", "tests/simulateur-lot-a.mjs"],
    { cwd, env: { ...process.env, PORT: process.env.SIGMA_LOT_B_RECETTE_PORT || "0", SIGMA_LOT_B_ETAT: fichier } });
  port = await new Promise((ok, echec) => {
    enfant.on("error", echec);
    enfant.once("exit", code => echec(Error("Arrêt avant écoute : " + code)));
    enfant.stdout.setEncoding("utf8");
    enfant.stdout.on("data", data => {
      const match = data.match(/prêt sur http:\/\/127\.0\.0\.1:(\d+)/);
      if (match) ok(match[1]);
    });
    enfant.stderr.pipe(process.stderr);
  });
  return enfant.pid;
}

async function arreter() {
  if (!enfant || enfant.exitCode !== null || enfant.signalCode !== null) return;
  const sortie = once(enfant, "exit");
  enfant.kill();
  await sortie;
}

async function appel(module, role, corps) {
  const reponse = await fetch("http://127.0.0.1:" + port + "/" + module + "-lot-b", {
    method: corps ? "POST" : "GET",
    headers: { Authorization: "Bearer " + ("sim-" + role).padEnd(40, "0"), "Content-Type": "application/json" },
    body: corps ? JSON.stringify(corps) : undefined,
  });
  const json = await reponse.json();
  assert.ok(reponse.ok, reponse.status + " " + JSON.stringify(json));
  return json;
}

try {
  const source = readFileSync(new URL("../../photo-chantier-fictive.png", import.meta.url));
  const finExif = 45 + source.readUInt32BE(33);
  const photo = "data:image/png;base64," + Buffer.concat([source.subarray(0, 33), source.subarray(finExif)]).toString("base64");
  const chantier = "essaiaaa0001";
  const date = "2026-12-13";
  const premierPid = await demarrer();
  const r = await appel("rapports", "chef1", { chantier, date, action: "transmettre", travaux: "[RECETTE PERSISTANCE] Coffrages", photos: [photo] });
  await appel("rapports", "conducteur", { id: r.id, action: "valider", version: 1 });
  await appel("pointages", "chef1", { chantier, date, action: "transmettre", version: 0, lignes: [480, 450, 0] });
  await appel("pointages", "conducteur", { chantier, date, action: "controler", version: 1 });
  await appel("pointages", "secretaire", { chantier, date, action: "verifier", version: 2 });
  const s = await appel("signalements", "chef1", { chantier, action: "signaler", type: "panne", priorite: "urgente",
    titre: "[RECETTE PERSISTANCE] Pompe", description: "Arrêt fictif." });
  await appel("signalements", "conducteur", { id: s.id, action: "prendre", version: 1 });
  await appel("signalements", "conducteur", { id: s.id, action: "resoudre", version: 2, note: "Pompe remplacée dans le scénario." });

  const relire = () => Promise.all([appel("rapports", "chef1"), appel("pointages", "secretaire"), appel("signalements", "conducteur")]);
  const avant = await relire();
  await arreter();
  const secondPid = await demarrer();
  assert.notEqual(premierPid, secondPid);
  const apres = await relire();
  assert.deepEqual(apres, avant);
  const fiche = apres[0].rapports.find(v => v.id === r.id);
  assert.equal(fiche.etat, "valide");
  assert.equal(fiche.photos[0], photo);
  assert.equal(fiche.historique[0].photos[0], photo);
  assert.equal(apres[0].effectifs[0].effectif, 2);
  assert.equal(apres[1].feuilles[0].etat, "verifie");
  assert.equal(apres[2].signalements[0].etat, "resolu");
  assert.equal((await appel("rapports", "chef2")).rapports.length, 0);
  assert.equal((await appel("pointages", "chef2")).feuilles.length, 0);
  assert.equal((await appel("signalements", "chef2")).signalements.length, 0);
  console.log("Deux processus distincts : rapport validé et sa photo, pointage vérifié et signalement résolu identiques après redémarrage.");
} finally {
  await arreter();
  rmSync(dossier, { recursive: true, force: true });
}
