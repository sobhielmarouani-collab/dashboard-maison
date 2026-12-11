# Levée des réserves · conception des quatre postes · version 4

Préparé le 11 décembre 2026 (décision 107), à la suite du troisième contrôle indépendant (23 h 11) : **favorable à la poursuite de la conception, sous réserves ; aucun accord de développement ni de déploiement.**

Ce document complète les versions 2 et 3. Il est soumis à un quatrième contrôle indépendant. Il n'y a eu aucun code, aucune installation, aucune migration et aucun déploiement, et aucun droit Google Drive n'a été modifié.

## 1. Google Drive

### 1.1 Modèle de création automatique : 14 dossiers principaux

Le modèle de chantier passe de 12 à **14 dossiers principaux**, plus deux sous-dossiers de dépôt.

| Drive partagé | Dossiers |
|---|---|
| Chantiers (9) | 02 Plans et études · 03 Planning · 04 Comptes rendus · 05 Rapports journaliers (avec le sous-dossier « Dépôts du chef ») · 06 Photos et avancement (avec le sous-dossier « Dépôts du chef ») · 07 Commandes et livraisons, sans prix · 08 Sécurité et PPSPS · 11 Correspondances, sans prix · 12 Réception et DOE |
| Administratif et comptabilité (5) | 01 Marchés et contrats · 07F Commandes chiffrées · 09 Factures fournisseurs · 10 Situations de travaux · 11F Correspondances chiffrées |

Le dossier modèle actuel du Drive (12 sous-dossiers) **n'est pas modifié** à ce stade. Sa mise à jour, ou la création d'un second modèle pour les dossiers financiers, demandera une autorisation distincte. La création de chantier (décisions 92 et 103, R15) crée les 14 dossiers à partir des deux modèles et contrôle le résultat.

### 1.2 Aucun document chiffré dans un dossier ouvert au terrain

1. **Droits** : le Conducteur n'écrit que dans 02, 03, 05 et 06 ; le Chef seulement dans les « Dépôts du chef » ; 07 et 11 ne sont alimentés que par la Direction et la Secrétaire.
2. **Au dépôt dans SIGMA** : la question « contient des prix ? » est obligatoire. Un contrôle local du texte cherche des signes de prix (symbole €, « HT », « TTC », « prix unitaire », « total »). Un soupçon bloque le dépôt dans un dossier ouvert au terrain et propose le dossier « F ». Pas d'IA.
3. **Dépôts faits directement dans le Drive**, hors SIGMA : un contrôle régulier, fait avec le compte de la Secrétaire, applique la même recherche dans les dossiers ouverts au terrain. Il signale un document suspect à la Secrétaire, sans rien déplacer tout seul.
4. **Règle d'usage** : les documents chiffrés sont nommés et rangés par la Secrétaire. Une note est ajoutée au guide des utilisateurs.

### 1.3 Confidentialité des noms de fichiers, des recherches et des liens directs

| Canal | Règle |
|---|---|
| Noms de fichiers | aucun montant ni prix dans le nom d'un fichier rangé dans un dossier ouvert au terrain ; SIGMA propose un nom normalisé (date, chantier, nature) |
| Recherche dans SIGMA | filtrée par le serveur selon les droits ; ni le titre ni le nombre de documents interdits ne sont montrés |
| Recherche dans Google Drive | faite par Google avec le compte de la personne : elle ne trouve que ce qui lui est partagé ; d'où l'importance de ne jamais inviter le terrain sur les dossiers « F » |
| Liens directs (tâches, notifications, mails, journal) | chaque lien est vérifié au moment de l'affichage. Si la personne n'a pas le droit, SIGMA affiche « document non accessible », sans le titre. Google refuse de toute façon l'ouverture sans droit |
| Aperçus et vignettes | aucun aperçu d'un document financier pour un profil non autorisé |
| Briefings et voix | aucun nom de document financier lu au terrain |

### 1.4 Droits des appels d'offres harmonisés

| Dossier d'appel d'offres | Direction | Secrétaire | Conducteur affecté | Chef |
|---|---|---|---|---|
| 01 Avis et règlement de consultation | Gestion | Gestion | Lecture | aucun |
| 02 DCE et pièces écrites, 03 Plans et études | Gestion | Gestion | Contribution | aucun |
| 04 Métrés et quantitatifs | Gestion | Lecture | Contribution | aucun |
| 05 Consultations fournisseurs, 06 Offres et devis chiffrés | Gestion | Gestion | aucun | aucun |
| 07 Mémoire technique, 09 Questions et réponses | Gestion | Gestion | Contribution | aucun |
| 08 Pièces administratives | Gestion | Gestion | aucun (pièces financières) | aucun |
| 10 Dépôt et preuve de remise, 11 Résultat et attribution | Gestion | Gestion | aucun | aucun |

Validation finale de l'offre : Direction seule. Dépôt : Direction, ou Secrétaire après validation. Ce tableau précise la décision 93 et remplace les tableaux antérieurs.

