# Recette A5 — essai des permissions dans SIGMA TEST, base `recette-a5`

Procédure réécrite le 7 décembre 2026 au soir, après les décisions 71 à 74. **Rien n'est autorisé : chaque déploiement exige l'accord écrit du propriétaire, nommant la branche et la version.** Les contrôles des trois agents précèdent chaque déploiement. `recette-a4` et la base principale de SIGMA TEST ne sont jamais ouvertes par les versions n° 8 et n° 9. SIGMA PRODUCTION n'est touchée à aucune étape.

## Consignes de séance depuis l'incident 20 (obligatoires)

1. **Profil Chrome « SIGMA TEST »**, sans synchronisation, réservé à SIGMA TEST. Vérifier en début de séance que sa mémoire locale est vide.
2. **Avant toute ouverture de l'accueil**, et après chaque effacement des données du site, poser ces réglages depuis la console de `/sauvegarde.html`, puis les vérifier :
   ```
   localStorage.setItem('dashboard-chantiers-repris','1');localStorage.setItem('dashboard-briefing','non');localStorage.setItem('dashboard-mains-libres','0')
   ```
   Sans le premier réglage, l'accueil réécrit les exemples « Chantier A, B, C » dans la base en service. Sans le deuxième, il prépare un briefing, donc fait un appel à l'IA. Le troisième coupe l'écoute du micro.
3. **Ni « Tester », ni micro, ni question à Sigma, ni « Refaire »** ; aucune saisie libre hors des comptes de la grille.
4. **Au début du n° 8**, arrêter le traitement programmé de `recette-a5` dans « Consommation et coûts SIGMA » (« Arrêté · remettre en marche »). Cela écrit une ligne dans `reglages`. L'arrêt reste valable au n° 9.
5. **Comparer les états table par table**, jamais en total. Point de départ de `recette-a5` : `sessions` 1, `conso` 1, `demandes` 1.
6. **En fin de séance**, effacer les données du site dans ce profil.

## Versions exactes

| N° | Version | Branche | Base | Contenu |
|---|---|---|---|---|
| 7 | `e6e97c2` | `essai-base-stricte` | `principal` | Version en service dans SIGMA TEST (`b19ce34`) + arrêt sur base non reconnue (P11) + chargeur limité. **Sans** ligne `BASE_ESSAI` : elle ouvre `principal` ; `"principal"` écrit en toutes lettres y est refusé |
| 8 | `4dcd225` | `essai-ancienne-p11` | `recette-a5` seule, inscrite dans le code | Code de production (`coffre.js` et `comptes.js` identiques à `4d3aba7`) + outils de SIGMA TEST + chargement des données fictives depuis la page d'état |
| 9 | `b6ca048` | `essai-candidat-a5` | `recette-a5` seule, inscrite dans le code | Version finale `6f2f534` + deux valeurs (`BASE_EXIGEE` et `BASE_ESSAI` = `recette-a5`) |
| 10 | `e6e97c2` (envoyée comme `625f034`, préparée à la suite du n° 8) | `essai-base-stricte` | `principal` | Retour à la version du n° 7. La version finale n'est pas mise en service sur la base principale avant validation de la recette |

Version finale générale : `6f2f534` (branche `essai-candidat`) = SIGMA TEST + P11 + permissions (lot `03d8600`). Elle n'exige aucune base et reste utilisable sur `principal` après la recette.

Chaque envoi sera une version nouvelle créée à la suite de la tête de `sigma-test`, **de même contenu** que la version nommée. Avant chaque demande d'accord, on montre l'écart vide et ce qui est réellement construit : `BASE_ESSAI` absent pour les n° 7 et n° 10 ; `BASE_ESSAI` = `recette-a5` et `BASE_EXIGEE` = `"recette-a5"` dans le code construit pour les n° 8 et n° 9. Un « SIGMA TEST est arrêté » au n° 8 ou au n° 9 signifie un réglage faux, sans aucune base ouverte : retour au n° 7.

## Quelle version répond ?

Deux lectures, avant tout autre geste et sans ouvrir l'accueil (avec un réglage refusé, l'accueil peut afficher ses exemples locaux sans signaler l'arrêt ; la page d'état, elle, l'affiche) : `https://<adresse de SIGMA TEST>/urgence`, puis l'état depuis la page de sauvegarde.

| `/urgence` | Base dans l'état | Version |
|---|---|---|
| Introuvable | `principal` | n° 7 ou n° 10 |
| Introuvable | `recette-a5`, 20 tables | n° 8 |
| Page d'urgence | `recette-a5`, 24 tables | n° 9 |
| Toute autre combinaison, ou « SIGMA TEST est arrêté » | — | **Arrêt** |

