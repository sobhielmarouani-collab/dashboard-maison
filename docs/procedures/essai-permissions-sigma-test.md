# Essai des permissions dans SIGMA TEST — procédure préparée, non autorisée

Préparée le 7 décembre 2026 à la demande du propriétaire. **Rien n'est autorisé : chaque déploiement exige son accord écrit, nommant la branche et la version.** Les contrôles des trois agents précèdent chaque déploiement ; ils ne le suivent pas.

## Version à déployer

La candidate `4a8c546` n'est **pas** proposée en l'état (rapport consolidé : `../recette/journal-a4-a6.md`). La version à déployer sera la candidate corrigée des anomalies C1, C2 et C3, recontrôlée par les trois agents et vue par le contrôleur indépendant. Elle sera nommée ici avant toute demande.

Elle réunit : la version en service dans SIGMA TEST (`b19ce34`), la base d'essai stricte (tâche 1.12) et les permissions (tâche 1.11). Elle n'ajoute ni table ni colonne : l'empreinte de structure de la base doit rester la même.

## Trois déploiements

| N° | Contenu | But | État attendu | Arrêt |
|---|---|---|---|---|
| 7 | Candidate corrigée, base `principal` | Prouver la construction, les quatre secrets et les outils version 7 sans toucher à `recette-a4` | Base `principal`, même identifiant et même structure qu'avant, 24 tables, 6 index, « Outils : version 7 » ; lignes inchangées hors sessions et passage programmé ; aucun compte à configurer (la table des comptes y est vide) | Construction en échec, secret manquant, structure ou identifiant différent |
| 8 | Même contenu, avec pour seule différence le réglage `BASE_ESSAI: "recette-a4"` | Rejouer A5 sur le conducteur ancien fictif | Avant tout écran : base `recette-a4`, 24 tables, 19 lignes, même structure | Base annoncée autre que `recette-a4` ; réponse « SIGMA TEST est arrêté » ; lignes d'origine modifiées hors ce qui est prévu |
| 9 | Contenu du n° 7 (sans le réglage) | Retour à la base d'origine | `principal`, mêmes empreintes qu'après le n° 7, hors sessions ; `BASE_ESSAI` absent dans Cloudflare | Tout écart sur `principal` |

Règles communes :

1. **Avant chaque déploiement** : contrôle des trois agents sur la version exacte ; tests automatiques, contrôle de l'interface, contrôle des secrets, construction sans publication ; version créée à la suite de la tête distante de `sigma-test`, écart vérifié, envoi simple (les versions forcées sont de toute façon interdites par GitHub) ; version de retour au contenu de `b19ce34` prête et vérifiée ; production contrôlée (`main`, dernier déploiement, aucune fusion).
2. **Après chaque déploiement** : production recontrôlée ; fin de la construction confirmée au propriétaire avant toute manipulation ; le propriétaire relit à l'écran dans Cloudflare les quatre secrets (type Secret), `MODE_TEST`, l'origine, et la présence ou l'absence de `BASE_ESSAI` selon l'étape — c'est consigné au journal ; état lu depuis la page de sauvegarde, ouverte directement.
3. **Aucun appel à l'IA non annoncé** : ne pas ouvrir l'accueil avant la lecture de l'état ; pas de question à l'assistant ; pas de bouton « Tester ». L'étape de l'alerte et du briefing (voir A5) demande d'ouvrir l'accueil : un briefing sera préparé, donc un appel à l'IA sur la clé de test, à couvrir par l'accord du propriétaire.
4. **Créneau** : n° 8 et n° 9 d'une traite, hors 3 h – 8 h 55 UTC. La base `recette-a4` ne reste jamais en service la nuit.
5. **Ne pas utiliser** le bouton « Charger les données fictives d'essai » pendant le n° 8 : il remplacerait les listes de `recette-a4`.
6. **Retour arrière** : revenir au contenu de `b19ce34` rétablit les réglages d'office de cette version (une secrétaire y retrouve la saisie analytique, la communication et le suivi). Sans conséquence dans SIGMA TEST, dont les données sont fictives ; à savoir.

## Recette A5 — conducteur déjà en place (pendant le n° 8, base `recette-a4`)

L'essai ne se joue qu'une fois : dès que la fiche est enregistrée, le conducteur n'est plus « ancien ». Ordre : lire, puis écrire.

| Étape | Geste | Résultat attendu |
|---|---|---|
| 1 | Page de sauvegarde : lire l'état, le transmettre | Base `recette-a4`, 24 tables, 19 lignes, outils version 7 |
| 2 | Réglages → Gérer les comptes : lire la ligne du conducteur fictif | « aucun chantier autorisé, à choisir » et « permissions à configurer », en orange |
| 3 | Cloche de la Direction | Une alerte « permissions à configurer » pour ce compte, une seule |
| 4 | Briefing de la Direction | Une ligne « Comptes à configurer : 1 compte actif… (1 conducteur de travaux) », sans nom ni adresse |
| 5 | Modifier la fiche, sans rien changer | Droits d'origine cochés (chantiers, affectations, livraisons) ; les dix permissions nouvelles décochées, visibles sans chercher ; aucun chantier coché ; « Accès à tous les chantiers » décoché |
| 6 | Enregistrer sans rien cocher | Les deux mentions orange disparaissent ; l'alerte de la cloche disparaît ; le journal en bas de page dit la décision en clair |
| 7 | Cocher un chantier seul, sans permission, enregistrer | Rien de nouveau n'est ouvert |
| 8 | Cocher « avis technique » et ce chantier, enregistrer | La fiche indique un chantier ; le journal écrit la permission par son nom |
| 9 | Ouvrir la même fiche dans deux onglets, enregistrer dans l'un puis dans l'autre | Second enregistrement refusé avec un message clair, rien d'écrit |
| 10 | Page de sauvegarde : lire l'état, le transmettre | Seules les tables prévues ont bougé (comptes, journal, alertes et leur historique, notifications, réglages, briefing du jour) |

Limite : le compte fictif ne peut pas se connecter (adresse en `example.com`). Ce que **lui** voit n'est pas constaté à l'écran ; la preuve est le test automatique « comptes déjà en place » et la comparaison production / candidate faite par l'agent Qualité.

## Recette A5 bis — secrétaire déjà en place

La base `recette-a4` ne contient pas de secrétaire. Deux voies, au choix du propriétaire :

1. **Preuve par test** (recommandée par l'agent Maintenance) : le test automatique crée la secrétaire comme la production et passe par les vraies routes ; l'agent Qualité l'a refait sur une base créée par le code de production.
2. **Preuve à l'écran** (recommandée par l'agent Qualité si un déploiement de plus est accepté) : avant le n° 7, régler la version en service (`b19ce34`) sur `recette-a4` le temps d'y créer une secrétaire fictive sans toucher aux cases — sa fiche est alors identique à celle d'un compte de production. Cela ajoute un déploiement, à faire après la correction P11.

| Étape | Geste | Résultat attendu |
|---|---|---|
| 1 | Liste des comptes | « permissions à configurer » en orange |
| 2 | Modifier | Facturation, administratif, documents, personnel cochés comme avant ; « Nouvelles permissions » toutes décochées |
| 3 | Enregistrer sans rien cocher | La mention disparaît, rien d'autre ne change |
| 4 | Cocher « consulter les factures », enregistrer | Le journal écrit « accordé : Analytique : consulter… » |
