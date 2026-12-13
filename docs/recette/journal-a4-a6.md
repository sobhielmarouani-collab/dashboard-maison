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

## Corrections C1 à C10 — nouvelle candidate `c2abeaf` (7 décembre, aucun déploiement demandé)

Autorisation du propriétaire du 7 décembre, 09 h 31 : corrections sur les branches de développement dédiées seulement ; aucun déploiement, aucune fusion, aucune migration réelle, aucune modification de la production, aucune suppression de données. Production `4d3aba7` et SIGMA TEST `b19ce34` : inchangés, vérifié après l'envoi des branches.

### Versions

| Branche | Version | Contenu | Tests |
|---|---|---|---|
| `droits-analytiques-conducteurs` | `66702af` | Lot A : permissions (tâche 1.11), corrections C1 à C8, C10 | 19 sur 19 |
| `essai-base-stricte` | `11a4e76` | P11 (`05b3414`) + chargeur de données fictives limité à la base nommée (tâche 1.12) ; outils version 8 | 20 sur 20 |
| `essai-candidat` | **`c2abeaf`** | `b19ce34` + les deux lots ci-dessus, reportés sans conflit | 22 sur 22 ; construction sans publication, contrôle de l'interface et contrôle des secrets conformes |

### Ce qui a été corrigé

| Anomalie | Correction | Preuve automatique |
|---|---|---|
| C1 — alerte de la Direction dépendante de l'écran d'une secrétaire | Le calcul est lancé par l'enregistrement d'un compte lui-même et par l'écran de la Direction (ouverture, toutes les dix minutes) ; la cloche de la Direction lit ses alertes « compte à configurer » tant qu'elles sont ouvertes | `comptes-anciens`, sections 2, 4, 5, 8 |
| C2 — rappel du briefing coupé quand le briefing est long | Phrase fixe ajoutée après la rédaction, place réservée dans la limite de 1 750 caractères ; elle n'est plus mêlée aux faits donnés à l'IA | `briefing` (texte rendu par l'IA volontairement trop long) |
| C3 — un compte « finances » perdait importer, corriger, valider, supprimer | Il garde exactement ces gestes tant que sa fiche n'est pas enregistrée ; ni validation comptable ni autorisation de paiement ; la fiche les montre cochés et signalés ; une demande qui n'en dit rien est refusée ; chaque retrait est écrit dans le journal | `comptes-anciens`, sections 1 et 8 |
| C4 — l'alerte ne réapparaissait pas | Chaque besoin a sa date de naissance et sa propre alerte ; fiche enregistrée ou compte désactivé : besoin oublié, alerte close ; besoin revenu : nouvelle alerte ; jamais deux ouvertes pour un compte | sections 2, 5, 10 |
| C5 — nom et adresse envoyés à l'IA | Titre sans nom ni adresse ; aucune notification écrite pour cette catégorie ; le rappel du briefing ne passe pas par le modèle | sections 2, 8, 10 ; `briefing` (contenu envoyé au modèle relu) |
| C6 — portée par chantier | Voir « Portée » ci-dessous | sections 4 et 5 ; `analytique-droits` |
| C7 — fiche de compte | Cadre « Nouvelles permissions » à part, sans défilement interne ; seulement les permissions accordables au profil ; libellés précisés ; après un refus pour fiche périmée, la liste est relue et la fiche rouverte avec son contenu actuel | À voir à l'écran (contrôle Qualité, puis recette) |
| C8 — alerte « urgente » d'emblée | Ancienneté comptée du jour où le besoin est constaté, pas de la date de la fiche | section 10 |
| C9 — effets d'un retour arrière | Documentés : voir « Retour arrière » | — |
| C10 — documentation et commentaires | `docs/architecture.md` de la branche réécrit pour les droits ; deux commentaires périmés corrigés | — |
| Atomicité (demande du propriétaire) | `Coffre.ecrireCompte` vérifie la version attendue et écrit dans le même appel, sans attente entre les deux ; chaque écriture change la version de la fiche | `coffre-comptes` : le vrai coffre sur une vraie base SQLite en mémoire ; section 9 |
| Mineures | Double point du message ; accord au pluriel ; message « Ce compte n'existe plus » testé ; champ `base` de la réponse du chargeur testé ; une demande sans réglage de droits conserve les exceptions ; un chantier inexistant est refusé | sections 3, 9 ; `essai-recette` |
| P11, point 8 | Le chargeur n'écrit que si la demande nomme la base et que c'est la base en service ; la page d'état charge dans la base de l'état lu ; l'accueil seulement dans la base d'origine | `essai-recette` |

Vingt-cinq défauts volontaires ont été introduits un par un dans le code corrigé : tous sont détectés par les tests.

### Portée — ce que chaque permission ouvre

- **Lecture de toutes les factures** : droit `finances` ; ou, pour une personne qui n'est pas bornée aux chantiers, consultation, validation, validation comptable, autorisation de paiement ou suppression (c'est écrit dans le libellé de chacune).
- **Importation seule** : ses propres importations, rien d'autre. **Affectation seule** : les factures à traiter, pas celles déjà validées.
- **Conducteur de travaux** : toujours borné aux lignes de ses chantiers autorisés, jamais les frais généraux, même avec « tous les chantiers ». Il ne peut recevoir que : consultation, avis technique (avis, signalement d'erreur, proposition d'affectation), suivi administratif, communication.
- **Avis technique** : réservé au conducteur (et à la Direction).

### Choix faits pendant la correction, soumis au propriétaire

1. **Un conducteur ne peut recevoir ni l'importation, ni l'affectation, ni la validation analytique.** La décision du 7 décembre interdit la validation comptable, le paiement et la suppression ; l'importation et l'affectation portent sur des factures entières, qui mêlent souvent plusieurs chantiers et des frais généraux : elles ont été fermées aussi, par cohérence avec « strictement limité aux chantiers autorisés ». À rouvrir si le propriétaire le veut.
2. **Droits d'avant d'un conducteur « finances »** : ils sont signalés à la Direction comme hors profil ; elle peut les maintenir, mais seulement avec le droit `finances` dont ils viennent, et un droit retiré ne peut plus être redonné à ce conducteur.
3. **Validation, validation comptable, paiement, suppression** donnent la lecture de toutes les factures à une secrétaire : on ne valide pas ce qu'on ne voit pas. C'est dit dans le libellé.
4. **Un compte désactivé puis réactivé**, toujours à configurer, reçoit une nouvelle alerte datée de sa réactivation.
5. **Les factures déjà importées** ne portent pas le nom de qui les a importées : une personne qui n'a que l'importation ne les voit pas. Sans conséquence aujourd'hui (en production, seul `finances` ouvre l'analytique, et il voit tout).

### Retour arrière — risques et conditions

