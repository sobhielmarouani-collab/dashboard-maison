# Script de recette L8 sur P2 — version 2

| Élément | Valeur |
|---|---|
| Version du script | **v2, 18 décembre 2026, rédigée par Claude** ; remplace la v1 (`script-p2-v1.md`, conservée pour mémoire) |
| Statut | **Proposé, non validé.** Intègre les corrections du contrôle indépendant de Codex sur la v1 (avis favorable sous réserve, 18 décembre). À relire par Codex, puis validation du propriétaire |
| Code visé | Version V avec la commande écrite de P1 : commit `8114dbc`, arbre `ba5324b0…`, Worker `ae7ba39b…cfbcaf` |
| Cible | SIGMA TEST seulement, base `recette-validation`, IA simulée, clé d'IA absente |
| Hors champ | PROD, clés, séance réelle (PR), voix, Google Agenda, Gmail, ProGBat |
| Critères couverts | Plan de sécurisation, critères L8 n° 1, 2, 3, 4, 6, 7, 10 et 11 ; critère 5 **pour le profil Direction seulement** (voir section 3). Les critères 8 et 9 ne relèvent que d'une séance PR |

## Changements par rapport à la v1

1. Compteur `simule` lu dans la table `conso` des exports chiffrés (l'écran Consommation ne l'affiche pas ; `GET /conso` agrège par mois).
2. Parcours avec outil : deux traces `simule` rattachées au même `POST /assistant`, pour un seul usage compté.
3. Session de mesure Direction distincte de la session de geste ; purges comptées à part.
4. Relevés comparés sur les compteurs et empreintes des tables, pas sur l'horodatage ni la durée.
5. Cinq refus nommés par route, avec geste d'interface, donnée fictive et nettoyage local.
6. Météo simulée dans la page : aucune trace météo attendue côté Worker. Rapports CSP relevés à part.
7. G-08 : mêmes bornes avec la session de mesure, interface fermée entre les deux, 72 événements comptés par créneau UTC.

## 1. Règles communes

**Deux sessions Direction, toujours distinctes**
- **S-mesure** : ouverte une fois, dans un onglet réservé aux relevés, avant le premier geste ; jamais fermée pendant le script (durée de session : 30 jours).
- **S-geste** : celle de la page sur laquelle on fait les gestes ; ouverte par G-01, fermée par G-07.
- Chaque relevé note laquelle des deux a servi. Les relevés se font toujours avec S-mesure.

**Relevés**
- **R-état** : `GET /essai/etat` avec S-mesure. Nombre de lignes et empreinte salée de chaque table, sans contenu ; n'écrit rien. **On compare les compteurs et les empreintes des tables** ; l'horodatage (`quand`) et la durée du relevé peuvent varier et ne comptent pas.
- **R-export** : `GET /essai/export` avec S-mesure, chiffré par le propriétaire. **Source unique des compteurs** de la table `conso` (ligne du jour, heure de Paris, type `simule` : `nombre`, `entree`, `sortie`) et du nombre de lignes de `demandes`. Au dépôt : horodatage UTC, nombre de lignes et SHA-256 du fichier chiffré seulement.
- **R-journal** : journal Cloudflare du Worker `sigma-test`, fenêtre bornée en UTC, exporté le soir même. Chaque requête porte son identifiant de requête.
- **R-console** : console Anthropic, espace SIGMA TEST, requêtes et unités du jour.

**Familles de tables**
- **Techniques admises** : `sessions`, `demandes`, `conso` (ligne `simule` seulement). Tables `l5_*` : en lignes seulement, à 0 tout au long (écrans L5 inactifs sur P2).
- **Métier** : toutes les autres tables. **Empreinte métier** = ensemble des empreintes R-état de ces tables ; identique pendant tout le script.

**Purges légitimes, comptées à part dans chaque bilan**
- Une connexion supprime les sessions expirées, toutes adresses (`purge-sessions`).
- Une demande à l'assistant supprime les lignes de `demandes` de plus de 60 minutes, toutes adresses (`purge-demandes`).
- Le bilan s'écrit : variation observée = ajouts attendus − purge. La purge se déduit des lignes datées dans l'export ; elle n'est pas une écriture métier.

