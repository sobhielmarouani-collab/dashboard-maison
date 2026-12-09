# Étude — sécurisation durable de SIGMA TEST (tâches 1.21 à 1.24)

Synthèse du 9 décembre 2026, à partir des études des agents Maintenance, Sécurité et Qualité (lecture seule du code `e6e97c2`, `a61bead`, `b6ca048`, `6f2f534` et `4d3aba7`). **Étude seulement : rien n'est autorisé au développement.**

## Objectifs du propriétaire

- IA simulée par défaut ;
- aucune donnée locale envoyée à une IA externe sans autorisation explicite ;
- aucune écriture automatique de l'accueil ;
- micro et briefings automatiques coupés par défaut ;
- appel réel exceptionnel possible, avec des données exclusivement fictives ;
- **aucun impact sur SIGMA PRODUCTION**.

## Principe

**La défense est côté serveur, derrière `estEssai(env)` (`MODE_TEST=1`).** La page n'appelle jamais l'IA elle-même : tout passe par le serveur. Les réglages côté page ne sont qu'un confort.

## 1. Mesures côté serveur (la vraie défense)

| N° | Mesure | Effet |
|---|---|---|
| S1 | Dans `verrouEssai` (`essai.js`, qui neutralise déjà Gmail et ProGBat) : masquer `ANTHROPIC_API_KEY` et toute clé de synthèse vocale, sauf autorisation valide (S6) | **Un seul point pour tous les chemins vers l'IA**, chemins oubliés compris : briefing rédigé par règles, assistant indisponible, lecture de factures refusée, voix serveur coupée |
| S2 | Réponses simulées marquées « [Simulation] » à la place des erreurs : assistant, briefing, facture fictive, voix | La recette reste lisible. Consommation de type « simulé », 0 $ |
| S3 | En SIGMA TEST, le serveur ignore `etat`, `historique` et `ville` envoyés par la page ; le contenu destiné à l'IA ne vient que de la base de recette | L'incident 20 ne peut pas se reproduire, même avec un appel réel autorisé |
| S4 | Traitement programmé arrêté par défaut en SIGMA TEST (sauf réglage `PROGRAMME_ESSAI`) ; `GET /briefing` sans geste ne rédige rien | Aucune écriture ni aucun appel la nuit ou à l'ouverture de l'accueil |
| S5 | En SIGMA TEST, refus de toute écriture de listes partagées introduisant un libellé sans « [ESSAI] » ; comptes `@example.com` seulement (hors adresses autorisées) ; import de PDF et photos refusés hors autorisation | La reprise automatique des chantiers et toute saisie réelle sont bloquées |
| S6 | **Autorisation exceptionnelle d'un appel réel** : date de fin et nombre maximal d'appels inscrits dans `wrangler.test.jsonc`. Activée par un déploiement, visible dans le dépôt, expirant seule. Compteur tenu côté serveur, journal de chaque appel sans contenu. Avant l'appel, le serveur vérifie que la base est dédiée et que tous les enregistrements envoyés sont marqués « [ESSAI] » | Exceptionnel, limité, traçable. La page et une demande forgée ne peuvent pas l'activer. Pas de secret Cloudflare (un oubli resterait actif indéfiniment) |
| S7 | La version de test refuse de démarrer sans `MODE_TEST` et sans sa base nommée (généralisation de `BASE_EXIGEE`) | Pas de fonctionnement « comme la production » par erreur de configuration |

## 2. Mesures côté page (confort)

- Un court script inséré **uniquement dans la copie de l'interface servie par le Worker de SIGMA TEST**, par `essai/preparer.mjs`, dans le dossier `essai/public`, ignoré par git. Il :
  - fixe les réglages protecteurs ;
  - coupe le mode mains libres ;
  - masque « Tester » ;
  - affiche « SIGMA TEST — IA SIMULÉE », ou « IA RÉELLE n/N ».
- **Le `index.html` du dépôt, publié par GitHub Pages, ne change pas.**
- **Micro** : la reconnaissance vocale de Chrome envoie l'audio au service du navigateur, hors de tout contrôle de SIGMA. Mesure durable : micro « Bloquer » pour le site SIGMA TEST dans le profil Chrome dédié, et saisie au clavier pendant les recettes.

## 3. Deux niveaux possibles pour l'IA simulée

- **Niveau 1 (recommandé pour reprendre la recette A5)** : clé masquée et réponses fixes « [Simulation] ».
  - Le briefing est rédigé par règles, et le rappel « comptes à configurer » reste affiché.
  - Suffisant pour la recette A5, qui ne teste pas l'IA.
- **Niveau 2 (plus tard, au choix)** : un faux client d'IA qui compose ses réponses à partir des faits fictifs.
  - Il produit des appels d'outils, un briefing « par l'IA » simulé et une facture simulée affectée aux chantiers fictifs.
  - Il permet de tester le chemin complet de l'IA sans appel externe.
  - Temps en plus : 1 à 2 jours.

