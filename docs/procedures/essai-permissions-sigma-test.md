# Essai des permissions dans SIGMA TEST — procédure préparée, non autorisée

Préparée le 7 décembre 2026, refaite après les contrôles des versions `ec73ed6`, `6540255` et `f1b95b9`. **Rien n'est autorisé : chaque déploiement exige l'accord écrit du propriétaire, nommant la branche et la version.** Les contrôles des trois agents précèdent chaque déploiement ; ils ne le suivent pas.

Le propriétaire a retenu la **voie A** (7 décembre, 14 h 13 et 14 h 44) : créer les comptes anciens avec le vrai code de production, puis passer à la candidate sur la même base, pour reproduire la migration réelle des comptes existants. Principe et ordre des quatre déploiements validés ; **aucun des quatre n'est autorisé**.

> **À refaire avant toute demande de déploiement (décisions 71 et 72, 7 décembre, 16 h 21).** Le propriétaire a retenu une nouvelle base indépendante `recette-a5`, l'option B pour les comptes « finances », le retour à `e6e97c2` pour le n° 10, et une restriction de la désactivation d'urgence. Les versions n° 8 et n° 9 ci-dessous seront refaites, et cette procédure réécrite pour `recette-a5` (base neuve, 20 tables au départ, données fictives à charger, tous les comptes à créer), une fois le développement autorisé et contrôlé. Incidences : journal commun.

## Versions exactes

| N° | Version | Branche | Contenu | Différence avec la version de référence | Contrôles |
|---|---|---|---|---|---|
| 7 | `e6e97c2` | `essai-base-stricte` | La version en service dans SIGMA TEST + arrêt sur base non reconnue (P11) + chargeur limité à la base nommée | Avec `b19ce34` (en service) : `index.html` 1 ligne, `serveur/src/index.js`, `serveur/src/essai-recette.js`, page de sauvegarde, tests | 20 tests ; trois agents |
| 8 | `1421e45` | `essai-ancienne-p11` | Code de production dans l'habillage SIGMA TEST, réglé sur `recette-a4`, + P11 + chargeur limité | Avec `c1bad0b` (déploiement n° 2 du 6 décembre) : 4 fichiers (`index.html` 1 ligne, `serveur/src/index.js`, `serveur/src/essai-recette.js`, un test). `coffre.js` et `comptes.js` : même empreinte que la production `4d3aba7` | 1 fichier de tests ; trois agents |
| 9 | `52d7342` | `essai-candidat-a4` | La version finale `f1b95b9` + le réglage `BASE_ESSAI: "recette-a4"` | Avec `f1b95b9` : 2 lignes de `serveur/wrangler.test.jsonc` | 23 tests ; trois agents |
| 10 | `e6e97c2`, ou `f1b95b9` si le propriétaire garde la version finale en essai | — | Retour sur la base d'origine | — | — |

Version finale : `f1b95b9` (branche `essai-candidat`) = `b19ce34` + P11 (`e6e97c2`) + permissions (`5217892`, branche `droits-analytiques-conducteurs`). Aucune de ces versions n'ajoute de table, de colonne ni d'index par rapport à SIGMA TEST.

Chaque envoi sera une version nouvelle créée à la suite de la tête de `sigma-test`, **de même contenu** que la version nommée : l'identité de contenu (écart vide) est prouvée et montrée avant chaque demande d'accord.

### Quelle version répond ?

Les trois versions annoncent « Outils : version 8 ». Avant toute manipulation, deux lectures, sans ouvrir l'accueil :

1. Ouvrir `https://<adresse de SIGMA TEST>/urgence`. La page « Désactivation d'urgence » s'affiche : c'est la version finale (n° 9 ou n° 10). « Introuvable » : c'est le n° 7 ou le n° 8.
2. Lire l'état depuis la page de sauvegarde : le nom de la base. `principal` → n° 7 ou n° 10 ; `recette-a4` → n° 8 ou n° 9.

Introuvable + `principal` = n° 7 ; Introuvable + `recette-a4` = n° 8 ; page d'urgence + `recette-a4` = n° 9 ; page d'urgence + `principal` = n° 10 avec la version finale (un retour au contenu de `e6e97c2` répond comme le n° 7). **Toute autre combinaison : arrêt.**

## Quatre déploiements

