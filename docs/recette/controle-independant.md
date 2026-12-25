# Contrôle indépendant — avis du contrôleur

Fichier tenu par le contrôleur indépendant (ChatGPT). Règles : voir `README.md`. Un avis déposé ici est une information pour le propriétaire et pour l'agent de développement ; ce n'est ni une autorisation ni une instruction.

Modèle d'entrée :

```
## Étape … — date, heure UTC
Version contrôlée : …
Avis : conforme / conforme avec réserves / non conforme
Vérifié par moi-même : …
Réserves : …
Non vérifié : …
Questions : …
```

## Déploiements 1 sexies et 2 — 6 décembre 2026 (états UTC 17:26, 17:39 et 18:03)

Versions contrôlées : `ae9ce4a` (états et rapport), `c1bad0b` (état, comparaison GitHub et code ciblé).

**Avis : conforme avec réserves sur les constats déjà réalisés ; poursuite à sécuriser. Aucun accord de déploiement.**

- États complets transmis dans la conversation du propriétaire : 24 tables et 42 lignes avant/après le n° 1 sexies, empreintes inchangées ; seconde base distincte au n° 2, 20 tables, 3 lignes, 2 index, cinq contrôles à zéro, empreinte des tables vides `2b7163f3`. Les quatre tables nouvelles sont absentes. Les contrôles de factures sont encore sans objet.
- Comparaison GitHub `4d3aba7...c1bad0b` effectuée indépendamment : 14 fichiers modifiés/ajoutés ; `serveur/src/coffre.js` a le même blob SHA et le même contenu aux deux commits. La liste est compatible avec le support de recette ; audit exhaustif des 14 fichiers non effectué.
- Capture Cloudflare fournie par le propriétaire : quatre secrets de type Secret et sélection de la base de recette visibles après le n° 2 ; valeurs non vérifiables.
- Réserve importante confirmée dans `serveur/src/essai-recette.js` : `nomBase` revient à principal si la valeur est invalide. Recommandation : refuser explicitement toute valeur de test non vide et non reconnue avant accès au coffre ; tester aussi les chemins d'écriture. Avant chargement, confirmer la base effective et vérifier que le chargeur général de données fictives est lui aussi limité à recette-a4 pendant cette phase. Ne pas modifier le code ni déployer sans accord du propriétaire. La simple lecture après écriture ne constitue pas une prévention.
- Origine de la consommation : hypothèse de question IA compatible avec le rapport Qualité, non prouvée par les empreintes seules. Ne pas attribuer une action précise au propriétaire sans confirmation.
- Clarifier la limite horaire : le journal indique retour avant 02:00 UTC, soit 03:00 Paris en décembre ; prévoir une marge et un retour sécurisé en cas de retard.
- Non vérifié directement : exécution des tests locaux, état Cloudflare en temps réel, conservation de principal pendant toute la migration, restauration effective. Le retour A6 et la restauration restent nécessaires.



## Chargement fictif avant migration — 6 décembre 2026, 18:36 UTC

Version déclarée : c1bad0b, outils 6. Avis favorable sur les constats de l'état, avec réserves.

État complet transmis par le propriétaire dans ChatGPT, non publié ici. Comparaison avec 18:03 : même base recette-a4, structure 16f3797b, 20 tables, 2 index, empreinte vide 2b7163f3. Total 19 lignes, conforme au scénario avec briefing : partage 5, tâches 2, journal 1, comptes 1, factures 1, fragments 2, historique facture 1, sessions 1, demandes 1, conso 2, briefing 1, réglages 1. Empreintes sessions et demandes inchangées. Cinq contrôles à zéro, aucun doublon signalé. Numérotation historique facture 1, journal 1, tâches 2. Repère administratif null attendu.

Référence avant migration exploitable pour comparaison ultérieure. Les valeurs métier, droits effectifs du conducteur, contenu du fichier et protections du chargeur ne sont pas prouvés par ces seules empreintes. Maintenir la réserve précédente sur le repli silencieux de sélection de base et confirmer les protections avant poursuite. Demander au développeur de vérifier la conservation des colonnes existantes, des fragments et des droits lors du n° 3. Aucun accord de déploiement donné par cet avis ; autorisation distincte du propriétaire nécessaire. Production et exécution des tests non vérifiées en direct lors de ce contrôle.

## Migration n° 3 — 6 décembre 2026, 18:52 UTC

Version déclarée 50725eb, outils 6. **Avis favorable sur la migration observée, avec réserves résiduelles.** Comparaison indépendante des deux états complets transmis par le propriétaire (18:36 et 18:52), non publiés ici : même base recette-a4, 19 lignes conservées, 20 → 24 tables, 2 → 6 index, structure 16f3797b → a22e3d62. Les 18 tables anciennes non modifiées gardent leurs empreintes intégrales ; seules an_factures et taches changent d'empreinte globale, avec respectivement suivi et genre ajoutés, toutes les empreintes affichées des anciennes colonnes identiques. Quatre nouvelles tables vides, empreinte vide 2b7163f3 inchangée. Cinq contrôles à zéro, repère administratif zéro, numérotations inchangées, aucun doublon signalé. Sessions, demandes, consommation, briefing et réglages inchangés. Les fragments de facture et leur historique sont conservés selon les empreintes.

Comparaison GitHub ae9ce4a...50725eb : [{"fichier":"serveur/wrangler.test.jsonc","ajouts":2,"suppressions":0}].

Limites : empreintes de colonnes tronquées dans les états ; pas de lecture directe des valeurs métier ni de test fonctionnel de téléchargement ou de droits ; état Cloudflare et production non vérifiés en direct lors de ce contrôle. P11 reste ouvert selon décision du propriétaire. Idempotence et retour à principal restent à prouver. Avis documentaire uniquement, aucune autorisation de déploiement suivant.

## Avis complémentaire — 6 décembre 2026, après migration n° 3 (état 18:52 UTC)

Le défaut de droits analytiques des anciens comptes conducteurs signalé par le développeur est à considérer comme bloquant pour la production. Recommandation au propriétaire : option 1, aucun chantier analytique par défaut tant que la Direction n'a pas explicitement attribué le périmètre ; accès global uniquement sur permission explicite. Tester côté serveur listes, détails, montants, PDF, accès directs et comptes migrés avant production. Ce constat de défaut repose à ce stade sur le rapport du développeur, non sur une nouvelle inspection indépendante du code.

Avis favorable au principe d'une autorisation groupée des n° 4 et 5, uniquement après constats visuels conformes et état de référence inchangé ; n° 5 conditionné à une comparaison stricte après n° 4 et absence d'anomalie. Arrêt en cas d'écart. N° 6 soumis à autorisation distincte. Versions annoncées 8f37c7e et 8feeaa0 non encore vérifiées indépendamment. Cet avis ne vaut aucune autorisation du propriétaire.

## Contrôles visuels et référence avant n° 4 — 6 décembre 2026, 19:22 UTC

**Avis favorable à la poursuite selon autorisation conditionnelle du propriétaire.** Captures examinées : bandeau rouge sur tâches, analytique et comptes ; deux tâches fictives non cochées, priorité urgente et haute, seconde échéance dépassée ; facture ESSAI-001 à valider, 1000 HT, deux lignes 600 et 400 affectées aux deux chantiers fictifs, contrôle somme vert ; historique unique Importée ; conducteur fictif actif avec mention orange tous les chantiers, à confirmer. TTC non affiché, PDF non testé, droits effectifs non testés. Mention orange conforme au scénario mais défaut de sécurité décision 50/tâche 1.11 bloquant production. Les états complets 18:52 et 19:22 transmis par le propriétaire présentent les mêmes 24 tables, 19 lignes, 6 index, mêmes empreintes intégrales de tables et empreintes affichées de colonnes, même base et structure, mêmes contrôles et numérotations. Seule date de lecture différente. Référence 19:22 UTC retenue pour n° 4 et 5. Pas de vérification directe Cloudflare ni production dans ce contrôle. N° 5 conditionné à état strictement identique après n° 4 ; n° 6 autorisation distincte. Aucune donnée complète ni capture publiée.

## Redéploiement n° 4 — 6 décembre 2026, 19:31 UTC

**Avis conforme.** Comparaison des états complets 19:22 et 19:31 transmis par le propriétaire : seule date différente, même base recette-a4, structure, 24 tables, 19 lignes, 6 index, toutes empreintes intégrales de tables et empreintes affichées de colonnes identiques, contrôles et numérotations inchangés. Comparaison GitHub 50725eb...8f37c7e : aucun fichier différent. Avis favorable au n° 5 selon autorisation conditionnelle existante. Cloudflare et production non vérifiés directement ; réserves P11, droits analytiques et TTC maintenues. Aucun déploiement effectué par le contrôleur.

## Redéploiement n° 5 — 6 décembre 2026, 19:35 UTC

**Avis conforme sur A6, idempotence observée.** États 19:22, 19:31 et 19:35 identiques hors date : même base recette-a4, structure, 24 tables, 19 lignes, 6 index, empreintes intégrales de tables et empreintes affichées de colonnes, contrôles et numérotations. Comparaisons GitHub : 8f37c7e...8feeaa0: [] ; ae9ce4a...b19ce34: comparaison indisponible (404). Avis favorable au retour n° 6 sous autorisation distincte du propriétaire et vérification de la version de retour, sans suppression de recette-a4. Vérifier principal de SIGMA TEST, comparer à 17:39, seule nouvelle session attendue, 43 lignes. Cloudflare et production non vérifiés directement ; réserves P11, droits analytiques, TTC et restauration maintenues. Aucun déploiement effectué par le contrôleur.

## Retour n° 6 — 6 décembre 2026, 20:01 UTC

Retour à principal confirmé par identifiant et structure attendus, 24 tables, 43 lignes, 6 index, 2 sessions, 9 pièces, 10 historiques, 2 tâches, 5 listes, contrôles à zéro. Capture Cloudflare : quatre secrets chiffrés, BASE_ESSAI absente, MODE_TEST=1, origine test. Comparaison GitHub ae9ce4a...b19ce34 : []. Avis favorable sur retour et comptages, validation intégrale en attente de comparaison des empreintes avec état complet 17:39 non disponible au contrôleur. Conservation physique recette-a4 et production non vérifiées directement. Réserves P11, droits analytiques, TTC et restauration maintenues. Aucun déploiement effectué.

## Avis de clôture A2–A6 — 6 décembre 2026

Capture Cloudflare directement examinée après n° 6 : quatre secrets de type Secret, BASE_ESSAI absente, MODE_TEST=1 et origine test. Valeurs non vérifiées. Le bilan communiqué par Claude indique 23 tables identiques au retour et seule session supplémentaire ; la référence complète de 17:39 n'a pas été comparée directement par ChatGPT. Avis favorable avec réserves sur la recette de migration, pas sur la mise en production. A5 reste non validé. Corriger 1.11 et P11 avant nouvelle recette sur seconde base, protéger main avant production, rejouer A5, traiter P7 et tester restauration B. Les écarts de procédure signalés par Claude doivent rester consignés. Recommandation : ne pas confondre empreinte HMAC de table vide avec empreinte de la clé secrète. Aucun changement de code ni déploiement.

## Tâche 1.11 — revue partielle indépendante de 5d64322, 7 décembre

Comparaison GitHub ae9ce4a...5d64322 : six fichiers modifiés/ajoutés. Lecture directe de comptes.js : porteeAnalytique refuse les comptes conducteurs sans décision booléenne enregistrée, compteDe retire an_avis sans périmètre, validerCompte ignore anciens champs de périmètre et conserve le choix antérieur si aucune décision nouvelle. Attention : une page ancienne utilisant déjà le nouveau format explicite pourrait nécessiter un contrôle de concurrence ; vérifier ce scénario. droitsDe attribue toujours an_saisie et communication par défaut aux secrétaires, et chantiersPermis ne limite pas leur périmètre. Recommandation soumise au propriétaire : conserver droits historiques, aucun nouveau droit automatique, permissions explicites et périmètre adapté, alerte Direction dédupliquée pour décisions manquantes. Vérifier aussi que les accès historiques des conducteurs ne sont pas retirés par extension du périmètre analytique aux fonctions existantes. Revue partielle uniquement : routes, tests et interface non exécutés ni audités intégralement ; Qualité et Maintenance doivent revoir la version finale. P11 avant nouvelle recette, aucune autorisation de déploiement. Aucun code modifié.


## Contrôle indépendant — déploiement n° 7 — 2026-12-08

