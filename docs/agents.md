# Les huit responsabilités de maintenance

| Nom | Périmètre | Niveaux |
|---|---|---|
| [SUPERVISOR](../.claude/agents/supervisor.md) | Vue d'ensemble : qui fait quoi, dans quel ordre, et où en est chaque évolution. | 1 à 3 |
| [MAINTENANCE](../.claude/agents/maintenance.md) | L'entretien régulier du code et le suivi de `docs/procedures/maintenance.md`. | 1 à 3 |
| [SECURITY](../.claude/agents/security.md) | Secrets, droits, comptes, autorisations Google, contenu du dépôt public. | 1 et 3 |
| [BACKUP](../.claude/agents/backup.md) | Points de retour du code, sauvegarde des données, essais de restauration. | 1 à 3 |
| [QUALITY](../.claude/agents/quality.md) | Les tests : `serveur/tests/`, `outils/`, `.github/workflows/controles.yml`, et les essais par profil. | 1 à 3 |
| [DEPLOY](../.claude/agents/deploy.md) | Le passage d'une branche à SIGMA TEST, puis à la production, et le retour arrière. | 1 et 3 ; 4 pour publier |
| [PERFORMANCE](../.claude/agents/performance.md) | Limites techniques, vitesse, consommation et coûts. | 1 et 3 |
| [DATA](../.claude/agents/data.md) | La base (tables, liens, tailles), les fichiers, les règles de conservation. | 1 et 3 |

Chaque fiche précise : périmètre, permissions, responsabilités, limites, actions nécessitant l'autorisation du propriétaire.
Aucune ne peut modifier la production, supprimer des données, changer des permissions, engager une dépense ou migrer sans accord.
