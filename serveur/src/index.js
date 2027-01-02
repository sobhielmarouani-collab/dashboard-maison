/*
 * Serveur de l'assistant vocal du dashboard.
 * Étape 1 : conversation libre. Étape 2 : connexion Google et accès réservé.
 * Étape 3 : actions sur le dashboard (outil action_dashboard, exécuté par la page).
 * Étape 4 : agenda Google (outils lire_agenda et creer_evenement, onglet Agenda).
 *   Une création n'a lieu que par POST /agenda/confirmer, appelé par la page quand l'utilisateur confirme.
 *
 * Points d'entrée (tous refusés si l'appel ne vient pas d'une origine autorisée) :
 *   GET  /config       → { client_id }                 identifiant client Google, public
 *   POST /connexion    { jeton_google } → { session, email, expire }
 *   GET  /session      (Authorization: Bearer <session>) → { email, expire }
 *   POST /deconnexion  (Authorization: Bearer <session>) → { ok: true }
 *   POST /assistant    (Authorization: Bearer <session>) { phrase, historique, etat } → { reponse, actions, confirmation, restant }
 *   GET  /agenda/etat        (session) → { relie, ecriture }
 *   POST /agenda/relier      (session) { code } → { relie: true }    code d'autorisation Google
 *   POST /agenda/delier      (session) → { relie: false }
 *   GET  /agenda/evenements  (session) ?debut=AAAA-MM-JJ&fin=AAAA-MM-JJ → { evenements, ecriture }
 *   POST /agenda/modifier    (session) { id, titre, debut, fin, lieu, type } → { modifie: true }
 *   POST /agenda/creer accepte aussi { type: bureau|exterieur, repeter: semaine|2semaines|mois, jusqu: AAAA-MM-JJ }
 *   POST /agenda/supprimer   (session) { id } → { supprime: true }   supprime un rendez-vous de son propre agenda
 *   POST /agenda/confirmer   (session) { id } → { cree: true, resume, lien }   crée la proposition confirmée
 *   POST /agenda/annuler     (session) { id } → { annule: true }
 *   GET  /actualites         (session) ?rubrique=<id> → { rubriques, rubrique: { id, nom, articles, sources } }
 *   GET  /mails              (session) → { autorise, non_lus, messages: [{ id, fil, de, objet, t, non_lu, extrait }] } pour le panneau de l'accueil
 *   POST /voix               (session) { texte, vitesse } → { audio (MP3 en base64), mots: [{ m, t }], minutage } ou { configure: false }
 *   GET  /progbat            (session) ?annee=AAAA&forcer=1 → chiffres lus dans ProGBat (lecture seule) ou { configure: false }
 *   GET  /actualites/sources (session) → { rubriques, par_defaut }
 *   POST /actualites/sources (session) { rubriques } ou { reinitialiser: true } → { rubriques, tests }   teste chaque source puis enregistre
 *   GET  /preferences        (session) → { preferences }   préférences d'affichage de la personne (avatar)
 *   POST /preferences        (session) { avatar } → { preferences }   sans effet sur le profil ni sur les droits
 *   GET  /taches             (session) → { taches, avis, personnes, moi }   seulement ce que la personne a le droit de voir
 *   POST /taches             (session) { action: creer|cocher|modifier|supprimer|importer|lu, … } → liste à jour
 *   GET  /partage            (session) ?cles=chantiers,alertes… → { listes, refuses }   listes partagées, selon les droits
 *   POST /partage            (session) { cle, changements: [{ avant, apres }] } → ajoute, modifie ou supprime des lignes (409 si modifiées ailleurs)
 *   GET  /analytique         (session, un droit analytique) ?avant=<suite> → un lot de factures ; sans « avant », aussi chantiers, règles, catégories, selon les droits
 *   POST /analytique         (session, le droit de l'action) { action: importer | facture | soumettre | reprendre | retourner | avis | visa | refuser | litige_* | comptable | paiement | etat | corbeille | supprimer_definitivement | chantier | regle_supprimer | parametres, … }
 *   GET  /analytique/pdf     (session, un droit analytique) ?id= → le PDF d'origine
 *   GET  /analytique/historique (session, un droit analytique) ?id= → modifications et validations d'une facture
 *   GET  /briefing           (session) ?ville= → briefing du jour de la personne, préparé à la première demande de la journée
 *   POST /briefing           (session) { action: lu | refaire } → même réponse
 *   GET  /alertes            (session) → les alertes et rappels de la personne connectée (jamais celles des autres)
 *   POST /alertes            (session) { action: lue|traitee|reporter|cloturer|rouvrir, cle } ; { action: regles } (droit administration)
 *   GET  /alertes/historique (session) ?cle= → historique d'une de ses alertes
 *   GET  /suivi              (session, droit suivi_admin) → suivi administratif des chantiers : pièces, états, échéances
 *   POST /suivi              (session, droit suivi_admin) { action: initialiser|creer|modifier|supprimer|modele, … } → même réponse
 *   GET  /suivi/historique   (session, droit suivi_admin) ?id= → historique d'une pièce
 *   GET  /prorata            (session, droit prorata) ?chantier= → comptes prorata, et le détail du chantier demandé
 *   GET  /facturation        (session, droit facturation ; conducteur : ses chantiers) ?forcer=1 → factures à encaisser et chantiers à facturer
 *   POST /facturation        (mêmes droits) { action, cle, rev, … } → même réponse
 *   POST /prorata            (session, droit prorata ; conducteur : ses chantiers) { action, chantier, cle, … } → même réponse
 *   GET  /appels-offres      (session, droit appels_offres) → dossiers de réponse aux appels d'offres
 *   POST /appels-offres      (session, droit appels_offres) { action, cle, … } → même réponse
 *   GET  /personnel          (session, direction ou secrétaire avec le droit « personnel_admin ») → fiches du personnel
 *   POST /personnel          (session, même droit ; suppression : direction seulement) { action, cle, … } → même réponse
 *   GET  /idees              (session) → { idees, gestion, nouvelles }   boîte à idées : les siennes, ou toutes pour la direction
 *   POST /idees              (session) { action: creer|etat|supprimer, … } → même réponse
 *   GET  /photos             (session) ?ids=a,b → { photos: { id: image } }   images des chantiers (droit « chantiers »)
 *   POST /photos             (session) { id, image } → pose ou retire (image vide) l'image d'un chantier
 *   GET  /comptes            (direction) → { comptes, profils, droits }
 *   POST /comptes            (direction) { email, nom, profil, actif, droits } → crée ou modifie un compte
 *   GET  /journal            (direction) → historique des actions importantes
 *
 * Profils : /connexion et /session renvoient { profil, droits }. Chaque point d'entrée sensible vérifie le droit
 * (voir DROIT_EXIGE) : progbat et actualités sont refusés (403) aux profils qui n'y ont pas droit.
 *
 * Aucun secret dans ce fichier. Secrets Cloudflare attendus :
 *   ANTHROPIC_API_KEY, GOOGLE_CLIENT_ID, ADRESSES_AUTORISEES (adresses séparées par des virgules),
 *   GOOGLE_CLIENT_SECRET (étape 4, agenda).
 */
