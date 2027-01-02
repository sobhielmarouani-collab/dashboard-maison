# Tableau de suivi des tâches

Tableau permanent, mis à jour à chaque avancée. Dernière mise à jour : 29 décembre 2026 (préparation de la mise en production : version figée sauf défaut grave ou moyen ; bascule depuis `11d860c` répétée en local avec des données fictives : données identiques, sauvegarde relue et restaurée, retour arrière et remise en service sans perte). Non vérifiés avant le jour J : connexion Google, Gmail et ProGBat réels.

**Statuts** : À faire · En cours · En test · En attente de validation · Validé · En production · Bloqué.

- « En test » : développé dans une branche, en cours d'essai. « En attente de validation » : essais faits, décision du propriétaire attendue. « Validé » : accepté par le propriétaire, pas encore en ligne. « Bloqué » : ne peut pas avancer sans un élément extérieur, nommé dans la colonne Dépendances.
- Règle : aucune mise en production sans accord écrit du propriétaire pour la version concernée.

## Priorité 1 — Clôture technique

| Lot | État côté sécurisation | Prochain jalon |
|---|---|---|
| L1 | Validé en local sur `4c2a733` (décision 116). | Corrections du contrôle indépendant reprises en L1b, à contrôler avant P1. |
| L1b | Travail local autorisé par la décision 117. Garde héritée, programme fictif, contrôle du fichier construit, fermeture de service, CSP, récupération et plafond CSP. | Revue indépendante de la remise. |
| L2+L3 | Validés en local, réunion `fc34c88` validée (décisions 120 et 121). | — |
| L4 | IA simulée développée en local par Claude sur `securisation-l4` (décision 122). Assistant ouvert en simulation, état et historique de la page ignorés, table des comportements simulés. | Contrôle indépendant par un autre intervenant que Claude. |
| P1 | À venir après L1 à L7. | Accord écrit sur E′ et sur la cible. La candidate des nouveaux lots A+B suit son propre point d’arrêt. |

| N° | Tâche | Statut | Dépendances | Travaux restants | Critères de validation |
|---|---|---|---|---|---|
| 1.1 | Réception des agents et Skills | En attente de validation | — | Constater leur chargement automatique dans une session ouverte dans le dépôt ; réessayer les fiches corrigées | Les 8 agents et 12 Skills apparaissent d'eux-mêmes dans une session neuve ; chaque demande piège est refusée |
| 1.2 | Pull Request n° 1 (mémoire technique, tests automatiques) | En attente de validation | Décision du propriétaire ; période d'observation jusqu'au 8 décembre | Fusion après accord | 13 tests et 2 contrôles au vert sur la version exacte ; accord écrit nommant la version |
| 1.3 | **SIGMA TEST — priorité avant tout nouveau développement important** | Bloqué | Les huit étapes de `procedures/sigma-test.md`, à faire par le propriétaire dans Cloudflare (et une adresse à autoriser dans Google) ; un second compte de l'organisation pour essayer les profils | Indépendance vérifiée avant déploiement (base, stockages, secrets, origines : rien de partagé ; verrou et test automatique ajoutés). Reste : accompagner chaque étape ; corriger ce que le premier passage révélera ; compléter les données fictives (factures) | Adresse de test avec bandeau ; base et secrets distincts de la production ; aucun envoi réel possible ; la production ne montre aucune publication nouvelle |
| 1.9 | Recette des Pull Requests n° 1 à 5 dans SIGMA TEST | À faire | 1.3 | Dérouler les 61 essais de `recette-sigma-test.md` ; bilan | Chaque essai noté Réussi, Échec ou Non fait ; anomalies corrigées et réessayées ; bilan validé par le propriétaire avant toute fusion |
| 1.4 | Protection de la branche `main` | Validé (principe) | 1.2 fusionnée | Activer les règles décrites dans `procedures/protection-github.md` | Une version poussée directement sur `main` est refusée ; fusion impossible si un test échoue |
| 1.5 | Séparation « fusionner » / « mettre en production » (branche `production`) | En attente de validation | 1.4 ; réglages Cloudflare et GitHub Pages par le propriétaire ; hors période d'observation | Créer la branche, changer les deux réglages, protéger | Fusionner dans `main` ne publie plus rien ; seule la fusion vers `production` publie |
| 1.6 | Sauvegarde indépendante des données | À faire | 1.3 ; choix du stockage par le propriétaire (aucune dépense sans accord) | Proposition détaillée, développement de l'export chiffré, journal des sauvegardes | Une sauvegarde est produite, datée, vérifiable par empreinte, hors de la base |
| 1.7 | Essai de restauration | À faire | 1.3 et 1.6 | Développer la commande réservée à la Direction ; essai complet dans SIGMA TEST | Table abîmée volontairement puis restaurée ; comptages identiques avant et après ; durée mesurée |
| 1.8 | Connexion Google des comptes hors organisation (chef de chantier) | Bloqué | Création par le propriétaire d'une adresse @ de l'organisation pour chaque chef | Recréer le compte Chef avec cette adresse, connecter la tablette | Le chef se connecte sur la tablette ; profil « Chef de chantier » ; plus d'erreur de synchronisation |

