# Recette A4 à A6 dans SIGMA TEST — procédure de migration, sans effacement

**Validée par le propriétaire le 3 décembre 2026, avec ses conditions (intégrées ci-dessous). Relue par les responsabilités Sécurité et Sauvegarde. Les déploiements attendent sa confirmation des vérifications V6.** Intervention sur SIGMA TEST uniquement. Aucune fusion, aucune modification de la production.

## Principe : une base neuve à côté, aucun effacement

Pour essayer une migration il faut une base à l'ancien format. Plutôt que d'effacer la base de test, le serveur de test est dirigé vers une **seconde base vide**, nommée `recette-a4`, par un réglage du seul fichier `wrangler.test.jsonc` (`BASE_ESSAI`). La base de test actuelle (`principal`) n'est ni modifiée ni effacée : on y revient en retirant le réglage.

Ce réglage n'est lu qu'en mode essai. En production le nom de la base reste `principal`, quoi qu'il arrive : un test automatique le vérifie.

## Outils ajoutés, dans SIGMA TEST seulement

Sur la branche `sigma-test`, jamais fusionnée dans `main` :

- `/essai/etat` : nom de la base, liste des tables et des colonnes, nombre de lignes par table, contrôles d'intégrité de `controles-integrite.md`. Lecture seule.
- `/essai/export` : copie complète de la base de test. Lecture seule.

Protections exigées par la relecture de sécurité, dans le code et dans les tests :

- Hors du mode essai, les deux adresses répondent « Introuvable » avant tout autre contrôle, et la base lit un second verrou.
- Direction seulement, contrôlé par le serveur ; lecture seulement ; aucune requête venant de l'appelant.
- `/essai/etat` ne donne que la structure, les nombres de lignes, des empreintes et le résultat des contrôles : aucun contenu. Ses empreintes sont salées par une clé connue du seul serveur de test (depuis la version `fb08b93`). Le tout premier état (E0, 15 h 58) portait des empreintes simples : une adresse devinée pouvait y être confirmée (constat du contrôle Sécurité). **Aucun état détaillé n'est versé au dépôt** ; seuls des nombres y figurent.
- `/essai/export` ne contient ni clé de session, ni jeton Google, ni secret.
- `BASE_ESSAI` est ignoré hors du mode essai et n'accepte qu'une seule valeur, `recette-a4` ; toute autre valeur laisse la base `principal` (une faute de frappe ne peut donc pas créer une troisième base).
- Aucune écriture dans la base pendant un état ou un export (la trace va au journal technique de Cloudflare).

## Sauvegarde chiffrée

Décision du propriétaire : aucune exception à la règle de chiffrement. La sauvegarde n'existe donc sur le disque que chiffrée.

- Page `sauvegarde.html`, servie par SIGMA TEST seulement. Le propriétaire y saisit une phrase secrète d'au moins 12 caractères ; la page lit l'export, le chiffre **dans le navigateur** (AES-256-GCM, clé dérivée par PBKDF2-SHA-256, 600 000 tours) et télécharge le fichier chiffré. La phrase n'est envoyée nulle part ; l'agent ne la connaît jamais.
- Le fichier ne contient ni clé de session, ni jeton, ni secret : sessions, propositions en attente et compteur de demandes sont seulement comptés ; le jeton Google chiffré n'est pas exporté.
- Contenu : toutes les tables lues dans la base elle-même, leur structure, toutes leurs lignes, les compteurs de numérotation, le nom et l'identifiant de la base, la date, une empreinte SHA-256 par table.
- La page affiche un reçu sans adresse ni contenu : nom et identifiant de la base, nombre de tables et de lignes, empreinte SHA-256 du fichier chiffré et du contenu. C'est ce reçu, et lui seul, qui est transmis comme preuve.
- Le fichier et la phrase secrète restent sur l'ordinateur du propriétaire, la phrase dans son coffre de mots de passe. Jamais dans le dépôt ni dans une conversation.

### Restauration

