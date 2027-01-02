# Procédure de restauration

Restaurer = remettre les **données** dans un état antérieur. Tout ce qui a été saisi depuis est perdu. **Niveau 4. Aucune restauration sur la production sans procédure complète présentée et accord écrit du propriétaire.**

## État réel

Aucune restauration n'a jamais été faite ni testée. Les essais se font **uniquement dans SIGMA TEST**, qui n'existe pas encore.

- **Aucun mécanisme de restauration n'existe dans le code.** D'après la documentation Cloudflare, le retour dans le temps d'une base de ce type se commande depuis le code du serveur, pas depuis un bouton du tableau de bord : il faudra donc développer une commande réservée à la Direction avant de pouvoir restaurer quoi que ce soit. À confirmer lors du premier essai.
- **La restauration est globale.** La base est unique : on ne restaure pas une table seule. Les vingt tables reviennent en arrière ensemble, connexions comprises.
- Il n'existe ni mode « maintenance » ni blocage des saisies : « geler » repose sur un message aux utilisateurs.

## Avant de restaurer, se demander

1. Le défaut est-il dans le code ? Alors c'est un retour arrière, pas une restauration.
2. Peut-on corriger seulement les lignes abîmées ? C'est toujours préférable à tout remettre en arrière. Les tables `journal` et `avis` gardent la trace de certaines actions et peuvent aider à ressaisir.
3. Que perd-on entre le point de restauration et maintenant ? L'écrire et le montrer au propriétaire.

## Déroulé prévu (à valider par un essai dans SIGMA TEST)

1. Geler : arrêt du traitement programmé ; prévenir les utilisateurs de ne plus saisir.
2. Photographier l'état présent (repère de retour au présent) avant toute manœuvre.
3. Choisir le point de restauration : juste avant l'incident.
4. Présenter au propriétaire : cause, point choisi, pertes, durée, moyen d'annuler. Attendre son accord.
5. Restaurer.
6. Contrôler : requêtes de `controles-integrite.md` avant et après, dernières factures, comptes et droits, briefings, connexion de chaque profil.
7. Rouvrir, surveiller, inscrire l'incident au registre.

## Premier essai à mener dans SIGMA TEST

Remplir la base d'essai → noter les comptages → abîmer volontairement une table → restaurer → comparer les comptages → mesurer la durée → écrire le résultat ici. Tant que cet essai n'est pas fait, cette procédure est un projet, pas un acquis.
