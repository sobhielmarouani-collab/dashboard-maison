# Lecture locale des factures · comparatif

11 décembre 2026 · étude seulement (décision 99). **Aucune installation autorisée.** Aucune facture réelle transmise à un service externe sans autorisation du propriétaire (décision 88).

## 1. Avant l'OCR : les factures électroniques

Depuis le 1er septembre 2026, toute entreprise doit pouvoir recevoir des factures électroniques par une plateforme agréée. Ces factures (Factur-X, UBL, CII) contiennent déjà des données structurées : on les lit sans reconnaissance, sans erreur. L'OCR ne sert qu'aux scans, photos et PDF sans données.

## 2. Solutions comparées (sur le poste administratif)

| Critère | Tesseract (seul) | OCRmyPDF (avec Tesseract) | Tesseract.js (navigateur) | PaddleOCR / docTR |
|---|---|---|---|---|
| Rôle | moteur de reconnaissance | ajoute une couche de texte aux PDF scannés, produit du PDF/A, redresse et nettoie | même moteur, dans le navigateur | moteurs à réseaux de neurones |
| Licence | Apache 2.0 | MPL 2.0 ; depuis la version 17, Ghostscript (AGPL) est facultatif : pypdfium2 pour l'affichage des pages et veraPDF pour la validation PDF/A peuvent le remplacer (licences à vérifier à l'installation) | Apache 2.0 | Apache 2.0 |
| Windows | installeur 64 bits | Python 64 bits + Tesseract 64 bits, avec Ghostscript 64 bits ou pypdfium2 (+ veraPDF, qui demande Java) | aucune installation | Python, plus lourd ; carte graphique utile |
| Français | oui (`fra`) | oui (via Tesseract) | oui | oui |
| Données | 100 % local | 100 % local | 100 % local, sur l'appareil | 100 % local |
| Qualité sur scan propre | bonne | bonne, meilleure grâce au redressement | correcte | très bonne |
| Qualité sur photo de travers | moyenne | moyenne à bonne (redressement) | moyenne | bonne |
| Archivage | non | PDF/A consultable : utile pour le Drive | non | non |
| Maintenance | faible | faible à moyenne (plusieurs dépendances) | très faible | élevée |

**Proposition, à valider après le banc d'essai :**

1. **OCRmyPDF avec Tesseract (français)** sur le poste administratif, pour les scans et les PDF images. Il produit un PDF/A consultable, classé ensuite dans le Drive.
2. **Extraction par règles** sur le texte obtenu : SIRET, numéro, date, HT, TVA, TTC, plus des modèles par fournisseur. Pas d'IA.
3. **Lecture directe du Factur-X** et des données de la plateforme agréée, prioritaire.
4. **Tesseract.js** en solution de secours pour une photo prise à la tablette, si l'installation sur le poste n'est pas retenue.
5. **PaddleOCR / docTR** seulement si le banc d'essai montre des taux insuffisants sur les photos.

## 3. Circuit sur le poste administratif

1. Le copieur dépose les scans dans un dossier local « Factures entrantes ».
2. OCRmyPDF crée le PDF/A consultable ; les règles extraient les champs dans un petit fichier de données.
3. La Secrétaire importe le PDF et ses champs dans SIGMA. Les champs douteux sont surlignés.
4. SIGMA contrôle les doublons et les incohérences, puis la Secrétaire répartit et valide.
5. Le fichier est classé dans le Drive « Administratif et comptabilité », et l'analytique est mise à jour.

**Contrôles d'incohérence** : HT + TVA = TTC (à 1 centime près) ; taux de TVA autorisés ; date ni future ni trop ancienne ; SIRET valide (clé de contrôle) ; fournisseur connu ; numéro au format du fournisseur ; montant très éloigné des habitudes du fournisseur.

## 4. Version 2 (E8, R11, R14)

- **E8** : OCRmyPDF 17 n'exige plus Ghostscript. La configuration (avec ou sans Ghostscript) sera choisie lors de l'autorisation d'installation. Si Ghostscript est retenu, il reste en usage interne et n'est jamais redistribué.
- **R11** : l'actuel envoi des factures à Anthropic (`lireParIA`) sera retiré au lot F. D'ici là, aucune facture réelle n'est importée dans l'analytique.
- **R14** : critères harmonisés (100 % Factur-X, 95 % PDF et scans, 85 % photos, aucune validation silencieuse).

## 5. Version 3 (C4)

Selon le second contrôle indépendant : depuis OCRmyPDF 17.13, la validation PDF/A est intégrée via pikepdf ; veraPDF reste un outil de **contrôle indépendant**, utile pour la recette, et non une dépendance obligatoire. La version exacte sera vérifiée au moment de l'autorisation d'installation.
