# Essai des permissions dans SIGMA TEST — procédure préparée, non autorisée

Préparée le 7 décembre 2026, refaite après les contrôles de la version `ec73ed6`. **Rien n'est autorisé : chaque déploiement exige l'accord écrit du propriétaire, nommant la branche et la version.** Les contrôles des trois agents précèdent chaque déploiement ; ils ne le suivent pas.

Le propriétaire a retenu la **voie A** (7 décembre, 14 h 13) : créer les comptes anciens avec le vrai code de production, puis passer à la candidate sur la même base, pour reproduire la migration réelle des comptes existants. Validation définitive de la procédure : après les rapports Sécurité et Qualité.

## Versions

| Nom | Contenu | État |
|---|---|---|
| P11 seul | `e6e97c2`, branche `essai-base-stricte` : la version en service dans SIGMA TEST (`b19ce34`) + arrêt sur base non reconnue + chargeur limité à la base nommée ; outils version 8 | Existe, contrôlée |
| V-ancienne | Contenu de `c1bad0b` (code de production dans l'habillage SIGMA TEST, réglé sur `recette-a4`) + P11 + chargeur limité | **À construire** (4 fichiers à toucher, 2 fichiers de tests à apporter) ; à faire contrôler comme une version nouvelle ; développement soumis à l'accord du propriétaire |
| Candidate | `ec73ed6`, branche `essai-candidat`, ou la version qui la suivra si les réserves des contrôles sont corrigées | Voir le journal commun |
| Candidate sur `recette-a4` | La candidate avec pour seule différence le réglage `BASE_ESSAI: "recette-a4"` | À construire (une ligne) |

Aucune de ces versions n'ajoute de table, de colonne ni d'index par rapport à SIGMA TEST : l'empreinte de structure doit rester la même.

## Quatre déploiements

| N° | Version | Base | But | État attendu | Arrêt immédiat si |
|---|---|---|---|---|---|
| 7 | P11 seul (`e6e97c2`) | `principal` | Mettre P11 en service par la plus petite version déjà testée, avant toute bascule sur la seconde base | Même identifiant et même structure qu'avant, 24 tables, « Outils : version 8 » ; lignes inchangées hors sessions et passage programmé | Construction en échec ; secret manquant ; structure ou identifiant différent |
| 8 | V-ancienne | `recette-a4` | Créer les comptes anciens avec le code et la page de production | Avant toute saisie : base `recette-a4`, 24 tables, 19 lignes. Après : les fiches de la grille, vérifiées par export | Base annoncée autre que `recette-a4` ; message « SIGMA TEST est arrêté » ; une fiche différente de ce que la grille attend |
| 9 | Candidate sur `recette-a4` | `recette-a4` | Recette A5 : ce que la Direction voit pour des comptes déjà en place | Même structure ; les comptes de la grille « à configurer » ; aucun droit nouveau avant décision | Structure différente ; un droit nouveau visible avant décision ; un droit d'avant perdu |
| 10 | P11 seul (`e6e97c2`), ou la candidate sans le réglage si le propriétaire veut la garder en essai | `principal` | Retour à la base d'origine | Mêmes empreintes qu'après le n° 7, hors sessions ; `BASE_ESSAI` absent dans Cloudflare | Tout écart sur `principal` |

## Règles communes

1. **Avant chaque déploiement** : contrôle des trois agents sur la version exacte ; tests automatiques, contrôle de l'interface, contrôle des secrets, construction sans publication ; version créée à la suite de la tête distante de `sigma-test`, écart vérifié, envoi simple ; version de retour prête ; production contrôlée (version de `main`, date de la dernière construction, aucune Pull Request fusionnée) ; état de référence lu par le propriétaire et transmis.
2. **Après chaque déploiement** : production recontrôlée ; fin de la construction confirmée au propriétaire avant toute manipulation ; le propriétaire relit à l'écran dans Cloudflare les quatre secrets (type Secret), `MODE_TEST`, l'origine, et la présence ou l'absence de `BASE_ESSAI` selon l'étape — consigné au journal ; état lu depuis la page de sauvegarde, ouverte directement, avant tout autre écran.
3. **Aucun appel à l'IA non annoncé** : ne pas ouvrir l'accueil avant la lecture de l'état ; pas de question à l'assistant ; pas de bouton « Tester ». L'étape de la cloche et du briefing (n° 9) demande d'ouvrir l'accueil : un briefing sera préparé, donc un appel à l'IA sur la clé de test, à couvrir par l'accord du propriétaire.
4. **Créneau** : n° 8, 9 et 10 d'une traite, hors 3 h – 8 h 55 UTC. La base `recette-a4` ne reste jamais en service la nuit : le code ancien y préparerait des briefings pour les comptes créés.
5. **Ne pas utiliser** le bouton « Charger les données fictives d'essai » pendant les n° 8 et 9.
6. **Arrêt immédiat en cas d'anomalie** ; retour au contenu de P11 seul sur `principal`. La base `recette-a4` est conservée intégralement, quoi qu'il arrive.

## Grille de création des comptes fictifs (déploiement n° 8, page de production)

À faire dans Réglages → Gérer les comptes, **dans cet ordre, une ligne à la fois**, en cochant la colonne « Fait ». Toutes les adresses sont fictives (`example.com`) : ces comptes ne peuvent pas se connecter.

Règle d'or : **ne toucher à aucune case de droits, sauf celle que la ligne nomme.** En cas de doute sur une case, annuler et recommencer la ligne avant d'enregistrer.

| N° | Adresse à saisir | Nom à saisir | Profil | Seul geste sur les droits | Fiche attendue dans l'export (colonne `droits`) | Fait |
|---|---|---|---|---|---|---|
| 0 | `conducteur.essai@example.com` | (déjà présent) | Conducteur de travaux | **Ne pas l'ouvrir, ne pas l'enregistrer** : seulement vérifier | `{}` | ☐ |
| 1 | `secretaire.essai@example.com` | SECRETAIRE ESSAI | Secrétaire de direction | Aucun | `{}` | ☐ |
| 2 | `chef.essai@example.com` | CHEF ESSAI | Chef de chantier | Cocher le premier chantier de la liste, rien d'autre | `{"_chantiers":["…"]}` (un seul identifiant) | ☐ |
| 3 | `secretaire.finances@example.com` | SECRETAIRE FINANCES | Secrétaire de direction | Cocher « Chiffre d'affaires, trésorerie, marges, devis », rien d'autre | `{"finances":true}` | ☐ |
| 4 | `conducteur.finances@example.com` | CONDUCTEUR FINANCES | Conducteur de travaux | Cocher « Chiffre d'affaires, trésorerie, marges, devis », rien d'autre | `{"finances":true}` | ☐ |
| 5 | `conducteur.ancien@example.com` | CONDUCTEUR ANCIEN | Conducteur de travaux | Aucun | `{}` — **à créer seulement si la ligne 0 n'est plus `{}`** | ☐ |

Les fiches attendues seront confirmées par un test sur le code de V-ancienne avant le déploiement n° 8 (le libellé exact des cases et la forme de la fiche du chef viennent du code de production).

Vérification, avant de quitter le n° 8 :

1. Page de sauvegarde, ouverte directement : lire l'état, puis exporter la base ; transmettre les deux fichiers (ils ne vont jamais dans le dépôt).
2. Contrôle, ligne par ligne, de la colonne `droits` de la table `comptes` contre la grille : profil, compte actif, fiche attendue, **et rien d'autre** (aucun `_revu`, aucune permission `an_…`, aucun `_tous_chantiers`).
3. La table `comptes` contient exactement les comptes de la grille. Les autres tables n'ont bougé que là où c'est prévu (comptes, journal, sessions).
4. Si une fiche diffère : **arrêt**. On ne corrige pas en réenregistrant ; on consigne, et le propriétaire décide (compte de remplacement avec une autre adresse, ou report).

Variante, si le propriétaire veut voir aussi ce que **le compte lui-même** voit : remplacer une ou deux adresses par des adresses Google qu'il contrôle. Elles ne sont alors écrites ni dans le dépôt ni dans le journal, et sont à ajouter au réglage `ADRESSES_AUTORISEES` de SIGMA TEST — une modification de secret, à décider à part.

## Recette A5 — comptes déjà en place (déploiement n° 9, base `recette-a4`)

L'essai ne se joue qu'une fois par compte : dès que sa fiche est enregistrée, il n'est plus « ancien ». Ordre : tout lire, puis écrire, un compte à la fois.

### Lecture (rien n'est enregistré)

| Étape | Geste | Résultat attendu |
|---|---|---|
| L1 | Page de sauvegarde : lire l'état, le transmettre | Base `recette-a4`, même structure, outils version 8 ; mêmes lignes qu'à la fin du n° 8, hors sessions |
| L2 | Réglages → Gérer les comptes | Conducteurs et secrétaires : « permissions à configurer » en orange ; les deux comptes « finances » : « droits détenus avant à maintenir ou retirer » ; conducteurs sans finances : « aucun chantier autorisé, à choisir » ; le chef : aucune mention |
| L3 | Cloche de la Direction | Une seule ligne : « 4 comptes actifs ont des permissions à configurer » (5 si la ligne 5 de la grille a été créée) |
| L4 | Briefing de la Direction | Dernière phrase : « Rappel pour la direction : 4 comptes actifs restent à configurer (2 conducteurs de travaux, 2 secrétaires de direction)… », sans nom ni adresse |
| L5 | Ouvrir la fiche de la secrétaire ancienne, **sans enregistrer** | Droits d'origine cochés comme en production, non barrés ; cadre orange « Nouvelles permissions » à part, tout décoché, pas d'« avis technique » |
| L6 | Ouvrir la fiche du conducteur ancien, sans enregistrer | Aucun chantier coché ; nouvelles permissions : consultation, avis, suivi, communication seulement ; **pas de case « finances »** |
| L7 | Ouvrir la fiche de la secrétaire « finances », sans enregistrer | « finances » coché ; cinq droits cochés et signalés « Détenu avant » |
| L8 | Ouvrir la fiche du conducteur « finances », sans enregistrer | Case « finances » présente, signalée en orange avec sa portée ; quatre droits signalés hors profil ; décocher « finances » les décoche et les grise |
| L9 | Ouvrir la fiche du chef, sans enregistrer | Comme en production ; aucune permission nouvelle proposée |

### Décisions (un compte à la fois ; relire la liste et l'historique après chacune)

| Étape | Geste | Résultat attendu |
|---|---|---|
| D1 | Secrétaire ancienne : enregistrer sans rien cocher | Mention orange disparue ; la cloche passe à 3 ; rien d'autre ne change |
| D2 | Secrétaire ancienne : cocher « consulter les factures », enregistrer | L'historique écrit la permission par son nom |
| D3 | Conducteur ancien : cocher un chantier et « avis technique », enregistrer | La fiche indique un chantier ; cloche à 2 |
| D4 | Secrétaire « finances » : décocher « supprimer » seulement, enregistrer | Historique : une ligne « Droits détenus avant retirés · … · suppression de factures » ; les quatre autres maintenus |
| D5 | Conducteur « finances » : tout laisser coché, enregistrer | Rien de retiré ; la fiche continue de signaler les quatre droits hors profil ; cloche vide |
| D6 | Conducteur « finances » : décocher « finances », enregistrer | Historique : « Droits détenus avant retirés » avec le droit global et les droits hors profil ; à la réouverture de la fiche, **plus de case « finances »** |
| D7 | Même fiche dans deux onglets : enregistrer dans l'un, puis dans l'autre | Second enregistrement refusé ; message en tête de fiche, visible sans défiler ; fiche rechargée |
| D8 | Page de sauvegarde : lire l'état, exporter, transmettre | Seules les tables prévues ont bougé (comptes, journal, alertes et leur historique, réglages, briefing du jour, sessions) |

Limite : les comptes fictifs ne se connectent pas. Ce qu'**eux** voient reste prouvé par les tests automatiques (comptes déjà en place, vraies routes) et par la comparaison production / candidate de l'agent Qualité.

## Retour arrière pendant l'essai

- À tout moment : revenir à P11 seul sur `principal` (déploiement n° 10). La base `recette-a4` n'est pas touchée par ce retour.
- Sans conséquence dans SIGMA TEST, dont les données sont fictives. À savoir : le code précédent ignore les décisions enregistrées ; voir le journal commun, « Retour arrière — risques et conditions », et la section « Droits et permissions » de la procédure de retour arrière (branche de développement).
