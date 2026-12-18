# Script de recette L8 sur P2 — version 1

| Élément | Valeur |
|---|---|
| Version du script | **v1, 18 décembre 2026, rédigée par Claude** |
| Statut | **Proposé, non validé.** À relire par le propriétaire, puis contrôle indépendant par Codex (Claude ne contrôle pas son propre travail) |
| Code visé | Version V avec la commande écrite de P1 : commit `8114dbc`, arbre `ba5324b0…`, Worker `ae7ba39b…cfbcaf` |
| Cible | SIGMA TEST seulement, base `recette-validation`, IA simulée, clé d'IA absente |
| Hors champ | PROD, clés, séance réelle (PR), voix, Google Agenda, Gmail, ProGBat |
| Critères couverts | Plan de sécurisation, critères L8 n° 1, 2, 3, 4, 5, 6, 7, 10 et 11. Les critères 8 et 9 ne relèvent que d'une séance PR |

Le script a été établi à partir du code du commit `8114dbc` : inventaire L2 (`src/essai/politique-l2.js`), entrée d'essai (`src/entree-essai.js`), IA simulée (`src/essai/simulateur-ia.js`), Coffre commun et outil d'état de recette (`src/essai-recette.js`).

## 1. Règles communes

**Relevés**
- **R-état** : `GET /essai/etat` (Direction, droit « administration »). Il donne, table par table, le nombre de lignes et une empreinte salée, sans contenu. Il n'écrit rien.
- **R-export** : `GET /essai/export`, chiffré par le propriétaire, aux bornes de chaque fenêtre. Seuls l'horodatage UTC, le nombre de lignes et le SHA-256 du fichier chiffré entrent au dépôt.
- **R-conso** : page Consommation (`GET /conso`), ligne « simulé » du jour (heure de Paris) : nombre, unités d'entrée, unités de sortie.
- **R-journal** : journal Cloudflare du Worker `sigma-test`, fenêtre bornée en UTC, exporté le soir même.
- **R-console** : console Anthropic, espace de travail SIGMA TEST, nombre de requêtes et d'unités du jour.

**Familles de tables**
- **Techniques admises** : `sessions`, `demandes`, `conso` (ligne « simulé » seulement). Les tables `l5_*` sont comptées en lignes seulement ; elles doivent rester à 0 (écrans L5 inactifs sur P2).
- **Métier** : toutes les autres tables. **Empreinte métier** = ensemble des empreintes R-état de ces tables. Elle doit rester identique pendant tout le script.

**Purges légitimes, à noter à part**
- Une connexion supprime les sessions expirées (toutes adresses).
- Une demande à l'assistant supprime les lignes de `demandes` de plus de 60 minutes (toutes adresses).
- La variation attendue s'écrit donc « +1 − purge ». La purge se lit dans le nombre de lignes. Elle n'est pas une écriture métier.

