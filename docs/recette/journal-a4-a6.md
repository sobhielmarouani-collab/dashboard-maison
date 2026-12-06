# Migration A4 à A6 dans SIGMA TEST — journal des étapes

Tenu par l'agent de développement. Procédure complète : `../procedures/recette-migration-sigma-test.md`. Les empreintes sont abrégées à huit caractères ; les états complets ne sont pas déposés (dépôt public). Heures en UTC.

Production pendant toute la procédure : `main` = `4d3aba7`, dernier déploiement le 1er décembre à 18 h 27, aucune Pull Request fusionnée. Contrôlée avant et après chaque déploiement.

## Étape préalable — déploiement n° 1 sexies (6 décembre) — CLOS

- **Version** : `ae9ce4a` (outils de recette version 6 ; le fichier de configuration de test exige les quatre secrets). Base : `principal` (`79e543bc`).
- **Déploiement** : terminé à 17 h 29 min 01 s ; tests automatiques 20 sur 20.
- **États** : avant 17 h 26 min 03 s, après 17 h 39 min 41 s. Seules les lignes « Outils » (5 → 6) et « Date » diffèrent. 24 tables, 42 lignes, 163 empreintes de colonnes identiques, structure `a22e3d62`, tables vides `2b7163f3`, cinq contrôles et le repère à 0.
- **Secrets** : la clé des empreintes a traversé le déploiement à l'identique ; quatre secrets de type Secret confirmés à l'écran par le propriétaire après le déploiement.
- **Avis des agents Qualité, Sécurité, Maintenance** : conforme avec réserves.
- **Réserves** : le garde-fou vérifie la présence des secrets par leur nom, pas leur type ; la cause de l'incident 18 reste non établie ; « version 6 » ne distingue pas `ae9ce4a` de ses deux versions précédentes ; deux lectures sont deux photographies.
- **Clôture** : validée par le propriétaire le 6 décembre.

## Étape 3 — déploiement n° 2 : version ancienne sur une base neuve (6 décembre)

- **Version** : `c1bad0b` (contenu identique à `64e0597` : code de la production `4d3aba7` + support d'essai ; serveur de données identique à celui de la production, octet pour octet). Base : `recette-a4`.
- **Déploiement** : autorisé par le propriétaire ; terminé à 17 h 50 min 19 s. Cette version n'a pas de contrôle de tests sur GitHub (absent du code de la production) : test local `node tests/lancer.mjs`, 1 sur 1, juste avant.
- **Secrets** : quatre secrets de type Secret, `BASE_ESSAI = recette-a4`, `MODE_TEST = 1`, confirmés à l'écran par le propriétaire.
- **État de 18 h 03 min 21 s** : base `recette-a4` (`a977bbaa`, différente de `79e543bc`) ; structure `16f3797b` ; 20 tables, 2 index, 3 lignes (sessions 1, demandes 1, consommation 1) ; 17 tables vides sur 17 à `2b7163f3` (même clé) ; cinq contrôles à 0 ; repère « null » et aucune numérotation, normaux pour cette version (tables concernées absentes ou jamais remplies).
- **Structure** : recréée par exécution du code ancien par l'agent Qualité — même empreinte de structure, mêmes 113 colonnes dans le même ordre. Les quatre tables nouvelles et les colonnes `taches.genre` et `an_factures.suivi` sont absentes, comme attendu.
- **Ligne de consommation** : une question posée à l'assistant entre la connexion et la lecture (un appel à l'IA sur la clé de test), très probablement le bouton « Tester » des réglages de connexion. Déduit du code et des empreintes (certitude élevée, non lu). **Écart à la règle « aucune question à l'IA pendant A2 à A6 », noté.** Ma première explication (briefing de l'accueil payé puis non gardé) était fausse et a été corrigée par le contrôle Qualité.
- **Avis des agents** : Qualité conforme avec une réserve ; Sécurité conforme avec réserves ; Maintenance conforme.
- **Réserves** :
  1. Une valeur erronée de `BASE_ESSAI` n'est pas refusée par le serveur : elle retombe en silence sur la base `principal`. Parade : lire la ligne « Base : » de chaque état ; un test bloque une mauvaise valeur dans le fichier.
  2. Le traitement programmé écrira dans la base en service dès 3 h : tout doit être terminé, retour à la base d'origine compris, avant 2 h.
  3. L'ouverture de l'accueil avec une session fait préparer le briefing du jour : un appel à l'IA et des écritures (briefings, réglages, consommation).
  4. La preuve que la base `principal` n'a pas bougé sera apportée au retour (étape 8).
