import { lotBActif } from "../lot-b/stockage.js";
import { facturesFictives } from "./factures-fictives.js";
import { CLE_SIMULEE } from "./simulateur-ia.js";

// Inventaire fermé des couples méthode/chemin du routeur commun.
const LECTURES = {
  GET: [
    "/config", "/session", "/agenda/etat", "/agenda/evenements", "/actualites",
    "/progbat", "/actualites/sources", "/preferences", "/taches", "/partage", "/photos",
    "/idees", "/suivi", "/alertes", "/alertes/historique", "/suivi/historique", "/prorata", "/facturation",
    "/briefing", "/analytique", "/analytique/pdf", "/analytique/historique",
    "/comptes", "/journal", "/conso", "/essai/etat", "/essai/export",
    "/agenda-commun", "/rapports-lot-b", "/pointages-lot-b", "/signalements-lot-b", "/avancement-lot-c", "/equipes-lot-b",
  ],
};

const REFUS = {
  GET: ["/mails", "/urgence/comptes", "/sauvegarde"],
  POST: [
    "/agenda/relier", "/agenda/delier", "/agenda/creer",
    "/agenda/supprimer", "/agenda/modifier", "/agenda/confirmer", "/agenda/annuler",
    "/urgence/desactiver", "/voix", "/actualites/sources", "/preferences", "/taches", "/partage", "/photos",
    "/idees", "/suivi", "/prorata", "/facturation", "/alertes", "/briefing", "/analytique", "/comptes",
    "/conso", "/essai", "/essai/jeu-ancien",
    "/agenda-commun", "/rapports-lot-b", "/pointages-lot-b", "/signalements-lot-b", "/avancement-lot-c", "/equipes-lot-b",
  ],
};

export const INVENTAIRE_L2 = Object.freeze(Object.fromEntries([
  ...Object.entries(LECTURES).flatMap(([methode, chemins]) => chemins.map((chemin) => [`${methode} ${chemin}`, "lecture"])),
  ...Object.entries(REFUS).flatMap(([methode, chemins]) => chemins.map((chemin) => [`${methode} ${chemin}`, "refus"])),
  ["POST /connexion", "connexion"], ["POST /deconnexion", "deconnexion"], ["POST /sessions/fermer", "sessions"],
  // L4 : l'assistant répond par l'IA simulée ; seules ses écritures techniques sont admises.
  ["POST /assistant", "assistant"],
  ["POST /essai/p3/comptes", "inscription-p3"],
]));

// Écritures des lots A et B, du compte prorata et de la facturation : refusées par l'inventaire, ouvertes dans la seule base « recette-lot-b »,
// chacune limitée aux méthodes du Coffre dont elle a besoin.
const AVERTIR = ["creerAvis", "noter"];
export const ECRITURES_AB = Object.freeze({
  "POST /taches": ["creerTache", "modifierTache", "cocherTache", "terminerTache", "validerTache", "renvoyerTache",
    "accepterTache", "noterTache", "supprimerTache", "marquerAvisLus", ...AVERTIR],
  "POST /agenda-commun": ["creerRendezVous", "modifierRendezVous", "supprimerRendezVous", ...AVERTIR],
  "POST /rapports-lot-b": [],
  "POST /pointages-lot-b": [],
  "POST /signalements-lot-b": [],
  "POST /avancement-lot-c": [],
  "POST /equipes-lot-b": [],
  "POST /prorata": ["prorataEcrire", "prorataSupprimer", "prorataNoter", "noter"],
  "POST /facturation": ["facturationEcrire", "creerTache", ...AVERTIR],
});
export const ecritureOuverte = (env, geste) => lotBActif(env) && Object.hasOwn(ECRITURES_AB, geste);

const methodesLecture = new Set([
  "lireSession", "lireCompte", "listerComptes", "lirePreferences", "lirePartage",
  "anLireFiches", "anListerFactures", "anTotaux", "anLireFacture", "anFactureParHash", "anDoublon",
  "alertesLister", "alerteLire", "alertesHistorique", "suiviLister", "suiviLire", "suiviHistorique",
  "prorataLister", "prorataLire", "prorataHistorique", "facturationLister", "facturationLire",
  "anLireFichier", "anListerRegles", "anLireRegle", "anLireHistorique", "lireBriefing",
  "dernierBriefing", "lireConso", "totalConso", "dernierJourConso", "tailleBase", "listerIdees", "lireIdee", "lirePhotos",
  "listerTaches", "lireTache", "lireAvis", "lireAvisRecents", "lireJournal", "lireReglage",
  "porteeAgenda", "lireAgenda", "essaiLire", "listerRendezVous", "lireRendezVous", "lireEnvoi",
]);
const technique = {
  connexion: ["creerSession"],
  deconnexion: ["supprimerSession"],
  sessions: ["fermerAutresSessions", "noter"],
  // quota horaire (table demandes) et compteur de consommation, rangé en « simule » par la classe d'essai
  assistant: ["compterDemande"],
};

// « regle » : une règle de l'inventaire ou, pour une écriture ouverte, le geste lui-même (« POST /taches »).
export function environnementLecture(env, regle) {
  const ecritures = ecritureOuverte(env, regle) ? ECRITURES_AB[regle] : [];
  const namespace = env.COFFRE;
  const coffre = {
    idFromName: (nom) => namespace.idFromName(nom),
    get(id) {
      const base = namespace.get(id);
      return new Proxy(Object.create(null), {
        get(_, methode) {
          // La consommation simulée est déjà enregistrée à l'admission du geste.
          if (regle === "assistant" && methode === "noterConso") return async () => {};
          // Le lot B passe par une seule méthode : sa lecture est admise, son écriture seulement pour le geste ouvert.
          if (methode === "lotB") {
            return (compte, chemin, verbe, corps) => {
              if (verbe === "GET" && regle === "lecture") return base.lotB(compte, chemin, "GET", { du: corps?.du, au: corps?.au }); // rien d'autre qu'une période
              if (verbe === "POST" && regle === `POST ${chemin}` && ecritureOuverte(env, regle)) return base.lotB(compte, chemin, "POST", corps);
              throw new Error("Écriture ou méthode non autorisée en recette.");
            };
          }
          // Un lot n'est admis que si chacune de ses écritures l'est pour ce geste.
          if (methode === "ecrireLot") {
            return (auteur, envoi, lot) => {
              if (lot.length && lot.every(([m]) => ecritures.includes(m))) return base.ecrireLot(auteur, envoi, lot);
              throw new Error("Écriture ou méthode non autorisée en recette.");
            };
          }
          if (methodesLecture.has(methode) || ecritures.includes(methode) || technique[regle]?.includes(methode)) {
            return (...args) => base[methode](...args);
          }
          if (methode !== "then") throw new Error("Écriture ou méthode non autorisée en recette.");
        },
      });
    },
  };
  const vue = { COFFRE: { value: coffre }, FACTURES_ESSAI: { value: facturesFictives } };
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
