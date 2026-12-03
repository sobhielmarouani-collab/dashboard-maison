---
name: sauvegarde
description: "Créer un point de retour avant une publication et dire l'état réel des sauvegardes de SIGMA. À utiliser avant chaque publication et à chaque question sur la protection des données."
---

# Sauvegarde

Niveau d'autonomie : **2 pour le point de retour du code ; 4 pour tout le reste** (voir `docs/niveaux-autonomie.md`).

## Étapes

1. Lire `docs/procedures/sauvegarde.md` (l'état réel y est écrit).
2. Point de retour du code, sans changer de branche :
   ```
   git fetch origin
   git branch sauvegarde-avant-<sujet> origin/main      # si le nom existe déjà : ajouter la date, -AAAAMMJJ
   git push origin sauvegarde-avant-<sujet>
   git ls-remote origin sauvegarde-avant-<sujet>        # preuve : la branche existe sur GitHub
   ```
3. Noter dans la Pull Request de la publication : la version en ligne (`git rev-parse --short origin/main`) et l'heure. Sans accès à GitHub, le point de retour n'existe que localement : le dire, ce n'est pas un point de retour valable.
4. Données : tant que la sauvegarde indépendante n'existe pas, l'écrire clairement dans le rapport (« non configuré ») ; ne jamais laisser croire le contraire.

## Garde-fous

Un point de retour protège le code, pas les données : ne jamais l'appeler « sauvegarde des données ». Aucune copie de données réelles dans le dépôt, par mail ou hors de Cloudflare. Aucune activation de service ni dépense sans accord.

## Résultat attendu

Un compte rendu court : ce qui a été fait, ce qui a été constaté, ce qui n'a pas pu être vérifié. État d'un contrôle : opérationnel, non configuré, contrôle non exécuté. Résultat d'un contrôle exécuté : conforme ou anomalie.
