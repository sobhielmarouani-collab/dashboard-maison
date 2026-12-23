# Script de recette L8 — version 5 (P2, puis P3)

| Élément | Valeur |
|---|---|
| Version du script | **v5, 23 décembre 2026, rédigée par Claude** ; remplace la v4 (`script-p2-v4.md`) ; versions antérieures conservées pour mémoire. **Seul changement : la borne initiale de G-08** |
| Statut | **Proposé, non validé.** À relire par Codex, puis validation du propriétaire |
| Phase 1 — code | P2 : version V avec la commande écrite de P1, commit `8114dbc`, arbre `ba5324b0…`, Worker `ae7ba39b…cfbcaf` |
| Phase 2 — code | P3 : commit `ddd2e86`, arbre `d6948c3a…`, Worker `326b5de4d5ca3fdb45f155901f9aa9d31c537bdcb51f1c31f39f852b496e4f74` (contrôle indépendant favorable, registre `23936c5`) |
| Cible | SIGMA TEST seulement, base `recette-validation`, IA simulée, clé d'IA absente |
| Hors champ | PROD, clés, séance réelle (PR), voix, Google Agenda, Gmail, ProGBat |
| Préalables à la phase 2 | Clôture de G-08 ; **accord distinct** du propriétaire pour déployer P3, saisir les deux valeurs d'activation et inscrire les trois comptes |

## Changement par rapport à la v4

- **G-08** : la borne initiale passe de 2 h 55 UTC à **la veille au soir, après la dernière activité utilisateur** (référence : 22 h à Paris, 21 h UTC). Motif : bornes nocturnes manquées le 22 et le 23 décembre (PC en veille, tâche déclenchée au réveil). La fenêtre s'allonge mais contient toujours les 72 passages de 3 h 00 à 8 h 55 UTC de la matinée suivante. Exigences inchangées : même profil Mesure aux deux bornes, aucun trafic utilisateur entre les bornes, états identiques, 72 événements comptés créneau par créneau.

## Changements de la v4 par rapport à la v3

1. G-03 : **validé sur P2** le 22 décembre (section 4) ; il n'est plus à rejouer en phase 1.
2. G-08 : verdict **ouvert** jusqu'à la vérification du rejeu (deux relevés encadrant la même matinée et 72 passages Cloudflare).
3. Actualités : contenu fictif produit par le Worker lui-même, **sans passage par la garde réseau** ; aucune trace `simule` n'est attendue. La preuve change en conséquence (G-04, G-06).
4. G-06 : nombre d'appels `/mails` « 2 ou 3 » selon que le premier appel (vers 2 s) précède ou non le début de la capture ; les appels Agenda doivent figurer dans la capture, ou leur absence est expliquée.
5. Phase 2 ajoutée : déploiement et activation de P3 (P3-A à P3-C), connexions réelles des trois comptes Google de test, 12 minutes d'observation par profil (P3-D à P3-F), rejeu de G-02 et G-05 (P3-G, P3-H).
6. Archivage : chaque capture porte le nom de son geste ; une capture ne remplace jamais un fichier déjà consigné.

## 1. Règles communes

**Profils de navigateur et sessions**
- La session SIGMA est rangée par le navigateur pour toute l'adresse : deux onglets d'un même profil partagent la même session. Chaque session vit donc dans **son propre profil Chrome dédié**, sans extension.
- **Mesure** (S-mesure, Direction) : ouverte une fois, sert à tous les relevés, jamais fermée pendant le script.
- **Geste** (S-geste, Direction) : gestes de la phase 1 ; ouverte par G-01, fermée par G-07.
- **Phase 2** : trois profils supplémentaires, **Conducteur**, **Secrétaire** et **Chef**, un par compte Google de test. Aucun ne contient d'autre compte Google.
- Chaque relevé note le profil et la session utilisés. Les relevés se font toujours depuis Mesure.

