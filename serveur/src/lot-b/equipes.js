// Équipe et lots de chaque chantier : tenus par la Direction ou le Conducteur du chantier, lus par le pointage et le suivi de l'avancement.
const PERSONNES_MAX = 60, LOTS_MAX = 40;
const erreur = (status, message) => ({ status, data: { message } });
export const texte = v => typeof v === "string" ? v.replace(/[\u0000-\u001f<>]/g, " ").replace(/\s+/g, " ").trim() : "";
export const simple = t => String(t || "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replaceAll("œ", "oe").replaceAll("æ", "ae").replace(/[^a-z0-9]+/g, " ").trim();
// deux écritures d'un même nom : majuscules et accents ne comptent pas, le reste (« Zone A+ », « Zone A- ») si
export const memeNom = (a, b) => a.localeCompare(b, "fr", { sensitivity: "base", ignorePunctuation: false }) === 0;
export const doublon = noms => noms.find((n, i) => noms.findIndex(x => memeNom(x, n)) !== i);
export const nomValide = n => n.length <= 60 && /[\p{L}\p{N}]/u.test(n);

export function creerRegistreEquipes(etat, { chantiers, portee, lotsDuPlanning = () => [], propositionOuverte = () => false, tracer = () => {} }) {
  const fiches = new Map(etat);
  const montrer = c => ({ id: c.id, nom: c.nom, equipe: c.equipe, lots: c.lots, version: fiches.get(c.id)?.version ?? 0, planning: lotsDuPlanning(c.nom) });

  function traiter(qui, methode, corps) {
    const autorises = portee(qui);
    if (!autorises) return erreur(403, "Accès aux équipes refusé.");
    const visibles = chantiers.filter(c => autorises.includes(c.id) && !c.ferme);
    if (methode === "GET") return { status: 200, data: { chantiers: visibles.map(montrer) } };
    if (methode !== "POST") return erreur(405, "Méthode refusée.");
    if (!corps || typeof corps !== "object" || !Array.isArray(corps.equipe) || !Array.isArray(corps.lots)) return erreur(400, "Demande invalide.");
    const chantier = visibles.find(c => c.id === corps.chantier);
    if (!chantier) return erreur(403, "Chantier non autorisé.");

    const equipe = corps.equipe.map(texte).filter(Boolean);
    const saisis = corps.lots.map(l => ({ id: l?.id, nom: texte(l?.nom) })).filter(l => l.nom);
    if (equipe.length > PERSONNES_MAX) return erreur(400, `${PERSONNES_MAX} personnes au plus par chantier.`);
    if (saisis.length > LOTS_MAX) return erreur(400, `${LOTS_MAX} lots au plus par chantier.`);
    if ([...equipe, ...saisis.map(l => l.nom)].some(n => !nomValide(n))) return erreur(400, "Chaque nom doit contenir des lettres ou des chiffres, 60 caractères au plus.");
    const double = doublon(equipe) ?? doublon(saisis.map(l => l.nom));
    if (double) return erreur(400, `« ${double} » figure deux fois. Pour deux personnes du même nom, ajoutez une précision.`);

    const ancienne = fiches.get(chantier.id), version = ancienne?.version ?? 0;
    const retires = ancienne?.retires ?? [];
    const connus = [...chantier.lots, ...retires];
    if (saisis.some(l => l.id !== undefined && !connus.some(c => c.id === l.id))) return erreur(409, "Un lot a changé entre-temps. Rouvrez le chantier.");
    // un lot remis sous son ancien nom retrouve son suivi ; un lot renommé garde le sien
    const pris = new Set(connus.map(l => l.id)), utilises = new Set(saisis.map(l => l.id).filter(Boolean));
    const lots = saisis.map(l => {
      if (l.id) return l;
      // plusieurs lots ont pu porter ce nom : celui du chantier d'abord, sinon le dernier retiré
      const revenu = [...retires, ...chantier.lots].findLast(c => !utilises.has(c.id) && memeNom(c.nom, l.nom));
      let id = revenu?.id;
      if (!id) for (let n = 1; !id || pris.has(id); n++) id = (simple(l.nom).replaceAll(" ", "-") || "lot") + (n > 1 ? "-" + n : "");
      pris.add(id);
      utilises.add(id);
      return { id, nom: l.nom };
    });
    if (utilises.size !== lots.length) return erreur(400, "Un même lot figure deux fois.");
    // réponse perdue par le réseau, puis nouvel essai du même envoi : déjà fait
    if (ancienne && corps.version === version - 1 && ancienne.par === qui
      && JSON.stringify([ancienne.equipe, ancienne.lots]) === JSON.stringify([equipe, lots])) return { status: 200, data: montrer(chantier) };
    if (corps.version !== version) return erreur(409, "L'équipe ou les lots ont changé entre-temps. Rouvrez le chantier : votre saisie y est gardée.");
    const enlever = chantier.lots.filter(l => !utilises.has(l.id));
    const bloque = enlever.find(l => propositionOuverte(chantier.id, l.id));
    if (bloque) return erreur(409, `Une proposition d'avancement est ouverte sur le lot « ${bloque.nom} ». Traitez-la avant de le retirer.`);

    const fiche = { chantier: chantier.id, nom: chantier.nom, equipe, lots, retires: [...retires.filter(l => !utilises.has(l.id)), ...enlever],
      version: version + 1, par: qui, date: new Date().toISOString() };
    fiches.set(chantier.id, fiche);
    tracer(`${chantier.nom} : ${equipe.length} personne(s), ${lots.length} lot(s)`);
    return { status: 200, data: montrer({ ...chantier, equipe, lots }) };
  }
  return { traiter, exporter: () => [...fiches] };
}