**Avis favorable sur la conservation des données et la configuration observée.** Référence 19:29:11 UTC, relevé après déploiement 19:44:43 UTC. Outils 6 → 8, base principal, identifiant 79e543bc…, structure a22e3d62… inchangés. 24 tables, 51 lignes, 6 index avant et après ; 24 empreintes de tables identiques, numérotation identique, contrôles et repère à zéro, sessions comprises. Sauvegarde créée à 19:33:06 UTC et vérifiée par l'utilisateur : 20 tables contrôlées ligne à ligne, quatre exclusions partielles prévues, empreintes de création et vérification concordantes. Captures Cloudflare : déploiement TEST réf. TEST-B à 19:37:43 UTC, quatre secrets de type Secret, MODE_TEST=1, BASE_ESSAI absent, origine TEST et liaison COFFRE TEST conformes ; dernier déploiement production réf. PROD-1 inchangé. Version bb3d53b et tests réussis selon rapport Claude. Limites : pas d'accès direct Cloudflare, pas de test réel de restauration ni de test négatif en service de P11 ; réserve historique partage maintenue. Aucun écart nouveau. Clôture du n°7 favorable, n°8 soumis à autorisation distincte et contrôles préalables. Aucun déploiement autorisé par ce rapport.

## Contrôle indépendant — coupure des Preview URLs de la production — 2026-12-10

**Avis favorable.** Coupure à 10 h 52 min 46 s (heure de Paris) sur `assistant-dashboard-travail`. Constats sur les captures Cloudflare prises avant et après :
- Production URL maintenue activée ; Preview URLs désactivées ;
- version active réf. PROD-1 inchangée, à 100 % du trafic ; 15 versions affichées avant et après ; aucun nouveau déploiement visible ;
- adresse principale : réponse JSON « Introuvable » avant et après ; adresse de prévisualisation témoin : « There is nothing here yet » avant et après ;
- constructions des branches secondaires désactivées ; branche de production `main`.

Aucun impact visible sur la disponibilité du serveur principal.

Réserves :
- le témoin était déjà inaccessible avant la coupure, donc la preuve repose sur le réglage Cloudflare ;
- aucun test fonctionnel complet ni contrôle d'intégrité de la base de production n'a été fait.

## Contrôle indépendant — coupure des Preview URLs de SIGMA TEST — 2026-12-10

**Avis favorable sur l'intervention réalisée, dans le périmètre des contrôles effectués.** Coupure à 14 h 59 min 32 s (heure de Paris) sur `sigma-test`. Constats sur les captures Cloudflare :
- Production URL activée et accessible ; Preview URLs désactivées ;
- version active réf. TEST-D inchangée, à 100 % du trafic ; 15 versions affichées, aucune nouvelle version visible ; taux d'erreur affiché : 0 % ;
- constructions des branches secondaires désactivées ; branche de déploiement `sigma-test` ; déclencheur programmé toujours configuré, non modifié ;
- avertissement de Cloudflare concernant le fichier de configuration, à examiner plus tard, sans appliquer de correction automatique.

Rappel pour la production (même jour, 10 h 52 min 46 s) : adresse principale activée et accessible, Preview URLs désactivées, version réf. PROD-1 inchangée à 100 %, 15 versions, aucune nouvelle version.

Réserve : les adresses témoins étaient déjà inaccessibles avant la coupure. La désactivation est confirmée par les captures des réglages, mais aucune différence d'accessibilité entre avant et après ne peut être démontrée.

## Contrôle indépendant — profil Chrome réservé à SIGMA TEST (L0, étape 4) — 2026-12-10

**Conforme pour les paramètres visibles.** Contrôle sur captures d'écran :
- profil « SIGMA TEST » avec un thème distinct, sans connexion à Chrome ;
- extensions : les deux extensions Google ont été supprimées, la liste est vide, le mode développeur est désactivé ;
- micro, caméra et position bloqués, sans exception ;
- Google Traduction désactivé ; correcteur orthographique de base conservé, correcteur amélioré désactivé ;
- suggestions de recherche, amélioration de la navigation, statistiques d'utilisation et rapports d'erreur désactivés ;
- proposition d'enregistrement des mots de passe et connexion automatique désactivées.

Réserve : le contrôle ne garantit pas une isolation complète des communications réseau du navigateur. Les protections côté serveur et les en-têtes de la page (lots L1 et L1b) restent nécessaires.

## Contrôle indépendant — espace de travail Anthropic SIGMA TEST (L0, étape 5) — 2026-12-10

**Validé** sur captures d'écran et confirmations du propriétaire.
- Avant : un seul espace « Default », avec 2 clés ; plafond de l'organisation : 500 $ par mois.
- Après :
  - espace « SIGMA TEST » créé (orange) ; plafond propre de 5 $ par mois ; consommation de 0,00 $ ;
  - 0 clé ; aucun membre ajouté ni invité ;
  - conservation propre à l'espace non proposée (30 jours par défaut) ; États-Unis ; routage mondial ; limites de débit inchangées ;
  - « Default » toujours présent avec ses 2 clés.
- Écart : le plafond de l'organisation a été mis à 5 $ par erreur, puis remis à 500 $.

## Contrôle indépendant — conservation des journaux de SIGMA TEST — 2026-12-10

**Exports constatés en direct**, sur captures : 4 exports (limite de 2 000 événements par téléchargement), en JSON et en CSV. Les 8 fichiers sont présents chez le propriétaire, avec leurs extensions et leurs tailles.
- Comptes affichés par Cloudflare : 906, 1 477, 1 155 et 1 153 événements, soit 4 691 au total (4 586 succès, 105 erreurs).
- Réserves :
  - écart de 141 événements avec le relevé initial de 4 832 ;
  - nombre réel d'événements par fichier et empreintes encore à établir localement ;
  - aucun journal brut ne doit être publié.

## Contrôle indépendant — procédure de désactivation de la clé d'IA de SIGMA TEST — 2026-12-10

**Favorable, avec réserves suspensives.** Six conditions avant toute désactivation :
1. conserver les journaux Cloudflare encore disponibles ;
2. vérifier les éventuels refus d'IA en production pendant le changement temporaire du plafond ;
3. reconfirmer l'identité et l'état des deux clés ;
4. vérifier que la clé désactivée pourra être réactivée ;
5. vérifier l'état des programmes automatiques des deux Workers ;
6. présenter une demande d'autorisation strictement limitée à la désactivation (Disable).

Réserve R5 (retour arrière) : distinguer la désactivation de la bonne clé dont dépendrait la production, et la désactivation par erreur de la clé de la production ; contrôler après toute réactivation. Corrigé dans la procédure le 10 décembre.

## Contrôle statique indépendant — analyse-journaux-v3.ps1 — 2026-12-11

- Empreinte contrôlée : `919BC543D1CD8DBB43462BABDC5877DA3820729B9A1E1414D29145FA49534D5C` ; blob Git `a3ce59952f1cce8785f92c4ef0165622fcda0a97`.
- **Verdict : refusée en l'état, y compris en mode synthétique.**
- Améliorations confirmées : exclusion déclarative, journées UTC, compteurs associés par fichier, contrôle final de confidentialité.
- R1 à R4 non levées intégralement.
- Demandes :
  - libellés canoniques seuls ;
  - listes fermées (statuts, classes, noms de champs), fichiers encadrés, exceptions neutralisées, filtre final en protection complémentaire ;
  - `FileMode.CreateNew` ;
  - exclusion effective du partiel, périodes UTC par fichier, comptages bruts et dédoublonnés, compteurs encadrés, limites des motifs, analytique dans le tableau ;
  - séparation stricte de PROD et de TEST ;
  - mode synthétique sécurisé et tests de régression ;
  - corrections de traçabilité.
- Suite : version 4 soumise (`analyse-journaux-v4.ps1`, `correspondance-v4.md`).

## Second contrôle statique indépendant — analyse-journaux-v3.ps1 corrigée — 2026-12-11

- Empreinte contrôlée : `47DB5EBABA8585EFA9F1D12E58D4EB4D180F2CEE112446931F50E6C9CA46B2FB` ; blob Git `749ac25a05835eb326eaf92db59f025a076508e2`.
- R1, R2, R3 confirmées pour le fonctionnement normal prévu.
- **Verdict : défavorable à l'exécution en l'état.**
- Défauts bloquants :
  1. ligne 424, comptages attendus du test synthétique erronés ;
  2. lignes 202–207, Worker validé après dédoublonnage, Worker absent non bloqué ;
  3. lignes 381 et 449–455, suppression récursive possible d'un dossier non créé par le programme.
- R4 à finaliser (exclusion obligatoire, jours et compteurs imposés, dates et comptages, sens de CONFORME, analytique et motifs multiples, chemins non locaux et alias, tests).
- Suite : version 5 soumise (`analyse-journaux-v5.ps1`, `correspondance-v5.md`).

## Contrôle statique indépendant — analyse-journaux-v4.ps1 — 2026-12-11

