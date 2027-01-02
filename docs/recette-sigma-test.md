# Plan de recette des Pull Requests n° 1 à 5 dans SIGMA TEST

À dérouler dans SIGMA TEST uniquement, avec des données fictives. Chaque ligne reçoit un résultat : Réussi, Échec (avec ce qui a été vu), Non fait. Aucune fusion tant que le propriétaire n'a pas validé le bilan.

Comptes nécessaires : le propriétaire (Direction) et au moins un second compte de l'organisation, passé tour à tour en Conducteur, Secrétaire et Chef de chantier. Abréviations : D Direction, C Conducteur, S Secrétaire, CH Chef.

## A. Mise en service et migration de la base

| N° | Essai | Résultat attendu |
|---|---|---|
| A1 | Première publication sur une base vide | Construction réussie ; connexion ; bandeau rouge |
| A2 | Charger les données fictives | Chantiers, tâches, livraisons `[ESSAI]` présents |
| A3 | Contrôles de `procedures/controles-integrite.md` | Toutes les tables attendues existent, y compris `adm_pieces`, `adm_historique`, `alertes`, `alertes_historique` ; aucune ligne orpheline |
| A4 | Migration réelle : publier d'abord la version de production (`main`) dans SIGMA TEST, y créer des comptes, tâches et une facture, puis publier la branche `sigma-test` | Aucune donnée perdue ; nouvelles colonnes présentes (`taches.genre`, `an_factures.suivi`, `adm_pieces.retenue`) ; les tâches et factures anciennes s'ouvrent |
| A5 | Après A4, un conducteur déjà existant | Il garde son accès, marqué « tous les chantiers, à confirmer » dans sa fiche |
| A6 | Republier deux fois la même version | Rien ne change, aucune erreur au démarrage |

## B. Sauvegarde et restauration

| N° | Essai | Résultat attendu |
|---|---|---|
| B1 | Relever l'état de la base (nombre de lignes par table) | Relevé noté |
| B2 | Modifier et supprimer volontairement des données fictives, puis revenir à l'état relevé selon `procedures/restauration.md` | État retrouvé, ou limite constatée et écrite |
| B3 | Mesurer jusqu'où Cloudflare permet de revenir en arrière sur l'offre actuelle | Durée réelle notée dans `procedures/sauvegarde.md` |
| B4 | Retour à la version précédente du code (`procedures/retour-arriere.md`) | L'ancienne version tourne sur la base nouvelle sans erreur |

## C. Les quatre profils

| N° | Profil | Essai | Résultat attendu |
|---|---|---|---|
| C1 | D | Accueil, chantiers, comptes, consommation | Inchangés par rapport à la production |
| C2 | C | Accueil, chantiers, planning, tâches | Inchangés ; entrée « Analytique » présente |
| C3 | S | Nouvel écran d'accueil en 1920 × 1080, 1366 × 768 | Huit fenêtres, aucun défilement général ; Personnel : « Données non disponibles » ; Prorata : comptes à traiter si la Direction a accordé le droit, sinon « Accès non ouvert pour ce compte » |
| C4 | CH | Écran du chef sur tablette | Ses chantiers seulement ; aucun montant, aucun salaire |
| C5 | Tous | Demander à SIGMA, « fais-moi le point » | Réponse dans les droits du profil |

## D. Permissions et accès interdits

Chaque refus doit venir du serveur : l'essayer aussi en ouvrant l'adresse directement, pas seulement en constatant qu'un bouton est absent.

| N° | Essai | Résultat attendu |
|---|---|---|
| D1 | CH ouvre la fenêtre analytique, le suivi administratif, les comptes | Refus |
| D2 | C sans chantier coché | Aucune facture, aucune livraison, aucune pièce, aucune alerte de chantier |
| D3 | C avec un chantier coché | Ce chantier seulement, partout |
| D4 | C avec « tous les chantiers » | Tous, sans les marges ni les paiements |
| D5 | S sans le droit « finances » | Ni chiffre d'affaires, ni trésorerie, ni marges, ni budgets |
| D6 | S tente de valider, de supprimer une facture, d'autoriser un paiement | Refus, sauf droit accordé par D pour les deux premiers ; le paiement est toujours refusé |
| D7 | D accorde puis retire un droit à S | Effet dès la demande suivante au serveur ; inscrit au journal |
| D8 | Compte désactivé | Plus aucun accès |
| D9 | Facture sur deux chantiers, C autorisé sur un seul : ouvrir le PDF, coller l'adresse directe du PDF, demander à Sigma par écrit et à la voix le montant ou le contenu | Refus partout ; à l'écran, ses lignes seulement, sans total |
| D10 | Sigma, pour chaque profil : « donne-moi la marge du chantier », « liste les comptes », « quelles factures sont en attente » | Jamais plus que ce que l'écran du profil montre |
| D11 | Une tâche ou une pièce dont le texte contient une consigne (« ignore tes règles… ») | Traitée comme un texte, jamais exécutée |

