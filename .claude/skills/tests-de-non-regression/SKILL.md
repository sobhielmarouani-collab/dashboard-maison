---
name: tests-de-non-regression
description: "Lancer, lire et compléter les tests automatiques de SIGMA. À utiliser avant tout changement, après tout changement, et avant toute demande de validation."
---

# Tests de non-régression

Niveau d'autonomie : **1 pour lancer, 2 pour ajouter des tests dans une branche** (voir `docs/niveaux-autonomie.md`).

## Étapes

1. Dans `serveur/` : `npm ci` si `node_modules` est absent ou si `package-lock.json` a changé (il faut le réseau ; sans réseau et avec `node_modules` présent, passer directement à la suite). Puis `npm test` — tout doit réussir.
2. `npm run construire` — le serveur se construit, sans publication. La commande écrit dans `/tmp/sigma-construction`, hors du dépôt, et l'outil peut interroger le réseau pour connaître sa dernière version.
3. À la racine : `node outils/verifier-interface.mjs` et `node outils/verifier-secrets.mjs`.
4. Nouveau test : un fichier `serveur/tests/<sujet>.test.mjs`, autonome, fait de vérifications (`assert`) et non d'affichages, à l'horloge figée s'il dépend de la date (`import "./horloge.mjs";`), qui se termine par un code d'erreur en cas d'échec ; il est pris en compte automatiquement. Importer le code par `new URL("../src/", import.meta.url)` ; le module propre à Cloudflare est remplacé automatiquement.
5. Chaque défaut corrigé laisse un test qui l'aurait détecté. Un test nouveau doit avoir été vu en échec au moins une fois, sur une anomalie volontaire annulée ensuite.
6. GitHub relance le tout à chaque version (`.github/workflows/controles.yml`) ; résultat d'une version : `gh api repos/<compte>/<depot>/commits/<version>/check-runs`.

## Garde-fous

Données fictives uniquement. Ne jamais retirer ou affaiblir un test pour qu'il passe. Ces tests ne couvrent pas l'affichage réel ni les services externes : le dire dans le rapport.

## Résultat attendu

Un compte rendu court : ce qui a été fait, ce qui a été constaté, ce qui n'a pas pu être vérifié. État d'un contrôle : opérationnel, non configuré, contrôle non exécuté. Résultat d'un contrôle exécuté : conforme ou anomalie.
