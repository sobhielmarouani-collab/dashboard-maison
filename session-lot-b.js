// Les panneaux gardent le profil et la session avec lesquels ils ont été ouverts : on repart d'une page neuve à chaque connexion.
let panneauxOuverts = false;
document.addEventListener("sigma-lot-b-connexion", e => {
  if (!panneauxOuverts) return;
  e.stopImmediatePropagation();
  location.reload();
});

window.sigmaLotBWorker = async () => {
  if (!document.documentElement.hasAttribute("data-essai") &&
      !document.querySelector('meta[name="sigma-lot-b-worker"]')) return null;
  try {
    const session = JSON.parse(localStorage.getItem("dashboard-maison-session") || "null");
    if (!session?.jeton || session.expire <= Date.now()) return null;
    const cfg = await fetch("/config", { cache: "no-store" }).then(r => r.ok ? r.json() : null);
    if (!cfg?.lot_b) return null;
    const profil = await fetch("/session", { headers: { Authorization: "Bearer " + session.jeton } })
      .then(r => r.ok ? r.json() : null);
    if (profil) panneauxOuverts = true;
    return profil ? { jeton: session.jeton, profil: profil.profil } : null;
  } catch { return null; }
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
