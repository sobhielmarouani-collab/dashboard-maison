# Points à traiter

Constats relevés pendant la réception des phases 0 à 2 (2 décembre 2026), en relisant le code **déjà en production**. Aucun n'a été corrigé : chaque correction est une évolution à part, à décider par le propriétaire. « Vérifié » : contrôlé par un essai ; « lu » : relevé à la lecture du code, à confirmer avant correction.

## Données

| N° | Constat | Où | État |
|---|---|---|---|
| D1 | Supprimer une facture efface définitivement son PDF d'origine et son historique, sans corbeille. Contraire à la règle « PDF d'origine conservés » | `analytique.js` (action `supprimer`), `coffre.js` | lu |
| D2 | Enregistrer la liste des chantiers efface les images des chantiers absents de la liste envoyée : une liste incomplète efface des images sans confirmation | `partage.js`, `coffre.js` | lu |
| D3 | Durées de conservation écrites seulement dans le code : briefings et avis 60 jours, journal d'administration 2 000 lignes | `coffre.js` | lu |
| D4 | Le journal d'administration s'efface de lui-même au-delà de 2 000 lignes ; certaines suppressions (règle analytique, idée) n'y sont pas inscrites | `coffre.js` | lu |

## Droits et sécurité

| N° | Constat | Où | État |
|---|---|---|---|
| S1 | Les droits `administratif`, `documents`, `personnel_admin` sont déclarés mais aucune route ne les contrôle, car aucune ne sert encore ces données. À brancher avant le dashboard Secrétaire | `comptes.js` | lu |
| S2 | La gestion analytique n'a qu'un droit (`finances`) pour lire, modifier et supprimer. La décision 18 demande des droits réglables et une validation distincte | `analytique.js` | **traité sur la branche `administratif-analytique`**, pas encore en production |
| S3 | Deux chantiers de nom presque identique : le chef affecté à l'un reçoit aussi les alertes et livraisons de l'autre (rattachement par le nom, pas par l'identifiant) | `partage.js` | essai en mémoire |
| S4 | Un chef qui demande à l'assistant une tâche pour un nom inconnu reçoit la liste des comptes avec leur profil | `taches.js` | **corrigé sur la branche `administratif-analytique`**, test à l'appui ; pas encore en production |
| S5 | La voix (service facturé) est ouverte à toute personne connectée, sans la limite horaire de l'assistant | `index.js` | lu |
| S6 | Le droit de lire les actualités permet aussi d'en changer les sources pour toute l'entreprise | `index.js` | lu |
| S7 | Le nom de profil n'est pas vérifié strictement à l'enregistrement d'un compte (seule la Direction peut le faire : défaut de robustesse, pas une faille ouverte) | `comptes.js` | essai en mémoire |
| S8 | Une future route oubliée dans `DROIT_EXIGE` n'aurait que le contrôle de connexion | `index.js` | lu ; couvert en partie par `routes-droits.test.mjs` |
| S9 | Dépôt public : un prénom d'apparence réelle figure dans des exemples de `modele.js` ; les adresses d'essai utilisent un domaine existant | `modele.js`, `serveur/tests/` | lu |

| S10 | Enregistrer un compte depuis « Gérer les comptes » n'envoyait aucun droit individuel : toute exception posée auparavant aurait été effacée | `index.html` | corrigé sur la branche `administratif-analytique` |
| S11 | Deux onglets du même navigateur partagent une seule connexion : si un autre compte se connecte dans l'un, l'autre garde l'ancien nom et l'ancien profil à l'écran, alors que ses demandes partent avec le nouveau compte. Le serveur applique les droits du compte réellement connecté. Après une déconnexion, l'ancien profil reste aussi affiché jusqu'à la connexion suivante | `index.html` | corrigé (`compte-connecte.js`), sur SIGMA TEST depuis le 29 décembre 2026, essai réel à faire ; pas en production. Les trois mineurs restants (message « Hors connexion » caché sur téléphone, place de la bande non testée, espace vide sous l'encoche) sont corrigés, sur SIGMA TEST depuis le 29 décembre 2026 ; à voir sur un vrai iPhone. Essai réel à deux onglets du 29 décembre 2026 : le rôle suivait, mais l'adresse affichée dans Réglages restait celle de l'ancien compte. Reproduit dans un onglet qui ne reçoit pas l'avis de changement, notamment une page ouverte avant la première correction ; sur SIGMA TEST depuis `a31508d`, à réessayer après avoir actualisé les deux onglets une fois : l'adresse et le rôle viennent de la même réponse du serveur, la page repart si le compte a changé, et une réponse tardive de l'ancien compte est écartée. « Hors connexion » s'affiche aussi sur les accueils Chef et Secrétaire : corrigé, sur SIGMA TEST depuis le 29 décembre 2026, essai réel à faire |
| S12 | Après la déconnexion de la Direction, l'accueil montrait encore les montants gardés sur l'appareil (chiffre d'affaires, devis, à encaisser, impayés) | `index.html` | corrigé, sur SIGMA TEST depuis le 29 décembre 2026, essai réel à faire ; pas en production : sans connexion, seul l'écran « Connectez-vous » s'affiche, y compris quand le serveur refuse la connexion gardée (fermeture à distance, autre compte), et dès le clic sur « Se déconnecter ». L'écoute permanente ne s'ouvre plus sur cet écran. Limites : à la réouverture, l'ancien écran reste visible jusqu'à la réponse du serveur, donc aussi longtemps que l'appareil est sans réseau ; les montants restent enregistrés, non chiffrés, dans le navigateur de l'appareil ; une page déjà ouverte dont la connexion expire garde son contenu, pour ne pas perdre la saisie. Corrigé ensuite, sur SIGMA TEST depuis le 29 décembre 2026 : l'écoute permanente reprend seule après un changement de compte ; un micro qui s'ouvre et une phrase en cours sont arrêtés à la déconnexion ; test complété |
| S13 | SIGMA ouvert sans réseau : les boutons Pointage, Rapport et Signalement du Chef restaient « Pas en service » jusqu'au rechargement de la page, même une fois le réseau revenu | `session-lot-b.js` | corrigé, sur SIGMA TEST depuis le 29 décembre 2026, essai réel à faire : ils affichent « En attente du réseau », puis s'ouvrent seuls. Limite : une fenêtre SIGMA ne montre toujours pas ses données sans réseau. Sur SIGMA TEST depuis `0829741` : un serveur qui ne répond pas est abandonné après 45 secondes puis redemandé ; même compte reconnecté dans un autre onglet, les boutons s'ouvrent sans recharger et sans fenêtre en double ; « En attente du réseau » reste affiché tant que la demande en cours n'a pas abouti ; le test prouve l'affichage de « Hors connexion » |
| S14 | Suivi administratif et Analytique, nouvelle présentation : liste des chantiers hors du menu entre 761 et 820 pixels de large ; un message en bas d'écran cachait des boutons encore actifs dessous (dont « Mettre à la corbeille ») ; un autre chantier s'ouvrait au milieu de la page | `suivi.html`, `analytique.html`, `charte-fenetres.css` | sur SIGMA TEST depuis `0829741` : liste déroulante jusqu'à 820 pixels, message d'erreur sous le menu ou à une place réservée et refermable en le touchant ou avec la touche Échap, ouverture en haut de page ; essais dans Chrome ajoutés. Sur SIGMA TEST depuis `51c526a` : message bref en haut sur petit écran, message très long limité en hauteur, et une fiche de Suivi où l'on a tapé prévient avant de se fermer. Même protection en local pour « Historique », la retenue de garantie et le texte de relance de Suivi, la fiche chantier et le motif de retour de l'Analytique. En local aussi : enregistrer la retenue n'efface plus la restitution, la relance ou le justificatif tapés à côté ; une réponse en retard ne ferme ni ne remplace une autre fenêtre ; les champs d'une fiche neuve, d'une fiche chantier ou d'un motif sont figés pendant l'envoi. Suivi n'envoie plus qu'un enregistrement à la fois : le second n'est pas envoyé, un message le rappelle quand le premier est enregistré (sauf pour un double-clic, compté une fois) et ce qui est tapé reste ; après une coupure, la fiche se relit seule, et recommencer un ajout (restitution, relance, justificatif) ne le compte qu'une fois, et recommencer un enregistrement ne renvoie que les champs changés, jamais les anciennes valeurs d'un champ corrigé par un collègue. « Autres alertes » du Conducteur : essai automatique ajouté. Un essai du module `urgence` a échoué une fois sur plusieurs passages, cause inconnue |

## Performance et coûts

| N° | Constat | Où | État |
|---|---|---|---|
| P1 | Si le réglage `MODELE` disparaissait de Cloudflare, le serveur utiliserait un modèle environ quarante fois plus cher, alors que l'estimation des coûts resterait au tarif bas | `modele.js` | vérifié |
| P2 | La lecture de ProGBat peut dépasser la limite de 50 appels par passage quand le volume de factures grandira | `progbat.js` | lu ; volume réel inconnu |
| P3 | Un briefing réglé à une heure hors de la plage du traitement programmé (après 9 h 55 en hiver) n'est jamais préparé et sort en « oublié » | `proactif.js`, `wrangler.jsonc` | lu |
| P4 | Un seul briefing par passage : dix personnes à la même heure s'étalent sur 45 minutes | `proactif.js` | lu |
| P5 | Le seuil d'alerte est en dollars et ne compte que l'IA et la voix | `conso.js` | lu |
| P6 | L'outil de construction embarque une bibliothèque avec une alerte de sécurité ; le serveur publié n'est pas concerné | `npm audit` | vérifié |

## Tests

| N° | Constat | État |
|---|---|---|
| T1 | Cinq tests (`analytique`, `briefing`, `idees`, `photos`, `suivi-taches`) déroulent le code sans rien vérifier : ils ne détectent qu'un plantage. Le test `refus-par-profil` couvre désormais leurs contrôles de droits ; le reste est à compléter | vérifié |
| T2 | Aucun test d'affichage : ni rendu, ni tailles d'écran, ni profils dans un navigateur | — |
| T3 | Modules sans test : `coffre.js` (la base), `actualites.js`, `dashboard.js`, `gmail.js`, `google.js`, `progbat.js`, `voix.js` | — |
| T4 | Le contrôle des secrets ne reconnaît que des formes connues de clés ; il ne voit ni l'historique, ni les images, ni les noms ou chiffres réels | — |
| T5 | Le 3 décembre 2026 vers 13 h, la suite de tests a échoué une fois sur un test (non relevé), puis a réussi vingt fois de suite sans changement. Cause non trouvée ; un test dépend peut-être encore de l'heure réelle | À surveiller : garder la sortie complète au prochain échec |

## Divers

- L'en-tête de `coffre.js` et `serveur/LISEZMOI.md` parlent encore d'« usage familial ».
- `.gitignore` de `serveur/` cite un fichier d'exemple qui est pourtant suivi.