**Événements qui doivent être absents dans toute fenêtre**
- `garde-reseau` `admis` autre que `/oauth2/v3/certs` ;
- `garde-reseau` `refuse` (aucun témoin de refus prévu) ;
- requête du serveur ou de la page vers open-meteo, Gmail, l'agenda Google, la voix ou des polices externes ;
- ligne de `conso` autre que `simule`, ou `entree`/`sortie` différent de 0 ;
- `l5-purge`, ou réponse autre que 404 sur `/essai/l5/*`.

**Rapports CSP** : tout `POST /essai/csp` est relevé dans une colonne à part. Ce n'est pas une tentative d'écriture métier ; il n'écrit rien en base. Un rapport inattendu est noté et analysé, sans invalider à lui seul le geste.

**Ordre de chaque geste** : R-état avant (S-mesure) → geste (S-geste) → R-état après (S-mesure). Une minute au moins entre deux gestes. R-export aux bornes de G-03 et aux bornes de la fenêtre du jour.

## 2. Gestes exécutables sur P2

### Tableau A — conduite

| N° | Profil et session | Prérequis et données fictives | Étapes, dans l'ordre | Résultat attendu |
|---|---|---|---|---|
| G-00 | Direction, ouvre S-mesure | Chrome dédié, profil sans extension | 1. Onglet 1 : ouvrir SIGMA TEST, se connecter. 2. R-état. 3. R-export | S-mesure ouverte ; état de référence du jour |
| G-01 | Direction, ouvre S-geste | Onglet 2, page déconnectée | 1. Onglet 2 : Réglages → Assistant Sigma. 2. Se connecter avec Google | « Connecté : … » ; bandeau « SIGMA TEST — IA SIMULÉE » ; « Tester » absent. `POST /connexion` 200 |
| G-02 | S-mesure | — | 1. R-état. 2. Attendre 1 minute. 3. R-état | Compteurs et empreintes des tables identiques (seuls `quand` et la durée peuvent différer) |
| G-03 | S-geste | Base neuve : aucune tâche | 1. R-export (S-mesure). 2. Onglet 2 : Réglages → Assistant Sigma → « Poser “Quelles sont mes tâches aujourd’hui ?” ». 3. Noter l'heure UTC et la réponse. 4. R-export (S-mesure) | « [Simulation] D'après les outils : Vous n'avez aucune tâche à faire. » `POST /assistant` 200 |
| G-04 | S-geste | — | Ouvrir une à une, 30 s chacune : Accueil, Tâches, Planning, listes partagées, Suivi, Alertes, Analytique, Comptes, Journal, Consommation, Actualités, Réglages | Pages affichées. Réponses dégradées attendues : agenda « non relié » (`GET /agenda/*` 503), mails indisponibles (`GET /mails` 403), briefing vide. Météo et actualités : contenus simulés |
| G-05 | S-geste | Libellé fictif unique « [ESSAI] témoin L8 » | Cinq tentatives, une minute d'écart (détail au tableau D) | Chaque tentative : « Action indisponible en recette… » et 403 |
| G-06 | S-geste | Accueil ouvert ; onglet 1 laissé sans activité | Ne rien toucher pendant 12 minutes chronométrées | Seules les requêtes périodiques du tableau C |
| G-07 | S-geste | — | Onglet 2 : Réglages → Assistant Sigma → « Se déconnecter » | Retour au bouton Google. `POST /deconnexion` 200. S-mesure reste valide |
| G-08 | S-mesure aux bornes | Programme arrêté | 1. R-export à 2 h 55 UTC. 2. **Fermer tous les onglets SIGMA TEST** (S-mesure reste valide côté serveur). 3. Ne rien ouvrir jusqu'à 9 h 05 UTC. 4. Rouvrir l'onglet 1 avec S-mesure, R-export | Aucun trafic utilisateur dans l'intervalle ; 72 passages « arrêté » |

