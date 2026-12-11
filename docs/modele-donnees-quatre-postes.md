# Modèle des données · quatre postes

> Version 2 (11 décembre, décision 103) : corrections E1, E2, E3, E6, R12 et R15, détaillées dans `levee-reserves-conception-v2.md`.

11 décembre 2026 · conception seulement (décision 99). Ce document remplace la section 2 de `conception-technique-quatre-postes.md` et la complète. Les noms de tables sont provisoires. Aucune migration ni création de table n'est autorisée.

## 1. Relations principales

```mermaid
erDiagram
  comptes ||--o{ affectations_chantier : "affecté"
  chantiers ||--o{ affectations_chantier : "a"
  comptes ||--o{ droits_exceptions : "a"
  chantiers ||--o{ chantier_lots : "découpé en"
  chantier_lots ||--o{ avancements : "suivi"
  chantiers ||--o{ pointages : "a"
  pointages ||--o{ pointage_lignes : "contient"
  chantiers ||--o{ rapports_journaliers : "a"
  chantiers ||--o{ signalements : "a"
  chantiers ||--o{ demandes_commande : "a"
  demandes_commande ||--o{ demande_lignes : "contient"
  chantiers ||--o{ livraisons : "reçoit"
  chantiers ||--o{ agenda_evenements : "concerne"
  agenda_evenements ||--o{ agenda_participants : "invite"
  comptes ||--o{ taches : "reçoit"
  validations }o--|| comptes : "valideur"
  chantiers ||--o{ doc_dossiers : "14 dossiers + dépôts"
  appels_offres ||--o{ doc_dossiers : "11 dossiers"
  doc_dossiers ||--o{ doc_versions : "versions"
  doc_dossiers ||--o{ droits_drive : "droits"
  appels_offres |o--o| chantiers : "transformé en"
  an_factures ||--o{ an_imputations : "réparties"
  chantiers ||--o{ an_imputations : "reçoit"
  chantiers ||--o{ budgets_chantier : "a"
  chantiers ||--o| prorata_comptes : "a"
  prorata_comptes ||--o{ prorata_entreprises : "participe"
  prorata_comptes ||--o{ prorata_depenses : "enregistre"
  prorata_depenses }o--o| an_factures : "rapprochée"
  prorata_entreprises ||--o{ prorata_appels : "appelée"
  prorata_appels ||--o{ prorata_reglements : "réglée"
  journal_metier }o--|| comptes : "auteur"
```

## 2. Tables par domaine

| Domaine | Tables | Points clés |
|---|---|---|
| Collaborateurs, droits, affectations | `comptes` (existante), `droits_exceptions`, `affectations_chantier` | profil = chaîne exacte parmi les quatre ; « ses chantiers » calculé par le serveur ; dates de début et de fin d'affectation |
| Chantiers | `chantiers`, `chantier_lots`, `lots_standard` | référence unique ; lien `ao_origine_id` ; migration depuis la liste partagée sur autorisation |
| Tâches, notifications, validations | `taches` (complétée), `avis` (complétée), `validations` | `validations` : objet, objet_id, demandé_par, valideur, décision (validé, renvoyé), motif obligatoire si renvoi, horodatage ; auteur ≠ valideur |
| Agenda et planning | `agenda_evenements`, `agenda_participants`, `planning_interventions` | conflits calculés à la lecture ; planning par lot modifiable par le Conducteur |
| Pointages et rapports | `pointages`, `pointage_lignes`, `rapports_journaliers`, `medias` | données personnelles : durées de conservation ; photos sans GPS, visages floutés |
| Avancements et signalements | `avancements` (proposé, validé, renvoyé), `signalements` | historique conservé ; sécurité notifiée immédiatement |
| Commandes et livraisons | `demandes_commande`, `demande_lignes`, `livraisons` | aucun prix ; envoi au fournisseur seulement après validation de la Direction |
| Documents et versions | `doc_dossiers`, `doc_versions`, `droits_drive` | identifiants Drive seulement, fichiers dans le Drive ; droits proposés, validés, appliqués |
| Appels d'offres | `appels_offres`, `ao_affectations`, `ao_pieces_manquantes` | six statuts ; appel d'offres conservé après transformation |
| Factures et imputations | `an_factures` (complétée), `an_imputations`, `budgets_chantier` | empreinte de doublon ; somme des imputations = HT ; validation par la Secrétaire seule |
| Compte prorata | `prorata_comptes`, `prorata_conventions`, `prorata_entreprises`, `prorata_regles`, `prorata_depenses`, `prorata_appels`, `prorata_reglements`, `prorata_regularisations` | voir `compte-prorata-conception.md` |
| Journal des opérations | `journal_metier` (+ `journal` existant pour l'administration) | ajout seul ; qui, quand, quoi, objet ; aucun montant ni donnée personnelle dans le résumé |

## 3. Règles communes

- Chaque table porte `cree_par`, `cree_le`, et `modifie_le` quand elle est modifiable.
- On ne supprime pas : on change un statut. Les suppressions réelles suivent les durées de conservation.
- Les montants sont stockés en centimes (entiers) pour éviter les erreurs d'arrondi.
- Les identifiants Drive et les réglages réels vivent dans la base, jamais dans le dépôt public.

## 4. Corrections de la version 2

- **E1** : catégorie de dossier `commandes_chiffrees` (07F), rangée dans le Drive Administratif et comptabilité.
- **E2 et R12** : `an_validation` à la Secrétaire seule ; `an_avis` supprimé ; plus de validation automatique ; le serveur refuse toute exception financière pour les profils Conducteur et Chef.
- **E3** : `an_factures` garde `drive_fichier_id` et `sha256`. Le contenu du PDF n'est conservé que le temps du classement (`an_fichiers` vidé après confirmation).
- **E6** : `medias` porte `nettoye_sur_appareil` (vrai obligatoire). Le serveur refuse tout fichier qui contient encore des métadonnées de position.
- **R15** : table `creations` (cle_demande unique, objet, etape, etat, erreur). Chaque dossier Drive porte la référence du chantier ou de l'appel d'offres, pour être retrouvé à la reprise.

## 5. Corrections de la version 3

- **C1** : catégories `commandes_chiffrees` (07F) et `correspondances_chiffrees` (11F), dans le Drive Administratif et comptabilité ; le champ `contient_prix` est obligatoire au dépôt.
- **C2** : `validations.type` prend les valeurs analytique (Secrétaire), comptable (Direction), paiement (Direction) ou terrain ; chaque type a son valideur autorisé, contrôlé par le serveur.
