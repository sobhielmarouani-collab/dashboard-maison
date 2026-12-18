# Lot L1 — dossier technique

**14 décembre 2026, 13 h 43 : développement autorisé (décision 115)** sur la branche `securisation-l1` (départ `sigma-test` `625f034`), Miniflare autorisé comme outil de test. Aucun envoi avant P1.

**14 décembre 2026, 14 h 29 : L1 validé en local (décision 116)**, commit `4c2a733`. Corrections 1 à 3 du contrôle indépendant à faire avant P1 ; documentation avant fusion ; plafond de `/essai/csp` en L1b.

**14 décembre 2026, 14 h 29 : L1b autorisé en local (décision 117)** sur la branche `securisation-l1b`, partie de `4c2a733`.

**14 décembre 2026, 15 h 54 : L1b validé en local (décision 118)**, commit `abf3b87`, écart 1 accepté. Avant P1 : L3 (exigence de clé retirée), puis retrait de la clé D sur autorisation distincte. **17 décembre 2026, 11 h 12 : liaison de la clé D retirée du Worker `sigma-test` par le propriétaire (décision 130) ; clé conservée dans Anthropic.** **18 décembre 2026 : P1 fait, parcours écrit vérifié en simulation (décision 131).**

**14 décembre 2026, 15 h 55 : L2 et L3 autorisés en local, en parallèle (décision 119)**, branches `securisation-l2` et `securisation-l3`, parties de `abf3b87`.

**Exigences de remise pour L2 et L3 (propriétaire, 14 décembre 2026, 17 h 20).** Les deux lots restent indépendants pendant leur développement. Pour chaque lot, la remise comprend :
1. le code complet ;
2. la liste des fichiers modifiés ;
3. le détail des protections développées ;
4. les tests automatiques et leurs résultats ;
5. les risques résiduels ;
6. les conflits prévisibles entre L2 et L3 ;
7. la procédure de retour arrière ;
8. les limites techniques rencontrées ;
9. un rapport de conformité aux exigences du lot.

Données fictives et services simulés uniquement : aucun appel IA réel, aucun envoi de mail, aucune intervention sur les clés, sur SIGMA TEST ou sur la production ; aucun push distant, aucune fusion, aucun déploiement. Contrôle séparé de chaque lot, puis contrôle de leur intégration commune. **L4 attend une autorisation distincte.**

**14 décembre 2026, 19 h 15 : L2 et L3 validés, puis leur réunion locale validée au commit `fc34c88` (décisions 120 et 121).** L4 partira de ce commit, sur autorisation distincte.

**14 décembre 2026 : L4 développé en local par Claude (décision 122)**, branche `securisation-l4` sur `fc34c88`. Remise : Worker d'essai `794d046d…`, archive `860949cf…`, correctif `00a3569d…` ; détail dans `docs/l4-resultats.md` de la branche. Contrôle indépendant à confier à un autre intervenant que Claude.

**15 décembre 2026, 5 h 06 : L4 validé en local avec la version de Codex (décision 123)**, arbre `f8aa644f…`, Worker `cd1f0feb…`. La remise v2 de Claude est abandonnée. L5 sur autorisation distincte.

Préparé le 11 décembre 2026, en lecture seule, à partir du plan de sécurisation (`plan-securisation-sigma-test.md`, réserves R1, R2, C1, C2) et du code actuel de la branche `sigma-test`. **Le démarrage de L1 attend l'accord écrit du propriétaire.** Aucun dépôt de code modifié, aucun déploiement, aucune intervention sur les clés.

## 1. Objet et limites

L1 pose la **garde réseau fermée par défaut** de SIGMA TEST et le banc d'essai qui la prouve. Il ne déploie rien.

