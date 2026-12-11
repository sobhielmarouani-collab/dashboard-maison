# Préparation du développement local du lot A · socle commun

Préparé le 11 décembre 2026 (décision 108). Le propriétaire ne veut pas que les réserves financières et documentaires bloquent les fonctions qui n'en dépendent pas. **Ceci est une préparation documentaire.** Le démarrage du développement local exige une autorisation distincte. Aucun code n'est écrit à ce stade, et aucune branche n'est créée.

## 1. Périmètre du lot A

| Fonction | Contenu | Hors périmètre |
|---|---|---|
| Tâches | modèle commun : donner, prendre, faire ; statuts à prendre, pris, fait ; lien facultatif vers un chantier ; échéance | rien de financier |
| Notifications internes | prolongement de la table `avis` : type, lien, lu le ; affichées dans SIGMA seulement | aucun mail, SMS ni notification externe |
| Agenda commun | vues Jour, Semaine, Mois ; création et modification rapides ; filtres (collaborateur, chantier, type) ; rappels internes ; conflits détectés sans déplacement automatique ; droits par poste (décision 90) | **aucune synchronisation Google Agenda** (décision 105) ; les routes actuelles `/agenda/*` (Google) ne changent pas |
| Centre de validation | liste, par personne, de ce qui attend sa décision ; au lot A, seulement les demandes **non financières** (tâches à accepter, rendez-vous proposés) ; la table `validations` est créée avec son champ `type` | les validations analytique, comptable et de paiement (lot F) et terrain (lots B et C) arriveront plus tard |
| Journal | `journal_metier`, en ajout seul | |

Aucune donnée financière n'est créée, lue ou affichée dans le lot A. Les réserves V4-R1 à R4 ne le concernent donc pas.

## 2. Environnement isolé

| Règle | Mise en œuvre prévue |
|---|---|
| Code | branche dédiée `lot-a-socle`, créée depuis `sigma-test` **après autorisation** ; aucune fusion vers `sigma-test` ni vers `main` |
| Serveur | exécution locale (`wrangler dev --local`, Miniflare) avec une base SQLite locale et temporaire |
| Secrets | aucun : pas de clé d'IA, pas d'identifiant Google ; l'assistant et Google restent inactifs |
| Réseau | tout appel sortant (Anthropic, Google, météo) remplacé par un simulateur dans les tests ; un test vérifie qu'aucun appel réel n'est tenté |
| Données | jeu fictif créé par un script : 1 Direction, 2 Conducteurs, 3 Chefs, 1 Secrétaire, chantiers [ESSAI] Alpha, Bêta, Gamma, tâches et rendez-vous de démonstration |
| Production et SIGMA TEST | aucun déploiement, aucun accès ; aucune donnée réelle |

**À vérifier avant de pousser la branche sur GitHub**, en lecture seule, par le propriétaire dans Cloudflare : les constructions automatiques des branches autres que `main` doivent être désactivées sur le Worker de production, comme elles le sont sur `sigma-test`. Tant que ce n'est pas vérifié, la branche reste **locale**, non poussée.

## 3. Données du lot A

`taches` (complétée), `avis` (complétée), `agenda_evenements`, `agenda_participants`, `validations` (types prévus, seuls les types non financiers utilisés), `journal_metier`.

Les chantiers restent lus dans la liste partagée actuelle. Leur passage en table (migration) **n'est pas fait au lot A en local**. Il demandera, avant tout déploiement, la sauvegarde chiffrée et une restauration réussie (E5).

## 4. Tests prévus

1. Tous les tests de non-régression existants (`npm test`) passent.
2. Droits, par route et par profil :
   - le Chef ne crée aucun rendez-vous ;
   - la Secrétaire voit les disponibilités, et le détail seulement de ses rendez-vous ou des rendez-vous administratifs ;
   - le Conducteur ne voit que ses chantiers.
3. Les conflits d'horaires sont détectés pour un même participant, sans déplacement.
4. Le centre de validation n'affiche à chacun que ses propres demandes. Un auteur ne valide pas sa propre demande.
5. Chaque action est écrite dans le journal, sans montant ni donnée personnelle détaillée.
6. Aucun appel réseau externe pendant les tests.
7. Les contrôles d'interface et de secrets (`verifier-interface.mjs`, `verifier-secrets.mjs`) passent.

## 5. Livrables à la fin du développement local

- Code sur la branche locale.
- Rapport de tests.
- Captures d'écran avec les données fictives.
- Liste des fichiers modifiés.
- Estimation d'impact sur les limites de l'offre gratuite Cloudflare.

Ensuite viennent un contrôle indépendant puis la décision du propriétaire sur la suite : passage dans SIGMA TEST, qui exige les étapes de sécurisation et la sauvegarde (E5).

## 6. Estimation

Environ 4 à 6 jours ouvrés de développement local et de tests, à confirmer au démarrage.

## 7. Points à décider avant le démarrage

1. Autorisation de créer la branche locale `lot-a-socle` et de démarrer.
2. Vérification par le propriétaire du réglage des constructions de branches dans Cloudflare (§2).
3. Rappel : selon la décision 87, le développement venait après P1 et L8. Le développement **local et isolé** du lot A ne touche ni SIGMA TEST ni la production. Son **passage dans SIGMA TEST** reste soumis à P1 et L8.
