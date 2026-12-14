import "./essai/garde.js";

import worker, { Coffre as CoffreCommun } from "./index.js";
import { rubriqueSimulee } from "./essai/simulations.js";
import { configurationAutorisee, protegerReponse, recevoirRapportCsp, serviceArrete } from "./essai/protection.js";
import { environnementLecture, INVENTAIRE_L2, refuserRequeteL2 } from "./essai/politique-l2.js";

export class Coffre extends CoffreCommun {
  lireSession(empreinte) {
    // Une lecture de session ne purge rien ; la connexion purge les sessions expirées.
    return this.sql.exec("SELECT email FROM sessions WHERE empreinte = ? AND expire > ?", empreinte, Date.now()).toArray()[0]?.email ?? null;
  }
}
export default {
  async fetch(requete, env, ctx) {
    const url = new URL(requete.url);
    if (!configurationAutorisee(env, url)) return serviceArrete();
    const chemin = url.pathname;
    if (chemin === "/essai/csp") {
      return requete.method === "POST" ? recevoirRapportCsp() : new Response(null, { status: 405 });
    }
    if (chemin === "/" && requete.method === "GET") return worker.fetch(requete, env, ctx, rubriqueSimulee, true);
    const regle = INVENTAIRE_L2[`${requete.method} ${chemin}`];
    if (requete.method === "OPTIONS" && Object.keys(INVENTAIRE_L2).some((cle) => cle.endsWith(` ${chemin}`))) {
      return worker.fetch(requete, environnementLecture(env, "lecture"), ctx, rubriqueSimulee, true);
    }
    if (regle) return regle === "refus" ? refuserRequeteL2(requete, env, 403)
      : worker.fetch(requete, environnementLecture(env, regle), ctx, rubriqueSimulee, true);
    if (requete.method === "GET" || requete.method === "HEAD") {
      const fichier = await env.ASSETS.fetch(requete);
      if (fichier.status !== 404) return protegerReponse(fichier, chemin);
    }
    return refuserRequeteL2(requete, env, 404);
  },
  scheduled(evenement, env, ctx) {
    if (!configurationAutorisee(env)) {
      console.warn(JSON.stringify({ evenement: "programme-essai", decision: "configuration-refusee" }));
      return;
    }
    console.info(JSON.stringify({ evenement: "programme-essai", decision: "arrete-l2" }));
  },
};
