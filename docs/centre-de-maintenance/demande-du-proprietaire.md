<!-- Demande du propriétaire, reçue le 7 décembre 2026 et reproduite telle quelle. Validation du principe et de l'orientation graphique ; ce n'est pas une autorisation de développement ni de publication. Rien n'est développé tant que les livrables de la phase 0 n'ont pas été présentés, soumis au contrôle indépendant et validés. -->

# SIGMA — CENTRE DE MAINTENANCE TECHNIQUE

## 1. Validation de la maquette

Je valide le principe général de la maquette présentée pour le Centre de maintenance SIGMA.

Je souhaite disposer d'un véritable centre de pilotage technique permettant de superviser, sécuriser, contrôler et maintenir SIGMA dans la durée, sans avoir à consulter systématiquement GitHub, Cloudflare et les différentes conversations de développement.

Ce centre devra :

- Être intégré à l'application SIGMA.
- S'ouvrir dans une fenêtre indépendante.
- Être exclusivement accessible au profil Direction, avec contrôle des droits côté serveur.
- Respecter l'identité graphique SIGNATURE.
- Être optimisé pour une résolution de 1920 × 1080.
- Permettre un affichage en plein écran et sur un deuxième moniteur.
- Utiliser des intitulés en français.

## 2. Modules du Centre de maintenance

Conserver les huit modules proposés et compléter leurs fonctionnalités.

### Maintenance
- État des serveurs.
- Disponibilité de SIGMA PRODUCTION et SIGMA TEST.
- Surveillance des traitements automatiques.
- Contrôle des briefings et des notifications.
- Détection des anomalies.
- Historique des incidents.
- Date et heure du dernier contrôle.

### Sauvegardes
- Sauvegardes automatiques et manuelles.
- Historique des sauvegardes.
- Taille et emplacement des sauvegardes.
- Contrôle d'intégrité.
- Vérification du chiffrement.
- Suivi des tests de restauration.
- Alerte en cas d'échec.
- Politique de conservation des sauvegardes.

Faire impérativement la distinction entre une sauvegarde créée, une sauvegarde vérifiée et une sauvegarde dont la restauration a réellement été testée.

### Sécurité
- Contrôle des comptes utilisateurs.
- Contrôle des profils et des permissions.
- Détection des comptes inactifs.
- Surveillance des tentatives de connexion anormales.
- Contrôle de la présence des secrets, sans jamais afficher leur valeur.
- Contrôle des protections GitHub.
- Surveillance des dépendances et des vulnérabilités.
- Contrôle de la séparation entre TEST et PRODUCTION.

Prendre en compte les protections GitHub que nous venons de mettre en place sur les branches `main`, `sigma-test` et `sauvegarde-*`.

### Qualité
- Résultats des tests automatiques.
- Tests de non-régression.
- Tests des permissions.
- Tests des migrations.
- Tests d'intégrité des données.
- Historique des résultats.
- Identification des anomalies bloquantes.
- Rapports des agents de contrôle.

Chaque résultat devra être associé à la version exacte du code testé.

### Publications et versions
- Version actuellement en production.
- Version actuellement en test.
- Versions en préparation.
- Pull Requests ouvertes.
- Historique des publications.
- Identification des commits GitHub.
- Comparaison entre TEST et PRODUCTION.
- Liste des modifications apportées.
- Préparation des procédures de retour arrière.
- Suivi des validations de la Direction.

Aucune publication en production ne devra être réalisée sans mon autorisation explicite.

### Performance
- Temps de réponse du serveur.
- Temps de génération des briefings.
- Temps de traitement des documents.
- Erreurs et interruptions.
- Utilisation des ressources Cloudflare.
- Capacité de stockage disponible.
- Surveillance des quotas.
- Historique des performances.

### Données
- Contrôle d'intégrité des bases.
- Nombre de tables et d'enregistrements.
- Contrôle des fichiers et documents.
- Détection des doublons.
- Détection des fichiers incomplets ou orphelins.
- Historique des migrations.
- Contrôle des empreintes d'intégrité.
- Surveillance de la capacité de stockage.

### Coûts
- Consommation des API IA.
- Consommation par profil et fonctionnalité, lorsque mesurable.
- Coûts Cloudflare.
- Coûts des services externes.
- Consommation journalière, hebdomadaire et mensuelle.
- Prévision mensuelle.
- Seuils d'alerte paramétrables.
- Distinction entre coûts réels et estimations.
- Distinction entre TEST et PRODUCTION.

