import { chantiersPermis, droitsDe, porteeAnalytique } from "../comptes.js";
import { estEssai } from "../essai.js";
import { creerRegistreEquipes, simple } from "./equipes.js";
import { creerRegistreRapports } from "./rapports.js";
import { creerRegistrePointages, chantiersPointageFictifs } from "./pointages.js";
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
 * tant que des documents s'y rattachent : des heures pointées ne disparaissent pas avec une ligne.
 */
function chantiersDe(coffre, documents) {
  const fiches = lire(coffre.sql, "equipes");
  const liste = JSON.parse(coffre.lirePartage("chantiers")?.valeur ?? "[]");
  const sites = liste.map(c => {
    const fiche = fiches.get(c.id);
    const fictif = lotBActif(coffre.env) && c.nom?.startsWith("[ESSAI] ") ? chantiersPointageFictifs.find(f => f.id === c.id) : null;
    return { id: c.id, nom: c.nom, avancement: c.avancement ?? 0, ferme: c.statut === "termine", configure: !!fiche,
      equipe: fiche?.equipe ?? fictif?.equipe ?? [], lots: fiche?.lots ?? (fictif && lotsFictifs[c.id]) ?? [] };
  });
  const retires = new Set(documents.map(d => d.chantier).filter(id => id && !liste.some(c => c.id === id)));
  return [...sites, ...[...retires].map(id => ({ id, nom: (fiches.get(id)?.nom ?? "Chantier") + " (retiré de la liste)",
    avancement: 0, ferme: true, configure: true, equipe: [], lots: [] }))];
}

function porteeCompte(compte, sites, module) {
  if (module === "equipes" && compte.profil === "direction") return sites.map(c => c.id);
  if (module === "equipes" && compte.profil !== "conducteur") return null;
  if (compte.profil === "secretaire") {
    return module === "pointages" && compte.droits.personnel_admin ? sites.map(c => c.id) : null;
  }
  if (module === "pointages" && compte.profil !== "chef") return null;
  if (!["chef", "conducteur"].includes(compte.profil) || !compte.droits.chantiers) return null;
  const permis = chantiersPermis(compte);
  // Pour ce nouveau module, un accès historique implicite ne vaut pas affectation.
  if (compte.profil === "conducteur" && (!compte.portee || compte.portee.a_confirmer)) return [];
  return sites.filter(c => !permis || permis.has(c.id)).map(c => c.id);
}

export function traiterLotB(coffre, compte, chemin, methode, corps) {
  const module = chemin.split("-")[0].slice(1);
  const executer = () => {
    const avant = lire(coffre.sql, module);
    const sites = chantiersDe(coffre, ["avancement", "equipes"].includes(module) ? [] : [...avant.values()]);
    const autorises = porteeCompte(compte, sites, module);
    if (!autorises) return { status: 403, data: { message: "Accès au lot B refusé." } };
    const contexte = {
      ...photosDans(coffre.sql),
      // rapports et signalements n'ont pas besoin des noms de l'équipe : ils ne partent pas
      chantiers: ["rapports", "signalements"].includes(module) ? sites.map(({ id, nom, ferme }) => ({ id, nom, ferme })) : sites,
      portee: () => autorises,
      profil: () => compte.profil,
      destinataires: chantier => coffre.listerComptes().filter(l => {
        if (!l.actif || l.profil !== "conducteur") return false;
        const exceptions = JSON.parse(l.droits || "{}");
        const droits = droitsDe(l.profil, exceptions);
        const portee = porteeAnalytique(l.profil, exceptions);
        return porteeCompte({ profil: l.profil, droits, portee }, sites, "rapports")?.includes(chantier);
      }).map(l => l.email),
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
      const planning = JSON.parse(coffre.lirePartage("planning")?.valeur ?? "[]");
      registre = creerRegistreEquipes(copie, { ...contexte,
        lotsDuPlanning: nom => [...new Map(planning.filter(p => simple(p.chantier) === simple(nom)).map(p => [simple(p.lot), p.lot])).values()],
        propositionOuverte: (chantier, lot) => !!lire(coffre.sql, "avancement").get(chantier + "/" + lot)?.proposition,
        tracer: detail => coffre.noter(compte.email, "Équipe et lots modifiés", detail) });
    } else {
      registre = module === "pointages" ? creerRegistrePointages(copie, contexte) : creerRegistreSignalements(copie, contexte);
    }
    const resultat = registre.traiter(compte.email, methode, corps);
    if (methode === "GET" && resultat.status === 200) {
      const noms = new Map(coffre.listerComptes().map(l => [l.email, l.nom]));
      for (const cle of ["feuilles", "rapports", "signalements"]) {
        if (resultat.data[cle]) resultat.data[cle] = resultat.data[cle].map(d => ({ ...d, nomAuteur: noms.get(d.auteur) || "Compte supprimé" }));
      }
    }
    if (methode === "POST" && resultat.status < 300) {
      const etat = registre.exporter();
      const documents = module === "rapports" ? [...etat.rapports, ...etat.avis].map(doc => [doc.id, doc]) : etat;
      ecrire(coffre.sql, module, avant, documents);
    }
    return resultat;
  };
  return methode === "POST" ? coffre.ctx.storage.transactionSync(executer) : executer();
}
