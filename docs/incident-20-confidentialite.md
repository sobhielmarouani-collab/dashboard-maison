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
