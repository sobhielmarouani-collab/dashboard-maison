# Conception technique des quatre postes (lots A à G)

Première version, 11 décembre 2026. Autorisée par le propriétaire pendant la surveillance L0 (décision 98), **pour la conception seulement** : aucun code, aucune migration, aucun déploiement, aucune modification de la production, des clés ou des droits Google Drive. Exemples fictifs uniquement. À soumettre au contrôle indépendant avant toute autorisation de lot.

Références : décisions 85 à 98, `bilan-maquettes-quatre-postes.md`, `architecture.md`, `architecture-google-drive.md`, `conservation-donnees-personnelles.md`, `module-personnel.md`.

## 1. Principes

> Version 2 : corrections du contrôle indépendant du 11 décembre (E1 à E10, R11 à R15) dans `levee-reserves-conception-v2.md`.


1. On **prolonge** l'existant : Worker Cloudflare et base SQLite du Durable Object `Coffre`. Pas de nouveau service sans décision.
2. Les droits sont vérifiés **par le serveur**, avant toute lecture ou écriture. L'interface ne fait que masquer.
3. « Ses chantiers » se calcule toujours côté serveur, à partir d'une table d'affectations, jamais d'une valeur envoyée par la page.
4. Les données financières ne quittent le serveur que vers la Direction (lecture) et la Secrétaire (gestion).
5. Toute action importante est **tracée** dans un journal en ajout seul. Une correction crée une nouvelle ligne.
6. Aucune action externe automatique : commande, envoi au fournisseur, application de droits Drive et modification de planning passent par une validation humaine.

## 2. Tables et relations

> Section complétée et remplacée par `modele-donnees-quatre-postes.md` (décision 99). Voir aussi `architecture-cible-quatre-postes.md`, `compte-prorata-conception.md`, `ocr-local-comparatif.md` et `plan-tests-fictifs.md`.

### 2.1 Socle (lot A)

| Table | Rôle | Colonnes principales | Liens |
|---|---|---|---|
| `chantiers` | Fiche chantier (aujourd'hui dans la liste partagée `partage`) | id, nom, reference (unique), adresse, commune, statut, responsable_id, ao_origine_id, cree_par, cree_le | → `comptes`, → `appels_offres` |
| `affectations_chantier` | Qui travaille sur quel chantier, avec quel rôle | chantier_id, compte_id, role (conducteur, chef), du, au | → `chantiers`, → `comptes` ; remplace la clé `_chantiers` |
| `agenda_evenements` | Agenda commun | id, titre, type (réunion, livraison, visite, administratif), chantier_id, debut, fin, lieu, cree_par | → `chantiers` |
| `agenda_participants` | Participants et rappels | evenement_id, compte_id, rappels (veille, 1 h avant) | → `agenda_evenements` |
| `taches` (existante) | Ajouts : chantier_id, statut (à prendre, pris, fait), origine | | → `chantiers` |
| `avis` (existante) | Notifications : ajouts type, lien, lu_le | | |
| `journal_metier` | Journal des actions métier, en ajout seul | id, quand, qui, objet, objet_id, action, resume | toutes les tables |

Passer les chantiers de la liste partagée à une vraie table est une **migration**. Elle demande une autorisation distincte, une sauvegarde et un essai dans SIGMA TEST.

Les conflits d'agenda se calculent à la lecture (chevauchement d'horaires pour un même participant). Rien n'est déplacé sans confirmation.

### 2.2 Terrain (lots B et C)

| Table | Rôle | Colonnes principales |
|---|---|---|
| `chantier_lots` | Lots d'un chantier | id, chantier_id, nom, poids, debut, fin, avancement_valide, propose_pct, propose_par, propose_le, statut |
| `lots_standard` | Liste personnalisable proposée à chaque nouveau chantier | id, nom, ordre |
| `pointages` | Une journée d'un chantier | id, chantier_id, jour, saisi_par, statut (brouillon, transmis, validé conducteur, renvoyé, contrôlé secrétaire, validé direction), motif_renvoi, echeance_correction |
| `pointage_lignes` | Une personne dans la journée | pointage_id, personne_ref, etat (présent, absent, intempérie), heures, heures_sup, autre_chantier_id |
| `rapports_journaliers` | Rapport du jour | id, chantier_id, jour, auteur, texte, meteo, effectif_calcule, statut |
| `medias` | Photos et fichiers déposés | id, chantier_id, rattache_a (rapport, lot, signalement, livraison), stockage (Drive ou R2), cle, floute, gps_retire, auteur, cree_le |
| `signalements` | Anomalie, panne, sécurité | id, chantier_id, type, gravite, texte, auteur, statut, notifies |
| `demandes_commande` | Demande de matériel, **sans prix** | id, chantier_id, auteur, statut (brouillon, au conducteur, à la direction, validée, refusée, envoyée), livraison_souhaitee |
| `demande_lignes` | Lignes de la demande | demande_id, article, quantite, unite |
| `livraisons` | Aujourd'hui dans la liste partagée | id, chantier_id, date, objet, statut, reception (conforme, écart), media_id |

