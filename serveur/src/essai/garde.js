// Ce module doit être évalué avant le code commun dans le Worker d'essai.
const certificatsGoogle = "https://www.googleapis.com/oauth2/v3/certs";
const transport = globalThis.fetch.bind(globalThis);

function journaliser(decision, chemin) {
  console.info(JSON.stringify({
    evenement: "garde-reseau",
    id: crypto.randomUUID(),
    chemin,
    decision,
  }));
}

async function fetchGarde(entree, options) {
  const requete = entree instanceof Request ? entree : null;
  const adresse = requete ? requete.url : entree instanceof URL ? entree.href : entree;
  const methode = options?.method ?? requete?.method ?? "GET";
  const chemin = adresse === certificatsGoogle ? "/oauth2/v3/certs" : "hors-liste";
  let decision = "refuse";

  try {
    if (methode === "GET" && options?.body == null && requete?.body == null &&
        !new Headers(options?.headers ?? requete?.headers).has("upgrade") &&
        !requete?.headers.has("upgrade") && typeof adresse === "string") {
      // Les appels météo du programme commun sont satisfaits dans l'isolat.
      // Aucun de ces chemins n'est transmis au transport réseau.
      const cheminMeteo = adresse.split("?", 1)[0];
      if (cheminMeteo === "https://geocoding-api.open-meteo.com/v1/search" ||
          cheminMeteo === "https://api.open-meteo.com/v1/forecast") {
        decision = "simule";
        return Response.json(cheminMeteo.endsWith("/search") ? lieuSimule() : previsionSimulee());
      }
    }
    if (adresse !== certificatsGoogle || methode !== "GET" ||
        options?.body != null || requete?.body != null) {
      throw new TypeError("Sortie réseau interdite en recette.");
    }

    const entetes = new Headers(options?.headers ?? requete?.headers);
    if (entetes.has("upgrade") || requete?.headers.has("upgrade")) {
      throw new TypeError("Changement de protocole interdit en recette.");
    }

    // Reconstruire la requête empêche de transmettre des identifiants, un
    // signal de redirection ou des options spécifiques au fournisseur.
    const reponse = await transport(certificatsGoogle, {
      method: "GET",
      headers: { accept: "application/json" },
      redirect: "manual",
    });
    if (reponse.status >= 300 && reponse.status < 400) {
      await reponse.body?.cancel();
      throw new TypeError("Redirection réseau interdite en recette.");
    }
    decision = "admis";
    return reponse;
  } finally {
    journaliser(decision, chemin);
  }
}

Object.defineProperty(globalThis, "fetch", {
  value: fetchGarde,
  writable: false,
  configurable: false,
});

Object.defineProperty(globalThis, "WebSocket", {
  value: class WebSocketInterdit {
    constructor() {
      journaliser("refuse", "websocket");
      throw new TypeError("Connexion WebSocket interdite en recette.");
    }
  },
  writable: false,
  configurable: false,
});
import { lieuSimule, previsionSimulee } from "./simulations.js";
