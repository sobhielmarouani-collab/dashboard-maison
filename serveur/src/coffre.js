/*
 * Coffre : Durable Object qui garde, côté serveur,
 *   - les sessions ouvertes (empreinte du jeton, adresse, date d'expiration) ;
 *   - les demandes récentes de chaque adresse, pour la limite par heure ;
 *   - le jeton de rafraîchissement de l'agenda Google de chaque adresse, chiffré, et le périmètre accordé (étape 4) ;
 *   - les propositions de rendez-vous en attente de confirmation (étape 4), à usage unique, 10 minutes ;
 *   - des réglages communs à tous les appareils : rubriques et sources d'actualités (étape 6) ;
 *   - les comptes créés par la direction (profil, droits, actif ou non) et l'historique des actions importantes.
 * Une seule instance (« principal ») suffit pour un usage familial.
 * Le jeton de session lui-même n'est jamais stocké : seulement son empreinte SHA-256.
 */
import { DurableObject } from "cloudflare:workers";

const UNE_HEURE = 60 * 60 * 1000;

export class Coffre extends DurableObject {
  constructor(ctx, env) {
    super(ctx, env);
    this.sql = ctx.storage.sql;
    this.sql.exec(`
      CREATE TABLE IF NOT EXISTS sessions (
        empreinte TEXT PRIMARY KEY,
        email     TEXT NOT NULL,
        expire    INTEGER NOT NULL
      );
      CREATE TABLE IF NOT EXISTS demandes (
        email TEXT NOT NULL,
        quand INTEGER NOT NULL
      );
      CREATE INDEX IF NOT EXISTS demandes_email ON demandes (email, quand);
      CREATE TABLE IF NOT EXISTS agenda_google (
        email   TEXT PRIMARY KEY,
        chiffre TEXT NOT NULL,
        relie   INTEGER NOT NULL
      );
      CREATE TABLE IF NOT EXISTS reglages (
        cle    TEXT PRIMARY KEY,
        valeur TEXT NOT NULL
      );
      CREATE TABLE IF NOT EXISTS propositions (
        id      TEXT PRIMARY KEY,
        email   TEXT NOT NULL,
        donnees TEXT NOT NULL,
        expire  INTEGER NOT NULL
      );
      CREATE TABLE IF NOT EXISTS comptes (
        email   TEXT PRIMARY KEY,
        nom     TEXT NOT NULL DEFAULT '',
        profil  TEXT NOT NULL,
        actif   INTEGER NOT NULL DEFAULT 1,
        droits  TEXT NOT NULL DEFAULT '{}',
        cree    INTEGER NOT NULL,
        modifie INTEGER NOT NULL
      );
      CREATE TABLE IF NOT EXISTS preferences (
        email  TEXT NOT NULL,
        cle    TEXT NOT NULL,
        valeur TEXT NOT NULL,
        PRIMARY KEY (email, cle)
      );
      CREATE TABLE IF NOT EXISTS briefings (
        pour          TEXT NOT NULL,
        jour          TEXT NOT NULL,
        texte         TEXT NOT NULL,
        auteur        TEXT NOT NULL,
        indisponibles TEXT NOT NULL DEFAULT '[]',
        depuis        TEXT NOT NULL DEFAULT '[]',
        cree          INTEGER NOT NULL,
        lu            INTEGER NOT NULL DEFAULT 0,
        versions      INTEGER NOT NULL DEFAULT 1,
        PRIMARY KEY (pour, jour)
      );
      CREATE TABLE IF NOT EXISTS conso (
        jour   TEXT NOT NULL,
        type   TEXT NOT NULL,
        nombre INTEGER NOT NULL DEFAULT 0,
        entree INTEGER NOT NULL DEFAULT 0,
        sortie INTEGER NOT NULL DEFAULT 0,
        PRIMARY KEY (jour, type)
      );
      CREATE TABLE IF NOT EXISTS idees (
        id         INTEGER PRIMARY KEY AUTOINCREMENT,
        auteur     TEXT NOT NULL,
        auteur_nom TEXT NOT NULL,
        texte      TEXT NOT NULL,
        quand      INTEGER NOT NULL,
        etat       TEXT NOT NULL DEFAULT 'nouvelle'
      );
      CREATE TABLE IF NOT EXISTS photos (
        id      TEXT PRIMARY KEY,
        donnee  TEXT NOT NULL,
        modifie INTEGER NOT NULL,
        auteur  TEXT NOT NULL
      );
      CREATE TABLE IF NOT EXISTS partage (
        cle     TEXT PRIMARY KEY,
        valeur  TEXT NOT NULL,
        modifie INTEGER NOT NULL,
        auteur  TEXT NOT NULL
      );
      CREATE TABLE IF NOT EXISTS taches (
        id       INTEGER PRIMARY KEY AUTOINCREMENT,
        texte    TEXT NOT NULL,
        auteur   TEXT NOT NULL,
        pour     TEXT NOT NULL,
        priorite INTEGER NOT NULL DEFAULT 0,
        limite   TEXT NOT NULL DEFAULT '',
        fait     INTEGER NOT NULL DEFAULT 0,
        cree     INTEGER NOT NULL,
        modifie  INTEGER NOT NULL
      );
      CREATE INDEX IF NOT EXISTS taches_pour ON taches (pour);
      CREATE TABLE IF NOT EXISTS avis (
        id    INTEGER PRIMARY KEY AUTOINCREMENT,
        pour  TEXT NOT NULL,
        quand INTEGER NOT NULL,
        texte TEXT NOT NULL,
        lu    INTEGER NOT NULL DEFAULT 0
      );
      CREATE TABLE IF NOT EXISTS journal (
        id     INTEGER PRIMARY KEY AUTOINCREMENT,
        quand  INTEGER NOT NULL,
        auteur TEXT NOT NULL,
        action TEXT NOT NULL,
        detail TEXT NOT NULL DEFAULT ''
      );
    `);
    // colonne ajoutée après coup : les liaisons faites avant n'ont pas de périmètre (lecture seule)
    const colonnes = this.sql.exec("PRAGMA table_info(agenda_google)").toArray().map((c) => c.name);
    if (!colonnes.includes("portee")) this.sql.exec("ALTER TABLE agenda_google ADD COLUMN portee TEXT");
    // suivi des tâches données : prise en charge par le destinataire, et son point d'avancement
    const colT = this.sql.exec("PRAGMA table_info(taches)").toArray().map((c) => c.name);
    if (!colT.includes("pris")) this.sql.exec("ALTER TABLE taches ADD COLUMN pris INTEGER NOT NULL DEFAULT 0");
    if (!colT.includes("note")) this.sql.exec("ALTER TABLE taches ADD COLUMN note TEXT NOT NULL DEFAULT ''");
  }