## Les quatre déploiements

| N° | But | État attendu | Arrêt immédiat si |
|---|---|---|---|
| 7 | Mettre P11 en service sur `principal` | Même identifiant et même structure qu'avant (24 tables) ; « Outils : version 8 » | Construction en échec ; secret manquant ; structure ou identifiant différent |
| 8 | Base neuve `recette-a5` avec le code de production ; créer les comptes anciens | Premier état : 20 tables, 2 index, 1 ligne. Après chargement et saisie : les fiches de la grille, vérifiées par export | Base annoncée autre que `recette-a5` ; plus de 20 tables ; une fiche différente de la grille |
| 9 | Recette A5 sur la même base | À l'ouverture : 24 tables, 6 index, aucune ligne changée ; comptes « à configurer » ; aucun droit nouveau avant décision | Structure différente ; un droit nouveau visible avant décision ; un droit d'avant perdu |
| 10 | Retour sur `principal` | Mêmes empreintes qu'après le n° 7, hors sessions et passages programmés ; `BASE_ESSAI` absent dans Cloudflare | Tout écart sur `principal` |

## Règles communes

1. **Avant chaque déploiement** :
   - contrôle des trois agents sur la version exacte ;
   - tests automatiques, contrôles de l'interface et des secrets, construction sans publication ;
   - écart vide prouvé et configuration construite montrée ;
   - production contrôlée : version de `main`, dernière construction, aucune Pull Request fusionnée ;
   - état de référence lu et exporté par le propriétaire.
2. **Après chaque déploiement**, dans cet ordre :
   - recontrôler la production ;
   - confirmer la fin de la construction ;
   - le propriétaire relit dans Cloudflare les quatre secrets (type Secret), `MODE_TEST`, l'origine et `BASE_ESSAI` (absent aux n° 7 et 10, `recette-a5` aux n° 8 et 9) ;
   - puis « Quelle version répond ? ».
3. **Aucun appel à l'IA non annoncé** :
   - ne pas ouvrir l'accueil avant d'avoir lu l'état ;
   - ne poser aucune question à l'assistant et ne pas utiliser le bouton « Tester ».

   Au n° 9, l'écran de la Direction prépare un briefing, donc un appel à l'IA sur la clé de test : cet appel est couvert par l'accord du n° 9.
4. **Horaire** : limite fixée par le propriétaire, **3 h (heure de Paris)** pour être revenu sur `principal`, soit 2 h UTC ; limite technique, 4 h (heure de Paris), premier passage du traitement programmé (toutes les 5 minutes de 3 h à 8 h 55 UTC). Règle : si le n° 10 ne peut pas être en service avant **2 h (heure de Paris), limite validée par le propriétaire le 8 décembre**, construction comprise, arrêt et envoi immédiat de la version de retour (contenu de `e6e97c2`), la recette reprenant un autre soir avec `recette-a5` en l'état.
   - Faire les n° 8, 9 et 10 d'une traite, le soir.
   - En dehors de ce créneau, à partir du n° 9, le traitement programmé préparerait un briefing pour chaque compte actif de `recette-a5` : six appels à l'IA par matin.
   - En dehors de la soirée : retour immédiat (règle des 2 h ci-dessus).
   - `recette-a5` ne doit jamais rester en service le matin.
5. **Bases préservées** :
   - aux n° 8 et n° 9, `recette-a4` et `principal` ne sont ni ouvertes ni modifiées, car le code n'admet que `recette-a5` ;
   - `recette-a5` n'est jamais effacée.
6. **Arrêt immédiat en cas d'anomalie** ; retour au n° 10.
7. **Durée prévisionnelle** (estimation, non mesurée) :
   - n° 8 : environ 20 à 25 min de manipulations ;
   - n° 9 : environ 45 à 55 min ;
   - n° 8 à 10 d'une traite, avec les déploiements, les relectures Cloudflare et les accords : 1 h 30 à 2 h, plus le n° 7.

## Déploiement n° 8 — base neuve, comptes anciens

