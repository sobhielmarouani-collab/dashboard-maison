# Levée des réserves · conception des quatre postes · version 3

Préparé le 11 décembre 2026 (décision 105), à la suite du second contrôle indépendant (23 h 05) : **avis favorable à la poursuite de la conception, sous réserves ; aucun accord de développement ni de déploiement.** Ce document complète `levee-reserves-conception-v2.md` par les six corrections C1 à C6 et inscrit les orientations du propriétaire. Il est soumis à un nouveau contrôle indépendant. Il n'y a eu ni code, ni installation, ni migration, ni déploiement.

## 1. Orientations retenues par le propriétaire

| Sujet | Orientation |
|---|---|
| Validation analytique (imputation des factures) | Secrétaire exclusivement |
| Validation comptable et autorisation de paiement | Direction |
| Synchronisation Google Agenda | aucune au lot A |
| Accès financier du Conducteur et du Chef | aucun, **même par exception** |
| Compte prorata | règles d'écriture soumises à l'expert-comptable |
| Sauvegarde | indépendante, chiffrée, avec une restauration contrôlée avant le lot A |
| Analytique de production | **aucun import de facture réelle avant la levée de R11** (envoi à Anthropic et validation automatique confirmés dans `main`) |

## 2. Corrections C1 à C6

| Réf. | Correction | Où | Condition de levée |
|---|---|---|---|
| C1 | Arborescence harmonisée (§3) : tout document chiffré est rangé dans le Drive Administratif et comptabilité (01, 07F, 09, 10, 11F). Au dépôt, SIGMA demande « contient des prix ? » ; si oui, le document va dans le dossier « F ». Côté appels d'offres, les dossiers 05, 06, 10 et 11 sont fermés au Conducteur | §3 ; conception §5 | Arborescence validée par le propriétaire ; test de droits avec les comptes de test |
| C2 | Trois circuits distincts dans la table `validations` (champ `type`) : **analytique** (Secrétaire), **comptable** (Direction), **paiement** (Direction). Aucun circuit ne peut en valider un autre. Retrait des anciennes exceptions financières du Conducteur (décision 60) : liste des comptes concernés tenue hors du dépôt, retrait au lot F avec l'accord du propriétaire, puis le serveur refuse toute nouvelle exception | §4 ; modèle §4 | Test : chaque circuit refuse les autres profils ; aucune exception financière restante après le retrait |
| C3 | Dépôt du Chef : l'autorisation `drive.file` ne donne aucun droit sur un dossier ; il faut aussi un droit d'écriture accordé par Google. Trois options (§5), recommandation de l'option A | §5 | Choix du propriétaire ; test de dépôt et de lecture avec un compte Chef de test |
| C4 | Comparatif OCR actualisé selon le contrôleur : depuis OCRmyPDF 17.13, la validation PDF/A est intégrée via pikepdf ; veraPDF reste un outil de **contrôle indépendant** et non une dépendance obligatoire | `ocr-local-comparatif.md` §5 | Version exacte vérifiée lors de l'autorisation d'installation |
| C5 | Critères de recette : les essais Factur-X portent sur le **corpus V2 conforme** (validé PDF/A-3 et Schematron) ; la V1 reste intacte et sert seulement de témoin | `plan-tests-fictifs.md` §8 | Corpus V2 validé par le contrôle indépendant |
| C6 | Durées de conservation par catégorie, en distinguant la base courante, l'archivage intermédiaire et la suppression (§6) | §6 | Avis professionnel (expert-comptable, conseil social ou juridique), puis validation du propriétaire |

## 3. Arborescence Google Drive harmonisée (C1)

