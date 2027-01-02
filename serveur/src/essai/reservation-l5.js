// Le Coffre doit appliquer la transition et le compteur de séance
// dans la transaction qui lit l'état persistant de la réservation.
export function reserverAppel({ etat, compteur, plafond }) {
  if (etat !== "confirmee" || compteur >= plafond) return null;
  return { etat: "reservee", variation: 1 };
}

export function terminerReservation({ etat, memeSeance, relectureValide }) {
  if (etat !== "reservee" || !memeSeance) return null;
  if (!relectureValide) return { etat: "rendue", variation: -1 };
  return { etat: "envoyee", variation: 0 };
}
