# Architecture technique cible · quatre postes (lots A à G)

11 décembre 2026 · conception seulement (décision 99). L'infrastructure actuelle est conservée : interface sur GitHub Pages, Worker Cloudflare, base SQLite du Durable Object `Coffre`, Google Workspace, Anthropic. Aucune installation, aucun déploiement. Le schéma illustré se trouve dans le canevas privé « SIGMA — Évolution des quatre tableaux de bord », page « Conception technique ».

```mermaid
flowchart LR
  subgraph Utilisateurs[Utilisateurs · compte Google personnel]
    D[Direction] ; C[Conducteur] ; H[Chef de chantier] ; S[Secrétaire]
  end
  subgraph Poste[Poste administratif · local]
    OCR[OCRmyPDF + Tesseract · lecture Factur-X]
  end
  UI[Interface GitHub Pages]
  subgraph PROD[Production · branche main]
    WP[Worker production · droits côté serveur · routeur vocal · barrière IA]
    BP[(Base Coffre production)]
  end
  subgraph TEST[SIGMA TEST · branche sigma-test]
    WT[Worker sigma-test]
    BT[(Base Coffre TEST · données fictives)]
  end
  G[Google Workspace · Drive Chantiers / Administratif et comptabilité / Appels d'offres · Agenda · Gmail]
  A[Anthropic · demandes complexes seulement]
  PA[Plateforme agréée · factures électroniques]
  Utilisateurs --> UI --> WP --> BP
  S --> OCR --> UI
  WP --> G
  WP --> A
  PA -. export à étudier .-> S
  UI -. SIGMA TEST .-> WT --> BT
```

## 1. Séparation stricte entre TEST et PROD

| Élément | Production | SIGMA TEST |
|---|---|---|
| Branche | `main` (publication automatique, accord écrit obligatoire) | `sigma-test` |
| Worker et base | propres à la production | Worker et base distincts ; l'identité de la base est inscrite dans le code et vérifiée au démarrage (décision 74) |
| Clé d'IA | clé B | clé D ; arrêt si une clé reste présente hors séance (décision 77) |
| Données | réelles | fictives uniquement |
| Comptes Google | comptes réels | comptes de test dédiés pour les essais de droits Drive (lot D) |
| Drive | Drives partagés de SIGNATURE | dossiers de test séparés, jamais les dossiers réels |

Aucune route de TEST ne peut écrire en production, et réciproquement. Les tests automatiques vérifient que les identifiants de base et les origines autorisées sont différents.

## 2. Contrôle des droits côté serveur

- Chaque route déclare le droit qu'elle exige. Le serveur le vérifie sur le profil réellement enregistré, jamais sur une valeur envoyée par la page.
- « Ses chantiers » se calcule à partir de `affectations_chantier`.
- Les validations vérifient que le valideur n'est pas l'auteur.
- Les réponses sont filtrées champ par champ : un champ financier n'est jamais sérialisé pour un profil non autorisé.
- Un test automatique par route et par profil vérifie le refus attendu.

## 3. Protection des données financières

Voir `conception-technique-quatre-postes.md`, section 4 : rien en cache, effacement à la déconnexion, mode « écran partagé », consultations tracées, Drive séparé, exports réservés à la Secrétaire. Le lot G et les écrans financiers attendent la clôture de la tâche 7.9.

## 4. Sauvegardes et retour arrière

| Besoin | Disposition proposée | État |
|---|---|---|
| Point de retour avant chaque publication | export complet de la base + version du Worker notée | procédure existante (`procedures/`) à compléter pour les nouvelles tables |
| Sauvegarde régulière indépendante | export **chiffré** de la base, stocké hors du Durable Object | **condition du lot A (E5)** : lieu, fréquence et durée à décider ; restauration réussie dans SIGMA TEST avant toute migration |
| Restauration | essayée dans SIGMA TEST, jamais directement en production | procédure existante |
| Migration (chantiers passés de la liste partagée à une table, nouvelles tables) | script réversible, essayé dans TEST sur une copie fictive, sauvegarde juste avant, contrôle d'intégrité après | autorisation distincte par migration |
| Retour arrière du code | redéploiement de la version précédente de `main` | procédure `retour-arriere` |
| Retour arrière des données | restauration du point de retour ; les données saisies entre-temps sont listées avant toute décision | à documenter par lot |

Une nouvelle table n'est jamais supprimée lors d'un retour arrière du code : l'ancienne version l'ignore. Cela évite toute perte de saisie.