1. Contrôler l'empreinte du fichier (Windows, PowerShell : `Get-FileHash fichier -Algorithm SHA256`) : elle doit être celle du reçu.
2. Vérifier la sauvegarde : page `sauvegarde.html`, partie « Vérifier », ou, sans le serveur, `SIGMA_PHRASE='…' node outils/dechiffrer-sauvegarde-essai.mjs <fichier>`. Le résultat dit « lisible et complète » ou nomme les tables altérées. Rien n'est écrit.
3. Obtenir le contenu en clair, si nécessaire : même commande avec `--sortie <fichier>`. Ce fichier en clair est à supprimer après usage.
4. Réinjecter dans une base : **l'outil n'existe pas encore**. Le fichier contient tout ce qu'il faut (structure et lignes), mais la réinjection sera écrite et essayée dans SIGMA TEST en partie B de la recette. D'ici là, cette sauvegarde est une copie complète et vérifiable, pas une restauration prouvée.

Essayé le 3 décembre 2026 sur une base fictive en mémoire : création, déchiffrement hors serveur (contenu identique à l'octet près), vérification, refus d'une mauvaise phrase, refus d'un fichier altéré.

## Vérifications avant de commencer

| N° | Vérification | Preuve attendue |
|---|---|---|
| V1 | Identité du Worker | Le fichier porte `sigma-test` ; l'adresse de test répond `test: true` ; la construction GitHub s'appelle « Workers Builds: sigma-test » |
| V2 | Branche | `sigma-test`, version relevée |
| V3 | Bases | `/essai/etat` donne le nom et l'identifiant réel de la base ; les identifiants de `principal` et de `recette-a4` sont différents ; la configuration ne contient aucune liaison vers un autre Worker (test automatique) |
| V4 | Aucune donnée réelle | Tous les chantiers portent `[ESSAI]` ; les seuls comptes sont ceux du propriétaire et les comptes fictifs ; aucune facture, aucun agenda relié, aucun mail |
| V6 | Réglages Cloudflare, lus par le propriétaire | Commande de déploiement du projet `sigma-test` : `npx wrangler deploy --config wrangler.test.jsonc` ; le projet de production ne construit que `main` ; secrets du Worker de test (noms seulement) : les quatre prévus, dont `CLE_ETAT_ESSAI`, et ni `PROGBAT_JETON`, ni `GOOGLE_CLIENT_SECRET` |
| V7 | Configuration | Le nom du Worker et le bloc `migrations` de `wrangler.test.jsonc` sont identiques dans les six versions déployées (test automatique) |
| V5 | Production | Aucune construction du Worker de production à partir de `sigma-test` ; version de `main`, date de la dernière construction Cloudflare de production, date de la dernière publication GitHub Pages, liste des Pull Requests |

## Déroulé

Chaque déploiement est fait par Cloudflare, à partir d'une version poussée sur la branche `sigma-test`, avec la commande déjà réglée : `npx wrangler deploy --config wrangler.test.jsonc`. L'agent ne lance jamais lui-même de déploiement et n'a aucun accès au compte Cloudflare. Interdits : `npm run deploy` et `wrangler deploy` sans `--config`. Chaque changement de version se fait par une nouvelle version ajoutée à la branche, jamais par réécriture de l'historique. L'ancienne version est donc envoyée comme une nouvelle version de la branche `sigma-test` dont le contenu est celui de la version préparée ; avant l'envoi, la différence entre les deux doit être vide. Avant et après chaque déploiement : vérification V5.

| Étape | Déploiement | Ce qui est fait | Preuve |
|---|---|---|---|
| 1 | n° 1 | Version actuelle + outils d'état et d'export. Base inchangée (`principal`) | Tests automatiques ; construction réussie |
| 2 | — | A3 : état de la base de test actuelle (E0). Le propriétaire crée la **sauvegarde chiffrée**, la vérifie et transmet le reçu | Reçu (empreintes) ; état E0 |
| 3 | n° 2 | **Ancienne version** : le code de la production (`4d3aba7`) avec le support de l'essai, le verrou contre les secrets de production, les outils d'état et d'export et rien d'autre (différence avec `main` relue et jointe aux preuves), dirigée vers la base neuve `recette-a4`. Arrêt si l'état annonce `principal`, s'il ne s'affiche pas, ou si l'empreinte des tables vides a changé | État : base `recette-a4`, tables de la production seulement, toutes vides |
| 4 | — | Le propriétaire se reconnecte (base neuve = aucune session). Données fictives chargées une seule fois, par une variante adaptée à l'ancienne version (sans pièces administratives, avec une facture fictive et son fichier, créés sans IA donc sans dépense) ; un compte Conducteur fictif (adresse en `example.com`, que personne ne peut ouvrir) et des tâches créés | État E1 : la base « comme en production » |
| 5 | n° 3 | **Version actuelle** sur la base `recette-a4` (seule différence avec la version en service : le réglage `BASE_ESSAI`) : c'est la migration (A4). À enchaîner avec l'étape 4 hors de la plage du traitement programmé (3 h – 8 h 55 UTC) | État E2, pris avant toute autre action, comparé à E1 : empreintes identiques sur les tables d'origine ; quatre tables nouvelles (`adm_pieces`, `adm_historique`, `alertes`, `alertes_historique`), vides ; trois colonnes nouvelles à leur valeur par défaut (`taches.genre`, `an_factures.suivi`, `adm_pieces.retenue`) ; puis les tâches et la facture anciennes s'ouvrent |
| 6 | — | A5 : la fiche du conducteur créé à l'étape 4 | Accès conservé, marqué « tous les chantiers, à confirmer » |
| 7 | n° 4 et n° 5 | A6 : la même version republiée deux fois (versions vides) | États E3 et E4 comparés à un état de référence pris juste avant : structure et empreintes identiques ; aucun contenu en double sous deux numéros ; aucune erreur au démarrage |
| 8 | n° 6 | Retour à la base `principal` (réglage retiré) | Même identifiant de base et mêmes empreintes qu'en E0, hors sessions et écritures du traitement programmé : la base de test d'origine n'a pas bougé |
| 9 | — | Contrôleur indépendant : un agent qui n'a pas participé relit les preuves et rend un avis favorable ou défavorable | Avis écrit |

Six déploiements prévus, tous sur `sigma-test`. Cinq déploiements intercalaires ont déjà eu lieu, autorisés un par un (n° 1 bis à 1 quinquies : corrections et renforcements relevés par la recette) ; un sixième a eu lieu le 6 décembre (n° 1 sexies : essai de conservation des secrets, voir le journal).

L'état est lu par le propriétaire sur la page de sauvegarde (bouton « Lire l'état de la base ») et transmis à l'agent : il ne contient ni contenu ni adresse.

