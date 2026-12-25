// Simulateur LOCAL du lot A : la vraie porte d'entrée du serveur (src/index.js) et la vraie base (Coffre),
// en mémoire, avec des données entièrement fictives. Aucun secret, aucun service externe.
// N'est jamais publié : ce fichier sert seulement aux essais sur un poste de développement.
// Lancement : node --import ./tests/enregistrer.mjs tests/simulateur-lot-a.mjs   (dans serveur/)
// Jetons d'essai : « sim-direction », « sim-conducteur », « sim-chef1 », « sim-chef2 », « sim-secretaire » (complétés à 40 caractères).
import http from "node:http";
import { creerRegistreAvancement } from "./avancement-lot-c.mjs";
import { resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { ouvrirStockageLotB } from "./stockage-lot-b.mjs";
import { baseMemoire } from "./base-memoire.mjs";
import { creerRegistreRapports } from "./rapports-lot-b.mjs";
import { creerRegistrePointages } from "./pointages-lot-b.mjs";
import { creerRegistreSignalements } from "./signalements-lot-b.mjs";
const R = new URL("../src/", import.meta.url).href;
const serveur = (await import(R + "index.js")).default;
const { Coffre } = await import(R + "coffre.js");

// --- réseau coupé : tout appel sortant est refusé et compté (aucun appel réel à l'IA ni à Google)
let appelsExternes = 0;
globalThis.fetch = async (url) => { appelsExternes++; console.log("[simulateur] appel externe refusé :", String(url).slice(0, 80)); throw new Error("Réseau coupé (simulateur local)."); };

const PORT_PAGE = Number(process.env.PORT_PAGE || 8765), PORT = Number(process.env.PORT || 8790);
const m = baseMemoire();
const c = new Coffre(m.ctx, {});
const PERSONNES = {
  direction: "direction@essai.test", conducteur: "conducteur@essai.test", chef1: "chef1@essai.test", chef2: "chef2@essai.test", secretaire: "secretaire@essai.test",
};
const jeton = (cle) => ("sim-" + cle).padEnd(40, "0");
const parJeton = Object.fromEntries(Object.entries(PERSONNES).map(([k, e]) => [jeton(k), e]));

// --- données fictives
c.ecrirePartage("chantiers", JSON.stringify([
  { id: "essaiaaa0001", nom: "[ESSAI] Résidence Alpha", lieu: "Toulouse", avancement: 42, statut: "en_cours", dossier: "", photo: 0 },
  { id: "essaiaaa0002", nom: "[ESSAI] Clos Bêta", lieu: "Albi", avancement: 15, statut: "preparation", dossier: "", photo: 0 },
]), PERSONNES.direction);
c.ecrireCompte(PERSONNES.conducteur, "[ESSAI] Conducteur", "conducteur", 1, JSON.stringify({ _tous_chantiers: false, _chantiers_an: ["essaiaaa0001", "essaiaaa0002"] }));
c.ecrireCompte(PERSONNES.chef1, "[ESSAI] Chef 1", "chef", 1, JSON.stringify({ _chantiers: ["essaiaaa0001"] }));
c.ecrireCompte(PERSONNES.chef2, "[ESSAI] Chef 2", "chef", 1, JSON.stringify({ _chantiers: ["essaiaaa0002"] }));
c.ecrireCompte(PERSONNES.secretaire, "[ESSAI] Secrétaire", "secretaire", 1, "{}");

// --- la base vue par le serveur : la vraie, sauf la session, reconnue par le jeton d'essai
let jetonCourant = "";
const coffre = new Proxy(c, { get: (o, k) => (k === "lireSession" ? async () => parJeton[jetonCourant] || null : typeof o[k] === "function" ? o[k].bind(o) : o[k]) });
const env = {
  ORIGINES_AUTORISEES: `http://127.0.0.1:${PORT_PAGE},http://localhost:${PORT_PAGE}`,
  ADRESSES_AUTORISEES: PERSONNES.direction,
  COFFRE: { idFromName: () => "principal", get: () => coffre },
};

// --- scénario de départ (rejoué à travers la vraie porte d'entrée)
async function appel(qui, chemin, corps) {
  jetonCourant = jeton(qui);
  const r = await serveur.fetch(new Request(`http://sim.local${chemin}`, { method: corps ? "POST" : "GET", headers: { Origin: `http://127.0.0.1:${PORT_PAGE}`, Authorization: "Bearer " + jetonCourant, "Content-Type": "application/json" }, body: corps ? JSON.stringify(corps) : undefined }), env, { waitUntil() {} });
  return { statut: r.status, json: await r.json().catch(() => ({})) };
}
export async function preparer() {
  const L = (d) => { const j = new Date(Date.now() + d * 86400000); return j.toISOString().slice(0, 10); };
  await appel("direction", "/taches", { action: "creer", texte: "[ESSAI] Valider le planning de Bêta", pour: PERSONNES.conducteur, limite: L(2) });
  await appel("direction", "/taches", { action: "creer", texte: "[ESSAI] Relancer l'attestation du sous-traitant A", pour: PERSONNES.secretaire, priorite: "haute", limite: L(1) });
  await appel("conducteur", "/taches", { action: "creer", texte: "[ESSAI] Préparer la réception des aciers", pour: PERSONNES.chef1, limite: L(3) });
  await appel("conducteur", "/taches", { action: "creer", texte: "[ESSAI] Photos des réservations R+1", pour: PERSONNES.chef1 });
  await appel("conducteur", "/taches", { action: "creer", texte: "[ESSAI] Dégager l'accès escalier", pour: PERSONNES.chef1 });
  const t = (await appel("chef1", "/taches")).json.taches;
  const id = (txt) => t.find((x) => x.texte.includes(txt)).id;
  await appel("chef1", "/taches", { action: "accepter", id: id("aciers") });
  await appel("chef1", "/taches", { action: "terminer", id: id("Photos") });
  await appel("secretaire", "/taches", { action: "creer", texte: "[ESSAI] Préparer le courrier au maître d'ouvrage", pour: PERSONNES.direction });
  const ts = (await appel("direction", "/taches")).json.taches;
  await appel("direction", "/taches", { action: "terminer", id: ts.find((x) => x.texte.includes("courrier")).id });
  const lundi = (() => { const d = new Date(); d.setDate(d.getDate() + ((8 - d.getDay()) % 7 || 7)); return d.toISOString().slice(0, 10); })();
  const j = (n) => { const d = new Date(lundi + "T12:00:00Z"); d.setUTCDate(d.getUTCDate() + n); return d.toISOString().slice(0, 10); };
  await appel("conducteur", "/agenda-commun?du=" + lundi + "&au=" + j(6), { action: "creer", titre: "[ESSAI] Réception des aciers", genre: "livraison", chantier: "essaiaaa0001", debut: `${lundi}T07:00`, fin: `${lundi}T08:00`, participants: [PERSONNES.conducteur, PERSONNES.chef1] });
  await appel("conducteur", "/agenda-commun?du=" + lundi + "&au=" + j(6), { action: "creer", titre: "[ESSAI] Réunion de chantier Alpha", genre: "reunion", chantier: "essaiaaa0001", debut: `${lundi}T14:00`, fin: `${lundi}T15:30`, participants: [PERSONNES.conducteur, PERSONNES.chef1, PERSONNES.direction] });
  await appel("direction", "/agenda-commun?du=" + lundi + "&au=" + j(6), { action: "creer", titre: "[ESSAI] Point fournisseurs", genre: "reunion", debut: `${lundi}T15:00`, fin: `${lundi}T16:00`, participants: [PERSONNES.direction, PERSONNES.conducteur], confirmer_conflit: true });
  await appel("conducteur", "/agenda-commun?du=" + lundi + "&au=" + j(6), { action: "creer", titre: "[ESSAI] Visite des fondations", genre: "visite", chantier: "essaiaaa0002", debut: `${j(2)}T09:00`, fin: `${j(2)}T10:00`, participants: [PERSONNES.conducteur, PERSONNES.chef2] });
  await appel("secretaire", "/agenda-commun?du=" + lundi + "&au=" + j(6), { action: "creer", titre: "[ESSAI] Coordination des agendas", genre: "administratif", debut: `${j(3)}T14:00`, fin: `${j(3)}T15:00`, participants: [PERSONNES.secretaire, PERSONNES.direction] });
  await appel("direction", "/agenda-commun?du=" + lundi + "&au=" + j(6), { action: "creer", titre: "[ESSAI] Réunion hebdomadaire", genre: "reunion", debut: `${j(4)}T16:00`, fin: `${j(4)}T17:00`, participants: Object.values(PERSONNES) });
  return { lundi };
}

export { appel, PERSONNES, jeton, PORT, PORT_PAGE };
export const compteurExterne = () => appelsExternes;

if (process.argv[1] && process.argv[1].endsWith("simulateur-lot-a.mjs")) {
  const { lundi } = await preparer();
  const chemin = resolve(process.env.SIGMA_LOT_B_ETAT || fileURLToPath(new URL(
    "../../.donnees-locales/lot-b-" + PORT + ".json", import.meta.url,
  )));
  const routes = ["/rapports-lot-b", "/pointages-lot-b", "/signalements-lot-b", "/avancement-lot-c"];
  const stockage = ouvrirStockageLotB(chemin, etat => {
    const pointages = creerRegistrePointages(etat.pointages, { controleTerrain: process.env.SIGMA_CONTROLE_TERRAIN === "1" });
    const rapports = creerRegistreRapports(pointages.effectifsPour, etat.rapports);
    const signalements = creerRegistreSignalements(etat.signalements);
    const avancement = creerRegistreAvancement(etat.avancement);
    return {
      routes: new Map([[routes[0], rapports], [routes[1], pointages], [routes[2], signalements], [routes[3], avancement]]),
      exporter: () => ({ rapports: rapports.exporter(), pointages: pointages.exporter(),
        signalements: signalements.exporter(), avancement: avancement.exporter() }),
    };
  });

  http.createServer(async (req, res) => {
    const morceaux = [];
    let octets = 0;
    for await (const x of req) {
      octets += x.length;
      if (req.url === "/rapports-lot-b" && octets > 12_050_000) {
        res.writeHead(413, { "Access-Control-Allow-Origin": "http://127.0.0.1:" + PORT_PAGE,
          "Content-Type": "application/json" }).end(JSON.stringify({ message: "Photos trop volumineuses." }));
        return;
      }
      morceaux.push(x);
    }
    const auth = req.headers.authorization || "";
    if (routes.includes(req.url)) {
      const origine = req.headers.origin;
      const cors = origine === `http://127.0.0.1:${PORT_PAGE}`
        ? { "Access-Control-Allow-Origin": origine, "Access-Control-Allow-Methods": "GET, POST, OPTIONS",
            "Access-Control-Allow-Headers": "Authorization, Content-Type", Vary: "Origin" } : {};
      if (req.method === "OPTIONS") { res.writeHead(204, cors).end(); return; }
      const qui = Object.keys(PERSONNES).find(k => auth === "Bearer " + jeton(k));
      let corps;
      try { corps = morceaux.length ? JSON.parse(Buffer.concat(morceaux)) : {}; }
      catch { res.writeHead(400, cors).end(); return; }
      const resultat = stockage.traiter(req.url, qui, req.method, corps);
      res.writeHead(resultat.status, { ...cors, "Content-Type": "application/json; charset=utf-8" });
      res.end(JSON.stringify(resultat.data));
      return;
    }
    jetonCourant = auth.replace(/^Bearer /, "");
    const r = await serveur.fetch(new Request(`http://sim.local${req.url}`, { method: req.method, headers: req.headers, body: ["GET", "HEAD", "OPTIONS"].includes(req.method) ? undefined : Buffer.concat(morceaux) }), env, { waitUntil() {} });
    res.writeHead(r.status, Object.fromEntries(r.headers));
    res.end(Buffer.from(await r.arrayBuffer()));
  }).listen(PORT, "127.0.0.1", function () { console.log(`[simulateur] prêt sur http://127.0.0.1:${this.address().port} · semaine du ${lundi} · appels externes : ${appelsExternes}`); });
}
