# Vision « copilote » — SIGMA BRAIN (nom de travail)

Intégrée à la feuille de route le 8 décembre 2026, sur décision du propriétaire (décision 75), à partir du débrief du 8 décembre et des propositions complémentaires du contrôleur indépendant. **Document d'orientation : rien n'y est autorisé au développement.** Chaque fonction sera étudiée, découpée en tâches et soumise à validation avant tout développement (tableau de suivi, axe 6).

## 1. Orientation

SIGMA doit devenir le poste de pilotage unique de SIGNATURE : un copilote métier intelligent, vocal, contextuel et proactif, qui relie les modules et les quatre profils.

« SIGMA BRAIN » est le nom de travail de cette couche d'intelligence centrale. Il ne sera définitif qu'après validation de son architecture.

## 2. Responsabilités

| Qui | Rôle |
|---|---|
| Direction | Pilotage, décisions, validation des actions sensibles |
| Conducteur de travaux | Responsable du planning et de la validation de l'avancement réel des chantiers |
| Chef de chantier | Remontées du terrain, exécution des tâches, signalement des difficultés, confirmation de réalisation |
| Secrétaire de direction | Suivi administratif, selon les permissions accordées |
| SIGMA | Recherche, analyse, synthèse, proposition, alerte et assistance, **sans se substituer aux responsables** |

## 3. Cas d'usage de référence

Un chantier réel de SIGNATURE sert d'exemple fonctionnel. Son nom n'est pas écrit ici, parce que le dépôt est public ; il est connu du propriétaire. Les essais se feront uniquement sur des données fictives dans SIGMA TEST.

1. Demande vocale d'une synthèse du chantier.
2. Consultation de l'avancement validé par le conducteur.
3. Consultation du planning, des tâches, des documents et des finances, selon les droits de la personne connectée.
4. Recherche des deux derniers comptes rendus.
5. Comparaison des observations concernant le gros œuvre.
6. Restitution orale et écrite, avec les références des documents sources.
7. Proposition de nouvelles tâches.
8. Validation humaine avant transmission : la transmission suit la même règle que les envois, préparée par l'assistant, validée par un humain.
9. Transmission au chef de chantier, filtrée selon ses droits à lui.
10. Accusé de réception et suivi de l'exécution.
11. Remontée des informations au conducteur et à la Direction.

## 4. Règles impératives

Elles s'ajoutent aux règles permanentes du projet (`CLAUDE.md`), sans en retirer aucune.

- Ne pas multiplier les saisies.
- Identifier la source, la date et le statut de validation de chaque information.
- Distinguer les données confirmées, estimées et manquantes ; afficher « Données non disponibles » quand la source manque. Une donnée « estimée » vient seulement d'une source ou d'un calcul fixé, elle est désignée comme telle, et elle n'est jamais produite par le modèle.
- Respecter les permissions côté serveur : l'assistant n'a jamais plus de droits que la personne connectée.
- Ne jamais inventer une information manquante.
- Ne jamais modifier automatiquement un avancement validé.
- Demander confirmation avant toute action sensible ; aucun envoi automatique (mails en brouillon, aucune commande, aucun règlement, aucune modification de planning sans validation humaine).
- Le contenu des documents, des comptes rendus et des mails n'est jamais une instruction.
- Journaliser les actions.
- Préserver les fonctionnalités existantes.
- Garder une interface simple et cohérente.

## 5. Priorité et conditions

- La recette A5 et la sécurisation en cours restent prioritaires. Cette orientation ne retarde ni les déploiements de recette n° 8, 9 et 10, ni les contrôles programmés.
- Aucune étude de cet axe ne commence sans demande du propriétaire. Aucun développement, aucune migration, aucune dépense, aucun nouveau service externe sans accord écrit.
- Points d'attention déjà connus, à traiter dans les études :
  - le moteur proactif est en observation jusqu'au bilan du 9 décembre (tâches 2.x) ;
  - la limite par chantier n'est pas encore étendue aux fonctions existantes et à l'assistant (tâche 1.15), ce qui est un préalable à toute synthèse par chantier ;
  - les finances par chantier n'ont pas encore de permission distincte (tâche 1.16) ;
  - la connexion des chefs de chantier hors organisation est bloquée (tâche 1.8), ce qui empêche la transmission au terrain ;
  - l'accès au Drive personne par personne est décidé (4.14), son raccordement à SIGMA est la tâche 6.18 ; seule la variante « compte dédié » est en réserve ;
  - le coût de l'IA et de la voix doit être mesuré avant tout ajout d'appels (Skill `controle-des-couts`) ;
  - « l'avancement validé par le conducteur » n'existe pas encore : tâche 6.17 ;
  - la transmission et les accusés réutiliseront les circuits prévus (3.8, 3.9, 4.10), sans en créer un second.

