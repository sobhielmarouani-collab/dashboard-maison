/*
 * Alertes et rappels : un système commun à tous les modules de SIGMA.
 *
 * Une alerte naît d'un événement daté d'un module (une pièce de chantier qui expire, une retenue de garantie
 * à récupérer, une facture retournée, une tâche en retard). Elle est adressée à une personne, porte l'un des
 * quatre niveaux, et se rappelle à des jalons choisis parmi J-30, J-15, J-7, J-1, Jour J, J+1, J+3, J+7,
 * propres à chaque catégorie et réglables par la direction.
 *
 * Règles tenues ici, côté serveur :
 *   - chacun ne voit et ne modifie que ses propres alertes ; une personne ne reçoit une alerte que si elle a
 *     le droit de voir ce qu'elle concerne (et, pour un conducteur, seulement sur ses chantiers autorisés) ;
 *   - jamais deux fois la même notification : une alerte a un identifiant stable, et chaque jalon n'est
 *     notifié qu'une fois ;
 *   - une alerte lue, traitée, reportée ou clôturée garde cet état ; elle se clôt d'elle-même quand sa cause
 *     disparaît ; tout est inscrit à l'historique ;
 *   - une alerte critique restée sans traitement remonte à la direction, une seule fois ;
 *   - rien ne sort de SIGMA : une alerte est une notification dans l'application, jamais un mail.
 *
 * Le calcul (evaluerAlertes) ne dépend d'aucun horaire : il est lancé à l'ouverture de la liste des alertes (au plus
 * toutes les dix minutes) et à chaque enregistrement d'une fiche de compte. Il n'est pas branché sur le traitement
 * programmé tant que la direction ne l'a pas décidé.
 */
import { listerComptes, chantiersPermis, PROFILS } from "./comptes.js";
import { dateLitige, etapeLitige, visasManquants } from "./contre-validation.js";

export class AlerteRefusee extends Error {
  constructor(message, statut = 400) {
    super(message);
    this.statut = statut;
  }
}

export const NIVEAUX = ["information", "important", "urgent", "critique"];
export const JALONS = [-30, -15, -7, -1, 0, 1, 3, 7];
const ETATS = ["nouvelle", "lue", "traitee", "reportee", "cloturee"];
const OUVERTS = ["nouvelle", "lue", "reportee"];
export const nomJalon = (j) => (j === 0 ? "Jour J" : j < 0 ? `J${j}` : `J+${j}`);

/*
 * Les catégories d'événements : leurs jalons d'office, le niveau à chaque jalon, et le droit qu'il faut pour
 * recevoir l'alerte. Les jalons se comptent en jours autour de l'échéance (négatif = avant).
 */
const GRAVE = { [-30]: "information", [-15]: "important", [-7]: "important", [-1]: "urgent", 0: "urgent", 1: "critique", 3: "critique", 7: "critique" };
export const CATEGORIES = {
  piece_validite: { nom: "Fin de validité d'une pièce de chantier", jalons: [-30, -15, -7, -1, 0, 1, 3, 7], niveaux: GRAVE, droit: "suivi_admin" },
  retenue_restitution: { nom: "Restitution d'une retenue de garantie", jalons: [-30, -15, -7, 0, 7], niveaux: { ...GRAVE, 0: "important", 7: "urgent" }, droit: "suivi_admin" },
  piece_manquante: { nom: "Pièce obligatoire manquante", jalons: [0, 7], niveaux: { 0: "important", 7: "urgent" }, droit: "suivi_admin" },
  facture_retournee: { nom: "Facture retournée pour correction", jalons: [0, 1, 3, 7], niveaux: { 0: "important", 1: "important", 3: "urgent", 7: "critique" }, droit: "an_saisie" },
  facture_a_valider: { nom: "Facture en attente de validation", jalons: [0, 3, 7], niveaux: { 0: "information", 3: "important", 7: "urgent" }, droit: "an_validation" },
  facture_a_viser: { nom: "Facture en attente de l'accord du conducteur", jalons: [0, 3, 7], niveaux: { 0: "important", 3: "important", 7: "urgent" }, droit: "an_avis" },
  litige_fournisseur: { nom: "Avoir ou facture corrigée à obtenir d'un fournisseur", jalons: [3, 7], niveaux: { 3: "important", 7: "urgent" }, droit: "an_saisie" },
  tache_retard: { nom: "Tâche en retard", jalons: [1, 3, 7], niveaux: { 1: "important", 3: "urgent", 7: "critique" }, droit: null },
  compte_a_configurer: { nom: "Compte dont les permissions restent à configurer", jalons: [0, 7], niveaux: { 0: "important", 7: "urgent" }, droit: "administration" },
};
/*
 * Remontée à la direction d'une alerte non traitée, en jours depuis que l'alerte a pris son niveau actuel.
 * null = jamais d'office ; 0 = tout de suite. Réglable par catégorie.
 */
