async function activerLotBpointages() {
  const port = { "8765": "8790", "18765": "18790", "28765": "28790", "38765": "38790", "48765": "48790", "58765": "58790", "59765": "59790", "60765": "60790" }[location.port];
  const worker = await window.sigmaLotBWorker?.();
  if (!worker && (location.hostname !== "127.0.0.1" || !port)) return;
  if (document.getElementById("sigma-pointages")) return;
  const { jeton } = worker || JSON.parse(localStorage.getItem("dashboard-maison-session") || "{}");
  const conducteur = location.port === "60765" && /^sim-conducteur0+$/.test(jeton || "");
  if (worker ? !["chef", "secretaire"].includes(worker.profil) : !conducteur && !/^sim-(chef[12]|secretaire)0+$/.test(jeton || "")) return;
  const chef = worker ? worker.profil === "chef" : jeton.startsWith("sim-chef");
  const titre = chef ? "Pointage journalier" : conducteur ? "Contrôle des pointages" : "Pointages reçus";
  const labels = { brouillon: "Brouillon", transmis: "À vérifier", renvoye: "Renvoyé", controle: "Contrôlé · À vérifier", verifie: "Vérifié" };
  const formatDate = new Intl.DateTimeFormat("fr-FR", { dateStyle: "short", timeStyle: "short", timeZone: "Europe/Paris" });
  const heures = minutes => Math.floor(minutes / 60) + " h " + String(minutes % 60).padStart(2, "0");
  const jour = new Intl.DateTimeFormat("sv-SE", { timeZone: "Europe/Paris" }).format(new Date());
  const style = document.createElement("link");
  style.rel = "stylesheet";
  style.href = "pointages-lot-b.css";
  document.head.append(style);
  const entree = document.createElement("button");
  entree.id = "sigma-pointage-entree";
  entree.type = "button";
  entree.textContent = titre;
  document.body.append(entree);
  window.placerEntreeLotB?.(entree, chef ? "chef" : conducteur ? "conducteur" : "secretaire", "[data-pointage]");
  const dialogue = document.createElement("dialog");
  dialogue.id = "sigma-pointages";
  dialogue.setAttribute("aria-labelledby", "titre-pointage");
  dialogue.innerHTML = '<header><h2 id="titre-pointage"></h2><button type="button" data-fermer>Fermer</button></header>' + window.mentionEssaiLotB(worker) + '<p role="status"></p><div data-contenu></div>';
  dialogue.querySelector("h2").textContent = titre;
  document.body.append(dialogue);
  const contenu = dialogue.querySelector("[data-contenu]");
  const message = dialogue.querySelector("[role=status]");
  let date = jour;
  let donnees;
  let chantierChoisi;
  let attente = false;

  async function requete(corps) {
    return window.envoyerLotB(worker ? "/pointages-lot-b" : "http://127.0.0.1:" + port + "/pointages-lot-b", {
      method: corps ? "POST" : "GET",
      headers: { Authorization: "Bearer " + jeton, "Content-Type": "application/json" },
      body: corps ? JSON.stringify(corps) : undefined,
    });
  }

  function afficher() {
    contenu.innerHTML = chef ? '<label>Jour du pointage <input type="date" data-date required></label>' : "";
    if (chef) contenu.querySelector("[data-date]").value = date;
    // un chantier terminé ne se choisit plus, sauf pour finir une feuille déjà commencée
    const choix = donnees.chantiers.filter(c => !c.ferme || donnees.feuilles.some(f => f.chantier === c.id && ["brouillon", "renvoye"].includes(f.etat)));
    const site = choix.find(c => c.id === chantierChoisi) ?? choix[0];
    if (chef && !site) { contenu.textContent = "Aucun chantier affecté pour le pointage."; return; }
    if (chef && choix.length > 1) {
      const label = document.createElement("label");
      label.textContent = "Chantier ";
      const select = document.createElement("select");
      select.dataset.chantier = "";
      for (const c of choix) select.add(new Option(c.nom, c.id, false, c.id === site.id));
      label.append(select);
      contenu.prepend(label);
    }
    const feuilles = chef
      ? [donnees.feuilles.find(f => f.date === date && f.chantier === site.id) || { chantier: site.id, date, version: 0 }]
      : donnees.feuilles;
    if (!feuilles.length) contenu.textContent = "Aucun pointage transmis.";
    for (const feuille of feuilles) {
      const chantier = donnees.chantiers.find(c => c.id === feuille.chantier);
      const depart = feuille.equipe ?? chantier.equipe;
      const personnes = [...depart];
      const modifiable = chef && (!feuille.etat || ["brouillon", "renvoye"].includes(feuille.etat));
      const form = document.createElement("form");
      form.innerHTML = '<h3></h3><div data-equipe></div><output></output><div data-actions></div>';
      form.querySelector("h3").textContent = chantier.nom + " · " + feuille.date + " · " + (feuille.controleTerrain && feuille.etat === "transmis" ? "À contrôler" : labels[feuille.etat] || "À saisir") + (!chef && feuille.nomAuteur ? " · " + feuille.nomAuteur : "");
      const equipe = form.querySelector("[data-equipe]");
      const chercher = nom => personnes.findIndex(p => p.localeCompare(nom, "fr", { sensitivity: "base" }) === 0);
      function montrerPersonne(personne, minutes) {
        const ligne = document.createElement("div");
        const horsEquipe = modifiable ? !chantier.equipe.includes(personne) : feuille.horsEquipe?.includes(personne);
        if (modifiable) {
          ligne.innerHTML = '<label><span></span><input type="number" min="0" max="24" step="0.25" required inputmode="decimal" placeholder="h"></label>';
          ligne.querySelector("span").textContent = personne + (horsEquipe ? " (heures, hors équipe)" : " (heures)");
          ligne.querySelector("input").value = minutes == null ? "" : minutes / 60;
          if (horsEquipe) {
            const retirer = document.createElement("button");
            retirer.type = "button";
            retirer.textContent = "Retirer";
            retirer.setAttribute("aria-label", "Retirer " + personne);
            retirer.addEventListener("click", () => {
              personnes.splice(personnes.indexOf(personne), 1);
              ligne.remove();
              form.dispatchEvent(new Event("input"));
              form.querySelector("[data-renfort] input").focus();
            });
            ligne.dataset.horsEquipe = "";
            ligne.append(retirer);
          }
        } else {
          ligne.textContent = personne + (horsEquipe ? " (hors équipe)" : "") + " · " + (minutes === 0 ? "0 h · aucune heure déclarée" : heures(minutes));
        }
        equipe.append(ligne);
        return ligne;
      }
      personnes.forEach((personne, i) => montrerPersonne(personne, feuille.lignes?.[i]));
      const saisir = () => [...equipe.querySelectorAll("input")].map(input => Math.round(input.valueAsNumber * 60));
      const total = () => {
        const minutes = (modifiable ? saisir() : feuille.lignes).reduce((a, n) => a + (n || 0), 0);
        form.querySelector("output").textContent = "Total équipe · " + heures(minutes);
      };
      form.addEventListener("input", total);
      total();
      if (modifiable) {
        equipe.insertAdjacentHTML("afterend", '<div data-renfort><label><span>Autre personne présente</span><input type="text" maxlength="60" autocomplete="off" placeholder="Prénom et nom"></label><button type="button">Ajouter</button></div>');
        if (!personnes.length) equipe.textContent = "Aucune équipe n'est enregistrée pour ce chantier. Ajoutez les personnes présentes ci-dessous.";
        const nom = form.querySelector("[data-renfort] input");
        const ajouter = () => {
          const personne = nom.value.replace(/[\u0000-\u001f<>]/g, " ").replace(/\s+/g, " ").trim();
          if (!personne) { nom.focus(); return; }
          const deja = chercher(personne);
          if (deja < 0 && !personnes.length) equipe.textContent = "";
          const ligne = deja < 0 ? montrerPersonne(personnes[personnes.push(personne) - 1], null) : equipe.children[deja];
          nom.value = "";
          form.dispatchEvent(new Event("input"));
          ligne.querySelector("input").focus();
        };
        form.querySelector("[data-renfort] button").addEventListener("click", ajouter);
        nom.addEventListener("keydown", e => { if (e.key === "Enter") { e.preventDefault(); ajouter(); } });
      }
      const actions = form.querySelector("[data-actions]");
      if (modifiable) {
        const destinataire = donnees.controleTerrain ? "au Conducteur" : "à la Secrétaire";
        const renvoye = feuille.etat === "renvoye";
        actions.innerHTML = '<button value="brouillon">' + (renvoye ? "Enregistrer la correction" : "Enregistrer le brouillon") +
          '</button><button value="transmettre">' + (renvoye ? "Soumettre à nouveau au Conducteur" : "Transmettre " + destinataire) + '</button>';
      } else if (conducteur && feuille.controleTerrain && feuille.etat === "transmis") {
        actions.innerHTML = '<label>Motif de renvoi<textarea name="motif" maxlength="500" rows="2"></textarea></label>' +
          '<button value="controler">Confirmer le contrôle terrain</button><button value="renvoyer">Renvoyer le pointage</button>';
      } else if (!chef && !conducteur && feuille.etat === (feuille.controleTerrain ? "controle" : "transmis")) {
        actions.innerHTML = '<button value="verifier">Marquer comme vérifié</button>';
      }
      if (feuille.historique?.length) {
        const historique = document.createElement("section");
        historique.innerHTML = "<h4>Historique des renvois et corrections</h4><ol></ol>";
        for (const entree of feuille.historique) {
          const ligne = document.createElement("li");
          const libelle = entree.action === "renvoi" ? "Renvoyé" : "Corrigé et retransmis";
          const montant = heures(entree.lignes.reduce((sum, minutes) => sum + minutes, 0));
          ligne.textContent = formatDate.format(new Date(entree.date)) + " · " + libelle + " · " + montant +
            (entree.motif ? " · Motif : " + entree.motif : "");
          historique.querySelector("ol").append(ligne);
        }
        form.append(historique);
      }
      for (const [valeur, libelle] of [[feuille.controleLe, "Contrôle Conducteur"], [feuille.verificationLe, "Vérification Secrétaire"]]) {
        if (!valeur) continue;
        const trace = document.createElement("p");
        trace.textContent = libelle + " · " + formatDate.format(new Date(valeur));
        form.append(trace);
      }
      let oublier = () => {};
      contenu.append(form);
      if (modifiable || form.elements.motif) {
        oublier = window.garderSaisieLotB(form, `${worker ? worker.email : jeton}|pointage|${feuille.chantier}|${feuille.date}|${feuille.version}`, {
          // rangé par nom : une équipe modifiée entre-temps ne donne jamais les heures d'une personne à une autre
          lire: () => ({ heures: [...equipe.querySelectorAll("input")].map((i, k) => [personnes[k], i.value]), motif: form.elements.motif?.value }),
          poser: v => {
            // les saisies d'avant n'ont pas de noms : dès que l'équipe est tenue dans SIGMA, rien ne dit à qui sont ces heures
            const sansNoms = modifiable && !v.heures && (chantier.configure || v.length !== personnes.length);
            if (sansNoms) message.textContent = "Cette ancienne saisie ne porte pas de noms (" + v.filter(Boolean).map(h => h + " h").join(", ") + "). Saisissez de nouveau les heures de chacun.";
            else if (modifiable) {
              const saisies = v.heures ?? personnes.map((nom, k) => [nom, v[k]]);
              equipe.querySelectorAll("input").forEach(i => { i.value = ""; });
              for (const [nom, valeur] of saisies) {
                let k = chercher(nom);
                // plus dans l'équipe, mais des heures étaient notées : la personne revient sur la feuille, le Chef décide
                if (k < 0 && !(Number(valeur) > 0)) continue;
                if (k < 0) {
                  if (!personnes.length) equipe.textContent = "";
                  k = personnes.push(nom) - 1;
                  montrerPersonne(nom, null);
                }
                equipe.children[k].querySelector("input").value = valeur;
              }
            }
            if (form.elements.motif) form.elements.motif.value = v.motif ?? v[0] ?? "";
            total();
          },
          recommencer: afficher,
          depart: modifiable && chantier.configure ? JSON.stringify(depart) : "",
        });
      }
      form.addEventListener("submit", e => {
        e.preventDefault();
        const action = e.submitter?.value;
        if (!action) return;
        agir(async () => {
          if (modifiable && !personnes.length) throw Error("Ajoutez au moins une personne.");
          if (modifiable && form.querySelector("[data-renfort] input").value.trim()) throw Error("Une personne est écrite mais pas ajoutée : cliquez sur « Ajouter » ou effacez son nom.");
          await requete({ chantier: feuille.chantier, date: feuille.date, version: feuille.version,
            action, motif: form.elements.motif?.value, equipe: modifiable ? personnes : undefined, lignes: modifiable ? saisir() : undefined });
          await oublier();
          donnees = await requete();
          afficher();
          message.textContent = { brouillon: feuille.etat === "renvoye" ? "Correction enregistrée." : "Brouillon enregistré.", renvoyer: "Pointage renvoyé au Chef.", transmettre: donnees.controleTerrain ? "Pointage transmis au Conducteur." : "Pointage transmis à la Secrétaire.", controler: "Contrôle terrain confirmé.",
            verifier: "Pointage marqué comme vérifié." }[action];
        });
      });
    }
  }

  async function agir(action) {
    if (attente) return;
    attente = true;
    message.textContent = "";
    try { await action(); }
    catch (e) { message.textContent = e.message; }
    finally { attente = false; }
  }

  function ouvrir() {
    if (!dialogue.open) dialogue.showModal();
    agir(async () => { donnees = await requete(); afficher(); });
  }

  entree.addEventListener("click", ouvrir);
  dialogue.querySelector("[data-fermer]").addEventListener("click", () => dialogue.close());
  contenu.addEventListener("change", e => {
    if (!e.target.value) return;
    if (e.target.matches("[data-chantier]")) chantierChoisi = e.target.value;
    else if (e.target.matches("[data-date]")) date = e.target.value;
    else return;
    message.textContent = "";
    afficher();
  });
  if (chef) {
    document.addEventListener("click", e => { if (e.target.closest("[data-pointage]")) ouvrir(); });
    const activer = () => document.querySelectorAll("[data-pointage][disabled]").forEach(b => { b.disabled = false; });
    new MutationObserver(activer).observe(document.body, { childList: true, subtree: true });
    activer();
  }
}
void activerLotBpointages();
document.addEventListener("sigma-lot-b-connexion", activerLotBpointages);