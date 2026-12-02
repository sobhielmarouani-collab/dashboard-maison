---
name: controle-des-couts
description: "Estimer et suivre la consommation et les coûts de SIGMA, et vérifier les limites de l'offre gratuite. À utiliser avant toute évolution qui ajoute des appels à l'IA, de la voix ou des traitements programmés, et pour les bilans."
---

# Contrôle des coûts

Niveau d'autonomie : **1** (voir `docs/niveaux-autonomie.md`).

## Étapes

1. Les tarifs utilisés pour les estimations sont dans `serveur/src/conso.js` ; les vérifier sur les pages officielles avant un bilan.
2. Les chiffres réels viennent de la rubrique « Consommation et coûts SIGMA » et du tableau de bord Cloudflare, fournis par le propriétaire.
3. Avant une évolution : nombre d'appels ajoutés par jour, coût estimé par mois, limites touchées (calcul par requête, sous-requêtes, déclencheurs programmés, requêtes par jour, taille de la base).
4. Séparer toujours : mesuré, estimé, inconnu.

## Garde-fous

Aucune offre payante, aucune dépense, aucun changement de seuil sans accord. Ne jamais demander de moyen de paiement.

## Résultat attendu

Un compte rendu court : ce qui a été fait, ce qui a été constaté, ce qui n'a pas pu être vérifié. Trois états seulement pour un contrôle : opérationnel, non configuré, contrôle non exécuté.
