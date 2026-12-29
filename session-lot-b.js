// Les panneaux gardent le profil et la session avec lesquels ils ont été ouverts : on repart d'une page neuve à chaque connexion.
let panneauxOuverts = false;
document.addEventListener("sigma-lot-b-connexion", e => {
  if (!panneauxOuverts) return;
  e.stopImmediatePropagation();
  location.reload();
});

// SIGMA TEST sert lui-même ses pages ; en production, le serveur est à une autre adresse, enregistrée à la connexion.
const pageEssai = () => document.documentElement.hasAttribute("data-essai") || !!document.querySelector('meta[name="sigma-lot-b-worker"]');
const serveurLotB = () => {
  if (pageEssai()) return "";
  try { return (localStorage.getItem("dashboard-maison-assistant") || "").replace(/\/+$/, "").replace(/\/assistant$/, ""); } catch { return ""; }
};
let profilDemande;
// Les modules posent tous la même question à l'ouverture de la page : une seule réponse leur sert.
window.sigmaLotBWorker = async () => {
  let session;
  try { session = JSON.parse(localStorage.getItem("dashboard-maison-session") || "null"); } catch { return null; }
  if (!session?.jeton || session.expire <= Date.now() || (!pageEssai() && !serveurLotB())) return null;
  if (profilDemande?.jeton !== session.jeton) profilDemande = { jeton: session.jeton, reponse: demanderProfil(session.jeton) };
  const profil = await profilDemande.reponse;
  if (profil) panneauxOuverts = true;
  else if (profilDemande?.jeton === session.jeton) profilDemande = undefined;
  return profil;
};
// Réseau coupé ou serveur en panne à l'ouverture : on redemande jusqu'à la réponse, sinon les boutons du Chef resteraient fermés.
// Un refus du serveur, lui, est définitif ; une nouvelle connexion pose sa propre question.
async function demanderProfil(jeton) {
  const page = document.documentElement;
  const demander = async (chemin, options) => {
    const arret = new AbortController(), minuterie = setTimeout(() => arret.abort(), 45000); // réseau très faible : ni réponse ni erreur
    try {
      const r = await fetch(serveurLotB() + chemin, { ...options, signal: arret.signal });
      if (r.status >= 500) throw new Error("serveur indisponible");
      return r.ok ? await r.json() : null;
    } finally { clearTimeout(minuterie); }
  };
  const encore = () => { try { return JSON.parse(localStorage.getItem("dashboard-maison-session") || "null")?.jeton === jeton; } catch { return false; } };
  try {
    do {
      try {
        const cfg = await demander("/config", { cache: "no-store" });
        if (!cfg?.lot_b) return null;
        const profil = await demander("/session", { headers: { Authorization: "Bearer " + jeton } });
        return profil && encore() ? { jeton, profil: profil.profil, email: profil.email, essai: cfg.test === true } : null;
      } catch {
        if (!encore()) return null;
        page.setAttribute("data-attente-reseau", "");
        await retourReseau();
      }
    } while (encore());
    return null;
  } finally { if (profilDemande?.jeton === jeton) page.removeAttribute("data-attente-reseau"); }
}
// Même compte reconnecté dans un autre onglet pendant l'attente : les fenêtres de celui-ci repartent avec la nouvelle connexion.
window.addEventListener("storage", e => {
  if (e.key !== "dashboard-maison-session" || panneauxOuverts) return;
  try { if (JSON.parse(e.newValue)?.expire > Date.now()) document.dispatchEvent(new Event("sigma-lot-b-connexion")); } catch { /* connexion illisible : rien à reprendre */ }
});
const retourReseau = () => new Promise(ok => {
  const fin = () => { clearTimeout(minuterie); window.removeEventListener("online", fin); ok(); };
  const minuterie = setTimeout(fin, 8000);
  window.addEventListener("online", fin);
});
// Deux écritures qui désignent peut-être la même personne ou le même lot : tiret, ordre des mots, une lettre d'écart.
// Ce n'est qu'un avertissement : deux homonymes ou deux frères restent possibles.
// Pour un lot, « Zone A » et « Zone B » sont des repères ; pour une personne, « J Dupont » et « G Dupont » restent à vérifier,
// comme « Ana Roy » et « Ana Roy (2) », numéro posé quand une saisie porte deux durées pour un même nom.
window.nomsProches = (a, b, lots = false) => {
  const numero = / \(\d+\)$/;
  if (!lots && numero.test(a) !== numero.test(b)) [a, b] = [a, b].map(t => t.replace(numero, ""));
  const mots = t => t.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/œ/g, "oe").match(/[\p{L}\p{N}]+/gu) ?? [];
  const [x, y] = [mots(a), mots(b)], [p, q] = [x.join(""), y.join("")];
  if (!p || !q || p.replace(/\D/g, "") !== q.replace(/\D/g, "")) return false;
  if (p === q) return a.replace(/[\p{L}\p{N}\s'’.-]/gu, "") === b.replace(/[\p{L}\p{N}\s'’.-]/gu, "");
  if (x.length > 1 && [...x].sort().join(" ") === [...y].sort().join(" ")) return true;
  // « Zone A » et « Zone B », « Étage I » et « Étage II » : des repères différents, pas une faute de frappe
  const repere = m => /^(?:\p{L}|[ivx]+)$/u.test(m), ecarts = x.length === y.length ? x.flatMap((m, k) => m === y[k] ? [] : [[m, y[k]]]) : [];
  if (x.length > 1 && ecarts.length === 1 && ecarts[0].every(repere) && (lots || ecarts[0].every(m => m.length === 1))) return !lots;
  if (Math.min(p.length, q.length) < 5 || Math.abs(p.length - q.length) > 1) return false;
  let i = 0;
  while (i < p.length && p[i] === q[i]) i++;
  const reste = (s, n) => s.slice(i + n);
  return reste(p, 1) === reste(q, 1) || reste(p, 1) === reste(q, 0) || reste(p, 0) === reste(q, 1)
    || (p[i] === q[i + 1] && p[i + 1] === q[i] && reste(p, 2) === reste(q, 2));
};
window.avisNomsProches = (noms, lots = false) => {
  const paires = noms.flatMap((a, i) => noms.slice(i + 1).filter(b => window.nomsProches(a, b, lots)).map(b => "« " + a + " » et « " + b + " »"));
  return paires.length ? "Noms très proches : " + paires.slice(0, 3).join(", ") + (paires.length > 3 ? "…" : "") + ". Vérifiez qu'il s'agit bien de " + (paires.length > 1 ? "noms différents." : "deux noms différents.") : "";
};
window.mentionEssaiLotB = worker => !worker || worker.essai ? "<p>Essai · données fictives</p>" : "";

