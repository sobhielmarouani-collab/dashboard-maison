# Révocation de l'ancienne clé d'IA de SIGMA TEST (L0, étape 6)

Procédure préparée le 10 décembre 2026, puis revue par les agents Développeur, Sécurité et Contrôleur. **Soumise à l'autorisation explicite du propriétaire. Rien n'est fait.**

Règles absolues :
- aucune valeur de clé n'est copiée, ni dans la console, ni dans la conversation, ni sur une capture ;
- les 4 derniers caractères restent hors du dépôt ;
- un seul changement à la fois : aucun autre geste dans la même fenêtre.

## Contexte

- L'espace « Default » de l'organisation Anthropic contient deux clés : **sigma-test** et **dashboard-maison**.
- D'après les noms, les dates de création et l'historique de consommation, **sigma-test** sert à SIGMA TEST et **dashboard-maison** à la production. Concordance contrôlée le 10 décembre ; affectation **fortement probable, non démontrée formellement**, car Cloudflare ne montre ni la valeur des secrets ni leur date de modification.
- Le Worker `sigma-test` porte 4 secrets ; la production, 6.
- La console Anthropic propose deux gestes : **désactiver** une clé (réversible, réactivation dans la console) et la **supprimer ou l'archiver** (définitif).

## Principe

Faire en deux temps, pour que l'identification soit prouvée avant tout geste définitif :

1. **Désactivation réversible** de la seule clé sigma-test, suivie d'une observation.
2. **Suppression définitive**, plus tard, sur un accord distinct. Le secret de Cloudflare est retiré au point P1.

Si l'identification était fausse, la production perdrait l'accès à l'IA (assistant, lecture des factures). La désactivation se défait alors en un clic.

## Vérifications préalables (lecture seule)

| N° | Vérification | Attendu |
|---|---|---|
| V1 | Contrôle indépendant de l'identification | Favorable (fait le 10 décembre, avec réserves) |
| V2 | Console Anthropic, liste des clés de « Default » | Deux clés, toutes deux actives ; noms et 4 derniers caractères notés, hors dépôt |
| V3 | Dernière utilisation de chaque clé | Relevée avant le geste, pour comparer ensuite |
| V4 | Production, onglet Deployments | Version réf. PROD-1 à 100 %, inchangée |
| V5 | Production, page Consommation | Briefings automatiques toujours en pause |
| V6 | Horaire | Après 10 h, hors du créneau du programme du matin |
| V7 | Consommation des 7 et 9 décembre sur la clé sigma-test | Expliquée, de façon probable et concordante avec la base : programme du matin de SIGMA TEST sur `principal`, pour la Direction seule, données fictives et d'exemple. Inscrit au dossier de l'incident 20 |
| V8 | Concordance des unités | Unités par jour de chaque clé (console) rapprochées des lignes `conso` connues ; repères : « Tester » le 8 décembre vers 20 h 55 UTC, programme du 9 décembre vers 5 h UTC |
| V9 | Coupure des Preview URLs | Faite et contrôlée sur les deux Workers (10 décembre) |
| V10 | Plafond de l'organisation | 500 $ ; aucune erreur de refus en production autour du 10 décembre, 15 h 30 |
| V11 | Journaux de `sigma-test` | Exportés par le propriétaire (conservés 7 jours seulement) avant le geste |

## Gestes

| Étape | Geste | Contrôle juste après |
|---|---|---|
| A | Console Anthropic → *API keys* → clé **sigma-test** → menu → **Disable** (désactiver). Dans la fenêtre de confirmation, vérifier le nom et les 4 derniers caractères, puis confirmer. Faire une capture avant et après. **Jamais Delete ni Archive à cette étape** | Clé sigma-test « Inactive » ; clé dashboard-maison toujours « Active », sans aucun changement |
| B | Aucun geste dans Cloudflare : le secret reste sur `sigma-test` jusqu'au point P1 | Liste des secrets inchangée (4 et 6) |
| C | Production : ouvrir l'adresse principale (`/controle-l0`) dans le profil habituel, puis l'application (connexion Google) | Réponse « Introuvable », serveur en service ; application ouverte. Cela prouve la disponibilité, pas l'accès à l'IA |

## Observation (24 à 48 heures)