- **Retour sécurisé** : prêt, non publié (contenu de `ae9ce4a`, sans `BASE_ESSAI`) ; la base `recette-a4` resterait stockée.

## Étape 4 — données fictives dans la base ancienne (6 décembre) : état E1, référence avant migration

- **Version en service** : `c1bad0b`. Base : `recette-a4` (`a977bbaa`).
- **Fait par le propriétaire** : données fictives d'essai chargées depuis l'accueil, puis conducteur et facture fictifs depuis la page de sauvegarde ; état lu à 18 h 36 min 42 s.
- **État E1** : même base, même structure `16f3797b`, 20 tables, 2 index, **19 lignes** : listes partagées 5, tâches 2, journal 1, comptes 1, factures 1, fichiers 2, historique des factures 1, briefings 1, réglages 1, consommation 2, sessions 1, demandes 1. Sessions et demandes : empreintes inchangées depuis 18 h 03 (aucune nouvelle question à l'assistant). 8 tables vides à `2b7163f3`. Cinq contrôles à 0. Numérotation : historique des factures 1, journal 1, tâches 2. Aucun doublon.
- **Rejeu indépendant** (agent Qualité, code ancien exécuté en mémoire) : mêmes 19 lignes table par table, même structure ; aucune table ni ligne en trop.
- **Deuxième appel à l'IA de la soirée** : le briefing préparé à l'ouverture de l'accueil (annoncé au propriétaire avant le chargement). Données envoyées : faits de la base fictive et météo ; ni mail, ni agenda, ni ProGBat (verrou d'essai). Écart à la règle « aucune question à l'IA », noté ; coût : un appel sur la clé de test.
- **Données** : toutes fictives (libellés `[ESSAI]`, adresse en `example.com` que personne ne peut ouvrir, montants inventés). La base de test contient l'adresse de connexion du propriétaire (auteur des écritures) : aucun export de cette base ne doit être déposé ici.
- **Avis des agents** : Qualité conforme avec réserves mineures ; Sécurité conforme avec réserves ; Maintenance : prêt.
- **Limites de E1 comme base « comme en production »** : 8 tables restent vides (agenda, fiches et règles analytiques, avis, idées, photos, préférences, propositions) ; deux tâches et une facture seulement, peu variées ; la structure de la vraie production n'est pas lue (elle est déduite de son code, identique octet pour octet). E2 prouvera la conservation des données, pas le bon affichage (essais à l'écran à part).

## Préparé pour l'étape 5 — déploiement n° 3 (NON lancé, en attente de l'autorisation du propriétaire)

- **Version préparée** : `50725eb` = contenu de `ae9ce4a` + deux lignes dans le fichier de configuration de test (`BASE_ESSAI: "recette-a4"` et son commentaire) ; suite directe de `c1bad0b`. Tests 20 sur 20, contrôles de l'interface et des secrets conformes, construction à blanc conforme (trois agents).
- **Retour sécurisé préparé** : `3e0f0fd` (contenu de `ae9ce4a`, sans `BASE_ESSAI`).
- **État E2 attendu** (rejoué en mémoire par les agents Qualité et Maintenance) : même base ; structure `a22e3d62` (celle de la base `principal`) ; 24 tables, 6 index, 19 lignes ; quatre tables nouvelles vides ; deux colonnes nouvelles en dernière position (`taches.genre`, `an_factures.suivi`) ; seules les empreintes de table de `taches` et `an_factures` changent ; les 113 empreintes de colonnes existantes restent identiques ; repère de `null` à 0 ; numérotation inchangée.

