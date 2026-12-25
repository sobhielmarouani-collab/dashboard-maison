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
    return profil ? { jeton: session.jeton, profil: profil.profil } : null;
  } catch { return null; }
};
