# Plan de développement — sécurisation durable de SIGMA TEST

**Version finale proposée, 9 décembre 2026 au soir.**

Historique :
- Version `a8fddfa` : architecture validée par le propriétaire.
- Réserves R1 à R6 : réponses dans la version `e6e97a1`.
- Second contrôle indépendant : avis favorable, sous les précisions finales C1 à C5, intégrées ici.

Le travail a été fait par trois agents en lecture seule : Développeur (Maintenance), Sécurité et Contrôleur (Qualité). La correspondance détaillée (réserves, solutions, tests, critères) est dans `docs/recette/correspondance-r1-r6.md`.

**Rien n'est autorisé.** Le développement commence seulement après l'accord écrit P0. La recette A5 reste suspendue. L'incident 20 est traité à part.

## Orientations et décisions du propriétaire

1. IA simulée **dynamique** (niveau 2), qui compose ses réponses à partir des seules données fictives.
2. Appel réel exceptionnel sous **double protection** : configuration temporaire côté serveur, plus confirmation explicite de la Direction propriétaire.
3. Clé d'IA de SIGMA TEST **absente par défaut**. **Si une clé reste présente hors d'une séance autorisée, SIGMA TEST s'arrête** ; une procédure de récupération est documentée (voir R2).
4. **Espace de travail Anthropic réservé à SIGMA TEST**, avec sa propre clé et son plafond de dépense.
5. **« Voir comme » (L5b) obligatoire**, journalisé dans Cloudflare, sans écriture métier.
6. **Chaque jeu synthétique est approuvé individuellement** au point PJ.
7. **Tout appel envoyé est compté définitivement**, même en cas d'échec.
8. Recette A5 suspendue jusqu'à la validation complète.

## Principes

- **Tout se décide côté serveur.** La page ne porte aucune autorisation ; ses réglages ne sont qu'un confort.
- **SIGMA TEST est reconnu par sa construction, pas par une variable** (C2). Les protections ne dépendent jamais de `MODE_TEST`.
- **Les fichiers de la production restent intacts** :
  - `modele.js`, `proactif.js` et `analytique.js`, avec leur `maxRetries: 1` ;
  - `coffre.js`, `comptes.js` ;
  - `wrangler.jsonc` ;
  - `index.html` du dépôt.
- **Aucune nouvelle table.** L'état d'essai est rangé dans `reglages`, sous des clés `essai:*`. *Dérogation acceptée le 16 décembre 2026 (décision 125) : L5 utilise trois tables techniques propres à la recette, `l5_seances`, `l5_attentes` et `l5_morceaux`, exclues de l'empreinte métier et masquées dans l'export.*
- **En cas de doute, on refuse.** Le code d'essai n'a aucun chemin « sinon, comme la production ».
- **Les preuves sont archivées.**
  - Le dépôt public reçoit seulement les relevés sans donnée personnelle : horodatage, nombre de lignes, empreinte SHA-256.
  - Les fichiers de journaux restent chez le propriétaire, hors du dépôt, car son adresse y figure.

## Réponse aux réserves et aux précisions

### R1 et C1 — Garde réseau exhaustive

**Côté serveur**
- **Module de garde importé en premier**, depuis un point d'entrée propre à l'essai (voir R2). Il est vérifié **dans le fichier construit**, pas seulement dans la source.
  - Il remplace `globalThis.fetch` en fermé par défaut, puis fige la propriété (`writable: false`, `configurable: false`).
  - Il s'applique aux routes, au traitement programmé, aux tâches après réponse et au constructeur de l'objet de base.
- **Forme de la requête** :
  - adresse analysée par `URL` ; hôte comparé exactement ;
  - relecture de l'adresse finale, de la méthode, des en-têtes et du corps, que l'appel vienne d'une chaîne ou d'un `Request` ;
  - `redirect: "manual"` imposé, toute réponse 3xx refusée ;
  - `Upgrade` et `WebSocket` refusés.
