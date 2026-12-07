# Migration A4 à A6 dans SIGMA TEST — journal des étapes

Tenu par l'agent de développement. Procédure complète : `../procedures/recette-migration-sigma-test.md`. Les empreintes sont abrégées à huit caractères ; les états complets ne sont pas déposés (dépôt public). Heures en UTC.

Production pendant toute la procédure : `main` = `4d3aba7`, dernier déploiement le 1er décembre à 18 h 27, aucune Pull Request fusionnée. Contrôlée avant et après chaque déploiement.

## Étape préalable — déploiement n° 1 sexies (6 décembre) — CLOS

- **Version** : `ae9ce4a` (outils de recette version 6 ; le fichier de configuration de test exige les quatre secrets). Base : `principal` (`79e543bc`).
- **Déploiement** : terminé à 17 h 29 min 01 s ; tests automatiques 20 sur 20.
- **États** : avant 17 h 26 min 03 s, après 17 h 39 min 41 s. Seules les lignes « Outils » (5 → 6) et « Date » diffèrent. 24 tables, 42 lignes, 163 empreintes de colonnes identiques, structure `a22e3d62`, tables vides `2b7163f3`, cinq contrôles et le repère à 0.
- **Secrets** : la clé des empreintes a traversé le déploiement à l'identique ; quatre secrets de type Secret confirmés à l'écran par le propriétaire après le déploiement.
- **Avis des agents Qualité, Sécurité, Maintenance** : conforme avec réserves.
- **Réserves** : le garde-fou vérifie la présence des secrets par leur nom, pas leur type ; la cause de l'incident 18 reste non établie ; « version 6 » ne distingue pas `ae9ce4a` de ses deux versions précédentes ; deux lectures sont deux photographies.
- **Clôture** : validée par le propriétaire le 6 décembre.

## Étape 3 — déploiement n° 2 : version ancienne sur une base neuve (6 décembre)

- **Version** : `c1bad0b` (contenu identique à `64e0597` : code de la production `4d3aba7` + support d'essai ; serveur de données identique à celui de la production, octet pour octet). Base : `recette-a4`.
- **Déploiement** : autorisé par le propriétaire ; terminé à 17 h 50 min 19 s. Cette version n'a pas de contrôle de tests sur GitHub (absent du code de la production) : test local `node tests/lancer.mjs`, 1 sur 1, juste avant.
- **Secrets** : quatre secrets de type Secret, `BASE_ESSAI = recette-a4`, `MODE_TEST = 1`, confirmés à l'écran par le propriétaire.
- **État de 18 h 03 min 21 s** : base `recette-a4` (`a977bbaa`, différente de `79e543bc`) ; structure `16f3797b` ; 20 tables, 2 index, 3 lignes (sessions 1, demandes 1, consommation 1) ; 17 tables vides sur 17 à `2b7163f3` (même clé) ; cinq contrôles à 0 ; repère « null » et aucune numérotation, normaux pour cette version (tables concernées absentes ou jamais remplies).
- **Structure** : recréée par exécution du code ancien par l'agent Qualité — même empreinte de structure, mêmes 113 colonnes dans le même ordre. Les quatre tables nouvelles et les colonnes `taches.genre` et `an_factures.suivi` sont absentes, comme attendu.
- **Ligne de consommation** : une question posée à l'assistant entre la connexion et la lecture (un appel à l'IA sur la clé de test), très probablement le bouton « Tester » des réglages de connexion. Déduit du code et des empreintes (certitude élevée, non lu). **Écart à la règle « aucune question à l'IA pendant A2 à A6 », noté.** Ma première explication (briefing de l'accueil payé puis non gardé) était fausse et a été corrigée par le contrôle Qualité.
- **Avis des agents** : Qualité conforme avec une réserve ; Sécurité conforme avec réserves ; Maintenance conforme.
- **Réserves** :
  1. Une valeur erronée de `BASE_ESSAI` n'est pas refusée par le serveur : elle retombe en silence sur la base `principal`. Parade : lire la ligne « Base : » de chaque état ; un test bloque une mauvaise valeur dans le fichier.
  2. Le traitement programmé écrira dans la base en service dès 3 h : tout doit être terminé, retour à la base d'origine compris, avant 2 h.
  3. L'ouverture de l'accueil avec une session fait préparer le briefing du jour : un appel à l'IA et des écritures (briefings, réglages, consommation).
  4. La preuve que la base `principal` n'a pas bougé sera apportée au retour (étape 8).
- **Retour sécurisé** : prêt, non publié (contenu de `ae9ce4a`, sans `BASE_ESSAI`) ; la base `recette-a4` resterait stockée.

## Étape 4 — données fictives dans la base ancienne (6 décembre) : état E1, référence avant migration

