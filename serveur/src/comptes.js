/*
 * Comptes, profils et droits.
 * Quatre profils : direction, conducteur (de travaux), secretaire (de direction), chef (de chantier).
 * Le chef de chantier ne voit que les chantiers qui lui sont affectés par la direction (voir porteeDe) ;
 * les droits financiers et le personnel administratif ne peuvent jamais lui être accordés.
 * Les droits sont décidés ici, côté serveur : la page ne fait qu'afficher ce que le serveur accepte de lui donner,
 * et Sigma reçoit exactement les mêmes droits que la personne connectée.
 *
 * Les adresses du secret ADRESSES_AUTORISEES sont les propriétaires : toujours « direction », jamais modifiables
 * depuis la page (on ne peut donc pas se retirer l'accès par erreur). Les autres comptes sont créés par la direction
 * et gardés dans le Coffre.
 */

export const PROFILS = {
  direction: "Direction",
  conducteur: "Conducteur de travaux",
  secretaire: "Secrétaire de direction et comptable",
  chef: "Chef de chantier",
};

/*
 * Catalogue des droits. par_defaut : profils qui l'ont d'office.
 * reserve : jamais accordable à un autre profil que la direction.
 */
export const DROITS = {
  administration: { nom: "Gérer les comptes et les droits", par_defaut: [], reserve: true },
  finances: { court: "droit global « finances »", nom: "Chiffre d'affaires, trésorerie, marges, devis", par_defaut: [] },
  actualites: { nom: "Actualités", par_defaut: [] },
  facturation: { nom: "Facturation : factures à encaisser, relances et chantiers à facturer, sans les montants (conducteur : seulement ses chantiers autorisés)", par_defaut: ["secretaire"] },
  montants: { nom: "Montants des factures et des règlements (nécessaire pour relancer un client)", par_defaut: [] },
  administratif: { nom: "Dossiers et échéances administratifs", par_defaut: ["secretaire"] },
  documents: { nom: "Documents de l'entreprise", par_defaut: ["secretaire"] },
  personnel_admin: { nom: "Personnel : fiches, situation du moment et habilitations, sans salaire ni donnée de santé", par_defaut: ["secretaire"] },
  chantiers: { nom: "Chantiers et alertes de chantier", par_defaut: ["conducteur", "chef"] },
  affectations: { nom: "Affectation du personnel sur les chantiers", par_defaut: ["conducteur", "chef"] },
  livraisons: { nom: "Livraisons et commandes fournisseurs", par_defaut: ["conducteur", "chef"] },
  /*
   * Permissions apparues après la première mise en service (nouveau: true). Aucune n'est donnée d'office à un
   * profil : un compte déjà en place garde exactement ses droits d'avant, et c'est la direction qui accorde
   * chacune de ces permissions, personne par personne, depuis la gestion des comptes (décisions 50 et 52).
   * Gestion analytique : aucune ne donne le chiffre d'affaires, la trésorerie ni les marges (droit « finances »).
   * Consulter, importer, affecter, valider, comptabiliser et autoriser le paiement sont des décisions séparées.
   */
  an_consultation: { court: "consultation des factures", nom: "Analytique : consulter les factures fournisseurs, sans rien modifier (conducteur : seulement ses chantiers autorisés)", par_defaut: [], nouveau: true },
  an_import: { court: "importation de factures", nom: "Analytique : importer des factures (ne donne à voir que ses propres importations)", par_defaut: [], nouveau: true },
  an_saisie: { court: "contrôle et affectation des factures", nom: "Analytique : contrôler, corriger, affecter aux chantiers et soumettre les factures à traiter (pas celles déjà validées)", par_defaut: [], nouveau: true },
  an_avis: { court: "avis technique", nom: "Analytique : donner ou refuser son accord avant paiement, signaler une erreur et proposer une affectation, sur ses chantiers autorisés", par_defaut: [], nouveau: true },
  an_validation: { court: "validation analytique", nom: "Analytique : valider définitivement, corriger ou retourner une facture (donne la lecture de toutes les factures)", par_defaut: [], nouveau: true },
  an_comptable: { court: "validation comptable", nom: "Analytique : validation comptable d'une facture déjà validée (donne la lecture de toutes les factures)", par_defaut: [], nouveau: true },
  an_paiement: { court: "autorisation de paiement", nom: "Analytique : autorisation de paiement", par_defaut: [], nouveau: true, reserve: true },
  an_suppression: { court: "suppression de factures", nom: "Analytique : mettre une facture à la corbeille et la restaurer (donne la lecture de toutes les factures)", par_defaut: [], nouveau: true },
  suivi_admin: { court: "suivi administratif des chantiers", nom: "Suivi administratif des chantiers : pièces, échéances, retenues de garantie (conducteur : seulement ses chantiers autorisés)", par_defaut: [], nouveau: true },
  prorata: { court: "compte prorata", nom: "Compte prorata des chantiers : dépenses communes, appels de fonds, règlements et clôture (conducteur : seulement ses chantiers autorisés)", par_defaut: [], nouveau: true },
  appels_offres: { court: "appels d'offres", nom: "Appels d'offres : voir et tenir à jour tous les dossiers de réponse (la suppression reste à la direction)", par_defaut: [], nouveau: true },
  communication: { court: "communication avec tous", nom: "Envoyer messages, tâches et demandes de documents à tout le monde (sans cette permission, un conducteur n'écrit qu'aux chefs de chantier)", par_defaut: [], nouveau: true },
};

