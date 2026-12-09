# Correspondance des réserves R1 à R6 → solutions → tests de validation

Annexe du plan (`docs/plan-securisation-sigma-test.md`), du 9 décembre 2026 au soir.
- Elle intègre les précisions C1 à C5 du second contrôle indépendant, dans la section finale ; les lignes R1.6, R1.8, R3.3 et R3.4 sont corrigées en conséquence.
- **Rien n'est développé.**

Abréviations : **TA** = test automatique ; **C** = Chrome vierge ; **ST** = SIGMA TEST ; **PR** = séance d'appel réel ; **Prop.** = relevé du propriétaire. Pour toute ligne, la tolérance est de 0.

## R1 — Garde réseau exhaustive

| Exigence | Solution retenue | Test | Critère d'acceptation |
|---|---|---|---|
| R1.1 Tous les points d'entrée | `garde-essai.js` importé en premier ; garde posée pour les routes, `scheduled`, `waitUntil` et le constructeur de `Coffre` | TA : une sortie depuis chaque point d'entrée | 4 sur 4 interceptées ; 0 sortie non journalisée |
| R1.2 Copie de `fetch` gardée | Garde fermée par défaut, puis propriété figée | TA : module témoin qui capture `fetch` à l'import ; TA : tentative de réaffectation | Refus ; réaffectation sans effet |
| R1.3 Autres mécanismes | `cloudflare:sockets`, `caches` interdits ; `Upgrade` et `WebSocket` refusés ; liaisons limitées à `COFFRE` et `ASSETS` | TA statique sur le fichier et la configuration construits ; TA dynamique | 0 import interdit ; 0 liaison hors `COFFRE` et `ASSETS` ; WebSocket refusé |
| R1.4 Forme de l'adresse | Analyse par `URL`, hôte exact | TA négatifs : `hôte@autre`, majuscules, point final, IDN, IP, port, `http:`, `Request`, `URL`, `//` | 100 % refusés, motif journalisé |
| R1.5 Redirections | `redirect: "manual"` ; 3xx refusée | TA : hôte autorisé simulé qui redirige | Refus ; 0 requête vers la cible |
| R1.6 Méthode, chemin, paramètres, corps | Liste blanche réduite à Google `certs` (adresse exacte) ; météo et actualités simulées en essai (C1) | TA : chaque écart | Refusé |
| R1.7 Usages futurs | Le lanceur remplace `fetch` en test ; contrôle statique des adresses | TA témoin vers `hote-inconnu.invalid` | Échec attendu ; toute adresse nouvelle fait échouer le contrôle |
| R1.8 Navigateur | CSP complète (C1), `Permissions-Policy`, `Referrer-Policy`, copie nettoyée, pas de `sw.js` ; rapports CSP comptés | C : capture réseau, rapports CSP ; TA sur les en-têtes servis | Hôtes joints dans la liste ; 0 violation en usage normal ; micro jamais demandé |
| R1.9 Preuve durable | Sorties admises : une ligne de journal Cloudflare par sortie, sans écriture en base. Refus et événements de séance : écritures techniques dans `reglages` (`essai:*`) | TA : lignes de journal et refus comptés, égaux aux sorties et aux refus du faux réseau ; ouverture de l'accueil sans écriture | Égalité exacte ; `essai:*` +0 en usage normal |

## R2 — Mode TEST « fail closed »

| Exigence | Solution retenue | Test | Critère d'acceptation |
|---|---|---|---|
| R2.1 Configuration invalide | Contrôle en première instruction de `fetch` et `scheduled` ; 503 partout | TA, matrice des 10 cas du plan (R2) | Chaque cas : 503 ou aucun effet ; 0 ouverture de base ; 0 sortie |
| R2.2 Base de la production liée | Aucun `script_name` ; Worker `sigma-test` | TA statique sur la configuration construite | 0 liaison vers `assistant-dashboard-travail` |
| R2.3 Aucune bascule | Séance mal configurée refusée ; simulation inchangée | TA, matrice | Refus explicite ; 0 client réel construit |
| R2.4 Secrets de la production | Présence = refus | TA : chaque secret présent | 503 |
| R2.5 Production intacte | `wrangler.jsonc` sans variable d'essai | TA : comparaison avec `main` | Octets identiques |

