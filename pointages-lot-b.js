async function activerLotBpointages() {
  const port = { "8765": "8790", "18765": "18790", "28765": "28790", "38765": "38790", "48765": "48790", "58765": "58790", "59765": "59790", "60765": "60790" }[location.port];
  const worker = await window.sigmaLotBWorker?.();
  if (!worker && (location.hostname !== "127.0.0.1" || !port)) return;
  if (document.getElementById("sigma-pointages")) return;
  const { jeton } = worker || JSON.parse(localStorage.getItem("dashboard-maison-session") || "{}");
  const conducteur = worker ? worker.profil === "conducteur" : /^sim-conducteur0+$/.test(jeton || "");
  if (worker ? !["chef", "conducteur", "secretaire"].includes(worker.profil) : !conducteur && !/^sim-(chef[12]|secretaire)0+$/.test(jeton || "")) return;
  const chef = worker ? worker.profil === "chef" : jeton.startsWith("sim-chef");
  const titre = chef ? "Pointage journalier" : conducteur ? "Pointages à contrôler" : "Pointages reçus";
  const labels = { brouillon: "Brouillon", transmis: "À vérifier", renvoye: "Renvoyé", controle: "Contrôlé · À vérifier", verifie: "Vérifié" };
  const formatDate = new Intl.DateTimeFormat("fr-FR", { dateStyle: "short", timeStyle: "short", timeZone: "Europe/Paris" });
  const heures = minutes => Math.floor(minutes / 60) + " h " + String(minutes % 60).padStart(2, "0");
  const aujourdhui = () => new Intl.DateTimeFormat("sv-SE", { timeZone: "Europe/Paris" }).format(new Date());
  const enClair = d => d.split("-").reverse().join("/");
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
  let date = aujourdhui();
  let dateMiseLe = date; // jour où la date affichée a été proposée ou choisie
  let veilleGardee; // feuille d'un autre jour que le Chef a confirmée aujourd'hui
  let donnees;
  let chantierChoisi;
  const { agir, apresEnvoi, enCours } = window.verrouLotB(contenu, message);
  const mois = decalage => {
    const [a, m] = aujourdhui().split("-").map(Number), iso = (y, n, d) => new Date(Date.UTC(y, n, d)).toISOString().slice(0, 10);
    return { du: iso(a, m - 1 + decalage, 1), au: iso(a, m + decalage, 0) };
  };
  let periode = worker && !chef ? mois(0) : null;

  const aControler = f => f.controleTerrain && f.etat === "transmis";
  let releve = 0; // une réponse partie avant un envoi ou une lecture plus récente ne change plus le compteur
  async function requete(corps) {
    const numero = ++releve;
    const lu = await window.envoyerLotB(worker ? "/pointages-lot-b" + (periode && !corps ? "?" + new URLSearchParams(periode) : "") : "http://127.0.0.1:" + port + "/pointages-lot-b", {
      method: corps ? "POST" : "GET",
      headers: { Authorization: "Bearer " + jeton, "Content-Type": "application/json" },
      body: corps ? JSON.stringify(corps) : undefined,
    });
    if (conducteur && !corps && numero === releve) {
      const n = lu.feuilles.filter(aControler).length;
      entree.textContent = titre + (n ? " · " + n : "");
    }
    return lu;
  }

  function allerAu(jour) {
    date = jour;
    dateMiseLe = aujourdhui();
  }

  const saisieEnClair = v => (v.heures ?? v.map(h => ["", h])).filter(([nom, h]) => nom || h)
    .map(([nom, h]) => (nom + " " + (h === "" ? "sans heures" : h.replace(".", ",") + " h")).trim()).join(", ");
  // des cases vidées ne sont plus une saisie
  const aRappeler = v => v.heures ? v.heures.some(([, h, ajoutee]) => h !== "" || ajoutee) : v.some(Boolean);
  // envoi reçu par le serveur sans que la réponse revienne : la feuille porte déjà ces heures
  const dejaRecue = (v, f) => {
    if (!f?.equipe || !f.lignes || v.heures?.length !== f.equipe.length) return false;
    const vues = new Set();
    return v.heures.every(([nom, h]) => {
      const k = f.equipe.findIndex((p, n) => !vues.has(n) && p.localeCompare(nom, "fr", { sensitivity: "base" }) === 0);
      vues.add(k);
      return k >= 0 && h !== "" && Math.round(Number(h) * 60) === f.lignes[k];
    });
  };

  // des heures saisies et jamais envoyées ne doivent pas être oubliées sur l'appareil, même si elles ne peuvent plus partir
  async function rappelerSaisies(rappel, affichee, montrerBrouillons) {
    const debut = `${worker ? worker.email : jeton}|pointage|`;
    const lues = await window.saisiesLotBGardees(debut);
    if (!lues) { montrerBrouillons([]); return; }
    const gardees = lues.filter(([, s]) => aRappeler(s.valeur));
    const reprises = [], bloquees = [];
    for (const [cle, { valeur, le }] of gardees) {
      const [chantier, d, version] = cle.slice(debut.length).split("|");
      const site = donnees.chantiers.find(c => c.id === chantier);
      const f = donnees.feuilles.find(x => x.chantier === chantier && x.date === d);
      const actuelle = debut + chantier + "|" + d + "|" + (f?.version ?? 0);
      if (dejaRecue(valeur, f)) {
        if (cle !== actuelle) void window.oublierSaisieLotB(cle, le);
        continue;
      }
      const saisie = { cle, valeur, le, chantier, d, actuelle, nom: site?.nom ?? "chantier qui ne vous est plus confié" };
      if (!site) saisie.motif = "Elle ne peut plus être envoyée.";
      else if (!f && site.ferme) saisie.motif = "Ce chantier est terminé : elle ne peut plus être envoyée.";
      else if (f?.bloquee) saisie.motif = "Un autre Chef a déjà commencé la feuille de ce jour.";
      else if (f && !["brouillon", "renvoye"].includes(f.etat)) saisie.motif = "La feuille de ce jour a déjà été transmise avec d'autres heures.";
      else if (cle !== actuelle) {
        saisie.autre = gardees.find(([autre]) => autre === actuelle)?.[1];
        if (saisie.autre) saisie.motif = "Une autre saisie est en cours pour ce jour.";
      }
      if (saisie.motif) bloquees.push(saisie);
      else if (cle !== actuelle || chantier + "|" + d !== affichee) reprises.push(saisie);
    }
    if (!rappel.isConnected) return;
    rappel.replaceChildren();
    // un même jour n'est proposé qu'une fois : le rappel rouvre la feuille avec les heures en cours, la liste sans elles
    montrerBrouillons(reprises.map(s => s.chantier + "|" + s.d));
    const recentes = (a, b) => b.d.localeCompare(a.d) || b.le - a.le;
    const ligne = texte => {
      const p = document.createElement("p");
      p.textContent = texte;
      rappel.append(p);
      return p;
    };
    const bouton = (p, texte, geste) => {
      const b = document.createElement("button");
      b.type = "button";
      b.textContent = texte;
      b.addEventListener("click", geste);
      p.append(b);
    };
    const rouvrir = s => agir(async () => {
      if (s.cle !== s.actuelle && !await window.deplacerSaisieLotB(s.cle, s.le, s.actuelle, aRappeler, s.autre?.le)) {
        await rappelerSaisies(rappel, affichee, montrerBrouillons);
        throw Error("Cette saisie n'a pas été rouverte. Rien n'est effacé.");
      }
      chantierChoisi = s.chantier;
      allerAu(s.d);
      afficher();
    });
    if (reprises.length) {
      const p = ligne(reprises.length > 1 ? "Des saisies ne sont pas encore envoyées : " : "Une saisie n'est pas encore envoyée : ");
      for (const s of reprises.sort(recentes)) bouton(p, enClair(s.d) + (donnees.chantiers.length > 1 ? " · " + s.nom : "") +
        (reprises.some(r => r !== s && r.actuelle === s.actuelle) ? " · " + saisieEnClair(s.valeur) : ""), () => rouvrir(s));
    }
    for (const s of bloquees.sort(recentes)) {
      const p = ligne("Saisie du " + enClair(s.d) + " · " + s.nom + ", envoi non confirmé : " + saisieEnClair(s.valeur) + ". " + s.motif + (s.autre ? " " : " Signalez ces heures si elles manquent. "));
      if (s.autre) bouton(p, "Reprendre celle-ci à la place", () => {
        if (confirm("Remplacer la saisie en cours (" + saisieEnClair(s.autre.valeur) + ") par celle-ci (" + saisieEnClair(s.valeur) + ") ?")) rouvrir(s);
      });
      bouton(p, "Effacer cette saisie", async () => {
        if (!confirm("Effacer cette saisie non envoyée ?")) return;
        await window.oublierSaisieLotB(s.cle, s.le);
        await rappelerSaisies(rappel, affichee, montrerBrouillons); // modifiée entre-temps, elle est montrée de nouveau
      });
    }
  }

  function afficher() {
    contenu.innerHTML = chef ? '<label>Jour du pointage <input type="date" data-date required></label>' : "";
    if (chef) contenu.querySelector("[data-date]").value = date;
    // un chantier terminé ne se choisit plus, sauf pour finir une feuille déjà commencée
    const choix = donnees.chantiers.filter(c => !c.ferme || donnees.feuilles.some(f => f.chantier === c.id && ["brouillon", "renvoye"].includes(f.etat)));
    const site = choix.find(c => c.id === chantierChoisi) ?? choix[0];
    // renvoyée un autre jour ou sur un autre chantier, la feuille ne serait pas à l'écran
    const signaler = (ou, texte, choisir) => {
      const ailleurs = chef ? donnees.feuilles.filter(f => choisir(f) && !(f.date === date && f.chantier === site.id)).sort((a, b) => a.date.localeCompare(b.date)) : [];
      if (!ailleurs.length) return;
      const avis = document.createElement("p");
      avis.dataset.renvoyees = "";
      avis.textContent = texte;
      const montrer = f => {
        const b = document.createElement("button");
        b.type = "button";
        b.textContent = enClair(f.date) + (f.autreChef ? " · saisi par " + f.nomAuteur : "") + (donnees.chantiers.length > 1 ? " · " + (donnees.chantiers.find(c => c.id === f.chantier)?.nom ?? "") : "");
        b.addEventListener("click", () => { chantierChoisi = f.chantier; allerAu(f.date); message.textContent = ""; afficher(); });
        avis.append(b);
        return b;
      };
      // une longue liste repousserait la feuille du jour hors de l'écran
      const suite = ailleurs.slice(ailleurs.length > 4 ? 3 : 4);
      ailleurs.slice(0, ailleurs.length - suite.length).forEach(montrer);
      if (suite.length) {
        const voir = document.createElement("button");
        voir.type = "button";
        voir.textContent = "Voir les " + suite.length + " autres";
        voir.addEventListener("click", () => { voir.remove(); suite.map(montrer)[0].focus(); });
        avis.append(voir);
      }
      ou.append(avis);
    };
    const rappeler = () => {
      const rappel = document.createElement("div");
      rappel.dataset.enAttente = "";
      rappel.setAttribute("role", "status");
      const brouillons = document.createElement("div");
      contenu.append(rappel, brouillons);
      void rappelerSaisies(rappel, site && site.id + "|" + date, rappelees => {
        const aTerminer = f => f.etat === "brouillon" && !f.bloquee && !rappelees.includes(f.chantier + "|" + f.date);
        brouillons.replaceChildren();
        signaler(brouillons, "Commencé par un Chef qui n'est plus affecté, à terminer : ", f => f.autreChef && aTerminer(f));
        signaler(brouillons, "Vos brouillons à transmettre : ", f => !f.autreChef && aTerminer(f));
      });
    };
    if (chef && !site) { contenu.textContent = "Aucun chantier affecté pour le pointage."; rappeler(); return; }
    if (chef && choix.length > 1) {
      const label = document.createElement("label");
      label.textContent = "Chantier ";
      const select = document.createElement("select");
      select.dataset.chantier = "";
      for (const c of choix) select.add(new Option(c.nom, c.id, false, c.id === site.id));
      label.append(select);
      contenu.prepend(label);
    }
    // 0 : à faire par la personne connectée ; 1 : chez quelqu'un d'autre ; 2 : vérifié
    const groupe = f => f.etat === "verifie" ? 2 : (conducteur ? aControler(f) : f.etat === (f.controleTerrain ? "controle" : "transmis")) ? 0 : 1;
    if (periode) {
      contenu.innerHTML = '<form data-periode><label>Vérifiés du <input type="date" name="du" required></label><label>au <input type="date" name="au" required></label>' +
        '<button type="submit" value="afficher">Afficher</button><button type="button" data-mois="0">Ce mois</button><button type="button" data-mois="-1">Mois dernier</button></form>';
      const choixPeriode = contenu.querySelector("form");
      choixPeriode.elements.du.value = periode.du;
      choixPeriode.elements.au.value = periode.au;
      const changer = suivante => agir(async () => {
        const avant = periode;
        periode = suivante;
        try { donnees = await requete(); } catch (e) { periode = avant; throw e; }
        afficher();
      });
      choixPeriode.addEventListener("submit", e => {
        e.preventDefault();
        const { du, au } = choixPeriode.elements;
        if (du.value > au.value) { message.textContent = "La date de fin précède la date de début."; return; }
        changer({ du: du.value, au: au.value });
      });
      choixPeriode.querySelectorAll("[data-mois]").forEach(b => b.addEventListener("click", () => changer(mois(Number(b.dataset.mois)))));
    }
    const feuilles = chef
      ? [donnees.feuilles.find(f => f.date === date && f.chantier === site.id) || { chantier: site.id, date, version: 0 }]
      // à traiter d'abord, la plus ancienne en tête ; en dernier les vérifiés, la plus récente en tête
      : [...donnees.feuilles].sort((a, b) => groupe(a) - groupe(b) || (groupe(a) < 2 ? a.date.localeCompare(b.date) : b.date.localeCompare(a.date)));
    if (!feuilles.length && !periode) contenu.textContent = "Aucun pointage transmis.";
    const titreGroupe = rang => {
      const n = feuilles.filter(f => groupe(f) === rang).length, h = document.createElement("h3");
      if (!n && rang === 1) return;
      const geste = conducteur ? "contrôler" : "vérifier";
      h.dataset.groupe = "";
      h.textContent = [n ? "À " + geste + " (" + n + ")" : "Aucun pointage à " + geste, "En attente d'une autre personne (" + n + ")",
        n ? "Vérifiés sur la période (" + n + ")" : "Aucun pointage vérifié sur cette période"][rang];
      contenu.append(h);
    };
    signaler(contenu, "À corriger, à la demande du Conducteur : ", f => f.etat === "renvoye");
    if (chef) rappeler();
    let titres = 0; // titres de groupe déjà posés
    const titrerJusque = rang => { while (periode && titres <= rang) titreGroupe(titres++); };
    titrerJusque(0);
    for (const feuille of feuilles) {
      titrerJusque(groupe(feuille));
      const chantier = donnees.chantiers.find(c => c.id === feuille.chantier);
      const depart = feuille.equipe ?? chantier.equipe;
      const personnes = [...depart];
      const modifiable = chef && !feuille.bloquee && (!feuille.etat || ["brouillon", "renvoye"].includes(feuille.etat));
      const form = document.createElement("form");
      form.innerHTML = '<h3></h3><div data-equipe></div><output></output><div data-actions></div>';
      form.querySelector("h3").textContent = chantier.nom + " · " + feuille.date + " · " + (aControler(feuille) ? "À contrôler" : labels[feuille.etat] || "À saisir") + (!chef && feuille.nomAuteur ? " · " + feuille.nomAuteur : "") + (feuille.manque ? " · Aucun " + (feuille.manque === "chef" ? "Chef" : "Conducteur") + " affecté" : "");
      if (feuille.autreChef) {
        const avis = document.createElement("p");
        avis.dataset.autreChef = "";
        avis.textContent = "Feuille saisie par " + feuille.nomAuteur + (feuille.bloquee ? ", toujours affecté à ce chantier : vous pouvez la lire, pas la modifier."
          : modifiable ? ". Si vous l'enregistrez, elle passe à votre nom et l'historique garde le sien." : ".");
        form.querySelector("h3").after(avis);
      }
      const equipe = form.querySelector("[data-equipe]");
      const chercher = nom => personnes.findIndex(p => p.localeCompare(nom, "fr", { sensitivity: "base" }) === 0);
      const ajoutees = new Set(); // ajoutées par le Chef : gardées à la reprise même sans heures
      function enlever(personne, ligne) {
        personnes.splice(personnes.indexOf(personne), 1);
        ajoutees.delete(personne);
        ligne.remove();
      }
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
              enlever(personne, ligne);
              form.dispatchEvent(new Event("input"));
              form.querySelector("[data-renfort] input").focus();
            });
            ligne.dataset.horsEquipe = "";
            ligne.append(retirer);
          }
        } else {
          ligne.textContent = personne + (horsEquipe ? " (hors équipe)" : "") + " · " + (minutes == null ? "sans heures" : minutes === 0 ? "0 h · aucune heure déclarée" : heures(minutes));
        }
        equipe.append(ligne);
        return ligne;
      }
      personnes.forEach((personne, i) => montrerPersonne(personne, feuille.lignes?.[i]));
      const proches = !modifiable && !chef && feuille.etat !== "verifie" ? window.avisNomsProches(personnes) : "";
      if (proches) {
        const avis = document.createElement("p");
        avis.dataset.proches = "";
        avis.textContent = proches;
        equipe.after(avis);
      }
      const saisir = () => [...equipe.querySelectorAll("input")].map(input => Math.round(input.valueAsNumber * 60));
      const total = () => {
        const minutes = (modifiable ? saisir() : feuille.lignes).reduce((a, n) => a + (n || 0), 0);
        form.querySelector("output").textContent = "Total équipe · " + heures(minutes);
      };
      form.addEventListener("input", total);
      total();
      if (modifiable) {
        equipe.insertAdjacentHTML("afterend", '<div data-renfort><label><span>Autre personne présente</span><input type="text" maxlength="60" autocomplete="off" placeholder="Prénom et nom"></label><button type="button">Ajouter</button></div><div data-proches role="status"></div>');
        if (!personnes.length) equipe.textContent = "Aucune équipe n'est enregistrée pour ce chantier. Ajoutez les personnes présentes ci-dessous.";
        const nom = form.querySelector("[data-renfort] input");
        const proches = form.querySelector("[data-proches]");
        nom.addEventListener("input", () => proches.replaceChildren());
        const ajouter = (sur = false) => {
          const personne = nom.value.replace(/[\u0000-\u001f<>]/g, " ").replace(/\s+/g, " ").trim();
          if (!personne) { nom.focus(); return; }
          const deja = chercher(personne), voisin = deja < 0 && !sur && personnes.find(p => window.nomsProches(p, personne));
          if (voisin) {
            proches.innerHTML = '<p></p><button type="button">C’est la même personne</button><button type="button">Ajouter quand même</button>';
            proches.querySelector("p").textContent = "« " + voisin + " » est déjà sur la feuille.";
            const [meme, autre] = proches.querySelectorAll("button");
            meme.addEventListener("click", () => {
              proches.replaceChildren();
              nom.value = "";
              equipe.children[personnes.indexOf(voisin)].querySelector("input").focus();
            });
            autre.addEventListener("click", () => ajouter(true));
            meme.focus();
            return;
          }
          proches.replaceChildren();
          if (deja < 0) ajoutees.add(personne);
          if (deja < 0 && !personnes.length) equipe.textContent = "";
          const ligne = deja < 0 ? montrerPersonne(personnes[personnes.push(personne) - 1], null) : equipe.children[deja];
          nom.value = "";
          form.dispatchEvent(new Event("input"));
          ligne.querySelector("input").focus();
        };
        form.querySelector("[data-renfort] button").addEventListener("click", () => ajouter());
        nom.addEventListener("keydown", e => { if (e.key === "Enter") { e.preventDefault(); ajouter(); } });
      }
      const actions = form.querySelector("[data-actions]");
      if (modifiable) {
        const destinataire = donnees.controleTerrain ? "au Conducteur" : "à la Secrétaire";
        const renvoye = feuille.etat === "renvoye";
        actions.innerHTML = '<button value="brouillon">' + (renvoye ? "Enregistrer la correction" : "Enregistrer le brouillon") +
          '</button><button value="transmettre">' + (renvoye ? "Soumettre à nouveau au Conducteur" : "Transmettre " + destinataire) + '</button>' +
          // repris à un Chef parti, il porte aussi les heures de celui-ci
          (feuille.etat === "brouillon" && !feuille.autreChef && !feuille.historique?.length ? '<button value="supprimer" formnovalidate>Supprimer ce brouillon</button>' : "");
      } else if (conducteur && feuille.controleTerrain && feuille.etat === "transmis") {
        actions.innerHTML = '<label>Motif, obligatoire pour renvoyer<textarea name="motif" maxlength="500" rows="2"></textarea></label>' +
          '<button value="controler">Confirmer le contrôle terrain</button><button value="renvoyer">Renvoyer le pointage</button>';
      } else if (!chef && !conducteur && feuille.etat === (feuille.controleTerrain ? "controle" : "transmis")) {
        actions.innerHTML = '<button value="verifier">Marquer comme vérifié</button>';
      }
      if (feuille.historique?.length) {
        const historique = document.createElement("section");
        historique.innerHTML = "<h4>Historique des renvois et corrections</h4><ol></ol>";
        for (const entree of feuille.historique) {
          const ligne = document.createElement("li");
          const libelle = { renvoi: "Renvoyé", reprise: "Repris, à la place de " + entree.nomDe }[entree.action] ?? "Corrigé et retransmis";
          const montant = heures(entree.lignes.reduce((sum, minutes) => sum + minutes, 0));
          ligne.textContent = formatDate.format(new Date(entree.date)) + " · " + libelle + " · " + montant +
            (entree.nomPar ? " · " + entree.nomPar : "") + (entree.motif ? " · Motif : " + entree.motif : "");
          historique.querySelector("ol").append(ligne);
        }
        form.append(historique);
      }
      for (const [valeur, libelle, nom] of [[feuille.controleLe, "Contrôle Conducteur", feuille.nomControle], [feuille.verificationLe, "Vérification Secrétaire", feuille.nomVerification]]) {
        if (!valeur) continue;
        const trace = document.createElement("p");
        trace.textContent = libelle + " · " + formatDate.format(new Date(valeur)) + (nom ? " · " + nom : "");
        form.append(trace);
      }
      let oublier = () => {};
      contenu.append(form);
      if (modifiable || form.elements.motif) {
        oublier = window.garderSaisieLotB(form, `${worker ? worker.email : jeton}|pointage|${feuille.chantier}|${feuille.date}|${feuille.version}`, {
          // rangé par nom : une équipe modifiée entre-temps ne donne jamais les heures d'une personne à une autre
          lire: () => ({ heures: [...equipe.querySelectorAll("input")].map((i, k) => [personnes[k], i.value, ajoutees.has(personnes[k])]), motif: form.elements.motif?.value }),
          poser: v => {
            // les saisies d'avant n'ont pas de noms : dès que l'équipe est tenue dans SIGMA, rien ne dit à qui sont ces heures
            const sansNoms = modifiable && !v.heures && (chantier.configure || v.length !== personnes.length);
            if (sansNoms) message.textContent = "Cette ancienne saisie ne porte pas de noms (" + v.filter(Boolean).map(h => h + " h").join(", ") + "). Saisissez de nouveau les heures de chacun.";
            else if (modifiable) {
              const saisies = v.heures ?? personnes.map((nom, k) => [nom, v[k]]);
              equipe.querySelectorAll("input").forEach(i => { i.value = ""; });
              // retirée par le Chef avant la fermeture : elle ne revient pas
              if (v.heures) for (const personne of personnes.filter(p => !chantier.equipe.includes(p) && !saisies.some(([nom]) => nom === p))) enlever(personne, equipe.children[personnes.indexOf(personne)]);
              for (const [nom, valeur, ajoutee] of saisies) {
                let k = chercher(nom);
                // plus dans l'équipe, mais des heures étaient notées : la personne revient sur la feuille, le Chef décide
                if (k < 0 && !ajoutee && !(Number(valeur) > 0)) continue;
                if (k < 0) {
                  if (!personnes.length) equipe.textContent = "";
                  k = personnes.push(nom) - 1;
                  montrerPersonne(nom, null);
                }
                if (ajoutee) ajoutees.add(personnes[k]);
                const champ = equipe.children[k].querySelector("input");
                // un même nom gardé sous deux écritures : une case vide ou à 0 n'efface aucune heure, deux durées restent toutes deux visibles
                if (Number(valeur) > 0 && Number(champ.value) > 0) {
                  const base = nom.replace(/ \(\d+\)$/, "").slice(0, 54);
                  let n = 2;
                  while (chercher(base + " (" + n + ")") >= 0) n++;
                  const autre = base + " (" + n + ")";
                  personnes.push(autre);
                  montrerPersonne(autre, null).querySelector("input").value = valeur;
                } else if (valeur !== "" && !(Number(champ.value) > 0)) champ.value = valeur;
              }
            }
            if (form.elements.motif) form.elements.motif.value = v.motif ?? v[0] ?? "";
            total();
            return !sansNoms;
          },
          recommencer: afficher,
          depart: modifiable && chantier.configure ? JSON.stringify(depart) : "",
        });
      }
      // fenêtre restée ouverte la nuit : la feuille affichée est peut-être celle de la veille sans que le Chef l'ait vu
      const demanderJour = bouton => {
        const maintenant = aujourdhui(), question = document.createElement("div");
        form.querySelector("[data-veille]")?.remove();
        question.dataset.veille = "";
        question.setAttribute("role", "alert");
        question.innerHTML = '<p></p><button type="button" disabled></button><button type="button" disabled></button>';
        question.querySelector("p").textContent = "Cette feuille est celle du " + enClair(feuille.date) + ", et nous sommes le " + enClair(maintenant) + ". Rien n'est envoyé.";
        const [garder, changer] = question.querySelectorAll("button");
        garder.textContent = "Continuer avec le " + enClair(feuille.date);
        changer.textContent = "Passer au " + enClair(maintenant);
        garder.addEventListener("click", () => {
          veilleGardee = [feuille.chantier, feuille.date, aujourdhui()].join("|");
          question.remove();
          form.requestSubmit(bouton);
        });
        changer.addEventListener("click", () => {
          if (aujourdhui() !== maintenant) { demanderJour(bouton); return; } // minuit est passé : le bouton nommait un autre jour
          allerAu(maintenant);
          message.textContent = "";
          afficher();
        });
        actions.after(question);
        question.scrollIntoView({ block: "nearest" });
        // un double clic sur l'envoi ne doit pas répondre à la question
        setTimeout(() => { garder.disabled = changer.disabled = false; }, 800);
      };
      form.addEventListener("submit", e => {
        e.preventDefault();
        const action = e.submitter?.value;
        if (!action) return;
        const supprimer = action === "supprimer";
        if (supprimer && (enCours() || !confirm("Supprimer le brouillon du " + enClair(feuille.date) + ", " + chantier.nom + " ? Ses heures seront effacées définitivement." + (chantier.ferme ? " Ce chantier est terminé : ce jour ne pourra plus être saisi." : "")))) return;
        const maintenant = aujourdhui();
        if (modifiable && !supprimer && dateMiseLe !== maintenant && feuille.date !== maintenant && veilleGardee !== [feuille.chantier, feuille.date, maintenant].join("|")) {
          if (!enCours()) demanderJour(e.submitter);
          return;
        }
        const motif = form.elements.motif;
        form.querySelector("[data-motif-vide]")?.remove();
        if (action === "renvoyer" && !motif.value.trim()) {
          // la liste peut être longue : le refus se lit à côté du bouton
          const avis = document.createElement("p");
          avis.dataset.motifVide = "";
          avis.setAttribute("role", "alert");
          avis.textContent = "Écrivez le motif avant de renvoyer. Rien n'est envoyé.";
          message.textContent = "";
          actions.append(avis);
          motif.focus();
          return;
        }
        if (action === "controler" && !enCours() && motif.value.trim() && !confirm("Vous avez écrit un motif de renvoi. Confirmer quand même ce pointage ? Le motif ne sera pas gardé.")) return;
        agir(async () => {
          const saisie = modifiable && !supprimer;
          if (saisie && !personnes.length) throw Error("Ajoutez au moins une personne.");
          if (saisie && form.querySelector("[data-renfort] input").value.trim()) throw Error("Une personne est écrite mais pas ajoutée : cliquez sur « Ajouter » ou effacez son nom.");
          const { personne } = await requete({ chantier: feuille.chantier, date: feuille.date, version: feuille.version,
            action, motif: form.elements.motif?.value, equipe: saisie ? personnes : undefined, lignes: saisie ? saisir() : undefined });
          await oublier();
          const rang = [...contenu.querySelectorAll("form:not([data-periode])")].indexOf(form);
          donnees = await apresEnvoi(requete);
          afficher();
          // la liste est neuve : le clavier et la lecture d'écran reprennent à la feuille qui a pris cette place, sans faire défiler
          const suivantes = contenu.querySelectorAll("form:not([data-periode])"), suite = suivantes[Math.min(rang, suivantes.length - 1)];
          const reprendre = () => {
            const titreFeuille = suite.querySelector("h3");
            if (!dialogue.open || contenu.contains(document.activeElement)) return;
            titreFeuille.tabIndex = -1;
            titreFeuille.focus({ preventScroll: true });
          };
          // une feuille à remplir reste bloquée le temps de relire la saisie gardée sur l'appareil
          if (suite?.inert) new MutationObserver((_, o) => { if (!suite.inert) { o.disconnect(); reprendre(); } }).observe(suite, { attributes: true, attributeFilter: ["inert"] });
          else if (suite) reprendre();
          else dialogue.querySelector("[data-fermer]").focus();
          if (!chef) {
            // la feuille suivante arrive sous la souris : un double clic ne doit pas la valider sans qu'elle soit lue
            const boutons = contenu.querySelectorAll("[data-actions] button");
            boutons.forEach(b => { b.disabled = true; });
            setTimeout(() => boutons.forEach(b => { b.disabled = false; }), 800);
          }
          message.textContent = { brouillon: feuille.etat === "renvoye" ? "Correction enregistrée." : "Brouillon enregistré.", supprimer: "Brouillon supprimé.", renvoyer: "Pointage renvoyé au Chef.", transmettre: donnees.controleTerrain ? "Pointage transmis au Conducteur." : "Pointage transmis à la Secrétaire.", controler: "Contrôle terrain confirmé.",
            verifier: "Pointage marqué comme vérifié." }[action];
          if (personne) message.textContent += " Aucun " + (chef ? "Conducteur" : "Chef") + " n'est affecté à ce chantier : la Direction est prévenue.";
          if (action === "verifier" && periode && (feuille.date < periode.du || feuille.date > periode.au)) {
            message.textContent += " Il est classé en " + new Date(feuille.date + "T12:00:00Z").toLocaleDateString("fr-FR", { month: "long", year: "numeric", timeZone: "UTC" }) + " : choisissez cette période pour le revoir.";
          }
        }, "Envoi en cours…");
      });
    }
    titrerJusque(2);
  }

  function ouvrir() {
    if (!dialogue.open) dialogue.showModal();
    if (enCours()) return; // fermé puis rouvert pendant un envoi : son résultat va s'afficher
    if (dateMiseLe !== aujourdhui()) allerAu(aujourdhui()); // page restée ouverte la nuit
    contenu.textContent = ""; // l'ancien contenu serait remplacé sous les doigts pendant une saisie
    agir(async () => { donnees = await requete(); afficher(); });
  }

  entree.addEventListener("click", ouvrir);
  dialogue.querySelector("[data-fermer]").addEventListener("click", () => dialogue.close());
  contenu.addEventListener("change", e => {
    if (!e.target.value) return;
    if (e.target.matches("[data-chantier]")) chantierChoisi = e.target.value;
    else if (e.target.matches("[data-date]")) allerAu(e.target.value);
    else return;
    message.textContent = "";
    afficher();
  });
  if (conducteur) {
    const recompter = () => { if (!document.hidden) requete().catch(() => {}); };
    recompter();
    setInterval(recompter, 120000);
    document.addEventListener("visibilitychange", recompter);
  }
  if (chef) {
    document.addEventListener("click", e => { if (e.target.closest("[data-pointage]")) ouvrir(); });
    const activer = () => document.querySelectorAll("[data-pointage][disabled]").forEach(b => { b.disabled = false; });
    new MutationObserver(activer).observe(document.body, { childList: true, subtree: true });
    activer();
  }
}
void activerLotBpointages();
document.addEventListener("sigma-lot-b-connexion", activerLotBpointages);