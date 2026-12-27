async function activerLotBrapports() {
  const portsApi = { "8765": "8790", "18765": "18790", "28765": "28790", "38765": "38790", "48765": "48790", "58765": "58790", "59765": "59790", "60765": "60790" };
  const worker = await window.sigmaLotBWorker?.();
  if (!worker && (location.hostname !== "127.0.0.1" || !portsApi[location.port])) return;
  const api = "http://127.0.0.1:" + portsApi[location.port];
  if (document.getElementById("sigma-rapports")) return;
  const session = worker || JSON.parse(localStorage.getItem("dashboard-maison-session") || "{}");
  if (worker ? !["chef", "conducteur"].includes(worker.profil) : !/^sim-(chef[12]|conducteur)0+$/.test(session.jeton || "")) return;
  const chef = worker ? worker.profil === "chef" : session.jeton.startsWith("sim-chef");
  const labels = { brouillon: "Brouillon", transmis: "À relire", renvoye: "Renvoyé", valide: "Validé" };
  const actions = { transmettre: "Transmis", renvoyer: "Renvoyé", valider: "Validé" };
  const html = v => String(v ?? "").replace(/[&<>"']/g, c => ({
    "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;",
  })[c]);
  const dateParis = () => new Intl.DateTimeFormat("sv-SE", { timeZone: "Europe/Paris" }).format(new Date());
  const formatDate = date => new Intl.DateTimeFormat("fr-FR", {
    timeZone: "Europe/Paris", dateStyle: "short", timeStyle: "short",
  }).format(new Date(date));
  const entree = document.createElement("button");
  entree.id = "sigma-rapports-entree";
  entree.type = "button";
  entree.textContent = chef ? "Rapport journalier" : "Rapports à relire";
  document.body.append(entree);
  let nonLus = 0;
  const compter = n => {
    nonLus = n;
    entree.textContent = (chef ? "Rapport journalier" : "Rapports à relire") + (n ? ` · ${n}` : "");
    document.querySelectorAll("[data-rapport-journalier]").forEach(marquer);
  };
  const marquer = tuile => {
    if (nonLus) tuile.dataset.avis = nonLus;
    else delete tuile.dataset.avis;
  };
  window.placerEntreeLotB?.(entree, chef ? "chef" : "conducteur", "[data-rapport-journalier]");
  const style = document.createElement("link");
  style.rel = "stylesheet";
  style.href = "rapports-lot-b.css";
  document.head.append(style);
  const dialogue = document.createElement("dialog");
  dialogue.id = "sigma-rapports";
  dialogue.setAttribute("aria-labelledby", "sigma-rapports-titre");
  dialogue.innerHTML = '<header><h2 id="sigma-rapports-titre">Rapports journaliers</h2><button type="button" data-fermer>Fermer</button></header>' + window.mentionEssaiLotB(worker) + '<p data-message role="status"></p><div data-contenu></div>';
  document.body.append(dialogue);
  const contenu = dialogue.querySelector("[data-contenu]");
  const message = dialogue.querySelector("[data-message]");
  let donnees;
  let photosSaisies;
  let oublierSaisie;
  const compteSaisie = worker ? worker.email : session.jeton;
  const cleSaisie = r => `${compteSaisie}|rapport|${r ? r.id + "|" + r.version : "nouveau"}`;
  let verrou = false;

  async function requete(corps) {
    return window.envoyerLotB(worker ? "/rapports-lot-b" : api + "/rapports-lot-b", {
      method: corps ? "POST" : "GET",
      headers: { Authorization: "Bearer " + session.jeton, "Content-Type": "application/json" },
      body: corps ? JSON.stringify(corps) : undefined,
    });
  }
  const nom = id => donnees.chantiers.find(c => c.id === id)?.nom || id;
  function liste() {
    const avis = donnees.avis.filter(a => !a.lu);
    compter(avis.length);
    contenu.innerHTML = `${avis.length ? '<h3>Notifications de rapports</h3>' + avis.map(a =>
      `<button type="button" data-avis="${html(a.id)}">${html(a.texte)} · Ouvrir</button>`).join(" ") : ""}
      <h3>${chef ? "Mes rapports" : "Rapports transmis"}</h3>
      ${chef ? '<button type="button" data-rapport="">Nouveau rapport</button>' : ""}
      <ul>${donnees.rapports.map(r => `<li><button type="button" data-rapport="${html(r.id)}">
      ${html(r.date)} · ${html(nom(r.chantier))} · ${labels[r.etat]}</button></li>`).join("")}</ul>
      ${donnees.rapports.length ? "" : "<p>Aucun rapport pour le moment.</p>"}`;
    const nouveau = contenu.querySelector('[data-rapport=""]');
    if (nouveau) void window.saisieLotBCommencee(cleSaisie()).then(oui => { if (oui) nouveau.textContent = "Reprendre le rapport commencé"; });
  }
  function afficherPhotos(photos = [], modifiable = false) {
    return photos.map((photo, i) => `<figure><img alt="Photo préparée ${i + 1}" data-copie-photo="${html(photo)}">
      ${modifiable ? `<button type="button" data-photo-retirer="${i}">Retirer la photo ${i + 1}</button>` : ""}</figure>`).join("");
  }
  const copies = new Map();
  let rapportOuvert;
  // les photos déjà enregistrées arrivent en référence : chacune est demandée au moment de l'afficher
  function lirePhoto(photo) {
    if (!photo.startsWith("photo:")) return Promise.resolve(photo);
    if (!copies.has(photo)) copies.set(photo, requete({ action: "photo", id: rapportOuvert, photo }).then(d => d.photo));
    copies.get(photo).catch(() => copies.delete(photo));
    return copies.get(photo);
  }
  function fiche(r) {
    if (rapportOuvert !== r?.id) copies.clear();
    rapportOuvert = r?.id;
    const modifiable = chef && (!r || ["brouillon", "renvoye"].includes(r.etat));
    const historique = (r?.historique || []).map(h => `<li>${formatDate(h.date)} · ${actions[h.action]} · version ${h.version}
      ${h.motif ? " — " + html(h.motif) : ""}
      ${h.action === "transmettre" ? `<details><summary>Voir cette version</summary><p>${html(h.travaux)}</p><p>${html(h.difficultes)}</p>${afficherPhotos(h.photos)}</details>` : ""}</li>`).join("");
    contenu.innerHTML = '<button type="button" data-liste>Retour aux rapports</button>'
      + (r ? `<h3>${html(nom(r.chantier))} · ${html(r.date)} · ${labels[r.etat]}</h3>` : "<h3>Nouveau rapport</h3>")
      + '<p data-effectif></p>' + (!chef ? '<p>Rédigé par ' + html(r.nomAuteur ?? r.auteur) + '</p>' : '')
      + (modifiable ? `<form data-redaction data-id="${html(r?.id)}">
        ${r ? "" : `<input type="hidden" name="envoi" value="${crypto.randomUUID()}"><label>Chantier <select name="chantier">${donnees.chantiers.filter(c => !c.ferme).map(c =>
          `<option value="${html(c.id)}">${html(c.nom)}</option>`).join("")}</select></label>
          <label>Date <input name="date" type="date" value="${dateParis()}" required></label>`}
        <label>Travaux réalisés<textarea name="travaux" maxlength="5000">${html(r?.travaux)}</textarea></label>
        <label>Difficultés<textarea name="difficultes" maxlength="5000">${html(r?.difficultes)}</textarea></label>
        <fieldset data-photos><legend>Photos du rapport</legend>
        <label>Choisir une photo <input type="file" accept="image/png,image/jpeg,image/webp"></label>
        ${!worker || worker.essai ? '<button type="button" data-photo-exemple>Charger la photo fictive avec GPS</button>' : ""}
        <p data-photo-etat role="status"></p><canvas hidden aria-label="Zone de pixelisation"></canvas>
        <div data-photo-options hidden>
          <label><input type="checkbox" data-sans-visage> La photo ne contient aucun visage</label>
          <button type="button" data-photo-ajouter>Ajouter la copie préparée</button>
          <button type="button" data-photo-annuler>Annuler cette photo</button>
        </div><div data-photos-pretes></div></fieldset>
        <p data-retour-envoi role="status" aria-live="polite"></p>
        <button type="submit" name="action" value="enregistrer">Enregistrer le brouillon</button>
        <button type="submit" name="action" value="transmettre">${r?.etat === "renvoye" ? "Soumettre à nouveau" : "Transmettre au Conducteur"}</button></form>`
        : `<h4>Travaux réalisés</h4><p class="rapport-texte">${html(r.travaux)}</p>
        <h4>Difficultés</h4><p class="rapport-texte">${html(r.difficultes || "Aucune renseignée")}</p>
        ${afficherPhotos(r.photos) || "<p>Aucune photo jointe.</p>"}`)
      + (!chef && r.etat === "transmis" ? `<form data-decision data-id="${html(r.id)}" data-version="${r.version}">
        <label>Motif de renvoi<textarea name="motif" maxlength="1000"></textarea></label>
        <button name="action" value="valider">Valider</button><button name="action" value="renvoyer">Renvoyer</button></form>` : "")
      + (historique ? `<h4>Historique</h4><ol>${historique}</ol>` : "");
    window.afficherCopiesPhotos(contenu, lirePhoto);
    contenu.querySelectorAll("details").forEach(d => d.addEventListener("toggle", () => window.afficherCopiesPhotos(d, lirePhoto)));
    const formulaire = contenu.querySelector("[data-redaction]");
    if (formulaire) photosSaisies = window.editerPhotosRapport(formulaire.querySelector("[data-photos]"), r?.photos || [], afficherPhotos, lirePhoto);
    function afficherEffectif() {
      const chantier = r?.chantier ?? formulaire.elements.chantier.value;
      const date = r?.date ?? formulaire.elements.date.value;
      const releve = donnees.effectifs.find(p => p.chantier === chantier && p.date === date);
      contenu.querySelector("[data-effectif]").textContent = releve
        ? `Effectif pointé : ${releve.effectif} ${releve.effectif === 1 ? "personne" : "personnes"}`
        : "Effectif : aucun pointage transmis pour ce chantier et cette date.";
    }
    afficherEffectif();
    if (!r) formulaire.addEventListener("input", afficherEffectif);
    const saisie = formulaire || contenu.querySelector("[data-decision]");
    if (!saisie) return;
    const champs = window.champsLotB(saisie), photos = formulaire && photosSaisies;
    oublierSaisie = window.garderSaisieLotB(saisie, cleSaisie(r), {
      lire: () => ({ champs: champs.lire(), photos: photos?.lire() }),
      poser: v => { champs.poser(v.champs); photos?.poser(v.photos); afficherEffectif(); },
      recommencer: () => fiche(r),
      depart: r ? JSON.stringify([r.travaux, r.difficultes, r.photos]) : "",
    });
  }
  async function agir(action) {
    if (verrou) return;
    verrou = true;
    message.textContent = "";
    try { await action(); }
    catch (e) {
      message.textContent = e.message;
      const retour = contenu.querySelector("[data-retour-envoi]");
      if (retour) retour.textContent = e.message;
    }
    finally { verrou = false; }
  }
  function ouvrir() {
    if (!dialogue.open) dialogue.showModal();
    agir(async () => { donnees = await requete(); liste(); });
  }
  entree.addEventListener("click", ouvrir);
  document.addEventListener("click", e => {
    if (e.target.closest("[data-rapport-journalier]")) ouvrir();
  });
  if (chef) {
    const activer = () => document.querySelectorAll("[data-rapport-journalier][disabled]").forEach(b => { b.disabled = false; marquer(b); });
    new MutationObserver(activer).observe(document.body, { childList: true, subtree: true });
    activer();
  }
  dialogue.addEventListener("click", e => {
    const b = e.target.closest("button");
    if (!b) return;
    if (b.name === "action" && b.form) b.form.dataset.actionChoisie = b.value;
    if (b.hasAttribute("data-fermer")) dialogue.close();
    if (b.hasAttribute("data-liste")) { message.textContent = ""; liste(); }
    if (b.hasAttribute("data-rapport")) { message.textContent = ""; fiche(donnees.rapports.find(r => r.id === b.dataset.rapport)); }
    if (b.dataset.avis) agir(async () => {
      const avis = donnees.avis.find(a => a.id === b.dataset.avis);
      await requete({ action: "lire-avis", id: avis.id });
      donnees = await requete();
      liste();
      const rapport = donnees.rapports.find(r => r.id === avis.rapport);
      if (rapport) fiche(rapport);
    });
  });
  dialogue.addEventListener("submit", e => {
    e.preventDefault();
    const form = e.target;
    const data = new FormData(form);
    const action = e.submitter?.value || form.dataset.actionChoisie;
    if (!action) {
      message.textContent = "Choisissez Enregistrer le brouillon ou Transmettre au Conducteur.";
      return;
    }
    const retour = form.querySelector("[data-retour-envoi]");
    if (retour) retour.textContent = "Enregistrement en cours…";
    agir(async () => {
      const corps = { ...Object.fromEntries(data), action, id: form.dataset.id || undefined };
      if (form.hasAttribute("data-redaction")) corps.photos = photosSaisies.pretes();
      else corps.version = Number(form.dataset.version);
      const oublier = oublierSaisie;
      const resultat = await requete(corps);
      await oublier();
      donnees = await requete();
      liste();
      fiche(donnees.rapports.find(r => r.id === resultat.id));
      message.textContent = "Rapport enregistré.";
    });
  });
  requete().then(data => compter(data.avis.filter(a => !a.lu).length)).catch(() => {});
}
void activerLotBrapports();
document.addEventListener("sigma-lot-b-connexion", activerLotBrapports);