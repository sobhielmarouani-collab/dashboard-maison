async function activerLotBsignalements() {
  const port = { "8765": "8790", "18765": "18790", "28765": "28790", "38765": "38790", "48765": "48790", "58765": "58790", "59765": "59790", "60765": "60790" }[location.port];
  const worker = await window.sigmaLotBWorker?.();
  if (!worker && (location.hostname !== "127.0.0.1" || !port)) return;
  if (document.getElementById("sigma-signalements")) return;
  const { jeton } = worker || JSON.parse(localStorage.getItem("dashboard-maison-session") || "{}");
  if (worker ? !["chef", "conducteur"].includes(worker.profil) : !/^sim-(chef[12]|conducteur)0+$/.test(jeton || "")) return;
  const chef = worker ? worker.profil === "chef" : jeton.startsWith("sim-chef");
  const titre = chef ? "Mes signalements" : "Signalements chantier";
  const etats = { transmis: "Transmis", en_cours: "Pris en charge", resolu: "Résolu" };
  const types = { panne: "Panne", anomalie: "Anomalie", securite: "Sécurité" };
  const date = new Intl.DateTimeFormat("fr-FR", { dateStyle: "short", timeStyle: "short", timeZone: "Europe/Paris" });
  const html = valeur => String(valeur ?? "").replace(/[&<>"']/g, c => ({
    "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;",
  })[c]);

  const style = document.createElement("link");
  style.rel = "stylesheet";
  style.href = "signalements-lot-b.css";
  document.head.append(style);
  const entree = document.createElement("button");
  entree.id = "sigma-signalements-entree";
  entree.type = "button";
  entree.textContent = titre;
  document.body.append(entree);
  window.placerEntreeLotB?.(entree, chef ? "chef" : "conducteur", "[data-signalement]");
  const dialogue = document.createElement("dialog");
  dialogue.id = "sigma-signalements";
  dialogue.setAttribute("aria-labelledby", "titre-signalements");
  dialogue.innerHTML = '<header><h2 id="titre-signalements"></h2><button type="button" data-fermer>Fermer</button></header>' + window.mentionEssaiLotB(worker) + '<p role="status"></p><div data-contenu></div>';
  dialogue.querySelector("h2").textContent = titre;
  document.body.append(dialogue);

  const contenu = dialogue.querySelector("[data-contenu]");
  const message = dialogue.querySelector("[role=status]");
  let donnees;
  const { agir, apresEnvoi, enCours } = window.verrouLotB(contenu, message);
  let oublierSaisie = () => {};
  let recommencerSaisie = () => {};
  const cleSaisie = cle => (worker ? worker.email : jeton) + "|signalement|" + cle;
  function garder(form, cle, recommencer) {
    recommencerSaisie = recommencer;
    oublierSaisie = window.garderSaisieLotB(form, cleSaisie(cle), { ...window.champsLotB(form), recommencer });
  }

  async function requete(corps) {
    return window.envoyerLotB(worker ? "/signalements-lot-b" : "http://127.0.0.1:" + port + "/signalements-lot-b", {
      method: corps ? "POST" : "GET",
      headers: { Authorization: "Bearer " + jeton, "Content-Type": "application/json" },
      body: corps ? JSON.stringify(corps) : undefined,
    });
  }

  function liste() {
    const items = donnees.signalements.map(s => '<li><button type="button" data-ouvrir="' + html(s.id) + '">' +
      html(s.titre) + ' · ' + (s.priorite === "urgente" ? "Urgent · " : "") + etats[s.etat] + '</button></li>').join("");
    contenu.innerHTML = (chef ? '<button type="button" data-nouveau>Nouveau signalement</button>' : "") +
      (items ? '<ul>' + items + '</ul>' : '<p>Aucun signalement.</p>');
  }

  function proposerAbandon(form) {
    if (form.querySelector("[data-abandon]")) return;
    const b = document.createElement("button");
    b.type = "button";
    b.dataset.abandon = "";
    b.textContent = "Effacer ce texte";
    const [oublier, recommencer] = [oublierSaisie, recommencerSaisie];
    b.addEventListener("click", async () => {
      if (!confirm("Effacer ce texte non envoyé ?")) return;
      await oublier();
      message.textContent = "";
      recommencer();
    });
    form.append(b);
  }

  function formulaire(type = "anomalie", recommencer = () => formulaire(type)) {
    contenu.innerHTML = '<button type="button" data-liste>Retour aux signalements</button><form data-action="signaler">' +
      '<label>Chantier<select name="chantier" required>' + donnees.chantiers.filter(c => !c.ferme).map(c =>
        '<option value="' + html(c.id) + '">' + html(c.nom) + '</option>').join("") + '</select></label>' +
      '<label>Type<select name="type" required>' + (types[type] ? "" : '<option value="">À choisir</option>') + Object.entries(types).map(([v, libelle]) =>
        '<option value="' + v + '">' + libelle + '</option>').join("") + '</select></label>' +
      '<label>Priorité<select name="priorite"><option value="normale">Normale</option><option value="urgente">Urgente</option></select></label>' +
      '<label>Titre<input name="titre" maxlength="120" required></label>' +
      '<label>Description<textarea name="description" rows="3" maxlength="2000" required></textarea></label>' +
      '<input type="hidden" name="envoi"><button>Transmettre au Conducteur</button></form>';
    contenu.querySelector('[name="type"]').value = types[type] ? type : "";
    contenu.querySelector('[name="envoi"]').value = crypto.randomUUID();
    garder(contenu.querySelector("form"), "nouveau|" + type, recommencer);
  }

  function ouvrirFiche(s) {
    const chantier = donnees.chantiers.find(c => c.id === s.chantier);
    contenu.innerHTML = '<button type="button" data-liste>Retour aux signalements</button>' +
      '<h3>' + html(s.titre) + ' · ' + etats[s.etat] + '</h3><p>' + html(chantier.nom) + ' · ' +
      types[s.type] + ' · ' + (s.priorite === "urgente" ? "Priorité urgente" : "Priorité normale") + '</p>' +
      (!chef ? '<p>Signalé par ' + html(s.nomAuteur) + '</p>' : '') +
      '<p class="signalement-detail">' + html(s.description) + '</p><h4>Historique</h4><ol>' +
      s.historique.map(h => '<li>' + date.format(new Date(h.date)) + ' · ' + etats[h.etat] +
        (h.note ? ' — ' + html(h.note) : '') + '</li>').join("") + '</ol>';
    if (chef || s.etat === "resolu") return;
    const prendre = s.etat === "transmis";
    contenu.insertAdjacentHTML("beforeend", '<form data-action="' + (prendre ? "prendre" : "resoudre") +
      '" data-id="' + html(s.id) + '" data-version="' + s.version + '">' +
      (prendre ? '' : '<label>Mesure prise<textarea name="note" rows="3" maxlength="1000" required></textarea></label>') +
      '<button>' + (prendre ? "Prendre en charge" : "Marquer comme résolu") + '</button></form>');
    if (!prendre) garder(contenu.querySelector("form"), s.id + "|" + s.version, () => ouvrirFiche(s));
  }

  // le bouton du téléphone ne fixe pas le type : il reprend d'abord la saisie la plus récente, et propose les autres
  async function choisir(type) {
    const debut = cleSaisie("nouveau|");
    const gardees = (await window.saisiesLotBGardees(debut) ?? []).map(([cle, s]) => ({ cle, ...s })).sort((a, b) => b.le - a.le);
    type ??= gardees[0]?.cle.slice(debut.length) ?? "choix";
    formulaire(type, () => void choisir("choix"));
    const autres = gardees.filter(s => s.cle !== debut + type);
    if (!autres.length) return;
    const avis = document.createElement("p");
    avis.append("Autre saisie non envoyée : ");
    for (const s of autres) {
      const b = document.createElement("button");
      b.type = "button";
      b.textContent = [types[s.valeur.type], s.valeur.titre || "sans titre"].filter(Boolean).join(", ");
      b.addEventListener("click", () => void choisir(s.cle.slice(debut.length)));
      avis.append(b, " ");
    }
    contenu.querySelector("form").before(avis);
  }

  function ouvrir(type) {
    if (!dialogue.open) dialogue.showModal();
    agir(async () => { donnees = await requete();
      if (type === "choix") await choisir(); else if (type) formulaire(type); else liste();
    });
  }

  entree.addEventListener("click", () => ouvrir());
  dialogue.querySelector("[data-fermer]").addEventListener("click", () => dialogue.close());
  contenu.addEventListener("click", e => {
    const b = e.target.closest("button");
    if (!b || enCours()) return;
    if (b.hasAttribute("data-liste")) { message.textContent = ""; liste(); }
    if (b.hasAttribute("data-nouveau")) formulaire();
    if (b.dataset.ouvrir) ouvrirFiche(donnees.signalements.find(s => s.id === b.dataset.ouvrir));
  });
  contenu.addEventListener("submit", e => {
    e.preventDefault();
    const form = e.target;
    agir(async () => {
      const oublier = oublierSaisie;
      const corps = { ...Object.fromEntries(new FormData(form)), action: form.dataset.action,
        id: form.dataset.id, version: Number(form.dataset.version) };
      if (corps.envoi) {
        // une réponse perdue ou un autre onglet : ce signalement est peut-être déjà arrivé
        donnees = await requete();
        const arrives = donnees.signalements.filter(x => x.envoi === corps.envoi);
        const pareil = x => ["titre", "description", "chantier", "type", "priorite"].every(c => x[c] === corps[c].trim());
        if (arrives.length && !arrives.some(pareil) &&
            !confirm("Votre premier envoi est bien arrivé : « " + arrives[0].titre + " ». Envoyer aussi ce texte modifié ? Il y aura deux signalements.")) {
          proposerAbandon(form);
          throw Error("Seul le premier envoi est enregistré. Votre texte modifié reste ici, il n'est pas envoyé. Pour l'abandonner, cliquez sur « Effacer ce texte ».");
        }
      }
      const s = await requete(corps);
      if (form.dataset.action !== "prendre") await oublier();
      donnees = await apresEnvoi(requete);
      ouvrirFiche(donnees.signalements.find(item => item.id === s.id));
      message.textContent = { transmis: "Signalement transmis au Conducteur.",
        en_cours: "Signalement pris en charge.", resolu: "Signalement clôturé." }[s.etat];
    }, "Envoi en cours…");
  });
  if (chef) {
    document.addEventListener("click", e => {
      const b = e.target.closest("[data-signalement]");
      if (b) ouvrir(b.dataset.signalement);
    });
    const activer = () => document.querySelectorAll("[data-signalement][disabled]").forEach(b => { b.disabled = false; });
    new MutationObserver(activer).observe(document.body, { childList: true, subtree: true });
    activer();
  }
}
void activerLotBsignalements();
document.addEventListener("sigma-lot-b-connexion", activerLotBsignalements);