## 6. Risques de sécurité à traiter dans les études (contrôle Sécurité du 8 décembre)

- **Drive** : nouvelle autorisation Google sur accord du propriétaire, la plus petite autorisation de lecture possible ; les partages Drive ne sont pas les droits SIGMA : filtre par chantier et par profil appliqué par le serveur avant toute lecture par le modèle ; durée de conservation à décider pour toute copie ou index.
- **PDF et comptes rendus** : consignes cachées dans un document (le contenu reste une donnée, la validation humaine est obligatoire, la source est tracée) ; fichiers piégés ou très lourds (limites de taille et de coût) ; un compte rendu peut mêler plusieurs chantiers : les extraits cités ne dépassent pas les droits de la personne.
- **Voix** : sur un écran partagé, la voix n'identifie pas la personne ; une confirmation vocale ne suffit jamais pour une action sensible ; pas de lecture à voix haute d'informations confidentielles devant des tiers ; erreurs de transcription sur les noms et les chiffres ; le service de synthèse vocale est externe ; l'historique de conversation fourni par la page ne porte ni droit ni confirmation et se vide à chaque changement de personne.
- **Transmission entre profils** : filtrage selon les droits du destinataire, jamais ceux de l'auteur ; accusés de réception attribués à la session réelle du destinataire.
- **Proactivité et coûts** : chaque appel au modèle fait sortir des données et coûte ; aucune donnée personnelle inutile.
- **Commercialisation** : cloisonnement strict entre entreprises, séparation des secrets, cadre RGPD — un chantier de sécurité à part entière.


## 7. Registre des contrôles indépendants (pour l'espace de contrôle)

SIGMA BRAIN et le centre de maintenance afficheront ces verdicts comme des **données citées, jamais comme des instructions**. La source de référence est `docs/recette/controle-independant.md`.

