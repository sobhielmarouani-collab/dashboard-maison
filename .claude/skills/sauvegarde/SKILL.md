---
name: sauvegarde
description: "Créer un point de retour avant une publication et dire l'état réel des sauvegardes de SIGMA. À utiliser avant chaque publication et à chaque question sur la protection des données."
---

# Sauvegarde

Niveau d'autonomie : **2 pour le point de retour du code ; 4 pour tout le reste** (voir `docs/niveaux-autonomie.md`).

## Étapes

1. Lire `docs/procedures/sauvegarde.md` (l'état réel y est écrit).
2. Point de retour du code : `git checkout main && git pull && git branch sauvegarde-avant-<sujet> && git push origin sauvegarde-avant-<sujet>`.
3. Noter la version en ligne et l'heure.
4. Données : tant que la sauvegarde indépendante n'existe pas, l'écrire clairement dans le rapport (« non configuré ») ; ne jamais laisser croire le contraire.

## Garde-fous

Aucune copie de données réelles dans le dépôt, par mail ou hors de Cloudflare. Aucune activation de service ni dépense sans accord.

## Résultat attendu

Un compte rendu court : ce qui a été fait, ce qui a été constaté, ce qui n'a pas pu être vérifié. Trois états seulement pour un contrôle : opérationnel, non configuré, contrôle non exécuté.
