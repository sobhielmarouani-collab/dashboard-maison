---
name: retour-arriere
description: "Revenir à la version précédente du code de SIGMA après une publication fautive. À utiliser quand un défaut apparaît après une mise en production."
---

# Retour arrière

Niveau d'autonomie : **3 pour préparer ; 4 pour exécuter** (voir `docs/niveaux-autonomie.md`).

## Étapes

1. Suivre `docs/procedures/retour-arriere.md`.
2. Si le traitement programmé est en cause : proposer à la Direction de l'arrêter elle-même par l'interrupteur de la rubrique « Consommation et coûts SIGMA ». Un agent ne peut pas le faire.
3. Après accord, dans une branche puis une Pull Request : `git revert --no-edit <version fautive>` ; si la version fautive est une version de fusion : `git revert --no-edit -m 1 <version de fusion>`. Jamais de réécriture de l'historique.
4. Vérifier avant de publier : `git diff <version précédente> HEAD` doit être vide ; tests au vert.
5. Vérifier après, puis inscrire l'incident au registre.
6. Pour republier plus tard la même évolution : annuler l'annulation (`git revert <version d'annulation>`).

## Garde-fous

Le retour arrière ne répare ni les données, ni les réglages et secrets de Cloudflare. C'est lui-même une publication. Jamais de `push --force` sur `main`.

## Résultat attendu

Un compte rendu court : ce qui a été fait, ce qui a été constaté, ce qui n'a pas pu être vérifié. État d'un contrôle : opérationnel, non configuré, contrôle non exécuté. Résultat d'un contrôle exécuté : conforme ou anomalie.

## Droits et permissions

Un retour arrière ne supprime rien mais l'ancien code ignore les décisions de la Direction sur les permissions : il peut rouvrir ou fermer des droits. Lire et appliquer la section « Droits et permissions » de `docs/procedures/retour-arriere.md` avant tout retour.