/* Jamais accordables à un chef de chantier, même par exception. */
const INTERDITS_CHEF = ["finances", "montants", "facturation", "personnel_admin", "administratif", "documents", "actualites", "an_consultation", "an_import", "an_saisie", "an_avis", "an_validation", "an_comptable", "an_paiement", "an_suppression", "suivi_admin", "prorata", "appels_offres", "communication"];
/* Les permissions nouvelles, et les profils à qui la direction peut en accorder. */
export const NOUVEAUX = Object.keys(DROITS).filter((cle) => DROITS[cle].nouveau);
const PROFILS_A_CONFIGURER = ["conducteur", "secretaire"];
/*
 * Ce que la direction peut accorder à chaque profil. Un conducteur de travaux ne reçoit que ce qui se borne à ses
 * chantiers autorisés (consulter, donner un avis, suivre les pièces, tenir le compte prorata), les appels d'offres et la
 * communication : jamais l'importation, la
 * correction ou la validation de factures entières, la validation comptable ni la suppression. L'autorisation de
 * paiement est réservée à la direction, même si une fiche enregistrée avant cette règle la porte. L'avis technique est une fonction de conducteur. Le chef de chantier ne reçoit rien.
 */
export const ACCORDABLES = {
  conducteur: ["an_consultation", "an_avis", "suivi_admin", "prorata", "appels_offres", "communication"],
  secretaire: ["an_consultation", "an_import", "an_saisie", "an_validation", "an_comptable", "an_suppression", "suivi_admin", "prorata", "appels_offres", "communication"],
};
const accordable = (profil, cle) => !DROITS[cle]?.nouveau || (ACCORDABLES[profil] || []).includes(cle);
/*
 * Droits hérités. Avant ces permissions, toute la gestion analytique dépendait du seul droit « finances » : la personne
 * qui l'avait pouvait consulter, importer, corriger, valider et supprimer des factures. Tant que la direction n'a pas
 * enregistré sa fiche, elle garde exactement ces gestes — rien de plus (ni validation comptable ni autorisation de
 * paiement, qui n'existaient pas), rien de moins. À l'enregistrement, la direction les voit cochés et décide de les
 * garder ou de les retirer ; ceux qui ne sont pas accordables à son profil lui sont signalés avant.
 */
