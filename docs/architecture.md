# Architecture réelle de SIGMA

### Extension L1/L1b en branche de sécurisation

En local, le point d’entrée de recette installe la garde avant le code commun et verrouille les accès directs et hérités à `fetch`. Le marqueur de construction, le mode, la base explicitement nommée, l’hôte et les liaisons sont contrôlés avant de servir un fichier. `ASSETS` passe par le Worker, qui pose la CSP à partir des empreintes générées pour chaque page. En présence d’une clé IA, le Worker de recette reste fermé en attendant le mécanisme de séance de L5. Le point d’entrée de production ne charge pas ces composants. Le code commun des actualités accepte la simulation injectée uniquement par le point d’entrée de recette. Voir [récupération L1b](l1b-recuperation.md).

### Extension L4 (IA simulée) en branche de sécurisation

Dans le Worker de recette, la garde sert elle-même l'API de messages d'Anthropic (`POST https://api.anthropic.com/v1/messages`, avec ou sans `?beta=true`) par `src/essai/simulateur-ia.js`, à partir du seul corps reçu, sans transmission au réseau. Elle n'admet que la clé simulée publique `simulation-sigma-test-sans-valeur`, que le point d'entrée ne donne qu'à la route `POST /assistant` ; la configuration réelle reste sans clé (L3) et la présence d'une vraie clé ferme toujours le service (L1b). Le point d'entrée ne transmet à l'assistant que la phrase : `etat`, `historique` et tout autre champ de la page sont ignorés. Écritures admises pour ce geste : `demandes` (quota horaire) et `conso`, rangée sous le type `simule` par la classe `Coffre` d'essai. Aucun fichier commun n'est modifié par L4.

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
| `suivi.html` | Branche `administratif-suivi-chantiers` : fenêtre indépendante du suivi administratif des chantiers, sur le même principe |
| `index.html`, bloc `#adm` | Sur la branche `administratif-interface` : écran d'accueil dédié de la secrétaire de direction, posé par-dessus la scène comme `#chef` |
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

`/config` `/connexion` `/session` `/deconnexion` `/preferences` · `/assistant` (l'assistant Sigma) · `/agenda/…` (etat, relier, delier, evenements, creer, modifier, annuler, supprimer, confirmer) · `/mails` · `/progbat` · `/actualites` `/actualites/sources` · `/voix` · `/briefing` · `/taches` `/partage` `/photos` `/idees` · `/analytique/…` (dont `/analytique/pdf`, `/analytique/historique`) · `/comptes` `/journal` `/conso`.

Sur la branche `administratif-suivi-chantiers` : `/suivi` et `/suivi/historique`, réservées au droit `administratif` (module `suivi.js`).

Sur la branche `securite-chantiers-alertes` : `/alertes` et `/alertes/historique` (module `alertes.js`), ouvertes à toute personne connectée, qui n'y voit que ses propres alertes ; les règles (jalons par catégorie) sont réservées au droit `administration`. Le calcul n'est pas appelé par le traitement programmé.

Routes réservées par un droit, vérifié à la porte d'entrée (`DROIT_EXIGE` dans `index.js`) : `/comptes`, `/journal`, `/conso` → `administration` ; `/progbat` → `finances` ; `/actualites`, `/actualites/sources` → `actualites`. Toute route hors connexion exige une session valide et un compte actif. Couvert par `serveur/tests/routes-droits.test.mjs`.

### Tables de la base

| Table | Rôle |
|---|---|
| `sessions` | Connexions en cours |
| `demandes` | Compteur des questions à l'IA par personne (limite horaire) |
| `agenda_google` | Liaison de chaque personne avec son agenda Google |
| `reglages` | Réglages généraux (programme des briefings, seuils, journal du traitement programmé) |
| `propositions` | Actions d'agenda proposées par l'assistant, en attente de confirmation humaine |
| `comptes` | Comptes, profil et exceptions de droits |
| `preferences` | Préférences d'affichage par personne |
| `an_fiches`, `an_factures`, `an_fichiers`, `an_regles`, `an_historique` | Gestion analytique : fiches, factures, PDF d'origine en morceaux, règles d'affectation, historique |
| `briefings` | Briefings préparés, par personne et par jour |
| `conso` | Compteurs de consommation (IA, voix, passages programmés) |
| `idees` | Idées notées |
| `photos` | Petites images jointes aux listes partagées (usage actuel limité ; les photos de chantier du chef sont une étape future, prévue avec R2) |
| `partage` | Listes communes : chantiers, alertes de chantier, planning, livraisons, affectations, dossiers |
| `taches` | Tâches et instructions entre personnes |
| `avis` | Messages d'information affichés à une personne (dont l'alerte d'échec d'un briefing à la Direction) |
| `journal` | Journal des actions d'administration |
| `adm_pieces`, `adm_historique` | Branche `administratif-suivi-chantiers` : pièces administratives suivies par chantier (état, dates, lien et identifiant Drive) et leur historique. Colonne `retenue` (branche `securite-chantiers-alertes`) : montants, restitutions, caution, relances et justificatifs d'une retenue de garantie |
| `alertes`, `alertes_historique` | Branche `securite-chantiers-alertes` : une ligne par alerte et par destinataire (niveau et date de passage à ce niveau, état, dernier jalon notifié, report, remontée) et son historique. Réglage `alertes:regles` : jalons et délais de remontée choisis par la Direction, par catégorie |