**Relevés**
- **R-état** : `GET /essai/etat` depuis Mesure ; nombre de lignes et empreinte salée de chaque table, sans contenu ; n'écrit rien. On compare les **compteurs et empreintes des tables** ; l'horodatage et la durée du relevé ne comptent pas.
- **R-export** : `GET /essai/export` depuis Mesure, chiffré par le propriétaire. Source des compteurs `conso` (`simule` : `nombre`, `entree`, `sortie`), du nombre de lignes de `sessions`, `demandes` et `comptes`. Au dépôt : horodatage UTC, nombre de lignes, SHA-256 du fichier chiffré seulement.
- **R-journal** : journal Cloudflare de `sigma-test`, fenêtre bornée en UTC ; chaque requête avec son identifiant d'invocation.
- **R-console** : console Anthropic, espace SIGMA TEST, requêtes et unités du jour.
- **R-HAR** : capture réseau Chrome, sans contenu, nommée `SIGMA-<geste>-<date>.har` ; empreinte notée aussitôt ; jamais réutilisée pour un autre geste.

**Familles de tables**
- **Techniques admises** : `sessions`, `demandes`, `conso` (ligne `simule`). Tables `l5_*` : lignes seulement, à 0.
- **Métier** : toutes les autres. **Empreinte métier** = ensemble des empreintes R-état de ces tables ; identique pendant tout le script, **sauf la table `comptes` lors de l'inscription P3-C** (+3 lignes exactement, une seule fois).

**Purges légitimes, déduites**
- Une connexion supprime les sessions arrivées à échéance (borne incluse), toutes adresses ; une demande à l'assistant supprime les lignes de `demandes` de 60 minutes ou plus (borne incluse), toutes adresses.
- Les exports masquent ces lignes : sur une fenêtre isolée, purge = écriture attendue − variation observée. Une purge négative, ou une purge sans geste qui la déclenche, est un écart.

**Événements qui doivent être absents dans toute fenêtre**
- `garde-reseau` `admis` autre que `/oauth2/v3/certs` ; `garde-reseau` `refuse` ;
- requête vers open-meteo, Gmail, l'agenda Google, la voix ou des polices externes (les requêtes de Google Sign-In de la page de connexion sont admises) ;
- ligne `conso` autre que `simule`, ou `entree`/`sortie` non nuls ;
- `l5-purge`, ou réponse autre que 404 sur `/essai/l5/*`.

**Garde réseau : ce qui est tracé**
- `simule` n'apparaît que pour `/v1/messages` (IA simulée) et pour la météo appelée par le serveur (briefing, programme).
- La météo de la page est simulée dans la page ; les **actualités sont produites par le Worker sans aucune requête sortante** : ni l'une ni l'autre ne produit de trace `garde-reseau`.

**Rapports CSP** : tout `POST /essai/csp` est relevé dans une colonne à part ; il n'écrit rien et n'est pas une tentative d'écriture métier.

## 2. Phase 1 — P2 (`8114dbc`)

État : G-01, G-02, G-04 à G-07 conformes le 21 décembre ; G-03 validé le 22 décembre ; **G-00 à rattacher ; G-08 à vérifier sur le rejeu du 23 décembre.**

### Tableau A — conduite

| N° | Profil | Prérequis | Étapes | Résultat attendu |
|---|---|---|---|---|
| G-00 | Mesure, ouvre S-mesure | Profil Mesure dédié | 1. Se connecter. 2. Consigner l'heure UTC et le `POST /connexion` 200. 3. R-état. 4. R-export | S-mesure ouverte. **Variation non mesurée** (aucun état antérieur lisible). Le premier R-état sert de référence |
| G-01 | Geste, ouvre S-geste | Profil Geste, déconnecté | 1. Réglages → Assistant Sigma. 2. Connexion Google. 3. R-état (Mesure) | « Connecté : … » ; bandeau « SIGMA TEST — IA SIMULÉE » ; « Tester » absent. `POST /connexion` 200 |
| G-02 | Mesure | — | R-état, 1 minute, R-état | Compteurs et empreintes identiques |
| G-03 | Geste | — | **Validé** (section 4) | — |
| G-04 | Geste | — | Ouvrir 30 s chacune : Accueil, Tâches, Planning, listes partagées, Suivi, Alertes, Analytique, Comptes, Journal, Consommation, Actualités, Réglages | Pages affichées. Réponses dégradées : `GET /agenda/*` 503, `GET /mails` 403, briefing vide. **Actualités : `GET /actualites` 200, contenu fictif affiché, aucune trace `garde-reseau`, aucune requête externe dans le HAR.** Alertes peut être masquée pour la Direction : à observer en phase 2 avec le Conducteur |
| G-05 | Geste | Libellé fictif « [ESSAI] témoin L8 » | Cinq tentatives (tableau D) | « Action indisponible en recette… » et 403, cinq fois |
| G-06 | Geste | Accueil ouvert ; Mesure inactif | 12 minutes sans geste | Lectures périodiques seulement (tableau C) |
| G-07 | Geste | — | 1. Se déconnecter. 2. R-état depuis Mesure | `POST /deconnexion` 200 ; Mesure lit toujours `/essai/etat` (200) |
| G-08 | Mesure aux bornes | Programme arrêté ; aucune autre activité prévue sur SIGMA TEST jusqu'au lendemain 9 h 05 UTC | 1. **Veille au soir, après la dernière activité utilisateur (référence 21 h UTC, 22 h à Paris)** : R-état et R-export depuis Mesure ; noter l'heure UTC. 2. Fermer tous les profils (S-mesure reste valide). 3. Aucun accès, depuis aucun appareil, jusqu'à 9 h 05 UTC le lendemain. 4. Rouvrir **le même profil Mesure**, R-état et R-export | Bornes identiques ; 72 passages « arrêté » entre 3 h 00 et 8 h 55 UTC ; aucun autre événement du programme dans la fenêtre |

