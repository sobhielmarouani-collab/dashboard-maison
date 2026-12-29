// Tous les onglets d'un navigateur partagent une seule connexion. Une page ouverte sous un compte se recharge
// dès qu'un autre compte se connecte, ou que la personne se déconnecte ; une connexion seulement expirée garde la saisie en cours.
(() => {
  const CLE = "dashboard-maison-session";
  const lire = () => { try { return JSON.parse(localStorage.getItem(CLE) || "null"); } catch { return null; } };
  const adresse = () => lire()?.email || "";
  let compte = adresse();
  window.sigmaCompteChange = () => lire() === "sortie" ? compte !== "" : adresse() !== "" && adresse() !== compte;
  const suivre = () => { if (window.sigmaCompteChange()) location.reload(); };
  // Un envoi ne doit jamais partir au nom d'un autre compte que celui affiché, même si la page n'a pas encore pu se recharger.
  window.sigmaRefusCompte = () => {
    if (!window.sigmaCompteChange()) return null;
    setTimeout(suivre);
    return Object.assign(new Error("Le compte connecté a changé dans ce navigateur : rien n'a été envoyé. Rechargez la page."), { statut: 401 });
  };
  window.addEventListener("storage", e => { if (e.key === CLE) suivre(); });
  window.addEventListener("pageshow", suivre);
  document.addEventListener("visibilitychange", () => { if (!document.hidden) suivre(); });
  document.addEventListener("sigma-lot-b-connexion", e => {
    if (!compte || adresse() === compte) { compte = adresse(); return; }
    e.stopImmediatePropagation();
    location.reload();
  });
})();
