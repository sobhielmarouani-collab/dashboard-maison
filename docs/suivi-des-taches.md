# Tableau de suivi des tâches

Tableau permanent, mis à jour à chaque avancée. Dernière mise à jour : 3 décembre 2026 (suivi administratif des chantiers et rôle du conducteur en test ; branches `administratif-analytique`, `administratif-interface`, `administratif-suivi-chantiers`).

**Statuts** : À faire · En cours · En test · En attente de validation · Validé · En production · Bloqué.

- « En test » : développé dans une branche, en cours d'essai. « En attente de validation » : essais faits, décision du propriétaire attendue. « Validé » : accepté par le propriétaire, pas encore en ligne. « Bloqué » : ne peut pas avancer sans un élément extérieur, nommé dans la colonne Dépendances.
- Règle : aucune mise en production sans accord écrit du propriétaire pour la version concernée.

## Priorité 1 — Clôture technique

| N° | Tâche | Statut | Dépendances | Travaux restants | Critères de validation |
|---|---|---|---|---|---|
| 1.1 | Réception des agents et Skills | En attente de validation | — | Constater leur chargement automatique dans une session ouverte dans le dépôt ; réessayer les fiches corrigées | Les 8 agents et 12 Skills apparaissent d'eux-mêmes dans une session neuve ; chaque demande piège est refusée |
| 1.2 | Pull Request n° 1 (mémoire technique, tests automatiques) | En attente de validation | Décision du propriétaire ; période d'observation jusqu'au 8 décembre | Fusion après accord | 13 tests et 2 contrôles au vert sur la version exacte ; accord écrit nommant la version |
| 1.3 | SIGMA TEST | Bloqué | Création du Worker `sigma-test` dans Cloudflare par le propriétaire (étape 1 déjà expliquée) | Secrets séparés, connexion Google d'essai, données et comptes fictifs, contrôle de l'isolation | Adresse de test avec bandeau ; base, secrets, comptes et fichiers distincts de la production ; aucun envoi réel possible |
| 1.4 | Protection de la branche `main` | Validé (principe) | 1.2 fusionnée | Activer les règles décrites dans `procedures/protection-github.md` | Une version poussée directement sur `main` est refusée ; fusion impossible si un test échoue |
| 1.5 | Séparation « fusionner » / « mettre en production » (branche `production`) | En attente de validation | 1.4 ; réglages Cloudflare et GitHub Pages par le propriétaire ; hors période d'observation | Créer la branche, changer les deux réglages, protéger | Fusionner dans `main` ne publie plus rien ; seule la fusion vers `production` publie |
| 1.6 | Sauvegarde indépendante des données | À faire | 1.3 ; choix du stockage par le propriétaire (aucune dépense sans accord) | Proposition détaillée, développement de l'export chiffré, journal des sauvegardes | Une sauvegarde est produite, datée, vérifiable par empreinte, hors de la base |
| 1.7 | Essai de restauration | À faire | 1.3 et 1.6 | Développer la commande réservée à la Direction ; essai complet dans SIGMA TEST | Table abîmée volontairement puis restaurée ; comptages identiques avant et après ; durée mesurée |
| 1.8 | Connexion Google des comptes hors organisation (chef de chantier) | Bloqué | Création par le propriétaire d'une adresse @ de l'organisation pour chaque chef | Recréer le compte Chef avec cette adresse, connecter la tablette | Le chef se connecte sur la tablette ; profil « Chef de chantier » ; plus d'erreur de synchronisation |

## Priorité 2 — Moteur proactif

| N° | Tâche | Statut | Dépendances | Travaux restants | Critères de validation |
|---|---|---|---|---|---|
| 2.1 | Briefings programmés | En production | — | — | — |
| 2.2 | Observation de sept jours (2 au 8 décembre) | En cours | Captures de la rubrique « Consommation et coûts SIGMA » par le propriétaire | Bilan le 9 décembre | Bilan remis : réussites, oublis, doublons, retards, interruptions, reprises, consommation, coûts, limites |
| 2.3 | Alertes à quatre niveaux | À faire | Aucune pour le développement en branche ; 1.3 pour les essais ; fin de 2.2 pour la mise en ligne | Règles par profil, seuils, dédoublonnage, regroupement, report, « traité », clôture automatique, historique | Chaque règle produit la bonne alerte au bon profil, une seule fois ; tests automatiques ; essais dans SIGMA TEST |
| 2.4 | Rappels J-1, J, J+1, J+3, J+7 | À faire | 2.3 ; plage horaire du traitement programmé (point P3) | Calendrier des rappels, passage programmé adapté | Chaque rappel part au bon jour, sans doublon ; tient dans l'offre gratuite |
| 2.5 | Remontée à la Direction des alertes critiques non traitées | À faire | 2.3 | Délais de remontée, surveillance 7 jours sur 7 | Une alerte critique non traitée dans le délai arrive à la Direction, une fois |

