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
  // suivi administratif : des pièces à chaque stade, pour voir naître des alertes de chaque niveau (montants inventés)
  const t = Date.now();
  const piece = (n, chantier, type, libelle, tiers, etat, plus = {}) => ({ id: `essaifff${String(n).padStart(4, "0")}`, chantier, type, libelle: `[ESSAI] ${libelle}`, tiers: tiers ? `[ESSAI] ${tiers}` : "", etat, date: "", echeance: "", prevue: "", effective: "", lien: "", drive_id: "", note: "", cree: t, modifie: t, par: compte.email, ...plus });
  const pieces = [
    piece(1, "essaiaaa0001", "marche", "Marché signé", "Maître d'ouvrage A", "recu", { date: decaler(j, -120) }),
    piece(2, "essaiaaa0001", "attestation", "Attestation de vigilance", "Sous-traitant A", "recu", { echeance: decaler(j, -2) }),
    piece(3, "essaiaaa0001", "attestation", "Attestation de vigilance", "Sous-traitant B", "recu", { echeance: decaler(j, 1) }),
    piece(4, "essaiaaa0001", "assurance", "Assurance décennale", "Sous-traitant A", "recu", { echeance: decaler(j, 14) }),
    piece(5, "essaiaaa0002", "assurance", "Assurance décennale", "Sous-traitant C", "recu", { echeance: decaler(j, 29) }),
    piece(6, "essaiaaa0002", "agrement", "Agrément de sous-traitance", "Sous-traitant C", "manquant"),
    piece(7, "essaiaaa0002", "ppsps", "PPSPS", "Sous-traitant C", "demande"),
    piece(8, "essaiaaa0003", "reception", "Réception et procès-verbal", "Maître d'ouvrage B", "recu", { date: decaler(j, -360) }),
    piece(9, "essaiaaa0003", "retenue", "Retenue de garantie", "Maître d'ouvrage B", "demande", { prevue: decaler(j, 5) }),
  ];
  for (const p of pieces) { await coffre.suiviEcrire(p); await coffre.suiviNoter(p.id, p.chantier, compte.email, "Créée", "donnée d'essai"); }
  await coffre.suiviRetenue("essaifff0009", JSON.stringify({ montant: 12500, reception: decaler(j, -360), restitutions: [{ date: decaler(j, -30), montant: 5000, note: "[ESSAI] restitution partielle" }], relances: [], justificatifs: [] }));
  await coffre.noter(compte.email, "Données d'essai chargées", "chantiers, alertes, planning, livraisons, équipes, tâches, pièces administratives");
  return { ok: true };
}
