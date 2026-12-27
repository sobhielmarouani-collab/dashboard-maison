async function activerEquipesLotB() {
  const worker = await window.sigmaLotBWorker?.();
  if (!worker || !["direction", "conducteur"].includes(worker.profil) || document.getElementById("sigma-equipes")) return;
  const html = valeur => String(valeur ?? "").replace(/[&<>"']/g, c => ({
    "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;",
  })[c]);
  const nombre = (n, un, plusieurs) => n ? n + " " + (n > 1 ? plusieurs : un) : "aucun" + (un === "lot" ? " " : "e ") + un;

  const style = document.createElement("link");
  style.rel = "stylesheet";
  style.href = "equipes-lot-b.css";
  document.head.append(style);
  const entree = document.createElement("button");
  entree.id = "sigma-equipes-entree";
  entree.type = "button";
  entree.textContent = "Équipes et lots";
  window.placerEntreeLotB(entree, "equipes");
  const dialogue = document.createElement("dialog");
  dialogue.id = "sigma-equipes";
  dialogue.setAttribute("aria-labelledby", "titre-equipes");
  dialogue.innerHTML = '<header><h2 id="titre-equipes">Équipes et lots des chantiers</h2><button type="button" data-fermer>Fermer</button></header>' +
    window.mentionEssaiLotB(worker) + '<p role="status"></p><div data-contenu></div>';
  document.body.append(dialogue);

  const contenu = dialogue.querySelector("[data-contenu]");
  const message = dialogue.querySelector("[role=status]"); // le premier : celui de la fenêtre
  let chantiers = [];
  let attente = false;

  const requete = corps => window.envoyerLotB("/equipes-lot-b", {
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

  function liste() {
    contenu.innerHTML = chantiers.length ? "<ul>" + chantiers.map(c => '<li><button type="button" data-chantier="' + html(c.id) + '"><strong>' +
      html(c.nom) + "</strong><span>" + nombre(c.equipe.length, "personne", "personnes") + ", " + nombre(c.lots.length, "lot", "lots") + "</span></button></li>").join("") + "</ul>"
      : "<p>Aucun chantier en cours ne vous est ouvert.</p>";
    contenu.querySelector("button")?.focus();
  }

  function fiche(id) {
    const chantier = chantiers.find(c => c.id === id);
    if (!chantier) { liste(); return; }
    contenu.innerHTML = '<button type="button" data-liste>Retour aux chantiers</button><h3>' + html(chantier.nom) + "</h3><form>" +
      '<fieldset><legend>Équipe pointée</legend><p>Ces noms apparaissent dans le pointage du Chef. Les feuilles déjà transmises gardent leurs noms.</p>' +
      '<ul data-lignes="equipe"></ul><p data-proches="equipe" role="status"></p><button type="button" data-ajouter="equipe">Ajouter une personne</button></fieldset>' +
      '<fieldset><legend>Lots suivis</legend><p>Un lot renommé garde son avancement. Un lot retiré le retrouve si vous le remettez.</p>' +
      '<ul data-lignes="lots"></ul><p data-proches="lots" role="status"></p><button type="button" data-ajouter="lots">Ajouter un lot</button>' +
      (chantier.planning.length ? '<button type="button" data-planning>Reprendre les lots du planning</button>' : "") + "</fieldset>" +
      "<button>Enregistrer</button></form>";
    const form = contenu.querySelector("form");
    const lignes = genre => form.querySelector('[data-lignes="' + genre + '"]');
    function ajouter(genre, nom = "", idLot) {
      const li = document.createElement("li");
      li.innerHTML = '<input type="text" maxlength="60" autocomplete="off"><button type="button" data-retirer>Retirer</button>';
      const champ = li.querySelector("input");
      champ.value = nom;
      champ.setAttribute("aria-label", genre === "equipe" ? "Nom de la personne" : "Nom du lot");
      if (idLot) li.dataset.id = idLot;
      lignes(genre).append(li);
      return champ;
    }
    const lire = () => ({
      equipe: [...lignes("equipe").children].map(li => li.querySelector("input").value),
      lots: [...lignes("lots").children].map(li => ({ id: li.dataset.id, nom: li.querySelector("input").value })),
    });
    const comparer = () => {
      const v = lire();
      for (const [genre, noms] of [["equipe", v.equipe], ["lots", v.lots.map(l => l.nom)]]) {
        const avis = window.avisNomsProches(noms.map(n => n.trim()).filter(Boolean), genre === "lots"), p = form.querySelector('[data-proches="' + genre + '"]');
        if (p.textContent !== avis) p.textContent = avis;
      }
    };
    const poser = v => {
      lignes("equipe").replaceChildren();
      lignes("lots").replaceChildren();
      v.equipe.forEach(nom => ajouter("equipe", nom));
      v.lots.forEach(l => ajouter("lots", l.nom, l.id));
      comparer();
    };
    poser(chantier);
    form.addEventListener("input", comparer);
    const oublier = window.garderSaisieLotB(form, [worker.email, "equipes", id].join("|"), { lire, poser, depart: String(chantier.version), recommencer: () => fiche(id) });
    const signaler = () => form.dispatchEvent(new Event("input"));
    form.addEventListener("click", e => {
      const b = e.target.closest("button");
      if (!b) return;
      if (b.dataset.ajouter) ajouter(b.dataset.ajouter).focus();
      if (b.hasAttribute("data-retirer")) {
        const suivante = b.closest("li").nextElementSibling ?? b.closest("li").previousElementSibling;
        const ajout = b.closest("fieldset").querySelector("[data-ajouter]");
        b.closest("li").remove();
        signaler();
        (suivante?.querySelector("input") ?? ajout).focus();
      }
      if (b.hasAttribute("data-planning")) {
        const deja = lire().lots.map(l => l.nom.trim().toLowerCase());
        const nouveaux = chantier.planning.filter(nom => !deja.includes(nom.trim().toLowerCase()));
        nouveaux.forEach(nom => ajouter("lots", nom));
        if (nouveaux.length) signaler();
        message.textContent = nouveaux.length ? "Lots du planning ajoutés. Vérifiez, puis enregistrez." : "Tous les lots du planning sont déjà dans la liste.";
      }
    });
    // Entrée passe à la ligne suivante : une équipe se tape d'une traite, sans enregistrer par mégarde
    form.addEventListener("keydown", e => {
      if (e.key !== "Enter" || !e.target.matches("li input")) return;
      e.preventDefault();
      const suivante = e.target.closest("li").nextElementSibling?.querySelector("input");
      (suivante ?? (e.target.value.trim() ? ajouter(e.target.closest("[data-lignes]").dataset.lignes) : e.target)).focus();
    });
    form.addEventListener("submit", e => {
      e.preventDefault();
      agir(async () => {
        await requete({ chantier: id, version: chantier.version, ...lire() });
        await oublier();
        await relire();
        fiche(id);
        message.textContent = "Équipe et lots enregistrés.";
      });
    });
    contenu.querySelector("[data-liste]").focus();
  }

  entree.addEventListener("click", () => {
    if (!dialogue.open) dialogue.showModal();
    agir(async () => { await relire(); liste(); });
  });
  dialogue.querySelector("[data-fermer]").addEventListener("click", () => dialogue.close());
  contenu.addEventListener("click", e => {
    const b = e.target.closest("button");
    if (!b || attente) return;
    if (b.hasAttribute("data-liste")) agir(async () => { await relire(); liste(); });
    if (b.dataset.chantier) { message.textContent = ""; fiche(b.dataset.chantier); }
  });
}
void activerEquipesLotB();
document.addEventListener("sigma-lot-b-connexion", activerEquipesLotB);
