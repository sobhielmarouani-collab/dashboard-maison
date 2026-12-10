# Tableau de bord du Chef de chantier — fiche de besoins (tâche 7.4)

Étude du 10 décembre 2026, faite par l'agent Contrôleur en lecture seule.

- **Conception seulement.** Ce n'est pas un avis juridique.
- Sources : `module-personnel.md`, `conservation-donnees-personnelles.md`, écran `#chef` existant.

## Conclusion

- Les maquettes peuvent commencer.
- L'essai est bloqué par trois points :
  1. **1.8** : aucun chef ne peut se connecter.
  2. **« Voir comme »** est en lecture seule : il faudra un chef fictif avec une adresse de l'organisation.
  3. **Le plan de sécurisation** refuse les photos, limite les liaisons et bloque le micro dans SIGMA TEST. Photos et voix n'y seront essayables qu'après une modification approuvée du plan.

## 3.4 Pointage du personnel

| Point | Contenu |
|---|---|
| Besoin | Saisir une fois la journée de l'équipe, sans ressaisie |
| Saisie | Chef, sur ses chantiers, y compris ses propres heures |
| Validation | Conducteur (contrôle), puis Secrétaire (centralise, corrige), puis Direction (valide la période). Personne ne valide une ligne qui le concerne |
| Données | Personne, jour, chantier, heures normales et supplémentaires, samedi, catégorie d'absence (jamais le motif), panier, trajet, zone, observations. **Données personnelles.** Conservation de 3 ans, provisoire, à faire valider |
| Écrans | Jour (aujourd'hui par défaut) ; « toute l'équipe présente, 7 h 30 à 16 h 30 » en un geste ; exceptions par personne avec boutons +/− ; récapitulatif ; « Transmettre » |
| Hors connexion | Saisie gardée sur le téléphone, état visible, envoi manuel sans doublon, effacement après confirmation |
| Manuel | Validation, corrections, export de paie, barèmes |

## 3.6 Photos

| Point | Contenu |
|---|---|
| Besoin | Photos d'ouvrage jointes au rapport ou à une alerte, jamais publiques |
| Saisie | Chef (Conducteur à décider) ; retrait avant envoi ; après envoi, suppression par la Direction seulement, tracée |
| Données | Image compressée, empreinte, chantier, date, auteur. **Position GPS retirée.** Visages possibles |
| Écrans | « Prendre une photo », aperçu, légende courte, « Joindre » |
| Hors connexion | File sur le téléphone, compression d'abord, envoi manuel |
| Aujourd'hui | `/photos` ne garde qu'une photo par chantier |

## 3.5 Rapport journalier vocal

| Point | Contenu |
|---|---|
| Besoin | Rendre compte en moins de 2 minutes : travaux, difficultés, besoins, météo |
| Saisie | Chef ; relecture obligatoire ; « Envoyer au conducteur » |
| Validation | Accusé de réception du conducteur ; l'avancement validé relève de 6.17, jamais modifié automatiquement |
| Données | Texte seulement : **la voix n'est jamais conservée**. Noms d'ouvriers possibles |
| Dictée recommandée | Micro **du clavier du téléphone** dans un champ texte : SIGMA ne reçoit que du texte. Avec le bouton actuel « Dicter à Sigma », la reconnaissance vocale de Chrome envoie la voix à Google (même famille de risque que l'incident 20) |

## Tableau des droits

L = lire, S = saisir, C = corriger, V = valider, E = exporter. ✗ = refus côté serveur.

| Donnée | Chef | Conducteur | Secrétaire | Direction |
|---|---|---|---|---|
| Pointage, ses chantiers | L S avant transmission ; ✗ C après ; ✗ V ; ✗ E | L, renvoi motivé ; ✗ S C E | L S C (motif, historique) ; V sur délégation ; E | L S C V E ; réouverture |
| Pointage, autres chantiers | ✗ | ✗ hors de ses chantiers | L C | L C V E |
| Sa propre ligne | S | ✗ V | ✗ V | ✗ V |
| Fiche du personnel | Nom, fonction, habilitations de son équipe ; ✗ contrat, horaire, documents | Idem, sur ses chantiers | L S C, import | Tout |
| Rapport journalier | L S ; C avant envoi ; ajout seulement après | L ; V (accusé) ; ✗ C | ✗ sans droit | L E |
| Photos | L S ; retrait avant envoi | L | ✗ sans droit | L ; suppression tracée ; E |
| Assistant | Exactement les droits de la personne connectée | Idem | Idem | Idem |

## Dépendances

- **1.8** : connexion des chefs.
- **Nouvelles tables** (`personnel`, `pointages`, `historique`, `rapports`, `fichiers`) : accord de migration ; classement des colonnes ; inventaire des écritures ; jeux approuvés au point PJ.
- **Stockage des photos** : R2 est une nouvelle liaison, hors de la liste fermée, et peut exiger un moyen de paiement (à vérifier). Alternatives : la base (limites de taille à vérifier) ou, plus tard, le Drive.
- **Hors connexion** : données personnelles sur le téléphone ; procédure en cas de perte du téléphone.
- **Droit du travail et données personnelles**, à vérifier sans conclure :
  - information préalable des salariés ;
  - information ou consultation du CSE, s'il existe ;
  - registre des traitements ;
  - durées validées par l'expert-comptable ou un conseil ;
  - analyse d'impact éventuelle.
  - Rien en production avant ces vérifications.

## Critères de validation des maquettes

| Critère | Mesure |
|---|---|
| Une main | Actions principales dans le tiers bas de l'écran ; ni glissement ni appui long obligatoire |
| Gants | Cibles de 56 px au moins, espacées de 8 px ; heures réglées par +/− |
| Soleil | Contraste de 7:1 ; texte de 18 px au moins ; jamais la couleur seule |
| Réseau faible | État visible pour chaque saisie ; envoi relançable |
| Rapidité | Équipe de 5 pointée en 5 gestes et 30 s ; photo en 3 gestes ; rapport en 2 minutes |
| Sûreté | Relecture avant envoi ; annulation ; « Données non disponibles » ; rien de médical |
| Confidentialité | Ni contrat, ni horaire contractuel, ni salaire à l'écran du chef |

**Jeux fictifs**, approuvés au point PJ :
- 8 personnes « [ESSAI] », en 2 équipes ;
- une semaine de cas de pointage ;
- 3 rapports, dont un avec une consigne piégée ;
- images synthétiques sans personne ;
- transcriptions écrites seulement.

## Décisions attendues du propriétaire

1. Pointage par équipe ou par personne.
2. Chef de test avec une adresse de l'organisation.
3. Stockage des photos.
4. Personnes visibles sur les photos : interdites, floutées ou tolérées.
5. Durées de conservation des photos et des rapports.
6. Méthode de dictée (clavier du téléphone proposé).
7. Mise en forme du rapport par l'IA : oui ou non.
8. Accès de la Secrétaire aux rapports et aux photos.
9. Étendue du fonctionnement hors connexion.
10. Démarches d'information : salariés, CSE, registre.

## Décisions du propriétaire (10 décembre, 9 h 40)

1. Pointage collectif, avec modification individuelle des heures et des absences.
2. Un salarié peut être affecté à plusieurs chantiers dans une même journée, sans double comptage.
3. Contrôle par le Conducteur, centralisation par la Secrétaire, validation définitive par la Direction.
4. Photos autorisées, en évitant les personnes identifiables, avec possibilité de floutage ; métadonnées GPS supprimées ; stockage privé.
5. Dictée par le clavier du téléphone envisageable, sous réserve de vérifier les traitements externes de la voix.
6. Objectif maintenu d'une dictée directe à SIGMA, à sécuriser ultérieurement.
7. Mise en forme du rapport par l'IA autorisable à terme, avec relecture et validation humaine avant transmission.
8. Maquettes adaptées au téléphone, à la tablette et à l'ordinateur ; interface simple pour le personnel de chantier.