Règle de circuit : personne ne valide sa propre ligne (pointage, avancement, commande). Le serveur compare l'auteur et le valideur.

Les pointages sont des données personnelles. Ils suivent `conservation-donnees-personnelles.md`. `personne_ref` renvoie au futur module Personnel ; aucune donnée de paie ici.

### 2.3 Documents et appels d'offres (lots D et E)

| Table | Rôle | Colonnes principales |
|---|---|---|
| `doc_dossiers` | Les 14 dossiers principaux d'un chantier (et les espaces de dépôt de chaque Chef) ou les 11 d'un appel d'offres | id, chantier_id ou ao_id, numero, categorie (technique, terrain, administratif, factures, financier), drive_id, drive_partage |
| `doc_versions` | Versions d'un document | id, dossier_id, nom, indice, drive_fichier_id, depose_par, depose_le, etat (en vigueur, remplacé), remplace_id |
| `droits_drive` | Droits proposés, validés, appliqués | id, dossier_id, compte_id, role_google, etat (proposé, validé, appliqué, refusé), propose_le, valide_par, applique_le |
| `appels_offres` | Fiche appel d'offres | id, reference (unique), nom, commune, date_limite, statut (0 à 5), responsable_id, valide_par, valide_le, depose_par, depose_le, chantier_id |
| `ao_affectations` | Conducteurs affectés | ao_id, compte_id |
| `ao_pieces_manquantes` | Suivi des pièces | ao_id, piece, echeance, etat |

Quand un appel d'offres devient un chantier, `chantiers.ao_origine_id` et `appels_offres.chantier_id` gardent le lien. L'appel d'offres n'est jamais supprimé.

Les identifiants des dossiers modèles vivent dans les réglages de la base, **jamais dans le dépôt public**.

### 2.4 Factures et analytique (lots F et G)

On garde les tables `an_*` actuelles et on les complète.

| Table | Ajouts |
|---|---|
| `an_factures` | source (plateforme agréée, Factur-X, PDF texte, scan), empreinte_doublon (SIRET du fournisseur + numéro + montant TTC), confiance, statut (à traiter, doublon bloqué, écartée, validée), validee_par, validee_le, drive_fichier_id |
| `an_imputations` (nouvelle) | facture_id, chantier_id, lot, categorie, mode (pourcentage ou montant), valeur, montant_ht, version, cree_par ; la somme des montants d'une version doit égaler le HT, sinon refus |
| `budgets_chantier` (nouvelle) | chantier_id, categorie, montant, version |

Le doublon est vérifié par le serveur à l'import et à la validation. Il bloque la validation tant que la Secrétaire ne l'a pas écarté avec un motif.

**Corrigé en version 2 (E2, R12)** : `an_validation` à la Secrétaire seule, `an_avis` supprimé, plus de validation automatique, aucune exception financière possible pour le Conducteur et le Chef ; `an_comptable` et `an_paiement` à trancher. Constat initial : Aujourd'hui, la validation analytique (`an_validation`) appartient à la Direction, et le Conducteur a un droit d'avis (`an_avis`). Les décisions 88 et 96 donnent la validation **à la Secrétaire seule** et retirent tout accès au Conducteur. Il faut aussi redéfinir les droits `an_comptable` et `an_paiement`, ou les laisser à la Direction comme étapes distinctes de la validation des imputations.

## 3. Lecture des factures

Depuis le 1er septembre 2026, toute entreprise doit pouvoir **recevoir** des factures électroniques par une plateforme agréée. Les grandes entreprises et les ETI émettent déjà dans ce format ; les PME et TPE suivront le 1er septembre 2027. Ces factures arrivent avec leurs données structurées (Factur-X, UBL, CII) : pour elles, il n'y a rien à « reconnaître ».

Ordre de traitement proposé, du plus sûr au moins sûr :

1. **Plateforme agréée de SIGNATURE** : récupérer les données structurées par export ou par interface. À étudier quand le nom de la plateforme sera connu.
2. **PDF Factur-X** : lire le XML joint au PDF, dans le navigateur de la Secrétaire. Le résultat est exact.
3. **PDF avec texte** : extraire le texte, puis appliquer des règles (SIRET, numéro, date, totaux) et des modèles par fournisseur.
4. **Scan ou photo** : reconnaissance de texte **dans le navigateur de la Secrétaire** (Tesseract compilé en WebAssembly, libre de droits), puis les mêmes règles. La facture ne quitte pas son poste. Le serveur gratuit de Cloudflare n'est pas fait pour ce calcul.

