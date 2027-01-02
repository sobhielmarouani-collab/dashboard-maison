# L1b — contrôle local du Worker construit

Décision 117. Branche `securisation-l1b` à partir de `4c2a733`. Banc Miniflare `5.20261123.0-beta`, construction à blanc Wrangler `4.167.0`. Rejeu depuis `serveur` avec `npm ci` et `npm run test:l1`.

| Vérification | Preuve locale |
|---|---|
| Correctif 1 — prototype de `fetch` | La sonde appelle directement la méthode héritée et reçoit le refus de la garde. Le transport de test reste à zéro pour cette sortie. |
| Correctif 2 — programme du matin | Le vrai gestionnaire `scheduled` du Worker construit prépare un briefing sur un Coffre SQLite isolé. Le programme est explicitement actif pour un compte fictif, le journal et le briefing sont relus, la météo est simulée et aucune sortie n’est observée. Les sondes G3 et G4 restent exécutées séparément. |
| Correctif 3 — G14 | Le préambule construit ne référence `fetch` que pour la capture prévue par la garde. Un accesseur instrumenté vérifie qu’une seule lecture du transport a lieu pendant l’initialisation. Les contrôles statiques sur sockets, cache et réaffectation restent actifs. |
| Fermeture | Le Worker de recette valide son marqueur, le mode exact, la base portée par la construction, l’hôte, l’origine déclarée, les liaisons et l’absence de clé IA. Huit configurations invalides répondent 503. Avec une clé fictive présente, le déclenchement laisse le journal métier vide. |
| Fichiers et CSP | `run_worker_first` et `ASSETS` sont contrôlés dans la configuration. Les pages et le manifeste sont lus via le Worker et la liaison locale Miniflare. L’hôte inattendu est refusé pour les pages, fichiers et rapports. Les empreintes CSP et les en-têtes sont vérifiés sur la page renvoyée. |
| Rapports CSP | Une rafale de 16 rapports reçoit 204. Le banc compte au maximum dix lignes par minute et vérifie que le contenu du rapport reste hors des traces. Le plafond est par isolat. |
| Production et non-régression | La configuration de production conserve le blob Git de `main`. Le code commun des actualités embarque les changements prévus, la voie simulée reste inactive via le point d’entrée de production. Les cas G1 à G18 et les suites serveur sont rejoués. |

Le compte et les données de chantier des sondes sont fictifs. L1b utilise uniquement des constructions et des runtimes locaux. La connexion Google dans un navigateur et la procédure Cloudflare de [récupération](l1b-recuperation.md) restent à vérifier à leur jalon autorisé. Le retrait de l’exigence de clé de la configuration de publication relève de L3. Le mécanisme de séance réelle relève de L5. La branche est destinée au contrôle indépendant.
