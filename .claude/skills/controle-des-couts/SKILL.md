---
name: controle-des-couts
description: "Estimer et suivre la consommation et les coûts de SIGMA, et vérifier les limites de l'offre gratuite. À utiliser avant toute évolution qui ajoute des appels à l'IA, de la voix ou des traitements programmés, et pour les bilans."
---

# Contrôle des coûts

Niveau d'autonomie : **1** (voir `docs/niveaux-autonomie.md`).

## Étapes

1. Les tarifs utilisés pour les estimations sont dans `serveur/src/conso.js`, **en dollars** ; les vérifier sur les pages officielles de tarifs avant un bilan (sans réseau : « contrôle non exécuté »). Un seul tarif d'IA y est écrit : vérifier qu'il correspond au modèle réellement réglé (`MODELE`, `MODELE_BRIEFING`, `MODELE_ANALYTIQUE`).
2. Les chiffres réels viennent de la rubrique « Consommation et coûts SIGMA » et du tableau de bord Cloudflare, fournis par le propriétaire.
3. Avant une évolution : appels ajoutés par jour (compter les reprises), coût estimé par mois (hypothèses écrites : unités par appel, jours par mois), voix, et limites touchées — leurs valeurs sont dans `docs/architecture.md` ; vérifier en particulier la plage horaire du déclencheur programmé et le nombre d'appels sortants par passage.
4. Séparer toujours : mesuré, estimé, inconnu.
5. Pour un bilan des briefings, demander la capture du bloc bilan : prévus, réussis, déjà prêts, erreurs, interrompus, reprises, oubliés, doublons. Taux de réussite = réussis ÷ prévus, définition à faire confirmer par le propriétaire.

## Garde-fous

Aucune offre payante, aucune dépense, aucun changement de seuil sans accord. Le seuil d'alerte ne compte que l'IA et la voix, pas un abonnement. Ne jamais demander de moyen de paiement.

## Résultat attendu

Un compte rendu court : ce qui a été fait, ce qui a été constaté, ce qui n'a pas pu être vérifié. État d'un contrôle : opérationnel, non configuré, contrôle non exécuté. Résultat d'un contrôle exécuté : conforme ou anomalie.