- **Version en service** : `c1bad0b`. Base : `recette-a4` (`a977bbaa`).
- **Fait par le propriétaire** : données fictives d'essai chargées depuis l'accueil, puis conducteur et facture fictifs depuis la page de sauvegarde ; état lu à 18 h 36 min 42 s.
- **État E1** : même base, même structure `16f3797b`, 20 tables, 2 index, **19 lignes** : listes partagées 5, tâches 2, journal 1, comptes 1, factures 1, fichiers 2, historique des factures 1, briefings 1, réglages 1, consommation 2, sessions 1, demandes 1. Sessions et demandes : empreintes inchangées depuis 18 h 03 (aucune nouvelle question à l'assistant). 8 tables vides à `2b7163f3`. Cinq contrôles à 0. Numérotation : historique des factures 1, journal 1, tâches 2. Aucun doublon.
- **Rejeu indépendant** (agent Qualité, code ancien exécuté en mémoire) : mêmes 19 lignes table par table, même structure ; aucune table ni ligne en trop.
- **Deuxième appel à l'IA de la soirée** : le briefing préparé à l'ouverture de l'accueil (annoncé au propriétaire avant le chargement). Données envoyées : faits de la base fictive et météo ; ni mail, ni agenda, ni ProGBat (verrou d'essai). Écart à la règle « aucune question à l'IA », noté ; coût : un appel sur la clé de test.
- **Données** : toutes fictives (libellés `[ESSAI]`, adresse en `example.com` que personne ne peut ouvrir, montants inventés). La base de test contient l'adresse de connexion du propriétaire (auteur des écritures) : aucun export de cette base ne doit être déposé ici.
- **Avis des agents** : Qualité conforme avec réserves mineures ; Sécurité conforme avec réserves ; Maintenance : prêt.
- **Limites de E1 comme base « comme en production »** : 8 tables restent vides (agenda, fiches et règles analytiques, avis, idées, photos, préférences, propositions) ; deux tâches et une facture seulement, peu variées ; la structure de la vraie production n'est pas lue (elle est déduite de son code, identique octet pour octet). E2 prouvera la conservation des données, pas le bon affichage (essais à l'écran à part).

## Préparé pour l'étape 5 — déploiement n° 3 (NON lancé, en attente de l'autorisation du propriétaire)

- **Version préparée** : `50725eb` = contenu de `ae9ce4a` + deux lignes dans le fichier de configuration de test (`BASE_ESSAI: "recette-a4"` et son commentaire) ; suite directe de `c1bad0b`. Tests 20 sur 20, contrôles de l'interface et des secrets conformes, construction à blanc conforme (trois agents).
- **Retour sécurisé préparé** : `3e0f0fd` (contenu de `ae9ce4a`, sans `BASE_ESSAI`).
- **État E2 attendu** (rejoué en mémoire par les agents Qualité et Maintenance) : même base ; structure `a22e3d62` (celle de la base `principal`) ; 24 tables, 6 index, 19 lignes ; quatre tables nouvelles vides ; deux colonnes nouvelles en dernière position (`taches.genre`, `an_factures.suivi`) ; seules les empreintes de table de `taches` et `an_factures` changent ; les 113 empreintes de colonnes existantes restent identiques ; repère de `null` à 0 ; numérotation inchangée.

## Étape 5 — déploiement n° 3 : la migration (6 décembre)

- **Décision du propriétaire (18 h 49)** : report exceptionnel de la correction P11 pour terminer A4 à A6 ; elle devra être réalisée et testée avant toute nouvelle recette sur une seconde base. Autorisation du seul déploiement n° 3.
- **Version** : `50725eb` (contenu de `ae9ce4a` + réglage `BASE_ESSAI: "recette-a4"`, deux lignes dans un seul fichier), suite directe de `c1bad0b`. Base : `recette-a4`.
- **Déploiement** : terminé à 18 h 50 min 26 s ; tests automatiques réussis à 18 h 50 min 02 s.
- **Production** : `main` `4d3aba7` à 18 h 49 et à 18 h 50, dernier déploiement de production du 1er décembre, aucune Pull Request fusionnée.
- **État E2** (18 h 52 min 21 s, page de sauvegarde ouverte directement, lu après la fin de la construction), comparé à E1 :
  - même base `a977bbaa` ; structure `a22e3d62`, identique à celle de la base `principal` ; 24 tables, 6 index, **19 lignes** ;
  - quatre tables nouvelles, vides, à `2b7163f3` (pièces administratives 17 colonnes, leur historique 7, alertes 17, leur historique 7) ;
  - deux colonnes ajoutées en dernière position : `taches.genre` (même empreinte que dans `principal`) et `an_factures.suivi` (même empreinte que `comptes.droits`, soit la valeur par défaut) ;
  - **113 colonnes anciennes sur 113 identiques** (nom, position, empreinte) ; 18 tables anciennes sur 20 identiques en lignes et en empreinte ; seules `taches` et `an_factures` changent d'empreinte de table, du fait de la colonne ajoutée ;
  - sessions, demandes, consommation, briefings, réglages, journal : identiques (aucune reconnexion, aucune question à l'IA, accueil non ouvert) ;
  - cinq contrôles à 0 ; repère de `null` à 0 ; numérotation inchangée ; aucun doublon ;
  - mêmes noms et même ordre de tables et de colonnes que `principal` (163 colonnes).
- **A4, partie base : conforme** pour les trois agents (Qualité : E2 réel égal à E2 rejoué ; Maintenance : prévision tenue en tout point ; Sécurité : clé et adresses autorisées conservées).
- **Réserves** : la troisième colonne annoncée par la procédure (`adm_pieces.retenue`) est dans une table neuve et vide, sa valeur par défaut n'est pas observable — deux colonnes sur trois sont prouvées ; jeu de données petit ; l'état prouve la conservation, pas l'affichage ; l'état ne dit pas s'il y a eu une tentative de démarrage échouée puis relancée (journaux Cloudflare non lisibles par l'agent).
- **Suite pour A4 et A5** (faite, voir plus bas) : constats du propriétaire à l'écran (tâches et facture anciennes ouvertes ; fiche du conducteur marquée « tous les chantiers, à confirmer »), en lecture seule.