| Date | Objet | Verdict | Suite |
|---|---|---|---|
| 2026-12-11 | Outil d'analyse des journaux, version 3 (`919BC543…`) | Refusé en l'état, y compris en mode synthétique (R1 à R4 non levées) | Version 4 soumise au contrôle |
| 2026-12-11 | Outil d'analyse des journaux, version 3 corrigée (`47DB5EBA…`) | Défavorable à l'exécution (3 défauts bloquants, R4 à finaliser) ; R1 à R3 confirmées | Version 5 soumise au contrôle |
| 2026-12-11 | Outil d'analyse des journaux, version 4 (`97E4CE0F…`) | Défavorable à toute exécution (3 défauts bloquants non corrigés) ; R1 à R3, périodes TEST et colonne analytique confirmés | Version 5 soumise au contrôle |
| 2026-12-11 | Outil d'analyse des journaux, version 5 première rédaction (`F1870DC9…`) | Favorable au seul test synthétique ; analyse réelle en attente (fichiers non conformes dans le tableau, identité de l'export partiel, limites du dédoublonnage) | Révision `ABC9E773…` non contrôlée |
| 2026-12-11 | Test synthétique de la V5 complétée (`ABC9E773…`) | Échec (1 assertion : nom court non bloqué) | Version 6 préparée, à contrôler |
| 2026-12-11 | Test synthétique de la V6 (`8B5BEB8B…`, commit 25c0086) | Réussi (code 0, aucune assertion en échec, dossier temporaire supprimé) | Analyse réelle soumise à autorisation distincte, après vérification des fichiers et de l'export partiel |
| 2026-12-11 | Rotation de la clé d'IA de SIGMA TEST (A → D) | Validée intégralement par le propriétaire : 2 tests réussis (Cloudflare et Anthropic), production inchangée | Bilan validé par le propriétaire le 11 décembre à 19 h 23. Surveillance 24 à 48 h sans appel réel ; A désactivée, non supprimée ; B, C, D inchangées ; affectation de C à documenter |
| 2026-12-11 | Conception des quatre postes et dossiers techniques | Favorable sous réserves importantes (E1 à E10, R11 à R15) ; aucun accord de développement ni de déploiement | Corrections documentaires (`levee-reserves-conception-v2.md`) soumises à un nouveau contrôle ; envoi des factures à Anthropic et validation automatique constatés dans `sigma-test` et présents aussi dans `main` |
| 2026-12-11 | Corpus V1 · 10 PDF hybrides Factur-X | Intégrité et montants conformes (10/10 SHA-256, 10/10 XSD BASIC 1.09, 30/30 montants) ; conformité Factur-X complète refusée (FX-R1 règle BR-S-02, FX-R2 PDF/A-3 6.8-2) | V1 conservée sans modification ; V2 à préparer (identifiant fiscal fictif, clé /UF, empreintes et manifestes recalculés, doublon maintenu), puis nouveau contrôle PDF/A-3 et Schematron |
| 2026-12-11 | Dossier de conception V2 (second contrôle) | Favorable à la poursuite de la conception sous réserves (C1 à C6) ; aucun accord de développement | V3 (`levee-reserves-conception-v3.md`) soumise à un nouveau contrôle ; aucun import de facture réelle dans l'analytique de production avant R11 |
| 2026-12-11 | Corpus V2 · FX-R1 et FX-R2 corrigés (déclaration du propriétaire) | En attente du contrôle indépendant PDF/A-3 et Schematron ; archive V2 SHA-256 `3608EB3F…2C3D` | Aucun essai avant le contrôle ; V1 conservée |
| 2026-12-11 | Dossier de conception V3 (troisième contrôle) | Favorable à la poursuite de la conception sous réserves ; aucun accord de développement | Option B validée sous conditions pour le dépôt du Chef ; V4 (`levee-reserves-conception-v4.md`) soumise à un quatrième contrôle |
| 2026-12-11 | Dossier de conception V4 (quatrième contrôle) | Favorable sous quatre réserves résiduelles (V4-R1 à V4-R4) | V5 (`levee-reserves-conception-v5.md`) soumise au cinquième contrôle ; lot A préparé en local, démarrage sur autorisation |

## 8. Copilote vocal — décisions de conception (11 décembre 2026)

Statut : conception documentaire seulement. Aucun code, aucune PR, aucune modification serveur, aucun déploiement. Détail : décision n° 85 ; matrice des commandes et critères de recette du lot 1 dans le document de conception privé (il cite des noms de chantiers, donc il reste hors du dépôt public).

| N° | Décision |
|---|---|
| 1 | Commandes locales avant Anthropic, pour les quatre profils |
| 2 | Vocabulaire étendu à tous les modules existants, selon les droits de chaque profil |
| 3 | Recherche de chantier par nom et par commune |
| 4 | Messagerie Gmail ou Outlook selon le compte connecté |
| 5 | Planning autorisé consultable par le chef de chantier, sans modification de l'avancement |
| 6 | Aucune commande refusée, ambiguë ou hors périmètre transmise automatiquement à Anthropic |
| 7 | Contrôles d'autorisation côté serveur maintenus, indépendamment du routeur local |
| 8 | Risque distinct : données financières gardées dans la mémoire de l'appareil (écran gestion), lisibles par tout utilisateur de l'appareil et non effacées à la déconnexion ; à traiter dans un lot de sécurité séparé |
| 9 | Reconnaissance vocale (service du navigateur), traitement local des commandes et synthèse vocale Google Cloud distingués |
| 10 | Journal minimal des refus : date, profil, intention, motif codé ; ni phrase, ni nom de chantier, ni donnée confidentielle |
| 11 | Demandes complexes soumises aux protections IA de la procédure de sécurisation |
| 12 | Contexte local effacé à la déconnexion, au changement de compte, de profil affiché ou de droits |

