# Levée des réserves · conception des quatre postes · version 2

Préparé le 11 décembre 2026 à la suite du contrôle indépendant de 22 h 55 (décision 103) : **avis favorable à la conception, sous réserves importantes ; aucun accord de développement ni de déploiement.**

Ce document apporte les **corrections documentaires** des quinze points (E1 à E10, R11 à R15) et fixe leurs conditions de levée. Il n'y a eu aucun code, aucune installation, aucune migration, aucun déploiement et aucun appel à l'IA. Le dossier révisé est soumis à un nouveau contrôle indépendant.

## 1. Constats du contrôleur, vérifiés en lecture

Vérification faite par lecture seule des branches `sigma-test` et `main`, sans exécution :

| Constat | `sigma-test` | `main` (production) |
|---|---|---|
| Droit d'avis analytique du Conducteur par défaut (`an_avis`) ; Direction avec tous les droits | `comptes.js`, l. 43 et 71 : **confirmé** | droits différents : module réservé au droit `finances` (Direction et exceptions) |
| Envoi des PDF de factures à Anthropic pour lecture (`lireParIA`) | `analytique.js`, l. 151-168 et 292 : **confirmé** | **présent aussi** (`analytique.js`, l. 101 et 206) |
| Validation automatique possible | `analytique.js`, l. 314-319 : **confirmé** (si la personne a `an_validation`) | **présent aussi** (l. 227) : activée par défaut dans les paramètres |

**Point d'attention pour le propriétaire.** La production contient déjà ce circuit. Toute facture réelle importée dans la gestion analytique de production est donc envoyée à Anthropic, et peut être validée automatiquement. Proposition, **sans action de ma part** : ne pas importer de facture réelle dans l'analytique de production tant que la réserve R11 n'est pas levée. Toute neutralisation en production demande une autorisation distincte.

## 2. Tableau de suivi des quinze points

