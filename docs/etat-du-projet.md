# État du projet

Mis à jour le 2 décembre 2026. À tenir à jour à chaque livraison.

## En production (branche `main`, version `4d3aba7`)

- Dashboards Direction, Conducteur de travaux, Secrétaire de direction (accueil, menu, indicateurs) et Chef de chantier (étapes 1 et 2 : profil, chantiers affectés, écran dédié, instructions du conducteur).
- Gestion analytique (import et lecture des factures, affectation, analyses, exports).
- Assistant Sigma, fonctions vocales, agenda, lecture des mails.
- Moteur proactif : briefings programmés avec réglages par personne, rubrique « Consommation et coûts SIGMA ».

## En observation

Moteur proactif : période du 2 au 8 décembre 2026. Bilan à remettre le 9 décembre : taux de réussite, oublis et doublons, retards, interruptions, reprises, consommation de l'IA, coûts, limites Cloudflare. Les chiffres viennent de la rubrique « Consommation et coûts SIGMA » (captures fournies par le propriétaire). **Ne pas perturber ce moteur pendant la période.**

## Ordre des priorités validé

1. Création de SIGMA TEST.
2. Agents, Skills et mémoire technique — phases 0 à 2.
3. Alertes et rappels intelligents.
4. Dashboard Chef de chantier et pointages.
5. Dashboard Secrétaire de direction et gestion analytique.
6. Tests complets des quatre profils.

## Branches

| Branche | Contenu | État |
|---|---|---|
| `main` | Production | En ligne |
| `sigma-test` | Support de l'environnement SIGMA TEST | Non fusionnée ; environnement à créer dans Cloudflare par le propriétaire |
| `maintenance-phases-0-2` | Mémoire technique, agents, Skills, tests automatiques | En attente de validation |
| `sauvegarde-avant-*` | Points de retour avant chaque grande publication | À conserver |

## En attente d'une décision du propriétaire

- Validation graphique des cinq maquettes du dashboard Secrétaire (aucun développement avant).
- Retour sur l'écran du chef de chantier sur tablette, avant l'étape 3 (pointage et rapport journalier).
- Activation de la protection de la branche `main`.
- Création du compte Google dédié et du dossier d'essai pour Google Drive (option retenue : compte professionnel dédié, lecture seule par défaut, essai dans SIGMA TEST d'abord).
- Modèles de compte prorata à transmettre.

## Jamais vérifié en conditions réelles

Durée réelle de retour dans le temps de la base Cloudflare · publication de SIGMA TEST · comportement de Google Drive avec un compte dédié · écran du chef sur la tablette du chantier · fonctionnement hors connexion et notifications en arrière-plan (ne pas les annoncer tant qu'ils ne sont pas testés).

## À venir, déjà décidé

- Alertes à quatre niveaux, rappels J-1, J, J+1, J+3, J+7, remontée à la Direction des alertes critiques non traitées — sur une branche séparée.
- Chef de chantier : 3 pointage et rapport journalier, 4 photos, signalements et demandes de commande, 5 livraisons et plans, 6 terrain.
- Fichiers : R2 activé avec les photos et rapports du chef ; migration des factures en huit étapes, plus tard, avec accord.
- Centre de maintenance dans le dashboard Direction, d'abord en lecture seule, données réelles uniquement, avec trois états distincts : opérationnel, non configuré, contrôle non exécuté.