## 4. Effet sur les versions de la recette A5

| Version actuelle | Nouvelle version | Rôle |
|---|---|---|
| n° 7 et n° 10 `e6e97c2` | E′ = `e6e97c2` + protections | Point de départ et version de retour |
| n° 8 `a61bead` | A′ = `a61bead` + protections | Garde son rôle : `coffre.js` et `comptes.js` de la production inchangés, base neuve à 20 tables |
| n° 9 `b6ca048` | B′ = `b6ca048` + protections | Version finale de la recette |
| version générale `6f2f534` | suit de la même façon | — |

- Chaque nouvelle version est recontrôlée : tests, constructions, configuration construite, trois agents, rejeu de la migration 20 → 24 tables.
- Le n° 7 déjà fait n'est pas à refaire.
- Écart assumé avec la production : dans SIGMA TEST, l'IA est simulée.

## 5. Estimation

| Étape | Durée |
|---|---|
| Développement (niveau 1, S1 à S7, page) | 1 à 1,5 jour |
| Tests automatiques (faux client, espion réseau) | 0,5 à 1 jour |
| Report sur E′, A′, B′ et la version générale | 0,5 jour |
| Contrôles des trois agents | 0,5 jour |
| Validation dans SIGMA TEST | 1 à 2 soirées ou matinées |
| **Total** | **3 à 4 jours ouvrés** (niveau 2 : 1 à 2 jours de plus) |

## 6. Risques

- **Régression en production** : nulle si les changements restent derrière `estEssai(env)` et dans les fichiers propres à l'essai. À prouver par :
  - la suite de tests en configuration de production ;
  - les empreintes des fichiers servis par GitHub Pages ;
  - la relecture du diff.
- **Chemin vers l'IA oublié** : couvert par le masquage de la clé, qui ne dépend pas du chemin ; un test vérifie qu'aucun client réel n'est construit.
- **Risques résiduels** :
  - une donnée réelle volontairement marquée « [ESSAI] » : c'est une protection contre l'erreur, pas contre la volonté, et la règle écrite « aucune donnée réelle » reste nécessaire ;
  - la reconnaissance vocale du navigateur ;
  - les exports de la base de test sur le poste.
- **Ajout au constat** : la synthèse vocale Google n'est pas neutralisée aujourd'hui par le verrou d'essai. D'après les relevés du 8 décembre, SIGMA TEST n'a pas de clé de synthèse parmi ses quatre secrets ; le verrou la couvrira de toute façon.

## 7. Protocole de validation (à soumettre)

1. **Tests automatiques**, avec un faux client et un espion qui refuse tout accès à `api.anthropic.com` et `*.googleapis.com`. Ils doivent montrer :
   - 0 client réel en mode essai sans autorisation, traitement programmé compris ;
   - `etat`, `historique` et `ville` ignorés ;
   - les écritures sans « [ESSAI] » refusées ;
   - `GET /briefing` sans effet ;
   - l'autorisation refusée si elle est absente, expirée ou au plafond, ou si la base contient des données non marquées ;
   - en configuration de production, la suite existante entièrement au vert, sans changement.
2. **Rejeu dans Chrome avec un profil vierge**, sans aucun réglage posé à la main, avec une variante « piège » qui reproduit l'incident 20. Il doit montrer :
   - 0 requête vers l'IA ou Google ;
   - 0 écriture sans geste, accueil ouvert plus de 10 minutes ;
   - empreintes de la base identiques ;
   - micro jamais demandé ;
   - bandeau « IA SIMULÉE » visible.
3. **Production non touchée** :
   - empreintes des fichiers de GitHub Pages et identifiant du Worker de production, avant et après chaque envoi ;
   - relecture du diff.
4. **SIGMA TEST, sur une base neuve dédiée** :
   - accueil ouvert 12 minutes sans aucun changement ;
   - gestes de recette en simulation, avec 0 $ et 0 demande dans la console Anthropic ;
   - matin suivant sans aucun passage ;
   - un mode d'échec simulé.
5. **Appel réel exceptionnel**, sur accord écrit :
   - 1 appel autorisé, de moins de 2 h ;
   - le second appel est refusé (plafond atteint) ;
   - un appel est refusé si la base contient une donnée non marquée ;
   - retour en simulation à l'échéance.

## 8. Décisions attendues du propriétaire

1. Autoriser ou non le développement, et choisir le niveau 1 seul ou les niveaux 1 et 2.
2. Mode d'autorisation exceptionnelle : réglage daté dans la configuration (recommandé), avec ou sans confirmation supplémentaire de la Direction à l'écran.
3. Clé d'IA de SIGMA TEST :
   - soit masquée par le code et laissée en place ;
   - soit, en plus, retirée par le propriétaire et posée seulement pour une séance autorisée. Il faut alors lever l'exigence `secrets.required` de la configuration de test.

   Dans les deux cas : plafond de dépense chez le fournisseur.
4. Reprise de la recette A5 après validation, avec les versions E′, A′ et B′.
