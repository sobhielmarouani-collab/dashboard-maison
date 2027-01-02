import { lieuSimule, previsionSimulee } from "./simulations.js";
import { ADRESSE_MESSAGES, CLE_SIMULEE, repondreSimulation } from "./simulateur-ia.js";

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
  let chemin = adresse === certificatsGoogle ? "/oauth2/v3/certs" : "hors-liste";
  let decision = "refuse";

  try {
    // L4 : l'API de messages d'Anthropic est servie par l'IA simulée, dans l'isolat.
    // Seule la clé simulée publique est admise ; rien n'est transmis au transport.
    if (methode === "POST" && typeof adresse === "string" &&
        (adresse === ADRESSE_MESSAGES || adresse === `${ADRESSE_MESSAGES}?beta=true`)) {
      chemin = "/v1/messages";
      // Le client d'IA présente la clé par « x-api-key » ou par « Authorization: Bearer » selon sa version.
      // Chaque identifiant présent doit être la clé simulée publique, et au moins un doit l'être.
      const entetes = new Headers(options?.headers ?? requete?.headers);
      const cle = entetes.get("x-api-key");
      const porteur = entetes.get("authorization");
      const admis = (cle !== null || porteur !== null) && (cle === null || cle === CLE_SIMULEE) &&
        (porteur === null || porteur === `Bearer ${CLE_SIMULEE}`);
      if (!admis || entetes.has("upgrade")) {
        throw new TypeError("Clé d'IA inattendue en recette.");
      }
      const brut = options?.body ?? (requete ? await requete.text() : null);
      if (typeof brut !== "string") throw new TypeError("Corps d'IA illisible en recette.");
      decision = "simule";
      return repondreSimulation(brut);
    }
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

class WebSocketInterdit {
  constructor() {
    journaliser("refuse", "websocket");
    throw new TypeError("Connexion WebSocket interdite en recette.");
  }
}

function verrouiller(nom, valeur) {
  for (let objet = globalThis; objet !== null; objet = Object.getPrototypeOf(objet)) {
    if (objet === globalThis || Object.hasOwn(objet, nom)) {
      Object.defineProperty(objet, nom, { value: valeur, writable: false, configurable: false });
    }
  }
}

verrouiller("fetch", fetchGarde);
verrouiller("WebSocket", WebSocketInterdit);

export function gardeActive() {
  for (let objet = globalThis; objet !== null; objet = Object.getPrototypeOf(objet)) {
    for (const [nom, valeur] of [["fetch", fetchGarde], ["WebSocket", WebSocketInterdit]]) {
      const desc = Object.getOwnPropertyDescriptor(objet, nom);
      if (!desc && objet !== globalThis) continue;
      if (!desc || desc.value !== valeur || desc.writable || desc.configurable) return false;
    }
  }
  return true;
}

// Point d'intégration L5. Seul le banc fournit actuellement un transport.
// Il reçoit le corps relu et consommé en transaction, sans en-tête du navigateur.
export async function remettreReservationL5(coffre, contexte, jeton, transportFictif) {
  if (!await coffre.reserverL5(contexte, jeton)) return null;
  const corps = await coffre.relireL5(contexte);
  if (corps === null) return null;
  return transportFictif(corps);
}
