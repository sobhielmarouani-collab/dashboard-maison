import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { mkdtempSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { basename, join } from "node:path";
import { createHash } from "node:crypto";
import { fileURLToPath } from "node:url";

const serveur = fileURLToPath(new URL("../../", import.meta.url));
const sortie = mkdtempSync(join(tmpdir(), "sigma-l1-"));
const configEssai = readFileSync(join(serveur, "wrangler.test.jsonc"), "utf8");
const baseEssai = /"BASE_ESSAI"\s*:\s*"([^"]+)"/.exec(configEssai)?.[1];
assert.ok(baseEssai, "La construction de recette doit nommer sa base.");
const environnement = {
  ...process.env,
  WRANGLER_SEND_METRICS: "false",
  SIGMA_BASE_BANC: baseEssai,
  XDG_CONFIG_HOME: join(sortie, "config"),
};
const resultats = new Set();

function lancer(...argumentsNode) {
  const resultat = spawnSync(process.execPath, argumentsNode, {
    cwd: serveur, stdio: ["ignore", "pipe", "pipe"], encoding: "utf8", env: environnement,
  });
  if (resultat.error) throw resultat.error;
  for (const ligne of (resultat.stdout || "").split(/\r?\n/)) {
    const entete = /^((?:G\d+\s*)+) —/.exec(ligne);
    if (entete) for (const cas of entete[1].match(/G\d+/g)) resultats.add(cas);
    if (ligne) console.log(ligne);
  }
  if (resultat.stderr) process.stderr.write(resultat.stderr);
  assert.equal(resultat.status, 0, basename(argumentsNode[0]));
}

function construire(config, dossier) {
  lancer("node_modules/wrangler/bin/wrangler.js", "deploy", "--dry-run", "--config", config, "--outdir", dossier);
}

try {
  console.log("Base du Worker d’essai :", baseEssai);
  const essai = join(sortie, "essai");
  construire("wrangler.test.jsonc", essai);
  const worker = join(essai, "entree-essai.js");
  console.log("SHA-256 du Worker L1 :", createHash("sha256").update(readFileSync(worker)).digest("hex"));
  lancer("tests/garde-demarrage.test.mjs", worker);
  lancer("tests/banc/worker-construit.mjs", worker);
  lancer("tests/banc/l1b.mjs", worker);
  lancer("tests/banc/l2.mjs", worker);
  lancer("tests/banc/l3.mjs", worker);
  lancer("tests/banc/l4.mjs", worker);
  lancer("tests/banc/l5.mjs", worker);
  lancer("tests/banc/l5-routes.mjs", worker);
  lancer("tests/banc/r5-parcours.mjs", worker);
  lancer("tests/banc/l5b.mjs", worker);
  if (["recette-validation", "recette-lot-b"].includes(baseEssai)) lancer("tests/banc/p3-comptes.mjs", worker);
  if (baseEssai === "recette-lot-b") lancer("tests/banc/ecritures-ab.mjs", worker);

  const contenu = Buffer.from(readFileSync(join(serveur, "wrangler.jsonc"), "utf8").replace(/\r\n/g, "\n"));
  const blob = createHash("sha1").update(`blob ${contenu.length}\0`).update(contenu).digest("hex");
  // Blob Git de serveur/wrangler.jsonc constaté sur main et sigma-test.
  assert.equal(blob, "afb075dd7e93b3847ad69f836dc476b2d444011a");
  const production = join(sortie, "production");
  construire("wrangler.jsonc", production);
  const marqueursL1 = readFileSync(join(production, "index.js"), "utf8")
    .match(/garde-reseau|rapport-csp|rubriqueSimulee|previsionSimulee/g) ?? [];
  assert.deepEqual(marqueursL1, [], "Le Worker de production embarque un composant L1");
  lancer("tests/lancer.mjs");
  resultats.add("G17");
  console.log("G17 — Configuration de production identique à main ; le code commun des actualités est présent et sa simulation est inactive en production. Suites serveur réussies.");
  assert.deepEqual([...resultats].sort(), Array.from({ length: 18 }, (_, i) => `G${i + 1}`).sort());
  console.log("18 cas sur 18 réussis.");
} finally {
  rmSync(sortie, { recursive: true, force: true });
}
