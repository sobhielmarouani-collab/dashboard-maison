# L4 — IA simulée en recette (remise initiale et corrections locales)

## Corrections après contrôle indépendant

- **Comptage par geste.** Une demande admise par le quota incrémente `simule.nombre` une seule fois, dans la même transaction que le quota. Cette règle couvre les réponses avec outil et les erreurs simulées. Les demandes écartées avant l’admission ne comptent pas. Les jetons et le coût restent à zéro.
- **Périmètre des outils.** Les demandes de briefing, de factures ou d’analytique reçoivent un message d’indisponibilité explicite. L’outil de lecture des tâches est toujours exercé.
- **Taille du corps.** Le Worker lit au maximum 64 Kio avant de décoder le JSON, arrête la lecture au dépassement et renvoie HTTP 413. Seule la phrase est transmise. Le banc vérifie la limite exacte et le dépassement en UTF-8.

Les sections suivantes documentent la remise initiale.

Décision 122. Branche locale `securisation-l4`, partie de la réunion validée `fc34c88` (décision 121). Développement par Claude : le contrôle indépendant doit être fait par un autre intervenant.

Aucun push, aucune fusion, aucun déploiement, aucune intervention sur SIGMA TEST, la production ou les clés. Données et services fictifs uniquement.

## 1. Code complet

L'archive de remise contient l'arbre complet du commit L4. Un correctif au format Git, relatif à `fc34c88`, l'accompagne pour l'appliquer sur la branche d'origine.

## 2. Fichiers modifiés depuis `fc34c88`

| Fichier | Modification |
|---|---|
| `serveur/src/essai/simulateur-ia.js` | Nouveau. IA simulée : composition des réponses à partir du seul corps reçu, table des comportements simulés, clé simulée publique. |
| `serveur/src/essai/garde.js` | La garde sert `POST https://api.anthropic.com/v1/messages` (avec ou sans `?beta=true`) par la simulation, seulement avec la clé simulée. Tout le reste inchangé. |
| `serveur/src/essai/politique-l2.js` | `POST /assistant` passe de « refus » à la règle `assistant` : lectures, plus `compterDemande` et `noterConso`. La vue d'environnement de cette seule règle porte la clé simulée. |
| `serveur/src/entree-essai.js` | Seule la phrase est transmise à l'assistant (`etat`, `historique` et tout autre champ ignorés). La classe `Coffre` d'essai range toute consommation sous le type `simule`. |
| `serveur/tests/banc/l4.mjs` | Nouveau banc sur le Worker construit. |
| `serveur/tests/banc/lancer-l1.mjs` | Ajout du banc L4. |
| `serveur/tests/banc/l2.mjs`, `serveur/tests/banc/l3.mjs`, `serveur/tests/banc/worker-construit.mjs` | Trois assertions adaptées au nouveau comportement (voir 5). |
| `serveur/tests/garde-demarrage.test.mjs` | La version source de la garde est assemblée avec l'IA simulée, comme dans la construction. |
| `docs/l4-resultats.md`, `docs/architecture.md`, `docs/suivi-des-taches.md` | Documentation. |

**Aucun fichier commun** (`index.js`, `modele.js`, `proactif.js`, `analytique.js`, `coffre.js`, `wrangler.jsonc`) n'est modifié. Le Worker de production construit à blanc ne contient aucune trace de la simulation.

## 3. Protections