## 2. Circuits de validation

| Circuit | Qui valide | Contrôle serveur |
|---|---|---|
| Analytique (imputation des factures) | Secrétaire exclusivement | tout autre profil est refusé |
| Comptable | Direction | après la validation analytique |
| Autorisation de paiement | Direction | après la validation comptable ; SIGMA ne paie rien |
| Opérationnels (avancement, pointage, demande de commande) | Conducteur, puis Direction pour les commandes | jamais de montant |

**Exception documentée : la Secrétaire saisit, répartit et valide une même facture.** C'est une dérogation à la règle « l'auteur ne valide pas sa propre saisie », voulue par le propriétaire (décisions 96 et 105). Elle est encadrée :
- doublons et incohérences bloquent la validation ;
- chaque étape est tracée dans le journal ;
- la Direction exerce un second regard au moment de la validation comptable ;
- toute correction après validation crée une nouvelle version, l'ancienne reste visible ;
- l'exception ne vaut que pour le circuit analytique.

## 3. Dépôt du Chef de chantier : option B validée sous conditions

1. Le modèle crée deux sous-dossiers « Dépôts du chef » : **05 · Rapports journaliers** et **06 · Photos et avancement**.
2. Le Chef de chaque chantier est invité en **Contributeur sur ces deux sous-dossiers seulement**, et en Lecteur sur 05 et 06 s'il doit relire les documents classés.
3. Le Chef dépose avec **son propre compte Google**, par SIGMA (photos nettoyées sur l'appareil, E6).
4. Le Conducteur contrôle puis classe chaque document en le déplaçant hors du sous-dossier. Dans un Drive partagé, le fichier appartient au Drive et non à la personne : une fois classé, il n'est plus modifiable par le Chef.
5. Droits retirés à la fin de l'affectation, après validation de la Direction.
6. **Limite connue** : dans le sous-dossier, un Chef peut aussi modifier un dépôt d'un autre Chef du même chantier tant qu'il n'est pas classé. Proposition : un classement au moins quotidien.
7. **Vérification obligatoire** avec des comptes fictifs, dans un Drive de test, **après votre autorisation** (E7) : dépôt possible ; lecture et modification des documents classés impossibles ; aucun accès aux dossiers « F ».

## 4. Lecture locale des factures : rôles de pikepdf et de veraPDF

| Outil | Rôle | Où |
|---|---|---|
| Tesseract | reconnaissance du texte des scans et photos | poste administratif |
| OCRmyPDF | chaîne de traitement : redressement, couche de texte, production du PDF/A | poste administratif |
| pikepdf (dans OCRmyPDF) | **conversion** en PDF/A et vérification intégrée (selon le contrôleur, depuis la version 17.13) | poste administratif, à chaque facture |
| veraPDF | **contrôle de conformité indépendant**, pas une étape de production | recette et contrôles ponctuels sur échantillon |
| Lecture Factur-X | extraction du XML embarqué, sans reconnaissance | poste administratif ou navigateur |

## 5. Corpus Factur-X

La V1 reste intacte. La V2 (archive `3608EB3F…2C3D`, décision 106) attend le contrôle indépendant complet : PDF/A-3, Schematron Factur-X et vérification des empreintes SHA-256. **Aucun test de lecture** avant ce contrôle et votre autorisation.

## 6. Conservation : sauvegardes, exports et Google Drive

Les durées par catégorie sont celles de la version 3 (§6), toujours **soumises aux avis professionnels**. Compléments :

| Support | Règle proposée |
|---|---|
| Sauvegardes chiffrées de la base | rotation (par exemple 30 quotidiennes, 12 mensuelles), à fixer. Une donnée supprimée de la base reste dans les sauvegardes jusqu'à leur rotation : la durée de rotation s'ajoute donc aux durées par catégorie. Restauration seulement dans SIGMA TEST, sauf procédure d'urgence autorisée |
| Exports (CSV, états récapitulatifs) | réservés à la Secrétaire ; rangés dans le Drive Administratif et comptabilité, jamais sur un poste personnel durablement ; mêmes durées que les données d'origine ; registre des exports dans le journal |
| Google Drive | mêmes durées que la catégorie du dossier ; corbeille et historique des versions de Google pris en compte dans le délai de suppression ; suppression par la Secrétaire après accord de la Direction, jamais automatique |
| Copies de travail locales (poste administratif) | dossier « Factures entrantes » vidé après classement confirmé ; aucune copie durable sur le poste |
| Journal des opérations | conservé selon sa propre durée ; ne contient ni montant ni donnée personnelle détaillée |

## 7. Ce qui attend une décision ou une autorisation

- Mise à jour du dossier modèle Drive, ou création d'un second modèle pour les dossiers « F » (autorisation distincte).
- Comptes Google et Drive de test pour vérifier l'option B et les droits (autorisation distincte).
- Contrôle indépendant de la V2 du corpus.
- Avis professionnels sur les durées de conservation et sur le compte prorata.
- Quatrième contrôle indépendant de cette V4.
