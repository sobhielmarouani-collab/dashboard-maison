# Outil d'analyse des journaux — version 4 : correspondance des réserves

Fichier : `analyse-journaux-v4.ps1`, SHA-256 `97e4ce0fdaa75057b53169243f94bf1280f3f3220daca402ca1c43967e0d0627`.

Remarque de traçabilité : le contrôle du 11 décembre à 8 h 39 portait sur la **première** version 3 (`919bc543…`, blob `a3ce5995…`). Une version 3 corrigée (`47db5eba…`) avait été publiée à 8 h 13 sans avoir été contrôlée. La version 4 part de cette version corrigée et lève les points restants. Les versions 1, 2 et 3 sont conservées dans le dépôt.

| Réserve | Correction dans la version 4 | Lignes |
|---|---|---|
| R1 — libellés canoniques seulement | Listes blanches des routes, issues, statuts et classes d'erreur ; toute autre valeur devient un libellé fixe | 39 à 42 ; fonctions `Route` (133), `Issue` (144), `Classe` (150), `Statut` (159) |
| R2 — listes fermées, fichiers, exceptions | Statuts en liste fermée (41, 159, 251) ; noms de champs : seuls les candidats fixes (56) sont affichés, les champs dynamiques ne sont que comptés (201) ; fichiers désignés par TEST-n, PROD-n, EXCLU-n (433, 503, 509) ; messages d'arrêt neutralisés (`MessageArret`, 76) ; contrôle de sortie maintenu en protection complémentaire (355) | 41, 56, 76, 159, 201, 251, 355, 433, 503, 509 |
| R3 — refus atomique d'écrasement | Ouverture en `FileMode.CreateNew` avec `FileShare.None` | 374 |
| R4 — exclusion du partiel, périodes UTC, bruts et dédoublonnés, compteurs, motifs, analytique | Exports partiels listés à part, jamais comptés (308, 509) ; période vérifiée pour chaque fichier TEST (266) et jour UTC pour chaque fichier PROD (280) ; comptages bruts et dédoublonnés (315) ; 2 compteurs Cloudflare obligatoires, écart signalé « NON CONFORME, aucune conclusion possible » (263, 305) ; limites des motifs écrites (339) ; colonne « tentatives analytique » dans le tableau comparatif (329) | 263, 266, 280, 305, 308, 315, 329, 339, 509 |
| Séparation PROD et TEST | 4 fichiers TEST et 2 fichiers PROD exigés (261) ; chemins résolus et fichier directement dans son dossier (`ResoudreFichier`, 164) ; dossiers distincts et non imbriqués (499) ; noms en double refusés (501) ; empreintes en double refusées (276) ; Workers exacts exigés (289) | 164, 261, 276, 289, 499, 501 |
| Mode synthétique | Dossier temporaire au nom unique (403) ; suppression dans un bloc finally, vérifiée (482) ; code de sortie 0 ou 1 (489) ; analyse réelle arrêtée avec le code 2 (520) ; tests de régression ajoutés : période TEST incohérente, compteurs manquants, statut hors liste, colonne analytique, mention de version, écart de compteur (469 et suivantes) | 403, 469, 482, 489, 520 |
| Traçabilité | Plus aucune mention d'une version antérieure dans l'en-tête, l'usage ni le titre du rapport ; un test le vérifie | 1, 10 à 17, 292, 473 |
