# Procédure de publication

Publier = fusionner dans `main`. GitHub Pages met alors l'interface en ligne et Cloudflare publie le serveur, sans autre étape. **Niveau 4 : accord écrit du propriétaire obligatoire, à chaque fois.**

## Les dix étapes

| N° | Étape | Qui | Preuve attendue |
|---|---|---|---|
| 1 | Branche dédiée, partie de `main` à jour | Agent | Nom de la branche |
| 2 | Déploiement dans SIGMA TEST | Propriétaire (Cloudflare) guidé, ou automatique depuis la branche de test | Adresse de test, bandeau visible |
| 3 | Tests automatiques | GitHub | Contrôle « Tests de non-régression » au vert |
| 4 | Tests fonctionnels dans SIGMA TEST, par profil concerné | Agent puis propriétaire | Liste de ce qui a été essayé et du résultat |
| 5 | Validation du propriétaire | Propriétaire | « Oui » écrit pour cette publication |
| 6 | Sauvegarde de la production | Voir `sauvegarde.md` | Branche `sauvegarde-avant-<sujet>` créée sur la version en ligne ; sauvegarde des données quand elle existera |
| 7 | Mise en production | Propriétaire (fusion de la Pull Request) ou agent sur son accord | Numéro de version |
| 8 | Vérification des contrôles | Agent | Contrôles « Workers Builds » au vert sur cette version |
| 9 | Surveillance | Agent et propriétaire | Premier usage réel sans erreur ; rubrique « Consommation et coûts SIGMA » |
| 10 | Retour arrière possible | Voir `retour-arriere.md` | Version précédente notée |

## Commandes

```
git checkout main && git pull
git branch sauvegarde-avant-<sujet> && git push origin sauvegarde-avant-<sujet>     # étape 6
git merge --ff-only <branche> && git push origin main                                # étape 7, après accord
gh api repos/<compte>/<depot>/commits/<version>/check-runs                           # étape 8
```

## On ne publie pas si

Un test échoue · la validation n'est pas écrite · la période d'observation en cours serait perturbée · la publication touche aux données sans sauvegarde · un secret apparaît dans les changements.

## Publication urgente

Même procédure. Seule l'étape 2 peut être sautée, sur décision écrite du propriétaire, pour corriger une panne en cours. L'incident est inscrit au registre.