Les tables sont créées par `CREATE TABLE IF NOT EXISTS` au démarrage de la base (`coffre.js`).

### Profils et droits

Source : `serveur/src/comptes.js`. Tout est vérifié par le serveur, et l'assistant reçoit exactement les droits de la personne connectée.

| Droit | Direction | Conducteur | Secrétaire | Chef |
|---|---|---|---|---|
| `administration` — comptes et droits | oui | jamais | jamais | jamais |
| `finances` — chiffre d'affaires, trésorerie, marges, devis | oui | sur exception | sur exception | jamais |
| `actualites` | oui | sur exception | sur exception | jamais |
| `facturation` — factures et règlements, nombres et statuts | oui | sur exception | oui | jamais |
| `montants` — montants des factures et règlements | oui | sur exception | sur exception | jamais |
| `administratif` — dossiers et échéances | oui | sur exception | oui | jamais |
| `documents` — documents de l'entreprise | oui | sur exception | oui | jamais |
| `personnel_admin` — absences, congés, visites médicales | oui | sur exception | oui | jamais |
| `chantiers` — chantiers et alertes | oui | oui | sur exception | oui, ses chantiers seulement |
| `affectations` — personnel sur les chantiers | oui | oui | sur exception | oui, ses chantiers seulement |
| `livraisons` — livraisons et commandes | oui | oui | sur exception | oui, ses chantiers seulement |
| `an_saisie` — analytique : importer, contrôler, corriger, affecter, soumettre | oui | sur exception | oui | jamais |
| `an_avis` — analytique : dépenses des chantiers, avis technique | oui | oui | sur exception | jamais |
| `an_validation` — validation analytique définitive, retour pour correction | oui | sur exception | sur exception | jamais |
| `an_comptable` — validation comptable | oui | sur exception | sur exception | jamais |
| `an_paiement` — autorisation de paiement | oui | sur exception | sur exception | jamais |
| `an_suppression` — supprimer une facture | oui | sur exception | sur exception | jamais |
| `communication` — messages, tâches et demandes de documents aux autres profils | oui | sur exception | oui | jamais |

Les lignes `an_*` et `communication` existent sur la branche `administratif-analytique`, pas encore en production.

Gestion analytique (branche `administratif-analytique`) :

