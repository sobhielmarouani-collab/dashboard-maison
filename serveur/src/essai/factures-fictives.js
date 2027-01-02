/*
 * SIGMA TEST seulement : le jeton ProGBat y est verrouillé, la fenêtre Facturation reçoit donc ces factures inventées.
 * Les dates suivent le jour de l'essai, pour qu'il y ait toujours des retards à relancer. Rien ici n'entre en production :
 * ce fichier n'est importé que par le serveur d'essai (politique-l2.js).
 */
import { chantiersPointageFictifs } from "../lot-b/pointages.js";

export function facturesFictives(a) {
  const jour = (n) => new Date(Date.parse(`${a}T00:00:00Z`) + n * 864e5).toISOString().slice(0, 10);
  const [alpha, beta] = chantiersPointageFictifs.map((c) => c.nom);
  const facture = (id, code, client, yardId, yardLabel, emise, echeance, ttc, plus = {}) => ({
    id, code, type: "bill", validated: true, test: false, status: 0, dgd: false, clientBusinessName: client, yardId, yardLabel,
    documentDate: jour(emise), dueDate: jour(echeance), atiTotal: ttc, toBePaid: ttc, total: ttc / 1.2, quoteId: yardId, object: "", ...plus,
  });
  return {
    factures: [
      facture(901, "ESSAI-0101", "[ESSAI] SCI Exemple", 91, alpha, -75, -40, 34200, { status: 2, situationNumber: 3, dealNetTotal: 100000, previousAchievement: 11500, achievement: 40000 }),
      facture(902, "ESSAI-0098", "[ESSAI] Commune fictive", 92, beta, -80, -45, 28160.4, { situationNumber: 5 }),
      facture(903, "ESSAI-0112", "[ESSAI] Bailleur Exemple", 92, beta, -48, -18, 41580, { situationNumber: 6 }),
      facture(904, "ESSAI-0115", "[ESSAI] Particulier Exemple", 93, "[ESSAI] Extension Delta", -36, -3, 6840, { dgd: true }),
      facture(905, "ESSAI-0121", "[ESSAI] Bailleur Exemple", 92, beta, 0, 30, 36420, { situationNumber: 7 }),
      facture(906, "ESSAI-0116", "[ESSAI] SCI Exemple", 91, alpha, -30, -10, -1200, { type: "bill-credit" }),
      facture(907, "$ESSAI-12", "[ESSAI] Particulier Exemple", 93, "[ESSAI] Extension Delta", 0, 30, 2400, { validated: false }),
      facture(909, "ESSAI-0119", "[ESSAI] Association Exemple", 92, beta, -40, -9, 5400, { toBePaid: 0, situationNumber: 6 }),
      facture(908, "ESSAI-0090", "[ESSAI] SCI Exemple", 91, alpha, -110, -80, 13800, { status: 1, situationNumber: 2 }),
    ],
    regles: new Map([[901, 10000]]), reglements_lus: true, factures_completes: true, lu_le: new Date().toISOString(),
  };
}
