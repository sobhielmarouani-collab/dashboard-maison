const chantiersFictifs = [
  { id: "essaiaaa0001", nom: "[ESSAI] Résidence Alpha" },
  { id: "essaiaaa0002", nom: "[ESSAI] Clos Bêta" },
];
const droits = { chef1: [chantiersFictifs[0].id], chef2: [chantiersFictifs[1].id], conducteur: chantiersFictifs.map(c => c.id) };
const reponse = (status, data) => ({ status, data });
const erreur = (status, message) => reponse(status, { message });
const texte = valeur => typeof valeur === "string" ? valeur.trim() : "";

export function creerRegistreSignalements(etat = [], contexte = {}) {
  const signalements = new Map(etat);
  const { chantiers = chantiersFictifs, portee = qui => Object.hasOwn(droits, qui) ? droits[qui] : null,
    profil = qui => qui === "conducteur" ? "conducteur" : "chef" } = contexte;

  function traiter(qui, methode, corps = {}) {
    const autorises = portee(qui);
    if (!autorises) return erreur(403, "Accès aux signalements refusé.");
    const chef = profil(qui) === "chef";
    const visible = s => autorises.includes(s.chantier) && (!chef || s.auteur === qui);
    if (methode === "GET") return reponse(200, {
      chantiers: chantiers.filter(c => autorises.includes(c.id)),
      signalements: [...signalements.values()].filter(visible).reverse(),
    });
    if (methode !== "POST") return erreur(405, "Méthode refusée.");
    if (!corps || typeof corps !== "object") return erreur(400, "Signalement invalide.");
    const date = new Date().toISOString();
    if (corps.action === "signaler") {
      if (!chef || !autorises.includes(corps.chantier)) return erreur(403, "Chantier non autorisé.");
      const titre = texte(corps.titre);
      const description = texte(corps.description);
      if (!["panne", "anomalie", "securite"].includes(corps.type) ||
          !["normale", "urgente"].includes(corps.priorite) ||
          !titre || titre.length > 120 || !description || description.length > 2000) {
        return erreur(400, "Renseignez le type, la priorité, le titre et la description.");
      }
      // même envoi reçu deux fois (réponse perdue par le réseau, puis nouvel essai) : un seul signalement.
      // Corrigé entre les deux, c'en est un nouveau : rien de ce qui a été écrit n'est perdu.
      const envoi = texte(corps.envoi).slice(0, 60);
      const deja = envoi && [...signalements.values()].find(x => x.auteur === qui && x.envoi === envoi && x.titre === titre
        && x.description === description && ["chantier", "type", "priorite"].every(c => x[c] === corps[c]));
      if (deja) return reponse(200, deja);
      if (chantiers.find(c => c.id === corps.chantier)?.ferme) return erreur(409, "Ce chantier est terminé : aucun nouveau signalement n'est possible.");
      const s = { id: crypto.randomUUID(), envoi, chantier: corps.chantier, auteur: qui, titre, description,
        type: corps.type, priorite: corps.priorite, etat: "transmis", version: 1,
        historique: [{ etat: "transmis", date }] };
      signalements.set(s.id, s);
      return reponse(201, s);
    }
    if (chef) return erreur(403, "Traitement réservé au Conducteur.");
    const s = signalements.get(corps.id);
    if (!s || !visible(s)) return erreur(404, "Signalement introuvable.");
    const attendu = { transmis: "prendre", en_cours: "resoudre" }[s.etat];
    if (!attendu || attendu !== corps.action || corps.version !== s.version) {
      return erreur(409, "Le signalement a changé. Actualisez le panneau.");
    }
    const note = texte(corps.note);
    if ((attendu === "resoudre" && !note) || note.length > 1000) {
      return erreur(400, "Indiquez la mesure prise pour clôturer le signalement.");
    }
    const etat = attendu === "prendre" ? "en_cours" : "resolu";
    const suivant = { ...s, etat, version: s.version + 1,
      historique: [...s.historique, { etat, date, note }] };
    signalements.set(s.id, suivant);
    return reponse(200, suivant);
  }

  return { traiter, exporter: () => [...signalements] };
}