  creerSession(empreinte, email, expire) {
    const maintenant = Date.now();
    this.sql.exec("DELETE FROM sessions WHERE expire <= ?", maintenant);
    this.sql.exec("INSERT INTO sessions (empreinte, email, expire) VALUES (?, ?, ?)", empreinte, email, expire);
  }

  /* Renvoie l'adresse liée à la session, ou null si elle n'existe pas ou a expiré. */
  lireSession(empreinte) {
    const ligne = this.sql.exec("SELECT email, expire FROM sessions WHERE empreinte = ?", empreinte).toArray()[0];
    if (!ligne) return null;
    if (ligne.expire <= Date.now()) {
      this.sql.exec("DELETE FROM sessions WHERE empreinte = ?", empreinte);
      return null;
    }
    return ligne.email;
  }

  /* ---------- comptes et profils (les droits sont calculés dans comptes.js) ---------- */

  lireCompte(email) {
    return this.sql.exec("SELECT email, nom, profil, actif, droits, modifie FROM comptes WHERE email = ?", email).toArray()[0] || null;
  }

  listerComptes() {
    return this.sql.exec("SELECT email, nom, profil, actif, droits, modifie FROM comptes ORDER BY profil, email").toArray();
  }

  /* Crée ou met à jour un compte. Un compte désactivé perd aussitôt ses sessions ouvertes. */
  ecrireCompte(email, nom, profil, actif, droits) {
    const maintenant = Date.now();
    this.sql.exec(
      "INSERT INTO comptes (email, nom, profil, actif, droits, cree, modifie) VALUES (?, ?, ?, ?, ?, ?, ?) ON CONFLICT(email) DO UPDATE SET nom = excluded.nom, profil = excluded.profil, actif = excluded.actif, droits = excluded.droits, modifie = excluded.modifie",
      email, nom, profil, actif ? 1 : 0, droits, maintenant, maintenant,
    );
    if (!actif) this.sql.exec("DELETE FROM sessions WHERE email = ?", email);
  }

  /* ---------- préférences d'affichage de chaque personne (avatar…) : aucun lien avec les droits ---------- */