**Décision du propriétaire (19 h 06) sur la réserve ci-dessous : option n° 1** — aucun accès automatique aux chantiers sans autorisation explicite de la Direction ; correction obligatoire avant la mise en production (décision 50, tâche 1.11). **Autorisations données (19 h 06)**, sous réserve de la conformité des constats à l'écran et de l'état de référence : n° 4 `8f37c7e`, puis n° 5 `8feeaa0` seulement si l'état après le n° 4 est strictement conforme ; le n° 6 reste soumis à une autorisation distincte.

### Réserve de sécurité sur A5, à trancher avant toute mise en production (S-A5)

Relevée par l'agent Sécurité, vérifiée dans le code par l'agent de développement.

- En production (`4d3aba7`), la gestion analytique exige le droit « finances » : un conducteur n'y a aucun accès.
- Dans la version à publier (`ae9ce4a`), le profil Conducteur reçoit d'office le droit d'avis analytique, et un compte ancien sans périmètre enregistré est traité comme « tous les chantiers, hérité, à confirmer ».
- Conséquence : le jour de la mise en production, **un conducteur déjà en place obtiendrait, sans aucun geste de la Direction, la lecture des lignes de factures et de leurs montants hors taxes sur tous les chantiers**, et l'ouverture du fichier d'origine des factures entièrement affectées à des chantiers. C'est un accès nouveau, au périmètre le plus large, alors que la décision 36 dit « les comptes existants gardent leur accès actuel » et « tous les chantiers = permission explicite de la Direction ».
- Ce qui ne s'élargit pas : suivi administratif (refusé, testé), alertes administratives et analytiques, marchés, budgets, frais généraux.
- Signalement actuel à la Direction : une mention orange dans la liste des comptes et un message dans la fiche ; ni alerte, ni bandeau, ni ligne de journal.
- Aucun test ne compare les droits d'un compte ancien avant et après migration ; un test fige même le comportement élargi comme attendu.
- **Sans effet sur la recette de ce soir** (compte fictif, adresse que personne ne peut ouvrir, données fictives). **Bloquant pour la mise en production tant que le propriétaire n'a pas tranché.** Options : (1) compte ancien sans périmètre enregistré = aucun chantier en analytique jusqu'à confirmation — personne n'est bloqué, puisque l'accès n'existait pas ; (2) garder le comportement avec un accord écrit et une alerte Direction tant qu'un compte reste « à confirmer » ; (3) enregistrer les fiches des conducteurs juste après la publication, sans changement de code.

## Fin de A4 et A5 à l'écran, état de référence, déploiement n° 4 (6 décembre)

- **Constats du propriétaire à l'écran** (version `50725eb`, lecture seule) : conformes. Les deux tâches fictives présentes et non cochées ; la facture ESSAI-001 s'ouvre, 1 000 € hors taxes, deux lignes de 600 € et 400 €, historique « Importée » ; le conducteur fictif porte la mention orange « tous les chantiers, à confirmer » (A5 : comportement constaté ; il sera corrigé avant la mise en production, décision 50).
- **Réserve du propriétaire** : le montant toutes taxes de la facture n'est pas affiché à l'écran. À examiner (affichage voulu ou défaut) ; sans effet sur la conservation des données (empreinte de `total_ttc` identique avant et après migration).
- **État de référence R0** (19 h 22 min 22 s) : identique à E2 ligne pour ligne, hors la date. Les consultations à l'écran n'ont rien écrit dans la base.
- **Déploiement n° 4** (A6, premier passage) : `8f37c7e`, même contenu que `50725eb` (écart vide), autorisé par le propriétaire. Construction réussie à 19 h 28 min 16 s ; tests automatiques réussis à 19 h 28 min 14 s. Cloudflare reconstruit bien sur une version sans changement de contenu. Production : `main` `4d3aba7` à 19 h 27 et à 19 h 28, inchangée.
- **État après le n° 4** (19 h 31 min 29 s, lu après la fin de la construction) : **identique à R0 ligne pour ligne, hors la date** — même base, même structure, 24 tables, 19 lignes, toutes les empreintes de tables et de colonnes, contrôles à 0, numérotation inchangée.
- **Déploiement n° 5** (A6, second passage) : `8feeaa0`, même contenu que `50725eb` (écart vide), lancé selon l'autorisation conditionnelle du propriétaire, la condition étant remplie. Construction réussie à 19 h 33 min 06 s ; tests automatiques réussis à 19 h 33 min 04 s. Production : `main` `4d3aba7` à 19 h 32 et à 19 h 33, inchangée.
- **État après le n° 5** (19 h 35 min 00 s, lu après la fin de la construction) : **identique à R0 ligne pour ligne, hors la date**. **A6 côté base : la migration rejouée deux fois ne change rien** (ni structure, ni contenu, ni doublon).

## Étape 8 — déploiement n° 6 : retour à la base d'origine (6 décembre)