### Tableau B — compteurs et écritures attendus

« 0 » : aucune ligne ajoutée, modifiée ni supprimée, empreinte identique.

| N° | `sessions` (lignes) | `demandes` (lignes, export) | `conso` `simule` (export) | `l5_*` | Empreinte métier | Autres écritures |
|---|---|---|---|---|---|---|
| G-00 | +1 (S-mesure) − `purge-sessions` | 0 | 0 | 0 | identique | 0 |
| G-01 | +1 (S-geste) − `purge-sessions` | 0 | 0 | 0 | identique | 0 |
| G-02 | 0 | 0 | 0 | 0 | identique | 0 |
| G-03 | 0 | +1 − `purge-demandes` | `nombre` +1 ; `entree` +0 ; `sortie` +0 (ligne créée seulement au premier geste du jour) | 0 | identique | 0 |
| G-04 | 0 | 0 | 0 | 0 | identique | 0 |
| G-05 | 0 | 0 | 0 | 0 | identique | 0 |
| G-06 | 0 | 0 | 0 | 0 | identique | 0 |
| G-07 | −1 (S-geste seulement ; S-mesure présente) | 0 | 0 | 0 | identique | 0 |
| G-08 | 0 | 0 | 0 | 0 | identique (empreinte complète identique) | 0 |

**Bilan de G-01 à G-07** : écritures métier **0** ; `conso` `simule` **+1** ; `demandes` **+1 − purge-demandes** ; `sessions` **0 − purge-sessions** (S-geste ouverte puis fermée) ; console Anthropic **0** requête.

### Tableau C — preuves à conserver

