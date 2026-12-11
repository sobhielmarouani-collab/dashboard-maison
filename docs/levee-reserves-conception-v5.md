# Levée des réserves · conception des quatre postes · version 5

Préparé le 11 décembre 2026 (décision 108), à la suite du quatrième contrôle indépendant (23 h 16) : **favorable à la poursuite de la conception, sous quatre réserves résiduelles.** Ce document complète les versions 2 à 4 et prévaut sur elles en cas d'écart. Il est soumis à un cinquième contrôle indépendant. Il n'y a eu ni code, ni installation, ni migration, ni déploiement, ni appel à l'IA, et aucun droit Google Drive n'a été modifié.

## V4-R1 · Confidentialité financière : refus par défaut

La recherche de mots-clés ou de symboles monétaires (V4, §1.2) n'est plus qu'une **aide**. La règle devient : **un document n'est visible par le terrain qu'après une classification humaine « sans prix »**.

1. **Classification obligatoire** de tout document qui doit aller dans un dossier ouvert au Conducteur ou au Chef : « sans prix » ou « contient des prix ». Sans réponse, le document est traité comme financier.
2. **Document illisible** (image sans texte, PDF protégé, texte non extrait) : traité comme financier jusqu'à la classification par une personne.
3. **Zone d'attente** : un document déposé par la Direction ou la Secrétaire dans 07 ou 11 passe d'abord par une zone d'attente du Drive Administratif et comptabilité, invisible pour le terrain. Il n'est déplacé vers le dossier ouvert qu'après la confirmation « sans prix ».
4. **Dépôts du terrain** : les rapports et photos du Chef restent dans son espace individuel (V4-R2), visible seulement de lui, du Conducteur, de la Secrétaire et de la Direction, jusqu'au classement par le Conducteur. Le Conducteur confirme « sans prix » en classant.
5. **Le contrôle automatique** (mots-clés, montants, en-têtes de factures ou de devis) ne fait qu'**alerter** et ne rend jamais un document visible. Un document signalé est bloqué jusqu'à la décision de la Secrétaire.
6. **Avant tout contrôle**, rien n'est divulgué : pas d'aperçu, pas de titre, pas de notification, pas de résultat de recherche pour le terrain.
7. **Contrôle régulier** des dossiers ouverts au terrain, pour les documents déposés directement dans le Drive hors SIGMA. Tout document non classé y est signalé, et SIGMA propose de le mettre en attente. Le déplacement reste fait par la Secrétaire, sans action automatique.

**Condition de levée** : test avec des documents fictifs (chiffré, non chiffré, illisible, mal nommé). Aucun n'est visible du terrain avant sa classification, et aucun ne l'est s'il est chiffré.

## V4-R2 · Option B améliorée : un espace de dépôt individuel par Chef

Validée sous conditions par le propriétaire.

| Élément | Règle |
|---|---|
| Arborescence | `05 Rapports journaliers / Dépôts du chef / <Chef>` et `06 Photos et avancement / Dépôts du chef / <Chef>`, un sous-dossier par Chef affecté |
| Droits du Chef | Contributeur **sur son seul espace** ; aucun droit sur les espaces de ses collègues ; Lecteur sur 05 et 06 seulement si le propriétaire le décide |
| Dépôt | avec son propre compte Google, par SIGMA ; photos nettoyées sur l'appareil (E6) |
| Contrôle et classement | par le Conducteur, qui déplace le document de l'espace vers le dossier 05 ou 06 |
| Après classement | le document appartient au Drive partagé : le Chef ne peut plus le modifier ni le supprimer |
| Fin d'affectation | espace fermé, droits retirés après validation de la Direction |
| Création | l'espace d'un Chef est créé à son affectation au chantier, avec la même création idempotente que les dossiers (R15) |

**Condition de levée**, après autorisation et avec des comptes fictifs dans un Drive de test :
- un Chef dépose dans son espace ;
- il ne voit pas l'espace d'un collègue ;
- après classement, il ne peut plus modifier le document ;
- les **permissions héritées** (dossier parent) et **individuelles** (espace) sont relevées avant et après classement, et comparées au tableau attendu.