export const REMONTEES = { information: null, important: 7, urgent: 1, critique: 0 };
const delaiRemontee = (v, d) => (v === null ? null : Number.isInteger(Number(v)) && v !== "" && Number(v) >= 0 && Number(v) <= 30 ? Number(v) : d);
const remonteesDe = (x) => Object.fromEntries(NIVEAUX.map((n) => [n, x && typeof x === "object" && n in x ? delaiRemontee(x[n], REMONTEES[n]) : REMONTEES[n]]));

const jourParis = (t) => new Intl.DateTimeFormat("fr-CA", { timeZone: "Europe/Paris" }).format(new Date(t));
const estJour = (v) => /^\d{4}-\d{2}-\d{2}$/.test(String(v || ""));
const ecart = (a, b) => Math.round((Date.parse(`${a}T00:00:00Z`) - Date.parse(`${b}T00:00:00Z`)) / 86400000);
const CLE_BESOINS = "alertes:comptes-a-configurer"; // adresse → date de naissance du besoin de configuration
const propre = (v, max) => String(v ?? "").replace(/[\u0000-\u001f\u007f]/g, " ").replace(/\s+/g, " ").trim().slice(0, max);

/* Réglages de la direction : par catégorie, active ou non, et ses jalons parmi les huit permis. */
export async function reglesAlertes(coffre) {
  let r = {};
  try { r = JSON.parse((await coffre.lireReglage("alertes:regles")) || "{}") || {}; } catch {}
  return Object.fromEntries(Object.entries(CATEGORIES).map(([cle, c]) => {
    const x = r[cle] || {};
    const jalons = Array.isArray(x.jalons) ? [...new Set(x.jalons.map(Number).filter((j) => JALONS.includes(j)))].sort((a, b) => a - b) : c.jalons;
    return [cle, { nom: c.nom, actif: x.actif !== false, jalons, remontee: remonteesDe(x.remontee), d_office: c.jalons }];
  }));
}

/* Le dernier jalon atteint aujourd'hui, ou null si le premier n'est pas encore arrivé. */
export function jalonAtteint(jalons, echeance, aujourdhui) {
  const d = ecart(aujourdhui, echeance); // négatif avant l'échéance
  const atteints = jalons.filter((j) => j <= d);
  return atteints.length ? Math.max(...atteints) : null;
}
/* Niveau au jalon : celui de la catégorie, ou à défaut celui du jalon précédent qui en a un. */
function niveauAu(categorie, jalon) {
  const n = CATEGORIES[categorie].niveaux;
  if (n[jalon]) return n[jalon];
  const avant = JALONS.filter((j) => j <= jalon && n[j]);
  return avant.length ? n[Math.max(...avant)] : "information";
}

