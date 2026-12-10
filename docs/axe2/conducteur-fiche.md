# Tableau de bord du Conducteur de travaux — fiche de conception (tâche 7.7)

Étude du 10 décembre 2026, faite par l'agent Développeur en lecture seule (`4d3aba7`, `03d8600`). **Conception seulement : ni code, ni déploiement, ni données réelles.**

## Conclusion

- **Constaté** : le conducteur a un accueil et un menu complets. Mais ses listes (chantiers, planning, livraisons, affectations) couvrent **toute l'entreprise**, sans limite par chantier, et chaque enregistrement réécrit la liste entière, en production comme dans `03d8600`.
  - Le lot A ne borne ses chantiers que pour l'analytique, le suivi administratif et les alertes.
  - Il n'a aucune entrée vers le suivi administratif (`suivi.html`).
- **Proposé** : un tableau de bord centré sur « mes chantiers », en quatre moments : matin, visite, bureau, fin de journée.
- **Préalable à presque tout : 1.15**, la limite par chantier côté serveur sur les listes et l'assistant, plus des enregistrements ligne par ligne.
- Rien d'automatique :
  - commandes et mails en brouillon ;
  - avancement jamais modifié par l'IA ;
  - personne ne valide sa propre ligne.

## Existant

| Élément | En production (`main`) | Non déployé (`03d8600`) |
|---|---|---|
| Menu | Accueil, Chantiers, Personnel, Planning, Livraisons, Dossiers, Agenda, Tâches, Mails, Minuteur, SIGMA, Réglages | Plus « Analytique » avec une permission `an_*` |
| Accueil | Tâches, affectations, livraisons à 7 jours, alertes de chantier, nombre de chantiers | Identique |
| Listes partagées | Toutes les lignes de l'entreprise, réécriture complète | Identique |
| Instructions au chef | Oui | Plus la permission `communication` |
| Briefing | Programmé à 6 h 15 ; rédigé par règles (défaut 2.6) ; en pause depuis le 9 décembre | Identique |
| Analytique | Droit `finances` seulement | `an_consultation`, `an_avis` sur ses chantiers |
| Suivi administratif | Absent | `/suivi` avec `suivi_admin`, sur ses chantiers ; pas d'entrée dans son menu |
| Alertes | Absentes | 4 niveaux, sur ses chantiers |

## Besoins par moment

| Moment | Besoins |
|---|---|
| Matin (téléphone, tablette) | Briefing de ses chantiers ; alertes par niveau ; **contrôles en attente** (pointages de la veille, rapports à accuser) ; livraisons du jour ; météo |
| Visite (téléphone) | Fiche du chantier ; **avancement par lot**, proposé puis validé (6.17) ; observations et photos ; instruction rapide à un chef |
| Bureau (ordinateur) | Contrôle des pointages (lecture, renvoi motivé) ; accusé de réception des rapports ; livraisons et **commandes en brouillon** ; planning ; suivi administratif et analytique selon ses droits |
| Fin de journée | Validation de l'avancement ; instructions du lendemain avec accusé de lecture ; tâches en retard |

## Droits proposés (contrôlés côté serveur, toujours limités à ses chantiers)

L = lire, S = saisir, C = corriger, V = valider, B = brouillon. ✗ = refus du serveur.

| Donnée | Conducteur |
|---|---|
| Chantiers, planning, livraisons, affectations | L S C sur ses chantiers ; ✗ ailleurs ; écriture par ligne |
| Avancement par lot | S V sur ses chantiers ; historique ; jamais modifié par l'IA |
| Pointages de ses chantiers | L, renvoi motivé ; ✗ S C V |
| Sa propre ligne de pointage | ✗ V |
| Rapports journaliers | L, accusé de réception ; ✗ C |
| Photos | L ; S à décider |
| Commandes et mails | B seulement ; ✗ envoi |
| Instructions | S vers les chefs de ses chantiers |
| Suivi administratif | L S avec `suivi_admin`, sur ses chantiers |
| Analytique | `an_consultation`, `an_avis` sur ses chantiers ; ✗ import, saisie, validation, paiement |
| Marchés et budgets | ✗ aujourd'hui ; L par chantier si 1.16 est accepté ; jamais marges ni trésorerie |
| Fiches du personnel | Nom, fonction, habilitations des équipes de ses chantiers ; ✗ contrat, salaire |
| Assistant | Exactement ses droits, ses chantiers seulement |

## Dépendances

- **1.15**, préalable.
- 1.16, optionnel.
- 6.17, cœur du tableau de bord.
- Fiche du chef (3.4, 3.5, 3.6).
- **Nouvelles tables** : `avancement` et son historique, commandes en brouillon, écritures par ligne, accusés de lecture. Accord de migration et classement des colonnes nécessaires.
- Sécurisation : L2, L4 et L8.
- Briefing : 2.6 et 2.8.
- Connexion des chefs : 1.8.
- Entrée vers le suivi : 4.17.

## Décisions à demander au propriétaire

1. Avancement : par lot, par tâche du planning ou en pourcentage global ? Le chef peut-il proposer ?
2. Le conducteur peut-il ajouter des photos ?
3. Commandes : brouillon de mail au fournisseur, bon de commande, ou demande à la Direction ? Montants visibles ou non ?
4. Planning : modifié par le conducteur seul, ou aussi par la Direction ? Lots standard ?
5. 1.16 : marchés et budgets par chantier pour le conducteur ?
6. Renvoi d'un pointage : motif libre ou motifs types ? Quel délai ?
7. Entrée du suivi administratif dans son menu ?
8. Heure et contenu de son briefing.

**Hypothèses retenues pour les maquettes**, à confirmer :
- avancement par lot, proposé par le chef, validé par le conducteur ;
- commandes en brouillon de mail, sans montant ;
- renvoi de pointage par motifs types, avec un texte libre ;
- entrée du suivi administratif dans son menu.
