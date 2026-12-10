# Révocation de l'ancienne clé d'IA de SIGMA TEST (L0, étape 6)

Procédure préparée le 10 décembre 2026. **Soumise à l'autorisation explicite du propriétaire. Rien n'est fait.**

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
| V7 | Rapprochement de la consommation du 7 décembre sur la clé sigma-test avec l'incident 20 | Fait ou explicitement reporté. Il ne bloque pas le geste, mais doit figurer au dossier |

## Gestes

| Étape | Geste | Contrôle juste après |
|---|---|---|
| A | Console Anthropic → *API keys* → clé **sigma-test** → menu → **Disable** (désactiver), puis confirmer. **Jamais Delete ni Archive à cette étape** | Clé sigma-test « Inactive » ; clé dashboard-maison toujours « Active », sans aucun changement |
| B | Aucun geste dans Cloudflare : le secret reste sur `sigma-test` jusqu'au point P1 | Liste des secrets inchangée (4 et 6) |
| C | Production : ouvrir l'adresse principale (`/controle-l0`) dans le profil habituel | Réponse « Introuvable », serveur en service |

## Observation (24 à 48 heures)

- **Production** :
  - la date de dernière utilisation de la clé dashboard-maison continue d'avancer lors des usages normaux de l'assistant ;
  - aucune erreur d'IA dans la page Consommation ni dans les journaux.
  - Aucun appel n'est fait exprès pour le test.
- **SIGMA TEST** : aucune consommation sur la clé sigma-test.
- **Preuve d'identification** : la production fonctionne alors que la clé sigma-test est désactivée.

## Arrêt et retour arrière

| Constat | Action |
|---|---|
| Erreur d'IA en production, ou clé dashboard-maison inactive | **Réactiver aussitôt la clé sigma-test** dans la console ; prévenir ; ouvrir un incident |
| Doute sur la clé visée au moment du geste | Ne rien faire ; reprendre l'identification |
| Nouvelle consommation sur la clé sigma-test après la désactivation | Signaler : une autre clé ou un autre chemin serait en cause |

## Suppression définitive (accord distinct)

- Après l'observation et le retrait du secret au point P1, archiver ou supprimer la clé sigma-test dans la console.
- Geste irréversible ; contrôle indépendant puis accord écrit.

## Conséquences

- **Production** : aucune, si l'identification est juste.
- **SIGMA TEST** : tout appel à l'IA échoue. C'est l'effet recherché ; les briefings y sont déjà arrêtés.
- **Secret encore présent dans Cloudflare** : il devient inerte. Avec la règle prévue en L1b (arrêt si une clé est présente hors séance), il devra être retiré au point P1, avant l'envoi de E′.
- **Plus tard** : les séances d'appel réel utiliseront une clé de l'espace « SIGMA TEST », créée le jour de la séance (PR).
