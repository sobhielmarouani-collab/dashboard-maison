# Procédures de maintenance

Chaque contrôle indique son niveau d'autonomie. Les résultats se rangent en trois états, jamais mélangés : **opérationnel**, **non configuré**, **contrôle non exécuté**.

## À chaque version poussée (automatique, niveau 1)

GitHub lance `.github/workflows/controles.yml` : aucun secret dans le dépôt, scripts de l'interface valides, tests de non-régression du serveur, construction du serveur sans publication.

## Chaque semaine (niveau 1)

| Contrôle | Comment | Aujourd'hui |
|---|---|---|
| Briefings : réussites, oublis, doublons, reprises | Rubrique « Consommation et coûts SIGMA » | Opérationnel (lecture par le propriétaire) |
| Coûts de l'IA et de la voix, seuil d'alerte | Même rubrique | Opérationnel |
| Taille de la base | Même rubrique | Opérationnel |
| Limites Cloudflare | Tableau de bord Cloudflare, par le propriétaire | Contrôle non exécuté automatiquement |
| Dernière sauvegarde | — | Non configuré |

## Chaque mois (niveaux 1 à 3)

- Versions des bibliothèques : `npm outdated` dans `serveur/` ; mise à jour préparée dans une branche si utile (niveau 3).
- Failles connues : `npm audit` dans `serveur/` (niveau 1).
- Comptes et droits : relecture par la Direction de la liste des comptes ; retirer ceux qui ne servent plus (décision de la Direction).
- Relecture de `docs/etat-du-projet.md` et du registre des incidents.

## Chaque trimestre

- Essai de restauration dans SIGMA TEST (quand la sauvegarde existera).
- Renouvellement des secrets jugés sensibles, par le propriétaire.
- Revue des autorisations Google.

## En cas d'anomalie

Suivre le Skill « Gestion des incidents » : constater, contenir, prévenir le propriétaire, corriger selon la procédure, inscrire au registre.