## Étape 5 — déploiement n° 3 : la migration (6 décembre)

- **Décision du propriétaire (18 h 49)** : report exceptionnel de la correction P11 pour terminer A4 à A6 ; elle devra être réalisée et testée avant toute nouvelle recette sur une seconde base. Autorisation du seul déploiement n° 3.
- **Version** : `50725eb` (contenu de `ae9ce4a` + réglage `BASE_ESSAI: "recette-a4"`, deux lignes dans un seul fichier), suite directe de `c1bad0b`. Base : `recette-a4`.
- **Déploiement** : terminé à 18 h 50 min 26 s ; tests automatiques réussis à 18 h 50 min 02 s.
- **Production** : `main` `4d3aba7` à 18 h 49 et à 18 h 50, dernier déploiement de production du 1er décembre, aucune Pull Request fusionnée.
- **État E2** (18 h 52 min 21 s, page de sauvegarde ouverte directement, lu après la fin de la construction), comparé à E1 :
  - même base `a977bbaa` ; structure `a22e3d62`, identique à celle de la base `principal` ; 24 tables, 6 index, **19 lignes** ;
  - quatre tables nouvelles, vides, à `2b7163f3` (pièces administratives 17 colonnes, leur historique 7, alertes 17, leur historique 7) ;
  - deux colonnes ajoutées en dernière position : `taches.genre` (même empreinte que dans `principal`) et `an_factures.suivi` (même empreinte que `comptes.droits`, soit la valeur par défaut) ;
  - **113 colonnes anciennes sur 113 identiques** (nom, position, empreinte) ; 18 tables anciennes sur 20 identiques en lignes et en empreinte ; seules `taches` et `an_factures` changent d'empreinte de table, du fait de la colonne ajoutée ;
  - sessions, demandes, consommation, briefings, réglages, journal : identiques (aucune reconnexion, aucune question à l'IA, accueil non ouvert) ;
  - cinq contrôles à 0 ; repère de `null` à 0 ; numérotation inchangée ; aucun doublon ;
  - mêmes noms et même ordre de tables et de colonnes que `principal` (163 colonnes).
- **A4, partie base : conforme** pour les trois agents (Qualité : E2 réel égal à E2 rejoué ; Maintenance : prévision tenue en tout point ; Sécurité : clé et adresses autorisées conservées).
- **Réserves** : la troisième colonne annoncée par la procédure (`adm_pieces.retenue`) est dans une table neuve et vide, sa valeur par défaut n'est pas observable — deux colonnes sur trois sont prouvées ; jeu de données petit ; l'état prouve la conservation, pas l'affichage ; l'état ne dit pas s'il y a eu une tentative de démarrage échouée puis relancée (journaux Cloudflare non lisibles par l'agent).
- **Reste à faire pour A4 et A5** : constats du propriétaire à l'écran (tâches et facture anciennes ouvertes ; fiche du conducteur marquée « tous les chantiers, à confirmer »), en lecture seule.

**Décision du propriétaire (19 h 06) sur la réserve ci-dessous : option n° 1** — aucun accès automatique aux chantiers sans autorisation explicite de la Direction ; correction obligatoire avant la mise en production (décision 50, tâche 1.11). **Autorisations données (19 h 06)**, sous réserve de la conformité des constats à l'écran et de l'état de référence : n° 4 `8f37c7e`, puis n° 5 `8feeaa0` seulement si l'état après le n° 4 est strictement conforme ; le n° 6 reste soumis à une autorisation distincte.

### Réserve de sécurité sur A5, à trancher avant toute mise en production (S-A5)

Relevée par l'agent Sécurité, vérifiée dans le code par l'agent de développement.