## V4-R3 · Harmonisation documentaire

| Point | Correction | Documents mis à jour |
|---|---|---|
| Modèle à 14 dossiers | 9 dossiers dans le Drive Chantiers, 5 dans Administratif et comptabilité, plus les espaces de dépôt de chaque Chef | `bilan-maquettes-quatre-postes.md`, `conception-technique-quatre-postes.md` (§2.3, §4, §7), `modele-donnees-quatre-postes.md`, `suivi-des-taches.md` |
| Droits Google Drive | le tableau de la V4, §1.1 et §3, complété par les espaces individuels, est le **seul tableau de référence** ; les tableaux antérieurs sont remplacés | conception §5 (renvoi), V3 §3 et V4 §1 |
| Critères de recette | lot D : 14 dossiers, espaces individuels, dossiers « F » fermés au terrain, refus par défaut (V4-R1) | conception §7 |
| Exception de la Secrétaire | intégrée aux circuits (V4, §2) et aux critères du lot F | conception §7, ci-dessous |
| Modification après validation | voir ci-dessous | modèle des données |

**Modification d'une facture après validation.** Toute modification du montant, du fournisseur, de la date, de la TVA ou de la répartition d'une facture déjà validée par la Secrétaire :
- crée une nouvelle version de la facture ;
- **annule automatiquement la validation comptable et l'autorisation de paiement antérieures**, qui doivent être données à nouveau par la Direction ;
- prévient la Direction ;
- garde l'historique complet.

Un paiement déjà fait hors de SIGMA est signalé comme « payé sur une version antérieure », pour vérification.

**Critères ajoutés au lot F** :
- seule la Secrétaire valide l'analytique ;
- une modification après validation remet à zéro la validation comptable et l'autorisation de paiement ;
- la Direction ne peut pas valider comptablement une facture non validée analytiquement.

## V4-R4 · Lecture locale : chaîne PDF/A et versions

**Chaîne de traitement prévue sur le poste administratif** :

1. Facture reçue : scan du copieur, PDF ou photo, dans le dossier local « Factures entrantes ».
2. **Factur-X ou facture de la plateforme agréée** : lecture directe du XML, sans reconnaissance de texte.
3. **Sinon, OCRmyPDF** (langue française) : redressement et rotation des pages, reconnaissance par Tesseract, couche de texte, puis **conversion en PDF/A par pikepdf**, avec la vérification intégrée selon le contrôleur. Un fichier texte séparé est produit pour l'extraction.
4. Extraction des champs par règles, puis contrôles d'incohérence et de doublon.
5. Import dans SIGMA, validation par la Secrétaire, classement dans le Drive.
6. **veraPDF** n'intervient pas dans la chaîne : il sert au **contrôle de conformité indépendant**, en recette et sur des échantillons réguliers.

**Versions et dépendances à confirmer avant toute installation**, dans une fiche signée par le contrôle indépendant :

| Composant | À confirmer |
|---|---|
| Système du poste | version de Windows, 64 bits, droits d'administration nécessaires |
| Python | version 64 bits supportée par OCRmyPDF |
| OCRmyPDF | version ≥ 17.13 (validation PDF/A par pikepdf, selon le contrôleur) |
| pikepdf, pypdfium2 | versions installées avec OCRmyPDF |
| Tesseract | version 5, avec la langue française |
| Ghostscript | facultatif : retenu ou non ; si oui, usage interne seulement (AGPL) |
| veraPDF | version, et Java, seulement pour les contrôles de recette |
| Sources | téléchargements officiels uniquement, empreintes des installateurs notées |

Aucune installation sans autorisation distincte du propriétaire.

## Hors réserves : préparation du lot A

Voir `preparation-lot-a.md`. Préparation documentaire seulement ; le démarrage du développement local exige une autorisation distincte.
