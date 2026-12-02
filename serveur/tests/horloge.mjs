// Fige l'horloge d'un test sur un jour ouvré d'hiver, pour qu'il donne le même résultat un samedi, un jour férié ou en été.
// À importer en première ligne du test : import "./horloge.mjs";
const FIXE = Date.parse("2026-12-03T09:00:00Z"); // jeudi 3 décembre 2026, 10 h à Paris
const Vraie = Date;
class Horloge extends Vraie {
  constructor(...a) { if (a.length) super(...a); else super(FIXE); }
  static now() { return FIXE; }
}
globalThis.Date = Horloge;
