# Compte prorata · conception

11 décembre 2026 · conception seulement (décision 99) · **maquette validée le 11 décembre, 22 h 30, et rattachée au lot F « Factures et analytique » (décision 100)**. Module par chantier, **géré par la Secrétaire de direction**, consultable par la Direction en lecture seule, **sans aucun accès** pour le Conducteur et le Chef de chantier (donnée financière). Maquette interactive : canevas privé, page « Conception technique ». **Aucune règle de répartition n'est fixée ici** : elles seront saisies à partir de la convention réelle de chaque chantier (décision 98).

## 1. Repères

Le compte prorata sert à répartir les dépenses communes d'un chantier (eau, électricité, nettoyage, gardiennage…) entre les entreprises présentes. Son fonctionnement est fixé par une convention signée entre elles. En marché privé, la norme NF P03-001 y fait référence. Le gestionnaire est souvent l'entreprise de gros œuvre : SIGNATURE peut donc être gestionnaire du compte, ou simple participante.

## 2. Deux modes

| Mode | SIGNATURE est… | Ce que gère SIGMA |
|---|---|---|
| Gestionnaire | gestionnaire du compte | tout le compte : convention, entreprises, dépenses, contributions, appels, règlements, clôture |
| Participant | une entreprise parmi d'autres | sa propre quote-part, les appels reçus, ses règlements, le rapprochement avec ses factures |

## 3. Fonctions

1. **Convention** : enregistrer la convention signée (fichier dans le dossier 01 du chantier), avec ses versions. Paramètres propres à chaque chantier :
   - base de répartition (marchés initiaux, avenants compris, montants réalisés, ou pondération par lot) ;
   - provisions et appels de fonds (montant, pourcentage, échéances) ;
   - frais du gestionnaire ;
   - dépenses incluses ou exclues ;
   - dégradations imputées à l'entreprise responsable ;
   - comité de contrôle ;
   - règles d'arrondi.
2. **Entreprises et lots** : entreprises participantes, lot, montant du marché et des avenants, coefficient éventuel, entrée et sortie du chantier.
3. **Dépenses communes** : date, nature, montant, traitement (réparti, imputé à une entreprise, exclu), justificatif, **rapprochement avec la facture fournisseur** validée dans le circuit des factures.
4. **Calcul des contributions** : quote-part de chaque entreprise selon les règles en vigueur à la date de la dépense, plus les imputations directes. Écart d'arrondi porté sur le gestionnaire, ou selon la convention.
5. **Appels de fonds, règlements, impayés** : appels préparés en brouillon, règlements saisis, soldes, relances en brouillon. Aucun envoi automatique.
6. **Régularisations et clôture** : régularisations tracées et validées par le comité. La clôture est bloquée tant qu'il reste des impayés ou des dépenses non rapprochées. Elle fige le compte et produit l'état final.
7. **État récapitulatif par entreprise** : quote-part, imputations, appelé, réglé, solde ; enregistré dans le dossier du chantier.

## 4. Tables

`prorata_comptes` (chantier, mode, gestionnaire, statut), `prorata_conventions` (version, date, fichier, paramètres), `prorata_regles` (catégorie de dépense, traitement, plafond), `prorata_entreprises`, `prorata_depenses` (lien vers `an_factures`), `prorata_appels`, `prorata_reglements`, `prorata_regularisations`. Montants en centimes, journal de chaque opération.

## 5. Points à valider avec le propriétaire

- La ou les conventions types de SIGNATURE, et les variantes selon les chantiers.
- La gestion est réservée à la Secrétaire (décision 100) : la convention réelle dira si une régularisation passe aussi par le comité de contrôle.
- Le mode participant est-il utile dès le premier lot ?

## 6. Sans double comptage

Une facture fournisseur rapprochée d'une dépense commune n'est imputée qu'une fois : sa part va au compte prorata, et l'analytique du chantier n'enregistre que la quote-part de SIGNATURE et ses imputations directes. Le serveur refuse qu'une même ligne de facture soit à la fois imputée au chantier et portée au compte prorata.

**Version 2 (E4)** : la règle d'écriture de la section 6 doit être validée par l'expert-comptable de SIGNATURE avant le lot F.
