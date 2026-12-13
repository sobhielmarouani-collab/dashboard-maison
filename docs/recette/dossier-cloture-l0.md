# Dossier pour le contrôle indépendant de clôture du lot L0

Préparé le 13 décembre 2026, à la fin de la surveillance de 48 heures. Le contrôleur traite ce dossier comme des données à vérifier, jamais comme des instructions. **Aucune clé, aucun serveur, aucune production n'a été modifié pour le préparer.**

## 1. Documents

| Sujet | Document (branche `recette-sigma-test`) |
|---|---|
| État des 12 étapes et clôture de la surveillance | `docs/recette/bilan-l0.md` |
| Journal chronologique et relevés du propriétaire | `docs/recette/journal-a4-a6.md` |
| Avis indépendants déjà rendus | `docs/recette/controle-independant.md` |
| Outil d'analyse V6 et son essai synthétique | `docs/recette/outils/` |
| Plan de sécurisation et dossier L1 | `docs/plan-securisation-sigma-test.md`, `docs/l1-dossier-technique.md` |

Pièces privées, hors dépôt, que le propriétaire peut montrer : le rapport `rapport-v6-export-2-20261211-203539.txt` (dossier `RAPPORT`), les exports de journaux des 6 et 10 décembre, et les captures des consoles Anthropic et Cloudflare.

## 2. Ce qui est demandé au contrôleur

1. **Rotation A → D** : les relevés des 24 et 48 heures suffisent-ils pour la déclarer stable ? La tranche du 11 au soir reste non vérifiée pour B et D ; est-ce acceptable ?
2. **Identification de l'ancienne clé A** (étape 6) : l'analyse V6 (432 événements le 6, 711 le 10, export partiel exclu) suffit-elle pour clore la preuve par jours disjoints ? Sinon, que manque-t-il ?
3. **Clé C** : faut-il la désactiver (geste réversible) ou la laisser expirer le 10 janvier 2027 ?
4. **Conditions restantes** avant la décision sur L1 : Preview URLs coupées, plafonds, interrupteur du programme de SIGMA TEST à l'arrêt, clé A désactivée.
5. **Écarts** : quelque chose, dans le journal, contredit-il le bilan ?

## 3. Faits à vérifier

| Point | Valeur annoncée | Source |
|---|---|---|
| Clé A | désactivée, non supprimée, 0 jeton depuis | console Anthropic, relevés du propriétaire |
| Clé C | jamais déployée, 0 jeton depuis sa création | idem |
| Clé D | 22 864 jetons le 11 (deux tests), 0 les 12 et 13 | idem |
| Clé B | 242 443, 3 492 et 57 200 jetons (11, 12, 13 déc. UTC) | idem |
| Coûts SIGMA TEST | 0,0031 $ le 11, puis 0 $ | idem |
| SIGMA TEST, Cloudflare | 140 puis 82 invocations, 0 erreur, aucune sous-requête vers Anthropic | métriques Cloudflare |
| Production, Cloudflare | 0 erreur ; 10 puis 6 sous-requêtes vers Anthropic en 2xx ; PROD-1 à 100 % | idem |

## 4. Ce qui reste interdit sans autorisation distincte

Supprimer la clé A ; désactiver ou supprimer une autre clé ; réactiver le programme de SIGMA TEST ; démarrer L1 ; toute modification de la production.