- En production (`4d3aba7`), la gestion analytique exige le droit « finances » : un conducteur n'y a aucun accès.
- Dans la version à publier (`ae9ce4a`), le profil Conducteur reçoit d'office le droit d'avis analytique, et un compte ancien sans périmètre enregistré est traité comme « tous les chantiers, hérité, à confirmer ».
- Conséquence : le jour de la mise en production, **un conducteur déjà en place obtiendrait, sans aucun geste de la Direction, la lecture des lignes de factures et de leurs montants hors taxes sur tous les chantiers**, et l'ouverture du fichier d'origine des factures entièrement affectées à des chantiers. C'est un accès nouveau, au périmètre le plus large, alors que la décision 36 dit « les comptes existants gardent leur accès actuel » et « tous les chantiers = permission explicite de la Direction ».
- Ce qui ne s'élargit pas : suivi administratif (refusé, testé), alertes administratives et analytiques, marchés, budgets, frais généraux.
- Signalement actuel à la Direction : une mention orange dans la liste des comptes et un message dans la fiche ; ni alerte, ni bandeau, ni ligne de journal.
- Aucun test ne compare les droits d'un compte ancien avant et après migration ; un test fige même le comportement élargi comme attendu.
- **Sans effet sur la recette de ce soir** (compte fictif, adresse que personne ne peut ouvrir, données fictives). **Bloquant pour la mise en production tant que le propriétaire n'a pas tranché.** Options : (1) compte ancien sans périmètre enregistré = aucun chantier en analytique jusqu'à confirmation — personne n'est bloqué, puisque l'accès n'existait pas ; (2) garder le comportement avec un accord écrit et une alerte Direction tant qu'un compte reste « à confirmer » ; (3) enregistrer les fiches des conducteurs juste après la publication, sans changement de code.

## Fin de A4 et A5 à l'écran, état de référence, déploiement n° 4 (6 décembre)

- **Constats du propriétaire à l'écran** (version `50725eb`, lecture seule) : conformes. Les deux tâches fictives présentes et non cochées ; la facture ESSAI-001 s'ouvre, 1 000 € hors taxes, deux lignes de 600 € et 400 €, historique « Importée » ; le conducteur fictif porte la mention orange « tous les chantiers, à confirmer » (A5 : comportement constaté ; il sera corrigé avant la mise en production, décision 50).
- **Réserve du propriétaire** : le montant toutes taxes de la facture n'est pas affiché à l'écran. À examiner (affichage voulu ou défaut) ; sans effet sur la conservation des données (empreinte de `total_ttc` identique avant et après migration).
- **État de référence R0** (19 h 22 min 22 s) : identique à E2 ligne pour ligne, hors la date. Les consultations à l'écran n'ont rien écrit dans la base.
- **Déploiement n° 4** (A6, premier passage) : `8f37c7e`, même contenu que `50725eb` (écart vide), autorisé par le propriétaire. Construction réussie à 19 h 28 min 16 s ; tests automatiques réussis à 19 h 28 min 14 s. Cloudflare reconstruit bien sur une version sans changement de contenu. Production : `main` `4d3aba7` à 19 h 27 et à 19 h 28, inchangée.
- **État après le n° 4** (19 h 31 min 29 s, lu après la fin de la construction) : **identique à R0 ligne pour ligne, hors la date** — même base, même structure, 24 tables, 19 lignes, toutes les empreintes de tables et de colonnes, contrôles à 0, numérotation inchangée.
- **Déploiement n° 5** (A6, second passage) : `8feeaa0`, même contenu que `50725eb` (écart vide), lancé selon l'autorisation conditionnelle du propriétaire, la condition étant remplie. Construction réussie à 19 h 33 min 06 s ; tests automatiques réussis à 19 h 33 min 04 s. Production : `main` `4d3aba7` à 19 h 32 et à 19 h 33, inchangée.
- **État après le n° 5** (19 h 35 min 00 s, lu après la fin de la construction) : **identique à R0 ligne pour ligne, hors la date**. **A6 côté base : la migration rejouée deux fois ne change rien** (ni structure, ni contenu, ni doublon).

