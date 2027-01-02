# État du projet

Mis à jour le 1er janvier 2027. À tenir à jour à chaque livraison.

## En production (branche `main`, version `11d860c`)

- Dashboards Direction, Conducteur de travaux, Secrétaire de direction (accueil, menu, indicateurs) et Chef de chantier (étapes 1 et 2 : profil, chantiers affectés, écran dédié, instructions du conducteur).
- Gestion analytique (import et lecture des factures, affectation, analyses, exports).
- Assistant Sigma, fonctions vocales, agenda, lecture des mails.
- Moteur proactif : briefings programmés (supprimés dans la version locale, décision 138), rubrique « Consommation et coûts SIGMA ».

## En observation

Moteur proactif : période du 2 au 8 décembre 2026. Bilan à remettre le 9 décembre : taux de réussite, oublis et doublons, retards, interruptions, reprises, consommation de l'IA, coûts, limites Cloudflare. Les chiffres viennent de la rubrique « Consommation et coûts SIGMA » (captures fournies par le propriétaire). **Ne pas perturber ce moteur pendant la période.**

## Ordre des priorités (validé le 3 décembre 2026)

1. Clôture technique. 2. Moteur proactif. 3. Chef de chantier. 4. Secrétaire de direction. 5. Validation générale.

Le détail tâche par tâche est dans `suivi-des-taches.md`. Consignes : pas de nouveau projet technique non indispensable ; les tâches indépendantes avancent en parallèle.

## Branches

| Branche | Contenu | État |
|---|---|---|
| `main` | Production | En ligne |
| `sigma-test` | Support de l'environnement SIGMA TEST, réuni avec les Pull Requests n° 1 à 5 pour la recette | Jamais fusionnée dans `main` ; environnement à créer dans Cloudflare par le propriétaire (`procedures/sigma-test.md`) |
| `maintenance-phases-0-2` | Mémoire technique, agents, Skills, tests automatiques | Pull Request n° 1, en réception ; **non fusionnée**. Tant qu'elle ne l'est pas, ces documents et les contrôles GitHub n'existent que sur cette branche |
| `administratif-analytique` | Droits de la gestion analytique, circuit de validation, communication interne de la secrétaire | En test, non fusionnée ; part de `maintenance-phases-0-2` |
| `administratif-interface` | Nouvel écran d'accueil de la secrétaire (maquette validée), filtres de la fenêtre analytique | En test, non fusionnée ; part de `administratif-analytique` |
| `administratif-suivi-chantiers` | Suivi administratif des chantiers (fenêtre indépendante), rôle étendu du conducteur en gestion analytique | En test, non fusionnée ; part de `administratif-interface` |
| `securite-chantiers-alertes` | Chantiers autorisés stricts du conducteur, PDF protégé, retenues de garantie, alertes et rappels | En test, non fusionnée ; part de `administratif-suivi-chantiers` |
| `accueils-quatre-profils` | Correction de l'écran d'accueil des quatre profils (présentation et navigation), contrôle du pointage par le Conducteur, et suppression par le Chef de ses brouillons ; part de `refonte-visuelle` | Sur SIGMA TEST jusqu'à `a31508d` (comprend l'affichage du compte connecté, point S11, et l'accueil masqué sans connexion, point S12) ; pointage et rapport avec photo réussis le 29 décembre 2026, reste de l'essai attendu (`recette-sigma-test.md`, partie J) ; essais du compte prorata réussis ; comprend la présentation de Suivi, Analytique et alertes du Conducteur (décision 132) ; non fusionnée |
| `accueil-secretaire-direction` | Version unique à venir : Sigmabat, appels d'offres, contre-validation des factures, accès par personne, accueil de la secrétaire comptable, icône verte, module Personnel | En local le 2 janvier 2027, jamais envoyée |
| `factures-et-offres` | Réunion de `validation-factures` (contre-validation des factures fournisseurs, décisions 133 et 134) et de `appels-offres` (décision 135) | Réunies en local le 1er janvier 2027, jamais envoyées ; hors de la mise en service prévue le 4 janvier |
| `appels-offres` | Fenêtre Appels d'offres, Direction seule ; part de `accueils-quatre-profils` (`7fd3983`) | Développée en local le 1er janvier 2027, jamais envoyée ; hors de la mise en service prévue le 4 janvier |
| `personnel-v1` | Fenêtre Personnel : fiches et habilitations (décision 142) ; part de la réunion Sigmabat, appels d'offres et contre-validation (`5ebbf47`) | Développée en local le 2 janvier 2027, jamais envoyée |
| `sauvegarde-avant-*` | Points de retour avant chaque grande publication | À conserver |

## En attente d'une décision du propriétaire

- Retour sur l'écran du chef de chantier sur tablette, avant l'étape 3 (pointage et rapport journalier).
- Fusion de la Pull Request n° 1, puis activation de la protection de la branche `main` (principe validé).
- Séparation entre « fusionner » et « mettre en production » (proposition dans `procedures/protection-github.md`).
- Les constats de `points-a-traiter.md`.
- **Mise en service de SIGMA TEST (huit étapes), puis recette des cinq Pull Requests : prioritaire.**
- Validation réglementaire des durées de conservation (trois ans, provisoire).
- Questions ouvertes du module Personnel (`module-personnel.md`).
- À la mise en ligne : confirmer les chantiers autorisés de chaque conducteur.
- Google Drive : accès personne par personne validé ; aucune autorisation Google nouvelle sans accord.
- Modèles de compte prorata à transmettre.

## Hors de l'ordre des priorités, non planifié

Sauvegarde indépendante des données (priorité technique reconnue, non planifiée) · centre de maintenance · R2 · Google Drive. Ils ne démarrent que sur décision du propriétaire ; consigne en cours : aucun développement technique non indispensable aux priorités.

## Vocabulaire

- **Phases 0 à 2** : 0 mémoire technique, 1 fiches d'agents et de Skills, 2 tests automatiques. Les phases suivantes (centre de maintenance, contrôles en production) ne sont pas décidées.
- **Compte prorata** : compte des dépenses communes d'un chantier réparties entre les entreprises ; modèles attendus du propriétaire.
- **Priorité 5** : l'écran d'accueil du profil Secrétaire existe ; le dashboard complet (cinq maquettes à valider) et l'ouverture de la gestion analytique à ce profil restent à faire.

## Jamais vérifié en conditions réelles

Reconnaissance des fiches `.claude/agents/` et `.claude/skills/` par Claude Code à l'ouverture d'une session dans le dépôt (les essais de réception ont été faits par des sessions neuves à qui l'on a demandé de lire ces fiches) ·

Durée réelle de retour dans le temps de la base Cloudflare · publication de SIGMA TEST · comportement de Google Drive avec un compte dédié · écran du chef sur la tablette du chantier · fonctionnement hors connexion et notifications en arrière-plan (ne pas les annoncer tant qu'ils ne sont pas testés).

## À venir, déjà décidé

- Personnel et pointages : 1 pointage individuel côté chef, 2 saisie groupée, 3 transmission au dashboard Administratif, 4 contrôle et corrections par la secrétaire, 5 validation et historique, 6 export des variables de paie.
- Chef de chantier : 3 pointage et rapport journalier, 4 photos, signalements et demandes de commande, 5 livraisons et plans, 6 terrain.
- Fichiers : R2 activé avec les photos et rapports du chef ; migration des factures en huit étapes, plus tard, avec accord.
- Centre de maintenance dans le dashboard Direction, d'abord en lecture seule, données réelles uniquement, avec trois états distincts : opérationnel, non configuré, contrôle non exécuté.
