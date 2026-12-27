async function activerAvancementLotC() {
  const worker = await window.sigmaLotBWorker?.();
  if (!worker || !["chef", "conducteur"].includes(worker.profil) || document.getElementById("sigma-avancement")) return;
  const chef = worker.profil === "chef";
  const titre = chef ? "Avancement par lot" : "Suivi de l'avancement";
  const date = new Intl.DateTimeFormat("fr-FR", { dateStyle: "short", timeStyle: "short", timeZone: "Europe/Paris" });
  const html = valeur => String(valeur ?? "").replace(/[&<>"']/g, c => ({
    "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;",
  })[c]);

  const style = document.createElement("link");
  style.rel = "stylesheet";
  style.href = "avancement-lot-c.css";
  document.head.append(style);
  const entree = document.createElement("button");
  entree.id = "sigma-avancement-entree";
  entree.type = "button";
  entree.textContent = titre;
  document.body.append(entree);
  window.placerEntreeLotB(entree, worker.profil, "[data-avancement-lot]");
  const dialogue = document.createElement("dialog");
  dialogue.id = "sigma-avancement";
  dialogue.setAttribute("aria-labelledby", "titre-avancement");
  dialogue.innerHTML = '<header><h2 id="titre-avancement"></h2><button type="button" data-fermer>Fermer</button></header>' + window.mentionEssaiLotB(worker) + '<p role="status"></p><div data-contenu></div>';
  dialogue.querySelector("h2").textContent = titre;
  document.body.append(dialogue);

  const contenu = dialogue.querySelector("[data-contenu]");
  const message = dialogue.querySelector("[role=status]");
  let chantiers = [];
  let attente = false;
  let oublierSaisie = () => {};

  const requete = corps => window.envoyerLotB("/avancement-lot-c", {
    method: corps ? "POST" : "GET",
    headers: { Authorization: "Bearer " + worker.jeton, "Content-Type": "application/json" },
    body: corps ? JSON.stringify(corps) : undefined,
  });
  async function agir(action) {
    if (attente) return;
    attente = true;
    message.textContent = "";
    try { await action(); }
    catch (e) { message.textContent = e.message; }
    finally { attente = false; }
  }
  const relire = async () => { chantiers = (await requete()).chantiers; };

  // ce qui attend un geste de la personne qui regarde
  const aFaire = lot => !!lot.proposition && !!lot.proposition.renvoi === chef;
  function liste() {
    contenu.innerHTML = chantiers.length ? '<ul>' + chantiers.map(c => {
      const n = c.lots.filter(aFaire).length;
      return '<li><button type="button" data-chantier="' + html(c.id) + '">' + html(c.nom) + ' · ' + c.avancement + ' %' +
        (n ? ' · ' + n + (chef ? ' à corriger' : ' à valider') : '') + '</button></li>';
    }).join("") + '</ul>' : '<p>Aucun chantier ne vous est affecté.</p>';
    contenu.querySelector("button")?.focus();
  }

  function fiche(idChantier, idLot) {
    const chantier = chantiers.find(c => c.id === idChantier), lot = chantier.lots.find(l => l.id === idLot);
    const suivi = lot ?? chantier, { proposition } = suivi, renvoi = proposition?.renvoi;
    const onglet = (id, nom, s) => '<button type="button" data-lot="' + html(id) + '" aria-pressed="' + (id === (lot?.id ?? "")) + '">' +
      html(nom) + ' · ' + s.avancement + ' %' + (s.proposition ? s.proposition.renvoi ? ' · renvoyé' : ' · à valider' : '') + '</button>';
    const saisie = chef ? lot && (!proposition || renvoi) : !proposition || renvoi;
    contenu.dataset.ouvert = idChantier;
    contenu.innerHTML = '<button type="button" data-liste>Retour aux chantiers</button>' +
      '<h3>' + html(chantier.nom) + (lot ? ' · ' + html(lot.nom) : '') + ' · ' + suivi.avancement + ' %</h3>' +
      '<nav aria-label="Chantier ou lot">' + onglet("", "Tout le chantier", chantier) + chantier.lots.map(l => onglet(l.id, l.nom, l)).join("") + '</nav>' +
      '<progress max="100" value="' + suivi.avancement + '" aria-label="Avancement actuel"></progress>' +
      (!chantier.lots.length ? '<p>Aucun lot n’est enregistré pour ce chantier. ' + (chef ? 'Demandez au Conducteur de les ajouter.' : 'Ajoutez-les depuis la page Chantiers, bouton « Équipes et lots ».') + '</p>' : chef && !lot ? '<p>Choisissez un lot pour proposer un avancement.</p>' : '') +
      (proposition ? '<section><h4>' + (renvoi ? "Proposition renvoyée" : chef ? "Proposition envoyée, en attente du Conducteur" : "Proposition à valider") +
        ' · ' + proposition.avancement + ' %</h4><p class="avancement-note">' + html(proposition.note) + '</p>' +
        (renvoi ? '<p class="avancement-note"><strong>Motif du renvoi :</strong> ' + html(renvoi.motif) + '</p>' : '') +
        (!renvoi && !chef ? '<button type="button" data-valider>Valider la proposition</button><form data-action="renvoyer">' +
          '<label>Motif du renvoi<textarea name="motif" maxlength="500" rows="2" required></textarea></label><button>Renvoyer au Chef</button></form>' : '') +
        (renvoi && !chef ? '<p>En attente de la correction du Chef. Un relevé de votre part remplacera sa proposition.</p>' : '') + '</section>' : '') +
      (saisie ? '<form data-action="' + (chef ? "proposer" : "relever") + '"><label>Nouvel avancement (%)<input name="avancement" type="number" inputmode="numeric" min="0" max="100" step="1" required value="' +
        (chef && renvoi ? proposition : suivi).avancement + '"></label><label>Observation<textarea name="note" maxlength="500" rows="3" required>' + (chef && renvoi ? html(proposition.note) : '') +
        '</textarea></label><button>' + (chef && renvoi ? "Proposer à nouveau" : chef ? "Proposer cet avancement" : "Enregistrer le relevé") + '</button></form>' : '') +
      (suivi.renvois.length ? '<h4>Renvois</h4><ol>' + [...suivi.renvois].reverse().map(r =>
        '<li>' + date.format(new Date(r.date)) + ' · ' + r.avancement + ' % · ' + html(r.motif) + '</li>').join("") + '</ol>' : '') +
      '<h4>Relevés</h4>' + (suivi.historique.length ? '<ol>' + [...suivi.historique].reverse().map(h =>
        '<li><strong>' + h.avant + ' % → ' + h.apres + ' %</strong> · ' + date.format(new Date(h.date)) + (h.propose ? ' · proposition du Chef validée' : '') +
        '<p class="avancement-note">' + html(h.note) + '</p></li>').join("") + '</ol>' : '<p>Aucun relevé pour le moment.</p>');

    const envoyer = async (action, champs, confirmation) => {
      const oublier = oublierSaisie;
      await requete({ chantier: chantier.id, lot: lot?.id, version: suivi.version, avant: suivi.avancement, action, ...champs });
      await oublier();
      if (!lot) document.dispatchEvent(new Event("sigma-chantiers-modifies"));
      await relire();
      fiche(idChantier, idLot);
      message.textContent = confirmation;
    };
    const form = contenu.querySelector("form");
    oublierSaisie = form ? window.garderSaisieLotB(form, [worker.email, "avancement", form.dataset.action, chantier.id, lot?.id ?? ""].join("|"),
      { ...window.champsLotB(form), depart: String(suivi.version), recommencer: () => fiche(idChantier, idLot) }) : () => {};
    form?.addEventListener("submit", e => {
      e.preventDefault();
      const { avancement, ...champs } = Object.fromEntries(new FormData(form));
      agir(() => envoyer(form.dataset.action, avancement === undefined ? champs : { ...champs, avancement: Number(avancement) },
        { proposer: "Proposition envoyée au Conducteur.", relever: "Relevé enregistré.", renvoyer: "Proposition renvoyée au Chef." }[form.dataset.action]));
    });
    contenu.querySelector("[aria-pressed=true]").focus();
    contenu.querySelector("[data-valider]")?.addEventListener("click", () => agir(() => envoyer("valider", {}, "Proposition validée.")));
  }

  function ouvrir() {
    if (!dialogue.open) dialogue.showModal();
    agir(async () => { await relire(); liste(); });
  }
  entree.addEventListener("click", ouvrir);
  dialogue.querySelector("[data-fermer]").addEventListener("click", () => dialogue.close());
  contenu.addEventListener("click", e => {
    const b = e.target.closest("button");
    if (!b || attente) return;
    if (b.hasAttribute("data-liste")) { liste(); ouvrir(); }
    if (b.dataset.chantier) { message.textContent = ""; fiche(b.dataset.chantier); }
    if (b.hasAttribute("data-lot")) { message.textContent = ""; fiche(contenu.dataset.ouvert, b.dataset.lot); }
  });
  if (chef) {
    document.addEventListener("click", e => { if (e.target.closest("[data-avancement-lot]")) ouvrir(); });
    const activer = () => document.querySelectorAll("[data-avancement-lot][disabled]").forEach(b => { b.disabled = false; });
    new MutationObserver(activer).observe(document.body, { childList: true, subtree: true });
    activer();
  }
}
void activerAvancementLotC();
document.addEventListener("sigma-lot-b-connexion", activerAvancementLotC);