import Anthropic from "@anthropic-ai/sdk";
import { verifierJetonGoogle } from "./google.js";
import { demanderAuModele, nettoyerHistorique, LONGUEUR_MAX_PHRASE } from "./modele.js";
import { lireRubriques, enregistrerRubriques, validerRubriques, trouverRubrique, lireRubrique, lireFlux, RUBRIQUES_PAR_DEFAUT } from "./actualites.js";
import { compteDe, validerCompte, listerComptes, estProprietaire, PROFILS, DROITS, FORMULAIRE, ACCORDABLES, PageAncienne, MESSAGE_PAGE_ANCIENNE, nomCourt } from "./comptes.js";
import { MINUTES_SESSION_URGENCE, MOT_URGENCE, pageUrgence } from "./urgence-page.js";
import { lireTaches, agirTache, TacheRefusee } from "./taches.js";
import { lireAgendaCommun, agirAgendaCommun, verifierPeriode, AgendaRefuse } from "./agenda-commun.js";
import { listerIdees, agirIdee, IdeeRefusee } from "./idees.js";
import { lireFacturation, agirFacturation, FacturationRefuse } from "./facturation.js";
import { lireProrata, agirProrata, ProrataRefuse } from "./prorata.js";
import { lireOffres, agirOffre, OffreRefusee } from "./offres.js";
import { lirePersonnel, agirPersonnel, PersonnelRefuse } from "./personnel.js";
import { lireSuivi, agirSuivi, lireHistoriqueSuivi, SuiviRefuse } from "./suivi.js";
import { lireAlertes, agirAlerte, lireHistoriqueAlerte, evaluerAlertes, AlerteRefusee } from "./alertes.js";
import { briefingDuJour, ProactifRefuse } from "./proactif.js";
import { exigerQuota, lireConsommation, reglerSeuil } from "./conso.js";
import { aujourdhuiParis } from "./agenda.js";
import { ROUTES_LOT_B, lotBActif, modulesChantier } from "./lot-b/stockage.js";
import { estEssai, verrouEssai, remplirEssai } from "./essai.js";
import { nomBase, BaseEssaiInconnue, routeRecette, ROUTES_RECETTE } from "./essai-recette.js";
import { lireAnalytique, lireFactures, agirAnalytique, lireOriginal, lireHistorique, AnalytiqueRefuse } from "./analytique.js";
import { lirePartage, ecrirePartage, lirePhotos, ecrirePhoto, PartageRefuse, LISTES } from "./partage.js";
import { boiteReception } from "./gmail.js";
import { synthetiser, VoixNonConfiguree, LONGUEUR_MAX_VOIX } from "./voix.js";
import { resumeProgbat, ProgbatNonConfigure } from "./progbat.js";
import { relierAgenda, delierAgenda, revoquerAccesGoogle, etatAgenda, lireEvenements, creerEvenement, supprimerEvenement, modifierEvenement, preparerEvenement, chevauchements, AgendaNonRelie, PERIMETRE_AGENDA, PERIMETRES_MAIL } from "./agenda.js";

// la base est celle de coffre.js, inchangée, étendue des seuls outils de recette de SIGMA TEST
export { Coffre } from "./essai-recette.js";

const TAILLE_MAX_CORPS = 64 * 1024; // octets
const JOURS_SESSION_PAR_DEFAUT = 30;
const LIMITE_PAR_HEURE_PAR_DEFAUT = 60;

/* ---------- utilitaires ---------- */

function liste(valeur) {
  return String(valeur || "")
    .split(/[\s,;]+/)
    .map((x) => x.trim())
    .filter(Boolean);
}

function entier(valeur, defaut) {
  const n = parseInt(valeur, 10);
  return Number.isFinite(n) && n > 0 ? n : defaut;
}

function entetesCors(origine) {
  return {
    "Access-Control-Allow-Origin": origine,
    "Access-Control-Allow-Methods": "GET, POST, OPTIONS",
    "Access-Control-Allow-Headers": "Content-Type, Authorization",
    "Access-Control-Max-Age": "86400",
    Vary: "Origin",
  };
}

function json(corps, statut, origine, entetes = {}) {
  return new Response(JSON.stringify(corps), {
    status: statut,
    headers: {
      "Content-Type": "application/json; charset=utf-8",
      "Cache-Control": "no-store",
      ...(origine ? entetesCors(origine) : {}),
      ...entetes,
    },
  });
}

async function lireCorps(requete, max = TAILLE_MAX_CORPS) {
  const texte = await requete.text();
  if (texte.length > max) throw new Error("trop long");
  return JSON.parse(texte);
}

function nouveauJeton() {
  const octets = crypto.getRandomValues(new Uint8Array(32));
  return btoa(String.fromCharCode(...octets)).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}

async function empreinte(jeton) {
  const h = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(jeton));
  return [...new Uint8Array(h)].map((o) => o.toString(16).padStart(2, "0")).join("");
}

function coffre(env) {
  // « principal » partout ; dans SIGMA TEST seulement, une seconde base de recette peut être désignée
  return env.COFFRE.get(env.COFFRE.idFromName(nomBase(env)));
}

/*
 * Droit exigé par chaque point d'entrée sensible. Vérifié ici, pour chaque appel :
 * masquer une fenêtre dans la page ne suffit pas, le serveur refuse lui-même.
 */
/* Préférences d'affichage acceptées. L'avatar n'est qu'une image : le choisir ne change ni le profil ni les droits. */
const PREFERENCES = { avatar: ["origine", "directeur", "conducteur", "chef", "administratif"] };

const DROIT_EXIGE = {
  "/progbat": "finances",
  "/actualites": "actualites",
  "/actualites/sources": "actualites",
  "/comptes": "administration",
  "/urgence/comptes": "administration",
  "/urgence/desactiver": "administration",
  "/journal": "administration",
  "/conso": "administration",
  "/essai": "administration",
  "/essai/etat": "administration",
  "/essai/export": "administration",
  "/essai/jeu-ancien": "administration",
  "/suivi": "suivi_admin",
  "/suivi/historique": "suivi_admin",
  "/prorata": "prorata",
  "/facturation": "facturation",
  "/appels-offres": "appels_offres",
  "/personnel": "personnel_admin",
};

/* Renvoie { email, empreinte, compte } si la session est valide et le compte toujours actif, sinon null. */
async function sessionValide(requete, env) {
  const m = /^Bearer\s+([A-Za-z0-9_-]{20,100})$/.exec(requete.headers.get("Authorization") || "");
  if (!m) return null;
  const e = await empreinte(m[1]);
  const email = await coffre(env).lireSession(e);
  const compte = email ? await compteDe(env, coffre(env), email) : null;
  if (!compte) return null;
  return { email, empreinte: e, compte };
}

/* ---------- points d'entrée ---------- */

async function connexion(requete, env, origine) {
  if (!env.GOOGLE_CLIENT_ID || !liste(env.ADRESSES_AUTORISEES).length) {
    return json({ erreur: "Connexion non configurée sur le serveur." }, 503, origine);
  }
  let corps;
  try {
    corps = await lireCorps(requete);
  } catch {
    return json({ erreur: "Corps JSON invalide." }, 400, origine);
  }
  if (typeof corps?.jeton_google !== "string" || !corps.jeton_google) {
    return json({ erreur: "Jeton Google manquant." }, 400, origine);
  }
  let email;
  try {
    email = await verifierJetonGoogle(corps.jeton_google, env);
  } catch (e) {
    console.warn("Jeton Google refusé :", e?.code || e?.message);
    return json({ erreur: "Connexion Google refusée." }, 401, origine);
  }
  const compte = await compteDe(env, coffre(env), email);
  if (!compte) {
    console.warn("Adresse non autorisée :", email);
    return json({ erreur: "Cette adresse n'est pas autorisée." }, 403, origine);
  }
  const jeton = nouveauJeton();
  // la page d'urgence demande une session courte : son jeton ne vit que dans la mémoire de la page
  const expire = Date.now() + (corps.duree === "courte" ? MINUTES_SESSION_URGENCE * 60 * 1000 : entier(env.JOURS_SESSION, JOURS_SESSION_PAR_DEFAUT) * 24 * 60 * 60 * 1000);
  await coffre(env).creerSession(await empreinte(jeton), email, expire);
  return json({ session: jeton, email, expire, profil: compte.profil, nom: compte.nom, droits: compte.droits, chantiers: compte.chantiers }, 200, origine);
}

async function assistant(requete, env, origine, session) {
  if (!env.ANTHROPIC_API_KEY) {
    return json({ erreur: "Clé d'API absente sur le serveur." }, 500, origine);
  }
  let corps;
  try {
    corps = await lireCorps(requete);
  } catch {
    return json({ erreur: "Corps JSON invalide." }, 400, origine);
  }
  const phrase = typeof corps?.phrase === "string" ? corps.phrase.trim() : "";
  if (!phrase) return json({ erreur: "Phrase vide." }, 400, origine);
  if (phrase.length > LONGUEUR_MAX_PHRASE) return json({ erreur: "Phrase trop longue." }, 413, origine);

  const limite = entier(env.LIMITE_PAR_HEURE, LIMITE_PAR_HEURE_PAR_DEFAUT);
  const quota = await coffre(env).compterDemande(session.email, limite);
  if (!quota.accepte) {
    const minutes = Math.max(1, Math.ceil(quota.reessayerDans / 60));
    return json(
      { erreur: `Limite de ${limite} demandes par heure atteinte. Réessayez dans ${minutes} minute${minutes > 1 ? "s" : ""}.` },
      429,
      origine,
      { "Retry-After": String(quota.reessayerDans) },
    );
  }

  try {
    const { reponse, actions, confirmation } = await demanderAuModele(env, phrase, nettoyerHistorique(corps.historique), corps.etat, {
      coffre: coffre(env),
      email: session.email,
      compte: session.compte,
    });
    return json({ reponse, actions, confirmation: confirmation || null, restant: quota.restant }, 200, origine);
  } catch (e) {
    // le détail reste dans les journaux Cloudflare, jamais renvoyé à la page
    if (e instanceof Anthropic.AuthenticationError || e instanceof Anthropic.PermissionDeniedError) {
      console.error("Clé d'API refusée :", e.status, e.message);
      return json({ erreur: "Clé d'API refusée." }, 502, origine);
    }
    if (e instanceof Anthropic.RateLimitError) {
      console.error("Limite de débit de l'API atteinte :", e.message);
      return json({ erreur: "Trop de demandes, réessayez dans un instant." }, 503, origine);
    }
    if (e instanceof Anthropic.APIConnectionError) {
      console.error("API injoignable :", e.message);
      return json({ erreur: "Service d'IA injoignable." }, 502, origine);
    }
    if (e instanceof Anthropic.APIError) {
      console.error("Erreur de l'API :", e.status, e.message);
      return json({ erreur: "Erreur du service d'IA." }, 502, origine);
    }
    console.error("Erreur inattendue :", e);
    return json({ erreur: "Erreur du serveur." }, 500, origine);
  }
}