- **Liste fermée d'en-têtes sortants**, à valeurs fixes : ni cookie, ni `Authorization`, ni `Referer`. `x-api-key` seulement lors d'une relecture autorisée.
- **Liaisons** : seules `COFFRE` et `ASSETS` sont admises. Le contrôle statique du fichier construit interdit `cloudflare:sockets`, `caches` et toute réaffectation de `fetch`.
- **Liste blanche réduite au strict nécessaire** :

| Méthode | Adresse exacte | Paramètres | Corps |
|---|---|---|---|
| `GET` | `https://www.googleapis.com/oauth2/v3/certs` | aucun | aucun |
| `POST` | `https://api.anthropic.com/v1/messages` | Jamais directement. La garde ne l'admet que lors d'une relecture autorisée en séance (R3). | corps stocké |

- **Météo simulée en essai** (C1), côté serveur comme dans la page. Il n'y a plus de géocodage ni de prévision réelle, donc plus aucune valeur (nom de commune, coordonnées) envoyée à un tiers.
  - La météo étant publique, rien n'est perdu pour les essais.
  - Solution de repli, seulement si le propriétaire la préfère : liste fermée de quelques adresses de prévision complètes, calculées d'avance, avec des coordonnées fixes, sans géocodage. Toute autre valeur est refusée.
- **Actualités simulées** ; Gmail, agenda, ProGBat et voix refusés.
- **Journal de la garde** :
  - une ligne de journal Cloudflare par sortie tentée (identifiant de requête, chemin, décision), sans contenu, sans adresse personnelle, sans secret ;
  - en base, seuls les refus et les événements de séance sont écrits (clés `essai:*`), voir C5.

**Côté navigateur** (la copie servie par SIGMA TEST seulement)
- Toutes les pages passent par le Worker (R2), qui pose ces en-têtes :

```
Content-Security-Policy:
  default-src 'none';
  script-src 'self' 'sha256-…' (une empreinte par bloc en ligne, calculée par essai/preparer.mjs) https://accounts.google.com/gsi/client;
  style-src 'self' 'unsafe-inline' https://accounts.google.com/gsi/style;
  img-src 'self' data: blob:;
  font-src 'self';
  connect-src 'self' https://accounts.google.com/gsi/;
  frame-src https://accounts.google.com/gsi/;
  media-src 'self' blob:;
  manifest-src 'self'; worker-src 'none'; object-src 'none';
  base-uri 'none'; form-action 'none'; frame-ancestors 'none';
  report-uri /essai/csp
Permissions-Policy: microphone=(), camera=(), geolocation=()
Referrer-Policy: no-referrer
X-Content-Type-Options: nosniff
X-DNS-Prefetch-Control: off
```

- **Points de la CSP**
  - Les scripts ne sont jamais admis par `'unsafe-inline'`.
  - `'unsafe-inline'` reste admis pour les styles. Il ne permet aucune sortie, puisque `img-src` et `font-src` bloquent les `url()`.
  - Les ressources exactes de la connexion Google sont relevées pendant L1. Tout ajout est un écart documenté et soumis au contrôle.
