# Incident 20 — analyse de confidentialité (tâche 1.26)

Rédigée le 9 décembre 2026 par l'agent Sécurité, à partir du code (`a61bead`, `e6e97c2`, `4d3aba7`) et des faits relevés par le propriétaire. Aucune donnée personnelle n'est reproduite ici. **Ce document n'est pas une affirmation juridique** : la décision de notifier ou non revient au propriétaire, au besoin avec l'avis d'un conseil.

## 1. Ce qui est sorti, et vers qui

- **Contenu.** L'état local de la page de SIGMA TEST, gardé dans le navigateur du poste du propriétaire, a été joint à un appel à l'assistant (bouton « Tester »). Il comprend :
  - les tâches de l'appareil ;
  - les chantiers et leur avancement ;
  - les rendez-vous du jour ;
  - la liste « famille / salariés » avec la présence ;
  - la ville ;
  - le prénom réglé sur l'appareil.
- **Ce qui n'est pas sorti** : aucune base de la production. Les résultats d'outils étaient vides, fictifs ou neutralisés : agenda, mails et ProGBat sont coupés dans SIGMA TEST.
- **Destinataire** : le fournisseur d'IA déjà utilisé par la production, même modèle, mais par **la clé de SIGMA TEST**. L'organisation qui porte cette clé reste à confirmer.

## 2. Nombre d'envois

- **Établi** : 1 envoi, le 8 décembre vers 21 h (déploiement n° 8).
- **Probable** : 1 envoi le 6 décembre (déploiement n° 2, même schéma), à confirmer par le propriétaire.
- **Comptage exact** : à faire avec la table `conso` de chaque base de SIGMA TEST, usages `sigma` et `voix`, jour par jour.
- **Briefings programmés de SIGMA TEST sur `principal`** : ils n'envoient que le contenu de la base, jamais l'état de la page.
  - Les chantiers de `principal` sont vérifiés fictifs le 9 décembre : 3 « [ESSAI] » et 3 exemples « Chantier A, B, C ».
  - Restent à confirmer fictifs : `taches`, `avis`, `briefings` et les listes `alertes`, `planning`, `livraisons`, `affectations`.

## 3. Catégories de données et personnes concernées

À confirmer par le propriétaire, seul à savoir ce qu'il a saisi :
- noms de chantiers et avancement ;
- textes de tâches ;
- rendez-vous, qui peuvent nommer des clients ou des partenaires ;
- prénoms ou noms et présence de salariés ou de proches ;
- ville ;
- prénom du propriétaire.

Points sensibles à confirmer explicitement : données de santé ou d'absence, données de mineurs, coordonnées, montants.

## 4. Risque pour les personnes

- **Faible** si les trois conditions sont réunies :
  - la clé de test appartient à la même organisation que la production, avec les mêmes conditions ;
  - les données sont ordinaires ;
  - il y a eu un ou deux envois.
- **Plus élevé** dans l'un de ces cas :
  - un autre compte, aux conditions différentes ;
  - des données de santé, de mineurs ou des coordonnées ;
  - des envois plus nombreux.

## 5. Mesures prises

- Recette suspendue.
- Briefings programmés arrêtés le 9 décembre, en production et dans SIGMA TEST.
- Profil Chrome dédié à SIGMA TEST, mémoire locale vide.
- Chantiers de `principal` vérifiés fictifs.
- Garde-fous écrits : réglages protecteurs, aucun accueil ni assistant pendant une recette.

## 6. Conditions de clôture

1. L'ancien profil Chrome est nettoyé, pour la seule adresse SIGMA TEST (capture « aucune donnée stockée »).
2. L'organisation de la clé de test est identifiée, et ses conditions de conservation et d'usage des données sont lues.
3. Les envois sont dénombrés (`conso`), le n° 2 est confirmé, et `principal` est confirmé entièrement fictif.
4. Une entrée figure au registre interne, avec la décision motivée : « pas de notification », ou « avis ou notification demandé ».

## 7. Ce qui ferait basculer vers un avis ou une notification

- **Notification à la CNIL**, dans les 72 heures suivant la connaissance de la violation, si un risque pour les personnes est probable. Cas typiques :
  - un autre compte, sans garanties équivalentes ;
  - des données de santé, de mineurs, ou des coordonnées de salariés ou de clients ;
  - des envois nombreux ou impossibles à dénombrer.
