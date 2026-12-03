# Module Personnel et pointages — préparation

Préparation seulement : rien n'est développé. Le développement commence après la mise en service de SIGMA TEST et la recette des cinq Pull Requests (demande du propriétaire, 3 décembre 2026). Règles de conservation : `conservation-donnees-personnelles.md`.

## Principe : une seule saisie

Le pointage est saisi une fois, par le chef de chantier. Il n'est jamais ressaisi : le conducteur le contrôle, la secrétaire le centralise et le corrige, la Direction le valide, l'export part de cette même ligne. Les équipes et les chantiers viennent des listes déjà présentes dans SIGMA (affectations, chantiers).

## Circuit

| Étape | Qui | Ce qu'il fait | État du pointage |
|---|---|---|---|
| 1 | Chef de chantier | Saisit la journée : pour une personne, ou pour toute l'équipe d'un geste puis retouche les exceptions | Saisi |
| 2 | Chef de chantier | Transmet la journée ou la semaine | Transmis |
| 3 | Conducteur de travaux | Contrôle ses chantiers autorisés ; signale une anomalie avec un motif | Contrôlé, ou renvoyé au chef |
| 4 | Secrétaire de direction | Centralise, corrige (ancienne valeur gardée, motif obligatoire) | Vérifié |
| 5 | Direction | Valide la période | Validé : plus modifiable sans réouverture par la Direction |
| 6 | Secrétaire ou Direction | Exporte les variables de paie de la période validée | Exporté (trace gardée) |

## Contenu d'un pointage

Personne (salarié ou intérimaire, avec son entreprise de travail temporaire) · jour · une ou plusieurs lignes de chantier (heures normales, heures supplémentaires) · samedi travaillé · présence ou catégorie d'absence (congé, absence, intempérie, arrêt) · panier repas · indemnité de trajet · indemnité de transport · zone de déplacement · observations.

Les zones, les paniers et les seuils d'heures sont des réglages de la Direction : aucun barème n'est écrit dans le code, aucun montant n'est calculé. L'export donne des quantités (heures, nombre de paniers, nombre de trajets par zone), jamais des euros.

## Droits (contrôlés par le serveur)

| Droit | Chef | Conducteur | Secrétaire | Direction |
|---|---|---|---|---|
| Saisir les pointages de ses chantiers | Oui | — | — | Oui |
| Contrôler les pointages de ses chantiers autorisés | — | Oui | — | Oui |
| Centraliser et corriger tous les pointages | — | — | Oui | Oui |
| Valider une période, la rouvrir | — | — | Sur délégation | Oui |
| Exporter les variables de paie | — | — | Oui | Oui |
| Durées de conservation, gel, suppressions | — | — | — | Oui |

## Ordre de développement

1. Pointage individuel côté chef de chantier (tablette), sur ses chantiers.
2. Saisie groupée des équipes.
3. Transmission au dashboard Administratif (fenêtre Personnel).
4. Contrôle par le conducteur, corrections par la secrétaire.
5. Validation par la Direction et historique.
6. Export des variables de paie.

Alertes prévues, par le moteur existant : journée non pointée, semaine non transmise, période non validée avant la date de paie, habilitation qui arrive à échéance.

## Questions ouvertes, à poser avant l'étape 1

- La liste du personnel : saisie dans SIGMA par la secrétaire, ou reprise d'un fichier existant ?
- Le format attendu par le logiciel de paie ou par l'expert-comptable pour l'export.
- Les zones de déplacement utilisées par SIGNATURE et leur règle d'attribution (par chantier ?).
- Le chef pointe-t-il aussi ses propres heures ?
- Jour de transmission et date limite de validation dans le mois.