| N° | Version | Base | But | État attendu | Arrêt immédiat si |
|---|---|---|---|---|---|
| 7 | P11 seul (`e6e97c2`) | `principal` | Mettre P11 en service par la plus petite version déjà testée, avant toute bascule sur la seconde base | Même identifiant et même structure qu'avant, 24 tables, « Outils : version 8 » ; lignes inchangées hors sessions et passage programmé | Construction en échec ; secret manquant ; structure ou identifiant différent |
| 8 | V-ancienne | `recette-a4` | Créer les comptes anciens avec le code et la page de production | Avant toute saisie : base `recette-a4`, 24 tables, 19 lignes. Après : les fiches de la grille, vérifiées par export | Base annoncée autre que `recette-a4` ; message « SIGMA TEST est arrêté » ; une fiche différente de ce que la grille attend |
| 9 | Candidate sur `recette-a4` | `recette-a4` | Recette A5 : ce que la Direction voit pour des comptes déjà en place | Même structure ; les comptes de la grille « à configurer » ; aucun droit nouveau avant décision | Structure différente ; un droit nouveau visible avant décision ; un droit d'avant perdu |
| 10 | P11 seul (`e6e97c2`), ou la candidate sans le réglage si le propriétaire veut la garder en essai | `principal` | Retour à la base d'origine | Mêmes empreintes qu'après le n° 7, hors sessions ; `BASE_ESSAI` absent dans Cloudflare | Tout écart sur `principal` |

## Règles communes

1. **Avant chaque déploiement** : contrôle des trois agents sur la version exacte ; tests automatiques, contrôle de l'interface, contrôle des secrets, construction sans publication ; version créée à la suite de la tête distante de `sigma-test`, écart vérifié, envoi simple ; version de retour prête ; production contrôlée (version de `main`, date de la dernière construction, aucune Pull Request fusionnée) ; état de référence lu par le propriétaire et transmis.
2. **Après chaque déploiement** : production recontrôlée ; fin de la construction confirmée au propriétaire avant toute manipulation ; le propriétaire relit à l'écran dans Cloudflare les quatre secrets (type Secret), `MODE_TEST`, l'origine, et la présence ou l'absence de `BASE_ESSAI` selon l'étape — consigné au journal ; état lu depuis la page de sauvegarde, ouverte directement, avant tout autre écran.
3. **Aucun appel à l'IA non annoncé** : ne pas ouvrir l'accueil avant la lecture de l'état ; pas de question à l'assistant ; pas de bouton « Tester ». L'étape de la cloche et du briefing (n° 9) demande d'ouvrir l'accueil : un briefing sera préparé, donc un appel à l'IA sur la clé de test, à couvrir par l'accord du propriétaire.
4. **Créneau impératif — condition d'arrêt** : n° 8, 9 et 10 d'une traite, entre 9 h 00 et 3 h 00 UTC (10 h – 4 h, heure de Paris), en commençant assez tôt pour finir le n° 10 le jour même. Dans le créneau 3 h – 8 h 55 UTC, le traitement programmé préparerait un briefing par compte actif de `recette-a4` : sept appels à l'IA par matin sur la clé de test, et des écritures dans la base. Si le n° 10 ne peut pas être fait avant 3 h UTC : arrêt et retour immédiat sur `principal`.
7. **La base `recette-a4` existante est préservée** : aucun effacement, aucun écrasement des données de la recette du 6 décembre. Prouvé sur une base en mémoire (agent Maintenance) : le code ancien ouvre la base déjà migrée sans rien modifier ; ses seules écritures pendant le n° 8 sont dans `comptes` et `journal` (et `sessions`). Pendant le n° 8 : **ne toucher qu'à la gestion des comptes** — aucune facture, aucune tâche, aucune liste.
8. **Durée prévisionnelle** : 2 h 30 à 3 h 30 pour les quatre déploiements (n° 7 : 20 à 30 min ; n° 8 : 45 à 60 min ; n° 9 : 60 à 90 min ; n° 10 : 20 à 30 min). Les n° 8 à 10 seuls : environ 1 h 30 à 2 h de manipulations, plus les attentes de construction et les accords. Estimations, non mesurées.
5. **Ne pas utiliser** le bouton « Charger les données fictives d'essai » pendant les n° 8 et 9.
6. **Arrêt immédiat en cas d'anomalie** ; retour au contenu de P11 seul sur `principal`. La base `recette-a4` est conservée intégralement, quoi qu'il arrive.