/* ---------- les événements des modules ---------- */
async function evenements(env, coffre, aujourdhui, maintenant) {
  const l = [];
  const lire = async (f, defaut) => { try { return await f(); } catch { return defaut; } };
  let chantiers = [];
  try { chantiers = JSON.parse((await coffre.lirePartage("chantiers"))?.valeur || "[]"); } catch {}
  const nomCh = new Map((Array.isArray(chantiers) ? chantiers : []).map((c) => [String(c.id), String(c.nom || "")]));
  // suivi administratif des chantiers
  for (const p of await lire(() => coffre.suiviLister(), [])) {
    if (!nomCh.has(p.chantier) || p.etat === "sans_objet") continue;
    const ch = nomCh.get(p.chantier), qui = p.tiers ? ` · ${p.tiers}` : "";
    if (p.type === "retenue") {
      let r = {};
      try { r = JSON.parse(p.retenue || "{}") || {}; } catch {}
      const restitue = (r.restitutions || []).reduce((t, x) => t + (Number(x.montant) || 0), 0);
      const soldee = !!p.effective || (Number(r.montant) > 0 && restitue >= Number(r.montant));
      if (estJour(p.prevue) && !soldee) l.push({ cle: `suivi:${p.id}:retenue:${p.prevue}`, categorie: "retenue_restitution", source: "suivi", objet: p.id, chantier: p.chantier, echeance: p.prevue, titre: `Retenue de garantie à récupérer${qui}`, detail: ch });
    } else if (estJour(p.echeance) && p.etat === "recu") {
      l.push({ cle: `suivi:${p.id}:validite:${p.echeance}`, categorie: "piece_validite", source: "suivi", objet: p.id, chantier: p.chantier, echeance: p.echeance, titre: `${p.libelle}${qui} : fin de validité`, detail: ch });
    } else if (p.etat === "manquant" && ["agrement", "delegation", "ppsps", "attestation", "assurance"].includes(p.type)) {
      l.push({ cle: `suivi:${p.id}:manquant`, categorie: "piece_manquante", source: "suivi", objet: p.id, chantier: p.chantier, echeance: jourParis(p.cree || Date.now()), titre: `${p.libelle} manquant${qui}`, detail: ch });
    }
  }
  // gestion analytique : factures retournées, soumises, en attente de l'accord du conducteur ou en litige avec le fournisseur
  const factures = [];
  for (let suite = null, encore = true; encore; encore = suite !== null) {
    const lot = await lire(() => coffre.anListerFactures(suite), { factures: [], suite: null });
    factures.push(...lot.factures);
    suite = lot.suite;
  }
  for (const f of factures) {
    if (f.etat !== "a_valider" && f.etat !== "validee") continue;
    let s = {}, lignes = [];
    try { s = JSON.parse(f.suivi || "{}") || {}; if (s.circuit && !s.paiement) lignes = JSON.parse(f.lignes || "[]"); } catch {}
    const nom = `${f.fournisseur || "Fournisseur non lu"}${f.numero ? ` ${f.numero}` : ""}`;
    if (s.litige) {
      const avoir = (s.litige.avoirs || []).at(-1);
      if (avoir) { l.push({ cle: `analytique:${f.id}:ecart:${avoir.quand}`, categorie: "litige_fournisseur", source: "analytique", objet: f.id, chantier: "", echeance: jourParis(avoir.quand), titre: `Facture ${nom} : avoir reçu avec un écart, à trancher`, detail: "Litige ouvert, paiement bloqué", direction: true }); continue; }
      const quoi = s.litige.sens === "avoir" ? "avoir" : "facture corrigée", quand = dateLitige(s.litige);
      l.push({ cle: `analytique:${f.id}:litige:${quand}`, categorie: "litige_fournisseur", source: "analytique", objet: f.id, chantier: "", echeance: jourParis(quand), titre: `Facture ${nom} : ${{ a_demander: `${quoi} à demander`, attente: `relancer le fournisseur, ${quoi} attendu${s.litige.sens === "avoir" ? "" : "e"}`, repondu: "réponse du fournisseur à traiter" }[etapeLitige(s.litige)]}`, detail: "Litige ouvert, paiement bloqué" });
      continue;
    }
    const prete = s.soumise?.quand || (f.etat === "validee" && (s.demandee || s.validee?.quand));
    // un accord annulé, retiré, ou à redonner après un litige est une nouvelle demande : l'ancienne alerte est close
    const depuis = (c) => Math.max(prete, s.a_viser_depuis?.[c] || 0);
    if (prete && !s.paiement) for (const c of visasManquants({ ...f, lignes }, s)) if (nomCh.has(c)) l.push({ cle: `analytique:${f.id}:visa:${c}:${depuis(c)}`, categorie: "facture_a_viser", source: "analytique", objet: f.id, chantier: c, echeance: jourParis(depuis(c)), titre: `Facture ${nom} : accord du conducteur attendu`, detail: nomCh.get(c) });
    if (f.etat !== "a_valider") continue;
    if (s.soumise?.quand) l.push({ cle: `analytique:${f.id}:soumise:${s.soumise.quand}`, categorie: "facture_a_valider", source: "analytique", objet: f.id, chantier: "", echeance: jourParis(s.soumise.quand), titre: `Facture ${nom} à valider`, detail: "Soumise à validation" });
    else if (s.retour?.quand) l.push({ cle: `analytique:${f.id}:retour:${s.retour.quand}`, categorie: "facture_retournee", source: "analytique", objet: f.id, chantier: "", echeance: jourParis(s.retour.quand), titre: `Facture ${nom} à corriger`, detail: "Retournée pour correction", seulement: s.soumise_par || null });
  }
  // tâches en retard : pour la personne à qui la tâche est destinée
  for (const t of await lire(() => coffre.listerTaches(), [])) {
    if (t.fait || !estJour(t.limite) || t.limite >= aujourdhui) continue;
    l.push({ cle: `taches:${t.id}:retard:${t.limite}`, categorie: "tache_retard", source: "taches", objet: String(t.id), chantier: "", echeance: t.limite, titre: `Tâche en retard : ${propre(t.texte, 120)}`, detail: "", pour: [String(t.pour)] });
  }
  // Comptes actifs dont les permissions restent à configurer : pour la direction seulement, une alerte par compte.
  //   - Le besoin « naît » le jour où le calcul le constate pour la première fois (mise en ligne, retour à un profil
  //     à configurer, réactivation) : cette date est gardée, c'est elle qui donne l'ancienneté de l'alerte, pas la
  //     date de la fiche. L'alerte commence donc toujours « importante » et ne devient « urgente » qu'après 7 jours.
  //   - Dès que la fiche est enregistrée (ou le compte désactivé), le besoin est oublié et l'alerte se clôt. S'il
  //     revient plus tard, c'est un nouveau besoin : une nouvelle alerte, avec sa propre date. Une seule par compte :
  //     la date de naissance est fixée par le coffre d'un seul geste, deux calculs simultanés donnent la même alerte.
  //   - Le titre ne porte ni nom ni adresse : la direction identifie le compte dans « Gérer les comptes » (l'écran
  //     le retrouve par « objet », que seule la direction reçoit). Aucune notification écrite n'est créée pour cette
  //     catégorie : ni nom ni adresse de ces comptes ne part vers l'IA.
  const comptes = await lire(() => listerComptes(env, coffre), null);
  if (comptes) {
    const directions = comptes.filter((c) => c.profil === "direction" && c.actif).map((c) => c.email);
    const aConfigurer = directions.length ? comptes.filter((c) => c.actif && c.a_configurer) : [];
    // dates gardées et mises à jour d'un seul geste par le coffre : deux calculs simultanés donnent la même alerte
    const nes = await coffre.besoinsComptes(CLE_BESOINS, aConfigurer.map((c) => c.email), maintenant);
    for (const c of aConfigurer) {
      const depuis = nes[c.email];
      l.push({ cle: `comptes:${c.email}:a-configurer:${depuis}`, categorie: "compte_a_configurer", source: "comptes", objet: c.email, chantier: "", echeance: jourParis(depuis), titre: `Permissions à configurer : un compte ${(PROFILS[c.profil] || "").toLowerCase()}`, detail: "À décider dans « Gérer les comptes » : la fiche signalée en orange.", pour: directions, muet: true });
    }
  }
  return l;
}

