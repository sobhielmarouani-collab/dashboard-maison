/*
 * Contre-validation des factures fournisseurs : ce que le circuit exige, calculé à partir de la facture et de son suivi.
 * Aucune lecture ni écriture ici : analytique.js décide et enregistre, alertes.js rappelle.
 *
 * Dans le suivi d'une facture :
 *   circuit   2 = l'accord du conducteur est exigé. Absent = facture validée avant cette règle : elle garde l'ancien circuit ;
 *   visas     { chantier: { qui, quand, remplace? } } — remplace : motif de la direction qui valide à la place du conducteur ;
 *   litige    refus en cours : { id, sens, motif, attendu, qui, quand, suites, avoirs } ; litiges : les refus clos ;
 *             converti : un avoir total est arrivé à la place de la facture refaite ;
 *   refus     refus « à corriger chez nous », gardés pour qui signe ensuite ; a_viser_depuis { chantier: date } : accord redevenu dû ;
 *   demandee  date de la soumission, gardée après la validation : le conducteur n'a pas été sollicité deux fois ;
 *   avoir_de, remplace, remplacee_par : liens entre une facture, son avoir et la facture qui la remplace.
 */
export const HORS_CHANTIER = "fg";
export const CIRCUIT = 2;
export const SUITES = ["corriger", "refaire", "avoir"];
export const GENRES = ["demande", "relance", "reponse"];

/* Entièrement annulée par ses avoirs : il ne reste rien à accorder ni à payer. */
export const resteFacture = (f, suivi) => Math.round((f.total_ht - avoirsLies(suivi).reduce((t, x) => t + x.ht, 0)) * 100) / 100;
export const annulee = (f, suivi) => f.type !== "avoir" && !suivi?.litige && avoirsLies(suivi).length > 0 && resteFacture(f, suivi) <= 0.02;

/* Les chantiers dont le conducteur doit donner son accord. Ni les frais généraux, ni un avoir ou une facture annulée, qui ne font rien payer. */
export function chantiersAViser(f, suivi) {
  if (suivi?.circuit !== CIRCUIT || (f.type === "avoir" && f.total_ht <= 0) || annulee(f, suivi)) return [];
  return [...new Set((f.lignes || []).map((l) => l.chantier).filter((c) => c && c !== HORS_CHANTIER))];
}
export const visasManquants = (f, suivi) => chantiersAViser(f, suivi).filter((c) => !suivi?.visas?.[c]);
export const aDesVisas = (suivi) => Object.keys(suivi?.visas || {}).length > 0;

/* Où en est un litige : demande à envoyer, attente du fournisseur, réponse à traiter. */
export function etapeLitige(l) {
  const dernier = (l?.suites || []).at(-1);
  return !dernier ? "a_demander" : dernier.genre === "reponse" ? "repondu" : "attente";
}
export const dateLitige = (l) => (l?.suites || []).at(-1)?.quand || l?.quand || 0;
export const recuLitige = (l) => Math.round((l?.avoirs || []).reduce((t, x) => t + x.ht, 0) * 100) / 100;
export const avoirsLies = (suivi) => [suivi?.litige, ...(suivi?.litiges || [])].flatMap((l) => l?.avoirs || []);

/* Ce qu'un conducteur borné peut lire du circuit : ses chantiers et ses propres mots, jamais ce qui révélerait le reste. */
export function circuitBorne(suivi, email, chantiers) {
  const litige = (l) => {
    const sien = l.qui === email;
    return { id: l.id, sens: l.sens, quand: l.quand, etape: etapeLitige(l), sien, ...(sien ? { qui: l.qui, motif: l.motif, attendu: l.converti ? 0 : l.attendu, retirable: !(l.suites || []).length && !(l.avoirs || []).length } : {}), ...(l.clos ? { clos: { quand: l.clos.quand } } : {}) };
  };
  return {
    circuit: suivi.circuit || 0,
    ...(suivi.annulee ? { annulee: true } : {}),
    visas: Object.fromEntries(Object.entries(suivi.visas || {}).filter(([c]) => chantiers.has(c)).map(([c, v]) => [c, { quand: v.quand, qui: v.qui === email ? email : "", ...(v.remplace ? { remplace: true } : {}) }])),
    litige: suivi.litige ? litige(suivi.litige) : null,
    litiges: (suivi.litiges || []).map(litige),
    retour: suivi.retour?.qui === email ? suivi.retour : null,
    refus: (suivi.refus || []).filter((r) => r.qui === email),
    // faites ou non, sans dire par qui ni quand
    comptable: suivi.comptable ? {} : null,
    paiement: suivi.paiement ? {} : null,
  };
}
