# L5 — Séance de recette avec transport fictif

La branche `securisation-l5-base-retenue` part du commit local `c8bc14f`, arbre L4 validé `f8aa644f103d556310646466cdbb8bc7e5002c34`, sur l’historique de `fc34c88`.

## Parcours local

La page `/seance-l5.html` permet à la Direction propriétaire d’ouvrir une séance, préparer et relire le résumé des tâches, confirmer son empreinte et lancer le transport fictif. La confirmation porte sur les douze premiers caractères de l’empreinte et sur un appel. Les routes exigent une session active du propriétaire, liée à la séance. Le Worker utilise uniquement la simulation locale pour cette recette.

Le banc fournit `L5_JEU_APPROUVE` et `L5_JUSQU` dans Miniflare. L’échéance de séance prend la plus proche entre la fenêtre configurée et la durée choisie. Le serveur fixe un plafond de dix demandes en attente et découpe le corps en morceaux de 512 Kio. Le Coffre conserve l’empreinte du jeton à usage unique et masque les lignes L5 dans l’état et l’export.

L’empreinte métier R5 couvre le schéma et les données des tables métier, ainsi que les réglages métier classés. Une table ou un réglage inconnu et un agenda Google rempli bloquent la vérification. La préparation, la réservation et la relecture recalculent l’empreinte. La construction du corps utilise les tâches de la base approuvée. Le banc vérifie l’exclusion des traceurs techniques et navigateur et le refus après une mutation métier. La campagne L5-R5 reste le chantier distinct pour les jeux approuvés et les traceurs exhaustifs de tous les chemins IA.

La garde remet le corps relu et consommé en transaction au simulateur. La purge au passage d’une requête, du programme ou à la fermeture supprime les morceaux, invalide l’autorisation et journalise l’empreinte et le motif. Après la transition à « envoyée », une erreur de transport ne restitue pas de quota.

## Rejeu

Depuis `serveur`, lancer `npm run test:l1` avec les dépendances du projet. Le lanceur construit le Worker à blanc et exécute les bancs dans Miniflare. La vérification L5 couvre sept scénarios de réservation et le parcours des routes avec la Direction, la confirmation, le masque, la mutation R5, la purge programmée et la clôture.
