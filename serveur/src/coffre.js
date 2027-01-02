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
import { morceau, plan, repere } from "./sauvegarde.js";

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
      CREATE TABLE IF NOT EXISTS an_fiches (
        id        TEXT PRIMARY KEY,
        adresse   TEXT NOT NULL DEFAULT '',
        reference TEXT NOT NULL DEFAULT '',
        alias     TEXT NOT NULL DEFAULT '[]',
        marche    REAL NOT NULL DEFAULT 0,
        budgets   TEXT NOT NULL DEFAULT '{}',
        archive   INTEGER NOT NULL DEFAULT 0
      );
      CREATE TABLE IF NOT EXISTS an_factures (
        id          TEXT PRIMARY KEY,
        hash        TEXT NOT NULL,
        fichier     TEXT NOT NULL,
        taille      INTEGER NOT NULL DEFAULT 0,
        fournisseur TEXT NOT NULL DEFAULT '',
        cle         TEXT NOT NULL DEFAULT '',
        numero      TEXT NOT NULL DEFAULT '',
        date        TEXT NOT NULL DEFAULT '',
        type        TEXT NOT NULL DEFAULT 'facture',
        total_ht    REAL NOT NULL DEFAULT 0,
        total_ttc   REAL NOT NULL DEFAULT 0,
        etat        TEXT NOT NULL DEFAULT 'a_valider',
        auto        INTEGER NOT NULL DEFAULT 0,
        motifs      TEXT NOT NULL DEFAULT '[]',
        lignes      TEXT NOT NULL DEFAULT '[]',
        remarque    TEXT NOT NULL DEFAULT '',
        cree        INTEGER NOT NULL,
        maj         INTEGER NOT NULL,
        par         TEXT NOT NULL DEFAULT ''
      );
      CREATE TABLE IF NOT EXISTS an_fichiers (
        hash   TEXT NOT NULL,
        n      INTEGER NOT NULL,
        donnee TEXT NOT NULL,
        PRIMARY KEY (hash, n)
      );
      CREATE TABLE IF NOT EXISTS an_regles (
        cle         TEXT PRIMARY KEY,
        fournisseur TEXT NOT NULL,
        chantier    TEXT NOT NULL,
        categorie   TEXT NOT NULL DEFAULT ''
      );
      CREATE TABLE IF NOT EXISTS an_historique (
        id      INTEGER PRIMARY KEY AUTOINCREMENT,
        facture TEXT NOT NULL,
        quand   INTEGER NOT NULL,
        qui     TEXT NOT NULL,
        action  TEXT NOT NULL,
        detail  TEXT NOT NULL DEFAULT ''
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
      CREATE TABLE IF NOT EXISTS envois (
        auteur  TEXT NOT NULL,
        cle     TEXT NOT NULL,
        contenu TEXT NOT NULL,
        quand   INTEGER NOT NULL,
        PRIMARY KEY (auteur, cle)
      );
      CREATE TABLE IF NOT EXISTS lignes_supprimees (
        liste TEXT NOT NULL,
        id    TEXT NOT NULL,
        quand INTEGER NOT NULL,
        PRIMARY KEY (liste, id)
      );
      CREATE TABLE IF NOT EXISTS agenda_commun (
        id           INTEGER PRIMARY KEY AUTOINCREMENT,
        titre        TEXT NOT NULL,
        genre        TEXT NOT NULL,
        chantier     TEXT NOT NULL DEFAULT '',
        debut        TEXT NOT NULL,
        fin          TEXT NOT NULL,
        lieu         TEXT NOT NULL DEFAULT '',
        participants TEXT NOT NULL DEFAULT '[]',
        auteur       TEXT NOT NULL,
        cree         INTEGER NOT NULL,
        modifie      INTEGER NOT NULL
      );
      CREATE INDEX IF NOT EXISTS agenda_commun_debut ON agenda_commun (debut);
      CREATE TABLE IF NOT EXISTS avis (
        id    INTEGER PRIMARY KEY AUTOINCREMENT,
        pour  TEXT NOT NULL,
        quand INTEGER NOT NULL,
        texte TEXT NOT NULL,
        lu    INTEGER NOT NULL DEFAULT 0
      );
      CREATE TABLE IF NOT EXISTS adm_pieces (
        id        TEXT PRIMARY KEY,
        chantier  TEXT NOT NULL,
        type      TEXT NOT NULL,
        libelle   TEXT NOT NULL DEFAULT '',
        tiers     TEXT NOT NULL DEFAULT '',
        etat      TEXT NOT NULL DEFAULT 'manquant',
        date      TEXT NOT NULL DEFAULT '',
        echeance  TEXT NOT NULL DEFAULT '',
        prevue    TEXT NOT NULL DEFAULT '',
        effective TEXT NOT NULL DEFAULT '',
        lien      TEXT NOT NULL DEFAULT '',
        drive_id  TEXT NOT NULL DEFAULT '',
        note      TEXT NOT NULL DEFAULT '',
        cree      INTEGER NOT NULL DEFAULT 0,
        modifie   INTEGER NOT NULL DEFAULT 0,
        par       TEXT NOT NULL DEFAULT ''
      );
      CREATE INDEX IF NOT EXISTS adm_pieces_chantier ON adm_pieces (chantier);
      CREATE TABLE IF NOT EXISTS adm_historique (
        id       INTEGER PRIMARY KEY AUTOINCREMENT,
        piece    TEXT NOT NULL,
        chantier TEXT NOT NULL DEFAULT '',
        quand    INTEGER NOT NULL,
        qui      TEXT NOT NULL,
        action   TEXT NOT NULL,
        detail   TEXT NOT NULL DEFAULT ''
      );
      CREATE INDEX IF NOT EXISTS adm_historique_piece ON adm_historique (piece);
      CREATE TABLE IF NOT EXISTS prorata (
        chantier TEXT PRIMARY KEY,
        nom      TEXT NOT NULL DEFAULT '',
        donnees  TEXT NOT NULL,
        version  INTEGER NOT NULL,
        modifie  INTEGER NOT NULL,
        par      TEXT NOT NULL
      );
      CREATE TABLE IF NOT EXISTS prorata_historique (
        id       INTEGER PRIMARY KEY AUTOINCREMENT,
        chantier TEXT NOT NULL,
        quand    INTEGER NOT NULL,
        qui      TEXT NOT NULL,
        action   TEXT NOT NULL,
        detail   TEXT NOT NULL DEFAULT ''
      );
      CREATE INDEX IF NOT EXISTS prorata_historique_chantier ON prorata_historique (chantier);
      CREATE TABLE IF NOT EXISTS facturation (
        cle     TEXT PRIMARY KEY,
        donnees TEXT NOT NULL,
        version INTEGER NOT NULL,
        modifie INTEGER NOT NULL,
        par     TEXT NOT NULL
      );
      CREATE TABLE IF NOT EXISTS appels_offres (
        id      TEXT PRIMARY KEY,
        donnees TEXT NOT NULL,
        version INTEGER NOT NULL,
        modifie INTEGER NOT NULL,
        par     TEXT NOT NULL
      );
      CREATE TABLE IF NOT EXISTS personnel (
        id      TEXT PRIMARY KEY,
        donnees TEXT NOT NULL,
        version INTEGER NOT NULL,
        modifie INTEGER NOT NULL,
        par     TEXT NOT NULL
      );
      CREATE TABLE IF NOT EXISTS alertes (
        cle       TEXT NOT NULL,
        pour      TEXT NOT NULL,
        categorie TEXT NOT NULL,
        source    TEXT NOT NULL DEFAULT '',
        objet     TEXT NOT NULL DEFAULT '',
        chantier  TEXT NOT NULL DEFAULT '',
        niveau    TEXT NOT NULL DEFAULT 'information',
        titre     TEXT NOT NULL DEFAULT '',
        detail    TEXT NOT NULL DEFAULT '',
        echeance  TEXT NOT NULL DEFAULT '',
        etat      TEXT NOT NULL DEFAULT 'nouvelle',
        jalon     TEXT NOT NULL DEFAULT '',
        reporte   TEXT NOT NULL DEFAULT '',
        remontee  INTEGER NOT NULL DEFAULT 0,
        depuis    INTEGER NOT NULL DEFAULT 0,
        cree      INTEGER NOT NULL DEFAULT 0,
        modifie   INTEGER NOT NULL DEFAULT 0,
        PRIMARY KEY (cle, pour)
      );
      CREATE INDEX IF NOT EXISTS alertes_pour ON alertes (pour, etat);
      CREATE TABLE IF NOT EXISTS alertes_historique (
        id     INTEGER PRIMARY KEY AUTOINCREMENT,
        cle    TEXT NOT NULL,
        pour   TEXT NOT NULL,
        quand  INTEGER NOT NULL,
        qui    TEXT NOT NULL,
        action TEXT NOT NULL,
        detail TEXT NOT NULL DEFAULT ''
      );
      CREATE INDEX IF NOT EXISTS alertes_historique_cle ON alertes_historique (cle, pour);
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
    // nature de l'envoi : tâche, message ou demande de document (les lignes d'avant sont des tâches)
    if (!colT.includes("genre")) this.sql.exec("ALTER TABLE taches ADD COLUMN genre TEXT NOT NULL DEFAULT 'tache'");
    // lot A : une tâche donnée par quelqu'un d'autre est terminée « à valider » ; celui qui l'a donnée la valide ou la renvoie avec un motif
    if (!colT.includes("a_valider")) this.sql.exec("ALTER TABLE taches ADD COLUMN a_valider INTEGER NOT NULL DEFAULT 0");
    if (!colT.includes("renvoi")) this.sql.exec("ALTER TABLE taches ADD COLUMN renvoi TEXT NOT NULL DEFAULT ''");
    if (!colT.includes("valide_par")) this.sql.exec("ALTER TABLE taches ADD COLUMN valide_par TEXT NOT NULL DEFAULT ''");
    // circuit de validation d'une facture : soumission, retour, avis technique, validation comptable, autorisation de paiement
    const colF = this.sql.exec("PRAGMA table_info(an_factures)").toArray().map((c) => c.name);
    if (!colF.includes("suivi")) this.sql.exec("ALTER TABLE an_factures ADD COLUMN suivi TEXT NOT NULL DEFAULT '{}'");
    // retenue de garantie : montant, réception, restitutions partielles, caution, relances, justificatifs
    const colP = this.sql.exec("PRAGMA table_info(adm_pieces)").toArray().map((c) => c.name);
    if (!colP.includes("retenue")) this.sql.exec("ALTER TABLE adm_pieces ADD COLUMN retenue TEXT NOT NULL DEFAULT '{}'");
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

  /*
   * Crée ou met à jour un compte. Un compte désactivé perd aussitôt ses sessions ouvertes et son accès Google gardé ici.
   * « attendu » (facultatif) : la date de modification de la fiche sur laquelle la décision a été prise (null = la
   * fiche ne doit pas exister). La vérification et l'écriture se font ici, dans le même appel, sans aucune attente
   * entre les deux : deux enregistrements simultanés ne peuvent pas passer tous les deux. Renvoie false sans rien
   * écrire si la fiche a changé entre-temps.
   */
  ecrireCompte(email, nom, profil, actif, droits, attendu) {
    if (attendu !== undefined) {
      const l = this.sql.exec("SELECT modifie FROM comptes WHERE email = ?", email).toArray()[0];
      if ((l ? l.modifie : null) !== attendu) return false;
    }
    let maintenant = Date.now();
    // jamais deux fois la même date de modification pour une fiche : c'est elle qui identifie la version affichée
    const avant = this.sql.exec("SELECT modifie FROM comptes WHERE email = ?", email).toArray()[0];
    if (avant && maintenant <= avant.modifie) maintenant = avant.modifie + 1;
    this.sql.exec(
      "INSERT INTO comptes (email, nom, profil, actif, droits, cree, modifie) VALUES (?, ?, ?, ?, ?, ?, ?) ON CONFLICT(email) DO UPDATE SET nom = excluded.nom, profil = excluded.profil, actif = excluded.actif, droits = excluded.droits, modifie = excluded.modifie",
      email, nom, profil, actif ? 1 : 0, droits, maintenant, maintenant,
    );
    if (!actif) this.couperAcces(email);
    return true;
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

  /*
   * N'écrit que si la liste est encore celle qui a été lue (attendue : son texte, ou null si elle n'existait pas).
   * Une ligne supprimée ne revient jamais sous le même identifiant : { supprimee } si la nouvelle liste en contient une.
   * suites : écritures liées ([méthode, valeurs]), gardées avec la liste ou pas du tout.
   */
  remplacerPartage(cle, attendue, valeur, auteur, suites = []) {
    if ((this.lirePartage(cle)?.valeur ?? null) !== attendue) return false;
    const avant = JSON.parse(attendue ?? "[]"), apres = JSON.parse(valeur);
    const ids = (l) => new Set(l.map((x) => x?.id).filter(Boolean));
    const anciens = ids(avant), nouveaux = ids(apres);
    const revenue = apres.find((x) => x?.id && !anciens.has(x.id) && this.sql.exec("SELECT 1 FROM lignes_supprimees WHERE liste = ? AND id = ?", cle, x.id).toArray().length);
    if (revenue) return { supprimee: revenue.id };
    this.ctx.storage.transactionSync(() => {
      for (const id of anciens) if (!nouveaux.has(id)) this.sql.exec("INSERT OR IGNORE INTO lignes_supprimees (liste, id, quand) VALUES (?, ?, ?)", cle, id, Date.now());
      this.ecrirePartage(cle, valeur, auteur);
      for (const [methode, valeurs] of suites) this[methode](...valeurs);
    });
    return true;
  }

  ecrirePartage(cle, valeur, auteur) {
    this.sql.exec("INSERT INTO partage (cle, valeur, modifie, auteur) VALUES (?, ?, ?, ?) ON CONFLICT(cle) DO UPDATE SET valeur = excluded.valeur, modifie = excluded.modifie, auteur = excluded.auteur", cle, valeur, Date.now(), auteur);
  }

  /* ---------- gestion analytique (droits et règles dans analytique.js) ---------- */

  anLireFiches() {
    return this.sql.exec("SELECT * FROM an_fiches").toArray();
  }

  anEcrireFiche(id, adresse, reference, alias, marche, budgets, archive) {
    this.sql.exec("INSERT INTO an_fiches (id, adresse, reference, alias, marche, budgets, archive) VALUES (?, ?, ?, ?, ?, ?, ?) ON CONFLICT(id) DO UPDATE SET adresse = excluded.adresse, reference = excluded.reference, alias = excluded.alias, marche = excluded.marche, budgets = excluded.budgets, archive = excluded.archive", id, adresse, reference, alias, marche, budgets, archive);
  }

  /*
   * Factures par lots, de la dernière importée à la première. « avant » : le rang renvoyé dans « suite » par le lot précédent.
   * « suite » vaut null au dernier lot : tant qu'il en reste, aucun total ne doit être présenté comme complet.
   */
  anListerFactures(avant = null, nombre = 2000, tailleMax = 8_000_000) {
    const factures = [];
    let taille = 0, rang = null;
    for (const { _rang, ...f } of this.sql.exec("SELECT rowid AS _rang, * FROM an_factures WHERE rowid < ? ORDER BY rowid DESC LIMIT ?", avant ?? Number.MAX_SAFE_INTEGER, nombre + 1)) {
      if (factures.length && (factures.length >= nombre || taille >= tailleMax)) return { factures, suite: rang };
      factures.push(f);
      rang = _rang;
      taille += f.lignes.length;
    }
    return { factures, suite: null };
  }

  /* Totaux des affectations validées, calculés sur toutes les factures sans les sortir de la base. */
  anTotaux() {
    return {
      validees: this.sql.exec("SELECT COUNT(*) AS n, COALESCE(SUM(total_ht), 0) AS total FROM an_factures WHERE etat = 'validee'").one(),
      attente: this.sql.exec("SELECT COUNT(*) AS n FROM an_factures WHERE etat IN ('a_valider', 'doublon')").one().n,
      fournisseurs: this.sql.exec("SELECT fournisseur, SUM(total_ht) AS total FROM an_factures WHERE etat = 'validee' GROUP BY fournisseur ORDER BY total DESC LIMIT 6").toArray(),
      affectations: this.sql.exec("SELECT json_extract(l.value, '$.chantier') AS chantier, json_extract(l.value, '$.categorie') AS categorie, SUM(json_extract(l.value, '$.ht')) AS total FROM an_factures f, json_each(f.lignes) l WHERE f.etat = 'validee' GROUP BY 1, 2").toArray(),
    };
  }

  anLireFacture(id) {
    return this.sql.exec("SELECT * FROM an_factures WHERE id = ?", id).toArray()[0] || null;
  }

  anFactureParHash(hash) {
    return this.sql.exec("SELECT id, fournisseur, numero, etat FROM an_factures WHERE hash = ?", hash).toArray()[0] || null;
  }

  /* même fournisseur, même numéro, même montant : sans doute la même facture envoyée deux fois */
  anDoublon(cle, numero, total) {
    return this.sql.exec("SELECT id, fichier FROM an_factures WHERE cle = ? AND numero = ? AND ABS(total_ht - ?) < 0.02 AND etat NOT IN ('rejetee', 'corbeille') LIMIT 1", cle, numero, total).toArray()[0] || null;
  }

  /* Un autre exemplaire de cet avoir est-il déjà relié à une facture ? */
  anAvoirRelie(cle, numero, id) {
    return this.sql.exec("SELECT id FROM an_factures WHERE cle = ? AND LOWER(TRIM(numero)) = LOWER(?) AND id <> ? AND suivi LIKE '%\"avoir_de\":{%' AND etat <> 'corbeille' LIMIT 1", cle, numero, id).toArray().length > 0;
  }

  /* majAttendue : date de la version affichée à l'écran. Si la facture a changé depuis, rien n'est écrit (renvoie false). */
  /* suivi : { vu, neuf } écrit le circuit dans le même geste, seulement s'il est encore celui qui a été lu. */
  anEcrireFacture(f, majAttendue = null, suivi = null) {
    const ligne = this.anLireFacture(f.id), actuelle = ligne?.maj ?? 0;
    if (suivi && (ligne?.suivi ?? null) !== suivi.vu) return false;
    if (majAttendue !== null && actuelle !== majAttendue) return false;
    const m = Math.max(Date.now(), actuelle + 1);
    this.sql.exec(
      "INSERT INTO an_factures (id, hash, fichier, taille, fournisseur, cle, numero, date, type, total_ht, total_ttc, etat, auto, motifs, lignes, remarque, cree, maj, par) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?) ON CONFLICT(id) DO UPDATE SET fournisseur = excluded.fournisseur, cle = excluded.cle, numero = excluded.numero, date = excluded.date, type = excluded.type, total_ht = excluded.total_ht, etat = excluded.etat, auto = excluded.auto, motifs = excluded.motifs, lignes = excluded.lignes, maj = excluded.maj, par = excluded.par",
      f.id, f.hash, f.fichier, f.taille || 0, f.fournisseur, f.cle || "", f.numero, f.date, f.type, f.total_ht, f.total_ttc || 0, f.etat, f.auto ? 1 : 0, f.motifs, f.lignes, f.remarque || "", m, m, f.par,
    );
    if (suivi) this.sql.exec("UPDATE an_factures SET suivi = ? WHERE id = ?", suivi.neuf, f.id);
    return true;
  }

  /* L'état et le circuit changent dans le même geste, seulement si la facture est encore celle qui a été lue (sinon renvoie false). */
  anEtat(id, etat, vue, suivi) {
    const f = this.anLireFacture(id);
    if (!f || f.maj !== vue.maj || f.suivi !== vue.suivi) return false;
    this.sql.exec("UPDATE an_factures SET etat = ?, suivi = ?, auto = 0, maj = MAX(?, maj + 1) WHERE id = ?", etat, suivi, Date.now(), id);
    return true;
  }

  /* ---------- alertes et rappels ---------- */
  alertesLister(pour) {
    // les alertes closes depuis plus de 90 jours ne sont plus relues (elles restent dans l'historique)
    const depuis = Date.now() - 90 * 24 * 60 * 60 * 1000;
    return pour
      ? this.sql.exec("SELECT * FROM alertes WHERE pour = ? AND (etat IN ('nouvelle','lue','reportee') OR modifie > ?)", pour, depuis).toArray()
      : this.sql.exec("SELECT * FROM alertes WHERE etat IN ('nouvelle','lue','reportee') OR modifie > ?", depuis).toArray();
  }

  alerteLire(cle, pour) {
    return this.sql.exec("SELECT * FROM alertes WHERE cle = ? AND pour = ?", cle, pour).toArray()[0] || null;
  }

  alerteEcrire(a) {
    this.sql.exec(
      `INSERT INTO alertes (cle, pour, categorie, source, objet, chantier, niveau, titre, detail, echeance, etat, jalon, reporte, remontee, depuis, cree, modifie)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
       ON CONFLICT(cle, pour) DO UPDATE SET niveau = excluded.niveau, titre = excluded.titre, detail = excluded.detail, echeance = excluded.echeance,
         etat = excluded.etat, jalon = excluded.jalon, reporte = excluded.reporte, remontee = excluded.remontee, depuis = excluded.depuis, modifie = excluded.modifie`,
      a.cle, a.pour, a.categorie, a.source, a.objet, a.chantier, a.niveau, a.titre, a.detail, a.echeance, a.etat, a.jalon, a.reporte, a.remontee ? 1 : 0, a.depuis || a.cree || 0, a.cree, a.modifie,
    );
  }

  alerteNoter(cle, pour, qui, action, detail = "") {
    this.sql.exec("INSERT INTO alertes_historique (cle, pour, quand, qui, action, detail) VALUES (?, ?, ?, ?, ?, ?)", cle, pour, Date.now(), qui, action, String(detail).slice(0, 300));
  }

  alertesHistorique(cle, pour) {
    return this.sql.exec("SELECT quand, qui, action, detail FROM alertes_historique WHERE cle = ? AND pour = ? ORDER BY id DESC LIMIT 60", cle, pour).toArray();
  }

  /* ---------- suivi administratif des chantiers ---------- */
  suiviLister() {
    return this.sql.exec("SELECT * FROM adm_pieces ORDER BY chantier, cree, id").toArray();
  }

  suiviLire(id) {
    return this.sql.exec("SELECT * FROM adm_pieces WHERE id = ?", id).toArray()[0] || null;
  }

  /* vue : la pièce telle qu'elle a été lue. Si elle a changé depuis, rien n'est écrit (renvoie false). */
  suiviEcrire(p, vue = null) {
    if (vue && !this.suiviInchangee(p.id, vue)) return false;
    this.sql.exec(
      `INSERT INTO adm_pieces (id, chantier, type, libelle, tiers, etat, date, echeance, prevue, effective, lien, drive_id, note, cree, modifie, par)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
       ON CONFLICT(id) DO UPDATE SET type = excluded.type, libelle = excluded.libelle, tiers = excluded.tiers, etat = excluded.etat, date = excluded.date,
         echeance = excluded.echeance, prevue = excluded.prevue, effective = excluded.effective, lien = excluded.lien, drive_id = excluded.drive_id,
         note = excluded.note, modifie = excluded.modifie, par = excluded.par`,
      p.id, p.chantier, p.type, p.libelle, p.tiers, p.etat, p.date, p.echeance, p.prevue, p.effective, p.lien, p.drive_id, p.note, p.cree, p.modifie, p.par,
    );
  }

  suiviInchangee(id, vue) {
    const p = this.suiviLire(id);
    return !!p && Object.keys(p).every((k) => p[k] === vue[k]);
  }

  /*
   * Le détail d'une retenue de garantie est écrit à part : une modification de la pièce ne l'efface jamais.
   * vue : la pièce telle qu'elle a été lue. Si elle a changé depuis, rien n'est écrit (renvoie false).
   */
  suiviRetenue(id, retenue, vue = null) {
    if (vue && !this.suiviInchangee(id, vue)) return false;
    this.sql.exec("UPDATE adm_pieces SET retenue = ?, modifie = ? WHERE id = ?", retenue, Date.now(), id);
  }

  /* Seule la pièce est retirée : son historique reste. */
  suiviSupprimer(id) {
    this.sql.exec("DELETE FROM adm_pieces WHERE id = ?", id);
  }

  suiviNoter(piece, chantier, qui, action, detail = "") {
    this.sql.exec("INSERT INTO adm_historique (piece, chantier, quand, qui, action, detail) VALUES (?, ?, ?, ?, ?, ?)", piece, chantier, Date.now(), qui, action, String(detail).slice(0, 400));
  }

  suiviHistorique(piece) {
    return this.sql.exec("SELECT quand, qui, action, detail FROM adm_historique WHERE piece = ? ORDER BY id DESC LIMIT 100", piece).toArray();
  }

  /*
   * Le suivi du circuit est écrit à part : une modification de la facture ne l'efface jamais par mégarde.
   * vue : la facture telle qu'elle a été lue. Si son contenu ou son suivi ont changé depuis, rien n'est écrit (renvoie false).
   * « maj » reste la version du contenu : un avis donné pendant une correction ne fait pas refuser cette correction.
   */
  anSuivi(id, suivi, vue = null) {
    const f = this.anLireFacture(id);
    if (!f || (vue && (f.maj !== vue.maj || f.suivi !== vue.suivi))) return false;
    this.sql.exec("UPDATE an_factures SET suivi = ? WHERE id = ?", suivi, id);
    return true;
  }

  /* Une facture et son avoir, ou sa remplaçante, changent dans le même geste : toutes si aucune n'a bougé depuis la lecture, sinon aucune. */
  anLier(l) {
    if (l.some((x) => { const f = this.anLireFacture(x.id); return !f || f.maj !== x.maj || f.suivi !== x.vu; })) return false;
    for (const x of l) this.sql.exec("UPDATE an_factures SET etat = ?, suivi = ?, maj = MAX(?, maj + 1) WHERE id = ?", x.etat, x.suivi, Date.now(), x.id);
    return true;
  }

  /* Suppression définitive, seulement depuis la corbeille. L'historique de la facture est gardé. */
  anSupprimerFacture(id) {
    const f = this.sql.exec("SELECT hash FROM an_factures WHERE id = ? AND etat = 'corbeille'", id).toArray()[0];
    if (!f) return false;
    this.sql.exec("DELETE FROM an_factures WHERE id = ?", id);
    if (!this.anFactureParHash(f.hash)) this.sql.exec("DELETE FROM an_fichiers WHERE hash = ?", f.hash);
    return true;
  }

  /* le PDF d'origine, gardé tel quel (en base64), découpé en morceaux pour tenir dans les lignes de la base */
  anEcrireFichier(hash, pdf) {
    this.sql.exec("DELETE FROM an_fichiers WHERE hash = ?", hash);
    const PAS = 900000;
    for (let i = 0, n = 0; i < pdf.length; i += PAS, n++) this.sql.exec("INSERT INTO an_fichiers (hash, n, donnee) VALUES (?, ?, ?)", hash, n, pdf.slice(i, i + PAS));
  }

  anLireFichier(hash) {
    const l = this.sql.exec("SELECT donnee FROM an_fichiers WHERE hash = ? ORDER BY n", hash).toArray();
    return l.length ? l.map((x) => x.donnee).join("") : null;
  }

  anListerRegles() {
    return this.sql.exec("SELECT * FROM an_regles ORDER BY fournisseur").toArray();
  }

  anLireRegle(cle) {
    return this.sql.exec("SELECT * FROM an_regles WHERE cle = ?", cle).toArray()[0] || null;
  }

  anEcrireRegle(cle, fournisseur, chantier, categorie) {
    this.sql.exec("INSERT INTO an_regles (cle, fournisseur, chantier, categorie) VALUES (?, ?, ?, ?) ON CONFLICT(cle) DO UPDATE SET fournisseur = excluded.fournisseur, chantier = excluded.chantier, categorie = excluded.categorie", cle, fournisseur, chantier, categorie);
  }

  anSupprimerRegle(cle) {
    this.sql.exec("DELETE FROM an_regles WHERE cle = ?", cle);
  }

  anNoter(facture, qui, action, detail) {
    this.sql.exec("INSERT INTO an_historique (facture, quand, qui, action, detail) VALUES (?, ?, ?, ?, ?)", facture, Date.now(), qui, action, String(detail || "").slice(0, 400));
  }

  anLireHistorique(facture) {
    return this.sql.exec("SELECT quand, qui, action, detail FROM an_historique WHERE facture = ? ORDER BY id DESC LIMIT 100", facture).toArray();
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

  /* consommation depuis un jour donné (AAAA-MM-JJ), par jour et par usage */
  lireConso(depuisJour) {
    return this.sql.exec("SELECT jour, type, nombre, entree, sortie FROM conso WHERE jour >= ? ORDER BY jour", depuisJour).toArray();
  }

  /* total d'un usage depuis un jour donné : sert aux plafonds mensuels */
  totalConso(type, depuisJour) {
    return this.sql.exec("SELECT COALESCE(SUM(nombre), 0) AS nombre, COALESCE(SUM(entree), 0) AS entree FROM conso WHERE type = ? AND jour >= ?", type, depuisJour).one();
  }

  dernierJourConso(type) {
    return this.sql.exec("SELECT MAX(jour) AS jour FROM conso WHERE type = ?", type).one().jour;
  }

  /* place occupée par la base, en octets (les PDF de factures y sont rangés pour l'instant) */
  tailleBase() {
    return this.sql.databaseSize;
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

  creerTache(texte, auteur, pour, priorite, limite, fait = 0, genre = "tache") {
    const m = Date.now();
    return this.sql.exec("INSERT INTO taches (texte, auteur, pour, priorite, limite, fait, cree, modifie, genre) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?) RETURNING id", texte, auteur, pour, priorite, limite, fait, m, m, genre).toArray()[0].id;
  }

  /* ---------- compte prorata (droits, règles et calculs dans prorata.js) ---------- */

  prorataLister() {
    return this.sql.exec("SELECT * FROM prorata ORDER BY nom, chantier").toArray();
  }

  prorataLire(chantier) {
    return this.sql.exec("SELECT * FROM prorata WHERE chantier = ?", chantier).toArray()[0] || null;
  }

  /* version : celle qui a été lue (0 : pas encore de compte). Si le compte a changé depuis, rien n'est écrit (renvoie false). */
  prorataEcrire(chantier, nom, donnees, version, par) {
    if ((this.prorataLire(chantier)?.version || 0) !== version) return false;
    this.sql.exec("INSERT INTO prorata (chantier, nom, donnees, version, modifie, par) VALUES (?, ?, ?, ?, ?, ?) ON CONFLICT(chantier) DO UPDATE SET nom = excluded.nom, donnees = excluded.donnees, version = excluded.version, modifie = excluded.modifie, par = excluded.par", chantier, nom, donnees, version + 1, Date.now(), par);
  }

  prorataSupprimer(chantier, version) {
    if (this.prorataLire(chantier)?.version !== version) return false;
    this.sql.exec("DELETE FROM prorata WHERE chantier = ?", chantier);
  }

  prorataNoter(chantier, qui, action, detail) {
    this.sql.exec("INSERT INTO prorata_historique (chantier, quand, qui, action, detail) VALUES (?, ?, ?, ?, ?)", chantier, Date.now(), qui, action, String(detail).slice(0, 400));
  }

  prorataHistorique(chantier) {
    return this.sql.exec("SELECT quand, qui, action, detail FROM prorata_historique WHERE chantier = ? ORDER BY id DESC LIMIT 200", chantier).toArray();
  }

  /* ---------- facturation : suivi seulement, les factures restent dans ProGBat (règles dans facturation.js) ---------- */

  /* cle : « f:<facture> », « y:<chantier ProGBat> » ou « m:<chantier>:<mois> ». */
  facturationLister() {
    return this.sql.exec("SELECT * FROM facturation").toArray();
  }

  facturationLire(cle) {
    return this.sql.exec("SELECT * FROM facturation WHERE cle = ?", cle).toArray()[0] || null;
  }

  /* version : celle qui a été lue (0 : pas encore de suivi). Si le suivi a changé depuis, rien n'est écrit (renvoie false). */
  facturationEcrire(cle, donnees, version, par) {
    if ((this.facturationLire(cle)?.version || 0) !== version) return false;
    this.sql.exec("INSERT INTO facturation (cle, donnees, version, modifie, par) VALUES (?, ?, ?, ?, ?) ON CONFLICT(cle) DO UPDATE SET donnees = excluded.donnees, version = excluded.version, modifie = excluded.modifie, par = excluded.par", cle, donnees, version + 1, Date.now(), par);
  }

  /* ---------- appels d'offres (droits et règles dans offres.js) ---------- */

  offresLister() {
    return this.sql.exec("SELECT * FROM appels_offres").toArray();
  }

  offresLire(id) {
    return this.sql.exec("SELECT * FROM appels_offres WHERE id = ?", id).toArray()[0] || null;
  }

  /* version : celle qui a été lue (0 : nouveau dossier). Si le dossier a changé depuis, rien n'est écrit (renvoie false). */
  offresEcrire(id, donnees, version, par) {
    if ((this.offresLire(id)?.version || 0) !== version) return false;
    this.sql.exec("INSERT INTO appels_offres (id, donnees, version, modifie, par) VALUES (?, ?, ?, ?, ?) ON CONFLICT(id) DO UPDATE SET donnees = excluded.donnees, version = excluded.version, modifie = excluded.modifie, par = excluded.par", id, donnees, version + 1, Date.now(), par);
  }

  offresSupprimer(id, version) {
    if (this.offresLire(id)?.version !== version) return false;
    this.sql.exec("DELETE FROM appels_offres WHERE id = ?", id);
  }

  /* ---------- fiches du personnel (droits et règles dans personnel.js) ---------- */

  personnelLister() {
    return this.sql.exec("SELECT * FROM personnel").toArray();
  }

  personnelLire(id) {
    return this.sql.exec("SELECT * FROM personnel WHERE id = ?", id).toArray()[0] || null;
  }

  /* version : celle qui a été lue (0 : nouvelle fiche). Si la fiche a changé depuis, rien n'est écrit (renvoie false). */
  personnelEcrire(id, donnees, version, par) {
    if ((this.personnelLire(id)?.version || 0) !== version) return false;
    this.sql.exec("INSERT INTO personnel (id, donnees, version, modifie, par) VALUES (?, ?, ?, ?, ?) ON CONFLICT(id) DO UPDATE SET donnees = excluded.donnees, version = excluded.version, modifie = excluded.modifie, par = excluded.par", id, donnees, version + 1, Date.now(), par);
  }

  personnelSupprimer(id, version) {
    if (this.personnelLire(id)?.version !== version) return false;
    this.sql.exec("DELETE FROM personnel WHERE id = ?", id);
  }

  /* ---------- gestes envoyés deux fois (voir envois.js) ---------- */

  lireEnvoi(auteur, cle) {
    return this.sql.exec("SELECT contenu FROM envois WHERE auteur = ? AND cle = ?", auteur, cle).toArray()[0]?.contenu ?? null;
  }

  /*
   * Le numéro et toutes les écritures du geste, ou rien. Renvoie « ecrit », « deja » (même envoi), « autre » (numéro déjà
   * pris par un autre contenu) ou « change » (une écriture a renvoyé false : la donnée lue n'est plus à jour).
   */
  ecrireLot(auteur, { cle, contenu }, ecritures) {
    const recu = this.lireEnvoi(auteur, cle);
    if (recu !== null) return recu === contenu ? "deja" : "autre";
    const change = new Error("donnée changée");
    try {
      this.ctx.storage.transactionSync(() => {
        this.sql.exec("DELETE FROM envois WHERE quand < ?", Date.now() - 60 * 24 * 60 * 60 * 1000);
        this.sql.exec("INSERT INTO envois (auteur, cle, contenu, quand) VALUES (?, ?, ?, ?)", auteur, cle, contenu, Date.now());
        for (const [methode, valeurs] of ecritures) if (this[methode](...valeurs) === false) throw change;
      });
    } catch (e) {
      if (e === change) return "change";
      throw e;
    }
    return "ecrit";
  }

  modifierTache(id, texte, pour, priorite, limite) {
    // une tâche confiée à quelqu'un d'autre repart de zéro : ni l'avancement, ni la note, ni le renvoi du précédent
    const change = this.sql.exec("SELECT pour FROM taches WHERE id = ?", id).toArray()[0]?.pour !== pour;
    this.sql.exec(`UPDATE taches SET texte = ?, pour = ?, priorite = ?, limite = ?, modifie = ?${change ? ", fait = 0, valide_par = '', pris = 0, note = '', a_valider = 0, renvoi = ''" : ""} WHERE id = ?`, texte, pour, priorite, limite, Date.now(), id);
  }

  cocherTache(id, fait) {
    const m = Date.now();
    this.sql.exec("UPDATE taches SET fait = ?, a_valider = 0, modifie = ? WHERE id = ?", fait ? m : 0, m, id);
  }

  /* lot A : terminée par le destinataire, en attente de la validation de celui qui l'a donnée */
  terminerTache(id) {
    const m = Date.now();
    this.sql.exec("UPDATE taches SET a_valider = ?, pris = CASE WHEN pris = 0 THEN ? ELSE pris END, modifie = ? WHERE id = ?", m, m, m, id);
  }

  validerTache(id, par) {
    const m = Date.now();
    this.sql.exec("UPDATE taches SET fait = ?, a_valider = 0, renvoi = '', valide_par = ?, modifie = ? WHERE id = ?", m, par, m, id);
  }

  renvoyerTache(id, motif) {
    this.sql.exec("UPDATE taches SET a_valider = 0, renvoi = ?, modifie = ? WHERE id = ?", motif, Date.now(), id);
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

  /* ---------- agenda commun (lot A ; les règles d'accès sont dans agenda-commun.js) ---------- */

  listerRendezVous(du, au) {
    return this.sql.exec("SELECT * FROM agenda_commun WHERE debut < ? AND fin > ? ORDER BY debut, id", au, du).toArray();
  }

  lireRendezVous(id) {
    return this.sql.exec("SELECT * FROM agenda_commun WHERE id = ?", id).toArray()[0] || null;
  }

  creerRendezVous(r, auteur) {
    const m = Date.now();
    return this.sql.exec("INSERT INTO agenda_commun (titre, genre, chantier, debut, fin, lieu, participants, auteur, cree, modifie) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?) RETURNING id",
      r.titre, r.genre, r.chantier, r.debut, r.fin, r.lieu, JSON.stringify(r.participants), auteur, m, m).toArray()[0].id;
  }

  modifierRendezVous(id, r) {
    this.sql.exec("UPDATE agenda_commun SET titre = ?, genre = ?, chantier = ?, debut = ?, fin = ?, lieu = ?, participants = ?, modifie = ? WHERE id = ?",
      r.titre, r.genre, r.chantier, r.debut, r.fin, r.lieu, JSON.stringify(r.participants), Date.now(), id);
  }

  supprimerRendezVous(id) {
    this.sql.exec("DELETE FROM agenda_commun WHERE id = ?", id);
  }

  /* ---------- avis internes (une tâche reçue, une tâche terminée…) ---------- */

  creerAvis(pour, texte) {
    this.sql.exec("INSERT INTO avis (pour, quand, texte) VALUES (?, ?, ?)", pour, Date.now(), String(texte).slice(0, 300));
    this.sql.exec("DELETE FROM avis WHERE quand < ?", Date.now() - 60 * 24 * 60 * 60 * 1000);
    // plus de briefing chaque matin (décision 138) : leur effacement à 60 jours se fait ici aussi
    this.sql.exec("DELETE FROM briefings WHERE cree < ?", Date.now() - 60 * 24 * 60 * 60 * 1000);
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

  /*
   * Désactivation d'urgence d'un compte : rien d'autre. Un seul geste, sans attente : l'état actif passe à 0 et toutes
   * les sessions du compte sont fermées, son accès Google gardé ici est effacé. Ni le profil, ni les droits, ni la fiche ne sont touchés ; un compte déjà
   * inactif reste inactif (jamais de réactivation ici). « autresDirections » = nombre de comptes de direction qui ne
   * sont pas dans cette table (les propriétaires) : le dernier compte de direction actif ne se désactive pas.
   * « parProprietaire » : vrai seulement si la demande vient d'un propriétaire ; sinon un compte de direction est refusé.
   * Renvoie "inconnu", "reserve", "dernier", "deja" ou "fait".
   */
  desactiverCompte(email, autresDirections = 0, parProprietaire = false) {
    const l = this.sql.exec("SELECT profil, actif, modifie FROM comptes WHERE email = ?", email).toArray()[0];
    if (!l) return "inconnu";
    // un compte de direction, actif ou non, n'est touché que par un propriétaire : vérifié ici, dans le même geste que l'écriture
    if (l.profil === "direction" && parProprietaire !== true) return "reserve";
    if (l.profil === "direction" && l.actif) {
      const n = this.sql.exec("SELECT COUNT(*) AS n FROM comptes WHERE profil = 'direction' AND actif = 1 AND email <> ?", email).toArray()[0].n;
      if (n + Math.max(0, autresDirections | 0) === 0) return "dernier";
    }
    this.couperAcces(email);
    if (!l.actif) return "deja";
    this.sql.exec("UPDATE comptes SET actif = 0, modifie = ? WHERE email = ?", Math.max(Date.now(), l.modifie + 1), email);
    return "fait";
  }

  /*
   * Dates de naissance des besoins « compte à configurer » (adresse → date). Lecture, mise à jour et écriture d'un seul
   * geste : deux calculs d'alertes lancés en même temps reçoivent les mêmes dates, donc la même alerte par compte.
   * Une adresse déjà connue garde sa date ; une nouvelle reçoit « maintenant » ; une adresse absente est oubliée.
   */
  besoinsComptes(cle, adresses, maintenant) {
    let avant = {};
    try { const o = JSON.parse(this.lireReglage(cle) || "{}"); if (o && typeof o === "object" && !Array.isArray(o)) avant = o; } catch {}
    const suite = {};
    for (const a of adresses) suite[a] = Number.isFinite(avant[a]) && avant[a] > 0 ? avant[a] : maintenant;
    if (JSON.stringify(suite) !== JSON.stringify(avant)) this.ecrireReglage(cle, JSON.stringify(suite));
    return suite;
  }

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

  /*
   * Garde le jeton, sauf si le compte vient d'être désactivé : vérification et écriture d'un seul geste, renvoie alors
   * false. « proprietaire » : son accès ne dépend pas de la fiche qui porterait son adresse.
   */
  enregistrerAgenda(email, chiffre, portee, proprietaire = false) {
    if (!proprietaire && this.sql.exec("SELECT actif FROM comptes WHERE email = ?", email).toArray()[0]?.actif === 0) return false;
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

  /* Adresses dont un accès Google est gardé (aucun jeton renvoyé). */
  adressesReliees() {
    return this.sql.exec("SELECT email FROM agenda_google").toArray().map((l) => l.email);
  }

  supprimerAgenda(email) {
    this.sql.exec("DELETE FROM agenda_google WHERE email = ?", email);
  }

  supprimerSession(empreinte) {
    this.sql.exec("DELETE FROM sessions WHERE empreinte = ?", empreinte);
  }

  /* Ferme toutes les sessions d'une adresse sauf celle qui le demande. Renvoie le nombre de sessions encore valables fermées. */
  fermerAutresSessions(email, empreinte) {
    const n = this.sql.exec("SELECT COUNT(*) AS n FROM sessions WHERE email = ? AND empreinte <> ? AND expire > ?", email, empreinte, Date.now()).toArray()[0].n;
    this.sql.exec("DELETE FROM sessions WHERE email = ? AND empreinte <> ?", email, empreinte);
    return n;
  }

  /* Compte désactivé : plus aucune session, plus aucun jeton Google (agenda, mails). Appelé dans le même geste que l'écriture. */
  couperAcces(email) {
    this.sql.exec("DELETE FROM sessions WHERE email = ?", email);
    this.sql.exec("DELETE FROM agenda_google WHERE email = ?", email);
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

  /* ---------- sauvegarde (lecture seule, réservée au propriétaire : voir sauvegarde.js) ---------- */

  sauvegardePlan() {
    this.vie ??= crypto.randomUUID();
    return { quand: new Date().toISOString(), repere: repere(this.sql, this.vie), ...plan(this.sql) };
  }

  sauvegardeMorceau(table, apres) {
    this.vie ??= crypto.randomUUID();
    return morceau(this.sql, table, apres, repere(this.sql, this.vie));
  }
}
