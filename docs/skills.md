# Les douze savoir-faire techniques

| Savoir-faire | À quoi il sert | Niveau |
|---|---|---|
| [Diagnostic](../.claude/skills/diagnostic/SKILL.md) | Trouver la cause d'un défaut de SIGMA avant toute correction. | 1 ; 2 pour ajouter un test dans une branche de travail |
| [Sauvegarde](../.claude/skills/sauvegarde/SKILL.md) | Créer un point de retour avant une publication et dire l'état réel des sauvegardes de SIGMA. | 2 pour le point de retour du code ; 4 pour tout le reste |
| [Restauration](../.claude/skills/restauration/SKILL.md) | Préparer et essayer une restauration des données de SIGMA, dans SIGMA TEST uniquement. | 3 ; 4 pour toute restauration réelle |
| [Sécurité](../.claude/skills/securite/SKILL.md) | Contrôler la sécurité d'une évolution de SIGMA avant publication (secrets, dépôt public, origines, services externes, instructions cachées dans des documents). | 1 |
| [Permissions](../.claude/skills/permissions/SKILL.md) | Vérifier les droits des quatre profils de SIGMA et préparer toute évolution des droits. | 1 pour vérifier, 3 pour préparer ; 4 pour modifier |
| [Tests de non-régression](../.claude/skills/tests-de-non-regression/SKILL.md) | Lancer, lire et compléter les tests automatiques de SIGMA. | 1 pour lancer, 2 pour ajouter des tests dans une branche |
| [Déploiement](../.claude/skills/deploiement/SKILL.md) | Publier une évolution de SIGMA dans SIGMA TEST puis en production selon la procédure en dix étapes. | 3 pour préparer ; 4 pour publier |
| [Retour arrière](../.claude/skills/retour-arriere/SKILL.md) | Revenir à la version précédente du code de SIGMA après une publication fautive. | 3 pour préparer ; 4 pour exécuter |
| [Intégrité de la base](../.claude/skills/integrite-de-la-base/SKILL.md) | Vérifier que la base de SIGMA est cohérente et préparer toute évolution de sa structure. | 1 dans SIGMA TEST ; 4 pour toute écriture en production |
| [Contrôle des coûts](../.claude/skills/controle-des-couts/SKILL.md) | Estimer et suivre la consommation et les coûts de SIGMA, et vérifier les limites de l'offre gratuite. | 1 |
| [Documentation](../.claude/skills/documentation/SKILL.md) | Tenir à jour la mémoire technique de SIGMA. | 2 dans une branche de travail |
| [Gestion des incidents](../.claude/skills/gestion-des-incidents/SKILL.md) | Traiter un incident sur SIGMA du constat à l'inscription au registre. | 1 à 3 ; 4 pour toute action sur la production |
