// Données fictives partagées par le Worker d'essai et sa copie de l'interface.
export function previsionSimulee() {
  const jour = new Date();
  jour.setUTCHours(0, 0, 0, 0);
  const dates = Array.from({ length: 7 }, (_, i) =>
    new Date(jour.getTime() + i * 86400000).toISOString().slice(0, 10));
  const quotidien = (valeur) => dates.map(() => valeur);
  const heures = Array.from({ length: 24 }, (_, i) =>
    `${dates[0]}T${String(i).padStart(2, "0")}:00`);
  return {
    current: { time: heures[0], temperature_2m: 15, apparent_temperature: 14, relative_humidity_2m: 60, weather_code: 2, wind_speed_10m: 12, wind_direction_10m: 90, precipitation: 0, wind_gusts_10m: 20 },
    hourly: { time: heures, temperature_2m: heures.map(() => 15), weather_code: heures.map(() => 2), precipitation_probability: heures.map(() => 0) },
    daily: {
      time: dates, weather_code: quotidien(2), temperature_2m_max: quotidien(15),
      temperature_2m_min: quotidien(10), precipitation_sum: quotidien(0),
      precipitation_probability_max: quotidien(0), wind_gusts_10m_max: quotidien(20),
      sunrise: dates.map((date) => `${date}T08:00`), sunset: dates.map((date) => `${date}T17:00`),
    },
  };
}

export function lieuSimule() {
  return { results: [{ name: "Chantier fictif", country: "France", country_code: "FR", latitude: 0, longitude: 0 }] };
}

export function rubriqueSimulee({ id, nom, description }) {
  return {
    id, nom, description,
    articles: [{ titre: "[ESSAI] Actualité fictive du bâtiment", lien: "", source: "Simulation SIGMA", image: "", site: "", date: null, jour: null, heure: null }],
    sources: [],
  };
}
