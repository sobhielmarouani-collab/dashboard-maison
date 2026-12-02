# Procédure de publication

Publier = fusionner dans `main`. GitHub Pages met alors l'interface en ligne et Cloudflare publie le serveur, sans autre étape. **Niveau 4 : accord écrit du propriétaire obligatoire, à chaque fois.**

## Les dix étapes

| N° | Étape | Qui | Preuve attendue |
|---|---|---|---|
| 1 | Branche dédiée, partie de `main` à jour | Agent | Nom de la branche |
| 2 | Déploiement dans SIGMA TEST | Propriétaire (Cloudflare) guidé, ou automatique depuis la branche de test | Adresse de test, bandeau visible |
| 3 | Tests automatiques et avis de sécurité | GitHub ; responsabilité SECURITY | Contrôle « Tests de non-régression » au vert sur la version exacte ; avis écrit |
| 4 | Tests fonctionnels dans SIGMA TEST, par profil concerné | Agent puis propriétaire | Liste de ce qui a été essayé et du résultat |
| 5 | Validation du propriétaire | Propriétaire | « Oui » écrit pour cette publication |
| 6 | Point de retour avant publication | Voir `sauvegarde.md` | Branche `sauvegarde-avant-<sujet>` poussée sur la version en ligne. C'est un point de retour du **code** ; les données n'ont pas encore de sauvegarde indépendante |
| 7 | Mise en production | Propriétaire (fusion de la Pull Request) ou agent sur son accord | Numéro de version |
| 8 | Vérification des contrôles | Agent | Contrôles « Workers Builds » au vert sur cette version |
| 9 | Surveillance | Agent et propriétaire | Premier usage réel sans erreur ; rubrique « Consommation et coûts SIGMA » |
| 10 | Retour arrière possible | Voir `retour-arriere.md` | Version précédente notée |

## Régime transitoire, tant que SIGMA TEST n'existe pas

Les étapes 2 et 4 sont impossibles. Une publication ne peut alors se faire que si le propriétaire l'écrit expressément, en sachant que ces deux étapes sont sautées. C'est acceptable pour une version qui ne change pas le code de l'application (documentation, tests, contrôles) ; pour toute autre, attendre SIGMA TEST.

## Pendant une période d'observation

Toute version arrivant sur `main` fait republier le serveur, même si son code n'a pas changé. C'est au propriétaire de dire si la publication peut avoir lieu pendant la période ou doit attendre sa fin.

## L'accord

Un message écrit du propriétaire, dans la conversation, qui nomme la branche et le numéro de version. Il est recopié dans la Pull Request.

## Commandes

```
# étape 3 — résultat des contrôles GitHub sur la version exacte de la branche
git fetch origin && V=$(git rev-parse origin/<branche>)
gh api repos/<compte>/<depot>/commits/$V/check-runs --jq '.check_runs[] | "\(.name) \(.conclusion)"'

# étape 6 — point de retour du code, et version en ligne notée pour l'étape 10
git branch sauvegarde-avant-<sujet> origin/main && git push origin sauvegarde-avant-<sujet>
git ls-remote origin sauvegarde-avant-<sujet>
git rev-parse --short origin/main

# étape 7 — après accord : fusion de la Pull Request (par le propriétaire sur GitHub, ou sur son accord)
gh api -X PUT repos/<compte>/<depot>/pulls/<numéro>/merge -f sha=$V        # refuse si la branche a changé depuis les contrôles

# étape 8 — attendre la fin, puis lire les contrôles de publication de la nouvelle version de main
gh api repos/<compte>/<depot>/commits/<nouvelle version>/check-runs --jq '.check_runs[] | "\(.name) \(.status) \(.conclusion)"'
```

`<compte>/<depot>` : voir `git remote get-url origin`. On ne pousse jamais directement sur `main` : la protection de la branche le refusera.

## On ne publie pas si

Un test échoue · la validation n'est pas écrite · la période d'observation en cours serait perturbée · la publication touche aux données sans sauvegarde · un secret apparaît dans les changements.

## Publication urgente

Même procédure. Seules les étapes 2 et 4 peuvent être sautées, sur décision écrite du propriétaire, pour corriger une panne en cours. L'incident est inscrit au registre.
