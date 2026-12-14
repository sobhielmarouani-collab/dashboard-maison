import "./essai/garde.js";

import worker, { Coffre } from "./index.js";
import { rubriqueSimulee } from "./essai/simulations.js";
import { configurationAutorisee, protegerReponse, recevoirRapportCsp, serviceArrete } from "./essai/protection.js";

export { Coffre };
export default {
  async fetch(requete, env, ctx) {
    const url = new URL(requete.url);
    if (!configurationAutorisee(env, url)) return serviceArrete();
    const chemin = url.pathname;
    if (chemin === "/essai/csp") {
      return requete.method === "POST" ? recevoirRapportCsp() : new Response(null, { status: 405 });
    }
    if (chemin !== "/" && (requete.method === "GET" || requete.method === "HEAD")) {
      const fichier = await env.ASSETS.fetch(requete);
      if (fichier.status !== 404) return protegerReponse(fichier, chemin);
    }
    return worker.fetch(requete, env, ctx, rubriqueSimulee);
  },
  scheduled(evenement, env, ctx) {
    if (!configurationAutorisee(env)) {
      console.warn(JSON.stringify({ evenement: "programme-essai", decision: "configuration-refusee" }));
      return;
    }
    return worker.scheduled(evenement, env, ctx);
  },
};
