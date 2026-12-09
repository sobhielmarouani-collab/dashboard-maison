# Plan de développement — sécurisation durable de SIGMA TEST

**Version révisée du 9 décembre 2026, au soir.** Elle répond aux réserves R1 à R6 du contrôle indépendant sur la version `a8fddfa`.
- Le propriétaire a validé l'architecture de `a8fddfa` et refusé l'accord P0 tant que les réserves ne sont pas levées.
- Révision faite sans reprendre l'étude, par trois agents en lecture seule : Développeur (Maintenance), Sécurité et Contrôleur (Qualité).
- **Rien n'est autorisé.** Le développement commence seulement après un nouveau contrôle indépendant et l'accord écrit P0.
- La recette A5 reste suspendue. L'incident 20 est traité à part.

## Orientations retenues par le propriétaire (inchangées)

1. IA simulée **dynamique** (niveau 2), qui compose ses réponses à partir des seules données fictives.
2. Appel réel exceptionnel sous **double protection** : configuration temporaire côté serveur, plus confirmation explicite de la Direction propriétaire.
3. Clé d'IA de SIGMA TEST **absente par défaut**, posée seulement pour une séance autorisée.
4. **Espace de travail Anthropic réservé à SIGMA TEST**, avec sa propre clé et son plafond de dépense.
5. Recette A5 suspendue jusqu'à la validation complète.

## Principes

- **Tout se décide côté serveur**, derrière `estEssai(env)`. La page ne porte aucune autorisation ; ses réglages ne sont qu'un confort.
- **Les fichiers de la production restent intacts** : `modele.js`, `proactif.js` et `analytique.js` (y compris leur `maxRetries: 1`), `coffre.js`, `comptes.js`, `wrangler.jsonc`, `index.html` du dépôt.
- **Aucune nouvelle table.** Tout l'état d'essai (compteurs, autorisations, journal de la garde) est rangé dans `reglages`, pour que les bases de recette restent comparables.
- **En cas de doute, on refuse.** Le code d'essai n'a aucun chemin « sinon, comme la production ».
- **Toute preuve est archivée** dans `docs/recette/securisation/<lot>/`, sans secret ni donnée réelle. Les journaux Cloudflare, éphémères, ne sont qu'un recoupement.

## Réponse aux réserves

### R1 — Garde réseau exhaustive

**Côté serveur**
- Module `garde-essai.js`, **importé en premier** dans `index.js` : il est donc évalué avant toute bibliothèque. Il remplace `globalThis.fetch` en **fermé par défaut**, puis fige la propriété (`writable: false`, `configurable: false`). Il ne s'ouvre que si la configuration d'essai est valide (R2).
- La garde est posée aussi pour le traitement programmé, les tâches après réponse (`waitUntil`) et le constructeur de l'objet de base `Coffre`.
- Elle accepte une chaîne, une `URL` ou un `Request`. Elle analyse l'adresse avec `URL`, compare l'hôte exactement, et relit l'adresse finale, la méthode, les en-têtes et le corps.
- `redirect: "manual"` est imposé ; **toute réponse 3xx est refusée**.
- `Upgrade` est refusé, et `globalThis.WebSocket` est remplacé par un refus. Un contrôle statique du fichier construit interdit `cloudflare:sockets`, `caches` et toute réaffectation de `fetch`.
- **Liste fermée des liaisons** : seule `COFFRE` est admise dans `wrangler.test.jsonc` (ni service, ni KV, R2, D1, IA de Workers, file, courriel ou Hyperdrive).
- **Liste blanche fine** (méthode, hôte, chemin, paramètres) :

| Méthode | Hôte et chemin | Paramètres admis | Corps |
|---|---|---|---|
| `GET` | `geocoding-api.open-meteo.com/v1/search` | `name`, `count`, `language`, `format` | aucun |
| `GET` | `api.open-meteo.com/v1/forecast` | `latitude`, `longitude`, `daily`, `timezone`, `forecast_days` | aucun |
| `GET` | `www.googleapis.com/oauth2/v3/certs` | aucun | aucun |
| `POST` | `api.anthropic.com/v1/messages` | Jamais directement : simulateur, ou relecture par le serveur pendant une séance (R3) | — |

  - Les **actualités** sont simulées en essai : aucun flux externe.
  - En-têtes sortants : ni cookie ni `Authorization` ; `x-api-key` seulement lors d'une relecture autorisée.
  - Gmail, agenda, ProGBat et voix : refusés.
