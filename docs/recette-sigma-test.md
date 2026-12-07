# Plan de recette des Pull Requests n° 1 à 5 dans SIGMA TEST

À dérouler dans SIGMA TEST uniquement, avec des données fictives. Chaque ligne reçoit un résultat : Réussi, Échec (avec ce qui a été vu), Non fait. Aucune fusion tant que le propriétaire n'a pas validé le bilan.

Comptes nécessaires : le propriétaire (Direction) et au moins un second compte de l'organisation, passé tour à tour en Conducteur, Secrétaire et Chef de chantier. Abréviations : D Direction, C Conducteur, S Secrétaire, CH Chef.

## A. Mise en service et migration de la base

Résultats au 4 décembre 2026 — A1 : réussi. A2 : **réussi, clos** (constaté à l'écran par le propriétaire : neuf pièces fictives réparties 4, 3 et 2, retenue fictive, trois chantiers ; dénombrement confirmé par l'état du 3 décembre : 9 pièces, 2 tâches, 5 listes partagées ; livraisons non vérifiées nommément). A3 : **réussi, clos** (états du 3 décembre 17 h 51 et du 4 décembre 19 h 29 UTC contrôlés sur fichier et comparés empreinte par empreinte : même base, même structure, 24 tables dont les quatre attendues, cinq contrôles à 0, aucun historique orphelin, aucun doublon ; après une écriture réelle, seules les colonnes « note » et « modifié le » de la pièce modifiée ont changé et l'historique a gagné une ligne ; limite : les contrôles sur les factures restent sans objet tant que la base n'en contient pas, ils seront rejoués en A4). **Au 6 décembre** — A4 : **réussi avec réserves** (migration sur une seconde base de test : 19 lignes conservées, 113 colonnes anciennes identiques, quatre tables nouvelles vides, deux colonnes ajoutées à leur valeur par défaut ; tâches et facture anciennes ouvertes à l'écran ; la valeur par défaut de `adm_pieces.retenue` n'est pas observable, la table étant neuve). A5 : **constaté, non validé, à rejouer après la tâche 1.11** — le résultat attendu ci-dessous (« il garde son accès, tous les chantiers ») est remplacé par la décision 50 : un conducteur déjà en place n'a aucun chantier en analytique tant que la Direction n'a pas enregistré sa fiche. A6 : **réussi avec réserves** (même version republiée deux fois, états strictement identiques ; journaux de démarrage non lus). Retour à la base d'origine : réussi (une session de plus, rien d'autre). Rapport, écarts et réserves : `recette/journal-a4-a6.md`.

| N° | Essai | Résultat attendu |
|---|---|---|
| A1 | Première publication sur une base vide | Construction réussie ; connexion ; bandeau rouge |
| A2 | Charger les données fictives | Chantiers, tâches, livraisons `[ESSAI]` présents |
| A3 | Contrôles de `procedures/controles-integrite.md` | Toutes les tables attendues existent, y compris `adm_pieces`, `adm_historique`, `alertes`, `alertes_historique` ; aucune ligne orpheline |
| A4 | Migration réelle : publier d'abord la version de production (`main`) dans SIGMA TEST, y créer des comptes, tâches et une facture, puis publier la branche `sigma-test` | Aucune donnée perdue ; nouvelles colonnes présentes (`taches.genre`, `an_factures.suivi`, `adm_pieces.retenue`) ; les tâches et factures anciennes s'ouvrent |
| A5 | Après A4, un conducteur déjà existant (décision 50 ; à rejouer avec la version de la tâche 1.11) | Liste des comptes : « aucun chantier autorisé, à choisir » en orange. Il n'a pas l'entrée Analytique et ne voit aucune facture, aucun fichier, aucune pièce de suivi, aucune alerte de chantier. Fiche enregistrée sans rien cocher : toujours rien. Un chantier coché : seulement les lignes de ce chantier, fichier d'origine seulement pour une facture entièrement sur ce chantier. « Accès à tous les chantiers » coché : toutes les factures de chantier, sans marché ni budget. Depuis le 7 décembre (décisions 52 et 53) : la ligne porte aussi « permissions à configurer », la Direction reçoit une alerte et un rappel dans son briefing, et rien de nouveau ne s'ouvre sans permission cochée. Déroulé complet, avec l'essai A5 bis pour une secrétaire : `procedures/essai-permissions-sigma-test.md`. Limite : les droits réels ne peuvent pas être essayés par connexion avec une adresse fictive ; la preuve est le test automatique « comptes déjà en place » |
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
| C3 | S | Nouvel écran d'accueil en 1920 × 1080, 1366 × 768 | Huit fenêtres, aucun défilement général ; Personnel et Prorata : « Données non disponibles » |
| C4 | CH | Écran du chef sur tablette | Ses chantiers seulement ; aucun montant, aucun salaire |
| C5 | Tous | Parler à Sigma, briefing | Réponse dans les droits du profil |

## D. Permissions et accès interdits

Chaque refus doit venir du serveur : l'essayer aussi en ouvrant l'adresse directement, pas seulement en constatant qu'un bouton est absent.

| N° | Essai | Résultat attendu |
|---|---|---|
| D1 | CH ouvre la fenêtre analytique, le suivi administratif, les comptes | Refus |
| D2 | C sans chantier coché | Aucune facture, aucune livraison, aucune pièce, aucune alerte de chantier |
| D3 | C avec un chantier coché | Ce chantier seulement, partout |
| D4 | C avec « tous les chantiers » | Tous, sans les marges ni les paiements |
| D5 | S sans le droit « finances » | Ni chiffre d'affaires, ni trésorerie, ni marges, ni budgets |
| D6 | S tente de valider, de supprimer une facture, d'autoriser un paiement | Refus, sauf droit accordé par D |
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
| E4 | D valide ; puis validation comptable ; puis autorisation de paiement | Trois étapes distinctes, chacune avec son droit et sa trace |
| E5 | C donne un avis, signale une erreur, propose une affectation | Transmis à S et D ; rien n'est appliqué d'office |
| E6 | Filtres : chantier, fournisseur, période, statut, numéro | Résultats justes |
| E7 | Fenêtre indépendante ouverte sur un second écran | Même session ; l'accueil se met à jour au retour |
| E8 | Historique d'une facture | Complet pour D et S ; détails masqués pour C |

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
| I1 | Tests automatiques sur la branche `sigma-test` | Tous réussis (20 au 4 décembre) |
| I2 | Briefings programmés du matin dans SIGMA TEST, trois jours | À l'heure, sans doublon |
| I3 | Agenda et mails | Désactivés dans SIGMA TEST (voulu) ; à revérifier en production après fusion |
| I4 | Écrans Direction et Conducteur comparés à la production | Identiques, hors entrée « Analytique » du conducteur |
| I5 | Consommation Cloudflare et IA sur la durée de la recette | Dans l'offre gratuite ; relevée dans le bilan |

## Ce que SIGMA TEST ne peut pas prouver

Agenda et mails Google réels, ProGBat, installation sur les postes, Google Drive. Ces points restent à vérifier en production, après accord.

## Bilan

Tableau des résultats, anomalies, corrections, et proposition d'ordre de fusion. Décision du propriétaire, branche et version nommées.
