# Registre des incidents

Tout ce qui a mal tourné, même sans conséquence. Un incident non écrit se reproduit.

## Comment ajouter une ligne

Date · gravité (1 information, 2 gêne, 3 service dégradé, 4 données ou sécurité) · ce qui s'est passé · cause · correction · ce qui empêche que cela recommence. Aucune donnée personnelle ni confidentielle : le dépôt est public.

## Incidents

| N° | Date | Gravité | Ce qui s'est passé | Cause | Correction | Prévention |
|---|---|---|---|---|---|---|
| 1 | 2026-11 | 2 | Écran du chef : une tablette 1280×800 était traitée comme un ordinateur ; cartes superposées sur téléphone | Seuils d'affichage trop bas, hauteurs de grille non définies | Seuil ordinateur relevé, hauteurs corrigées | Essais d'affichage aux trois tailles avant livraison |
| 2 | 2026-11 | 2 | La météo d'essai sans rafales cassait l'affichage | Format de réponse non vérifié | Contrôle du format avant affichage | Toute réponse externe est vérifiée avant usage |
| 3 | 2026-11 | 1 | Une publication a été tentée sans accord explicite ; elle a été bloquée avant d'aboutir | Accord supposé au lieu d'être demandé | Aucune conséquence | Règle n° 1 de `CLAUDE.md` ; protection de `main` à activer |
| 4 | 2026-11 | 1 | Information fausse donnée au propriétaire : « lire les pièces jointes demande une nouvelle autorisation Google » | Affirmation non vérifiée | Corrigée : l'autorisation de lecture existante suffit | Vérifier dans la documentation avant d'affirmer |
| 5 | 2026-11 | 2 | Briefing programmé enregistré à la mauvaise date pendant les essais | Date réelle utilisée au lieu de la date du passage | La date du passage est transmise | Test `programme` |
| 6 | 2026-12 | 1 | Le script d'essai `test_briefing.py` ne se termine plus | Script non mis à jour après l'évolution des briefings | Abandonné ; non repris dans le dépôt | Les tests vivent désormais dans le dépôt et tournent à chaque version |

## Aucun incident connu à ce jour sur

Perte de données · fuite de secret · accès non autorisé. (Constat, pas garantie : il n'existe pas encore de contrôle automatique en production.)
