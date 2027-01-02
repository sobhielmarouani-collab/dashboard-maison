/*
 * Consommation et coûts de SIGMA (réservé à la direction).
 *
 * Ce que SIGMA sait compter lui-même : ses appels à l'IA (Sigma, briefings, lecture de factures) avec leurs
 * unités de texte, les caractères envoyés à la synthèse vocale, la place occupée par la base et les passages
 * du traitement programmé. Les coûts affichés sont des ESTIMATIONS, calculées avec les tarifs publics ci-dessous.
 * Les coûts RÉELS ne se lisent que sur les factures des fournisseurs (Anthropic, Google Cloud, Cloudflare) :
 * SIGMA n'y a pas accès et ne les invente pas.
 */
import { aujourdhuiParis } from "./agenda.js";
import { journalProgramme, programmeArrete, reglagesProgramme, reglerProgramme, bilanProgramme, briefingPrevu } from "./proactif.js";
import { listerComptes, PROFILS } from "./comptes.js";

/* Tarifs publics relevés le 1er décembre 2026, en dollars hors taxes. À mettre à jour s'ils changent. */
export const TARIFS = {
  releve: "2026-12-01",
  ia_entree_par_million: 0.1,
  ia_sortie_par_million: 0.5,
  voix_gratuit_caracteres: 1_000_000,
  voix_par_million: 16,
  cloudflare_gratuit: 0,
  cloudflare_payant: 5,
};
const PLAFOND_BASE_GRATUIT = 1024 * 1024 * 1024; // 1 Go pour une base sur l'offre gratuite (documentation Cloudflare)
const USAGES = { sigma: "Sigmabat (questions et réponses)", briefing: "Points du jour", facture: "Factures lues par l'IA", voix: "Synthèse vocale", passage: "Passages programmés du serveur" };
const CLE_SEUIL = "conso:seuil_mensuel";

/*
 * Plafonds de dépense, communs à toute l'entreprise et remis à zéro le 1er du mois ; réglables dans wrangler.jsonc.
 * La limite par heure et par personne arrête un emballement (page qui boucle, fichier envoyé en rafale).
 */
const QUOTAS = {
  voix: { variable: "PLAFOND_VOIX_MOIS", defaut: 900_000, mesure: "entree", heure: 120, nom: "La voix de Sigmabat", unite: "caractères" },
  facture: { variable: "PLAFOND_FACTURES_MOIS", defaut: 2_000, mesure: "nombre", heure: 200, nom: "La lecture automatique des factures", unite: "factures" },
};
async function etatQuota(env, coffre, type) {
  const q = QUOTAS[type], plafond = Number.parseInt(env[q.variable], 10);
  const max = Number.isFinite(plafond) && plafond >= 0 ? plafond : q.defaut;
  return { ...q, max, fait: (await coffre.totalConso(type, `${aujourdhuiParis().slice(0, 7)}-01`))[q.mesure] };
}
/* Renvoie le motif du refus, ou une chaîne vide si l'appel payant peut partir. */
export async function exigerQuota(env, coffre, email, type) {
  const q = await etatQuota(env, coffre, type);
  if (q.fait >= q.max) return `${q.nom} a atteint son plafond du mois (${q.max.toLocaleString("fr-FR")} ${q.unite}).`;
  const h = await coffre.compterDemande(`${type}:${email}`, q.heure);
  return h.accepte ? "" : `${q.nom} est limitée à ${q.heure} demandes par heure. Réessayez dans ${Math.max(1, Math.ceil(h.reessayerDans / 60))} min.`;
}

const arrondi = (v) => Math.round(v * 100) / 100;

function coutMois(usages) {
  let ia = 0;
  for (const cle of ["sigma", "briefing", "facture"]) {
    const u = usages[cle];
    if (u) ia += (u.entree * TARIFS.ia_entree_par_million + u.sortie * TARIFS.ia_sortie_par_million) / 1e6;
  }
  const car = usages.voix?.entree || 0;
  const voix = (Math.max(0, car - TARIFS.voix_gratuit_caracteres) * TARIFS.voix_par_million) / 1e6;
  return { ia: arrondi(ia), voix: arrondi(voix), total: arrondi(ia + voix) };
}

