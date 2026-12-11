# Outil d'analyse des journaux — version 5 : correspondance des réserves

Fichier : `analyse-journaux-v5.ps1`, SHA-256 `f1870dc95708bf6ab92e766ad44182849d6e7bfc850179ef65d6f23a33131af2`.

Base : la révision contrôlée le 11 décembre (V3 corrigée, SHA-256 `47DB5EBA…`, blob `749ac25a…`), conservée telle quelle. La version 4 (`97e4ce0f…`), jamais contrôlée, est elle aussi conservée ; la version 5 la remplace. Les versions 1 à 4 restent dans le dépôt.

Le script n'a pas pu être exécuté ici (PowerShell indisponible) : la vérification est uniquement une relecture.

## Défauts bloquants

| Défaut | Correction | Lignes V5 |
|---|---|---|
| 1 — assertion 9/8 fausse | Attendu corrigé : 8 bruts, 1 doublon, 7 dédoublonnés ; vérification ajoutée des 5 bruts PROD | 592, 617 |
| 2 — Worker vérifié après dédoublonnage | Contrôle du Worker et de la date sur chaque événement, doublons compris, avant toute analyse ; Worker absent bloquant ; même contrôle avant le dédoublonnage dans l'analyse | 278–282, 347–357, 332 |
| 3 — suppression d'un dossier non créé | Création exclusive (échec si le dossier existe) ; propriété acquise seulement après création ; marque contenant un jeton aléatoire ; suppression seulement si le programme l'a créé, sous le dossier temporaire, avec le bon nom et la bonne marque ; effacement qui ne suit jamais un lien ni une jonction | 505–534, 540–546, 670–676 |

## Corrections R4

| Demande | Correction | Lignes V5 |
|---|---|---|
| Exclusion obligatoire de l'export partiel | Exactement 1 fichier exclu, obligatoirement dans le dossier PROD | 228–232, 683, 698 |
| Jours PROD et compteurs imposés | 2026-12-06 puis 2026-12-10, compteurs 432 puis 711, sinon arrêt ; dans l'analyse, jours valides et distincts | 41–42, 228–232, 345–346, 364 |
| Événements sans date et incohérences de comptage | Événement sans date : arrêt ; contrôle que catégories, jours UTC et jours de Paris totalisent les événements dédoublonnés | 330–340, 355, 387–388 |
| Sens de CONFORME | « égalité du nombre BRUT d'événements uniquement ; ne prouve ni l'exhaustivité ni l'absence de doublons » | 403 |
| Analytique et motifs multiples | Colonne analytique dans le tableau ; « échecs API » compte chaque événement une seule fois ; avertissement que les motifs ne s'additionnent pas | 311–314, 427, 439–441 |
| Chemins non locaux et alias | Refus des chemins réseau et de périphérique, des lecteurs non fixes ou alias (subst), des noms courts, des liens et jonctions (dossier, parents, fichiers), des noms de fichier contenant un dossier ; comparaison des dossiers insensible à la casse ; rapport hors des dossiers d'exports | 171–225, 683–691 |
| Tests ciblés | Doublon d'un autre Worker, Worker absent, événement sans date, jours non distincts ou invalides, 5 paramètres imposés faux, incohérence de comptage, chemin réseau, chemin de périphérique, nom avec dossier, nom court, jonction (et cible intacte), dossier non possédé conservé, motifs multiples | 616–661 |

Limites connues :
- les tests du nom court et de la jonction ne se font que si le poste le permet ; sinon une note l'indique ;
- un dossier synchronisé dans le cloud (OneDrive) est refusé : les exports doivent être copiés dans un dossier local ordinaire.