| Dossier | Drive partagé | Direction | Secrétaire | Conducteur (ses chantiers) | Chef (ses chantiers) |
|---|---|---|---|---|---|
| 02 Plans et études, 03 Planning | Chantiers | Gestion | Gestion | Contribution | Lecture |
| 04 Comptes rendus (sans prix) | Chantiers | Gestion | Gestion | Lecture | Lecture |
| 05 Rapports journaliers, 06 Photos et avancement | Chantiers | Lecture | Lecture | Contribution | Dépôt (§5) |
| 07 Commandes et livraisons (sans prix) | Chantiers | Gestion | Gestion | Lecture | Lecture |
| 08 Sécurité et PPSPS | Chantiers | Gestion | Gestion | Lecture | Lecture |
| 11 Correspondances (sans prix) | Chantiers | Gestion | Gestion | Lecture | aucun |
| 12 Réception et DOE | Chantiers | Gestion | Gestion | Lecture | aucun |
| 01 Marchés et contrats | Administratif et comptabilité | Lecture | Gestion | aucun | aucun |
| 07F Commandes chiffrées | Administratif et comptabilité | Lecture | Gestion | aucun | aucun |
| 09 Factures fournisseurs | Administratif et comptabilité | Lecture | Gestion | aucun | aucun |
| 10 Situations de travaux | Administratif et comptabilité | Lecture | Gestion | aucun | aucun |
| 11F Correspondances chiffrées | Administratif et comptabilité | Lecture | Gestion | aucun | aucun |

Appels d'offres (Drive « Appels d'offres et études ») : le Conducteur affecté lit 01, 02, 03, 04, 07 et 09 ; il ne voit pas 05, 06, 08 (pièces financières), 10 ni 11. Le Chef n'a aucun accès.

## 4. Circuits de validation distincts (C2)

| Circuit | Objet | Qui valide | Remarque |
|---|---|---|---|
| Analytique | imputation d'une facture par chantier, lot et catégorie | Secrétaire seule | plus de validation automatique (R12) |
| Comptable | contrôle comptable de la facture | Direction | après la validation analytique |
| Paiement | autorisation de payer | Direction | après la validation comptable ; aucun paiement fait par SIGMA |
| Terrain | avancement, pointage, commande | Conducteur, puis Direction selon le cas | jamais de montant |

## 5. Dépôt du Chef de chantier (C3)

Google applique ses propres droits : `drive.file` autorise SIGMA à créer des fichiers au nom de la personne, mais seulement là où **elle** a déjà le droit d'écrire.

| Option | Principe | Avantages | Limites |
|---|---|---|---|
| **A (recommandée)** | Le Chef a le rôle « Contributeur » sur les **seuls** dossiers 05 et 06 de ses chantiers ; SIGMA dépose avec son compte | simple ; conforme au principe « chacun avec son compte » | il peut aussi lire et modifier les autres fichiers de ces deux dossiers, qui ne contiennent aucun prix |
| B | Sous-dossier « Dépôts du chef » en contribution, puis classement par le Conducteur | le Chef ne touche pas aux rapports déjà classés | une étape de plus pour le Conducteur |
| C | Dépôt dans SIGMA, copie dans le Drive par le Conducteur ou la Secrétaire | le Chef n'a aucun droit Drive | ralentit le classement ; second stockage à gérer |

Un compte commun de dépôt est **exclu** (décision du 3 décembre).

## 6. Durées de conservation par catégorie (C6, à valider après avis professionnel)

| Catégorie | Base courante (SIGMA) | Archivage intermédiaire | Fin |
|---|---|---|---|
| Pointages et heures | année en cours + 1 an | jusqu'à 5 ans | suppression |
| Rapports journaliers, photos, signalements | jusqu'à la réception du chantier | jusqu'à 10 ans après la réception | suppression ou versement définitif sur décision |
| Factures, imputations, compte prorata | exercice en cours + 1 | jusqu'à 10 ans | suppression |
| Appels d'offres non retenus | 1 an | jusqu'à 5 ans | suppression |
| Journal des opérations | 1 an | jusqu'à 5 ans | suppression |
| Comptes des personnes parties | désactivation immédiate | données utiles aux obligations légales seulement | suppression du reste sous 3 mois |

Toutes ces durées restent des **propositions**. Elles ne seront inscrites dans `conservation-donnees-personnelles.md` qu'après avis professionnel et validation du propriétaire.