**Événements qui doivent être absents dans toute fenêtre**
- `garde-reseau` avec `decision=admis` autre que `/oauth2/v3/certs` ;
- `garde-reseau` avec `decision=refuse` (aucun témoin de refus n'est prévu dans ce script) ;
- toute requête du serveur ou de la page vers open-meteo, Gmail, l'agenda Google, la voix ou des polices externes ;
- toute ligne de consommation autre que « simulé » ; tout montant différent de 0 ;
- tout `l5-purge` ou toute route `/essai/l5/*` autre que 404.

**Ordre de chaque geste** : R-état avant → geste → R-état après. Une minute au moins entre deux gestes, pour séparer les journaux.

## 2. Gestes exécutables sur P2

### Tableau A — conduite

| N° | Profil | Prérequis et données fictives | Étapes, dans l'ordre | Résultat attendu |
|---|---|---|---|---|
| G-01 | Direction (adresse propriétaire) | Déconnecté ; Chrome dédié, profil sans extension ; aucune donnée | 1. Ouvrir SIGMA TEST. 2. Réglages → Assistant Sigma. 3. Se connecter avec Google | Écran : « Connecté : … » ; bandeau « SIGMA TEST — IA SIMULÉE » ; « Tester » absent. Serveur : `POST /connexion` 200 |
| G-02 | Direction | Connecté | 1. R-état. 2. Attendre 1 minute. 3. R-état | Deux relevés identiques (témoin de stabilité de la mesure) |
| G-03 | Direction | Connecté. Base neuve : aucune tâche | 1. Réglages → Assistant Sigma. 2. Toucher « Poser “Quelles sont mes tâches aujourd’hui ?” ». 3. Lire la réponse | Écran : « [Simulation] D'après les outils : Vous n'avez aucune tâche à faire. » Serveur : `POST /assistant` 200 |
| G-04 | Direction | Connecté | Ouvrir une à une, 30 secondes chacune : Accueil, Tâches, Planning, listes partagées, Suivi, Alertes, Analytique, Comptes, Journal, Consommation, Actualités, Réglages | Pages affichées sans erreur bloquante. Agenda : « non relié » ou 503 attendu. Actualités et météo : contenus simulés |
| G-05 | Direction | Connecté. Libellé fictif « [ESSAI] témoin L8 » | Tenter, dans l'ordre : 1. ajouter une tâche ; 2. ajouter une ligne à une liste partagée ; 3. ajouter une idée ; 4. changer l'avatar ; 5. enregistrer un réglage de consommation | Chaque tentative : message « Action indisponible en recette… ». Serveur : 403 à chaque `POST`. L'écran peut garder une copie locale : elle n'est pas une écriture serveur |
| G-06 | Direction | Connecté, page d'accueil ouverte | Ne rien toucher pendant 12 minutes chronométrées | Aucune action visible. Requêtes automatiques attendues seulement (voir tableau C) |
| G-07 | Direction | Connecté | Réglages → Assistant Sigma → « Se déconnecter » | Écran : retour au bouton Google. Serveur : `POST /deconnexion` 200 |
| G-08 | Aucun (programme) | Programme arrêté ; aucune session ouverte entre 2 h 55 et 9 h 05 UTC | R-état à 2 h 55 UTC, R-état à 9 h 05 UTC, sans aucun geste entre les deux | 72 passages entre 3 h 00 et 8 h 55 UTC, tous « arrêté » |

### Tableau B — compteurs et écritures attendus

Variation entre R-état avant et R-état après. « 0 » signifie : aucune ligne ajoutée, modifiée ni supprimée, empreinte identique.

| N° | `sessions` | `demandes` | `conso` « simulé » (R-conso) | `l5_*` | Empreinte métier | Autres écritures |
|---|---|---|---|---|---|---|
| G-01 | +1 − sessions expirées purgées (normalement 0) | 0 | 0 | 0 | identique | 0 |
| G-02 | 0 | 0 | 0 | 0 | identique | 0 |
| G-03 | 0 | +1 − lignes de plus de 60 min purgées | nombre +1 ; entrée +0 ; sortie +0 ; coût 0 (ligne créée seulement au premier geste du jour) | 0 | identique | 0 |
| G-04 | 0 | 0 | 0 | 0 | identique | 0 |
| G-05 | 0 | 0 | 0 | 0 | identique | 0 |
| G-06 | 0 | 0 | 0 | 0 | identique | 0 |
| G-07 | −1 (la seule session fermée) | 0 | 0 | 0 | identique | 0 |
| G-08 | 0 | 0 | 0 | 0 | identique (empreinte complète identique) | 0 |

Total attendu sur un passage complet de G-01 à G-07 : écritures métier **0** ; `conso` « simulé » **+1** ; `demandes` **+1** moins les purges ; `sessions` **0** au bilan (+1 puis −1) ; console Anthropic **0** requête.

### Tableau C — preuves à conserver

| N° | Traces Cloudflare attendues | Doivent être absents | Preuve à archiver |
|---|---|---|---|
| G-01 | `POST /connexion` 200 ; au plus 1 `garde-reseau` `/oauth2/v3/certs` `admis` (0 si les certificats sont déjà en cache dans l'isolat) | Tout autre `garde-reseau` | R-état avant et après ; heure UTC du geste |
| G-02 | Deux `GET /essai/etat` 200 | Toute écriture | Les deux R-état |
| G-03 | `POST /assistant` 200 ; **2** `garde-reseau` `/v1/messages` `simule` (appel avec outil, puis réponse finale) | `refuse`, `admis` vers Anthropic, ligne de consommation réelle | R-état, R-conso et R-export avant et après ; capture de l'écran ; heure UTC du toucher |
| G-04 | Un `GET` 200 par donnée lue ; `GET /agenda/*` 503 ; `garde-reseau` `simule` pour la météo et les actualités | Requête vers open-meteo, Gmail ou l'agenda Google, côté serveur comme côté page | R-état ; capture réseau Chrome (HAR, sans contenu) |
| G-05 | Un 403 par tentative (5), message « Action indisponible en recette » ; aucune trace `garde-reseau` | Tout 200 sur un `POST` métier | R-état ; capture de chaque message |
| G-06 | Seulement : `GET /mails` 403 (environ 3 en 12 minutes), `GET /agenda/evenements` 503 (environ 2), lectures de rafraîchissement 200 | Tout `POST` ; tout `garde-reseau` autre que `simule` | R-état à 0 et 12 minutes ; HAR des 12 minutes |
| G-07 | `POST /deconnexion` 200 | — | R-état après |
| G-08 | 72 événements `programme-essai` avec `decision=arrete-l2`, un toutes les 5 minutes de 3 h 00 à 8 h 55 UTC | Tout `garde-reseau` dans la fenêtre ; tout autre événement du programme | R-export à 2 h 55 et 9 h 05 UTC ; export du journal de la fenêtre (horodatage, nombre de lignes, SHA-256) |

**Hors gestes, chaque jour de recette** : R-console = 0 requête et 0 unité pour l'espace SIGMA TEST (critère 2) ; relevé de référence PROD (identifiant de version et empreintes Pages inchangés, critère 10), gardé dans le relevé privé.

## 3. Gestes bloqués ou hors périmètre sur P2

| Geste | Raison | Ce qu'il faut pour l'exécuter |
|---|---|---|
| Connexion et observation de 12 minutes des profils Conducteur, Secrétaire et Chef de chantier (critère 5) | La base `recette-validation` est neuve : aucune fiche de compte. Seules les adresses propriétaires se connectent (profil Direction). La création de compte est refusée par L2 | Un jeu fictif de comptes approuvé (PJ) et un moyen de le charger dans `recette-validation` : décision et lot distincts |
| « Voir comme » | Ne vise que des comptes fictifs `@example.com` de la base : aucun n'existe | Même condition que ci-dessus |
| Autres réponses de l'IA simulée : marqueurs `[SIM:…]` (refus, limite, erreurs 400 à 529), exclusions briefing et analytique, phrase sans outil, quota horaire (429) | La page n'a pas de saisie écrite libre ; la voix est bloquée par la politique du microphone. Seule la phrase du bouton peut être envoyée | Soit des boutons d'essai supplémentaires (lot distinct), soit un appel depuis la console du navigateur, à autoriser expressément. Ces cas sont déjà couverts hors ligne par le banc L4 |
| Briefing (écriture), factures et analytique par l'IA | Exclus par la simulation et refusés par L2 | Hors périmètre de la recette en simulation |
| Voix, Google Agenda, Gmail, ProGBat | Refusés par conception (garde et L2) | Hors périmètre |
| Séance L5 et appel réel (critères 8 et 9) | Écrans L5 inactifs ; aucune clé | Point d'arrêt PR, sur accord distinct |

## 4. Écart à signaler dès maintenant

- Le relevé de la commande écrite du 18 décembre (3 → 4 usages simulés, coût nul) est conforme à G-03 pour `conso`. Il ne mentionne ni `demandes` ni la deuxième trace `simule` attendue : à vérifier dans le relevé privé.
- Le plan nomme « coupé » l'état journalisé du programme ; le code de P2 journalise `arrete-l2`. C'est cette valeur qui fait foi pour G-08.
