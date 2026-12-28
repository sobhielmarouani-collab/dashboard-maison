import { estProprietaire } from "../comptes.js";
import { empreinte } from "../essai-recette.js";
import { lotBActif } from "../lot-b/stockage.js";
import { chantiersPointageFictifs } from "../lot-b/pointages.js";

export const ROUTE_COMPTES_P3 = "/essai/p3/comptes";

const profils = [
  { profil: "conducteur", nom: "[ESSAI] Conducteur", droits: '{"_tous_chantiers":false}' },
  { profil: "secretaire", nom: "[ESSAI] Secrétaire", droits: "{}" },
  { profil: "chef", nom: "[ESSAI] Chef de chantier", droits: "{}" },
];

// Base des lots A et B : deux chantiers fictifs, dont seul le premier est confié au Conducteur et au Chef.
const chantiersAB = JSON.stringify(chantiersPointageFictifs.map(({ id, nom }) =>
  ({ id, nom, lieu: "[ESSAI] Commune fictive", avancement: 0, statut: "en_cours", dossier: "", photo: 0 })));
// l'avancement change avec les relevés du lot C : il ne compte pas pour reconnaître ces deux chantiers
const memesChantiers = (valeur) => JSON.stringify(JSON.parse(valeur ?? "[]").map((c) => ({ ...c, avancement: 0 }))) === chantiersAB;
const droitsAB = {
  // la Secrétaire tient le compte prorata et relance les clients : les seuls droits ajoutés à son profil d'origine
  secretaire: JSON.stringify({ prorata: true, montants: true, _revu: true }),
  conducteur: JSON.stringify({ _tous_chantiers: false, _chantiers_an: [chantiersPointageFictifs[0].id] }),
  chef: JSON.stringify({ _chantiers: [chantiersPointageFictifs[0].id] }),
};

// fiches de la Secrétaire écrites par les versions d'avant, à compléter
const secretaireAvant = ["{}", JSON.stringify({ prorata: true, _revu: true })];

export function configurationP3(env) {
  return env.MODE_TEST === "1" && (env.BASE_ESSAI === "recette-validation" || lotBActif(env)) &&
    typeof env.P3_COMPTES === "string" && env.P3_COMPTES.length <= 1024 &&
    typeof env.P3_COMPTES_SHA256 === "string" && /^[a-f0-9]{64}$/.test(env.P3_COMPTES_SHA256);
}

async function comptesApprouves(env) {
  let liste;
  try { liste = JSON.parse(env.P3_COMPTES); } catch { return null; }
  if (!liste || typeof liste !== "object" || Array.isArray(liste) || Object.keys(liste).length !== profils.length) return null;

  const comptes = profils.map(({ profil, nom, droits }) => ({
    profil, nom, droits: lotBActif(env) && droitsAB[profil] || droits, email: liste[profil],
  }));
  if (comptes.some(({ email }) => typeof email !== "string" || email.length > 254 ||
    !/^[a-z0-9][a-z0-9._+-]*@[a-z0-9]+(?:[.-][a-z0-9]+)*\.[a-z]{2,}$/.test(email) || estProprietaire(env, email))) return null;
  if (new Set(comptes.map(({ email }) => email)).size !== profils.length) return null;

  const canonique = JSON.stringify(comptes.map(({ profil, email }) => [profil, email]));
  return await empreinte(canonique) === env.P3_COMPTES_SHA256 ? comptes : null;
}

export async function inscrireComptesP3(coffre, env, session) {
  if (!configurationP3(env) || !coffre.ctx.id.equals(env.COFFRE.idFromName(env.BASE_ESSAI))) return 404;
  const comptes = await comptesApprouves(env);
  return coffre.ctx.storage.transactionSync(() => {
    const email = coffre.lireSession(session);
    if (!email) return 401;
    if (!estProprietaire(env, email)) return 403;
    if (!comptes) return 409;

    const existants = comptes.map((compte) => coffre.lireCompte(compte.email));
    const chantiers = lotBActif(env) ? coffre.lirePartage("chantiers") : null;
    if (existants.some(Boolean) || chantiers) {
      // Secrétaire inscrite avant le compte prorata ou la facturation : sa fiche, restée intacte, reçoit les droits manquants
      const aCompleter = (compte, existant) => lotBActif(env) && compte.profil === "secretaire" && secretaireAvant.includes(existant?.droits);
      const dejaInscrits = comptes.every(({ profil, nom, droits }, index) => {
        const existant = existants[index];
        return existant?.profil === profil && existant.nom === nom && existant.actif === 1 &&
          (existant.droits === droits || aCompleter(comptes[index], existant));
      });
      if (!dejaInscrits || (lotBActif(env) && !memesChantiers(chantiers?.valeur))) return 409;
      const incomplets = comptes.filter((compte, index) => aCompleter(compte, existants[index]));
      incomplets.forEach((compte) => {
        coffre.ecrireCompte(compte.email, compte.nom, compte.profil, true, compte.droits);
        coffre.noter(email, "Droit accordé", `${compte.nom} : compte prorata et montants des factures`);
      });
      return incomplets.length ? COMPLETE : 200;
    }
    for (const { email: cible, nom, profil, droits } of comptes) {
      coffre.ecrireCompte(cible, nom, profil, true, droits);
    }
    if (lotBActif(env)) coffre.ecrirePartage("chantiers", chantiersAB, email);
    return 201;
  });
}

const COMPLETE = "complete"; // déjà inscrits, mais une fiche vient de recevoir les droits qui lui manquaient

const messages = {
  400: "La demande ne doit contenir ni paramètres ni corps.",
  401: "Session requise.",
  403: "Origine ou Direction propriétaire refusée.",
  404: "Introuvable.",
  405: "Méthode refusée.",
  409: "Liste approuvée invalide ou comptes existants incompatibles.",
};

function reponse(resultat) {
  if (resultat === COMPLETE) return Response.json({ inscrits: 3, ajoutes: 0, completes: 1 }, { headers: { "Cache-Control": "no-store" } });
  const statut = resultat;
  const contenu = statut < 300 ? { inscrits: 3, ajoutes: statut === 201 ? 3 : 0 } : { erreur: messages[statut] };
  const headers = { "Cache-Control": "no-store" };
  if (statut === 405) headers.Allow = "POST";
  return Response.json(contenu, { status: statut, headers });
}

export async function routeComptesP3(requete, env) {
  if (!configurationP3(env)) return reponse(404);
  if (requete.method !== "POST") return reponse(405);
  if (requete.headers.get("Origin") !== env.ORIGINES_AUTORISEES) return reponse(403);
  const jeton = /^Bearer ([A-Za-z0-9_-]{20,100})$/.exec(requete.headers.get("Authorization") ?? "")?.[1];
  if (!jeton) return reponse(401);
  if (new URL(requete.url).search || Number(requete.headers.get("Content-Length")) > 0) return reponse(400);
  if (requete.body) {
    const lecteur = requete.body.getReader();
    const { done } = await lecteur.read();
    if (!done) {
      await lecteur.cancel();
      return reponse(400);
    }
  }

  const coffre = env.COFFRE.get(env.COFFRE.idFromName(env.BASE_ESSAI));
  const statut = await coffre.inscrireComptesP3(await empreinte(jeton));
  console.info(JSON.stringify({ evenement: "inscription-comptes-p3", statut, ajoutes: statut === 201 ? 3 : 0 }));
  return reponse(statut);
}
