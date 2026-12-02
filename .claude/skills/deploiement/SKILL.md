---
name: deploiement
description: "Publier une évolution de SIGMA dans SIGMA TEST puis en production selon la procédure en dix étapes. À utiliser uniquement quand une évolution est prête et que le propriétaire demande de la publier."
---

# Déploiement

Niveau d'autonomie : **3 pour préparer ; 4 pour publier** (voir `docs/niveaux-autonomie.md`).

## Étapes

1. Suivre `docs/procedures/publication.md`, étape par étape, avec une preuve pour chacune.
2. Rappel : toute version arrivant sur `main` publie immédiatement l'interface et le serveur.
3. Avant de publier : contrôle GitHub au vert sur la version exacte, avis écrit de la responsabilité SECURITY (skill `securite`), point de retour créé et poussé, et accord écrit du propriétaire nommant la branche et le numéro de version.
4. Publier par la Pull Request, jamais par une version poussée directement sur `main`.
5. Après : vérifier les contrôles de publication de la version, puis l'application elle-même.
6. Mettre à jour `docs/etat-du-projet.md`.

## Garde-fous

Un accord ancien ou général ne vaut pas accord. Pendant une période d'observation, toute publication relance le serveur : c'est au propriétaire de dire si elle peut avoir lieu.

## Résultat attendu

Un compte rendu court : ce qui a été fait, ce qui a été constaté, ce qui n'a pas pu être vérifié. État d'un contrôle : opérationnel, non configuré, contrôle non exécuté. Résultat d'un contrôle exécuté : conforme ou anomalie.
