# Organisation en deux axes — étude du 10 décembre 2026

Étude demandée par le propriétaire le 10 décembre à 9 h 07. Elle a été réalisée par trois agents en lecture seule : Développeur, Sécurité et Contrôleur.

**Aucun développement, aucune fusion, aucun déploiement.** La sécurisation de SIGMA TEST reste prioritaire. La recette A5 reste suspendue.

## Les deux axes

- **Axe 1** : plan de sécurisation de SIGMA TEST (`plan-securisation-sigma-test.md`), lots L0 à L8. Il est **prioritaire**.
- **Axe 2** : conception des tableaux de bord Direction, Conducteur, Chef de chantier et Secrétaire, et de SIGMA BRAIN.

## État des lieux (constaté dans le code)

**En production** (`main` 4d3aba7) :
- quatre profils, avec 11 droits ;
- accueil de la Direction et du Conducteur ;
- écran du Chef ;
- Secrétaire avec l'ancien accueil ;
- assistant (13 outils), briefing et programme du matin (rédaction par l'IA inopérante, 2.6) ;
- analytique ;
- tâches et instructions, listes, photos, idées, agenda, mails en lecture, voix, actualités, ProGBat, consommation.
- `main` **n'a pas de tests automatiques**.

**Développé, contrôlé, non déployé** : une seule chaîne linéaire de 25 versions au-dessus de `main`, de `95d9fc4` à **`03d8600`** (lot A).

| Étape | Contenu |
|---|---|
| `95d9fc4` | Mémoire technique, agents, Skills, **tests automatiques**, contrôles GitHub |
| `a96a4db` | Droits analytiques séparés, circuit de validation, communication interne (4.4, 4.10) |
| `78cc0da` | Nouvel accueil de la Secrétaire, écran `#adm` (4.3) |
| `09302d9` | Suivi des chantiers (`suivi.html`), rôle étendu du conducteur (4.8) |
| `f09cd93` | Chantiers autorisés stricts, PDF protégé, retenues, alertes à 4 niveaux (4.13, 4.15, 4.16, 2.3 à 2.5) |
| `03d8600` | Lot A : nouvelles permissions, bascule des comptes, désactivation d'urgence, comptes de Direction réservés au propriétaire |

- Sa mise en production dépend de la recette A5, elle-même suspendue jusqu'à la fin de l'axe 1.
- Les branches `chef-chantier` (déjà fusionnée), `claude/brave-lovelace-r5ymqo` et `essai-fusion` sont périmées.

**Reste à développer** (d'après le suivi) :

| Profil ou fonction | Tâches |
|---|---|
| Direction | 4.17, 1.16, 1.15 |
| Conducteur | 6.17, 1.15 |
| Chef | 3.4 à 3.7, 3.9, 3.10 ; 1.8 bloqué |
| Secrétaire | 4.6, 4.7 (bloqué), 4.11, 4.12, 4.9 |
| Briefing et moteur proactif | 2.6 à 2.12, 1.17 |
| SIGMA BRAIN | 6.1 à 6.18, à étudier |
| Centre de maintenance | CM.1 à CM.9, en réserve |
| Validation générale | 5.1 à 5.5 |
| Exploitation | 1.6, 1.7, 1.10 |

## Dépendances avec la sécurisation

| Évolution de l'axe 2 | Pas d'essai dans SIGMA TEST avant | Pas de publication avant |
|---|---|---|
| Toute évolution | L8 | Sa propre recette, avec accord nommant la branche et la version |
| Appel à l'IA (assistant enrichi, synthèses, SIGMA BRAIN, PDF) | L4 (IA simulée) | L8, plus la liste fermée des champs envoyés et la revue Sécurité |
| Appel réel, même ponctuel | Séance L5 et jeux approuvés | — |
| Nouvelle route ou action d'écriture | Inscription dans l'inventaire L2 | Tests de droits côté serveur pour les 4 profils |
| Nouvelle source externe | L1 et L1b ; accord pour toute autorisation Google | Revue Sécurité |
| Proactivité, traitements programmés | L2 et L4 | Étude des coûts (6.14) ; 2.6 corrigé |
| Nouvelle table ou donnée stockée | Accord ; classement des colonnes (L5-R5) | Durée de conservation décidée |

**Fichier commun avec la sécurisation** : seulement `serveur/src/index.js` (début de `fetch`, tables `ROUTES` et `DROIT_EXIGE`). Le conflit sera léger si les nouvelles routes sont ajoutées en fin de table. L'axe 2 ne touche ni aux fichiers `essai*`, ni à `wrangler.test.jsonc`, ni à `essai/preparer.mjs`.

## Ce qui peut avancer sans risque

1. **Conception** : fiche fonctionnelle par tableau de bord (besoins, sources, droits, « Données non disponibles »).
2. **Matrice de droits** profil × donnée × action. Elle génère ensuite les tests des routes et des outils de l'assistant.
3. **Maquettes HTML statiques**, avec des données fictives `[ESSAI]` et un bandeau « MAQUETTE ». Aucun appel réseau. Jamais servies par `sigma-test` ni par la production.
4. **Code sur une branche partie de `03d8600`**, et non de `main` :
   - `main` n'a pas de tests ;
   - partir de `main` produirait des conflits majeurs avec la chaîne non déployée.
   Tests locaux sans réseau (base en mémoire, IA simulée), aucune clé. Après l'accord écrit du propriétaire sur la maquette correspondante.
5. **Outillage de validation**, en semaines 2 et 3 (environ 15 h, Contrôleur) :
   - serveur d'aperçu local avec données fictives et bandeau « APERÇU LOCAL » ;
   - rejeu 4 profils × 3 tailles d'écran ;
   - tests de contrat entre page et serveur.

**SIGMA BRAIN** reste au stade de l'étude et des maquettes : la vision interdit tout développement sans accord écrit, et ses préalables (1.8, 1.15, 1.16, 6.17) ne sont pas levés.

## Règles de l'axe 2

- Dépôt public : aucun nom, chantier, montant ou adresse réels ; exemples en `example.com` et `[ESSAI]` ; aucun identifiant de version Cloudflare.
- Aucune clé, aucun appel réel, aucune liaison à une base réelle ; aucun envoi sur `sigma-test` hors des points d'arrêt.
- Un seul fil de publication, piloté par l'axe 1. L'axe 2 ne demande **aucun accord de déploiement avant L8**.
- Les versions d'essai (E′, A′, B′, G′) ne reçoivent que les lots de l'axe 1. Les branches de l'axe 2 seront reportées sur la version sécurisée, jamais l'inverse.
- Les tests de sécurité de l'axe 1 deviennent obligatoires sur les branches de l'axe 2 dès qu'ils existent.
- Pas d'essai « pour voir » dans le navigateur de travail : profil dédié, mémoire locale vide, aucune saisie réelle.

## Définitions

**Prêt** (l'évolution attend son essai) :
1. Maquette relue, avec un « oui » écrit.
2. Matrice de droits complétée.
3. Branche à jour, zones de `index.html` réservées.
4. Tests, construction et contrôles au vert, aucun test retiré.
5. Nouveaux tests de droits pour les 4 profils.
6. Aperçu local : 4 profils × 3 tailles, sans débordement ni appel externe.
7. Voix, logo et données préservés.
8. Coût de l'IA estimé.
9. Jeu fictif approuvé (PJ).
10. Revue Sécurité et Qualité, documentation à jour.
11. Plan d'essai écrit.

**Terminé** :
1. Essai dans SIGMA TEST sécurisé, critères L8 tenus.
2. Essais par profil conformes.
3. Validation écrite.
4. Mise en production par la méthode en 10 étapes, avec contrôles juste après et le lendemain.
5. Mémoire à jour.
6. Retour arrière possible.

## Planning proposé

Un seul **rendez-vous hebdomadaire du propriétaire** (environ 1 h), qui regroupe ses gestes et ses validations. Jours fériés : 25 décembre et 1er janvier.

| Période | Axe 1 (prioritaire) | Rendez-vous du propriétaire | Axe 2 |
|---|---|---|---|
| 10 et 11 déc. | Coupure des Preview URLs (production puis `sigma-test`) ; reste de L0 | Gestes L0 | Choix des priorités de l'axe 2 |
| 14 au 18 déc. | L1, L1b (dont `preview_urls: false` dans la configuration d'essai) | Contrôle de L1 | Fiches fonctionnelles ; matrice de droits v1 |
| 21 au 24 déc. | L2, L3, début de L4 | **PJ** (jeux des deux axes) ; maquettes, 1ʳᵉ relecture | Maquettes des 4 profils ; jeu fictif de l'axe 2 ; serveur d'aperçu |
| 28 au 31 déc. | Fin de L4, L5, L5-R5, L5b, L6 | Maquettes : « oui » écrit ; contrôle de L5 | Code sur branche (partie de `03d8600`) des tableaux de bord acceptés ; tests de droits |
| 4 au 8 janv. | L7, **P1**, **P2**, **L8** (3 soirées) | P1 et P2 ; soirées L8 | Évolutions « prêtes » en file d'attente |
| À partir du 11 janv. | P3, P4, P5, **PA5** (recette A5) | PA5 | Mise en production de la chaîne existante (lot A) après A5 ; puis essais de l'axe 2 dans SIGMA TEST sécurisé et production, un lot à la fois |

**Risques** :
- un retard de L5 décale L8 d'une semaine ;
- la fatigue de fin d'année : déplacer un rendez-vous, jamais le dédoubler ;
- des conflits dans `index.html` : zones réservées à l'avance.

## Indicateurs à ajouter au suivi

- **Par tâche** : axe, étape (conception, maquette, branche, prêt, essai ST, validé, production), critères de « prêt » remplis (x/11), tests, geste attendu du propriétaire, jalon bloquant, reste à faire.
- **Synthèse en tête** :
  - axe 1 : lots faits sur 12, prochain jalon ;
  - axe 2 : nombre d'évolutions par étape, file d'attente de SIGMA TEST ;
  - gestes en attente du propriétaire ;
  - indicateurs de sécurité : appels externes interdits (0), appels réels hors séance (0), Preview URLs coupées.

## Décisions du propriétaire (10 décembre, 9 h 35)

- **Principe des deux axes validé.** La sécurisation reste prioritaire et ne doit subir aucun retard.
- **Ordre de priorité de l'axe 2** :
  1. Centre de maintenance SIGMA.
  2. Tableau de bord du Chef de chantier, d'abord le pointage du personnel, les photos et le rapport journalier vocal.
  3. Conducteur de travaux.
  4. Secrétaire de direction.
  5. Direction.
  6. SIGMA BRAIN.
- **Centre de maintenance** :
  - conçu en plusieurs phases, la première en lecture seule ;
  - il centralise progressivement les contrôles faits aujourd'hui à la main dans Cloudflare, GitHub et Anthropic ;
  - il prévoit un **espace de contrôle indépendant** : rapports de ChatGPT, réserves, validations et autorisations de la Direction ;
  - point de départ : la maquette existante (`Centre de maintenance SIGMA`, données fictives).
- **Autorisé dès maintenant, sans attendre le 21 décembre**, si cela ne ralentit pas la sécurisation : conception fonctionnelle, fiches de besoins, tableau des droits, maquettes avec des données **exclusivement fictives**.
- **Branche de départ `03d8600`** : accord de principe, sous réserve d'une vérification des dépendances et des risques de conflit avec les lots de sécurisation.
- **Rendez-vous hebdomadaire de synthèse** conservé, sans empêcher les validations ponctuelles.
- **Non autorisés pour l'axe 2** : développement de code, fusion, déploiement, données réelles. La recette A5 reste suspendue.