- **Production** :
  - au moins un **usage normal** de l'assistant ou de la lecture de factures doit avoir lieu et réussir. Ce peut être l'usage ordinaire du propriétaire dans l'heure qui suit, s'il le souhaite ; aucun appel n'est fait exprès pour le test ;
  - la date de dernière utilisation de la clé dashboard-maison doit être postérieure au geste ;
  - aucune erreur d'IA à l'écran, dans la page Consommation ni dans les journaux.
  - Briefings en pause : l'absence d'appel ne prouve rien. Sans usage en 48 h, on prolonge l'observation et on ne conclut rien.
- **SIGMA TEST** :
  - une clé désactivée ne consomme rien, donc « 0 consommation » ne prouve rien ;
  - le signe d'une tentative, c'est une **erreur d'authentification** dans les journaux de `sigma-test`. À signaler si elle apparaît.
- **Preuve d'identification** : un usage réussi de la production pendant que la clé sigma-test est désactivée.

## Arrêt et retour arrière (corrigé selon la réserve R5 du contrôle indépendant)

**Déclencheurs** : une erreur d'IA en production (assistant, lecture de factures), ou une clé dashboard-maison trouvée inactive.

**D'abord, établir quelle clé a été désactivée** : relire dans la console le statut des deux clés.

| Situation constatée | Cause | Action |
|---|---|---|
| sigma-test inactive, dashboard-maison active, et la production en erreur | La bonne clé a été désactivée, mais la production en dépend : l'identification était fausse | Réactiver sigma-test ; reprendre entièrement l'identification ; ouvrir un incident |
| dashboard-maison inactive (sigma-test active ou non) | La clé de la production a été désactivée par erreur | **Réactiver la clé effectivement désactivée, dashboard-maison** ; ne pas toucher à sigma-test ; ouvrir un incident |
| Les deux clés actives, et la production en erreur | Autre cause, sans lien avec la clé | Ne rien réactiver ni désactiver ; analyser (journaux de la production, plafond, fournisseur) |
| Doute sur la clé visée au moment du geste | — | Ne rien faire ; reprendre l'identification |
| Erreur d'authentification dans les journaux de `sigma-test` | Un chemin de SIGMA TEST appelle encore l'IA | Pas de retour arrière : signaler et rechercher l'appelant |
| Aucun usage normal de la production en 48 h | — | Prolonger l'observation ; aucune conclusion |

**Contrôles après une réactivation**
1. La clé réactivée est de nouveau « Active » dans la console ; en particulier, sigma-test revient à l'état actif quand c'est elle qui a été réactivée.
2. dashboard-maison est toujours, ou de nouveau, « Active ».
3. La fonction de production touchée est rétablie, constaté par un usage normal réussi et l'absence d'erreur dans la page Consommation et les journaux.
4. Au journal de recette : l'heure du constat, l'heure de la réactivation, la clé réactivée (par son nom), la cause retenue et le résultat des contrôles 1 à 3.

## Suppression définitive (accord distinct)

- Conditions :
  - observation conforme, avec au moins un usage réussi de la production ;
  - secret retiré de `sigma-test` au point P1 (3 secrets) ;
  - consommation par jour de la clé (du 3 au 9 décembre) relevée et gardée par le propriétaire ;
  - contrôle indépendant, puis accord écrit.
- Préférer l'**archivage** si la console garde ainsi l'historique (à vérifier à l'écran).
- Geste irréversible. Le seul recours ensuite serait une nouvelle clé.
- Preuves :
  - au dépôt : « clé de test désactivée le …, supprimée le … », sans fragment ;
  - chez le propriétaire : nom, dates, 4 derniers caractères, captures, exports.

## Conséquences

- **Production** : aucune, si l'identification est juste.
- **SIGMA TEST** : tout appel à l'IA échoue, une seule fois, sans boucle ni ligne de consommation. C'est l'effet recherché.
  - Une question à l'assistant écrit encore une ligne `demandes` et affiche une erreur.
  - Un briefing demandé est rédigé par règles.
  - **Ne pas relancer le programme du matin de SIGMA TEST** tant que le secret reste en place : il écrirait de nouveau chaque matin dans `principal`.
- **Secret encore présent dans Cloudflare** : il devient inerte. Avec la règle prévue en L1b (arrêt si une clé est présente hors séance), il devra être retiré au point P1, avant l'envoi de E′.
- **Plus tard** : les séances d'appel réel utiliseront une clé de l'espace « SIGMA TEST », créée le jour de la séance (PR).