- Trois décisions distinctes, dans cet ordre, chacune avec son droit et son auteur : validation analytique, validation comptable, autorisation de paiement. SIGMA n'exécute aucun règlement : l'autorisation est une décision consignée.
- Circuit : en cours de contrôle → soumise à validation → validée, ou retournée pour correction avec un motif. Le suivi est gardé dans la colonne `suivi` de `an_factures` ; chaque étape est inscrite dans `an_historique`.
- Sans le droit `finances`, ni marché ni budget ne sortent du serveur, et seule la rubrique « Factures » existe dans la fenêtre.
- Avec le seul droit `an_avis`, on ne reçoit que les lignes rattachées à un chantier : jamais les frais généraux.
- L'import ne valide automatiquement que si la personne qui importe a le droit `an_validation`.
- La Direction règle ces droits personne par personne dans « Gérer les comptes et les profils ».

« Sur exception » : droit que la Direction peut accorder ou retirer personne par personne. « Jamais » : impossible même par exception (`reserve`, `INTERDITS_CHEF`).

- Les adresses du secret `ADRESSES_AUTORISEES` sont les propriétaires : toujours Direction, non modifiables depuis l'application. Les autres comptes sont créés par la Direction.
- Chef de chantier : limité aux chantiers affectés (clé `_chantiers`), lecture seule sur les listes partagées, jamais de salaires ni de données personnelles.
- Tâches : la Direction en donne à tous, le conducteur aux chefs de chantier. Sur la branche `administratif-analytique` : le droit `communication` permet d'écrire à tous, sous trois formes (tâche, message, demande de document, colonne `genre` de `taches`) ; le destinataire répond par la prise en charge, le point d'avancement et la clôture.
- Connexion : par Google ; la session dure `JOURS_SESSION` jours (30).

### Traitement programmé

Déclencheur `*/5 3-8 * * *` (heure universelle) : 4 h – 9 h 55 à Paris en hiver, 5 h – 10 h 55 en été ; la plage 5 h – 9 h 55 est donc couverte toute l'année. L'heure utile est calculée en heure de Paris dans le code. Un seul briefing par passage. Heures par défaut : Direction 6 h, Conducteur 6 h 15, Chef 6 h 30, Secrétaire 7 h 30, du lundi au vendredi, hors jours fériés. Réglages par personne, trois essais par jour et par personne au plus (`ESSAIS_MAX`), trois rédactions au plus (`REFAIRE_MAX`), journal de 200 lignes, alerte à la Direction en cas d'échec, arrêt immédiat possible.

## Configuration et secrets

- Valeurs publiques : `serveur/wrangler.jsonc` (`ORIGINES_AUTORISEES`, `MODELE`, `LIMITE_PAR_HEURE`, `JOURS_SESSION`).
- Secrets, dans Cloudflare uniquement (seuls les noms figurent ici, jamais les valeurs) : `ANTHROPIC_API_KEY`, `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET`, `ADRESSES_AUTORISEES`, `PROGBAT_JETON`, `GOOGLE_TTS_CLE`.
- Réglages facultatifs lus par le code : `MODELE_BRIEFING`, `MODELE_ANALYTIQUE`, `VOIX_GOOGLE` ; `GOOGLE_CLES_TEST` sert uniquement aux essais sur un ordinateur.
- Exception connue à la règle « aucun nom » : l'adresse GitHub Pages du dépôt, formée sur le nom du compte, figure dans `ORIGINES_AUTORISEES`. Elle est publique par nature.

## Limites de l'offre gratuite Cloudflare (vérifiées dans la documentation)

10 ms de calcul par requête et par passage programmé (l'attente du réseau ne compte pas) · 50 sous-requêtes par requête · 5 déclencheurs programmés par compte · 100 000 requêtes par jour · base SQLite de 1 Go par objet.

## Environnements

| Environnement | État |
|---|---|
| Production | En ligne |
| SIGMA TEST | Préparé sur la branche `sigma-test` (configuration `wrangler.test.jsonc`, bandeau, base séparée). **Pas encore créé dans Cloudflare.** |

## Ce qui n'existe pas encore

Sauvegarde indépendante de la base · restauration testée · R2 · connexion à Google Drive · alertes et rappels à quatre niveaux (seule existe l'alerte d'échec d'un briefing, envoyée à la Direction) · pointages · centre de maintenance · protection de la branche `main`.