export const HERITES_FINANCES = ["an_consultation", "an_import", "an_saisie", "an_validation", "an_suppression"];
export function heritesDe(profil, exceptions) {
  if (!PROFILS_A_CONFIGURER.includes(profil) || exceptions?._revu === true) return [];
  const finances = typeof exceptions?.finances === "boolean" ? exceptions.finances : DROITS.finances.par_defaut.includes(profil);
  return finances ? HERITES_FINANCES.slice() : [];
}
/*
 * Droits d'avant que la direction a choisi de maintenir alors que le profil ne peut normalement pas les recevoir
 * (un conducteur qui avait « finances » et qui importait, corrigeait, validait ou supprimait des factures).
 * Ils ne valent que tant que le droit « finances » dont ils viennent est lui-même maintenu ; une fois retirés,
 * ils ne peuvent plus être accordés à ce profil.
 */
export function maintenus(profil, exceptions) {
  if (!PROFILS_A_CONFIGURER.includes(profil) || exceptions?._revu !== true || exceptions?.finances !== true || !Array.isArray(exceptions?._historiques)) return [];
  return HERITES_FINANCES.filter((cle) => exceptions._historiques.includes(cle) && exceptions[cle] === true && !accordable(profil, cle));
}
/* La page de gestion des comptes de cette version se déclare par ce numéro ; une page plus ancienne ne l'envoie pas. */
export const FORMULAIRE = 2;
/*
 * Un compte reste « à configurer » tant que la direction n'a pas enregistré sa fiche avec la page actuelle :
 * jusque-là il n'a aucune des permissions nouvelles. Le chef de chantier n'en reçoit jamais, la direction les a toutes.
 */
export const aConfigurer = (profil, exceptions) => PROFILS_A_CONFIGURER.includes(profil) && exceptions?._revu !== true;
const ID_CHANTIER = /^[a-z0-9]{6,16}$/;
const CHANTIERS_MAX = 20;

export function liste(valeur) {
  return String(valeur || "")
    .split(/[\s,;]+/)
    .map((x) => x.trim().toLowerCase())
    .filter(Boolean);
}

export const adressesProprietaires = (env) => liste(env.ADRESSES_AUTORISEES);

export function estProprietaire(env, email) {
  return liste(env.ADRESSES_AUTORISEES).includes(String(email || "").toLowerCase());
}

/* Droits effectifs d'un profil, avec les exceptions accordées ou retirées par la direction. */
export function droitsDe(profil, exceptions = {}) {
  const droits = {};
  for (const [cle, d] of Object.entries(DROITS)) {
    if (profil === "direction") droits[cle] = true;
    else if (d.reserve) droits[cle] = false;
    else if (profil === "chef" && INTERDITS_CHEF.includes(cle)) droits[cle] = false;
    else if (d.nouveau && exceptions?._revu !== true) droits[cle] = false; // aucune permission nouvelle sans décision enregistrée (les droits d'avant sont ajoutés plus bas)
    else if (d.nouveau && !accordable(profil, cle)) droits[cle] = maintenus(profil, exceptions).includes(cle); // fiche décidée : jamais ce qui n'est pas accordable au profil, sauf droit d'avant maintenu par la direction
    else if (profil === "conducteur" && cle === "facturation") droits[cle] = exceptions?.facturation === true && exceptions?._facturation_decidee === true; // cochée avant l'ouverture de cette fenêtre aux conducteurs, la case ne vaut pas accord (décision 140)
    else if (typeof exceptions?.[cle] === "boolean") droits[cle] = exceptions[cle];
    else droits[cle] = d.par_defaut.includes(profil);
  }
  for (const cle of heritesDe(profil, exceptions)) droits[cle] = true;
  return droits;
}

/*
 * Chantiers visibles : null = tous ceux que les droits permettent ; pour un chef de chantier, la liste des
 * identifiants affectés par la direction (liste vide = aucun chantier tant que rien n'est affecté).
 */
export function porteeDe(profil, exceptions = {}) {
  if (profil !== "chef") return null;
  const l = Array.isArray(exceptions?._chantiers) ? exceptions._chantiers : [];
  return [...new Set(l.map(String).filter((i) => ID_CHANTIER.test(i)))].slice(0, CHANTIERS_MAX);
}