  lirePreferences(email) {
    return Object.fromEntries(this.sql.exec("SELECT cle, valeur FROM preferences WHERE email = ?", email).toArray().map((l) => [l.cle, l.valeur]));
  }

  ecrirePreference(email, cle, valeur) {
    this.sql.exec("INSERT INTO preferences (email, cle, valeur) VALUES (?, ?, ?) ON CONFLICT(email, cle) DO UPDATE SET valeur = excluded.valeur", email, cle, valeur);
  }

  /* ---------- listes partagées (droits vérifiés dans partage.js) ---------- */

  lirePartage(cle) {
    return this.sql.exec("SELECT valeur, modifie FROM partage WHERE cle = ?", cle).toArray()[0] || null;
  }

  ecrirePartage(cle, valeur, auteur) {
    this.sql.exec("INSERT INTO partage (cle, valeur, modifie, auteur) VALUES (?, ?, ?, ?) ON CONFLICT(cle) DO UPDATE SET valeur = excluded.valeur, modifie = excluded.modifie, auteur = excluded.auteur", cle, valeur, Date.now(), auteur);
  }

  /* ---------- briefings de Sigma (rédigés une fois par jour et par personne, gardés 60 jours) ---------- */

  lireBriefing(pour, jour) {
    return this.sql.exec("SELECT * FROM briefings WHERE pour = ? AND jour = ?", pour, jour).toArray()[0] || null;
  }

  dernierBriefing(pour, avantJour) {
    return this.sql.exec("SELECT jour, texte FROM briefings WHERE pour = ? AND jour < ? ORDER BY jour DESC LIMIT 1", pour, avantJour).toArray()[0] || null;
  }

  ecrireBriefing(pour, jour, texte, auteur, indisponibles, depuis) {
    this.sql.exec(
      "INSERT INTO briefings (pour, jour, texte, auteur, indisponibles, depuis, cree) VALUES (?, ?, ?, ?, ?, ?, ?) ON CONFLICT(pour, jour) DO UPDATE SET texte = excluded.texte, auteur = excluded.auteur, indisponibles = excluded.indisponibles, cree = excluded.cree, lu = 0, versions = versions + 1",
      pour, jour, texte, auteur, indisponibles, depuis, Date.now(),
    );
    this.sql.exec("DELETE FROM briefings WHERE cree < ?", Date.now() - 60 * 24 * 60 * 60 * 1000);
  }

  marquerBriefingLu(pour, jour) {
    this.sql.exec("UPDATE briefings SET lu = 1 WHERE pour = ? AND jour = ?", pour, jour);
  }

  /* compteur de consommation (appels à l'IA, par jour et par usage) : servira au suivi des coûts dans les réglages */
  noterConso(jour, type, nombre, entree, sortie) {
    this.sql.exec("INSERT INTO conso (jour, type, nombre, entree, sortie) VALUES (?, ?, ?, ?, ?) ON CONFLICT(jour, type) DO UPDATE SET nombre = nombre + excluded.nombre, entree = entree + excluded.entree, sortie = sortie + excluded.sortie", jour, type, nombre, entree, sortie);
  }

  /* ---------- boîte à idées (règles d'accès dans idees.js) ---------- */

  /* auteur null : toutes les idées (direction). Sinon celles de cette adresse. */
  listerIdees(auteur) {
    return auteur
      ? this.sql.exec("SELECT * FROM idees WHERE auteur = ? ORDER BY id DESC LIMIT 200", auteur).toArray()
      : this.sql.exec("SELECT * FROM idees ORDER BY id DESC LIMIT 200").toArray();
  }

  lireIdee(id) {
    return this.sql.exec("SELECT * FROM idees WHERE id = ?", id).toArray()[0] || null;
  }

  creerIdee(auteur, nom, texte) {
    this.sql.exec("INSERT INTO idees (auteur, auteur_nom, texte, quand) VALUES (?, ?, ?, ?)", auteur, nom, texte, Date.now());
  }

  etatIdee(id, etat) {
    this.sql.exec("UPDATE idees SET etat = ? WHERE id = ?", etat, id);
  }

  supprimerIdee(id) {
    this.sql.exec("DELETE FROM idees WHERE id = ?", id);
  }

  /* ---------- images des chantiers (droits vérifiés dans partage.js) ---------- */