## Retour à la base initiale, à tout moment

La base `principal` n'est jamais ouverte par la version ancienne et n'est modifiée par aucune étape. Y revenir, c'est republier la version actuelle sans le réglage `BASE_ESSAI` : une version déjà préparée, la même qu'à l'étape 8.

| Si… | Alors |
|---|---|
| une construction Cloudflare échoue | La version précédente reste en service. Corriger, ou republier la version de retour |
| un état ne correspond pas à l'attendu | Arrêt. Republier la version de retour ; comparer l'état à E0 |
| la version de retour ne se construit pas | Le propriétaire revient à un déploiement antérieur dans Cloudflare (Worker `sigma-test` → Déploiements) |
| la base `principal` ne correspond plus à E0 | Arrêt. La sauvegarde chiffrée de l'étape 2 fait foi |

La base `recette-a4` peut être abandonnée à n'importe quelle étape : elle ne contient que des données fictives.

## Consommation des essais

Cloudflare compte les demandes et le temps de calcul par Worker : la consommation de `sigma-test` se lit à part de celle de `assistant-dashboard-travail`. Seul le plafond quotidien du compte est commun. Les essais représentent quelques centaines de demandes pour un plafond de 100 000 par jour ; l'agent tient le compte de ses appels et s'arrête si le serveur de test répond par un dépassement. Aucune question n'est posée à l'IA pendant A2 à A6. L'intervention a lieu hors de la plage du traitement programmé. Le bilan d'observation du 9 décembre portera la mention des six déploiements et de leur date.

## Journal de l'intervention

