# Plan de tests sur données fictives

11 décembre 2026 · conception seulement (décision 99). Tous les essais se feront dans SIGMA TEST ou sur un poste d'essai, **après autorisation**, avec des données inventées et marquées [ESSAI]. Aucune donnée réelle, aucun compte réel.

## 1. Jeux de données

| Jeu | Contenu |
|---|---|
| Comptes | 1 Direction, 2 Conducteurs, 3 Chefs, 1 Secrétaire, tous fictifs, avec des comptes Google de test |
| Chantiers | Alpha, Bêta, Gamma, avec lots, affectations croisées et un chantier sans affectation |
| Factures | 40 factures fictives : 10 Factur-X, 10 PDF avec texte, 10 scans propres, 10 photos (de travers, mal éclairées, pliées), dont 4 doublons, 3 incohérentes (HT + TVA ≠ TTC, SIRET invalide, date future) et 2 à répartir sur plusieurs chantiers |
| Compte prorata | 2 conventions différentes (base marchés initiaux, base avec avenants ; frais 0 % et 2 %), 5 entreprises, 12 dépenses dont 2 exclues et 1 imputée, appels, règlements partiels et un impayé |
| Appels d'offres | 6, un par statut |
| Documents | arborescences de test dans un Drive de test, avec des comptes Google réservés aux tests, jamais les Drives ni les comptes réels (E7, autorisation à demander) |

## 2. Familles de tests

1. **Droits** : chaque route × chaque profil × chantier affecté ou non. Résultat attendu : refus et aucune donnée.
2. **Circuits** : auteur ≠ valideur ; renvoi avec motif obligatoire ; aucune action externe sans validation.
3. **Calculs** : répartitions de factures à 100 % ; prorata recalculé à la main sur les deux conventions, au centime près.
4. **OCR** : taux de champs justes par famille de factures, doublons détectés, incohérences signalées, temps par page.
5. **Séparation TEST et PROD** : identifiants de base, origines et clés différents.
6. **Données financières** : aucune trace dans le stockage du navigateur ni dans le cache hors ligne ; effacement à la déconnexion.
7. **Retour arrière** : restauration d'un point de retour dans TEST, sans perte des nouvelles tables.

## 3. Critères chiffrés de la lecture des factures

- Montants HT, TVA et TTC justes : 100 % sur les Factur-X ; au moins 95 % sur les PDF et scans ; au moins 85 % sur les photos (le reste signalé comme douteux, jamais validé en silence).
- Doublons : 100 % détectés.
- Incohérences : 100 % signalées.

## 4. Critères de validation de chaque lot

Les critères des lots A à G sont dans `conception-technique-quatre-postes.md`, section 7. Pour le compte prorata (lot F, décision 100) :

- Les deux conventions d'essai donnent exactement les montants calculés à la main.
- Changer la base de répartition ne modifie que les dépenses postérieures à la nouvelle version de la convention.
- La clôture est refusée tant qu'il reste un impayé ou une dépense non rapprochée.
- La Direction ne voit aucun bouton de saisie, et le serveur refuse toute écriture de sa part.
- Le Conducteur et le Chef reçoivent un refus sur toutes les routes du module.

## 5. État du corpus de factures

Corpus V1 déclaré prêt par le propriétaire le 11 décembre 2026, 22 h 50 (décision 102) : 40 documents (10 Factur-X hybrides, 10 PDF avec texte, 10 scans, 10 photos), 4 doublons, 3 incohérences, 2 répartitions multi-chantiers, résultats attendus en CSV et JSON, empreintes SHA-256. Restent à faire : contrôle indépendant de la conformité Factur-X des PDF hybrides ; vérification des empreintes avant chaque essai ; aucun essai sans autorisation d'installation. Le corpus est conservé hors du dépôt public.

## 6. Tests ajoutés en version 2

- **R11** : aucun appel réseau externe pendant l'import d'une facture.
- **R12** : aucune facture validée sans action de la Secrétaire ; une exception financière demandée pour un Conducteur ou un Chef est refusée.
- **R13** : le Conducteur ne voit ni les dossiers 10 et 11 des appels d'offres, ni les pièces financières du 08, ni les retenues de garantie.
- **R15** : interruption simulée à chaque étape de création, puis reprise ; zéro doublon dans la base comme dans le Drive de test.
- **E3** : une facture partagée entre deux chantiers = un seul fichier ; aucun PDF gardé dans la base après classement.
- **E6** : une photo fictive avec position GPS est refusée par le serveur.

## 7. Contrôle du corpus V1 (11 décembre, 23 h 03, décision 104)

Les 10 PDF hybrides sont intègres et leurs montants exacts, mais leur conformité Factur-X complète est refusée (FX-R1 règle BR-S-02 : identifiant fiscal du fournisseur manquant ; FX-R2 PDF/A-3 6.8-2 : clé `/UF` manquante). La V1 est conservée sans modification. La V2 corrige les deux défauts, recalcule les empreintes et les manifestes, garde le doublon volontaire (02 et 10) et repasse un contrôle indépendant complet (PDF/A-3 et Schematron Factur-X). Les essais de lecture des Factur-X attendent cette V2 ; les 30 autres documents ne sont pas concernés par ce verdict.

## 8. Version 3 (C5)

Les critères Factur-X (100 % de montants justes) se mesurent sur le **corpus V2 conforme**, après sa validation PDF/A-3 et Schematron par le contrôle indépendant. La V1 reste intacte et sert de témoin : elle montre qu'un PDF non conforme est signalé, jamais accepté en silence.

## 9. Corpus V2 (11 décembre, 23 h 08, décision 106)

Déclaré prêt par le propriétaire : FX-R1 et FX-R2 corrigés sur les 10 PDF hybrides ; 10/10 XML conformes au XSD BASIC ; montants inchangés ; manifestes CSV et JSON actualisés ; 40 empreintes SHA-256 vérifiées ; doublon 02 et 10 conservé ; les 30 autres documents identiques à la V1 ; archive V1 préservée.

- Archive V2 : SHA-256 `3608EB3F6F943382CE49F6A21C6AE1AA20F0ABFB1E98DE09B185B343C5FF2C3D`.
- Avant tout essai : contrôle indépendant complet (PDF/A-3 et Schematron Factur-X), puis vérification de cette empreinte et des 40 empreintes du manifeste.
- Le corpus reste hors du dépôt public.