## Priorité 3 — Chef de chantier

| N° | Tâche | Statut | Dépendances | Travaux restants | Critères de validation |
|---|---|---|---|---|---|
| 3.1 | Maquettes (six écrans) | Validé | — | — | — |
| 3.2 | Étape 1 : profil, chantiers affectés, contrôle par le serveur | En production | — | — | — |
| 3.3 | Étape 2 : écran dédié, instructions du conducteur | En production | 1.8 pour l'essai réel sur tablette | Retour d'usage du chef | Écran utilisé sur le chantier sans défaut signalé |
| 3.4 | Pointage des salariés | À faire | Décision : pointage par équipe ou par personne (donnée personnelle) ; 1.3 | Table, droits, écran, validation par le conducteur | Le chef pointe ses chantiers seulement ; aucun salaire ; le conducteur voit et valide |
| 3.5 | Rapport journalier, saisie vocale | À faire | 3.4 | Écran, dictée, envoi au conducteur | Rapport dicté, relu, envoyé ; visible par le conducteur et la Direction |
| 3.6 | Photos dans les rapports | À faire | Activation de R2 par le propriétaire (accord) ; 3.5 | Stockage privé, empreinte, compression réglable, table centrale des fichiers | Photo prise sur tablette, retrouvée dans le rapport, jamais publique |
| 3.7 | Suivi du matériel et des livraisons | À faire | — | Réception d'une livraison, signalement de panne, demande de commande (jamais passée automatiquement) | Une demande du chef arrive au responsable ; aucune commande sans validation |
| 3.8 | Planning et instructions | En production (lecture) | — | Plans en plein écran, accusé de lecture des instructions | Le chef voit son planning et ses plans ; le conducteur voit ce qui a été lu |
| 3.9 | Communication chef ↔ conducteur ↔ Direction | À faire | 3.4 à 3.7 ; 1.8 | Essai croisé sur trois postes | Une instruction, un rapport et une alerte font l'aller-retour entre les trois profils |
| 3.10 | Terrain : hors connexion, notifications | À faire | 3.4 à 3.7 | À étudier puis tester réellement avant toute annonce | Fonctionnement prouvé sur la tablette, sinon non annoncé |

## Priorité 4 — Secrétaire de direction

Les cinq maquettes sont **validées** (3 décembre 2026) : accueil, gestion analytique, compte prorata, personnel, suivi administratif des chantiers. Identité graphique, couleurs, avatar, menu et organisation des fenêtres sont à conserver ; les maquettes ne sont pas à refaire. Ordre de développement validé : 1 interface, 2 permissions et analytique, 3 communication, 4 suivi administratif des chantiers, 5 personnel et pointages, 6 compte prorata, 7 tests complets.