// Saisies pas encore envoyées, gardées sur l'appareil (photos comprises, d'où IndexedDB) et rangées par compte.
// Effacées dès que le serveur a confirmé, sinon au bout de 30 jours. Un navigateur qui refuse ce stockage n'empêche pas de travailler.
const saisies = (() => {
  let base;
  const ouvrir = () => base ??= new Promise((ok, ko) => {
    const r = indexedDB.open("sigma-saisies", 1);
    r.onupgradeneeded = () => r.result.createObjectStore("saisies");
    r.onsuccess = () => ok(r.result);
    r.onerror = () => ko(r.error);
  });
  // un stockage qui ne répond pas ne doit jamais bloquer un envoi
  const geste = (mode, faire) => Promise.race([executer(mode, faire), new Promise(ok => setTimeout(ok, 2000))]);
  const executer = async (mode, faire) => {
    try {
      const magasin = (await ouvrir()).transaction("saisies", mode).objectStore("saisies");
      return await new Promise((ok, ko) => { const r = faire(magasin); r.onsuccess = () => { if (r.readyState === "done") ok(r.result); }; r.onerror = () => ko(r.error); });
    } catch { return undefined; }
  };
  // plusieurs gestes en une seule transaction : tout est fait, ou rien. Trop lente, elle est annulée : elle ne finit jamais après la réponse
  const echanger = faire => new Promise(ok => {
    let t, fait = false, expire = false;
    setTimeout(() => {
      expire = true;
      if (!t) return ok(false);
      try { t.abort(); } catch { /* déjà terminée : sa réponse est partie ou arrive */ }
    }, 2000);
    ouvrir().then(base => {
      if (expire) return;
      t = base.transaction("saisies", "readwrite");
      t.oncomplete = () => ok(fait);
      t.onabort = () => ok(false);
      faire(t.objectStore("saisies"), () => { fait = true; });
    }).catch(() => ok(false));
  });
  // envoyées, mais que l'appareil trop lent n'a peut-être pas effacées : on ne les montre plus, et on retente à chaque lecture
  const envoyees = new Set();
  const encoreUtile = (cle, s) => {
    if (!s || !envoyees.has(cle + "|" + s.le)) return true;
    void window.oublierSaisieLotB(cle, s.le);
    return false;
  };
  return {
    echanger,
    envoyee: (cle, le) => { envoyees.add(cle + "|" + le); },
    lire: cle => geste("readonly", m => m.get(cle)).then(s => encoreUtile(cle, s) ? s : undefined),
    garder: (cle, valeur, depart, le) => geste("readwrite", m => m.put({ valeur, depart, le }, cle)),
    oublier: cle => geste("readwrite", m => m.delete(cle)),
    toutes: debut => {
      const plage = IDBKeyRange.bound(debut, debut + "\uffff");
      let cles;
      return geste("readonly", m => { cles = m.getAllKeys(plage); return m.getAll(plage); }).then(l => l?.map((s, i) => [cles.result[i], s]).filter(([cle, s]) => encoreUtile(cle, s))); // rien si le stockage ne répond pas
    },
    purger: () => geste("readwrite", m => {
      const r = m.openCursor();
      r.addEventListener("success", () => { const c = r.result; if (!c) return; if (c.value.le < Date.now() - 30 * 86400000) c.delete(); c.continue(); });
      return r;
    }),
  };
})();
void saisies.purger();
window.saisiesLotBGardees = debut => saisies.toutes(debut);
// La liste montrée peut dater : on relit avant d'effacer ou de déplacer. Une saisie modifiée entre-temps (« le » différent) n'est pas touchée.
window.oublierSaisieLotB = (cle, le) => saisies.echanger((m, reussi) => {
  m.get(cle).onsuccess = e => { if (e.target.result?.le === le) { m.delete(cle); reussi(); } };
});
// Range une saisie sous la fiche telle qu'elle est aujourd'hui : à l'ouverture, la personne choisit entre les deux.
// Refusé si une autre saisie non vide y est déjà, sauf celle que la personne a accepté de remplacer.
window.deplacerSaisieLotB = (de, le, vers, remplie, remplacee) => saisies.echanger((m, reussi) => {
  m.get(de).onsuccess = a => m.get(vers).onsuccess = b => {
    const s = a.target.result, place = b.target.result;
    if (s?.le !== le || (place && place.le !== remplacee && remplie(place.valeur))) return;
    m.put({ ...s, depart: "fiche changée depuis" }, vers);
    m.delete(de);
    reussi();
  };
});
window.saisieLotBCommencee = async cle => !!(await saisies.lire(cle));

