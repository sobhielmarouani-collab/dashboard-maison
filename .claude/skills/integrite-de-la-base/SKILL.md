---
name: integrite-de-la-base
description: "Vérifier que la base de SIGMA est cohérente et préparer toute évolution de sa structure. À utiliser avant et après une évolution qui touche aux tables, et lors des contrôles périodiques dans SIGMA TEST."
---

# Intégrité de la base

Niveau d'autonomie : **1 dans SIGMA TEST ; 4 pour toute écriture en production** (voir `docs/niveaux-autonomie.md`).

## Étapes

1. La structure est dans `serveur/src/coffre.js` ; les tables et leur rôle dans `docs/architecture.md`.
2. Comment la structure évolue réellement :
   - elle est appliquée en production dès la publication, au premier réveil de la base : le code de structure fusionné **est** l'évolution, il n'y a pas d'étape séparée ;
   - `CREATE TABLE IF NOT EXISTS` est sans effet sur une table qui existe déjà : pour changer une table existante, ajouter un `ALTER TABLE … ADD COLUMN` après le bloc de création ;
   - toute colonne ajoutée a une valeur par défaut, sinon l'ancienne version du code ne peut plus écrire ;
   - ne jamais toucher à la section `migrations` de `wrangler.jsonc` ni au nom de la base (`"principal"`) : la base entière deviendrait inaccessible.
3. Règle : ajouter seulement. Supprimer ou renommer une table ou une colonne est une migration (niveau 4), jamais dans la même publication que le code qui cesse de l'utiliser.
4. Contrôles, dans SIGMA TEST : requêtes de `docs/procedures/controles-integrite.md`.
5. Écrire le résultat : conforme, anomalies (avec leur nombre), ou « contrôle non exécuté ».

## Garde-fous

Aucun contrôle automatique n'existe sur la production et aucun outil du dépôt ne permet d'y lancer une requête : ne pas prétendre le contraire. Aucune correction de données sans accord.

## Résultat attendu

Un compte rendu court : ce qui a été fait, ce qui a été constaté, ce qui n'a pas pu être vérifié. État d'un contrôle : opérationnel, non configuré, contrôle non exécuté. Résultat d'un contrôle exécuté : conforme ou anomalie.