| Inclus dans L1 | Hors L1 |
|---|---|
| Point d'entrée propre à l'essai, garde importée en premier | Marqueur de construction, contrôle de l'hôte, passage du Worker avant les fichiers servis (`run_worker_first`), arrêt si une clé d'IA est présente hors séance : **L1b** |
| Liste blanche exacte des sorties | Clé d'IA absente par défaut : **L3** |
| Météo et actualités entièrement simulées (serveur et page) | IA simulée : **L4** ; séance d'appel réel : **L5** |
| Empreintes CSP calculées et copie de l'interface nettoyée | Pose effective des en-têtes CSP sur les pages : dépend de `run_worker_first` (**L1b**) |
| Banc Miniflare sur le fichier construit, sans aucun appel externe réel | Report sur les versions E′, A′, B′, G′ : **L7** ; envoi dans SIGMA TEST : point d'arrêt **P1** |

L1 n'est jamais déployé seul : le premier envoi dans SIGMA TEST est celui de E′ au point P1, une fois L1 à L7 terminés hors ligne. L8 n'est pas un préalable à P1 : c'est la phase de validation dans SIGMA TEST, qui commence après P1 (voir la chronologie en section 8).

## 2. Sorties actuelles de SIGMA TEST et traitement prévu

Relevé dans le code de la branche `sigma-test`.

**Côté serveur**

| Service | Fichier | Traitement en L1 |
|---|---|---|
| Anthropic (IA) | `modele.js`, `proactif.js`, `analytique.js` (bibliothèque Anthropic) | Refusé par la garde ; admis plus tard seulement en relecture autorisée de séance (L5) |
| Google, vérification de connexion (`www.googleapis.com/oauth2/v3/certs`) | `google.js` | **Seule sortie admise** : `GET`, adresse exacte, sans paramètre ni corps |
| Google, jetons et agenda (`oauth2.googleapis.com`, `www.googleapis.com/calendar`) | `agenda.js` | Refusé, message clair |
| Gmail (`gmail.googleapis.com`) | `gmail.js` | Refusé |
| Synthèse vocale Google (`texttospeech.googleapis.com`) | `voix.js` | Refusé ; la page garde la voix du navigateur |
| ProGBat (`api.progbat.com`) | `progbat.js` | Refusé |
| Météo et géocodage (`api.open-meteo.com`, `geocoding-api.open-meteo.com`) | `proactif.js` | Remplacés par une météo simulée, aucun envoi de commune ni de coordonnées |
| Actualités (sept sites de presse et Google News) | `actualites.js` | Remplacées par des actualités simulées |
| Adresses libres saisies (`https://` générique) | `suivi.js`, `actualites.js` | Refusées |

**Côté page (copie servie par SIGMA TEST)**

| Ressource | Traitement en L1 |
|---|---|
| Polices Google (`fonts.googleapis.com`), `preconnect`, `prefetch`, `dns-prefetch` | Retirées de la copie par `essai/preparer.mjs` |
| Radio (`*.api.radio-browser.info`) | Retirée de la copie |
| Météo dans la page (`api.open-meteo.com`, géocodage) | Remplacée par la météo simulée |
| Connexion Google (`accounts.google.com/gsi`) | Seule ressource tierce admise ; liste exacte relevée pendant L1 |
| Liens vers Gmail, Agenda, Drive | Simples liens : la navigation de premier niveau n'est pas bloquable par la CSP ; contrôle par revue et rejeu (limite connue du plan) |
| `sw.js` | Déjà absent de la copie |

**Point de vigilance du propriétaire, intégré** : la garde couvre aussi les **tâches programmées** (passage `scheduled`), les **tâches après réponse** (`waitUntil`) et le **constructeur de l'objet de base** (`Coffre`), pas seulement les routes ; et elle couvre **tous** les services externes ci-dessus, pas seulement Anthropic.

## 3. Fichiers

