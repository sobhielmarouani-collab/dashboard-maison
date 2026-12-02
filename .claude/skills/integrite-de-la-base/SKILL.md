---
name: integrite-de-la-base
description: "Vérifier que la base de SIGMA est cohérente et préparer toute évolution de sa structure. À utiliser avant et après une évolution qui touche aux tables, et lors des contrôles périodiques dans SIGMA TEST."
---

# Intégrité de la base

Niveau d'autonomie : **1 dans SIGMA TEST ; 4 pour toute écriture en production** (voir `docs/niveaux-autonomie.md`).

## Étapes

1. La structure est dans `serveur/src/coffre.js` ; la liste des tables dans `docs/architecture.md`.
2. Évolution de structure : ajouter seulement (table ou colonne), jamais supprimer ni renommer dans la même publication ; l'ancienne version du code doit continuer à fonctionner.
3. Contrôles à mener dans SIGMA TEST : nombre de lignes par table, factures sans fichier, fichiers sans facture, morceaux de PDF manquants, comptes sans profil, tâches sans destinataire, taille de la base.
4. Écrire le résultat : conforme, anomalies (avec leur nombre), ou « contrôle non exécuté ».

## Garde-fous

Aucun contrôle automatique n'existe encore sur la production : ne pas prétendre le contraire. Aucune correction de données sans accord.

## Résultat attendu

Un compte rendu court : ce qui a été fait, ce qui a été constaté, ce qui n'a pas pu être vérifié. Trois états seulement pour un contrôle : opérationnel, non configuré, contrôle non exécuté.
