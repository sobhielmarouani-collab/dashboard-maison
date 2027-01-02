# Procédures de maintenance

Chaque contrôle indique son niveau d'autonomie. Les résultats se rangent en trois états, jamais mélangés : **opérationnel**, **non configuré**, **contrôle non exécuté**.

## À chaque version poussée (automatique, niveau 1)

GitHub lance `.github/workflows/controles.yml` : aucun secret dans le dépôt, scripts de l'interface valides, tests de non-régression du serveur, construction du serveur sans publication.

## Chaque semaine (niveau 1)

| Contrôle | Comment | Aujourd'hui |
|---|---|---|
| Briefings (jusqu'à la version qui applique la décision 138) : réussites, oublis, doublons, reprises | Rubrique « Consommation et coûts SIGMA » | Consultable par la Direction ; aucun contrôle automatique |
| Coûts de l'IA et de la voix, seuil d'alerte (en dollars) | Même rubrique | Consultable par la Direction ; alerte automatique au seuil |
| Taille de la base | Même rubrique | Consultable par la Direction ; alerte à 70 % de la limite |
| Limites Cloudflare | Tableau de bord Cloudflare, par le propriétaire | Contrôle non exécuté automatiquement |
| Dernière sauvegarde | — | Non configuré |

## Chaque mois (niveaux 1 à 3)

- Versions des bibliothèques : `npm outdated` dans `serveur/` ; mise à jour préparée dans une branche si utile (niveau 3). Le code de sortie 1 signifie seulement « des mises à jour existent ».
- Failles connues : `npm audit` puis `npm audit --omit=dev` dans `serveur/` (niveau 1). Le second dit ce qui touche le serveur publié ; le reste ne concerne que l'outil de construction. Ne jamais lancer `npm audit fix --force`.
- Comptes et droits : relecture par la Direction de la liste des comptes ; retirer ceux qui ne servent plus (décision de la Direction).
- Relecture de `docs/etat-du-projet.md` et du registre des incidents.

## Chaque trimestre

- Essai de restauration dans SIGMA TEST (quand la sauvegarde existera).
- Renouvellement des secrets jugés sensibles, par le propriétaire.
- Revue des autorisations Google.

## Qui fait quoi, et où c'est noté

Les contrôles hebdomadaires sont lus par la Direction dans l'application. Les contrôles mensuels et trimestriels sont lancés par une session de développement à la demande du propriétaire (responsabilité MAINTENANCE). Chaque passage ajoute une ligne ci-dessous.

| Date | Contrôle | Résultat |
|---|---|---|
| 2026-12-02 | `npm outdated` | Mises à jour mineures disponibles : `@anthropic-ai/sdk` 1.16.0, `jose` 6.2.19, `wrangler` 4.170.0. Aucune appliquée |
| 2026-12-02 | `npm audit` | 3 alertes « high », toutes sur `ws`, amené par l'outil de construction. `npm audit --omit=dev` : 0 alerte, le serveur publié n'est pas concerné. À revoir à la prochaine mise à jour de `wrangler` |
| 2026-12-02 | Comptes et droits, limites Cloudflare, dernière sauvegarde | Contrôle non exécuté (Direction) ; sauvegarde : non configuré |

## En cas d'anomalie

Suivre le Skill « Gestion des incidents » : constater, contenir, prévenir le propriétaire, corriger selon la procédure, inscrire au registre.