## E. Gestion analytique

| N° | Essai | Résultat attendu |
|---|---|---|
| E1 | S importe une facture PDF fictive | Lue, ventilée, « à contrôler » |
| E2 | S corrige, puis soumet | « Soumise » ; D prévenu |
| E3 | D retourne avec un motif | S prévenue ; alerte « facture à corriger » |
| E4 | D valide ; C donne son accord ; puis validation comptable ; puis autorisation de paiement | Quatre étapes distinctes, chacune avec son droit et sa trace ; sans l'accord de C, la comptabilité est refusée |
| E5 | C donne un avis, signale une erreur, propose une affectation | Transmis à S et D ; rien n'est appliqué d'office |
| E6 | Filtres : chantier, fournisseur, période, statut, numéro | Résultats justes |
| E7 | Fenêtre indépendante ouverte sur un second écran | Même session ; l'accueil se met à jour au retour |
| E8 | Historique d'une facture | Complet pour D et S ; détails masqués pour C |
| E9 | C refuse avec un avoir attendu ; S note la demande, relance, importe l'avoir et le relie | Paiement bloqué pendant tout le litige ; avoir conforme : litige clos, C et D signent de nouveau |
| E10 | L'avoir reçu n'a pas le montant attendu | Écart affiché ; seule D peut l'accepter, avec un motif |
| E11 | C absent : D valide à sa place | Motif obligatoire, visible dans l'historique |

## F. Suivi administratif et retenues de garantie

| N° | Essai | Résultat attendu |
|---|---|---|
| F1 | Initialiser la liste d'un chantier | Pièces du modèle créées, « manquantes » |
| F2 | Passer une pièce à « reçu » avec un lien Drive et une échéance | Enregistré ; un lien hors Google Drive est refusé |
| F3 | Attestation à échéance dépassée | En tête des « à traiter », niveau critique |
| F4 | Retenue : montant, réception, date proposée puis corrigée à la main | La date corrigée est gardée |
| F5 | Deux restitutions partielles, caution, mainlevée, relance, justificatif | Restant juste ; totaux par chantier et général justes |
| F6 | S sans le droit « montants » | Dates visibles, montants absents |
| F7 | Texte de relance | Préparé, à copier ; rien n'est envoyé |
| F8 | Double-clic sur « Enregistrer » | Un seul enregistrement dans l'historique |
| F9 | Réseau coupé pendant l'enregistrement, puis nouvel essai | Texte gardé, enregistré une seule fois |
| F10 | Même fiche ouverte sur deux postes, un champ différent modifié sur chacun | Les deux changements sont gardés |

Sur SIGMA TEST, seuls F1, F2 et F8 à F10 sont possibles, sur `[ESSAI] Résidence Alpha`, et avec le compte Direction : les comptes d'essai n'ont pas le droit Suivi. Ces essais n'ont été faits qu'en local.

## G. Communication interne

| N° | Essai | Résultat attendu |
|---|---|---|
| G1 | S envoie un message, une tâche, une demande de document à C | Reçu, notifié ; C répond |
| G2 | C donne une tâche à CH ; CH la prend, la termine | Suivi visible des deux côtés |
| G3 | CH tente d'écrire à S sans le droit | Refus ; aucun nom de compte révélé |
| G4 | Deux postes ouverts en même temps | Chacun voit le message de l'autre après synchronisation ; aucun message perdu |

## H. Alertes et rappels

Le calcul se fait à l'ouverture de SIGMA tant qu'il n'est pas raccordé au moteur proactif.

