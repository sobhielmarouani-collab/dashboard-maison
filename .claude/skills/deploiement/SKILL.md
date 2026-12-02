---
name: deploiement
description: "Publier une évolution de SIGMA dans SIGMA TEST puis en production selon la procédure en dix étapes. À utiliser uniquement quand une évolution est prête et que le propriétaire demande de la publier."
---

# Déploiement

Niveau d'autonomie : **3 pour préparer ; 4 pour publier** (voir `docs/niveaux-autonomie.md`).

## Étapes

1. Suivre `docs/procedures/publication.md`, étape par étape, avec une preuve pour chacune.
2. Rappel : pousser sur `main` publie immédiatement l'interface et le serveur.
3. Avant de publier : tests au vert, avis de sécurité, point de retour créé, « oui » écrit pour cette publication.
4. Après : vérifier les contrôles de publication de la version, puis l'application elle-même.
5. Mettre à jour `docs/etat-du-projet.md`.

## Garde-fous

Un accord ancien ou général ne vaut pas accord. Pas de publication pendant une période d'observation qu'elle perturberait.

## Résultat attendu

Un compte rendu court : ce qui a été fait, ce qui a été constaté, ce qui n'a pas pu être vérifié. Trois états seulement pour un contrôle : opérationnel, non configuré, contrôle non exécuté.
