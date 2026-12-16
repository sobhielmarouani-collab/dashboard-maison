import { reserverAppel, terminerReservation } from "./reservation-l5.js";

export async function empreinteL5(valeur) {
  const octets = new TextEncoder().encode(valeur);
  const digest = new Uint8Array(await crypto.subtle.digest("SHA-256", octets));
  return Array.from(digest, (octet) => octet.toString(16).padStart(2, "0")).join("");
}

export class ReservationsL5 {
  constructor(stockage) {
    this.stockage = stockage;
    this.sql = stockage.sql;
    this.sql.exec(`
      CREATE TABLE IF NOT EXISTS l5_seances (
        id TEXT PRIMARY KEY, proprietaire TEXT NOT NULL, session TEXT NOT NULL,
        echeance INTEGER NOT NULL, plafond INTEGER NOT NULL, compteur INTEGER NOT NULL,
        active INTEGER NOT NULL
      );
      CREATE TABLE IF NOT EXISTS l5_attentes (
        id TEXT PRIMARY KEY, seance TEXT NOT NULL, echeance INTEGER NOT NULL,
        empreinte TEXT NOT NULL, morceaux INTEGER NOT NULL, longueur INTEGER NOT NULL,
        autorisation TEXT UNIQUE, etat TEXT NOT NULL
      );
      CREATE TABLE IF NOT EXISTS l5_morceaux (
        attente TEXT NOT NULL, position INTEGER NOT NULL, contenu BLOB NOT NULL,
        PRIMARY KEY (attente, position)
      );
    `);
  }

  lire(id) {
    return this.sql.exec(`
      SELECT a.*, s.proprietaire, s.session, s.echeance AS fin_seance, s.plafond, s.compteur, s.active
      FROM l5_attentes a JOIN l5_seances s ON s.id = a.seance WHERE a.id = ?
    `, id).toArray()[0];
  }

  autorisee(ligne, contexte) {
    return ligne?.active === 1 && ligne.seance === contexte.seance &&
      ligne.proprietaire === contexte.proprietaire && ligne.session === contexte.session;
  }

  dansLesDelais(ligne) {
    const maintenant = Date.now();
    return ligne.echeance > maintenant && ligne.fin_seance > maintenant;
  }

  async reserver(contexte, jeton) {
    const empreinteJeton = await empreinteL5(jeton);
    return this.stockage.transactionSync(() => {
      const ligne = this.lire(contexte.id);
      if (!this.autorisee(ligne, contexte) || !this.dansLesDelais(ligne) ||
          ligne.autorisation !== empreinteJeton || ligne.empreinte !== contexte.empreinte) return false;
      const decision = reserverAppel(ligne);
      if (!decision) return false;
      this.sql.exec("UPDATE l5_seances SET compteur = compteur + ? WHERE id = ?", decision.variation, ligne.seance);
      this.sql.exec("UPDATE l5_attentes SET etat = ?, autorisation = NULL WHERE id = ?", decision.etat, contexte.id);
      return true;
    });
  }

  recomposer(ligne) {
    const morceaux = this.sql.exec(
      "SELECT position, contenu FROM l5_morceaux WHERE attente = ? ORDER BY position", ligne.id,
    ).toArray();
    if (morceaux.length !== ligne.morceaux || morceaux.some((m, i) => m.position !== i)) return null;
    const longueur = morceaux.reduce((total, m) => total + m.contenu.byteLength, 0);
    if (longueur !== ligne.longueur) return null;
    const corps = new Uint8Array(longueur);
    let position = 0;
    for (const { contenu } of morceaux) {
      const octets = new Uint8Array(contenu);
      corps.set(octets, position);
      position += octets.length;
    }
    try {
      return new TextDecoder("utf-8", { fatal: true, ignoreBOM: true }).decode(corps);
    } catch {
      return null;
    }
  }

  async relire(contexte) {
    const avant = this.lire(contexte.id);
    if (!this.autorisee(avant, contexte) || avant.etat !== "reservee") return null;
    const corps = this.recomposer(avant);
    const empreinte = corps === null ? null : await empreinteL5(corps);
    return this.stockage.transactionSync(() => {
      const ligne = this.lire(contexte.id);
      if (!this.autorisee(ligne, contexte) || ligne.etat !== "reservee") return null;
      const relectureValide = this.dansLesDelais(ligne) && empreinte !== null &&
        empreinte === ligne.empreinte && empreinte === contexte.empreinte &&
        this.recomposer(ligne) === corps;
      const decision = terminerReservation({ etat: ligne.etat, memeSeance: true, relectureValide });
      this.sql.exec("UPDATE l5_attentes SET etat = ? WHERE id = ?", decision.etat, contexte.id);
      this.sql.exec("UPDATE l5_seances SET compteur = compteur + ? WHERE id = ?", decision.variation, ligne.seance);
      this.sql.exec("DELETE FROM l5_morceaux WHERE attente = ?", contexte.id);
      return relectureValide ? corps : null;
    });
  }
}