| Heure (UTC) | Action | Résultat | Production avant et après |
|---|---|---|---|
| 3 déc., 14 h 52 | Déploiement n° 1 : `9160534` (outils d'état, d'export, sauvegarde chiffrée) | Construction Cloudflare réussie, 19 tests sur 19 | `main` `4d3aba7`, dernière construction du 1er décembre : inchangée |
| 3 déc., 15 h 04 | Déploiement n° 1 bis : `d134da6` (correction de la page de sauvegarde, incident 12) | Construction réussie, 19 tests sur 19, page corrigée en ligne | Inchangée |
| 3 déc., 15 h 25 | Sauvegarde chiffrée créée et vérifiée par le propriétaire | « Lisible et complète ». Base `principal`, identifiant `79e543bc…5ab758`, 24 tables, 34 lignes, structure `a22e3d62…65fe80` (identique à celle que le code actuel crée sur une base neuve), fichier chiffré `df86b8af…2f50fc`, contenu `fb528fda…e245e8` | — |
| 3 déc., 15 h 31 | Déploiement n° 1 ter : `8743fc4` (bouton « Lire l'état de la base » sur la page de sauvegarde : le navigateur de l'agent n'a pas de session, c'est le propriétaire qui transmet l'état) | Construction réussie, 19 tests sur 19 | Inchangée |
| 3 déc., 15 h 58 | État E0 de la base `principal`, lu par le propriétaire (A2, A3) | 24 tables, 34 lignes, même structure et même identifiant que la sauvegarde. Lignes : 5 listes partagées, 2 tâches, 9 pièces administratives et 9 lignes d'historique, 1 briefing, 1 ligne de journal, 1 réglage, 1 session, 2 lignes de consommation, 3 demandes ; 14 tables vides, dont factures, fichiers, photos, comptes, liaison Google. Cinq contrôles d'intégrité à 0, aucun doublon, numérotation égale au nombre de lignes | — |
| 3 déc., 16 h 05 | Vérification visuelle par le propriétaire (V4) | Chantiers, analytique, comptes, agenda, mails, finances : aucune donnée réelle. Trois réserves : quatre tâches d'exemple sans mention `[ESSAI]` (valeurs par défaut de l'interface, gardées dans le navigateur, point P7) ; bandeau absent des fenêtres secondaires (corrigé localement, `737635b`, en attente d'accord pour déploiement) ; suivi administratif sans entrée dans le menu Direction (accès par l'adresse `suivi.html` ou par l'aperçu Secrétaire) | — |
| 3 déc., 16 h 10 | Contrôle Qualité de A2 et A3 (agent indépendant) | Favorable sous réserves. Contenu de la base rejoué : identique au chargement fictif du 3 décembre, un seul chargement. Réserves : A2 prouvé en base, pas à l'écran ; les cinq contrôles d'intégrité sont sans objet sur une base sans facture ; « numérotation égale » ne vaut que pour trois tables ; trois défauts que les tests n'auraient pas vus (corrigé : tests ajoutés, `0c14958`) | — |
| 3 déc., 16 h 12 | Contrôle Sécurité des trois réserves du propriétaire et de V4 (agent indépendant) | Favorable sous réserves. Tâches d'exemple : confirmé, et envoyées à l'IA (P7). Isolation du stockage local : confirmée, aucun contournement. Bandeau : correctif sûr, test à renforcer (fait, `fb08b93`). Données réelles : aucune, contenu recalculé. État E0 : pas « sans adresse » (corrigé : empreintes salées, `fb08b93`). Briefing payé puis écarté (P8) | — |
| 3 déc., 16 h 53 | Déploiement n° 1 quater : `fb08b93` (bandeau des fenêtres secondaires, empreintes de l'état protégées, tests renforcés) | Construction réussie à 16 h 54 min 53 s, 19 tests sur 19 | Inchangée |
| 3 déc., 16 h 55 | Deux anomalies signalées par le propriétaire | État « identique » : lu à 16 h 53, avant la fin de la construction (incident 17). Fenêtres de suivi et d'analytique bloquées : collision entre l'adresse des pages et celle des données dans SIGMA TEST (incident 16), constatée en ligne et reproduite avec le moteur Cloudflare en local. Correctif préparé : `4894780` | — |
| 3 déc., 17 h 05 | Contrôles Maintenance, Sécurité et Qualité du diagnostic et du correctif (agents indépendants) | Diagnostic de l'incident 16 confirmé avec le moteur Cloudflare en local, par deux contrôleurs ; écriture depuis ces fenêtres bloquée elle aussi. Correctif jugé suffisant et sans effet sur la production. Clé des empreintes : HMAC-SHA-256 conforme, indépendante de la production, jamais exposée, aucun repli. Trois avis favorables sous réserves ; réserves intégrées dans la version `83e6457` (20 tests) | — |
| 3 déc., 17 h 24 | Déploiement n° 1 quinquies : `83e6457` (pages à leur adresse exacte, clé `CLE_ETAT_ESSAI` saisie par le propriétaire, réserves des trois contrôleurs) | Construction réussie à 17 h 25 min 45 s, 20 tests sur 20. Constaté en ligne à 17 h 26 : la racine mène à la page d'accueil ; `suivi.html`, `analytique.html` et `sauvegarde.html` répondent à leur adresse exacte ; `/suivi` et `/analytique` répondent par le serveur (« Connexion requise » sans session) ; état et export refusés sans session | `main` `4d3aba7`, dernière construction du 1er décembre, aucune Pull Request fusionnée : inchangée avant et après |
| 3 déc., 17 h 51 | État de référence de la base `principal`, lu par le propriétaire avec la version `83e6457` (outils version 5) | Empreintes HMAC actives : aucune empreinte simple, une seule empreinte pour les 14 tables vides, aucune empreinte commune avec le premier état. Même identifiant de base, même structure, 24 tables, 34 lignes, mêmes nombres par table, même motif d'égalités entre colonnes (16) qu'à 15 h 58 : contenu inchangé. Cinq contrôles à 0, repère à 0, aucun doublon. Cet état remplace E0 comme référence de la base d'origine | — |
| 3 déc., 17 h 55 | Constats du propriétaire à l'écran, version `83e6457` | Suivi administratif : bandeau rouge, neuf pièces `[ESSAI]` (4, 3 et 2 par chantier), retenue fictive de 12 500 €, restitution de 5 000 €, reste 7 500 €. Gestion analytique : bandeau rouge, trois chantiers fictifs, aucune facture, aucune erreur. Écriture : une note ajoutée à une pièce, visible dans la liste et dans le formulaire. Incident 16 levé à l'écran. Reste à lire l'état après cette écriture | `main` `4d3aba7` à 17 h 56 : inchangée |
| 4 déc., 19 h 05 | État relu par le propriétaire après sa modification (compte rendu ; fichier non transmis à l'agent) | Même base, même structure, mêmes empreintes de tables vides (clé inchangée depuis le 3 décembre 17 h 51). Pièces : 9, seules les colonnes « note » et « modifié le » changées. Historique des pièces : 10, numérotation 10. Tâches et listes partagées identiques. Aucun doublon, aucune anomalie. 40 lignes : historique +1 ; briefings +1, consommation +2, réglages +2, écrits par le traitement programmé du matin du 4 décembre dans SIGMA TEST (un passage, un appel à l'IA pour le briefing, l'essai du jour et le journal du programme) | `main` `4d3aba7` à 19 h 10 : inchangée |
| 3 déc., après 17 h 25 | **Secret perdu** (signalé par le propriétaire le 4) : `CLE_ETAT_ESSAI`, créé juste avant le déploiement n° 1 quinquies, était absent de Cloudflare après ce déploiement ; recréé par le propriétaire avant l'état de 17 h 51 | Cause non établie (incident 18) ; la plus vraisemblable : valeur saisie en type Texte. Garde-fous préparés : `ae9ce4a` | — |
| 4 déc., 19 h 29 | État de la base `principal` transmis sur fichier et comparé à celui du 3 décembre 17 h 51 (même clé) | Sortie exactement celle annoncée par le contrôle Qualité : base, structure, contrôles et repère identiques ; historique des pièces 9 → 10 ; pièces 9 → 9, colonnes changées « note » et « modifié le » seulement (15 colonnes sur 17 identiques) ; tâches et listes partagées identiques ; 14 tables vides identiques (clé inchangée) ; sessions, demandes et journal inchangés ; briefings +1, consommation +2, réglages +2 ; 34 → 40 lignes. **Cet état est la référence de la base d'origine pour l'étape 8** | — |
| 6 déc., 17 h 26 | État de la base `principal` lu avant le déploiement n° 1 sexies, transmis sur fichier, comparé à celui du 4 décembre | Version 5 ; base, structure, contrôles et repère identiques ; 23 tables sur 24 identiques ; consommation 4 → 6 lignes : deux compteurs de passages du serveur (samedi 5 et dimanche 6), sans appel à l'IA — aucun briefing le week-end, briefings, réglages et journal inchangés (nature des deux lignes déduite du code et des compteurs, l'état ne montrant que des empreintes) ; 40 → 42 lignes. **Référence avant déploiement** | `main` `4d3aba7` à 17 h 27 : inchangée |
| 6 déc., 17 h 28 | Déploiement n° 1 sexies, autorisé par le propriétaire : `ae9ce4a` (outils version 6, quatre secrets exigés par le fichier de test) | Construction réussie à 17 h 29 min 01 s UTC, tests automatiques réussis (20 sur 20) ; poussée simple, trois versions d'avance, aucune poussée forcée | `main` `4d3aba7` à 17 h 29 : inchangée, dernier déploiement de production du 1er décembre, aucune Pull Request fusionnée |
| 6 déc., 17 h 39 | État lu après le déploiement, transmis sur fichier | Entre les lectures de 17 h 26 min 03 s et de 17 h 39 min 41 s UTC, seules les lignes « Outils » (5 → 6) et « Date » diffèrent : 24 tables sur 24, 163 empreintes de colonnes sur 163 identiques, contrôles et repère à 0, aucun écart de données constaté sur la base `principal`. **`CLE_ETAT_ESSAI` conservé à l'identique** (même empreinte des tables vides, aucun repli possible dans le code) ; `ADRESSES_AUTORISEES` présent et toujours valable pour la session du propriétaire (l'état lui-même en est la preuve). Contrôles Qualité, Sécurité et Maintenance : conforme, avec réserves — voir « Ce que l'essai du 6 décembre prouve ». Confirmation visuelle du propriétaire à 17 h 48 UTC : quatre secrets présents, de type Secret ; ni `GOOGLE_CLIENT_SECRET`, ni `PROGBAT_JETON`, ni `BASE_ESSAI` ; `MODE_TEST` à 1. **Déploiement n° 1 sexies clos par le propriétaire, avec les réserves documentées** | — |
| 6 déc., 17 h 49 | Déploiement n° 2, autorisé par le propriétaire : `c1bad0b` (contenu de `64e0597`, version ancienne), base `recette-a4` | Construction réussie à 17 h 50 min 19 s UTC ; écart vide avec `64e0597` ; test local 1 sur 1. Secrets confirmés à l'écran par le propriétaire. État de 18 h 03 après reconnexion : base `recette-a4` distincte, 20 tables, 2 index, 3 lignes, structure identique à celle que crée le code ancien (contrôle Qualité par exécution), tables vides à l'empreinte de référence. Une question à l'assistant a été posée avant la lecture (une ligne de consommation, une demande) : écart noté. Détail et réserves : `docs/recette/journal-a4-a6.md` | `main` `4d3aba7` à 17 h 49 et 17 h 50 : inchangée |
| 6 déc., 18 h 36 | Étape 4 : données fictives chargées par le propriétaire dans la base ancienne ; état E1 | 20 tables, 19 lignes, même structure ; rejeu indépendant identique. Un briefing préparé par l'IA à l'ouverture de l'accueil (incident 19) | — |
| 6 déc., 18 h 49 | Déploiement n° 3, autorisé : `50725eb` (contenu de `ae9ce4a` + `BASE_ESSAI`), la migration | Construction réussie à 18 h 50 min 26 s. État E2 de 18 h 52 : 24 tables, 19 lignes, 113 colonnes anciennes identiques, quatre tables nouvelles vides, deux colonnes ajoutées, structure égale à celle de `principal`. Constats à l'écran conformes (tâches, facture, mention du conducteur) | `main` `4d3aba7` avant et après : inchangée |
| 6 déc., 19 h 27 et 19 h 32 | Déploiements n° 4 (`8f37c7e`) et n° 5 (`8feeaa0`), autorisés sous condition : même contenu republié | Constructions réussies à 19 h 28 min 16 s et 19 h 33 min 06 s. États de 19 h 31 et 19 h 35 identiques à la référence de 19 h 22, hors la date | `main` `4d3aba7` avant et après chacun : inchangée |
| 6 déc., 19 h 35 | Déploiement n° 6, autorisé sous condition : `b19ce34` (contenu de `ae9ce4a`), retour à la base `principal` | Construction réussie à 19 h 36 min 31 s. État de 20 h 01 après reconnexion : identique à celui de 17 h 39, une session de plus (43 lignes). Base `recette-a4` conservée, non ouverte | `main` `4d3aba7` avant et après : inchangée |
| 6 déc., 20 h 30 | Étape 9 : contrôleur indépendant | **Favorable avec réserves.** Rapport, écarts et réserves : `docs/recette/journal-a4-a6.md` | — |

## Conservation des secrets (incident 18)

Un secret a disparu à un déploiement. Tant que la cause n'est pas établie, la conservation se constate à chaque étape, elle ne se suppose pas.

- Le fichier de test déclare les quatre secrets exigés : s'il en manque un sur le Worker, le déploiement échoue et la version en service reste en place (`secrets.required`).
- Un déploiement conserve toujours les valeurs de type Secret (lu dans le code de l'outil de déploiement) ; il retire les valeurs de type Texte absentes du fichier. `CLE_ETAT_ESSAI` doit donc être de type **Secret**. Le réglage `keep_vars` n'est volontairement pas utilisé : il ferait rester en service un réglage retiré du fichier, dont `BASE_ESSAI`, et le retour à la base d'origine (étape 8) ne se ferait pas.
- Le propriétaire garde la valeur de `CLE_ETAT_ESSAI` dans son coffre de mots de passe : si elle disparaît encore, il ressaisit **la même**, et les états restent comparables. Une valeur différente rend toute comparaison impossible : il faudrait reprendre la procédure à l'étape 3.
- Dans Cloudflare, un secret s'ajoute puis se **déploie** (bouton « Deploy », pas « Save version ») ; ensuite, vérifier qu'il figure dans la liste des variables et secrets du Worker.
- Après chaque déploiement, avant toute autre action : l'état doit s'afficher (sinon le secret manque) et l'empreinte des tables vides doit être celle de l'état précédent (sinon la clé a changé). Dans les deux cas : arrêt.
- **Essai préalable** (déploiement n° 1 sexies, `ae9ce4a`, 6 décembre) : fait, voir le journal.

### Ce que l'essai du 6 décembre prouve, et ce qu'il ne prouve pas

- Prouvé : `CLE_ETAT_ESSAI` a traversé un déploiement avec la même valeur ; `ADRESSES_AUTORISEES` est présent et reconnaît toujours le propriétaire ; les quatre noms exigés existaient sur le Worker au moment du déploiement (sinon il aurait échoué) ; aucune donnée de la base `principal` ne diffère entre les deux lectures.
- Non prouvé : le **type** des valeurs. `secrets.required` reconduit une valeur par son nom, de type Secret ou Texte indifféremment : seule la lecture dans Cloudflare par le propriétaire dit le type. La **valeur** de `GOOGLE_CLIENT_ID` et de `ANTHROPIC_API_KEY`, non exercées entre les deux lectures (une reconnexion Google et une question à l'assistant les prouveraient ; ces deux essais écrivent dans la base, ils se font donc en dehors de toute comparaison d'états). L'échec du déploiement quand un secret manque : lu dans le code, jamais essayé.
- La **cause de l'incident 18 reste non établie** : l'essai n'a pas reproduit ses conditions (secret créé juste avant la construction). La règle « constater après chaque déploiement » reste donc obligatoire.
- « Outils : version 6 » ne distingue pas `ae9ce4a` de ses deux versions précédentes ; l'identité de la version en service vient du contrôle de la branche et de la construction Cloudflare, pas de l'état.
- Deux lectures sont deux photographies : une donnée modifiée puis remise entre les deux ne se verrait pas.

### Particularités de la version ancienne (déploiement n° 2, `64e0597`)

- Ses tests se lancent par `node tests/lancer.mjs` dans `serveur/` (1 test, `essai-ancien`) : son `package.json` est celui de la production et n'a pas de commande `npm test`.
- Elle n'a pas de dossier `.github/workflows/` : aucun contrôle « Tests de non-régression » n'apparaîtra sur GitHub pour ce déploiement, seul « Workers Builds: sigma-test ». La preuve des tests est locale, faite juste avant.
- Son fichier de test exige les quatre mêmes secrets et ne diffère de celui de `ae9ce4a` que par `BASE_ESSAI: "recette-a4"`.
- Création : un nouveau commit, enfant de la version en service, au contenu identique à celui de `64e0597` (`git commit-tree '64e0597^{tree}' -p <version en service>`). Avant de pousser : écart vide avec `64e0597`, parent égal à la version en service, `sigma-test` et `main` distants inchangés, `BASE_ESSAI` et `secrets` présents dans le fichier. Poussée simple, jamais forcée.
- Créneau : étapes 3 à 8 d'une traite entre 9 h et 2 h UTC, terminées une heure au moins avant 3 h UTC. Ne jamais laisser la version ancienne ni `BASE_ESSAI` en service la nuit : dans la plage du traitement programmé, chaque passage écrit dans `recette-a4` et, dès qu'un compte existe, appelle l'IA.

## Traitement programmé dans SIGMA TEST

Chaque matin (3 h à 8 h 55 UTC), le serveur de test prépare un briefing comme en production : il écrit dans sa base (consommation, réglages, briefing) et appelle l'IA une fois par personne, aux frais de la clé de test. La base neuve `recette-a4` repart avec ce traitement actif, et le conducteur fictif y aurait lui aussi son briefing. Les étapes 3 à 8 se font donc d'une traite, l'après-midi. Ces écritures portent sur des tables suivies à part ; elles ne faussent pas la comparaison des tables stables.

## Comparer deux états

Certaines tables changent d'elles-mêmes : sessions, compteur de demandes, journal, briefings, avis, consommation, réglages écrits par le traitement programmé (de 3 h à 8 h 55 UTC). Elles sont listées à part et ne déclenchent pas d'arrêt. Les alertes aussi, car elles sont recalculées à l'ouverture de l'écran. Pour ces tables, la règle est : toute ligne de l'état précédent est encore là, et chaque ligne nouvelle est expliquée. Les autres tables doivent avoir la même empreinte de contenu. Un contrôle cherche les contenus en double sous deux numéros différents. L'intervention se fait hors de la plage du traitement programmé, et rien d'autre que la lecture de l'état n'est fait entre deux états à comparer.

## Arrêt immédiat

L'intervention s'arrête, et le propriétaire est prévenu, si : la production montre le moindre changement ; une construction échoue ; un état ne correspond pas à l'attendu ; le nom ou l'identifiant de la base annoncé n'est pas celui prévu à l'étape ; une donnée réelle apparaît dans la base de test.

## Ce qui reste après l'intervention

- La base `recette-a4` reste dans le Worker de test, inutilisée. Elle ne contient que des données fictives. Son effacement, comme celui de toute donnée, demanderait un accord séparé.
- Les outils d'état et d'export restent dans SIGMA TEST pour la suite de la recette (partie B).

## Ce qui pourrait faire perdre la base de test

Supprimer ou renommer le Worker `sigma-test` dans Cloudflare, ou modifier le bloc `migrations` du fichier de test. Rien d'autre : le code ne contient aucun effacement de base.

## Décisions attendues du propriétaire

1. Validation de cette procédure : donnée le 3 décembre.
2. Export : aucune exception, sauvegarde chiffrée (ci-dessus).
3. Moment : essais faits tout de suite, consommation identifiée à part (décision du 3 décembre). Rappel : le compte Cloudflare et son quota quotidien sont communs avec la production, dont le moteur proactif est en observation jusqu'au 8 décembre. Six déploiements et des exports de test peuvent brouiller les chiffres du bilan du 9. Soit attendre le 9, soit accepter et le noter au bilan.
4. Confirmations V6, lues dans Cloudflare.

## Limites

- L'ancienne version est le code de la production, pas la base de la production : la migration est essayée sur des données fictives créées par ce code. Une donnée réelle d'une forme inattendue ne peut pas être couverte ici.
- L'ancienne version déployée est un assemblage : le code de la production plus le strict nécessaire à l'essai. Preuve jointe : le fichier de la base (`coffre.js`) y est strictement identique à celui de `4d3aba7` ; les outils d'état et d'export sont dans un fichier séparé.
- La facture fictive est créée par l'outil d'essai, pas par un import réel.
