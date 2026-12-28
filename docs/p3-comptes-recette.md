# P3 — Inscription des trois comptes de recette

La route `POST /essai/p3/comptes` est réservée au Worker SIGMA TEST construit pour `recette-validation` ou `recette-lot-b`. Elle exige une session Direction propriétaire active et l’origine exacte de SIGMA TEST. La requête ne transmet aucune adresse et ne prend ni paramètres ni corps. La connexion de chaque compte continue de passer par la vérification Google existante.

Deux valeurs privées et facultatives activent la route. Garder les adresses et l’empreinte hors du dépôt public. Laisser les deux valeurs absentes pendant la recette P2.

- `P3_COMPTES` contient un objet JSON avec exactement `conducteur`, `secretaire` et `chef`. Chaque valeur est l’adresse vérifiée et approuvée d’un compte Google de test distinct, en minuscules. Aucun compte propriétaire ne peut figurer dans cette liste.
- `P3_COMPTES_SHA256` est le SHA-256 hexadécimal en minuscules de la représentation UTF-8 compacte `JSON.stringify([["conducteur", liste.conducteur], ["secretaire", liste.secretaire], ["chef", liste.chef]])`. L’ordre des propriétés de l’objet fourni n’a pas d’effet. L’empreinte verrouille la correspondance entre les adresses et les rôles.

La première requête réussie crée ensemble les trois comptes actifs et renvoie HTTP 201. Une répétition avec les trois mêmes comptes actifs et les mêmes réglages renvoie HTTP 200 sans écriture. Un compte déjà présent avec un état différent, une liste partiellement présente ou une empreinte divergente entraîne HTTP 409. Les droits standards des rôles s’appliquent, sans chantier attribué au Conducteur ni au Chef. Le journal d’inscription enregistre le statut et le nombre d’ajouts, sans adresse ni jeton. L’inscription ne modifie que la table `comptes`.

Dans `recette-lot-b`, la même requête crée aussi deux chantiers fictifs marqués `[ESSAI]` et confie le premier seulement au Conducteur et au Chef. Des chantiers déjà présents et différents entraînent HTTP 409, sans écriture. La Secrétaire y reçoit en plus les droits « compte prorata » et « montants des factures ». Si elle était inscrite avant l’ajout de ces droits et que sa fiche est restée intacte, la requête suivante la complète, le note dans le journal et renvoie HTTP 200. La Direction propriétaire lance cette préparation depuis la section 5 de `/sauvegarde.html`, visible dans cette seule base.

Le banc `tests/banc/p3-comptes.mjs` utilise des identités `example.invalid` et des sessions fictives dans Miniflare. Avec ce paquet, `npm run test:l1` construit le Worker à blanc et lance ce banc et les vérifications existantes. La validation des trois connexions Google réelles appartient à la recette après contrôle indépendant et autorisation distincte de P3.
