# Plan de développement — sécurisation durable de SIGMA TEST

Plan définitif proposé le 9 décembre 2026, d'après les orientations du propriétaire du même jour et les études des agents Maintenance, Sécurité et Qualité (lecture seule ; aucun appel réel). **Rien n'est autorisé : le développement commence seulement après l'accord P0.**

## Orientations retenues par le propriétaire

1. IA simulée **dynamique** (niveau 2), qui compose ses réponses à partir des seules données fictives.
2. Appel réel exceptionnel sous **double protection** : configuration temporaire côté serveur, plus confirmation explicite de la Direction.
3. Clé d'IA de SIGMA TEST **absente par défaut**, posée seulement pour une séance autorisée.
4. **Espace de travail Anthropic réservé à SIGMA TEST**, avec sa propre clé et son plafond de dépense (à étudier, puis à créer par le propriétaire).
5. Recette A5 suspendue jusqu'à la validation complète.

## Principes

- **Tout se décide côté serveur**, derrière `estEssai(env)`. La page ne porte aucune autorisation ; ses réglages ne sont qu'un confort.
- **Garde réseau à l'entrée du Worker de SIGMA TEST.** En mode essai, `globalThis.fetch` est enveloppé avant tout traitement, y compris dans le traitement programmé et dans l'objet de base. Seule une liste blanche d'hôtes passe : météo et vérification de la connexion Google. Tout le reste est refusé et journalisé, l'IA comprise, ainsi que tout usage ajouté plus tard.
  - Le client Anthropic installé lit `fetch` à chaque construction : il est couvert.
  - Les appels à l'IA sont servis par le simulateur, ou passent seulement pendant une séance autorisée.
- **Les fichiers de la production qui appellent l'IA ne changent pas** (`modele.js`, `proactif.js`, `analytique.js`), pas plus que `coffre.js` et `comptes.js`. La version n° 8 garde son code de production.
- **Liste stricte de ce qui part vers l'IA lors d'un appel réel.** Seuls des chemins nommés sont admis (briefing, et éventuellement des phrases d'essai fixes de l'assistant). La garde contrôle le corps de la requête sortante :
  - champs autorisés seulement ;
  - aucun `etat`, historique, adresse électronique ni jeton ;
  - toute donnée métier marquée « [ESSAI] » ;
  - empreinte égale à celle affichée lors de la confirmation.
  - Le texte libre et les PDF fournis par la page sont exclus des appels réels.
- **Le serveur ne peut pas distinguer un geste d'une requête forgée.** Contre un briefing forgé, la protection repose sur la simulation et les données fictives. Contre un appel réel, elle repose sur la double protection.

## Lots

