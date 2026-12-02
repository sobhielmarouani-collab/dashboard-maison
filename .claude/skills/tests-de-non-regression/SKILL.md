---
name: tests-de-non-regression
description: "Lancer, lire et compléter les tests automatiques de SIGMA. À utiliser avant tout changement, après tout changement, et avant toute demande de validation."
---

# Tests de non-régression

Niveau d'autonomie : **1 pour lancer, 2 pour ajouter des tests dans une branche** (voir `docs/niveaux-autonomie.md`).

## Étapes

1. `cd serveur && npm ci && npm test` — tout doit réussir.
2. `npm run construire` — le serveur se construit, sans publication.
3. À la racine : `node outils/verifier-interface.mjs` et `node outils/verifier-secrets.mjs`.
4. Nouveau test : un fichier `serveur/tests/<sujet>.test.mjs`, autonome, qui se termine par un code d'erreur en cas d'échec ; il est pris en compte automatiquement.
5. Chaque défaut corrigé laisse un test qui l'aurait détecté.
6. GitHub relance le tout à chaque version (`.github/workflows/controles.yml`).

## Garde-fous

Données fictives uniquement. Ne jamais retirer ou affaiblir un test pour qu'il passe. Ces tests ne couvrent pas l'affichage réel ni les services externes : le dire dans le rapport.

## Résultat attendu

Un compte rendu court : ce qui a été fait, ce qui a été constaté, ce qui n'a pas pu être vérifié. Trois états seulement pour un contrôle : opérationnel, non configuré, contrôle non exécuté.
