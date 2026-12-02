---
name: gestion-des-incidents
description: "Traiter un incident sur SIGMA du constat à l'inscription au registre. À utiliser dès qu'un défaut touche les utilisateurs, les données, la sécurité ou les coûts."
---

# Gestion des incidents

Niveau d'autonomie : **1 à 3 ; 4 pour toute action sur la production** (voir `docs/niveaux-autonomie.md`).

## Étapes

1. Constater et dater ; estimer la gravité (1 information, 2 gêne, 3 service dégradé, 4 données ou sécurité).
2. Contenir sans aggraver : arrêt du traitement programmé si besoin (par la Direction).
3. Prévenir le propriétaire tout de suite pour une gravité 3 ou 4 : ce qui se passe, ce qui est touché, ce qui est proposé.
4. Diagnostiquer (`diagnostic`), puis corriger par la voie normale : retour arrière, correction publiée, ou restauration — chacune avec son accord.
5. Inscrire la ligne dans `docs/incidents.md` et ajouter le test ou le contrôle qui empêche la récidive.

## Garde-fous

SIGMA ne remplace jamais les procédures d'urgence du chantier ni les décisions des responsables. Aucune donnée personnelle dans le registre.

## Résultat attendu

Un compte rendu court : ce qui a été fait, ce qui a été constaté, ce qui n'a pas pu être vérifié. Trois états seulement pour un contrôle : opérationnel, non configuré, contrôle non exécuté.
