---
name: diagnostic
description: "Trouver la cause d'un défaut de SIGMA avant toute correction. À utiliser dès qu'un comportement anormal est signalé (écran, serveur, briefing, droit, coût)."
---

# Diagnostic

Niveau d'autonomie : **1 ; 2 pour ajouter un test dans une branche de travail** (voir `docs/niveaux-autonomie.md`).

## Étapes

1. Écrire le symptôme : quoi, quel profil, quel appareil, depuis quand, à chaque fois ou non.
2. Situer : interface (`index.html`, `analytique.html`), serveur (`serveur/src/`), service externe, ou donnée.
3. Regarder ce qui a changé : `git log --oneline -15` ; contrôles de la dernière publication : `gh api repos/<compte>/<depot>/commits/<version>/check-runs` (sans accès à GitHub : « contrôle non exécuté »).
4. Reproduire hors production : test existant, nouveau test dans une branche de travail (permis, niveau 2), ou SIGMA TEST.
5. Lancer les contrôles du skill `tests-de-non-regression`.
6. Conclure par l'une de ces trois formules : **cause prouvée** ; **défaut non confirmé** (le code fait ce qui est attendu, preuve à l'appui) ; **cause non établie**, avec ce qui manque.

Pièces que seul le propriétaire peut fournir : capture de l'écran en cause ; pour un briefing manqué, la rubrique « Consommation et coûts SIGMA » (journal du traitement programmé, bilan), les réglages de briefing de la personne et l'éventuel avis d'échec reçu par la Direction.

## Garde-fous

Ne corriger aucun code de l'application pendant le diagnostic. Ne pas présenter une hypothèse comme un fait. Aucun accès à la production.

## Résultat attendu

Un compte rendu court : ce qui a été fait, ce qui a été constaté, ce qui n'a pas pu être vérifié. État d'un contrôle : opérationnel, non configuré, contrôle non exécuté. Résultat d'un contrôle exécuté : conforme ou anomalie.