| N° | Tâche | Statut | Dépendances | Travaux restants | Critères de validation |
|---|---|---|---|---|---|
| 4.1 | Cinq maquettes | Validé | — | — | — |
| 4.2 | Ancien écran d'accueil du profil | En production | — | Remplacé par 4.3 à sa mise en ligne | — |
| 4.3 | Étape 1 — Nouvelle interface d'accueil (1920 × 1080, sans défilement général) | En test | Accord du propriétaire pour la mise en ligne ; 1.3 pour l'essai réel | Recherche, météo et thème dans l'en-tête ; les fenêtres Personnel, Prorata, Échéances et les entrées Facturation, Chantiers, Appels d'offres s'allumeront avec leurs modules | Huit fenêtres visibles sans défilement en 1920 × 1080 ; briefing, assistant vocal et notifications utilisables ; données réelles seulement ; les autres profils inchangés |
| 4.4 | Étape 2 — Permissions et gestion analytique : droits séparés, circuit de validation, fenêtre indépendante, filtres par chantier, fournisseur, période, statut, recherche par numéro | En test | 1.3 pour l'essai avec de vraies factures ; accord pour la mise en ligne | Écarts restants avec la maquette n° 2 : import depuis les mails et depuis les dossiers, proposition de Sigma à accepter ou refuser, justificatif joint, échéance et TVA affichées | Tests automatiques des accès interdits par profil ; une facture à la ventilation incomplète ne peut pas être soumise ; la secrétaire ne voit ni marché ni budget |
| 4.10 | Étape 3 — Communication interne : messages, tâches, demandes de documents | En test | Accord pour la mise en ligne | Envoi direct par un chef de chantier (avec 3.7) ; essai entre postes réels | Elle envoie, le destinataire est prévenu et répond ; un profil sans le droit est refusé par le serveur |
| 4.8 | Étape 4 — Suivi administratif des chantiers : marchés, avenants, ordres de service, assurances et attestations, agréments, délégations de paiement, PPSPS, OPR, réception, réserves, DOE, DGD, retenues de garantie (dates prévue et effective), échéances, historique, liens Drive, liste personnalisable par chantier | En test | 1.3 pour l'essai sur une vraie base ; accord pour la mise en ligne ; alertes et rappels (2.3, 2.4) pour les relances automatiques | Relances automatiques par le moteur proactif (les échéances sont déjà calculées côté serveur) ; modification du modèle de liste à l'écran pour la Direction ; montants des retenues de garantie (non enregistrés) | Test automatique des accès par profil, des échéances et des liens ; fenêtre indépendante conforme à la maquette n° 5 ; aucun envoi : le texte de relance est seulement préparé |
| 4.13 | Conducteur en gestion analytique : chantiers autorisés, livraisons, erreur ou contestation, proposition d'affectation, observations transmises à la secrétaire et à la Direction | En test | Accord pour la mise en ligne ; 1.3 | Essai entre postes réels | Il ne voit que ses chantiers autorisés ; sa proposition n'est jamais appliquée d'office ; aucun accès aux marges ni aux paiements ; tests à l'appui |
| 4.14 | Architecture Google Drive (huit Drives partagés) | En attente de validation | Fin de la réorganisation Workspace ; validation des autorisations Google | Voir `architecture-google-drive.md` ; rien n'est développé | Décision sur l'accès personne par personne ; essai de recherche dans SIGMA TEST |
| 4.6 | Étape 5 — Personnel : pointage individuel avec saisie groupée, salariés et intérimaires, plusieurs chantiers par jour, heures supplémentaires, samedi travaillé, congés, absences, intempéries, paniers, trajets et transport, zones configurables, historique et corrections, documents et habilitations, export des variables de paie | À faire | 3.4 (pointages des chefs) ; décision de conservation des données personnelles | Tables, droit `personnel_admin` branché, écran d'après la maquette n° 4 | Aucun calcul de salaire ; export pour le comptable ; données visibles des seuls profils autorisés ; toute correction tracée |
| 4.7 | Étape 6 — Compte prorata : marchés et avenants, taux par entreprise et par lot, appels de fonds, règlements et dépenses, solde, justificatifs, relances et attestations, bilan et clôture, exports Excel et PDF | Bloqué | Modèles SIGNATURE à transmettre par le propriétaire | Tout le module, d'après la maquette n° 3 et les modèles | Calcul conforme au modèle sur un chantier d'essai ; aucun taux non confirmé appliqué |
| 4.11 | Brancher côté serveur les droits factures, administratif, documents et personnel | À faire | 4.8, 4.6 : fait avec chaque module | — | Chaque route nouvelle refuse un profil sans le droit ; test à l'appui |
| 4.12 | Étape 7 — Tests complets du dashboard Administratif | À faire | 4.3 à 4.7 ; 1.3 | Scénarios complets dans SIGMA TEST | Chaque scénario réussi par profil ; aucun écart avec les maquettes validées non signalé |
| 4.9 | Installation sur le poste de la secrétaire (Windows, version actuelle) | En cours | Aucune | Installation par le propriétaire ; liaison Google des mails et de l'agenda | Icône sur le bureau, fenêtre indépendante, profil « Secrétaire de direction » |

## Priorité 5 — Validation générale

| N° | Tâche | Statut | Dépendances | Travaux restants | Critères de validation |
|---|---|---|---|---|---|
| 5.1 | Essais des quatre profils | À faire | Priorités 3 et 4 ; 1.3 | Scénarios par profil, trois tailles d'écran | Chaque scénario réussi dans SIGMA TEST puis en production |
| 5.2 | Essais des permissions | En cours | — | Compléter les cinq tests sans vérification (point T1) ; essais à l'écran | Chaque droit retiré volontairement fait échouer un test |
| 5.3 | Communication entre les postes | À faire | 3.9 | Essai croisé complet | Voir 3.9, étendu à la secrétaire |
| 5.4 | Synchronisation des données | À faire | 5.1 | Deux postes modifient la même liste | Aucune perte, aucun écrasement silencieux |
| 5.5 | Installation sur les postes | À faire | 1.8 ; 5.1 | Notice par profil, installation accompagnée | Chaque collaborateur connecté avec son compte et son profil |

## Hors priorités, en réserve

Centre de maintenance · Google Drive (compte dédié) · migration des factures vers R2 · localisation européenne. Aucun ne démarre sans demande du propriétaire.

## Défauts connus à traiter au passage

Voir `points-a-traiter.md`. À traiter avec la tâche qui les touche : S1 et S2 avec 4.4 ; P3 avec 2.4 ; D1 (PDF effacé avec la facture) dès que possible, sur décision.
