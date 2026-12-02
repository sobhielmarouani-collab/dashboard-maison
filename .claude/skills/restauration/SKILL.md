---
name: restauration
description: "Préparer et essayer une restauration des données de SIGMA, dans SIGMA TEST uniquement. À utiliser pour les essais de restauration et pour préparer le dossier présenté au propriétaire en cas de perte de données."
---

# Restauration

Niveau d'autonomie : **3 ; 4 pour toute restauration réelle** (voir `docs/niveaux-autonomie.md`).

## Étapes

1. Lire `docs/procedures/restauration.md`.
2. Vérifier d'abord qu'il ne s'agit pas d'un défaut de code (alors : `retour-arriere`) et qu'une correction ciblée n'est pas possible.
3. Préparer le dossier : cause, point de restauration, ce qui sera perdu, durée, moyen d'annuler.
4. Essai : uniquement dans SIGMA TEST, comptages avant et après, durée mesurée, résultat écrit dans la procédure.

## Garde-fous

Jamais sur la production sans procédure complète présentée et accord écrit. Jamais d'essai avec des données réelles.

## Résultat attendu

Un compte rendu court : ce qui a été fait, ce qui a été constaté, ce qui n'a pas pu être vérifié. Trois états seulement pour un contrôle : opérationnel, non configuré, contrôle non exécuté.
