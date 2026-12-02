---
name: diagnostic
description: "Trouver la cause d'un défaut de SIGMA avant toute correction. À utiliser dès qu'un comportement anormal est signalé (écran, serveur, briefing, droit, coût)."
---

# Diagnostic

Niveau d'autonomie : **1** (voir `docs/niveaux-autonomie.md`).

## Étapes

1. Écrire le symptôme : quoi, quel profil, quel appareil, depuis quand, à chaque fois ou non.
2. Situer : interface (`index.html`, `analytique.html`), serveur (`serveur/src/`), service externe, ou donnée.
3. Regarder ce qui a changé : `git log --oneline -15` et les contrôles de la dernière publication.
4. Reproduire hors production : test existant, nouveau test, ou SIGMA TEST.
5. Lancer `npm test` dans `serveur/`, puis `node outils/verifier-interface.mjs`.
6. Conclure par une cause prouvée, ou écrire « cause non établie » avec ce qui manque (souvent une capture d'écran ou un journal que seul le propriétaire peut fournir).

## Garde-fous

Ne rien corriger pendant le diagnostic. Ne pas présenter une hypothèse comme un fait. Aucun accès à la production.

## Résultat attendu

Un compte rendu court : ce qui a été fait, ce qui a été constaté, ce qui n'a pas pu être vérifié. Trois états seulement pour un contrôle : opérationnel, non configuré, contrôle non exécuté.