- Empreinte recalculée : `97E4CE0FDAA75057B53169243F94BF1280F3F3220DACA402CA1C43967E0D0627` (identique à l'empreinte annoncée) ; blob Git `8f6af9504bab8e0ab23afdb3f0e707dc3fe707a4`.
- **Verdict : défavorable à toute exécution en l'état.**
- Défauts bloquants non corrigés : ligne 450 (comptages attendus) ; lignes 211–216 (Worker après dédoublonnage, Worker absent) ; lignes 402–407 et 482–488 (suppression d'un dossier non possédé).
- Points restants : exclusion obligatoire du partiel ; dates absentes ou invalides ; jours PROD 6 et 10 décembre ; compteurs 432 et 711 ; exclusion des fichiers non conformes des conclusions ; chemins réseau, liens et jonctions ; motifs et incidents API distincts.
- Confirmés : R1, R2, R3, périodes TEST obligatoires, colonne analytique.
- Suite : version 5 soumise (`correspondance-v5.md`).

## Contrôle statique indépendant — analyse-journaux-v5.ps1 (première rédaction) — 2026-12-11

- Empreinte recalculée : `F1870DC95708BF6AB92E766AD44182849D6E7BFC850179EF65D6F23A33131AF2`, identique à l'empreinte annoncée ; blob Git `51a7391b4a4c7c78b9e0a4e91efedbe33f305099`.
- B1, B2, B3 corrigés ; R1, R2, R3 levées statiquement ; R4 largement traitée.
- **Verdict : favorable au seul test synthétique, sous réserve de concordance de l'empreinte (confirmée).**
- Analyse réelle en attente :
  - fichiers non conformes encore présents dans le tableau comparatif ;
  - identité de l'export partiel à confirmer ;
  - limites du dédoublonnage.
- Révision ultérieure `ABC9E773…` (blob `8820d98c…`) : non contrôlée.

## Rotation de la clé d'IA de SIGMA TEST (A → D) — 2026-12-11

- Bilan établi par le propriétaire à 19 h 21, à partir de Cloudflare et de la console Anthropic (actualisée à 18 h 58).
- Clé A désactivée, non supprimée ; clé B (production) active et inchangée ; clés C et D actives pour SIGMA TEST.
- Deux tests réussis avec la clé D (15 h 25 et 17 h 43, le second après désactivation de A) : 22 864 jetons au total.
- Production : PROD-1 inchangée à 100 %, aucune intervention.
- **Verdict : rotation A → D validée intégralement.**
- Réserves de suivi : deux clés actives pour SIGMA TEST ; clé présente avant les lots L1 et L3 ; identification de A par jours disjoints non achevée ; surveillance de 24 à 48 heures ; aucune suppression définitive de A sans autorisation distincte.
- **11 décembre, 19 h 23 : bilan validé par le propriétaire.** Consignes : A désactivée sans suppression ; B, C, D inchangées ; surveillance de 24 à 48 h sans appel réel ; affectation de C à documenter (`bilan-l0.md`).
- **11 décembre, 19 h 25 : clé C contrôlée en lecture seule** : `SIGMA-TEST-C`, espace SIGMA TEST, jamais déployée, zéro jeton ; redondante et inutilisée. Aucune clé modifiée.

## Maintien de la coupure des Preview URLs — 2026-12-11, 20 h 11

- Production et SIGMA TEST : Production URL activée, Preview URLs désactivées, version active à 100 %, 15 versions affichées.
- Production : PROD-1 inchangée depuis le 1er décembre ; adresse principale identique au relevé du 10 décembre.
- SIGMA TEST : version TEST-E (remplacement autorisé du secret par la clé D, 11 décembre 14 h 46), aucun déploiement ultérieur.
- **Verdict : favorable.** Contrôle en lecture seule ; aucune modification.

## Plafonds Anthropic — 2026-12-11, 20 h 32

- Organisation 500 $ par mois ; SIGMA TEST 5 $ par mois ; production (espace Default) soumise au plafond global de 500 $.
- L'erreur du 10 décembre (plafond global à 5 $) est corrigée.
- **Verdict : favorable, séparation des plafonds conforme.** Lecture seule, aucune modification.

## Tâches programmées des Workers — 2026-12-11, 20 h 34

- Production et SIGMA TEST : déclencheur présent, toutes les 5 minutes, de 03 h 00 à 08 h 59 UTC ; prochain passage le 12 décembre à 04 h 00 (heure de Paris).
- Relevé en lecture seule, aucune modification.
- Réserve : SIGMA TEST garde son déclencheur alors que la clé D est active ; un appel réel automatique est possible le 12 décembre au matin.

## 11 décembre 2026, 22 h 55 · Conception des quatre postes et dossiers techniques

- **Verdict** : avis favorable à la conception, sous réserves importantes. Aucun accord de développement ni de déploiement.
- Dix écarts à traiter (E1 à E10) et cinq réserves complémentaires (R11 à R15).
- Constats du contrôleur sur la branche `sigma-test` :
  - droits analytiques du Conducteur et droits complets de la Direction (`comptes.js`) ;
  - envoi des factures à Anthropic (`analytique.js`) ;
  - validation automatique possible.
  Ces trois constats ont été vérifiés en lecture seule. La lecture de `main` montre que l'envoi à Anthropic et la validation automatique existent aussi en production.
- Suite : corrections documentaires dans `levee-reserves-conception-v2.md`, puis soumission du dossier révisé à un nouveau contrôle indépendant.

## 11 décembre 2026, 23 h 03 · Corpus V1, 10 PDF hybrides Factur-X

- **Verdict** : intégrité et montants conformes ; **conformité complète Factur-X refusée**.
- Résultats :
  - 10/10 empreintes SHA-256 concordantes ;
  - 10/10 XML conformes au schéma XSD BASIC 1.09 ;
  - 30/30 montants HT, TVA et TTC exacts ;
  - les PDF, les XML et les résultats attendus (CSV, JSON) concordent ;
  - le doublon volontaire des fichiers 02 et 10 est confirmé.
- Défauts bloquants :
  - **FX-R1**, règle BR-S-02 non respectée : ajouter un identifiant fiscal fictif conforme du fournisseur dans le XML ;
  - **FX-R2**, règle PDF/A-3 6.8-2 non respectée : ajouter la clé `/UF` au dictionnaire du fichier XML embarqué.
- Suite : la V1 est conservée intégralement, sans modification. Une V2 est à préparer : empreintes recalculées, manifestes CSV et JSON mis à jour, doublon volontaire maintenu. Elle passera un nouveau contrôle indépendant, avec validation complète PDF/A-3 et Schematron Factur-X.

## 11 décembre 2026, 23 h 05 · Second contrôle du dossier de conception (V2)

- **Verdict** : avis favorable à la poursuite de la conception, sous réserves. Aucun accord de développement ni de déploiement.
- Six corrections complémentaires :
  - C1 : arborescence 07F et isolement des documents chiffrés ;
  - C2 : validation analytique à la Secrétaire, circuits distincts, retrait des anciennes exceptions financières du Conducteur ;
  - C3 : vrais droits de dépôt du Chef, `drive.file` ne suffisant pas ;
  - C4 : OCRmyPDF 17.13, pikepdf et veraPDF ;
  - C5 : corpus Factur-X V2 dans les critères, V1 intacte ;
  - C6 : durées de conservation par catégorie, courante et archivage.
- Orientations du propriétaire : analytique à la Secrétaire ; comptable et paiement à la Direction ; pas de synchronisation Google Agenda au lot A ; aucun accès financier pour le terrain, même par exception ; prorata soumis à l'expert-comptable ; sauvegarde chiffrée et restauration avant le lot A.
- Le contrôleur confirme que `main` contient l'envoi des factures à Anthropic et la validation automatique par défaut. Aucun import de facture réelle dans l'analytique de production avant la levée de R11.
- Suite : V3 documentaire (`levee-reserves-conception-v3.md`) soumise à un nouveau contrôle.

## 11 décembre 2026, 23 h 08 · Corpus V2 déclaré prêt, en attente de contrôle

- Déclaration du propriétaire : FX-R1 (identifiant fiscal fictif du fournisseur) et FX-R2 (clé `/UF`) sont corrigés sur les 10 PDF hybrides.
- Vérifications faites par le propriétaire :
  - 10/10 XML conformes au XSD BASIC ;
  - montants inchangés ;
  - manifestes CSV et JSON actualisés ;
  - 40 empreintes SHA-256 vérifiées ;
  - doublon 02 et 10 conservé ;
  - les 30 autres documents sont identiques à la V1 ;
  - l'archive V1 est préservée.
- Empreinte SHA-256 de l'archive V2 : `3608EB3F6F943382CE49F6A21C6AE1AA20F0ABFB1E98DE09B185B343C5FF2C3D`.
- **Statut** : en attente du contrôle indépendant complet (PDF/A-3 et Schematron Factur-X). Aucun essai autorisé avant ce contrôle.

## 11 décembre 2026, 23 h 11 · Troisième contrôle du dossier de conception (V3)

- **Verdict** : favorable à la poursuite de la conception, sous réserves. Aucun accord de développement ni de déploiement.
- Le propriétaire valide l'option B pour le dépôt du Chef, sous conditions : deux sous-dossiers « Dépôts du chef » (05 et 06), dépôt avec son propre compte, classement par le Conducteur, aucune modification après classement, vérification avec des comptes fictifs après autorisation.
- Corrections demandées pour la V4 :
  - Drive : modèle à 14 dossiers dont 07F et 11F, blocage des documents chiffrés, confidentialité des noms, recherches et liens, droits des appels d'offres harmonisés ;
  - circuits de validation et exception de la Secrétaire ;
  - rôles de pikepdf et de veraPDF ;
  - corpus V2 en attente de contrôle ;
  - conservation des sauvegardes, exports et Drive.
- Suite : V4 (`levee-reserves-conception-v4.md`) soumise à un quatrième contrôle.

## 11 décembre 2026, 23 h 16 · Quatrième contrôle du dossier de conception (V4)

- **Verdict** : favorable à la poursuite de la conception, sous quatre réserves résiduelles :
  - V4-R1 : confidentialité financière, avec refus par défaut ;
  - V4-R2 : option B améliorée, avec un espace individuel par Chef ;
  - V4-R3 : harmonisation sur le modèle à 14 dossiers, et annulation des validations comptable et de paiement si une facture est modifiée ;
  - V4-R4 : chaîne PDF/A et versions à confirmer.
- Suite : V5 (`levee-reserves-conception-v5.md`) soumise à un cinquième contrôle. Préparation du lot A en local (`preparation-lot-a.md`), démarrage sur autorisation distincte.

## 13 décembre 2026, 20 h 30 · Contrôle indépendant de clôture de L0

- **Verdict** : favorable à la clôture de L0.
- Le rapport V6 et les relevés à 24 et 48 heures concordent avec la rotation de la clé A vers la clé D (l'étape 6, identification de l'ancienne clé, est confirmée).
- Aucune anomalie IA observée sur SIGMA TEST pendant la surveillance.
- Cloudflare : zéro erreur Worker sur TEST et PROD sur les deux périodes contrôlées ; PROD-1 à 100 % du trafic.
- Clé C (`SIGMA-TEST-C`) désactivée par le propriétaire après le relevé des 48 heures ; statut « Désactivé » vérifié ; entrée conservée dans la console.
- **Limite maintenue** : tranche du 11 décembre après 19 h (heure de Paris) non vérifiée pour B et D, la console Anthropic agrégeant les jetons par journée UTC.
- Suite : décision du propriétaire sur le démarrage de L1, à part. Aucune suppression de clé autorisée.

## 14 décembre 2026, 14 h 30 · Contrôle indépendant de L1 (commit `4c2a733`, paquet local)

- **Verdict** : favorable à la validation locale de L1, sans écart bloquant. Six écarts non bloquants, dont trois à corriger avant P1.
- **Rejeu indépendant** :
  - empreinte de l'archive conforme (`cacf3d74…`) ; 142 fichiers ; contenu égal à `625f034` plus 15 fichiers modifiés ou ajoutés, tous dans le périmètre de L1 ;
  - Worker d'essai reconstruit à l'identique (`74a97c7e…`) ;
  - `npm run test:l1` : 18 cas sur 18 ; `npm test` : 21 suites sur 21 ;
  - `serveur/wrangler.jsonc` identique à `main` et à `sigma-test` ;
  - Miniflare `5.20261123.0-beta` est bien la version verrouillée par Wrangler `4.167.0` (une seule ligne ajoutée au fichier de verrouillage).
- **Écarts** :
  1. *À corriger avant P1.* La garde ne couvre pas `Object.getPrototypeOf(globalThis).fetch`, qui atteint encore le réseau (constaté sous Miniflare). Le fichier construit n'utilise pas ce chemin aujourd'hui. Fermer aussi la propriété du prototype, ou démontrer qu'elle est inaccessible, avec un cas d'essai.
  2. *À corriger avant P1.* G2 à G4 sont prouvés par des sondes du banc, pas par le vrai programme (`scheduled`) ni par le constructeur réel de `Coffre`. Ajouter un essai sur le passage planifié réel du Worker construit, programme activé dans une base fictive.
  3. *À corriger avant P1.* G14 vérifie seulement que `src/index.js` vient après la garde. Des modules du SDK Anthropic précèdent la garde dans le fichier construit ; ils ne capturent pas `fetch` (vérifié), mais le contrôle statique doit le prouver.
  4. *Avant fusion.* `docs/architecture.md`, `docs/decisions.md` et `docs/suivi-des-taches.md` ne sont pas mis à jour dans la branche (nouveau point d'entrée, route `/essai/csp`).
  5. *Précision.* Le Worker de production embarque la modification de `actualites` (paramètre `simulerRubrique`, inactif puisque Cloudflare ne transmet que trois arguments). C'est la modification limitée prévue par le dossier, mais G17 doit la nommer au lieu de dire « sans simulations ».
  6. *L1b.* La route publique `/essai/csp` écrit une ligne de journal par envoi, sans limite : prévoir un plafond.
- **Hors L1, pour mémoire** : `wrangler.test.jsonc` garde son déclenchement toutes les 5 minutes et exige la clé Anthropic (relève de L2 et L3).
- Aucun push, déploiement ni intervention sur SIGMA TEST ou PROD.

## 14 décembre 2026, 15 h 10 · Contrôle indépendant de L1b (commit `abf3b87`, paquet local)

- **Verdict** : favorable à la validation locale de L1b, sans écart bloquant. Les trois corrections exigées avant P1 sont faites et vérifiées. Un point demande l'acceptation explicite du propriétaire (écart 1).
- **Rejeu indépendant** :
  - empreinte de l'archive conforme (`3a1034bc…`) ; 146 fichiers ; contenu égal à `625f034` plus 25 fichiers modifiés ou ajoutés ;
  - Worker d'essai reconstruit à l'identique (`20c98d49…`) ;
  - `npm run test:l1` : 18 cas sur 18, quatre vérifications L1b ; `npm test` : 21 suites sur 21 ;
  - `serveur/wrangler.jsonc` identique à `main`.
- **Sondes propres au contrôleur, sur le Worker construit** : `fetch` par le prototype, par toute la chaîne des prototypes et par `Function("return this")` refusés ; hôte en majuscules refusé ; météo avec coordonnées simulée sans sortie ; zéro requête au transport du banc.
- **Corrections du contrôle de L1** : 1 (prototype) faite et vérifiée ; 2 (vrai programme du matin sur un Coffre SQLite fictif) faite ; 3 (G14 avec lecture instrumentée de `fetch` au démarrage) faite. Documentation et G17 corrigées.
- **Écarts** :
  1. *Acceptation du propriétaire requise.* `essai-recette.js` et son test de non-régression acceptent désormais la valeur explicite `BASE_ESSAI = "principal"`, que le défaut P11 (décision 74) refusait. Ce n'est pas un affaiblissement : l'absence de réglage menait déjà à `principal`, et la base est maintenant figée deux fois (à la construction et dans la configuration, contrôle de concordance). Recommandation : accepter.
  2. *Dépendance pour P1.* L1b ferme tout le service si une clé IA est présente, alors que `wrangler.test.jsonc` exige encore ce secret. Avant P1 : L3 doit retirer l'exigence, et la clé D devra être retirée de SIGMA TEST, geste soumis à l'accord du propriétaire.
  3. *À vérifier au premier passage dans SIGMA TEST.* La connexion Google avec la nouvelle CSP n'a pas pu être essayée en local (l'hôte exact est exigé).
  4. *Avant fusion.* Le registre des décisions de la branche (115 à 117 abrégées après 49) diffère du registre de référence de `recette-sigma-test` : à réconcilier.
  5. *Information.* Le plafond de 10 rapports CSP par minute vaut par isolat, pas globalement ; la liste fermée des liaisons arrête le service si une liaison nouvelle apparaît. Les deux échouent du côté sûr.
- Aucun push, déploiement ni intervention sur SIGMA TEST ou PROD.

## 14 décembre 2026, 19 h · Contrôles indépendants de L2 (`961c6f4`) et de L3 (`b24f50c`), paquets locaux

### L3 — clé IA absente par défaut
- **Verdict** : favorable, sans écart.
- Archive conforme (`2f21077f…`) ; 6 fichiers modifiés ou ajoutés depuis `abf3b87`, aucun dans `src/` ; Worker reconstruit à l'identique (`20c98d49…`, inchangé depuis L1b) ; `npm run test:l1` : 18 cas sur 18, banc L3 réussi ; 21 suites sur 21.
- `wrangler.test.jsonc` n'exige plus que trois secrets ; modèle local `dev.vars.exemple` entièrement fictif ; la présence de la clé ferme toujours le service (L1b).
- **Point d'ordre pour P1** : modifier la liste des secrets exigés ne retire pas un secret déjà posé. Si la clé D est encore sur SIGMA TEST au moment de P1, le service s'arrêtera (503) : son retrait, sur autorisation distincte, doit précéder l'envoi.

### L2 — écritures bloquées, programme arrêté
- **Verdict** : favorable sur le fond. Un écart de traçabilité à corriger avant le contrôle de la réunion.
- Archive conforme (`3a10d3ab…`) ; 10 fichiers modifiés ou ajoutés depuis `abf3b87`. `npm run test:l1` rejoué sur le commit : 18 cas sur 18, six vérifications L2 (51 couples méthode-route sans orphelin, 47 méthodes d'écriture recensées, refus des écritures et imports, lectures et 72 passages planifiés sans changement SQLite ni sortie, déconnexion limitée à sa session) ; 21 suites sur 21.
- Mécanisme relu : inventaire fermé des couples méthode-route avant le routeur commun (tout inconnu refusé) ; base enveloppée par une liste fermée de méthodes de lecture, toute autre méthode refusée ; lecture de session sans purge ; programme d'essai entièrement arrêté au point d'entrée. Méthodes de lecture autorisées relues : aucune n'écrit.
- **Écarts** :
  1. *Traçabilité, à corriger avant le contrôle de la réunion.* L'empreinte du Worker annoncée (`b131f5af…`) ne correspond pas au code du commit remis : le contrôleur obtient `bc1bc21f…`, de façon stable, alors que L3 et L1b se reconstruisent à l'identique. Les essais ont été rejoués avec succès sur le commit lui-même ; Codex doit expliquer l'écart et corriger le rapport. Référence retenue : `bc1bc21f…`.
  2. *À couvrir dans le contrôle de la réunion.* La connexion n'est pas essayée sous la politique L2 (seule la déconnexion l'est). Elle n'utilise que des lectures et `creerSession` (qui purge les sessions expirées) ; le banc de connexion signée de L3 doit être rejoué après réunion.
  3. *Précision.* Le code commun change aussi dans `index.js` (cinquième paramètre), `alertes.js` et `conso.js` (paramètres par défaut). Comportement de production inchangé (valeurs par défaut), mais G17 doit les nommer.
  4. *Information.* Le témoin positif du programme passe désormais par le gestionnaire commun, puisque le point d'entrée d'essai n'appelle plus le programme. À rétablir sur le point d'entrée si un lot futur rouvre le programme.
  5. *Information.* Les contrôles de contenu se réduisent au refus intégral des écritures. Champs autorisés, règles de contenu et empreinte d'un jeu approuvé seront à définir avant d'ouvrir tout geste ou import (PJ, L5-R5).

### Réunion prévisible
Simulation locale de réunion (sans suite) : un seul conflit, dans `serveur/tests/banc/lancer-l1.mjs` (ordre des bancs). Le banc L3 attend la réponse commune de `/assistant`, qui deviendra 403 sous L2 : l'assertion devra être adaptée. Aucun push, déploiement ni intervention sur SIGMA TEST, PROD ou les clés.

### 14 décembre 2026, 18 h 40 · L2, levée de l'écart 1
Rapport corrigé : empreinte de référence `bc1bc21f…`, identique à celle du contrôleur. Cause annoncée : copie de travail Windows en fins de ligne CRLF, qui change l'empreinte CSP du script météo injecté, donc le Worker. Explication cohérente avec la construction (l'empreinte CSP est embarquée dans le Worker). **Écart 1 levé.** Recommandation pour un lot ultérieur autorisé : normaliser le HTML préparé après toutes les injections et fixer les fins de ligne par un fichier `.gitattributes`, pour que l'empreinte ne dépende plus de la copie de travail. Écarts 2 à 5 inchangés (2 et 3 repris dans le rapport corrigé).

## 14 décembre 2026, 19 h 30 · Contrôle indépendant de la réunion L2+L3 (commit `fc34c88`, paquet local)

- **Verdict** : favorable, sans écart bloquant.
- **Rejeu indépendant** : archive conforme (`a4fcaaf9…`, 152 fichiers) ; contenu égal à la réunion de `961c6f4` (L2) et `b24f50c` (L3), sans autre changement dans `src/` ; Worker d'essai reconstruit à l'identique (`bc1bc21f…`) ; `npm run test:l1` : 18 cas sur 18, vérifications L1b (dont la fermeture du service et du programme avec une clé fictive présente), six vérifications L2, banc L3 complété ; 21 suites sur 21 ; aucune fin de ligne CR dans les pages préparées.
- **Points demandés** : écritures et imports refusés ; 72 passages planifiés sans changement SQLite ni sortie ; recette fonctionnelle sans clé IA ; présence d'une clé : service fermé ; jeton invalide refusé (401) ; seconde connexion limitée à la table des sessions ; déconnexion limitée à la session visée ; assistant refusé en 403 ; seule la requête fictive vers les certificats Google atteint le transport du banc. Tous vérifiés.
- **Code nouveau dans la réunion, relu** : normalisation des fins de ligne en LF dans `essai/preparer.mjs` après les injections (remplace seulement les retours chariot) et assertion correspondante dans le banc ; banc L3 étendu (connexion invalide, seconde connexion, déconnexion, 403). Conforme à la recommandation du contrôle de L2.
- **Points de procédure, pour le propriétaire** : (1) ~~la réunion a été faite localement avant la validation de L2 et L3 et sans autorisation explicite de réunion~~ **corrigé le 14 décembre à 19 h 15** : le propriétaire indique avoir validé L2 (`961c6f4`) et L3 (`b24f50c`), puis autorisé explicitement leur réunion locale avant son exécution ; ces accords ont été donnés en dehors des échanges vus par le contrôleur, qui ne pouvait donc pas les connaître ; (2) elle contient du code nouveau qui aurait dû faire l'objet d'un commit distinct. Les deux sont déclarés et sans effet en ligne. **Point 2 accepté par le propriétaire le 14 décembre à 19 h 15.**
- Aucun push, déploiement ni intervention sur SIGMA TEST, PROD ou les clés.

## 15 décembre 2026, 4 h 54 · Contrôle indépendant de L4 (par Codex), transmis par le propriétaire

- **Verdict** : favorable sur l'isolation et la non-régression ; réserve sur le comptage. Correctif appliqué sur `fc34c88` : arbre `ab5decbe…` conforme ; 155 fichiers ; Worker `794d046d…` reconstruit à l'identique ; 18 cas, L1b, bancs L2, L3 et L4, 21 suites réussis ; seule la demande fictive de certificats Google a atteint le transport.
- **Points** : (1) comptage par geste à corriger ou arbitrer avant L8, avec un essai couvrant un geste simple, un geste avec outil et un échec ; (2) outils de briefing et d'analytique à vérifier sur données fictives ou à exclure du simulateur ; (3) limite de taille à appliquer pendant la lecture, avec un essai de corps trop volumineux, avant mise en ligne.
- **Corrections par Claude (remise v2, même jour)** : un geste compte une fois (y compris en échec après acceptation du quota) ; briefing et analytique exclus du simulateur ; refus 413 sans lecture si la taille annoncée dépasse 64 Kio, lecture interrompue sinon. Banc L4 porté à neuf vérifications. Arbre `b271b069…`, Worker `d0c80867…`, archive `132a88ac…`, correctifs `8552e2cc…`. **Contrôle de la correction à faire par un autre intervenant que Claude.**

## 15 décembre 2026, 5 h 15 · Contrôle indépendant des correctifs L4 de Codex (par Claude)

- **Verdict** : favorable, sans écart bloquant. Claude n'a pas écrit ce correctif ; il contrôle ici le travail de Codex appliqué sur sa propre remise initiale.
- **Rejeu** : correctif (`30e16e46…`) appliqué sans conflit sur l'arbre L4 initial `ab5decbe…` ; arbre obtenu `f8aa644f103d556310646466cdbb8bc7e5002c34` ; Worker d'essai reconstruit à l'identique (`cd1f0feb…`) ; 18 cas, L1b, bancs L2, L3 et L4, 21 suites réussis ; aucune sortie réelle.
- **Points relus** :
  1. comptage : la classe `Coffre` d'essai enregistre un geste simulé dans la même transaction que le quota accepté (`compterDemande` est synchrone, transaction valide) ; `noterConso` neutralisée pour l'assistant ; quota refusé, phrase vide et corps trop long ne comptent rien ; essais par cas de la table, outil et erreurs ;
  2. briefing, factures et analytique : indisponibilité explicite par mot-clé, aucun outil demandé ; outil des tâches conservé ;
  3. taille : lecture par morceaux dans un tampon de 64 Kio, arrêt et 413 (avec en-têtes d'origine) au premier dépassement ; essais à la limite exacte et au-delà en UTF-8.
- **Remarques non bloquantes** :
  1. **Deux versions concurrentes des corrections existent** : celle de Claude (remise v2, arbre `b271b069…`) et celle de Codex (arbre ci-dessus). Une seule doit être retenue ; recommandation : celle de Codex, contrôlée de façon indépendante. La v2 de Claude est alors abandonnée.
  2. Le filet « toute consommation d'essai rangée sous simule » est retiré. Les autres chemins d'IA (briefing, factures, voix) restent sans effet, car `noterConso` leur est refusée par l'enveloppe L2 et leurs routes sont fermées. À rétablir si un lot ouvre ces chemins.
  3. Une taille annoncée trop grande n'est pas refusée d'emblée : le Worker lit jusqu'à 64 Kio avant de refuser. La lecture reste bornée.
  4. L'exclusion se fait par mot-clé : une phrase qui mentionne les factures reçoit l'indisponibilité, même si elle parle aussi de tâches. Sans conséquence en recette.

## 15 décembre 2026, 5 h 05 · Contrôle indépendant de la remise L4 v2 de Claude (par Codex), transmis par le propriétaire

- **Verdict** : favorable, sans écart bloquant. 155 fichiers conformes à l'arbre `b271b069…` (correctifs appliqués sur `fc34c88`) ; Worker reconstruit à l'identique (`d0c80867…`) ; 18 cas, L1b, bancs L2 et L3, neuf vérifications L4, 21 suites réussis ; aucune sortie réelle.
- Essais complémentaires du contrôleur : 64 Kio exacts acceptés ; quota atteint : 429 sans variation des compteurs ni des tables.
- **Conséquence** : deux versions des corrections L4 sont désormais contrôlées favorablement, celle de Claude (`b271b069…`) et celle de Codex (`f8aa644f…`). Le propriétaire doit en retenir une seule.

## 16 décembre 2026, 16 h 45 · Contrôle indépendant de L5 (commit `12eb094`, par Claude)

- **Verdict** : favorable pour une validation **locale** de L5 avec transport fictif, sans écart bloquant à ce stade. **Deux écarts sont bloquants pour toute séance d'appel réel (PR)** et un écart au plan demande l'acceptation du propriétaire.
- **Rejeu** : archive conforme (`624e9adf…`) ; fichiers livrés en fins de ligne CRLF ; après normalisation en LF, arbre `4e78e10d…` identique au rapport ; 15 fichiers ajoutés ou modifiés depuis `f8aa644f…` ; aucun fichier de production touché, mais **`serveur/src/essai-recette.js` est modifié** pour masquer les tables L5 dans l'état et l'export (précision du 16 décembre, 16 h 26) ; configuration de production identique à `main` ; Worker d'essai reconstruit à l'identique (`4114dac7…`) ; sept cas de réservation, parcours des routes, 18 cas G1 à G18, L1b, bancs L2 à L4 et 22 suites réussis ; aucune sortie réelle.
- **Relu et vérifié** :
  - écrans et routes inactifs (404) tant que `L5_JEU_APPROUVE` n'est pas une empreinte valide ; ouverture limitée à 24 h par `L5_JUSQU` ;
  - session Direction propriétaire exigée (401 sans session, 403 pour un Chef) ; une seule séance ouverte à la fois ;
  - corps construit par le serveur depuis la base seule (phrase et état de la page ignorés), découpé en morceaux de 512 Kio, masqué dans l'état et l'export (nombre de lignes seulement) ;
  - confirmation par l'empreinte courte de 12 caractères et « un seul appel », jeton aléatoire stocké haché, à usage unique ;
  - réservation et relecture dans des transactions ; modification du jeu approuvé : envoi refusé (409) ; échéance ou corps modifié : réservation rendue ; état « envoyée » jamais rendu ;
  - purges à chaque requête, au passage planifié et à la clôture.
- **Écarts** :
  1. *Bloquant pour PR.* L'envoi réel n'existe pas : `envoyer` passe par le transport fictif (IA simulée). Restent à concevoir, développer et contrôler : la remise de la clé pendant la séance seulement (la clé ferme toujours le service, L1b), l'envoi unique par la garde vers l'API réelle sans nouvelle tentative, les en-têtes sortants, puis le retrait de la clé.
  2. *Bloquant pour PR.* Le plafond cumulé par jour et par mois (point de vigilance 3 du plan) est absent ; seul existe le plafond par séance (jusqu'à 100).
  3. *Acceptation du propriétaire requise.* Le plan prévoyait « aucune nouvelle table, état d'essai dans `reglages` sous `essai:*` ». L5 crée trois tables techniques (`l5_seances`, `l5_attentes`, `l5_morceaux`), propres à SIGMA TEST, exclues de l'empreinte métier et masquées dans l'export.
  4. *Traçabilité.* Le ZIP est en CRLF, pas aux octets Git ; l'empreinte annoncée se retrouve après normalisation. À livrer en LF à l'avenir.
  5. *Mineur.* Une fonction de banc (`remettreReservationL5`) est exportée par le point d'entrée du Worker d'essai ; la purge ajoute un appel à la base à chaque requête quand L5 est actif.
- Le contrôle R5 porte sur le jeu fictif du banc seulement ; la campagne L5-R5 reste distincte. Aucun push, déploiement ni intervention sur SIGMA TEST, PROD ou les clés.

**16 décembre 2026, 16 h 26** : L5 validé en local par le propriétaire (décision 125) ; dérogation des trois tables acceptée ; écarts 1 et 2 à traiter avant toute séance réelle ; écarts 4 et 5 conservés.

## 16 décembre 2026, 17 h 20 · Contrôle indépendant de L5-R5 (commit `779149d`, par Claude)

- **Verdict** : favorable pour une validation locale, sans écart bloquant.
- **Rejeu** : archive conforme (`b1f37ee5…`) ; contenu égal à L5 validé plus 8 fichiers (hors fins de ligne), aucun fichier de production touché ; Worker d'essai reconstruit à l'identique (`e6e8d5da…`) ; 18 cas G1 à G18, bancs précédents, sept cas L5, parcours des routes, banc R5 des cinq parcours et 23 suites réussis ; aucune sortie réelle.
- **Relu et vérifié** :
  - empreinte du jeu fictif `811b6356…` retrouvée ; double verrou : l'empreinte configurée doit figurer dans la liste des jeux connus inscrite dans le code, sinon L5 reste fermé ;
  - inventaire versionné des colonnes de chaque table, tables techniques comprises : une colonne non classée, un réglage inconnu ou un agenda Google rempli rendent l'instantané nul, donc l'envoi impossible ;
  - matrice : chaque colonne métier modifiée change l'empreinte ; chaque colonne technique modifiée la laisse inchangée ;
  - cinq parcours (assistant avec ses 14 outils, briefing, briefing refait, programme, facture fictive) : traceurs couverts présents, aucun traceur exclu (session, réglages techniques, consommation, navigateur, historique) dans les corps capturés ; relevés SQL sans table technique dans les lectures de contenu.
- **Remarques non bloquantes** :
  1. *Traçabilité.* L'arbre Git annoncé (`bfa06291…`) ne peut pas être vérifié depuis le ZIP normalisé, et deux fichiers d'exemple de configuration y restent en CRLF. Fournir un bundle Git du commit pour les prochaines remises.
  2. *Essai.* Le banc exige « plus de 100 » mutations métier ; il devrait exiger le nombre exact tiré de l'inventaire, pour détecter une colonne oubliée.
  3. *Pour PJ.* L'assistant transmet à l'IA les fiches, factures et règles analytiques ; tout jeu approuvé devra être entièrement fictif sur ces tables aussi.

**16 décembre 2026, 16 h 59** : L5-R5 validé en local par le propriétaire (décision 126). Remarques 1 et 2 transformées en exigences pour la prochaine remise (bundle Git ; assertions exactes : 143 mutations métier, 32 techniques) ; remarque 3 inscrite comme condition du jalon PJ.

## 16 décembre 2026, 18 h 30 · Contrôle indépendant de L5b « Voir comme » (commit `3bda503`, par Claude)

- **Verdict** : favorable pour une validation locale, sans écart bloquant.
- **Rejeu** : bundle Git complet (historique depuis `c8bc14f`, arbre `f8aa644f…`) ; commit `3bda503`, arbre `f05a0117…` conforme ; ancêtres `12eb094` et `779149d` aux arbres déjà contrôlés ; 9 fichiers modifiés ou ajoutés depuis `779149d`, aucun fichier commun ; `serveur/wrangler.jsonc` au blob de production `afb075dd…` ; Worker d'essai reconstruit à l'identique (`7e2e49a9…`) ; 18 cas G1 à G18, bancs précédents, banc L5b (15 comparaisons, 9 refus) et 23 suites réussis ; zéro écriture, zéro sortie.
- **Exigences de la décision 126 satisfaites** : bundle Git fourni ; assertions exactes de 143 mutations métier et 32 techniques.
- **Relu et vérifié** :
  - route en lecture seule (GET seulement), réservée à une session de Direction propriétaire : sans session 401, Chef 403, Direction non propriétaire 403 ;
  - cibles limitées aux comptes actifs en `@example.com`, hors Direction et hors propriétaire ; adresse non fictive, profil Direction ou vue inconnue refusés ;
  - droits de la cible construits depuis la table des comptes, sans session ; cinq lectures (tâches, listes partagées, analytique, suivi, alertes sans calcul) passées par l'enveloppe de lecture de L2, donc sans écriture possible ;
  - le banc compare chaque vue à la réponse d'une vraie session du même profil : statut et données identiques pour les trois profils ;
  - une ligne de journal par requête (qui, cible, vue), sans contenu.
- **Remarques non bloquantes** :
  1. « Voir comme » reproduit fidèlement les droits actuels, y compris la réserve ouverte du lot F : un Conducteur dispose encore de la vue analytique. Ce n'est pas un défaut de L5b.
  2. Le journal Cloudflare de SIGMA TEST portera l'adresse de la Direction (champ « qui ») : archives à garder hors du dépôt, comme prévu par le plan.
  3. La fonction de banc `remettreReservationL5` reste exportée (écart conservé par la décision 125).

**16 décembre 2026, 18 h 10** : L5b validé en local par le propriétaire (décision 127) ; remarques 1 à 3 conservées.

## 16 décembre 2026, 18 h 40 · Contrôle indépendant de L6 (commit `60623f5`, par Claude)

- **Verdict** : favorable pour une validation locale, sans écart bloquant.
- **Rejeu** : bundle Git conforme, `3bda503` ancêtre direct ; arbre `ac0069a8…` ; deux fichiers modifiés (`serveur/essai/preparer.mjs`, `serveur/tests/banc/l1b.mjs`), aucun fichier de l'application ; `serveur/wrangler.jsonc` au blob de production `afb075dd…` ; Worker d'essai reconstruit à l'identique (`ffe429a4…`) ; contrôle L6, bancs précédents, 18 cas G1 à G18 et 23 suites réussis.
- **Relu et vérifié** :
  - la modification ne touche que la copie de la page servie par SIGMA TEST ; la page source du dépôt reste inchangée (vérifié par le banc) ;
  - la préparation s'arrête si le libellé du bandeau ou le bouton « Tester » changent dans la source, au lieu de produire une copie partielle ;
  - le bandeau exécuté affiche « SIGMA TEST — IA SIMULÉE » ; le bouton « Tester » porte `hidden` et `disabled`, avec une règle de style qui empêche tout réaffichage ; aucun code de la page ne le réactive ;
  - les empreintes CSP sont calculées après ces changements.
- **Remarques non bloquantes** :
  1. Seule la page d'accueil porte le nouveau libellé ; les autres pages servies gardent « SIGMA TEST — ENVIRONNEMENT DE DÉVELOPPEMENT ». Harmoniser lors d'un lot ultérieur. L'essai existant ne vérifie le bandeau que sur les pages sources.
  2. Masquer « Tester » est un confort : même cliqué, il n'appellerait que l'IA simulée, la décision reste côté serveur.
  3. Le libellé « IA RÉELLE n/N » viendra avec le transport réel, encore à faire avant toute séance.

**16 décembre 2026, 18 h 16** : L6 validé en local par le propriétaire (décision 128) ; remarques 1 et 3 conservées.

## 16 décembre 2026, 19 h 40 · Contrôle indépendant de L7 (cinq versions de référence, par Claude)

- **Verdict** : favorable pour une validation locale, sans écart bloquant ; une réserve de traçabilité sur quatre empreintes.
- **Arbres** : bundle conforme ; les cinq têtes portent les arbres annoncés (E′ `a726f054…`, V `a45e4686…`, A′ `c6210cff…`, B′ `255b00de…`, G′ `fbd471dd…`). E′ = L6 plus des changements de tests seulement ; V = E′ plus la base `recette-validation`. A′, B′ et G′ ne touchent, côté application, que `index.js`, `conso.js`, `alertes.js` (absent de A′, cohérent) et `essai-recette.js`, avec des correctifs identiques à ceux de L6. Même verrou de dépendances que L6 ; `serveur/wrangler.jsonc` au blob de production `afb075dd…` dans les cinq versions.
- **Configurations d'essai** : trois secrets exigés, aucune clé IA ; programme `*/5 3-8 * * *` ; base imposée cohérente (V `recette-validation`, A′ et B′ `recette-a5`, E′ et G′ `principal`).
- **Empreintes des Workers**, reconstruits avec une installation `npm ci` réelle :
  - E′ : `ffe429a4…`, identique au rapport ;
  - V : `ee87cdc0…`, rapport `b89b298d…` ;
  - A′ : `76729822…`, rapport `69ea07d9…` ;
  - B′ : `d62f022f…`, rapport `0d9b3034…` ;
  - G′ : `51fc1f24…`, rapport `5531982d…`.
  Les écarts viennent très probablement d'un dossier de dépendances lié (et non copié) lors de la construction d'origine : les chemins écrits en commentaire dans le Worker changent alors, ce que j'ai reproduit sur E′. Le contenu n'est pas en cause (V ne diffère de E′ que par le nom de base).
- **Bancs** : les cinq passent en entier (`npm run test:l1`) : 23 ou 27 suites selon la version, 18 cas G1 à G18, L2 sans couple orphelin, L5b sans écriture ni sortie réseau.
- **Assertions demandées** : A′ exige exactement 93 mutations métier et 32 techniques, Suivi et Alertes refusés ; V, B′, G′ et E′ exigent 143 et 32 ; B′ et G′ gardent, dans le routeur commun, la réserve de l'Urgence à la Direction et à la même origine ; sur le Worker d'essai, les deux routes Urgence sont refusées à tous (voir l'essai du 17 décembre). Aucune sortie réseau réelle constatée.
- **Remarques** :
  1. Traçabilité : faire reconstruire V, A′, B′ et G′ par Codex avec un dossier de dépendances copié, et retenir les empreintes ci-dessus comme références.
  2. Le nom de base `recette-validation` (V) a été choisi localement ; il demande l'accord du propriétaire, le plan ne le nommait pas.
  3. Fragilité de test déjà présente en L6 : `suivi-administratif` cherche « 5000 » dans tout le JSON ; un identifiant tiré au hasard peut le contenir. Un échec isolé sur G′, puis quatre passages réussis. À rendre déterministe plus tard.
- P1 reste soumis à un accord distinct, après le retrait de la clé D de SIGMA TEST.

**17 décembre 2026, 8 h 07** : L7 validé en local par le propriétaire (décision 129) ; nom `recette-validation` approuvé ; réserve de traçabilité maintenue jusqu'à la reconstruction par Codex et la comparaison des quatre empreintes ; test fragile `suivi-administratif` gardé au suivi.

**17 décembre 2026 · Essai complémentaire des routes Urgence avec une session Direction (B′ et G′, par Claude)**

- Workers d'essai reconstruits (B′ `d62f022f…`, G′ `51fc1f24…`), banc Miniflare, base fictive, session Direction active (`/session` répond 200, profil direction).
- `GET /urgence/comptes` et `POST /urgence/desactiver` (corps de confirmation complet) : **403** sur les deux versions, avec l'en-tête `Origin` comme avec `Sec-Fetch-Site: same-origin` ; message « Action indisponible en recette » ; aucune liste de comptes renvoyée.
- Aucune écriture SQLite, aucune sortie réseau. Le refus vient de l'inventaire L2 (couples classés « refus »), avant toute lecture de session : il ne dépend donc pas du profil.
- Le rapport de remise est confirmé. La page `GET /urgence` n'a pas été essayée dans ce banc (le faux service de fichiers ne répond pas) ; sur le Worker d'essai elle n'est pas dans l'inventaire et relève du service de fichiers.

**17 décembre 2026, 10 h 52 · Levée de la réserve de traçabilité de L7 (par Claude)**

- Codex a reconstruit V, A′, B′ et G′ avec les dépendances verrouillées dans des dossiers copiés, sans changement de code ni de dépendance.
- Les quatre empreintes complètes concordent caractère pour caractère avec celles du contrôle :
  - V : `ee87cdc0479968fc2daf2534744a29d0707083c7d80247ff1ea4180b6efbeb5a` ;
  - A′ : `76729822c0bcbaa209debd2375a61fae4041052e9186902b66c5a3540a7b15a8` ;
  - B′ : `d62f022fc4dd2ecb4795805264b11d876e9faa9e183c16d916524c5d8b08ab96` ;
  - G′ : `51fc1f24b0780c231c799ad4f1081847872e461b26cf4c51d95d9a278a8c46a0`.
- Avec E′ (`ffe429a4…`), ces cinq empreintes sont les références de L7. Celles du premier rejeu (dossier de dépendances lié) restent dans le rapport de Codex pour mémoire, sans valeur de référence.
- **Réserve de traçabilité levée.** Le test fragile `suivi-administratif` reste au suivi.

**17 décembre 2026, 11 h 12 · Retrait de la clé D de SIGMA TEST (constat du propriétaire, décision 130)**

- Liaison secrète `ANTHROPIC_API_KEY` retirée du Worker `sigma-test` dans Cloudflare par le propriétaire ; vérifiée dans les paramètres du Worker (« Deleted Secret binding ANTHROPIC_API_KEY », version en service à 100 % du trafic de SIGMA TEST ; identifiant de version gardé hors du dépôt public).
- La clé D reste dans Anthropic ; PROD n'a pas été modifiée ; P1 n'est pas lancé.
- Conséquence : la condition préalable « clé d'IA absente » de P1 est remplie. Le code actuellement servi par SIGMA TEST, sans garde, ne peut plus appeler l'IA réelle faute de clé ; ses fonctions d'assistant y échoueront jusqu'à P1.

**18 décembre 2026, 9 h 21 · Résultat de P1 (constat du propriétaire, décision 131)**

- Accords écrits du propriétaire, donnés à Codex : P1 avec la version E′ le 17 décembre, avant le déploiement d'E′ (11 h 43) ; déploiement de la commande écrite le 18 décembre (textes exacts dans la décision 131).
- Envoi sur le seul Worker `sigma-test`, sans clé d'IA ; PROD et clés inchangées.
- Parcours écrit vérifié de bout en bout : une question posée à l'assistant depuis Réglages → Assistant Sigma reçoit une réponse marquée « [Simulation] » avec deux tâches d'essai.
- Preuve côté serveur : le journal Cloudflare porte, pour cette requête, `POST /assistant` puis la trace `garde-reseau` (chemin `/v1/messages`, décision `simule`). La demande a été traitée par le simulateur, sans sortie vers Anthropic.
- Reste ouvert : l'essai vocal, bloqué par la politique du microphone servie par SIGMA TEST (prévue par le plan). Toute ouverture du microphone demandera une décision distincte. Les archives de journaux restent hors du dépôt.

## 18 décembre 2026, 10 h · Contrôle indépendant du paquet P2 (version V avec la commande écrite de P1, par Claude)

- **Verdict** : favorable à une décision de déploiement P2 sur SIGMA TEST, sans écart bloquant. Ce verdict n'autorise ni le déploiement ni aucun changement de clé.
- **Identité** : bundle `402dadf2…`, ZIP `458c6d9c…` et journal `b17b225e…` conformes au rapport ; branche `preparation-p2-v`, commit `8114dbc9…`, arbre `ba5324b0…` ; `013e5e9` (V validé en L7) est le parent direct ; le ZIP est identique au bundle, aux fins de ligne près.
- **Changement relu (4 fichiers)** :
  - `serveur/essai/preparer.mjs` : ajoute, dans la seule copie servie par SIGMA TEST, un bouton « Poser “Quelles sont mes tâches aujourd’hui ?” » placé avant « Sortir », qui appelle la fonction existante `demanderServeur` (route `/assistant`, session exigée) et affiche la réponse en texte simple (`textContent`, pas d'injection HTML) ; les actions éventuelles renvoyées ne sont pas exécutées ; la préparation s'arrête si les commandes de la page changent ;
  - `serveur/wrangler.test.jsonc` : `preview_urls: false` ajouté ;
  - bancs L1b (présence du bouton dans la copie, absence dans la source) et L4 (la question du bouton remplace « Quelles sont les tâches de l'équipe ? »).
  - Page source `index.html`, Worker commun, verrou de dépendances (même blob que L7) et `serveur/wrangler.jsonc` de production (blob `afb075dd…`) inchangés.
- **Reconstruction** (dépendances verrouillées dans un dossier copié) : Worker `ae7ba39b52b7730669eb2a0c0062651655f6110675743d77697828a018cfbcaf`, **identique** au rapport ; base imposée `recette-validation`.
- **Rejeu complet** (`npm run test:l1`) : 18 cas G1 à G18, bancs L1b à L5b et R5, 23 suites serveur sur 23. L4 : la question du bouton reçoit HTTP 200 avec le préfixe `[Simulation] D'après les outils`, outil de tâches en lecture, un seul geste compté, coût nul ; la garde trace `simule` sur `/v1/messages`. Trois décisions `admis` seulement, toutes pour les certificats Google sur transport fictif ; aucune sortie réseau réelle.
- **Vérification supplémentaire** : les quatre scripts en ligne de la page servie se compilent ; le bouton n'existe que dans la copie d'essai `index.html` ; « Tester » reste masqué et désactivé.
- **Remarques non bloquantes** :
  1. Le banc L4 ne pose plus l'ancienne question « tâches de l'équipe » ; les deux mènent au même outil en lecture, la couverture reste suffisante.
  2. Déployer V fait passer SIGMA TEST de la base `principal` à `recette-validation` : nouvelle base fictive vide, la base `principal` reste intacte.
  3. Le journal de Codex contient un chemin Windows local avec un nom d'utilisateur : à garder hors du dépôt.
  4. La collecte des preuves L8 suit le déploiement P2 ; l'essai vocal reste bloqué par la politique du microphone.

**18 décembre 2026, 9 h 45** : déploiement P2 autorisé par le propriétaire (décision 132), sur `sigma-test` uniquement, base `recette-validation`, Worker `ae7ba39b…cfbcaf` ; PROD et clés exclues. Résultat du déploiement à consigner après vérification.

**18 décembre 2026, 8 h 54 UTC · Résultat du test écrit de P2 (constat du propriétaire, décision 133)**

- SIGMA TEST sert la version V (commit `8114dbc`) sur la base `recette-validation`.
- La commande écrite reçoit une réponse « [Simulation] » (aucune tâche, base fictive neuve) ; le journal Cloudflare porte au même horodatage `POST /assistant` et `garde-reseau` (`/v1/messages`, `simule`). Aucun appel réel à Anthropic.
- P2 à 100 % du trafic de SIGMA TEST le 18 décembre à 8 h 45 min 53 s UTC (9 h 45 min 53 s à Paris), d'après Cloudflare ; le test écrit a suivi à 8 h 54 min 51,952 s UTC ; identifiants de version et de trace gardés hors du dépôt ; résultat également inscrit dans le relevé L8 de SIGMA BRAIN.
- **Reste à faire pour clore L8** :
  1. compteurs et empreintes avant et après chaque geste du script : +1 usage simulé par geste IA admis, coût nul ;
  2. sorties réseau et compteurs Anthropic sur les fenêtres de recette complètes ;
  3. quatre profils observés 12 minutes chacun après connexion, sans action, état comparé avant et après ;
  4. 72 passages planifiés d'une matinée complète sous P2, programme arrêté ;
  5. relevé de référence PROD rattaché ; preuves Cloudflare et captures réseau archivées hors du dépôt, sur des fenêtres bornées en UTC.

**18 décembre 2026, 9 h 03 UTC · L8, point 1 : compteur pour la commande écrite (constat du propriétaire)**

- Base `recette-validation`, P2. Une seule commande écrite à 9 h 03 min 50,927 s UTC, réponse « [Simulation] D'après les outils : Vous n'avez aucune tâche à faire. »
- Ligne `simule` du 18 décembre dans la table `conso`, lue dans deux exports chiffrés dont l'intégrité a été vérifiée :

| Relevé UTC | Usages simulés | Unités d'entrée | Unités de sortie | SHA-256 de l'export chiffré |
|---|---:|---:|---:|---|
| Avant, 9 h 03 min 39,372 s | 3 | 0 | 0 | `31d50e41a862eeedc9a279686e5a49f958455538ce17042b2ce7f531e66a3fb0` |
| Après, 9 h 08 min 09,916 s | 4 | 0 | 0 | `c3119b3d4182a4ca0728620690343614f222b22492ade1a286cc66ea45996713` |

- Résultat conforme : +1 usage simulé pour un geste IA admis, coût nul. Exports gardés hors du dépôt ; preuve dans le relevé privé L8.
- Point 1 partiellement fait : reste à mesurer les autres gestes du script. Points 2 à 5 inchangés.

**18 décembre 2026, 14 h · Script L8 sur P2 : avis de Codex sur la v1 et v2 transmise**

- Avis indépendant de Codex sur la v1 : favorable sous réserve de corrections (compteur lu dans `conso` des exports ; deux traces `simule` pour un usage ; session de mesure distincte ; comparaison sur compteurs et empreintes ; cinq refus nommés ; pas de trace météo côté Worker ; rapports CSP à part ; G-08 avec interface fermée et 72 créneaux).
- Preuve complémentaire de la commande écrite (exports chiffrés) : `demandes` 3 → 4 lignes, en plus de `conso` `simule` 3 → 4, entrée et sortie 0.
- v2 rédigée par Claude avec ces corrections (`securisation/L8/script-p2-v2.md`), transmise à Codex pour relecture ; non validée.

**18 décembre 2026, 14 h 09 · Script L8 sur P2 : avis de Codex sur la v2 et v3 transmise**

- Avis indépendant de Codex sur la v2 (`927f064`) : favorable sous réserve de quatre corrections (deux profils de navigateur ; purges déduites, bornes incluses ; G-00 non mesuré ; deux essais historiques de G-03 distingués). Contrôle documentaire, sans geste sur SIGMA TEST.
- v3 rédigée par Claude avec ces corrections (`securisation/L8/script-p2-v3.md`), transmise pour relecture ; non validée.

## 21 décembre 2026, 15 h 50 UTC · Recette formelle L8 sur P2 (script v3 `d1a3c3a`) : état transmis et lecture de Claude

**Résultats transmis** (preuves détaillées dans le relevé privé L8 ; identifiants de trace hors du dépôt) :

| Geste | Résultat | Lecture de Claude |
|---|---|---|
| G-00 | Sauvegarde chiffrée retrouvée, empreinte vérifiée ; rattachement de l'état et du `POST /connexion` Mesure à compléter | Conforme à la v3 (variation non mesurée) une fois le rattachement fait |
| G-01 | `POST /connexion` 200 ; `sessions` 2 → 3 ; 23 autres tables identiques | Conforme ; purge déduite 0 |
| G-02 | Deux relevés à 97 s d'écart : compteurs, structure et empreintes identiques sur 24 tables | Conforme |
| G-03 | Une commande, `POST /assistant` 200, deux `simule` sur `/v1/messages` dans la même trace ; réponse « aucune tâche » | Traces conformes ; **+1 usage non prouvé** faute d'exports avant et après : G-03 reste ouvert |
| G-04 | 24 tables stables ; HAR de 86 requêtes (82 vers SIGMA TEST, 4 Google Sign-In) ; Mails 403, Agenda 503, Actualités fictives sans trace `simule` | Conforme. **Erreur du script v3** : les actualités sont simulées dans le Worker sans passer par le réseau ; la garde ne trace `simule` que pour `/v1/messages` et la météo côté serveur. Aucune trace n'est attendue. Les 4 requêtes Google Sign-In viennent de la page de connexion et sont admises |
| G-05 | Cinq `POST` en 403 (`/taches`, `/partage`, `/idees`, `/preferences`, `/conso`) ; 24 tables identiques ; avatar changé dans le navigateur seulement | Conforme |
| G-06 | 12 min sur l'Accueil ; 24 tables stables ; 76 `GET` vers SIGMA TEST, deux `/mails` 403 à 5 min d'écart ; aucun `POST` ni `/assistant` | Conforme. Le script attendait environ 3 `/mails` et 2 `/agenda/evenements` 503 : préciser si l'appel initial précède le début du HAR et si les appels Agenda figurent dans la capture |
| G-07 | `POST /deconnexion` 200 ; Mesure relit `/essai/etat` 200 sans reconnexion ; `sessions` 3 → 2 | Conforme |
| G-08 | Bornes programmées le 22 décembre à 2 h 55 et 9 h 05 UTC | À venir |

**Points d'attention**

- Archivage : le fichier HAR nommé pour le rejeu G-04 contient désormais la capture G-06. Les résultats et l'empreinte de G-04 avaient été consignés avant, mais le fichier ne permet plus de revérifier G-04. Renommer la capture en G-06 et vérifier que son empreinte n'est pas celle consignée pour G-04.
- Alertes masquée pour la Direction : à observer avec un compte Conducteur fictif, donc soumise au même blocage que le critère 5 (jeu de comptes fictifs approuvé, PJ).
- La candidate A+B reste soumise au point d'arrêt PAB, distinct de P2 et de L8.

**L8 reste ouvert** : G-08 ; +1 usage de G-03 avec exports avant et après ; trois profils sur comptes fictifs approuvés ; relevé de référence PROD.

**22 décembre 2026 · G-08 : borne de 2 h 55 UTC manquée (constat du propriétaire)**

- Une fenêtre système a bloqué Chrome ; aucun export initial n'a été obtenu. Écart consigné dans le relevé privé L8 ; la tâche ponctuelle du relevé initial a été supprimée. Le relevé de 9 h 05 UTC et le contrôle Cloudflare restent programmés.
- Conséquence : sans borne initiale, le relevé de 9 h 05 UTC ne prouve pas seul l'absence d'écriture sur la fenêtre. Le comptage des 72 événements `arrete-l2` reste possible dans le journal Cloudflare.
- Deux issues possibles, au choix du propriétaire :
  1. **Borne de remplacement** : prendre comme borne initiale le dernier état Mesure de G-07 (21 décembre). Valable seulement si le journal Cloudflare ne montre aucune requête utilisateur entre ce relevé et 9 h 05 UTC le 22 décembre, en dehors des passages du programme. La fenêtre est alors élargie, et cet élargissement est noté comme écart ;
  2. **Rejeu complet de G-08** une matinée suivante, avec les deux bornes.

**22 décembre 2026, 11 h 02 · G-08 : rejeu complet retenu (décision du propriétaire)**

- Le journal Cloudflare confirme les 72 passages `arrete-l2` du 22 décembre. Faute de borne initiale, l'essai du 22 n'est pas validé ; ce comptage reste une preuve d'appoint.
- G-08 sera rejoué une matinée où le profil Chrome Mesure est accessible aux deux horaires :
  1. 2 h 55 UTC (3 h 55 à Paris) : relevé et export chiffré dans Mesure, puis fermeture des onglets SIGMA TEST sans déconnecter Mesure ;
  2. 9 h 05 UTC (10 h 05 à Paris) : réouverture du même profil, second relevé, comparaison des deux états ; dans Cloudflare, 72 passages sur la matinée et aucun trafic utilisateur dans la fenêtre.
- Restent aussi pour clore L8 : le +1 usage de G-03 avec exports avant et après ; les trois autres profils sur comptes fictifs approuvés ; le relevé de référence PROD en lecture seule. Aucune modification de PROD ni des clés n'est nécessaire.

**22 décembre 2026, 11 h 03** : registre et relevé privé L8 concordants. Rejeu complet de G-08 programmé le 23 décembre, bornes à 3 h 55 et 10 h 05 (heure de Paris), soit 2 h 55 et 9 h 05 UTC. Vérification prévue la veille : accès de Chrome Mesure à la page de sauvegarde et export fonctionnel. Réglages Windows inchangés, donc même risque de fenêtre système que le 22 décembre.

## 22 décembre 2026 · Contrôle indépendant de P3 (inscription des trois comptes de test, par Claude)

- **Verdict** : favorable, sans écart bloquant. Ce verdict n'autorise ni le déploiement, ni la saisie des valeurs d'activation, ni l'inscription en ligne.
- **Identité** : bundle `8fa3bd48…` conforme ; branche `preparation-p3-comptes`, commit `ee3390f8…`, arbre `27fdac92…`, parent direct P2 `8114dbc`. Six fichiers : nouvelle route `serveur/src/essai/comptes-p3.js`, raccordement dans `entree-essai.js`, deux noms admis dans `protection.js`, banc P3, lanceur, note `docs/p3-comptes-recette.md`. Verrou de dépendances et configurations Wrangler (test et production) inchangés.
- **Reconstruction** (dépendances copiées) : Worker `ab6b92cc68560c09f6f18a0ea2b5a295232cd0512600c783707c19c1eadd7743`, identique au rapport. Rejeu complet : 18 cas sur 18, 23 suites sur 23, banc P3 réussi, L2 à 51 couples ; aucune décision `admis` hors certificats Google fictifs.
- **Relecture du code** :
  - route active seulement si `MODE_TEST=1`, base `recette-validation`, objet Coffre de cette base, et les deux valeurs `P3_COMPTES` et `P3_COMPTES_SHA256` présentes ; sinon 404 (ou 503 si la configuration du Worker est elle-même refusée) ;
  - `POST` seul (405 sinon), origine exacte de SIGMA TEST (403), jeton porteur (401), aucun paramètre ni corps (400) ;
  - dans une transaction unique du Coffre : session lue sans purge, propriétaire Direction exigé (403), liste approuvée sinon 409 ; création des trois comptes ensemble, ou 200 sans écriture si les trois existent déjà à l'identique, ou 409 sans écriture en cas d'état partiel ou divergent ;
  - l'empreinte porte sur la suite ordonnée (rôle, adresse) : une permutation des rôles change l'empreinte ; adresses en minuscules, distinctes, jamais propriétaires ; la route générique `POST /comptes` reste refusée ;
  - journal : statut et nombre d'ajouts seulement, sans adresse ni jeton.
- **Essais complémentaires du contrôle** (banc dérivé, hors dépôt), tous sans écriture : base autre que `recette-validation` (503), mode non test (503), propriétaire placé dans la liste (409), rôles permutés sous l'empreinte d'origine (409), adresse en majuscules (409), clé en trop (409), liste partiellement inscrite (409), session expirée (401), `PUT` (405), absence d'origine (403). Inscription conforme : exactement 3 changements SQLite, noms préfixés `[ESSAI]`, droits standards, `Cache-Control: no-store`.
- **Remarques non bloquantes** :
  1. La route est traitée avant l'inventaire fermé L2, comme « Voir comme » : l'ajouter à l'inventaire documenté et au banc L2 pour garder l'inventaire complet.
  2. L'activation demande deux valeurs nouvelles sur `sigma-test` : `P3_COMPTES` en type Secret (adresses), l'empreinte à côté. C'est un changement de configuration soumis à accord ; les deux valeurs restent absentes pendant la fin de L8 sur P2 (route en 404).
  3. Déployer P3 après G-08 et G-03, puisque les preuves L8 se rattachent à `8114dbc` ; refaire ensuite un contrôle rapide de non-régression (G-02 et G-05) sur P3.
  4. Le sort des trois comptes après la recette (conservation ou retrait) n'est pas prévu : il demandera une décision distincte, la route n'offrant pas de retrait.

**22 décembre 2026 · Correctif L2 de P3 (commit `ddd2e86`, par Claude)**

- **Verdict** : favorable ; la remarque 1 du contrôle de P3 (route hors inventaire L2) est **levée**. Les remarques 2 à 4 restent valables.
- **Identité** : bundle `91678632…` ; commit `ddd2e86…`, parent direct `ee3390f`, arbre `d6948c3a…`. Quatre fichiers : `entree-essai.js`, `comptes-p3.js` (export de la condition d'activation), `politique-l2.js`, banc L2. Verrou de dépendances, configurations Wrangler et page source inchangés.
- **Relecture** : `POST /essai/p3/comptes` est déclaré dans `INVENTAIRE_L2` (règle `inscription-p3`). Le Worker lit l'inventaire avant d'appeler le gestionnaire d'inscription ; toute autre méthode sur ce chemin reçoit 404 par le refus L2 si les valeurs d'activation sont absentes, 405 (`Allow: POST`) si elles sont présentes. Le banc L2 exige l'entrée exacte et 404 pour `GET`, `POST` et `OPTIONS` sans activation.
- **Reconstruction et rejeu** (dépendances copiées) : Worker `326b5de4d5ca3fdb45f155901f9aa9d31c537bdcb51f1c31f39f852b496e4f74`, identique au rapport ; 18 cas sur 18, 23 suites sur 23, banc P3 réussi ; aucune décision `admis` hors certificats Google fictifs. Les essais complémentaires du contrôle précédent passent toujours ; ajout : avec activation, `GET`, `PUT`, `DELETE` et `OPTIONS` répondent 405 sans écriture.
- **Remarque mineure** : le banc L2 affiche toujours « 51 couples » ; il compte les routes du code commun, l'entrée P3 étant vérifiée à part (52 entrées dans l'inventaire). À reformuler à l'occasion.
- P3 reste soumis à un accord distinct, après G-08 et G-03 ; référence de déploiement : commit `ddd2e86`, Worker `326b5de4…`.

**22 décembre 2026, 10 h 47 UTC · L8, G-03 clôturé sur P2 (constat du propriétaire, lecture de Claude)**

- Une seule commande écrite depuis le profil Geste, base `recette-validation` ; réponse « [Simulation] D'après les outils : Vous n'avez aucune tâche à faire. »
- Cloudflare : `POST /assistant` à 10 h 47 min 42,719 s UTC, HTTP 200 ; la même invocation porte les deux traces `garde-reseau` (10 h 47 min 42,681 s et 42,719 s UTC), `chemin=/v1/messages`, `decision=simule`. Aucun appel réel à Anthropic.
- Exports chiffrés depuis le profil Mesure, à 10 h 47 min 02,642 s et 10 h 48 min 02,925 s UTC : compteur `simule` cumulé 5 → 6 (+1), entrée et sortie 0 ; `demandes` 1 → 1 ligne.
- Lecture : la variation nulle de `demandes` correspond à +1 ajout − 1 purge déduite. La ligne existante datait d'au moins 60 minutes ; elle a été supprimée par la demande, comme prévu par le script v3. Conforme.
- **G-03 clôturé.** Les deux essais historiques du 18 décembre sont remplacés par cette preuve unique. Identifiant d'invocation et empreintes des exports dans le relevé privé L8.
- Reste ouvert dans L8 : G-08 (rejeu du 23 décembre), G-00 (rattachement), les trois profils (P3, sur accord distinct), le relevé de référence PROD.

**22 décembre 2026 · Script L8 v4 transmis pour relecture** (`securisation/L8/script-p2-v4.md`, rédigé par Claude) : G-03 validé sur P2 ; G-08 ouvert jusqu'au rejeu du 23 décembre ; Actualités sans trace `garde-reseau` attendue ; phase P3 (`ddd2e86`, Worker `326b5de4…4f74`) avec inscription, trois profils réels et rejeu de G-02 et G-05. Non validé.

**23 décembre 2026 · G-08 : deuxième borne initiale manquée (constat du propriétaire)**

- La tâche prévue à 2 h 55 UTC s'est déclenchée à 8 h 44 min 32 s UTC ; aucun état de référence ni export chiffré de la borne initiale. Retard consigné dans le relevé privé L8.
- **G-08 reste ouvert.** Le relevé de 9 h 05 UTC, s'il existe, n'est qu'une preuve partielle. La validation exige les deux relevés de la même matinée et les 72 passages Cloudflare correspondants.
- Proposition de Claude, à relire par Codex et à valider par le propriétaire : avancer la borne initiale à la veille au soir, après la dernière activité utilisateur (par exemple 22 h à Paris). La fenêtre est plus longue mais contient toujours les 72 passages de 3 h 00 à 8 h 55 UTC. Les autres exigences restent : aucun trafic utilisateur dans l'intervalle, comparaison des deux états, comptage créneau par créneau. Le PC n'a alors pas à être réveillé la nuit.

**23 décembre 2026, 9 h 50 · G-08 selon la v5** : script v5 rédigé par Claude (`securisation/L8/script-p2-v5.md`, seul changement : borne initiale la veille au soir). **Relecture de Codex et validation du propriétaire attendues avant 22 h.** Exécution prévue : premier relevé le 23 décembre à 22 h (Paris) depuis Mesure, second le 24 décembre à 10 h 05 (Paris), 72 passages du 24 au matin. Au contrôle de 9 h 49, aucun export correspondant ; verdict en attente.

**23 décembre 2026, 10 h 10 · G-08 : matinée du 23 non exploitable ; v5 validée (décision 134)**

- Borne initiale déclenchée à 9 h 44 (Paris) au lieu de 3 h 55 ; borne finale déclenchée à 10 h 05 min 24 s, mais Chrome Mesure et Cloudflare étaient inaccessibles. Aucun relevé ni export de la matinée ; les 72 passages du 23 décembre ne sont pas vérifiés. Les 72 passages du 22 décembre restent une preuve d'appoint.
- **G-08 reste ouvert.** Le propriétaire a validé la v5 (`0e1ee96`) ; tâches du rejeu actives : 23 décembre à 22 h et 24 décembre à 10 h 05 (Paris).
- Point d'attention : deux tâches programmées ont échoué de suite (déclenchement tardif, puis navigateur et Cloudflare inaccessibles). Faire le relevé de 22 h à la main, ou vérifier qu'il a bien produit son export avant de fermer les profils.

**23 décembre 2026, 21 h 01 UTC · G-08 v5 : borne initiale (constat du propriétaire)**

- État de `recette-validation` relevé depuis Mesure le 23 décembre à 21 h 01 min 14,534 s UTC : 24 tables, 7 lignes ; archivé hors dépôt, consigné dans le relevé privé L8.
- **Export chiffré initial manquant** (champs de phrase secrète vides). Fenêtre Mesure fermée sans déconnexion.
- Des onglets intitulés « SIGNATURE » restaient ouverts dans un autre profil Chrome : destination à confirmer. Si ce sont des pages de SIGMA TEST, leur trafic périodique invalide la fenêtre ; si c'est la production, elles sont sans effet sur `sigma-test`. Le journal Cloudflare de `sigma-test` tranchera.
- Lecture de Claude : pour G-08, aucune écriture n'est attendue. Le relevé d'état (`/essai/etat`) donne déjà le nombre de lignes et une empreinte par table. Si le relevé initial contient bien les 24 empreintes, leur comparaison avec le relevé final suffit à prouver « états identiques » ; l'export chiffré n'apporte alors que le détail des compteurs. Le propriétaire peut décider que G-08 est validable sur cette base, avec l'écart noté. Il faut en plus les 72 passages `arrete-l2` du 24 décembre et l'absence de trafic utilisateur sur toute la fenêtre.
- **G-08 reste ouvert** ; borne finale le 24 décembre à 9 h 05 UTC.

**23 décembre 2026, 23 h 25 · G-08 v5 : borne initiale vérifiée (constat du propriétaire)**

- Le relevé initial (21 h 01 min 14,534 s UTC, profil Mesure) contient 24 tables distinctes, chacune avec son nombre de lignes et son empreinte complète ; total 7 lignes.
- **Conditions de validation de G-08, avec l'écart « export chiffré initial manquant »** :
  1. relevé final du 24 décembre à 9 h 05 UTC : 24 compteurs et empreintes identiques au relevé initial ;
  2. journal Cloudflare de `sigma-test` : 72 passages `arrete-l2`, un par créneau de 5 minutes de 3 h 00 à 8 h 55 UTC ;
  3. aucune requête utilisateur hors relevés sur toute la fenêtre (cela tranche le cas des onglets « SIGNATURE » restés ouverts).
- G-08 reste ouvert jusqu'à ces trois vérifications.

**24 décembre 2026 · G-08 v5 : échec, rejeu nécessaire (constat du propriétaire)**

- **Critère « absence de trafic utilisateur » : échoué**, indépendamment de l'écart sur l'export initial. Le journal de `sigma-test` contient 213 `GET /agenda/evenements` entre la borne initiale (23 décembre, 21 h 01 min 14,534 s UTC) et 9 h 05 UTC le 24 décembre, du 23 à 21 h 01 min 19,287 s au 24 à 9 h 04 min 19,398 s UTC. Origine à établir. Ces requêtes suffisent à invalider la fenêtre.
- **Passages planifiés conformes** : exactement un `arrete-l2` par créneau de 5 minutes, de 3 h 00 min 30,391 s à 8 h 55 min 30,476 s UTC (72) ; aucun doublon ni passage hors créneau ; aucun événement `garde-reseau` sur 24 heures.
- **Relevé final manquant** : la réouverture du profil Mesure a été bloquée par le contrôle automatique ; ni relevé ni export à 9 h 05 UTC. La comparaison des 24 tables est impossible. État initial conservé (24 compteurs, 24 empreintes, 7 lignes).
- Preuves archivées hors dépôt (journal Cloudflare, tableau des 72 créneaux, extrait du trafic). **G-08 reste ouvert et doit être rejoué.**
- Lecture de Claude :
  - 213 requêtes en un peu plus de 12 heures font une requête toutes les 3 à 4 minutes. L'Agenda de la page se rafraîchit toutes les 5 minutes : cela correspond à plus d'une page SIGMA TEST restée ouverte, ou à une page relancée par intermittence. La première requête arrive 5 secondes après le relevé initial.
  - Sur SIGMA TEST, `GET /agenda/evenements` répond 503 sans écriture. La base n'a donc probablement pas changé, mais le critère est formel et il a échoué.
  - Pour trouver l'origine, regarder dans le journal Cloudflare l'agent utilisateur, le pays et la présence d'une session pour ces requêtes. Penser aussi à tout appareil qui afficherait SIGMA TEST : autre profil Chrome, téléphone, tablette, écran mural.
  - Pour le rejeu : fermer toutes les fenêtres de tous les profils et appareils sauf Mesure avant la borne initiale ; vérifier dans Cloudflare, cinq minutes après la fermeture de Mesure, qu'aucune requête n'arrive ; faire les deux relevés à la main.

**24 décembre 2026, 10 h 26 · G-08 : origine du trafic et rejeu (constat du propriétaire)**

- Les 213 requêtes Agenda viennent toutes de la même adresse IP et de Chrome 158 sous Windows ; cookie et autorisation masqués dans l'export, donc session, profil et onglet non identifiables.
- Après la fermeture des onglets SIGMA TEST le 24 décembre, dernière requête à 9 h 19 min 19 s UTC (10 h 19 min 19 s à Paris), puis aucune jusqu'au contrôle de 9 h 24 UTC. Lecture de Claude : des onglets SIGMA TEST sont donc restés ouverts toute la nuit sur ce poste. C'est très probablement le cas des onglets « SIGNATURE » de l'autre profil ; l'origine est établie à ce niveau.
- Fréquence : d'après le propriétaire, après une réponse 503 le planning peut relancer l'appel Agenda à sa mise à jour suivante (une minute) ; 199 des 213 appels sont seuls dans leur minute. Une seule page suffit à expliquer le volume ; plusieurs onglets restent possibles.
- **Rejeu retenu** : bornes le 24 décembre à 22 h et le 25 décembre à 10 h 05 (Paris), relevé manuel à chaque borne depuis Mesure. Cinq minutes après la fermeture de Mesure, contrôle dans Cloudflare qu'aucune requête n'arrive. G-08 reste ouvert si une seule requête hors relevé apparaît.
- Recommandation de Claude : vérifier aussi dans Cloudflare, juste avant le relevé de 22 h, qu'aucune requête n'est arrivée depuis cinq minutes ; si oui, en chercher la source avant de commencer.

**25 décembre 2026 · G-08 v5, rejeu du 24 au 25 décembre : contrôle du journal (captures du propriétaire, lecture de Claude)**

- Bornes : relevé d'état le 24 décembre à 22 h 27 min 11 s UTC ; exports chiffrés à 22 h 29 min 10 s et 22 h 29 min 47 s UTC (empreintes des fichiers `a14708af…9600` et `cd975da2…22d8`) ; relevé final et export le 25 décembre à 15 h 13 UTC (24 tables, 7 lignes, structure `a22e3d62…`, contenu en clair `575ba563…82a8`).
- Journal Cloudflare de `sigma-test` sur la période affichée (du 24 décembre 22 h 29 min 10 s UTC jusqu'à peu avant le relevé de 15 h 13) : **152 événements, 0 erreur** = 8 événements des deux exports de 22 h 29 + 72 passages planifiés × 2 événements. Premier passage à 3 h 00 min 30 s UTC, dernier à 8 h 55 min 30 s UTC, un par créneau de 5 minutes. **Aucune requête utilisateur** ni requête Agenda entre 22 h 29 min 47 s et la fin de la période ; histogramme vide après 9 h 00 UTC.
- **Critères 2 (72 passages) et 3 (absence de trafic) : conformes**, sous deux réserves mineures : confirmer en ouvrant une ligne que le second événement de chaque passage est bien `programme-essai` / `arrete-l2` ; étendre la vue jusqu'au relevé de 15 h 13 min 16 s pour couvrir les dernières minutes.
- **Critère 1 (états identiques) : en attente.** Il faut le texte du relevé d'état de 22 h 27, ou l'empreinte du contenu en clair de l'export de 22 h 29 min 47 s, ou la comparaison faite par le propriétaire après déchiffrement.

**25 décembre 2026 · G-08 v5 : fin de fenêtre couverte**

- Après le dernier passage (8 h 55 min 30,534 s UTC), aucun événement jusqu'au relevé final : `GET /sauvegarde.html` à 15 h 13 min 14,654 s, `GET /essai/etat` à 15 h 13 min 16,473 s, `GET /essai/export` à 15 h 13 min 57,471 s UTC (ouverture de la page de relevé, relevé, export).
- **Critère 3 (aucune requête utilisateur hors relevés) : conforme sur toute la fenêtre**, de 22 h 29 min 47 s UTC le 24 décembre à 15 h 13 min 14 s UTC le 25.
- Reste : le critère 1, comparaison des états. Et, pour le critère 2, la confirmation que la seconde ligne de chaque passage porte bien `arrete-l2`.

**25 décembre 2026 · G-08 v5 : contenu d'un passage vérifié**

- Le détail de l'événement de 8 h 55 min 30,534 s UTC porte `evenement: programme-essai`, `decision: arrete-l2`, déclenchement `scheduled` par la règle `*/5 3-8 * * *`, script `sigma-test`, sur la version P2 en service (identifiants de version, de compte et de trace gardés hors du dépôt).
- **Critère 2 (72 passages `arrete-l2`) : conforme.** Critère 3 : conforme. **Seul reste le critère 1**, la comparaison des états de la base entre 22 h 27 UTC le 24 et 15 h 13 UTC le 25 décembre.

**25 décembre 2026 · G-08 v5 : comparaison des états et clôture**

- Relevés d'état comparés ligne à ligne par Claude, en ignorant la date et la durée : 24 décembre à 22 h 27 min 11,634 s UTC et 25 décembre à 15 h 13 min 16,460 s UTC. **Identiques** : même base, même structure (`a22e3d62…`), mêmes contrôles et repères, mêmes 24 tables avec le même nombre de lignes (7 au total : `conso` 3, `demandes` 1, `sessions` 3), mêmes empreintes de table et de colonnes.
- **Critère 1 (états identiques) : conforme.** Critère 2 (72 passages `arrete-l2`, un par créneau de 3 h 00 à 8 h 55 UTC) : conforme. Critère 3 (aucune requête utilisateur hors relevés, de 22 h 29 min 47 s UTC le 24 à 15 h 13 min 14 s UTC le 25) : conforme.
- Écarts notés : la borne finale a eu lieu à 15 h 13 UTC au lieu de 9 h 05, donc fenêtre plus longue et plus exigeante ; les deux exports chiffrés n'ont pas été déchiffrés pour ce contrôle, la comparaison reposant sur les relevés d'état.
- **G-08 validé sur P2** (rejeu v5, 24-25 décembre 2026), sous réserve de l'accord du propriétaire.

**25 décembre 2026, 16 h 30** : G-08 validé par le propriétaire (décision 135).

**25 décembre 2026 · G-00 : clôture proposée avec preuve incomplète (lecture de Claude)**

- **Établi** : connexion du profil Mesure le 21 décembre à 10 h 12 min 09,050 s UTC (`POST /connexion`), confirmée par le propriétaire ; relevé d'état de référence à 10 h 12 min 37,398 s UTC le même jour (24 tables, 7 lignes, structure `a22e3d62…`). Le relevé de 9 h 56 UTC est écarté : il précède cette connexion.
- **Établi** : la sauvegarde chiffrée du 18 décembre est retrouvée et son empreinte vérifiée. Elle est antérieure à la session Mesure.
- **Non prouvé** : aucun export chiffré du 21 décembre n'a été retrouvé. Le contenu de la base au moment du relevé de référence n'est donc pas conservé ; seuls ses compteurs et ses empreintes le sont. Le code de réponse de la connexion n'a pas été vérifié.
- **Conséquence** : la sauvegarde du 18 décembre ne permet pas de revenir à l'état exact du 21 décembre. G-00 n'est pas déclaré conforme ; il est proposé de le clore comme **non prouvé**, sans rejeu.
- **Pour la suite** : avant toute nouvelle séance, faire l'export chiffré juste après le relevé de référence, depuis la même session.
