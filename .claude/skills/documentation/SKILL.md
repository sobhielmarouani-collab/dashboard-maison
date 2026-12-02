---
name: documentation
description: "Tenir à jour la mémoire technique de SIGMA. À utiliser à la fin de chaque évolution et dès qu'une décision technique est prise."
---

# Documentation

Niveau d'autonomie : **2 dans une branche de travail** (voir `docs/niveaux-autonomie.md`).

## Étapes

1. `docs/etat-du-projet.md` : ce qui est en ligne, en attente, à venir.
2. `docs/decisions.md` : une ligne par décision, avec sa raison ; on ajoute, on ne réécrit pas.
3. `docs/architecture.md` : toute table, route, service ou limite qui change.
4. `docs/dependances-et-versions.md` : toute version qui change.
5. `CLAUDE.md` : seulement si une règle ou le point d'entrée change.
6. Écrire ce qui est vrai aujourd'hui, daté ; marquer clairement ce qui n'est pas vérifié.

## Garde-fous

Dépôt public : aucun secret, aucun chiffre réel, aucun nom, aucune adresse. Phrases courtes, sans jargon.

## Résultat attendu

Un compte rendu court : ce qui a été fait, ce qui a été constaté, ce qui n'a pas pu être vérifié. Trois états seulement pour un contrôle : opérationnel, non configuré, contrôle non exécuté.