- **Autorisation du propriétaire (19 h 35)**, sous réserve de la conformité stricte de l'état après le n° 5 (remplie) ; conservation intégrale de la base `recette-a4` demandée.
- **Version** : `b19ce34`, contenu identique à `ae9ce4a` (écart vide), sans le réglage `BASE_ESSAI` ; suite directe de `8feeaa0`. Aucune suppression ni renommage de classe dans la configuration : la base `recette-a4` reste stockée, elle n'est simplement plus ouverte.
- **Déploiement** : construction réussie à 19 h 36 min 31 s ; tests automatiques réussis à 19 h 36 min 30 s. Production : `main` `4d3aba7` à 19 h 35 et à 19 h 36, inchangée.
- **État de la base `principal` après retour** (20 h 01 min 17 s, après reconnexion du propriétaire), comparé à celui de 17 h 39 min 41 s : même base `79e543bc`, même structure `a22e3d62`, 24 tables, 6 index ; **une seule table diffère : `sessions`, 1 → 2 lignes** (la reconnexion ; les deux sessions portent la même adresse) ; total 42 → 43 ; les 23 autres tables ont la même empreinte, pièces administratives, historique, tâches, listes partagées, briefings, consommation, demandes et réglages compris. **La base d'origine n'a rien reçu de la soirée.**
- **Secrets après le retour** : capture Cloudflare transmise par le propriétaire au contrôleur externe (quatre secrets chiffrés, `BASE_ESSAI` absent, `MODE_TEST` à 1), citée dans `controle-independant.md` ; non vue par l'agent de développement.
- **État final de SIGMA TEST** : contenu de `ae9ce4a`, base `principal`, comme avant la soirée. La base `recette-a4` reste stockée (aucune suppression ni renommage dans la configuration), inaccessible tant que `BASE_ESSAI` n'est pas réglé ; elle contient l'adresse de connexion du propriétaire et une session valable 30 jours : jamais d'export dans ce dépôt, réouverture seulement sur accord du propriétaire et après correction de P11.

## Rapport final A2 à A6 (6 décembre, 20 h 30)

### Verdicts

| Essai | Verdict | Preuve |
|---|---|---|
| A2 | Réussi, clos (4 décembre) | Données fictives constatées à l'écran ; dénombrement confirmé par les états |
| A3 | Réussi, clos (4 décembre) | Structure, cinq contrôles et repère à 0 ; une écriture réelle ne change que deux colonnes et ajoute une ligne d'historique. Les contrôles sur les factures, sans objet le 4, sont à 0 sur une base qui contient une facture et ses deux fragments (états E1 à R2) |
| A4 | Réussi avec réserves | E1 → E2 : 19 lignes conservées, 113 colonnes anciennes sur 113 identiques, quatre tables nouvelles vides, deux colonnes ajoutées à leur valeur par défaut, structure égale à celle de `principal` ; tâches et facture anciennes ouvertes à l'écran par le propriétaire |
| A5 | **Constaté, non validé — à rejouer après la tâche 1.11** | Mention « tous les chantiers, à confirmer » vue à l'écran, mais ce comportement est un élargissement de droits (réserve S-A5) que la décision 50 interdit ; les droits réels du conducteur n'ont pas pu être essayés (compte fictif sans connexion possible) |
| A6 | Réussi avec réserves | R0 = R1 = R2 hors la date ; même contenu publié trois fois (`50725eb`, `8f37c7e`, `8feeaa0`) ; le démarrage de la base ne contient aucune écriture de ligne |
| Retour | Réussi | `principal` identique à 17 h 39, une session de plus |

Production : `main` `4d3aba7` avant et après chacun des six déploiements ; dernier déploiement de production le 1er décembre à 18 h 27 ; aucune Pull Request fusionnée ; aucune construction du Worker de production sur les versions de `sigma-test` ; historique de `sigma-test` linéaire, aucune poussée forcée.

### Avis