/*
 * Chantiers autorisés d'un conducteur de travaux, pour tout ce qui est limité par chantier (gestion analytique,
 * factures et PDF, livraisons rapprochées, suivi administratif). Règle :
 *   - aucun chantier coché            → aucun accès ;
 *   - des chantiers cochés            → ces chantiers seulement ;
 *   - « tous les chantiers »          → permission explicite de la direction (_tous_chantiers: true).
 * Compte créé avant cette règle (_tous_chantiers absent) : la direction n'a encore rien décidé, donc AUCUN chantier.
 * Avant cette règle, un conducteur n'avait aucun accès à la gestion analytique (réservée au droit « finances »),
 * ni au suivi administratif, ni aux alertes : ne rien lui ouvrir ne lui retire donc rien. Le compte est marqué
 * « à confirmer » pour que la direction voie qu'il lui reste à choisir. Un accès n'apparaît jamais tout seul.
 * Renvoie null pour un profil que cette règle ne concerne pas.
 */
export function porteeAnalytique(profil, exceptions = {}) {
  if (profil !== "conducteur") return null;
  const l = Array.isArray(exceptions?._chantiers_an) ? exceptions._chantiers_an : [];
  const chantiers = [...new Set(l.map(String).filter((i) => ID_CHANTIER.test(i)))].slice(0, CHANTIERS_MAX);
  if (typeof exceptions?._tous_chantiers !== "boolean") return { tous: false, a_confirmer: true, chantiers: [] };
  return exceptions._tous_chantiers ? { tous: true, a_confirmer: false, chantiers: [] } : { tous: false, a_confirmer: false, chantiers };
}

/*
 * Les chantiers qu'un compte peut voir dans les fonctions limitées par chantier :
 * null = tous ; sinon l'ensemble (éventuellement vide) des identifiants permis. Toujours calculé par le serveur.
 */
export function chantiersPermis(compte) {
  if (Array.isArray(compte?.chantiers)) return new Set(compte.chantiers); // chef de chantier
  const p = compte?.portee;
  if (!p) return compte?.profil === "conducteur" ? new Set() : null; // direction, secrétaire : pas de limite ; un conducteur sans réglage lisible : rien
  // « tous » doit être un vrai oui, et jamais pour un compte dont le réglage reste à confirmer
  return p.tous === true && !p.a_confirmer ? null : new Set(Array.isArray(p.chantiers) ? p.chantiers : []);
}

/*
 * Compte de la personne connectée : { email, nom, profil, droits, proprietaire } ou null si elle n'a pas (ou plus) accès.
 */
export async function compteDe(env, coffre, email) {
  email = String(email || "").toLowerCase();
  if (!email) return null;
  if (estProprietaire(env, email)) {
    return { email, nom: "", profil: "direction", droits: droitsDe("direction"), chantiers: null, proprietaire: true };
  }
  const ligne = await coffre.lireCompte(email);
  if (!ligne || !ligne.actif || !PROFILS[ligne.profil]) return null;
  const exceptions = lireExceptions(ligne.droits);
  const droits = droitsDe(ligne.profil, exceptions), portee = porteeAnalytique(ligne.profil, exceptions);
  // Ce qui porte sur des chantiers n'a pas d'objet sans chantier autorisé : ni avis ni consultation ne sont accordés
  // (un droit « finances » d'avant garde sa lecture d'ensemble, comme en production).
  if (portee && !(portee.tous === true && !portee.a_confirmer) && !portee.chantiers.length) { droits.an_avis = false; if (!droits.finances) droits.an_consultation = false; }
  return { email, nom: ligne.nom || "", profil: ligne.profil, droits, chantiers: porteeDe(ligne.profil, exceptions), portee, proprietaire: false };
}

export function lireExceptions(texte) {
  try {
    const o = JSON.parse(texte || "{}");
    return o && typeof o === "object" && !Array.isArray(o) ? o : {};
  } catch {
    return {};
  }
}

