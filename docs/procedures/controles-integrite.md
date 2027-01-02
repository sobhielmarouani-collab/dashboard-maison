# Contrôles d'intégrité de la base

Requêtes à lancer **dans SIGMA TEST uniquement**. Leur syntaxe a été essayée le 2 décembre 2026 sur une base vide en mémoire construite avec la structure de `serveur/src/coffre.js` ; elles n'ont jamais tourné sur une vraie base. Aucun outil du dépôt ne permet aujourd'hui de les lancer : état « non configuré ».

```sql
-- 1. Nombre de lignes par table (à comparer avant et après une évolution ou une restauration)
SELECT 'sessions' AS table_, COUNT(*) AS lignes FROM sessions
UNION ALL SELECT 'demandes', COUNT(*) FROM demandes
UNION ALL SELECT 'agenda_google', COUNT(*) FROM agenda_google
UNION ALL SELECT 'reglages', COUNT(*) FROM reglages
UNION ALL SELECT 'propositions', COUNT(*) FROM propositions
UNION ALL SELECT 'comptes', COUNT(*) FROM comptes
UNION ALL SELECT 'preferences', COUNT(*) FROM preferences
UNION ALL SELECT 'an_fiches', COUNT(*) FROM an_fiches
UNION ALL SELECT 'an_factures', COUNT(*) FROM an_factures
UNION ALL SELECT 'an_fichiers', COUNT(*) FROM an_fichiers
UNION ALL SELECT 'an_regles', COUNT(*) FROM an_regles
UNION ALL SELECT 'an_historique', COUNT(*) FROM an_historique
UNION ALL SELECT 'briefings', COUNT(*) FROM briefings
UNION ALL SELECT 'conso', COUNT(*) FROM conso
UNION ALL SELECT 'idees', COUNT(*) FROM idees
UNION ALL SELECT 'photos', COUNT(*) FROM photos
UNION ALL SELECT 'partage', COUNT(*) FROM partage
UNION ALL SELECT 'taches', COUNT(*) FROM taches
UNION ALL SELECT 'avis', COUNT(*) FROM avis
UNION ALL SELECT 'journal', COUNT(*) FROM journal;

-- 2. Factures sans fichier (aucun morceau de PDF pour leur empreinte)
SELECT f.id, f.hash FROM an_factures f
WHERE NOT EXISTS (SELECT 1 FROM an_fichiers m WHERE m.hash = f.hash);

-- 3. Fichiers sans facture (morceaux orphelins)
SELECT m.hash, COUNT(*) AS morceaux FROM an_fichiers m
WHERE NOT EXISTS (SELECT 1 FROM an_factures f WHERE f.hash = m.hash)
GROUP BY m.hash;

-- 4. Morceaux de PDF manquants : la suite n doit aller de 0 au dernier sans trou
SELECT hash, COUNT(*) AS presents, MIN(n) AS premier, MAX(n) AS dernier
FROM an_fichiers GROUP BY hash
HAVING MIN(n) <> 0 OR COUNT(*) <> MAX(n) + 1;

-- 5. Même empreinte sur plusieurs factures (supprimer l'une effacerait le PDF de l'autre)
SELECT hash, COUNT(*) AS factures FROM an_factures GROUP BY hash HAVING COUNT(*) > 1;

-- 6. Comptes au profil vide ou inconnu
SELECT email, profil, actif FROM comptes
WHERE TRIM(profil) = '' OR profil NOT IN ('direction','conducteur','secretaire','chef');

-- 7. Tâches dont le destinataire est vide ou n'a pas de compte
SELECT t.id, t.pour FROM taches t
WHERE TRIM(t.pour) = '' OR NOT EXISTS (SELECT 1 FROM comptes c WHERE c.email = t.pour);
```

Réserves :

- Requête 7 : les propriétaires ne sont pas dans la table `comptes` ; leurs tâches sortent à tort et sont à écarter à la main, sans écrire leur adresse dans le dépôt.
- `taches.fait` et `taches.pris` contiennent une date (0 = non), pas 0 ou 1.
- Taille de la base : elle est déjà affichée dans la rubrique « Consommation et coûts SIGMA ».
- Aucune clé de liaison n'existe entre les tables : les liens ne tiennent que par le code, d'où l'utilité des requêtes 2 à 5.