- Agents Qualité, Sécurité, Maintenance sur la fin de la procédure (n° 4, 5, 6 et retour) : conforme avec réserves.
- Contrôleur indépendant interne (agent n'ayant participé à aucune étape) : **favorable avec réserves** ; il recommande de ne pas déclarer la recette close avant correction des écarts documentaires ci-dessous (faite dans cette version) et rappelle que A5 n'est pas validé.
- Contrôleur externe : avis favorables étape par étape, avec réserves, dans `controle-independant.md`. Sa dernière demande (comparaison des empreintes de `principal` avec l'état complet de 17 h 39) est satisfaite ci-dessus : une seule table diffère.

### Écarts à la procédure ou aux conditions du propriétaire

1. **Deux appels à l'IA pendant la migration** (règle : aucun) : une question à l'assistant avant 18 h 03 (origine exacte déduite, non prouvée) et le briefing de l'accueil avant 18 h 36 (annoncé au propriétaire avant le chargement). Tous deux dans `recette-a4`, sur la clé de test. Incident 19.
2. **Contrôle par les trois agents** : les déploiements n° 5 et n° 6 ont été lancés sur la seule comparaison ligne à ligne faite par l'agent de développement (condition « strictement conforme » posée par le propriétaire), avant l'avis des trois agents sur les n° 4 et 5 ; leurs avis ont été rendus ensuite, en une fois, et sont conformes.
3. **Secrets à l'écran après chaque déploiement** : consignés après les n° 1 sexies et 2 ; non consignés après les n° 3, 4 et 5 (preuve indirecte seulement : l'état s'affiche et l'empreinte des tables vides reste `2b7163f3`, donc la clé d'état et la liste d'adresses fonctionnent) ; après le n° 6, par la capture citée plus haut.
4. **État de 18 h 03** : la procédure attendait une base « toutes tables vides » ; elle portait trois lignes (session, demande, consommation). L'écart a été expliqué et la procédure poursuivie avec le feu vert donné au propriétaire, sans décision écrite de sa part sur cet écart précis.
5. **Documentation en retard pendant la soirée** : tableau de suivi et journal de la procédure arrêtés au n° 3 jusqu'à cette mise à jour.
6. **Adresse personnelle dans les métadonnées du dépôt public** : les dépôts faits par le contrôleur externe via le compte du propriétaire portent son adresse personnelle comme auteur. À décider par le propriétaire (adresse « noreply » de GitHub pour la suite ; réécrire l'historique serait une autre décision).

### Réserves ouvertes

| Réserve | Niveau | Où |
|---|---|---|
| S-A5 : accès analytique nouveau pour un conducteur déjà en place (lignes, montants hors taxes **et toutes taxes** des factures entièrement sur ses chantiers, fichier d'origine) | **Bloquant pour la production** | Décision 50, tâche 1.11 ; A5 à réécrire et à rejouer |
| P11 : repli silencieux sur la base `principal` ; le chargeur général de données fictives écrit dans la base en service quelle qu'elle soit | Avant toute nouvelle recette sur une seconde base | Décision 51, tâche 1.12 |
| P7 : exemples intégrés envoyés à l'IA | Prioritaire | Tâche 1.10 |
| Branche `main` non protégée sur GitHub | Avant la mise en production | Tâche 1.4 |
| Montant toutes taxes non affiché dans la gestion analytique : conforme au code et identique en production (tout y est en hors taxes) ; la valeur est conservée. Évolution à décider par le propriétaire | Mineur | P12 |
| Cause de l'incident 18 non établie ; type des secrets vérifiable seulement à l'écran ; échec d'un déploiement quand un secret manque jamais essayé | À surveiller | Incident 18 |
| Journaux Cloudflare non lus (« aucune erreur au démarrage » est déduit de ce que l'état s'affiche) ; l'état ne porte pas l'identifiant de la version déployée | Limite de preuve | — |
| `adm_pieces.retenue` : présence prouvée, valeur par défaut non observable (table neuve et vide, comme elle le sera en production) | Mineur | — |
| Fichier d'origine de la facture non ouvert après migration ; aucun essai d'affichage aux trois tailles | À faire dans la suite de la recette | Parties C à H |
| Nom de personne dans l'adresse de SIGMA TEST écrite dans le dépôt ; un prénom cité en exemple dans le code de l'assistant en production, à vérifier | Mineur, à trancher | P13 |

### Ce que cette recette ne prouve pas

- Rien sur la vraie base de production : sa structure est déduite de son code, ses données réelles et son volume n'ont pas été éprouvés.
- La migration n'a porté que sur 19 lignes : deux tâches, une facture, un compte ; 8 tables vides.
- La sauvegarde chiffrée est une copie vérifiée, pas une restauration prouvée (partie B).
- Les parties B à I (55 essais) restent à faire.
- La version éprouvée (`ae9ce4a`) est la tête de la Pull Request n° 5 plus les outils d'essai : le dossier de mise en production devra nommer la version exacte proposée.
- Deux lectures sont deux photographies.

### Consommation dans SIGMA TEST ce soir (pour le bilan du 9 décembre)

Deux appels à l'IA (une question à l'assistant, un briefing), six déploiements ce soir, douze au total sur `sigma-test` depuis sa création. Nombre d'unités de texte et coût non mesurables depuis les états.

## Réponses à l'avis du contrôleur indépendant (déposé le 6 décembre, 18 h 37 et 18 h 38)

1. **Repli silencieux de la sélection de base** : réserve retenue et inscrite comme défaut **P11** (`../points-a-traiter.md`). Proposition faite au propriétaire : ne pas corriger ce soir. Motifs : la correction changerait la version à éprouver (le n° 3 doit être la version actuelle, à la seule différence du réglage de base) ; la valeur du fichier préparé a été vérifiée caractère par caractère par l'agent Sécurité ; un test refuse toute autre valeur ; le n° 2, de même montage, a bien ouvert `recette-a4`. Parade : après chaque déploiement, la page de sauvegarde est ouverte directement et la ligne « Base : » est lue avant toute écriture. La décision appartient au propriétaire.
2. **Chargeur général de données fictives** : il n'est pas limité à `recette-a4` (il écrit dans la base en service). L'état de 18 h 03, lu avant le chargement, disait `recette-a4` ; l'état E1 montre les lignes dans `recette-a4`. La preuve complète que `principal` n'a rien reçu viendra au retour (étape 8).
3. **Origine de la première ligne de consommation** : d'accord, c'est une déduction (code + empreintes), non une preuve ; aucune action précise n'est attribuée au propriétaire.
4. **Limite horaire** : 2 h UTC = 3 h à Paris ; le traitement programmé commence à 3 h UTC. Marge d'une heure. Si le propriétaire doit s'arrêter, le retour à la base d'origine est publié avant, même si A6 n'est pas terminé.
5. **Demandes pour le n° 3** (colonnes existantes, fragments de fichier, droits du conducteur) : la comparaison E1 → E2 portera sur les 113 empreintes de colonnes et sur la table des fichiers ; les droits du conducteur sont l'objet de A5 (lecture de sa fiche à l'écran).

## Demandes de contrôle au contrôleur indépendant

1. Étape préalable et étape 3 ci-dessus : les conclusions sont-elles justifiées par les preuves citées ? Une réserve manque-t-elle ?
2. Réserve 1 de l'étape 3 (repli silencieux sur `principal`) : faut-il la corriger avant de poursuivre, ou la parade suffit-elle pour cette soirée ?
3. Réserve S-A5 ci-dessus : l'analyse est-elle exacte (comparer `serveur/src/analytique.js` sur `main` et `serveur/src/comptes.js`, `serveur/src/analytique.js` sur `sigma-test`) ? Quelle option recommandez-vous ?
4. Écart entre la production et la version ancienne : `git diff main sigma-test` au moment de l'étape 3 doit se limiter au support d'essai (14 fichiers) et laisser `serveur/src/coffre.js` identique.

## Suites (6 décembre, 21 h 26)

- **Rapport validé par le propriétaire, avec les réserves identifiées ; cette validation ne vaut pas autorisation de mise en production.**
- Secrets confirmés à l'écran par le propriétaire après le n° 6 : quatre secrets présents et chiffrés, `BASE_ESSAI` absent, `MODE_TEST` à 1.
- Montant toutes taxes : l'affichage hors taxes est conservé pour le moment (P12 sans suite).
- Base `recette-a4` : conservation intégrale confirmée.
- **Règle pour les prochaines recettes** : les contrôles des agents sont faits **avant** chaque déploiement, pas après ; les secrets sont relus à l'écran et consignés après chaque déploiement ; aucun appel à l'IA pendant une migration (la page de sauvegarde est ouverte directement).
- Tâche 1.11 ouverte : branche `droits-analytiques-conducteurs`, version `e000c26` (suite de la Pull Request n° 5). Contrôles Qualité, Sécurité et Maintenance en cours ; aucun déploiement demandé.

### Tâche 1.11 — état au 6 décembre, 23 h (aucun déploiement demandé)

- **Version à contrôler : `5d64322`**, branche `droits-analytiques-conducteurs` (elle remplace `e000c26`). Comparer à `securite-chantiers-alertes`, `f09cd93`.
- Ce que la version fait : un conducteur créé par la version de production n'a aucun chantier ; sans chantier, la gestion analytique lui répond 403 (liste, fichier d'origine, historique, toutes les actions) et la page ne la lui propose pas ; le suivi administratif et les alertes de chantier lui restent fermés ; seule une fiche enregistrée par la Direction, avec le choix écrit en toutes lettres, ouvre un ou plusieurs chantiers ; une demande qui ne porte pas ce choix (page restée ouverte, désactivation) le conserve et ne peut pas l'élargir.
- Contrôles des agents, faits avant toute demande de déploiement : Sécurité — premier passage sur `e000c26` : quatre défauts à corriger, tous corrigés dans `5d64322` ; second passage sur `5d64322` : favorable, aucun défaut bloquant. Qualité et Maintenance : favorables sur `e000c26` (essai de bout en bout sur une base créée par le code de `main`, interface dans un navigateur aux trois tailles) ; **non refaits sur `5d64322`**.
- Points mineurs ouverts : une demande dont le choix est mal formé est ignorée au lieu d'être refusée ; l'adresse n'est pas exigée comme texte avant la lecture de la fiche ; aucun rappel à la Direction autre que la mention orange.
- Question ouverte, hors décision 50 : les droits d'office nouveaux d'une Secrétaire déjà en place (point S-SEC de `../points-a-traiter.md`).