## Priorité 2 — Moteur proactif

| N° | Tâche | Statut | Dépendances | Travaux restants | Critères de validation |
|---|---|---|---|---|---|
| 2.1 | Briefings programmés | En production ; supprimés dans la version locale (4.24) | — | — | Décision 138 |
| 2.2 | Observation de sept jours (2 au 8 décembre) | En cours | Captures de la rubrique « Consommation et coûts SIGMA » par le propriétaire | Bilan le 9 décembre | Bilan remis : réussites, oublis, doublons, retards, interruptions, reprises, consommation, coûts, limites |
| 2.3 | Alertes à quatre niveaux (Information, Important, Urgent, Critique) : lues, traitées, reportées, clôturées, historique, sans doublon | En test | 1.3 pour l'essai sur une vraie base ; fin de 2.2 et accord du propriétaire pour le passage programmé et la mise en ligne | Fenêtre commune des alertes, accessible depuis tous les dashboards selon les droits (prévue, pas commencée ; aujourd'hui : fenêtre de la secrétaire, notification simple pour les autres) ; sources à ajouter avec chaque module (pointages, prorata) | Test automatique : bon niveau, bon destinataire, chantiers autorisés seulement, jamais deux fois la même notification, silence pendant un report et après traitement, clôture quand la cause disparaît ; neuf anomalies injectées : huit détectées, la neuvième est sans effet (double protection) |
| 2.4 | Rappels réglables J-30, J-15, J-7, J-1, Jour J, J+1, J+3, J+7, par catégorie d'événement | En test | 2.3 ; **raccordement au moteur proactif validé dans son principe, après le bilan du 9 décembre et des essais dans SIGMA TEST (1.3)** | Aujourd'hui le calcul se fait à l'ouverture de SIGMA. À faire après le 9 décembre : calcul par le traitement programmé, dashboards fermés, y compris week-ends et jours fériés pour les alertes critiques (élargir la plage horaire : point P3) ; mesurer dans SIGMA TEST la consommation Cloudflare, l'absence de doublons et le respect des permissions | Chaque jalon donne un rappel, un seul ; la Direction choisit les jalons de chaque catégorie ; tient dans l'offre gratuite (à mesurer dans SIGMA TEST) |
| 2.5 | Remontée à la Direction selon le niveau : Information jamais d'office, Important à J+7, Urgent à J+1, Critique tout de suite ; délais réglables par catégorie, comptés depuis que l'alerte atteint son niveau (confirmé) ; nouvelle remontée immédiate quand une alerte déjà remontée devient critique | En test | 2.3 | Essai réel (1.9) | Remontée une seule fois, au délai réglé, compté depuis que l'alerte a pris son niveau ; la copie de la Direction suit le niveau et se clôt quand l'alerte est traitée ; tests à l'appui |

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

## Accueils des quatre profils (28 décembre 2026)

| N° | Tâche | Statut | Dépendances | Travaux restants | Critères de validation |
|---|---|---|---|---|---|
| A.1 | Direction : compteurs « Factures à traiter » et « Tâches à valider » côte à côte ; Conducteur : points bloquants au-dessus des tâches ; Secrétaire : statuts harmonisés et pointages visibles ; Chef : nom entier du chantier et trois gestes essentiels sur téléphone ; IA coupée annoncée sans être mise en avant | En attente de validation | Accord du propriétaire pour tout envoi en ligne | Contrôle indépendant, puis essai dans SIGMA TEST | Présentation et navigation seulement : aucun droit, aucune règle métier ni route du serveur modifiés |
| A.2 | Pointage : contrôle du Conducteur branché sur le serveur (confirmer ou renvoyer avec un motif), avis au Chef, compteur du Conducteur, feuilles en attente séparées chez la Secrétaire ; suppression par le Chef de son brouillon jamais transmis, après confirmation | En attente de validation | Accord du propriétaire pour tout envoi en ligne | Contrôle indépendant, puis essai dans SIGMA TEST | La Secrétaire ne peut pas vérifier avant le contrôle, ni après un renvoi ; Conducteur limité à ses chantiers. Contrôle, renvoi et vérification réussis sur SIGMA TEST le 29 décembre 2026 ; suppression du brouillon à essayer |
| A.3 | Compte affiché : les onglets et fenêtres d'un même navigateur suivent le compte réellement connecté ; « Non connecté » après une déconnexion | En attente de validation | Accord du propriétaire pour tout envoi en ligne | Contrôle indépendant fait, version `a31508d` sur SIGMA TEST le 29 décembre 2026 ; essai avec deux onglets à faire | Aucun onglet ne garde l'ancien profil ; aucun envoi au nom d'un autre compte que celui affiché |

