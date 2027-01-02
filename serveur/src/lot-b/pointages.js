import { doublon, memeNom, nomValide, texte } from "./equipes.js";

const PERSONNES_MAX = 60;
export const chantiersPointageFictifs = [
  { id: "essaiaaa0001", nom: "[ESSAI] Résidence Alpha", equipe: ["Lina Essai", "Hugo Essai", "Maya Essai"] },
  { id: "essaiaaa0002", nom: "[ESSAI] Clos Bêta", equipe: ["Noa Essai"] },
];
const affectations = { chef1: chantiersPointageFictifs[0].id, chef2: chantiersPointageFictifs[1].id };
// les feuilles de l'essai saisies avant les équipes réelles n'ont pas de noms : ce sont ceux de l'équipe fictive
const nomsDe = f => f.equipe ?? chantiersPointageFictifs.find(c => c.id === f.chantier)?.equipe ?? [];
/*
 * Les noms sont figés dans chaque feuille : changer l'équipe ne déplace jamais des heures d'une personne à l'autre.
 * Une feuille encore modifiable suit l'équipe du jour, et garde toute autre personne à qui des heures sont déjà notées.
 * Un nom dont seuls les majuscules ou les accents ont été corrigés reste la même personne. Notée deux fois avec des heures,
 * elle garde deux lignes (« Ana », « Ana (2) ») : au Chef de dire laquelle est bonne, rien n'est additionné ni effacé d'office.
 */
function personnesDe(feuille, site) {
  const notees = [];
  for (const [i, ancien] of (feuille ? nomsDe(feuille) : []).entries()) {
    const minutes = feuille.lignes[i], connu = site.equipe.find(n => memeNom(n, ancien));
    if (!connu && !(minutes > 0)) continue;
    const nom = connu ?? ancien, deja = notees.find(p => memeNom(p.nom, nom));
    if (!deja) notees.push({ nom, minutes });
    else if (!(deja.minutes > 0)) deja.minutes = minutes;
    else if (minutes > 0) {
      let n = 2;
      const suivant = () => nom.slice(0, 54) + " (" + n + ")";
      while ([...site.equipe, ...nomsDe(feuille), ...notees.map(p => p.nom)].some(x => memeNom(x, suivant()))) n++;
      notees.push({ nom: suivant(), minutes });
    }
  }
  return [...notees, ...site.equipe.filter(nom => !notees.some(p => p.nom === nom)).map(nom => ({ nom, minutes: null }))];
}
const jourValide = date => {
  const jour = new Date(date + "T12:00:00Z");
  return typeof date === "string" && /^\d{4}-\d{2}-\d{2}$/.test(date) && Number.isFinite(+jour) && jour.toISOString().slice(0, 10) === date;
};
export const modifiable = f => ["brouillon", "renvoye"].includes(f.etat);
/*
 * Un brouillon supprimé perd ses heures et ses noms, mais garde sa version : un écran resté ouvert sur l'ancien
 * brouillon ne peut pas écraser celui qui serait recommencé pour le même jour. Les deux listes vides servent aux
 * versions d'avant la suppression, qui liraient cette trace comme une feuille après un retour en arrière.
 */
export const supprimee = f => f.etat === "supprime";
const reponse = (status, data) => ({ status, data });
const erreur = (status, message) => reponse(status, { message });

