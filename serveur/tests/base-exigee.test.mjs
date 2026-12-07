// Test de non-régression du serveur SIGMA. Données entièrement fictives. Lancement : npm test (dans serveur/).
// Base exigée par une version de recette (déploiements n° 8 et n° 9 : `recette-a5`) : tout autre réglage arrête le
// service, sans lire ni écrire dans aucune autre base, sans repli sur « principal » ou « recette-a4 », traitements
// programmés compris, avec un message explicite. Dans la version générale (BASE_EXIGEE nulle), la partie « serveur »
// est vérifiée sur la variante de recette, où ce même fichier s'exécute.
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
const R = new URL("../src/", import.meta.url).href;
const { nomBase, BaseEssaiInconnue, BASE_EXIGEE } = await import(R + "essai-recette.js");
const serveur = (await import(R + "index.js")).default;
const conf = JSON.parse(readFileSync(new URL("../wrangler.test.jsonc", import.meta.url), "utf8").replace(/^\s*\/\/.*$/gm, ""));

// --- la règle, essayée directement avec la base exigée des recettes
const MAUVAIS = [undefined, null, "", " ", "principal", "recette-a4", "recette-a6", "Recette-A5", " recette-a5", "recette-a5 ", "recette-a50", "recette_a5", "RECETTE-A5", 0, 1, true, ["recette-a5"], { 0: "recette-a5" }];
assert.equal(nomBase({ MODE_TEST: "1", BASE_ESSAI: "recette-a5" }, "recette-a5"), "recette-a5");
for (const v of MAUVAIS) assert.throws(() => nomBase({ MODE_TEST: "1", BASE_ESSAI: v }, "recette-a5"), (e) => e instanceof BaseEssaiInconnue && /recette-a5/.test(e.message), `réglage ${JSON.stringify(v)} : arrêt, message nommant la base exigée`);
// hors de SIGMA TEST, une version de recette ne fonctionne pas du tout (jamais « principal » par défaut)
for (const v of ["recette-a5", undefined, "principal"]) for (const mode of [undefined, "0", "", 1]) assert.throws(() => nomBase({ MODE_TEST: mode, BASE_ESSAI: v }, "recette-a5"), (e) => e instanceof BaseEssaiInconnue && /ne fonctionne que dans SIGMA TEST/.test(e.message));

if (BASE_EXIGEE === null) {
  // version générale : la base exigée n'est pas fixée ; la configuration de SIGMA TEST nomme la sienne
  assert.equal(nomBase({ MODE_TEST: "1", BASE_ESSAI: "principal" }), "principal");
  assert.equal(nomBase({}), "principal", "production : inchangée");
  console.log("base exigée : règle conforme (version générale, aucune base exigée)");
} else {
  // --- version de recette : configuration, puis la vraie porte d'entrée du serveur
  assert.equal(BASE_EXIGEE, "recette-a5");
  assert.equal(conf.vars.BASE_ESSAI, BASE_EXIGEE, "la configuration livrée nomme la base exigée par le code");
  assert.equal(conf.vars.MODE_TEST, "1"); assert.equal(conf.keep_vars, undefined);
  const ouvertes = [], journaux = [];
  const faux = new Proxy({}, { get: (_, k) => (k === "then" ? undefined : async () => (k === "lireSession" ? "x@example.com" : k === "essaiLire" ? { nature: "etat", base: { nom: ouvertes.at(-1) } } : null)) });
  const env = (plus) => ({ MODE_TEST: "1", CLE_ETAT_ESSAI: "c".repeat(40), ORIGINES_AUTORISEES: "https://sigma-test.example", ADRESSES_AUTORISEES: "x@example.com", GOOGLE_CLIENT_ID: "id", ANTHROPIC_API_KEY: "k", COFFRE: { idFromName: (n) => (ouvertes.push(n), n), get: () => faux }, ...plus });
  const appel = async (chemin, e, methode) => { const r = await serveur.fetch(new Request("https://sigma-test.example" + chemin, { method: methode, headers: { Origin: "https://sigma-test.example", Authorization: "Bearer " + "a".repeat(40), "Content-Type": "application/json" }, body: methode === "POST" ? JSON.stringify({ base: "principal" }) : undefined }), e, { waitUntil() {} }); return [r.status, await r.json().catch(() => null)]; };
  const vraie = console.error; console.error = (...a) => journaux.push(a.join(" "));
  try {
    for (const v of MAUVAIS) {
      for (const plus of [{ BASE_ESSAI: v }, { BASE_ESSAI: v, MODE_TEST: undefined }]) {
        const e = env(plus); ouvertes.length = 0;
        for (const chemin of ["/", "/config", "/session", "/comptes", "/essai", "/essai/etat", "/essai/export", "/urgence", "/urgence/comptes", "/urgence/desactiver", "/briefing", "/alertes"]) for (const methode of ["GET", "POST"]) {
          const [st, j] = await appel(chemin, e, methode);
          assert.equal(st, 503, `${JSON.stringify(plus)} ${methode} ${chemin}`);
          assert.match(j.erreur, /SIGMA TEST est arrêté/); assert.match(j.erreur, /recette-a5/, "le message dit la base exigée");
        }
        journaux.length = 0; let lance = 0;
        await assert.rejects(Promise.resolve().then(() => serveur.scheduled({ scheduledTime: Date.UTC(2026, 11, 8, 5, 0), cron: "*/5 3-8 * * *" }, e, { waitUntil() { lance++; } })), BaseEssaiInconnue);
        assert.equal(lance, 0, "traitement programmé : rien n'est lancé");
        assert.ok(journaux.some((l) => /Programmé : SIGMA TEST est arrêté/.test(l) && /recette-a5/.test(l)), "traitement programmé : message explicite au journal");
        assert.deepEqual(ouvertes, [], `${JSON.stringify(plus)} : aucune base ouverte, ni « principal », ni « recette-a4 »`);
      }
    }
  } finally { console.error = vraie; }
  // le bon réglage : seule la base exigée est ouverte
  ouvertes.length = 0;
  const [st, j] = await appel("/essai/etat", env({ BASE_ESSAI: "recette-a5" }), "GET");
  assert.equal(st, 200, JSON.stringify(j)); assert.ok(ouvertes.length > 0 && ouvertes.every((n) => n === "recette-a5"), `bases ouvertes : ${[...new Set(ouvertes)]}`);
  console.log("base exigée : seule recette-a5 s'ouvre ; tout autre réglage arrête le service, traitements programmés compris");
}