## R3 — Appels réels

| Exigence | Solution retenue | Test | Critère d'acceptation |
|---|---|---|---|
| R3.1 Usage unique | Jeton aléatoire, empreinte seule en base, état « utilisé » | TA : rejeu immédiat et simultané | 1 succès, puis 100 % refusés |
| R3.2 Propriétaire | Compte, profil Direction, actif, à l'émission et à l'envoi | TA : autre Direction, conducteur, propriétaire désactivé entre-temps | Refus |
| R3.3 Session et séance | Empreinte de session et **identifiant de séance aléatoire** liés (C3) | TA : autre session ; ancien jeton dans une nouvelle séance | Refus |
| R3.4 Empreinte de la requête | **Corps exact conservé** (morceaux masqués), relu par le serveur octet pour octet, empreinte recalculée à l'envoi (C3) | TA : demande modifiée d'un octet après confirmation | Refus |
| R3.5 Transaction unique | `transactionSync` : jeton, plafond, journal | TA : échec forcé au milieu | Rien de changé |
| R3.6 Persistance | Compteur dans `reglages` | TA : nouvelle instance de l'objet de base | Compteur conservé |
| R3.7 Simultanéité | Réservation dans la transaction | TA : 10 demandes, plafond 1 puis 3. ST : 5 demandes sans clé, plafond 1 | Exactement 1, puis 3 ; ST : 0 demande dans la console |
| R3.8 Échéance | Revérifiée par la garde juste avant l'envoi | TA, horloge figée puis avancée | Refus ; 0 sortie ; crédit rendu |
| R3.9 Nouvelles tentatives | Un seul envoi par la garde ; la bibliothèque ne voit jamais d'erreur ; toute requête non autorisée est refusée | TA : faux réseau 529 puis délai | 1 seule sortie ; jamais une sortie non comptée |
| R3.10 Tout envoi compté | Compteur de la garde | TA : compteur = sorties du faux réseau | Égalité |
| R3.11 Doute = consommé | Crédit rendu seulement avant envoi | TA : délai, coupure, 5xx, réponse illisible | Crédit conservé à 100 % |
| R3.12 Double protection | Configuration **et** confirmation | TA : chacune seule | Refus |

## R4 — Séparation de TEST et PROD

| Exigence | Solution retenue | Test | Critère d'acceptation |
|---|---|---|---|
| R4.1 Workers | Deux configurations ; envoi d'essai avec `--config wrangler.test.jsonc` | TA statique ; Prop. : identifiant de production avant et après | Noms différents ; identifiant inchangé |
| R4.2 Bases | Aucun espace de noms partagé | TA statique ; Prop. : liste des espaces | 0 partage |
| R4.3 Secrets | Espace de travail Anthropic dédié ; pas de clé hors séance | Prop. : noms des secrets des deux Workers | Clé d'IA absente de `sigma-test` hors PR |
| R4.4 Programmes | Programme d'essai arrêté par défaut | TA ; ST : un matin | 72 passages, 0 écriture, 0 sortie |
| R4.5 Configurations | `wrangler.jsonc` identique à `main` | TA | Octets identiques |
| R4.6 Fichiers publiés | Copie d'essai par `essai/preparer.mjs` seulement | TA ; Prop. : empreintes Pages | Égales à `main`, avant et après |
| R4.7 Constructions Cloudflare | Production construite depuis `main` seulement | Prop. : capture des réglages | Version active inchangée |

## R5 — Données synthétiques