## Étape 8 — déploiement n° 6 : retour à la base d'origine (6 décembre)

- **Autorisation du propriétaire (19 h 35)**, sous réserve de la conformité stricte de l'état après le n° 5 (remplie) ; conservation intégrale de la base `recette-a4` demandée.
- **Version** : `b19ce34`, contenu identique à `ae9ce4a` (écart vide), sans le réglage `BASE_ESSAI` ; suite directe de `8feeaa0`. Aucune suppression ni renommage de classe dans la configuration : la base `recette-a4` reste stockée, elle n'est simplement plus ouverte.
- **Déploiement** : construction réussie à 19 h 36 min 31 s ; tests automatiques réussis à 19 h 36 min 30 s. Production : `main` `4d3aba7` à 19 h 35 et à 19 h 36, inchangée.
- **État de la base `principal` après retour** : en attente de la lecture par le propriétaire (après reconnexion). Attendu : identique à l'état de 17 h 39 min 41 s, avec une session de plus (43 lignes au lieu de 42).

## Réponses à l'avis du contrôleur indépendant (déposé le 6 décembre, 18 h 37 et 18 h 38)

1. **Repli silencieux de la sélection de base** : réserve retenue et inscrite comme défaut **P11** (`../points-a-traiter.md`). Proposition faite au propriétaire : ne pas corriger ce soir. Motifs : la correction changerait la version à éprouver (le n° 3 doit être la version actuelle, à la seule différence du réglage de base) ; la valeur du fichier préparé a été vérifiée caractère par caractère par l'agent Sécurité ; un test refuse toute autre valeur ; le n° 2, de même montage, a bien ouvert `recette-a4`. Parade : après chaque déploiement, la page de sauvegarde est ouverte directement et la ligne « Base : » est lue avant toute écriture. La décision appartient au propriétaire.
2. **Chargeur général de données fictives** : il n'est pas limité à `recette-a4` (il écrit dans la base en service). L'état de 18 h 03, lu avant le chargement, disait `recette-a4` ; l'état E1 montre les lignes dans `recette-a4`. La preuve complète que `principal` n'a rien reçu viendra au retour (étape 8).
3. **Origine de la première ligne de consommation** : d'accord, c'est une déduction (code + empreintes), non une preuve ; aucune action précise n'est attribuée au propriétaire.
4. **Limite horaire** : 2 h UTC = 3 h à Paris ; le traitement programmé commence à 3 h UTC. Marge d'une heure. Si le propriétaire doit s'arrêter, le retour à la base d'origine est publié avant, même si A6 n'est pas terminé.
5. **Demandes pour le n° 3** (colonnes existantes, fragments de fichier, droits du conducteur) : la comparaison E1 → E2 portera sur les 113 empreintes de colonnes et sur la table des fichiers ; les droits du conducteur sont l'objet de A5 (lecture de sa fiche à l'écran).

## Demandes de contrôle au contrôleur indépendant

1. Étape préalable et étape 3 ci-dessus : les conclusions sont-elles justifiées par les preuves citées ? Une réserve manque-t-elle ?
2. Réserve 1 de l'étape 3 (repli silencieux sur `principal`) : faut-il la corriger avant de poursuivre, ou la parade suffit-elle pour cette soirée ?
3. Réserve S-A5 ci-dessus : l'analyse est-elle exacte (comparer `serveur/src/analytique.js` sur `main` et `serveur/src/comptes.js`, `serveur/src/analytique.js` sur `sigma-test`) ? Quelle option recommandez-vous ?
4. Écart entre la production et la version ancienne : `git diff main sigma-test` au moment de l'étape 3 doit se limiter au support d'essai (14 fichiers) et laisser `serveur/src/coffre.js` identique.