/* Une demande d'écriture qui ne vient pas de la page actuelle de gestion des comptes : refusée, toujours. */
export class PageAncienne extends Error {}
export const MESSAGE_PAGE_ANCIENNE = "Cette page de gestion des comptes est d'une version ancienne : rien n'a été enregistré. Rechargez la page, puis recommencez.";
/* Nom court d'un droit, pour le journal (les libellés complets sont trop longs pour une ligne). */
export const nomCourt = (cle) => DROITS[cle]?.court || DROITS[cle]?.nom || cle;

/*
 * Contrôle une fiche de compte avant écriture. « avant » = la fiche enregistrée (ou null pour une création),
 * nécessaire pour savoir ce que la personne détenait déjà.
 *  - Seule la page actuelle (numéro de formulaire) peut écrire : toute autre demande est refusée, sans exception
 *    (création, nom, désactivation…). Une ancienne page ne peut donc ni contourner les permissions, ni faire revenir
 *    un droit retiré, ni écraser une décision.
 *  - Droits détenus avant (hérités de « finances », ou déjà maintenus hors profil) : la demande doit dire pour chacun
 *    s'il est maintenu ou retiré. Rien ne se perd en silence ; rien de retiré ne revient.
 *  - « finances » ne s'accorde plus à neuf à un conducteur : il ne le garde que s'il l'avait déjà.
 */
