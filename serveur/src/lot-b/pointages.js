export const chantiersPointageFictifs = [
  { id: "essaiaaa0001", nom: "[ESSAI] Résidence Alpha", equipe: ["Lina Essai", "Hugo Essai", "Maya Essai"] },
  { id: "essaiaaa0002", nom: "[ESSAI] Clos Bêta", equipe: ["Noa Essai"] },
];
const affectations = { chef1: chantiersPointageFictifs[0].id, chef2: chantiersPointageFictifs[1].id };
// les feuilles de l'essai saisies avant les équipes réelles n'ont pas de noms : ce sont ceux de l'équipe fictive
const nomsDe = f => f.equipe ?? chantiersPointageFictifs.find(c => c.id === f.chantier)?.equipe ?? [];
/*
 * Les noms sont figés dans chaque feuille : changer l'équipe ne déplace jamais des heures d'une personne à l'autre.
 * Une feuille encore modifiable suit l'équipe du jour, et garde toute personne partie à qui des heures sont déjà notées.
 */
function personnesDe(feuille, site) {
  const notees = feuille ? nomsDe(feuille).filter((nom, i) => site.equipe.includes(nom) || feuille.lignes[i] > 0) : [];
  return [...notees, ...site.equipe.filter(nom => !notees.includes(nom))];
}
const modifiable = f => ["brouillon", "renvoye"].includes(f.etat);
const reponse = (status, data) => ({ status, data });
const erreur = (status, message) => reponse(status, { message });

export function creerRegistrePointages(etat = [], { controleTerrain = false, chantiers = chantiersPointageFictifs, portee, profil = qui => qui } = {}) {
  const feuilles = new Map(etat);

  function traiter(qui, methode, corps = {}) {
    const secretaire = profil(qui) === "secretaire";
    const affectation = affectations[qui];
    const conducteur = controleTerrain && profil(qui) === "conducteur";
    const autorises = portee ? portee(qui) : null;
    const autorise = id => portee ? Boolean(autorises?.includes(id)) : secretaire || (conducteur ? chantiers.some(c => c.id === id) : affectation === id);
    if (portee ? !autorises : !secretaire && !conducteur && !affectation) return erreur(403, "Accès au pointage refusé.");
    const montrer = f => {
      const site = chantiers.find(c => c.id === f.chantier), noms = nomsDe(f);
      const equipe = !secretaire && !conducteur && site && modifiable(f) ? personnesDe(f, site) : noms;
      return { ...f, equipe, lignes: equipe.map(nom => f.lignes[noms.indexOf(nom)] ?? null) };
    };
    if (methode === "GET") {
      return reponse(200, {
        controleTerrain,
        chantiers: chantiers.filter(c => autorise(c.id)),
        feuilles: [...feuilles.values()].filter(f => autorise(f.chantier) && (!(secretaire || conducteur) || f.etat !== "brouillon")).map(montrer),
      });
    }
    if (methode !== "POST") return erreur(405, "Méthode refusée.");
    if (!corps || typeof corps !== "object") return erreur(400, "Pointage invalide.");
    const { chantier, date, action, version, lignes } = corps;
    const jour = new Date(date + "T12:00:00Z");
    if (typeof date !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(date) ||
        !Number.isFinite(+jour) || jour.toISOString().slice(0, 10) !== date) {
      return erreur(400, "Date de pointage invalide.");
    }
    const site = chantiers.find(c => c.id === chantier);
    if (!site || !autorise(chantier)) return erreur(403, "Chantier non autorisé.");
    const id = chantier + "/" + date;
    const ancienne = feuilles.get(id);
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
        const renvoi = { action: "renvoi", motif, date: new Date().toISOString(), equipe: nomsDe(ancienne), lignes: ancienne.lignes };
        const feuille = { ...ancienne, etat: "renvoye", version: version + 1,
          historique: [...(ancienne.historique ?? []), renvoi] };
        feuilles.set(id, feuille);
        return reponse(200, feuille);
      }
      const feuille = { ...ancienne, etat: conducteur ? "controle" : "verifie", version: version + 1,
        [conducteur ? "controleLe" : "verificationLe"]: new Date().toISOString() };
      feuilles.set(id, feuille);
      return reponse(200, feuille);
    }
    if (portee && ancienne && ancienne.auteur !== qui) return erreur(409, "Un pointage existe déjà pour ce chantier et cette date.");
    if (!["brouillon", "transmettre"].includes(action)) return erreur(403, "Action réservée à la Secrétaire.");
    if (version !== (ancienne?.version ?? 0) || (ancienne && !modifiable(ancienne))) {
      return erreur(409, "Le pointage a changé ou a déjà été transmis.");
    }
    if (!ancienne && site.ferme) return erreur(409, "Ce chantier est terminé : aucun nouveau pointage n'est possible.");
    const equipe = personnesDe(ancienne, site);
    if (!equipe.length) return erreur(409, "Aucune équipe n'est enregistrée pour ce chantier. Demandez au Conducteur de la compléter.");
    if (corps.equipe === undefined ? site.configure : JSON.stringify(corps.equipe) !== JSON.stringify(equipe)) {
      return erreur(409, "L'équipe du chantier a changé entre-temps. Fermez puis rouvrez le pointage : votre saisie y est gardée.");
    }
    if (!Array.isArray(lignes) || lignes.length !== equipe.length ||
        lignes.some((minutes, i) => !(i in lignes) || !Number.isInteger(minutes) || minutes < 0 || minutes > 1440)) {
      return erreur(400, "Renseignez de 0 à 24 heures pour chaque personne.");
    }
    const retransmission = ancienne?.etat === "renvoye" && action === "transmettre";
    const etat = action === "transmettre" ? "transmis" : ancienne?.etat === "renvoye" ? "renvoye" : "brouillon";
    const feuille = { ...ancienne, chantier, date, equipe, lignes, ...(portee ? { auteur: qui } : {}), controleTerrain: ancienne?.controleTerrain ?? controleTerrain,
      version: version + 1, etat };
    if (retransmission) feuille.historique = [...ancienne.historique,
      { action: "retransmission", date: new Date().toISOString(), equipe, lignes }];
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