  lirePhotos(ids) {
    const photos = {};
    for (const id of ids) {
      const l = this.sql.exec("SELECT donnee FROM photos WHERE id = ?", id).toArray()[0];
      if (l) photos[id] = l.donnee;
    }
    return photos;
  }

  ecrirePhoto(id, donnee, auteur) {
    this.sql.exec("INSERT INTO photos (id, donnee, modifie, auteur) VALUES (?, ?, ?, ?) ON CONFLICT(id) DO UPDATE SET donnee = excluded.donnee, modifie = excluded.modifie, auteur = excluded.auteur", id, donnee, Date.now(), auteur);
  }

  supprimerPhoto(id) {
    this.sql.exec("DELETE FROM photos WHERE id = ?", id);
  }

  purgerPhotos(gardes) {
    const garde = new Set(gardes);
    for (const l of this.sql.exec("SELECT id FROM photos").toArray()) if (!garde.has(l.id)) this.sql.exec("DELETE FROM photos WHERE id = ?", l.id);
  }

  /* ---------- tâches partagées (les règles d'accès sont dans taches.js) ---------- */

  /* email null : toutes les tâches (direction). Sinon celles reçues ou données par cette adresse. */
  listerTaches(email) {
    const depuis = Date.now() - 90 * 24 * 60 * 60 * 1000; // les tâches terminées restent visibles 90 jours
    return email
      ? this.sql.exec("SELECT * FROM taches WHERE (pour = ? OR auteur = ?) AND (fait = 0 OR fait > ?) ORDER BY fait > 0, priorite DESC, limite = '', limite, id", email, email, depuis).toArray()
      : this.sql.exec("SELECT * FROM taches WHERE fait = 0 OR fait > ? ORDER BY fait > 0, priorite DESC, limite = '', limite, id", depuis).toArray();
  }

  lireTache(id) {
    return this.sql.exec("SELECT * FROM taches WHERE id = ?", id).toArray()[0] || null;
  }

  creerTache(texte, auteur, pour, priorite, limite, fait = 0) {
    const m = Date.now();
    return this.sql.exec("INSERT INTO taches (texte, auteur, pour, priorite, limite, fait, cree, modifie) VALUES (?, ?, ?, ?, ?, ?, ?, ?) RETURNING id", texte, auteur, pour, priorite, limite, fait, m, m).toArray()[0].id;
  }

  modifierTache(id, texte, pour, priorite, limite) {
    this.sql.exec("UPDATE taches SET texte = ?, pour = ?, priorite = ?, limite = ?, modifie = ? WHERE id = ?", texte, pour, priorite, limite, Date.now(), id);
  }

  cocherTache(id, fait) {
    const m = Date.now();
    this.sql.exec("UPDATE taches SET fait = ?, modifie = ? WHERE id = ?", fait ? m : 0, m, id);
  }

  accepterTache(id) {
    const m = Date.now();
    this.sql.exec("UPDATE taches SET pris = ?, modifie = ? WHERE id = ?", m, m, id);
  }

  noterTache(id, note) {
    this.sql.exec("UPDATE taches SET note = ?, modifie = ? WHERE id = ?", note, Date.now(), id);
  }

  supprimerTache(id) {
    this.sql.exec("DELETE FROM taches WHERE id = ?", id);
  }

  /* ---------- avis internes (une tâche reçue, une tâche terminée…) ---------- */

  creerAvis(pour, texte) {
    this.sql.exec("INSERT INTO avis (pour, quand, texte) VALUES (?, ?, ?)", pour, Date.now(), String(texte).slice(0, 300));
    this.sql.exec("DELETE FROM avis WHERE quand < ?", Date.now() - 60 * 24 * 60 * 60 * 1000);
  }

  lireAvis(pour) {
    return this.sql.exec("SELECT id, quand, texte FROM avis WHERE pour = ? AND lu = 0 ORDER BY id DESC LIMIT 30", pour).toArray();
  }

  /* les derniers avis, lus ou non : l'historique montré par la cloche */
  lireAvisRecents(pour) {
    return this.sql.exec("SELECT id, quand, texte, lu FROM avis WHERE pour = ? ORDER BY id DESC LIMIT 15", pour).toArray();
  }

  marquerAvisLus(pour) {
    this.sql.exec("UPDATE avis SET lu = 1 WHERE pour = ?", pour);
  }

  /* ---------- historique des actions importantes ---------- */