- **Journal persistant de la garde** : compteurs par hôte, chemin et résultat, dans `reglages`, lisibles sur la page d'état.

**Côté navigateur** (la copie servie par SIGMA TEST seulement)
- En-têtes posés par le serveur :
  - CSP : `connect-src 'self'` plus les deux hôtes open-meteo et la connexion Google ;
  - `media-src 'self'`, ce qui coupe la radio ;
  - `frame-src` et `script-src` limités à la connexion Google.
- `Permissions-Policy: microphone=()`, plus le micro « Bloquer » dans le profil Chrome.
- Aucun `sw.js` dans la copie.
- Les rapports de violation CSP sont envoyés à une route qui les compte.
- **À vérifier pendant L1** : la prise en charge d'un fichier `_headers` par les ressources statiques des Workers. Sinon, les pages passent par le code du Worker (`run_worker_first`).

### R2 — Mode TEST « fail closed »

La vérification est la **première instruction** de `fetch` et de `scheduled`, avant toute ouverture de base. Tout écart donne **503 sur toutes les routes** et un passage programmé sans effet.

| # | Configuration invalide | Contrôle |
|---|---|---|
| 1 | `MODE_TEST` absent ou différent de `"1"` exactement (`"true"`, `"1 "`) | Égalité stricte |
| 2 | Base absente, vide, inconnue ou différente de la base exigée | `BASE_EXIGEE` obligatoire dans **chaque** version d'essai : `principal` (E′), base de validation (V), `recette-a5` (A′ et B′) |
| 3 | Garde absente ou en erreur | Témoin posé par `garde-essai.js` ; sans lui, 503 |
| 4 | Liaison ou clé d'environnement inattendue | Liste fermée : `COFFRE`, plus des variables et secrets nommés |
| 5 | Liaison à la base de la production | Contrôle de la configuration construite : `COFFRE` vers `Coffre`, aucun `script_name`, Worker `sigma-test` (pas de contrôle possible à l'exécution) |
| 6 | Secret de la production présent (`GOOGLE_CLIENT_SECRET`, `PROGBAT_JETON`, clé de voix, `GOOGLE_CLES_TEST`) | **Refus**, et non plus simple masquage |
| 7 | Clé d'IA présente hors d'une séance valide | Refus |
| 8 | `ORIGINES_AUTORISEES` différente de l'adresse exacte de SIGMA TEST, ou contenant `github.io` | Refus |
| 9 | `IA_REELLE_JUSQU` ou `IA_REELLE_PLAFOND` illisible, fenêtre de plus de 24 h ou échéance passée | Refus de la séance ; la simulation continue ; aucun client réel construit |
| 10 | Variable d'essai présente dans `wrangler.jsonc` de la production | Test statique : fichier identique à `main` octet pour octet |

### R3 — Appels réels

**Principe : le serveur relit lui-même une demande stockée.** Les fichiers d'IA de la production ne changent pas.
1. **Hors séance**, la garde sert toute requête vers l'IA par le simulateur. Rien ne sort.
2. **En séance**, la garde n'envoie jamais directement. Elle :
   - calcule l'empreinte SHA-256 (méthode, chemin, corps exact) ;
   - enregistre une **demande en attente** : modèle, taille, jeu synthétique et empreinte, sans contenu lisible ;
   - répond « en attente d'autorisation », simulée. Le client d'IA ne voit donc jamais d'erreur et ne retente rien.
3. **La Direction propriétaire confirme** sur une page servie par le Worker. Elle tape l'empreinte courte et le nombre d'appels.
4. **Le serveur rejoue la demande stockée, octet pour octet**, en un seul envoi sans nouvelle tentative. L'empreinte est exacte par construction. Le journal garde unités, `stop_reason` et durée, sans contenu.

**Liens de l'autorisation** : jeton aléatoire à usage unique, empreinte seule en base. Il est lié :
- au compte propriétaire, profil Direction, actif, vérifié à l'émission et à l'envoi ;
- à la session et à la séance (valeur de `IA_REELLE_JUSQU`) ;
- à l'empreinte de la demande.

**Une seule transaction** (`transactionSync` de l'objet de base) :
- vérifications : séance valide, jeton non utilisé, compte, empreinte, compteur sous le plafond ;
- puis : jeton marqué utilisé, compteur incrémenté, ligne de journal écrite.
- L'un sans l'autre est impossible. Le compteur, persistant, survit au redémarrage et à un nouvel envoi de la version.

**Juste avant l'envoi**, la garde revérifie l'échéance. Si elle est dépassée, rien ne part et le crédit est rendu.

**Une fois l'envoi parti, l'appel est compté** : délai, coupure, erreur 5xx ou réponse illisible, le crédit n'est jamais rendu. Toute autre requête vers l'IA est refusée et journalisée, y compris une éventuelle nouvelle tentative de la bibliothèque, qui se présenterait sans autorisation.

### R4 — Séparation de SIGMA TEST et de la production

| Domaine | Preuve |
|---|---|
| Workers | Test de configuration : `assistant-dashboard-travail` (`wrangler.jsonc`) et `sigma-test` (`wrangler.test.jsonc`), adresses distinctes, aucune `route`. Envoi d'essai seulement avec `--config wrangler.test.jsonc`. Le propriétaire relève l'identifiant de version de production avant et après chaque envoi. |
| Bases | Même classe `Coffre`, mais espaces de noms propres à chaque script, aucun `script_name`. Liste des espaces de noms relevée par le propriétaire. |
| Secrets | Le propriétaire relève les noms des secrets de chaque Worker. SIGMA TEST n'a pas de clé d'IA hors séance. La clé de séance vient de l'espace de travail dédié. |
| Traitements programmés | Workers distincts ; programme d'essai arrêté par défaut. Événements relevés dans les deux Workers ; un matin complet d'essai donne 0 écriture et 0 sortie. |
| Configurations | `wrangler.jsonc` identique à `main` ; `MODE_TEST`, ressources statiques et commande de construction présents **seulement** dans la configuration d'essai. |
| Fichiers publiés | Empreintes de `index.html`, `analytique.html`, `suivi.html` et `sw.js` sur `main`, et tête de `main` (`git ls-remote`), avant et après chaque envoi. La copie d'essai n'est produite que par `essai/preparer.mjs`. |
| Constructions Cloudflare | Le propriétaire constate que la construction de la production est limitée à `main` : une branche ne change jamais la version active. |

### R5 — Données synthétiques

- **Pour un appel réel, le marqueur « [ESSAI] » ne suffit plus.**
  - Seuls des **jeux approuvés** sont admis : fichiers `serveur/essai/jeux/<nom>.json`, entièrement fictifs, versionnés, avec leur empreinte inscrite dans le code (`JEUX_APPROUVES`).
  - Chaque jeu est relu par le propriétaire avant approbation.
- **Base réservée aux appels réels**, distincte des bases de recette.
  - Après chargement, le serveur enregistre l'empreinte du jeu et des tables.
  - Avant chaque appel réel, il la recalcule. Le moindre écart (geste, écriture, import) donne un refus.
- **Le contenu envoyé à l'IA vient de la base seule.** `etat`, `historique` et `ville` envoyés par la page sont ignorés.
- **Contrôles en plus du marqueur** sur toute écriture admise :
  - adresses hors `example.com` refusées ;
  - téléphones, IBAN, SIRET et adresses postales refusés ;
  - longueur bornée ;
  - Unicode normalisé.
- **Inventaire des routes d'écriture**, versionné. Un test lit le routeur et échoue sur toute route d'écriture sans règle.

| Statut | Routes et traitements |
|---|---|
| **Bloqué** | `POST /partage`, `/taches`, `/idees`, `/photos`, `/preferences`, `/analytique` (dont l'import de PDF), `/suivi`, `/actualites/sources`, `/agenda/*`, `/voix`, `/essai/jeu-ancien`, restauration d'une sauvegarde non approuvée, `POST /briefing` ; traitement programmé ; `GET /briefing` qui rédige |
| **Admis, gestes de recette** (bases de recette seulement) | `POST /comptes` (comptes `@example.com`, noms « [ESSAI] »), `/urgence/desactiver`, actions sur les alertes, chargeur de jeu nommé |
| **Admis, écritures techniques** | `sessions`, `demandes`, `conso`, purge des sessions expirées, calcul des alertes (recette n° 9), compteurs de la garde |
| **Page** | La reprise des chantiers locaux et le renvoi des listes aboutissent à `POST /partage` : **refusés par le serveur** |

- Les traitements automatiques (alertes, briefings simulés) ne produisent que des dérivés du jeu, tracés par test.

### R6 — « Voir comme » intégré, et critères de L8

**L5b devient obligatoire.** Route `GET /essai/voir-comme?compte=…` :
- elle est absente hors SIGMA TEST (404) ;
- elle est réservée à une session de la Direction propriétaire ;
- elle n'accepte qu'une cible `@example.com`, d'un autre profil que la Direction ;
- elle construit les droits de la cible **sans créer de session** ;
- **elle n'appelle que des lectures pures, par liste blanche** :
  - listes filtrées ;
  - `lireAnalytique` ;
  - lecture du suivi ;
  - alertes **sans calcul**.
- `GET /briefing`, `GET /alertes` qui calcule, l'assistant et toute écriture sont exclus. Aucun appel à l'IA.
- Elle n'écrit rien en base, ce que prouve `total_changes()` inchangé à chaque appel. La trace prend la forme d'une ligne de journal Cloudflare par requête, exportée et archivée pendant la validation.
- **Elle ne remplace pas les tests directs** : les vérifications de droits restent faites avec de vraies sessions. Un test compare les deux séries, qui doivent donner des résultats égaux.

Les critères de L8 sont dans le protocole de validation, plus bas.

## Lots

| Lot | Contenu | Dépend de | Durée |
|---|---|---|---|
| **L0** | Gestes du propriétaire, sans code : espace de travail Anthropic dédié (plafond bas, conservation la plus courte), clé propre, révocation de l'ancienne clé `sigma-test` ; micro « Bloquer » dans le profil Chrome dédié ; relevé des réglages de construction Cloudflare | P0 | — |
| **L1** | R1 : `garde-essai.js` figé, liste fine, redirections, WebSocket, liaisons, contrôles statiques, journal persistant ; CSP et `Permissions-Policy` sur la copie servie | P0 | 1,5 à 2 j |
| **L1b** | R2 : contrôle au démarrage, matrice de 10 configurations invalides | L1 | 0,5 à 0,75 j |
| **L2** | R5 : inventaire des routes d'écriture, blocages, contrôles de contenu, imports refusés, `etat` ignoré, programme arrêté | L1b | 1 à 1,5 j |
| **L3** | Clé absente par défaut : `secrets.required` réduit à 3 | L1b | 0,25 j |
| **L4** | IA simulée dynamique (`essai-ia.js`), plus une table « comportement réel → simulé » pour chaque `stop_reason` et chaque erreur ; actualités simulées | L1, L3 | 1,5 à 2,5 j |
| **L5** | R3 : demande en attente, page de confirmation, relecture par le serveur, transaction, échéance revérifiée | L1 à L4 | 1,5 à 2 j |
| **L5-R5** | Jeux approuvés, empreintes, base réservée aux appels réels | L2, L5 | 1 j |
| **L5b** | R6 : « voir comme » | L2 | 1 j |
| **L6** | Confort de la page (réglages protecteurs, « Tester » masqué, bandeau « IA SIMULÉE » ou « IA RÉELLE n/N ») | L2 | 0,5 j |
| **L7** | Report sur E′ (`e6e97c2`), V, A′ (`a61bead`), B′ (`b6ca048`), G′ (`6f2f534`). **Même suite de sécurité sur chaque version** (même empreinte de fichiers, même résultat) ; contrôles des trois agents | L1 à L6 | 2 j |
| **L8** | Validation dans SIGMA TEST | L7 | 3 soirées |

**Estimation révisée : 13 à 16 jours ouvrés**, accords et attentes compris (au lieu de 8 à 10).
- Développement : 12 à 15 jours.
- Tests et preuves (agent Qualité) : environ 53 h, comprises dans ce total. Une journée est ajoutée pour l'outillage des mesures et l'archivage.

## Protocole de validation

Abréviations : **TA** = test automatique ; **C** = Chrome vierge ; **ST** = SIGMA TEST ; **PR** = séance d'appel réel.

1. **Tests automatiques**
   - Tous les tests de la table de correspondance (`docs/recette/correspondance-r1-r6.md`).
   - L'horloge est figée (`horloge.mjs`) pour les essais d'échéance.
   - Un faux réseau compte chaque sortie.
2. **Rejeu dans un Chrome vierge**, sans réglage manuel, avec un état local « piège » qui reproduit l'incident 20. L'accueil reste ouvert 12 minutes pour chacun des 4 profils. Une capture réseau est faite, sans contenu.
3. **Non-régression de la production**
   - Suite existante entièrement verte.
   - En configuration de production : requêtes vers l'IA identiques à celles de `main` ; lignes d'essai jamais exécutées.
   - Diff relu par un second agent.
4. **ST, base neuve dédiée** : critères ci-dessous, relevés chaque soirée.
5. **Séance PR**, sur accord : un appel, refus au plafond, concordance des empreintes, fermeture.

**Critères d'acceptation de L8** (tolérance 0) :

| # | Critère | Mesure | Source |
|---|---|---|---|
| 1 | Zéro appel externe interdit | Refus = 0 en usage normal (seuls les témoins prévus, en nombre exact) ; sorties hors liste = 0 | Journal persistant de la garde, recoupé par Cloudflare |
| 2 | Zéro appel réel hors séance | Demandes de l'espace dédié = 0 chaque jour sans PR ; le jour de PR, console = compteur = journal ≤ plafond | Console Anthropic, base, journaux |
| 3 | Météo limitée | `GET` sur les deux chemins, paramètres listés ; nombre ≤ (briefings × 2) + (minutes ouvertes ÷ 15 × 2) | Garde, capture C |
| 4 | Google limité | Serveur : `GET /oauth2/v3/certs` seulement. Page : connexion Google seulement. 0 accès à Gmail, à l'agenda ou à la voix | Garde, capture C |
| 5 | Aucune écriture à l'ouverture | Empreintes de la base identiques après 12 minutes, 4 profils | Page d'état |
| 6 | Programme inactif | Un matin : 72 passages, 0 écriture, 0 sortie | Base, garde |
| 7 | Simulation | 0 ligne de type réel ; lignes « simulé » = nombre de gestes ; 0 $ | Page Consommation |
| 8 | Concordance de l'appel réel | Empreinte de la confirmation = journal = requête reçue ; unités de la console = journal | Écran, journal, console |
| 9 | Fermeture de la séance | Après l'échéance : 1 refus de test ; clé retirée ; critère 5 rejoué et conforme | Journal, secrets, état |
| 10 | Production intacte | Identifiant de version de production et empreintes Pages inchangés | Relevés du propriétaire |

## Points d'arrêt (accord écrit du propriétaire, après contrôle indépendant)

| N° | Moment |
|---|---|
| **P0** | Validation du plan révisé : levée des réserves R1 à R6. Avant tout développement |
| **P1** | Envoi de E′ sur `principal` |
| **P2** | Envoi de la version de validation sur une base neuve dédiée |
| **P3** | Envoi de A′ sur `recette-a5` |
| **P4** | Envoi de B′ sur `recette-a5` |
| **P5** | Retour à E′ |
| **PJ** | Approbation de chaque jeu synthétique, après relecture |
| **PR** | Chaque séance d'appel réel : date, plafond, échéance, pose puis retrait de la clé |
| **PA5** | Reprise de la recette A5 |

Avant chaque point : contrôles des trois agents, puis contrôle indépendant.

## Choix laissés au propriétaire à P0

1. **Clé d'IA présente hors séance** : refus du service, proposé ici, ou simple masquage. Le refus oblige à retirer la clé après chaque séance.
2. **Trace de « voir comme »** : journal Cloudflare archivé, proposé ici pour ne rien écrire en base, ou compteur en base, qui casserait le critère « 0 écriture ».

## Risques résiduels

1. **Une donnée réelle placée volontairement dans un jeu approuvé** est hors de portée du code. La relecture PJ y répond.
2. **La base de la production** ne peut être exclue que par la configuration, la construction et le relevé du propriétaire, pas par un contrôle à l'exécution.
3. **Les en-têtes de la copie servie** dépendent de `_headers`, qui reste à vérifier ; une solution de repli est prévue.
4. **Les exports de la base de test** sur le poste.
5. **La divergence durable entre `sigma-test` et `main`**, qui oblige à porter chaque nouvelle version.
