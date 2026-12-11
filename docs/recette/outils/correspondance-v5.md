# Outil d'analyse des journaux — version 5 : correspondance des réserves

**Version à contrôler** : `analyse-journaux-v5.ps1`, SHA-256 `abc9e773718aee21c1d78b63f112798708a4f7fe761441dafb3f6d2282caed49`.

Traçabilité :
- V3 corrigée, contrôlée le 11 décembre (`47DB5EBA…`, blob `749ac25a…`) : conservée.
- V4, contrôlée le 11 décembre (`97E4CE0F…`, blob `8f6af950…`) : conservée.
- Une première rédaction de la V5 (`f1870dc9…`, commit a811a09) a été publiée à 14 h 03, avant le verdict sur la V4. Elle n'a jamais été contrôlée et reste dans l'historique Git. La version ci-dessus la complète avec deux points du verdict V4 : les fichiers non conformes sont exclus des conclusions comparatives, et les occurrences de motifs sont distinguées des incidents API.

Le script n'a pas pu être exécuté ici (PowerShell indisponible) : la vérification est uniquement une relecture.

## Défauts bloquants

| Défaut | Correction | Lignes V5 |
|---|---|---|
| 1 — assertion 9/8 fausse | Attendu corrigé à 8 bruts, 1 doublon et 7 dédoublonnés ; contrôle des 5 bruts PROD | 605, 630 |
| 2 — Worker vérifié après le dédoublonnage | Worker exact et date vérifiés sur chaque événement, doublons compris, avant toute analyse ; Worker absent bloquant ; même contrôle placé avant le dédoublonnage dans l'analyse | 278–282, 347–357 |
| 3 — suppression d'un dossier non créé | Création exclusive (échec si le dossier existe) ; propriété acquise seulement après la création ; marque à jeton aléatoire ; suppression seulement si le dossier a été créé par le programme, se trouve sous le dossier temporaire, porte le bon nom et la bonne marque ; l'effacement ne suit jamais un lien ni une jonction | 518–547, 550–559, 687–693 |

## Réserves R4 et verdict V4

| Demande | Correction | Lignes V5 |
|---|---|---|
| Exclusion obligatoire de l'export partiel | Exactement 1 fichier exclu, obligatoirement dans le dossier PROD | 228–232, 700, 715 |
| Dates absentes ou invalides | Événement sans date : arrêt ; jours PROD et périodes TEST validés comme dates réelles | 345, 355, 364 |
| Jours PROD distincts et exacts | 2026-12-06 puis 2026-12-10 imposés ; jours distincts exigés | 41, 228–232, 345–346 |
| Compteurs 432 et 711 | Imposés dans cet ordre, sinon arrêt | 42, 228–232 |
| Fichiers non conformes exclus des conclusions | Le rapport refuse de démarrer si les compteurs n'ont pas été vérifiés ; une ligne PROD non conforme est affichée « NON EXPLOITABLE » sans aucune valeur ; le rapport conclut « CONCLUSION COMPARATIVE IMPOSSIBLE » | 383, 404, 431–447 |
| Incohérences de comptage | Les catégories, les jours UTC et les jours de Paris doivent tous totaliser le nombre d'événements dédoublonnés | 330–340, 388–389 |
| Sens de CONFORME | « égalité du nombre BRUT d'événements uniquement » | 404 |
| Chemins réseau, liens et jonctions | Refus des chemins réseau et de périphérique, des lecteurs non fixes ou alias, des noms courts, des liens et jonctions (dossier, parents, fichiers), des noms de fichier contenant un dossier ; comparaison insensible à la casse ; rapport hors des dossiers d'exports | 171–225, 700–708 |
| Occurrences de motifs et incidents API | Pour chaque jour : nombre d'occurrences de motifs API et nombre d'événements API distincts ; la colonne « échecs API » compte des événements ; avertissement que les motifs ne s'additionnent pas | 311–314, 422–423, 452–453 |
| Tests ciblés | Doublon d'un autre Worker, Worker absent, événement sans date, jours non distincts ou invalides, 5 paramètres imposés faux, incohérence de comptage, chemin réseau, chemin de périphérique, nom avec dossier, nom court, jonction (cible intacte), dossier non possédé conservé, motifs multiples, ligne non conforme exclue, conclusion bloquée, occurrences et événements distincts | 629–680 |

Limites :
- les tests du nom court et de la jonction ne se font que si le poste le permet ; sinon une note l'indique ;
- un dossier synchronisé avec le cloud (OneDrive) est refusé : il faut copier les exports dans un dossier local ordinaire.