**Avant tout geste aux n° 8 et n° 9** : ne pas cliquer sur « Tester » dans les réglages de connexion ; ne poser aucune question à Sigma, ni au clavier ni à la voix ; couper le micro ou fermer l'accueil quand on ne s'en sert pas. Chacun de ces gestes est un appel à l'IA et ajoute des lignes dans `demandes` et `conso` (écart constaté au n° 2 et au n° 8). Ouvrir l'accueil avec une session prépare le briefing du jour (un appel à l'IA) et réécrit les listes partagées.

**Comparaison des états : table par table**, et non par total.
- Tables suivies : `comptes`, `journal`, `taches`, `partage`, et toutes les tables qui doivent rester vides.
- Tables notées sans être comparées : `sessions`, `demandes`, `conso`, `briefings`, `avis`, `reglages`.
- Les totaux sont seulement indicatifs. Après l'écart du 8 décembre : 3 lignes au premier état, environ 11 après le chargement, environ 23 à la fin, davantage si l'accueil prépare un briefing.

1. Page de sauvegarde (`/sauvegarde.html`), ouverte directement : « Lire l'état de la base », puis « Copier l'état » et transmettre. Attendu : « Outils : version 8 », base `recette-a5`, 20 tables, 2 index, « 1 lignes ». Puis section 1 « Créer et télécharger la sauvegarde chiffrée » (phrase secrète d'au moins 12 caractères, saisie deux fois, conservée dans le coffre de mots de passe) ; section 2 « Vérifier » sur le fichier obtenu.
2. Section 5 « Données fictives d'essai » : cliquer **une seule fois** sur « Charger les données fictives d'essai » (refusé tant que l'état n'a pas été lu). Une fenêtre de confirmation s'ouvre : « … Les listes partagées existantes de cette base seront remplacées. » — confirmer (la base est neuve). Attendu : « Données fictives chargées dans la base : recette-a5 ». Relire l'état : 9 lignes ; seules `journal`, `partage` et `taches` ont changé ; **la table `comptes` reste vide** (le chargement ne crée aucun compte). Ne pas utiliser la section 4 « Ajouter le conducteur et la facture fictifs ».
3. Réglages → « Gérer les comptes et les profils » : créer, un à la fois, les **trois** comptes « Page » de la grille (secrétaire, conducteur, chef). Chaque création affiche « Compte enregistré. ».
4. Comptes « finances » (option B) :
   - télécharger le fichier `docs/recette/commande-comptes-finances-a5.js` de la branche `recette-sigma-test` (bouton « Download raw file » sur GitHub) ;
   - vérifier son empreinte dans PowerShell (Windows) : `Get-FileHash -Algorithm SHA256 "$HOME\Downloads\commande-comptes-finances-a5.js"` doit afficher `C2B22722FAE83B274EF662E5EDC483E39EC5B1BFBB0109552770DD44B6D92146` (même valeur, en majuscules) ; sinon, arrêt ;
   - ouvrir le fichier, en copier tout le contenu ;
   - la coller dans la console du navigateur, **dans l'onglet SIGMA TEST seulement**, et **une seule fois**.

   La commande s'arrête d'elle-même au premier écart : adresse, version, base, outils, ou comptes déjà présents. Ne jamais rouvrir ni enregistrer ces deux fiches avec la page ancienne : elle les remettrait à `{}`.
5. Lire l'état, « Copier l'état », transmettre. Attendu : 21 lignes, dont 5 dans `comptes` ; seules `comptes`, `journal` et `sessions` ont changé depuis l'étape 2. Créer une nouvelle sauvegarde chiffrée et la vérifier. Le contenu exact des fiches (colonne `droits`) ne se lit pas dans l'état (empreintes seulement) : il est prouvé par les messages de la page et de la commande, par la répétition de l'agent Qualité sur le même code, puis par l'écran du n° 9 (étapes L2 et L5 à L9), qui l'affiche avant toute décision.

### Grille

| Adresse | Nom | Profil | Moyen | Fiche attendue |
|---|---|---|---|---|
| `conducteur.essai@example.com` | CONDUCTEUR ESSAI | Conducteur | Page, aucun chantier coché | `{}` |
| `secretaire.essai@example.com` | SECRETAIRE ESSAI | Secrétaire | Page | `{}` |
| `chef.essai@example.com` | CHEF ESSAI | Chef de chantier | Page, premier chantier coché | `{"_chantiers":["…"]}` |
| `secretaire.finances.essai@example.com` | SECRETAIRE FINANCES ESSAI | Secrétaire | Commande | `{"finances":true}` |
| `conducteur.finances.essai@example.com` | CONDUCTEUR FINANCES ESSAI | Conducteur | Commande | `{"finances":true}` |

Les adresses sont fictives : ces comptes ne se connectent pas. Ce qu'ils voient eux-mêmes est prouvé par les tests automatiques et par la comparaison geste par geste de l'agent Qualité.

## Déploiement n° 9 — recette A5

Ordre : tout lire, puis décider, un compte à la fois. Une fiche décidée n'est plus « ancienne » : l'essai ne se rejoue pas.

### Lecture

| Étape | Geste | Résultat attendu |
|---|---|---|
| L0 | `/urgence`, puis état | Page d'urgence + `recette-a5` à 24 tables : c'est le n° 9. Exporter (empreinte d'ouverture, avant tout geste) |
| L2 | Gérer les comptes | 4 comptes « permissions à configurer » ; « droits détenus avant à maintenir ou retirer » pour les deux comptes « finances » ; « aucun chantier autorisé » pour les conducteurs ; le chef sans mention |
| L3 | Cloche de la Direction | « 4 comptes actifs ont des permissions à configurer… » |
| L4 | Briefing | Rappel final : « 4 comptes actifs restent à configurer (2 conducteurs de travaux, 2 secrétaires de direction)… », sans nom ni adresse. Si un briefing du jour existe déjà, le rappel n'apparaît que si l'on refait le briefing, ce qui ferait un second appel à l'IA : le signaler, ne pas le refaire sans accord |
| L5–L9 | Ouvrir chaque fiche **sans enregistrer** | Cases d'origine cochées et non barrées ; nouvelles permissions à part, décochées ; conducteur : pas de case « finances » (sauf conducteur « finances » : case signalée en orange avec sa portée, quatre droits « Détenu avant ») ; chef : comme en production |

### Décisions

| Étape | Geste | Résultat attendu |
|---|---|---|
| D1 | Secrétaire : enregistrer sans rien cocher | « Compte enregistré. » ; la cloche perd un compte |
| D2 | Secrétaire : cocher « consulter les factures » | L'historique nomme la permission |
| D3 | Conducteur : un chantier + « avis technique » | La cloche perd un compte |
| D3 bis | Un compte encore à configurer : désactiver puis réactiver | « Aucune décision… il reste à configurer » ; mention orange revenue |
| D4 | Secrétaire « finances » : décocher « supprimer » | Historique : « Droits détenus avant retirés · … · suppression de factures » |
| D5 | Conducteur « finances » : tout laisser, enregistrer | Rien de retiré ; cloche vide |
| D6 | Conducteur « finances » : décocher « finances » | Historique : droit global et droits hors profil retirés ; plus de case « finances » à la réouverture |
| D7 | Même fiche dans deux onglets | Second enregistrement refusé, message en haut de fiche, visible sans défiler |
| D8 | Comptes Direction (en propriétaire) | Seul le propriétaire voit « Modifier » sur une Direction et peut attribuer ce profil |
| D9 | Page d'urgence : connexion Google réelle, désactiver le chef fictif | Compte désactivé, historique écrit, aucune permission modifiée. **Vérification réelle de la connexion Google** (décision 72) |
| D10 | État et export | Seules les tables prévues ont bougé : comptes, journal, alertes et leur historique, avis, réglages, briefing du jour, consommation, sessions |

**Trois contrôles visuels maintenus** : cases cochées non barrées ; vue de l'analytique d'un conducteur limité ; message de refus visible en haut de fiche.

## Conditions d'arrêt immédiat

- Construction en échec.
- Secret manquant ou d'un autre type que « Secret ».
- `BASE_ESSAI` différent de l'attendu, ou message « SIGMA TEST est arrêté ».
- Réponse inattendue à « Quelle version répond ? ».
- Structure ou identifiant de base différent.
- Empreinte changée dans une table non prévue.
- Fiche différente de la grille.
- Droit nouveau visible avant décision, ou droit d'avant perdu.
- « Compte enregistré » sans confirmation dans l'historique.
- Heure limite du créneau atteinte.
- Toute modification constatée de la production.

## Retour arrière

- **À tout moment, depuis le n° 8 ou le n° 9** : déploiement n° 10, retour à `e6e97c2` sur `principal`. Durée : un envoi et une construction (quelques minutes d'après les déploiements du 6 décembre ; non mesurée).
- **Après le n° 8** : `recette-a5` reste à 20 tables, avec ses comptes et ses données fictives ; elle peut être reprise.
- **Après le n° 9** : `recette-a5` reste migrée à 24 tables ; **la migration ne se défait pas** et une fiche décidée ne redevient pas « ancienne ». Pour rejouer l'essai, il faut de nouvelles adresses fictives.
- `principal` est rouverte par le même code qu'au n° 7, sans migration. `recette-a4` n'est jamais concernée.
- Après la recette, la branche `sigma-test` revient sur `e6e97c2`, ou plus tard sur la version générale `6f2f534` ; **jamais** sur `b6ca048` ni sur `4dcd225`, qui n'ouvrent que `recette-a5`.