| Exigence | Solution retenue | Test | Critère d'acceptation |
|---|---|---|---|
| R5.1 Jeux approuvés seulement | `JEUX_APPROUVES` (empreintes dans le code), relecture PJ | TA : jeu modifié d'un octet | Refus |
| R5.2 Base conforme au jeu | Empreinte des tables recalculée avant chaque appel réel | TA : une écriture après chargement | Appel réel refusé |
| R5.3 Toutes les routes d'écriture | Inventaire versionné ; test qui lit le routeur | TA : route sans règle | Le test échoue ; 100 % des routes couvertes |
| R5.4 « [ESSAI] » ne suffit pas | Contrôles de contenu (adresses, téléphones, IBAN, SIRET, adresses postales, longueur, Unicode) | TA : cas piégés marqués « [ESSAI] » | 100 % refusés |
| R5.5 Imports | Jeu ancien, restauration, PDF et photos refusés hors empreinte approuvée | TA : import non approuvé | Refus ; 0 ligne écrite |
| R5.6 Données de la page | `etat`, `historique`, `ville` ignorés | TA : état local « piège » | Absents de la requête sortante |
| R5.7 Traitements automatiques | Dérivés du jeu seulement | TA : chaque valeur écrite tracée jusqu'au jeu | 0 valeur hors jeu |

## R6 — « Voir comme » intégré, et critères de L8