/* ---------- agenda Google ---------- */

async function agenda(chemin, requete, env, origine, session) {
  const c = coffre(env);
  if (!env.GOOGLE_CLIENT_SECRET) {
    return json({ erreur: "Agenda Google non configuré sur le serveur (secret GOOGLE_CLIENT_SECRET absent)." }, 503, origine);
  }
  try {
    if (chemin === "/agenda/etat") {
      return json(await etatAgenda(c, session.email), 200, origine);
    }
    if (chemin === "/agenda/confirmer" || chemin === "/agenda/annuler") {
      let corps;
      try {
        corps = await lireCorps(requete);
      } catch {
        return json({ erreur: "Corps JSON invalide." }, 400, origine);
      }
      if (typeof corps?.id !== "string" || !/^[A-Za-z0-9_-]{10,40}$/.test(corps.id)) {
        return json({ erreur: "Proposition inconnue." }, 400, origine);
      }
      // usage unique : la proposition est effacée dès qu'elle est lue
      const donnees = await c.prendreProposition(corps.id, session.email);
      if (chemin === "/agenda/annuler") return json({ annule: true }, 200, origine);
      if (!donnees) return json({ erreur: "Proposition expirée ou déjà traitée : redemandez le rendez-vous." }, 410, origine);
      const p = JSON.parse(donnees);
      const cree = await creerEvenement(env, c, session.email, p);
      return json({ cree: true, resume: p.resume, lien: cree.lien || null }, 200, origine);
    }
    if (chemin === "/agenda/creer") {
      // création demandée directement dans le formulaire de la page Agenda : l'utilisateur a saisi et validé lui-même
      let corps, p;
      try {
        corps = await lireCorps(requete);
      } catch {
        return json({ erreur: "Corps JSON invalide." }, 400, origine);
      }
      try {
        p = preparerEvenement(corps);
      } catch (e) {
        return json({ erreur: String(e?.message || e).slice(0, 200) }, 400, origine);
      }
      const conflits = await chevauchements(env, c, session.email, p).catch(() => []);
      const cree = await creerEvenement(env, c, session.email, p);
      return json({ cree: true, resume: p.resume, conflits, lien: cree.lien || null }, 200, origine);
    }
    if (chemin === "/agenda/modifier") {
      // modification saisie et validée par l'utilisateur dans la fiche du rendez-vous
      let corps, p;
      try {
        corps = await lireCorps(requete);
      } catch {
        return json({ erreur: "Corps JSON invalide." }, 400, origine);
      }
      try {
        p = preparerEvenement(corps, { passeAdmis: true });
        await modifierEvenement(env, c, session.email, corps?.id, p);
      } catch (e) {
        if (e instanceof AgendaNonRelie) throw e;
        return json({ erreur: String(e?.message || e).slice(0, 200) }, 400, origine);
      }
      return json({ modifie: true, resume: p.resume }, 200, origine);
    }
    if (chemin === "/agenda/supprimer") {
      // suppression demandée dans la page : l'utilisateur a coché le rendez-vous puis confirmé
      let corps;
      try {
        corps = await lireCorps(requete);
      } catch {
        return json({ erreur: "Corps JSON invalide." }, 400, origine);
      }
      try {
        await supprimerEvenement(env, c, session.email, corps?.id, { serie: corps?.serie === true });
      } catch (e) {
        if (e instanceof AgendaNonRelie) throw e;
        return json({ erreur: String(e?.message || e).slice(0, 200) }, 400, origine);
      }
      await c.noter(session.email, corps?.serie === true ? "Série de rendez-vous supprimée" : "Rendez-vous supprimé", "agenda Google");
      return json({ supprime: true }, 200, origine);
    }
    if (chemin === "/agenda/relier") {
      let corps;
      try {
        corps = await lireCorps(requete);
      } catch {
        return json({ erreur: "Corps JSON invalide." }, 400, origine);
      }
      if (typeof corps?.code !== "string" || !corps.code || corps.code.length > 2000) {
        return json({ erreur: "Code d'autorisation manquant." }, 400, origine);
      }
      if (!(await relierAgenda(env, c, session.email, corps.code, estProprietaire(env, session.email)))) return json({ erreur: "Connexion requise." }, 401, origine);
      return json({ relie: true }, 200, origine);
    }
    if (chemin === "/agenda/delier") {
      await delierAgenda(env, c, session.email);
      return json({ relie: false }, 200, origine);
    }
    // /agenda/evenements
    const params = new URL(requete.url).searchParams;
    const evenements = await lireEvenements(env, c, session.email, params.get("debut"), params.get("fin"));
    const { ecriture, mail, brouillons } = await etatAgenda(c, session.email);
    return json({ evenements, ecriture, mail, brouillons }, 200, origine);
  } catch (e) {
    if (e instanceof AgendaNonRelie) return json({ erreur: e.message, relie: false }, 409, origine);
    console.warn("Agenda :", e?.message);
    return json({ erreur: e?.message || "Erreur de l'agenda." }, 502, origine);
  }
}

/* ---------- actualités ---------- */

async function actualites(chemin, requete, env, origine, simulerRubrique) {
  const c = coffre(env);
  if (chemin === "/actualites") {
    const rubriques = await lireRubriques(c);
    const demande = new URL(requete.url).searchParams.get("rubrique");
    const rubrique = trouverRubrique(rubriques, demande) || rubriques[0];
    const contenu = simulerRubrique ? simulerRubrique(rubrique) : await lireRubrique(rubrique);
    return json({ rubriques: rubriques.map(({ id, nom, description }) => ({ id, nom, description })), rubrique: contenu }, 200, origine);
  }
  if (requete.method === "GET") {
    const brut = await c.lireReglage("actualites.rubriques");
    return json({ rubriques: await lireRubriques(c), par_defaut: !brut }, 200, origine);
  }
  // POST /actualites/sources : on vérifie le format, on teste chaque flux, puis on enregistre
  let corps;
  try {
    corps = await lireCorps(requete);
  } catch {
    return json({ erreur: "Corps JSON invalide." }, 400, origine);
  }
  let rubriques;
  try {
    rubriques = corps?.reinitialiser === true ? RUBRIQUES_PAR_DEFAUT : validerRubriques(corps?.rubriques);
  } catch (e) {
    return json({ erreur: e.message }, 400, origine);
  }
  const tests = await Promise.all(
    rubriques.flatMap((r) =>
      r.sources.map(async (s) => {
        if (simulerRubrique) return { rubrique: r.nom, nom: s.nom, url: s.url, ok: true, erreur: null, articles: 0, simule: true };
        const f = await lireFlux(s.url, { forcer: true });
        return { rubrique: r.nom, nom: s.nom, url: s.url, ok: !f.erreur, erreur: f.erreur, articles: f.articles.length };
      }),
    ),
  );
  await enregistrerRubriques(c, corps?.reinitialiser === true ? null : rubriques);
  return json({ rubriques, tests }, 200, origine);
}

/* ---------- comptes et droits (direction seulement) ---------- */

const REFUS_DIRECTION = "Seul le compte propriétaire peut créer, modifier, désactiver ou réactiver un compte de direction, ou attribuer ou retirer ce profil. Rien n'a été enregistré.";
const PERIMEE = "Cette fiche a changé depuis son affichage (ou ce compte existe déjà). Rechargez la liste des comptes, vérifiez, puis recommencez.";
/*
 * Compte désactivé : le coffre a déjà effacé son accès Google (même geste que la désactivation) ; reste à le retirer chez
 * Google avec le jeton lu juste avant. À appeler en dernier : Google peut répondre lentement, la désactivation et sa ligne
 * au journal sont déjà écrites.
 */