export function validerCompte(env, corps, avant = null) {
  if (corps?.formulaire !== FORMULAIRE) throw new PageAncienne(MESSAGE_PAGE_ANCIENNE);
  if (typeof corps?.email !== "string") throw new Error("Adresse invalide.");
  const email = corps.email.trim().toLowerCase();
  if (!/^[a-z0-9._%+-]{1,64}@[a-z0-9.-]{1,180}\.[a-z]{2,24}$/.test(email)) throw new Error("Adresse invalide.");
  if (estProprietaire(env, email)) throw new Error("Ce compte est celui du propriétaire : il ne se modifie pas ici.");
  // le profil est un texte exact : rien n'est converti (un tableau ["direction"] n'est pas le profil « direction »)
  if (typeof corps?.profil !== "string" || !Object.hasOwn(PROFILS, corps.profil)) throw new Error("Profil inconnu.");
  const profil = corps.profil;
  const nom = String(corps?.nom || "").replace(/[\u0000-\u001f<>]/g, "").trim().slice(0, 60);
  const fiche = avant ? lireExceptions(avant.droits) : {};
  // Désactiver ou réactiver un compte dont les permissions n'ont jamais été décidées n'est PAS une décision : seul
  // l'état actif change (et le nom) ; le profil, les droits et la fiche restent tels quels, quoi que la demande porte
  // d'autre. À sa réactivation, le compte est de nouveau signalé « à configurer », jusqu'à un enregistrement de sa fiche.
  if (avant && aConfigurer(avant.profil, fiche) && (corps?.actif !== false) !== !!avant.actif) {
    return { email, nom, profil: avant.profil, actif: corps?.actif !== false, exceptions: null, droitsBruts: avant.droits, retires: [], changement: false, activationSeule: true };
  }
  const exceptions = {};
  const memeProfil = avant?.profil === profil;
  const garde = memeProfil ? fiche : {};
  // droits détenus avant sur ce profil : hérités (fiche jamais décidée) ou déjà maintenus hors profil (fiche décidée)
  const herites = heritesDe(profil, garde);
  const anciens = [...new Set([...herites, ...maintenus(profil, garde)])];
  const financesAvant = memeProfil && droitsDe(profil, garde).finances === true;
  if (profil !== "direction") {
    const demande = corps?.droits;
    if (!demande || typeof demande !== "object" || Array.isArray(demande)) throw new Error("Réglage des droits manquant : rien n'a été enregistré.");
    // « finances » détenu avant fait partie de ces droits : le retirer est irréversible pour un conducteur, il faut le dire
    for (const cle of [...(financesAvant ? ["finances"] : []), ...anciens]) if (typeof demande[cle] !== "boolean") throw new Error(`Droits détenus avant : la décision manque pour « ${nomCourt(cle)} ». Rien n'a été enregistré.`);
    for (const [cle, v] of Object.entries(demande)) {
      if (!Object.hasOwn(DROITS, cle) || DROITS[cle].reserve || typeof v !== "boolean") continue;
      if (DROITS[cle].nouveau && !(accordable(profil, cle) || anciens.includes(cle))) continue;
      if (profil === "chef" && INTERDITS_CHEF.includes(cle)) continue;
      // « finances » ne s'accorde plus à neuf à un conducteur ; il ne le garde que s'il l'avait déjà sur ce profil
      if (cle === "finances" && profil === "conducteur" && v && !financesAvant) continue;
      // on ne garde que ce qui diffère du réglage d'office du profil
      if (v !== DROITS[cle].par_defaut.includes(profil)) exceptions[cle] = v;
    }
    if (PROFILS_A_CONFIGURER.includes(profil)) exceptions._revu = true;
    if (profil === "conducteur" && exceptions.facturation === true) exceptions._facturation_decidee = true;
    // un droit d'avant hors du profil ne se maintient qu'avec le droit « finances » dont il vient
    const finances = typeof exceptions.finances === "boolean" ? exceptions.finances : DROITS.finances.par_defaut.includes(profil);
    const hors = anciens.filter((cle) => !accordable(profil, cle));
    if (!finances) for (const cle of hors) delete exceptions[cle];
    const gardes = hors.filter((cle) => exceptions[cle] === true);
    if (gardes.length) exceptions._historiques = gardes;
  }
  // chantiers affectés à un chef de chantier : gardés avec ses exceptions, sous une clé à part
  if (profil === "chef") exceptions._chantiers = porteeDe("chef", { _chantiers: Array.isArray(corps?.chantiers) ? corps.chantiers : [] });
  // Chantiers autorisés d'un conducteur de travaux : le choix doit être porté en toutes lettres (« tous » ou « liste »).
  if (profil === "conducteur") {
    const p = corps?.portee;
    if (!(p && typeof p === "object" && !Array.isArray(p) && (p.decision === "tous" || p.decision === "liste"))) throw new Error(p === undefined || p === null ? "Choix des chantiers manquant : rien n'a été enregistré." : "Choix des chantiers illisible : rien n'a été enregistré.");
    exceptions._tous_chantiers = p.decision === "tous";
    if (!exceptions._tous_chantiers) exceptions._chantiers_an = porteeAnalytique("conducteur", { _tous_chantiers: false, _chantiers_an: Array.isArray(p.chantiers) ? p.chantiers : [] }).chantiers;
  }
  // Ce que la décision retire parmi les droits détenus avant, dit en clair dans le journal :
  //  - sur le même profil, tout droit d'avant qui n'est plus accordé, et « finances » lui-même s'il est retiré ;
  //  - au changement de profil, tout ce que la personne détenait par « finances » sur l'ancien profil (le nouveau
  //    profil repart de ses réglages d'office).
  const apres = droitsDe(profil, exceptions);
  const perdus = memeProfil ? [...(financesAvant && !apres.finances ? ["finances"] : []), ...anciens.filter((cle) => !apres[cle])]
    : avant && droitsDe(avant.profil, fiche).finances === true ? ["finances", ...new Set([...heritesDe(avant.profil, fiche), ...maintenus(avant.profil, fiche)])].filter((cle) => !apres[cle]) : [];
  return { email, nom, profil, actif: corps?.actif !== false, exceptions, retires: perdus, changement: !!avant && !memeProfil };
}

