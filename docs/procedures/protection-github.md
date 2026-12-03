# Protection GitHub

## Disponibilité, vérifiée le 2 décembre 2026

| Point | Constat | Preuve |
|---|---|---|
| Visibilité du dépôt | Public, compte personnel, offre gratuite | Réponse de GitHub |
| Protection de branche | **Disponible** : la documentation GitHub la donne pour les dépôts publics en offre gratuite, et GitHub répond « branche non protégée », pas « offre insuffisante » | Documentation GitHub ; réponse de GitHub |
| État actuel de `main` | **Non protégée**, aucune règle | Réponse de GitHub |
| Validation avant déploiement (« environnements » avec relecteur obligatoire) | Disponible pour les dépôts publics en offre gratuite | Documentation GitHub |
| Si le dépôt devenait privé | La protection de branche ne serait plus disponible en offre gratuite | Documentation GitHub |

## Limites à connaître

- **On ne peut pas approuver sa propre Pull Request.** Avec un seul propriétaire, exiger une approbation bloquerait tout. La validation humaine est donc : le propriétaire fusionne lui-même, et personne d'autre ne le peut.
- Par défaut, les règles ne s'appliquent pas à l'administrateur du dépôt. Il faut cocher l'option qui les lui applique aussi, sinon une version peut encore être poussée directement.
- Les contrôles automatiques n'empêchent pas Cloudflare ni GitHub Pages de publier : seule la protection de `main` empêche qu'une version non contrôlée y arrive.

## Réglage proposé pour `main` (à activer après la fusion de la Pull Request n° 1)

| Règle | Valeur | Effet |
|---|---|---|
| Pull Request obligatoire | Oui, 0 approbation exigée | Plus aucune version poussée directement |
| Contrôle obligatoire | « Tests de non-régression », branche à jour exigée | Pas de fusion si un test échoue |
| Appliquer aussi à l'administrateur | Oui | La règle vaut pour tout le monde |
| Versions forcées | Interdites | L'historique ne peut pas être réécrit |
| Suppression de la branche | Interdite | — |
| Mêmes interdictions sur `sauvegarde-avant-*` | Suppression et versions forcées interdites | Les points de retour ne peuvent pas disparaître |

Le contrôle obligatoire n'existe sur GitHub qu'une fois la Pull Request n° 1 fusionnée : d'où l'ordre.

## Autorisation distincte avant la mise en production — proposition, non mise en œuvre

Aujourd'hui, fusionner dans `main` publie aussitôt. Pour séparer les deux décisions :

1. Créer une branche `production`, égale à `main`.
2. Dans Cloudflare (par le propriétaire) : branche de production du serveur = `production` au lieu de `main`.
3. Dans GitHub Pages (par le propriétaire) : source = `production` au lieu de `main`.
4. Protéger `production` comme `main`.

Ensuite :

- **Fusionner dans `main`** = « ce code est validé ». Rien n'est publié.
- **Fusionner `main` dans `production`** = « je mets en ligne ». Une seconde Pull Request, un second accord.
- Retour arrière : une Pull Request sur `production` seulement.

Ces quatre gestes modifient des réglages de production : niveau 4, à faire par le propriétaire, guidé pas à pas, hors période d'observation. Le changement de source de GitHub Pages n'a pas été essayé.