## 3. Nouveau module — Suivi du développement

Ajouter une rubrique indépendante dans le menu de gauche intitulée « Développement ».

Cette rubrique devra permettre de consulter :

- La feuille de route complète de SIGMA.
- Les fonctionnalités déjà développées.
- Les fonctionnalités en cours de développement.
- Les fonctionnalités en cours de recette.
- Les fonctionnalités validées.
- Les fonctionnalités déployées en production.
- Les tâches bloquées.
- Les anomalies restant à corriger.
- Les prochaines étapes.
- Les dépendances entre les différentes tâches.
- Les décisions en attente de ma validation.

Prévoir des filtres par module, profil utilisateur, priorité et état d'avancement.

S'appuyer sur le document de suivi des tâches déjà existant dans GitHub afin d'éviter de créer plusieurs sources d'information contradictoires.

## 4. Nouveau module — Agents et contrôle indépendant

Je souhaite intégrer une rubrique permettant de superviser les agents techniques et les contrôles indépendants.

Pour chaque agent, afficher :

- Son nom.
- Sa spécialité.
- Sa mission.
- Son dernier contrôle.
- La version contrôlée.
- Son dernier rapport.
- Les anomalies détectées.
- Ses recommandations.
- Les actions proposées.
- Son état : disponible, en cours, terminé, en erreur ou non connecté.

Intégrer également les rapports de contrôle indépendant réalisés par ChatGPT et déposés dans GitHub :

- Branche : `recette-sigma-test`
- Fichier : `docs/recette/controle-independant.md`

Permettre de consulter les conclusions de Claude et de ChatGPT, d'identifier leurs éventuelles divergences et de suivre les réserves jusqu'à leur résolution.

Ne pas présenter une communication directe entre les deux IA comme opérationnelle si elle repose uniquement sur des échanges de rapports via GitHub.

## 5. Mémoire technique SIGMA

Développer la rubrique « Mémoire technique » présente dans la maquette.

Elle devra centraliser :

- L'architecture de SIGMA.
- La documentation technique.
- Les décisions validées.
- Les incidents rencontrés.
- Les solutions apportées.
- Les procédures de maintenance.
- Les procédures de sauvegarde.
- Les procédures de restauration.
- Les procédures de publication.
- Les procédures de retour arrière.
- Les agents et leurs compétences.
- Les rapports de recette.
- L'historique du développement.

Utiliser les documents existants dans GitHub comme sources de référence lorsque cela est possible.

L'objectif est de conserver une mémoire durable du projet, indépendante des conversations avec les IA.

## 6. Gestion des autorisations

Mettre en place trois niveaux d'intervention.

### Niveau 1 — Automatique

Actions préautorisées et non destructives :

- Surveillance.
- Diagnostic en lecture seule.
- Contrôles d'intégrité.
- Vérification de disponibilité.
- Collecte des indicateurs.
- Alertes.
- Sauvegardes programmées selon une procédure préalablement validée.

### Niveau 2 — Validation simple de la Direction

- Analyse approfondie par IA.
- Déploiement dans SIGMA TEST.
- Modification des paramètres techniques.
- Désactivation d'un compte.
- Lancement d'une intervention corrective.

### Niveau 3 — Double confirmation de la Direction

- Déploiement en production.
- Migration de la base de production.
- Restauration de données.
- Retour à une version précédente.
- Suppression de données.
- Modification des protections critiques.

Chaque intervention devra être journalisée avec sa date, son auteur, son environnement, sa justification et son résultat.

Les protections devront être appliquées côté serveur et pas uniquement dans l'interface.

## 7. Vue d'ensemble du Centre de maintenance

Conserver l'organisation générale de la maquette avec :

- SIGMA PRODUCTION.
- SIGMA TEST.
- Les huit indicateurs techniques.
- Les validations en attente.
- Les incidents.
- Le journal de maintenance.
- Les actions disponibles.

Ajouter :

- Les anomalies bloquantes avant publication.
- L'état d'avancement du développement.
- Les derniers rapports des agents.
- Le dernier avis du contrôleur indépendant.
- L'état des protections GitHub.
- La date de la dernière actualisation.

Utiliser un code couleur cohérent :