| Exigence | Solution retenue | Test | Critère d'acceptation |
|---|---|---|---|
| R6.1 Propriétaire seulement | Contrôle du compte propriétaire | TA : autre Direction, conducteur | Refus |
| R6.2 Essai seulement | Route absente hors `estEssai` | TA en configuration de production | 404 |
| R6.3 Lecture seule | Liste blanche de lectures pures (pas de `GET /briefing`, pas de calcul d'alertes) | TA : toutes les routes de l'inventaire R5.3 | 100 % refusées ; `total_changes()` inchangé |
| R6.4 Droits inchangés | Droits de la cible calculés sans session | TA : comptes avant et après | Identiques |
| R6.5 Aucun appel à l'IA | Assistant et briefing exclus | TA | Refus ; 0 sortie |
| R6.6 Cibles fictives | `@example.com`, hors Direction | TA : cible réelle | Refus |
| R6.7 Pas de substitution | Tests directs conservés | TA : même série en direct et en « voir comme » | Résultats égaux ; 0 test direct retiré |
| R6.8 Trace | Ligne de journal Cloudflare par requête, archivée | TA ; export en L8 | 1 ligne par requête |
| R6.9 Critères L8 | Onze critères mesurables (plan, protocole) | Relevés de chaque soirée | Les 11 critères conformes, tolérance 0 |

## Compléments C1 à C5 (second contrôle indépendant)

### C1 — Garde réseau

| Exigence | Solution retenue | Test | Critère d'acceptation |
|---|---|---|---|
| R1.10 Valeurs autorisées | Météo simulée : plus aucune valeur envoyée à open-meteo. Google `certs` : adresse exacte, sans paramètre ni corps. En-têtes sortants en liste fermée | TA : toute requête vers open-meteo ; variante de chemin ou de paramètre de `certs` ; en-tête ajouté | 100 % refusés, motif journalisé ; 0 sortie |
| R1.11 Météo de la page | Copie servie : météo simulée ; open-meteo absent de `connect-src` | C : capture réseau | 0 requête vers open-meteo |
| R1.12 CSP complète | En-têtes du plan (C1) posés par le Worker sur chaque page | TA sur les en-têtes servis | Chaque directive présente avec sa valeur exacte ; scripts sans `'unsafe-inline'` |
| R1.13 CSP vecteur par vecteur | Idem | C : page témoin visant un collecteur local par `img`, `form`, `base`, `object`, `embed`, `prefetch`, `preconnect`, `dns-prefetch`, `sendBeacon`, `fetch`, `EventSource`, `WebSocket`, `Worker`, police, `video` | 0 requête reçue ; 1 rapport par vecteur bloqué |
| R1.14 Limites connues | Navigation de premier niveau et WebRTC : revue du code, aucun script tiers | C : rejeu complet | 0 navigation externe ; inscrit aux risques résiduels, jamais déclaré bloqué |
| R1.15 Copie nettoyée | Polices Google, `preconnect`, `prefetch`, `dns-prefetch`, radio retirés ; pas de `sw.js` | TA statique sur la copie servie | 0 occurrence |
| R1.16 Worker construit | `wrangler deploy --dry-run` avec `wrangler.test.jsonc`, puis Miniflare avec `outboundService` qui refuse toute sortie | TA : toute la suite R1 à R6 sur le fichier construit ; deux constructions comparées | 100 % verts ; 0 sortie au niveau du moteur ; empreintes identiques |

### C2 — Identification de SIGMA TEST

| Exigence | Solution retenue | Test | Critère d'acceptation |
|---|---|---|---|
| R2.6 Point d'entrée propre | `main` de `wrangler.test.jsonc` différent de la production ; garde importée en premier dans le fichier construit | TA statique | Points d'entrée différents ; garde en tête du fichier construit |
| R2.7 Marqueur de construction | `define` `__SIGMA_TEST__` dans `wrangler.test.jsonc` seulement | TA : marqueur présent dans le fichier construit d'essai ; absent de `wrangler.jsonc` et du code de `main` | Conforme |
| R2.8 Matrice `MODE_TEST` | Protections liées au marqueur ; `MODE_TEST` n'ouvre que le service | TA sur le fichier construit : absent, `""`, `"0"`, `"false"`, `"true"`, `"1 "`, `" 1"`, `"01"`, chiffre pleine chasse | 9 sur 9 : 503 sur toutes les routes et `OPTIONS`, programme sans effet, garde fermée, 0 ouverture de base ; jamais une réponse de production |
| R2.9 Hôte | Hôte exact de SIGMA TEST exigé | TA : autre hôte | 503 |
| R2.10 Ressources statiques | `run_worker_first: true`, liaison `ASSETS`, `html_handling` et `not_found_handling` à `none` | TA : chaque fichier servi, en `GET` et `HEAD`, chemins encodés (`%2e`, `//`) | 100 % portent les en-têtes ; configuration invalide : 503 pour 100 % ; `sw.js` : 404 |
| R2.11 Clé hors séance | Arrêt du service | TA : clé sans séance ; séance échue avec clé | 503 partout ; message vers la procédure |
| R2.12 Récupération | Retrait du secret, vérification de l'état | ST : retrait puis reprise | Service rétabli ; empreinte métier inchangée |
| R2.13 Prévisualisations et construction | Aucune version de prévisualisation de la production ; configuration de la construction de `sigma-test` | Prop. en L0 : capture des réglages | Conforme |

### C3 — Requête réelle et compteur

| Exigence | Solution retenue | Test | Critère d'acceptation |
|---|---|---|---|
| R3.13 Corps conservé | Morceaux de 512 Ko et manifeste (longueur, SHA-256, état) | TA : corps vu par la garde comparé au corps recomposé, y compris au-delà de 2 Mo | Égalité octet pour octet |
| R3.14 Corps protégé | Clés `essai:attente:*` masquées dans l'export et l'état ; aucune route ne les lit | TA : export et état pendant une attente ; lecture par tout autre compte | Aucun corps ni jeton visible ; 403 |
| R3.15 Empreinte revérifiée | Recalcul dans la transaction d'envoi | TA : un octet modifié après la confirmation | Refus ; 0 sortie ; crédit rendu une fois |
| R3.16 Suppression | Après l'envoi, à l'échéance, en fin de séance ; nombre plafonné | TA : envoi, échec, refus, échéance, clôture | 0 demande en attente ; 0 morceau restant ; 1 ligne de journal par suppression |
| R3.17 Identifiant de séance | 16 octets aléatoires créés par le serveur | TA : deux séances avec le même `IA_REELLE_JUSQU` | Identifiants distincts ; ancien jeton refusé ; compteurs séparés |
| R3.18 Restauration | Refusée pendant une séance ; anciens jetons invalides | TA : restauration simulée pendant une séance, puis nouvelle séance | Refus ; anciens jetons refusés |
| R3.19 Restitution unique | Automate `reservee` → `envoyee` ou `rendue` | TA : 10 restitutions simultanées | Exactement +1 ; les suivantes sans effet |
| R3.20 Restitution limitée à la séance | Liée à l'identifiant de séance de la réservation | TA : restitution après changement de séance | Compteur de la nouvelle séance inchangé |
| R3.21 Jamais après l'envoi | `envoyee` jamais rendue | TA : restitution demandée après le passage dans la garde | Refusée |

### C4 — Empreintes des données synthétiques

| Exigence | Solution retenue | Test | Critère d'acceptation |
|---|---|---|---|
| R5.8 Classement des colonnes | Liste versionnée « couverte » ou « exclue » (plan, C4) | TA : colonne non classée | Le test échoue ; 100 % classées |
| R5.9 Colonne couverte modifiée | Empreinte métier | TA par mutation, chaque colonne couverte | 100 % : empreinte différente, appel réel refusé |
| R5.10 Colonne exclue modifiée | Traceur | TA : chaque colonne et clé exclue remplie d'une chaîne unique, tous les chemins vers l'IA exécutés | 0 traceur exclu dans les corps ; traceurs couverts bien détectés |
| R5.11 Lecture des seules colonnes couvertes | Relevé SQL pendant la construction du corps | TA statique (pas de `SELECT *`) et dynamique | 0 colonne exclue lue |
| R5.12 `agenda_google` | Vide en essai | TA et état | 0 ligne |

### C5 — Protocole L8

| Exigence | Solution retenue | Test | Critère d'acceptation |
|---|---|---|---|
| R6.10 Écritures techniques | Liste fermée (plan, C5) ; sorties admises comptées dans les journaux, pas en base | TA (Miniflare, `total_changes()` par table) ; ST | Écritures = liste et nombres attendus ; toute autre écriture : 0 |
| R6.11 Ouverture de l'accueil | Connexion avant la mesure | ST : 12 minutes × 4 profils | Empreinte métier identique ; `sessions`, `conso`, `demandes`, `essai:*` : +0 |
| R6.12 Sources de preuve | Garde, Miniflare, journaux Cloudflare, console Anthropic (nombres et unités seulement), état de la base, capture Chrome | Table « prouve / ne prouve pas » du plan | Aucune preuve d'empreinte attribuée à la console |
| R6.13 Exhaustivité et archivage | Suivi en direct capturé, export le soir même, rapprochement avec le manifeste du banc et la capture Chrome | ST, chaque soirée | 0 trou ; horodatage, nombre de lignes et SHA-256 au dépôt ; fichier chez le propriétaire, hors du dépôt |

## Points de vigilance de l'accord P0

| Exigence | Solution retenue | Test | Critère d'acceptation |
|---|---|---|---|
| V1 Prévisualisations de la production | Aucune version de prévisualisation ni construction de branche autre que `main` pour `assistant-dashboard-travail` | Prop. en L0 : relevé des réglages, sans modification | Conforme, ou écart signalé avant P1 (toute correction de la production demande un accord distinct) |
| V2 Retour vers une ancienne version TEST | Toute version de SIGMA TEST antérieure à la garde n'est admise qu'avec la clé d'IA absente ; contrôle inscrit à la procédure de retour arrière ; clé révoquée en L0 | Contrôle avant tout retour arrière : noms des secrets relevés | Aucune clé d'IA présente lors d'un retour vers une version sans garde |
| V3 Plafond sur plusieurs séances | Plafond cumulé en plus du plafond par séance : nombre d'appels par jour et par mois dans `reglages` (`essai:plafond:*`), indépendant de l'identifiant de séance ; une seule séance ouverte à la fois ; plafond de dépense de l'espace dédié | TA : séances successives qui cherchent à dépasser le plafond cumulé ; deux séances simultanées | Refus au-delà du plafond cumulé ; seconde séance refusée |
| V4 Demandes expirées après un arrêt | Une demande expirée n'est jamais envoyable (échéance vérifiée à l'envoi) ; purge en tête de la première requête valide après la reprise, avant toute autre action | TA : arrêt (503) avec des demandes en attente, puis reprise après l'échéance | 0 demande en attente après la première requête ; 0 envoi |
| V5 Journaux | Critère L8-11 ; conservation et échantillonnage relevés en L0 (échantillonnage à 100 % exigé) | Prop. en L0 ; ST chaque soirée | Échantillonnage 100 % ; archive du soir avant la fin de la conservation ; 0 trou |