### Tableau B — écritures attendues (phase 1)

| N° | `sessions` | `demandes` | `conso` `simule` | `l5_*` | Empreinte métier |
|---|---|---|---|---|---|
| G-00 | non mesurée | non mesurée | non mesurée | non mesurée | référence |
| G-01 | +1 − purge déduite | 0 | 0 | 0 | identique |
| G-02 | 0 | 0 | 0 | 0 | identique |
| G-04 à G-06 | 0 | 0 | 0 | 0 | identique |
| G-07 | −1 (S-geste) | 0 | 0 | 0 | identique |
| G-08 | 0 | 0 | 0 | 0 | identique (empreinte complète identique) |

### Tableau C — preuves (phase 1)

| N° | Traces attendues | Doivent être absents | Preuve |
|---|---|---|---|
| G-00, G-01 | `POST /connexion` 200 ; au plus 1 `garde-reseau` `/oauth2/v3/certs` `admis` | Tout autre `garde-reseau` | R-état ; heure UTC ; profil |
| G-02 | Deux `GET /essai/etat` 200 | Toute écriture | Les deux R-état |
| G-04 | `GET` 200 par lecture ; `GET /agenda/*` 503 ; `GET /mails` 403 ; `GET /actualites` 200 **sans trace `garde-reseau`** | Requête vers open-meteo, Gmail ou l'agenda Google | R-état ; `SIGMA-G04-<date>.har` |
| G-05 | Exactement 5 `POST` en 403 | Tout 200 sur un `POST` métier | R-état ; captures |
| G-06 | `GET /mails` 403 : 2 ou 3 (premier appel vers 2 s, puis toutes les 5 min) ; `GET /agenda/evenements` 503 toutes les 5 min (environ 2), à retrouver dans la capture ou expliquer ; actualités seulement si la vue est ouverte (toutes les 15 min), sans trace `garde-reseau` | Tout `POST` hors CSP ; tout `garde-reseau` | R-état à 0 et 12 min ; `SIGMA-G06-<date>.har` |
| G-07 | `POST /deconnexion` 200 ; `GET /essai/etat` 200 depuis Mesure | Fermeture de S-mesure | R-état après |
| G-08 | 72 événements `programme-essai` `decision=arrete-l2`, un par créneau de 5 min de 3 h 00 à 8 h 55 UTC, **dans la matinée comprise entre les deux bornes** ; aucun autre passage du programme hors de ces créneaux | Toute requête utilisateur entre la borne du soir et celle de 9 h 05 UTC (journal Cloudflare de toute la fenêtre) ; tout `garde-reseau` | R-état et R-export aux deux bornes ; export du journal (horodatage, lignes, SHA-256) ; tableau des 72 créneaux |

### Tableau D — les cinq refus de G-05

| N° | Route | Geste d'interface | Donnée fictive | Attendu | Nettoyage local |
|---|---|---|---|---|---|
| G-05a | `POST /taches` | Tâches → ajouter | « [ESSAI] témoin L8 » | 403 | Retirer la copie locale |
| G-05b | `POST /partage` | Listes partagées → ajouter une ligne | « [ESSAI] témoin L8 » | 403 | Retirer la copie locale |
| G-05c | `POST /idees` | Idées → nouvelle idée | « [ESSAI] témoin L8 » | 403 | Retirer la copie locale |
| G-05d | `POST /preferences` | Réglages → autre avatar | Avatar quelconque | 403 | Revenir à l'avatar d'origine |
| G-05e | `POST /conso` | Consommation → enregistrer un réglage | Valeur quelconque | 403 | Recharger la page |

