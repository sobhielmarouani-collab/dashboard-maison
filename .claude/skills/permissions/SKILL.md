---
name: permissions
description: "Vérifier les droits des quatre profils de SIGMA et préparer toute évolution des droits. À utiliser pour toute évolution qui ajoute une fonction, une route ou une donnée, et pour toute question « qui voit quoi »."
---

# Permissions

Niveau d'autonomie : **1 pour vérifier, 3 pour préparer ; 4 pour modifier** (voir `docs/niveaux-autonomie.md`).

## Étapes

1. La source est `serveur/src/comptes.js` : profils, droits d'origine (réglage d'office par profil, exceptions par personne), `INTERDITS_CHEF`, chantiers affectés ; et les **permissions nouvelles** (`nouveau: true`), jamais accordées d'office.
2. Règles des permissions nouvelles, à ne jamais contourner :
   - elles ne valent que sur une fiche enregistrée par la Direction avec la page actuelle (marqueur `_revu`, numéro `FORMULAIRE`) ; toute demande d'écriture venue d'une page plus ancienne est refusée par le serveur ;
   - ce qui s'accorde dépend du profil (`ACCORDABLES`) ; le chef de chantier ne reçoit rien ;
   - droits détenus avant (`HERITES_FINANCES`, `_historiques`) : conservés jusqu'à décision explicite, jamais réactivés après retrait ; `finances` ne s'accorde plus à neuf à un conducteur ;
   - conducteur : tout ce qui touche aux chantiers est borné aux chantiers autorisés par la Direction (`chantiersPermis`, `_tous_chantiers`, `_chantiers_an`).
3. Pour chaque nouvelle fonction : quel droit, quels profils, contrôle côté serveur avant toute lecture, portée par chantier, et même restriction pour l'assistant. Importer ou affecter ne donne jamais la lecture de l'ensemble.
4. Chef de chantier : limité à ses chantiers ; jamais de salaires ni de données personnelles inutiles.
5. Faire ajouter le test correspondant par la responsabilité QUALITY ou MAINTENANCE (modèles : `serveur/tests/comptes-anciens.test.mjs` — tous profils, vraies routes, comptes déjà en place — puis `analytique-droits.test.mjs`, `chef-de-chantier.test.mjs`, `refus-par-profil.test.mjs`, `routes-droits.test.mjs`). Toute route réservée figure dans `routes-droits.test.mjs`.
6. Toute évolution des droits se vérifie d'abord sur des comptes **déjà en place** : aucun droit nouveau, aucun droit perdu sans décision.
7. Présenter le tableau « profil → ce qu'il voit, ce qu'il peut faire » au propriétaire.

## Garde-fous

Masquer un bouton n'est pas une protection. Aucun droit, compte ou profil modifié sans accord.

## Résultat attendu

Un compte rendu court : ce qui a été fait, ce qui a été constaté, ce qui n'a pas pu être vérifié. État d'un contrôle : opérationnel, non configuré, contrôle non exécuté. Résultat d'un contrôle exécuté : conforme ou anomalie.
