// Inventaire fermé des couples méthode/chemin du routeur commun.
const LECTURES = {
  GET: [
    "/config", "/session", "/agenda/etat", "/agenda/evenements", "/actualites",
    "/progbat", "/actualites/sources", "/preferences", "/taches", "/partage", "/photos",
    "/idees", "/suivi", "/alertes", "/alertes/historique", "/suivi/historique",
    "/briefing", "/analytique", "/analytique/pdf", "/analytique/historique",
    "/comptes", "/journal", "/conso", "/essai/etat", "/essai/export",
  ],
};

const REFUS = {
  GET: ["/mails"],
  POST: [
    "/assistant", "/agenda/relier", "/agenda/delier", "/agenda/creer",
    "/agenda/supprimer", "/agenda/modifier", "/agenda/confirmer", "/agenda/annuler",
    "/voix", "/actualites/sources", "/preferences", "/taches", "/partage", "/photos",
    "/idees", "/suivi", "/alertes", "/briefing", "/analytique", "/comptes",
    "/conso", "/essai", "/essai/jeu-ancien",
  ],
};

export const INVENTAIRE_L2 = Object.freeze(Object.fromEntries([
  ...Object.entries(LECTURES).flatMap(([methode, chemins]) => chemins.map((chemin) => [`${methode} ${chemin}`, "lecture"])),
  ...Object.entries(REFUS).flatMap(([methode, chemins]) => chemins.map((chemin) => [`${methode} ${chemin}`, "refus"])),
  ["POST /connexion", "connexion"], ["POST /deconnexion", "deconnexion"],
]));

const methodesLecture = new Set([
  "lireSession", "lireCompte", "listerComptes", "lirePreferences", "lirePartage",
  "anLireFiches", "anListerFactures", "anLireFacture", "anFactureParHash", "anDoublon",
  "alertesLister", "alerteLire", "alertesHistorique", "suiviLister", "suiviLire", "suiviHistorique",
  "anLireFichier", "anListerRegles", "anLireRegle", "anLireHistorique", "lireBriefing",
  "dernierBriefing", "lireConso", "tailleBase", "listerIdees", "lireIdee", "lirePhotos",
  "listerTaches", "lireTache", "lireAvis", "lireAvisRecents", "lireJournal", "lireReglage",
  "porteeAgenda", "lireAgenda", "essaiLire",
]);
const technique = { connexion: "creerSession", deconnexion: "supprimerSession" };

export function environnementLecture(env, regle) {
  const namespace = env.COFFRE;
  const coffre = {
    idFromName: (nom) => namespace.idFromName(nom),
    get(id) {
      const base = namespace.get(id);
      return new Proxy(Object.create(null), {
        get(_, methode) {
          if (methodesLecture.has(methode) || technique[regle] === methode) {
            return (...args) => base[methode](...args);
          }
          if (methode !== "then") throw new Error("Écriture ou méthode non autorisée en recette.");
        },
      });
    },
  };
  return Object.create(env, { COFFRE: { value: coffre } });
}

export function refuserRequeteL2(requete, env, statut) {
  const origine = requete.headers.get("Origin");
  const headers = { "Cache-Control": "no-store", Vary: "Origin" };
  if (origine === env.ORIGINES_AUTORISEES) headers["Access-Control-Allow-Origin"] = origine;
  return Response.json({
    erreur: statut === 404 ? "Introuvable." :
      "Action indisponible en recette. Les écritures et les imports sont bloqués.",
  }, { status: statut, headers });
}
