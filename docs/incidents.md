# Registre des incidents

Tout ce qui a mal tourné, même sans conséquence. Un incident non écrit se reproduit.

## Comment ajouter une ligne

Date · gravité (1 information, 2 gêne, 3 service dégradé, 4 données ou sécurité) · ce qui s'est passé · cause · correction · ce qui empêche que cela recommence. Aucune donnée personnelle ni confidentielle : le dépôt est public.

## Incidents

| N° | Date | Gravité | Ce qui s'est passé | Cause | Correction | Prévention |
|---|---|---|---|---|---|---|
| 1 | 2026-11 | 2 | Écran du chef : une tablette 1280×800 était traitée comme un ordinateur ; cartes superposées sur téléphone | Seuils d'affichage trop bas, hauteurs de grille non définies | Seuil ordinateur relevé, hauteurs corrigées | Essais d'affichage aux trois tailles avant livraison |
| 2 | 2026-11 | 2 | La météo d'essai sans rafales cassait l'affichage | Format de réponse non vérifié | Contrôle du format avant affichage | Toute réponse externe est vérifiée avant usage |
| 3 | 2026-11 | 1 | Une publication a été tentée sans accord explicite ; elle a été bloquée avant d'aboutir par le contrôle des permissions de l'outil de développement, pas par GitHub | Accord supposé au lieu d'être demandé | Aucune conséquence | Règle n° 1 de `CLAUDE.md` ; protection de `main` à activer (tant qu'elle ne l'est pas, rien dans GitHub n'empêche une version poussée sur `main`) |
| 4 | 2026-11 | 1 | Information fausse donnée au propriétaire : « lire les pièces jointes demande une nouvelle autorisation Google » | Affirmation non vérifiée | Corrigée : l'autorisation de lecture existante suffit | Vérifier dans la documentation avant d'affirmer |
| 5 | 2026-11 | 2 | Briefing programmé enregistré à la mauvaise date pendant les essais | Date réelle utilisée au lieu de la date du passage | La date du passage est transmise | Test `programme` |
| 6 | 2026-12 | 1 | Le script d'essai `test_briefing.py` ne se termine plus | Script non mis à jour après l'évolution des briefings | Abandonné ; non repris dans le dépôt | Les tests vivent désormais dans le dépôt et tournent à chaque version |
| 7 | 2026-12 | 1 | Pendant la création des Skills, une commande a échoué en silence et les douze fiches n'ont pas été écrites ; vu et corrigé dans la même séance | Enchaînement de commandes arrêté par un déplacement de fichier manqué | Générateur relancé, présence des douze fiches vérifiée | Vérifier l'existence des fichiers attendus après toute génération |
| 8 | 2026-12 | 2 | Le premier rapport de phase annonçait « 10 tests réussis » alors que cinq d'entre eux ne vérifiaient rien | Tests repris tels quels d'anciens scripts d'essai, sans contrôle de leur valeur | Deux tests ajoutés (`refus-par-profil`, `routes-droits`) ; constat T1 de `points-a-traiter.md` | Un test nouveau doit avoir été vu en échec sur une anomalie volontaire |
| 9 | 2026-12 | 2 | Le test `programme` aurait échoué un samedi, un jour férié ou en été, bloquant les contrôles sans raison | Test calé sur la date du jour | Horloge figée (`serveur/tests/horloge.mjs`) | Même règle pour tout test qui dépend de la date |
| 10 | 2026-12 | 2 | Le chef de chantier n'a pas pu se connecter sur la tablette : Google refuse son adresse Gmail | La connexion Google est réservée aux adresses de l'organisation ; non vérifié à la création du compte | En cours : adresse de l'organisation à créer par le propriétaire | Tout nouveau compte SIGMA utilise une adresse de l'organisation |

## Aucun incident connu à ce jour sur

Perte de données · fuite de secret · accès non autorisé. (Constat, pas garantie : il n'existe pas encore de contrôle automatique en production.)
