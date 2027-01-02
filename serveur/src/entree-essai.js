import "./essai/garde.js";
export { remettreReservationL5 } from "./essai/garde.js";
import { ReservationsL5 } from "./essai/coffre-l5.js";
import { ROUTE_VOIR_COMME, voirComme } from "./essai/voir-comme.js";
import { coffreL5, ecransL5Actifs, estRouteL5, routeL5 } from "./essai/routes-l5.js";

import worker, { Coffre as CoffreCommun } from "./index.js";
import { aujourdhuiParis } from "./agenda.js";
import { rubriqueSimulee } from "./essai/simulations.js";
import { configurationAutorisee, protegerReponse, recevoirRapportCsp, serviceArrete } from "./essai/protection.js";
import { ecritureOuverte, environnementLecture, INVENTAIRE_L2, refuserRequeteL2 } from "./essai/politique-l2.js";
import { configurationP3, inscrireComptesP3, ROUTE_COMPTES_P3, routeComptesP3 } from "./essai/comptes-p3.js";

export class Coffre extends CoffreCommun {
  inscrireComptesP3(session) {
    return inscrireComptesP3(this, this.env, session);
  }
  essaiLire(complet, nom) {
    return super.essaiLire(complet, nom, ["l5_seances", "l5_attentes", "l5_morceaux"]);
  }
  purgerL5() {
    new ReservationsL5(this.ctx.storage).purger();
  }
  operationL5(operation, contexte, parametres) {
    const reservations = new ReservationsL5(this.ctx.storage);
    switch (operation) {
      case "ouvrir": return reservations.ouvrir(contexte, parametres.echeance, parametres.plafond);
      case "preparer": return reservations.preparer(contexte);
      case "consulter": return reservations.consulter(contexte);
      case "confirmer": return reservations.confirmer(contexte, parametres.empreinteCourte);
      case "fermer": return reservations.fermer(contexte);
      default: return null;
    }
  }
  reserverL5(contexte, jeton) {
    return new ReservationsL5(this.ctx.storage).reserver(contexte, jeton);
  }
  relireL5(contexte) {
    return new ReservationsL5(this.ctx.storage).relire(contexte);
  }
  lireSession(empreinte) {
    // Une lecture de session ne purge rien ; la connexion purge les sessions expirées.
    return this.sql.exec("SELECT email FROM sessions WHERE empreinte = ? AND expire > ?", empreinte, Date.now()).toArray()[0]?.email ?? null;
  }
  compterDemande(email, limite) {
    return this.ctx.storage.transactionSync(() => {
      const quota = super.compterDemande(email, limite);
      if (quota.accepte) super.noterConso(aujourdhuiParis(), "simule", 1, 0, 0);
      return quota;
    });
  }
}

const TAILLE_MAX_ASSISTANT = 64 * 1024;

// Suivi : l'action demandée est lue ici pour borner les écritures ; le corps est transmis tel quel au routeur commun.
async function demandeSuivi(requete, env, ctx) {
  const brut = await lireCorpsAssistant(requete.body);
  if (brut === null) return refuserRequeteL2(requete, env, 413, "Corps de la demande trop volumineux.");
  let action;
  try { action = String(JSON.parse(brut)?.action || ""); } catch { action = ""; }
  const entetes = new Headers(requete.headers);
  entetes.delete("content-length");
  return worker.fetch(new Request(requete.url, { method: "POST", headers: entetes, body: brut }),
    environnementLecture(env, "POST /suivi", action), ctx, rubriqueSimulee, true);
}

async function lireCorpsAssistant(corps) {
  if (!corps) return "";
  const lecteur = corps.getReader();
  const octets = new Uint8Array(TAILLE_MAX_ASSISTANT);
  let taille = 0;
  try {
    while (true) {
      const { done, value } = await lecteur.read();
      if (done) return new TextDecoder().decode(octets.subarray(0, taille));
      if (taille + value.byteLength > TAILLE_MAX_ASSISTANT) {
        void lecteur.cancel().catch(() => {});
        return null;
      }
      octets.set(value, taille);
      taille += value.byteLength;
    }
  } finally {
    lecteur.releaseLock();
  }
}

