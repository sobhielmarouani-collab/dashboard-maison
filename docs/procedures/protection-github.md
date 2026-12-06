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

## Proposition du 6 décembre 2026 — protéger `main` et la confidentialité du dépôt (rien n'est appliqué)

Demandée par le propriétaire après la recette A2 à A6. Chaque réglage ci-dessous se fait par le propriétaire, dans GitHub ou dans l'outil concerné ; l'agent n'en applique aucun. État constaté le 6 décembre par l'interface de GitHub : dépôt public, `main` sans aucune règle, aucune règle de dépôt ; détection des secrets et blocage à l'envoi déjà actifs.

### A. Protéger les branches qui publient

Deux branches déclenchent une publication : `main` (production) et `sigma-test` (SIGMA TEST).

| Étape | Réglage (Réglages du dépôt → Règles → Jeux de règles) | Effet | Quand |
|---|---|---|---|
| A1 | Jeu de règles sur `main` : interdire les versions forcées ; interdire la suppression ; exiger une Pull Request (0 approbation) ; **aucune exception, administrateur compris** | Plus aucune version poussée directement en production ; l'historique ne peut plus être réécrit | Dès maintenant : sans effet sur la production en service |
| A2 | Ajouter au même jeu le contrôle obligatoire « Tests de non-régression » | Pas de fusion si un test échoue | Après la fusion de la Pull Request n° 1 (le contrôle n'existe pas encore sur `main`) |
| A3 | Jeu de règles sur `sigma-test` et `sauvegarde-avant-*` : interdire les versions forcées et la suppression | L'historique de l'essai et les points de retour ne peuvent pas disparaître | Dès maintenant |
| A4 | Option : séparer « fusionner » et « publier » par une branche `production` (voir plus haut) | Deux décisions distinctes | Après la recette, sur accord |

**Limite importante.** Ces règles n'empêchent pas une fusion faite au nom du propriétaire. Or un outil relié au compte GitHub du propriétaire (le contrôleur externe aujourd'hui) agit **sous son identité** : GitHub ne peut pas le distinguer de lui. La vraie barrière est donc le droit donné à l'outil :

1. Dans GitHub (Réglages du compte → Applications), limiter l'outil à ce seul dépôt et, si l'outil le permet, à la lecture du code et à l'écriture du seul contenu nécessaire. À vérifier dans les réglages de l'outil : non vérifiable par l'agent.
2. Mieux : donner au contrôleur externe un **compte GitHub à part**, invité comme collaborateur, et ajouter aux jeux de règles de `main` et de `sigma-test` « restreindre les mises à jour », avec pour seule exception l'administrateur du dépôt. Le contrôleur pourrait alors écrire dans la branche documentaire, mais ni pousser ni fusionner vers une branche qui publie. Gratuit ; à confirmer à l'écran au moment du réglage.
3. Tant que ni 1 ni 2 n'est fait : la règle écrite reste la seule protection (« écrire uniquement dans `docs/recette/controle-independant.md`, jamais sur `main` ni `sigma-test` »).

### B. Confidentialité

| Sujet | Constat | Proposition | Coût, effet |
|---|---|---|---|
| Adresse personnelle dans l'historique | Les versions déposées depuis le compte du propriétaire (branche documentaire, une sur `main`) portent son adresse personnelle | Dans GitHub, Réglages du compte → Adresses : cocher « garder mes adresses privées » et « bloquer les envois qui exposent mon adresse ». Les prochaines versions porteront une adresse anonyme de GitHub | Gratuit, immédiat. **L'historique déjà publié garde l'adresse** : l'effacer oblige à réécrire l'historique, donc à forcer `main` — déconseillé ; à décider à part |
| Nom de personne dans l'adresse de SIGMA TEST | L'adresse `…workers.dev` écrite dans la configuration, une procédure et un test reprend le nom du compte Cloudflare | Soit l'accepter (c'est l'adresse publique du service), soit changer le sous-domaine du compte Cloudflare — ce qui change **aussi l'adresse du serveur de production** : migration à préparer, tester et faire valider | À décider ; pas d'urgence |
| Prénom cité en exemple dans les consignes de l'assistant | Présent dans le code en production | Le remplacer par un exemple neutre, sur une branche dédiée, avec la prochaine évolution | Sans risque ; passe par la méthode habituelle |
| Rendre le dépôt privé | Possible, mais en offre gratuite GitHub Pages et les règles de branche ne sont disponibles que pour les dépôts publics : l'interface cesserait d'être servie et `main` ne pourrait plus être protégée | Trois voies : (1) rester public avec la discipline actuelle — recommandé à court terme ; (2) offre payante de GitHub — dépense soumise à accord ; (3) servir l'interface depuis Cloudflare, comme SIGMA TEST le fait déjà, puis passer le dépôt en privé — migration à préparer, et les règles de branche resteraient indisponibles sans offre payante | À décider après la recette |
| Détection des secrets | Déjà active, blocage à l'envoi compris | Rien à faire ; activer en plus les alertes de sécurité sur les bibliothèques | Gratuit |
| Bases de test | `recette-a4` contient l'adresse de connexion du propriétaire et une session valable 30 jours ; elle n'est pas ouverte | Conservée intégralement (décision du propriétaire) ; aucun export dans le dépôt ; réouverture seulement sur accord et après la correction P11 | — |

### Ordre conseillé

1. Adresses privées (B, première ligne) : deux cases à cocher.
2. A1 et A3 : deux jeux de règles.
3. Droit de l'outil du contrôleur externe (limite, points 1 ou 2).
4. A2 après la fusion de la Pull Request n° 1.
5. Le reste (dépôt privé, sous-domaine, branche `production`) : décisions à prendre après la recette.
