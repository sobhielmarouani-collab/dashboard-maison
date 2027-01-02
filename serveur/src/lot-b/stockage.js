import { adressesProprietaires, chantiersPermis, droitsDe, lireExceptions, porteeAnalytique, porteeDe } from "../comptes.js";
import { estEssai } from "../essai.js";
import { creerRegistreEquipes, memeNom, simple } from "./equipes.js";
import { creerRegistreRapports } from "./rapports.js";
import { creerRegistrePointages, chantiersPointageFictifs, modifiable, supprimee } from "./pointages.js";
import { creerRegistreSignalements } from "./signalements.js";
import { creerRegistreAvancement, lotsFictifs } from "./avancement.js";

export const BASE_LOT_B = "recette-lot-b";
export const lotBActif = env => env.MODE_TEST === "1" && env.BASE_ESSAI === BASE_LOT_B;
// Hors de l'essai, les modules de chantier restent fermés tant que le réglage MODULES_CHANTIER ne vaut pas « 1 ».
export const modulesChantier = env => estEssai(env) ? lotBActif(env) : env.MODULES_CHANTIER === "1";
export const ROUTES_LOT_B = {
  "/rapports-lot-b": ["GET", "POST"],
  "/pointages-lot-b": ["GET", "POST"],
  "/signalements-lot-b": ["GET", "POST"],
  "/avancement-lot-c": ["GET", "POST"],
  "/equipes-lot-b": ["GET", "POST"],
};

export function preparerStockageLotB(sql) {
  sql.exec(`
    CREATE TABLE IF NOT EXISTS lot_b_documents (
      module TEXT NOT NULL, identifiant TEXT NOT NULL, segment INTEGER NOT NULL, contenu TEXT NOT NULL,
      PRIMARY KEY (module, identifiant, segment)
    )
  `);
}

function lire(sql, module) {
  const textes = new Map();
  for (const l of sql.exec("SELECT identifiant, contenu FROM lot_b_documents WHERE module = ? ORDER BY identifiant, segment", module)) {
    if (!textes.has(l.identifiant)) textes.set(l.identifiant, []);
    textes.get(l.identifiant).push(l.contenu);
  }
  return new Map([...textes].map(([id, segments]) => [id, JSON.parse(segments.join(""))]));
}

/*
 * Les photos sont rangées à part : un rapport n'en garde que la référence. Sinon chaque lecture de la liste
 * rapporterait toutes les photos, et dépasserait vite ce que la base peut renvoyer en une fois.
 */
const photosDans = sql => ({
  rangerPhoto(photo) {
    const id = "photo:" + crypto.randomUUID();
    ecrire(sql, "photos", new Map(), [[id, photo]]);
    return id;
  },
  lirePhoto: id => JSON.parse(sql.exec("SELECT contenu FROM lot_b_documents WHERE module = 'photos' AND identifiant = ? ORDER BY segment", id).toArray().map(l => l.contenu).join("")),
  oublierPhoto: id => { sql.exec("DELETE FROM lot_b_documents WHERE module = 'photos' AND identifiant = ?", id); },
});

function ecrire(sql, module, avant, apres) {
  for (const [id, doc] of apres) {
    const texte = JSON.stringify(doc);
    if (JSON.stringify(avant.get(id)) === texte) continue;
    sql.exec("DELETE FROM lot_b_documents WHERE module = ? AND identifiant = ?", module, id);
    for (let i = 0, segment = 0; i < texte.length; segment++) {
      let fin = Math.min(i + 250_000, texte.length);
      if (fin < texte.length && /[\uD800-\uDBFF]/.test(texte[fin - 1])) fin--;
      sql.exec("INSERT INTO lot_b_documents (module, identifiant, segment, contenu) VALUES (?, ?, ?, ?)",
        module, id, segment, texte.slice(i, fin));
      i = fin;
    }
  }
}

/*
 * Les chantiers sont ceux de la liste commune ; l'équipe et les lots viennent de la fiche tenue dans SIGMA.
 * Un chantier terminé reste lisible mais ne reçoit plus rien de neuf (« ferme »). Retiré de la liste, il reste montré
 * tant que des documents s'y rattachent : des heures pointées ne disparaissent pas avec une ligne. Son dernier nom connu
 * est noté à chaque écriture d'un module (« noms »).
 */
