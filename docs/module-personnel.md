# Module Personnel et pointages — préparation

État au 28 décembre 2026 : seules les étapes 1 à 4 du circuit ci-dessous existent, sous une forme réduite (heures par personne, chantier et jour ; contrôle ou renvoi par le Conducteur ; vérification par la Secrétaire, sans correction de sa part). Elles ne sont pas ouvertes en production. Le reste (fiches du personnel, validation par la Direction, export) est en préparation. Le développement de la suite commence après la mise en service de SIGMA TEST et la recette des cinq Pull Requests (demande du propriétaire, 3 décembre 2026). Règles de conservation : `conservation-donnees-personnelles.md`.

## Principe : une seule saisie

Le pointage est saisi une fois, par le chef de chantier. Il n'est jamais ressaisi : le conducteur le contrôle, la secrétaire le centralise et le corrige, la Direction le valide, l'export part de cette même ligne. Les équipes et les chantiers viennent des listes déjà présentes dans SIGMA (affectations, chantiers).

## Fiche du personnel

Deux façons de créer les fiches, au choix :

- **Import initial depuis un fichier Excel** : la secrétaire ou la Direction dépose le fichier, SIGMA montre ce qu'il a compris (colonnes reconnues, lignes en doute, doublons), et rien n'est enregistré avant validation à l'écran.
- **Création et modification directement dans SIGMA**, fiche par fiche.

Une fiche par salarié et par intérimaire : matricule, nom, fonction, statut (salarié ou intérimaire, avec l'entreprise de travail temporaire), type de contrat, horaire contractuel, équipe, affectations aux chantiers, documents administratifs et habilitations (lien Drive et date de fin de validité, jamais le document lui-même), dates d'entrée et de départ.

Ce que la fiche ne contient pas : salaire, taux horaire, numéro de sécurité sociale, coordonnées bancaires, adresse personnelle, donnée de santé. À l'import, ces colonnes sont ignorées et signalées.

Toute modification d'une fiche est tracée (qui, quand, ancienne valeur).

## Circuit

| Étape | Qui | Ce qu'il fait | État du pointage |
|---|---|---|---|
| 1 | Chef de chantier | Saisit la journée : pour une personne, ou pour toute l'équipe d'un geste puis retouche les exceptions. Il pointe aussi ses propres heures | Saisi |
| 2 | Chef de chantier | Transmet la journée ou la semaine | Transmis |
| 3 | Conducteur de travaux | Contrôle ses chantiers autorisés ; signale une anomalie avec un motif | Contrôlé, ou renvoyé au chef |
| 4 | Secrétaire de direction | Centralise, corrige (ancienne valeur gardée, motif obligatoire) | Vérifié |
| 5 | Direction | Valide la période | Validé : plus modifiable sans réouverture par la Direction |
| 6 | Secrétaire ou Direction | Exporte les variables de paie de la période validée | Exporté (trace gardée) |

**Personne ne valide son propre pointage.** Le chef saisit et transmet ses heures comme celles de son équipe ; leur contrôle et leur validation sont faits par quelqu'un d'autre (conducteur, secrétaire, Direction). Le serveur refuse qu'une même personne soit l'auteur et le valideur d'une ligne qui la concerne, quel que soit son profil.

## Contenu d'un pointage

Personne (salarié ou intérimaire, avec son entreprise de travail temporaire) · jour · une ou plusieurs lignes de chantier (heures normales, heures supplémentaires) · samedi travaillé · présence ou catégorie d'absence (congé, absence, intempérie, arrêt) · panier repas · indemnité de trajet · indemnité de transport · zone de déplacement · observations.

Les zones de déplacement, les indemnités de trajet, les indemnités de transport, les paniers repas et les seuils d'heures sont des réglages de la Direction. **Aucun barème n'est écrit dans le code et aucun barème définitif n'est appliqué avant validation des règles SIGNATURE** : tant qu'une règle n'est pas validée, SIGMA enregistre ce que le chef saisit, sans rien déduire. Aucun montant n'est calculé.

## Export des variables de paie

Formats Excel et CSV. Le format est un réglage : la Direction choisit les colonnes, leur ordre, leurs intitulés, le séparateur et le regroupement (par personne, par semaine, par chantier), d'après la demande de l'expert-comptable. Plusieurs formats peuvent être gardés. L'export donne des quantités (heures normales, heures supplémentaires, nombre de paniers, nombre de trajets par zone), jamais des euros. Il ne porte que sur une période validée, et chaque export laisse une trace.

## Droits (contrôlés par le serveur)

| Droit | Chef | Conducteur | Secrétaire | Direction |
|---|---|---|---|---|
| Saisir les pointages de ses chantiers | Oui | — | — | Oui |
| Contrôler les pointages de ses chantiers autorisés | — | Oui | — | Oui |
| Centraliser et corriger tous les pointages | — | — | Oui | Oui |
| Valider une période, la rouvrir | — | — | Sur délégation | Oui |
| Exporter les variables de paie | — | — | Oui | Oui |
| Créer et modifier les fiches du personnel, importer le fichier Excel | — | — | Oui | Oui |
| Voir une fiche | Son équipe : nom, fonction, habilitations | Ses chantiers : idem | Complète | Complète |
| Régler zones, indemnités, paniers, formats d'export | — | — | — | Oui |
| Durées de conservation, gel, suppressions | — | — | — | Oui |

Chaque ligne est un droit séparé, que la Direction peut accorder ou retirer personne par personne, comme pour la gestion analytique. Personne ne valide une ligne qui le concerne.

## Confidentialité

- Le chef et le conducteur ne voient que ce qui sert au chantier : pas le type de contrat, pas l'horaire contractuel, pas les documents administratifs.
- Sigma (l'assistant) répond dans les droits de la personne connectée ; il ne donne jamais la fiche d'un salarié à quelqu'un qui ne peut pas l'ouvrir.
- Les alertes sur le personnel (habilitation à échéance, journée non pointée) ne citent que le nom et l'objet.
- Le dépôt étant public, aucun nom réel dans le code, les tests ni la documentation : essais sur des personnes fictives.

## Ordre de développement

1. Pointage individuel côté chef de chantier (tablette), sur ses chantiers.
2. Saisie groupée des équipes.
3. Transmission au dashboard Administratif (fenêtre Personnel).
4. Contrôle par le conducteur, corrections par la secrétaire.
5. Validation par la Direction et historique.
6. Export des variables de paie.

Alertes prévues, par le moteur existant : journée non pointée, semaine non transmise, période non validée avant la date de paie, habilitation qui arrive à échéance.

## Questions ouvertes, à poser avant l'étape 1

Réponses reçues le 3 décembre 2026 : import Excel et création dans SIGMA ; le chef pointe ses heures sans les valider ; exports Excel et CSV à format réglable ; zones, trajets, transport et paniers réglables, sans barème définitif.

Restent à fournir avant le développement :

- Un exemple du fichier Excel du personnel (anonymisé), pour préparer l'import.
- Le format demandé par l'expert-comptable pour l'export.
- Les règles SIGNATURE des zones, trajets, transport et paniers, à valider.
- Le jour de transmission par les chefs et la date limite de validation dans le mois.
