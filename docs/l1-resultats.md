# L1 — résultats du banc local

Branche `securisation-l1`, issue de `625f034a63577ab73a7a8d71d6813f9a22f7ca6a`. Référence du périmètre et des critères G1 à G18 dans le [dossier technique approuvé](https://github.com/sobhielmarouani-collab/dashboard-maison/blob/recette-sigma-test/docs/l1-dossier-technique.md).

## Rejouer

Depuis `serveur`, exécuter `npm ci`, puis `npm run test:l1`. Le banc utilise Wrangler `4.167.0` et Miniflare `5.20261123.0-beta`. Les constructions se font à blanc, avec télémétrie Wrangler désactivée. Le lancement vérifie que les dix-huit identifiants sont remontés et échoue à la première assertion en défaut. Aucun secret réel ni compte Cloudflare n’est requis.

## Résultats

| Cas | Observation vérifiée |
|---|---|
| G1 | Requête hors liste refusée depuis une route de test et une seule trace structurée. |
| G2 | Requête hors liste refusée dans un événement `scheduled` lancé par Miniflare. |
| G3 | Refus depuis une promesse passée à `waitUntil` après émission de la réponse. |
| G4 | Refus depuis le constructeur d’un Durable Object lancé par Miniflare. |
| G5 | Requête hors liste portée par un objet `Request` refusée. Méthode et corps non autorisés refusés. |
| G6 | Sous-domaine, majuscules dans l’hôte, point final, port explicite, chemin modifié et paramètre ajouté refusés en entrée textuelle. `URL` et `Request` exposent une adresse déjà normalisée. L’adresse effectivement transmise au réseau est toujours reconstruite à partir de la constante autorisée. |
| G7 | Les certificats Google sont admis par le transport fictif sur `GET https://www.googleapis.com/oauth2/v3/certs`. Le transport observe l’adresse exacte, sans cookie, authentification, référent ni corps. |
| G8 | Redirection 302 reçue du transport fictif et refusée. Le transport n’a reçu aucune requête de suivi. |
| G9 | En-tête `Upgrade` et constructeur WebSocket refusés. |
| G10 | Réaffectation de `fetch` refusée et propriété non configurable. |
| G11 | Le SDK Anthropic embarqué échoue avec une clé fictive. La cause remontée est le refus de la garde. |
| G12 | Refus lisible côté routes pour Gmail, agenda, ProGBat et voix. Des sondes exercent aussi les clients agenda et ProGBat embarqués derrière la garde. |
| G13 | Actualité fictive servie par la route du Worker. Géocodage et météo fictifs retournés dans l’isolat. Appels météo externes retirés de la copie des pages. |
| G14 | Le fichier construit installe la garde avant le point d’entrée commun. Aucun recours aux sockets Cloudflare, au cache global ou à une réaffectation de `fetch` détecté par le contrôle statique. |
| G15 | Polices Google, préchargements réseau visés, radio et `sw.js` écartés. Syntaxe des scripts et empreinte de chaque bloc en ligne vérifiées. Seul chargement externe explicite dans la copie des pages préparée, le script Google Identity `https://accounts.google.com/gsi/client`. |
| G16 | Trace structurée avec identifiant, chemin technique et décision. Adresse personnelle, en-tête d’authentification, paramètre et corps fictifs absents du journal. |
| G17 | Le blob de `serveur/wrangler.jsonc` correspond à celui de `main`. Le Worker de production a été construit à blanc. Son code commun contient la modification des actualités, avec la simulation inactive via le point d’entrée de production. Les 21 suites serveur de L1 réussissent. |
| G18 | Aucun appel externe réel observé pendant les essais. L’exception Google et la redirection ont été exercées avec des réponses fictives. |

G1 à G10 et G16 utilisent des sondes ajoutées en mémoire au fichier construit. G2 à G4 vérifient la garde dans les contextes d’exécution correspondants avec des tâches fictives. Le banc charge aussi le fichier construit intact et vérifie que son point d’entrée et sa route de rapports CSP répondent. Le chargement du script Google côté navigateur n’a pas été déclenché. Les empreintes CSP sont générées à la construction. La pose effective des en-têtes et le rejeu de la connexion Google dans un navigateur relèvent des contrôles suivants.