| Fichier | Changement | Production touchée ? |
|---|---|---|
| `serveur/src/essai/garde.js` | Nouveau : remplace `globalThis.fetch` par une version fermée par défaut, fige la propriété, analyse l'adresse (`URL`, hôte exact), relit méthode, en-têtes et corps (chaîne ou `Request`), impose `redirect: "manual"`, refuse 3xx, `Upgrade` et WebSocket, liste fermée d'en-têtes sortants, une ligne de journal par sortie tentée sans contenu | Non |
| `serveur/src/entree-essai.js` | Nouveau point d'entrée : importe la garde en premier, puis le code commun | Non |
| `serveur/src/essai/simulations.js` | Nouveau : météo et actualités simulées, fixes, sans appel | Non |
| `serveur/wrangler.test.jsonc` | `main` pointe vers `src/entree-essai.js` | Non (fichier propre à SIGMA TEST) |
| `serveur/essai/preparer.mjs` | Nettoyage de la copie (polices, préchargements, radio, météo de la page), calcul d'une empreinte SHA-256 par bloc de script en ligne pour la CSP | Non |
| `serveur/src/index.js` | Route `/essai/csp` (comptage des rapports, sans contenu) ; branchement des simulations seulement si la garde est active | Code commun : modification limitée, sans effet en production, prouvée par test |
| `serveur/tests/garde-*.test.mjs`, `serveur/tests/banc/` | Nouveaux tests et banc Miniflare | Non |
| `docs/architecture.md`, `docs/decisions.md`, `docs/suivi-des-taches.md`, `docs/dependances-et-versions.md` | Mise à jour dans la même branche | — |

Fichiers de la production **intacts** (principe du plan) : `modele.js`, `proactif.js`, `analytique.js`, `coffre.js`, `comptes.js`, `wrangler.jsonc`, `index.html` du dépôt.

## 4. Banc d'essai et tests

Le banc charge le **fichier construit** de SIGMA TEST (construction sans publication), pas la source, dans Miniflare, sans réseau réel : toute sortie non admise doit être refusée par la garde avant d'atteindre le réseau.

| N° | Test | Attendu |
|---|---|---|
| G1 | `fetch` vers une adresse quelconque, depuis une route | Refus, journal d'une ligne |
| G2 | Même appel depuis le passage programmé | Refus |
| G3 | Même appel dans une tâche après réponse | Refus |
| G4 | Même appel dans le constructeur de l'objet de base | Refus |
| G5 | Appel par un objet `Request` au lieu d'une chaîne | Refus |
| G6 | Adresse proche de la liste blanche (sous-domaine, majuscules, point final, port, chemin ou paramètre ajouté) | Refus |
| G7 | `GET` exact vers les certificats Google | Admis, sans cookie, `Authorization` ni `Referer` |
| G8 | Réponse 3xx | Refusée |
| G9 | En-tête `Upgrade`, WebSocket | Refusés |
| G10 | Tentative de réaffecter `fetch` après la garde | Impossible (propriété figée) |
| G11 | Appel par la bibliothèque Anthropic (clé factice) | Refus par la garde ; aucune requête ne part |
| G12 | Gmail, agenda, ProGBat, voix | Refus avec message clair |
| G13 | Météo et actualités | Réponses simulées, aucune sortie |
| G14 | Contrôle statique du fichier construit | Garde en tête, aucun `cloudflare:sockets`, aucun `caches`, aucune réaffectation de `fetch` |
| G15 | Copie de l'interface | Sans polices Google, préchargements, radio ni `sw.js` ; une empreinte CSP par bloc de script en ligne, et toutes correspondent |
| G16 | Journal de la garde | Identifiant, chemin, décision ; ni contenu, ni adresse personnelle, ni secret |
| G17 | Non-régression de la production | `wrangler.jsonc` identique à `main` ; le code de `main` n'importe ni la garde ni les simulations ; tests serveur existants tous réussis |
| G18 | Absence d'appel réel pendant toute la suite | Aucune requête sortante observée hors du banc |

Commandes prévues : `cd serveur && npm test` (existants et nouveaux), construction de SIGMA TEST sans publication, `node outils/verifier-interface.mjs`, `node outils/verifier-secrets.mjs`.

## 5. Dépendances et décisions à prendre avant le démarrage

1. **Accord écrit de démarrage de L1**, nommant la branche de travail (proposition : `securisation-l1`, partie de la tête de `sigma-test` au moment du démarrage, empreinte notée).
2. **Banc Miniflare** : Miniflare est déjà fourni avec Wrangler 4. L'ajouter comme dépendance de développement explicite (gratuite, sans effet en production) demande votre accord et une ligne dans `dependances-et-versions.md`.
3. **Ressources exactes de la connexion Google** : relevées pendant L1, sur un profil de test ; tout ajout à la liste est un écart documenté.
4. **Clôture de L0** : non bloquante pour développer L1 hors ligne, mais L1 ne sera reporté nulle part avant la fin de L0 et les points d'arrêt suivants.