  noter(auteur, action, detail = "") {
    this.sql.exec("INSERT INTO journal (quand, auteur, action, detail) VALUES (?, ?, ?, ?)", Date.now(), auteur, action, String(detail).slice(0, 500));
    this.sql.exec("DELETE FROM journal WHERE id <= (SELECT MAX(id) FROM journal) - 2000"); // on garde les 2000 dernières lignes
  }

  lireJournal(limite = 100) {
    return this.sql.exec("SELECT quand, auteur, action, detail FROM journal ORDER BY id DESC LIMIT ?", Math.min(500, Math.max(1, limite | 0))).toArray();
  }

  /* ---------- réglages communs (étape 6 : rubriques et sources d'actualités) ---------- */

  lireReglage(cle) {
    const ligne = this.sql.exec("SELECT valeur FROM reglages WHERE cle = ?", cle).toArray()[0];
    return ligne ? ligne.valeur : null;
  }

  /* valeur null : retour à la valeur d'origine */
  ecrireReglage(cle, valeur) {
    if (valeur === null) this.sql.exec("DELETE FROM reglages WHERE cle = ?", cle);
    else this.sql.exec("INSERT INTO reglages (cle, valeur) VALUES (?, ?) ON CONFLICT(cle) DO UPDATE SET valeur = excluded.valeur", cle, valeur);
  }

  /* ---------- agenda Google (jeton déjà chiffré par l'appelant) ---------- */

  enregistrerAgenda(email, chiffre, portee) {
    this.sql.exec(
      "INSERT INTO agenda_google (email, chiffre, relie, portee) VALUES (?, ?, ?, ?) ON CONFLICT(email) DO UPDATE SET chiffre = excluded.chiffre, relie = excluded.relie, portee = excluded.portee",
      email,
      chiffre,
      Date.now(),
      portee || "",
    );
  }

  /* Périmètre accordé par Google lors de la liaison (chaîne vide pour une liaison antérieure). */
  porteeAgenda(email) {
    const ligne = this.sql.exec("SELECT portee FROM agenda_google WHERE email = ?", email).toArray()[0];
    return ligne ? ligne.portee || "" : null;
  }

  /* ---------- propositions de rendez-vous en attente de confirmation ---------- */

  creerProposition(id, email, donnees, expire) {
    this.sql.exec("DELETE FROM propositions WHERE expire <= ? OR email = ?", Date.now(), email); // une seule à la fois par adresse
    this.sql.exec("INSERT INTO propositions (id, email, donnees, expire) VALUES (?, ?, ?, ?)", id, email, donnees, expire);
  }

  /* Renvoie la proposition et l'efface aussitôt (usage unique), ou null si absente, expirée ou d'une autre adresse. */
  prendreProposition(id, email) {
    const ligne = this.sql.exec("SELECT donnees, expire FROM propositions WHERE id = ? AND email = ?", id, email).toArray()[0];
    this.sql.exec("DELETE FROM propositions WHERE id = ? AND email = ?", id, email);
    if (!ligne || ligne.expire <= Date.now()) return null;
    return ligne.donnees;
  }

  lireAgenda(email) {
    const ligne = this.sql.exec("SELECT chiffre FROM agenda_google WHERE email = ?", email).toArray()[0];
    return ligne ? ligne.chiffre : null;
  }

  supprimerAgenda(email) {
    this.sql.exec("DELETE FROM agenda_google WHERE email = ?", email);
  }

  supprimerSession(empreinte) {
    this.sql.exec("DELETE FROM sessions WHERE empreinte = ?", empreinte);
  }

  /*
   * Enregistre une demande si la limite n'est pas atteinte sur les soixante dernières minutes.
   * Renvoie { accepte, restant, reessayerDans } (reessayerDans en secondes).
   */
  compterDemande(email, limite) {
    const maintenant = Date.now();
    const debut = maintenant - UNE_HEURE;
    this.sql.exec("DELETE FROM demandes WHERE quand <= ?", debut);
    const recentes = this.sql
      .exec("SELECT quand FROM demandes WHERE email = ? ORDER BY quand ASC", email)
      .toArray();
    if (recentes.length >= limite) {
      const plusAncienne = recentes[recentes.length - limite].quand;
      return { accepte: false, restant: 0, reessayerDans: Math.ceil((plusAncienne + UNE_HEURE - maintenant) / 1000) };
    }
    this.sql.exec("INSERT INTO demandes (email, quand) VALUES (?, ?)", email, maintenant);
    return { accepte: true, restant: limite - recentes.length - 1, reessayerDans: 0 };
  }
}