- **Avis d'un conseil** : en cas de doute sur l'un de ces points.
- **Calendrier** : la connaissance date du 8 ou du 9 décembre.
- **Information des personnes** : seulement si un risque élevé était retenu.

## Complément du 9 décembre, 18 h — rapprochement des consommations

- **Faits relevés par le propriétaire.**
  - L'ancien profil Chrome est nettoyé pour SIGMA TEST seulement : 0 octet.
  - Les clés de SIGMA TEST et de la production appartiennent à la **même organisation, au même compte et au même espace de travail**.
  - Conservation des données : 30 jours ; espace de travail aux États-Unis, inférence mondiale.
- **Consommation de la seule clé de SIGMA TEST** (agrégée, arrêtée le 9 décembre à 17 h) :

  | Jour | Entrée | Sortie | Créneaux |
  |---|---|---|---|
  | 6 décembre | 10 668 | 714 | 1 |
  | 8 décembre | 12 079 | 714 | 2 |
  | 9 décembre | 2 297 | 700 | 1 |

- **Lecture.** Un briefing produit 700 unités de sortie (défaut connu) ; un « Tester » en produit environ 14. Un « Tester » coûte environ 6 300 à 7 300 unités d'entrée avec un état de page par défaut, mesuré en local.
  - **6 décembre** : un briefing demandé par l'accueil à son ouverture, et un « Tester ».
  - **8 décembre** : le briefing programmé de 6 h, et un « Tester » vers 21 h.
  - **9 décembre** : le seul briefing programmé.
  - Les entrées des deux « Tester » dépassent l'état par défaut, ce qui est cohérent avec un état local réel plus fourni.
- **Envois de données réelles : vraisemblablement 2**, les 6 et 8 décembre, par « Tester ». Les briefings n'ont envoyé que le contenu des bases de test, qui est fictif.
- **Cadre.** Il n'y a ni nouveau destinataire ni nouveau cadre contractuel par rapport à la production. L'écart tient à l'usage : des données réelles dans un environnement de test. L'hébergement hors de l'Union européenne est le même que pour tout l'usage de SIGMA et doit être noté au registre. L'effacement chez le fournisseur est attendu vers le 5 et le 7 janvier, sous réserve de ses conditions.
- **Point ouvert, le 7 décembre.** L'état de `principal` montrait un briefing ce jour-là, mais la console n'indique aucune consommation. Deux explications sont possibles :
  - rédaction par règles avant tout appel, par exemple une erreur d'appel, auquel cas rien n'est compté ;
  - un défaut d'affichage de la console.

  À trancher par l'export de `principal` (tables `conso`, `briefings` et journal du programme, du 6 au 8 décembre) ou par les journaux Cloudflare de `sigma-test`, s'ils sont encore conservés.
- **Restent, pour clore :**
  - la réponse du propriétaire sur les catégories sensibles (santé ou absences, mineurs, coordonnées, montants). C'est **le point qui décide entre la clôture et l'avis d'un conseil** ;
  - la confirmation du « Tester » du 6 décembre ;
  - le point du 7 décembre ;
  - l'inscription au registre interne avec la décision motivée.

## Vérifications réalisées (état au 9 décembre, 18 h 09)

| Vérification | Résultat | Preuve |
|---|---|---|
| Ancien profil Chrome nettoyé, pour SIGMA TEST uniquement | Fait : stockage local à 0 octet, mémoire locale vide | Relevé du propriétaire, contrôlé par le contrôleur indépendant |
| Nouveau profil Chrome dédié à SIGMA TEST | En place, sans synchronisation | Relevé du propriétaire |
| Organisation des clés d'IA | Clés `sigma-test` et `dashboard-maison` : même organisation, même compte, même espace de travail « Default » | Console Anthropic |
| Conservation chez le fournisseur | 30 jours par défaut ; espace de travail aux États-Unis | Console Anthropic |
| Contenu de `partage` dans `principal` | 6 chantiers fictifs (3 « [ESSAI] », 3 « Chantier A, B, C ») ; aucun chantier réel | Lecture à l'écran par le propriétaire, état inchangé |
| Traitement programmé de SIGMA TEST | Arrêté le 9 décembre | Bouton « Arrêté · remettre en marche » ; ligne « désactivé » au journal |
| Référence de `principal` | 24 tables, 59 lignes, contrôles à zéro | État du 9 décembre, 17 h 42 |