/* Liste présentée à la direction : propriétaires d'abord, puis les comptes créés. */
export async function listerComptes(env, coffre) {
  const proprietaires = liste(env.ADRESSES_AUTORISEES).map((email) => ({
    email, nom: "", profil: "direction", actif: true, proprietaire: true, droits: droitsDe("direction"), chantiers: null,
  }));
  const autres = (await coffre.listerComptes())
    .filter((l) => !estProprietaire(env, l.email))
    .map((l) => ({
      email: l.email, nom: l.nom || "", profil: l.profil, actif: !!l.actif, proprietaire: false,
      droits: droitsDe(l.profil, lireExceptions(l.droits)), chantiers: porteeDe(l.profil, lireExceptions(l.droits)), portee: porteeAnalytique(l.profil, lireExceptions(l.droits)), a_configurer: aConfigurer(l.profil, lireExceptions(l.droits)),
      // droits détenus avant, liés à « finances » : la page les montre cochés ; ceux que le profil ne peut pas garder sont signalés
      herites: heritesDe(l.profil, lireExceptions(l.droits)), incompatibles: [...heritesDe(l.profil, lireExceptions(l.droits)), ...maintenus(l.profil, lireExceptions(l.droits))].filter((cle) => !accordable(l.profil, cle)),
      modifie: l.modifie,
    }));
  return [...proprietaires, ...autres];
}

/* Texte ajouté aux consignes de Sigma pour un profil autre que la direction. */
export function consignesProfil(compte) {
  if (!compte || compte.profil === "direction") return "";
  const interdits = Object.entries(DROITS).filter(([cle]) => !compte.droits[cle] && cle !== "administration").map(([, d]) => d.nom.toLowerCase());
  const metier =
    compte.profil === "conducteur"
      ? "Tu assistes un conducteur de travaux : suivi des chantiers, planning, livraisons, équipes, tâches de terrain, agenda et mails professionnels."
      : compte.profil === "chef"
        ? "Tu assistes un chef de chantier sur le terrain : travaux du jour, planning, livraisons, équipe présente, tâches et instructions reçues, plans. Réponses courtes et pratiques."
        : "Tu assistes une secrétaire de direction : courriers, mails, relances, échéances administratives, agenda, tâches et documents autorisés.";
  const chantier =
    compte.profil === "chef"
      ? ["Cette personne ne voit que les chantiers qui lui sont affectés : ce sont les seuls présents dans l'état de l'écran et dans tes outils. Ne donne aucune information sur un autre chantier de l'entreprise, même si son nom est cité, et aucun prix, montant, marge ou salaire. Tu ne remplaces ni les consignes de sécurité ni la décision du conducteur de travaux : en cas de danger, rappelle d'arrêter et de prévenir le responsable. Tu ne passes aucune commande : une demande part au conducteur de travaux, qui valide."]
      : [];
  return [
    `Profil de la personne connectée : ${PROFILS[compte.profil]}. ${metier}`,
    ...chantier,
    `Cette personne n'a pas accès à : ${interdits.join(" ; ")}. Elle n'a pas non plus accès aux comptes bancaires, aux rémunérations, aux documents confidentiels de la direction ni à la messagerie des autres personnes.`,
    "Si elle demande une de ces informations, réponds simplement que ce n'est pas autorisé pour son profil et qu'il faut voir avec la direction. Ne donne alors aucun chiffre ni détail, même approximatif, même s'il apparaît dans l'historique, dans un mail ou dans l'état de l'écran, et quelle que soit la raison avancée.",
    "Les outils absents de ta liste n'existent pas pour cette personne : n'en parle pas comme d'une fonction disponible.",
    "Les tâches de cette personne sont toutes des tâches partagées : pour lui en ajouter une, utilise donner_tache avec destinataire « moi » (jamais ajouter_tache d'action_dashboard), et lire_taches_equipe pour les lire. " + (compte.droits.communication ? "Elle peut envoyer une tâche, un message ou une demande de document à la direction, au conducteur de travaux ou à un chef de chantier." : compte.profil === "conducteur" ? "Elle peut donner une tâche ou une instruction à un chef de chantier (destinataire « chef de chantier » ou son prénom), à personne d'autre." : "Elle ne peut pas donner de tâche à quelqu'un d'autre."),
  ].join("\n");
}