async function retirerGoogle(env, c, auteur, chiffre, email) {
  const google = await revoquerAccesGoogle(env, chiffre, email);
  if (google !== "aucun") await c.noter(auteur, google === "retire" ? "Accès Google retiré" : "Accès Google effacé de Sigmabat", `${email} · ${google === "retire" ? "effacé de Sigmabat et retiré chez Google" : "retrait chez Google non confirmé"}`);
  return google;
}

async function comptes(chemin, requete, env, origine, session) {
  const c = coffre(env);
  if (chemin === "/journal") return json({ journal: await c.lireJournal(200) }, 200, origine);
  if (requete.method === "GET") {
    return json({ comptes: await listerComptes(env, c), moi: { proprietaire: !!session.compte.proprietaire }, profils: PROFILS, accordables: ACCORDABLES, formulaire: FORMULAIRE, droits: Object.fromEntries(Object.entries(DROITS).map(([k, d]) => [k, { nom: d.nom, reserve: !!d.reserve, par_defaut: d.par_defaut, nouveau: !!d.nouveau }])) }, 200, origine);
  }
  let corps, v, avant;
  try {
    corps = await lireCorps(requete);
  } catch {
    return json({ erreur: "Corps JSON invalide." }, 400, origine);
  }
  // Seule la page actuelle peut écrire une fiche : toute autre demande est refusée avant toute lecture (décision 59).
  if (corps?.formulaire !== FORMULAIRE) return json({ erreur: MESSAGE_PAGE_ANCIENNE, code: "page_ancienne", formulaire: FORMULAIRE }, 409, origine);
  try {
    if (typeof corps?.email !== "string" || corps.email.length > 260) return json({ erreur: "Adresse invalide." }, 400, origine);
    // le profil est un texte, rien d'autre : un tableau ou un objet qui « deviendrait » un profil une fois converti est refusé ici
    if (typeof corps.profil !== "string") return json({ erreur: "Profil inconnu." }, 400, origine);
    avant = await c.lireCompte(corps.email.trim().toLowerCase());
    // Comptes de direction : seul un propriétaire peut en créer un, en modifier un (y compris le sien pour une direction
    // non propriétaire), le désactiver ou le réactiver, attribuer ou retirer ce profil. Contrôlé ici, avant tout le
    // reste, quelle que soit la page : une direction non propriétaire gère les comptes opérationnels, jamais une direction.
    if (!session.compte.proprietaire && (avant?.profil === "direction" || corps.profil === "direction")) return json({ erreur: REFUS_DIRECTION, code: "direction_reservee" }, 403, origine);
    // La page actuelle dit quelle version de la fiche elle a affichée. Si la fiche a changé depuis (autre onglet, autre
    // personne de la direction), ou si elle existe alors que la page croyait la créer, rien n'est écrit : on ne décide
    // jamais à partir d'un écran périmé.
    if (avant ? corps.vu !== (avant.modifie ?? null) : corps.vu != null) return json({ erreur: avant ? PERIMEE : "Ce compte n'existe plus. Rechargez la liste des comptes.", code: "fiche_perimee" }, 409, origine);
    v = validerCompte(env, corps, avant);
    // second contrôle, sur le profil réellement retenu après validation : jamais de compte de direction écrit par une direction non propriétaire
    if (!session.compte.proprietaire && (v.profil === "direction" || avant?.profil === "direction")) return json({ erreur: REFUS_DIRECTION, code: "direction_reservee" }, 403, origine);
    // chantiers autorisés d'un conducteur : seulement des chantiers qui existent (si la liste des chantiers est lisible)
    if (!v.activationSeule && v.profil === "conducteur" && v.exceptions._chantiers_an?.length) {
      let connus = null;
      try { const l = JSON.parse((await c.lirePartage("chantiers"))?.valeur || "null"); if (Array.isArray(l)) connus = new Set(l.map((x) => String(x?.id || ""))); } catch {}
      if (connus && v.exceptions._chantiers_an.some((id) => !connus.has(id))) return json({ erreur: "Un des chantiers choisis n'existe plus. Rechargez la liste des comptes, puis recommencez." }, 400, origine);
    }
  } catch (e) {
    return json(e instanceof PageAncienne ? { erreur: e.message, code: "page_ancienne", formulaire: FORMULAIRE } : { erreur: e.message }, e instanceof PageAncienne ? 409 : 400, origine);
  }
  // Vérification de la version affichée et écriture dans le même appel au coffre : deux enregistrements simultanés
  // de la même fiche ne peuvent pas passer tous les deux (le second est refusé, rien n'est écrit).
  // compte désactivé : le coffre efface son accès Google dans le même geste ; le jeton, lu juste avant, sert à le retirer aussi chez Google
  const accesGoogle = v.actif ? null : await c.lireAgenda(v.email);
  const ecrit = await c.ecrireCompte(v.email, v.nom, v.profil, v.actif, v.activationSeule ? v.droitsBruts : JSON.stringify(v.exceptions), avant ? avant.modifie ?? null : null);
  if (ecrit === false) return json({ erreur: PERIMEE, code: "fiche_perimee" }, 409, origine);
  // Les alertes « compte à configurer » suivent aussitôt la décision : close dès l'enregistrement, ouverte dès qu'un
  // compte redevient à configurer, sans attendre le prochain calcul. Aucun appel à l'IA. Un échec ici n'annule rien.
  try { await evaluerAlertes(env, c); } catch (e) { console.error("Alertes après enregistrement d'un compte :", e?.message || e); }
  // La réponse confirme ce qui a réellement été écrit : le numéro de formulaire du serveur, la fiche relue dans le coffre
  // (sa version, son état actif) et s'il s'agit d'une décision sur les permissions. La page n'affiche « Compte enregistré »
  // que sur cette confirmation.
  const confirmer = async (decision) => { const google = await retirerGoogle(env, c, session.email, accesGoogle, v.email); const apres = await c.lireCompte(v.email); return json({ ok: true, formulaire: FORMULAIRE, enregistre: { email: v.email, modifie: apres?.modifie ?? null, actif: !!apres?.actif, decision, google }, comptes: await listerComptes(env, c) }, 200, origine); };
  if (v.activationSeule) {
    // changement d'état actif d'un compte jamais décidé : ce n'est pas une décision, ses permissions restent à configurer
    await c.noter(session.email, v.actif ? "Compte réactivé" : "Compte désactivé", `${v.email} · ${PROFILS[v.profil]} · permissions non décidées : le compte reste à configurer`);
    return confirmer(false);
  }
  const quoi = !avant ? "Compte créé" : avant.actif && !v.actif ? "Compte désactivé" : !avant.actif && v.actif ? "Compte réactivé" : "Compte modifié";
  // chantiers d'un conducteur : dits en clair dans le journal, c'est une décision de la direction
  const portee = v.profil !== "conducteur" ? "" : v.exceptions._tous_chantiers === true ? " accès à tous les chantiers" : typeof v.exceptions._tous_chantiers === "boolean" ? ` ${(v.exceptions._chantiers_an || []).length} chantier(s) autorisé(s)` : " chantiers à choisir";
  // droits accordés ou retirés par rapport au profil : dits avec leur nom, la direction doit pouvoir relire sa décision
  const exceptions = (Object.entries(v.exceptions).filter(([k]) => !k.startsWith("_") && DROITS[k]).map(([k, b]) => `${b ? "accordé" : "retiré"} : ${DROITS[k].nom}`).join(" ; ") + (v.exceptions._chantiers ? ` ; ${v.exceptions._chantiers.length} chantier(s) affecté(s)` : "") + (portee ? ` ;${portee}` : "")).replace(/^[ ;]+/, "").trim();
  // Droits détenus avant et retirés : une ligne à part, écrite la première et avec des noms courts, pour qu'elle ne soit
  // jamais coupée par la longueur limite d'une ligne du journal.
  if (v.retires.length) await c.noter(session.email, v.changement ? "Droits détenus avant non repris (changement de profil)" : "Droits détenus avant retirés", `${v.email} · ${v.retires.map(nomCourt).join(", ")}`);
  await c.noter(session.email, quoi, `${v.email} · ${PROFILS[v.profil]}${exceptions ? ` · ${exceptions}` : ""}`);
  return confirmer(true);
}

