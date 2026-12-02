# Procédure de sauvegarde

## État réel au 2 décembre 2026

| Élément | Sauvegardé ? | Comment |
|---|---|---|
| Code et documentation | Oui | GitHub, historique complet, branches `sauvegarde-avant-*` |
| Configuration publique | Oui | `serveur/wrangler.jsonc` dans le dépôt |
| Secrets | **Non, et volontairement** | Ils ne sont que dans Cloudflare ; le propriétaire en garde une copie dans son coffre de mots de passe |
| Base de données (toutes les données de SIGMA, PDF des factures compris) | **Pas de sauvegarde indépendante** | Seul filet : le retour dans le temps de Cloudflare, annoncé à 30 jours par la documentation, **jamais testé** |
| Fichiers dans Google Drive | Hors SIGMA | Gérés par Google |

Conclusion : une erreur plus ancienne que la fenêtre de Cloudflare, ou la perte du compte Cloudflare, ferait perdre les données. Le système de sauvegarde indépendant est une priorité technique.

## Avant chaque publication (en vigueur)

1. Créer la branche `sauvegarde-avant-<sujet>` sur la version en ligne, la pousser et vérifier qu'elle est sur GitHub (commandes dans `publication.md` et dans le Skill `sauvegarde`). C'est un **point de retour du code** : il ne sauvegarde aucune donnée.
2. Noter dans la Pull Request la version en ligne et l'heure exacte de la publication (elle sert de repère pour un retour dans le temps).
3. Si la publication modifie la structure des données : ajouter seulement, ne rien supprimer.

## Sauvegarde indépendante (à construire — rien n'est en place)

Proposition à valider avant tout développement :

- Export chiffré de la base, déclenché par la Direction puis programmé, vers un stockage distinct de la base.
- Trois générations : quotidienne (7 jours), hebdomadaire (5 semaines), mensuelle (12 mois).
- Empreinte de contrôle de chaque sauvegarde, journal des sauvegardes, alerte si la dernière a plus de 48 heures.
- Essai de restauration dans SIGMA TEST avant toute confiance.

Contraintes connues : l'offre gratuite limite le calcul par requête, l'export devra donc se faire par morceaux ; le choix du stockage (R2 ou autre) dépend de décisions non encore prises. **Aucune activation de service ni dépense sans accord.**

## Ce que le code efface déjà de lui-même

À connaître, car aucune sauvegarde ne les rattrape : briefings de plus de 60 jours, avis de plus de 60 jours, journal d'administration au-delà de 2 000 lignes, compteur de questions au-delà d'une heure, sessions expirées. La suppression d'une facture dans la gestion analytique efface aussi son PDF d'origine et son historique (voir `docs/points-a-traiter.md`).

## Interdits

Copier des données de production dans le dépôt · envoyer une sauvegarde par mail · stocker une sauvegarde non chiffrée hors de Cloudflare.