### Demande de contrôle au contrôleur indépendant — tâche 1.11

Version à contrôler : branche `droits-analytiques-conducteurs`, **`5d64322`** (comparer à `securite-chantiers-alertes`, `f09cd93`). Fichiers : `serveur/src/comptes.js` (`porteeAnalytique`, `chantiersPermis`, `compteDe`, `validerCompte`), `serveur/src/analytique.js` (`exigerAcces`, `ACTIONS_ENSEMBLE`, `factureVisible`), `serveur/src/index.js` (route des comptes), `index.html` (fiche d'un compte), `serveur/tests/comptes-anciens.test.mjs`. Questions : un compte Conducteur créé par la version de production (`main`) peut-il encore lire, après migration et sans geste de la Direction, une facture, un fichier, un historique, une pièce de chantier ou une alerte ? Un chemin a-t-il été oublié (assistant, briefing, listes partagées) ? Les tests couvrent-ils les accès directs ? Le point S-SEC est-il fondé ?

## Décisions du 7 décembre et versions à contrôler (aucun déploiement demandé)

Décisions du propriétaire (52 à 55 dans `../decisions.md`) : aucun nouveau droit automatique pour les comptes déjà en place, secrétaires comprises ; permissions nouvelles accordées une par une par la Direction ; alerte de la Direction, sans doublon, dans les notifications et le briefing ; conducteurs : aucune alerte sur un chantier non autorisé, tâches personnelles et communications directes conservées ; dépôt public provisoirement, compte et branches à sécuriser.

| Lot | Branche | Version | Base de comparaison | Tests |
|---|---|---|---|---|
| Permissions (tâche 1.11) | `droits-analytiques-conducteurs` | **`f0d9cca`** | `securite-chantiers-alertes`, `f09cd93` | 18 sur 18 |
| Base d'essai stricte (tâche 1.12, P11) | `essai-base-stricte` | **`05b3414`** | `sigma-test`, `b19ce34` | 20 sur 20 |
| Version candidate pour SIGMA TEST (les deux lots réunis) | `essai-candidat` | **`4a8c546`** | `sigma-test`, `b19ce34` | 21 sur 21 |

Aucune de ces branches ne déclenche de déploiement ; `main` (`4d3aba7`) et `sigma-test` (`b19ce34`) sont inchangées.

Ce que fait le lot permissions :
- dix permissions nouvelles, aucune donnée d'office à un profil : consultation, importation, affectation, avis technique, validation analytique, validation comptable, autorisation de paiement, suppression (analytique) ; suivi administratif des chantiers ; communication. « Personnel » et « prorata » n'ont pas encore de fonction dans le code : leur permission sera créée avec elles, sans réglage d'office ;
- un compte déjà en place garde exactement ses droits d'origine (test : la table des droits d'origine est comparée à celle de la production) ;
- le droit d'origine « administratif » n'ouvre plus le suivi des pièces de chantier, qui a sa propre permission ;
- un compte reste « à configurer » tant que la Direction n'a pas enregistré sa fiche avec la page actuelle ; une page plus ancienne restée ouverte ne peut ni accorder ni retirer une permission nouvelle, ni noter une décision ; la page actuelle ne peut pas enregistrer à partir d'un écran périmé (remarque du contrôleur indépendant sur la concurrence) ;
- alerte de la Direction : une par compte actif à configurer, close dès l'enregistrement ; rappel d'une ligne dans le briefing de la Direction, en nombres par profil, sans nom ni adresse.