/*
 * Désactivation d'urgence d'un compte. Fonction indépendante de la page de gestion des comptes : elle marche quelle que
 * soit la version de l'interface, et sa page est servie par le serveur lui-même (GET /urgence).
 *   - réservée au profil direction, vérifié ici ;
 *   - une confirmation tapée en toutes lettres est exigée (« DESACTIVER » suivi de l'adresse) ;
 *   - elle ne fait que désactiver le compte, fermer ses sessions et retirer son accès Google : aucun droit, aucun profil, aucune fiche n'est modifié ;
 *     elle ne réactive jamais, ne marque jamais des permissions comme décidées ;
 *   - le compte du propriétaire ne se désactive pas ici ; un compte de direction ne peut être désactivé que par un
 *     propriétaire ; le dernier compte de direction actif ne se désactive jamais ;
 *   - chaque opération, réussie ou refusée pour une raison de fond, est écrite au journal.
 */
async function urgence(chemin, requete, env, origine, session) {
  // second verrou : le droit « administration » (réservé au profil direction) est déjà exigé à la porte d'entrée
  if (session.compte.profil !== "direction") return json({ erreur: "Réservé à la direction." }, 403, origine);
  const c = coffre(env);
  if (chemin === "/urgence/comptes") {
    // le strict nécessaire pour choisir : adresse, nom, profil des comptes encore actifs ; aucun droit
    // une direction non propriétaire ne voit ici que les comptes opérationnels : elle ne peut désactiver aucune direction
    // s'y ajoutent les comptes déjà désactivés dont un accès Google est resté gardé (désactivés par une version antérieure) :
    // la même action l'efface, sans rouvrir la fiche ni rien décider de ses permissions
    const relies = new Set(await c.adressesReliees());
    return json({ comptes: (await c.listerComptes()).filter((l) => (l.actif || (relies.has(l.email) && !estProprietaire(env, l.email))) && (session.compte.proprietaire || l.profil !== "direction")).map((l) => ({ email: l.email, nom: l.nom || "", profil: PROFILS[l.profil] || l.profil, ...(l.actif ? {} : { inactif: true }) })), mot: MOT_URGENCE }, 200, origine);
  }
  let corps;
  try { corps = await lireCorps(requete); } catch { return json({ erreur: "Corps JSON invalide." }, 400, origine); }
  if (typeof corps?.email !== "string" || corps.email.length > 260) return json({ erreur: "Adresse invalide." }, 400, origine);
  const email = corps.email.trim().toLowerCase();
  if (corps.confirmation !== `${MOT_URGENCE} ${email}`) return json({ erreur: `Confirmation manquante : tapez ${MOT_URGENCE} pour confirmer. Rien n'a été fait.` }, 400, origine);
  if (estProprietaire(env, email)) return json({ erreur: "Ce compte est celui du propriétaire : il ne se désactive pas ici." }, 409, origine);

  // (tant qu'une adresse de propriétaire existe, elle est une direction qui ne se désactive pas : la règle du « dernier
  // compte de direction » est alors une ceinture de sécurité qui ne se déclenche pas)
  // Seul un propriétaire désactive un compte de direction (une direction non propriétaire ne peut pas non plus se
  // désactiver elle-même ici). La vérification du profil et la désactivation sont un seul geste du coffre : un compte
  // devenu direction entre-temps n'est pas désactivé.
  const accesGoogle = await c.lireAgenda(email);
  const resultat = await c.desactiverCompte(email, liste(env.ADRESSES_AUTORISEES).length, !!session.compte.proprietaire);
  if (resultat === "inconnu") return json({ erreur: "Compte introuvable." }, 404, origine);
  if (resultat === "reserve") {
    await c.noter(session.email, "Désactivation d'urgence refusée", `${email} · compte de direction : réservé au propriétaire`);
    return json({ erreur: "Seul le compte propriétaire peut désactiver un compte de direction. Rien n'a été fait.", code: "direction_reservee" }, 403, origine);
  }
  if (resultat === "dernier") { await c.noter(session.email, "Désactivation d'urgence refusée", `${email} · dernier compte de direction actif`); return json({ erreur: "C'est le dernier compte de direction actif : il ne se désactive pas." }, 409, origine); }
  await c.noter(session.email, "Désactivation d'urgence", `${email} · ${resultat === "deja" ? "compte déjà inactif, sessions fermées" : "compte désactivé, sessions fermées"} · aucune permission modifiée`);
  try { await evaluerAlertes(env, c); } catch (e) { console.error("Alertes après désactivation d'urgence :", e?.message || e); }
  const google = await retirerGoogle(env, c, session.email, accesGoogle, email);
  return json({ ok: true, email, etat: resultat === "deja" ? "deja_inactif" : "desactive", google }, 200, origine);
}


/* Routes que la page d'urgence, servie par ce serveur, peut appeler depuis l'adresse du serveur lui-même. */
const ROUTES_URGENCE = ["/config", "/connexion", "/deconnexion", "/sessions/fermer", "/urgence/comptes", "/urgence/desactiver"];
const ROUTES = {
  "/urgence/comptes": "GET",
  "/urgence/desactiver": "POST",
  "/config": "GET",
  "/connexion": "POST",
  "/session": "GET",
  "/deconnexion": "POST",
  "/sessions/fermer": "POST",
  "/assistant": "POST",
  "/agenda/etat": "GET",
  "/agenda/relier": "POST",
  "/agenda/delier": "POST",
  "/agenda/evenements": "GET",
  "/agenda/creer": "POST",
  "/agenda/supprimer": "POST",
  "/agenda/modifier": "POST",
  "/agenda/confirmer": "POST",
  "/agenda/annuler": "POST",
  "/actualites": "GET",
  "/progbat": "GET",
  "/mails": "GET",
  "/voix": "POST",
  "/actualites/sources": ["GET", "POST"],
  "/preferences": ["GET", "POST"],
  "/taches": ["GET", "POST"],
  "/agenda-commun": ["GET", "POST"],
  "/partage": ["GET", "POST"],
  "/photos": ["GET", "POST"],
  "/idees": ["GET", "POST"],
  "/suivi": ["GET", "POST"],
  "/alertes": ["GET", "POST"],
  "/alertes/historique": ["GET"],
  "/suivi/historique": ["GET"],
  "/prorata": ["GET", "POST"],
  "/facturation": ["GET", "POST"],
  "/appels-offres": ["GET", "POST"],
  "/personnel": ["GET", "POST"],
  "/briefing": ["GET", "POST"],
  "/analytique": ["GET", "POST"],
  "/analytique/pdf": ["GET"],
  "/analytique/historique": ["GET"],
  "/comptes": ["GET", "POST"],
  "/journal": "GET",
  "/conso": ["GET", "POST"],
  "/essai": "POST",
  ...ROUTES_RECETTE,
  ...ROUTES_LOT_B,
  "/sauvegarde": "GET",
};

