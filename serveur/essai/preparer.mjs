// Copie l'interface dans essai/public pour que SIGMA TEST la serve lui-même.
// Le fichier sw.js n'est pas copié : pas de mise en cache hors connexion dans l'essai, pour toujours voir la dernière version.
import { cpSync, mkdirSync, rmSync, existsSync, readFileSync, readdirSync, writeFileSync } from "node:fs";
import { createHash } from "node:crypto";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { lieuSimule, previsionSimulee } from "../src/essai/simulations.js";

const ici = dirname(fileURLToPath(import.meta.url));
const racine = join(ici, "..", "..");
const sortieLocale = process.argv[2] ? resolve(process.argv[2]) : null;
const sortie = sortieLocale ?? join(ici, "public");
if (sortieLocale && existsSync(sortieLocale)) throw new Error("Choisissez un répertoire de sortie neuf.");
if (!sortieLocale && dirname(sortie) === ici) rmSync(sortie, { recursive: true, force: true });
mkdirSync(sortie, { recursive: true });
for (const f of ["index.html", "analytique.html", "suivi.html", "manifest.webmanifest", "logo-signature.png", "sigma-5.jpg", "sigma-directeur-2.jpg", "sigma-conducteur.png", "sigma-administratif.png", "sigma-chef-chantier.png", "icones", "polices", "charte-fenetres.css", "session-lot-b.js", "photos-rapports-lot-b.js", "rapports-lot-b.js", "rapports-lot-b.css", "pointages-lot-b.js", "pointages-lot-b.css", "signalements-lot-b.js", "signalements-lot-b.css", "avancement-lot-c.js", "avancement-lot-c.css", "photo-chantier-fictive.png"]) {
  if (existsSync(join(racine, f))) cpSync(join(racine, f), join(sortie, f), { recursive: true });
}
// page de sauvegarde chiffrée : elle n'existe que dans SIGMA TEST
cpSync(join(ici, "sauvegarde.html"), join(sortie, "sauvegarde.html"));

cpSync(join(ici, "seance-l5.html"), join(sortie, "seance-l5.html"));
cpSync(join(ici, "voir-comme.html"), join(sortie, "voir-comme.html"));

const empreintes = {};
for (const fichier of readdirSync(sortie).filter((nom) => nom.endsWith(".html"))) {
  const chemin = join(sortie, fichier);
  let html = readFileSync(chemin, "utf8").replace(/\r\n?/g, "\n");
  html = html.replace(/<link\b[^>]*(?:fonts\.googleapis\.com|rel=["'](?:preconnect|dns-prefetch|prefetch)["'])[^>]*>\s*/gi, "");
  if (fichier === "index.html") {
    // L6. La construction d'essai ne dispose actuellement que du transport simulé.
    const libelleEssai = "b.textContent='SIGMA TEST — ENVIRONNEMENT DE DÉVELOPPEMENT';";
    const tester = /<button\b[^>]*\bid="a-tester"[^>]*>/g;
    if (html.split(libelleEssai).length !== 2 || [...html.matchAll(tester)].length !== 1) {
      throw new Error("Le bandeau ou le bouton Tester a changé.");
    }
    html = html.replace(libelleEssai, "b.textContent='SIGMA TEST — IA SIMULÉE';")
      .replace(tester, (bouton) => bouton.replace(">", " hidden disabled>"))
      .replace(/<\/head>/i, "<style>#a-tester[hidden]{display:none!important}</style></head>");

    const boutonSortir = /<button\b[^>]*\bid="a-sortir"[^>]*>/;
    const actionTester = "$('a-tester').addEventListener('click',function(){";
    if (!boutonSortir.test(html) || html.split(actionTester).length !== 2) {
      throw new Error("Les commandes de l’assistant ont changé.");
    }
    html = html.replace(boutonSortir, '<button class="bouton ok" type="button" id="a-essai-ecrit">Poser « Quelles sont mes tâches aujourd’hui ? »</button>$&')
      .replace(actionTester, `$('a-essai-ecrit').addEventListener('click',async function(){
    var bouton=this, message=$('a-msg');
    bouton.disabled=true;
    message.textContent='Simulation en cours…';
    try {
      var r=await demanderServeur('Quelles sont mes tâches aujourd’hui ?');
      message.textContent=r.reponse;
    } catch (erreur) {
      message.textContent='Échec de la simulation : '+erreur.message;
    } finally {
      bouton.disabled=false;
    }
  });
  ` + actionTester);

    const appels = html.match(/fetch\(['"]https:\/\/(?:geocoding-api|api)\.open-meteo\.com/g) ?? [];
    if (appels.length !== 3 || !html.includes("fetch(url).then(function(r)")) {
      throw new Error("Les appels météo de la page ont changé.");
    }
    html = html.replaceAll(/fetch\((['"]https:\/\/(?:geocoding-api|api)\.open-meteo\.com)/g, "sigmaMeteoSimulee($1")
      .replace(/(var url='https:\/\/api\.open-meteo\.com[\s\S]*?;\s*)fetch\(url\)/, "$1sigmaMeteoSimulee(url)")
      .replaceAll("https://geocoding-api.open-meteo.com", "/simulation-geocodage")
      .replaceAll("https://api.open-meteo.com", "/simulation-meteo");
    const blocRadio = /\/\* ---- musique : radios en ligne,[\s\S]*?(?=\/\* ---- page Agenda)/;
    if (!blocRadio.test(html)) throw new Error("Le bloc radio de la page a changé.");
    html = html.replace(blocRadio, `
      window.musiqueSigma = {
        jouer: function(){ return Promise.reject(new Error("Radio désactivée en recette.")); },
        reprendre: function(){ return Promise.resolve(); },
        arreter: function(){}, volume: function(){},
        etat: function(){ return { en_cours: false, station: "", volume: 0 }; }
      };
      $("cc-musique").disabled = true;
    `);
    const imagesActualites = /, img=\/\^https:[^\n]*?(?=, c='<span class="vg')/;
    if (!imagesActualites.test(html)) throw new Error("Le rendu des images d’actualités a changé.");
    html = html.replace(imagesActualites, ", img=''");
    const simulation = `<script>
      function sigmaMeteoSimulee(adresse) {
        const donnees = adresse.startsWith("/simulation-geocodage")
          ? (${lieuSimule.toString()})() : (${previsionSimulee.toString()})();
        return Promise.resolve(new Response(JSON.stringify(donnees)));
      }
    </script>`;
    html = html.replace(/<head\b[^>]*>/i, "$&\n" + simulation);
  }
  // Les fonctions météo injectées peuvent provenir d’un checkout CRLF.
  // Hacher et servir la même forme LF, même après toutes les injections.
  html = html.replace(/\r\n?/g, "\n");
  writeFileSync(chemin, html);
  empreintes[fichier] = [...html.matchAll(/<script\b(?![^>]*\bsrc\s*=)[^>]*>([\s\S]*?)<\/script\s*>/gi)]
    .map(([, contenu]) => `sha256-${createHash("sha256").update(contenu).digest("base64")}`);
}
writeFileSync(join(ici, "empreintes-csp.json"), JSON.stringify(empreintes, null, 2) + "\n");
console.log("Interface copiée pour SIGMA TEST.");
