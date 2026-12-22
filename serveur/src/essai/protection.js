import { gardeActive } from "./garde.js";
import empreintes from "../../essai/empreintes-csp.json";

const origineEssai = "https://sigma-test.sobhi-elmarouani.workers.dev";
const nomsAdmis = new Set([
  "COFFRE", "ASSETS", "MODE_TEST", "BASE_ESSAI", "ORIGINES_AUTORISEES",
  "GOOGLE_CLIENT_ID", "ADRESSES_AUTORISEES", "CLE_ETAT_ESSAI",
  "MODELE", "LIMITE_PAR_HEURE", "JOURS_SESSION", "L5_JEU_APPROUVE", "L5_JUSQU",
  "P3_COMPTES", "P3_COMPTES_SHA256",
]);
const absent = (env, cle) => !(cle in env);

export function configurationAutorisee(env, url) {
  return typeof __SIGMA_TEST__ !== "undefined" && __SIGMA_TEST__ === "sigma-test" &&
    gardeActive() && env.MODE_TEST === "1" &&
    typeof __SIGMA_BASE_ESSAI__ !== "undefined" && env.BASE_ESSAI === __SIGMA_BASE_ESSAI__ &&
    env.ORIGINES_AUTORISEES === origineEssai &&
    (!url || url.origin === origineEssai && !url.username && !url.password) &&
    absent(env, "ANTHROPIC_API_KEY") && Object.keys(env).every((nom) => nomsAdmis.has(nom)) &&
    typeof env.COFFRE?.idFromName === "function" && typeof env.COFFRE?.get === "function" &&
    typeof env.ASSETS?.fetch === "function";
}

export function serviceArrete() {
  return new Response("SIGMA TEST est arrêté. Consulter la procédure de récupération L1b (docs/l1b-recuperation.md).", {
    status: 503,
    headers: { "Content-Type": "text/plain; charset=utf-8", "Cache-Control": "no-store" },
  });
}

export function protegerReponse(reponse, chemin) {
  const entetes = new Headers(reponse.headers);
  entetes.set("Permissions-Policy", "microphone=(), camera=(), geolocation=()");
  entetes.set("Referrer-Policy", "no-referrer");
  entetes.set("X-Content-Type-Options", "nosniff");
  entetes.set("X-DNS-Prefetch-Control", "off");
  if (entetes.get("Content-Type")?.toLowerCase().includes("text/html")) {
    const scripts = (Object.hasOwn(empreintes, chemin.slice(1)) ? empreintes[chemin.slice(1)] : [])
      .map((empreinte) => ` '${empreinte}'`).join("");
    entetes.set("Content-Security-Policy", [
      "default-src 'none'", `script-src 'self'${scripts} https://accounts.google.com/gsi/client`,
      "style-src 'self' 'unsafe-inline' https://accounts.google.com/gsi/style", "img-src 'self' data: blob:",
      "font-src 'self'", "connect-src 'self' https://accounts.google.com/gsi/",
      "frame-src https://accounts.google.com/gsi/", "media-src 'self' blob:",
      "manifest-src 'self'", "worker-src 'none'", "object-src 'none'", "base-uri 'none'",
      "form-action 'none'", "frame-ancestors 'none'", "report-uri /essai/csp",
    ].join("; "));
  }
  return new Response(reponse.body, { status: reponse.status, statusText: reponse.statusText, headers: entetes });
}

const MAX_RAPPORTS_PAR_MINUTE = 10;
let minuteCourante = -1;
let nombreRapports = 0;

export function recevoirRapportCsp() {
  const minute = Math.floor(Date.now() / 60_000);
  if (minute !== minuteCourante) {
    minuteCourante = minute;
    nombreRapports = 0;
  }
  if (nombreRapports < MAX_RAPPORTS_PAR_MINUTE) {
    nombreRapports++;
    console.info(JSON.stringify({ evenement: "rapport-csp" }));
  }
  return new Response(null, { status: 204 });
}
