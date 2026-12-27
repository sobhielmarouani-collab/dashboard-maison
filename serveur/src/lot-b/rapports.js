import { photoPrepareeValide } from "./photos-rapports.js";

const affectations = {
  chef1: ["essaiaaa0001"],
  chef2: ["essaiaaa0002"],
  conducteur: ["essaiaaa0001", "essaiaaa0002"],
};
const chantiersFictifs = [
  { id: "essaiaaa0001", nom: "[ESSAI] Résidence Alpha" },
  { id: "essaiaaa0002", nom: "[ESSAI] Clos Bêta" },
];
const jourValide = (v) => typeof v === "string" && /^\d{4}-\d{2}-\d{2}$/.test(v)
  && Number.isFinite(Date.parse(v)) && new Date(v).toISOString().slice(0, 10) === v;
const texte = (v) => typeof v === "string" ? v.trim() : "";
const ok = (data) => ({ status: 200, data });
const erreur = (status, message) => ({ status, data: { message } });

export function creerRegistreRapports(effectifsPour = () => [], etat = { rapports: [], avis: [] }, contexte = {}) {
  const { rapports, avis } = etat;
  const { chantiers = chantiersFictifs, portee = qui => Object.hasOwn(affectations, qui) ? affectations[qui] : null,
    profil = qui => qui === "conducteur" ? "conducteur" : "chef", destinataires = () => ["conducteur"],
    rangerPhoto = p => p, lirePhoto = p => p, oublierPhoto = () => {} } = contexte;
  const photosDe = r => [...r.photos ?? [], ...r.historique.flatMap(h => h.photos ?? [])];
  function traiter(qui, methode, corps = {}) {
    const autorises = portee(qui);
    if (!autorises) return erreur(403, "Accès réservé aux Chefs et au Conducteur affectés.");
    const estChef = profil(qui) === "chef";
    const visibles = rapports.filter(r => autorises.includes(r.chantier)
      && (estChef ? r.auteur === qui : r.etat !== "brouillon"));
    if (methode === "GET") return ok({
      chantiers: chantiers.filter(c => autorises.includes(c.id)),
      effectifs: effectifsPour(autorises),
      rapports: visibles, avis: avis.filter(a => a.destinataire === qui && visibles.some(r => r.id === a.rapport)),
    });
    if (methode !== "POST") return erreur(405, "Méthode non autorisée.");
    if (!corps || typeof corps !== "object") return erreur(400, "Requête invalide.");
    const { action, id } = corps;
    if (action === "lire-avis") {
      const notice = avis.find(a => a.id === id && a.destinataire === qui && visibles.some(r => r.id === a.rapport));
      if (!notice) return erreur(404, "Notification indisponible.");
      notice.lu = true;
      return ok({});
    }
    let rapport = visibles.find(r => r.id === id);
    if (id && !rapport) return erreur(404, "Rapport indisponible.");
    if (action === "photo") {
      if (!rapport || !photosDe(rapport).includes(corps.photo)) return erreur(404, "Photo indisponible.");
      return ok({ photo: lirePhoto(corps.photo) });
    }
    if (action === "enregistrer" || action === "transmettre") {
      if (!estChef) return erreur(403, "Seul le Chef auteur peut rédiger et transmettre.");
      // réponse perdue par le réseau, puis nouvel essai : on retrouve le rapport déjà créé par ce même envoi
      const envoi = texte(corps.envoi).slice(0, 60);
      if (!rapport && envoi) rapport = rapports.find(r => r.auteur === qui && r.envoi === envoi && r.chantier === corps.chantier && r.date === corps.date);
      if (rapport && !["brouillon", "renvoye"].includes(rapport.etat)) {
        const identique = rapport.etat === "transmis" && action === "transmettre" && texte(corps.travaux) === rapport.travaux
          && texte(corps.difficultes) === rapport.difficultes && Array.isArray(corps.photos) && corps.photos.length === rapport.photos.length
          && corps.photos.every((p, i) => p === rapport.photos[i] || p === lirePhoto(rapport.photos[i]));
        if (identique) return ok({ id: rapport.id });
        return erreur(409, "Ce rapport est déjà transmis. Pour le corriger, demandez au Conducteur de vous le renvoyer.");
      }
      // modifié depuis la liste : l'envoi d'origine ne peut plus le retrouver, donc un ancien texte ne peut plus le remplacer
      const directe = !!id;
      const { chantier, date } = rapport || corps;
      if (!autorises.includes(chantier) || !jourValide(date)) return erreur(400, "Chantier ou date invalide.");
      const travaux = texte(corps.travaux);
      const difficultes = texte(corps.difficultes);
      if (travaux.length > 5000 || difficultes.length > 5000) return erreur(400, "Limite de 5 000 caractères par champ.");
      if (action === "transmettre" && !travaux) return erreur(400, "Décris les travaux avant de transmettre.");
      if (Array.isArray(corps.photos) && corps.photos.some(p => String(p).startsWith("photo:") && !(rapport && photosDe(rapport).includes(p)))) {
        return erreur(409, "Une photo de cette saisie n'est plus dans le rapport. Retirez-la ici, puis renvoyez.");
      }
      const recues = corps.photos ?? rapport?.photos ?? [], connues = rapport ? photosDe(rapport) : [];
      if (!Array.isArray(recues) || recues.length > 3 || !recues.every(p => connues.includes(p) || photoPrepareeValide(p))) {
        return erreur(400, "Seules trois copies PNG préparées et sans métadonnées sont acceptées.");
      }
      if (!rapport) {
        if (chantiers.find(c => c.id === chantier)?.ferme) return erreur(409, "Ce chantier est terminé : aucun nouveau rapport n'est possible.");
        if (rapports.some(r => r.auteur === qui && r.chantier === chantier && r.date === date)) {
          return erreur(409, "Un rapport existe déjà pour ce chantier et cette date. Ouvrez-le dans la liste pour le compléter.");
        }
        rapport = { id: crypto.randomUUID(), envoi, auteur: qui, chantier, date, etat: "brouillon", historique: [], version: 0 };
        rapports.push(rapport);
      }
      if (directe) rapport.envoi = "";
      rapport.travaux = travaux;
      rapport.difficultes = difficultes;
      const anciennes = rapport.photos ?? [];
      const photos = rapport.photos = recues.map(p => connues.includes(p) ? p : rangerPhoto(p));
      const gardees = photosDe(rapport);
      anciennes.filter(p => !gardees.includes(p)).forEach(oublierPhoto);
      rapport.photoFictive = corps.photoFictive === true;
      if (action === "enregistrer") return ok({ id: rapport.id });
      rapport.etat = "transmis";
      rapport.version++;
      rapport.historique.push({ action, date: new Date().toISOString(), acteur: qui, version: rapport.version,
        travaux, difficultes, photos, photoFictive: rapport.photoFictive });
      for (const destinataire of destinataires(rapport.chantier)) {
        avis.push({ id: crypto.randomUUID(), destinataire, rapport: rapport.id, texte: "Rapport journalier à relire", lu: false });
      }
      return ok({ id: rapport.id });
    }
    if (!["valider", "renvoyer"].includes(action)) return erreur(400, "Action inconnue.");
    if (estChef) return erreur(403, "Validation réservée au Conducteur.");
    if (!rapport) return erreur(404, "Rapport indisponible.");
    if (rapport.etat !== "transmis" || corps.version !== rapport.version) return erreur(409, "Recharge le rapport avant de décider.");
    const motif = texte(corps.motif);
    if (action === "renvoyer" && (!motif || motif.length > 1000)) return erreur(400, "Indique un motif de 1 à 1 000 caractères.");
    rapport.etat = action === "valider" ? "valide" : "renvoye";
    rapport.historique.push({ action, date: new Date().toISOString(), acteur: qui, version: rapport.version, motif: action === "renvoyer" ? motif : "" });
    avis.push({ id: crypto.randomUUID(), destinataire: rapport.auteur, rapport: rapport.id,
      texte: action === "valider" ? "Rapport journalier validé" : "Rapport journalier renvoyé", lu: false });
    return ok({ id: rapport.id });
  }
  return { traiter, exporter: () => etat };
}
