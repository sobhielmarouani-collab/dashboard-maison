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
| 6 | Point de retour avant publication | Voir `sauvegarde.md` | Branche `sauvegarde-avant-<sujet>` poussée sur la version en ligne. C'est un point de retour du **code** ; pour les données, sauvegarde chiffrée faite et vérifiée par le propriétaire (`sauvegarde.html`) |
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

## Bascule : la page et le serveur ne changent pas au même instant

Une version poussée sur `main` publie l'interface (GitHub Pages) et le serveur (Cloudflare) séparément. Pendant quelques minutes, l'un peut être nouveau et l'autre ancien. Protections en place à partir de la version qui porte les permissions :

| Situation | Ce qui se passe | Protection |
|---|---|---|
| Page ancienne, serveur nouveau | Tout enregistrement de compte est refusé : « rechargez la page » | Serveur : aucune écriture sans le numéro de formulaire actuel |
| Page nouvelle, serveur ancien | Le bouton « Enregistrer » de la gestion des comptes est désactivé, bandeau « Mise à jour de SIGMA en cours » ; aucune demande ne part | Page : elle compare son numéro de formulaire à celui que le serveur annonce, à l'ouverture de l'écran et juste avant chaque enregistrement |
| Réponse du serveur sans confirmation | « Non confirmé » : la page ne dit jamais « Compte enregistré » sans que le serveur ait confirmé ce qu'il a écrit (numéro de formulaire, adresse, version de la fiche, état actif) | Page |

Règles pendant une publication :

1. **Ne toucher à aucune fiche de compte** entre l'envoi sur `main` et la confirmation que les deux côtés ont basculé.
2. Preuve du serveur : la liste des comptes annonce le numéro de formulaire attendu (`formulaire`), et `GET /urgence` répond par la page d'urgence. Preuve de la page : le cadre « Accès aux modules » est visible dans une fiche, et l'icône de l'onglet est verte.
3. Si l'interface n'est pas publiée dans le délai habituel alors que le serveur l'est : la gestion des comptes reste fermée ; c'est un **critère de retour arrière**.
4. Après bascule : relire l'historique des comptes ; toute fiche qui aurait été enregistrée pendant la fenêtre est à rouvrir et à réenregistrer.

### Désactivation urgente d'un compte pendant une bascule

Page servie par le serveur lui-même : `https://<adresse du serveur>/urgence` (le lien figure dans le bandeau « Mise à jour en cours »). Elle ne dépend pas de l'interface. Connexion Google de la direction, choix du compte, confirmation tapée (`DESACTIVER`). Elle désactive le compte, ferme ses sessions et retire son accès Google (agenda, mails), **rien d'autre** : aucune permission modifiée, jamais de réactivation, jamais de validation des permissions ; le compte du propriétaire et le dernier compte de direction actif ne se désactivent pas ici ; l'opération est écrite à l'historique.

La même page, comme « Réglages » dans SIGMA, ferme les **autres connexions de la personne connectée** : c'est le geste du propriétaire dont un appareil est perdu ou volé. L'appareil peut se reconnecter tant qu'il garde la session Google : il faut aussi changer le mot de passe du compte Google et y déconnecter l'appareil.

Si Google ne confirme pas le retrait, l'accès est tout de même effacé de SIGMA ; la personne peut le retirer depuis son compte Google. Un compte désactivé par une version antérieure, dont l'accès Google est resté gardé, est proposé sur cette page : le confirmer efface cet accès sans toucher à sa fiche. Une personne réactivée doit relier de nouveau son compte Google.

Limites :

- **Prérequis, à faire une fois par le propriétaire** : ajouter l'adresse du serveur aux « origines JavaScript autorisées » de l'identifiant Google (console Google). Sans cela, le bouton de connexion de cette page ne fonctionne pas. Aucun secret n'est concerné.
- **Serveur ancien** (retour arrière, ou serveur pas encore publié) : la page n'existe pas, le serveur répond « Introuvable ». Dans ce cas, c'est la gestion des comptes de la version ancienne qui sert : si l'interface est ancienne elle aussi, elle fonctionne comme avant ; si l'interface est déjà nouvelle, elle se bloque (ligne 2 du tableau) — attendre la publication du serveur, ou revenir à l'interface précédente. **Un compte ne peut pas être désactivé pendant ces quelques minutes** : à savoir avant de choisir l'heure d'une publication.
- La réactivation et les permissions se règlent ensuite dans « Gérer les comptes ». Un compte désactivé sans que ses permissions aient été décidées reste « à configurer » à sa réactivation.
