---
name: documentation
description: "Tenir à jour la mémoire technique de SIGMA. À utiliser à la fin de chaque évolution et dès qu'une décision technique est prise."
---

# Documentation

Niveau d'autonomie : **2 dans une branche de travail** (voir `docs/niveaux-autonomie.md`).

## Étapes

1. `docs/etat-du-projet.md` : ce qui est en ligne, en attente, à venir.
2. `docs/decisions.md` : une ligne par décision, avec sa raison ; on ajoute, on ne réécrit pas.
3. `docs/architecture.md` : toute table, route, droit, service ou limite qui change.
4. `docs/dependances-et-versions.md` : toute version qui change.
5. `CLAUDE.md` : seulement si une règle ou le point d'entrée change.
6. Vérifier la cohérence avec le code avant de livrer :
   ```
   grep -o "CREATE TABLE IF NOT EXISTS [a-z_]*" serveur/src/coffre.js     # tables
   grep -o 'chemin === "[^"]*"' serveur/src/index.js | sort -u             # routes
   grep -oh "env\.[A-Z_]\{4,\}" serveur/src/*.js | sort -u               # réglages et secrets (noms)
   git ls-remote origin                                                    # branches
   ```
7. Écrire ce qui est vrai aujourd'hui, daté ; marquer clairement ce qui n'est pas vérifié. Un signalement infirmé ne va pas au registre des incidents ; le test ajouté suffit.

## Garde-fous

Dépôt public : aucun secret, aucun chiffre réel, aucun nom, aucune adresse. Phrases courtes, sans jargon.

## Résultat attendu

Un compte rendu court : ce qui a été fait, ce qui a été constaté, ce qui n'a pas pu être vérifié. État d'un contrôle : opérationnel, non configuré, contrôle non exécuté. Résultat d'un contrôle exécuté : conforme ou anomalie.
