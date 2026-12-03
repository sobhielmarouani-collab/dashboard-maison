# Mise en service de SIGMA TEST

SIGMA TEST est un second serveur Cloudflare, nommé `sigma-test`, avec sa propre base et ses propres secrets. Il sert lui-même l'interface, à une adresse distincte de la production, avec un bandeau rouge permanent. Il suit la branche `sigma-test`, qui réunit les Pull Requests n° 1 à 5. Rien de ce qui s'y passe ne touche la production.

Jamais essayé : cette procédure est écrite d'après la documentation Cloudflare et la configuration du dépôt (`serveur/wrangler.test.jsonc`). Le premier passage dira ce qui doit être corrigé.

## Indépendance vis-à-vis de la production (vérifiée le 3 décembre 2026, avant tout déploiement)

| Ressource | Production | SIGMA TEST | Partagé ? |
|---|---|---|---|
| Serveur (Worker) | `assistant-dashboard-travail` | `sigma-test` | Non |
| Base de données | Durable Object `Coffre` du Worker de production | Durable Object `Coffre` du Worker de test, créé à sa première publication | Non : une base appartient au Worker qui la déclare ; aucun des deux fichiers ne désigne l'autre |
| Autres stockages Cloudflare (KV, R2, D1, files d'attente) | Aucun | Aucun | Sans objet : les photos et les PDF sont dans la base |
| Secrets | Saisis sur le Worker de production | Saisis sur le Worker de test | Non : un secret n'existe que sur son Worker |
| Interface | GitHub Pages, branche `main` | Servie par le Worker de test lui-même, branche `sigma-test` | Non |
| Origines autorisées | L'adresse GitHub Pages seulement | L'adresse de test seulement | Non : chaque serveur refuse l'interface de l'autre |
| Traitement programmé | Le sien | Le sien | Non |

Partagé par nature : le compte Cloudflare (quota quotidien commun), le dépôt GitHub (branches distinctes), le client de connexion Google (même organisation, une adresse autorisée en plus), le compte Anthropic (clé distincte conseillée).

Verrou supplémentaire dans le code : en mode test, `GOOGLE_CLIENT_SECRET` et le jeton ProGBat sont ignorés même s'ils étaient saisis par erreur. Agenda, mails et ProGBat sont donc injoignables depuis l'essai. Le test automatique `essai` le vérifie par la vraie porte d'entrée du serveur, et vérifie que les deux fichiers de configuration ne partagent aucune ressource.

Communication externe : SIGMA TEST n'envoie rien à personne. Ses seuls appels sortants sont la connexion Google, les questions à l'IA, la météo et les actualités (lecture publique).

À constater après le déploiement (recette, partie A) : dans Cloudflare, le Worker de production ne montre aucune nouvelle publication ; les données chargées dans l'essai n'apparaissent pas en production.

## Ce qu'il ne faut jamais y mettre

- `GOOGLE_CLIENT_SECRET` et le jeton ProGBat de la production : sans eux, aucun mail, aucun agenda, aucune donnée de gestion réelle n'est accessible depuis l'essai.
- Des données réelles : chantiers, factures, noms de salariés. Données fictives ou anonymisées seulement.

## Étapes, dans l'ordre (propriétaire, dans Cloudflare)

| N° | Où | Quoi faire | Ce qu'on doit voir |
|---|---|---|---|
| 1 | Cloudflare → Workers & Pages | Créer une application, en important un dépôt GitHub. Choisir `dashboard-maison` | L'écran de configuration du projet |
| 2 | Même écran | Nom du projet : `sigma-test` (exactement). Branche : `sigma-test`. Commande de construction : vide. Commande de déploiement : `npx wrangler deploy --config wrangler.test.jsonc`. Dans les réglages avancés, dossier racine (Path) : `serveur` | — |
| 3 | Même écran | Valider. Attendre la fin de la construction | Statut « réussi » et une adresse `https://sigma-test.….workers.dev` |
| 4 | Worker `sigma-test` → Paramètres → Variables et secrets | Ajouter quatre valeurs, toutes en type **Secret** : `ANTHROPIC_API_KEY`, `GOOGLE_CLIENT_ID`, `ADRESSES_AUTORISEES` (l'adresse professionnelle du propriétaire) et `CLE_ETAT_ESSAI` (voir plus bas) | Quatre lignes « Secret », valeurs masquées |
| 5 | Worker `sigma-test` → Paramètres → Builds | Vérifier : branche `sigma-test`, et constructions des autres branches désactivées | Seule la branche `sigma-test` déclenche une publication |
| 6 | Google Cloud → Identifiants → le client OAuth de SIGMA | Ajouter l'adresse de l'étape 3 aux « Origines JavaScript autorisées ». Ne rien changer d'autre | La connexion Google fonctionne sur l'adresse de test |
| 7 | Navigateur, adresse de l'étape 3 | Se connecter avec le compte professionnel | Bandeau rouge « SIGMA TEST — ENVIRONNEMENT DE DÉVELOPPEMENT », profil Direction |
| 8 | Réglages de SIGMA TEST | Bouton « Charger les données fictives d'essai » | Trois chantiers `[ESSAI]`, tâches, livraisons |

Points d'attention :

- **Étape 2, le nom** : s'il n'est pas exactement `sigma-test`, la construction échoue (Cloudflare exige le même nom que dans le fichier de configuration).
- **Étape 3, l'adresse** : si elle n'est pas `https://sigma-test.sobhi-elmarouani.workers.dev`, la donner : la ligne `ORIGINES_AUTORISEES` de `wrangler.test.jsonc` doit être corrigée.
- **Étape 4, la clé d'IA** : créer une clé à part, nommée « sigma-test », dans la console Anthropic. Elle se révoque sans toucher la production et sa consommation se lit séparément. Ce n'est pas une offre payante nouvelle, mais chaque question posée à Sigma dans l'essai est facturée comme en production.
- **Étape 4, jamais dans la conversation** : les valeurs se saisissent dans Cloudflare, nulle part ailleurs.
- **Étape 6** : c'est une modification de la configuration Google, limitée à une adresse autorisée. Aucune permission nouvelle n'est demandée aux utilisateurs.
- **Vérifier la production après l'étape 3** : le Worker `assistant-dashboard-travail` ne doit montrer aucune nouvelle publication.

## Clé des empreintes : `CLE_ETAT_ESSAI`

L'état de la base (outil de recette) ne montre aucun contenu, seulement des empreintes. Elles sont calculées en HMAC-SHA-256 avec ce secret, pour qu'une valeur devinée ne puisse pas y être confirmée.

- 64 caractères aléatoires, tirés par un gestionnaire de mots de passe ou par `openssl rand -hex 32`. Ni phrase, ni générateur en ligne, ni réutilisation d'un autre secret.
- Saisi sur le seul Worker `sigma-test`, en type Secret. Jamais sur la production, jamais dans le dépôt, une conversation ou une capture d'écran.
- Ne pas le changer pendant une recette : deux états ne se comparent que s'ils ont été lus avec la même clé.
- Sans lui, ou s'il fait moins de 32 caractères, l'outil refuse de rendre un état (aucun repli sur une empreinte simple ni sur un autre secret).
- Il ne sert à rien d'autre. Les empreintes de structure (le schéma des tables, public dans le dépôt) restent simples.

## Règle de routage (incident 16)

SIGMA TEST sert ses pages lui-même, et Cloudflare regarde les fichiers avant d'appeler le serveur. Par défaut il sert `suivi.html` aussi à l'adresse `/suivi`, qui est celle des données du suivi : la fenêtre recevait alors une page à la place de ses données. D'où, dans `wrangler.test.jsonc`, `"html_handling": "none"` : une page ne répond qu'à son adresse exacte. Ne pas retirer ce réglage. Signe visible du mauvais réglage : `/suivi.html` devient `/suivi` dans la barre d'adresse.

Avant tout envoi qui touche les pages servies, les routes ou ce fichier : lancer le vrai moteur en local, `npx wrangler dev --config wrangler.test.jsonc` (sur un port libre, en n'arrêtant que son propre processus), et vérifier que `/suivi` et `/analytique` répondent en JSON, que les `.html` répondent 200 et que `/` mène à `/index.html`. Les tests automatiques n'utilisent pas ce moteur ; le test `pages-et-routes` en reproduit la règle.

## Après chaque envoi

Attendre le statut « réussi » de la construction et noter son heure. Recharger la page. Dans l'état de la base, vérifier les lignes « Outils : version … », « Empreintes : … » et « Date : » (postérieure à la fin de la construction) avant toute comparaison. Ne demander une vérification au propriétaire qu'après ce contrôle (incident 17).

## Offre gratuite

Un second Worker, une seconde base et un second traitement programmé tiennent dans l'offre gratuite (cinq traitements programmés par compte : deux utilisés). Les requêtes des deux serveurs s'additionnent dans le quota quotidien du compte.

## Comptes pour la recette

La connexion Google est limitée à l'organisation. Pour essayer les droits de chaque profil, il faut au moins un second compte `@sarlsignature.fr`, dont la Direction change le profil d'un essai à l'autre. « Voir l'écran comme » montre l'affichage, pas les refus du serveur.

## Mettre à jour SIGMA TEST

Toute version poussée sur la branche `sigma-test` est publiée dans SIGMA TEST, et seulement là. Les branches de développement y sont réunies par l'agent avant chaque recette.

## Arrêter ou effacer

Supprimer le Worker `sigma-test` dans Cloudflare efface l'essai et sa base. La production n'est pas concernée.
