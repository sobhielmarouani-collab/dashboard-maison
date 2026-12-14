# Dépendances et versions

Relevé du 2 décembre 2026. Source de vérité : `serveur/package.json` et `serveur/package-lock.json`.

## Bibliothèques du serveur

| Bibliothèque | Version installée | Usage |
|---|---|---|
| `@anthropic-ai/sdk` | 1.13.0 | Appels à Claude |
| `jose` | 6.2.18 | Vérification de la connexion Google |
| `wrangler` (outil) | 4.167.0 | Construction et publication du Worker |

L'interface n'utilise aucune bibliothèque.

## Réglages techniques

| Élément | Valeur |
|---|---|
| Date de compatibilité Cloudflare | 2026-11-01 |
| Modèle Claude | `claude-haiku-5-5` (variable `MODELE`) |
| Node pour les tests | 22 |

## Services externes

| Service | Usage | Offre |
|---|---|---|
| GitHub (dépôt public, Pages) | Code, interface en ligne | Gratuite |
| Cloudflare Workers + Durable Object | Serveur et base | Gratuite |
| API Claude | Assistant, briefings, lecture des factures | À l'usage |
| Google (connexion, agenda, mails en lecture seule, synthèse vocale) | Connexion et données personnelles de travail | Gratuit sauf voix au-delà du quota |
| ProGBat | Données de gestion, lecture | Abonnement existant |
| Météo et flux d'actualités publics | Météo du chantier, actualités | Gratuits, sans clé |

## Règle de mise à jour

Une mise à jour de bibliothèque est une évolution comme une autre : branche dédiée, tests, SIGMA TEST, accord avant production. Pas de mise à jour automatique.

- Miniflare : dépendance de développement autorisée le 14 décembre 2026 (décision 115) pour le banc d'essai de L1 ; gratuite, sans effet en production. Version à consigner lors de l'ajout.
