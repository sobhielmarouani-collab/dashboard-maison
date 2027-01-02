import { lotBActif } from "../lot-b/stockage.js";
import { SuiviRefuse } from "../suivi.js";
import { facturesFictives } from "./factures-fictives.js";
import { CLE_SIMULEE } from "./simulateur-ia.js";

// Inventaire fermé des couples méthode/chemin du routeur commun.
const LECTURES = {
  GET: [
    "/config", "/session", "/agenda/etat", "/agenda/evenements", "/actualites",
    "/progbat", "/actualites/sources", "/preferences", "/taches", "/partage", "/photos",
    "/idees", "/suivi", "/alertes", "/alertes/historique", "/suivi/historique", "/prorata", "/facturation", "/appels-offres", "/personnel",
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
    "/idees", "/suivi", "/prorata", "/facturation", "/appels-offres", "/personnel", "/alertes", "/briefing", "/analytique", "/comptes",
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

// Écritures des lots A et B, du compte prorata, de la facturation, du personnel et du suivi : refusées par l'inventaire, ouvertes dans la seule base « recette-lot-b »,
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
  "POST /appels-offres": ["offresEcrire", "offresSupprimer", "noter"],
  "POST /personnel": ["personnelEcrire", "personnelSupprimer", "noter"],
  "POST /suivi": ["suiviEcrire", "suiviNoter"],
});
// Suivi : deux gestes, sur le seul chantier [ESSAI] Résidence Alpha. Chaque écriture est vérifiée, les droits restent ceux du code commun.
const SUIVI_OUVERT = { gestes: ["initialiser", "modifier"], chantier: "essaiaaa0001" };
const chantierEcrit = { suiviEcrire: ([piece]) => piece?.chantier, suiviNoter: ([, chantier]) => chantier };
const ecritureSuivi = (action, methode, valeurs) => SUIVI_OUVERT.gestes.includes(action) && chantierEcrit[methode]?.(valeurs) === SUIVI_OUVERT.chantier;
export const ecritureOuverte = (env, geste) => lotBActif(env) && Object.hasOwn(ECRITURES_AB, geste);

const methodesLecture = new Set([
  "lireSession", "lireCompte", "listerComptes", "lirePreferences", "lirePartage",
  "anLireFiches", "anListerFactures", "anTotaux", "anLireFacture", "anFactureParHash", "anDoublon",
  "alertesLister", "alerteLire", "alertesHistorique", "suiviLister", "suiviLire", "suiviHistorique",
  "prorataLister", "prorataLire", "prorataHistorique", "facturationLister", "facturationLire", "offresLister", "offresLire", "personnelLister", "personnelLire",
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

// « regle » : une règle de l'inventaire ou, pour une écriture ouverte, le geste lui-même (« POST /taches »). « action » : celle du corps, pour le suivi.
export function environnementLecture(env, regle, action) {
  const ecritures = ecritureOuverte(env, regle) ? ECRITURES_AB[regle] : [];
  const suivi = regle === "POST /suivi";
  const admise = (methode, valeurs) => ecritures.includes(methode) && (!suivi || ecritureSuivi(action, methode, valeurs));
  const refuser = () => {
    if (suivi) throw new SuiviRefuse("Action indisponible en recette. Dans Suivi, seules la liste de départ et la modification des fiches de [ESSAI] Résidence Alpha sont ouvertes.", 403);
    throw new Error("Écriture ou méthode non autorisée en recette.");
  };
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
              if (lot.length && lot.every(([m, valeurs]) => admise(m, valeurs))) return base.ecrireLot(auteur, envoi, lot);
              refuser();
            };
          }
          if (ecritures.includes(methode)) return (...args) => (admise(methode, args) ? base[methode](...args) : refuser());
          if (methodesLecture.has(methode) || technique[regle]?.includes(methode)) {
            return (...args) => base[methode](...args);
          }
          if (methode !== "then") refuser();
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