| Lot | Contenu | Fichiers | Dépend de | Durée | Validation | Risques |
|---|---|---|---|---|---|---|
| **L0** | Gestes du propriétaire, sans code : espace de travail Anthropic dédié (plafond bas, conservation la plus courte, zone la plus restreinte proposée, à vérifier dans la console), clé propre, révocation de l'ancienne clé `sigma-test` ; micro « Bloquer » pour SIGMA TEST dans le profil Chrome dédié | — | P0 | — | Captures sans la valeur de la clé | — |
| **L1** | Garde réseau et liste blanche ; refus de démarrer sans `MODE_TEST` ni base nommée | `essai.js`, `index.js` (pose de la garde), `essai-recette.js` (objet de base) | P0 | 0,75 j | Aucun hôte hors liste joint sur chaque route et sur le traitement programmé ; test témoin vers un hôte inconnu refusé ; import `cloudflare:sockets` interdit ; contrôle statique des adresses du code ; en configuration de production, garde absente et suite entièrement verte | Bibliothèque qui garderait une copie de `fetch` (test espion par chemin) |
| **L2** | `etat`, `historique` et `ville` ignorés ; traitement programmé arrêté par défaut ; `GET /briefing` sans écriture ; refus des écritures sans « [ESSAI] » ; comptes `@example.com` seulement ; PDF et photos refusés | `index.js` (lignes gardées), `essai.js` | L1 | 1 j | Accueil ouvert 12 minutes : 0 écriture ; reprise de « Chantier A, B, C » refusée ; contournements (casse, espaces, Unicode, objets, `__proto__`) refusés ; gestes de la recette A5 acceptés | Bloquer un geste légitime de la recette |
| **L3** | Clé absente par défaut : `secrets.required` réduit à 3 secrets ; masquage dans `verrouEssai` hors séance | `wrangler.test.jsonc`, `essai.js`, tests | L1 | 0,25 j | Déploiement sans clé réussi ; aucun client réel construit | Tests et procédure (4 secrets) à mettre à jour |
| **L4** | IA simulée dynamique (`essai-ia.js`), de même interface que le client. Elle compose ses réponses pour l'assistant (règles fixes, appels d'outils), le briefing et la facture, marquées « [Simulation] », avec des unités calculées et un coût de 0 $. Fonction pure et déterministe. Modes d'échec : vide, court, réflexion seule, coupé, refus, 400/429/500/529, délai, boucle. **Fidèle** : réflexion non bornée avec 700 unités donne une réponse vide, comme en production | nouveau `essai-ia.js` | L1, L3 | 1,5 à 2,5 j | Fichiers de référence relus puis figés ; 4 profils ; droits respectés ; chaque mode d'échec mène au secours attendu | Simulateur trop indulgent, qui ferait passer en test ce qui échoue en production |
| **L5** | Appel réel exceptionnel. Configuration `IA_REELLE_JUSQU` (24 h au plus) et `IA_REELLE_PLAFOND` dans `wrangler.test.jsonc`, **plus** confirmation tapée par la Direction propriétaire (`POST /essai/ia-reelle`), qui affiche les champs et l'empreinte. Réservation atomique en une instruction (`UPDATE … SET n = n + 1 WHERE n < max RETURNING n`) ; un appel parti est consommé, un appel refusé avant envoi est rendu ; journal sans contenu | `index.js` (route gardée), `essai-recette.js`, `essai.js` | L1, L3, L4 | 1 j | Une seule protection ne suffit jamais ; 10 demandes simultanées avec un plafond de 1 donnent exactement 1 appel ; jeton rejoué, expiré ou présenté par un autre compte refusé ; donnée non marquée bloquante | Compréhension de « consommé » |
| **L5b** | Optionnel : vue « voir comme » côté serveur, réservée à la Direction, en essai seulement, en lecture seule, cibles `@example.com` seulement, journalisée. Elle sert à vérifier les droits des profils conducteur, secrétaire et chef sans compte Google | `index.js` (lignes gardées) | L2 | 0,5 à 1 j | Refusée hors essai, pour toute cible réelle, et pour toute écriture ou tout appel réel | Confusion dans les journaux |
| **L6** | Confort de la page : insertion par `essai/preparer.mjs`, dans la seule copie servie par SIGMA TEST, de réglages protecteurs, mains libres coupé, « Tester » masqué, bandeau « IA SIMULÉE » ou « IA RÉELLE n/N » | `essai/preparer.mjs`, `essai/` | L2 | 0,5 j | `index.html` du dépôt identique à la production ; profil vierge sans réglage manuel : 0 écriture | — |
| **L7** | Report sur les versions E′ (`e6e97c2`), A′ (`a61bead`), B′ (`b6ca048`) et G′ (`6f2f534`) ; contrôles des trois agents | selon la version | L1 à L6 | 1,5 à 2 j | Pour chaque version : tests, constructions, configuration construite, migration 20 → 24 tables rejouée, `coffre.js` et `comptes.js` de A′ identiques à la production | Écart entre les versions |
| **L8** | Validation dans SIGMA TEST (protocole ci-dessous) | — | L7 | 2 à 3 soirées | Voir le protocole | Fatigue, horaires |

