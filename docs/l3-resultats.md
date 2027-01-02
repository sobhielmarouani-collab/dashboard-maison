# L3 — clé IA absente par défaut en recette

Décision 119. Branche locale `securisation-l3` issue de `abf3b873bd00d9bd8e521aaa651e2d1cebb718e9`. [Plan approuvé](https://github.com/sobhielmarouani-collab/dashboard-maison/blob/recette-sigma-test/docs/plan-securisation-sigma-test.md) et [exigences de remise](https://github.com/sobhielmarouani-collab/dashboard-maison/blob/recette-sigma-test/docs/l1-dossier-technique.md).

## 1. Code complet

Le ZIP de remise contient l’arbre Git complet du commit L3. Le rapport externe de remise indique son empreinte et celle du Worker testé.

## 2. Fichiers modifiés

| Fichier | Modification |
|---|---|
| `serveur/wrangler.test.jsonc` | Retrait de l’exigence de clé IA dans la seule configuration de recette. |
| `serveur/essai/dev.vars.exemple` | Modèle local dédié sans clé IA et avec des valeurs fictives. |
| `serveur/tests/essai-recette.test.mjs` | Vérification des trois secrets requis et de l’absence de valeur IA par défaut. |
| `serveur/tests/banc/l3.mjs` | Rejeu du Worker construit sans clé, connexion fictive signée et vérification des parcours. |
| `serveur/tests/banc/lancer-l1.mjs` | Ajout du banc L3 au rejeu existant. |
| `docs/l3-resultats.md` | Dossier de remise. |

## 3. Protections

Le fichier de recette exige uniquement `GOOGLE_CLIENT_ID`, `ADRESSES_AUTORISEES` et `CLE_ETAT_ESSAI`. La clé IA est absente des variables et du modèle dédié. La fermeture héritée de L1b reste active si le nom du secret IA figure dans l’environnement, quelle que soit sa valeur. Le point d’entrée et la configuration de production restent identiques à la base de L3.

## 4. Tests

Rejeu avec `npm ci` et `npm run test:l1` dans `serveur`. Wrangler `4.167.0`, Miniflare `5.20261123.0-beta`. Le banc charge le Worker construit à blanc et vérifie la configuration, la connexion signée avec des certificats fictifs, la session, l’état de la base et les actualités. La session utilise le Coffre SQLite local. L’exception Google est satisfaite par le transport simulé et aucun appel réel ne part. Le banc L1b couvre aussi le refus du service et du programme quand une clé factice est présente.

## 5. Risques résiduels

Modifier la liste des secrets requis ne retire aucun secret posé. Avant P1, le retrait de la liaison de la clé D de SIGMA TEST attend son autorisation distincte. La procédure de récupération de L1b s’applique si la clé demeure présente. La connexion Google réelle sous CSP reste à vérifier en recette autorisée.

## 6. Réunion avec L2

Les deux branches partent de L1b. Réconcilier la configuration de recette et les assertions de `essai-recette.test.mjs` si L2 les édite aussi, ainsi que l’ordre des bancs dans `lancer-l1.mjs`. L3 ne change ni `protection.js` ni `entree-essai.js`. Vérifier après une réunion autorisée que le programme reste arrêté, que les écritures restent bloquées selon L2, que la clé IA reste absente de la liste obligatoire et que sa présence continue de fermer le service. Rejouer les deux bancs et la non-régression.

## 7. Retour arrière

Pour la copie locale, reprendre le commit de départ `abf3b87` dans une autre copie ou laisser la branche L3 de côté. Aucun retour arrière en ligne ni restauration de données n’a lieu à ce stade. Une annulation future sur un environnement en ligne doit relever du point d’arrêt et de la procédure approuvés.

## 8. Limites

Le test de connexion vérifie le protocole et la signature avec une paire de clés fictives, sans charger le service Google dans un navigateur. Les parcours pouvant nécessiter une réponse de l’assistant restent en attente de L4. L’assistant sans clé renvoie l’erreur explicite existante avant tout appel Anthropic. Aucune séance IA réelle n’est ouverte.

## 9. Conformité

L3 retire l’exigence de clé IA, démarre sans cette clé et préserve le verrou L1b. Les protections sont vérifiées avec des données fictives. Aucun push, aucune fusion, aucun déploiement, aucune intervention sur SIGMA TEST, PROD ou les clés.
