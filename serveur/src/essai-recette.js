/*
 * SIGMA TEST seulement : outils de recette. Rien ici ne fonctionne hors du mode essai (double contrôle : la route et la base).
 *  - choix d'une seconde base de test, à côté de la première, sans rien effacer ;
 *  - état de la base (structure, nombres de lignes, empreintes : aucun contenu, aucune adresse) ;
 *  - export complet de la base de test (sans clé de session, sans jeton, sans secret) ;
 *  - jeu de données « ancien format » pour essayer une migration.
 * Ce fichier vit sur la branche sigma-test. coffre.js n'est pas modifié : la classe ci-dessous l'étend.
 */
import { Coffre as CoffreDeBase } from "./coffre.js";
import { estEssai } from "./essai.js";
import { BASE_LOT_B, ROUTES_LOT_B, modulesChantier, preparerStockageLotB, surveillerPointages, traiterLotB } from "./lot-b/stockage.js";

/*
 * Les bases de recette admises, nommées une à une : `recette-a4` (recette de migration du 6 décembre, conservée telle
 * quelle), `recette-a5` (recette des permissions), `recette-validation` (recette P2 et P3) et `recette-lot-b` (lots A et B). Toute autre valeur arrête le service ; il n'y a
 * jamais de repli sur la base d'origine. Hors de SIGMA TEST, le réglage est ignoré : la base est « principal ».
 */
export const BASES_ESSAI = ["recette-a4", "recette-a5", "recette-validation", BASE_LOT_B];
export class BaseEssaiInconnue extends Error {}
/*
 * La base à ouvrir. En production, le réglage BASE_ESSAI n'existe pas et reste ignoré. En essai : absent ou vide,
 * c'est la base d'origine ; une valeur reconnue, c'est cette base ; TOUTE autre valeur est une erreur. On n'ouvre
 * jamais la base d'origine à la place d'une base mal nommée : mieux vaut un service arrêté qu'une écriture au mauvais endroit.
 */
/*
 * Base exigée par cette version, inscrite dans le code. `null` : version générale (la base est celle du réglage, nommée
 * en toutes lettres). Une valeur : version de recette, qui n'ouvre QUE cette base — tout autre réglage (absent, vide,
 * « principal », « recette-a4 », mal orthographié) arrête le service, et la version refuse de fonctionner hors de SIGMA TEST.
 */
export const BASE_EXIGEE = null;
export const nomBase = (env, exigee = BASE_EXIGEE) => {
  const v = env.BASE_ESSAI;
  if (exigee !== null) {
    if (!estEssai(env)) throw new BaseEssaiInconnue(`Cette version de recette ne fonctionne que dans SIGMA TEST (base exigée : ${exigee}) : aucune base n'est ouverte.`);
    if (v === exigee) return exigee;
    throw new BaseEssaiInconnue(v === undefined || v === null || v === "" ? `Réglage BASE_ESSAI absent : cette version exige la base ${exigee} ; aucune base n'est ouverte.` : `Réglage BASE_ESSAI différent de la base exigée par cette version (${exigee}) : aucune base n'est ouverte.`);
  }
  if (!estEssai(env)) return "principal";
  // Dans SIGMA TEST, la base est toujours nommée en toutes lettres, « principal » comprise. Un réglage absent, vide,
  // mal orthographié ou d'un autre type n'ouvre RIEN : il n'existe aucun repli sur la base d'origine.
  if (v === "principal") return "principal";
  if (typeof v === "string" && BASES_ESSAI.includes(v)) return v;
  throw new BaseEssaiInconnue(v === undefined || v === null || v === "" ? "Réglage BASE_ESSAI absent : aucune base n'est ouverte." : "Réglage BASE_ESSAI non reconnu : aucune base n'est ouverte.");
};

/* Ce qui ne sort jamais dans un export : clés de session, propositions en attente, compteur de demandes, jeton Google chiffré. */
export const MASQUES = { sessions: "*", propositions: "*", demandes: "*", agenda_google: ["chiffre"] };
export const FORMAT = "sigma-test-export-1";
/* Version des outils de recette, à augmenter à chaque changement : elle figure dans l'état, pour savoir quelle version a répondu. */
export const OUTILS = "8";

