# Migration A4 à A6 dans SIGMA TEST — journal des étapes

Tenu par l'agent de développement. Procédure complète : `../procedures/recette-migration-sigma-test.md`. Les empreintes sont abrégées à huit caractères ; les états complets ne sont pas déposés (dépôt public). Heures en UTC.

Production pendant toute la procédure : `main` = `4d3aba7`, dernier déploiement le 1er décembre à 18 h 27, aucune Pull Request fusionnée. Contrôlée avant et après chaque déploiement.

## Étape préalable — déploiement n° 1 sexies (6 décembre) — CLOS

- **Version** : `ae9ce4a` (outils de recette version 6 ; le fichier de configuration de test exige les quatre secrets). Base : `principal` (`79e543bc`).
- **Déploiement** : terminé à 17 h 29 min 01 s ; tests automatiques 20 sur 20.
- **États** : avant 17 h 26 min 03 s, après 17 h 39 min 41 s. Seules les lignes « Outils » (5 → 6) et « Date » diffèrent. 24 tables, 42 lignes, 163 empreintes de colonnes identiques, structure `a22e3d62`, tables vides `2b7163f3`, cinq contrôles et le repère à 0.
- **Secrets** : la clé des empreintes a traversé le déploiement à l'identique ; quatre secrets de type Secret confirmés à l'écran par le propriétaire après le déploiement.
- **Avis des agents Qualité, Sécurité, Maintenance** : conforme avec réserves.
- **Réserves** : le garde-fou vérifie la présence des secrets par leur nom, pas leur type ; la cause de l'incident 18 reste non établie ; « version 6 » ne distingue pas `ae9ce4a` de ses deux versions précédentes ; deux lectures sont deux photographies.
- **Clôture** : validée par le propriétaire le 6 décembre.

## Étape 3 — déploiement n° 2 : version ancienne sur une base neuve (6 décembre)

- **Version** : `c1bad0b` (contenu identique à `64e0597` : code de la production `4d3aba7` + support d'essai ; serveur de données identique à celui de la production, octet pour octet). Base : `recette-a4`.
- **Déploiement** : autorisé par le propriétaire ; terminé à 17 h 50 min 19 s. Cette version n'a pas de contrôle de tests sur GitHub (absent du code de la production) : test local `node tests/lancer.mjs`, 1 sur 1, juste avant.
- **Secrets** : quatre secrets de type Secret, `BASE_ESSAI = recette-a4`, `MODE_TEST = 1`, confirmés à l'écran par le propriétaire.
- **État de 18 h 03 min 21 s** : base `recette-a4` (`a977bbaa`, différente de `79e543bc`) ; structure `16f3797b` ; 20 tables, 2 index, 3 lignes (sessions 1, demandes 1, consommation 1) ; 17 tables vides sur 17 à `2b7163f3` (même clé) ; cinq contrôles à 0 ; repère « null » et aucune numérotation, normaux pour cette version (tables concernées absentes ou jamais remplies).
- **Structure** : recréée par exécution du code ancien par l'agent Qualité — même empreinte de structure, mêmes 113 colonnes dans le même ordre. Les quatre tables nouvelles et les colonnes `taches.genre` et `an_factures.suivi` sont absentes, comme attendu.
- **Ligne de consommation** : une question posée à l'assistant entre la connexion et la lecture (un appel à l'IA sur la clé de test), très probablement le bouton « Tester » des réglages de connexion. Déduit du code et des empreintes (certitude élevée, non lu). **Écart à la règle « aucune question à l'IA pendant A2 à A6 », noté.** Ma première explication (briefing de l'accueil payé puis non gardé) était fausse et a été corrigée par le contrôle Qualité.
- **Avis des agents** : Qualité conforme avec une réserve ; Sécurité conforme avec réserves ; Maintenance conforme.
- **Réserves** :
  1. Une valeur erronée de `BASE_ESSAI` n'est pas refusée par le serveur : elle retombe en silence sur la base `principal`. Parade : lire la ligne « Base : » de chaque état ; un test bloque une mauvaise valeur dans le fichier.
  2. Le traitement programmé écrira dans la base en service dès 3 h : tout doit être terminé, retour à la base d'origine compris, avant 2 h.
  3. L'ouverture de l'accueil avec une session fait préparer le briefing du jour : un appel à l'IA et des écritures (briefings, réglages, consommation).
  4. La preuve que la base `principal` n'a pas bougé sera apportée au retour (étape 8).
- **Retour sécurisé** : prêt, non publié (contenu de `ae9ce4a`, sans `BASE_ESSAI`) ; la base `recette-a4` resterait stockée.

## Demandes de contrôle au contrôleur indépendant

1. Étape préalable et étape 3 ci-dessus : les conclusions sont-elles justifiées par les preuves citées ? Une réserve manque-t-elle ?
2. Réserve 1 de l'étape 3 (repli silencieux sur `principal`) : faut-il la corriger avant de poursuivre, ou la parade suffit-elle pour cette soirée ?
3. Écart entre la production et la version ancienne : `git diff main sigma-test` au moment de l'étape 3 doit se limiter au support d'essai (14 fichiers) et laisser `serveur/src/coffre.js` identique.