function listeCommune(coffre, cle) {
  let liste = null;
  try { liste = JSON.parse(coffre.lirePartage(cle)?.valeur ?? "[]"); } catch { /* traitée comme illisible */ }
  return Array.isArray(liste) && liste.every(l => l && typeof l === "object") ? liste : null;
}
function chantiersDe(coffre, liste, noms, documents) {
  const fiches = lire(coffre.sql, "equipes");
  const sites = liste.map(c => {
    const fiche = fiches.get(c.id);
    const fictif = lotBActif(coffre.env) && c.nom?.startsWith("[ESSAI] ") ? chantiersPointageFictifs.find(f => f.id === c.id) : null;
    return { id: c.id, nom: c.nom, avancement: c.avancement ?? 0, ferme: c.statut === "termine", configure: !!fiche,
      equipe: fiche?.equipe ?? fictif?.equipe ?? [], lots: fiche?.lots ?? (fictif && lotsFictifs[c.id]) ?? [] };
  });
  const retires = new Set(documents.filter(d => !supprimee(d)).map(d => d.chantier).filter(id => id && !liste.some(c => c.id === id)));
  return [...sites, ...[...retires].map(id => ({ id, nom: (noms.get(id)?.nom ?? fiches.get(id)?.nom ?? "Chantier") + " (retiré de la liste)",
    avancement: 0, ferme: true, configure: true, equipe: [], lots: [] }))];
}

function porteeCompte(compte, sites, module) {
  if (module === "equipes" && compte.profil === "direction") return sites.map(c => c.id);
  if (module === "equipes" && compte.profil !== "conducteur") return null;
  if (compte.profil === "secretaire") {
    return module === "pointages" && compte.droits.personnel_admin ? sites.map(c => c.id) : null;
  }
  if (!["chef", "conducteur"].includes(compte.profil) || !compte.droits.chantiers) return null;
  const permis = chantiersPermis(compte);
  // Pour ce nouveau module, un accès historique implicite ne vaut pas affectation.
  if (compte.profil === "conducteur" && (!compte.portee || compte.portee.a_confirmer)) return [];
  return sites.filter(c => !permis || permis.has(c.id)).map(c => c.id);
}

// chaque module ne reçoit que ce dont son écran a besoin
const CHAMPS = { rapports: [], signalements: [], pointages: ["equipe", "configure"], avancement: ["avancement", "lots"], equipes: ["equipe", "lots"] };
// les adresses servent aux contrôles du serveur : les pages reçoivent le nom de l'auteur
const sansAdresses = ({ auteur, historique, controlePar, verificationPar, ...doc }, noms) => {
  const nomme = (cle, email) => email && { [cle]: noms.get(email) || "Compte supprimé" };
  return { ...doc, nomAuteur: noms.get(auteur) || "Compte supprimé", ...nomme("nomControle", controlePar), ...nomme("nomVerification", verificationPar),
    ...(historique && { historique: historique.map(({ acteur, par, de, ...h }) => ({ ...h, ...nomme("nomPar", par), ...nomme("nomDe", de) })) }) };
};

// Comptes actifs d'un profil affectés à un chantier. Les comptes sont lus une fois par demande.
function destinatairesDe(coffre, sites) {
  let comptes;
  return (chantier, profil = "conducteur") => (comptes ??= coffre.listerComptes().filter(l => l.actif && ["chef", "conducteur"].includes(l.profil)).map(l => {
    const exceptions = lireExceptions(l.droits);
    return { email: l.email, profil: l.profil, sites: porteeCompte({ profil: l.profil, droits: droitsDe(l.profil, exceptions),
      portee: porteeAnalytique(l.profil, exceptions), chantiers: porteeDe(l.profil, exceptions) }, sites, "rapports") ?? [] };
  })).filter(l => l.profil === profil && l.sites.includes(chantier)).map(l => l.email);
}

// profil de la personne que cette feuille attend, quand plus personne ne tient ce rôle sur le chantier
function manquant(feuille, destinataires) {
  const attendu = feuille.controleTerrain && feuille.etat === "transmis" ? "conducteur" : modifiable(feuille) ? "chef" : null;
  return attendu && !destinataires(feuille.chantier, attendu).length ? attendu : null;
}

function avertir(coffre, emails, texte) {
  for (const email of emails) coffre.creerAvis(email, texte.length > 300 ? texte.slice(0, 299) + "…" : texte);
}
function avertirDirection(coffre, texte) {
  const directions = coffre.listerComptes().filter(l => l.actif && l.profil === "direction").map(l => l.email);
  avertir(coffre, new Set([...adressesProprietaires(coffre.env), ...directions]), texte);
}