Aucune IA ni aucun service externe sur une facture réelle sans autorisation du propriétaire (décision 88). Chaque champ peu sûr est surligné et doit être confirmé.

**Banc d'essai** : 40 factures fictives (Factur-X, PDF texte, scans propres, photos de travers). Critères :
- les montants HT, TVA et TTC sont justes sur 100 % des Factur-X, au moins 95 % des PDF et scans, au moins 85 % des photos ; aucune validation silencieuse : chaque champ douteux est signalé (R14) ;
- 100 % des doublons de l'essai sont détectés ;
- le temps de traitement d'un scan est mesuré sur la tablette et le poste de bureau.

## 4. Sécurisation des données financières (tâche 7.9)

1. Le serveur ne renvoie jamais un champ financier à un profil non autorisé : ni dans les réponses, ni dans les messages d'erreur, ni dans la recherche, ni dans les briefings, ni dans l'assistant vocal.
2. Aucune donnée financière dans le stockage du navigateur ni dans le cache hors ligne (`sw.js`). Les réponses financières portent un en-tête qui interdit leur mise en cache.
3. Tout est effacé de l'écran et de la mémoire à la déconnexion, au changement de compte ou de droits, et à l'expiration de la session.
4. Un mode « écran partagé » masque les montants (réunion, vidéoprojecteur).
5. Les consultations financières sont tracées (qui, quand, quel chantier). Les exports sont réservés à la Secrétaire.
6. Dans le Drive, les dossiers 01, 07F, 09, 10 et 11F sont rangés à part, sans accès pour le Conducteur ni pour le Chef (section 5).
7. Tests automatiques : pour chaque route, chaque profil non autorisé reçoit un refus et aucun montant.

## 5. Droits Google Drive

Rappel : chacun accède avec son propre compte Google. SIGMA prépare les droits, la Direction les valide, puis ils sont appliqués avec **son** compte. Aucun compte commun (décision du 3 décembre, décisions 92 et 94).

| Dossier | Drive partagé | Direction | Secrétaire | Conducteur (ses chantiers) | Chef (ses chantiers) |
|---|---|---|---|---|---|
| 02 Plans, 03 Planning | Chantiers | Gestionnaire | Gestionnaire | Contributeur | Lecteur |
| 05 Rapports, 06 Photos | Chantiers | Lecteur | Lecteur | Contributeur | Contributeur, dépôt seul (voir note) |
| 04, 07 (sans prix), 08 | Chantiers | Gestionnaire | Gestionnaire | Lecteur | Lecteur |
| 11, 12 | Chantiers | Gestionnaire | Gestionnaire | Lecteur | aucun |
| 01 Marchés, 07F Commandes chiffrées, 09 Factures, 10 Situations | Administratif et comptabilité | Lecteur | Gestionnaire | aucun | aucun |

**Note.** Google n'a pas de rôle « dépôt sans lecture ». Un contributeur peut aussi lire et modifier. Le dépôt du Chef se fera donc **par SIGMA**, avec son propre compte et l'autorisation limitée aux fichiers créés par l'application (`drive.file`).

**Autorisations Google.** La lecture des dossiers existants demande une autorisation plus large. Si l'application est déclarée « interne » à Google Workspace SIGNATURE, elle n'a pas besoin de la vérification publique de Google. C'est à confirmer avant le lot D.

Les Conducteurs et les Chefs ne sont **pas** membres des Drives partagés : ils sont invités sur les seuls dossiers de leurs chantiers. Les droits sont retirés à la fin de l'affectation, après validation de la Direction.

## 6. Copilote vocal rapproché des quatre postes

La règle de la décision 86 est conservée : un routeur local d'abord ; les commandes financières restent inactives jusqu'à la résolution de la tâche 7.9 ; rien de refusé n'est transmis à l'IA.

| Poste | Commandes ajoutées (navigation ou saisie, toujours avec confirmation) |
|---|---|
| Chef | « pointage », « tous présents », « rapport du jour » puis dictée, « signaler une panne », « ouvre les plans », « briefing du soir » |
| Conducteur | « avancement à valider », « pointages à valider », « demandes de commande », « planning de la semaine » |
| Secrétaire | « factures à traiter », « échéances administratives », « appels d'offres à rendre » |
| Direction | « à valider », « agenda de la semaine », « appels d'offres à valider » (sans montants tant que la 7.9 est ouverte) |

La voix **ne valide jamais** une facture, une commande, une offre ou un droit : elle ouvre l'écran, et la validation se fait au doigt. Une alerte sécurité dictée rappelle d'appeler d'abord le 112 en cas de danger grave.

## 7. Critères de recette par lot

Tous les lots sont testés dans SIGMA TEST, avec des données fictives, pour les quatre profils et avec « voir comme ».

