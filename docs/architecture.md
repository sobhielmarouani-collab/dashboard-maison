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
| `personnel.html` | Fenêtre indépendante des fiches du personnel, pour la Direction et la Secrétaire autorisée. Elle lit, sans rien y effacer, l'ancienne liste de prénoms de l'appareil (`famille` dans `dashboard-maison-v3`) pour proposer de la reprendre |
| `graphiques.js` | Graphiques communs aux fenêtres Appels d'offres, Facturation et Analytique ; dessine ce que la fenêtre lui donne, ne lit rien |
| Fichiers `apercu-*.html`, `version-avant-*.html`, `ancienne-version.html` | Anciennes maquettes et versions conservées ; non utilisées par l'application |

## Serveur (`serveur/src/`)

| Fichier | Rôle |
|---|---|
| `index.js` | Entrée : routes, contrôle de l'origine et de la session, traitement programmé (`scheduled`) |
| `coffre.js` | La base : création des tables, lectures et écritures |
| `comptes.js` | Profils, droits, exceptions par personne, chantiers affectés au chef |
| `modele.js` | Assistant : appels à Claude, outils, consignes par profil |
| `proactif.js` | Point du jour demandé à SIGMA, jours fériés ; ancien programme des briefings (ne tourne plus, décision 138) |
| `conso.js` | Consommation et coûts (estimations à partir de tarifs écrits dans le code) |
| `offres.js` | Où en est chaque appel d'offres et ce qui lui manque (fenêtre `offres.html`) |
| `personnel.js` | fiches du personnel et habilitations (fenêtre `personnel.html`) ; liste fermée des renseignements admis |
| `analytique.js` | Gestion analytique : factures, fiches, règles, historique |
| `partage.js`, `taches.js`, `idees.js` | Données partagées entre profils, tâches et instructions, idées |
| `agenda.js`, `gmail.js`, `google.js` | Agenda Google, lecture des mails, connexion Google |
| `progbat.js`, `dashboard.js`, `actualites.js`, `voix.js` | ProGBat, indicateurs, actualités et météo, synthèse vocale |

### Routes