// L4 : seule la phrase est transmise à l'assistant. L'état, l'historique et tout autre champ
// envoyés par la page sont ignorés ; le contexte vient uniquement de la base de recette.
async function demandeAssistant(requete, env) {
  const brut = await lireCorpsAssistant(requete.body);
  if (brut === null) return { reponse: refuserRequeteL2(requete, env, 413, "Corps de la demande trop volumineux.") };
  let corps;
  try { corps = JSON.parse(brut); } catch { corps = null; }
  const entetes = new Headers(requete.headers);
  entetes.delete("content-length");
  const phrase = typeof corps?.phrase === "string" ? corps.phrase : "";
  return { requete: new Request(requete.url, { method: "POST", headers: entetes, body: JSON.stringify({ phrase }) }) };
}
export default {
  async fetch(requete, env, ctx) {
    const url = new URL(requete.url);
    if (!configurationAutorisee(env, url)) return serviceArrete();
    const chemin = url.pathname;
    const geste = `${requete.method} ${chemin}`;
    const regle = INVENTAIRE_L2[geste];
    if (regle === "inscription-p3") return routeComptesP3(requete, env);
    if (chemin === ROUTE_COMPTES_P3) {
      if (!configurationP3(env)) return refuserRequeteL2(requete, env, 404);
      return new Response(null, { status: 405, headers: { Allow: "POST", "Cache-Control": "no-store" } });
    }
    if (chemin === ROUTE_VOIR_COMME) return voirComme(requete, env);
    if (ecransL5Actifs(env)) await coffreL5(env).purgerL5();
    if (chemin === "/seance-l5.html" && !ecransL5Actifs(env)) return refuserRequeteL2(requete, env, 404);
    if (estRouteL5(chemin)) return routeL5(requete, env, lireCorpsAssistant);
    if (chemin === "/essai/csp") {
      return requete.method === "POST" ? recevoirRapportCsp() : new Response(null, { status: 405 });
    }
    if (chemin === "/" && requete.method === "GET") return worker.fetch(requete, env, ctx, rubriqueSimulee, true);
    if (requete.method === "OPTIONS" && Object.keys(INVENTAIRE_L2).some((cle) => cle.endsWith(` ${chemin}`))) {
      return worker.fetch(requete, environnementLecture(env, "lecture"), ctx, rubriqueSimulee, true);
    }
    if (geste === "POST /suivi" && ecritureOuverte(env, geste)) return demandeSuivi(requete, env, ctx);
    if (regle === "refus" && ecritureOuverte(env, geste)) {
      return worker.fetch(requete, environnementLecture(env, geste), ctx, rubriqueSimulee, true);
    }
    if (regle === "refus") return refuserRequeteL2(requete, env, 403);
    if (regle === "assistant") {
      const { reponse, requete: reduite } = await demandeAssistant(requete, env);
      return reponse ?? worker.fetch(reduite, environnementLecture(env, regle), ctx, rubriqueSimulee, true);
    }
    if (regle) return worker.fetch(requete, environnementLecture(env, regle), ctx, rubriqueSimulee, true);
    if (requete.method === "GET" || requete.method === "HEAD") {
      const fichier = await env.ASSETS.fetch(requete);
      if (fichier.status !== 404) return protegerReponse(fichier, chemin);
    }
    return refuserRequeteL2(requete, env, 404);
  },
  async scheduled(evenement, env, ctx) {
    if (!configurationAutorisee(env)) {
      console.warn(JSON.stringify({ evenement: "programme-essai", decision: "configuration-refusee" }));
      return;
    }
    if (ecransL5Actifs(env)) await coffreL5(env).purgerL5();
    console.info(JSON.stringify({ evenement: "programme-essai", decision: "arrete-l2" }));
  },
};