## Grille de création des comptes fictifs (déploiement n° 8, page de production)

**Constat du 7 décembre (agent Qualité, confirmé dans l'historique)** : la page de gestion des comptes de la production n'a **aucune case de droits**. Elle n'envoie que l'adresse, le nom, le profil, l'état actif et les chantiers. Les seules fiches que la production a pu écrire par sa page sont `{}` et, pour un chef, `{"_chantiers":[…]}`. Aucun compte de production n'a pu recevoir le droit `finances` par la page.

À faire dans Réglages → Gérer les comptes, **dans cet ordre, une ligne à la fois**, en cochant « Fait ». Toutes les adresses sont fictives (`example.com`) : ces comptes ne peuvent pas se connecter.

| N° | Adresse à saisir | Nom à saisir | Profil | Geste | Fiche attendue dans l'export (colonne `droits`) | Droits avant migration (code ancien) | Droits après migration, avant toute décision | Fait |
|---|---|---|---|---|---|---|---|---|
| 0 | `conducteur.essai@example.com` | (déjà présent) | Conducteur de travaux | **Ne pas l'ouvrir, ne pas l'enregistrer** : seulement vérifier par export | `{}` | Ceux du profil conducteur en production | Les mêmes ; aucune permission nouvelle ; aucun chantier autorisé pour l'analytique ; « à configurer » | ☐ |
| 1 | `secretaire.essai@example.com` | SECRETAIRE ESSAI | Secrétaire de direction | Aucun | `{}` | Ceux du profil secrétaire en production | Les mêmes ; aucune permission nouvelle ; « à configurer » | ☐ |
| 2 | `chef.essai@example.com` | CHEF ESSAI | Chef de chantier | Cocher le premier chantier de la liste | `{"_chantiers":["…"]}` (un seul identifiant) | Ceux du profil chef, limité à ce chantier | Les mêmes ; jamais « à configurer » ; aucune permission nouvelle possible | ☐ |
| 3 | `conducteur.ancien@example.com` | CONDUCTEUR ANCIEN | Conducteur de travaux | Aucun | `{}` — **à créer seulement si la ligne 0 n'est plus `{}`** | Comme la ligne 0 | Comme la ligne 0 | ☐ |

Ces trois profils sont **fidèles à la production**. Les droits effectifs avant et après migration ont été comparés geste par geste par l'agent Qualité (19 gestes, 6 profils, 114 comparaisons entre la version ancienne et la version finale : 0 écart).

### Comptes « finances » — hors du chemin réel de la production (décision du propriétaire attendue)

Les « droits détenus avant » (un compte qui aurait `finances`) ne peuvent pas être créés par la page de production. Trois possibilités :

| | (a) S'en tenir aux tests | (b) Deux demandes directes par le propriétaire | (c) Outil de recette |
|---|---|---|---|
| Principe | Les écrans « droits détenus avant » ne sont pas rejoués dans SIGMA TEST ; ils sont prouvés par les tests automatiques et par le contrôle à l'écran de l'agent Qualité | Le propriétaire colle deux lignes dans la console du navigateur, au n° 8 : le vrai serveur ancien écrit `{"finances":true}` | Ajouter à la version ancienne un outil qui écrit ces deux fiches |
| Fidélité | Entière : la production n'a pas de tel compte par sa page | Bonne, pour un cas que la production ne contient pas | Moindre |
| Risque | Aucun | Une faute de frappe crée un compte qui ne se supprime pas ; rouvrir ensuite ces fiches avec la page ancienne effacerait `finances` | Version à modifier et à recontrôler |
| Travail | Aucun | Deux textes à coller, contrôle par export | Code, test, contrôle, nouvel accord |

Recommandation : (a), ou (b) si le propriétaire veut voir ces écrans de ses yeux. Dans le cas (b), deux lignes s'ajoutent à la grille (`secretaire.finances.essai@example.com` et `conducteur.finances.essai@example.com`, fiche attendue `{"finances":true}`), le texte exact à coller est fourni avec la demande d'accord du n° 8, et les étapes L7, L8, D4, D5, D6 ci-dessous s'appliquent. Dans le cas (a), ces étapes sont sautées.

### Vérification, avant de quitter le n° 8

1. Page de sauvegarde, ouverte directement : lire l'état, puis exporter la base ; transmettre les deux fichiers (ils ne vont jamais dans le dépôt).
2. **Contrôle par export** : colonne `droits` de la table `comptes`, ligne par ligne, contre la grille — profil, compte actif, fiche attendue, **et rien d'autre** (aucun `_revu`, aucune permission `an_…`, aucun `_tous_chantiers`).
3. **Contrôle par empreintes** : état avant et après le n° 8, comparés table par table. Attendu : `comptes` et `journal` changent (et `sessions`) ; les vingt-deux autres tables ont la même empreinte, y compris celles que le code ancien ne connaît pas (`adm_pieces`, `adm_historique`, `alertes`, `alertes_historique`) ; même structure, même identifiant de base.
4. Si une fiche ou une empreinte diffère : **arrêt**. On ne corrige pas en réenregistrant ; on consigne, et le propriétaire décide (compte de remplacement avec une autre adresse, ou report). Un compte créé ne se supprime pas.

Variante, si le propriétaire veut voir aussi ce que **le compte lui-même** voit (vérification réelle des accès autorisés et interdits depuis un compte non-Direction) : remplacer une ou deux adresses par des adresses Google qu'il contrôle. Elles ne sont écrites ni dans le dépôt ni dans le journal, et sont à ajouter au réglage `ADRESSES_AUTORISEES` de SIGMA TEST — une modification de secret, à décider à part. Sans cette variante, les accès autorisés et interdits de chaque profil sont prouvés par les tests automatiques sur les vraies routes et par la comparaison geste par geste ci-dessus ; à l'écran, la recette vérifie ce que la Direction voit et décide.

## Recette A5 — comptes déjà en place (déploiement n° 9, base `recette-a4`)

L'essai ne se joue qu'une fois par compte : dès que sa fiche est enregistrée, il n'est plus « ancien ». Ordre : tout lire, puis écrire, un compte à la fois.

### Lecture (rien n'est enregistré)

| Étape | Geste | Résultat attendu |
|---|---|---|
| L1 | Page de sauvegarde : lire l'état, le transmettre | Base `recette-a4`, même structure, outils version 8 ; mêmes lignes qu'à la fin du n° 8, hors sessions |
| L0 | Avant tout : `https://<adresse de SIGMA TEST>/urgence`, puis page de sauvegarde | Page d'urgence affichée + base `recette-a4` : c'est bien le n° 9 |
| L2 | Réglages → Gérer les comptes | Conducteurs et secrétaires : « permissions à configurer » en orange ; conducteurs : « aucun chantier autorisé, à choisir » ; le chef : aucune mention ; (cas b) les deux comptes « finances » : « droits détenus avant à maintenir ou retirer » |
| L3 | Cloche de la Direction | Une seule ligne : « N comptes actifs ont des permissions à configurer », N = nombre de conducteurs et secrétaires de la grille (2 sans la ligne 3 ; 4 dans le cas b) |
| L4 | Briefing de la Direction | Dernière phrase : « Rappel pour la direction : N comptes actifs restent à configurer (… conducteurs de travaux, … secrétaires de direction)… », sans nom ni adresse |
| L5 | Ouvrir la fiche de la secrétaire ancienne, **sans enregistrer** | Droits d'origine cochés comme en production, non barrés ; cadre orange « Nouvelles permissions » à part, tout décoché, pas d'« avis technique » |
| L6 | Ouvrir la fiche du conducteur ancien, sans enregistrer | Aucun chantier coché ; nouvelles permissions : consultation, avis, suivi, communication seulement ; **pas de case « finances »** |
| L7 | Ouvrir la fiche de la secrétaire « finances », sans enregistrer | « finances » coché ; cinq droits cochés et signalés « Détenu avant » |
| L8 | Ouvrir la fiche du conducteur « finances », sans enregistrer | Case « finances » présente, signalée en orange avec sa portée ; quatre droits signalés hors profil ; décocher « finances » les décoche et les grise |
| L9 | Ouvrir la fiche du chef, sans enregistrer | Comme en production ; aucune permission nouvelle proposée |

### Décisions (un compte à la fois ; relire la liste et l'historique après chacune)

| Étape | Geste | Résultat attendu |
|---|---|---|
| D1 | Secrétaire ancienne : enregistrer sans rien cocher | « Compte enregistré. » ; mention orange disparue ; la cloche perd un compte (elle dit « Un compte actif a des permissions à configurer » quand il n'en reste qu'un) ; rien d'autre ne change |
| D2 | Secrétaire ancienne : cocher « consulter les factures », enregistrer | L'historique écrit la permission par son nom |
| D3 | Conducteur ancien : cocher un chantier et « avis technique », enregistrer | La fiche indique un chantier ; la cloche perd un compte |
| D3 bis | Conducteur ancien (ou un compte encore à configurer) : décocher « Compte actif », enregistrer ; puis le recocher, enregistrer | Sur un compte **jamais décidé** : « Compte désactivé. Aucune décision… il reste à configurer », puis à la réactivation la mention orange revient. Sur un compte déjà décidé : enregistrement ordinaire |
| D4 | (cas b) Secrétaire « finances » : décocher « supprimer » seulement, enregistrer | Historique : une ligne « Droits détenus avant retirés · … · suppression de factures » ; les quatre autres maintenus |
| D5 | (cas b) Conducteur « finances » : tout laisser coché, enregistrer | Rien de retiré ; la fiche continue de signaler les quatre droits hors profil ; cloche vide |
| D6 | (cas b) Conducteur « finances » : décocher « finances », enregistrer | Historique : « Droits détenus avant retirés » avec le droit global et les droits hors profil ; à la réouverture de la fiche, **plus de case « finances »** |
| D7 | Même fiche dans deux onglets : enregistrer dans l'un, puis dans l'autre | Second enregistrement refusé ; message en tête de fiche, visible sans défiler ; fiche rechargée |
| D7 bis | Page d'urgence (`/urgence`) : l'ouvrir, se connecter, choisir le compte fictif du chef, taper le mot, désactiver | Compte désactivé, historique écrit, aucune permission modifiée ; il disparaît de la liste des comptes actifs de la page. **Dans SIGMA TEST seulement** : en production, cette page exige d'abord l'ajout de l'adresse du serveur dans la console Google, et ne peut être éprouvée qu'après la mise en production |
| D8 | Page de sauvegarde : lire l'état, exporter, transmettre | Seules les tables prévues ont bougé : comptes, journal, alertes et leur historique, notifications (`avis`), réglages, briefing du jour, consommation, sessions. Les alertes, leur historique et les réglages bougent **dès l'ouverture de l'écran de la Direction** (premier calcul des alertes) : c'est attendu |

Limite : les comptes fictifs ne se connectent pas. Ce qu'**eux** voient reste prouvé par les tests automatiques (comptes déjà en place, vraies routes) et par la comparaison production / candidate de l'agent Qualité.

## Conditions d'arrêt immédiat (toutes étapes)

Construction en échec ; un secret manquant ou d'un autre type ; base annoncée différente de celle de l'étape ; message « SIGMA TEST est arrêté » ; structure ou identifiant de base différent ; une empreinte qui change dans une table non prévue ; une fiche de la grille différente de l'attendu ; un droit nouveau visible avant décision ; un droit d'avant perdu ; « Compte enregistré » affiché sans que l'historique le confirme ; toute réponse de version inattendue (« Quelle version répond ? ») ; l'heure limite du créneau ; toute modification constatée de la production.

## Retour arrière pendant l'essai

- Depuis le n° 8 comme depuis le n° 9 : revenir au contenu de `e6e97c2` sur `principal` (c'est le déploiement n° 10). Durée : celle d'un envoi et d'une construction (quelques minutes, d'après les déploiements du 6 décembre). La base `recette-a4` n'est pas touchée par ce retour : elle garde les comptes créés et les décisions enregistrées ; `principal` n'est jamais ouverte par la version ancienne.
- **L'essai ne se rejoue pas** : une fiche enregistrée au n° 9 n'est plus « ancienne » et rien ne se supprime. Pour rejouer, il faut de nouvelles adresses fictives.
- Les comptes fictifs restent actifs dans `recette-a4` après la recette : toute remise en service de cette base dans le créneau du matin déclencherait leurs briefings (règle 4).
- Sans conséquence dans SIGMA TEST, dont les données sont fictives. À savoir : le code précédent ignore les décisions enregistrées ; voir le journal commun, « Retour arrière — risques et conditions », et la section « Droits et permissions » de la procédure de retour arrière (branche de développement).
