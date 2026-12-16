import { empreinteApprouvee, instantaneR5 } from "./jeu-l5.js";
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

  seance(contexte) {
    return this.sql.exec("SELECT *, id AS seance, echeance AS fin_seance FROM l5_seances WHERE id = ?", contexte.seance)
      .toArray()[0];
  }

  sessionValide(contexte) {
    return this.sql.exec("SELECT 1 FROM sessions WHERE empreinte = ? AND email = ? AND expire > ?",
      contexte.session, contexte.proprietaire, Date.now()).toArray().length === 1;
  }

  ouvrir(contexte, echeance, plafond) {
    return this.stockage.transactionSync(() => {
      if (!this.sessionValide(contexte) ||
          this.sql.exec("SELECT 1 FROM l5_seances WHERE active = 1 LIMIT 1").toArray().length) return null;
      const seance = crypto.randomUUID();
      if (echeance <= Date.now()) return null;
      this.sql.exec("INSERT INTO l5_seances VALUES (?, ?, ?, ?, ?, 0, 1)",
        seance, contexte.proprietaire, contexte.session, echeance, plafond);
      return { seance, echeance, plafond };
    });
  }

  async jeu(contexte) {
    if (!empreinteApprouvee(contexte.jeu)) return null;
    const instantane = instantaneR5(this.sql);
    return instantane !== null && await empreinteL5(instantane) === contexte.jeu ? instantane : null;
  }

  async preparer(contexte) {
    const jeu = await this.jeu(contexte);
    if (jeu === null) return null;
    const taches = JSON.parse(jeu).find(([nom]) => nom === "taches")?.[2] ?? [];
    const corps = JSON.stringify({
      model: "sigma-test-simulation", max_tokens: 300,
      messages: [{ role: "user", content: JSON.stringify({ consigne: "Résume les tâches de recette.", taches }) }],
    });
    const octets = new TextEncoder().encode(corps);
    if (octets.length > 2 * 1024 * 1024) return null;
    const empreinte = await empreinteL5(corps);
    return this.stockage.transactionSync(() => {
      const seance = this.seance(contexte);
      if (!this.autorisee(seance, contexte) || !this.dansLesDelais(seance) ||
          !this.sessionValide(contexte) || instantaneR5(this.sql) !== jeu) return null;
      const compte = this.sql.exec(
        "SELECT count(*) AS nombre FROM l5_attentes WHERE seance = ? AND etat IN ('attente','confirmee','reservee')", contexte.seance,
      ).one().nombre;
      if (compte >= 10) return null;
      const id = crypto.randomUUID();
      const echeance = Math.min(seance.echeance, Date.now() + 10 * 60_000);
      const taille = 512 * 1024;
      const morceaux = Math.ceil(octets.length / taille);
      this.sql.exec("INSERT INTO l5_attentes VALUES (?, ?, ?, ?, ?, ?, NULL, 'attente')",
        id, contexte.seance, echeance, empreinte, morceaux, octets.length);
      for (let i = 0; i < morceaux; i++) {
        this.sql.exec("INSERT INTO l5_morceaux VALUES (?, ?, ?)", id, i,
          octets.slice(i * taille, (i + 1) * taille).buffer);
      }
      return { id, empreinte, echeance };
    });
  }

  consulter(contexte) {
    const ligne = this.lire(contexte.id);
    if (!this.autorisee(ligne, contexte) || !this.dansLesDelais(ligne) ||
        !this.sessionValide(contexte) || !["attente", "confirmee"].includes(ligne.etat)) return null;
    const corps = this.recomposer(ligne);
    return corps === null ? null : { corps, empreinte: ligne.empreinte };
  }

  async confirmer(contexte, empreinteCourte) {
    const jeton = crypto.randomUUID();
    const hache = await empreinteL5(jeton);
    return this.stockage.transactionSync(() => {
      const ligne = this.lire(contexte.id);
      if (!this.autorisee(ligne, contexte) || !this.dansLesDelais(ligne) ||
          !this.sessionValide(contexte) || ligne.etat !== "attente" ||
          ligne.empreinte.slice(0, 12) !== empreinteCourte) return null;
      this.sql.exec("UPDATE l5_attentes SET etat = 'confirmee', autorisation = ? WHERE id = ?", hache, contexte.id);
      return { jeton, empreinte: ligne.empreinte };
    });
  }

  fermer(contexte) {
    return this.stockage.transactionSync(() => {
      if (!this.autorisee(this.seance(contexte), contexte) || !this.sessionValide(contexte)) return null;
      this.sql.exec("UPDATE l5_seances SET active = 0 WHERE id = ?", contexte.seance);
      this.purgerDansTransaction();
      return { fermee: true };
    });
  }

  purger() {
    this.stockage.transactionSync(() => this.purgerDansTransaction());
  }

  purgerDansTransaction() {
    const maintenant = Date.now();
    this.sql.exec("UPDATE l5_seances SET active = 0 WHERE active = 1 AND echeance <= ?", maintenant);
    const perimees = this.sql.exec(`
      SELECT a.id, a.empreinte, a.etat, a.seance, s.active
      FROM l5_attentes a JOIN l5_seances s ON s.id = a.seance
      WHERE a.etat IN ('attente','confirmee','reservee') AND (s.active = 0 OR a.echeance <= ?)
    `, maintenant).toArray();
    for (const ligne of perimees) {
      if (ligne.etat === "reservee" && ligne.active === 1) {
        this.sql.exec("UPDATE l5_seances SET compteur = compteur - 1 WHERE id = ?", ligne.seance);
      }
      this.sql.exec("DELETE FROM l5_morceaux WHERE attente = ?", ligne.id);
      this.sql.exec("UPDATE l5_attentes SET etat = 'purgee', autorisation = NULL WHERE id = ?", ligne.id);
      console.info(JSON.stringify({ evenement: "l5-purge", empreinte: ligne.empreinte, motif: ligne.active ? "echeance" : "seance-fermee" }));
    }
  }
  async reserver(contexte, jeton) {
    const empreinteJeton = await empreinteL5(jeton);
    const jeu = contexte.jeu ? await this.jeu(contexte) : null;
    return this.stockage.transactionSync(() => {
      const ligne = this.lire(contexte.id);
      if (!this.autorisee(ligne, contexte) || !this.dansLesDelais(ligne) ||
          (contexte.jeu && (jeu === null || !this.sessionValide(contexte) || instantaneR5(this.sql) !== jeu)) ||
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
    const jeu = contexte.jeu ? await this.jeu(contexte) : null;
    return this.stockage.transactionSync(() => {
      const ligne = this.lire(contexte.id);
      if (!this.autorisee(ligne, contexte) || ligne.etat !== "reservee") return null;
      const relectureValide = this.dansLesDelais(ligne) && empreinte !== null &&
        empreinte === ligne.empreinte && empreinte === contexte.empreinte &&
        this.recomposer(ligne) === corps && (!contexte.jeu ||
          (jeu !== null && this.sessionValide(contexte) && instantaneR5(this.sql) === jeu));
      const decision = terminerReservation({ etat: ligne.etat, memeSeance: true, relectureValide });
      this.sql.exec("UPDATE l5_attentes SET etat = ? WHERE id = ?", decision.etat, contexte.id);
      this.sql.exec("UPDATE l5_seances SET compteur = compteur + ? WHERE id = ?", decision.variation, ligne.seance);
      this.sql.exec("DELETE FROM l5_morceaux WHERE attente = ?", contexte.id);
      return relectureValide ? corps : null;
    });
  }
}