## 6. Estimation, contrôles, retour arrière

- **Estimation du plan** : 2 à 3 jours ouvrés pour L1, puis 1 à 1,25 jour pour L1b.
- **Contrôles** : Maintenance (développement), Sécurité (garde, liste blanche, CSP), Qualité (banc et tests) ; puis contrôle indépendant ; puis votre validation. Aucun envoi dans SIGMA TEST avant P1.
- **Retour arrière** : le travail reste dans sa branche ; rien n'étant publié, l'abandon consiste à ne pas fusionner la branche. La production n'est jamais concernée.

## 7. Situation actuelle à garder en tête

- (Situation antérieure au 17 décembre, 11 h 12 : la clé D a depuis été retirée, décision 130.) La clé D est posée dans SIGMA TEST ; le programme du matin y est désactivé dans les réglages pendant la surveillance. Tant que L1, L1b et L3 ne sont pas en service, rien dans le code n'empêche un appel réel si une page de SIGMA TEST est utilisée.
- Une fois en service, la garde de L1 refusera tout appel à Anthropic hors séance autorisée, même si une clé reste posée.

## 8. Chronologie des lots et des points d'arrêt (précision du 11 décembre)

L8 comprend une validation dans SIGMA TEST ; il exige donc un envoi préalable, autorisé au point P1. L'ordre est le suivant :

| Phase | Contenu | Où | Autorisation |
|---|---|---|---|
| A. Développement hors ligne | L1, L1b, L2, L3, L4, L5, L5-R5, L5b, L6, L7 ; banc Miniflare sur le fichier construit ; rejeu dans un Chrome vierge sur une copie locale | Branches dédiées, aucun envoi | Accord de démarrage de chaque lot |
| B. Report | L7 : report de la sécurisation sur E′, V, A′, B′, G′ ; même suite de sécurité sur chaque fichier construit ; contrôles des trois agents | Branches, aucun envoi | Inclus dans la phase A |
| C. Premier envoi | **P1** : envoi de E′ dans SIGMA TEST, sur la base `principal`, clé d'IA absente ; premiers relevés (production intacte, garde active, aucune sortie interdite) | SIGMA TEST | Accord écrit P1, après contrôle indépendant |
| D. Validation | **P2** : envoi de la version de validation sur une base neuve dédiée ; **L8** : critères 1 à 7 et 10 à 11, relevés chaque soirée | SIGMA TEST | Accord écrit P2 |
| E. Appel réel (facultatif) | Séance **PR** : critères 8 et 9 de L8 | SIGMA TEST | Accord écrit pour la séance (date, plafond, échéance, pose puis retrait de la clé) |
| F. Versions de recette | **P3** (A′ sur `recette-a5`), **P4** (B′), puis **P5** (retour à E′) | SIGMA TEST | Accord écrit à chaque point |
| F bis. Lots A et B | **PAB** : entrée de la candidate A+B sur la base isolée `recette-lot-b`, après P1, essais rejoués sur la version durcie | SIGMA TEST | Accord écrit PAB, après contrôle indépendant |
| G. Clôture | Archivage des preuves de L8, contrôle indépendant ; ensuite seulement, reprise éventuelle de la recette A5 (**PA5**) | — | Accord écrit PA5 |

Conséquences :
- « L1 à L8 terminés » n'est jamais une condition d'un premier envoi : la condition de P1 est « L1 à L7 terminés et contrôlés hors ligne ».
- Les prérequis du lot 1 du copilote vocal pour un envoi dans SIGMA TEST restent : P1 franchi et L8 validé (phases C à D au moins).
- Tant que P1 n'est pas franchi, SIGMA TEST garde son code actuel, sans garde : la clé D posée et l'interrupteur « Programme » arrêté restent les seules protections, d'où la surveillance en cours.
