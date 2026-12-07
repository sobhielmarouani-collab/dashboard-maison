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
| S1 | Les droits `facturation`, `administratif`, `documents`, `personnel_admin` sont déclarés mais aucune route ne les contrôle, car aucune ne sert encore ces données. À brancher avant le dashboard Secrétaire | `comptes.js` | lu |
| S2 | La gestion analytique n'a qu'un droit (`finances`) pour lire, modifier et supprimer. La décision 18 demande des droits réglables et une validation distincte | `analytique.js` | **traité sur la branche `administratif-analytique`**, pas encore en production |
| S3 | Deux chantiers de nom presque identique : le chef affecté à l'un reçoit aussi les alertes et livraisons de l'autre (rattachement par le nom, pas par l'identifiant) | `partage.js` | essai en mémoire |
| S4 | Un chef qui demande à l'assistant une tâche pour un nom inconnu reçoit la liste des comptes avec leur profil | `taches.js` | **corrigé sur la branche `administratif-analytique`**, test à l'appui ; pas encore en production |
| S5 | La voix (service facturé) est ouverte à toute personne connectée, sans la limite horaire de l'assistant | `index.js` | lu |
| S6 | Le droit de lire les actualités permet aussi d'en changer les sources pour toute l'entreprise | `index.js` | lu |
| S7 | Le nom de profil n'est pas vérifié strictement à l'enregistrement d'un compte (seule la Direction peut le faire : défaut de robustesse, pas une faille ouverte) | `comptes.js` | essai en mémoire |
| S8 | Une future route oubliée dans `DROIT_EXIGE` n'aurait que le contrôle de connexion | `index.js` | lu ; couvert en partie par `routes-droits.test.mjs` |
| S9 | Dépôt public : un prénom d'apparence réelle figure dans des exemples de `modele.js` ; les adresses d'essai utilisent un domaine existant | `modele.js`, `serveur/tests/` | lu |

| S10 | Enregistrer un compte depuis « Gérer les comptes » n'envoyait aucun droit individuel : toute exception posée auparavant aurait été effacée | `index.html` | corrigé sur la branche `administratif-analytique` |
| P11 | **Outil de recette (SIGMA TEST seulement, absent de la production)** : si le réglage `BASE_ESSAI` porte une valeur non reconnue, le serveur de test retombe en silence sur la base `principal` au lieu de refuser. Relevé par l'agent Sécurité et par le contrôleur indépendant le 6 décembre. Parades en place : un test refuse toute autre valeur que `recette-a4` dans le fichier ; la ligne « Base : » de chaque état est lue avant toute écriture. À corriger sur une branche dédiée avant toute nouvelle recette utilisant une seconde base : refuser explicitement (erreur) toute valeur non vide et non reconnue, lecture et écriture comprises |  | À faire |
| S-A5 | **À trancher avant toute mise en production.** Un compte Conducteur déjà en place reçoit à la migration le droit d'avis analytique sur tous les chantiers (« hérité, à confirmer ») alors qu'en production l'analytique lui est fermée (droit « finances » exigé) : lecture des lignes de factures et de leurs montants hors taxes (et du total toutes taxes des factures entièrement sur ses chantiers), fichier d'origine des factures entièrement affectées à des chantiers. Contraire à la décision 36 (« gardent leur accès actuel » ; « tous les chantiers = permission explicite »). Relevé le 6 décembre pendant la recette A5. Options et détail : `recette/journal-a4-a6.md` | `comptes.js` (`porteeAnalytique`, `an_avis`), `analytique.js` | **Décidé le 6 décembre (décision 50) : option n° 1, à corriger avant la mise en production** — tâche 1.11 |
| P12 | La gestion analytique n'affiche nulle part le montant toutes taxes d'une facture (tout y est en hors taxes), en production comme dans la version en recette ; la valeur est enregistrée et conservée. Relevé par le propriétaire le 6 décembre. Évolution à décider, pas un défaut de migration | `analytique.html` | À décider par le propriétaire |
| P13 | Dépôt public : l'adresse de SIGMA TEST écrite dans la configuration, la procédure et un test contient un nom de personne ; un prénom est cité en exemple dans les consignes de l'assistant (code en production), à vérifier ; les dépôts faits depuis le compte du propriétaire portent une adresse personnelle dans leurs métadonnées | `serveur/wrangler.test.jsonc`, `docs/procedures/sigma-test.md`, `serveur/src/modele.js`, historique git | À trancher par le propriétaire |
| S-SEC | **À faire confirmer par le propriétaire avant la mise en production.** Par rapport à la production, une Secrétaire déjà en place reçoit d'office, sans geste de la Direction, la saisie analytique (toutes les factures fournisseurs, tous chantiers et frais généraux, avec leurs montants et leur fichier d'origine, alors qu'elle n'a pas le droit « montants ») et la communication ; son droit « administratif » ouvre aussi le nouveau suivi des pièces de tous les chantiers. Les décisions 24, 26 et 27 en posent le principe, mais aucune ne dit qu'un compte déjà en place reçoit ces accès automatiquement. Relevé par le contrôle Sécurité de la tâche 1.11 | `comptes.js` (droits d'office) | **Décidé le 7 décembre (décision 52) : aucun nouveau droit automatique, pour aucun profil** — corrigé dans la tâche 1.11, version `f0d9cca` |

