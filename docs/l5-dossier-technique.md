# L5 — Séance de recette avec IA réelle

Base locale : arbre L4 v2 `b271b06979c683c23e0b56a7b562402a0f3ad9e6`, branche `securisation-l5`. Référence : sections R2, R3 et C3 du plan de sécurisation. Les travaux et essais de ce lot sont locaux.

## Ordre d’intégration

1. Stocker dans le Coffre d’essai la séance, les manifestes, les morceaux de 512 Ko et les autorisations. Lier chaque séance et chaque autorisation au compte Direction propriétaire et à la session. Le dépôt dépend de l’empreinte métier du jeu synthétique approuvé (R5).
2. Réserver l’affichage du corps à la relecture du propriétaire. Masquer les clés des demandes en attente dans l’export et dans l’état d’essai. À la confirmation, lier l’autorisation à l’empreinte complète et au nombre d’appels.
3. Réserver en transaction, puis recomposer le corps côté garde. Revérifier identité, séance, échéance et empreintes avant la transition à « envoyée ». Supprimer le corps dans cette transition, puis ne remettre le corps au transport qu’une fois.
4. Purger les demandes expirées au passage d’une requête ou du programme et à la clôture. Refuser toute restauration pendant la séance et toute autorisation d’une séance antérieure.
5. Intégrer le verrou de configuration R2 et vérifier le Worker construit avec un transport fictif. Couvrir le mode simulé, le refus hors séance, les confirmations réutilisées, le changement de séance, le quota, les empreintes incohérentes et l’échec du transport après la transition à « envoyée ».

## Premier élément testé

L’automate de réservation fixe les transitions et leurs effets sur le compteur. Le Coffre devra appliquer chaque résultat dans une transaction qui compare l’état persistant attendu. Une réservation « envoyée » est définitive, y compris si le transport renvoie une erreur. La présence d’une clé reste bloquante dans le Worker à ce stade.