export async function lireConsommation(env, coffre, programmeCoupe = false) {
  const jour = aujourdhuiParis();
  const debut = new Date(`${jour.slice(0, 7)}-01T12:00:00Z`);
  debut.setUTCMonth(debut.getUTCMonth() - 11);
  const lignes = await coffre.lireConso(debut.toISOString().slice(0, 10));
  const parMois = new Map();
  for (const l of lignes) {
    const m = l.jour.slice(0, 7);
    if (!parMois.has(m)) parMois.set(m, {});
    const u = (parMois.get(m)[l.type] ||= { nombre: 0, entree: 0, sortie: 0 });
    u.nombre += l.nombre; u.entree += l.entree; u.sortie += l.sortie;
  }
  const mois = [...parMois.entries()].sort((a, b) => b[0].localeCompare(a[0])).map(([m, usages]) => ({ mois: m, usages, cout_estime: coutMois(usages) }));
  // prévision du mois en cours : au rythme des jours déjà écoulés
  const courant = mois.find((x) => x.mois === jour.slice(0, 7));
  const quantieme = Number(jour.slice(8, 10));
  const joursDuMois = new Date(Date.UTC(Number(jour.slice(0, 4)), Number(jour.slice(5, 7)), 0)).getUTCDate();
  const prevision = courant && quantieme >= 3 ? arrondi((courant.cout_estime.total * joursDuMois) / quantieme) : null;
  let seuil = Number(await coffre.lireReglage(CLE_SEUIL));
  if (!Number.isFinite(seuil) || seuil <= 0) seuil = null;
  const octets = await coffre.tailleBase();
  const alertes = [];
  if (seuil && courant && courant.cout_estime.total >= seuil) alertes.push(`Le coût estimé du mois (${courant.cout_estime.total} $) dépasse le seuil de ${seuil} $.`);
  else if (seuil && prevision && prevision >= seuil) alertes.push(`Au rythme actuel, le mois finirait vers ${prevision} $, au-dessus du seuil de ${seuil} $.`);
  if (octets >= 0.7 * PLAFOND_BASE_GRATUIT) alertes.push(`La base occupe ${Math.round((octets / PLAFOND_BASE_GRATUIT) * 100)} % du plafond de l'offre gratuite.`);
  for (const type of Object.keys(QUOTAS)) {
    const q = await etatQuota(env, coffre, type);
    if (q.fait >= q.max) alertes.push(`${q.nom} est arrêtée jusqu'à la fin du mois : plafond de ${q.max.toLocaleString("fr-FR")} ${q.unite} atteint.`);
    else if (q.fait >= 0.8 * q.max) alertes.push(`${q.nom} a utilisé ${Math.round((q.fait / q.max) * 100)} % de son plafond du mois.`);
  }
  const programme = await journalProgramme(coffre);
  const reglagesProg = await reglagesProgramme(coffre);
  if (programmeCoupe) reglagesProg.actif = false;
  const comptes = (await listerComptes(env, coffre)).filter((c) => c.actif);
  const bilan = bilanProgramme(programme, Date.now(), reglagesProg, comptes);
  const arret = programmeCoupe ? null : await programmeArrete(coffre);
  if (arret) alertes.push(arret);
  if (!programmeCoupe && bilan.oublies.length) alertes.push(`${bilan.oublies.length} briefing${bilan.oublies.length > 1 ? "s prévus n'ont" : " prévu n'a"} pas été préparé.`);
  // réglage effectif de chaque personne, pour la page des réglages
  const utilisateurs = comptes.map((c) => { const u = reglagesProg.utilisateurs[c.email] || {};
    return { email: c.email, nom: c.nom || "", profil: c.profil, profil_nom: PROFILS[c.profil], actif: !programmeCoupe && u.actif !== false, heure: u.heure || reglagesProg.horaires[c.profil], jours: u.jours || [1, 2, 3, 4, 5], feries: !!u.feries, conges: u.conges || [], jours_en_plus: u.jours_en_plus || [], aujourdhui: !reglagesProg.actif ? null : briefingPrevu(reglagesProg, c.email, c.profil, jour) }; });
  const coupes = bilan.coupes;
  if (!programmeCoupe && coupes) alertes.push(`${coupes} passage${coupes > 1 ? "s" : ""} du traitement programmé n'${coupes > 1 ? "ont" : "a"} pas abouti (limite de l'offre gratuite probablement atteinte).`);
  return {
    jour, mois, libelles: USAGES, tarifs: TARIFS, seuil, prevision, alertes,
    stockage: { octets, plafond_gratuit: PLAFOND_BASE_GRATUIT },
    programme: programme.slice(0, 40), bilan, reglages_programme: { actif: reglagesProg.actif, horaires: reglagesProg.horaires }, utilisateurs,
    non_disponible: ["Coûts réellement facturés (à lire sur les factures Anthropic, Google Cloud et Cloudflare)", "Nombre de requêtes et temps de calcul Cloudflare (à lire dans le tableau de bord Cloudflare)"],
  };
}

/* Seuil mensuel d'alerte, en dollars. Vide ou 0 : pas de seuil. */
export async function reglerSeuil(coffre, corps) {
  if (corps?.programme && typeof corps.programme === "object") await reglerProgramme(coffre, corps.programme);
  if (corps?.seuil === undefined) return;
  const v = Number(String(corps?.seuil ?? "").replace(",", "."));
  await coffre.ecrireReglage(CLE_SEUIL, Number.isFinite(v) && v > 0 ? String(Math.min(10000, arrondi(v))) : "");
}
