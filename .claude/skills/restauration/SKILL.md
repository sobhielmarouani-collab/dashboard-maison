---
name: restauration
description: "Préparer et essayer une restauration des données de SIGMA, dans SIGMA TEST uniquement. À utiliser pour les essais de restauration et pour préparer le dossier présenté au propriétaire en cas de perte de données."
---

# Restauration

Niveau d'autonomie : **3 ; 4 pour toute restauration réelle** (voir `docs/niveaux-autonomie.md`).

## Étapes

1. Lire `docs/procedures/restauration.md`.
2. Vérifier d'abord qu'il ne s'agit pas d'un défaut de code : y a-t-il eu une publication juste avant ? Alors : `retour-arriere`.
3. Chercher une correction ciblée, toujours préférable : les tables `journal` et `avis` gardent une trace de certaines actions (tâches données, suppressions journalisées). Une ressaisie reste une écriture de données, soumise à accord.
4. Préparer le dossier, à rendre dans le rapport : cause, heure exacte, point de restauration, **tout ce qui sera perdu** (la base est unique : on ne restaure pas une table seule, les vingt tables reviennent en arrière, sessions comprises), durée, moyen d'annuler.
5. Essai : uniquement dans SIGMA TEST, sur données fictives, quand le propriétaire le demande ; comptages avant et après (`docs/procedures/controles-integrite.md`), durée mesurée, résultat écrit dans la procédure.

## Garde-fous

Jamais sur la production sans procédure complète présentée et accord écrit. Jamais d'essai avec des données réelles. Aujourd'hui aucun mécanisme de restauration n'existe dans le code et SIGMA TEST n'est pas créé : l'essai est « non configuré ».

## Résultat attendu

Un compte rendu court : ce qui a été fait, ce qui a été constaté, ce qui n'a pas pu être vérifié. État d'un contrôle : opérationnel, non configuré, contrôle non exécuté. Résultat d'un contrôle exécuté : conforme ou anomalie.