export function creerRegistrePointages(etat = [], { controleTerrain = false, chantiers = chantiersPointageFictifs, portee, profil = qui => qui, destinataires = () => [] } = {}) {
  const feuilles = new Map(etat);

  function traiter(qui, methode, corps = {}) {
    const secretaire = profil(qui) === "secretaire";
    const affectation = affectations[qui];
    const conducteur = controleTerrain && profil(qui) === "conducteur";
    const autorises = portee ? portee(qui) : null;
    const autorise = id => portee ? Boolean(autorises?.includes(id)) : secretaire || (conducteur ? chantiers.some(c => c.id === id) : affectation === id);
    if (portee ? !autorises : !secretaire && !conducteur && !affectation) return erreur(403, "Accès au pointage refusé.");
    // Un autre Chef du chantier reprend une feuille renvoyée, ou le brouillon d'un Chef qui n'y est plus affecté ;
    // le brouillon d'un collègue toujours présent reste à lui.
    const reprenable = f => f.etat === "renvoye" || (f.etat === "brouillon" && !destinataires(f.chantier, "chef").includes(f.auteur));
    const montrer = f => {
      const site = chantiers.find(c => c.id === f.chantier);
      if (portee && !secretaire && !conducteur && f.auteur !== qui) f = { ...f, autreChef: true, ...(modifiable(f) && !reprenable(f) && { bloquee: true }) };
      if (secretaire || conducteur || !site || !modifiable(f)) return { ...f, equipe: nomsDe(f) };
      const personnes = personnesDe(f, site);
      return { ...f, equipe: personnes.map(p => p.nom), lignes: personnes.map(p => p.minutes) };
    };
    if (methode === "GET") {
      // période demandée par la Secrétaire ou le Conducteur : elle ne porte que sur les feuilles vérifiées, une feuille en attente reste toujours visible
      const { du, au } = corps ?? {};
      if ([du, au].some(d => d !== undefined && !jourValide(d)) || (du && au && du > au)) return erreur(400, "Période invalide.");
      const dansPeriode = f => !(secretaire || conducteur) || f.etat !== "verifie" || ((!du || f.date >= du) && (!au || f.date <= au));
      return reponse(200, {
        controleTerrain,
        chantiers: chantiers.filter(c => autorise(c.id)),
        feuilles: [...feuilles.values()].filter(f => !supprimee(f) && autorise(f.chantier) && (!(secretaire || conducteur) || f.etat !== "brouillon") && dansPeriode(f)).map(montrer),
      });
    }
    if (methode !== "POST") return erreur(405, "Méthode refusée.");
    if (!corps || typeof corps !== "object") return erreur(400, "Pointage invalide.");
    const { chantier, date, action, version, lignes } = corps;
    if (!jourValide(date)) return erreur(400, "Date de pointage invalide.");
    const id = chantier + "/" + date;
    const gardee = feuilles.get(id), ancienne = gardee && !supprimee(gardee) ? gardee : undefined;
    // déjà supprimé, mais la première réponse s'est perdue ; un chantier retiré de la liste a pu disparaître avec son dernier brouillon
    if (action === "supprimer" && gardee && !ancienne && gardee.auteur === qui) return reponse(200, gardee);
    const site = chantiers.find(c => c.id === chantier);
    if (!site || !autorise(chantier)) return erreur(403, "Chantier non autorisé.");
    if (conducteur || secretaire) {
      const renvoyer = conducteur && action === "renvoyer";
      const actionAttendue = conducteur ? (renvoyer ? "renvoyer" : "controler") : "verifier";
      if (action !== actionAttendue) return erreur(403, "Action réservée au profil habilité.");
      const controleRequis = controleTerrain && ancienne?.controleTerrain;
      if (conducteur && (!controleRequis || ancienne.etat !== "transmis")) {
        return erreur(409, "Aucun pointage en attente de contrôle terrain.");
      }
      if (secretaire && ancienne?.etat !== (controleRequis ? "controle" : "transmis")) {
        return erreur(409, controleRequis ? "Le contrôle du Conducteur est requis avant la vérification." : "Seul un pointage transmis peut être vérifié.");
      }
      if (version !== ancienne.version) return erreur(409, "Actualisez le pointage avant de continuer.");
      if (renvoyer) {
        const motif = typeof corps.motif === "string" ? corps.motif.trim() : "";
        if (!motif || motif.length > 500) return erreur(400, "Indiquez un motif de renvoi de 1 à 500 caractères.");
        const renvoi = { action: "renvoi", motif, date: new Date().toISOString(), par: qui, equipe: nomsDe(ancienne), lignes: ancienne.lignes };
        const feuille = { ...ancienne, etat: "renvoye", version: version + 1,
          historique: [...(ancienne.historique ?? []), renvoi] };
        feuilles.set(id, feuille);
        return reponse(200, feuille);
      }
      const feuille = { ...ancienne, etat: conducteur ? "controle" : "verifie", version: version + 1,
        [conducteur ? "controleLe" : "verificationLe"]: new Date().toISOString(),
        [conducteur ? "controlePar" : "verificationPar"]: qui };
      feuilles.set(id, feuille);
      return reponse(200, feuille);
    }
    const reprise = Boolean(portee && ancienne && ancienne.auteur !== qui);
    if (action === "supprimer") {
      if (!ancienne) return erreur(409, "Ce brouillon n'existe plus. Fermez puis rouvrez le pointage.");
      if (reprise) return erreur(403, "Seul le Chef qui a commencé ce brouillon peut le supprimer.");
      if (ancienne.etat !== "brouillon") return erreur(409, "Ce pointage a déjà été transmis : il ne peut plus être supprimé.");
      if (ancienne.historique?.length) return erreur(409, "Ce brouillon contient les heures d'un autre Chef : il ne peut pas être supprimé.");
      if (version !== ancienne.version) return erreur(409, "Ce brouillon a changé entre-temps. Fermez puis rouvrez le pointage avant de le supprimer.");
      const trace = { chantier, date, etat: "supprime", equipe: [], lignes: [], version: version + 1, supprimeLe: new Date().toISOString(), ...(portee ? { auteur: qui } : {}) };
      feuilles.set(id, trace);
      return reponse(200, trace);
    }
    if (reprise && !reprenable(ancienne)) return erreur(409, "Un pointage existe déjà pour ce chantier et cette date.");
    if (!["brouillon", "transmettre"].includes(action)) return erreur(403, "Action réservée à la Secrétaire.");
    if (version !== (ancienne?.version ?? 0) || (ancienne && !modifiable(ancienne))) {
      return erreur(409, "Le pointage a changé ou a déjà été transmis.");
    }
    if (!ancienne && site.ferme) return erreur(409, "Ce chantier est terminé : aucun nouveau pointage n'est possible.");
    // le Chef peut ajouter une personne présente ce jour-là (intérimaire, renfort) ; il ne peut pas oublier quelqu'un de l'équipe
    if (corps.equipe !== undefined && !Array.isArray(corps.equipe)) return erreur(400, "Équipe invalide.");
    const equipe = corps.equipe?.map(texte) ?? personnesDe(ancienne, site).map(p => p.nom);
    if (corps.equipe === undefined ? site.configure : site.equipe.some(nom => !equipe.includes(nom))) {
      return erreur(409, "L'équipe du chantier a changé entre-temps. Fermez puis rouvrez le pointage : votre saisie y est gardée.");
    }
    if (!equipe.length) return erreur(400, "Ajoutez au moins une personne.");
    if (equipe.length > PERSONNES_MAX) return erreur(400, `${PERSONNES_MAX} personnes au plus sur une feuille.`);
    if (!equipe.every(nomValide)) return erreur(400, "Chaque nom doit contenir des lettres ou des chiffres, 60 caractères au plus.");
    const double = doublon(equipe);
    if (double) return erreur(400, `« ${double} » figure deux fois. Pour deux personnes du même nom, ajoutez une précision.`);
    if (!Array.isArray(lignes) || lignes.length !== equipe.length ||
        lignes.some((minutes, i) => !(i in lignes) || !Number.isInteger(minutes) || minutes < 0 || minutes > 1440)) {
      return erreur(400, "Renseignez de 0 à 24 heures pour chaque personne.");
    }
    const retransmission = ancienne?.etat === "renvoye" && action === "transmettre";
    const etat = action === "transmettre" ? "transmis" : ancienne?.etat === "renvoye" ? "renvoye" : "brouillon";
    const feuille = { ...ancienne, chantier, date, equipe, lignes, horsEquipe: equipe.filter(nom => !site.equipe.includes(nom)), ...(portee ? { auteur: qui } : {}),
      // un brouillon commencé avant la mise en place du contrôle ne le contourne pas
      controleTerrain: ancienne?.controleTerrain || controleTerrain,
      version: (gardee?.version ?? 0) + 1, etat };
    const trace = { date: new Date().toISOString(), par: qui, equipe, lignes };
    if (reprise) feuille.historique = [...ancienne.historique ?? [], { action: "reprise", ...trace, de: ancienne.auteur }];
    if (retransmission) feuille.historique = [...feuille.historique, { action: "retransmission", ...trace }];
    feuilles.set(id, feuille);
    return reponse(200, feuille);
  }

  function effectifsPour(chantiersAutorises) {
    return [...feuilles.values()]
      .filter(f => ["transmis", "controle", "verifie"].includes(f.etat) && chantiersAutorises.includes(f.chantier))
      .map(({ chantier, date, lignes }) => ({
        chantier, date, effectif: lignes.filter(minutes => minutes > 0).length,
      }));
  }

  return { traiter, effectifsPour, exporter: () => [...feuilles] };
}
