# Coupure des adresses de prévisualisation (Preview URLs) — production et SIGMA TEST

Procédure préparée le 9 décembre 2026 par les agents Développeur, Sécurité et Contrôleur, en lecture seule. **Soumise à l'accord écrit préalable du propriétaire. Rien n'a été modifié.**

## Constat (lot L0, étape 1)

- Worker `assistant-dashboard-travail` :
  - version active à 100 % ;
  - branche `main` ;
  - constructions des branches de prévisualisation désactivées ;
  - adresse workers.dev principale activée ;
  - **Preview URLs activées**.
- Conséquence : chaque ancienne version reste joignable par son adresse de prévisualisation, avec la base, la clé d'IA et les secrets de la production, **sans trace dans les journaux** (Workers Logs, tail, Logpush).
  - Une session valide reste nécessaire.
  - Le contrôle des origines ne protège pas un client autre qu'un navigateur.
- SIGMA TEST (V2) : ses anciennes versions, sans garde, sont joignables de la même façon.
  - Les n° 2 à 5 peuvent ouvrir `recette-a4`.
  - Un appel réel à l'IA, non journalisé, est possible tant que l'ancienne clé est valide.
- **Aucun fichier de SIGMA ne dépend des Preview URLs.** La production n'utilise que son adresse principale.
- wrangler 4.167.0 n'envoie aucune valeur pour ce réglage quand la configuration ne le précise pas, et prévient qu'il suit alors l'adresse workers.dev. **Une coupure faite dans le tableau de bord peut être annulée au prochain déploiement.**

## Temps (a) — Coupure dans le tableau de bord (immédiate, réversible)

Un Worker à la fois : la production d'abord, puis `sigma-test`. Jamais entre 3 h et 9 h UTC.

| Étape | Geste ou contrôle | Attendu |
|---|---|---|
| Avant | Deployments : version active, pourcentage, date ; nombre de versions | Version active connue, 100 % |
| Avant | Settings → Domains & Routes | workers.dev activée ; Preview URLs activées |
| Avant | Navigateur : racine de la Preview URL d'une ancienne version, puis racine de l'adresse principale | `{"erreur":"Introuvable."}` dans les deux cas (le code répond, sans ouvrir la base) |
| Geste | Ligne **Preview URLs** → **Disable**, puis confirmer. **Ne pas toucher à la ligne workers.dev** | — |
| Juste après | Domains & Routes | workers.dev **toujours activée** ; Preview URLs désactivées |
| Juste après | Deployments | Même version active, 100 %, même date ; **aucune nouvelle ligne** |
| Juste après | Navigateur, au plus 2 minutes après | Preview URL : plus de réponse JSON de SIGMA. Adresse principale : même JSON |
| Juste après | Application (production seulement) | Connexion Google, accueil Direction, page Consommation : « Arrêté · remettre en marche » |
| Lendemain, après 10 h | Mêmes relevés | Inchangés ; briefing toujours en pause ; aucune ligne inattendue dans Consommation |

**Arrêt et retour arrière**

| Constat | Action |
|---|---|
| Adresse principale sans réponse, ou workers.dev désactivée par erreur | Réactiver workers.dev aussitôt, revérifier, signaler |
| Nouvelle version apparue | Arrêt, signalement ; aucun retour de version sans accord |
| Preview URL qui répond encore après 2 minutes | Recontrôle 15 minutes après, puis signalement |
| Retour souhaité | Remettre Preview URLs sur « Enable » : aucun effet sur le code ni sur les données |

**Jusqu'au temps (b)** : après chaque déploiement d'un des deux Workers, revérifier le réglage et lire le journal de construction.

## Temps (b) — Réglage inscrit dans la configuration

- **SIGMA TEST** : `"preview_urls": false` et `"workers_dev": true` dans `wrangler.test.jsonc`, avec un test de configuration. Fait dans le lot L1, **avant le prochain envoi d'essai (P1)**.
- **Production** : mêmes deux lignes dans `wrangler.jsonc`, sur une branche dédiée partie de `main`, par la procédure de publication en dix étapes.
  - C'est **la prochaine publication de la production**, sur accord distinct nommant la branche et la version.
  - Contrôles :
    - diff limité à ces lignes et au test ;
    - fichier `index.js` construit identique à celui de `main` ;
    - après publication : exactement une nouvelle version, aucun avertissement de construction, Preview URLs toujours désactivées.

## Règles associées

- Les Preview URLs de `sigma-test` doivent être désactivées **avant toute séance d'appel réel (PR)** et **avant tout retour vers une version sans garde** (V2).
- La révocation de l'ancienne clé d'IA de SIGMA TEST (L0) rend inutilisable toute copie gardée par une ancienne version.
- Dépôt public : n'écrire que le nom du Worker, les 8 premiers caractères d'une version et le résultat. Jamais l'adresse complète ni le sous-domaine.
  - Les identifiants déjà publiés dans le journal de recette pourront être neutralisés, sur accord, sans réécrire l'historique.
- Preuves au dépôt (`docs/recette/securisation/L0/`) : heures UTC, état des réglages, version active avant et après, résultat de chaque essai. Captures et adresses complètes : chez le propriétaire.

## Effet sur le lot L0

- V1 est corrigé provisoirement après (a) et son contrôle du lendemain. Il n'est conforme qu'après (b) pour la production.
- L0 peut se poursuivre après (a) sur les deux Workers. Il sera clos avec un écart suivi jusqu'à (b).