- Vert : fonctionnement normal vérifié.
- Orange : vigilance ou validation nécessaire.
- Rouge : anomalie critique ou blocage.
- Bleu : traitement en cours.
- Gris : information indisponible ou fonctionnalité non connectée.

Ne jamais afficher un indicateur vert si le contrôle correspondant n'a pas réellement été effectué.

## 8. Séparation TEST et PRODUCTION

La séparation des deux environnements est impérative.

Chaque information et chaque action devront identifier clairement l'environnement concerné.

Aucune action destinée à SIGMA TEST ne devra pouvoir être exécutée accidentellement sur SIGMA PRODUCTION.

Le Centre de maintenance ne devra jamais exposer :

- Les clés API.
- Les secrets Cloudflare.
- Les jetons de connexion.
- Les mots de passe.
- Les données sensibles dans les rapports publics GitHub.

Les chiffres fictifs de la maquette devront être remplacés par des informations réelles uniquement lorsque les connexions correspondantes seront opérationnelles.

## 9. Automatisation et consommation IA

Privilégier les contrôles programmés classiques, sans IA, pour les opérations répétitives.

L'intelligence artificielle devra principalement intervenir pour :

- Analyser les anomalies complexes.
- Expliquer les incidents.
- Proposer des corrections.
- Analyser les rapports de tests.
- Préparer les décisions techniques.
- Comparer les conclusions des différents agents.

Ne pas déclencher systématiquement une consommation IA pour chaque contrôle automatique.

Prévoir des limites de consommation et un dispositif d'arrêt des traitements IA.

## 10. Phasage du développement

### Phase 0 — Étude et architecture

- Inventaire de l'existant.
- Identification des fonctionnalités déjà opérationnelles.
- Identification des fonctionnalités à développer.
- Étude des connexions GitHub et Cloudflare.
- Analyse des permissions nécessaires.
- Analyse des risques.
- Estimation des coûts.
- Mise à jour des maquettes.

### Phase 1 — Centre de maintenance en lecture seule

- Interface graphique.
- État des environnements.
- Informations techniques.
- Suivi GitHub.
- Suivi du développement.
- Consultation des rapports.
- Mémoire technique.

### Phase 2 — Surveillance automatique

- Contrôles d'intégrité.
- Surveillance des serveurs.
- Surveillance des coûts.
- Alertes.
- Journalisation.
- Détection des anomalies.

### Phase 3 — Sauvegardes et restauration

- Sauvegardes indépendantes.
- Vérification des sauvegardes.
- Tests de restauration dans un environnement isolé.
- Procédures de reprise.

### Phase 4 — Agents techniques

- Intégration progressive des agents.
- Analyse des incidents.
- Rapports automatiques.
- Contrôle indépendant.
- Recommandations techniques.

### Phase 5 — Pilotage des interventions

- Gestion des validations.
- Publications contrôlées.
- Interventions techniques.
- Retours arrière.
- Restaurations contrôlées.

## 11. Livrables demandés avant développement

Je souhaite recevoir :

1. Les maquettes graphiques mises à jour.
2. Les maquettes des différentes rubriques du Centre de maintenance.
3. Un dossier d'architecture technique.
4. Un inventaire des fonctionnalités existantes et manquantes.
5. Une analyse des risques et des mesures de sécurité.
6. Une estimation des délais de développement par phase.
7. Une estimation des coûts mensuels supplémentaires.
8. Une liste des accès et autorisations nécessaires.
9. Un plan de tests et de recette.
10. Une proposition de mise à jour de la feuille de route SIGMA.

## 12. Consignes impératives

Cette demande constitue une validation du principe et de l'orientation graphique, mais pas une autorisation de développement ou de publication.

Ne pas modifier le code existant à ce stade.

Ne pas modifier la production.

Ne pas modifier les protections GitHub existantes.

Ne pas interrompre les travaux de recette actuellement engagés.

Ne pas créer de nouveaux services payants sans mon accord.

Présenter les propositions et attendre ma validation avant de commencer le développement.

Soumettre également l'architecture proposée au contrôle indépendant de ChatGPT avant toute mise en œuvre.

L'objectif final est de disposer d'un véritable centre de supervision, de maintenance, de sécurité et de pilotage du développement de SIGMA, sous le contrôle permanent de la Direction de SIGNATURE.