# Bilan du lot L0 — sécurisation de SIGMA TEST

État au 11 décembre 2026, 19 h 23. Lot L0 : gestes du propriétaire, sans code (plan de sécurisation, accord P0 du 9 décembre à 18 h 43). Aucune modification de la production, aucun déploiement, aucun démarrage de L1 sans autorisation.

## Étapes

| Étape | Objet | État | Preuve |
|---|---|---|---|
| 1 | Preview URLs de la production | Coupées le 10 décembre à 10 h 52 ; contrôle indépendant favorable | Journal, 10 décembre 10 h 52 |
| 1 bis | Preview URLs de SIGMA TEST | Coupées le 10 décembre à 14 h 59 ; contrôle indépendant favorable | Journal, 10 décembre 14 h 59 |
| 1 ter | Maintien des deux coupures | **À relever** (relevé demandé le 11 au matin, non reçu) | — |
| 2 et 3 | Relevés de SIGMA TEST : journaux, construction, avertissement Cloudflare | Faits | Journal, 10 décembre 15 h 13 |
| 4 | Profil Chrome réservé à SIGMA TEST | Fait | Journal, 10 décembre 15 h 25 |
| 5 | Espace de travail Anthropic « SIGMA TEST » (plafond 5 $ par mois) | Créé | Journal, 10 décembre 15 h 33 |
| 5 bis | Plafond de l'organisation, remis à sa valeur après une erreur | **À vérifier** | — |
| 6 | Identification de l'ancienne clé (A) | Forte présomption ; preuve par « jours disjoints » non achevée (export du 10 décembre en double) | Journal, 10 décembre 15 h 42 ; 11 décembre 14 h 20 |
| 7 | Conservation des journaux | Exports faits (SIGMA TEST et production des 6 et 10 décembre) ; outil d'analyse V6 validé en mode synthétique ; analyse réelle non autorisée | Journal, 10 et 11 décembre |
| 8 | Rotation de la clé de SIGMA TEST (A → D) | **Validée par le propriétaire le 11 décembre à 19 h 23** : A désactivée, non supprimée ; D active ; 2 tests réussis (Cloudflare et Anthropic) | Journal, 11 décembre 19 h 21 |
| 9 | Affectation de la clé C | **À documenter** (section ci-dessous) | — |
| 10 | Refus éventuels de l'IA en production pendant l'erreur de plafond (10 décembre vers 15 h 30) | **À relever** | — |
| 11 | Tâches programmées des deux Workers | **À relever** | — |
| 12 | Surveillance de la rotation | En cours, 24 à 48 heures ; rappels programmés les 12 et 13 décembre à 19 h 20 | — |

## Clés au 11 décembre, 19 h 23

| Clé | Affectation | Statut | Consigne |
|---|---|---|---|
| A | Ancienne clé TEST | Désactivée, non supprimée | Rester désactivée ; suppression définitive non autorisée |
| B | Production | Active | Inchangée |
| C | SIGMA TEST | Active | Inchangée ; affectation à documenter |
| D | Nouvelle clé TEST | Active, validée | Inchangée |

Aucun nouvel appel réel à l'IA pendant la surveillance.

## Clé C : ce qui est établi et ce qui reste à relever

Établi :
- au relevé du 10 décembre à 15 h 42, l'espace « Default » contenait deux clés (l'ancienne clé de test et la clé de production) et l'espace « SIGMA TEST » n'en contenait aucune. La clé C a donc été créée après ce relevé, ou dans un autre espace ;
- les deux tests du 11 décembre ont consommé la clé D, ce qui indique que D est la clé posée dans Cloudflare pour SIGMA TEST ;
- aucune utilisation de C n'a été signalée.

À relever par le propriétaire, en lecture seule, sans intervenir sur la clé :
1. espace de travail de C, date de création, nom ;
2. date de dernière utilisation et consommation depuis sa création ;
3. raison de sa création (clé de secours, essai, doublon) ;
4. confirmation que le secret de SIGMA TEST dans Cloudflare correspond à D (par l'usage : seule D consomme lors d'un appel de SIGMA TEST).

Nécessité : aucune n'est établie à ce jour. Si C est inutilisée, une désactivation réversible pourra être proposée plus tard, sur autorisation distincte.

## Restent à faire avant la clôture de L0

1. Relevé de l'affectation de la clé C.
2. Relevé du maintien des coupures des Preview URLs.
3. Vérification du plafond de l'organisation et des refus éventuels du 10 décembre vers 15 h 30.
4. Relevé des tâches programmées des deux Workers.
5. Fin de la surveillance de 24 à 48 heures.
6. Contrôle indépendant de clôture de L0, puis décision du propriétaire sur le démarrage de L1.