| Réf. | Correction documentaire apportée | Où | Condition de levée | État |
|---|---|---|---|---|
| E1 | Le dossier 07 est scindé. « 07 Commandes et livraisons » (Drive Chantiers) ne contient que les demandes sans prix et les bons de livraison. Bons de commande chiffrés et devis fournisseurs : « 07F Commandes chiffrées », dans le Drive Administratif et comptabilité, sans accès pour le Conducteur ni pour le Chef | conception §5 ; modèle §2 | Arborescence validée par le propriétaire ; test de droits Drive avec les comptes de test (lot D) | Corrigé dans les documents |
| E2 | `an_validation` réservée à la Secrétaire. `an_avis` supprimé. Aucun droit analytique pour le Conducteur et le Chef. Direction en lecture seule. `an_comptable` et `an_paiement` à trancher par le propriétaire | conception §2.4 ; modèle §4 | Décision du propriétaire sur les deux droits restants ; test de refus par route (lot F) | Corrigé, une décision en attente |
| E3 | Un seul original de référence par facture, dans le Drive Administratif et comptabilité. SIGMA ne garde que l'identifiant Drive et l'empreinte SHA-256. La copie de travail est effacée après un classement confirmé | modèle §4 | Test : une facture partagée entre deux chantiers = un seul fichier ; pas de PDF persistant dans la base après classement | Corrigé |
| E4 | Règle d'écriture du compte prorata (gestionnaire : dépense entière et contributions en produits ; participant : quote-part) soumise à l'expert-comptable | prorata §6 | Avis écrit de l'expert-comptable, versé au dossier privé | En attente de l'expert-comptable |
| E5 | Sauvegarde indépendante **chiffrée**, hors du Durable Object, avec une restauration réussie dans SIGMA TEST, **avant le lot A** et avant toute migration | architecture §4 | Choix du lieu de stockage, essai de restauration réussi et contrôlé | Corrigé, choix du stockage en attente |
| E6 | Floutage des visages et suppression des métadonnées (GPS, appareil) faits **sur l'appareil, avant l'envoi**. Le serveur refuse un fichier qui contient encore une position | modèle (`medias`) ; critères du lot B | Test sur photos fictives avec position GPS : aucune ne passe | Corrigé |
| E7 | Comptes Google réservés aux tests et Drive de test séparé, jamais les Drives réels | plan de tests §1 | Autorisation de créer ces comptes et dossiers, puis contrôle qu'ils sont isolés | Autorisation à demander |
| E8 | Comparatif actualisé : depuis OCRmyPDF 17, Ghostscript n'est plus obligatoire (alternative pypdfium2, validation PDF/A par veraPDF) | OCR §2 | Choix de la configuration lors de l'autorisation d'installation | Corrigé |
| E9 | Droits de l'agenda précisés : chacun voit ses rendez-vous. La Secrétaire voit les disponibilités (libre ou occupé) pour coordonner, et le détail des seuls rendez-vous administratifs ou de ceux où elle est invitée. Synchronisation Google Agenda : aucune au lot A ; plus tard, éventuellement à sens unique, avec le compte de chaque personne | conception §2.1 | Décision du propriétaire sur la synchronisation ; test des droits (lot A) | Corrigé, une décision en attente |
| E10 | Durées de conservation proposées pour validation (tableau §3) | §3 ci-dessous | Validation par le propriétaire, avec le conseil juridique ou social si besoin, puis inscription dans `conservation-donnees-personnelles.md` | Proposition à valider |
| R11 | Le circuit d'envoi des factures à Anthropic sera **neutralisé** : lot F, lecture locale seulement. Tant qu'il existe, interdiction d'importer une facture réelle (voir §1) | conception §3 ; OCR §1 | Lot F : `lireParIA` retiré ou désactivé côté serveur ; test qui vérifie qu'aucun appel externe n'a lieu à l'import | Corrigé dans les documents ; code à corriger au lot autorisé |
| R12 | Plus de validation automatique des factures : toute facture passe par la Secrétaire. Le serveur refuse toute exception de droit financier (`finances`, `montants`, `facturation`, `an_*`, prorata) pour les profils Conducteur et Chef | conception §2.4 et §4 | Tests : aucune facture « validée » sans action de la Secrétaire ; création d'exception refusée | Corrigé dans les documents |
| R13 | Fuites dans les documents administratifs et les appels d'offres. Le Conducteur ne voit pas les dossiers 10 (dépôt de l'offre) et 11 (résultat), ni les pièces financières du 08 (bilans, chiffre d'affaires, attestations fiscales). Dans le suivi administratif des chantiers, les montants de retenue de garantie ne sont pas montrés au Conducteur | conception §5 ; décision 93 précisée | Validation du propriétaire (modifie la décision 93) ; test de droits (lots D et E) | Proposition à valider |
| R14 | Critères harmonisés partout : 100 % sur les Factur-X, 95 % sur les PDF et scans, 85 % sur les photos ; aucune validation silencieuse, chaque champ douteux est signalé | conception §3 ; plan de tests §3 | Banc d'essai sur le corpus V1 | Corrigé |
| R15 | Création idempotente d'un chantier ou d'un appel d'offres : clé de demande unique ; état de création étape par étape ; à la reprise, recherche des dossiers Drive déjà créés (référence enregistrée sur chaque dossier) avant d'en créer ; aucune suppression automatique ; un échec laisse un état « incomplet » signalé à la Direction | modèle §2 ; critères des lots D et E | Test d'interruption à chaque étape, puis reprise : zéro doublon | Corrigé |

## 3. Durées de conservation proposées (E10, à valider)

| Donnée | Durée proposée | Remarque |
|---|---|---|
| Pointages et heures | 5 ans | aligné sur les pièces de paie ; à confirmer avec le conseil social |
| Rapports journaliers (texte) | durée du chantier + 10 ans | utile en cas de désordre (garantie décennale) ; aucune donnée personnelle sensible |
| Photos de chantier | durée du chantier + 10 ans | visages floutés, sans position |
| Signalements sécurité | durée du chantier + 10 ans | à confirmer |
| Journal des opérations | 5 ans | sans montant ni donnée personnelle dans les résumés |
| Comptes des personnes parties | désactivation immédiate, suppression des données personnelles non obligatoires sous 3 mois | |

Ces durées sont des **propositions**. Elles ne valent qu'après validation.