### Demande de contrôle au contrôleur indépendant — versions du 7 décembre

1. `f0d9cca` : un compte créé par la version de production (conducteur, secrétaire, chef) obtient-il encore, sans geste de la Direction, un accès qu'il n'avait pas ? Fichiers : `serveur/src/comptes.js` (`DROITS`, `NOUVEAUX`, `aConfigurer`, `validerCompte`, `compteDe`), `serveur/src/analytique.js`, `serveur/src/suivi.js`, `serveur/src/alertes.js`, `serveur/src/proactif.js`, `serveur/src/index.js` (route des comptes), `serveur/src/modele.js` (outils de l'assistant), `serveur/tests/comptes-anciens.test.mjs`.
2. Le contrôle d'écran périmé répond-il à votre remarque sur la concurrence ?
3. `05b3414` : le repli silencieux sur la base d'origine est-il fermé partout (requêtes, racine, traitement programmé) ?
4. `4a8c546` : la réunion des deux lots est-elle fidèle (un conflit résolu à la main dans la table des routes de `serveur/src/index.js`) ?

## Rapport consolidé des contrôles — version candidate `4a8c546` (7 décembre)

Aucun déploiement. `main` `4d3aba7` et `sigma-test` `b19ce34` inchangées. Les trois agents ont travaillé en lecture seule sur des extractions de `f0d9cca` (lot permissions), `05b3414` (lot P11) et `4a8c546` (version candidate, qui réunit les deux).

### Résultats des tests

| Contrôle | Lot permissions `f0d9cca` | Lot P11 `05b3414` | Candidate `4a8c546` |
|---|---|---|---|
| Tests automatiques | 18 sur 18 (trois agents) | 20 sur 20 | 21 sur 21 (trois agents) |
| Contrôle de l'interface | conforme | — | conforme |
| Contrôle des secrets | conforme, 0 secret | — | conforme, 0 secret |
| Construction sans publication | conforme | — | conforme, configuration de production et de test |
| Altérations volontaires (Qualité) | 35, toutes détectées sauf une branche de message non testée | 3, détectées sauf le champ « base » de la réponse | 38 |
| Comparaison production / candidate sur une base créée par le code de production (Qualité) | — | — | 283 appels, six comptes |
| Sondes par les vraies routes (Sécurité) | chaque permission seule sur 23 actions analytiques, 11 du suivi, 6 envois de tâche ; environ 45 essais de contournement de l'enregistrement | 17 valeurs non reconnues sur 16 requêtes | sorties identiques à celles du lot permissions |
| Interface dans un navigateur, trois tailles (Qualité) | conforme sur les points demandés, sauf les défauts ci-dessous | conforme | — |

### Points demandés par le propriétaire

| Point | Résultat | Preuve |
|---|---|---|
| Aucun nouveau droit automatique pour les comptes existants | **Conforme** pour conducteur, secrétaire, chef | Dix clés nouvelles à faux ; analytique et suivi en 403 ; mêmes réponses qu'en production sur les routes existantes |
| Conservation intégrale des anciennes permissions | **Non conforme sur un cas** : un compte ayant reçu le droit « finances » avant perd l'importation, la correction, la validation et la suppression des factures (il garde la lecture, les fiches de chantier, les règles et les paramètres) | Constaté par Sécurité et Qualité ; conforme pour tous les autres comptes et exceptions |
| Accès directs aux données et aux documents | **Conforme** | Fichiers, historiques et actions en 403 ; même réponse qu'une facture existe ou non |
| Permissions des outils de l'assistant | **Conforme** : le code de l'assistant est identique à celui de la production, mêmes outils par compte. **Réserve** : les notifications non lues sont transmises au modèle quand la Direction parle à l'assistant ; l'alerte « compte à configurer » y porte le nom ou l'adresse du compte | Lecture et sonde (Sécurité) |
| Absence de doublons dans les alertes de la Direction | **Conforme** côté serveur : une alerte par compte et par personne de la Direction, six calculs de suite sans doublon | Sonde (Sécurité), test |
| Protection contre les modifications simultanées | **Conforme** : fiche périmée, création sur une adresse existante, « vu » absent ou faux → 409, rien d'écrit. Réserve mineure : contrôle puis écriture non atomiques | Sondes et essai à l'écran |
| Blocage du repli silencieux sur la base principale | **Conforme** : 503 partout, aucune base ouverte, traitement programmé en échec visible ; sans effet hors essai | 17 valeurs, racine comprise |
| Résolution manuelle du conflit des routes | **Conforme** : les 668 lignes ajoutées ou retirées sont identiques entre le lot et la candidate ; la table des routes contient bien les routes d'essai et celles du lot | Comparaison ligne à ligne (Sécurité, Maintenance) |

### Conclusions de chaque agent

| Agent | Lot permissions | Lot P11 | Candidate |
|---|---|---|---|
| Sécurité | Prêt pour un essai, **réservé pour la production** (cinq points à corriger ou à trancher) | **Favorable** | Prêt pour un essai, avec les réserves du lot |
| Maintenance | Prêt pour un essai ; documentation de la branche et deux commentaires à corriger ; alerte de la Direction à trancher | Prêt ; libellé de la tâche à accorder | Prêt, en trois déploiements |
| Qualité | **Pas prêt tel quel** : trois défauts contredisent les décisions du 7 décembre | Prêt | **Pas prête**, parce qu'elle contient le lot permissions |

**Conclusion de l'agent de développement : la candidate `4a8c546` ne doit pas être proposée au déploiement en l'état.** Les droits côté serveur sont conformes, mais trois défauts touchent directement ce que le propriétaire a décidé. Une candidate corrigée doit être préparée, puis recontrôlée par les trois agents avant toute demande.

### Anomalies

**À corriger avant de proposer un essai**

| N° | Anomalie | Relevée par |
|---|---|---|
| C1 | **L'alerte de la Direction n'arrive pas comme décidé.** L'écran de la Direction ne lance jamais le calcul des alertes (seul l'écran de la secrétaire le fait) ; une fois calculée, l'alerte s'affiche comme une simple notification ; après enregistrement de la fiche, elle reste en « déjà vu » ; la clôture attend le calcul suivant | Qualité, Sécurité, Maintenance |
| C2 | **Le rappel du briefing de la Direction est coupé quand le briefing est long** : la rubrique est ajoutée en dernier et le texte est limité en longueur. Présent avec deux collaborateurs, absent avec cinq | Qualité |
| C3 | **Un compte ayant le droit « finances » d'avant perd des gestes analytiques** (voir tableau). Contraire à « conserver leurs droits actuels » | Sécurité, Qualité |