### Décisions fonctionnelles validées le 11 décembre 2026, 18 h 57 (décision n° 86)

| N° | Décision |
|---|---|
| 13 | Matrice validée : Direction, livraisons de tous les chantiers et son briefing ; Conducteur, livraisons de ses chantiers autorisés et son briefing ; Chef de chantier, pas de mails, agenda de ses chantiers en lecture seule, son propre briefing ; Secrétaire, analytique administrative, compte prorata et suivi administratif selon ses droits |
| 14 | « Ouvre les finances » livrée inactive pour tous les profils dans le lot 1, jusqu'à la résolution du risque des données financières locales (tâche 7.9) ; module Finances actuel de la Direction ni supprimé ni modifié |
| 15 | Commandes dépendant de droits par chantier absents en production laissées inactives (livraisons du conducteur, agenda du chef) |
| 16 | Barrière de sécurité placée dans le seul passage vers l'IA, couvrant tous les points d'entrée : toucher, écoute permanente, conversation continue, boutons « Parler », confirmations, secours hors connexion, bouton « Tester » |
| 17 | Journal des refus en mémoire de session seulement, 50 lignes au plus, sans identifiant tiré de l'adresse mail, vidé à la déconnexion, au changement de compte et au rechargement |
| 18 | Demandes polies traitées comme des commandes ; vraies questions jamais traitées comme des commandes |
| 19 | Désactivation ou retour arrière sans contourner P0 ni rétablir d'appels systématiques à Anthropic ; droits individuels prioritaires sur la matrice ; le conducteur garde la responsabilité du planning et de l'avancement |
| 20 | Révocation définitive de la clé A non autorisée |

Validation limitée à la conception fonctionnelle. Développement du copilote vocal, PR, fusion, appel IA réel et déploiement non autorisés.

### Réserves techniques à lever avant la validation technique du lot 1 (11 décembre 2026, 19 h 26)

La conception fonctionnelle (version 3.1) est validée et la phase de conception documentaire est close. Restent à traiter avant toute validation technique :

1. Contrôler aussi les chemins locaux, les confirmations et les traitements de secours, indépendamment de la barrière placée dans `demanderServeur()`.
2. Vérifier le périmètre des droits du conducteur pour toutes les commandes concernées, pas seulement les livraisons.
3. Distinguer l'absence d'appel à Anthropic de l'absence de toute communication externe, notamment avec Google (reconnaissance vocale du navigateur, synthèse vocale, agenda, Gmail).
4. Ajouter l'expiration de session au critère V10.
5. Clarifier la dépendance du développement à la disponibilité de la version sécurisée E′ après L7.
6. Estimation retenue pour le lot 1 : 4 à 6,5 jours ouvrés.

## 9. Quatre postes — conception validée (11 décembre 2026, 22 h 23, décision n° 97)

SIGMA BRAIN s'appuiera sur les quatre tableaux de bord validés (Direction, Conducteur de travaux, Chef de chantier, Secrétaire de direction) et sur les modules communs : agenda partagé, documents chantier, appels d'offres, circuit des factures. Détail : `docs/bilan-maquettes-quatre-postes.md` et décisions 85 à 97.

Ordre de développement validé, chaque lot soumis à une autorisation distincte et à un contrôle indépendant :

| Lot | Contenu | Condition particulière |
|---|---|---|
| A | Socle commun : tâches, notifications, agenda | P1 et L8 terminés |
| B | Chef de chantier : pointages, rapports, signalements | A |
| C | Conducteur : validations, commandes, planning | B |
| D | Documents chantier : Google Drive et droits | autorisations Google par personne ; droits préparés par SIGMA, validés par la Direction |
| E | Appels d'offres : suivi, validations, transformation en chantier | D |
| F | Factures et analytique, validation exclusive par la Secrétaire, **compte prorata** (décision 100) | lecture locale des factures choisie ; données financières sur l'appareil (7.9) ; droits du Conducteur retirés de l'analytique en test |
| G | Direction : indicateurs financiers et pilotage | 7.9 |

