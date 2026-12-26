// Suivi de l'avancement (lot C) : le Conducteur relève le chantier ou un lot ; le Chef propose sur un lot, le Conducteur valide ou renvoie.
export const lotsFictifs = {
  essaiaaa0001: [{ id: "gros-oeuvre", nom: "Gros œuvre" }, { id: "electricite", nom: "Électricité" }, { id: "plomberie", nom: "Plomberie" }],
  essaiaaa0002: [{ id: "terrassement", nom: "Terrassement" }, { id: "gros-oeuvre", nom: "Gros œuvre" }],
};
const erreur = (status, message) => ({ status, data: { message } });
// les adresses servent aux contrôles du serveur : les pages n'en ont pas besoin
const sansAdresses = ({ proposition, historique, ...suivi }) => ({ ...suivi,
  proposition: proposition && { avancement: proposition.avancement, note: proposition.note, date: proposition.date,
    renvoi: proposition.renvoi && { motif: proposition.renvoi.motif, date: proposition.renvoi.date } },
  historique: historique.map(({ auteur, valide_par, ...releve }) => ({ ...releve, propose: !!valide_par })),
});
const texte = valeur => typeof valeur === "string" ? valeur.trim() : "";

/*
 * L'avancement du chantier n'est pas gardé ici : c'est celui de la liste commune, lu dans « chantiers » et écrit par
 * « fixerAvancement ». Sinon le tableau de bord et le suivi afficheraient deux chiffres.
 */
export function creerRegistreAvancement(etat, { chantiers, portee, profil, fixerAvancement }) {
  const suivis = new Map(etat);
  const lire = (chantier, lot) => {
    const cle = lot ? chantier.id + "/" + lot.id : chantier.id;
    const suivi = suivis.get(cle) ?? { avancement: 0, version: 0, historique: [], renvois: [] };
    return { cle, suivi: lot ? suivi : { ...suivi, avancement: chantier.avancement } };
  };

  function traiter(qui, methode, corps) {
    const autorises = portee(qui);
    if (!autorises) return erreur(403, "Accès au suivi de l'avancement refusé.");
    const chef = profil(qui) === "chef";
    const visibles = chantiers.filter(c => autorises.includes(c.id));
    if (methode === "GET") return { status: 200, data: { chantiers: visibles.map(c => ({
      id: c.id, nom: c.nom, ...sansAdresses(lire(c).suivi),
      lots: (lotsFictifs[c.id] ?? []).map(l => ({ ...l, ...sansAdresses(lire(c, l).suivi) })),
    })) } };
    if (methode !== "POST") return erreur(405, "Méthode refusée.");
    if (!corps || typeof corps !== "object") return erreur(400, "Demande invalide.");

    const { action, version, avancement } = corps;
    const chantier = visibles.find(c => c.id === corps.chantier);
    if (!chantier) return erreur(403, "Chantier non autorisé.");
    const lot = lotsFictifs[chantier.id]?.find(l => l.id === corps.lot);
    if (corps.lot !== undefined && !lot) return erreur(404, "Lot introuvable pour ce chantier.");
    if (!["relever", "proposer", "valider", "renvoyer"].includes(action)) return erreur(400, "Action inconnue.");
    if (chef !== (action === "proposer")) return erreur(403, chef ? "Le Chef peut seulement proposer un avancement par lot." : "La proposition est réservée au Chef.");
    if (action !== "relever" && !lot) return erreur(403, "Choisissez un lot.");

    const { cle, suivi } = lire(chantier, lot);
    const { proposition } = suivi, dernier = suivi.historique.at(-1);
    const note = texte(corps.note), motif = texte(corps.motif), date = new Date().toISOString();
    // réponse perdue par le réseau, puis nouvel essai du même envoi : déjà fait
    const memes = x => x?.auteur === qui && x.note === note;
    if (version === suivi.version - 1 && {
      relever: () => memes(dernier) && dernier.apres === avancement,
      proposer: () => memes(proposition) && !proposition.renvoi && proposition.avancement === avancement,
      valider: () => !proposition && dernier?.valide_par === qui,
      renvoyer: () => proposition?.renvoi?.par === qui && proposition.renvoi.motif === motif,
    }[action]()) return { status: 200, data: sansAdresses(suivi) };
    const attente = proposition && !proposition.renvoi;
    if (attente && action === "relever") return erreur(409, "Le Chef vient de proposer un avancement. Revenez à la liste et traitez sa proposition : votre relevé réapparaîtra ensuite.");
    if (version !== suivi.version) return erreur(409, "Le suivi a changé entre-temps. Revenez à la liste et rouvrez la fiche : votre saisie y est gardée.");
    if (!lot && corps.avant !== chantier.avancement) return erreur(409, "L'avancement du chantier a changé entre-temps au tableau de bord. Revenez à la liste et rouvrez la fiche : votre saisie y est gardée.");

    const enregistrer = suite => {
      const suivant = { ...suivi, ...suite, version: suivi.version + 1 };
      suivis.set(cle, suivant);
      if (!lot) fixerAvancement(chantier.id, suivant.avancement);
      return { status: 200, data: sansAdresses(suivant) };
    };
    if (action === "renvoyer" || action === "valider") {
      if (!attente) return erreur(409, "Aucune proposition en attente sur ce lot.");
      if (action === "valider") return enregistrer({ avancement: proposition.avancement, proposition: undefined, historique: [...suivi.historique,
        { avant: suivi.avancement, apres: proposition.avancement, note: proposition.note, date, auteur: proposition.auteur, valide_par: qui }] });
      if (!motif || motif.length > 500) return erreur(400, "Indiquez un motif de 1 à 500 caractères.");
      return enregistrer({ proposition: { ...proposition, renvoi: { motif, date, par: qui } },
        renvois: [...suivi.renvois, { avancement: proposition.avancement, note: proposition.note, motif, date }] });
    }
    if (attente) return erreur(409, "Une proposition est déjà ouverte sur ce lot.");
    if (!Number.isInteger(avancement) || avancement < 0 || avancement > 100) return erreur(400, "Saisissez un pourcentage entier entre 0 et 100.");
    if (!note || note.length > 500) return erreur(400, "Saisissez une observation de 1 à 500 caractères.");
    if (chef) return enregistrer({ proposition: { avancement, note, date, auteur: qui } });
    // un relevé clôt une proposition renvoyée : le lot ne reste pas bloqué si le Chef est absent
    return enregistrer({ avancement, proposition: undefined, historique: [...suivi.historique, { avant: suivi.avancement, apres: avancement, note, date, auteur: qui }] });
  }
  return { traiter, exporter: () => [...suivis] };
}