- La candidate n'ajoute ni table, ni colonne, ni index. Elle écrit seulement de nouveaux contenus dans des colonnes existantes (marqueurs dans la fiche d'un compte, auteur de l'importation dans le suivi d'une facture, un réglage). Un retour au code précédent les ignore : il ne casse rien.
- **Ce que le retour change pour les droits** : le code précédent ne connaît pas les décisions de la Direction. Dans SIGMA TEST (`b19ce34`), une secrétaire retrouve les réglages d'office de cette version (saisie analytique, communication, suivi). En production (`4d3aba7`), les permissions nouvelles n'existent pas : chacun revient exactement à ses droits d'aujourd'hui, et un compte `finances` dont la Direction aurait retiré ce droit entre-temps reste sans ce droit (le retrait d'un droit d'origine est compris par l'ancien code).
- **Après un retour puis une nouvelle mise en ligne** : les décisions enregistrées sont retrouvées intactes, sauf si une fiche a été réenregistrée entre-temps avec l'ancienne page, qui n'écrit pas les marqueurs — ce compte redevient alors « à configurer », sans rien recevoir.
- Conditions : un point de retour (version et état de la base) avant chaque déploiement ; pas de retour pendant qu'une fiche est en cours de modification ; après un retour en production, relire la liste des comptes.

### Contrôles de la candidate `c2abeaf` — état au 7 décembre, 10 h 45

| Agent | Avis | Essentiel |
|---|---|---|
| Maintenance | Favorable avec réserves pour un essai dans SIGMA TEST | Composition exacte confirmée ; 22, 19 et 20 tests réussis sur les trois versions ; aucune table, colonne ni index de plus que `b19ce34` ; aucun appel à l'IA en plus |
| Sécurité | Favorable avec réserves ; **deux failles importantes à corriger** | C3, C5, C6 et P11 corrigés par la page actuelle ; S1 et S2 par une ancienne page |
| Qualité | **Rapport non rendu** | Contrôle interrompu (limite d'utilisation) ; reprise prévue après 13 h 40. Le contrôle visuel de la fiche de compte en dépend |

**Anomalies à corriger avant tout nouveau déploiement (décision du propriétaire, 10 h 31)**

| N° | Gravité | Anomalie |
|---|---|---|
| S1 | Importante | Par une demande sans numéro de formulaire (ancienne page), avec une session Direction : cocher `finances` donne les cinq droits d'avant à un compte qui ne les avait pas ; des droits retirés reviennent par changement de profil aller-retour ou par bascule de `finances` |
| S2 | Importante | L'écriture d'une demande ancienne n'est pas vérifiée contre la version de la fiche : elle peut écraser une décision enregistrée entre-temps |
| S3 | Mineure | Le message « fichier déjà importé » cite le fournisseur et le numéro d'une facture hors de vue |
| M2 | Moyenne | Une alerte « compte à configurer » close à la main, ou par une règle coupée puis remise, ne revient pas tant que le besoin dure |
| M5 | Faible | Deux calculs simultanés au premier constat créent deux alertes pour un compte ; le calcul suivant en clôt une |
| M6 | Faible | Aucun test ne relie le numéro de formulaire de la page à celui du serveur |
| M4, M7 | Faible | Commentaires et fiches à corriger (« rien ne part vers le modèle » : le rappel du briefing, des nombres par profil sans nom ni adresse, est relu le lendemain avec le briefing de la veille) |

**À connaître, sans correction dans ce lot**

- M1 — le retour arrière n'efface rien mais l'ancien code ignore les décisions : dans SIGMA TEST (`b19ce34`) une secrétaire retrouve ses réglages d'office ; en production (`4d3aba7`) un compte qui a gardé `finances` retrouve tout le module, y compris ce qui lui aurait été retiré ; une fiche réenregistrée avec l'ancienne page pendant le retour perd sa décision. Conditions proposées : sauvegarde avant ; aucune fiche de compte modifiée tant que l'ancien code est en service ; relevé préalable des comptes `finances` ; relecture des comptes à configurer après remise en service. À écrire dans `docs/procedures/retour-arriere.md`.
- M3 — la mémoire du projet (décisions, suivi, état) est tenue sur `recette-sigma-test` et non sur la branche de développement : à réunir au moment de la Pull Request.
- M8 — la version en service dans SIGMA TEST ne peut pas créer un conducteur ancien fidèle à la production (elle écrit toujours un choix de chantiers). Il faut construire une version « code de production + P11 » pour créer les comptes anciens : un déploiement de plus, quatre au total.
- M9 — vue de la production, la mise en ligne ajoutera 4 tables, 3 colonnes et 4 index, venus des lots antérieurs (suivi administratif, alertes), pas des corrections du jour.
- M10 — une personne qui n'a que l'importation ne retrouve pas ses importations d'avant la mise en ligne.
- S4 — déjà en production : adresse d'un compte dans la notification d'un briefing programmé en échec (tâche 1.17, après le 9 décembre).

**Décisions du propriétaire du 7 décembre, 10 h 31** : décisions 59 à 63 (`docs/decisions.md`) ; tâches 1.13 à 1.17 (`docs/suivi-des-taches.md`). Corrections attendues en une seule version, après le rapport Qualité. Aucun déploiement, aucune fusion, aucune migration réelle, aucune modification de la production.

### Demande de contrôle au contrôleur indépendant — candidate `c2abeaf`

1. Les corrections C1 à C10 décrites ci-dessus vous paraissent-elles répondre aux décisions du propriétaire ? Versions : `66702af`, `11a4e76`, `c2abeaf`.
2. S1 et S2 : le propriétaire demande que le serveur refuse toute modification de compte venue d'une ancienne page. Proposition : toute demande d'écriture sans le numéro de formulaire actuel reçoit un refus « rechargez la page », sans exception (désactivation comprise), et la version de la fiche est vérifiée à l'écriture pour toutes les demandes. Voyez-vous un cas où ce refus bloquerait la Direction sans issue ?
3. Les cinq choix listés plus haut (« Choix faits pendant la correction ») sont-ils acceptables ?
4. M8 : l'ordre de recette proposé par l'agent Maintenance (P11 seul sur `principal` ; version « production + P11 » sur `recette-a4` pour créer les comptes anciens ; candidate sur `recette-a4` ; retour sur `principal`) vous paraît-il sûr ?

## Version finale `ec73ed6` — corrections regroupées (7 décembre, après-midi ; aucun déploiement demandé)

Confirmation du propriétaire (10 h 34) : blocage de toute nouvelle attribution du droit global `finances` aux conducteurs autorisé ; droits historiques conservés, identifiés, révocables, jamais réactivés automatiquement ; études préalables seules pour les permissions « marchés et budgets par chantier » et pour l'extension de la limite par chantier aux fonctions existantes ; aucun déploiement, aucune fusion, aucune modification de la production.

### Rapport Qualité sur `c2abeaf` (rendu à 13 h 55, après interruption)

Avis **défavorable en l'état**, pour trois défauts de la page, le serveur étant conforme : 22 tests réussis ; 19 gestes comparés à la production pour 6 profils, 0 écart ; 102 défauts volontaires introduits, 96 détectés ; 60 captures aux trois tailles.

| N° | Gravité | Anomalie | Suite |
|---|---|---|---|
| D1 | Majeure | Dans la fiche de compte, tout droit coché s'affichait barré et grisé (règle générale de la page) | Corrigé |
| D2 | Majeure | La note de vue limitée de la page analytique ne s'affichait jamais ; titre inexact pour un conducteur | Corrigé |
| D3 | Moyenne | Après un refus pour fiche périmée, le message était hors écran sur ordinateur et tablette | Corrigé : message en tête de fiche |
| D4 | Moyenne | Ligne du journal coupée à 500 caractères avant le nom des droits retirés | Corrigé : ligne à part, noms courts |
| D5 | Moyenne | Changement de profil d'un compte `finances` : droits d'avant perdus sans trace | Corrigé : avertissement dans la fiche, ligne au journal |
| D6 | Mineure | Sur une fiche déjà décidée, un droit maintenu absent de la demande était retiré sans refus | Corrigé : décision exigée |

### Versions

| Branche | Version | Tests |
|---|---|---|
| `droits-analytiques-conducteurs` | `e616705` | 19 sur 19 |
| `essai-base-stricte` | `e6e97c2` | 20 sur 20 |
| `essai-candidat` | **`ec73ed6`** | 22 sur 22 ; construction sans publication, contrôle de l'interface, contrôle des secrets (124 fichiers, 0 secret) conformes |

Production `4d3aba7` et SIGMA TEST `b19ce34` : inchangés, vérifié après l'envoi des branches.

### Ce que la version finale change par rapport à `c2abeaf`

| Sujet | Correction | Preuve automatique |
|---|---|---|
| S1, S2 — anciennes pages (décision 59) | Toute demande d'écriture d'un compte sans le numéro de formulaire actuel est refusée (409, « rechargez la page »), avant toute lecture, sans exception ; la version de la fiche est vérifiée à l'écriture pour toutes les demandes | `comptes-anciens` section 3 : vingt demandes refusées, aucune fiche touchée, rien au journal ; `coffre-comptes` |
| `finances` et conducteurs (décision 60) | Non accordable à neuf ; conservé s'il était détenu, signalé avec sa portée, retirable ; jamais réactivé (recochage, aller-retour de profil par trois profils, secrétaire devenue conducteur) | section 8 |
| Droits détenus avant | Décision exigée pour chacun, aussi sur une fiche déjà décidée ; retraits et droits non repris écrits au journal | section 8 |
| S3 — « fichier déjà importé » (décision 63) | Message générique pour qui n'a pas le droit de voir la facture ; le motif de doublon ne nomme plus l'autre facture | `analytique-droits` |
| M2, M5 — alerte de la Direction | Ne se ferme pas à la main ; rouverte si close alors que le besoin dure ; date de naissance fixée d'un seul geste (deux calculs simultanés : une alerte) | section 10 ; `coffre-comptes` |
| M6 | Test liant le numéro de formulaire de la page à celui du serveur | section 3 |
| D1, D2, D3 | Voir tableau ci-dessus ; garde-fous de test ajoutés | section 3 |
| M1, M4, M7 | Procédure de retour arrière complétée ; fiches « permissions » et « retour arrière » ; commentaires ; architecture | — |
| Dépôt public (décision 62) | Prénom dans trois exemples de l'assistant, adresses d'exemple (désormais en `example.com`), un lieu : remplacés | — |

Quarante-quatre défauts volontaires introduits un par un dans le code corrigé par son auteur : tous détectés. (L'agent Qualité en a ensuite introduit 45 autres : voir plus bas.)

### Contrôle du dépôt public — constats (décision 62)

- Remplacé : voir ci-dessus. Les adresses en `.test` (domaine réservé, qui ne peut pas exister) sont conservées.
- **Non modifié, à connaître** : le nom du compte GitHub et l'adresse du serveur de test contiennent le nom du propriétaire ; ils font partie de l'adresse du dépôt et de la configuration. Le dépôt contient cinq images d'illustration des profils : à vérifier par le propriétaire si l'une d'elles a été faite à partir d'une photo d'une personne réelle. L'historique des versions garde les anciens textes (non réécrit, conformément à la décision).
- Aucun téléphone, identifiant bancaire, numéro d'entreprise, nom de chantier ou de client trouvé dans le texte du dépôt.

### Contrôle de la version finale exacte

Fait par les trois agents sur `ec73ed6` : voir le rapport consolidé ci-dessous.

## Rapport consolidé des contrôles — version finale `ec73ed6` (7 décembre, 14 h 40)

**Conclusion : la version est prête pour un essai dans SIGMA TEST sous réserve de quatre petites corrections (E1, E2/T1, T2, E3), non faites : le propriétaire a demandé, à 14 h 13, qu'aucun nouveau développement ne soit engagé sans son autorisation écrite.** Aucune anomalie bloquante ; aucune élévation de droits ; aucune fuite de facture ni de compte à configurer vers l'IA. Aucun déploiement n'est demandé par ce rapport.

| Agent | Avis | Contrôles exécutés |
|---|---|---|
| Qualité | Favorable avec réserves | 22 tests ; 19 gestes × 6 profils comparés à la production : 0 écart ; Chrome réel aux trois tailles, 80 captures ; 45 défauts volontaires, 40 détectés |
| Sécurité | Favorable, deux réserves mineures | 22 tests ; scripts d'attaque sur le vrai code et le vrai coffre ; 195 réponses d'erreur relues ; tout ce qui part vers le modèle capturé |
| Maintenance | Favorable avec réserves (documentaires) | Composition recalculée ; 22, 19 et 20 tests sur les trois versions ; structure de base comparée ; retour arrière et bascule rejoués |

### Points fermés

| Sujet | État | Qui l'a vérifié |
|---|---|---|
| S1, S2 — anciennes pages | Fermé : toutes les variantes refusées (409) sans lecture ni écriture ; cinq enregistrements simultanés, un seul passe ; aucun autre chemin n'écrit un compte en production | Sécurité, Qualité |
| `finances` et conducteurs | Fermé : jamais accordé à neuf, jamais réactivé (recochage, aller-retour de profil, données forgées) ; la case n'existe que pour qui le détient, avec sa portée | Sécurité, Qualité (écran) |
| C3 — droits d'avant | 0 écart avec la production avant décision et après maintien ; décision exigée ; retraits au journal | Qualité, Sécurité |
| D1, D2 — affichage | Corrigés, vus à l'écran aux trois tailles | Qualité |
| D4, D5, D6 | Corrigés | Qualité |
| M2, M4, M5, M6, M7 | Corrigés, rejoués | Maintenance, Sécurité |
| Alerte « compte à configurer » | Non fermable à la main ; rouverte si close de force ; une seule par compte sous calculs simultanés ; cloche regroupée | Qualité, Sécurité |
| Rien vers l'IA sur les comptes à configurer | Confirmé | Sécurité, Qualité |
| P11 et chargeur | Inchangés, conformes | Sécurité |
| Structure de la base | Identique à `b19ce34` | Maintenance |
| Régressions | Aucune trouvée (import en doublon pour la Direction, autres alertes, conducteurs, briefing) | Qualité |

### Réserves à corriger avant l'essai (autorisation demandée)

| N° | Gravité | Anomalie | Correction proposée |
|---|---|---|---|
| E1 | Moyenne | Après un refus pour fiche périmée, sur ordinateur et tablette, le message placé en tête de fiche est hors écran (le formulaire défile sur lui-même) et le message du bas a été vidé : plus aucun message visible. Corrigé seulement sur téléphone | Remettre le défilement du formulaire en haut et laisser aussi le message en bas |
| E2 = T1 | Mineure | Une personne qui a importation **et** affectation reçoit encore fournisseur et numéro en renvoyant le PDF d'une facture validée qu'elle ne voit pas ; à l'inverse, l'importation seule ne reçoit jamais le détail de sa propre facture | Relire la facture entière avant de juger si elle est visible ; test |
| T2 | Mineure | Une demande de la page actuelle qui omet `finances` pour un conducteur qui le détient le retire sans décision explicite (c'est écrit au journal, mais il ne peut plus être redonné). La page l'envoie toujours ; seule une demande directe est concernée | Exiger la décision, comme pour les autres droits d'avant |
| E3 | Mineure | Une case hors profil désactivée ne se distingue pas d'une case décochée | La griser avec une mention |
| — | Tests | La réouverture d'une alerte ne vérifie pas par test qu'elle reste sans notification ; quatre comportements de page non couverts | Test ajouté pour la réouverture ; les comportements de page restent du ressort du contrôle à l'écran |
| N2, N3, N4 | Faible | La page reconnaît le refus « page ancienne » par le texte du message ; un commentaire périmé ; deux lignes d'architecture périmées | Corrections de forme |

Ces corrections changent la version : la version exacte qui en sortira devra être recontrôlée par les trois agents (contrôle limité aux lignes modifiées, plus E1 à l'écran).

### À connaître, sans correction dans ce lot

- **S4** (déjà en production) : adresse d'un compte dans la notification d'un briefing programmé en échec — tâche 1.17, après le bilan du 9 décembre.
- **M9** : vue de la production, la mise en ligne ajoutera 4 tables, 3 colonnes et 4 index venus des lots antérieurs.
- **M10** : qui n'a que l'importation ne retrouve pas ses importations d'avant la mise en ligne.
- **N5** : désactiver un compte « à configurer » depuis la page actuelle enregistre sa fiche comme décidée, avec les cases affichées.
- La Direction peut reporter son alerte de 30 jours et recommencer ; la mention orange et le rappel du briefing restent.
- Des noms de villes réelles de la région figurent dans les données fictives de SIGMA TEST, dans un exemple de l'assistant et dans la météo de l'accueil (déjà en production) ; ce ne sont pas des adresses.
- Non contrôlé par personne : Cloudflare réel, vraie IA, vraie connexion Google ; profil chef et comptes désactivés à l'écran ; images du dépôt.

### Demandes du propriétaire du 7 décembre, 14 h 13 — propositions (aucun code écrit)

**1. Protection contre les incompatibilités entre page et serveur pendant une publication.** Constat : la page (GitHub Pages) et le serveur (Cloudflare) ne changent pas au même instant.
- *Page ancienne, serveur nouveau* : déjà protégé — le serveur refuse et demande de recharger.
- *Page nouvelle, serveur ancien* : proposition — le serveur annonce déjà son numéro de formulaire dans la liste des comptes. La page compare ce numéro au sien à l'ouverture de « Gérer les comptes » et avant chaque enregistrement ; s'il manque ou diffère, **le bouton « Enregistrer » est désactivé** et un bandeau dit : « Mise à jour en cours : la gestion des comptes revient dans quelques minutes. » Aucune demande ne part, donc l'ancien serveur n'écrit rien.
- Cela remplace aussi la reconnaissance du refus par le texte du message (N2).

**2. Ne jamais afficher « Compte enregistré » si la décision n'a pas été retenue.** Proposition : le serveur renvoie, avec sa réponse, le numéro de formulaire et la version de la fiche qu'il vient d'écrire. La page n'affiche « Compte enregistré » que si les deux y sont ; sinon : « Non confirmé : la décision n'a pas été retenue. Rechargez la page, vérifiez la fiche, recommencez. » Avec la proposition 1, ce cas ne devrait plus se produire ; c'est la seconde barrière.

**3. Désactivation urgente d'un compte pendant une bascule.** Deux solutions, à choisir :
- *Sans développement* : la bascule dure le temps de publication de la page (quelques minutes). Procédure : recharger la page jusqu'à voir le cadre « Nouvelles permissions », puis désactiver. Si la page n'est pas publiée dans le délai habituel : retour arrière du serveur, puis désactivation par la page ancienne.
- *Avec développement* : une route réservée à la Direction qui ne fait que désactiver un compte et fermer ses sessions — elle ne touche à aucun droit, elle est acceptée quelle que soit la version de la page, elle est écrite au journal — et une petite page d'urgence servie par le serveur lui-même, qui ne dépend pas de la publication de l'interface. Désactiver ne peut ni accorder ni rétablir un droit : cela ne rouvre pas les failles S1 et S2.

**4. Risques du retour arrière.** Section « Droits et permissions » ajoutée à la procédure de retour arrière (branche de développement), à compléter des cinq précisions de l'agent Maintenance : pendant un retour, c'est l'ancien serveur qui répond, donc **toute page écrit, sans contrôle de version** ; un enregistrement par le code de production efface aussi les chantiers autorisés d'un conducteur ; dans SIGMA TEST, le retour vers `b19ce34` redonne l'avis technique à tout conducteur ; l'ancienneté d'une alerte reprend à sa première date ; les factures importées pendant le retour ne portent pas le nom de qui les a importées. Résumé dans ce journal, « Retour arrière — risques et conditions ».

**5. Réunion de la mémoire.** Les décisions 50 à 63, le tableau de suivi, l'état du projet et le registre des incidents sont tenus sur `recette-sigma-test`. À réunir avec la documentation de la branche de développement dans la future Pull Request du lot (tâche 1.19), avant toute demande de mise en production ; conflit attendu sur `docs/architecture.md` (44 lignes), à résoudre à la main.

**6. Grille de création et de vérification des comptes fictifs.** Dans `docs/procedures/essai-permissions-sigma-test.md` : adresse, nom, profil, seul geste permis sur les droits, fiche attendue dans l'export, pour chaque compte ; vérification par export avant de quitter l'étape ; arrêt si une fiche diffère.

### Recette A5 — voie A retenue par le propriétaire (validation définitive en attente)

Quatre déploiements, chacun soumis à son accord écrit : n° 7, P11 seul (`e6e97c2`) sur `principal` ; n° 8, version ancienne (code de production + P11 + chargeur limité, **à construire et à faire contrôler**) sur `recette-a4`, création des comptes de la grille ; n° 9, candidate sur `recette-a4`, recette A5 ; n° 10, retour sur `principal`. Détail : `docs/procedures/essai-permissions-sigma-test.md`.

### Demande de contrôle au contrôleur indépendant — version finale `ec73ed6`

1. Les conclusions ci-dessus sont-elles justifiées par les rapports ? La version peut-elle aller en essai après E1, E2, T2 et E3, avec un contrôle limité aux lignes modifiées ?
2. Refus de toute écriture venue d'une ancienne page : voyez-vous un cas où la Direction serait bloquée sans issue, en dehors de la bascule décrite ?
3. Propositions 1 à 3 : la désactivation du bouton côté page suffit-elle, ou faut-il la route de désactivation urgente ?
4. Voie A : l'ordre des quatre déploiements et la grille des comptes vous paraissent-ils sûrs ? Voyez-vous un moyen de fausser une fiche que la vérification par export ne verrait pas ?
5. Les choix restés ouverts : la Direction peut reporter l'alerte « compte à configurer » ; désactiver un compte à configurer le marque décidé (N5).

## Version finale `f1b95b9` — rapport consolidé et dossier de la recette A5 (7 décembre, 17 h ; aucun déploiement demandé)

Autorisation du propriétaire du 7 décembre, 14 h 44 : corrections E1, E2/T1, T2, E3, retouches et tests ; sécurisation de la bascule (compatibilité, confirmation, désactivation d'urgence servie par le serveur) ; construction de la version ancienne pour la voie A. **Aucun des quatre déploiements n'est autorisé** ; aucune fusion, aucune migration de production, aucune suppression de données. Production `4d3aba7` et SIGMA TEST `b19ce34` : inchangés, vérifié après chaque envoi de branche.

### Versions exactes

| Rôle | Version | Branche | Tests |
|---|---|---|---|
| Permissions seules (ira un jour en production) | `5217892` | `droits-analytiques-conducteurs` | 20 sur 20 |
| Version finale pour SIGMA TEST | **`f1b95b9`** | `essai-candidat` | 23 sur 23 |
| N° 7 — P11 seul | `e6e97c2` | `essai-base-stricte` | 20 sur 20 |
| N° 8 — version ancienne | `1421e45` | `essai-ancienne-p11` | 1 fichier, réussi |
| N° 9 — version finale sur `recette-a4` | `52d7342` | `essai-candidat-a4` | 23 sur 23 |

Construction sans publication, contrôle de l'interface et contrôle des secrets : conformes pour chacune.

### Avis des trois agents sur `f1b95b9`

| Agent | Avis | Ce qui a été contrôlé |
|---|---|---|
| Qualité | Favorable avec réserves (aucune sur le code) | Chrome réel aux trois tailles : E1, E3, bascule, confirmation, compte non décidé, page d'urgence en mode production sans aide de l'outil ; répétition à blanc de la recette A5 ; 114 comparaisons de droits entre version ancienne et version finale, 0 écart |
| Sécurité | Favorable, sans réserve bloquante | Les neuf exigences de la désactivation d'urgence, chacune avec preuve ; repli d'origine limité aux cinq routes d'urgence ; T1, T2, U1, U2, U3 fermés ; rien de rouvert sur S1, S2, `finances`, alertes, IA |
| Maintenance | Favorable | Composition exacte des cinq versions ; structure de base inchangée ; le code ancien ouvre `recette-a4` déjà migrée sans rien modifier ; retour arrière et bascule ; coûts |

### Ce que cette version ajoute à `ec73ed6`

| Sujet | Réalisation | Preuve |
|---|---|---|
| E1 | Message d'un refus écrit en tête et en bas de la fiche, fiche ramenée en haut | Chrome, vrai clic, trois tailles |
| E2 / T1 | Doublon à l'import : la facture est relue entière avant de juger si elle est visible | `analytique-droits` ; rejeu Sécurité |
| T2 | Décision exigée sur `finances` détenu avant | `comptes-anciens` section 11 |
| E3 | Cases hors profil indisponibles grisées avec mention | Chrome |
| Compatibilité page / serveur | La page compare son numéro de formulaire à celui du serveur, à l'ouverture et avant chaque enregistrement ; écart : bouton désactivé, bandeau, rien n'est envoyé | Chrome : 0 demande d'écriture partie |
| Confirmation | Le serveur confirme ce qu'il a écrit ; « Compte enregistré » seulement sur cette confirmation, sinon « Non confirmé » | Chrome : quatre réponses altérées |
| Désactivation d'urgence | Page servie par le serveur (`/urgence`), profil direction, confirmation tapée, état actif et sessions seulement, propriétaire et dernier compte de direction protégés, journal, session de vingt minutes | `urgence` (vrai coffre) ; rejeu Sécurité ; Chrome en mode production |
| Comptes à configurer | Désactiver ou réactiver un compte jamais décidé n'est pas une décision ; le report d'une alerte ne retire ni la mention ni le rappel du briefing | sections 12 et 13 ; Chrome |
| Procédures | Bascule d'une publication ; retour arrière complété des réserves de l'agent Maintenance | Relues par Maintenance : exactes |

Anomalies trouvées puis corrigées pendant ce tour : **F1 = U1** (la page d'urgence était refusée en production dans un vrai navigateur, qui n'annonce pas d'origine pour une lecture vers sa propre adresse ; elle marchait dans SIGMA TEST, la recette ne l'aurait pas montré), U2 (session de 30 jours), U3 (lien du bandeau), F3 (adresse coupée sur téléphone), O4 (script de la page non contrôlé). Un test appelait la connexion et sortait vers le service de connexion Google (bloqué par l'environnement) : retiré.

### Défauts volontaires non détectés par les tests — niveau de risque

Des cinq du rapport sur `ec73ed6` : deux sont maintenant détectés (réouverture d'une alerte sans notification ; avertissement de changement de profil). Restent, tous côté page, tous vus conformes à l'écran :

| Défaut | Risque |
|---|---|
| Message d'un refus pour fiche périmée non affiché | Moyen : la Direction ne saurait pas que rien n'a été enregistré. Couvert en partie par un garde-fou de test ; à revoir à l'écran à chaque version |
| Message « version ancienne » non affiché en tête | Faible : le bandeau et le message du bas subsistent |
| Cloche non regroupée | Faible : affichage |

Sur les nouveautés (46 défauts introduits par l'agent Qualité, 34 détectés ; puis 10, 8 détectés) : les trois de risque moyen ont reçu un test (page qui se croirait toujours compatible ; « Compte enregistré » après une simple activation ; refus sans code). Les autres sont d'affichage ou sans effet, le serveur gardant ses contrôles. Aucun ne touche une protection du serveur.

### Constat important pour la recette et pour la suite

**La page de gestion des comptes de la production n'a aucune case de droits** (confirmé dans l'historique de `main`). Elle ne peut écrire que `{}` ou, pour un chef, `{"_chantiers":[…]}`. Donc : aucun compte de production n'a pu recevoir `finances` par la page ; le dispositif « droits détenus avant » est une sécurité qui ne concerne probablement aucun compte réel (non vérifiable sans accès aux données de production) ; les lignes « finances » de la grille ne peuvent pas être créées par la page. Trois possibilités sont décrites dans la procédure ; recommandation : s'en tenir aux tests (a), ou deux demandes directes par le propriétaire (b) s'il veut voir ces écrans.

### Dossier de la recette A5 (voie A)

Tout est dans `docs/procedures/essai-permissions-sigma-test.md` : versions exactes et différences avec les versions de référence ; « Quelle version répond ? » ; grille des comptes fictifs, droits avant et après migration ; contrôles par export et par empreintes ; vérification des accès ; conditions d'arrêt immédiat ; retour arrière ; durée prévisionnelle (2 h 30 à 3 h 30, estimation). Point tranché par l'agent Maintenance, rejoué sur une base en mémoire : le code ancien ouvre la base `recette-a4` déjà migrée sans rien effacer ni écraser ; ses seules écritures au n° 8 sont dans `comptes` et `journal`.

### Limites à connaître

- **Page d'urgence en production** : exige que le propriétaire ajoute une fois l'adresse du serveur aux origines autorisées de l'identifiant Google ; la vraie connexion Google sur cette page n'a pu être essayée par personne. Un serveur ancien ne connaît pas cette page ; si l'interface est déjà nouvelle à ce moment, aucun compte ne peut être désactivé pendant ces minutes.
- Une Direction peut désactiver tous les autres comptes, autres Directions comprises ; seul le compte du propriétaire est intouchable. La règle du « dernier compte de direction » ne joue que s'il n'existe aucun propriétaire.
- Non contrôlé par personne : Cloudflare réel, vraie IA, vraie connexion Google, expiration réelle d'une session de vingt minutes.
- Le test de la version ancienne `1421e45` décrit pour `finances` un geste impossible à l'écran (cases supposées) ; ses autres résultats sont justes. Laissé en l'état pour ne pas changer une version contrôlée.
- Restent ouverts : réunion de la mémoire dans la future Pull Request (tâche 1.19) ; une ligne d'architecture sur les outils de SIGMA TEST ; S4 après le 9 décembre.

### Demande de contrôle au contrôleur indépendant — version finale `f1b95b9` et recette A5

1. Les avis des trois agents justifient-ils de présenter les quatre déploiements au propriétaire ?
2. Désactivation d'urgence : le repli d'origine limité aux cinq routes, la session de vingt minutes et les protections vous paraissent-ils suffisants ? Le pouvoir d'une Direction de désactiver les autres Directions doit-il être restreint ?
3. Comptes « finances » de la recette : (a), (b) ou (c) ?
4. Version ancienne sur la base déjà migrée : la preuve en mémoire suffit-elle, ou faut-il une précaution de plus (export complet de `recette-a4` avant le n° 8, déjà prévu) ?
5. Voyez-vous une condition d'arrêt manquante ?

## Décisions du propriétaire du 7 décembre, 16 h 21 — incidences présentées (aucun développement, aucun déploiement)

Décisions : nouvelle base indépendante `recette-a5` pour la recette A5 ; option B pour les comptes « finances » ; déploiement n° 10 = retour à `e6e97c2` ; seul le compte propriétaire peut désactiver un autre compte Direction ; connexion Google réelle à vérifier avant de dire la fonction d'urgence opérationnelle ; contrôles visuels des trois défauts non détectés maintenus. **Rien n'est autorisé par ce message : ni développement, ni déploiement.**

### 1. Base `recette-a5` — incidence

- **P11** : la liste des bases admises ne contient que `recette-a4` (`BASES_ESSAI`, dans `serveur/src/essai-recette.js`). Avec le réglage `recette-a5`, toutes les versions actuelles répondent « SIGMA TEST est arrêté » : c'est P11 qui joue son rôle. Il faut donc ajouter `recette-a5` à cette liste — une modification de P11, à faire contrôler.
- **Données de départ** : `recette-a5` naîtra vide, créée par le code ancien (20 tables, structure de la production). Il lui faut au moins un chantier fictif (grille : le chef). Aujourd'hui, ni l'accueil ancien (il nomme `principal`), ni la page de sauvegarde ancienne (pas de bouton), ni l'outil « jeu ancien » (réservé à `recette-a4`) ne peuvent y charger quoi que ce soit. Il faut permettre le chargement des données fictives dans `recette-a5`, en nommant la base.
- **Versions à refaire** : n° 8 (version ancienne : liste des bases, chargement, réglage `recette-a5`) ; n° 9 (version finale : liste des bases, réglage `recette-a5`). Le n° 7 et le n° 10 (`e6e97c2`) peuvent rester tels quels : ils tournent sur `principal`. Le lot de permissions `5217892` n'est pas touché.
- **Contrôles** : les deux versions refaites sont à recontrôler par les trois agents (écart limité à trois fichiers propres à SIGMA TEST).
- **Ce que cela apporte** : une vraie migration de l'ancienne structure (20 tables) vers la nouvelle (24), avec des comptes ; `recette-a4` n'est ni ouverte ni modifiée — ses preuves du 6 décembre restent intactes.
- **Procédure** : une étape de plus au n° 8 (charger les données fictives dans `recette-a5`, état et export de la base neuve) ; le conducteur fictif de `recette-a4` n'existe pas dans `recette-a5`, la grille crée donc tous ses comptes ; l'état de départ attendu change (base neuve, 20 tables). Trois bases existeront dans SIGMA TEST : `principal`, `recette-a4`, `recette-a5`.

### 2. Option B — les deux commandes (présentées, non exécutées)

À coller dans la console du navigateur, sur l'accueil de SIGMA TEST, **pendant le déploiement n° 8 seulement**, connecté en Direction. Le jeton de session est lu sur place, jamais affiché ; la commande n'écrit que la réponse « créé » ou le message d'erreur du serveur.

```js
fetch('/comptes',{method:'POST',headers:{'Content-Type':'application/json',Authorization:'Bearer '+JSON.parse(localStorage.getItem('dashboard-maison-session')).jeton},body:JSON.stringify({email:'secretaire.finances.essai@example.com',nom:'SECRETAIRE FINANCES ESSAI',profil:'secretaire',actif:true,chantiers:[],droits:{finances:true}})}).then(r=>r.json()).then(j=>console.log(j.ok?'créé':j.erreur))
```

```js
fetch('/comptes',{method:'POST',headers:{'Content-Type':'application/json',Authorization:'Bearer '+JSON.parse(localStorage.getItem('dashboard-maison-session')).jeton},body:JSON.stringify({email:'conducteur.finances.essai@example.com',nom:'CONDUCTEUR FINANCES ESSAI',profil:'conducteur',actif:true,chantiers:[],droits:{finances:true}})}).then(r=>r.json()).then(j=>console.log(j.ok?'créé':j.erreur))
```

- **Effet** : le serveur ancien (code de production) crée chaque compte avec la fiche `{"finances":true}` et écrit une ligne « Compte créé » à l'historique. Rien d'autre n'est modifié. Les adresses sont fictives : ces comptes ne peuvent pas se connecter.
- **Ce que ces commandes ne font pas** : elles ne lisent aucune donnée, n'envoient rien ailleurs qu'au serveur SIGMA TEST, ne touchent ni à `principal` ni à la production.
- **Contrôles** : la console affiche « créé » deux fois ; les deux comptes apparaissent dans la liste ; dans l'export, la colonne `droits` de chacun vaut exactement `{"finances":true}` ; les empreintes des autres tables ne changent pas.
- **À ne pas faire** : rouvrir et enregistrer ces deux fiches avec la page ancienne (elle n'a pas de case de droits : elle remettrait la fiche à `{}`) ; coller une commande deux fois avec une adresse modifiée (un compte créé ne se supprime pas).
- **Avant exécution** : ces commandes seront essayées par l'agent Qualité dans la page de la version ancienne, sur un serveur local, et le résultat joint à la demande d'accord du n° 8. Correction par rapport au texte proposé par l'agent Maintenance : la session est rangée sous forme d'un objet, il faut en lire le champ `jeton`.
- **Ce que l'option B permet de voir au n° 9** : droits historiques conservés (cochés) ; identifiés dans la fiche (« Détenu avant », hors profil signalé) ; retrait explicite (ligne à l'historique) ; impossibilité de les réactiver (case « finances » disparue après retrait) ; impossibilité d'accorder « finances » à un nouveau conducteur (pas de case).

### 3. Déploiement n° 10

Retour au contenu de `e6e97c2` (P11 seul) sur `principal`. La version finale n'est pas mise en service sur la base principale avant validation de la recette. Preuve attendue : `/urgence` répond « Introuvable », état de `principal` aux mêmes empreintes qu'après le n° 7, hors sessions.

### 4. Désactivation d'urgence — seul le propriétaire désactive une autre Direction : incidence

- **Changement** : dans la fonction d'urgence, si le compte visé est de profil Direction et que la personne connectée n'est pas un propriétaire (adresse du réglage `ADRESSES_AUTORISEES`) : refus, écrit au journal. Les Directions non propriétaires continuent de désactiver conducteurs, secrétaires et chefs.
- **Conséquences** : une Direction non propriétaire ne peut plus se désactiver elle-même par cette page ; la liste proposée par la page ne montre plus les Directions à une Direction non propriétaire ; la règle du « dernier compte Direction » reste comme ceinture de sécurité.
- **Ce que cela ne change pas** : la gestion des comptes ordinaire permet toujours à une Direction de modifier ou désactiver la fiche d'une autre Direction. Si la restriction doit valoir partout, c'est une seconde modification, dans l'enregistrement des fiches — à décider.
- **Versions** : le lot de permissions, la version finale et sa variante de recette changent (une fonction, la page d'urgence, ses tests) ; contrôle limité des trois agents. À regrouper avec la modification de `recette-a5` pour ne refaire les versions qu'une fois.

### 5. Connexion Google de la page d'urgence

- **SIGMA TEST** : son interface est servie par le serveur lui-même, à la même adresse que la page d'urgence. Cette adresse est donc déjà une origine autorisée (sinon la connexion à SIGMA TEST ne fonctionnerait pas). Aucun réglage à faire ; la vraie connexion Google sur `/urgence` sera vérifiée pendant le n° 9 (étape D7 bis).
- **Production** : l'interface est sur GitHub Pages et le serveur à une autre adresse, qui n'est pas autorisée aujourd'hui. Procédure, à faire une fois par le propriétaire avant la mise en production : console Google Cloud → Google Auth Platform → Clients → ouvrir le client « Dashboard » (Application Web) → « Origines JavaScript autorisées » → « Ajouter un URI » → l'adresse du serveur de production, exactement, sans chemin ni barre finale → Enregistrer. Ne rien mettre dans « URI de redirection ». Aucun secret n'est concerné. La prise en compte peut demander de quelques minutes à quelques heures. Vérification : ouvrir `/urgence` sur le serveur de production (après mise en production), se connecter, constater la liste des comptes, **sans désactiver personne**.
- La fonction d'urgence n'est dite opérationnelle qu'après cette vérification réelle : dans SIGMA TEST au n° 9, en production après la mise en production.

### 6. Contrôles maintenus à chaque déploiement

Avant : sauvegarde (état et export de la base concernée, transmis) ; empreintes de référence ; production contrôlée (version de `main`, date de la dernière construction, aucune Pull Request fusionnée) ; identité de contenu de la version envoyée avec la version nommée. Après : production recontrôlée ; quatre secrets relus à l'écran par le propriétaire ; « Quelle version répond ? » ; base annoncée ; empreintes comparées. Contrôles visuels obligatoires au n° 9, parce qu'aucun test ne les garantit : (1) message visible après un refus pour fiche périmée (deux onglets) ; (2) message « version ancienne » ; (3) cloche regroupée sur une seule ligne.

### Demande de contrôle au contrôleur indépendant

1. `recette-a5` : l'ajout d'une base à la liste de P11 et le chargement de données fictives dans cette base vous paraissent-ils sans risque pour `principal` et `recette-a4` ?
2. Les deux commandes de l'option B : voyez-vous un risque que nous n'aurions pas dit ?
3. Restriction « seul le propriétaire désactive une Direction » : doit-elle valoir aussi dans la gestion des comptes ordinaire ?

## 7 décembre, 20 h 22 — Corrections après le contrôle Sécurité défavorable (V1, V2, V3) et règle « recette-a5 seulement »

Autorisation du propriétaire (7 décembre, 20 h 22) : corrections V1, V2, protection des bases des n° 8 et n° 9, commande de recette ; contrôles des trois agents ensuite. Aucun déploiement, aucune fusion, aucune suppression de données, aucune modification de SIGMA PRODUCTION. `main` = `4d3aba7` et `sigma-test` = `b19ce34`, inchangés (relus après chaque envoi de branche).

### Versions (toutes sur des branches de travail)

| N° | Version | Branche | Contenu |
|---|---|---|---|
| — | `03d8600` | `droits-analytiques-conducteurs` | Lot de permissions : V1, V2, essais de simultanéité |
| — | `6f2f534` | `essai-candidat` | Version finale générale (aucune base exigée ; SIGMA TEST doit nommer sa base, `principal` comprise) |
| 9 | `b6ca048` | `essai-candidat-a5` | `6f2f534` + deux valeurs : `BASE_EXIGEE = "recette-a5"` dans le code, `BASE_ESSAI: "recette-a5"` dans la configuration |
| 8 | `4dcd225` | `essai-ancienne-p11` | Code de production (`coffre.js`, `comptes.js` identiques à `4d3aba7`) + outils SIGMA TEST + `recette-a5` seulement, inscrite dans le code |
| 7 et 10 | `e6e97c2` | `essai-base-stricte` | Inchangée : sans ligne `BASE_ESSAI`, elle ouvre `principal` ; `"principal"` écrit en toutes lettres y est refusé |

### Ce qui a été corrigé

- **V1 (bloquante)** : le profil doit être une chaîne exacte parmi les profils connus (un tableau, un objet, une autre casse, des espaces : refus 400) ; la protection des comptes Direction est appliquée avant et après la validation, sur le profil réellement retenu ; création, modification, promotion, rétrogradation, désactivation et réactivation d'une Direction réservées au propriétaire, en gestion ordinaire et sur la page d'urgence. Tests de contournement par demandes directes.
- **V2** : la vérification du profil et la désactivation d'urgence sont un seul geste de la base (méthode synchrone du Durable Object : rien ne peut s'intercaler). Essais de simultanéité ajoutés, avec de vraies sessions, dans trois ordres (promotion d'abord, désactivation d'abord, demandes lancées ensemble) : les deux issues se produisent réellement, et l'invariant tient toujours — une Direction non propriétaire ne désactive jamais une Direction ; une promotion préparée avant une désactivation est refusée comme fiche périmée et ne réactive pas le compte.
- **V3 et règle du 20 h 22** : les n° 8 et n° 9 portent dans leur code la seule base admise, `recette-a5`. Réglage absent, vide, `principal`, `recette-a4`, mal orthographié, ou absence du mode SIGMA TEST : service arrêté (503) sur toutes les routes, traitement programmé arrêté avant toute ouverture de base, message explicite nommant la base exigée (dans la réponse et au journal Cloudflare), aucune base ouverte. L'outil « jeu ancien » (propre à `recette-a4`) est inerte.
- **Commande de l'option B** (`docs/recette/commande-comptes-finances-a5.js`, SHA-256 `c2b22722fae83b274ef662e5edc483e39ec5b1bfbb0109552770dd44b6d92146`) : compare d'abord l'adresse exacte de SIGMA TEST, avant de lire la session ; puis vérifie la version ancienne (`/urgence` introuvable, pas de champ `formulaire`), la base `recette-a5`, les outils « 8 », l'absence des deux comptes ; s'arrête au premier écart.

### Tests

| Version | Résultat | Configuration construite (`BASE_ESSAI`) |
|---|---|---|
| `03d8600` | 20 sur 20 | — |
| `6f2f534` | 24 sur 24 ; interface conforme ; 0 secret | `"principal"` |
| `b6ca048` | 24 sur 24 : `base-exigee` tel quel ; les 23 autres sur le même code, la seule constante `BASE_EXIGEE` neutralisée par le lanceur (cette version refuse volontairement le chemin de production que ces tests exercent ; sans neutralisation, 6 échouent, ce qui est le signal attendu) | `"recette-a5"`, et la constante est présente dans le code construit |
| `4dcd225` | 1 sur 1 (vérifications réécrites pour « recette-a5 seulement ») | `"recette-a5"` |

### Contrôles

- Maintenance (sur `f9fb0ea`, `15c3678`/`a2c05a0`, `815d0ab`, `e6e97c2`) : **favorable pour les quatre, aucune anomalie bloquante**. Il a constaté que les versions précédentes, mal réglées, ouvraient réellement `recette-a4` (n° 8) ou `principal`/`recette-a4` (n° 9) : la règle « recette-a5 seulement » ferme ces deux ouvertures. Points R1 à R4 : la version générale `6f2f534` reste utilisable sur `principal` (R1 traité par la constante, nulle dans la version générale) ; tests réécrits (R2) ; oubli de la ligne = arrêt (R3) ; `suivi.html` absent de la version ancienne, connu et sans effet (R4).
- Qualité : rapport attendu. Sécurité : interrompu par la limite d'utilisation, à relancer.
- Les trois agents contrôleront ensuite les versions exactes ci-dessus.

### Pour le contrôle indépendant

1. La neutralisation d'une constante par le lanceur des tests, pour la seule variante n° 9, vous paraît-elle une preuve suffisante, sachant que la variante ne diffère de `6f2f534` que par deux valeurs ?
2. Voyez-vous une forme de demande qui contournerait encore la protection des comptes Direction ?
3. L'arrêt par 503 de toutes les routes (page d'urgence comprise) si le réglage est faux vous paraît-il le bon comportement ?

### Contrôles des versions définitives (7 décembre, soir)

- Qualité (versions précédentes, répétition complète n° 8 → n° 9, commande, protection des Directions, trois contrôles visuels) : **aucune anomalie bloquante**. G1 : la construction sans publication tente d'envoyer la télémétrie de Cloudflare (refusée par le réseau, rien n'est parti) — les contrôles se font désormais avec `WRANGLER_SEND_METRICS=false`. G2 : traité par la règle « recette-a5 seulement ».
- Maintenance (`03d8600`, `6f2f534`, `b6ca048`, `4dcd225`, `e6e97c2`) : **favorable pour les cinq, aucune anomalie bloquante**. Valeurs lues dans le code construit. Réglage faux ou configuration de production : 503 sur 17 routes, traitement programmé en échec explicite, aucune base ouverte. Non bloquants : S1 (le comportement propre de `b6ca048` n'est couvert que par le test `base-exigee` et le rejeu), S2 (le message 503 nomme la base exigée, utile et non secret), S3 (`b6ca048` garde dans son code des mentions de `recette-a4`, inertes puisque seule `recette-a5` peut être ouverte ; laissées pour ne pas refaire une version), S4 (outil d'interface sans `suivi.html` sur la version ancienne, connu).
- Sécurité (`03d8600`, `6f2f534`, `b6ca048`, `4dcd225`, commande `c2b22722…2146`) : **favorable pour toutes, aucune anomalie bloquante ; V1, V2 et V3 fermées.**
  - 378 demandes de contournement par une Direction non propriétaire (21 formes de profil, 9 cibles), sans aucune écriture sur une Direction.
  - Bases : 12 réglages × 4 valeurs de `MODE_TEST` ; seule la combinaison exacte ouvre `recette-a5`.
  - Crochet de test : actif seulement dans le lanceur, la variante neutralisée est identique octet pour octet à la version générale.
  - Commande : origine exacte vérifiée avant toute lecture.
  - Non bloquants : le n° 8 contient, comme la production, un prénom de collaborateur et deux adresses d'exemple (corrigés dans les autres versions) ; l'adresse de SIGMA TEST figure dans la commande et la configuration (structurel) ; la version générale admet `recette-a4` nommée (voulu).
- Recontrôle Qualité (`4dcd225`, `b6ca048`, `03d8600`, `6f2f534`) : **favorable pour les quatre, aucune anomalie bloquante.** Seule `recette-a5` répond, tout autre réglage donne un 503 explicite à l'écran ; répétition n° 8 → n° 9 sur base neuve conforme, empreinte prise à l'ouverture : 4 tables ajoutées, 2 colonnes ajoutées, aucune ligne ajoutée ni perdue ; protection des Directions conforme à l'écran. Non bloquants : G3 (avec un réglage refusé, l'accueil garde ses exemples locaux ; l'arrêt se lit sur la page d'état, d'où la règle de lire l'état avant tout), G4 (sans `MODE_TEST`, le message commence par la phrase générique avant la vraie cause).

**Bilan : les trois agents sont favorables aux versions définitives ; aucune anomalie bloquante ouverte.** Aucun déploiement n'est autorisé : chacun exige l'accord écrit distinct du propriétaire.

## 7 décembre, 20 h 50 — État de référence de SIGMA TEST avant le déploiement n° 7

- Lu par le propriétaire à 19 h 50 min 17 s UTC (texte complet transmis dans la conversation, non publié ici). Version en service `b19ce34` : « Outils : version 6 », c'est la valeur attendue avant le n° 7 (`e6e97c2` et les versions suivantes annoncent « 8 ») ; `/urgence` répond « Introuvable ».
- Base `principal`, identifiant `79e543bc…` et structure `a22e3d62…` inchangés ; 24 tables, 6 index, 47 lignes ; contrôles d'intégrité à zéro.
- Comparaison table par table avec l'état du 6 décembre à 20 h 01 min 17 s (43 lignes) : 18 tables ont la même empreinte (comptes, journal, tâches, pièces administratives et leur historique comprises). Six changent :
  - `sessions` 2 → 3 : une connexion depuis le 6 décembre au soir (dont celle de ce soir pour lire l'état) ;
  - `demandes` 3 → 1 : compteur de demandes par heure, dont les entrées anciennes sont effacées ; l'entrée restante a le même auteur que la seule ligne du journal ;
  - `briefings` 2 → 3, `conso` 6 → 9, `reglages` 3 → 4 : compatible avec le passage programmé du matin du 7 décembre (un briefing du jour, la consommation de l'IA correspondante, le journal du passage programmé), qui fonctionne sur `principal` dans SIGMA TEST ; non prouvable par les seules empreintes ;
  - `partage` 5 → 5, valeurs et dates changées, auteur inchangé : une liste partagée a été réenregistrée depuis une page connectée (le code n'écrit les listes que sur un geste d'un compte connecté).
- Total : +1 +1 +1 +3 −2 = +4 lignes. Aucune table de la recette, aucun compte, aucun droit touchés. Conclusion : état de référence cohérent ; aucune écriture inexpliquée par le code.

### Contrôles demandés avant l'autorisation du n° 7 (7 décembre, 20 h 54)

- **Référence avant le n° 7** : l'état de 19 h 50 min 17 s UTC (`principal`, 24 tables, **47 lignes**, 6 index, contrôles à zéro) est conservé comme référence (copie locale, empreinte SHA-256 du fichier `f9f22b6ea374b363…`, non publiée). L'état après le n° 7 lui sera comparé table par table.
- **Réserve — table `partage`** : son empreinte a changé entre le 6 décembre, 20 h 01, et le 7 décembre, 19 h 50 (5 lignes avant et après ; valeurs et dates changées ; auteur inchangé). Le code n'écrit cette table que sur un geste d'un compte connecté, mais **l'origine exacte de la modification n'est pas démontrée** : les empreintes ne disent ni quelle liste, ni quand, ni par quelle page. Réserve maintenue ; pas d'incidence sur le n° 7, qui ne touche pas cette table.
- **Version du n° 7** : `bb3d53b`, créée à la suite de `b19ce34` (tête distante de `sigma-test`), **non envoyée**. Même arbre Git que `e6e97c2` (`135d3782…`) et contenu comparé fichier par fichier après extraction : 135 fichiers, aucune différence.
- **Production** : `main` = `4d3aba7` ; dernière publication GitHub Pages `4d3aba7` (1er décembre) ; aucune Pull Request fusionnée ; `index.html` et `analytique.html` en ligne identiques octet pour octet à `4d3aba7`. Date du dernier déploiement du Worker de production et secrets de SIGMA TEST : relevés par le propriétaire dans Cloudflare, à consigner.

## 8 décembre, 20 h 26 — Relevés Cloudflare avant le déploiement n° 7

Relevés faits par le propriétaire avec le contrôleur indépendant, sans aucune modification dans Cloudflare.

- **SIGMA TEST** (Worker `sigma-test`) :
  - les quatre secrets sont présents, de type Secret et chiffrés ;
  - `MODE_TEST` = 1 ;
  - origine autorisée conforme ;
  - dernier déploiement : 6 décembre 2026 à 20 h 36 min 27 s (heure de Paris), version Cloudflare réf. TEST-A — c'est le retour à `b19ce34` ;
  - `BASE_ESSAI` : absent de la capture ; **absence complète à confirmer**. Rappel : la configuration de SIGMA TEST ne déclare pas `keep_vars`, si bien qu'un déploiement remplace les variables du tableau de bord par celles du fichier ; `e6e97c2` n'en contient aucune. Une variable `BASE_ESSAI` présente aujourd'hui serait donc retirée par le n° 7, mais elle doit être relevée avant.
- **SIGMA PRODUCTION** (Worker `assistant-dashboard-travail`) : version active réf. PROD-1, branche `main`, 100 % du trafic, dernier déploiement le 1er décembre 2026 à 19 h 27 min 06 s (heure de Paris). C'est cohérent avec GitHub, relu le 8 décembre au soir :
  - `main` = `4d3aba7` ;
  - dernière publication de l'interface : `4d3aba7`, le 1er décembre à 19 h 27 ;
  - aucune Pull Request fusionnée (5 ouvertes).
- **Branches relues le 8 décembre** : `sigma-test` = `b19ce34`. Versions inchangées : `e6e97c2`, `4dcd225`, `b6ca048`, `6f2f534`, `03d8600`. La version préparée `bb3d53b` reste valable : elle suit directement `b19ce34`.
- **Restent avant l'autorisation** :
  - confirmer l'absence de `BASE_ESSAI` ;
  - actualiser l'état de référence au 8 décembre (le passage programmé du matin a pu écrire un briefing) ;
  - confirmer la sauvegarde chiffrée.

## 8 décembre, 20 h 35 — Contrôles préalables au n° 7 : terminés

Relevés par le propriétaire avec le contrôleur indépendant (avis favorable de ce dernier). Aucun paramètre modifié.

- **Cloudflare, SIGMA TEST** : **absence de `BASE_ESSAI` confirmée** ; quatre secrets présents et chiffrés ; `MODE_TEST` = 1 ; origine autorisée conforme ; Durable Object `COFFRE` = classe `sigma-test_Coffre`.
- **Nouvel état de référence avant le n° 7** : 8 décembre, 19 h 29 min 11 s UTC.
  - Base `principal`, identifiant et structure inchangés ; 24 tables, **51 lignes**, 6 index ; contrôles d'intégrité à zéro.
  - Par rapport au 7 décembre (47 lignes), 21 tables sont strictement identiques ; trois ont changé : `briefings` +1, `conso` +2, `reglages` +1, soit +4.
  - Ces trois changements sont ceux du passage programmé du matin du 8 décembre (un briefing, la consommation de l'IA correspondante, le journal du passage). `partage` est inchangée depuis le 7 décembre.
  - Comparaison faite par le contrôleur indépendant ; le texte de l'état n'a pas été transmis à l'agent de développement.
  - C'est cet état qui servira de comparaison après le n° 7.
- **Sauvegarde chiffrée** : créée le 8 décembre à 19 h 33 min 06 s UTC (24 tables, 51 lignes).
  - Vérification dans le navigateur : lisible et complète ; 20 tables contrôlées ligne à ligne ; 4 tables volontairement non exportées en entier.
  - Les empreintes SHA-256 sont identiques à la création et à la vérification.
  - Fichier et phrase secrète conservés hors du dépôt.
- **Réserve maintenue** : l'origine exacte de la modification de `partage` entre le 6 et le 7 décembre n'est pas démontrée. Le n° 7 ne touche pas cette table.
- **Statut** : tous les contrôles préalables au n° 7 sont conformes. Demande d'autorisation présentée au propriétaire. Aucun déploiement effectué.

## 8 décembre, 20 h 36 — Déploiement n° 7 (autorisé par écrit : « version bb3d53b, contenu identique à e6e97c2, exclusivement sur la branche sigma-test »)

- **Avant l'envoi** (20 h 36, heure de Paris) : `main` = `4d3aba7`, `sigma-test` = `b19ce34` ; page d'état servie par SIGMA TEST : empreinte `c75384b0…` (version `b19ce34`).
- **Envoi** à 19 h 36 min 58 s UTC : `b19ce34..bb3d53b` sur `sigma-test`, et seulement là. Contenu de `bb3d53b` identique à `e6e97c2` (même arbre `135d3782…`).
- **Contrôles GitHub** : « Tests de non-régression » réussis à 19 h 37 min 29 s UTC ; « Workers Builds: sigma-test » réussi à 19 h 37 min 51 s UTC.
- **Quelle version répond** : `/urgence` répond « Introuvable » ; la page d'état servie a l'empreinte `7f2ec896…`, celle de la page construite depuis `e6e97c2`. C'est bien le n° 7.
- **Production après l'envoi** :
  - `main` = `4d3aba7` ; dernière publication GitHub Pages toujours `4d3aba7` (1er décembre) ; aucune Pull Request fusionnée ;
  - `index.html` et `analytique.html` en ligne identiques octet pour octet à `4d3aba7` ;
  - le Worker de production répond comme avant (`/urgence` « Introuvable »).
- **À relever par le propriétaire** :
  - dans Cloudflare : nouveau déploiement de `sigma-test`, secrets, `MODE_TEST`, `BASE_ESSAI`, Durable Object ; production non redéployée ;
  - l'état de la base (« Outils : version 8 », comparaison avec la référence de 51 lignes).

### Clôture du n° 7 (8 décembre, 20 h 46) et préparation du n° 8

- **Relevés du propriétaire, avec avis favorable du contrôleur indépendant** (rapport `f04ae75` dans `controle-independant.md`, relu) :
  - Cloudflare : déploiement réf. TEST-B du 8 décembre à 20 h 37 min 43 s (heure de Paris) ; quatre secrets de type Secret ; `MODE_TEST` = 1 ; `BASE_ESSAI` absent ; origine conforme ; liaison `COFFRE` = `sigma-test_Coffre` ; production toujours sur le déploiement réf. PROD-1.
  - État après le n° 7 (19 h 44 min 43 s UTC) : « Outils : version 8 » ; base `principal`, identifiant et structure inchangés ; 24 tables, 51 lignes, 6 index ; **les 24 empreintes sont identiques à la référence**, sessions comprises ; numérotation et contrôles inchangés.
- **Le n° 7 est clos, validé par le propriétaire.** Réserves maintenues :
  - aucun test réel de restauration ;
  - aucun test négatif de P11 en service ;
  - origine de la modification de `partage` (6–7 décembre) non démontrée.
- **Version préparée pour le n° 8** : `a61bead`, locale et non envoyée. Elle suit `bb3d53b`, tête de `sigma-test`. Son arbre `34c6a6c` est identique à celui de `4dcd225` ; 63 fichiers comparés après extraction, aucune différence.
  - Test : 1 sur 1.
  - Configuration construite : `MODE_TEST` = 1, `BASE_ESSAI` = `recette-a5`, `BASE_EXIGEE` = `"recette-a5"` dans le code construit.
  - Elle ne change, par rapport au n° 7, que la valeur `BASE_ESSAI` et le code de l'application (celui de la production).
  - Erreur corrigée avant toute suite : une première préparation (`6aa43df`) suivait `b19ce34`, faute d'avoir relu la tête distante de `sigma-test` ; elle a été remplacée sans avoir été envoyée.
- Contrôle des trois agents sur `a61bead` : en cours.

### Contrôles des trois agents sur `a61bead` (n° 8), 8 décembre au soir

- **Maintenance : favorable.**
  - Même arbre que `4dcd225`, parent `bb3d53b`, configuration construite conforme (`recette-a5`, `COFFRE` → `Coffre`, Worker `sigma-test`, déclencheur inchangé, pas de `keep_vars`).
  - Aucune ouverture de `principal` ni de `recette-a4` ; `recette-a5` naît à 20 tables.
  - Retour possible à tout moment.
  - Points traités : T1 (horaire : limite de 3 h fixée par le propriétaire, et limite technique de 4 h, toutes deux à Paris), T2 (version de retour préparée : `625f034`, parent `a61bead`, arbre identique à `e6e97c2`, non envoyée).
  - Règle ajoutée : si le n° 10 ne peut pas être en service avant 2 h (heure de Paris), retour immédiat.
- **Sécurité : favorable.**
  - Paquet conforme, aucun secret.
  - Rappels : au n° 8, code de production, donc **uniquement des comptes fictifs `@example.com`** ; pas de page d'urgence ; le traitement programmé écrirait dans `recette-a5` après 4 h (heure de Paris).
  - Tête distante de `sigma-test` relue (`bb3d53b`) : l'envoi ne contiendra que `a61bead`.
- **Qualité : favorable pour le code ; procédure à corriger (H1 bloquant), corrigée.**
  - Répétition sur base neuve : 1 ligne, puis 9 après chargement, puis 21 lignes, et les cinq fiches conformes à la grille.
  - H1 : le chargement ne crée aucun compte. `conducteur.essai@example.com` (CONDUCTEUR ESSAI) se crée donc par la page, ce qui fait trois comptes par la page et deux par la commande.
  - H2 : l'« export » est la sauvegarde chiffrée. Le contenu des fiches est prouvé par les messages, la répétition et l'écran du n° 9.
  - H3 et H4 : libellés réels des boutons et de la fenêtre de confirmation.
  - H5 : nombres de lignes attendus.
  - Vérification de l'empreinte de la commande par `shasum -a 256`.
  - Temps humain estimé : 20 à 25 minutes.

## 8 décembre, soir — Feuille de route : vision copilote « SIGMA BRAIN » (documentation seulement)

- Autorisation du propriétaire : intégration documentaire seulement ; aucun développement, aucune modification du code, aucune migration, aucun déploiement, aucune modification de SIGMA PRODUCTION. La recette A5 reste prioritaire.
- Commits `95327f6` (intégration) et suivant (corrections des contrôles) sur `recette-sigma-test` :
  - `docs/vision-sigma-brain.md` ;
  - axe 6 de `docs/suivi-des-taches.md` : 17 tâches « À étudier », placées après la priorité 5 ;
  - décision 75 ;
  - renvoi dans `docs/etat-du-projet.md`.
- Les tâches existantes (1.x à 5.x) sont strictement identiques, vérifié par comparaison ligne à ligne. Le chantier pris comme cas d'usage n'est pas nommé, parce que le dépôt est public.
- **Sécurité : favorable.** Aucune donnée réelle, aucune règle affaiblie. Deux précisions intégrées :
  - une valeur « estimée » ne vient jamais du modèle ;
  - une transmission est préparée par l'assistant puis validée par un humain, et filtrée selon les droits du destinataire.

  Les risques Drive, PDF, voix, transmission, proactivité et commercialisation sont consignés dans la vision (§ 6).
- **Maintenance : favorable avec corrections, toutes intégrées.**
  - D1 : le Drive dépend de 4.14, qui est validé ; son raccordement à SIGMA est une tâche encore à créer.
  - D2 : coûts — 6.14 dépend de 2.2 et 2.6, et 6.1 dépend de 6.14.
  - D3 : réutiliser 3.8, 3.9 et 4.10, sans créer un second circuit.
  - D4 : 6.13 dépend de 2.3 à 2.5 et de 1.17.
  - D5 : nouvelle tâche 6.17, « avancement validé par le conducteur ».
  - D6 : modules sources en production seulement.
  - D7 : 6.5 porte sur la navigation ; la dictée relève de 3.5.
  - D8 et D9 : dépendances de l'expérimentation et de la commercialisation ajoutées.
  - D10 : dépendances numérotées.
  - D11 : section déplacée.
  - D12 : critères à compléter au découpage.

## 8 décembre, 20 h 55 — Déploiement n° 8 (autorisé par écrit : « version a61bead, contenu identique à 4dcd225, exclusivement sur la branche sigma-test, sous réserve d'une dernière vérification de cette identité avant envoi »)

- Contrôle indépendant préalable (ChatGPT) : avis favorable sur `essai-recette.js` et `wrangler.test.jsonc` de `4dcd225`. Limite horaire de **2 h (heure de Paris)** validée par le propriétaire pour le retour sur `principal`. Vérification d'empreinte de la commande adaptée à PowerShell (Windows).
- **Dernière vérification avant l'envoi** :
  - `sigma-test` = `bb3d53b`, `main` = `4d3aba7` ;
  - `a61bead` : parent `bb3d53b`, même arbre que `4dcd225` (`34c6a6c0…`), 63 fichiers comparés après extraction, aucune différence ; l'envoi ne contient que ce commit ;
  - production : pages en ligne identiques à `4d3aba7`, Worker de production inchangé ;
  - SIGMA TEST servait la page d'état du n° 7 (`7f2ec896…`).
- **Envoi** à 19 h 56 min 00 s UTC : `bb3d53b..a61bead` sur `sigma-test`, et seulement là. Construction « Workers Builds: sigma-test » réussie à 19 h 57 min 07 s UTC.
- **Quelle version répond** : `/urgence` répond « Introuvable » ; la page d'état servie a l'empreinte `75f2c585…`, celle de la page construite depuis `4dcd225`. C'est bien le n° 8.
- **Production après l'envoi** : `main` = `4d3aba7` ; pages en ligne identiques à `4d3aba7` ; Worker de production inchangé.
- **À faire par le propriétaire** :
  - relevés Cloudflare ;
  - procédure du n° 8, avec les états attendus de 1, puis 9, puis 21 lignes, la sauvegarde avant le chargement, un seul chargement et cinq comptes fictifs.

### Vision SIGMA BRAIN validée (8 décembre, 20 h 58)

- Contrôle indépendant (ChatGPT, commit `cc2637e`) favorable ; vision validée par le propriétaire, sans autorisation d'étude technique ni de développement de l'axe 6.
- Quatre compléments documentaires intégrés :
  - **6.18** : raccordement technique du Drive ;
  - **6.8** : reconnaissance de texte (OCR) des PDF numérisés, avec ses limites signalées ;
  - **6.6** : critères pour un changement de personne ou de chantier ;
  - **6.15** : critères de réussite de l'expérimentation.
- Priorités 1 à 5 inchangées (vérifié ligne à ligne). La recette A5 et la sécurisation restent prioritaires.
- **N° 8, étape A (relevés Cloudflare, 21 h 02, avis indépendant favorable)** :
  - SIGMA TEST : déploiement réf. TEST-C du 8 décembre à 20 h 56 min 59 s, « Ready », branche `sigma-test` ; quatre secrets chiffrés ; `MODE_TEST` = 1 ; **`BASE_ESSAI` = `recette-a5`** ; origine conforme ; `COFFRE` = `sigma-test_Coffre`.
  - Production : réf. PROD-1 du 1er décembre à 19 h 27 min 06 s, inchangée.
- **N° 8, étape B — écart signalé par le propriétaire et le contrôleur indépendant (21 h 04), arrêt appliqué.**
  - Premier état de `recette-a5` (20 h 04 min 14 s UTC) : identifiant `769a994b…`, structure `16f3797b` (celle du code de production), 20 tables, 2 index, contrôles à zéro ; **3 lignes au lieu d'1** : `sessions` 1, `conso` 1, `demandes` 1.
  - Aucun chargement, aucun compte créé, aucune ligne supprimée.
  - **Analyse des trois agents** :
    - `demandes` ne s'écrit que par POST /assistant, avant l'appel à l'IA ; `conso` (type très probablement `sigma`) seulement après la réponse : **une question posée à l'assistant, à laquelle l'IA a répondu**, sur la clé de SIGMA TEST.
    - Rejeu sur serveur local (Qualité) : ni l'accueil, ni la reconnexion, ni la voix, ni la page d'état ne posent de question d'eux-mêmes. L'absence de `briefings`, `reglages` et `partage` montre que l'accueil n'est pas resté ouvert. Cause la plus probable : le bouton « Tester » des réglages de connexion, comme au n° 2 ; autre possibilité, une phrase dite à Sigma après un geste.
    - Sécurité : seule une adresse de `ADRESSES_AUTORISEES` connectée par Google a pu le faire ; ce qui a pu partir vers le modèle se limite à la phrase, à l'état local de la page sur l'adresse de SIGMA TEST (valeurs par défaut fictives) et à des outils vides ou neutralisés. Aucune autre base lisible. Aucune raison de sécurité d'arrêter.
    - Maintenance : la recette reste exploitable sans rien supprimer ; aucun effet sur le n° 9 ; comparer **table par table** et non plus en total.
  - **Constat de Qualité, utile pour la suite (I1)** : ouvrir l'accueil avec une session fait partir d'eux-mêmes `GET /briefing` (préparation du briefing du jour par l'IA, écriture de `briefings` et `reglages`) et `POST /partage` (écriture des listes partagées). L'étape D passe par l'accueil pour atteindre « Gérer les comptes » : elle fera donc un appel à l'IA non prévu au n° 8, qui doit être annoncé et accepté.
  - **Lien probable avec la réserve sur `partage` dans `principal`** (6 → 7 décembre) : une simple ouverture de l'accueil avec une session suffit à réécrire les listes partagées. Explication compatible, non démontrée.

## 8 décembre, 21 h 11 — Recette suspendue : données réelles envoyées à l'IA (incident 20)

- Le propriétaire confirme : il a cliqué sur « Tester » à la reconnexion, et de vraies données de SIGNATURE avaient été saisies dans la page de SIGMA TEST sur son ordinateur. Le contrôleur indépendant recommande de suspendre ; la recette est suspendue. Rien n'est supprimé, chargé ni déployé sans accord.
- **Analyse des trois agents** (code identique dans `b19ce34`, `bb3d53b`, `e6e97c2` et `a61bead`) :
  - **Qualité** : « Tester » envoie au modèle l'état local de la page, tel quel (`etatPourAssistant` → `decrireEtat` = `JSON.stringify`). Cela comprend les tâches, les chantiers et leur avancement, les rendez-vous du jour, la liste « famille / salariés », le prénom, la ville et la météo. Les chiffres de la page Finances, le planning et les échéances locaux ne partent pas.
  - **Qualité, réenregistrement automatique** : la seule écriture en base sans geste est `POST /partage` pour la liste `chantiers`. Elle a lieu à la première ouverture de l'accueil en Direction sur un navigateur (repère `dashboard-chantiers-repris` absent) : les chantiers de l'appareil sont **ajoutés** à la liste de la base en service. Ensuite, toute modification locale renvoie la liste entière. L'accueil prépare aussi de lui-même un briefing.
  - **Sécurité** : incident de confidentialité réel mais limité. Même fournisseur et même modèle que la production ; il faut que le propriétaire vérifie que la clé de SIGMA TEST appartient à la même organisation. Mesures et garde-fous proposés. RGPD : à apprécier par le propriétaire, sans affirmation juridique.
  - **Maintenance** :
    - `recette-a5` : 3 lignes techniques, aucune donnée de SIGNATURE ; à garder.
    - `principal` de SIGMA TEST : à vérifier par les empreintes après retour. Son contenu réel éventuel dans `partage.chantiers` ne se tranche qu'avec une sauvegarde déchiffrée, lue par le propriétaire seul.
    - Recommandation : option B, retour maintenant sur `principal` (`625f034`), nettoyage, vérification, puis reprise un autre soir.
- Incident 20 inscrit dans `docs/incidents.md`, sans les données. Tâche 1.21 « À proposer » ajoutée au tableau de suivi, sans développement.

## 8 décembre, 21 h 16 — Retour sur `principal` (option B, autorisé par écrit : « version 625f034, contenu identique à e6e97c2, exclusivement sur la branche sigma-test »)

- **Avant l'envoi** : les trois agents sont favorables.
  - Maintenance : parent `a61bead`, arbre `135d378` = `e6e97c2`, aucune variable `BASE_ESSAI`, aucune migration, `recette-a5` et `recette-a4` non ouvertes.
  - Sécurité : nettoyer le navigateur avant toute reconnexion.
  - Qualité : 20 tests sur 20. Le nettoyage par « Effacer les données du site » est limité à l'adresse de SIGMA TEST. La page de sauvegarde ne recrée aucune clé, mais **elle ne permet pas de se connecter**. Après un nettoyage, la connexion par l'accueil ajouterait « Chantier A, B, C » à `principal` et préparerait un briefing (appel à l'IA). Deux clés posées avant la connexion évitent l'un et l'autre (mesuré en local).
  - `sigma-test` = `a61bead` et `main` = `4d3aba7`, relus juste avant l'envoi.
- **Envoi** à 20 h 18 min 11 s UTC : `a61bead..625f034` sur `sigma-test`, et seulement là. Tests de non-régression réussis à 20 h 18 min 44 s ; construction « Workers Builds: sigma-test » réussie à 20 h 19 min 15 s UTC.
- **Quelle version répond** : `/urgence` répond « Introuvable » ; la page d'état servie a l'empreinte `7f2ec896…`, celle de `e6e97c2`. SIGMA TEST est revenu à la version du n° 7.
- **Production** : `main` = `4d3aba7` ; pages en ligne identiques à `4d3aba7` ; Worker de production inchangé.
- **Restent à faire** :
  - relevés Cloudflare (`BASE_ESSAI` absent) ;
  - nettoyage du navigateur et reconnexion protégée, par le propriétaire ;
  - état de `principal`, comparé table par table à la référence du n° 7 (51 lignes, 24 empreintes) ;
  - contrôle indépendant.
- `recette-a5` reste conservée telle quelle (3 lignes) ; elle n'est plus ouverte.

## 9 décembre, 11 h 24 — Bilan du moteur proactif validé

- Contrôle indépendant favorable avec réserves (commit `8224e22`).
- Le propriétaire valide le maintien du moteur proactif en production et de l'offre gratuite de Cloudflare.
- Neuf exigences de conception sont inscrites pour le futur centre de maintenance (CM.1 à CM.9, en réserve, sans développement).
- Prochaine étape : le propriétaire consulte les journaux Cloudflare pour établir pourquoi les réponses de l'IA sont inutilisables (tâche 2.6). Aucun changement de code ni de réglage, aucun déploiement. La recette A5 reste suspendue.

## 9 décembre, 11 h 41 — Briefings automatiques : cause établie, pause proposée

- Cause des briefings vides établie (voir le complément du bilan du moteur proactif) ; protocole de correction prêt (`protocole-briefing-ia.md`).
- Décision du propriétaire : mettre en pause les briefings automatiques par le réglage existant, sans modification du code ; conserver le moteur, les horaires, les historiques et les briefings à la demande ; reporter la correction (2.6) jusqu'à SIGMA BRAIN. Procédure de pause présentée ; aucune intervention avant son accord.

## 9 décembre, 11 h 44 — Briefings automatiques en pause (production)

- Le propriétaire a désactivé le traitement programmé dans SIGMA PRODUCTION par le réglage existant. Le bouton affiche « Arrêté · remettre en marche ». Aucune modification du code, aucun déploiement, aucune donnée supprimée.
- Effet attendu, d'après le code `4d3aba7` : le déclencheur passe encore, mais s'arrête aussitôt, sans écrire en base. En production, il ne portait que les briefings : aucune autre fonction n'en dépend. Les briefings à la demande restent disponibles.
- Vérification par le propriétaire le 10 décembre après 8 h. Un faux signalement « briefings prévus non préparés » peut s'afficher jusqu'au 16 décembre ; c'est un effet d'affichage connu.
- La correction des briefings par l'IA (2.6) est reportée jusqu'à SIGMA BRAIN. Priorités suivantes : clôture de l'incident 20, sécurisation de SIGMA TEST (1.21 à 1.26), reprise de la recette A5.

## 9 décembre, 17 h — Clôture de l'incident 20 : retour vérifié, briefings de SIGMA TEST arrêtés

- **Relevés Cloudflare** (propriétaire, avec le contrôleur indépendant) :
  - SIGMA TEST : dernier déploiement réf. TEST-D, du 8 décembre à 21 h 19 min 10 s, à 100 % du trafic ;
  - quatre secrets présents, `BASE_ESSAI` absent ;
  - classe `sigma-test_Coffre` ; bases `principal` et `recette-a5` présentes.
- **Navigateur** :
  - profil Chrome dédié « SIGMA TEST », sans synchronisation, mémoire locale vide au départ ;
  - deux réglages protecteurs posés et vérifiés (`['1', 'non']`) avant la reconnexion.
- **État de `principal`, 17 h 03 min 35 s**, comparé à la référence du n° 7 (51 lignes) :
  - identifiant, structure, index, contrôles et numérotation identiques ;
  - 56 lignes, `partage`, `comptes`, `taches` et `journal` identiques ;
  - quatre écarts, tous expliqués par le code de `e6e97c2` :
    - `sessions` +1 : la reconnexion ;
    - `briefings` +1, `conso` +2 et `reglages` +1 : le passage programmé du 9 décembre à 6 h, sur la base `principal` de SIGMA TEST — un briefing, les lignes « passage » et « briefing » du jour, et la clé `proactif:programme:essais:2026-12-09`.
  - Aucun appel à l'IA par la reconnexion : réglage `dashboard-briefing` = `non`, briefing du jour déjà présent et simplement relu, `demandes` inchangée.
- **Briefings programmés de SIGMA TEST arrêtés** par le propriétaire avec le réglage existant (« Arrêté · remettre en marche »). Motif : chaque matin, ce traitement envoyait à l'IA le contenu de `principal`, dont la table `partage` n'est pas encore vérifiée.
- **État de 17 h 22 min 08 s**, comparé à 17 h 03 : 58 lignes, 22 tables identiques, deux écarts conformes au code :
  - `reglages` +1 : première écriture de la clé `proactif:programme:reglages` ; elle n'existait pas, les valeurs par défaut s'appliquaient (`reglerProgramme`) ;
  - `journal` +1 : la ligne « Traitement programmé réglé — désactivé », écrite par la route /conso (`noter`).
- **Nouvelle référence de SIGMA TEST** : l'état du 9 décembre, 17 h 22 min 08 s (58 lignes).
- **Reste à faire pour clore l'incident 20** :
  - vérifier le contenu de `partage` sans transmettre de donnée ;
  - remise au propre éventuelle, sur accord ;
  - analyse de confidentialité (1.26).

## 9 décembre, 17 h 42 — Vérification de `partage`, référence de 59 lignes, analyse 1.26

- **Vue Chantiers** lue à l'écran par le propriétaire, avec les réglages protecteurs : 3 chantiers « [ESSAI] », 3 « Chantier A, B, C » et **aucun chantier réel**. Avis indépendant favorable.
- **État de 17 h 42** : 59 lignes ; seule `sessions` change (+1, reconnexion).
  - Maintenance confirme d'après le code : `creerSession` ajoute une ligne ; avec les deux réglages, l'accueil et la vue Chantiers n'écrivent rien (`refleter` n'enregistre que sur l'appareil ; `garder` n'envoie rien sans changement ; briefing automatique arrêté).
  - **Nouvelle référence de SIGMA TEST : 9 décembre, 17 h 42, 59 lignes.**
- **Réserve du 6–7 décembre sur `partage` levée** : la reprise automatique a ajouté à la liste les exemples « Chantier A, B, C » à la première ouverture de l'accueil en Direction. C'est conforme au code et aux six chantiers observés. Les briefings de SIGMA TEST sur `principal` n'ont donc envoyé que des chantiers fictifs.
- **Point de vigilance (Z1)** : effacer les données du site réarme cette reprise. Les réglages protecteurs doivent être reposés après chaque effacement, avant toute ouverture de l'accueil ; la consigne est inscrite dans la procédure.
- **Analyse 1.26 rédigée** (`incident-20-confidentialite.md`). Clôture subordonnée à quatre conditions : ancien profil nettoyé ; organisation de la clé de test et ses conditions ; envois dénombrés, n° 2 confirmé, `principal` confirmé fictif ; registre interne et décision motivée.
- **Conditions de reprise de la recette A5** (Maintenance) : aucun développement n'est indispensable. La reprise se fait par consignes et réglages ; les versions n° 8 (`a61bead`) et n° 9 (`b6ca048`) restent valables. Les tâches 1.21 à 1.24 sont souhaitables, mais pas préalables ; c'est une décision du propriétaire.

## 9 décembre, soir — Étude de la sécurisation durable de SIGMA TEST (1.21 à 1.24)

- À la demande du propriétaire, après avis du contrôleur indépendant : sécuriser SIGMA TEST sans dépendre de manipulations dans la console avant de reprendre la recette A5.
- Synthèse des trois agents : `etude-securisation-sigma-test.md`.
  - Défense côté serveur derrière `estEssai(env)` : clé d'IA et clé de voix masquées par le verrou d'essai, réponses simulées, `etat` de la page ignoré, programme et briefing automatiques coupés, écritures sans « [ESSAI] » refusées, autorisation exceptionnelle datée dans la configuration.
  - Confort côté page, injecté seulement dans la copie servie par SIGMA TEST ; `index.html` du dépôt inchangé.
  - Nouvelles versions E′, A′ et B′ à recontrôler.
  - Estimation : 3 à 4 jours ouvrés.
- Aucun développement autorisé. La recette A5 reste suspendue.

## 9 décembre, soir — Plan de sécurisation de SIGMA TEST proposé

- Orientations du propriétaire : IA simulée dynamique, double protection pour un appel réel, clé absente par défaut, espace de travail Anthropic dédié, recette A5 suspendue.
- Plan définitif : `plan-securisation-sigma-test.md`. Il comprend :
  - une garde réseau à l'entrée du Worker de test, avec une liste blanche d'hôtes, qui couvre aussi les usages futurs ;
  - les fichiers de la production qui appellent l'IA inchangés ;
  - un simulateur fidèle aux échecs de la production ;
  - un compteur atomique ;
  - une liste stricte contrôlée sur la requête sortante ;
  - les lots L0 à L8, pour 8 à 10 jours ouvrés ;
  - les points d'arrêt P0 à P5, PR et PA5.
- Aucun développement autorisé : en attente de l'accord P0, après contrôle indépendant.

## 9 décembre, soir — Plan de sécurisation révisé (réserves R1 à R6)

- Décision du propriétaire (18 h 16) : architecture de `a8fddfa` validée, accord P0 refusé tant que les réserves R1 à R6 du contrôle indépendant ne sont pas levées. Seule la mise à jour documentaire est autorisée.
- Trois agents en lecture seule : Développeur (Maintenance), Sécurité, Contrôleur (Qualité).
- Plan révisé : `plan-securisation-sigma-test.md`. Correspondance réserves → solutions → tests → critères : `recette/correspondance-r1-r6.md`.
- Principaux changements :
  - garde importée en premier et figée, liste fine (méthode, chemin, paramètres), redirections et WebSocket refusés, liaisons limitées à `COFFRE`, journal persistant ; CSP et micro bloqué sur la copie servie ;
  - matrice de 10 configurations invalides, chacune donnant 503 ;
  - appel réel : demande en attente, confirmation, relecture par le serveur, transaction unique, aucune nouvelle tentative non comptée ;
  - jeux synthétiques approuvés par empreinte, inventaire des routes d'écriture ;
  - « voir comme » obligatoire, en lecture pure par liste blanche ;
  - dix critères de L8 mesurables, tolérance 0 ;
  - estimation : 13 à 16 jours ouvrés (au lieu de 8 à 10).
- Deux choix laissés au propriétaire à P0 : refus ou masquage d'une clé d'IA présente hors séance ; trace de « voir comme ».
- À soumettre au contrôle indépendant avant P0. Aucun développement, aucun déploiement. Recette A5 suspendue ; incident 20 traité à part.

## 9 décembre, 18 h 30 et suite — Précisions finales C1 à C5

- Second contrôle indépendant : architecture validée, avis favorable sous réserves documentaires finales C1 à C5.
- Décisions du propriétaire :
  - arrêt de SIGMA TEST si une clé d'IA reste présente hors séance, avec une procédure de récupération ;
  - « voir comme » journalisé dans Cloudflare, sans écriture métier ;
  - L5b obligatoire ;
  - approbation des jeux au point PJ ;
  - tout appel envoyé compté définitivement.
- Réponses intégrées au plan et à la table de correspondance :
  - **C1** : météo simulée en essai (plus de géocodage ni de valeur envoyée à un tiers), liste blanche réduite à Google `certs`, CSP complète avec empreintes de scripts, copie nettoyée, tests sur le Worker construit sous Miniflare sans réseau ;
  - **C2** : point d'entrée propre à l'essai et marqueur de construction, indépendants de `MODE_TEST`. Constat : les pages étaient servies sans passer par le Worker ; corrigé par `run_worker_first` et `ASSETS`. Prévisualisations de la production à vérifier en L0 ;
  - **C3** : corps exact conservé en morceaux masqués, vérifié, supprimé ; identifiant de séance aléatoire ; automate de réservation, restitution unique et limitée à la séance ;
  - **C4** : classement de chaque colonne, test traceur, mutations, relevé SQL ;
  - **C5** : écritures techniques en liste fermée, critères réécrits, table des sources de preuve, archivage des journaux hors du dépôt.
- Arbitrages entre agents :
  - les sorties admises sont comptées dans les journaux, pas en base, pour que l'ouverture de l'accueil n'écrive rien ;
  - l'exhaustivité est prouvée par rapprochement avec le banc et la capture Chrome.
- Estimation : 14 à 18 jours ouvrés. Choix restant à P0 : météo simulée ou prévisions réelles à coordonnées fixes.
- Aucun développement, aucun déploiement. Recette A5 suspendue ; incident 20 à part.

## 9 décembre, 18 h 43 — Accord P0, début du lot L0

- Contrôle indépendant final sur `dbcf010` : avis favorable P0. Le propriétaire valide le plan et autorise le développement dans le seul périmètre de SIGMA TEST, en commençant par L0.
- Décisions confirmées : IA simulée de niveau 2 ; météo et actualités entièrement simulées ; espace de travail Anthropic dédié ; clé absente par défaut ; arrêt si une clé reste présente hors séance ; double autorisation ; tout appel envoyé compté ; PJ ; L5b obligatoire et journalisé dans Cloudflare ; 14 à 18 jours ouvrés.
- Corrections faites : lignes R1.3 (`COFFRE` et `ASSETS`), R1.9 (journaux et écritures techniques distingués), R6.9 (onze critères).
- Points de vigilance V1 à V5 ajoutés au plan et à la correspondance : prévisualisations de la production, retour arrière sans garde, plafond cumulé sur plusieurs séances, demandes expirées après un arrêt, journaux.
- Non autorisés : déploiement, fusion vers `main`, appel réel, reprise de A5. Production intacte. Incident 20 à part.

## 9 décembre, 18 h 51 — L0 suspendu : Preview URLs de la production activées

- Relevé du propriétaire (étape 1, lecture seule) : version active de la production inchangée à 100 %, branche `main`, constructions de branches désactivées, workers.dev activée, **Preview URLs activées**, aucun domaine personnalisé. Aucun réglage modifié.
- Analyse des trois agents :
  - anciennes versions de la production joignables avec la base et les secrets de production, sans journal ;
  - même exposition pour SIGMA TEST, sans garde, avec `recette-a4` et la clé d'IA ;
  - aucune dépendance de SIGMA à ces adresses ;
  - avec wrangler 4.167.0, une coupure dans le tableau de bord peut être annulée au prochain déploiement.
- Procédure préparée : `procedures/coupure-preview-urls.md`. Elle comprend une coupure immédiate dans le tableau de bord, puis le réglage inscrit dans la configuration (essai en L1 ; production à la prochaine publication).
- En attente de l'accord écrit du propriétaire. Aucune modification, aucun déploiement.

## 10 décembre, matin — Accord pour la coupure des Preview URLs ; identifiants neutralisés

- Accord écrit du propriétaire (8 h 51) : désactivation des Preview URLs dans le tableau de bord Cloudflare, d'abord pour `assistant-dashboard-travail`, puis pour `sigma-test` après validation complète de la première intervention. L'accord est limité à `procedures/coupure-preview-urls.md`.
  - Conditions : workers.dev maintenu ; aucun autre réglage, aucun secret, aucun déploiement ; ni base ni donnée modifiée ; moteur proactif inchangé ; anciennes adresses testées sans connexion, sans écriture ni appel à l'IA ; versions actives relevées avant et après ; après 10 h ; contrôle indépendant après chaque serveur.
- Identifiants des versions Cloudflare remplacés dans la documentation publique par des références neutres : PROD-1 (production, 1er décembre) ; TEST-A (6 décembre) ; TEST-B, TEST-C et TEST-D (8 décembre). Historique GitHub non réécrit ; aucune de ces valeurs ne figure sur `main`.

## 10 décembre, 9 h 07 — Étude d'organisation en deux axes

- Demande du propriétaire : avancer les tableaux de bord et SIGMA BRAIN (axe 2) en parallèle de la sécurisation (axe 1, prioritaire). Étude seulement.
- Synthèse des trois agents : `organisation-deux-axes.md`.
  - État des lieux : une chaîne de 25 versions contrôlées, non déployées (jusqu'au lot A `03d8600`).
  - Dépendances avec les lots de sécurisation ; seul fichier commun : `serveur/src/index.js`.
  - Branches de l'axe 2 à partir de `03d8600`.
  - Définitions de prêt et de terminé.
  - Planning sur 5 semaines avec un rendez-vous hebdomadaire du propriétaire.
- Aucune décision prise ; aucun développement, aucune fusion, aucun déploiement.

## 10 décembre, 9 h 35 — Deux axes validés ; priorités de l'axe 2

- Principe des deux axes validé ; sécurisation prioritaire, sans retard.
- Priorités de l'axe 2 : centre de maintenance (phase 1 en lecture seule, plus un espace de contrôle indépendant), puis le Chef de chantier (pointage, photos, rapport vocal), le Conducteur, la Secrétaire, la Direction et SIGMA BRAIN.
- Autorisé : conception, fiches de besoins, tableau des droits, maquettes avec des données exclusivement fictives, dès maintenant.
- Branche de départ `03d8600` : accord de principe sous réserve de vérification (tâche 7.6).
- Non autorisés : code, fusion, déploiement, données réelles. Recette A5 suspendue.

## 10 décembre, matin — Axe 2 : fiches de conception

- Fiches rédigées par les trois agents (lecture seule) : `axe2/centre-maintenance-fiche.md` (7.1, 7.2) et `axe2/chef-chantier-fiche.md` (7.4).
- 7.6 : `03d8600` confirmée comme base de l'axe 2. Seul conflit avec la sécurisation : `serveur/src/index.js`. Les versions `a61bead` et `c897564` ne doivent jamais être fusionnées.
- Décisions attendues du propriétaire sur les deux fiches. Ni code, ni déploiement, ni données réelles.

## 10 décembre, 9 h 40 — Décisions sur les fiches ; maquettes à données fictives

- Décisions du propriétaire inscrites dans les deux fiches (`axe2/`).
- Maquettes publiées, données exclusivement fictives :
  - centre de maintenance : phase 1 en lecture seule (vue d'ensemble et contrôle sur ordinateur, téléphone), ajoutée sur la maquette existante, dont l'original du 1er décembre est conservé ;
  - Chef de chantier : accueil, pointage, photo et rapport sur téléphone ; pointage sur tablette ; semaine sur ordinateur.
- Ni code, ni fusion, ni déploiement, ni appel réel à l'IA, ni modification des environnements.

## 10 décembre, 10 h 52 — Preview URLs de la production coupées (L0, V1)

- Geste du propriétaire dans le tableau de bord Cloudflare, selon `procedures/coupure-preview-urls.md`, à 10 h 52 min 46 s. Aucun autre réglage, secret, déploiement ni donnée modifié.
- Relevés avant et après :
  - version active réf. PROD-1 inchangée, à 100 % ; 15 versions affichées avant et après ;
  - Production URL activée ; Preview URLs désactivées ;
  - adresse principale : réponse JSON « Introuvable » avant et après.
- Contrôle indépendant favorable (`controle-independant.md`). Réserves : le témoin était déjà inaccessible avant la coupure, la preuve repose donc sur le réglage ; pas de test fonctionnel complet ni de contrôle d'intégrité de la base de production.
- À faire :
  - contrôle de maintien du réglage le 11 décembre après 10 h ;
  - réglage à inscrire dans `wrangler.jsonc` lors de la prochaine publication de la production ;
  - revérification après chaque déploiement.
- Suite : coupure sur `sigma-test`, avec les mêmes précautions.

## 10 décembre, 14 h 59 — Preview URLs de SIGMA TEST coupées (L0, V2)

- Geste du propriétaire dans le tableau de bord, selon `procedures/coupure-preview-urls.md`. Aucun autre réglage, secret, déploiement ni donnée modifié ; clé d'IA laissée en place, à traiter avec un accord distinct.
- Relevés avant et après :
  - version active réf. TEST-D inchangée, à 100 % ; 15 versions ; taux d'erreur de 0 % ;
  - Production URL activée ; Preview URLs désactivées ;
  - constructions des branches secondaires désactivées ; branche `sigma-test` ; déclencheur programmé inchangé.
- Avertissement de Cloudflare sur le fichier de configuration : à examiner plus tard (probablement l'écart entre le réglage coupé et une configuration qui ne le précise pas), sans correction automatique.
- Contrôle indépendant favorable. Réserve : témoins déjà inaccessibles avant la coupure, preuve par les réglages seulement.
- À faire :
  - contrôle de maintien sur les deux environnements le 11 décembre après 10 h ;
  - `"preview_urls": false` à inscrire dans `wrangler.test.jsonc` en L1, avant P1, et dans `wrangler.jsonc` à la prochaine publication de la production.

## 10 décembre, 15 h 13 — L0, étapes 2 et 3 : relevés de SIGMA TEST (lecture seule)

- **Journaux** :
  - Workers Logs et journaux d'exécution activés ;
  - échantillonnage à 100 % ;
  - historique consultable sur 7 jours (événements visibles depuis le 3 décembre) ;
  - quota de 0,5 Go par jour ;
  - Traces et Issues désactivées ; aucun export externe.
  - Conséquence pour L8 : l'archivage doit se faire au plus tard 7 jours après chaque soirée ; le plan prévoit un export le soir même.
- **Construction** :
  - branche `sigma-test` ; constructions des branches de prévisualisation désactivées ;
  - commande `npx wrangler deploy --config wrangler.test.jsonc` ; répertoire `serveur` ;
  - déclencheur programmé présent.
- **Avertissement de Cloudflare** : il propose de renommer `sigma-test` le Worker décrit dans `serveur/wrangler.jsonc`.
  - Origine : la fonction de correction automatique de Workers Builds compare le nom du Worker dans le tableau de bord avec le champ `name` du fichier de configuration du répertoire. Elle lit `serveur/wrangler.jsonc` (le fichier de la production, nom `assistant-dashboard-travail`) et non le fichier passé par `--config`. Le déploiement d'essai n'en est pas gêné : il utilise `wrangler.test.jsonc`.
  - Risque : Workers Builds peut ouvrir une demande de fusion qui change ce nom. Si elle était acceptée puis portée sur `main`, les publications de la production viseraient le Worker `sigma-test`.
  - Constat du 10 décembre (API GitHub, lecture seule) : aucune demande de fusion de Cloudflare n'existe ; seules les 5 du propriétaire sont ouvertes.
  - Décision du contrôleur indépendant, reprise : **ne pas appliquer cette correction.**
  - Parades :
    - ne jamais accepter une demande de fusion de `cloudflare-workers-and-pages[bot]` ;
    - vérifier les demandes ouvertes à chaque contrôle ;
    - étudier en L1 une configuration d'essai qui fasse taire cet avertissement sans toucher au fichier de la production (par exemple un répertoire de construction propre à l'essai) ;
    - protéger `main` (proposition déjà faite).
- Aucune modification de configuration, de code, de secret ni de déploiement.
- Compléments du relevé (contrôle avec ChatGPT, lecture seule) :
  - « Persist logs to the Workers dashboard » activé ; durée de conservation non affichée ; offre Workers Free ; Logpush non vérifié séparément ;
  - Build command : aucune ; « Disable builds » désactivé ; aucun Deploy Hook ;
  - texte exact de l'avertissement : « Update serveur/wrangler.jsonc in your repo to keep settings consistent. On Wrangler v3.109.0+, we will auto-generate a PR to fix this after the build ».
  - La version de wrangler utilisée (4.167.0) est concernée : **une demande de fusion automatique peut apparaître après le prochain envoi sur `sigma-test`**, sans doute contre la branche `sigma-test`.
  - Elle ne sera jamais acceptée. Les demandes ouvertes seront vérifiées après chaque envoi (P1 et suivants), et toute demande de ce type sera fermée sans fusion, sur accord du propriétaire.

## 10 décembre, 15 h 25 — L0, étape 4 : profil Chrome réservé à SIGMA TEST

- Profil « SIGMA TEST » configuré par le propriétaire ; réglages vérifiés par le contrôleur indépendant sur captures.
  - Les deux extensions Google présentes ont été supprimées ; aucune extension.
  - Micro, caméra et position : non autorisés.
  - Traduction automatique, connexion automatique, suggestions de recherche et enregistrement des mots de passe : désactivés.
  - Correcteur orthographique de base conservé (jamais le correcteur amélioré).
- Règles d'usage :
  - ce profil ne sert qu'à SIGMA TEST, et SIGMA TEST ne s'ouvre que dans ce profil ;
  - aucune donnée réelle ;
  - réglages protecteurs reposés après tout effacement des données du site.
- Compléments du contrôle :
  - thème de couleur distinct, aucune connexion à Chrome, connexion automatique à Chrome désactivée ;
  - mode développeur des extensions désactivé ;
  - aucune exception pour le micro, la caméra ni la position ;
  - statistiques d'utilisation et rapports d'erreur désactivés, tout comme l'amélioration de la navigation ;
  - connexion automatique du gestionnaire de mots de passe désactivée.

## 10 décembre, 15 h 33 — L0, étape 5 : espace de travail Anthropic SIGMA TEST

- Espace « SIGMA TEST » créé par le propriétaire (couleur orange). Contrôlé par le contrôleur indépendant sur captures.
  - Plafond mensuel : 5 $. Consommation : 0,00 $.
  - **Aucune clé créée**, aucun membre ajouté ni invité.
  - Conservation des données : 30 jours, sans réglage propre à l'espace ; zone géographique États-Unis ; inférence en routage mondial ; limites de débit inchangées.
- Espace « Default » toujours présent, avec ses deux clés. Aucune clé révoquée.
- Plafond de l'organisation : 500 $.
- **Écart de manipulation** : le plafond de **l'organisation** a été mis à 5 $ par erreur, puis remis à sa valeur initiale de 500 $. Le plafond de 5 $ a ensuite été appliqué au seul espace SIGMA TEST.
  - Pendant ce court intervalle, un appel de la production à l'IA aurait pu être refusé si la dépense du mois dépassait 5 $ (les briefings automatiques sont en pause ; l'assistant reste utilisable).
  - À vérifier en lecture seule lors du contrôle du 11 décembre : aucune erreur de refus dans la console Anthropic ni dans les journaux de la production autour de 15 h 30.
  - Ce n'est pas un incident tant qu'aucun refus n'est constaté.

## 10 décembre, 15 h 42 — L0, étape 6 : identification de l'ancienne clé (lecture seule)

- Relevés du propriétaire, contrôlés par le contrôleur indépendant sur captures Anthropic et Cloudflare :
  - les noms, dates de création et historiques de consommation concordent avec l'affectation attendue : clé **sigma-test** pour SIGMA TEST, clé **dashboard-maison** pour la production ;
  - Cloudflare : 4 secrets pour `sigma-test`, 6 pour la production ; origines autorisées distinctes.
- Réserves :
  - valeurs et dates de modification des secrets invisibles dans Cloudflare ;
  - affectation fortement probable, non démontrée formellement ;
  - **consommation sur la clé sigma-test le 7 décembre**, à rapprocher de l'incident 20, qui retenait deux envois probables, les 6 et 8 décembre.
    - Piste à vérifier : le programme du matin de SIGMA TEST (de 3 h à 8 h UTC) tournait encore le 7 décembre, avant son arrêt le 9.
    - Ajouté aux points ouverts de l'incident 20.
- Procédure préparée : `procedures/revocation-cle-ia-sigma-test.md`. Désactivation réversible d'abord, observation de 24 à 48 h, puis suppression définitive sur accord distinct après P1.
- Aucune révocation, aucun retrait de secret, aucune création de clé.
- Détail des relevés (extraits de clés conservés hors du dépôt) :
  - **clé sigma-test** : créée le 3 décembre, expire le 2 janvier 2027 ; utilisée les **3, 4, 6, 7, 8 et 9 décembre** ; 70 588 unités en entrée, 4 276 en sortie ; 0,01 $ affiché ; dernière utilisation le 9 décembre ;
  - **clé dashboard-maison** : créée le 24 novembre, expire le 1er décembre 2027 ; utilisée les 1, 2, 3, 4, 7, 8, 9 et 10 décembre ; 98 000 unités en entrée, 20 549 en sortie ; 0,02 $ affiché ; dernière utilisation le 10 décembre ;
  - espace « SIGMA TEST » : aucune consommation, aucune clé ;
  - Cloudflare `sigma-test` : 4 secrets, dont la clé d'IA ; `MODE_TEST` = 1 ; origine propre à l'essai ; ni secret ProGBat, ni clé de voix, ni secret client Google ;
  - Cloudflare production : 6 secrets, dont la clé d'IA ; pas de `MODE_TEST` ; origine propre à la production.
- **Nouveau pour l'incident 20** : la clé sigma-test a servi aussi les **7 et 9 décembre**, et les 3 et 4 décembre.
  - L'analyse de l'incident indiquait « aucune consommation le 7 décembre » : ce point est contredit et doit être revu.
  - Piste : le programme du matin de SIGMA TEST (de 3 h à 8 h UTC), actif jusqu'à son arrêt le 9 décembre vers 17 h 22.
  - Question à résoudre : quelle base et quelles données étaient servies ces matins-là.
  - Les dates de la console sont à confirmer en UTC.

## 10 décembre, fin d'après-midi — Revue de la procédure de révocation par les trois agents

- **Sécurité** : désactivation réversible possible dès maintenant ; attendre P1 n'apporte aucune sécurité. Ajouts : concordance des unités, contrôle des 4 derniers caractères à la confirmation, usage normal de la production nécessaire comme preuve, un seul geste à la fois.
- **Développeur** :
  - usages de la clé sigma-test expliqués jour par jour ; les 7 et 9 décembre correspondent au programme du matin sur `principal`, avec des données fictives ;
  - désactivation : une seule tentative, sans boucle ni ligne de consommation ;
  - aucun effet sur la production ;
  - ne pas relancer le programme de SIGMA TEST tant que le secret reste en place.
- **Contrôleur** : plan de contrôle avant, après, à 24 h et à 48 h ; preuve par un usage naturel de la production ; erreurs d'authentification de `sigma-test` comme signal ; historique de la clé à garder avant la suppression ; **export urgent des journaux de `sigma-test`** (7 jours de conservation).
- Procédure mise à jour : `procedures/revocation-cle-ia-sigma-test.md`. Incident 20 complété. Aucun geste fait.

## 10 décembre, fin d'après-midi — Axe 2 : Conducteur de travaux

- Fiche de conception (`axe2/conducteur-fiche.md`).
  - Constat important : les listes du conducteur couvrent toute l'entreprise. La limite par chantier côté serveur (1.15) est un préalable.
- Cadre commun des maquettes (`axe2/cadre-maquettes.md`) : grille de 10 critères, jeu de données commun, calendrier de validation, dossier de validation.
- Maquettes du Conducteur publiées (données fictives du jeu commun) :
  - téléphone : accueil « mes chantiers » et visite avec validation de l'avancement ;
  - tablette : contrôle des pointages ;
  - ordinateur : bureau.
- Ni code, ni déploiement.

## 10 décembre, 16 h 27 — Conservation des journaux de SIGMA TEST (L0, condition 1)

- Exports faits en direct par le propriétaire, sous le contrôle indépendant. Cloudflare limite chaque téléchargement à 2 000 événements : 4 exports, chacun en JSON et en CSV.

| Période | Succès | Erreurs | Total |
|---|---:|---:|---:|
| 3 et 4 décembre | 883 | 23 | 906 |
| 5 et 6 décembre | 1 461 | 16 | 1 477 |
| 7 et 8 décembre | 1 147 | 8 | 1 155 |
| 9 et 10 décembre (jusqu'à 16 h 20) | 1 095 | 58 | 1 153 |
| **Total** | **4 586** | **105** | **4 691** |

- Les 8 fichiers sont conservés dans un dossier privé du propriétaire, consacré à l'incident 20. **Aucun journal brut n'est publié.**
- Réserves :
  - le relevé initial affichait 4 832 événements, soit un écart de 141 (expiration progressive possible, non démontrée) ;
  - le nombre réel d'événements dans chaque fichier, la date du plus ancien et les empreintes SHA-256 restent à établir localement.
- Méthode d'analyse locale préparée : `recette/outils/analyse-journaux-sigma-test.ps1`. Elle ne produit que des comptages, masque les adresses et n'envoie rien.
- Procédure de révocation : retour arrière corrigé selon la réserve R5. On établit d'abord quelle clé a été désactivée, on traite séparément l'erreur d'identification et la désactivation de la clé de production, et on fait les contrôles après réactivation.
- Incident 20 ouvert, y compris l'hypothèse d'un envoi de données réelles le 6 décembre. Aucune clé désactivée, aucune configuration modifiée.

## 10 décembre, 17 h 53 — Identification des clés : contrôle complémentaire, méthode proposée

- Contrôle indépendant :
  - clé `sigma-test` créée le 3 décembre ; Worker `sigma-test` créé le 3 décembre à 13 h 33 min 20 s ; clé `dashboard-maison` créée le 24 novembre ;
  - historiques distincts et cohérents ; `ANTHROPIC_API_KEY` présente dans les deux Workers, valeurs illisibles ;
  - journaux d'audit consultés, sans référence exploitable.
  - Conclusion : forte présomption, pas de preuve formelle.
- Méthode proposée : « jours disjoints » (6 et 10 décembre), en lecture seule. On croise l'usage par clé dans la console avec les appels à l'IA visibles dans les journaux de chaque Worker. Les journaux de la production du 6 décembre sont à exporter avant le 13 environ.
- Alternatives si la méthode ne conclut pas : attendre P1 (retrait du secret, puis observation), ou désactivation réversible sur accord distinct.
- Aucune action ; validation du propriétaire attendue.

## 10 décembre, 17 h 57 — Méthode des jours disjoints validée ; M3 seule autorisée

- Le propriétaire valide la méthode et autorise **uniquement M3** : consultation et export local, en lecture seule, des journaux de la production des 6 et 10 décembre.
- Réserves du contrôle indépendant :
  - vérifier la couverture et l'exhaustivité des journaux ;
  - harmoniser les fuseaux d'Anthropic et de Cloudflare ;
  - distinguer appels à l'IA réussis, tentatives et briefings rédigés par règles ;
  - privilégier le rapprochement des horaires et des unités ;
  - 48 h sans consommation ne suffisent pas, seules, comme preuve ;
  - confirmer la possibilité de réactiver une clé avant toute désactivation.
- L'outil PowerShell reste soumis à un contrôle indépendant avant exécution.
- Non autorisés : modification de la production, déploiement, appel à l'IA, désactivation.

## 10 décembre, 18 h 08 — Outil d'analyse des journaux : version 2 préparée

- La version 1 a fait l'objet d'un audit statique indépendant (empreinte conforme, aucune transmission, aucune modification). Elle n'est **pas autorisée** à l'exécution et reste au dépôt pour la traçabilité.
- Version 2 : `recette/outils/analyse-journaux-v2.ps1`, SHA-256 `aed65637aa53e9dfe785be53063a25a99c8c0c955a72a13b787d00c891ce0e20`.
  - Dossiers et listes de fichiers explicites et séparés pour TEST et PROD (6 fichiers JSON attendus) ; arrêt si un fichier manque ou si les dossiers se confondent.
  - Jours UTC (comme la console Anthropic) et heures de Paris ; export partiel signalé ; comparaison aux compteurs de Cloudflare (432 et 711).
  - Distinction des déclenchements programmés, des requêtes, des tentatives d'appel à l'IA (assistant, briefing, analytique) et des échecs constatés (rédaction par règles, erreurs de l'API). Les appels confirmés relèvent de la console Anthropic.
  - Liste blanche des routes ; aucun texte de message, aucune adresse, aucun identifiant dans le rapport ; erreurs de la production décrites par l'heure, la route, le statut, la classe d'erreur et le motif.
  - Doublons détectés par l'identifiant d'événement, ou à défaut par l'empreinte de l'événement ; champs utilisés indiqués dans le rapport.
  - Rapport jamais écrit par-dessus un fichier existant.
  - Écrite pour Windows PowerShell 5.1 (ASCII), avec un lecteur de secours pour les gros fichiers JSON.
  - Mode `-Test` sur données exclusivement synthétiques, avec 13 vérifications automatiques ; le dossier temporaire est supprimé à la fin.
- Limite : la version 2 n'a pas pu être exécutée dans l'environnement de travail de Claude (PowerShell indisponible). Le mode `-Test` est la première exécution prévue, après contrôle indépendant.
- Rappel : la concordance des jours disjoints est un indice, pas une preuve certaine si les journaux sont incomplets ou si un autre programme utilise ces clés.

## 11 décembre, 8 h 10 — M3 : journaux de la production exportés (lecture seule)

- Observabilité de la production : journaux et journaux d'invocation activés, conservés dans Cloudflare, échantillonnage à 100 % ; Traces et Issues désactivées ; aucune destination d'export automatique.
- **6 décembre (UTC)** : 432 événements, 432 succès, 0 erreur ; JSON 521 Ko, CSV 186 Ko.
- **10 décembre (UTC)** : 711 événements, 710 succès, 1 erreur ; JSON complet 1 335 Ko, CSV complet 517 Ko ; l'export JSON partiel est conservé à part.
- Fichiers conservés dans le dossier privé de l'incident 20. Aucun contenu publié.
- À vérifier : exhaustivité des exports ; cause de l'erreur du 10 décembre.
- Outil d'analyse **version 3** préparé (`recette/outils/analyse-journaux-v3.ps1`, SHA-256 `919bc543d1cd8dbb43462babdc5877da3820729b9a1e1414d29145fa49534d5c`) :
  - export partiel déclaré à part (`-FichiersExclus`), haché, jamais compté ;
  - export partiel détecté en heure UTC (correction : la version 2 aurait signalé à tort une journée UTC complète) ;
  - compteurs attendus indiqués par nom de fichier ;
  - noms de champs filtrés ;
  - **contrôle de sortie** qui bloque le rapport, sans rien écrire, s'il contient une adresse, un lien, un motif de clé ou une longue chaîne opaque.
  - Non exécutée ; soumise au contrôle indépendant.
- Aucune modification de la production, aucun déploiement, aucun appel à l'IA, aucune désactivation.

## 11 décembre, 8 h 13 — Outil d'analyse : version 2 refusée à l'exécution ; version 3 corrigée

- Contrôle statique indépendant de la version 2 : empreinte conforme ; **exécution non autorisée**. Réserves :
  - R1 : libellés canoniques seulement ;
  - R2 : aucune divulgation par les noms de champs, les issues, les classes d'erreur, les noms de fichiers ou les messages d'exception ;
  - R3 : création exclusive et atomique du rapport ;
  - R4 : export partiel exclu, journées UTC contrôlées, comptages bruts et dédoublonnés, limites des motifs ;
  - séparation stricte de PROD et de TEST ;
  - mode synthétique sécurisé ;
  - tests de confidentialité.
- La version 2 est conservée pour la traçabilité. Une première version 3 (8 h 10, `919bc543…`) est remplacée avant tout contrôle.
- **Version 3 corrigée** : `recette/outils/analyse-journaux-v3.ps1`, SHA-256 `47db5ebaba8585efa9f1d12e58d4eb4d180f2cee112446931f50e6c9ca46b2fb`.
  - R1 et R2 :
    - routes, issues, classes d'erreur et motifs par listes blanches, toute autre valeur remplacée par un libellé fixe ;
    - fichiers désignés par TEST-1 à 4, PROD-1 et 2, EXCLU-n ;
    - noms de champs dynamiques jamais affichés, seulement leur nombre ;
    - messages d'arrêt réduits aux motifs de blocage ou au type d'erreur ;
    - contrôle de sortie qui bloque le rapport.
  - R3 : ouverture en création exclusive (`CreateNew`), refus si le rapport existe.
  - R4 :
    - exports partiels déclarés à part, jamais comptés ;
    - chaque fichier PROD associé à son jour UTC, avec arrêt si un événement en sort ;
    - comptages bruts et dédoublonnés ;
    - limites des motifs écrites dans le rapport.
  - Séparation : exactement 4 fichiers TEST et 2 fichiers PROD ; chemins résolus ; dossiers distincts et non imbriqués ; noms et empreintes en double refusés ; Worker exact (`sigma-test`, `assistant-dashboard-travail`) exigé.
  - Mode synthétique : dossier temporaire unique, suppression garantie par un bloc finally et vérifiée ; code de sortie 0 en cas de réussite, 1 en cas d'échec ; analyse réelle arrêtée avec le code 2.
  - Tests synthétiques : comptages bruts et dédoublonnés, tentatives, cron, export partiel non compté, compteurs, issue et classe hors liste masquées, 10 motifs de fuite interdits (dont des noms de champs piégés), refus d'écrasement, blocage du contrôle de sortie, jour UTC incohérent, Worker inattendu, fichiers identiques, fichier absent.
- Non exécutée ; PowerShell indisponible dans l'environnement de Claude. Soumise au contrôle statique indépendant.

## 11 décembre, 8 h 39 — Outil d'analyse : version 3 refusée ; version 4 préparée

- Contrôle statique indépendant de la version 3 (empreinte `919BC543…`, blob Git `a3ce5995…`) : empreinte conforme ; **refusée en l'état, y compris en mode synthétique**.
  - Confirmés : exclusion déclarative, journées UTC, association des compteurs par fichier, contrôle final.
  - Non levées : R1 à R4 ; séparation PROD et TEST ; mode synthétique ; références erronées à la version 2.
- Constat de traçabilité : le contrôle a porté sur la **première** version 3. Une version 3 corrigée (`47db5eba…`, 8 h 13) n'a pas été contrôlée. La version 4 en repart.
- **Version 4** : `recette/outils/analyse-journaux-v4.ps1`, SHA-256 `97e4ce0fdaa75057b53169243f94bf1280f3f3220daca402ca1c43967e0d0627`. Tableau de correspondance entre réserves et lignes : `recette/outils/correspondance-v4.md`.
- Versions 1 à 3 conservées. Seule la préparation de la version 4 est autorisée ; aucune exécution.

## 11 décembre, 14 h 03 — Second contrôle de la V3 corrigée ; version 5 préparée

- Second contrôle statique de la V3 corrigée (SHA-256 `47DB5EBA…`, blob `749ac25a…`) : empreinte conforme ; R1, R2 et R3 confirmées pour le fonctionnement normal ; **défavorable à l'exécution**.
  - Défauts bloquants : assertion du test synthétique (9/8 au lieu de 8/7) ; contrôle du Worker après dédoublonnage et Worker absent non bloqué ; suppression possible d'un dossier non créé.
  - R4 à finaliser : exclusion obligatoire, jours et compteurs PROD imposés, dates et comptages, sens de CONFORME, analytique et motifs multiples, chemins non locaux et alias, tests ciblés.
- La version 4 (`97e4ce0f…`, non contrôlée) contenait les mêmes défauts : elle est remplacée, mais conservée.
- **Version 5** : `recette/outils/analyse-journaux-v5.ps1`, SHA-256 `f1870dc95708bf6ab92e766ad44182849d6e7bfc850179ef65d6f23a33131af2`. Correspondance : `recette/outils/correspondance-v5.md`.
- Aucune exécution, aucun déploiement, aucune modification des serveurs ni des clés, aucun appel Anthropic avant le prochain avis indépendant.

## 11 décembre, 14 h 10 — V4 refusée ; version 5 complétée

- Contrôle statique indépendant de la V4 : SHA-256 recalculé `97E4CE0F…0627`, **identique** à celui annoncé ; blob Git `8f6af950…` confirmé. **Défavorable à toute exécution** : les trois défauts bloquants sont toujours présents (lignes 450, 211–216, 402–407 et 482–488). R1 à R3, les périodes TEST obligatoires et la colonne analytique sont confirmés.
- La première rédaction de la V5 (`f1870dc9…`), publiée avant ce verdict et jamais contrôlée, a été complétée sur deux points : exclusion des fichiers non conformes des conclusions comparatives, distinction entre occurrences de motifs et incidents API.
- **Version 5 à contrôler** : SHA-256 `abc9e773718aee21c1d78b63f112798708a4f7fe761441dafb3f6d2282caed49`. Correspondance : `recette/outils/correspondance-v5.md`. V4 conservée.
- Aucune exécution, aucune modification serveur, aucune modification ni désactivation de clé.

## 11 décembre, 14 h 12 — V5 (première rédaction) : avis favorable au seul test synthétique

- Contrôle statique indépendant de la V5 **première rédaction** : SHA-256 recalculé `F1870DC9…1AF2`, **identique** à l'empreinte annoncée à 14 h 03 ; blob Git `51a7391b…` (commit a811a09) confirmé.
- B1, B2, B3 corrigés ; R1, R2, R3 levées statiquement ; R4 largement traitée.
- **Avis favorable au seul test synthétique** de cette révision (`F1870DC9…`).
- Analyse réelle en attente. Limites relevées :
  - les fichiers dont le nombre brut diffère du compteur Cloudflare alimentent encore le tableau comparatif ;
  - l'identité effective de l'export partiel reste à confirmer ;
  - les limites du dédoublonnage sont à prendre en compte.
- Point de traçabilité : la V5 complétée (`ABC9E773…`, blob `8820d98c…`, commit c1142cf) traite la première limite. Elle **n'a pas été contrôlée** et n'est couverte par aucun avis.
- Le test synthétique lui-même n'a jamais été exécuté (PowerShell indisponible dans l'environnement de préparation).
- Aucune analyse des journaux réels, aucune désactivation de clé, aucune modification de serveur.

## 11 décembre, 14 h 14 — Test synthétique de la V5 complétée : échec ; version 6

- Test synthétique de la V5 complétée (commit c1142cf, SHA-256 `ABC9E773…ED49` vérifié localement), exécuté par le propriétaire sous Windows PowerShell 5.1.26100 : **ÉCHEC, code 1**. Une seule assertion en échec : « nom court (alias) non bloqué ». Tous les autres contrôles sont passés. Dossier temporaire supprimé.
- Cette révision n'avait pas reçu d'avis indépendant ; l'avis favorable au seul test synthétique portait sur `F1870DC9…`.
- Cause : sous .NET Framework, `GetFullPath` développe les noms courts avant la comparaison.
- **Version 6** : SHA-256 `8b5beb8b35ac2daa3cecfdaa211a29d5cdb807b3403253bf40637c7ebe09e5e6`. La détection porte sur le chemin donné, avant normalisation, et des tests ont été ajoutés. Détail : `recette/outils/correspondance-v6.md`.
- Aucun journal réel traité, aucun serveur ni aucune clé modifiés.

## 11 décembre, 14 h 17 — Test synthétique de la V6 : réussi

- Test synthétique indépendant de la V6 (commit 25c0086), sous Windows PowerShell 5.1.26100.10248.
- SHA-256 vérifié localement : `8B5BEB8B35AC2DAA3CECFDAA211A29D5CDB807B3403253BF40637C7EBE09E5E6`, identique à l'empreinte annoncée.
- **Résultat : RÉUSSI, code de sortie 0.** Aucune assertion en échec. Défaut des alias Windows corrigé. Dossier temporaire supprimé.
- Aucun journal réel traité, aucun appel Anthropic, aucun serveur ni aucune clé modifiés.
- **L'analyse réelle reste soumise à une autorisation distincte**, après vérification des fichiers sélectionnés et de l'identité de l'export partiel.

## 11 décembre, 14 h 20 — Contrôle préalable des exports : export partiel identique à l'export complet

- Contrôle en lecture seule des 7 exports JSON par le propriétaire, sans ouvrir leur contenu.
- 4 fichiers TEST présents, empreintes distinctes, périodes déclarées du 3 au 10 décembre sans chevauchement.
- **Blocage** : l'export PROD complet du 10 décembre et l'export partiel du même jour ont **la même taille et le même SHA-256**. Leurs dates de création sont différentes et correspondent aux deux opérations d'export.
- Conséquence : il n'existe qu'un seul jeu de données pour le 10 décembre, et l'on ne sait pas s'il est complet ou partiel. La V6 bloquerait à juste titre (« un fichier exclu est identique à un fichier compté »).
- SHA-256 local de la V6 conforme. Les fichiers sont hors OneDrive mais pas encore répartis en dossiers TEST et PROD distincts.
- Aucun fichier modifié, aucun contenu ouvert, V6 non exécutée. Procédure de traitement en attente de décision.

## 11 décembre, 19 h 21 — Rotation de la clé d'IA de SIGMA TEST : bilan du propriétaire

Relevés communiqués par le propriétaire (gestes réalisés par lui dans les consoles ; aucun geste de l'assistant) :

| Clé | Affectation | Statut |
|---|---|---|
| A | Ancienne clé TEST | Désactivée, **non supprimée** |
| B | Production | Active, inchangée |
| C | SIGMA TEST | Active |
| D | Nouvelle clé TEST | Active, validée |

| Heure de Paris | Cloudflare | Anthropic, clé D |
|---|---|---|
| 15 h 25 min 42 s | Succès | 12 929 jetons |
| 17 h 43 min 27 s | Succès, HTTP 200 (après désactivation de A) | 9 935 jetons |
| Total SIGMA TEST | 2 tests réussis | 22 864 jetons |

- Consommation du 11 décembre : SIGMA TEST 22 864 jetons ; production 199 037 jetons ; coût total inférieur à 3 centimes selon le relevé du propriétaire (actualisé à 18 h 58).
- Production : version PROD-1 inchangée, 100 % du trafic ; clé B active, non modifiée ; aucune intervention.
- **Verdict du propriétaire : rotation A → D validée intégralement**, confirmée conjointement par Cloudflare et Anthropic. SIGMA TEST fonctionne après désactivation de A.
- Suite : surveillance de 24 à 48 heures. Ni suppression définitive de A, ni intervention sur une autre clé sans autorisation distincte.

Points relevés pour la surveillance (constats, non des remises en cause) :
1. Deux clés sont actives pour SIGMA TEST (C et D) : préciser laquelle est posée dans Cloudflare et l'usage de l'autre.
2. Une clé est désormais présente dans SIGMA TEST alors que les lots L1 (arrêt si clé présente) et L3 (clé absente par défaut) ne sont pas encore développés, et que la tâche programmée de SIGMA TEST existe toujours : toute consommation imprévue de C ou D pendant la surveillance est à signaler.
3. Les deux tests sont des appels réels à l'IA dans SIGMA TEST, réalisés par le propriétaire.
4. L'identification de A par la méthode des « jours disjoints » n'a pas été achevée (export du 10 décembre en double) ; la désactivation de A a été décidée sans elle. A reste réactivable.
5. Les coûts sont ceux relevés par le propriétaire ; à rapprocher des montants de la console Anthropic lors du bilan de surveillance.

## 11 décembre, 19 h 23 — Bilan de la rotation validé par le propriétaire

- Le propriétaire valide le bilan de la rotation A → D, sur la base des résultats concordants de Cloudflare et d'Anthropic ; les deux tests sont confirmés, dont le second après désactivation de A.
- Consignes : A reste désactivée, sans suppression définitive ; B, C et D restent inchangées ; surveillance de 24 à 48 heures sans nouvel appel réel à l'IA ; affectation, nécessité et utilisation de la clé C à documenter sans intervention.
- Les contrôles restants de L0 se poursuivent pendant la surveillance, une étape à la fois. Bilan : `recette/bilan-l0.md`.
- Aucune modification de la production, aucun déploiement, aucun démarrage de L1 sans autorisation.

## 11 décembre, 19 h 25 — Clé C : affectation relevée (lecture seule)

- Contrôle du propriétaire dans la console Anthropic, sans modification : clé `SIGMA-TEST-C`, espace SIGMA TEST, créée le 11 décembre, expire le 10 janvier 2027, active, jamais utilisée, zéro jeton.
- Créée pour remplacer A ; valeur non conservée, d'où la création de D ; jamais posée dans Cloudflare ; pas une clé de secours.
- Conclusion : C est redondante et inutilisée ; D est la seule clé de test utilisée. C reste inchangée pendant la surveillance ; toute consommation de C serait une anomalie.

## 11 décembre, 19 h 26 — Conception du copilote vocal close ; nouvel export de la production du 10 décembre autorisé

- Conception fonctionnelle du copilote vocal validée (version 3.1) ; six réserves techniques inscrites dans SIGMA BRAIN.
- **Autorisé** : nouvel export, strictement en lecture seule, des journaux de la production du 10 décembre 2026. Conditions : journée complète en UTC ; formats JSON et CSV ; exports précédents conservés sans écrasement ; stockage exclusivement dans le dossier privé de l'incident 20 ; vérification du nombre d'événements et de la couverture horaire ; aucune transmission des journaux bruts à une IA ; aucune modification de la configuration Cloudflare.
- Restent soumis à autorisation distincte : exécution de l'outil V6, toute action sur la clé A, démarrage de L1. Ni développement du copilote vocal, ni fusion, ni appel réel, ni déploiement.

## 11 décembre, 20 h 11 — Maintien de la coupure des Preview URLs (production et SIGMA TEST)

Contrôle indépendant du propriétaire dans Cloudflare, en lecture seule :

| Contrôle | Production | SIGMA TEST |
|---|---|---|
| Production URL | Activée | Activée |
| Preview URLs | Désactivées | Désactivées |
| Trafic de la version active | 100 % | 100 % |
| Versions affichées | 15 | 15 |

- Production : version PROD-1 inchangée depuis le 1er décembre. Adresse principale : réponse JSON « Introuvable », identique au relevé du 10 décembre (comportement inchangé, sans test fonctionnel complet).
- SIGMA TEST : version active issue du remplacement autorisé du secret par la clé D, le 11 décembre à 14 h 46 (référence neutre TEST-E) ; aucun déploiement ultérieur.
- **Verdict favorable : les Preview URLs restent désactivées sur les deux environnements.**
- Aucune modification de serveur, de configuration ou de clé ; aucun appel à l'IA.

## 11 décembre, 20 h 14 — Nouvel export du 10 décembre, étape 1 : dossier préparé

- Sous-dossier `prod-2026-12-10-export-2` créé, vide, dans le dossier privé de l'incident 20 ; les sept fichiers d'origine sont inchangés.
- Anciens fichiers du 10 décembre : « complet » et « partiel », 1 366 715 octets chacun, même SHA-256 (`2553EAF7…6811`). Doublon confirmé.
- Aucun fichier modifié, aucun script exécuté.

## 11 décembre, 20 h 16 — Nouvel export du 10 décembre, étape 2 : compteur et export JSON

- Compteur Cloudflare de `assistant-dashboard-travail`, journée du 10 décembre en UTC : 711 événements (710 en succès, 1 en erreur), conforme au relevé M3.
- Export JSON enregistré dans `prod-2026-12-10-export-2` : 1 366 715 octets, SHA-256 `9EDFA5D3…7952`.
- Même taille que les deux anciens fichiers, empreinte différente : nature de la différence à déterminer (ordre des événements ou champs de même longueur, hypothèses non vérifiées).
- Fichiers d'origine préservés ; aucun serveur modifié ; outil V6 non exécuté.
- Restent à relever : fuseau affiché par Cloudflare, heure du premier et du dernier événement ; export CSV.

## 11 décembre, 20 h 24 — Nouvel export du 10 décembre, étape 3 : export CSV et couverture affichée

- Période : 10 décembre 2026 UTC, journée complète, sans filtre ; fuseau affiché par Cloudflare : heure de France (UTC+1) ; total 711 événements.
- Liste décroissante : événement le plus récent à 11 h 16 min 00,045 s (heure de France), le plus ancien à 04 h 00 min 07,177 s.
- Export CSV dans `prod-2026-12-10-export-2` : 529 270 octets, SHA-256 `2CE2D9B3…9567`.
- Aucun contenu ouvert, aucun original modifié, outil V6 non exécuté.
- **Point de vigilance sur la couverture** : si ces heures sont bien celles du 10 décembre, les 711 événements ne couvrent qu'environ 03 h 00 à 10 h 16 en UTC (04 h 00 à 11 h 16 en heure de France), et aucun événement n'apparaît pour l'après-midi du 10 décembre, y compris vers 15 h 30. Activité réellement nulle ou journaux incomplets : à vérifier par un relevé indépendant des journaux (métriques de requêtes du Worker) avant toute conclusion.

## 11 décembre, 20 h 27 — Nouvel export du 10 décembre, étape 4 : couverture vérifiée par les métriques

- Journaux : événement le plus ancien le 10 décembre à 04:00:07.177, le plus récent le 10 décembre à 11:16:00.045 (heure de France).
- Métriques du Worker de production, indépendantes des journaux, pour le 10 décembre UTC : 219 invocations, 627 sous-requêtes, 0 erreur d'exécution ; aucune invocation après 11 h 16 ; aucune entre 15 h et 16 h.
- **Conclusion** : les métriques corroborent l'absence d'activité de la production l'après-midi du 10 décembre ; aucun trou dans les journaux n'est mis en évidence.
- Conséquence pour l'erreur de plafond : la production n'a reçu aucune requête entre 15 h et 16 h ; elle n'a donc pu adresser aucune demande à l'IA pendant cette période. Aucun refus subi par la production n'est possible sur ce créneau (constat par absence d'activité ; l'existence d'un refus ne peut pas être observée).
- Remarque : les 711 événements de journal ne se comparent pas directement aux 219 invocations (une invocation peut écrire plusieurs lignes) ; l'événement en erreur des journaux est une ligne écrite par le code, pas une erreur d'exécution.
- Aucun réglage modifié, aucun nouvel export, aucun fichier ouvert, outil V6 non exécuté.

## 11 décembre, 20 h 27 — Bilan du nouvel export de la production du 10 décembre

| Fichier (dossier privé de l'incident 20) | Taille | SHA-256 | Rôle proposé pour l'analyse |
|---|---|---|---|
| `SIGMA-PROD-2026-12-10-UTC.json` (ancien) | 1 366 715 octets | `2553EAF7…6811` | Mis de côté (doublon) |
| `SIGMA-PROD-2026-12-10-UTC-PARTIEL.json` (ancien) | 1 366 715 octets | `2553EAF7…6811` | Fichier exclu attendu par l'outil |
| `prod-2026-12-10-export-2/…-EXPORT-2.json` | 1 366 715 octets | `9EDFA5D3…7952` | Fichier complet du 10 décembre (compteur 711) |
| `prod-2026-12-10-export-2/…-EXPORT-2.csv` | 529 270 octets | `2CE2D9B3…9567` | Contrôle croisé, hors outil |

- Export conforme aux conditions de l'autorisation : journée UTC complète, JSON et CSV, anciens fichiers conservés, dossier privé, nombre d'événements (711) et couverture vérifiés, aucune transmission à une IA, aucune modification de Cloudflare.
- La différence d'empreinte à taille égale entre l'ancien et le nouveau JSON reste à expliquer ; l'outil V6 la tranchera (nombre brut comparé au compteur 711).
- L'exécution réelle de l'outil V6 reste soumise à une autorisation distincte.

## 11 décembre, 20 h 30 — Plafond de l'organisation Anthropic : rétabli (lecture seule)

- Plafond mensuel de l'organisation : 500 $ ; dépenses du mois enregistrées : 0,05 $ ; réinitialisation le 1er janvier 2027 (UTC).
- Espace « Default » (production) : soumis au plafond global de 500 $.
- L'erreur du 10 décembre (plafond global passé à 5 $) est corrigée : plafond rétabli à 500 $.
- Plafond propre à l'espace « SIGMA TEST » (5 $ par mois) : à revérifier séparément.
- Aucune clé ni aucun réglage modifié ; outil V6 non exécuté.

## 11 décembre, 20 h 32 — Plafonds Anthropic : séparation conforme (contrôle indépendant)

- Organisation : 500 $ par mois ; espace « SIGMA TEST » : 5 $ par mois ; espace « Default » (production) : plafond global de 500 $ ; réinitialisation le 1er janvier 2027 (UTC).
- **Verdict favorable : la séparation des plafonds est conforme.** Point clos.
- Lecture seule ; aucune clé ni aucun réglage modifié ; outil V6 non exécuté.
- Non relevés à cette occasion : dépenses propres à l'espace SIGMA TEST, durée de conservation et région (relevés du 10 décembre : 30 jours, États-Unis) ; à reprendre au bilan de surveillance.

## 11 décembre, 20 h 34 — Tâches programmées des deux Workers (lecture seule)

| Contrôle | Production | SIGMA TEST |
|---|---|---|
| Déclencheur programmé | Présent | Présent |
| Fréquence | Toutes les 5 minutes | Toutes les 5 minutes |
| Plage UTC | 03 h 00 – 08 h 59 | 03 h 00 – 08 h 59 |
| Plage heure de Paris | 04 h 00 – 09 h 59 | 04 h 00 – 09 h 59 |
| Prochain passage | 12 décembre, 04 h 00 | 12 décembre, 04 h 00 |

- Aucune tâche modifiée ou supprimée ; aucune clé touchée ; outil V6 non exécuté.
- **Point de vigilance** : SIGMA TEST garde son déclencheur programmé et dispose désormais de la clé D active. Les 7 et 9 décembre, ce programme du matin a appelé l'IA (incident 20, données fictives sur `principal`). Dès le 12 décembre entre 04 h 00 et 09 h 59, il peut donc produire un appel réel à l'IA sans geste de quiconque, alors que la surveillance prévoit l'absence de tout nouvel appel réel. Décision du propriétaire requise avant 04 h 00 ; relevé de la consommation de D le 12 décembre après 10 h.

## 11 décembre, 20 h 38 — Programme du matin de SIGMA TEST désactivé (option 2, autorisée par le propriétaire)

- Geste du propriétaire, avec son autorisation : briefing du matin de SIGMA TEST désactivé dans les réglages de l'application ; statut vérifié après rechargement de la page.
- Inchangés : production, clés A, B, C et D, déclencheurs programmés de Cloudflare. Aucun appel à l'IA.
- Durée : toute la surveillance de 24 à 48 heures ; réactivation soumise à une autorisation distincte.
- Lecture du code de SIGMA TEST (version en service) : le passage programmé n'exécute que le traitement des briefings, qui s'arrête immédiatement si le réglage général « actif » du programme est coupé. Il continue sinon pour chaque compte dont le briefing est prévu. **À confirmer** : le réglage coupé est bien le réglage général du programme, et non le briefing d'un seul compte.
- Autre chemin restant ouvert : l'ouverture de l'accueil de SIGMA TEST peut préparer un briefing et l'assistant répond par l'IA ; tant que la clé D est posée, ne pas ouvrir ni utiliser SIGMA TEST pendant la surveillance, sauf autorisation.

## 11 décembre, 20 h 42 — Portée du réglage coupé : programme général déjà arrêté

- Le bouton désactivé à 20 h 38 était la **préférence personnelle** de briefing du propriétaire, pas l'interrupteur général.
- Contrôle de l'interrupteur général (Consommation et coûts → Programme) : affiche « Arrêté · remettre en marche ». **Le programme général était déjà arrêté** ; aucune modification supplémentaire.
- Conséquence : le passage programmé de SIGMA TEST s'arrête dès son début et ne prépare aucun briefing, pour aucun compte, tant que l'interrupteur reste sur « Arrêté ».
- Le propriétaire a quitté SIGMA TEST sans ouvrir l'accueil ni faire d'appel à l'IA. Production, clés et déclencheurs Cloudflare inchangés.
- Surveillance poursuivie jusqu'au relevé du 12 décembre à 10 h 15.

## 11 décembre, 20 h 43 — Dossier L1 relu ; chronologie L7, P1, L8 précisée

- Le propriétaire a relu le dossier technique de L1 (`b9816d7`) : branche `securisation-l1` et Miniflare comme dépendance de développement jugés appropriés. Aucun développement ni déploiement lancé.
- Précision demandée et apportée : L8 (validation dans SIGMA TEST) exige un envoi préalable autorisé au point P1. Ordre retenu : L1 à L7 hors ligne, puis P1 (E′ sur `principal`), P2 (base neuve), L8 et séance PR éventuelle, P3 à P5, puis clôture et PA5. Correction dans `l1-dossier-technique.md` (section 1 et nouvelle section 8) et note dans le plan de sécurisation.
- Interrupteur général du programme de SIGMA TEST confirmé « Arrêté ». Surveillance poursuivie, sans appel réel.

## 12 décembre 2026, 14 h 03 · Relevé de surveillance L0 (matin du 12)

Relevé fait par le propriétaire, en lecture seule. Aucune intervention sur une clé, une tâche ou un serveur.

| Source | Période | Relevé |
|---|---|---|
| Cloudflare, Worker `sigma-test` | 12 déc., 04 h – 10 h Paris (03:00 – 09:00 UTC) | 72 invocations, 0 erreur |
| Anthropic, clé C | depuis sa création | 0 jeton |
| Anthropic, clé D | 12 déc. (journée UTC, mise à jour de 12 h 59 Paris) | **0 jeton** |
| Anthropic, clé D | 11 déc. (journée UTC entière) | 22 864 jetons |

- **Le 12** : aucun appel réel automatique pendant la surveillance. Le programme de SIGMA TEST est resté arrêté. Les 72 invocations correspondent au rythme du déclencheur (toutes les 5 minutes pendant 6 heures = 72) et n'ont produit aucune consommation.
- **Le 11 au soir** (après 19 h Paris) : **non vérifié**. La console Anthropic regroupe la consommation par jour UTC, ce qui ne permet pas d'isoler cette tranche (décision du propriétaire). Indice sans valeur de preuve : le total du 11 (22 864 jetons) est égal à la somme des deux tests notés à 15 h 25 et à 17 h 43.

## 12 décembre 2026, 19 h · Relevé de surveillance L0, 24 heures après la rotation A → D

Relevé fait par le propriétaire, en lecture seule, transmis à 19 h 25. Aucune intervention sur une clé ni sur un serveur.

**Anthropic** (console mise à jour à 18 h 57, heure de Paris ; totaux par jour UTC) :

| Clé | 11 déc. UTC, journée entière | 12 déc. UTC, au relevé |
|---|---:|---:|
| A, ancienne clé TEST, désactivée | 0 | 0 |
| B, production | 242 443 jetons | 3 492 jetons |
| C, TEST | 0 | 0 |
| D, TEST | 22 864 jetons | 0 |

- La clé A n'a aucune consommation depuis sa désactivation.
- La clé C n'a aucune consommation depuis sa création.
- La clé D n'a rien consommé le 12 : aucun appel réel automatique pendant la surveillance.
- **Tranche du 11 au soir (après 19 h, heure de Paris) pour B et D : non vérifiée**, car la console regroupe les totaux par jour (décision du propriétaire).

**Cloudflare** (du 11 déc. 19 h au 12 déc. 19 h, heure de Paris) :
- SIGMA TEST : 140 invocations, 0 erreur du Worker, aucune sous-requête vers Anthropic.
- Production : 0 erreur du Worker ; 10 sous-requêtes vers Anthropic, toutes en statut 2xx ; le déploiement actif du 1er décembre reçoit 100 % du trafic, ce qui concorde avec le repère PROD-1.

**Clé posée pour SIGMA TEST : D**, par recoupement du registre de rotation et de la consommation des tests du 11. Le secret `ANTHROPIC_API_KEY` est présent dans Cloudflare, sa valeur masquée.

**Conclusion de l'étape des 24 heures** : **aucune anomalie IA observée sur SIGMA TEST**. La tranche après 19 h le 11 décembre reste non vérifiée pour B et D (totaux Anthropic par journée UTC). La surveillance se poursuit jusqu'au bilan final (prochain point : 13 décembre, 19 h 20).

## 12 décembre 2026, 19 h 27 · Analyse V6 : étape effectuée

Déclaration du propriétaire : l'analyse avec l'outil V6 a été effectuée le 11 décembre. Le rapport `rapport-v6-export-2-20261211-203539.txt` est conservé dans le dossier privé `RAPPORT`, hors du dépôt, et Claude ne l'a pas reçu. Il confirme :
- 432 événements bruts pour le 6 décembre ;
- 711 événements pour le 10 décembre, avec le nouvel export JSON ;
- l'exclusion de l'ancien export partiel des comptages.

L'étape est marquée **effectuée**.

Reste avant la clôture de L0 :
- le relevé des 48 heures, le 13 décembre à 19 h 20 ;
- la décision sur la clé C ;
- le contrôle indépendant de clôture.

## 13 décembre 2026, 20 h 27 · Relevé des 48 heures : fin de la surveillance

Relevé fait par le propriétaire, en lecture seule. **Aucune anomalie IA observée sur SIGMA TEST dans les données consultées.**

- **Anthropic** (mise à jour à 18 h 54 UTC, soit 19 h 54 à Paris ; totaux par jour UTC) :
  - le 12 décembre complet : A 0, B 3 492 jetons, C 0, D 0 ;
  - le 13 décembre au relevé : A 0, B 57 200 jetons, C 0, D 0.
- **Coûts affichés** :
  - SIGMA TEST : 0,0031 $ le 11, 0 $ le 12, 0 $ le 13 ;
  - espace « Default » (production) : 0,02 $ le 11, 0,00063 $ le 12, 0,0054 $ le 13.
- **Cloudflare** (12 décembre 19 h → 13 décembre 19 h 20, heure de Paris) :
  - SIGMA TEST : 82 invocations, 0 erreur, aucun appel à Anthropic ;
  - production : 0 erreur, 6 sous-requêtes vers Anthropic en 2xx, PROD-1 toujours à 100 % du trafic.
- La tranche du 11 décembre après 19 h reste **non vérifiée pour B et D**.

**La surveillance de 48 heures est terminée.** Le bilan de clôture se trouve dans `bilan-l0.md`. La décision sur la clé C et le contrôle indépendant de clôture restent à traiter séparément. Aucune clé ni aucun serveur n'a été modifié.

## 13 décembre 2026, 20 h 30 · Contrôle indépendant de clôture de L0

- **Verdict** : favorable à la clôture de L0.
- Le rapport V6 et les relevés à 24 et 48 heures concordent avec la rotation de la clé A vers la clé D (l'étape 6, identification de l'ancienne clé, est confirmée).
- Aucune anomalie IA observée sur SIGMA TEST pendant la surveillance.
- Cloudflare : zéro erreur Worker sur TEST et PROD sur les deux périodes contrôlées ; PROD-1 à 100 % du trafic.
- Clé C (`SIGMA-TEST-C`) désactivée par le propriétaire après le relevé des 48 heures ; statut « Désactivé » vérifié ; entrée conservée dans la console.
- **Limite maintenue** : tranche du 11 décembre après 19 h (heure de Paris) non vérifiée pour B et D, la console Anthropic agrégeant les jetons par journée UTC.
- Suite : décision du propriétaire sur le démarrage de L1, à part. Aucune suppression de clé autorisée.