const hexa = (tampon) => [...new Uint8Array(tampon)].map((o) => o.toString(16).padStart(2, "0")).join("");
export const empreinte = async (valeur) => hexa(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(typeof valeur === "string" ? valeur : JSON.stringify(valeur))));
/*
 * Dans l'état, les empreintes sont des HMAC-SHA-256 calculés avec une clé propre à SIGMA TEST : le secret CLE_ETAT_ESSAI,
 * saisi sur le seul Worker de test, qui ne sert à rien d'autre et n'existe pas en production.
 * Une empreinte simple d'une colonne à une seule valeur permettrait de confirmer une adresse que l'on devine.
 * La clé n'est jamais écrite, journalisée, exportée ni envoyée au navigateur. Sans elle, aucun état n'est rendu.
 * Elle ne change pas d'une version à l'autre : deux états de la même base restent comparables.
 */
export const CLE_ETAT_MIN = 32;
export class CleEtatAbsente extends Error {}
const cleEtat = async (env) => {
  const secret = typeof env.CLE_ETAT_ESSAI === "string" ? env.CLE_ETAT_ESSAI.trim() : "";
  if (secret.length < CLE_ETAT_MIN) throw new CleEtatAbsente("Clé des empreintes absente ou trop courte.");
  return crypto.subtle.importKey("raw", new TextEncoder().encode(secret), { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
};
const empreinteSalee = async (cle, valeur) => hexa(await crypto.subtle.sign("HMAC", cle, new TextEncoder().encode(JSON.stringify(valeur))));
const lisible = (v) => (v instanceof ArrayBuffer || ArrayBuffer.isView(v) ? { binaire: btoa(String.fromCharCode(...new Uint8Array(v.buffer || v))) } : v);

export class Coffre extends CoffreDeBase {
  constructor(ctx, env) {
    super(ctx, env);
    if (modulesChantier(env)) preparerStockageLotB(this.sql);
  }

  ecrireCompte(...fiche) {
    const ecrire = () => super.ecrireCompte(...fiche);
    return modulesChantier(this.env) ? surveillerPointages(this, ecrire) : ecrire();
  }

  desactiverCompte(...demande) {
    const desactiver = () => super.desactiverCompte(...demande);
    return modulesChantier(this.env) ? surveillerPointages(this, desactiver) : desactiver();
  }

  lotB(compte, chemin, methode, corps) {
    if (!modulesChantier(this.env) || !Object.hasOwn(ROUTES_LOT_B, chemin)) {
      return { status: 404, data: { message: "Introuvable." } };
    }
    return traiterLotB(this, compte, chemin, methode, corps);
  }
  /* Lecture seule. complet = false : état (aucune ligne). complet = true : export (lignes, moins ce qui est masqué). */
  async essaiLire(complet, nom, tablesTechniques = []) {
    if (!estEssai(this.env)) throw new Error("Réservé à SIGMA TEST.");
    const debut = Date.now();
    // export : empreintes simples, recalculables à partir du contenu qu'il porte ; état : empreintes salées, sans contenu
    const cle = complet ? null : await cleEtat(this.env);
    const marque = (v) => (cle ? empreinteSalee(cle, v) : empreinte(v));
    const tous = this.sql.exec("SELECT type, name, tbl_name, sql FROM sqlite_master ORDER BY type, name").toArray().filter((o) => !/^(_cf_|sqlite_)/.test(o.name));
    const tables = [];
    for (const t of tous.filter((o) => o.type === "table")) {
      const colonnes = this.sql.exec(`PRAGMA table_info("${t.name}")`).toArray();
      if (tablesTechniques.includes(t.name)) {
        const lignes = this.sql.exec(`SELECT count(*) AS nombre FROM "${t.name}"`).one().nombre;
        tables.push({ nom: t.name, lignes, empreinte: await marque(lignes),
          colonnes: [], doublons: null, structure: await empreinte(t.sql || ""),
          ...(complet ? { donnees: [], masque: "lignes non exportées" } : {}) });
        continue;
      }
      const toutes = this.sql.exec(`SELECT * FROM "${t.name}" ORDER BY rowid`).toArray().map((l) => colonnes.map((c) => lisible(l[c.name])));
      const masque = MASQUES[t.name];
      // dans l'export, ce qui est masqué ne sort sous aucune forme : les empreintes ne portent que sur ce qui est exporté
      const lignes = !complet || !masque ? toutes : masque === "*" ? [] : toutes.map((l) => l.map((v, i) => (masque.includes(colonnes[i].name) ? null : v)));
      const cle = colonnes.filter((c) => c.pk);
      const numero = cle.length === 1 && /INT/i.test(cle[0].type) ? colonnes.indexOf(cle[0]) : -1;
      // contenus identiques sous deux numéros différents (ne se cherche que sur les tables à numéro automatique)
      let doublons = null;
      if (numero >= 0) { const vus = new Set(); doublons = 0; for (const l of toutes) { const s = JSON.stringify(l.filter((_, i) => i !== numero)); if (vus.has(s)) doublons++; else vus.add(s); } }
      const fiche = {
        nom: t.name, lignes: toutes.length, empreinte: await marque(lignes), doublons,
        colonnes: await Promise.all(colonnes.map(async (c, i) => ({ nom: c.name, type: c.type, obligatoire: !!c.notnull, defaut: c.dflt_value, cle: c.pk, empreinte: await marque(lignes.map((l) => l[i])) }))),
        structure: await empreinte(t.sql || ""),
      };
      if (complet) {
        fiche.sql = t.sql;
        fiche.masque = masque === "*" ? "lignes non exportées" : masque ? `colonnes non exportées : ${masque.join(", ")}` : null;
        fiche.donnees = lignes;
      }
      tables.push(fiche);
    }
    const compter = (q) => { try { return this.sql.exec(q).toArray().length; } catch { return null; } };
    const index = tous.filter((o) => o.type === "index" && o.sql).map((o) => ({ nom: o.name, table: o.tbl_name, ...(complet ? { sql: o.sql } : {}) }));
    let numerotation = [];
    try { numerotation = this.sql.exec("SELECT name, seq FROM sqlite_sequence ORDER BY name").toArray().map((o) => ({ table: o.name, dernier: o.seq })); } catch { /* aucune table à numéro automatique */ }
    return {
      format: FORMAT, outils: OUTILS, nature: complet ? "export" : "etat", empreintes: complet ? "simples" : "HMAC-SHA-256, clé propre à SIGMA TEST", quand: new Date(debut).toISOString(),
      base: { nom, identifiant: this.ctx.id.toString() },
      structure: await empreinte(tous.map((o) => `${o.type}:${o.name}:${o.sql || ""}`).join("\n")),
      tables, index, numerotation,
      // contrôles de docs/procedures/controles-integrite.md : nombre d'anomalies, jamais leur contenu
      controles: {
        factures_sans_fichier: compter("SELECT f.id FROM an_factures f WHERE NOT EXISTS (SELECT 1 FROM an_fichiers m WHERE m.hash = f.hash)"),
        fichiers_sans_facture: compter("SELECT m.hash FROM an_fichiers m WHERE NOT EXISTS (SELECT 1 FROM an_factures f WHERE f.hash = m.hash) GROUP BY m.hash"),
        fichiers_incomplets: compter("SELECT hash FROM an_fichiers GROUP BY hash HAVING MIN(n) <> 0 OR COUNT(*) <> MAX(n) + 1"),
        factures_meme_fichier: compter("SELECT hash FROM an_factures GROUP BY hash HAVING COUNT(*) > 1"),
        comptes_profil_inconnu: compter("SELECT email FROM comptes WHERE TRIM(profil) = '' OR profil NOT IN ('direction','conducteur','secretaire','chef')"),
      },
      // repère, pas une anomalie : l'historique d'une pièce supprimée est gardé volontairement comme trace
      reperes: { historique_de_pieces_absentes: compter("SELECT h.id FROM adm_historique h WHERE NOT EXISTS (SELECT 1 FROM adm_pieces p WHERE p.id = h.piece)") },
      duree_ms: Date.now() - debut,
    };
  }

  /* Écrit, une seule fois, un compte et une facture fictifs au format de la production. Seulement dans la base de recette. */
  essaiJeuAncien(nom) {
    if (!estEssai(this.env) || nom !== "recette-a4") throw new Error("Réservé à la base de recette de SIGMA TEST.");
    if (this.sql.exec("SELECT 1 FROM an_factures WHERE id = 'essaifac0001'").toArray().length) throw new Error("Déjà chargé.");
    const t = Date.now();
    this.sql.exec("INSERT OR IGNORE INTO comptes (email, nom, profil, actif, droits, cree, modifie) VALUES ('conducteur.essai@example.com', '[ESSAI] Conducteur fictif', 'conducteur', 1, '{}', ?, ?)", t, t);
    this.sql.exec(
      "INSERT INTO an_factures (id, hash, fichier, taille, fournisseur, cle, numero, date, type, total_ht, total_ttc, etat, auto, motifs, lignes, remarque, cree, maj, par) VALUES ('essaifac0001', 'essaihash0001', '[ESSAI] facture fictive.pdf', 24, '[ESSAI] Fournisseur A', 'essai fournisseur a', 'ESSAI-001', '2026-11-15', 'facture', 1000, 1200, 'a_valider', 0, '[]', ?, '[ESSAI] montants inventés', ?, ?, 'essai')",
      JSON.stringify([{ libelle: "[ESSAI] Fourniture", ht: 600, chantier: "essaiaaa0001", categorie: "Matériaux" }, { libelle: "[ESSAI] Location", ht: 400, chantier: "essaiaaa0002", categorie: "Location" }]), t, t,
    );
    this.sql.exec("INSERT INTO an_fichiers (hash, n, donnee) VALUES ('essaihash0001', 0, 'RklDSElFUiBGSUNUSUYg'), ('essaihash0001', 1, 'REUgUkVDRVRURQ==')");
    this.sql.exec("INSERT INTO an_historique (facture, quand, qui, action, detail) VALUES ('essaifac0001', ?, 'essai', 'Importée', 'donnée de recette')", t);
    return { ok: true };
  }
}

export const ROUTES_RECETTE = { "/essai/etat": "GET", "/essai/export": "GET", "/essai/jeu-ancien": "POST" };

/* Appelée par le serveur une fois la session et le droit « administration » vérifiés. */
export async function routeRecette(env, base, chemin) {
  if (!estEssai(env)) return [{ erreur: "Introuvable." }, 404];
  const nom = nomBase(env);
  if (chemin === "/essai/etat") {
    // la clé est contrôlée ici aussi : message clair, sans jamais dire la clé
    if (typeof env.CLE_ETAT_ESSAI !== "string" || env.CLE_ETAT_ESSAI.trim().length < CLE_ETAT_MIN) return [{ erreur: `État indisponible : le secret CLE_ETAT_ESSAI (au moins ${CLE_ETAT_MIN} caractères) n'est pas saisi sur le Worker sigma-test.` }, 409];
    return [await base.essaiLire(false, nom), 200];
  }
  if (chemin === "/essai/export") { console.log(`SIGMA TEST : export de la base ${nom}`); return [await base.essaiLire(true, nom), 200]; }
  if (chemin === "/essai/jeu-ancien") {
    if (nom !== "recette-a4") return [{ erreur: "Seulement dans la base de recette." }, 409];
    try { return [await base.essaiJeuAncien(nom), 200]; } catch (e) { return [{ erreur: String(e.message || "Impossible.") }, 409]; }
  }
  return [{ erreur: "Introuvable." }, 404];
}
