import { CLE_SIMULEE } from "./simulateur-ia.js";

// Inventaire fermé des couples méthode/chemin du routeur commun.
const LECTURES = {
  GET: [
    "/config", "/session", "/agenda/etat", "/agenda/evenements", "/actualites",
    "/progbat", "/actualites/sources", "/preferences", "/taches", "/partage", "/photos",
    "/idees", "/suivi", "/alertes", "/alertes/historique", "/suivi/historique",
    "/briefing", "/analytique", "/analytique/pdf", "/analytique/historique",
    "/comptes", "/journal", "/conso", "/essai/etat", "/essai/export",
    "/agenda-commun", "/rapports-lot-b", "/pointages-lot-b", "/signalements-lot-b",
  ],
};

const REFUS = {
  GET: ["/mails", "/urgence/comptes"],
  POST: [
    "/agenda/relier", "/agenda/delier", "/agenda/creer",
    "/agenda/supprimer", "/agenda/modifier", "/agenda/confirmer", "/agenda/annuler",
    "/urgence/desactiver", "/voix", "/actualites/sources", "/preferences", "/taches", "/partage", "/photos",
    "/idees", "/suivi", "/alertes", "/briefing", "/analytique", "/comptes",
    "/conso", "/essai", "/essai/jeu-ancien",
    "/agenda-commun", "/rapports-lot-b", "/pointages-lot-b", "/signalements-lot-b",
  ],
};

export const INVENTAIRE_L2 = Object.freeze(Object.fromEntries([
  ...Object.entries(LECTURES).flatMap(([methode, chemins]) => chemins.map((chemin) => [`${methode} ${chemin}`, "lecture"])),
  ...Object.entries(REFUS).flatMap(([methode, chemins]) => chemins.map((chemin) => [`${methode} ${chemin}`, "refus"])),
  ["POST /connexion", "connexion"], ["POST /deconnexion", "deconnexion"],
  // L4 : l'assistant répond par l'IA simulée ; seules ses écritures techniques sont admises.
  ["POST /assistant", "assistant"],
  ["POST /essai/p3/comptes", "inscription-p3"],
]));

const methodesLecture = new Set([
  "lireSession", "lireCompte", "listerComptes", "lirePreferences", "lirePartage",
  "anLireFiches", "anListerFactures", "anLireFacture", "anFactureParHash", "anDoublon",
  "alertesLister", "alerteLire", "alertesHistorique", "suiviLister", "suiviLire", "suiviHistorique",
  "anLireFichier", "anListerRegles", "anLireRegle", "anLireHistorique", "lireBriefing",
  "dernierBriefing", "lireConso", "tailleBase", "listerIdees", "lireIdee", "lirePhotos",
  "listerTaches", "lireTache", "lireAvis", "lireAvisRecents", "lireJournal", "lireReglage",
  "porteeAgenda", "lireAgenda", "essaiLire", "listerRendezVous", "lireRendezVous",
]);
const technique = {
  connexion: ["creerSession"],
  deconnexion: ["supprimerSession"],
  // quota horaire (table demandes) et compteur de consommation, rangé en « simule » par la classe d'essai
  assistant: ["compterDemande"],
};

export function environnementLecture(env, regle) {
  const namespace = env.COFFRE;
  const coffre = {
    idFromName: (nom) => namespace.idFromName(nom),
    get(id) {
      const base = namespace.get(id);
      return new Proxy(Object.create(null), {
        get(_, methode) {
          // La consommation simulée est déjà enregistrée à l'admission du geste.
          if (regle === "assistant" && methode === "noterConso") return async () => {};
          // Le lot B passe par une seule méthode : seule sa lecture est admise.
          if (methode === "lotB" && regle === "lecture") {
            return (compte, chemin, verbe) => {
              if (verbe !== "GET") throw new Error("Écriture ou méthode non autorisée en recette.");
              return base.lotB(compte, chemin, "GET");
            };
          }
          if (methodesLecture.has(methode) || technique[regle]?.includes(methode)) {
            return (...args) => base[methode](...args);
          }
          if (methode !== "then") throw new Error("Écriture ou méthode non autorisée en recette.");
        },
      });
    },
  };
  const vue = { COFFRE: { value: coffre } };
  // Le client d'IA ne se construit qu'avec une clé : l'assistant reçoit la valeur simulée publique,
  // que la garde exige pour servir la simulation. La vraie configuration reste sans clé (L3, L1b).
  if (regle === "assistant") vue.ANTHROPIC_API_KEY = { value: CLE_SIMULEE, enumerable: true };
  return Object.create(env, vue);
}

export function refuserRequeteL2(requete, env, statut, message) {
  const origine = requete.headers.get("Origin");
  const headers = { "Cache-Control": "no-store", Vary: "Origin" };
  if (origine === env.ORIGINES_AUTORISEES) headers["Access-Control-Allow-Origin"] = origine;
  return Response.json({
    erreur: message ?? (statut === 404 ? "Introuvable." :
      "Action indisponible en recette. Les écritures et les imports sont bloqués."),
  }, { status: statut, headers });
}