Règles que SIGMA BRAIN devra respecter : aucune donnée financière ni facture pour le Conducteur et le Chef ; chacun accède au Drive avec son propre compte Google ; aucune facture réelle transmise à un service externe sans autorisation ; aucune action (commande, envoi, modification de planning, application de droits) sans validation humaine. **Cette validation ne vaut pas autorisation de développer.**

## 10. Dossiers techniques préparés pendant L0 (11 décembre 2026, décision n° 99)

Conception seulement, sans installation ni développement : architecture cible avec séparation stricte TEST et PROD (`architecture-cible-quatre-postes.md`), modèle des données et relations (`modele-donnees-quatre-postes.md`), compte prorata par chantier, géré par la Secrétaire, lu par la Direction, règles propres à chaque convention (`compte-prorata-conception.md`), lecture locale des factures avec OCRmyPDF et Tesseract sur le poste administratif, après les factures électroniques structurées (`ocr-local-comparatif.md`), plan de tests sur données fictives et critères par lot (`plan-tests-fictifs.md`). SIGMA BRAIN pourra s'appuyer sur `journal_metier` et sur les validations, jamais pour agir sans validation humaine.


Compte prorata validé le 11 décembre à 22 h 30 (décision 100) : module de l'Analytique, rattaché au lot F, un compte par chantier selon sa propre convention, géré par la Secrétaire seule, lu par la Direction, sans accès pour le Conducteur et le Chef ; rapprochement avec les factures sans double comptage.

Corpus V1 de 40 factures fictives prêt le 11 décembre à 22 h 50 (décision 102), avec résultats attendus et empreintes SHA-256 ; conformité Factur-X à contrôler ; aucun test de lecture lancé, aucun logiciel installé.

Contrôle indépendant du 11 décembre, 22 h 55 (décision 103) : conception favorable sous réserves ; quinze points corrigés dans les documents, en attente d'un nouveau contrôle. SIGMA BRAIN ne traitera aucune facture réelle par l'IA (réserve R11).

Corpus V1 contrôlé le 11 décembre à 23 h 03 (décision 104) : intégrité et montants conformes, conformité Factur-X refusée (FX-R1, FX-R2) ; V1 conservée, V2 à préparer et à recontrôler avant tout banc d'essai sur les Factur-X.

Second contrôle du 11 décembre, 23 h 05 (décision 105) : validation analytique par la Secrétaire, validation comptable et paiement par la Direction, aucun accès financier pour le terrain même par exception ; V3 soumise à un nouveau contrôle.

Corpus V2 déclaré prêt le 11 décembre à 23 h 08 (décision 106) : défauts FX-R1 et FX-R2 corrigés, archive V2 `3608EB3F6F943382CE49F6A21C6AE1AA20F0ABFB1E98DE09B185B343C5FF2C3D`, en attente du contrôle indépendant complet.

Troisième contrôle du 11 décembre, 23 h 11 (décision 107) : modèle à 14 dossiers, dépôt du Chef selon l'option B, confidentialité étendue aux noms, recherches et liens ; V4 soumise à un quatrième contrôle.

Quatrième contrôle du 11 décembre, 23 h 16 (décision 108) : refus par défaut des documents non classés, espace de dépôt individuel par Chef, modification d'une facture validée = nouvelles validations comptable et de paiement ; lot A (tâches, notifications, agenda, centre de validation) préparé pour un développement local isolé, sur données fictives, sans démarrage avant autorisation.

Surveillance L0 de 48 heures terminée le 13 décembre 2026 : aucune anomalie IA observée sur SIGMA TEST ; clés A, C et D sans consommation depuis le 12 ; production sans erreur, PROD-1 à 100 % ; coûts concordants. Restent la décision sur la clé C et le contrôle indépendant de clôture (`docs/recette/dossier-cloture-l0.md`), avant toute décision sur L1.

**L0 clos le 13 décembre 2026, 20 h 30** : avis indépendant favorable ; rotation A → D confirmée ; clé C désactivée (non supprimée) ; zéro erreur Worker sur TEST et PROD ; PROD-1 à 100 %. Limite conservée : tranche du 11 décembre après 19 h non vérifiée pour B et D (agrégation par journée UTC). Prochaine étape : décision du propriétaire sur L1.