**À corriger ou à trancher avant la production**

| N° | Anomalie | Relevée par |
|---|---|---|
| C4 | L'alerte « compte à configurer » ne revient pas si le compte est désactivé puis réactivé, ou remis « à configurer » par un changement de profil ; une alerte classée à la main ne revient pas. Le briefing et la mention de la liste, eux, continuent | Sécurité, Qualité |
| C5 | Le nom ou l'adresse du compte à configurer part au modèle par les notifications non lues quand la Direction parle à l'assistant | Sécurité |
| C6 | Périmètre des permissions : l'importation (et toute permission analytique autre que l'avis) donne la lecture de toutes les factures et de leurs fichiers ; pour un conducteur, la liste de chantiers ne borne que l'avis et le suivi, pas les autres permissions analytiques ni les alertes de factures ; une secrétaire qui reçoit l'avis technique l'a sur tous les chantiers ; la validation analytique permet aussi de corriger une facture. À corriger, ou à faire valider et à écrire clairement dans la fiche | Sécurité, Qualité |
| C7 | Interface : le bloc « Nouvelles permissions » est hors de vue à l'ouverture de la fiche (cadre à défilement) ; après un refus pour fiche périmée, la liste n'est pas rechargée ; libellés à préciser | Qualité |
| C8 | Niveau de départ de l'alerte : un compte modifié il y a plus de sept jours naît « urgent » | Maintenance, Sécurité |
| C9 | Retour arrière du code vers la version précédente de SIGMA TEST : elle rétablirait ses réglages d'office (une secrétaire y retrouverait la saisie, la communication et le suivi). Sans effet vers la production actuelle, où ces droits n'existent pas. À écrire dans la procédure de retour arrière | Maintenance |
| C10 | Documentation de la branche du lot non mise à jour ; deux commentaires périmés | Maintenance, Sécurité |
| C11 | Le lot modifie le moteur des briefings : pas de mise en production avant le bilan du 9 décembre | Sécurité |

**Mineures** : double point dans un message ; accord du pluriel dans le rappel du briefing ; deux tests manquants (message « ce compte n'existe plus », champ « base » de la réponse du chargeur) ; une demande sans champ « droits » remet les réglages d'origine du profil (comportement de la production) ; identifiants de chantiers non vérifiés comme existants ; libellé de la tâche 1.12 à accorder (le chargeur nomme la base, il n'est pas limité à une base).

**Constats hors du lot, à connaître** : la route des alertes est nouvelle pour tous (chacun y reçoit l'alerte de ses propres tâches en retard ; la Direction reçoit la remontée des tâches déjà très en retard) ; « personnel » et « prorata » n'ont aucune fonction dans le code.

### Ce qui n'a pas été vérifié

Cloudflare, le vrai moteur de base, SIGMA TEST réel et la base `recette-a4` réelle (tout a tourné sur une base en mémoire) ; la connexion Google réelle ; le briefing rédigé par l'IA ; l'import réel d'une facture ; le traitement programmé ; l'existence en production d'un compte non-Direction ayant « finances ».

### Demande de contrôle au contrôleur indépendant — rapport consolidé

1. Les conclusions ci-dessus sont-elles justifiées ? La divergence entre Qualité (« pas prêt ») et Sécurité et Maintenance (« prêt pour un essai ») est tranchée ici dans le sens le plus strict : partagez-vous ce choix ?
2. C3 : comment conserver intégralement les gestes d'un compte « finances » d'avant sans rouvrir de droit automatique ? Proposition : tant que sa fiche n'est pas enregistrée, un tel compte garde les gestes qu'il avait en production (consulter, importer, corriger, valider, supprimer), ni plus (pas de validation comptable ni d'autorisation de paiement, qui n'existaient pas).
3. C6 : faut-il borner toutes les permissions analytiques d'un conducteur à ses chantiers, ou les lui interdire hors l'avis ?
4. C5 : faut-il retirer le nom du compte du texte de la notification (« un compte Secrétaire de direction ») ?
