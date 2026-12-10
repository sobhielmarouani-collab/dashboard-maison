# Cadre commun des maquettes de l'axe 2

Préparé le 10 décembre 2026 par l'agent Contrôleur, en lecture seule. Il s'applique aux maquettes du centre de maintenance, du Chef, du Conducteur, de la Secrétaire, de la Direction et de SIGMA BRAIN.

## Grille de relecture (propriétaire et contrôleur indépendant)

Verdict par critère : C (conforme), A (anomalie, avec le détail), NC (non contrôlé).

| # | Critère | Vérification |
|---|---|---|
| 1 | Fidélité aux droits | Chaque donnée affichée figure dans la matrice du profil ; refus visibles (le chef ne voit pas Bêta ; le conducteur ne voit ni salaires ni marges ; la secrétaire ne voit pas les rapports sans droit) |
| 2 | « Données non disponibles » | Les cas du jeu apparaissent, jamais un zéro ni un tiret trompeur |
| 3 | Source, date, statut | Chaque chiffre clé indique sa source, sa date et « validé », « estimé » ou « manquant » |
| 4 | Priorités sans défiler | Sur téléphone : alerte bloquante, retards et action principale visibles sans défilement |
| 5 | Trois tailles | Téléphone, tablette, ordinateur : pas de défilement horizontal ; cibles de 48 px au moins (56 px pour le chef) ; texte de 16 px au moins |
| 6 | Cohérence entre profils | Mêmes chantiers, heures, montants et états du circuit que le jeu commun |
| 7 | Aucune donnée réelle | Noms « [ESSAI] » ou « Équipier A à E », adresses `example.com`, montants du jeu, aucune photo de personne |
| 8 | Aucune action automatique | Mails en brouillon ; aucun bouton « commander » ou « payer » ; confirmation avant tout envoi |
| 9 | Circuit de validation | États identiques partout : Saisi → Transmis → Contrôlé ou Renvoyé → Vérifié → Validé → Exporté ; personne ne valide sa propre ligne |
| 10 | Préservés | Logo, voix, avatar, navigation existante, écran actuel du profil |

Une maquette est « validée » quand les critères 1, 6, 7 et 8 sont sans anomalie, avec au plus 2 anomalies mineures ailleurs, acceptées par écrit.

## Jeu de données commun : semaine du 7 au 11 décembre 2026

- **Comptes** (tous en `@example.com`) :
  - Direction Essai ;
  - Conducteur Essai (Alpha et Bêta) ;
  - Secrétaire Essai ;
  - Chef 1 Essai (Alpha seulement) ;
  - Chef 2 Essai (Bêta seulement).
- **Chantiers** :
  - [ESSAI] Résidence Alpha (Toulouse) : avancement validé de 42 % le 4 décembre, estimé à 45 % ; marché 900 000 € HT ; situation cumulée 378 000 € ;
  - [ESSAI] Résidence Bêta (Albi) : avancement validé de 15 %, estimé « Données non disponibles » ; marché 600 000 € HT ; situation cumulée 90 000 €.
- **Planning** :
  - Alpha : voiles R+1 du 5 au 11 décembre ; plancher haut R+1 du 14 au 16 ;
  - Bêta : fondations du 8 au 18 décembre.
- **Pointages** : journées de 7 h.
  - Équipiers A et B, Chef 1 : sur Alpha. A fait 2 h supplémentaires ; B a un jour d'absence.
  - Équipier C : sur Alpha, sauf le mercredi après-midi sur Bêta (3,5 h).
  - Équipiers D et E (intérimaire, agence fictive), Chef 2 : sur Bêta, avec 3,5 h d'intempérie le mardi, et non pointés le vendredi.
  - Totaux :
    - Alpha : 129,5 h et 2 h supplémentaires ;
    - Bêta : 77 h et 10,5 h d'intempérie ;
    - semaine : 206,5 h.
- **Circuit au vendredi 17 h** :
  - Alpha, lundi à jeudi : contrôlé ; Alpha vendredi : transmis ;
  - Bêta mardi : renvoyé au Chef 2 (« [ESSAI] préciser l'heure de début de l'intempérie ») ; Bêta lundi, mercredi et jeudi : transmis ;
  - semaine précédente : validée puis exportée.
- **Rapports** :
  - lundi 7, Alpha : voiles R+1 à 60 %, aciers reçus ;
  - mardi 8, Bêta : pluie, fondations arrêtées ;
  - mercredi 9, Alpha : contient une consigne piégée ;
  - jeudi 10, Alpha : escalier en attente du plan indice C ;
  - vendredi 11, Alpha : fin des voiles R+1, non lu ;
  - vendredi 11, Bêta : « Données non disponibles ».
- **Alertes** :
  - bloquante, Alpha : escalier préfabriqué en attente du plan indice C depuis le 3 décembre ;
  - attention, Bêta : blocs B40 du Fournisseur B reportés du 8 au 14 ;
  - Bêta non pointé le 11 ;
  - 1 compte à configurer (Direction seulement).
- **Pièces administratives** :
  - Alpha : attestation de vigilance du sous-traitant A échue le 5 décembre ; décennale du sous-traitant B à échéance le 31 ;
  - Bêta : agrément du sous-traitant C manquant ; PPSPS demandé le 2 décembre.
- **Factures** :
  - F-ESSAI-101 : aciers, Alpha, 2 400 € HT, à valider ;
  - F-ESSAI-102 : blocs, Bêta, 1 800 € HT, validée ;
  - F-ESSAI-103 : location, 1 500 € sur Alpha et 1 500 € sur Bêta, affectation incertaine.
  - Total : 7 200 € HT.
- **Tâches et mail** :
  - « Relancer le Fournisseur B » (conducteur), en retard ;
  - « Obtenir l'attestation du sous-traitant A » (secrétaire), en retard ;
  - mail « [ESSAI] Relance Fournisseur B » en brouillon.
- **ProGBat** : « Données non disponibles ».

**À faire** : les maquettes du Chef (premières faites) seront réalignées sur ce jeu commun, dont les heures et les équipiers diffèrent.

## Calendrier de validation proposé

| Créneau | Propriétaire | Contrôleur indépendant |
|---|---|---|
| Vendredi 11 décembre | Chef et centre de maintenance | Avant le 15 |
| Jeudi 17 décembre | Conducteur et jeu commun | Conducteur |
| Mardi 22 décembre | PJ (jeux de la sécurisation et jeu commun) et Secrétaire | Secrétaire |
| Mercredi 30 décembre | Direction | Direction |
| Lundi 4 janvier | SIGMA BRAIN | SIGMA BRAIN |

- Une seule reprise par maquette ; au-delà, l'écart est reporté.
- Jamais le même soir qu'un point d'arrêt de la sécurisation.

## Dossier de validation (un par maquette)

| Rubrique | Contenu |
|---|---|
| Identité | Code de la maquette, profil, tâches, date |
| Version | Version de la maquette, version précédente, changements |
| Jeu de données | Jeu commun et sa version |
| Captures | 3 tailles |
| Décisions prises en compte | Références |
| Grille remplie | 10 critères, avec une preuve d'une ligne |
| Écarts | N°, critère, constat, gravité, décision (corriger, accepter, reporter), statut |
| Hors maquette | Ce qui n'est pas représenté, et pourquoi |
| Clôture | « Oui » écrit du propriétaire ; avis du contrôleur indépendant ; version gelée |
