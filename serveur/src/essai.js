/*
 * SIGMA TEST : données fictives pour l'environnement d'essai.
 * Ce module ne fait rien en production : chaque fonction vérifie MODE_TEST, qui n'existe que dans wrangler.test.jsonc.
 */
import { aujourdhuiParis } from "./agenda.js";

export const estEssai = (env) => env.MODE_TEST === "1";

/*
 * Verrou de l'essai : même si un secret de production était saisi par erreur sur le serveur de test, il est ignoré.
 * Sans ces deux valeurs, ni agenda, ni mail, ni donnée de gestion réelle ne peuvent être lus ou écrits.
 */
const INTERDITS_EN_ESSAI = ["GOOGLE_CLIENT_SECRET", "PROGBAT_JETON"];
export const verrouEssai = (env) => (estEssai(env) ? Object.create(env, Object.fromEntries(INTERDITS_EN_ESSAI.map((k) => [k, { value: undefined, enumerable: true }]))) : env);

const decaler = (jour, n) => { const d = new Date(`${jour}T12:00:00Z`); d.setUTCDate(d.getUTCDate() + n); return d.toISOString().slice(0, 10); };

/* Remplit les listes partagées avec des chantiers, alertes, planning, livraisons et équipes inventés. */
export async function remplirEssai(env, coffre, compte) {
  if (!estEssai(env)) throw new Error("Réservé à l'environnement d'essai.");
  const j = aujourdhuiParis();
  const listes = {
    chantiers: [
      { id: "essaiaaa0001", nom: "[ESSAI] Résidence Alpha", lieu: "Toulouse", avancement: 42, statut: "en_cours", dossier: "", photo: 0 },
      { id: "essaiaaa0002", nom: "[ESSAI] Clos Bêta", lieu: "Albi", avancement: 15, statut: "preparation", dossier: "", photo: 0 },
      { id: "essaiaaa0003", nom: "[ESSAI] Villa Gamma", lieu: "Montauban", avancement: 88, statut: "finition", dossier: "", photo: 0 },
    ],
    alertes: [
      { id: "essaibbb0001", chantier: "[ESSAI] Résidence Alpha", texte: "[ESSAI] Escalier préfabriqué en attente du plan indice C", niveau: "bloquant" },
      { id: "essaibbb0002", chantier: "[ESSAI] Villa Gamma", texte: "[ESSAI] Réserves à lever avant réception", niveau: "attention" },
    ],
    planning: [
      { id: "essaiccc0001", chantier: "[ESSAI] Résidence Alpha", lot: "[ESSAI] Coffrage voiles R+1", debut: decaler(j, -2), fin: decaler(j, 3) },
      { id: "essaiccc0002", chantier: "[ESSAI] Résidence Alpha", lot: "[ESSAI] Coulage plancher", debut: decaler(j, 4), fin: decaler(j, 6) },
      { id: "essaiccc0003", chantier: "[ESSAI] Clos Bêta", lot: "[ESSAI] Fondations", debut: decaler(j, 1), fin: decaler(j, 10) },
    ],
    affectations: [
      { id: "essaiddd0001", equipe: "[ESSAI] Équipe 1", chantier: "[ESSAI] Résidence Alpha", effectif: 5 },
      { id: "essaiddd0002", equipe: "[ESSAI] Équipe 2", chantier: "[ESSAI] Clos Bêta", effectif: 3 },
    ],
    livraisons: [
      { id: "essaieee0001", date: decaler(j, 1), fournisseur: "[ESSAI] Fournisseur A", materiaux: "[ESSAI] Aciers HA, 2,4 t", chantier: "[ESSAI] Résidence Alpha", statut: "confirmee" },
      { id: "essaieee0002", date: decaler(j, -1), fournisseur: "[ESSAI] Fournisseur B", materiaux: "[ESSAI] Blocs B40", chantier: "[ESSAI] Clos Bêta", statut: "retard" },
    ],
  };
  for (const [cle, lignes] of Object.entries(listes)) await coffre.ecrirePartage(cle, JSON.stringify(lignes), compte.email);
  await coffre.creerTache("[ESSAI] Vérifier les réservations avant le coulage", compte.email, compte.email, 2, decaler(j, 1));
  await coffre.creerTache("[ESSAI] Relancer le fournisseur B", compte.email, compte.email, 1, decaler(j, -1));
  await coffre.noter(compte.email, "Données d'essai chargées", "chantiers, alertes, planning, livraisons, équipes, tâches");
  return { ok: true };
}