/* Qui reçoit : les personnes qui ont le droit de la catégorie (hors direction, qui reçoit les remontées), sur leurs chantiers. */
function destinataires(evenement, comptes) {
  if (evenement.pour) return evenement.pour.filter((e) => comptes.some((c) => c.email === e && c.actif));
  if (evenement.direction) return comptes.filter((c) => c.profil === "direction" && c.actif).map((c) => c.email);
  const droit = CATEGORIES[evenement.categorie].droit;
  const ok = (c) => c.actif && c.droits[droit] && (!evenement.chantier || !chantiersPermis(c) || chantiersPermis(c).has(evenement.chantier));
  const l = comptes.filter((c) => c.profil !== "direction" && ok(c));
  // personne d'autre n'a ce droit : la direction la reçoit directement
  return (l.length ? l : comptes.filter((c) => c.profil === "direction" && c.actif)).map((c) => c.email);
}

/*
 * Le calcul : crée les alertes nouvelles, envoie un rappel à chaque nouveau jalon, rouvre les reports arrivés
 * à terme, remonte à la direction les alertes non traitées (délai selon le niveau), clôt ce qui n'a plus de cause. Peut être relancé sans risque :
 * il ne refait jamais ce qui est déjà fait.
 */
export async function evaluerAlertes(env, coffre, maintenant = Date.now()) {
  const aujourdhui = jourParis(maintenant);
  const [regles, comptes, existantes, evts] = await Promise.all([reglesAlertes(coffre), listerComptes(env, coffre), coffre.alertesLister(), evenements(env, coffre, aujourdhui, maintenant)]);
  const par = new Map(existantes.map((a) => [`${a.cle}|${a.pour}`, a]));
  const vus = new Set();
  const bilan = { creees: 0, rappels: 0, rouvertes: 0, remontees: 0, cloturees: 0 };
  const directions = comptes.filter((c) => c.profil === "direction" && c.actif).map((c) => c.email);
  for (const e of evts) {
    // une catégorie « muette » n'écrit aucune notification : l'alerte se lit dans la liste des alertes, nulle part ailleurs
    const avis = e.muet ? async () => {} : (pour, texte) => coffre.creerAvis(pour, texte);
    const regle = regles[e.categorie];
    if (!regle.actif || !regle.jalons.length) continue;
    const jalon = jalonAtteint(regle.jalons, e.echeance, aujourdhui);
    for (const pour of destinataires(e, comptes)) {
      const id = `${e.cle}|${pour}`;
      vus.add(id);
      if (jalon === null) continue; // pas encore l'heure du premier rappel
      const niveau = niveauAu(e.categorie, jalon), avant = par.get(id);
      const base = { cle: e.cle, pour, categorie: e.categorie, source: e.source, objet: e.objet, chantier: e.chantier, titre: propre(e.titre, 200), detail: propre(e.detail, 200), echeance: e.echeance };
      // remontée à la direction : une seule fois par alerte, jamais vers la direction elle-même
      const remonter = async (a) => {
        const delai = regle.remontee[a.niveau];
        if (delai === null || a.remontee || directions.includes(pour) || ecart(aujourdhui, jourParis(a.depuis || a.cree || maintenant)) < delai) return false;
        for (const d of directions) {
          const idD = `${e.cle}|${d}`;
          vus.add(idD);
          if (par.has(idD)) continue;
          await coffre.alerteEcrire({ ...base, pour: d, titre: propre(`Non traitée : ${base.titre}`, 200), niveau: a.niveau, etat: "nouvelle", jalon: String(jalon), reporte: "", remontee: 1, depuis: maintenant, cree: maintenant, modifie: maintenant });
          await coffre.alerteNoter(e.cle, d, "sigma", "Remontée à la direction", `alerte de ${pour}, niveau ${a.niveau}${delai ? `, sans traitement depuis ${delai} jour${delai > 1 ? "s" : ""}` : ""}`);
          await avis(d, `Alerte ${a.niveau} ${delai ? "non traitée" : "à connaître"} : ${base.titre}`);
        }
        await coffre.alerteNoter(e.cle, pour, "sigma", "Remontée à la direction", "");
        bilan.remontees++;
        return true;
      };
      if (!avant) {
        const neuve = { ...base, niveau, etat: "nouvelle", jalon: String(jalon), reporte: "", remontee: 0, depuis: maintenant, cree: maintenant, modifie: maintenant };
        await coffre.alerteNoter(e.cle, pour, "sigma", "Créée", `${nomJalon(jalon)} · ${niveau}`);
        await avis(pour, `Alerte ${niveau} : ${base.titre}${base.detail ? ` (${base.detail})` : ""}`);
        if (await remonter(neuve)) neuve.remontee = 1;
        await coffre.alerteEcrire(neuve);
        bilan.creees++;
        continue;
      }
      // Une alerte « compte à configurer » ne se ferme que par l'enregistrement de la fiche : si elle a été close
      // autrement (règle coupée puis remise, retour à une version précédente) alors que le besoin dure, elle est rouverte.
      if (e.muet && (avant.etat === "traitee" || avant.etat === "cloturee")) {
        await coffre.alerteEcrire({ ...avant, ...base, niveau, etat: "nouvelle", jalon: String(jalon), reporte: "", modifie: maintenant });
        await coffre.alerteNoter(e.cle, pour, "sigma", "Rouverte", "le compte reste à configurer");
        bilan.rouvertes++;
        continue;
      }
      if (avant.etat === "traitee" || avant.etat === "cloturee") continue;
      let suite = { ...avant, ...base };
      let change = avant.titre !== base.titre || avant.detail !== base.detail;
      if (avant.etat === "reportee") {
        if (avant.reporte && avant.reporte > aujourdhui) { if (avant.remontee) for (const d of directions) vus.add(`${e.cle}|${d}`); if (change) await coffre.alerteEcrire({ ...suite, modifie: maintenant }); continue; } // report en cours : silence
        suite = { ...suite, etat: "nouvelle", reporte: "" }; change = true;
        await coffre.alerteNoter(e.cle, pour, "sigma", "Report terminé", "");
        await avis(pour, `Rappel après report : ${base.titre}`);
        bilan.rouvertes++;
      }
      if (String(jalon) !== String(avant.jalon)) {
        suite = { ...suite, jalon: String(jalon), niveau, depuis: niveau !== avant.niveau ? maintenant : avant.depuis || avant.cree }; change = true;
        await coffre.alerteNoter(e.cle, pour, "sigma", `Rappel ${nomJalon(jalon)}`, niveau);
        await avis(pour, `Rappel ${nomJalon(jalon)} (${niveau}) : ${base.titre}`);
        bilan.rappels++;
      }
      if (avant.remontee) {
        let devenueCritique = false;
        // déjà remontée et toujours sans traitement : la copie de la direction reste ouverte et suit le niveau
        for (const d of directions) {
          const idD = `${e.cle}|${d}`, copie = par.get(idD);
          vus.add(idD);
          if (!copie || copie.niveau === suite.niveau) continue;
          // l'alerte vient de devenir critique : la direction est prévenue tout de suite, même si elle l'avait déjà reçue ou classée
          if (suite.niveau === "critique" && regle.remontee.critique !== null) {
            await coffre.alerteEcrire({ ...copie, niveau: "critique", etat: "nouvelle", reporte: "", jalon: String(jalon), depuis: maintenant, modifie: maintenant });
            await coffre.alerteNoter(e.cle, d, "sigma", "Devenue critique", `alerte de ${pour}, toujours sans traitement`);
            await avis(d, `Alerte devenue critique : ${base.titre}`);
            devenueCritique = true;
          } else if (OUVERTS.includes(copie.etat)) await coffre.alerteEcrire({ ...copie, niveau: suite.niveau, modifie: maintenant });
        }
        if (devenueCritique) bilan.remontees++;
      } else if (await remonter(suite)) { suite = { ...suite, remontee: 1 }; change = true; }
      if (change) await coffre.alerteEcrire({ ...suite, modifie: maintenant });
    }
  }
  // la cause a disparu (pièce reçue, facture corrigée, tâche faite, droit retiré) : l'alerte se clôt d'elle-même
  for (const a of existantes) {
    if (!OUVERTS.includes(a.etat) || vus.has(`${a.cle}|${a.pour}`)) continue;
    await coffre.alerteEcrire({ ...a, etat: "cloturee", modifie: maintenant });
    await coffre.alerteNoter(a.cle, a.pour, "sigma", "Clôturée automatiquement", "la cause a disparu");
    bilan.cloturees++;
  }
  await coffre.ecrireReglage("alertes:dernier", JSON.stringify({ quand: maintenant, ...bilan }));
  return bilan;
}