// Garde un formulaire à chaque frappe et le remplit de nouveau à sa réouverture. Renvoie la fonction à appeler après un envoi réussi.
// depart : ce que contenait la fiche à l'ouverture. S'il a changé entre-temps (autre appareil), la personne choisit avant de continuer : rien n'est remplacé ni effacé d'office.
window.garderSaisieLotB = (form, cle, { lire, poser, recommencer, depart = "" }) => {
  let le; // date de la saisie que porte ce formulaire
  const noter = () => {
    le = Date.now();
    void saisies.garder(cle, lire(), depart, le);
  };
  form.addEventListener("input", noter);
  form.addEventListener("change", noter);
  form.inert = true; // le temps de lire la saisie précédente : une frappe trop rapide l'écraserait
  void saisies.lire(cle).then(s => {
    let change = !!s && s.depart !== depart;
    // envoi bien reçu dont la copie n'a pas pu être effacée : la fiche dit déjà la même chose
    if (change && JSON.stringify(s.valeur) === JSON.stringify(lire())) {
      void window.oublierSaisieLotB(cle, s.le);
      s = undefined;
      change = false;
    }
    form.inert = change;
    if (!s || !form.isConnected) return;
    le = s.le;
    if (!change) poser(s.valeur);
    const avis = document.createElement("p");
    avis.dataset.saisieReprise = "";
    avis.setAttribute("role", "status");
    const quand = new Date(s.le).toLocaleString("fr-FR", { day: "numeric", month: "long", hour: "2-digit", minute: "2-digit" });
    avis.textContent = change
      ? `Cette fiche a changé depuis votre saisie du ${quand}, dont l'envoi n'a pas été confirmé. La fiche ci-dessous est la plus récente : que gardez-vous ? `
      : `Saisie non envoyée reprise (${quand}). `;
    if (change) {
      const reprendre = document.createElement("button");
      reprendre.type = "button";
      reprendre.textContent = "Reprendre ma saisie";
      reprendre.addEventListener("click", () => { form.inert = false; if (poser(s.valeur) !== false) noter(); avis.remove(); }); // rien de repris : la copie reste
      avis.append(reprendre, " ");
    }
    const effacer = document.createElement("button");
    effacer.type = "button";
    effacer.textContent = change ? "Garder la fiche récente" : "Effacer cette saisie";
    effacer.addEventListener("click", async () => {
      if (!confirm("Effacer cette saisie non envoyée ?")) return;
      await saisies.oublier(cle);
      recommencer();
    });
    avis.append(effacer);
    form.before(avis);
  });
  // une autre saisie rangée là entre-temps reste
  return () => {
    saisies.envoyee(cle, le);
    return window.oublierSaisieLotB(cle, le);
  };
};
window.champsLotB = form => ({
  lire: () => Object.fromEntries(new FormData(form)),
  poser: v => { for (const [nom, valeur] of Object.entries(v)) if (form.elements[nom]) form.elements[nom].value = valeur; },
});

