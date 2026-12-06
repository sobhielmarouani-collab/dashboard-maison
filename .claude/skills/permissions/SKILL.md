---
name: permissions
description: "Vérifier les droits des quatre profils de SIGMA et préparer toute évolution des droits. À utiliser pour toute évolution qui ajoute une fonction, une route ou une donnée, et pour toute question « qui voit quoi »."
---

# Permissions

Niveau d'autonomie : **1 pour vérifier, 3 pour préparer ; 4 pour modifier** (voir `docs/niveaux-autonomie.md`).

## Étapes

1. La source est `serveur/src/comptes.js` : profils, droits par défaut, exceptions par personne, `INTERDITS_CHEF`, chantiers affectés.
2. Pour chaque nouvelle fonction : quel droit, quels profils, contrôle côté serveur, et même restriction pour l'assistant.
3. Chef de chantier : limité à ses chantiers ; jamais de salaires ni de données personnelles inutiles.
4. Faire ajouter le test correspondant par la responsabilité QUALITY ou MAINTENANCE (modèles : `serveur/tests/chef-de-chantier.test.mjs`, `refus-par-profil.test.mjs`, `routes-droits.test.mjs`). Toute route réservée figure dans `routes-droits.test.mjs`.
5. Présenter le tableau « profil → ce qu'il voit, ce qu'il peut faire » au propriétaire.

## Garde-fous

Masquer un bouton n'est pas une protection. Aucun droit, compte ou profil modifié sans accord.

## Résultat attendu

Un compte rendu court : ce qui a été fait, ce qui a été constaté, ce qui n'a pas pu être vérifié. État d'un contrôle : opérationnel, non configuré, contrôle non exécuté. Résultat d'un contrôle exécuté : conforme ou anomalie.
