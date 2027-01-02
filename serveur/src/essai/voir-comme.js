import { compteDe, listerComptes } from "../comptes.js";
import { empreinte } from "../essai-recette.js";
import { lireAlertes } from "../alertes.js";
import { lireAnalytique, lireFactures } from "../analytique.js";
import { lirePartage, LISTES } from "../partage.js";
import { lireSuivi } from "../suivi.js";
import { lireTaches } from "../taches.js";
import { coffreL5 } from "./routes-l5.js";
import { environnementLecture } from "./politique-l2.js";

export const ROUTE_VOIR_COMME = "/essai/voir-comme";

const lectures = new Map([
  ["taches", (env, base, compte) => lireTaches(env, base, compte)],
  ["partage", (_env, base, compte) => lirePartage(base, compte, Object.keys(LISTES))],
  ["analytique", async (_env, base, compte) => ({ ...(await lireAnalytique(base, compte)), ...(await lireFactures(base, compte)) })],
  ["suivi", (_env, base, compte) => compte.droits.suivi_admin ? lireSuivi(base, compte) : null],
  ["alertes", (env, base, compte) => lireAlertes(env, base, compte, Date.now(), false)],
]);

const cibleFictive = (email) => /^[a-z0-9._+-]+@example\.com$/.test(email);

const json = (contenu, status = 200) =>
  Response.json(contenu, { status, headers: { "Cache-Control": "no-store" } });

export async function voirComme(requete, env) {
  if (requete.method !== "GET") return json({ erreur: "Lecture seule." }, 405);
  const origine = requete.headers.get("Origin");
  if (origine && origine !== env.ORIGINES_AUTORISEES) return json({ erreur: "Origine refusée." }, 403);
  const jeton = /^Bearer\s+([A-Za-z0-9_-]{20,100})$/.exec(requete.headers.get("Authorization") ?? "")?.[1];
  if (!jeton) return json({ erreur: "Session requise." }, 401);

  const lecture = environnementLecture(env, "lecture");
  const base = coffreL5(lecture);
  const email = await base.lireSession(await empreinte(jeton));
  const proprietaire = email ? await compteDe(lecture, base, email) : null;
  if (!proprietaire) return json({ erreur: "Session requise." }, 401);
  if (!proprietaire.proprietaire || proprietaire.profil !== "direction") {
    return json({ erreur: "Direction propriétaire requise." }, 403);
  }

  const params = new URL(requete.url).searchParams;
  const cible = params.get("cible")?.trim().toLowerCase();
  const vue = params.get("vue");
  if (vue === "profils") {
    const comptes = (await listerComptes(lecture, base))
      .filter((c) => c.actif && !c.proprietaire && c.profil !== "direction" && cibleFictive(c.email))
      .map(({ email, nom, profil }) => ({ email, nom, profil }));
    return json({ comptes });
  }
  if (!lectures.has(vue) || !cibleFictive(cible ?? "")) {
    return json({ erreur: "Vue ou compte fictif invalide." }, 400);
  }
  const compte = await compteDe(lecture, base, cible);
  if (!compte || compte.profil === "direction" || compte.proprietaire) {
    return json({ erreur: "Compte fictif indisponible." }, 403);
  }
  try {
    const resultat = await lectures.get(vue)(lecture, base, compte);
    if (resultat === null) return json({ erreur: "Accès non autorisé pour ce profil." }, 403);
    return json(resultat);
  } catch (e) {
    if (e.statut === 403) return json({ erreur: "Accès non autorisé pour ce profil." }, 403);
    throw e;
  } finally {
    console.info(JSON.stringify({ evenement: "voir-comme", qui: proprietaire.email, cible, route: vue }));
  }
}