const presenter = (a) => ({ cle: a.cle, categorie: a.categorie, categorie_nom: CATEGORIES[a.categorie]?.nom || a.categorie, source: a.source, objet: a.objet, chantier: a.chantier, niveau: a.niveau, titre: a.titre, detail: a.detail, echeance: a.echeance, etat: a.etat, jalon: a.jalon === "" ? null : Number(a.jalon), reporte: a.reporte, remontee: !!a.remontee, cree: a.cree, modifie: a.modifie });
const ordre = (a, b) => NIVEAUX.indexOf(b.niveau) - NIVEAUX.indexOf(a.niveau) || String(a.echeance).localeCompare(String(b.echeance));

/* Les alertes de la personne connectée. Le calcul est relancé au plus toutes les dix minutes. */
export async function lireAlertes(env, coffre, compte, maintenant = Date.now(), calculer = true) {
  let dernier = null;
  try { dernier = JSON.parse((await coffre.lireReglage("alertes:dernier")) || "null"); } catch {}
  if (calculer && (!dernier || maintenant - dernier.quand > 10 * 60 * 1000)) { try { await evaluerAlertes(env, coffre, maintenant); } catch (e) { console.error("Alertes :", e?.message || e); } }
  const l = (await coffre.alertesLister(compte.email)).map(presenter);
  const ouvertes = l.filter((a) => OUVERTS.includes(a.etat)).sort(ordre);
  return {
    alertes: ouvertes,
    closes: l.filter((a) => !OUVERTS.includes(a.etat)).sort((a, b) => b.modifie - a.modifie).slice(0, 30),
    nouvelles: ouvertes.filter((a) => a.etat === "nouvelle").length,
    par_niveau: Object.fromEntries(NIVEAUX.map((n) => [n, ouvertes.filter((a) => a.niveau === n && a.etat !== "reportee").length])),
    niveaux: NIVEAUX,
    ...(compte.droits.administration ? { regles: await reglesAlertes(coffre), jalons: JALONS.map((j) => ({ jalon: j, nom: nomJalon(j) })) } : {}),
  };
}