// Une seule opération à la fois par fenêtre. Pendant qu'elle dure, rien ne se tape dans ce qui est affiché :
// l'envoi effacerait la frappe, ou la frappe ferait croire à une saisie non envoyée. Ce que l'opération affiche ensuite est libre.
window.verrouLotB = (contenu, message, siErreur) => {
  let occupe = false;
  const agir = async (action, annonce = "Chargement…") => {
    if (occupe) return;
    occupe = true;
    const actif = document.activeElement;
    const bloques = [...contenu.children].filter(e => !e.inert);
    for (const e of bloques) e.inert = true;
    message.textContent = "";
    const delai = setTimeout(() => { message.textContent = annonce; }, 400);
    try { await action(); }
    catch (e) { message.textContent = e.message; siErreur?.(e.message); }
    finally {
      clearTimeout(delai);
      if (message.textContent === annonce) message.textContent = "";
      occupe = false;
      for (const e of bloques) e.inert = false;
      if (contenu.contains(actif)) actif.focus();
    }
  };
  // l'envoi est passé, seule la mise à jour de la page échoue : la fiche affichée est périmée, on ne la laisse pas renvoyer
  const apresEnvoi = async lecture => {
    try { return await lecture(); }
    catch {
      contenu.replaceChildren();
      contenu.closest("dialog").querySelector("[data-fermer]").focus();
      throw Error("C'est enregistré, mais la page n'a pas pu se mettre à jour. Fermez puis rouvrez cette fenêtre.");
    }
  };
  return { agir, apresEnvoi, enCours: () => occupe };
};

// Une coupure ou un relais défaillant se disent en clair ; un refus du serveur garde son message.
window.envoyerLotB = async (url, { delai = 45000, ...options }) => {
  const suite = options.method === "POST" ? " Rien n'est perdu : votre saisie reste ici, réessayez." : " Réessayez.";
  const signal = AbortSignal.timeout(delai + (options.body?.length ?? 0) / 10); // les photos ont le temps de partir sur un réseau de chantier
  const panne = texte => Error((signal.aborted ? "Le serveur ne répond pas." : texte) + suite);
  let reponse, data;
  try { reponse = await fetch(url.startsWith("/") ? serveurLotB() + url : url, { ...options, signal }); } catch { throw panne("Pas de réseau."); }
  try { data = await reponse.json(); } catch { throw panne("Le serveur n'a pas répondu correctement."); }
  if (!reponse.ok) throw Error(data.message || data.erreur || "Demande refusée.");
  return data;
};

// Le chef passe par les tuiles de son accueil ; les autres profils trouvent le bouton dans leur carte.
// Sans emplacement dans la page, le bouton reste flottant.
window.placerEntreeLotB = (entree, profil, tuile) => {
  const placer = () => {
    if (profil === "chef") { entree.hidden = !!document.querySelector(tuile); return; }
    const carte = document.querySelector(`[data-lot-b="${profil}"]`);
    if (carte && entree.parentNode !== carte) carte.append(entree);
  };
  new MutationObserver(placer).observe(document.body, { childList: true, subtree: true });
  placer();
};

document.addEventListener("DOMContentLoaded", async () => {
  if (!document.documentElement.hasAttribute("data-essai")) return;
  const cfg = await fetch("/config", { cache: "no-store" }).then(r => r.ok ? r.json() : null).catch(() => null);
  const bandeau = document.getElementById("essai-bandeau");
  if (cfg?.lot_b && bandeau) bandeau.textContent = "SIGMA TEST — IA COUPÉE";
});