/*
 * Un compte désactivé ou changé d'affectation peut laisser des pointages sans personne pour les traiter : la Direction
 * l'apprend à ce moment. Le changement de compte passe avant tout : il n'échoue jamais à cause de cet avis. Un avis qui
 * n'a pas pu partir est noté, avec ce que la Direction savait déjà, et repris à la demande suivante.
 */
const AVIS_MANQUES = "avis-pointages";
const GESTES = { transmis: "à contrôler", renvoye: "à corriger", brouillon: "à terminer" };
const sansBloquer = geste => { try { return geste(); } catch (e) { console.log("Pointages en attente non relus :", e.message); return null; } };

function orphelins(coffre) {
  const liste = listeCommune(coffre, "chantiers"), feuilles = [...lire(coffre.sql, "pointages").values()], groupes = new Map();
  if (!liste) throw Error("liste des chantiers illisible");
  if (!feuilles.length) return groupes;
  const sites = chantiersDe(coffre, liste, lire(coffre.sql, "noms"), feuilles), destinataires = destinatairesDe(coffre, sites);
  for (const f of feuilles) {
    const profil = manquant(f, destinataires);
    if (!profil) continue;
    const cle = f.etat + "/" + f.chantier;
    groupes.set(cle, { profil, geste: GESTES[f.etat], nom: sites.find(s => s.id === f.chantier).nom, nombre: (groupes.get(cle)?.nombre ?? 0) + 1 });
  }
  return groupes;
}

// Avant la première lecture, les brouillons déjà sans Chef n'ont jamais été annoncés : ils sont dus, une fois (« brouillons »).
function avisManques(coffre) {
  const notes = lire(coffre.sql, AVIS_MANQUES);
  return notes.get("departs") ?? (notes.has("brouillons") ? undefined : [...orphelins(coffre).keys()].filter(cle => !cle.startsWith("brouillon/")));
}
function signalerOrphelins(coffre, connus) {
  try {
    coffre.ctx.storage.transactionSync(() => {
      for (const [cle, { profil, geste, nom, nombre }] of orphelins(coffre)) if (!connus.includes(cle)) {
        avertirDirection(coffre, `${nom} : ${nombre} ${nombre > 1 ? "pointages" : "pointage"} ${geste}, mais plus aucun ${profil === "chef" ? "Chef" : "Conducteur"} n'est affecté à ce chantier.`);
      }
      coffre.sql.exec("DELETE FROM lot_b_documents WHERE module = ? AND identifiant = 'departs'", AVIS_MANQUES);
      ecrire(coffre.sql, AVIS_MANQUES, lire(coffre.sql, AVIS_MANQUES), [["brouillons", true]]);
    });
  } catch (e) {
    console.log("Avis de départ à reprendre :", e.message);
    // une note déjà en attente n'est remplacée que si la nouvelle est bien écrite
    coffre.ctx.storage.transactionSync(() => ecrire(coffre.sql, AVIS_MANQUES, new Map(), [["departs", connus]]));
  }
}

export function surveillerPointages(coffre, changer) {
  const avant = sansBloquer(() => [...orphelins(coffre).keys()]), manques = sansBloquer(() => avisManques(coffre));
  const resultat = changer();
  // un avis encore dû reste dû ; ce qui n'a pas pu être lu avant le changement est tenu pour inconnu de la Direction
  sansBloquer(() => signalerOrphelins(coffre, (avant ?? []).filter(cle => !manques || manques.includes(cle))));
  return resultat;
}

// Un pointage ne doit jamais attendre quelqu'un sans que personne le sache. Ce que rend la fonction s'ajoute à la réponse, pas à la feuille.
function prevenirPointage(coffre, action, donnees, sites, destinataires) {
  const { auteur, chantier, date, historique } = donnees;
  if (!["renvoyer", "transmettre"].includes(action)) return {};
  const feuille = `Pointage du ${date.split("-").reverse().join("/")}, ${sites.find(s => s.id === chantier).nom}`;
  if (manquant(donnees, destinataires)) {
    avertirDirection(coffre, feuille + (action === "renvoyer"
      ? " : à corriger, mais aucun Chef n'est affecté à ce chantier." : " : à contrôler, mais aucun Conducteur n'est affecté à ce chantier."));
    return { personne: true };
  }
  const chefs = action === "renvoyer" ? destinataires(chantier, "chef") : [];
  if (chefs.length) avertir(coffre, chefs.includes(auteur) ? [auteur] : chefs, feuille + ", à corriger : " + historique.at(-1).motif);
  return {};
}

