import { compteDe } from "../comptes.js";
import { remettreReservationL5 } from "./garde.js";
import { empreinteL5 } from "./coffre-l5.js";
import { empreinteApprouvee, jeuFictifR5Connu } from "./jeu-l5.js";
import { repondreSimulation } from "./simulateur-ia.js";

const JOUR = 24 * 60 * 60_000;
const PREFIXE = "/essai/l5/";
const OPERATIONS = new Set(["ouvrir", "preparer", "consulter", "confirmer", "envoyer", "fermer"]);

export function coffreL5(env) {
  return env.COFFRE.get(env.COFFRE.idFromName(env.BASE_ESSAI));
}

export function ecransL5Actifs(env) {
  return jeuFictifR5Connu(env.L5_JEU_APPROUVE);
}

const reponse = (valeur, statut = 200) =>
  Response.json(valeur, { status: statut, headers: { "Cache-Control": "no-store" } });

export function estRouteL5(chemin) {
  return chemin.startsWith(PREFIXE);
}

export async function routeL5(requete, env, lireCorps, transportFictif = repondreSimulation) {
  const operation = new URL(requete.url).pathname.slice(PREFIXE.length);
  if (!OPERATIONS.has(operation) || !ecransL5Actifs(env)) return reponse({ erreur: "Introuvable." }, 404);
  if (requete.method !== "POST") return reponse({ erreur: "Méthode refusée." }, 405);
  const origine = requete.headers.get("Origin");
  if (origine && origine !== env.ORIGINES_AUTORISEES) return reponse({ erreur: "Origine refusée." }, 403);

  const bearer = /^Bearer ([A-Za-z0-9_-]{20,100})$/.exec(requete.headers.get("Authorization") ?? "");
  if (!bearer) return reponse({ erreur: "Session requise." }, 401);
  const coffre = coffreL5(env);
  const session = await empreinteL5(bearer[1]);
  const proprietaire = await coffre.lireSession(session);
  const compte = proprietaire ? await compteDe(env, coffre, proprietaire) : null;
  if (!compte) return reponse({ erreur: "Session requise." }, 401);
  if (compte.profil !== "direction" || !compte.proprietaire) return reponse({ erreur: "Direction propriétaire requise." }, 403);

  const texte = await lireCorps(requete.body);
  if (texte === null) return reponse({ erreur: "Corps trop volumineux." }, 413);
  let corps;
  try { corps = JSON.parse(texte); } catch { return reponse({ erreur: "JSON invalide." }, 400); }
  if (!corps || typeof corps !== "object" || Array.isArray(corps)) return reponse({ erreur: "JSON invalide." }, 400);

  const contexte = { proprietaire, session, jeu: env.L5_JEU_APPROUVE };
  const idValide = (id) => typeof id === "string" && /^[a-f0-9-]{36}$/.test(id);
  if (operation === "ouvrir") {
    const { minutes, plafond } = corps;
    const fin = Date.parse(env.L5_JUSQU);
    const maintenant = Date.now();
    if (!Number.isInteger(minutes) || minutes < 1 || minutes > 1440 ||
        !Number.isInteger(plafond) || plafond < 1 || plafond > 100 ||
        !Number.isFinite(fin) || fin <= maintenant || fin - maintenant > JOUR) {
      return reponse({ erreur: "Fenêtre ou plafond de séance invalide." }, 400);
    }
    const echeance = Math.min(fin, maintenant + minutes * 60_000);
    const resultat = await coffre.operationL5(operation, contexte, { echeance, plafond });
    return resultat ? reponse(resultat, 201) : reponse({ erreur: "Séance indisponible." }, 409);
  }

  if (!idValide(corps.seance) || (["consulter", "confirmer", "envoyer"].includes(operation) && !idValide(corps.id))) {
    return reponse({ erreur: "Référence de séance ou de demande invalide." }, 400);
  }
  contexte.seance = corps.seance;
  contexte.id = corps.id;
  if (operation === "confirmer" && (corps.nombre !== 1 || !/^[a-f0-9]{12}$/.test(corps.empreinteCourte ?? ""))) {
    return reponse({ erreur: "Saisir les 12 caractères de l’empreinte et confirmer un seul appel." }, 400);
  }
  if (operation === "envoyer") {
    if (!idValide(corps.jeton) || !empreinteApprouvee(corps.empreinte)) return reponse({ erreur: "Autorisation invalide." }, 400);
    contexte.empreinte = corps.empreinte;
    const resultat = await remettreReservationL5(coffre, contexte, corps.jeton, transportFictif);
    if (!resultat) return reponse({ erreur: "Envoi refusé." }, 409);
    return reponse({ envoyee: true, transport: "fictif", statut: resultat.status });
  }
  const resultat = await coffre.operationL5(operation, contexte, { empreinteCourte: corps.empreinteCourte });
  return resultat ? reponse(resultat) : reponse({ erreur: "Séance, demande ou jeu approuvé indisponible." }, 409);
}