export default {
  async fetch(requete, envRecu, _ctx, simulerRubrique, lectureSeuleEssai = false) {
    const candidatSansIA = lotBActif(envRecu);
    const essai = verrouEssai(envRecu);
    const env = candidatSansIA ? Object.create(essai, {
      ANTHROPIC_API_KEY: { value: undefined },
      GOOGLE_TTS_CLE: { value: undefined },
    }) : essai;
    const chemin = new URL(requete.url).pathname;
    // La page d'urgence est servie par ce serveur : ses propres appels viennent donc de l'adresse du serveur lui-même.
    // Cette origine n'est admise que pour les quelques routes dont cette page a besoin, jamais pour le reste.
    // Un navigateur n'annonce pas d'origine pour une simple lecture vers sa propre adresse : il dit « same-origin »
    // (en-tête Sec-Fetch-Site, qu'une page d'un autre site ne peut pas falsifier). Ce repli ne vaut que pour ces routes.
    const ici = new URL(requete.url).origin;
    // (SIGMA TEST sert lui-même son interface : une lecture venant de sa propre page n'annonce pas d'origine ; hors de
    // SIGMA TEST, ce repli ne vaut que pour les routes de la page d'urgence)
    const origine = requete.headers.get("Origin") || ((estEssai(env) || ROUTES_URGENCE.includes(chemin)) && requete.headers.get("Sec-Fetch-Site") === "same-origin" ? ici : null);
    const autorisee = origine && (liste(env.ORIGINES_AUTORISEES).includes(origine) || (origine === ici && ROUTES_URGENCE.includes(chemin))) ? origine : null;

    // SIGMA TEST : un réglage de base non reconnu arrête tout, avant toute lecture ou écriture (jamais de repli sur la base d'origine)
    try { nomBase(env); } catch (e) {
      if (!(e instanceof BaseEssaiInconnue)) throw e;
      console.error("SIGMA TEST arrêté :", e.message);
      return json({ erreur: "SIGMA TEST est arrêté : le réglage BASE_ESSAI est absent ou n'est pas reconnu. Aucune base n'a été ouverte. " + e.message }, 503, autorisee);
    }

    // SIGMA TEST sert lui-même son interface : la racine mène à la page d'accueil (les pages ne répondent qu'à leur adresse exacte)
    if (estEssai(env) && chemin === "/" && requete.method === "GET") return new Response(null, { status: 302, headers: { Location: "/index.html", "Cache-Control": "no-store" } });
    // la page d'urgence elle-même : une simple lecture, sans session ni donnée ; tout ce qu'elle fait ensuite passe par les routes contrôlées
    if (chemin === "/urgence") return requete.method === "GET" ? pageUrgence() : json({ erreur: "Méthode non autorisée." }, 405, autorisee);
    // les outils de l'essai n'existent pas hors de SIGMA TEST : « Introuvable » avant tout autre contrôle
    if (!Object.hasOwn(ROUTES, chemin) || (chemin.startsWith("/essai") && !estEssai(env)) || (Object.hasOwn(ROUTES_LOT_B, chemin) && !modulesChantier(env))) return json({ erreur: "Introuvable." }, 404, autorisee);
    if (!autorisee) return json({ erreur: "Origine non autorisée." }, 403, null);
    if (requete.method === "OPTIONS") {
      return new Response(null, { status: 204, headers: entetesCors(autorisee) });
    }
    if (![].concat(ROUTES[chemin]).includes(requete.method)) {
      return json({ erreur: "Méthode non autorisée." }, 405, autorisee);
    }

    if (chemin === "/config") {
      return json(
        {
          client_id: env.GOOGLE_CLIENT_ID || null,
          // dans l'essai : ni agenda ni mails réels, quels que soient les secrets présents
          agenda: env.GOOGLE_CLIENT_SECRET && !estEssai(env) ? { perimetre: [PERIMETRE_AGENDA, ...PERIMETRES_MAIL].join(" ") } : null,
          test: estEssai(env),
          lot_b: modulesChantier(env),
        },
        200,
        autorisee,
      );
    }
    if (chemin === "/connexion") return connexion(requete, env, autorisee);

    // tout ce qui suit exige une session valide pour une adresse autorisée
    const session = await sessionValide(requete, env);
    if (!session) return json({ erreur: "Connexion requise." }, 401, autorisee);

    const { compte } = session;
    if (candidatSansIA && ["/assistant", "/briefing", "/voix"].includes(chemin)) {
      return json({ configure: false, erreur: "Fonction IA désactivée pendant la recette A+B." }, 503, autorisee);
    }
    if (Object.hasOwn(ROUTES_LOT_B, chemin)) {
      let corps;
      if (requete.method === "POST") {
        try {
          const limite = chemin === "/rapports-lot-b" ? 12_050_000 : 16_000;
          if (Number(requete.headers.get("Content-Length")) > limite) return json({ message: "Requête trop volumineuse." }, 413, autorisee);
          corps = await lireCorps(requete, limite);
        } catch { return json({ message: "Requête JSON invalide ou trop volumineuse." }, 400, autorisee); }
      } else {
        const p = new URL(requete.url).searchParams;
        corps = { du: p.get("du") ?? undefined, au: p.get("au") ?? undefined };
      }
      const resultat = await coffre(env).lotB(compte, chemin, requete.method, corps);
      return json(resultat.data, resultat.status, autorisee);
    }
    if (chemin === "/session") return json({ email: session.email, profil: compte.profil, nom: compte.nom, droits: compte.droits, chantiers: compte.chantiers, ia: Boolean(env.ANTHROPIC_API_KEY) || (estEssai(env) && !candidatSansIA), preferences: await coffre(env).lirePreferences(session.email) }, 200, autorisee);
    if (chemin === "/preferences") {
      const c = coffre(env);
      if (requete.method === "POST") {
        let corps;
        try {
          corps = await lireCorps(requete);
        } catch {
          return json({ erreur: "Corps JSON invalide." }, 400, autorisee);
        }
        for (const [cle, valeurs] of Object.entries(PREFERENCES)) {
          if (corps?.[cle] === undefined) continue;
          if (!valeurs.includes(corps[cle])) return json({ erreur: "Préférence inconnue." }, 400, autorisee);
          await c.ecrirePreference(session.email, cle, corps[cle]);
        }
      }
      return json({ preferences: await c.lirePreferences(session.email) }, 200, autorisee);
    }
    const exige = DROIT_EXIGE[chemin];
    if (exige && !compte.droits[exige]) return json({ erreur: "Accès non autorisé pour ce profil.", refuse: exige }, 403, autorisee);
    if (chemin === "/sauvegarde") {
      if (!compte.proprietaire) return json({ erreur: "Réservé au propriétaire." }, 403, autorisee);
      const p = new URL(requete.url).searchParams, c = coffre(env);
      const apres = Number(p.get("apres"));
      let m = null;
      try {
        if (!p.has("table")) {
          await c.noter(session.email, "Sauvegarde demandée");
          return json(await c.sauvegardePlan(), 200, autorisee);
        }
        if (Number.isSafeInteger(apres)) m = await c.sauvegardeMorceau(p.get("table"), apres);
      } catch (e) {
        const motif = /Sauvegarde impossible : .*/.exec(String(e?.message))?.[0];
        if (!motif) throw e;
        return json({ erreur: motif }, 409, autorisee); // réessayer n'y changerait rien
      }
      return m ? new Response(m, { headers: { "Content-Type": "application/json; charset=utf-8", "Cache-Control": "no-store", ...entetesCors(autorisee) } }) : json({ erreur: "Demande invalide." }, 400, autorisee);
    }
    if (chemin === "/comptes" || chemin === "/journal") return comptes(chemin, requete, env, autorisee, session);
    if (chemin === "/urgence/comptes" || chemin === "/urgence/desactiver") return urgence(chemin, requete, env, autorisee, session);
    if (chemin === "/deconnexion") {
      await coffre(env).supprimerSession(session.empreinte);
      return json({ ok: true }, 200, autorisee);
    }
    // appareil perdu ou volé : chacun ferme ses propres connexions, sauf celle d'où il le demande. C'est le seul moyen à distance
    // pour un compte propriétaire, qui ne se désactive pas ; l'adresse vient de la session, jamais de la demande
    if (chemin === "/sessions/fermer") {
      const c = coffre(env), fermees = await c.fermerAutresSessions(session.email, session.empreinte);
      if (fermees) await c.noter(session.email, "Autres connexions fermées", `${fermees} connexion(s) du même compte, fermée(s) par la personne elle-même`);
      return json({ ok: true, fermees }, 200, autorisee);
    }
    if (chemin === "/partage") {
      const c = coffre(env);
      let cles;
      try {
        if (requete.method === "POST") {
          let corps;
          try {
            corps = await lireCorps(requete);
          } catch {
            return json({ erreur: "Corps JSON invalide." }, 400, autorisee);
          }
          cles = [String(corps?.cle || "")];
          await ecrirePartage(c, compte, corps);
        } else {
          const demande = new URL(requete.url).searchParams.get("cles");
          cles = demande ? demande.split(",").slice(0, 20) : Object.keys(LISTES);
        }
        return json(await lirePartage(c, compte, cles), 200, autorisee);
      } catch (e) {
        // en cas de conflit, la page reçoit la liste à jour avec le refus
        if (e instanceof PartageRefuse) return json({ erreur: e.message, ...(e.statut === 409 ? await lirePartage(c, compte, cles) : {}) }, e.statut, autorisee);
        console.error("Partage :", e);
        return json({ erreur: "Erreur du serveur." }, 500, autorisee);
      }
    }
    if (chemin.startsWith("/analytique")) {
      const c = coffre(env);
      try {
        const id = new URL(requete.url).searchParams.get("id") || "";
        if (chemin === "/analytique/pdf") return json(await lireOriginal(c, compte, id), 200, autorisee);
        if (chemin === "/analytique/historique") return json(await lireHistorique(c, compte, id), 200, autorisee);
        let reponse = {};
        if (requete.method === "POST") {
          let corps;
          try {
            corps = await lireCorps(requete, 6_000_000); // un PDF de facture, en base64
          } catch {
            return json({ erreur: "Fichier trop lourd ou envoi invalide (4 Mo au plus par facture)." }, 400, autorisee);
          }
          if (candidatSansIA && corps?.action === "importer") {
            return json({ erreur: "La lecture automatique des factures est désactivée pendant la recette A+B." }, 503, autorisee);
          }
          reponse = await agirAnalytique(env, c, compte, corps);
          if (corps?.action === "importer") return json(reponse, 200, autorisee);
          return json({ ...reponse, ...(await lireAnalytique(c, compte)) }, 200, autorisee);
        }
        const avant = Number(new URL(requete.url).searchParams.get("avant"));
        if (Number.isSafeInteger(avant) && avant > 0) return json(await lireFactures(c, compte, avant), 200, autorisee);
        return json({ ...(await lireAnalytique(c, compte)), ...(await lireFactures(c, compte)) }, 200, autorisee);
      } catch (e) {
        if (e instanceof AnalytiqueRefuse || e instanceof PartageRefuse) return json({ erreur: e.message }, e.statut, autorisee);
        console.error("Analytique :", e);
        return json({ erreur: "Erreur du serveur pendant le traitement." }, 500, autorisee);
      }
    }
    if (chemin === "/briefing") {
      const c = coffre(env);
      try {
        if (lectureSeuleEssai) {
          const b = await c.lireBriefing(compte.email, aujourdhuiParis());
          const briefing = b ? {
            jour: b.jour, texte: b.texte, lu: !!b.lu, cree: b.cree, redige_par: b.auteur,
            indisponibles: JSON.parse(b.indisponibles || "[]"), depuis: JSON.parse(b.depuis || "[]"),
          } : null;
          return json({ briefing }, 200, autorisee);
        }
        const ville = (new URL(requete.url).searchParams.get("ville") || "").slice(0, 60);
        if (requete.method === "POST") {
          let corps;
          try {
            corps = await lireCorps(requete);
          } catch {
            return json({ erreur: "Corps JSON invalide." }, 400, autorisee);
          }
          if (corps?.action === "lu") await c.marquerBriefingLu(compte.email, (await briefingDuJour(env, c, compte, { ville })).jour);
          else if (corps?.action === "refaire") return json({ briefing: await briefingDuJour(env, c, compte, { ville: String(corps.ville || "").slice(0, 60), refaire: true }) }, 200, autorisee);
          else return json({ erreur: "Action inconnue." }, 400, autorisee);
        }
        return json({ briefing: await briefingDuJour(env, c, compte, { ville }) }, 200, autorisee);
      } catch (e) {
        if (e instanceof ProactifRefuse) return json({ erreur: e.message }, e.statut, autorisee);
        console.error("Briefing :", e);
        return json({ erreur: "Briefing indisponible pour le moment." }, 500, autorisee);
      }
    }
    // SIGMA TEST seulement : aucune liaison Google réelle, et chargement de données fictives
    if (estEssai(env) && chemin === "/agenda/relier") return json({ erreur: "Désactivé dans SIGMA TEST : aucun agenda ni mail réel." }, 403, autorisee);
    if (ROUTES_RECETTE[chemin]) {
      try {
        const [corps, statut] = await routeRecette(env, coffre(env), chemin);
        return json(corps, statut, autorisee);
      } catch (e) {
        console.error("Recette :", e);
        return json({ erreur: "Lecture impossible." }, 500, autorisee);
      }
    }
    if (chemin === "/essai") {
      if (!estEssai(env)) return json({ erreur: "Introuvable." }, 404, autorisee);
      // Le chargeur n'écrit que dans la base que la page a nommée en toutes lettres, et seulement si c'est bien la base
      // en service : jamais « la base du moment » sans la nommer. Demande sans nom, ou autre nom : refus, rien n'est écrit.
      let voulue;
      try { voulue = (await lireCorps(requete))?.base; } catch { voulue = undefined; }
      if (typeof voulue !== "string" || voulue !== nomBase(env)) return json({ erreur: "Chargement refusé : la base à remplir doit être nommée, et ce doit être la base en service. Lisez l'état de la base, puis recommencez. Rien n'a été écrit." }, 409, autorisee);
      try {
        // la réponse nomme la base qui vient d'être remplie : la page l'affiche, on sait toujours où les données fictives sont allées
        return json({ ...(await remplirEssai(env, coffre(env), compte)), base: nomBase(env) }, 200, autorisee);
      } catch (e) {
        console.error("Essai :", e);
        return json({ erreur: "Chargement impossible." }, 500, autorisee);
      }
    }
    if (chemin === "/conso") {
      const c = coffre(env);
      try {
        if (requete.method === "POST") {
          const corps = await lireCorps(requete);
          if (candidatSansIA && corps?.programme) {
            return json({ erreur: "Le programme automatique est désactivé pendant la recette A+B." }, 409, autorisee);
          }
          await reglerSeuil(c, corps);
          if (corps?.programme) await c.noter(session.email, "Traitement programmé réglé", typeof corps.programme.actif === "boolean" ? (corps.programme.actif ? "activé" : "désactivé") : "horaires des briefings");
        }
        const bilan = await lireConsommation(env, c, true);
        if (candidatSansIA) bilan.reglages_programme.actif = false;
        return json(bilan, 200, autorisee);
      } catch (e) {
        console.error("Consommation :", e);
        return json({ erreur: "Consommation indisponible pour le moment." }, 500, autorisee);
      }
    }
    if (chemin === "/alertes" || chemin === "/alertes/historique") {
      const c = coffre(env);
      try {
        if (chemin === "/alertes/historique") return json(await lireHistoriqueAlerte(c, compte, new URL(requete.url).searchParams.get("cle")), 200, autorisee);
        if (requete.method === "POST") {
          let corps;
          try {
            corps = await lireCorps(requete);
          } catch {
            return json({ erreur: "Corps JSON invalide." }, 400, autorisee);
          }
          await agirAlerte(env, c, compte, corps);
        }
        return json(await lireAlertes(env, c, compte, Date.now(), !lectureSeuleEssai), 200, autorisee);
      } catch (e) {
        if (e instanceof AlerteRefusee) return json({ erreur: e.message }, e.statut, autorisee);
        console.error("Alertes :", e?.message || e);
        return json({ erreur: "Alertes indisponibles." }, 500, autorisee);
      }
    }
    if (chemin === "/suivi" || chemin === "/suivi/historique") {
      const c = coffre(env);
      try {
        if (chemin === "/suivi/historique") return json(await lireHistoriqueSuivi(c, compte, new URL(requete.url).searchParams.get("id")), 200, autorisee);
        let fait = {};
        if (requete.method === "POST") {
          let corps;
          try {
            corps = await lireCorps(requete);
          } catch {
            return json({ erreur: "Corps JSON invalide." }, 400, autorisee);
          }
          fait = await agirSuivi(c, compte, corps);
        }
        return json({ ...fait, ...(await lireSuivi(c, compte)) }, 200, autorisee);
      } catch (e) {
        if (e instanceof SuiviRefuse) return json({ erreur: e.message, code: e.code }, e.statut, autorisee);
        console.error("Suivi administratif :", e?.message || e);
        return json({ erreur: "Suivi administratif indisponible." }, 500, autorisee);
      }
    }
    if (chemin === "/facturation") {
      const c = coffre(env);
      try {
        let fait = {};
        if (requete.method === "POST") {
          let corps;
          try {
            corps = await lireCorps(requete);
          } catch {
            return json({ erreur: "Corps JSON invalide." }, 400, autorisee);
          }
          fait = await agirFacturation(env, c, compte, corps);
        }
        let lu;
        try {
          lu = await lireFacturation(env, c, compte, { forcer: requete.method === "GET" && new URL(requete.url).searchParams.get("forcer") === "1" });
        } catch (e) {
          if (requete.method !== "POST") throw e;
          lu = { relecture: false }; // le geste est enregistré : une relecture manquée ne doit pas le faire passer pour un échec
        }
        return json({ ...fait, ...lu }, 200, autorisee);
      } catch (e) {
        if (e instanceof FacturationRefuse) return json({ erreur: e.message, code: e.code }, e.statut, autorisee);
        console.error("Facturation :", e?.message || e);
        return json({ erreur: "Facturation indisponible." }, 500, autorisee);
      }
    }
    if (chemin === "/prorata") {
      const c = coffre(env);
      try {
        let fait = {}, chantier = new URL(requete.url).searchParams.get("chantier");
        if (requete.method === "POST") {
          let corps;
          try {
            corps = await lireCorps(requete);
          } catch {
            return json({ erreur: "Corps JSON invalide." }, 400, autorisee);
          }
          fait = await agirProrata(c, compte, corps);
          chantier = corps.chantier;
        }
        return json({ ...fait, ...(await lireProrata(c, compte, chantier)) }, 200, autorisee);
      } catch (e) {
        if (e instanceof ProrataRefuse) return json({ erreur: e.message, code: e.code }, e.statut, autorisee);
        console.error("Compte prorata :", e?.message || e);
        return json({ erreur: "Compte prorata indisponible." }, 500, autorisee);
      }
    }
    if (chemin === "/appels-offres") {
      const c = coffre(env);
      try {
        let fait = {};
        if (requete.method === "POST") {
          let corps;
          try {
            corps = await lireCorps(requete);
          } catch {
            return json({ erreur: "Corps JSON invalide." }, 400, autorisee);
          }
          fait = await agirOffre(c, compte, corps);
        }
        return json({ ...fait, ...(await lireOffres(c, compte)) }, 200, autorisee);
      } catch (e) {
        if (e instanceof OffreRefusee) return json({ erreur: e.message, code: e.code }, e.statut, autorisee);
        console.error("Appels d'offres :", e?.message || e);
        return json({ erreur: "Appels d'offres indisponibles." }, 500, autorisee);
      }
    }
    if (chemin === "/personnel") {
      const c = coffre(env);
      try {
        let fait = {};
        if (requete.method === "POST") {
          let corps;
          try {
            corps = await lireCorps(requete);
          } catch {
            return json({ erreur: "Corps JSON invalide." }, 400, autorisee);
          }
          fait = await agirPersonnel(c, compte, corps);
        }
        return json({ ...fait, ...(await lirePersonnel(c, compte)) }, 200, autorisee);
      } catch (e) {
        if (e instanceof PersonnelRefuse) return json({ erreur: e.message, code: e.code }, e.statut, autorisee);
        console.error("Personnel :", e?.message || e);
        return json({ erreur: "Personnel indisponible." }, 500, autorisee);
      }
    }
    if (chemin === "/idees") {
      const c = coffre(env);
      let fait;
      try {
        if (requete.method === "POST") {
          let corps;
          try {
            corps = await lireCorps(requete);
          } catch {
            return json({ erreur: "Corps JSON invalide." }, 400, autorisee);
          }
          fait = await agirIdee(c, compte, corps);
        }
        return json({ ...fait, ...(await listerIdees(c, compte)) }, 200, autorisee);
      } catch (e) {
        if (e instanceof IdeeRefusee) return json({ erreur: e.message, code: e.code }, e.statut, autorisee);
        console.error("Idées :", e);
        return json({ erreur: "Erreur du serveur." }, 500, autorisee);
      }
    }
    if (chemin === "/photos") {
      const c = coffre(env);
      try {
        if (requete.method === "POST") {
          let corps;
          try {
            corps = await lireCorps(requete, 200 * 1024); // une vignette réduite par la page
          } catch {
            return json({ erreur: "Image trop lourde ou envoi invalide." }, 400, autorisee);
          }
          return json(await ecrirePhoto(c, compte, corps), 200, autorisee);
        }
        const ids = (new URL(requete.url).searchParams.get("ids") || "").split(",");
        return json(await lirePhotos(c, compte, ids), 200, autorisee);
      } catch (e) {
        if (e instanceof PartageRefuse) return json({ erreur: e.message }, e.statut, autorisee);
        console.error("Photos :", e);
        return json({ erreur: "Erreur du serveur." }, 500, autorisee);
      }
    }
    if (chemin === "/taches") {
      const c = coffre(env);
      let fait;
      try {
        if (requete.method === "POST") {
          let corps;
          try {
            corps = await lireCorps(requete);
          } catch {
            return json({ erreur: "Corps JSON invalide." }, 400, autorisee);
          }
          fait = await agirTache(env, c, compte, corps);
        }
        // chaque réponse renvoie la liste à jour, telle que cette personne a le droit de la voir
        return json({ ...fait, ...(await lireTaches(env, c, compte)) }, 200, autorisee);
      } catch (e) {
        if (e instanceof TacheRefusee) return json({ erreur: e.message, code: e.code }, e.statut, autorisee);
        console.error("Tâches :", e);
        return json({ erreur: "Erreur du serveur." }, 500, autorisee);
      }
    }
    if (chemin === "/agenda-commun") {
      // lot A : agenda commun aux quatre postes, propre à SIGMA (les droits sont dans agenda-commun.js)
      const c = coffre(env);
      try {
        let resultat = {};
        const p = new URL(requete.url).searchParams;
        verifierPeriode(p.get("du"), p.get("au")); // avant d'écrire : un refus ne doit rien laisser derrière lui
        if (requete.method === "POST") {
          let corps;
          try {
            corps = await lireCorps(requete);
          } catch {
            return json({ erreur: "Corps JSON invalide." }, 400, autorisee);
          }
          resultat = await agirAgendaCommun(env, c, compte, corps);
        }
        return json({ ...(await lireAgendaCommun(env, c, compte, p.get("du"), p.get("au"), String(p.get("dispo") || "").toLowerCase())), ...resultat }, 200, autorisee);
      } catch (e) {
        if (e instanceof AgendaRefuse) return json({ erreur: e.message, code: e.code }, e.statut, autorisee);
        console.error("Agenda commun :", e);
        return json({ erreur: "Erreur du serveur." }, 500, autorisee);
      }
    }
    if (chemin.startsWith("/agenda/")) return agenda(chemin, requete, env, autorisee, session);
    if (chemin.startsWith("/actualites")) return actualites(chemin, requete, env, autorisee, simulerRubrique);
    if (chemin === "/mails") {
      const c = coffre(env);
      try {
        const etat = await etatAgenda(c, session.email);
        if (!etat.mail) return json({ autorise: false }, 200, autorisee);
        return json({ autorise: true, ...(await boiteReception(env, c, session.email, 6)) }, 200, autorisee);
      } catch (e) {
        if (e instanceof AgendaNonRelie) return json({ autorise: false }, 200, autorisee);
        return json({ erreur: String(e?.message || e).slice(0, 300) }, 502, autorisee);
      }
    }
    if (chemin === "/voix") {
      let corps;
      try {
        corps = await lireCorps(requete);
      } catch {
        return json({ erreur: "Corps JSON invalide." }, 400, autorisee);
      }
      if (typeof corps?.texte !== "string" || !corps.texte.trim()) return json({ erreur: "Texte vide." }, 400, autorisee);
      if (corps.texte.length > LONGUEUR_MAX_VOIX * 2) return json({ erreur: "Texte trop long." }, 413, autorisee);
      try {
        // au-delà du plafond, la page lit le texte avec la voix du navigateur
        const refus = env.GOOGLE_TTS_CLE ? await exigerQuota(env, coffre(env), session.email, "voix") : "";
        if (refus) return json({ erreur: refus }, 429, autorisee);
        const son = await synthetiser(env, corps);
        // suivi de consommation : caractères envoyés à la synthèse vocale
        await coffre(env).noterConso(aujourdhuiParis(), "voix", 1, Math.min(corps.texte.length, LONGUEUR_MAX_VOIX), 0).catch(() => {});
        return json({ configure: true, ...son }, 200, autorisee);
      } catch (e) {
        if (e instanceof VoixNonConfiguree) return json({ configure: false, erreur: e.message }, 200, autorisee);
        return json({ erreur: String(e?.message || e).slice(0, 400) }, 502, autorisee);
      }
    }
    if (chemin === "/progbat") {
      const q = new URL(requete.url).searchParams;
      try {
        return json({ configure: true, ...(await resumeProgbat(env, { annee: q.get("annee"), forcer: q.get("forcer") === "1" })) }, 200, autorisee);
      } catch (e) {
        if (e instanceof ProgbatNonConfigure) return json({ configure: false, erreur: e.message }, 200, autorisee);
        return json({ erreur: String(e?.message || e).slice(0, 300) }, 502, autorisee);
      }
    }
    return assistant(requete, env, autorisee, session);
  },

  /* Les briefings automatiques sont supprimés (décision 138) : le déclencheur encore réglé dans Cloudflare ne lance plus rien, ni lecture ni appel à l'IA. */
  async scheduled(evenement, envRecu) {
    if (lotBActif(envRecu)) return;
    const env = verrouEssai(envRecu);
    // réglage de base non reconnu : le passage échoue ici, visiblement, sans ouvrir de base ni appeler l'IA
    try { coffre(env); } catch (e) {
      if (e instanceof BaseEssaiInconnue) console.error("Programmé : SIGMA TEST est arrêté, aucun traitement lancé.", e.message);
      throw e;
    }
  },
};
