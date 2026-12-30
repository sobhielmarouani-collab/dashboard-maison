# L2 — remise locale et conformité

Décision 119. Branche `securisation-l2` issue de `abf3b873bd00d9bd8e521aaa651e2d1cebb718e9`. Référence du [plan de sécurisation](https://github.com/sobhielmarouani-collab/dashboard-maison/blob/recette-sigma-test/docs/plan-securisation-sigma-test.md) et de [l’annexe des critères R5.3 à R5.7](https://github.com/sobhielmarouani-collab/dashboard-maison/blob/recette-sigma-test/docs/recette/correspondance-r1-r6.md).

## Code et fichiers modifiés

Le ZIP de remise contient le code complet. La liste Git des fichiers modifiés depuis la base figure dans le rapport de remise.

## Protections et inventaire versionné

Le point d’entrée L2 refuse tout couple méthode/route inconnu et les opérations bloquées avant de transmettre une requête au routeur commun. La liste des couples couvre les routes ordinaires et les routes de recette. Une seconde liste, fermée, borne les opérations accessibles sur le Coffre. Les routes et la configuration en production ne chargent pas cette politique.

| Écritures existantes dans le code commun | Traitement L2 |
|---|---|
| Comptes, préférences, partage et photos | Éditions, imports et suppressions interdits. Les lectures continuent selon les droits. |
| Tâches, avis, idées, alertes et suivi administratif | Actions, imports et écritures dérivées interdits. La lecture des alertes utilise les alertes stockées et ne recalcule rien. Les notifications ne sont pas marquées lues. Exception du 30 décembre 2026, dans la seule base `recette-lot-b` : Suivi admet la liste de départ et la modification des fiches du chantier `[ESSAI] Résidence Alpha`. Autres chantiers, ajout ou suppression d'une pièce, retenues de garantie et modèle restent refusés. |
| Analytique, PDF, règles, historiques et journal | Toute action d’écriture et tout import PDF sont refusés. Les lectures soumises aux droits restent disponibles. |
| Sources d’actualités et réglages de consommation | POST interdits. Actualités simulées héritées de L1. Les réglages affichent le programme arrêté. |
| Agenda et Gmail | Les mutations, confirmations, suppressions et liaisons sont bloquées. Gmail est bloqué aussi en lecture, car son chemin peut supprimer un jeton. L’agenda reste non configuré par le verrou d’essai existant. |
| Assistant, voix et briefings | Assistant et voix refusés avant décodage. `etat`, `historique` et `ville` ne sont pas lus, enregistrés ou envoyés. GET briefing ne lit qu’un briefing existant. Le programme ignore les déclenchements même si un ancien réglage est actif. |
| Jeux, photos, sauvegarde et restauration | Jeux et imports interdits. Aucun chemin d’import approuvé n’est ouvert en L2. Un nom de route de restauration absent du routeur est refusé. L’état et l’export consultables passent par les droits existants. |
| Accès et traces techniques | Connexion Google et révocation explicite de la session restent les seuls gestes autorisés qui écrivent. La purge des sessions expirées se fait à la connexion, sans purge lors d’une lecture. Le journal CSP de L1b est séparé du Coffre et plafonné par isolat. |

### Écritures SQL repérées

- Initialisation du schéma par le constructeur SQLite. Cette phase précède les mesures d’exploitation du banc.
- Sessions techniques : `creerSession`, `lireSession` (l’ancien accès supprime une session expirée, la classe de recette L2 la refuse sans suppression), `supprimerSession`.
- Comptes, préférences et partage : `ecrireCompte`, `ecrirePreference`, `ecrirePartage`.
- Analytique : `anEcrireFiche`, `anEcrireFacture`, `anEtat`, `anSuivi`, `anSupprimerFacture`, `anEcrireFichier`, `anEcrireRegle`, `anSupprimerRegle`, `anNoter`.
- Alertes, suivi et idées : `alerteEcrire`, `alerteNoter`, `suiviEcrire`, `suiviRetenue`, `suiviSupprimer`, `suiviNoter`, `creerIdee`, `etatIdee`, `supprimerIdee`.
- Briefing, consommation et réglages : `ecrireBriefing`, `marquerBriefingLu`, `noterConso`, `ecrireReglage`, `compterDemande`.
- Photos, tâches et notifications : `ecrirePhoto`, `supprimerPhoto`, `purgerPhotos`, `creerTache`, `modifierTache`, `cocherTache`, `accepterTache`, `noterTache`, `supprimerTache`, `creerAvis`, `marquerAvisLus`, `noter`.
- Liaisons et propositions Google : `enregistrerAgenda`, `creerProposition`, `prendreProposition`, `supprimerAgenda`.
- Import de données historiques : `essaiJeuAncien`.

## Essais

Depuis `serveur`, exécuter `npm ci`, puis `npm run test:l1`. Le lanceur construit les Workers à blanc, rejoue G1 à G18 et les vérifications L1b adaptées, le banc L2 et les suites serveur. Miniflare reçoit des données fictives. Le banc L2 compare `total_changes()` sur le vrai Coffre local initialisé pendant les refus, les lectures et 72 passages planifiés. Les imports et charges marquées « [ESSAI] » contenant des champs piégés sont tous refusés sans décodage.

## Risques résiduels et limites

Les contrôles de contenu de L2 reposent sur le refus intégral des mutations. Avant d’ouvrir un geste de recette ou un import, il faudra définir les champs autorisés, les règles de contenu et l’empreinte du jeu approuvé. Les appels à l’assistant restent fermés jusqu’à L4. La connexion Google réelle, le navigateur, les mesures en ligne et les autorisations du plan restent à vérifier à leurs jalons. Les traces CSP sont locales à l’isolat. Aucun test local ne justifie à lui seul un envoi sur SIGMA TEST.

## Réunion avec L3

L2 modifie le point d’entrée et insère son banc dans le lanceur partagé. L3 traite la liste de secrets exigés et ajoute son propre banc. Vérifier les changements du lanceur à la réunion, puis rejouer les deux suites sur le Worker construit. Sur L3 seul, l’appel sans clé à l’assistant hérite de la réponse du code commun. En réunion, L2 doit le bloquer avant lecture du corps avec un 403 et sans sortie.

## Retour arrière

Conserver le ZIP et le commit de référence L1b. Le retour local se fait en revenant à la référence `abf3b87` dans une autre copie de travail. Aucune migration n’est introduite par L2. Aucune opération sur une instance en ligne n’est couverte par ce retour local.

## Conformité

Le périmètre couvre les couples méthode/route, les mutations et imports fermés, l’état de navigateur ignoré et l’arrêt à chaque passage du programme. La remise attend le contrôle indépendant. Aucun push, fusion, déploiement, accès à un environnement en ligne ni intervention sur les clés.