- **Aucune sortie réseau pour l'IA.** La garde répond elle-même à l'API de messages ; le transport n'est jamais appelé. Toute autre adresse d'Anthropic, toute autre méthode, tout paramètre supplémentaire restent refusés.
- **Clé simulée seulement.** La garde exige que chaque identifiant présent (`x-api-key` ou `Authorization: Bearer`) soit la valeur publique `simulation-sigma-test-sans-valeur`. Une autre clé, une clé mêlée ou l'absence de clé sont refusées et journalisées. Le client d'IA 1.13.0 présente la clé en `Authorization: Bearer`, constaté pendant le développement.
- **La vraie configuration reste sans clé.** La clé simulée n'existe que dans la vue d'environnement donnée à `POST /assistant`, après le contrôle de configuration de L1b. Une vraie clé présente dans l'environnement ferme toujours le service.
- **Données de la page ignorées (incident 20).** Le point d'entrée reconstruit la demande avec la seule phrase. Le contexte de l'IA vient uniquement de la base de recette.
- **Écritures bornées.** Pour ce geste, seules `demandes` (quota horaire) et `conso` peuvent changer. Les outils qui écriraient (tâche, proposition d'agenda) sont refusés par l'enveloppe de L2 et rendent « Information indisponible ».
- **Consommation sans coût.** Toute consommation d'IA de la recette est rangée sous le type `simule`, que le calcul de coût ignore (0 $).

## 4. Table « comportement réel → simulé »

Sans marqueur, la simulation compose une réponse « [Simulation] » à partir de la phrase, de l'état construit par le serveur et des outils proposés. Une phrase contenant un mot-clé demande un outil en lecture seule (`lire_taches_equipe`, `lire_briefing`, `lire_analytique`), puis la réponse finale résume le résultat de l'outil. Un marqueur `[SIM:…]` dans la phrase choisit un cas :

| Marqueur | Réponse simulée | Effet observé dans SIGMA |
|---|---|---|
| (aucun) | `end_turn`, texte composé | Réponse « [Simulation] … » |
| mot-clé d'outil | `tool_use`, puis `end_turn` | Outil exécuté en lecture, réponse composée |
| `[SIM:refus]` | `refusal` | « Je préfère ne pas répondre à cette demande. » |
| `[SIM:limite]` | `max_tokens`, texte partiel | Texte partiel affiché |
| `[SIM:vide]` | `end_turn`, sans contenu | « Je n'ai pas de réponse à cela. » |
| `[SIM:erreur-400]`, `500`, `529` | erreur HTTP | 502 « Erreur du service d'IA. » |
| `[SIM:erreur-401]`, `403` | erreur HTTP | 502 « Clé d'API refusée. » |
| `[SIM:erreur-429]` | erreur HTTP | 503 « Trop de demandes… » |

Les erreurs simulées portent `x-should-retry: false` : le client ne retente pas.

## 5. Tests et résultats

`npm ci` puis `npm run test:l1` depuis `serveur` (Wrangler 4.167.0, Miniflare 5.20261123.0-beta) ; `npm test` seul pour les suites serveur.

- 18 cas G1 à G18, vérifications L1b, bancs L2 et L3 : réussis.
- Banc L4, six vérifications réussies :
  1. garde : simulation servie avec la clé simulée (`x-api-key`, `Bearer`, `?beta=true`, objet `Request`) ; autre clé, absence de clé, clé mêlée, autre méthode, autre chemin, paramètre ajouté refusés ; corps illisible : erreur 400 simulée ; **témoin positif** : la simulation reprend l'état qu'elle reçoit ;
  2. assistant : phrase reprise (témoin positif), traceurs d'`etat` et d'`historique` absents ; seules `demandes` et `conso` changent ;
  3. outil `lire_taches_equipe` exécuté en lecture, réponse finale composée, aucune écriture métier ;
  4. table du point 4 : neuf cas rendus comme en production ;
  5. consommation rangée sous `simule`, coût estimé 0 ;
  6. écritures métier toujours refusées ; seule la requête fictive de certificats Google a atteint le transport du banc ; zéro sortie réelle.
- 21 suites serveur réussies.
- Production : `serveur/wrangler.jsonc` identique à `main` ; Worker de production sans aucune trace de la simulation.

**Assertions adaptées** (changement voulu de comportement, à relire) :
- banc L2 : `/assistant` avec un corps illisible n'est plus refusé en 403 ; il est réduit à une phrase vide et refusé en 400, avant tout quota et tout appel ;
- banc L3 : `/assistant` répond 200 par la simulation au lieu de 403 ;
- G11 : le client d'IA avec une clé autre que la clé simulée est refusé par la garde avec le motif « Clé d'IA inattendue en recette. » au lieu de « Sortie réseau interdite en recette. ».

## 6. Risques résiduels

1. **La clé simulée est publique.** Elle ne donne accès à rien hors du Worker de recette, puisque la garde ne transmet jamais l'API de messages. Si un code futur envoyait cette valeur ailleurs, la garde la refuserait comme toute sortie.
2. **Comptage par appel, pas par geste.** Un geste avec outil compte deux appels simulés dans `conso` (le code commun note chaque appel). Le plan parlait de « +1 par geste d'IA » ; la mesure L8 devra compter les appels.
3. **Libellé de consommation.** Le type `simule` n'a pas de libellé dans la page des réglages ; l'affichage reste brut jusqu'à L6.
4. **Contenu de la base.** La simulation n'envoie rien, mais elle reprend dans ses réponses des extraits de l'état construit par le serveur. Avec une base fictive, ce sont des données fictives.

## 7. Conflits prévisibles avec les lots suivants

- L5 (séance d'appel réel) modifiera la même branche de la garde : hors séance la simulation reste la règle, en séance la demande est mise en attente. Le banc L4 doit rester vert.
- L6 (bandeau « IA SIMULÉE ») et le libellé du type `simule` touchent la copie de la page.
- L7 reportera ces fichiers sur les versions de référence.

## 8. Retour arrière

Localement : revenir à `fc34c88` dans une autre copie, ou laisser la branche `securisation-l4` de côté. Aucune migration ni donnée en ligne n'est concernée.

## 9. Limites et conformité

- **Limites** :
  - Le briefing et la lecture de factures ne passent pas par la simulation en recette. Leurs routes d'écriture restent fermées par L2, et le programme est arrêté.
  - La simulation n'a pas été essayée sur leur format d'appel. Leur ouverture relèvera d'une décision et d'essais ultérieurs.
  - La connexion Google dans un navigateur reste à vérifier au jalon prévu.
- **Conformité** : IA simulée dynamique (niveau 2) à partir des seules données reçues ; table par `stop_reason` et par erreur ; zéro appel réel ; clé réelle absente ; `etat` et `historique` ignorés ; écritures limitées aux traces techniques prévues (C5).
