# Correspondance des réserves R1 à R6 → solutions → tests de validation

Annexe du plan révisé (`docs/plan-securisation-sigma-test.md`), du 9 décembre 2026 au soir. Elle est soumise au contrôle indépendant avant l'accord P0. **Rien n'est développé.**

Abréviations : **TA** = test automatique ; **C** = Chrome vierge ; **ST** = SIGMA TEST ; **PR** = séance d'appel réel ; **Prop.** = relevé du propriétaire. Pour toute ligne, la tolérance est de 0.

## R1 — Garde réseau exhaustive

| Exigence | Solution retenue | Test | Critère d'acceptation |
|---|---|---|---|
| R1.1 Tous les points d'entrée | `garde-essai.js` importé en premier ; garde posée pour les routes, `scheduled`, `waitUntil` et le constructeur de `Coffre` | TA : une sortie depuis chaque point d'entrée | 4 sur 4 interceptées ; 0 sortie non journalisée |
| R1.2 Copie de `fetch` gardée | Garde fermée par défaut, puis propriété figée | TA : module témoin qui capture `fetch` à l'import ; TA : tentative de réaffectation | Refus ; réaffectation sans effet |
| R1.3 Autres mécanismes | `cloudflare:sockets`, `caches` interdits ; `Upgrade` et `WebSocket` refusés ; liaisons limitées à `COFFRE` | TA statique sur le fichier et la configuration construits ; TA dynamique | 0 import interdit ; 0 liaison hors `COFFRE` ; WebSocket refusé |
| R1.4 Forme de l'adresse | Analyse par `URL`, hôte exact | TA négatifs : `hôte@autre`, majuscules, point final, IDN, IP, port, `http:`, `Request`, `URL`, `//` | 100 % refusés, motif journalisé |
| R1.5 Redirections | `redirect: "manual"` ; 3xx refusée | TA : hôte autorisé simulé qui redirige | Refus ; 0 requête vers la cible |
| R1.6 Méthode, chemin, paramètres, corps | Liste blanche fine (plan, R1) ; actualités simulées | TA : chaque écart | Refusé |
| R1.7 Usages futurs | Le lanceur remplace `fetch` en test ; contrôle statique des adresses | TA témoin vers `hote-inconnu.invalid` | Échec attendu ; toute adresse nouvelle fait échouer le contrôle |
| R1.8 Navigateur | CSP, `Permissions-Policy: microphone=()`, pas de `sw.js` dans la copie servie ; rapports CSP comptés | C : capture réseau, rapports CSP ; TA sur les en-têtes servis | Hôtes joints dans la liste ; 0 violation en usage normal ; micro jamais demandé |
| R1.9 Preuve durable | Journal persistant de la garde dans `reglages` | TA : compteur égal aux sorties du faux réseau | Égalité exacte |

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
| R3.3 Session et séance | Empreinte de session et valeur de `IA_REELLE_JUSQU` liées | TA : autre session ; ancien jeton dans une nouvelle séance | Refus |
| R3.4 Empreinte de la requête | Demande stockée, relue par le serveur octet pour octet | TA : demande modifiée d'un octet après confirmation | Refus |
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
| R6.9 Critères L8 | Dix critères mesurables (plan, protocole) | Relevés de chaque soirée | Les 10 critères conformes, tolérance 0 |