- **La copie servie est nettoyée par `essai/preparer.mjs`** :
  - polices Google retirées (seule l'apparence change) ;
  - balises `preconnect`, `prefetch` et `dns-prefetch` retirées ;
  - radio retirée ;
  - `sw.js` absent.
- **La route `/essai/csp`** compte les rapports de violation sans en garder le contenu.
- **Limites connues, que la CSP ne ferme pas** :
  - La navigation de premier niveau (`location`, liens, `window.open`) n'est pas bloquable. Elle est fermée par l'absence de script tiers et par la revue du code, puis vérifiée par le rejeu, qui doit montrer zéro navigation externe.
  - WebRTC : constaté et inscrit aux risques résiduels.
  - Extensions, traduction et vérification orthographique avancée de Chrome : profil dédié sans extension, avec ces deux fonctions désactivées.

### R2 et C2 — Identification de SIGMA TEST et fermeture par défaut

**Identification indépendante de `MODE_TEST`**
- **Point d'entrée propre à l'essai.** Le `main` de `wrangler.test.jsonc` diffère de celui de la production. Il importe la garde en premier, puis le code commun.
- **Marqueur de construction** : `"define": { "__SIGMA_TEST__": "\"sigma-test\"" }` dans `wrangler.test.jsonc` **seulement**.
  - Un test vérifie que `wrangler.jsonc`, identique à `main`, n'a ni `define`, ni `MODE_TEST`, ni variable d'essai.
  - Un autre vérifie que le code de `main` ne référence pas ce nom.
- **Les protections dépendent du marqueur.** `MODE_TEST` n'est qu'une condition de plus pour ouvrir le service :

| Marqueur | `MODE_TEST` | Base exigée | Hôte de la demande | Résultat |
|---|---|---|---|---|
| `sigma-test` | autre que `"1"` exactement (absent, vide, `"0"`, `"true"`, `"1 "`, `"01"`, chiffre pleine chasse…) | — | — | **503** |
| `sigma-test` | `"1"` | absente ou différente | — | **503** |
| `sigma-test` | `"1"` | conforme | autre que `sigma-test.sobhi-elmarouani.workers.dev` | **503** |
| `sigma-test` | `"1"` | conforme | conforme | service, **toutes protections actives** |

- Le passage programmé n'a pas d'hôte : il applique les autres conditions.
- L'absence de `MODE_TEST` donne 503, jamais le comportement de la production.

**Autres configurations invalides, toutes en 503**
- Liaison ou clé d'environnement hors de la liste fermée.
- Garde absente ou en erreur (témoin).
- Secret de la production présent.
- `ORIGINES_AUTORISEES` différente de l'adresse exacte de SIGMA TEST, ou contenant `github.io`.
- Séance mal formée (`IA_REELLE_*` illisible, plus de 24 h, échéance passée) : séance refusée, simulation maintenue.

**Clé d'IA hors séance : arrêt**
- Clé présente sans séance valide, ou séance échue avec la clé encore présente : **503 partout**.
- Le message renvoie à la procédure de récupération.
- **Procédure de récupération** :
  1. Retirer le secret de la clé dans Cloudflare.
  2. Vérifier la page d'état : service rétabli.
  3. Vérifier que l'empreinte métier est inchangée.
  4. Noter l'événement au journal de recette.
  - Aucun autre geste n'est nécessaire.

**Ressources statiques**
- Aujourd'hui, une page existante est servie **sans exécuter le Worker**. Ni l'arrêt en 503 ni les en-têtes ne s'y appliquent.
- Configuration retenue (le fichier `_headers` est abandonné) :

```json
"assets": {
  "directory": "./essai/public",
  "binding": "ASSETS",
  "run_worker_first": true,
  "html_handling": "none",
  "not_found_handling": "none"
}
```

  - Le Worker sert chaque page par `env.ASSETS.fetch()` après le contrôle initial, en ajoutant les en-têtes.
  - Coût : une invocation par fichier, négligeable au regard de l'offre gratuite. À suivre par l'agent Performance.

**Erreurs de configuration à fermer** (contrôle avant chaque envoi, procédure de publication)
- Déploiement sans `--config wrangler.test.jsonc`.
- Retour à une ancienne version, ou trafic partagé entre deux versions depuis le tableau de bord : une version sans garde n'est admise qu'avec la clé d'IA absente.
- Construction automatique branchée sur `sigma-test` qui utiliserait `wrangler.jsonc` : vérifiée en L0.
- **Versions de prévisualisation du Worker de production**, construites depuis d'autres branches que `main` avec les liaisons de la production : **à vérifier en priorité en L0** ; elles doivent être désactivées.

### R3 et C3 — Appels réels

**Séance**
- La Direction propriétaire ouvre la séance sur une page servie par le Worker.
- Le serveur crée un **identifiant de séance aléatoire** de 16 octets, distinct de `IA_REELLE_JUSQU`.
- Cet identifiant est lié à l'adresse du propriétaire et à une échéance : la plus proche de `IA_REELLE_JUSQU` et de la durée choisie.
- Toute séance a ses propres jetons et son propre compteur.
- Une restauration de sauvegarde est refusée pendant une séance. Une restauration remettrait aussi en circulation des jetons d'une ancienne séance : ils sont refusés, car leur identifiant de séance n'est plus le bon.
- Le plafond de dépense de l'espace de travail dédié est le dernier recours.

**Demande en attente**
1. Hors séance, toute requête vers l'IA est servie par le simulateur.
2. En séance, la garde n'envoie rien directement.
   - Elle conserve **le corps exact** (sans les en-têtes : la clé n'est remise qu'à l'envoi).
   - Le corps est découpé en morceaux de 512 Ko sous `essai:attente:<id>:<n>`.
   - Un manifeste `essai:attente:<id>` contient la séance, le nombre de morceaux, la longueur, le SHA-256 et l'état.
   - La garde répond « en attente d'autorisation », simulée : la bibliothèque d'IA ne voit aucune erreur et ne retente rien.
3. **Protection du corps conservé**
   - Il est construit par le serveur depuis la base seule : `etat`, `historique` et `ville` de la page sont ignorés.
   - Il n'est admis que si la base est conforme au jeu approuvé (R5).
   - Les clés `essai:attente:*` sont **ajoutées aux masques de l'export et de l'état** d'essai. On n'y voit que leur nombre et leur empreinte.
   - Aucune route ne les lit, hors de la relecture autorisée.
   - Pas de chiffrement : le contenu est synthétique et déjà présent dans la même base.
4. **Confirmation par le propriétaire**
   - Il tape l'empreinte courte et le nombre d'appels.
   - Il peut afficher le corps complet, qui est fictif, avant de confirmer.
5. **Vérification au renvoi.** Le corps est recomposé, son SHA-256 recalculé et comparé au manifeste **et** à l'autorisation, dans la transaction. Le moindre écart donne un refus ; rien ne part.
6. **Suppression**
   - Dans la transaction qui passe la réservation à « envoyée ».
   - À l'échéance de la demande, par une purge au début de chaque requête et de chaque passage.
   - En fin de séance, par la route de clôture.
   - Le nombre de demandes en attente est plafonné.
   - Preuve : compteur `essai:attente:*` à 0 dans l'état, plus une ligne de journal par suppression (empreinte, motif).

**Autorisation** : jeton aléatoire à usage unique, empreinte seule en base. Il est lié :
- au compte propriétaire, profil Direction, actif, vérifié à l'émission et à l'envoi ;
- à la session ;
- à l'identifiant de séance ;
- à l'empreinte de la demande.

**Réservation et crédit** : automate à transitions uniques, chaque transition exigeant l'état précédent exact.

| Transition | Transaction | Effet |
|---|---|---|
| Autorisation | 1ʳᵉ transaction : vérifications, jeton marqué utilisé, compteur **de la séance** +1 | état `reservee` |
| Juste avant l'envoi, tout conforme | 2ᵉ transaction : échéance et empreinte revérifiées | `reservee` → `envoyee` ; corps supprimé |
| Juste avant l'envoi, échéance ou empreinte non conforme | 2ᵉ transaction | `reservee` → `rendue` ; compteur **de cette séance seulement** −1 ; rien ne part |
| Séance changée entre réservation et restitution | — | Rien n'est rendu (fermeture par défaut) |
| `envoyee` | — | **Jamais rendue**, même en cas de délai, de coupure ou d'erreur |

- La relecture est faite par la garde, **en un seul envoi, sans nouvelle tentative**.
- Toute autre requête vers l'IA est refusée et journalisée.

### R4 — Séparation de SIGMA TEST et de la production

| Domaine | Preuve |
|---|---|
| Workers | Test de configuration : deux noms, deux points d'entrée, adresses distinctes, aucune `route`. Le propriétaire relève l'identifiant de version de production avant et après chaque envoi. |
| Bases | Espaces de noms propres à chaque script, aucun `script_name`. Relevé du propriétaire. |
| Secrets | Le propriétaire relève les noms des secrets de chaque Worker. Pas de clé d'IA sur `sigma-test` hors séance. |
| Traitements programmés | Programme d'essai arrêté par défaut ; un matin donne 0 écriture et 0 sortie. |
| Configurations | `wrangler.jsonc` identique à `main` ; marqueur, `MODE_TEST` et ressources statiques présents **seulement** dans la configuration d'essai. |
| Fichiers publiés | Empreintes de `index.html`, `analytique.html`, `suivi.html` et `sw.js` sur `main`, et tête de `main`, avant et après chaque envoi. |
| Constructions Cloudflare | Le propriétaire constate en L0 : production construite depuis `main` seulement ; **aucune version de prévisualisation** de la production ; configuration utilisée par la construction de `sigma-test`. |

### R5 et C4 — Données synthétiques et empreintes

**Jeux approuvés**
- Fichiers `serveur/essai/jeux/<nom>.json`, entièrement fictifs, avec leur empreinte inscrite dans le code.
- Approuvés un par un au point PJ, après relecture.
- Ils sont chargés dans une base réservée aux appels réels.

**Empreinte métier.** C'est l'empreinte de toutes les colonnes couvertes. Chaque colonne de chaque table est classée « couverte » ou « exclue » dans une liste versionnée ; une colonne non classée fait échouer les tests.

| Couvertes (toutes les colonnes, horodatages compris) | Exclues (données techniques) |
|---|---|
| `comptes`, `preferences`, `partage`, `taches`, `idees`, `photos`, `avis`, `journal`, `briefings` | `sessions`, `demandes`, `conso`, `propositions` |
| `an_fiches`, `an_factures`, `an_fichiers`, `an_regles`, `an_historique` | — |
| `adm_pieces`, `adm_historique`, `alertes`, `alertes_historique` | — |
| `agenda_google` : doit rester **vide** en essai (0 ligne exigé) | — |
| Clés métier de `reglages` : `actualites.rubriques`, `analytique:parametres`, `suivi:modele`, `alertes:regles`, `proactif:programme:reglages`, `conso:seuil_mensuel`, `proactif:instantane:*`, `alertes:comptes-a-configurer` | Clés techniques de `reglages` : `alertes:dernier`, `proactif:programme:journal`, `proactif:programme:essais:*`, `essai:*` |

**Les exclusions ne permettent pas d'introduire des données réelles dans une requête.**
- Toutes les sources lues par le code de l'IA sont couvertes : noms des comptes, briefing de la veille, notifications (`avis`), tâches, listes partagées.
- **Test traceur.**
  1. Chaque colonne et chaque clé exclue reçoit une chaîne unique.
  2. Chaque chemin vers l'IA est exécuté avec le simulateur, qui capture le corps :
     - assistant, avec chacun de ses outils ;
     - briefing et briefing refait ;
     - passage programmé ;
     - facture.
  3. **Aucun traceur exclu ne doit apparaître dans le corps.** Les traceurs des colonnes couvertes doivent, eux, y apparaître : cela prouve que le test sait les détecter.
- **Test de mutation.** Chaque colonne couverte modifiée change l'empreinte, et l'appel réel est refusé.
- **Relevé SQL.** Les requêtes SQL exécutées pendant la construction du corps ne lisent aucune colonne exclue.
- **Inventaire.** Toute nouvelle colonne ou table lue par l'IA, sans classement, fait échouer le test.
- **Pour un appel réel**, l'empreinte métier de la base doit être égale à celle du jeu approuvé, recalculée juste avant. Le corps est en outre visible par le propriétaire à la confirmation.

**Écritures en SIGMA TEST.** L'inventaire versionné des routes d'écriture (bloquées, gestes de recette, écritures techniques) est inchangé. Un test lit le routeur et échoue sur toute route sans règle.

### R6 — « Voir comme » (obligatoire)

- La route est absente hors de SIGMA TEST (404).
- Elle est réservée à une session de la Direction propriétaire.
- Les cibles sont limitées à `@example.com`, hors Direction.
- Les droits de la cible sont construits **sans session**.
- **Lectures pures seulement, par liste blanche** : listes filtrées, `lireAnalytique`, lecture du suivi, alertes sans calcul. Aucun appel à l'IA.
- **Aucune écriture métier ni technique** : `total_changes()` reste inchangé à chaque appel.
- Trace : une ligne de journal Cloudflare par requête (qui, cible, route), archivée.
- Les tests de droits par de vraies sessions sont conservés. Un test compare les deux séries.

## Protocole de validation

Abréviations : **TA** = test automatique ; **C** = Chrome vierge ; **ST** = SIGMA TEST ; **PR** = séance d'appel réel.

1. **Tests sur le Worker réellement construit**, sans réseau et sans publication :
   - `wrangler deploy --dry-run --outdir <dossier> -c wrangler.test.jsonc` ;
   - le fichier produit est chargé par Miniflare (`node_modules`), avec l'objet de base, les ressources statiques et `outboundService`, qui refuse toute sortie au niveau du moteur ;
   - toute la suite R1 à R6 passe sur ce fichier, routes, passage programmé et pages compris ;
   - deux constructions du même commit donnent la même empreinte ;
   - horloge figée pour les essais d'échéance.
2. **Rejeu dans un Chrome vierge**, profil dédié sans extension, avec un état local « piège » qui reproduit l'incident 20. Capture réseau sans contenu (HAR) et page témoin qui essaie chaque voie du navigateur vers un collecteur local.
3. **Non-régression de la production** : suite existante entièrement verte ; en configuration de production, requêtes vers l'IA identiques à celles de `main` ; diff relu par un second agent.
4. **ST, base neuve dédiée** : critères ci-dessous, relevés chaque soirée.
5. **Séance PR**, sur accord : un appel, refus au plafond, concordance, fermeture.

### Écritures attendues (C5)

- **Écritures techniques admises** : liste fermée.
  - `sessions` : +1 par connexion ;
  - purge des sessions expirées, comptée à part ;
  - `conso` « simulé » : +1 par geste d'IA ;
  - `demandes` ;
  - clés `essai:*` : refus de la garde et événements de séance seulement.
- La garde **ne compte pas en base** les sorties admises : elles vont aux journaux Cloudflare. L'ouverture de l'accueil n'écrit donc rien.
- **Toute autre écriture est un échec.** Elle se mesure par l'empreinte complète de la base, moins les écritures techniques listées, qui doit rester identique ; sous Miniflare, par `total_changes()` table par table.

### Critères d'acceptation de L8 (tolérance 0)

| # | Critère | Mesure exacte | Source |
|---|---|---|---|
| 1 | Zéro appel externe interdit | Refus de la garde = 0 en usage normal (seuls les témoins prévus, en nombre exact) ; 0 sortie hors liste | Journaux Cloudflare, clés `essai:*`, Miniflare |
| 2 | Zéro appel réel hors séance | Demandes de l'espace dédié = 0 chaque jour sans PR. Jour de PR : nombre de la console = compteur de séance = lignes « envoyée » | Console Anthropic (nombres), base, journaux |
| 3 | Aucune sortie météo | 0 requête vers open-meteo (météo simulée), côté serveur et côté page | Journaux, capture C |
| 4 | Google limité | Serveur : `GET /oauth2/v3/certs` seulement. Page : ressources de connexion Google seulement. 0 accès à Gmail, à l'agenda, à la voix ou aux polices | Journaux, capture C |
| 5 | Ouverture de l'accueil | Connexion faite **avant** la mesure ; 12 minutes × 4 profils, sans geste. Empreinte métier identique. Techniques : `sessions` +0 (purge comptée à part), `conso` +0, `demandes` +0, `essai:*` +0. Toute autre écriture : 0 | État de la base |
| 6 | Programme inactif | Un matin : 72 passages journalisés « coupé » ; empreinte complète identique ; 0 sortie | Journaux Cloudflare, état |
| 7 | Simulation | Pour chaque geste du script de recette : écritures métier = nombre prévu au script ; `conso` « simulé » +1 par geste d'IA ; 0 ligne réelle ; 0 $ ; aucune autre écriture | État, page Consommation, console (0) |
| 8 | Concordance de l'appel réel | Empreinte confirmée = empreinte du manifeste = empreinte recalculée à l'envoi (garde et journal). Console : **seulement** le nombre de requêtes et les unités, égaux au journal | Journal de séance, console |
| 9 | Fermeture de la séance | Après l'échéance : 1 refus de test ; 0 demande en attente ; clé encore présente : 503 partout ; clé retirée : service rétabli ; critère 5 rejoué conforme | Journaux, état, noms des secrets |
| 10 | Production intacte | Identifiant de version de production et empreintes Pages inchangés | Relevés du propriétaire |
| 11 | Exhaustivité et archivage des journaux | Relevé de toute la fenêtre de recette (heures de début et de fin en UTC) ; chaque requête du banc ou de la capture C a sa ligne de journal (identifiant de requête) ; 0 trou | Manifeste du banc, HAR, journaux |

### Ce que chaque source prouve (C5)

| Source | Ce qu'elle prouve | Ce qu'elle ne prouve pas |
|---|---|---|
| Garde (journaux et clés `essai:*`) | Les sorties tentées par le code d'essai : chemin, décision | Ce qui la contournerait, et le trafic du navigateur. Elle vient du code contrôlé ; une restauration peut remettre ses compteurs à zéro |
| Miniflare (`outboundService`) | Aucune sortie du Worker construit, au niveau du moteur, indépendamment de la garde | Le comportement réel de Cloudflare en ligne |
| Journaux Cloudflare | Requêtes reçues et passages programmés, horodatés, hors de la base | L'exhaustivité seule : échantillonnage et plafond possibles, conservation courte sur l'offre gratuite (durée relevée en L0). Ils ne montrent que ce que le code écrit |
| Console Anthropic | Nombre de requêtes et d'unités par jour pour l'espace dédié, **indépendamment de notre code** | Ni contenu, ni empreinte, ni appel par appel ; agrégation différée |
| État de la base | Empreinte métier et technique, compteurs de séance, demandes en attente | Ce qui est sorti par le réseau ; les écritures annulées entre deux relevés |
| Capture Chrome (HAR) et collecteur local | Le trafic réel du navigateur | Le trafic du serveur |

**Archivage des journaux**
- Pendant chaque fenêtre de validation :
  - suivi en direct capturé en continu (JSON), puis export du tableau de bord le soir même, avant la fin de la conservation ;
  - manifeste du banc, rapproché ligne à ligne.
- Pour chaque archive : horodatage UTC, nombre de lignes, SHA-256.
- Le fichier reste chez le propriétaire, sur un support maîtrisé.
- Le dépôt reçoit seulement ces trois valeurs, dans `docs/recette/securisation/L8/<date>.md`.

## Lots

| Lot | Contenu | Dépend de | Durée |
|---|---|---|---|
| **L0** | Gestes du propriétaire, sans code : espace de travail Anthropic dédié, clé propre, révocation de l'ancienne clé `sigma-test` ; profil Chrome dédié (micro bloqué, sans extension, traduction et orthographe avancée désactivées) ; relevé des réglages de construction (**pas de prévisualisation de la production**) et de la conservation des journaux | P0 | — |
| **L1** | Garde, point d'entrée d'essai, liste blanche, météo et actualités simulées, CSP par empreintes, copie nettoyée ; banc Miniflare sur le fichier construit | P0 | 2 à 3 j |
| **L1b** | Marqueur, hôte, `run_worker_first` et `ASSETS`, matrice de fermeture, arrêt si clé présente, procédure de récupération | L1 | 1 à 1,25 j |
| **L2** | Inventaire des écritures, blocages, contrôles de contenu, imports refusés, `etat` ignoré, programme arrêté | L1b | 1 à 1,5 j |
| **L3** | Clé absente par défaut | L1b | 0,25 j |
| **L4** | IA simulée dynamique, table « comportement réel → simulé » par `stop_reason` et par erreur | L1, L3 | 1,5 à 2,5 j |
| **L5** | Séance, demande en attente découpée et masquée, confirmation, relecture, automate de réservation, purges | L1 à L4 | 2 à 2,5 j |
| **L5-R5** | Jeux approuvés, classement des colonnes, empreinte métier, traceur, mutations, relevé SQL | L2, L5 | 1,5 j |
| **L5b** | « Voir comme » | L2 | 1 j |
| **L6** | Confort de la page (bandeau « IA SIMULÉE » ou « IA RÉELLE n/N », « Tester » masqué) | L2 | 0,5 j |
| **L7** | Report sur E′ (`e6e97c2`), V, A′ (`a61bead`), B′ (`b6ca048`), G′ (`6f2f534`) ; même suite de sécurité sur chaque fichier construit ; contrôles des trois agents | L1 à L6 | 2 j |
| **L8** | Validation dans SIGMA TEST, avec archivage | L7 | 3 soirées |

**Estimation révisée : 14 à 18 jours ouvrés**, accords et attentes compris, au lieu de 13 à 16. Les tests et preuves de l'agent Qualité représentent environ 68 h de ce total.

## Points d'arrêt (accord écrit du propriétaire, après contrôle indépendant)

| N° | Moment |
|---|---|
| **P0** | Validation du plan final. Avant tout développement |
| **P1** | Envoi de E′ sur `principal` |
| **P2** | Envoi de la version de validation sur une base neuve dédiée |
| **P3** | Envoi de A′ sur `recette-a5` |
| **P4** | Envoi de B′ sur `recette-a5` |
| **P5** | Retour à E′ |
| **PJ** | Approbation de chaque jeu synthétique, après relecture |
| **PR** | Chaque séance d'appel réel : date, plafond, échéance, pose puis retrait de la clé |
| **PA5** | Reprise de la recette A5 |
| **PAB** | Entrée de la candidate des lots A et B (socle commun, Chef de chantier) dans SIGMA TEST, **après P1**, sur la base isolée `recette-lot-b`. Le dossier nomme la version candidate, le Worker visé, les preuves de recette locale rejouées sur la version présentée, la sauvegarde chiffrée récente de la cible, le couple version/configuration de retour arrière et l'autorisation écrite dédiée. Les accords P3 et P4 ne couvrent pas ces lots |

Avant chaque point : contrôles des trois agents, puis contrôle indépendant.

**Note de vocabulaire (14 décembre 2026)** : A′ (`a61bead`) et B′ (`b6ca048`) sont les versions historiques de recette ; elles n'ont rien à voir avec les lots fonctionnels A et B, qui relèvent du point PAB.

**Précision de chronologie (11 décembre 2026)** : L8 se déroule **après** P1 et P2 ; il n'en est pas un préalable. La condition de P1 est l'achèvement et le contrôle hors ligne de L1 à L7. Détail : `l1-dossier-technique.md`, section 8.

## Accord P0 (9 décembre 2026, 18 h 43)

- Plan validé par le propriétaire après avis favorable du contrôle indépendant sur la version `dbcf010`.
- Météo et actualités **entièrement simulées** dans SIGMA TEST.
- Développement autorisé dans le seul périmètre de SIGMA TEST, en commençant par L0.
- **Ne sont pas autorisés** : déploiement, fusion vers `main`, appel réel à l'IA, reprise de la recette A5. Chaque point d'arrêt reste soumis au contrôle indépendant puis à l'accord écrit.

**Points de vigilance ajoutés** (détail : correspondance, V1 à V5)
1. **Prévisualisations de la production** : relevé en L0, sans modification.
2. **Retour vers une ancienne version TEST sans garde** : interdit avec une clé d'IA présente ; contrôle inscrit à la procédure de retour arrière.
3. **Plafond sur plusieurs séances** : plafond cumulé par jour et par mois, indépendant de la séance ; une seule séance ouverte à la fois.
4. **Demandes expirées après un arrêt** : jamais envoyables ; purgées en tête de la première requête valide après la reprise.
5. **Journaux** : échantillonnage à 100 % et conservation relevés en L0, archive chaque soir.

## Risques résiduels

1. **Une donnée réelle placée volontairement dans un jeu approuvé** reste hors de portée du code. La relecture PJ y répond.
2. **La base de la production** ne peut être exclue que par la configuration, la construction et le relevé du propriétaire, pas par un contrôle à l'exécution.
3. **Navigation de premier niveau et WebRTC** dans le navigateur, que la CSP ne bloque pas. Ils sont fermés par la revue du code et vérifiés au rejeu.
4. **Les journaux Cloudflare ne sont pas garantis exhaustifs.** Le rapprochement avec le banc et la capture Chrome en tient lieu.
5. **Les exports de la base de test** sur le poste.
6. **La divergence durable entre `sigma-test` et `main`**, qui oblige à porter chaque nouvelle version.