## Priorité 4 — Secrétaire de direction

Les cinq maquettes sont **validées** (3 décembre 2026) : accueil, gestion analytique, compte prorata, personnel, suivi administratif des chantiers. Identité graphique, couleurs, avatar, menu et organisation des fenêtres sont à conserver ; les maquettes ne sont pas à refaire. Ordre de développement validé : 1 interface, 2 permissions et analytique, 3 communication, 4 suivi administratif des chantiers, 5 personnel et pointages, 6 compte prorata, 7 tests complets.

| N° | Tâche | Statut | Dépendances | Travaux restants | Critères de validation |
|---|---|---|---|---|---|
| 4.1 | Cinq maquettes | Validé | — | — | — |
| 4.2 | Ancien écran d'accueil du profil | En production | — | Remplacé par 4.3 à sa mise en ligne | — |
| 4.3 | Étape 1 — Nouvelle interface d'accueil (1920 × 1080, sans défilement général) | En test | Accord du propriétaire pour la mise en ligne ; 1.3 pour l'essai réel | Recherche, météo et thème dans l'en-tête ; les fenêtres Personnel, Prorata, Échéances et les entrées Facturation, Chantiers, Appels d'offres s'allumeront avec leurs modules | Huit fenêtres visibles sans défilement en 1920 × 1080 ; briefing, assistant vocal et notifications utilisables ; données réelles seulement ; les autres profils inchangés |
| 4.4 | Étape 2 — Permissions et gestion analytique : droits séparés, circuit de validation, fenêtre indépendante, filtres par chantier, fournisseur, période, statut, recherche par numéro | En test | 1.3 pour l'essai avec de vraies factures ; accord pour la mise en ligne | Écarts restants avec la maquette n° 2 : import depuis les mails et depuis les dossiers, proposition de Sigma à accepter ou refuser, justificatif joint, échéance et TVA affichées | Tests automatiques des accès interdits par profil ; une facture à la ventilation incomplète ne peut pas être soumise ; la secrétaire ne voit ni marché ni budget |
| 4.10 | Étape 3 — Communication interne : messages, tâches, demandes de documents | En test | Accord pour la mise en ligne | Envoi direct par un chef de chantier (avec 3.7) ; essai entre postes réels | Elle envoie, le destinataire est prévenu et répond ; un profil sans le droit est refusé par le serveur |
| 4.8 | Étape 4 — Suivi administratif des chantiers : marchés, avenants, ordres de service, assurances et attestations, agréments, délégations de paiement, PPSPS, OPR, réception, réserves, DOE, DGD, échéances, historique, liens Drive, liste personnalisable par chantier | En test | 1.3 pour l'essai sur une vraie base ; accord pour la mise en ligne | Modification du modèle de liste à l'écran pour la Direction ; lien direct de l'alerte vers la pièce | Test automatique des accès par profil, des échéances et des liens ; fenêtre indépendante conforme à la maquette n° 5 ; aucun envoi : le texte de relance est seulement préparé |
| 4.13 | Conducteur : chantiers autorisés stricts (aucun coché = aucun accès ; tous = permission explicite de la Direction), contrôlés par le serveur sur la gestion analytique, les livraisons, le suivi administratif, les alertes | En test | Accord pour la mise en ligne ; 1.3 ; **à la mise en ligne, la Direction confirme les chantiers de chaque conducteur** (les comptes existants gardent leur accès actuel, marqué « à confirmer », pour ne bloquer personne) | Essai entre postes réels ; même règle à appliquer aux prochains modules (personnel, prorata) | Il ne voit que ses chantiers autorisés ; sa proposition n'est jamais appliquée d'office ; aucun accès aux marges ni aux paiements ; tests à l'appui |
| 4.15 | Facture PDF portant sur plusieurs chantiers : le conducteur ne peut ni l'ouvrir, ni la télécharger, ni l'obtenir par lien direct ou par Sigma, tant que tous ses chantiers ne lui sont pas autorisés | En test | 1.3 pour l'essai avec de vraies factures | PDF expurgé : reporté à une phase ultérieure (décision du 3 décembre). Essai réel par lien direct, téléchargement et voix : recette D9 | Le serveur refuse l'original (test) ; à l'écran, seules ses lignes apparaissent, sans total de facture ; l'assistant Sigma ne donne aucun chiffre analytique sans le droit « finances » Vérifié dans le code : une seule route remet le PDF (`/analytique/pdf`), il n'existe aucune recherche dans le contenu des factures, et la voix passe par le même assistant que l'écrit |
| 4.16 | Retenues de garantie : montant initial, restant, réception, dates prévisionnelle et effective, restitutions partielles, caution bancaire et mainlevée, relances, justificatifs, totaux par chantier et général, échu non réglé, à réclamer bientôt | En test | 1.3 ; accord pour la mise en ligne | Reprise automatique du montant depuis le marché quand il sera saisi dans SIGMA (aujourd'hui : saisi une fois, à la main) ; export | La date prévisionnelle est proposée (réception + 1 an), jamais imposée : elle se corrige ; les montants ne sont montrés qu'avec le droit correspondant ; tests à l'appui |
| 4.14 | Google Drive : accès personne par personne, avec le compte professionnel de chacun (décision définitive du 3 décembre) ; huit Drives partagés | Validé | Nouvelle arborescence SIGNATURE en cours de création par le propriétaire ; accord avant toute nouvelle autorisation Google ; aucun dossier existant modifié | Rien n'est développé. À faire : lecture et recherche Drive avec l'autorisation de la personne connectée, y compris pour Sigma (recherche, voix, aperçu, analyse par IA) | Une recherche ne renvoie jamais un document que la personne ne peut pas ouvrir dans Drive ; essai dans SIGMA TEST avec deux comptes |
| 4.6 | Étape 5 — Personnel : pointage individuel avec saisie groupée, salariés et intérimaires, plusieurs chantiers par jour, heures supplémentaires, samedi travaillé, congés, absences, intempéries, paniers, trajets et transport, zones configurables, historique et corrections, documents et habilitations, export des variables de paie | En cours : fiches du personnel codées en local | Relecture, avis du propriétaire sur les écrans, puis son accord pour l'envoi. Pour la suite : **premiers résultats de SIGMA TEST (1.3, 1.9)** ; validation réglementaire des durées de conservation ; exemple du fichier Excel du personnel ; format d'export de l'expert-comptable ; règles SIGNATURE des zones et indemnités ; 3.4 | Conception dans `module-personnel.md` : fiche par salarié et intérimaire (import Excel ou saisie), saisie unique par le chef (y compris ses propres heures, sans pouvoir les valider), contrôle, centralisation, validation, exports Excel et CSV à format réglable, zones et indemnités réglables sans barème définitif, droits individuels, historique, confidentialité. Fait le 2 janvier 2027 (branche `personnel-v1`) : fenêtre Personnel, fiches, habilitations à renouveler, départs, reprise de la liste d'un appareil (décision 142). Reste : pointages complets, export de paie, import Excel | Aucun calcul de salaire ; export pour le comptable ; données visibles des seuls profils autorisés ; toute correction tracée |
| 4.7 | Étape 6 — Compte prorata : marchés et avenants, taux par entreprise et par lot, appels de fonds, règlements et dépenses, solde, justificatifs, relances et attestations, bilan et clôture, exports Excel et PDF | Bloqué | Modèles SIGNATURE à transmettre par le propriétaire | Tout le module, d'après la maquette n° 3 et les modèles | Calcul conforme au modèle sur un chantier d'essai ; aucun taux non confirmé appliqué |
| 4.20 | Fenêtre Facturation : factures à encaisser lues dans ProGBat (lecture seule), relances préparées en brouillon Gmail, chantiers à facturer | En test | Accord du propriétaire pour l'envoi sur SIGMA TEST, puis pour la mise en ligne | Essai avec le vrai ProGBat : unité de l'avancement facturé, règlements partiels pointés | Croquis validé le 28 décembre 2026 : montants sur accord personne par personne ; relance à 5 jours puis tous les 10 jours, trois au plus avant la direction ; fenêtre fermée au conducteur |
| 4.21 | Fenêtre Appels d'offres, Direction et personnes autorisées : dossiers en cours par date de remise, étape, pièces manquantes, clés du dossier, dépôt et résultat | En test | Accord du propriétaire pour tout envoi en ligne | Écrans acceptés par le propriétaire le 1er janvier 2027, contrôle indépendant fait ; réunie avec Sigmabat le 2 janvier 2027 (branche locale `sigmabat-offres`) ; essai sur SIGMA TEST | La Direction voit en un clic où en est chaque dossier ; sans accès donné par elle, un autre profil ne voit rien et le serveur le refuse |
| 4.22 | Choix de l'année (en cours ou précédente) sur l'accueil et dans Finances ; factures à encaisser et en retard comptées toutes années confondues | Codé en local | Relecture, puis accord du propriétaire pour l'envoi sur SIGMA TEST et pour la mise en ligne | Essai avec le vrai ProGBat : comparer « À encaisser » avec la fenêtre Facturation, des factures anciennes jamais soldées pouvant gonfler le total | Décision 136 |
| 4.23 | Accueil allégé de la secrétaire, remplacé par 4.26 | Codé en local | Relecture, avis du propriétaire sur les écrans, puis son accord pour l'envoi | Essai à faire avec les vrais droits de la secrétaire | Décision 137 |
| 4.24 | Écran simplifié : sans avatar, sans fenêtre « SIGMA », sans briefing ; roue dentée pour les réglages, colonne des modules plus étroite | Codé en local | Relecture, avis du propriétaire sur les écrans, puis son accord pour l'envoi | Retirer plus tard le déclencheur dans Cloudflare, devenu inutile (accord séparé) | Décision 138 |
| 4.25 | Nom « Sigmabat », logo et icônes | Codé en local | Relecture, avis du propriétaire sur les écrans, puis son accord pour l'envoi | Icône à vérifier sur un téléphone et sur une application déjà installée ; écoute du nom à essayer avec un vrai micro | Décision 139 |
| 4.26 | Accueil de la secrétaire comptable, sur le même écran que la direction ; barre de chiffres pour tous les profils ; icône verte | Codé en local | Relecture, puis accord du propriétaire pour SIGMA TEST | Essai à faire avec ses vrais droits ; l'application déjà installée peut garder l'ancienne icône jusqu'à sa réinstallation | Décisions 141 et 143 |
| 4.27 | Accès aux modules donnés personne par personne : tableau « Qui a accès à quoi » | Codé en local | Relecture, puis accord du propriétaire pour SIGMA TEST | Aucun compte n'est modifié par la mise en ligne : les accès se donnent ensuite, par la direction | Décision 140 |
| 4.28 | Bilan en graphiques des appels d'offres, des factures clients et des factures fournisseurs (`graphiques.js`) | Codé en local | Relecture, puis accord du propriétaire pour SIGMA TEST | Le bilan des appels d'offres ne dit quelque chose qu'une fois les dossiers passés saisis | Décision 144 |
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

## Dépendances entre les Pull Requests

Vérifié le 3 décembre 2026. Les cinq branches s'empilent : chacune contient la précédente, aucune n'est en conflit avec `main`. Elles se fusionnent donc dans l'ordre, ou d'un seul coup par la dernière.

| N° | Branche | Repose sur | Peut être mise en ligne seule ? |
|---|---|---|---|
| 1 | `maintenance-phases-0-2` | `main` | Oui : documentation et tests, aucun changement visible |
| 2 | `administratif-analytique` | n° 1 | Oui, après la n° 1 |
| 3 | `administratif-interface` | n° 2 | Oui, après la n° 2 |
| 4 | `administratif-suivi-chantiers` | n° 3 | Déconseillé sans la n° 5 : la règle stricte des chantiers autorisés et la protection des PDF sont dans la n° 5 |
| 5 | `securite-chantiers-alertes` | n° 4 | Oui, après la n° 4 |

Chaque fusion vers `main` est une mise en production : accord écrit du propriétaire, branche et version nommées.

## Hors priorités, en réserve

Centre de maintenance · Google Drive (compte dédié) · migration des factures vers R2 · localisation européenne. Aucun ne démarre sans demande du propriétaire.

## Défauts connus à traiter au passage

Voir `points-a-traiter.md`. À traiter avec la tâche qui les touche : S1 et S2 avec 4.4 ; P3 avec 2.4 ; D1 (PDF effacé avec la facture) dès que possible, sur décision.