Restent : catégories sensibles (réponse du propriétaire), confirmation du « Tester » du 6 décembre, point du 7 décembre, registre interne.

## Finalisation du 9 décembre, 18 h 15

**Réponses du propriétaire** :
- santé, mineurs, coordonnées : non ;
- montants financiers de SIGNATURE : présents sur le tableau de bord ;
- noms et prénoms de salariés : présents ;
- « Tester » le 6 décembre : non mémorisé.

**Montants.** La fonction `etatPourAssistant()` est identique dans toutes les versions en service les 6 et 8 décembre (`c1bad0b`, `50725eb`, `8f37c7e`, `8feeaa0`, `b19ce34`, `a61bead`).
- La page Finances (`dashboard-gestion-v1`, `dashboard-finances-plus-v1`) n'est jamais transmise.
- ProGBat est neutralisé, et les bases d'essai sont fictives.
- Un montant n'a pu partir que s'il avait été tapé dans un champ transmis : tâche, rendez-vous ou nom de chantier.

**Présent ou transmis.**

| Donnée | Situation |
|---|---|
| Tâches, chantiers (nom et avancement), rendez-vous du jour saisis sur l'appareil, liste « famille / salariés » avec la présence, météo, prénom | **Transmis** |
| Page Finances, chiffres ProGBat, agenda et mails | **Non transmis** |

**Risque pour les personnes : faible.**
- Identité et présence au travail, sans donnée sensible.
- 2 envois au plus.
- Même destinataire et même cadre que la production.
- Conservation de 30 jours aux États-Unis.
- Aucun accès d'un tiers.

**RGPD (lecture proposée, non définitive).**
- Incident à documenter en interne (article 33).
- Notification à la CNIL non requise si le risque est jugé improbable.
- Pas d'information individuelle (article 34) sans risque élevé.
- Décision du propriétaire ; avis d'un conseil en cas de doute.
- Bonne pratique : une information générale des salariés sur l'usage d'outils d'IA.

**Texte pour le registre interne** : remis au propriétaire dans la conversation, sans aucune donnée personnelle.

**Avant clôture** :
- journaux Cloudflare de `sigma-test` des 6, 7 et 8 décembre ;
- comptage des lignes `conso` de type `sigma` par jour dans les bases d'essai ;
- précision du propriétaire sur d'éventuels montants tapés, sans les citer ;
- décision signée au registre.

## Complément du 10 décembre 2026 — consommation de la clé de SIGMA TEST

- Relevé de la console Anthropic (L0, étape 6) : la clé de SIGMA TEST a servi les 3, 4, 6, **7**, 8 et **9** décembre, pour 70 588 unités en entrée et 4 276 en sortie au total.
- Cela contredit le constat « aucune consommation le 7 décembre » écrit plus haut. Ce point reste ouvert.
- À établir :
  - les envois des 7 et 9 décembre (programme du matin de SIGMA TEST, briefing ouvert, autre geste) ;
  - la base servie et les données envoyées ;
  - le fuseau des dates de la console.
- La décision sur le registre doit en tenir compte.
- **Analyse du 10 décembre (agent Développeur, d'après le journal et les états de base)** :
  - les usages des 7 et 9 décembre s'expliquent, de façon probable et concordante avec la base, par le **programme du matin de SIGMA TEST** sur `principal` (vers 5 h UTC), pour la Direction seule ;
  - les données envoyées sont des données fictives et d'exemple : chantiers « [ESSAI] » et « Chantier A, B, C », tâches, météo, briefing de la veille ;
  - ce ne sont pas de nouvelles données réelles ;
  - le 8 décembre au soir (« Tester ») reste le seul envoi de l'état local réel ;
  - le 3 et le 4 décembre : mise en service, attribution probable.
- **À vérifier pour clore** (lecture seule) :
  - export immédiat des journaux de `sigma-test`, conservés 7 jours seulement ;
  - fuseau des dates de la console ;
  - contenu des briefings de ces jours-là, par les sauvegardes chiffrées ouvertes en local, notamment ce qu'ils contiennent de l'identité du propriétaire.
  - Ce qui ne peut être rattaché est écrit « non rattaché », jamais supposé.