## Performance et coûts

| N° | Constat | Où | État |
|---|---|---|---|
| P1 | Si le réglage `MODELE` disparaissait de Cloudflare, le serveur utiliserait un modèle environ quarante fois plus cher, alors que l'estimation des coûts resterait au tarif bas | `modele.js` | vérifié |
| P2 | La lecture de ProGBat peut dépasser la limite de 50 appels par passage quand le volume de factures grandira | `progbat.js` | lu ; volume réel inconnu |
| P3 | Un briefing réglé à une heure hors de la plage du traitement programmé (après 9 h 55 en hiver) n'est jamais préparé et sort en « oublié » | `proactif.js`, `wrangler.jsonc` | lu |
| P4 | Un seul briefing par passage : dix personnes à la même heure s'étalent sur 45 minutes | `proactif.js` | lu |
| P5 | Le seuil d'alerte est en dollars et ne compte que l'IA et la voix | `conso.js` | lu |
| P6 | L'outil de construction embarque une bibliothèque avec une alerte de sécurité ; le serveur publié n'est pas concerné | `npm audit` | vérifié |
| P7 | **Prioritaire (décision du propriétaire, 3 décembre).** À la première ouverture, le dashboard affiche quatre tâches personnelles d'exemple (« Finaliser un devis », « Relancer un client »…), un agenda et des chantiers d'exemple. Ce sont des valeurs écrites dans l'interface, gardées dans le navigateur ; elles contredisent la règle « rien d'inventé ». Elles sont de plus envoyées à l'IA à chaque question posée à Sigma, qui peut donc les présenter comme de vraies tâches. « Tout remettre à zéro » les recrée. Vu par le propriétaire pendant la recette dans SIGMA TEST | `index.html` (valeurs par défaut `DEFAUT`) | lu ; présent aussi en production |
| P8 | Briefing : un appel à l'IA peut être payé puis écarté. Dans SIGMA TEST, le 3 décembre, la sortie a atteint le plafond de 700 unités sans texte exploitable (moins de 40 caractères) ; le briefing a été rédigé par les règles. Hypothèse à confirmer dans le journal Cloudflare (« Briefing : rédaction par règles ») : le modèle consomme son plafond sans produire de texte lisible. Même code en production ; non observé en production | `proactif.js`, fonction `redigerAvecIA` (plafond de 700, rejet sous 40 caractères) | constaté dans l'état de la base de test ; à mesurer pour le bilan du 9 décembre (tâche 2.6). **Aucune modification du moteur pendant l'observation** |
| P9 | Les fenêtres « Suivi administratif » et « Gestion analytique » ne disent rien quand le serveur répond autre chose que des données : la première reste sur « Chargement… », la seconde s'affiche vide. Elles confondent aussi « origine refusée » et « profil sans accès ». Révélé par l'incident 16 | `suivi.html` et `analytique.html` (fonction `appel`) | lu par les contrôles Maintenance et Qualité ; code des Pull Requests n° 2 à 4, pas encore en production pour `suivi.html` |
| P10 | Le traitement programmé garde une ligne de réglage par jour ouvré (compteur d'essais du jour), jamais effacée : la table des réglages grossit d'une ligne par jour. Même code en production | `proactif.js` (`proactif:programme:essais:<jour>`) | lu par le contrôle Maintenance ; sans gravité à court terme ; aucune modification du moteur pendant l'observation |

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