**A · Socle**
- Une tâche passe par « à prendre », « pris » et « fait », avec une notification à chaque étape.
- L'agenda affiche les vues Jour, Semaine et Mois ; les filtres fonctionnent.
- Un conflit horaire est signalé et rien n'est déplacé tout seul.
- Le Chef ne peut pas créer de rendez-vous : le serveur refuse.
- Chaque action apparaît dans `journal_metier`.

**B · Chef**
- Un pointage se remplit en moins de 30 secondes pour 4 personnes ; le serveur refuse les heures négatives ou un double comptage le même jour.
- Le rapport accepte la dictée et les photos. Les photos stockées n'ont plus de position GPS (vérifié sur le fichier).
- Un signalement sécurité notifie le Conducteur et la Direction en moins d'une minute.
- Le Chef ne voit aucun autre chantier que les siens, et aucun montant (contrôle de toutes les routes).

**C · Conducteur**
- Valider ou renvoyer un avancement ; un renvoi sans motif est refusé.
- Le renvoi d'un pointage fixe une échéance d'un jour ouvré.
- Une demande de commande ne part jamais chez le fournisseur sans la validation de la Direction.
- Le Conducteur ne voit aucune facture, aucun budget, aucune marge.

**D · Documents**
- La création d'un chantier produit 14 dossiers principaux (9 dans le Drive Chantiers, 5 dans le Drive Administratif et comptabilité) et un espace de dépôt par Chef affecté dans 05 et 06 ; les modèles sont identiques avant et après (comparaison).
- Un doublon de nom ou de référence est refusé.
- Les droits proposés n'ont aucun effet avant la validation de la Direction.
- Le Conducteur et le Chef n'ont aucun accès aux dossiers 01, 07F, 09, 10 et 11F, vérifié **dans Google Drive** avec leurs comptes de test ; chaque Chef n'écrit que dans son propre espace de dépôt ; un document classé n'est plus modifiable par le Chef (permissions héritées et individuelles vérifiées).
- Un document non classé ou illisible déposé dans un dossier ouvert au terrain reste invisible pour le terrain jusqu'à sa classification par une personne (V4-R1).
- La recherche ne renvoie rien d'interdit et ne laisse pas deviner son existence.

**E · Appels d'offres**
- Six statuts ; rappels J-7, J-3 et J-1 dans l'agenda.
- Seule la Direction valide ; la Secrétaire ne dépose qu'après validation.
- « Transformer en chantier » crée le chantier et ses 14 dossiers principaux, garde l'appel d'offres et le lien dans les deux sens.

**F · Factures et analytique**
- Réserve de la décision 111 : le Conducteur reçoit un refus (403) sur `/analytique`, `/analytique/pdf` et `/analytique/historique`, y compris avec l'identifiant exact d'une facture (lien direct). Le droit `an_avis` lui est retiré, et aucune exception ne peut le lui rendre.
- Le banc d'essai de la section 3 est réussi.
- Un doublon bloque la validation.
- Une répartition différente de 100 % du HT est refusée.
- Seule la Secrétaire valide ; la Direction lit ; le Conducteur et le Chef reçoivent un refus.
- Un seul fichier dans le Drive pour une facture partagée ; l'analytique est à jour immédiatement après validation.

**G · Direction**
- Indicateurs financiers exacts sur le jeu fictif ; aucune donnée financière en cache.
- Les données disparaissent à la déconnexion ; le mode « écran partagé » masque les montants.
- La tâche 7.9 est close.

## 8. Questions pour le propriétaire

1. Quelle plateforme agréée SIGNATURE utilise-t-elle pour recevoir ses factures électroniques ?
2. Photos de chantier : stockage dans le Drive seulement, ou aussi dans Cloudflare R2 (stockage d'objets, quota gratuit) pour l'affichage rapide ?
3. Agenda commun : rester propre à SIGMA, ou se synchroniser avec Google Agenda ?
4. Validation analytique : la Secrétaire valide les imputations ; la Direction garde-t-elle la validation comptable et l'autorisation de paiement ?
5. Compte prorata : décision distincte, selon votre convention de répartition.

## 9. Version 3

Arborescence Drive harmonisée (07F, 11F), circuits de validation distincts, options de dépôt du Chef et durées de conservation par catégorie : voir `levee-reserves-conception-v3.md`, qui prévaut sur la section 5 de ce document.

## 10. Version 4

Modèle à 14 dossiers, sous-dossiers « Dépôts du chef » (option B), confidentialité des noms, recherches et liens, droits harmonisés des appels d'offres, exception documentée de la Secrétaire, rôles de pikepdf et veraPDF, conservation des sauvegardes, exports et Drive : `levee-reserves-conception-v4.md`, qui prévaut sur les versions antérieures.
