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
| 11 | 2026-12 | 2 | Deux versions de `sigma-test` contenaient des fichiers ou valeurs refusés par les contrôles : une copie générée de l'interface enregistrée par erreur, puis un test dont la fausse valeur ressemblait à un secret (contrôle GitHub rouge) | Enregistrement de tout le dossier sans relire la liste ; contrôle des secrets non relancé avant l'envoi | Copie retirée et ignorée ; valeur raccourcie | Relire la liste des fichiers avant chaque enregistrement ; lancer les deux contrôles (`verifier-secrets`, `verifier-interface`) avant chaque envoi, sur la branche envoyée |
| 12 | 2026-12 | 2 | SIGMA TEST, recette : la page de sauvegarde chiffrée répondait « Connexion requise » à la Direction pourtant connectée. Aucune donnée touchée, aucune sauvegarde produite, production non concernée | La page envoyait au serveur la fiche de session entière (`{jeton, email, expire}`) au lieu du seul jeton. Le serveur a refusé à juste titre. Non vu avant l'envoi parce que la page avait été essayée contre un faux serveur qui acceptait tout | Page corrigée : même lecture de la session que `index.html` et `analytique.html` (déploiement n° 1 bis, `d134da6`). Serveur inchangé : session valide et profil Direction toujours exigés | Test permanent : les trois pages lisent la session de la même façon et n'envoient que le jeton (`essai-recette.test.mjs`). Règle : une page qui s'authentifie s'essaie contre le vrai code du serveur avec de vraies sessions (Direction, autre profil, jeton inconnu, session expirée), jamais contre un faux serveur |
| 13 | 2026-12 | 1 | Recette : l'agent ne peut pas lire l'état de la base de test, faute de session dans le navigateur qu'il pilote (celui de l'application Claude, distinct du navigateur du propriétaire). Deux allers-retours perdus | Procédure écrite en supposant cette session acquise | Bouton « Lire l'état de la base » ajouté à la page de sauvegarde (déploiement n° 1 ter, `8743fc4`) : le propriétaire lit et transmet l'état, sans contenu ni adresse | Toute procédure précise qui lit quoi, depuis quel navigateur, avant d'être soumise |

## Aucun incident connu à ce jour sur

Perte de données · fuite de secret · accès non autorisé. (Constat, pas garantie : il n'existe pas encore de contrôle automatique en production.)