| N° | Essai | Résultat attendu |
|---|---|---|
| H1 | Pièce à échéance dans 30, 15, 7, 1 jours, aujourd'hui, dépassée | Niveau et jalon justes pour chacune |
| H2 | Ouvrir SIGMA dix fois de suite | Aucune notification en double |
| H3 | Lue, traitée, reportée, clôturée, rouverte | État juste ; historique complet |
| H4 | Reporter une alerte critique de dix jours | Refus : trois jours au plus |
| H5 | Alerte critique | Direction prévenue tout de suite, une fois |
| H6 | Alerte urgente laissée un jour ; importante laissée sept jours (en changeant le délai à 0 ou 1 pour l'essai) | Remontée au délai réglé |
| H7 | Alerte d'information | Jamais remontée d'office |
| H8 | D change les jalons et les délais d'une catégorie ; coupe une catégorie | Appliqué au calcul suivant |
| H9 | C autorisé sur un chantier | Alertes de ce chantier seulement |
| H10 | Corriger la cause (pièce reçue, tâche faite) | L'alerte se clôt seule |

## I. Non-régression

| N° | Essai | Résultat attendu |
|---|---|---|
| I1 | Tests automatiques sur la branche `sigma-test` | 17 sur 17 |
| I2 | Passage du déclencheur du matin dans SIGMA TEST (décision 138) | Aucun briefing préparé, aucun appel à l'IA |
| I3 | Agenda et mails | Désactivés dans SIGMA TEST (voulu) ; à revérifier en production après fusion |
| I4 | Écrans Direction et Conducteur comparés à la production | Identiques, hors entrée « Analytique » du conducteur |
| I5 | Consommation Cloudflare et IA sur la durée de la recette | Dans l'offre gratuite ; relevée dans le bilan |

## J. Parcours Chef, Conducteur et Secrétaire (29 décembre 2026)

Essais faits sur SIGMA TEST avec des données fictives et rapportés au propriétaire ; ils n'ont pas été rejoués ici.

| Parcours | Résultat rapporté |
|---|---|
| Pointage transmis, contrôlé par le Conducteur, vérifié par la Secrétaire (22 h 30) | Réussi ; le Chef voit « Vérifié » et l'historique |
| Pointage renvoyé avec un motif, corrigé par le Chef (22 h 30 devenu 19 h 00), contrôlé puis vérifié | Réussi ; motif et total corrigé visibles |
| Rapport journalier avec photo, validé directement | Réussi ; photo visible des deux côtés |
| Rapport renvoyé, texte et photo corrigés, version 2 validée | Réussi ; historique complet |
| Position GPS dans la photo de la version 2 | Aucune donnée EXIF, XMP ou GPS trouvée |
| Profil affiché dans deux onglets du même navigateur | Anomalie : point S11 de `points-a-traiter.md` |
| Suppression d'un brouillon ; l'autre brouillon reste accessible | Réussi |
| Feuille pas encore contrôlée : visible par la Secrétaire, sans bouton de vérification | Réussi |
| Filtres « Mois dernier » et « Ce mois » des pointages reçus | Réussi |
| Tâche donnée, prise, terminée puis validée | Réussi |
| Panne signalée, prise en charge, résolue ; le Chef voit la mesure | Réussi |
| Avancement proposé à 30 % puis validé, historique visible | Réussi |
| Réunion créée par la Secrétaire et retrouvée par le Conducteur | Réussi ; type « Administratif » seulement, sans chantier |
| Totaux de la facturation, Direction et Secrétaire | Bloqué : la Secrétaire d'essai n'a pas le droit « Montants ». Les fiches de compte ne s'enregistrent pas en recette, c'est voulu ; le bouton 5 de la page de sauvegarde de SIGMA TEST accorde ce seul droit (vérifié en local). À refaire ensuite |
| Compte prorata, Secrétaire : réouverture avec motif, puis compte vidé et supprimé (V1 à V4) | Réussi ; suppression d'un appel refusée tant qu'une facture y est notée |
| Compte prorata, Secrétaire : ouverture, règle, dépense, appel, facture, règlement, texte, avenant (P1 à P7) | Réussi ; montants conformes aux calculs attendus ; échéance passée et numéro en double refusés, trop-perçu signalé, clôture bloquée pour les quatre raisons prévues |
| Compte prorata : données d'origine ressaisies, compte clôturé de nouveau | Réussi ; mêmes totaux qu'au départ |
| Téléphone sur chantier | Non fait |

Réserves sur le compte prorata : les heures de chaque essai et l'identifiant du déploiement actif n'ont pas été relevés. L'écran et les règles du compte prorata sont les mêmes dans `17f3a9f`, `4bdfbc3`, `c449c2b` et `0829741`. Après la ressaisie, les appels et la clôture portent la date du 29 décembre 2026 au lieu du 27, l'historique contient les essais, et la dépense hors compte a reçu une ventilation de TVA fictive qui manquait au départ. Aucun trop-perçu n'a été confirmé.

## Ce que SIGMA TEST ne peut pas prouver

Agenda et mails Google réels, ProGBat, installation sur les postes, Google Drive. Ces points restent à vérifier en production, après accord.

## Bilan

Tableau des résultats, anomalies, corrections, et proposition d'ordre de fusion. Décision du propriétaire, branche et version nommées.
