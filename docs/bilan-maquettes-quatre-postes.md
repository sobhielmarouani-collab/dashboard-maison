# Bilan des maquettes des quatre postes

Rédigé le 11 décembre 2026, après les validations du propriétaire (décisions 85 à 96). **Conception seulement** : aucune ligne de code, aucun déploiement, aucune modification de la production, des clés ou des autorisations Google Drive. Les maquettes utilisent uniquement des données fictives ([ESSAI] Alpha, Bêta…). Elles sont rangées dans le canevas privé « SIGMA — Évolution des quatre tableaux de bord » ; le plan détaillé est dans le document privé « SIGMA — Plan de travail des quatre postes ».

## 1. Ce qui est validé

| Écran | Contenu | Décision |
|---|---|---|
| Socle (vague 0) | Charte commune, modèle des tâches, notifications internes, fil de chantier, tableaux de bord qui évoluent sans être remplacés | 87, 88 |
| Direction | Accueil amélioré (centre de validation, cartes redimensionnables, mails et agenda gardés), indicateurs financiers en lecture seule, comparaison des chantiers | 89, 90 |
| Agenda commun | Vues Jour, Semaine, Mois ; filtres ; création rapide ; rappels ; conflits détectés sans déplacement automatique ; droits par poste | 90 |
| Conducteur | Huit décisions : avancement validé, photos, commande en brouillon, planning, aucune donnée financière, renvoi de pointage avec motif, suivi administratif en consultation, briefing 7 h | 88, 91 |
| Chef de chantier | Tablette et téléphone, mode extérieur ; pointage, rapport avec photos et dictée, avancement proposé, tâches, demandes de matériel, livraisons, signalements, plans, agenda, briefings matin et soir ; chantiers affectés seulement | 91, 94 |
| Documents chantier | 14 dossiers principaux par chantier (9 opérationnels, 5 financiers ; décisions 107 et 108), espaces de dépôt individuels du Chef, bouton « + Créer un chantier » (Direction, Secrétaire), versions des plans, recherche limitée aux droits, dépôt mobile, traçabilité | 92, 94 |
| Appels d'offres | 11 dossiers, suivi à six statuts, rappels J-7 / J-3 / J-1, validation par la Direction, dépôt, renvoi avec motif, « Transformer en chantier » (appel d'offres conservé et lié) | 93, 94, 95 |
| Secrétaire | Factures : réception, lecture locale, doublons, répartition, validation exclusive, classement Drive, analytique ; personnel ; prorata ; suivi administratif | 95, 96 |

## 2. Droits retenus (résumé)

| Domaine | Direction | Conducteur | Chef | Secrétaire |
|---|---|---|---|---|
| Chantiers visibles | Tous | Les siens | Les siens | Tous |
| Données financières, factures | Lecture seule | Aucun | Aucun | Gestion (factures : exclusive) |
| Avancement par lot | Consultation | Valide | Propose | Consultation |
| Pointage | Validation finale | Valide ou renvoie | Saisit | Contrôle |
| Commandes | Valide avant envoi | Brouillon | Demande | — |
| Créer chantier ou appel d'offres | Oui | Non | Non | Oui |
| Offre d'appel d'offres | Valide, dépose | Dossiers affectés, sans chiffrage | Aucun | Dépose après validation |
| Droits Google Drive | Valide avant application | — | — | — |

Les droits sont contrôlés par le serveur. Dans le Drive, chacun accède avec son propre compte Google ; SIGMA prépare les droits, la Direction les valide ; les dossiers financiers sont séparés des dossiers opérationnels.

## 3. Points encore ouverts

1. **Compte prorata** : convention de répartition à fournir par le propriétaire.
2. **Lecture automatique des factures** : outil local ou privé à choisir et à tester sur des factures fictives ; aucune facture réelle envoyée à l'extérieur sans autorisation.
3. **Données financières sur l'appareil** (tâche 7.9) : à résoudre avant les indicateurs financiers de la Direction et l'analytique.
4. **Analytique déjà en test** : le circuit actuel donne des droits au Conducteur ; à adapter à la décision 88 (Secrétaire seule).
5. **Google Drive** : autorisations Google par personne à demander, droits préparés puis validés ; aucun droit modifié à ce stade. Identifiants des dossiers modèles à garder hors du dépôt public.
6. **Structure des données** : nouvelles tables (avancement par lot, pointage, rapports, signalements, factures, imputations, appels d'offres, journal) à concevoir avec la responsabilité Données.
7. **Copilote vocal** : conception close (décisions 85, 86), lot 1 à rapprocher des écrans validés.

## 4. Avant tout développement

- Fin de la surveillance L0 et contrôle indépendant de clôture.
- Lots de sécurisation P1 puis L8 de SIGMA TEST.
- Contrôle indépendant de ce bilan.
- Puis développement lot par lot, chacun sur sa branche, testé dans SIGMA TEST, avec l'accord écrit du propriétaire à chaque étape.

Ordre validé le 11 décembre, 22 h 23 (décision 97), sans autorisation de développer : (A) socle : tâches, notifications, agenda commun ; (B) Chef : pointage, rapport, signalements ; (C) Conducteur : validations, commandes, planning ; (D) documents chantier et création de chantier avec le Drive ; (E) appels d'offres ; (F) Secrétaire : factures, analytique et compte prorata (décision 100), après les points 2, 3 et 4 ; (G) indicateurs financiers de la Direction, après le point 3.
