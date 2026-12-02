---
name: retour-arriere
description: "Revenir à la version précédente du code de SIGMA après une publication fautive. À utiliser quand un défaut apparaît après une mise en production."
---

# Retour arrière

Niveau d'autonomie : **3 pour préparer ; 4 pour exécuter** (voir `docs/niveaux-autonomie.md`).

## Étapes

1. Suivre `docs/procedures/retour-arriere.md`.
2. Si le traitement programmé est en cause : arrêt immédiat par l'interrupteur de la rubrique « Consommation et coûts SIGMA » (par la Direction).
3. Après accord : `git revert` de la version fautive sur `main`, sans réécrire l'historique.
4. Vérifier, puis inscrire l'incident au registre.

## Garde-fous

Le retour arrière ne répare pas les données. Jamais de `push --force` sur `main`.

## Résultat attendu

Un compte rendu court : ce qui a été fait, ce qui a été constaté, ce qui n'a pas pu être vérifié. Trois états seulement pour un contrôle : opérationnel, non configuré, contrôle non exécuté.