**Estimation : 8 à 10 jours ouvrés**, accords et attentes compris. Les tests de l'agent Qualité représentent environ 25 h dans ce total.

## Protocole de validation

Abréviations : **TA** = tests automatiques ; **Chrome** = rejeu dans un Chrome vierge ; **ST** = SIGMA TEST.

1. **Tests automatiques.**
   - Le lanceur fait échouer tout test qui joint un hôte non listé.
   - Un test témoin vers un hôte inconnu doit échouer.
   - Un contrôle statique vérifie les adresses présentes dans le code.
   - Les requêtes envoyées sont comparées octet pour octet à des fichiers de référence.
   - Le compteur est éprouvé avec des demandes simultanées.
   - Les contournements par requête forgée sont tous refusés.
   - L'IA simulée est essayée pour les 4 profils, avec chaque mode d'échec.
2. **Rejeu dans un Chrome vierge**, sans aucun réglage manuel, avec un état local « piège » qui reproduit l'incident 20. Accueil ouvert 12 minutes pour chaque profil. Attendu :
   - 0 écriture sans geste ;
   - 0 appel externe ;
   - micro jamais demandé ;
   - bandeau « IA SIMULÉE ».
3. **Non-régression de la production.**
   - Suite existante entièrement verte, aucun test retiré.
   - En configuration de production :
     - requêtes vers l'IA identiques à celles de `main` ;
     - mêmes réponses et même état final de la base ;
     - lignes d'essai jamais exécutées (couverture).
   - Empreintes des fichiers publiés par GitHub Pages, et identifiant du Worker de production relevé par le propriétaire, avant et après chaque envoi.
   - Diff relu par un second agent : tout ajout doit être sous `estEssai` ou propre à l'essai.
4. **ST, base neuve dédiée.**
   - Accueil ouvert 12 minutes : état identique, 0 ligne de consommation.
   - Gestes de recette en simulation : 0 $, et 0 demande dans la console Anthropic.
   - Matin suivant sans aucun passage.
   - Compteur éprouvé sans clé : 5 demandes simultanées avec un plafond de 1.
   - Deux requêtes forgées depuis la console : refusées.
5. **Séance d'appel réel**, sur accord PR :
   - clé de l'espace de travail dédié posée ;
   - 1 appel autorisé, puis refus au plafond ;
   - appel refusé si une donnée n'est pas marquée ;
   - empreintes concordantes (confirmation, journal, console) ;
   - retour en simulation à l'échéance ;
   - clé retirée en fin de séance.

## Points d'arrêt (accord écrit du propriétaire, après contrôle indépendant)

| N° | Moment |
|---|---|
| **P0** | Validation du plan : niveau 2, liste blanche, liste stricte, règle « appel consommé », option L5b. Avant tout développement |
| **P1** | Envoi de E′ sur `principal` |
| **P2** | Envoi de la version de validation sur une base neuve dédiée (nom à ajouter à la liste des bases admises) |
| **P3** | Envoi de A′ sur `recette-a5` |
| **P4** | Envoi de B′ sur `recette-a5` |
| **P5** | Retour à E′ |
| **PR** | Chaque séance d'appel réel (date, plafond, échéance, pose puis retrait de la clé) |
| **PA5** | Reprise de la recette A5 |

Avant chaque point : contrôles des trois agents, puis contrôle indépendant. Toute mise en production suit la procédure habituelle, et le code d'essai doit être absent ou prouvé inactif hors essai.

## Risques résiduels

Une donnée réelle volontairement marquée « [ESSAI] » (la règle écrite reste nécessaire) ; la reconnaissance vocale du navigateur (micro bloqué) ; les exports de la base de test sur le poste ; la divergence durable entre `sigma-test` et `main`, qui oblige à porter chaque nouvelle version.
