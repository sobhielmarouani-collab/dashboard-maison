# Outil d'analyse des journaux — version 6

Fichier : `analyse-journaux-v6.ps1`, SHA-256 `8b5beb8b35ac2daa3cecfdaa211a29d5cdb807b3403253bf40637c7ebe09e5e6`.
Base : V5 complétée (`ABC9E773…`, commit c1142cf), conservée, de même que toutes les versions précédentes.

## Seul changement : détection des noms courts (alias Windows)

Cause de l'échec du test synthétique du 11 décembre : sous Windows PowerShell 5.1 (.NET Framework), `GetFullPath` développe déjà les noms courts. La V5 comparait donc un nom long au nom long obtenu par `GetLongPathName`, et l'alias passait.

| Correction | Lignes V6 |
|---|---|
| La détection porte sur le chemin **tel qu'il est donné**, avant toute normalisation | 196–205 |
| Refus des chemins relatifs, des « / », des séparateurs doubles et des éléments « . » ou « .. » | 201–202 |
| Refus si le chemin donné diffère de sa forme normalisée (ce qui arrête un nom court sous .NET Framework) | 203–205 |
| Second contrôle avec `GetLongPathName` sur le chemin donné (ce qui arrête un nom court sous les autres versions de .NET) | 212–217 |
| Tests ajoutés : nom court via `ResoudreFichier` ; chemins avec « .. », « . », « / » ; chemin relatif ; chemin complet exact accepté, avec ou sans séparateur final | 666–673 |

Le reste du fichier est identique à la V5 complétée, hormis la mention de version. Effet pratique : les dossiers doivent être donnés en chemin complet, par exemple `C:\Users\…\Documents\exports\sigma-test`.

Le script n'a pas pu être exécuté dans l'environnement de préparation.
