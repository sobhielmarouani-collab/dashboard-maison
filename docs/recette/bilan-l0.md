# Bilan du lot L0 — sécurisation de SIGMA TEST

État au 11 décembre 2026, 20 h 42. Lot L0 : gestes du propriétaire, sans code (plan de sécurisation, accord P0 du 9 décembre à 18 h 43). Aucune modification de la production, aucun déploiement, aucun démarrage de L1 sans autorisation.

## Étapes

| Étape | Objet | État | Preuve |
|---|---|---|---|
| 1 | Preview URLs de la production | Coupées le 10 décembre à 10 h 52 ; contrôle indépendant favorable | Journal, 10 décembre 10 h 52 |
| 1 bis | Preview URLs de SIGMA TEST | Coupées le 10 décembre à 14 h 59 ; contrôle indépendant favorable | Journal, 10 décembre 14 h 59 |
| 1 ter | Maintien des deux coupures | Vérifié le 11 décembre à 20 h 11 : Preview URLs toujours désactivées sur les deux environnements ; contrôle indépendant favorable | Journal, 11 décembre 20 h 11 |
| 2 et 3 | Relevés de SIGMA TEST : journaux, construction, avertissement Cloudflare | Faits | Journal, 10 décembre 15 h 13 |
| 4 | Profil Chrome réservé à SIGMA TEST | Fait | Journal, 10 décembre 15 h 25 |
| 5 | Espace de travail Anthropic « SIGMA TEST » (plafond 5 $ par mois) | Créé | Journal, 10 décembre 15 h 33 |
| 5 bis | Plafond de l'organisation, remis à sa valeur après une erreur | Clos le 11 décembre à 20 h 32 : organisation 500 $ par mois, production soumise à ce plafond, SIGMA TEST 5 $ par mois ; contrôle indépendant favorable | Journal, 11 décembre 20 h 30 et 20 h 32 |
| 6 | Identification de l'ancienne clé (A) | Forte présomption ; preuve par « jours disjoints » non achevée (export du 10 décembre en double) | Journal, 10 décembre 15 h 42 ; 11 décembre 14 h 20 |
| 7 | Conservation des journaux | Exports faits (SIGMA TEST et production des 6 et 10 décembre) ; nouvel export du 10 décembre fait le 11 décembre (JSON et CSV, 711 événements, couverture vérifiée) ; outil d'analyse V6 validé en mode synthétique ; analyse réelle non autorisée | Journal, 10 et 11 décembre |
| 8 | Rotation de la clé de SIGMA TEST (A → D) | **Validée par le propriétaire le 11 décembre à 19 h 23** : A désactivée, non supprimée ; D active ; 2 tests réussis (Cloudflare et Anthropic) | Journal, 11 décembre 19 h 21 |
| 9 | Affectation de la clé C | Documentée le 11 décembre à 19 h 25 : redondante et inutilisée (section ci-dessous) | Journal, 11 décembre 19 h 25 |
| 10 | Refus éventuels de l'IA en production pendant l'erreur de plafond (10 décembre vers 15 h 30) | Clos : aucune invocation de la production entre 15 h et 16 h, ni après 11 h 16 (métriques Cloudflare) ; aucun refus possible sur ce créneau | Journal, 11 décembre 20 h 27 |
| 11 | Tâches programmées des deux Workers | Relevées le 11 décembre à 20 h 34 : toutes les 5 minutes de 03 h 00 à 08 h 59 UTC sur les deux Workers ; réserve levée le 11 décembre à 20 h 38 : interrupteur général du programme de SIGMA TEST vérifié « Arrêté » (déjà arrêté), préférence personnelle de briefing également coupée ; à garder ainsi pendant toute la surveillance ; déclencheurs Cloudflare inchangés | Journal, 11 décembre 20 h 34, 20 h 38 et 20 h 42 |
| 12 | Surveillance de la rotation | En cours, 24 à 48 heures ; rappels programmés les 12 et 13 décembre à 19 h 20 | — |

## Clés au 11 décembre, 19 h 23

| Clé | Affectation | Statut | Consigne |
|---|---|---|---|
| A | Ancienne clé TEST | Désactivée, non supprimée | Rester désactivée ; suppression définitive non autorisée |
| B | Production | Active | Inchangée |
| C | SIGMA TEST (`SIGMA-TEST-C`), jamais déployée | Active, zéro jeton | Inchangée pendant la surveillance ; désactivation réversible à proposer ensuite, sur autorisation distincte |
| D | Nouvelle clé TEST | Active, validée | Inchangée |

Aucun nouvel appel réel à l'IA pendant la surveillance.

## Clé C : affectation relevée le 11 décembre, 19 h 25

Relevé du propriétaire, en lecture seule, dans la console Anthropic (aucune clé modifiée ni désactivée) :

| Élément | Valeur |
|---|---|
| Nom | `SIGMA-TEST-C` |
| Espace de travail | SIGMA TEST |
| Création | 11 décembre 2026 |
| Expiration | 10 janvier 2027, 14 h 34 |
| Statut | Active |
| Dernière utilisation | Non renseignée |
| Consommation depuis sa création | Zéro jeton |

- **Affectation** : créée pour remplacer A ; sa valeur n'a pas été conservée dans le gestionnaire de mots de passe, d'où la création de D. C n'a jamais été posée dans Cloudflare. Ce n'est pas une clé de secours intentionnelle.
- **Utilisation** : aucune. Les deux tests de SIGMA TEST ont été attribués exclusivement à D (22 864 jetons).
- **Nécessité** : aucune. C est redondante et inutilisée ; D est la seule clé de test dont l'utilisation est confirmée.
- **Risque résiduel** : une clé active dont la valeur n'est plus détenue ne peut servir à personne qui ne l'aurait pas déjà ; elle reste toutefois une clé valide jusqu'au 10 janvier 2027. Une désactivation réversible pourra être proposée après la surveillance, sur autorisation distincte. En attendant, toute consommation de C serait une anomalie à signaler.

## Restent à faire avant la clôture de L0

1. ~~Analyse réelle avec l'outil V6.~~ **Effectuée le 11 décembre** (déclaration du propriétaire du 12 décembre, 19 h 27). Rapport `rapport-v6-export-2-20261211-203539.txt`, dossier privé `RAPPORT` : 432 événements bruts pour le 6 décembre et 711 pour le 10 décembre avec le nouvel export JSON ; l'ancien export partiel est exclu des comptages.
2. ~~Relevé de la consommation de C et D le 12 décembre après 10 h.~~ **Fait le 12 décembre, 14 h 03** : C à 0 jeton ; D à 0 jeton le 12 ; `sigma-test` 72 invocations sans erreur entre 4 h et 10 h. La tranche du 11 au soir reste **non vérifiée** (console groupée par jour UTC). Remise en marche du programme soumise à autorisation distincte.
3. Fin de la surveillance de 24 à 48 heures. **Étape des 24 heures faite le 12 décembre à 19 h, aucune anomalie IA observée sur SIGMA TEST** : A à 0, C à 0, D à 0 le 12, B normale ; SIGMA TEST 140 invocations, 0 erreur, aucune sous-requête Anthropic ; production 0 erreur, PROD-1 à 100 %. La tranche du 11 au soir reste non vérifiée (totaux journaliers). Prochain point : 13 décembre, 19 h 20.
4. Décision sur la clé C (désactivation réversible ou maintien), après la surveillance.
5. Contrôle indépendant de clôture de L0, puis décision du propriétaire sur le démarrage de L1.