export function traiterLotB(coffre, compte, chemin, methode, corps) {
  const module = chemin.split("-")[0].slice(1);
  const executer = () => {
    const avant = lire(coffre.sql, module);
    const liste = listeCommune(coffre, "chantiers");
    if (!liste) return { status: 500, data: { message: "La liste des chantiers est illisible sur le serveur. Rien n'a été modifié : prévenez le responsable de Sigmabat." } };
    const nomsConnus = lire(coffre.sql, "noms");
    const sites = chantiersDe(coffre, liste, nomsConnus, ["avancement", "equipes"].includes(module) ? [] : [...avant.values()]);
    const autorises = porteeCompte(compte, sites, module);
    if (!autorises) return { status: 403, data: { message: "Accès au lot B refusé." } };
    const contexte = {
      ...photosDans(coffre.sql),
      chantiers: sites.map(s => Object.fromEntries(["id", "nom", "ferme", ...CHAMPS[module]].map(c => [c, s[c]]))),
      portee: () => autorises,
      profil: () => compte.profil,
      controleTerrain: true,
      destinataires: destinatairesDe(coffre, sites),
    };
    const copie = methode === "POST" ? structuredClone([...avant]) : [...avant];
    let registre;
    if (module === "rapports") {
      const valeurs = copie.map(([, doc]) => doc);
      const pointages = creerRegistrePointages([...lire(coffre.sql, "pointages")]);
      registre = creerRegistreRapports(pointages.effectifsPour, {
        rapports: valeurs.filter(doc => "chantier" in doc),
        avis: valeurs.filter(doc => "destinataire" in doc),
      }, contexte);
    } else if (module === "avancement") {
      registre = creerRegistreAvancement(copie, { ...contexte, fixerAvancement: (id, avancement) => coffre.ecrirePartage("chantiers",
        JSON.stringify(JSON.parse(coffre.lirePartage("chantiers").valeur).map(c => c.id === id ? { ...c, avancement } : c)), compte.email) });
    } else if (module === "equipes") {
      const planning = listeCommune(coffre, "planning") ?? [];
      registre = creerRegistreEquipes(copie, { ...contexte,
        lotsDuPlanning: nom => planning.filter(p => simple(p.chantier) === simple(nom)).map(p => String(p.lot ?? "")).filter((lot, i, lots) => lot && lots.findIndex(x => memeNom(x, lot)) === i),
        // renvoyée au Chef, elle n'attend plus personne ici : elle reste avec le lot retiré
        propositionOuverte: (chantier, lot) => { const p = lire(coffre.sql, "avancement").get(chantier + "/" + lot)?.proposition; return !!p && !p.renvoi; },
        tracer: detail => coffre.noter(compte.email, "Équipe et lots modifiés", detail) });
    } else {
      registre = module === "pointages" ? creerRegistrePointages(copie, contexte) : creerRegistreSignalements(copie, contexte);
    }
    const resultat = registre.traiter(compte.email, methode, corps);
    if (methode === "POST" && resultat.status < 300) {
      const etat = registre.exporter();
      const documents = module === "rapports" ? [...etat.rapports, ...etat.avis].map(doc => [doc.id, doc]) : etat;
      ecrire(coffre.sql, module, avant, documents);
      ecrire(coffre.sql, "noms", nomsConnus, liste.map(c => [c.id, { nom: c.nom }]));
      if (module === "pointages") resultat.data = { ...resultat.data, ...prevenirPointage(coffre, corps.action, resultat.data, sites, contexte.destinataires) };
    }
    if (module === "pointages" && methode === "GET" && resultat.status < 300 && compte.profil !== "chef") {
      resultat.data.feuilles = resultat.data.feuilles.map(f => { const personne = manquant(f, contexte.destinataires); return personne ? { ...f, manque: personne } : f; });
    }
    if (resultat.status < 300) {
      const noms = new Map(coffre.listerComptes().map(l => [l.email, l.nom]));
      for (const cle of ["feuilles", "rapports", "signalements"]) if (resultat.data[cle]) resultat.data[cle] = resultat.data[cle].map(d => sansAdresses(d, noms));
      if (resultat.data.auteur) return { ...resultat, data: sansAdresses(resultat.data, noms) };
    }
    return resultat;
  };
  if (module === "pointages") sansBloquer(() => { const manques = avisManques(coffre); if (manques) signalerOrphelins(coffre, manques); });
  return methode === "POST" ? coffre.ctx.storage.transactionSync(executer) : executer();
}
