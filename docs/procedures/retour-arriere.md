# Procédure de retour arrière

But : revenir à la version précédente du **code**. **Niveau 4 : accord écrit du propriétaire.**

## Ce que le retour arrière fait et ne fait pas

- Il remet l'interface et le serveur dans leur version précédente.
- Il **ne touche pas aux données**. Si la version fautive a abîmé des données, voir `restauration.md`.
- Si la version fautive a ajouté une table ou une colonne, l'ancienne version l'ignore : rien à défaire. C'est pourquoi une évolution ne doit jamais supprimer ni renommer une colonne dans la même publication.

## Étapes

1. Constater le problème et l'écrire (quoi, depuis quand, qui est touché).
2. Arrêt immédiat si le problème vient du traitement programmé : interrupteur dans « Consommation et coûts SIGMA ».
3. Obtenir l'accord du propriétaire.
4. Revenir en arrière par une nouvelle version qui annule la fautive (l'historique reste intact) :
   ```
   git checkout main && git pull
   git revert --no-edit <version fautive>      # plusieurs versions : de la plus récente à la plus ancienne
   git push origin main
   ```
5. Vérifier les contrôles de publication, puis l'application.
6. Inscrire l'incident au registre.

## Points de retour existants

Branches `sauvegarde-avant-*` : chacune désigne la version en ligne juste avant une grande publication. Ne jamais les supprimer sans accord.

## Autre voie

Le tableau de bord Cloudflare permet de remettre en service une version précédente du serveur seul. Manipulation faite par le propriétaire. Elle ne change pas l'interface : à n'utiliser que si le défaut est dans le serveur.
