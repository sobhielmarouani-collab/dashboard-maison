# Architecture réelle de SIGMA

Relevé fait sur le code le 2 décembre 2026 (version `4d3aba7` de `main`). À corriger dès qu'un élément change.

## Vue d'ensemble

```
Navigateur (ordinateur, tablette, téléphone)
   │  index.html, analytique.html, sw.js        ← GitHub Pages (branche main)
   │
   ▼  appels HTTPS avec session
Worker Cloudflare « assistant-dashboard-travail »   ← dossier serveur/, publié par Cloudflare à chaque version de main
   │
   ├── Durable Object « Coffre » : une base SQLite unique (toutes les données de SIGMA)
   ├── API Claude (assistant, briefings, lecture des factures)
   ├── Google : connexion, agenda, lecture des mails (lecture seule), synthèse vocale
   ├── ProGBat (lecture)
   └── Météo et actualités (sources publiques)
```

Il n'y a **ni D1, ni R2, ni KV** aujourd'hui. Les PDF des factures sont dans la base, découpés en morceaux (table `an_fichiers`).

## Interface

| Fichier | Rôle |
|---|---|
| `index.html` | Toute l'application : scène fixe de 1600 de large mise à l'échelle, profils par `html[data-profil]` et attributs `data-pour`, écran dédié du chef de chantier (`#chef`) |
| `analytique.html` | Fenêtre indépendante de la gestion analytique (même connexion, mêmes droits, même base) |
| `sw.js`, `manifest.webmanifest`, `icones/` | Installation sur l'écran d'accueil ; la page est toujours demandée au réseau d'abord |
| Fichiers `apercu-*.html`, `version-avant-*.html`, `ancienne-version.html` | Anciennes maquettes et versions conservées ; non utilisées par l'application |

## Serveur (`serveur/src/`)

| Fichier | Rôle |
|---|---|
| `index.js` | Entrée : routes, contrôle de l'origine et de la session, traitement programmé (`scheduled`) |
| `coffre.js` | La base : création des tables, lectures et écritures |
| `comptes.js` | Profils, droits, exceptions par personne, chantiers affectés au chef |
| `modele.js` | Assistant : appels à Claude, outils, consignes par profil |
| `proactif.js` | Briefings du matin, programme, jours fériés, journal, bilan |
| `conso.js` | Consommation et coûts (estimations à partir de tarifs écrits dans le code) |
| `analytique.js` | Gestion analytique : factures, fiches, règles, historique |
| `partage.js`, `taches.js`, `idees.js` | Données partagées entre profils, tâches et instructions, idées |
| `agenda.js`, `gmail.js`, `google.js` | Agenda Google, lecture des mails, connexion Google |
| `progbat.js`, `dashboard.js`, `actualites.js`, `voix.js` | ProGBat, indicateurs, actualités et météo, synthèse vocale |

### Routes

`/config` `/connexion` `/session` `/deconnexion` `/preferences` · `/agenda/…` (etat, relier, delier, creer, modifier, annuler, supprimer) · `/mails` · `/progbat` · `/actualites` · `/voix` · `/briefing` · `/taches` `/partage` `/photos` `/idees` · `/analytique/…` · `/conso` `/journal` · et la route principale de l'assistant.

### Tables de la base

`sessions`, `demandes`, `agenda_google`, `reglages`, `propositions`, `comptes`, `preferences`, `an_fiches`, `an_factures`, `an_fichiers`, `an_regles`, `an_historique`, `briefings`, `conso`, `idees`, `photos`, `partage`, `taches`, `avis`, `journal`.

### Profils et droits

Quatre profils : `direction`, `conducteur`, `secretaire`, `chef`. Les droits par défaut viennent du profil ; la Direction peut ajouter ou retirer des droits par personne. Le chef de chantier ne voit que ses chantiers affectés (clé `_chantiers`) et certains droits ne peuvent jamais lui être donnés (`INTERDITS_CHEF`). Tout est vérifié par le serveur.

### Traitement programmé

Déclencheur `*/5 3-8 * * *` (heure universelle), soit 5 h – 9 h 55 à Paris. L'heure utile est calculée en heure de Paris dans le code. Un seul briefing par passage. Heures par défaut : Direction 6 h, Conducteur 6 h 15, Chef 6 h 30, Secrétaire 7 h 30, du lundi au vendredi, hors jours fériés. Réglages par personne, trois reprises par jour au plus, journal de 200 lignes, alerte à la Direction en cas d'échec, arrêt immédiat possible.

## Configuration et secrets

- Valeurs publiques : `serveur/wrangler.jsonc` (`ORIGINES_AUTORISEES`, `MODELE`, `LIMITE_PAR_HEURE`, `JOURS_SESSION`).
- Secrets, dans Cloudflare uniquement (seuls les noms figurent ici, jamais les valeurs) : `ANTHROPIC_API_KEY`, `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET`, `ADRESSES_AUTORISEES`, `PROGBAT_JETON`, `GOOGLE_TTS_CLE`.
- Réglages facultatifs lus par le code : `MODELE_BRIEFING`, `MODELE_ANALYTIQUE`, `VOIX_GOOGLE`.

## Limites de l'offre gratuite Cloudflare (vérifiées dans la documentation)

10 ms de calcul par requête et par passage programmé (l'attente du réseau ne compte pas) · 50 sous-requêtes par requête · 5 déclencheurs programmés par compte · 100 000 requêtes par jour · base SQLite de 1 Go par objet.

## Environnements

| Environnement | État |
|---|---|
| Production | En ligne |
| SIGMA TEST | Préparé sur la branche `sigma-test` (configuration `wrangler.test.jsonc`, bandeau, base séparée). **Pas encore créé dans Cloudflare.** |

## Ce qui n'existe pas encore

Sauvegarde indépendante de la base · restauration testée · R2 · connexion à Google Drive · alertes et rappels · pointages · centre de maintenance · protection de la branche `main`.
