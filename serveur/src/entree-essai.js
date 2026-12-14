import "./essai/garde.js";

import worker, { Coffre } from "./index.js";
import { rubriqueSimulee } from "./essai/simulations.js";

export { Coffre };
export default {
  ...worker,
  fetch(requete, env, ctx) {
    if (requete.method === "POST" && new URL(requete.url).pathname === "/essai/csp") {
      console.info(JSON.stringify({ evenement: "rapport-csp" }));
      return new Response(null, { status: 204 });
    }
    return worker.fetch(requete, env, ctx, rubriqueSimulee);
  },
};
