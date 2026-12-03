# Architecture future : Google Drive

Document de préparation, rédigé le 3 décembre 2026. **Rien de ce qui suit n'est développé, aucune autorisation Google n'a été demandée, aucun dossier Drive n'a été créé, modifié ni déplacé.** Chaque étape attend une validation du propriétaire.

## Ce qui est décidé

- Google Workspace SIGNATURE est en cours de réorganisation en huit Drives partagés : 01 Direction · 02 Administratif et comptabilité · 03 Ressources humaines · 04 Appels d'offres et études · 05 Chantiers · 06 Matériel et logistique · 07 Qualité et sécurité · 08 Documents communs.
- Chaque collaborateur utilise son propre compte Google professionnel.
- Les permissions se règlent dans Google Workspace, et nulle part ailleurs.
- SIGMA respecte ces permissions et ne permet jamais de les contourner.
- Les documents restent dans Drive. SIGMA n'en garde que le lien et l'identifiant.

## Principe retenu pour ne jamais contourner les permissions

**SIGMA lit Drive avec l'autorisation de la personne connectée, jamais avec un compte commun.** Google applique alors lui-même les permissions : une recherche ne renvoie que ce que cette personne a le droit de voir, et SIGMA n'a aucun moyen d'en montrer davantage.

**Décision définitive du propriétaire (3 décembre 2026)** : l'accès se fait personne par personne, avec le compte Google professionnel de chaque collaborateur. Le compte dédié à SIGMA (ancienne décision n° 12) est abandonné pour la consultation commune des documents. Un compte commun aurait vu tous les dossiers partagés, et SIGMA aurait dû refaire lui-même le tri des permissions, avec le risque de se tromper.

Cette règle vaut pour tout ce qui touche un document : recherches documentaires, demandes vocales à Sigma, aperçus, analyses de documents par IA. Aucune de ces fonctions ne doit passer par un autre compte que celui de la personne connectée, ni garder en réserve un contenu lu pour quelqu'un d'autre.

## Ce que SIGMA garde

| Donnée | Où | État |
|---|---|---|
| Lien et identifiant Drive d'une pièce de chantier | `adm_pieces.lien`, `adm_pieces.drive_id` | En test (branche `administratif-suivi-chantiers`) |
| Lien du dossier Drive d'un chantier | liste partagée `chantiers`, champ `dossier` | En production |
| Identifiants des huit Drives partagés | à prévoir dans les réglages | À faire |
| Identifiant du dossier d'un chantier ou d'un appel d'offres | à prévoir à côté du lien | À faire |

L'identifiant Drive d'un fichier ou d'un dossier ne change pas quand on le renomme ou qu'on le déplace : c'est lui qui fait foi, le lien n'est qu'un raccourci.

## Fonctions prévues

| Fonction | Comment | Ce qu'il faut avant |
|---|---|---|
| Association d'un dossier Drive à un chantier ou à un appel d'offres | La personne colle le lien ; SIGMA en tire l'identifiant et le garde | Rien : c'est déjà le principe du suivi administratif |
| Recherche documentaire | Avec l'autorisation de la personne, limitée par Google à ce qu'elle peut voir ; SIGMA peut encore restreindre aux dossiers du chantier | Nouvelle autorisation Google de lecture, à valider ; essai dans SIGMA TEST sur un dossier non confidentiel |
| Création des dossiers d'un chantier d'après une arborescence modèle | Demande préparée dans SIGMA, exécutée seulement après validation de la Direction, avec l'autorisation de la Direction | Arborescence modèle fournie par le propriétaire ; autorisation Google d'écriture, à valider |
| Attribution des permissions | Proposée par SIGMA, validée puis appliquée par la Direction. Par défaut, les permissions héritent du Drive partagé : rien à attribuer | Décision : SIGMA propose seulement, ou applique après validation |
| Ouverture des fichiers | Le lien ouvre le fichier dans Google Drive ; avec Google Drive pour ordinateur installé sur le poste, le même fichier s'ouvre dans le logiciel Windows depuis l'explorateur | À essayer sur un poste : une application web ne peut pas lancer elle-même un logiciel Windows |

## Limites à connaître

- **Non vérifié** : le comportement exact de l'ouverture dans les logiciels Windows depuis SIGMA, et le fait que les autorisations de lecture Drive n'imposent pas de vérification par Google pour une application réservée à l'organisation. À contrôler dans la documentation Google et par un essai avant tout engagement.
- La connexion Google de SIGMA est réservée aux adresses de l'organisation : c'est cohérent avec « chaque collaborateur utilise son compte professionnel ».
- Une personne qui n'a pas accès à un dossier dans Drive verra, dans SIGMA, le nom de la pièce et son état, mais le lien lui sera refusé par Google. Si même le nom ne doit pas apparaître, il faudra restreindre par chantier dans SIGMA aussi.
- SIGMA ne déplace, ne renomme et ne supprime jamais rien dans Drive.

## Ordre proposé

1. Finir la réorganisation des huit Drives partagés (propriétaire).
2. Enregistrer dans SIGMA les identifiants des Drives et des dossiers de chantier (aucune autorisation nouvelle).
3. Essai de recherche en lecture, dans SIGMA TEST, sur un dossier non confidentiel (autorisation à valider).
4. Création de dossiers d'après le modèle, après validation de la Direction (autorisation d'écriture à valider).