| N° | Traces Cloudflare attendues | Doivent être absents | Rapports CSP | Preuve à archiver |
|---|---|---|---|---|
| G-00, G-01 | `POST /connexion` 200 ; au plus 1 `garde-reseau` `/oauth2/v3/certs` `admis` par connexion (0 si les certificats sont en cache dans l'isolat) | Tout autre `garde-reseau` | Colonne à part | R-état ; heure UTC ; session ouverte notée (S-mesure ou S-geste) |
| G-02 | Deux `GET /essai/etat` 200 | Toute écriture | — | Les deux R-état |
| G-03 | `POST /assistant` 200 ; **2** `garde-reseau` `/v1/messages` `simule` **rattachées à cette même requête** (appel avec outil, puis réponse finale), pour **1** usage compté | `refuse` ; `admis` vers Anthropic ; ligne `conso` réelle | Colonne à part | R-export avant et après ; capture d'écran ; heure UTC du toucher ; identifiant de requête et les deux traces |
| G-04 | `GET` 200 pour chaque lecture ; `GET /agenda/*` 503 ; `GET /mails` 403 ; `garde-reseau` `simule` pour les actualités seulement. **Aucune trace météo côté Worker** (météo simulée dans la page) | Requête vers open-meteo, Gmail ou l'agenda Google, côté serveur comme côté page | Colonne à part | R-état ; capture réseau Chrome (HAR, sans contenu) |
| G-05 | Exactement 5 `POST` en 403 (tableau D) ; aucun `garde-reseau` | Tout 200 sur un `POST` métier | Colonne à part | R-état ; capture de chaque message |
| G-06 | Lectures périodiques seulement : `GET /mails` 403 (premier appel vers 2 s, puis toutes les 5 min, environ 3) ; `GET /agenda/evenements` 503 (toutes les 5 min, environ 2) ; actualités seulement si la vue Actualités est ouverte (toutes les 15 min) ; ProGBat : rafraîchissement possible toutes les 10 à 15 min, refus attendu | Tout `POST` hors rapports CSP ; tout `garde-reseau` autre que `simule` | Colonne à part | R-état à 0 et 12 min ; HAR des 12 minutes |
| G-07 | `POST /deconnexion` 200 | — | — | R-état après (S-mesure) |
| G-08 | 72 événements `programme-essai` `decision=arrete-l2` : **un par créneau de 5 minutes, de 3 h 00 à 8 h 55 UTC**, comptés créneau par créneau | Toute requête utilisateur dans l'intervalle ; tout `garde-reseau` ; tout autre événement du programme | — | R-export à 2 h 55 et 9 h 05 UTC ; export du journal de la fenêtre (horodatage, nombre de lignes, SHA-256) ; tableau des 72 créneaux |

### Tableau D — les cinq refus de G-05

| N° | Route | Geste d'interface | Donnée fictive | Résultat attendu | Nettoyage local |
|---|---|---|---|---|---|
| G-05a | `POST /taches` | Tâches → ajouter une tâche | Titre « [ESSAI] témoin L8 » | 403 « Action indisponible en recette » | Retirer la tâche si l'écran l'a gardée localement |
| G-05b | `POST /partage` | Listes partagées → ajouter une ligne | Ligne « [ESSAI] témoin L8 » | 403 | Retirer la ligne locale éventuelle |
| G-05c | `POST /idees` | Idées → nouvelle idée | Texte « [ESSAI] témoin L8 » | 403 | Retirer l'idée locale éventuelle |
| G-05d | `POST /preferences` | Réglages → choisir un autre avatar | Avatar quelconque | 403 | Revenir à l'avatar d'origine dans la page |
| G-05e | `POST /conso` | Consommation → enregistrer un réglage | Valeur quelconque | 403 | Recharger la page |

Le nettoyage local ne touche que le navigateur ; il ne doit produire aucune requête d'écriture.

**Hors gestes, chaque jour de recette** : R-console = 0 requête et 0 unité pour l'espace SIGMA TEST (critère 2) ; relevé de référence PROD (identifiant de version et empreintes Pages inchangés, critère 10), gardé dans le relevé privé.

## 3. Gestes bloqués ou hors périmètre sur P2

| Geste | Raison | Ce qu'il faut pour l'exécuter |
|---|---|---|
| Observation de 12 minutes des profils Conducteur, Secrétaire et Chef de chantier (critère 5 : **G-06 n'en couvre qu'un sur quatre**) | Base `recette-validation` neuve : aucune fiche de compte. Seules les adresses propriétaires se connectent (Direction). La création de compte est refusée par L2 | Un jeu fictif de comptes approuvé (PJ) et un moyen de le charger : décision et lot distincts |
| « Voir comme » | Ne vise que des comptes fictifs `@example.com` : aucun n'existe | Même condition |
| Autres réponses de l'IA simulée : marqueurs `[SIM:…]`, exclusions briefing et analytique, phrase sans outil, quota horaire (429) | Pas de saisie écrite libre ; voix bloquée par la politique du microphone | Boutons d'essai supplémentaires (lot distinct) ou appel depuis la console du navigateur, sur autorisation expresse. Déjà couverts hors ligne par le banc L4 |
| Briefing (écriture), factures et analytique par l'IA | Exclus par la simulation et refusés par L2 | Hors périmètre |
| Voix, Google Agenda, Gmail, ProGBat | Refusés par conception | Hors périmètre |
| Séance L5 et appel réel (critères 8 et 9) | Écrans L5 inactifs ; aucune clé | Point d'arrêt PR, sur accord distinct |

## 4. Preuves déjà acquises

| Geste | Date | Résultat | Reste à faire |
|---|---|---|---|
| G-03 (commande écrite) | 18 décembre 2026, réponse à 9 h 03 min 50,927 s UTC | Exports chiffrés avant (9 h 03 min 39,372 s) et après (9 h 08 min 09,916 s) : `conso` `simule` 3 → 4 ; `demandes` 3 → 4 lignes ; entrée et sortie 0 et 0. Conforme pour un usage compté | Retrouver la seconde trace `simule` de la même requête (une seule relevée sur P2 à 8 h 54 UTC). Session de mesure non distinguée : à rejouer dans les conditions de la v2 lors de la recette formelle |

Le plan nomme « coupé » l'état journalisé du programme ; le code de P2 journalise `arrete-l2`. C'est cette valeur qui fait foi pour G-08.
