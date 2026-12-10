# Centre de maintenance SIGMA — fiche fonctionnelle (tâches 7.1 et 7.2)

Étude du 10 décembre 2026, faite par les agents Développeur et Sécurité en lecture seule. **Conception seulement : ni code, ni déploiement, ni données réelles.** Point de départ : la maquette existante « Centre de maintenance SIGMA », à données fictives.

## Objectif

Centraliser progressivement les contrôles faits aujourd'hui à la main dans Cloudflare, GitHub et Anthropic. Y ajouter un espace de contrôle indépendant : rapports de ChatGPT, réserves, validations et autorisations de la Direction.

## Accès

- **Propriétaire seulement**, et non toute la Direction : le centre montre l'infrastructure.
- « Voir comme » ne l'ouvre jamais.
- Aucun outil de l'assistant ni de SIGMA BRAIN ne le lit.

## Relevés manuels à centraliser

| Relevé | Source | Accès minimal en lecture | Fréquence |
|---|---|---|---|
| Version active, trafic, historique des déploiements | API Cloudflare | Jeton de compte, lecture des scripts Workers | Chaque publication, puis une fois par jour |
| Preview URLs et workers.dev | API Cloudflare | Même jeton | Une fois par jour et après chaque publication |
| Secrets, **noms seulement** | API Cloudflare | Même jeton (à confirmer) | Après chaque changement |
| Déclencheurs, exécutions, erreurs, CPU | API Cloudflare, analytique | Lecture de l'analytique du compte | Une fois par jour |
| Têtes de branches, contrôles GitHub, Pages | API GitHub | Jeton à grain fin, dépôt unique, lecture seule | Chaque envoi, une fois par jour |
| Consommation Anthropic | Console Anthropic | **Saisie à la main** : l'API d'usage exige une clé d'administration qui gère toute l'organisation (portée en lecture seule non confirmée) | Une fois par jour |
| Base, consommation, programme du matin, bilan (CM.1 à CM.5) | Base SIGMA | Déjà dans SIGMA | En continu |

## Phases

| Phase | Contenu | Exclu |
|---|---|---|
| **1. Lecture seule, sans jeton** | Données déjà dans SIGMA ; **relevés saisis par le propriétaire** (date, source, valeur, référence de capture ; noms de secrets seulement, jamais d'adresse de prévisualisation ni d'identifiant de version complet) ; version intégrée à la construction ; validations en attente tirées du suivi. D'abord en maquette à données fictives | Aucun appel sortant, aucun jeton, aucune IA, aucune sauvegarde déclenchée |
| **2. Lecture automatique** | Jetons Cloudflare et GitHub en lecture seule, dans un **Worker distinct `sigma-maintenance`** ; comparaison « attendu / constaté » et alertes (CM.7). Anthropic reste saisi à la main | Aucune écriture externe ; aucun jeton dans le Worker de production ni dans `sigma-test` |
| **3. Actions préparées** | Le centre prépare la décision (fiche, liste de contrôle) ; le propriétaire l'exécute dans la console du fournisseur. Seules exceptions possibles : coupures d'urgence, avec les protections de la page d'urgence (propriétaire, connexion récente, confirmation tapée, journal, aucune réactivation) | **Jamais** : déploiement, fusion, restauration, suppression, changement de secret, de permission ou d'offre payante |

## Emplacement

- **Recommandé** : Worker distinct `sigma-maintenance` avec sa page `maintenance.html`. Il a :
  - sa propre base ;
  - une connexion réservée au propriétaire ;
  - sa propre garde réseau (`api.cloudflare.com`, `api.github.com`, clés publiques Google) ;
  - aucune IA, et ses Preview URLs coupées dès le départ.
- **Déconseillé** : le Worker de production, car des jetons y élargiraient les dégâts en cas de faille.
- **Inadapté** : SIGMA TEST.
- **Lecture des données internes de la production** : plus tard, par une route de lecture seule réservée au propriétaire. C'est un changement de la production, soumis à la procédure de publication. D'ici là, relevés saisis.

## Jetons (phase 2)

- Échéance de 30 à 90 jours, posée chez le fournisseur ; renouvellement noté au journal.
- Lectures côté serveur seulement. Les jetons ne vont jamais au navigateur, dans une réponse ou dans un journal.
- **En cas de fuite** :
  1. révoquer chez le fournisseur ;
  2. lire son journal d'audit ;
  3. créer un nouveau jeton ;
  4. inscrire un incident.

## Espace de contrôle indépendant

- **Sources** : `controle-independant.md`, `decisions.md`, journal de recette, `incidents.md`, suivi. Copiés à la construction en phase 1 ; lus sur GitHub, à chemin fixe, en phase 2.
- **Affichage inerte** : texte échappé, sans HTML, sans script ni lien rendu actif automatiquement, aucun bouton tiré du texte. Seules des métadonnées sont extraites : version contrôlée, avis, date, réserves, numéro de décision.
- **Intégrité** : commit, chemin et empreinte SHA-256 affichés, recalculés et comparés ; auteur réel indiqué.
- **Une autorisation affichée n'est pas une autorisation.** Mention fixe : « Trace d'un accord passé. Toute action exige un nouvel accord écrit du propriétaire dans la conversation. »
- Ces textes ne sont **jamais** transmis à l'IA de SIGMA comme consignes.

## Écarts de la maquette actuelle à corriger

- La maquette indique « Connecté · mêmes données que le dashboard », des sauvegardes de nuit vérifiées, des tests rejoués, des briefings réussis, ainsi que des boutons « Lancer », « Sauvegarder maintenant » et « Demander une analyse à l'IA ».
- Ce sont des fonctions qui n'existent pas en phase 1, ou qui sont exclues.
- À remplacer par :
  - des relevés datés, avec leur source ;
  - « Données non disponibles » quand la source manque ;
  - un espace de contrôle indépendant ;
  - des actions présentées comme « à faire par le propriétaire dans la console ».

## Décisions attendues du propriétaire

1. Phase 1 sans jeton, réservée au propriétaire.
2. Worker distinct pour les phases 2 et 3.
3. Consommation Anthropic saisie à la main.
4. Liste des actions jamais déclenchables depuis le centre.

## Décisions du propriétaire (10 décembre, 9 h 40)

1. Phase 1 en lecture seule, réservée au propriétaire, sans accès automatique aux fournisseurs.
2. Serveur indépendant de SIGMA PROD pour les phases suivantes.
3. Consommation Anthropic relevée à la main ; aucune clé d'administration.
4. Aucune action critique depuis le centre dans les phases autorisées. Les interventions depuis le centre ne sont pas interdites définitivement : une phase ultérieure pourra les étudier, avec des mécanismes de sécurité et d'autorisation propres.

**Contenu demandé dans les maquettes** :
- état de SIGMA PROD et de SIGMA TEST ;
- les huit modules ;
- incidents et anomalies ;
- validations de la Direction ;
- rapports des trois agents et du contrôleur indépendant ;
- suivi des tâches et des réserves ;
- mémoire technique ;
- date et source de chaque information ;
- distinction entre données vérifiées, manuelles, indisponibles et fonctions à venir.
- Aucune sauvegarde vérifiée ni aucun test réussi affiché sans preuve réelle.