## 3. Phase 2 — P3 (`ddd2e86`), après clôture de G-08 et accord distinct

**Prérequis**
- G-08 clôturé ; accord écrit du propriétaire nommant le commit `ddd2e86`, le Worker `326b5de4…4f74`, la cible `sigma-test`, la saisie des deux valeurs et l'inscription.
- Trois comptes Google de test créés par le propriétaire, sans donnée réelle, un par rôle. Leurs adresses ne figurent ni dans le dépôt, ni dans une capture, ni dans la conversation.
- Liste `P3_COMPTES` (objet JSON `conducteur`, `secretaire`, `chef`, adresses en minuscules) et son empreinte `P3_COMPTES_SHA256` calculées hors ligne (règle de calcul dans `docs/p3-comptes-recette.md` de la branche P3).

### Tableau E — conduite (phase 2)

| N° | Profil | Étapes | Résultat attendu |
|---|---|---|---|
| P3-A | — (Cloudflare) | 1. R-état et R-export depuis Mesure. 2. Saisir `P3_COMPTES` en type **Secret** et `P3_COMPTES_SHA256` sur `sigma-test`. 3. Déployer `ddd2e86` ; vérifier l'empreinte `326b5de4…4f74` avant envoi. 4. Noter l'heure UTC du passage à 100 % du trafic | Version P3 à 100 % ; aucune autre valeur changée ; PROD inchangée |
| P3-B | Mesure | R-état ; recharger la page ; vérifier bandeau, « Tester » absent, commande écrite présente | Compteurs et empreintes identiques à P3-A ; S-mesure toujours valide |
| P3-C | Mesure | Dans l'onglet SIGMA TEST du profil Mesure, console du navigateur : `fetch('/essai/p3/comptes',{method:'POST',headers:{Authorization:'Bearer '+JSON.parse(localStorage.getItem('dashboard-maison-session')).jeton}}).then(r=>r.json().then(j=>console.log(r.status,j)))`. Puis une seconde fois. Puis R-état et R-export | 1er appel : **201** `{"inscrits":3,"ajoutes":3}` ; 2e appel : **200** `{"inscrits":3,"ajoutes":0}`. Ne jamais copier le jeton ni le montrer en capture |
| P3-D | Conducteur | 1. Profil Conducteur : Réglages → Assistant Sigma → connexion Google avec le compte Conducteur. 2. R-état (Mesure). 3. Ouvrir l'Accueil, puis Alertes. 4. 12 minutes sans geste sur l'Accueil. 5. R-état (Mesure). 6. Se déconnecter. 7. R-état (Mesure) | Profil affiché « Conducteur », nom « [ESSAI] Conducteur ». Pages et menus conformes aux droits du Conducteur (aucun chantier attribué) ; Alertes observée |
| P3-E | Secrétaire | Mêmes étapes que P3-D avec le compte Secrétaire (sans l'étape Alertes si elle est masquée) | Profil « Secrétaire » ; menus conformes à ses droits |
| P3-F | Chef | Mêmes étapes avec le compte Chef de chantier | Profil « Chef de chantier » ; menus conformes à ses droits |
| P3-G | Mesure | Rejeu de G-02 | Compteurs et empreintes identiques |
| P3-H | Geste | Rejeu de G-05 (connexion Geste, cinq refus, déconnexion) | Cinq 403 ; aucune écriture |

### Tableau F — écritures attendues (phase 2)

| N° | `comptes` | `sessions` | `demandes` | `conso` `simule` | `l5_*` | Autres tables métier |
|---|---|---|---|---|---|---|
| P3-A, P3-B | 0 | 0 | 0 | 0 | 0 | identiques |
| P3-C (1er appel) | **+3** (une ligne par rôle, nom `[ESSAI] …`, actif, droits standards) | 0 | 0 | 0 | 0 | identiques |
| P3-C (2e appel) | 0 | 0 | 0 | 0 | 0 | identiques |
| P3-D à P3-F, connexion | 0 | +1 − purge déduite | 0 | 0 | 0 | identiques |
| P3-D à P3-F, 12 minutes | 0 | 0 | 0 | 0 | 0 | identiques |
| P3-D à P3-F, déconnexion | 0 | −1 | 0 | 0 | 0 | identiques |
| P3-G | 0 | 0 | 0 | 0 | 0 | identiques |
| P3-H | 0 | +1 puis −1 | 0 | 0 | 0 | identiques |

**Bilan de phase 2** : `comptes` +3 exactement, une seule fois ; toutes les autres tables métier identiques ; `sessions` au bilan 0 − purges ; `conso` et `demandes` inchangés ; console Anthropic 0 requête.

### Tableau G — preuves (phase 2)

| N° | Traces attendues | Doivent être absents | Preuve |
|---|---|---|---|
| P3-A | Passage à 100 % de la version P3 dans Cloudflare ; liste des valeurs du Worker : deux nouvelles seulement | Toute autre modification de valeur ; toute action sur PROD | Heure UTC ; empreinte du Worker envoyé ; R-export avant |
| P3-C | `POST /essai/p3/comptes` 201 puis 200 ; événements `inscription-comptes-p3` `{"statut":201,"ajoutes":3}` puis `{"statut":200,"ajoutes":0}`, sans adresse ni jeton | Tout autre statut ; toute adresse dans le journal | R-export après ; capture de la console **sans le jeton** |
| P3-D à P3-F | `POST /connexion` 200 ; lectures périodiques propres au profil ; 403 ou 503 dégradés admis ; `POST /deconnexion` 200 | Tout `POST` hors connexion, déconnexion et CSP ; tout `garde-reseau` autre que les certificats Google | R-état aux quatre moments ; `SIGMA-P3D-<date>.har`, `SIGMA-P3E-…`, `SIGMA-P3F-…` (12 minutes chacun) ; capture du menu de chaque profil |
| P3-G, P3-H | Comme G-02 et G-05 | Comme G-02 et G-05 | R-état ; captures |

## 4. Preuves acquises

| Geste | Date | Résultat |
|---|---|---|
| G-01, G-02, G-04 à G-07 | 21 décembre 2026 | Conformes (registre, entrée du 21 décembre). Pour G-04, la non-trace Actualités est désormais l'attendu |
| **G-03** | **22 décembre 2026** | **Validé sur P2, base `recette-validation`.** Une seule commande depuis Geste ; `POST /assistant` à 10 h 47 min 42,719 s UTC, HTTP 200 ; la même invocation regroupe les deux traces `garde-reseau` `/v1/messages` `simule` (42,681 s et 42,719 s) ; exports Mesure à 10 h 47 min 02,642 s et 10 h 48 min 02,925 s UTC : `conso` `simule` 5 → 6 (+1), entrée et sortie 0 ; `demandes` 1 → 1 (+1 − 1 purge déduite) |
| G-08 | 22 et 23 décembre 2026 | **Non validé** : bornes de 2 h 55 UTC manquées les deux jours ; 72 passages du 22 confirmés dans Cloudflare (preuve d'appoint). **Verdict ouvert** jusqu'au rejeu v5 : borne du 23 décembre au soir, borne du 24 décembre à 9 h 05 UTC, 72 passages du 24 décembre au matin |
| G-00 | 21 décembre 2026 | Sauvegarde chiffrée retrouvée, empreinte vérifiée ; rattachement de l'état et du `POST /connexion` à compléter |

## 5. Gestes bloqués ou hors périmètre

| Geste | Raison | Condition |
|---|---|---|
| « Voir comme » | Ne vise que des comptes fictifs `@example.com` ; les comptes P3 sont de vraies adresses de test | Hors L8 ; à décider si besoin |
| Autres réponses de l'IA simulée (marqueurs, quota, exclusions) | Pas de saisie écrite libre ; voix bloquée | Couvertes par le banc L4 ; boutons d'essai ou console sur autorisation expresse |
| Voix, Google Agenda, Gmail, ProGBat | Refusés par conception | Hors périmètre |
| Séance L5 et appel réel (critères 8 et 9) | Écrans L5 inactifs ; aucune clé | Point d'arrêt PR |
| Retrait des trois comptes P3 après la recette | Aucune route de retrait | Décision distincte |

Le plan nomme « coupé » l'état journalisé du programme ; le code journalise `arrete-l2`, qui fait foi pour G-08.
