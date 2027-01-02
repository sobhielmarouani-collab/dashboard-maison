# Lot A · socle commun · intégration et essais locaux

12 décembre 2026. Branche **locale** `lot-a-socle`, créée depuis `sigma-test`, **non poussée**. Rien n'est déployé, ni en production, ni dans SIGMA TEST. Données entièrement fictives. Aucun secret, aucun service externe : le simulateur coupe le réseau.

## Ce qui change

| Partie | Changement |
|---|---|
| Serveur · tâches (`taches.js`) | Une tâche donnée par quelqu'un d'autre n'est plus close par son destinataire : « Terminer » la met **à valider**. Seule la personne qui l'a donnée la **valide** ou la **renvoie avec un motif obligatoire**. Personne ne clôt une tâche à la place de son destinataire, la Direction non plus. Chaque étape notifie l'autre personne et est inscrite au journal. |
| Serveur · agenda commun (`agenda-commun.js`, route `/agenda-commun`) | Agenda propre à SIGMA, sans synchronisation Google. Droits vérifiés par le serveur (voir `levee-reserves-conception-v3.md`, E9). Conflits horaires signalés, jamais corrigés tout seuls. Notifications aux participants. |
| Base (`coffre.js`) | Nouvelle table `agenda_commun`. Trois colonnes ajoutées à `taches` : `a_valider`, `renvoi`, `valide_par`, toutes avec une valeur par défaut, sans perte de donnée. |
| Interface (`index.html`) | Direction : centre de validation, notifications et agenda commun Jour, Semaine, Mois sur l'accueil ; mails conservés. Conducteur : validations terrain dans la carte des tâches, agenda limité à ses chantiers. Chef : « Terminer » à la place de « Fait », état « à valider » ou « renvoyée » avec le motif, agenda de ses chantiers en lecture seule. Secrétaire : agenda commun selon ses droits, et « à valider » dans la carte des tâches. Le planning Google et les tâches personnelles de la Direction restent disponibles en réserve (mode Personnaliser). |
| Tests | Nouveau test `lot-a-socle.test.mjs`. Deux tests existants mis à jour pour le nouveau circuit et la nouvelle table : `communication`, `essai-recette`. Simulateur local `tests/simulateur-lot-a.mjs`, jamais publié. |

## Résultats

- Tests de non-régression : **21 réussis sur 21**.
- Contrôle de l'interface : conforme. Contrôle des secrets : 0 secret probable.
- Parcours dans l'interface réelle, avec les quatre profils et le simulateur : **24 réussis sur 24** (renvoi avec motif, validation par la personne qui a attribué la tâche, visibilité des notifications, conflits horaires, droits de l'agenda, lecture seule du Chef, plages occupées de la Secrétaire).
- Aucun appel à l'IA. Seuls appels sortants tentés : 6 recherches météo existantes (géocodage), bloquées par le simulateur.

## Points à noter avant SIGMA TEST

- Une disposition personnalisée déjà enregistrée sur un appareil garde ses anciennes cartes. Les nouvelles cartes se trouvent alors dans la réserve du mode Personnaliser.
- Le passage dans SIGMA TEST exige une autorisation distincte, avec P1, L8 et la sauvegarde chiffrée (E5).

## Corrections du 12 décembre, après la revue du propriétaire

| Point | Correction | Essai |
|---|---|---|
| Actions coupées | Une barre d'accès fixe « À valider · n » et « Notifications · n » en haut du centre de validation (Direction) et de la carte des tâches (Conducteur). Elle ouvre la liste complète, avec Valider et Renvoyer. Les cartes défilent au lieu de rapetisser le texte. | boutons visibles et non coupés, y compris sur un accueil déjà personnalisé |
| Accueil déjà personnalisé | Une disposition enregistrée avant le lot A reçoit l'agenda commun et le centre de validation à la place des anciennes cartes. | réussi |
| Conflit horaire | **Rien n'est enregistré** tant que la personne n'a pas confirmé. Le serveur refuse (409) sans écrire et la fenêtre propose « Conserver malgré le conflit ». Changer l'horaire retire la proposition. Sans conflit, l'enregistrement est direct. La même règle vaut pour une modification. | réussi |
| Motif de renvoi | Le message d'erreur disparaît dès que le motif est valide. | réussi |
| « Occupé » chez la Secrétaire | Plus aucun nom de participant. Pour coordonner, elle choisit une personne (« Disponibilités de… ») et ne voit que les plages occupées de cette personne, sans savoir avec qui. | réussi |
| « Analytique » du Conducteur | **Réserve ouverte, lot F** : le droit `an_avis` du Conducteur ouvre encore `/analytique` (réponse 200) et donc les factures de ses chantiers. Ce n'est pas corrigé dans le lot A : correction prévue au lot F (E2, R12, C2). | constat confirmé |

Résultats : 21/21 tests de non-régression ; 24/24 essais ciblés dans l'interface ; aucun appel à l'IA ; seules tentatives externes : recherches météo existantes, bloquées.