`/config` `/connexion` `/session` `/deconnexion` `/preferences` · `/assistant` (l'assistant Sigma) · `/agenda/…` (etat, relier, delier, evenements, creer, modifier, annuler, supprimer, confirmer) · `/mails` · `/progbat` · `/actualites` `/actualites/sources` · `/voix` · `/briefing` · `/taches` `/partage` `/photos` `/idees` · `/analytique/…` (dont `/analytique/pdf`, `/analytique/historique`) · `/comptes` `/journal` `/conso`.

Sur la branche `administratif-suivi-chantiers` : `/suivi` et `/suivi/historique`, réservées à la permission `suivi_admin` (module `suivi.js`), distincte du droit d'origine `administratif`.

Sur la branche `securite-chantiers-alertes` : `/alertes` et `/alertes/historique` (module `alertes.js`), ouvertes à toute personne connectée, qui n'y voit que ses propres alertes ; les règles (jalons par catégorie) sont réservées au droit `administration`. Le calcul n'est pas appelé par le traitement programmé.

Routes réservées par un droit, vérifié à la porte d'entrée (`DROIT_EXIGE` dans `index.js`) : `/comptes`, `/journal`, `/conso` → `administration` ; `/progbat` → `finances` ; `/actualites`, `/actualites/sources` → `actualites` ; `/suivi`, `/suivi/historique` → `suivi_admin` ; `/appels-offres` → `appels_offres`, avec le profil vérifié une seconde fois dans `offres.js` (suppression : Direction seule) ; `/personnel` → `personnel_admin`, avec les profils Direction et Secrétaire vérifiés une seconde fois dans `personnel.js` (suppression : Direction seule) ; `/prorata` → `prorata` ; `/facturation` → `facturation`. Toute route hors connexion exige une session valide et un compte actif. Couvert par `serveur/tests/routes-droits.test.mjs`.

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
| `appels_offres` | Appels d'offres : un dossier par ligne (contenu, numéro de version, date et auteur du dernier changement) |
| `personnel` | une fiche par ligne (contenu, numéro de version, date et auteur du dernier changement) |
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
| `facturation` — fenêtre Facturation : factures à encaisser, relances, chantiers à facturer, sans les montants | oui | sur décision, ses chantiers autorisés | oui | jamais |
| `montants` — montants des factures et règlements | oui | sur exception | sur exception | jamais |
| `administratif` — dossiers et échéances | oui | sur exception | oui | jamais |
| `documents` — documents de l'entreprise | oui | sur exception | oui | jamais |
| `personnel_admin` — fiches du personnel, situation du moment et habilitations | oui | jamais la fenêtre | oui | jamais |
| `chantiers` — chantiers et alertes | oui | oui | sur exception | oui, ses chantiers seulement |
| `affectations` — personnel sur les chantiers | oui | oui | sur exception | oui, ses chantiers seulement |
| `livraisons` — livraisons et commandes | oui | oui | sur exception | oui, ses chantiers seulement |
| `an_consultation` — analytique : consulter les factures, sans rien modifier | oui | sur décision, ses chantiers autorisés | sur décision | jamais |
| `an_import` — analytique : importer des factures | oui | jamais (\*) | sur décision | jamais |
| `an_saisie` — analytique : contrôler, corriger, affecter, soumettre | oui | jamais (\*) | sur décision | jamais |
| `an_avis` — analytique : accord ou refus avant paiement, remarque, signalement, proposition d'affectation | oui | sur décision, ses chantiers autorisés | jamais | jamais |
| `an_validation` — validation analytique définitive, correction, retour | oui | jamais (\*) | sur décision | jamais |
| `an_comptable` — validation comptable | oui | jamais | sur décision | jamais |
| `an_paiement` — autorisation de paiement | oui | jamais | jamais | jamais |
| `an_suppression` — supprimer une facture | oui | jamais (\*) | sur décision | jamais |
| `suivi_admin` — suivi administratif des chantiers (pièces, échéances, retenues) | oui | sur décision, ses chantiers autorisés | sur décision | jamais |
| `prorata` — compte prorata : lecture et gestion | oui | sur décision, ses chantiers autorisés | sur décision | jamais |
| `appels_offres` — appels d'offres : voir et tenir à jour, sans supprimer | oui | sur décision, tous les dossiers | sur décision | jamais |
| `communication` — messages, tâches et demandes de documents aux autres profils | oui | sur décision | sur décision | jamais |

Les douze dernières lignes sont les **permissions nouvelles** (branche `droits-analytiques-conducteurs`, pas encore en production). Règles, toutes appliquées par le serveur (`comptes.js`, `analytique.js`) :

- **Aucune n'est accordée d'office**, à aucun profil (`par_defaut: []`). Elles ne valent que sur une fiche enregistrée par la Direction avec la page actuelle de gestion des comptes (marqueur `_revu` dans la colonne `droits`, numéro de formulaire `FORMULAIRE = 2`). **Toute demande d'écriture d'un compte qui ne porte pas ce numéro est refusée par le serveur** (409, « rechargez la page ») : une page plus ancienne restée ouverte ne peut rien écrire, pas même un nom ou une désactivation.
- **Ce qui s'accorde dépend du profil** (`ACCORDABLES`) : colonne « sur décision » ci-dessus. Un conducteur ne reçoit jamais l'importation, l'affectation, la validation, la validation comptable, l'autorisation de paiement ni la suppression ; le chef de chantier ne reçoit rien.
- **Droits détenus avant** (\*) : en production, toute la gestion analytique dépend du seul droit `finances`. Un compte qui l'a garde exactement ces gestes (`HERITES_FINANCES` : consulter, importer, corriger, valider, supprimer — ni validation comptable ni autorisation de paiement, qui n'existaient pas) tant que sa fiche n'est pas enregistrée. À l'enregistrement, la page les montre cochés et signalés ; la demande doit dire pour chacun s'il est maintenu ou retiré (sinon refus : aucune perte silencieuse) ; les retraits sont écrits dans le journal. Pour un conducteur, quatre d'entre eux sont hors profil : ils ne se maintiennent que par décision explicite (`_historiques`), ne valent qu'avec `finances`, et une fois retirés ne peuvent plus être redonnés. Sur une fiche déjà décidée, la demande doit encore dire le sort de chaque droit maintenu. **`finances` ne s'accorde plus à neuf à un conducteur** : il ne le garde que s'il l'avait déjà ; retiré, il ne revient pas, pas même par un changement de profil aller-retour. Un changement de profil ne reprend pas les droits détenus par `finances` : c'est écrit dans le journal (ligne « Droits détenus avant non repris »).
- **Compte à configurer** : conducteur ou secrétaire actif sans `_revu`. La Direction reçoit une alerte par compte (catégorie `compte_a_configurer`, sans nom ni adresse dans le texte, sans notification écrite : ni nom ni adresse ne part vers l'IA ; elle ne se ferme pas à la main, et se rouvre si elle a été close alors que le besoin dure), calculée à l'ouverture de son propre écran et à chaque enregistrement d'un compte ; son ancienneté part du jour où le besoin est constaté (réglage `alertes:comptes-a-configurer`, tenu d'un seul geste par `Coffre.besoinsComptes`). Le briefing de la Direction se termine par une phrase fixe de rappel, ajoutée après la rédaction (des nombres par profil, ni nom ni adresse ; elle fait partie du briefing enregistré, que le modèle relit le lendemain comme « briefing de la veille »), place réservée dans la limite de 1 750 caractères.
- **Enregistrement d'une fiche** : la page envoie la version affichée (`vu` = `modifie`) ; `Coffre.ecrireCompte(…, attendu)` vérifie et écrit dans le même appel, sans attente entre les deux ; fiche changée entre-temps → 409, rien n'est écrit, la page recharge la fiche et l'explique en tête de fiche. Vaut pour toutes les demandes, sans exception. La réponse confirme ce qui a été écrit (`formulaire`, `enregistre` : adresse, version relue, état actif, `decision`) ; la page n'affiche « Compte enregistré » que sur cette confirmation, et vérifie avant chaque envoi que le serveur annonce le même numéro de formulaire qu'elle (sinon bouton désactivé, bandeau « mise à jour en cours »).
- **Désactiver ou réactiver un compte jamais décidé n'est pas une décision** : seul l'état actif change (profil, droits et fiche intacts, `decision: false`) ; à sa réactivation il est de nouveau « à configurer ».
- **Comptes de direction réservés au propriétaire** (décision du 7 décembre) : seul un propriétaire (adresse du réglage `ADRESSES_AUTORISEES`) peut créer un compte de direction, en modifier un, le désactiver ou le réactiver, attribuer ou retirer ce profil. Une direction non propriétaire gère les comptes opérationnels ; toute demande qui touche une fiche de direction, la sienne comprise, est refusée (403, `direction_reservee`) par `POST /comptes` — après le refus des anciennes pages et le contrôle de l'adresse, avant tout le reste, puis une seconde fois sur le profil réellement retenu — et par la désactivation d'urgence (profil vérifié par le coffre dans le même geste que l'écriture). Le profil doit être un texte exact : aucune conversion. **Conséquence d'exploitation** : si le propriétaire est indisponible, personne ne peut créer, modifier, désactiver ni réactiver un compte de direction ; le seul recours est le réglage `ADRESSES_AUTORISEES`, que lui seul modifie. Le statut de propriétaire ne vient que du réglage du serveur : aucune demande ne le donne. La liste des comptes annonce `moi.proprietaire` pour que la page n'offre pas ce qui serait refusé.
- **Désactivation d'urgence** (`urgence-page.js`, routes `GET /urgence`, `GET /urgence/comptes`, `POST /urgence/desactiver`) : page servie par le serveur, indépendante de l'interface. Profil direction exigé, confirmation tapée, `Coffre.desactiverCompte` (état actif à 0 et sessions fermées, d'un seul geste ; rien d'autre ; propriétaire et dernier compte de direction protégés), journal. L'adresse du serveur lui-même n'est admise comme origine que pour `/config`, `/connexion`, `/deconnexion` et ces deux routes. Prérequis : cette adresse parmi les origines autorisées de l'identifiant Google. La connexion faite depuis cette page demande une session courte (`duree: "courte"`, vingt minutes).

Gestion analytique — qui voit quoi (`visibles()` dans `analytique.js`, seule porte de lecture ; le droit de l'action est vérifié avant toute lecture, `DROIT_ACTION`) :

- Quatre décisions distinctes, chacune avec son droit et son auteur : affectation (validation analytique), accord du conducteur, validation comptable, autorisation de paiement par la direction seule. Les deux premières se donnent dans n'importe quel ordre ; les deux autres exigent les précédentes. SIGMA n'exécute aucun règlement : l'autorisation est une décision consignée.
- **Contre-validation** (`contre-validation.js` ; état dans la colonne `suivi`, aucune migration) : un accord par chantier de la facture, donné par un conducteur de ce chantier, ou par la direction avec un motif gardé dans l'historique. Rien à donner pour les frais généraux ni pour un avoir. Un contenu modifié annule tous les accords. `suivi.circuit = 2` marque les factures soumises à cette règle : une facture validée avant garde l'ancien circuit tant que son contenu ne change pas.
- **Refus** (conducteur, comptabilité, direction ; motif et suite obligatoires) : « à corriger chez nous » remet la facture à la saisie, et le refus reste affiché jusqu'au paiement ; « avoir » ou « facture à refaire » ouvre un **litige** qui bloque toute la facture. La saisie, qui voit alors la facture même validée, note demande, relances et réponse, puis relie le document reçu (même fournisseur). L'avoir au montant attendu, au total de plusieurs si besoin, clôt le litige ; un écart ne s'accepte que par la direction, avec un motif. Un avoir qui annule toute la facture peut remplacer la facture refaite attendue. L'auteur d'un refus peut le retirer tant que rien n'est parti chez le fournisseur. Une facture entièrement annulée par ses avoirs ne demande plus ni accord ni paiement. Un litige ouvert ne s'écarte pas et ne va pas à la corbeille. Après clôture, conducteur, comptabilité et direction signent de nouveau.
- Deux factures reliées changent dans le même geste (`Coffre.anLier`) : ni l'une ni l'autre ne peut être écartée ou jetée tant que le lien n'est pas retiré.
- SIGMA TEST refuse toute écriture de `/analytique` (`essai/politique-l2.js`) : y essayer ce circuit demande une ouverture décidée à part.
- Circuit : en cours de contrôle → soumise à validation → validée, ou retournée pour correction avec un motif. Le suivi est gardé dans la colonne `suivi` de `an_factures` (dont `importee` : qui a importé) ; chaque étape est inscrite dans `an_historique`.
- **Lecture de toutes les factures** : `finances`, ou — pour une personne non bornée aux chantiers — consultation, validation, validation comptable, autorisation de paiement ou suppression.
- **Importer ou affecter n'ouvre pas tout** : importation seule → ses propres importations ; affectation seule → les factures à traiter (pas celles déjà validées).
- **Conducteur de travaux** (sans `finances`) : toujours borné. Il ne reçoit que les lignes de ses chantiers autorisés par la Direction (`_tous_chantiers` / `_chantiers_an`), jamais les frais généraux, même avec « tous les chantiers » ; ni total de facture, ni remarque, ni PDF si la facture touche autre chose ; aucun chantier autorisé → module fermé. Même réponse pour une facture hors de sa vue et pour une facture inexistante. Le suivi administratif et les alertes de pièces suivent les mêmes chantiers.
- Sans le droit `finances`, ni marché ni budget ne sortent du serveur, et seule la rubrique « Factures » existe dans la fenêtre. L'outil `lire_analytique` de l'assistant exige `finances`.
- « Fichier déjà importé » : le détail de la facture existante n'est donné qu'à qui a le droit de la voir ; sinon message générique. Le motif de doublon ne nomme pas l'autre facture.
- L'import ne valide automatiquement que si la personne qui importe a le droit `an_validation`.

« Sur exception » : droit que la Direction peut accorder ou retirer personne par personne. « Jamais » : impossible même par exception (`reserve`, `INTERDITS_CHEF`).

- Les adresses du secret `ADRESSES_AUTORISEES` sont les propriétaires : toujours Direction, non modifiables depuis l'application. Les autres comptes sont créés par la Direction.
- Chef de chantier : limité aux chantiers affectés (clé `_chantiers`), lecture seule sur les listes partagées, jamais de salaires ni de données personnelles.
- Tâches : la Direction en donne à tous, le conducteur aux chefs de chantier. La permission `communication` (accordée personne par personne) permet d'écrire à tous, sous trois formes (tâche, message, demande de document, colonne `genre` de `taches`) ; le destinataire répond par la prise en charge, le point d'avancement et la clôture.
- Connexion : par Google ; la session dure `JOURS_SESSION` jours (30).

### Traitement programmé

**Supprimé par la décision 138** (version locale du 2 janvier 2027) : `scheduled` vérifie seulement la configuration de la base puis s'arrête, sans lecture des données ni appel à l'IA. Le déclencheur reste déclaré dans `wrangler.jsonc`. Les routes `/briefing` et `/preferences` restent en place pour les pages restées ouvertes et pour la demande « fais-moi le point ». Ce qui suit décrit la version précédente.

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


## Lot A (branche locale `lot-a-socle`, non publiée)

- Route `/agenda-commun` (GET, POST) : agenda commun aux quatre postes, droits vérifiés par `agenda-commun.js`.
- Table `agenda_commun` ; colonnes `taches.a_valider`, `taches.renvoi`, `taches.valide_par` (circuit de validation des tâches).
- Détail et essais : `docs/lot-a-essais-locaux.md`.
