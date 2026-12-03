# Conservation des données personnelles — pointages et personnel

**Proposition soumise au propriétaire le 3 décembre 2026. Rien n'est appliqué tant qu'elle n'est pas validée.** Le module Personnel ne sera pas développé au-delà de sa structure avant cette validation. Ce document n'est pas un avis juridique : à faire relire par l'expert-comptable ou le conseil de l'entreprise.

## Repères retenus

| Repère | Durée | Source |
|---|---|---|
| Documents de décompte des heures de travail, à disposition de l'inspection du travail | 1 an au minimum | Code du travail, article D3171-16 |
| Délai pendant lequel un salarié peut réclamer un salaire ou des heures | 3 ans | Code du travail, article L3245-1 |
| Plafond pour les données de suivi du temps de travail, motifs d'absence compris | 5 ans après le départ du salarié | CNIL (contrôle des horaires ; référentiel des durées de conservation, gestion des ressources humaines, 2 avril 2026) |
| Bulletins de paie | 5 ans | Hors de SIGMA : SIGMA ne calcule ni ne garde aucun salaire |

## Ce que SIGMA garderait

| Donnée | Durée proposée | Ensuite |
|---|---|---|
| Pointage du jour : personne, chantier, heures, heures supplémentaires, samedi, panier, trajet, zone | 3 ans après la fin du mois concerné | Suppression |
| Absence : seulement la catégorie (congé, absence, intempérie, arrêt) | 3 ans, comme le pointage | Suppression |
| Corrections et validations (qui, quand, quoi) | Même durée que le pointage corrigé | Suppression avec lui |
| Export des variables de paie | Le fichier n'est pas gardé ; seule reste la trace « exporté le…, par…, pour telle période » | Trace supprimée après 3 ans |
| Fiche d'un salarié ou d'un intérimaire parti | Désactivée au départ ; ses pointages suivent la règle des 3 ans | Tout est supprimé au plus tard 5 ans après le départ |
| Habilitations et documents du personnel | SIGMA ne garde que le lien Drive et la date de fin de validité | Supprimés au départ de la personne ; le document reste dans Google Drive, sous ses propres règles |

## Ce que SIGMA ne garderait jamais

- Aucune donnée de santé : ni motif médical, ni arrêt de travail, ni justificatif. Seulement la catégorie « arrêt ».
- Aucun salaire, taux horaire ou montant de paie.
- Aucune géolocalisation, aucune photo de la personne, aucune empreinte ni reconnaissance du visage.
- Aucun numéro de sécurité sociale, aucune coordonnée bancaire, aucune adresse personnelle.

## Qui voit quoi

- Chef de chantier : les pointages de ses équipes, sur ses chantiers, pour les saisir. Jamais de salaire.
- Secrétaire de direction : tous les pointages, pour contrôler, corriger et préparer l'export.
- Direction : tout, plus la validation et les suppressions.
- Conducteur de travaux : aucun accès par défaut ; accordé par la Direction, sur ses chantiers autorisés.
- Sigma (l'assistant) : exactement les droits de la personne connectée.

Contrôle fait par le serveur, comme pour les autres modules.

## Suppression

SIGMA ne supprime rien tout seul. Une fois par an, il prépare la liste de ce qui a dépassé sa durée ; la Direction la valide ; la suppression est alors faite et inscrite au journal. (Règle du projet : aucune suppression de données sans accord.)

## Avant la mise en service

- Informer chaque salarié : à quoi sert le pointage, qui y accède, combien de temps il est gardé, comment demander à voir ou faire corriger ses données.
- Informer ou consulter les représentants du personnel s'il y en a.
- Inscrire ce traitement au registre des traitements de l'entreprise.

## Points à trancher par le propriétaire

1. Durée des pointages : 3 ans (proposé), ou 5 ans (plafond).
2. Suppression annuelle validée par la Direction (proposé), ou automatique.
3. Le conducteur de travaux voit-il les pointages de ses chantiers ?
4. Les intérimaires : même règle que les salariés (proposé) ?
