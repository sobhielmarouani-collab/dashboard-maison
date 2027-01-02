# Procédure de retour arrière

But : revenir à la version précédente du **code**. **Niveau 4 : accord écrit du propriétaire.**

## Ce que le retour arrière fait et ne fait pas

- Il remet l'interface et le serveur dans leur version précédente.
- Il est lui-même une publication : le serveur est republié.
- Il ne touche ni aux réglages ni aux secrets de Cloudflare.
- Il **ne touche pas aux données**. Si la version fautive a abîmé des données, voir `restauration.md`.
- Si la version fautive a ajouté une table ou une colonne, l'ancienne version l'ignore : rien à défaire. C'est pourquoi une évolution ne doit jamais supprimer ni renommer une colonne dans la même publication.

## Étapes

1. Constater le problème et l'écrire (quoi, depuis quand, qui est touché).
2. Si le problème vient du traitement programmé : la Direction peut l'arrêter elle-même, tout de suite, par l'interrupteur de la rubrique « Consommation et coûts SIGMA ». C'est un geste de la Direction dans l'application, pas une action d'agent.
3. Obtenir l'accord du propriétaire.
4. Revenir en arrière par une nouvelle version qui annule la fautive (l'historique reste intact) :
   ```
   git fetch origin && git checkout -b retour/<sujet> origin/main
   git revert --no-edit <version fautive>            # version de fusion : git revert --no-edit -m 1 <version de fusion>
   git diff <version précédente> HEAD --stat         # doit être vide : on est revenu au contenu d'avant
   git push origin retour/<sujet>                    # puis Pull Request, contrôles au vert, fusion après accord
   ```
   Plusieurs versions fautives : les annuler de la plus récente à la plus ancienne.
5. Vérifier les contrôles de publication, puis l'application.
6. Inscrire l'incident au registre.
7. Pour republier plus tard la même évolution corrigée : annuler d'abord l'annulation (`git revert <version d'annulation>`), puis corriger.

## Points de retour existants

Branches `sauvegarde-avant-*` : chacune désigne la version en ligne juste avant une grande publication. Ne jamais les supprimer sans accord.

## Autre voie

Le tableau de bord Cloudflare permet de remettre en service une version précédente du serveur seul. Manipulation faite par le propriétaire. Elle ne change pas l'interface : à n'utiliser que si le défaut est dans le serveur.

## Droits et permissions : ce qu'un retour arrière change

Le retour à une version précédente n'efface rien en base, mais l'ancien code **ignore les décisions de la Direction** sur les permissions (marqueurs `_revu`, `_historiques`, permissions `an_*`, `suivi_admin`, `communication`).

- Retour vers le code de production d'avant les permissions : toute permission nouvelle accordée à un compte sans `finances` est fermée ; un compte qui a gardé `finances` retrouve tout le module analytique, **y compris ce que la Direction lui avait retiré** (validation, suppression) ; un compte à qui `finances` a été retiré ne le retrouve pas.
- Dans SIGMA TEST, retour vers une version qui avait des réglages d'office (saisie analytique, communication, suivi pour une secrétaire) : ces réglages reviennent.
- **Enregistrer une fiche de compte avec l'ancien code détruit la décision** : au retour à la version à permissions, le compte redevient « à configurer » ; s'il a `finances`, il retrouve ses droits d'avant jusqu'à nouvelle décision (signalé en orange).

À savoir aussi :

- **Le refus des anciennes pages et la vérification de version d'une fiche sont des protections du nouveau serveur.** Pendant un retour arrière, c'est l'ancien serveur qui répond : toute page écrit, y compris une page nouvelle restée ouverte, sans contrôle de version et sans décision. (La page nouvelle, elle, se bloque d'elle-même face à un serveur ancien : voir `publication.md`, « Bascule ».)
- Un enregistrement fait par le code de production efface aussi les chantiers autorisés d'un conducteur.
- Dans SIGMA TEST, le retour vers la version `b19ce34` redonne en plus l'avis technique à tout conducteur, et « tous les chantiers » à un conducteur jamais décidé.
- L'ancienneté des alertes « compte à configurer » reprend à la première date connue : au retour de la version à permissions, une alerte peut revenir « urgente » d'emblée.
- Les factures importées pendant le retour ne portent pas le nom de qui les a importées : une personne qui n'a que l'importation ne les verra pas.
- La page de désactivation d'urgence (`/urgence`) n'existe pas sur un serveur ancien.

**Aucune modification de compte ni de permission pendant un retour vers une version ancienne**, sauf procédure d'urgence expressément validée par le propriétaire (désactivation d'un compte par la gestion des comptes de la version ancienne, à consigner, fiche à reprendre après le retour).

Conditions :

1. Sauvegarde et relevé de la liste des comptes (profil, `finances`, permissions) avant le retour.
2. Dire au propriétaire, avant, quels comptes regagnent ou perdent quoi.
3. Ne modifier aucune fiche de compte tant que l'ancien code est en service.
4. Après remise en service de la version à permissions : relire les comptes à configurer et les alertes de la Direction ; contrôler les factures non validées qui porteraient encore une marque de validation comptable ou d'autorisation de paiement.