export async function lireHistoriqueAlerte(coffre, compte, cle) {
  const a = await coffre.alerteLire(String(cle || ""), compte.email);
  if (!a) throw new AlerteRefusee("Alerte introuvable.", 404);
  return { historique: await coffre.alertesHistorique(a.cle, compte.email) };
}

export async function agirAlerte(env, coffre, compte, corps, maintenant = Date.now()) {
  const action = String(corps?.action || "");
  if (action === "regles") {
    if (!compte.droits.administration) throw new AlerteRefusee("Accès non autorisé pour ce profil.", 403);
    const r = {};
    for (const [cle, v] of Object.entries(corps.regles || {})) {
      if (!CATEGORIES[cle] || !v || typeof v !== "object") continue;
      r[cle] = { actif: v.actif !== false, jalons: [...new Set((Array.isArray(v.jalons) ? v.jalons : CATEGORIES[cle].jalons).map(Number).filter((j) => JALONS.includes(j)))].sort((a, b) => a - b), remontee: remonteesDe(v.remontee) };
    }
    await coffre.ecrireReglage("alertes:regles", JSON.stringify(r));
    await coffre.noter(compte.email, "Règles d'alertes modifiées", Object.keys(r).join(", "));
    return {};
  }
  // chacun n'agit que sur ses propres alertes
  const a = await coffre.alerteLire(String(corps?.cle || ""), compte.email);
  if (!a) throw new AlerteRefusee("Alerte introuvable.", 404);
  const aujourdhui = jourParis(maintenant);
  const ecrire = (n, quoi, detail = "") => Promise.all([coffre.alerteEcrire({ ...a, ...n, modifie: maintenant }), coffre.alerteNoter(a.cle, compte.email, compte.email, quoi, detail)]);
  if (action === "lue") { if (a.etat === "nouvelle") await ecrire({ etat: "lue" }, "Lue"); return {}; }
  // « compte à configurer » : ni traitée ni close à la main, elle se ferme d'elle-même à l'enregistrement de la fiche
  if (a.categorie === "compte_a_configurer" && (action === "traitee" || action === "cloturer")) throw new AlerteRefusee("Cette alerte se ferme d'elle-même dès que la fiche du compte est enregistrée dans « Gérer les comptes ».", 409);
  if (action === "traitee") { if (!OUVERTS.includes(a.etat)) throw new AlerteRefusee("Cette alerte est déjà close.", 409); await ecrire({ etat: "traitee", reporte: "" }, "Traitée", propre(corps.note, 200)); return {}; }
  if (action === "cloturer") { if (!OUVERTS.includes(a.etat)) throw new AlerteRefusee("Cette alerte est déjà close.", 409); await ecrire({ etat: "cloturee", reporte: "" }, "Clôturée", propre(corps.note, 200)); return {}; }
  if (action === "reporter") {
    if (!OUVERTS.includes(a.etat)) throw new AlerteRefusee("Cette alerte est déjà close.", 409);
    const jusqu = String(corps.jusqu || "");
    if (!estJour(jusqu) || jusqu <= aujourdhui || ecart(jusqu, aujourdhui) > 30) throw new AlerteRefusee("Le report va de demain à trente jours au plus.");
    // une alerte critique ne se met pas en sommeil plus de trois jours
    if (a.niveau === "critique" && ecart(jusqu, aujourdhui) > 3) throw new AlerteRefusee("Une alerte critique se reporte de trois jours au plus.");
    await ecrire({ etat: "reportee", reporte: jusqu }, "Reportée", `jusqu'au ${jusqu}${corps.note ? ` : ${propre(corps.note, 160)}` : ""}`);
    return {};
  }
  if (action === "rouvrir") { if (OUVERTS.includes(a.etat)) return {}; await ecrire({ etat: "lue", reporte: "" }, "Rouverte"); return {}; }
  throw new AlerteRefusee("Action inconnue.");
}

export { ETATS as ETATS_ALERTE };
