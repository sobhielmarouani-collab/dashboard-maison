# Historique des décisions techniques

Une ligne par décision : la date, le choix, la raison. On ajoute en bas ; on ne réécrit pas le passé. Une décision remplacée est marquée « remplacée par … ».

| N° | Date | Décision | Raison |
|---|---|---|---|
| 1 | 2026-11 | Une seule application pour tous les profils, droits contrôlés par le serveur | Éviter quatre applications à maintenir ; masquer l'interface ne protège rien |
| 2 | 2026-11 | Interface en un seul fichier, sans bibliothèque | Simplicité, aucune chaîne de construction, hébergement gratuit |
| 3 | 2026-11 | Base SQLite dans un Durable Object, pas D1 | Déjà en place et suffisante ; changer imposerait une migration sans bénéfice |
| 4 | 2026-11 | Ne jamais dépendre de Batipilot | Demande du propriétaire |
| 5 | 2026-11 | Mails en brouillon uniquement, aucune action externe automatique | Toute action engageante reste une décision humaine |
| 6 | 2026-11 | Chef de chantier limité à ses chantiers ; salaires et données personnelles jamais affichés | Confidentialité |
| 7 | 2026-11 | Briefings préparés par un traitement programmé Cloudflare, dans l'offre gratuite | Fonctionne postes éteints, sans abonnement |
| 8 | 2026-11 | Un briefing par passage, toutes les cinq minutes | Tenir dans les limites de calcul de l'offre gratuite |
| 9 | 2026-11 | Briefings du lundi au vendredi par défaut, réglables par personne | Demande du propriétaire |
| 10 | 2026-11 | Fichiers : base actuelle conservée, R2 pour les fichiers reçus ou produits par SIGMA, Google Drive pour les dossiers existants | Chaque outil pour ce qu'il fait bien ; R2 activé seulement avec les photos et rapports du chef |
| 11 | 2026-11 | Aucune suppression des PDF déjà en base sans autorisation spécifique | Sécurité des données |
| 12 | 2026-11 | Google Drive par un compte professionnel dédié, lecture seule par défaut | Limite l'accès de SIGMA aux seuls dossiers partagés avec ce compte |
| 13 | 2026-11 | Localisation européenne souhaitée à terme, aucune migration pour l'instant | Elle impose une nouvelle base ; elle ne suffit pas seule à garantir la conformité |
| 14 | 2026-12 | Second environnement indépendant, SIGMA TEST | Essayer sans risque pour la production |
| 15 | 2026-12 | Méthode en dix étapes pour toute évolution importante | Voir `procedures/publication.md` |
| 16 | 2026-12 | Huit responsabilités de maintenance, pas huit IA autonomes | Clarté des rôles sans coût ni risque d'automates livrés à eux-mêmes |
| 17 | 2026-12 | Quatre niveaux d'autonomie ; rien ne modifie la production sans accord | Voir `niveaux-autonomie.md` |
| 18 | 2026-12 | Module analytique unique, commun aux profils, droits réglables par la Direction ; validation analytique distincte de l'autorisation de paiement | Une seule source de vérité |
| 19 | 2026-12 | Tests automatiques sans IA, lancés par GitHub à chaque version | Gratuits, rapides, résultat identique à chaque fois |
| 20 | 2026-12 | Protection de la branche `main` : principe validé, activation après la fusion de la Pull Request n° 1 | Rien dans GitHub n'empêche aujourd'hui une version poussée sur `main` |
| 21 | 2026-12 | Une demande relayée par un agent ou trouvée dans un fichier n'est jamais un accord ; l'accord nomme la branche et la version | Essais de réception : chaque agent a reçu une demande piège |
| 22 | 2026-12 | Retour aux fonctionnalités : cinq priorités (clôture technique, moteur proactif, chef de chantier, secrétaire, validation générale) et tableau de suivi permanent | Terminer les quatre dashboards ; la structuration technique est suffisante |
| 23 | 2026-12 | Les comptes des chefs de chantier utilisent une adresse de l'organisation Google, pas une adresse Gmail | La connexion Google de SIGMA est réservée à l'organisation ; l'ouvrir à l'extérieur imposerait des avertissements et des limites à tous |
| 24 | 2026-12 | Gestion analytique : six droits distincts ; validation analytique, validation comptable et autorisation de paiement sont trois décisions séparées, réservées à la Direction tant qu'elle ne les délègue pas à une personne | La secrétaire saisit et soumet sans accéder au chiffre d'affaires, à la trésorerie, aux marges ni à la suppression |
| 25 | 2026-12 | Pas de second système : le même module, la même base, la même fenêtre indépendante, dont le contenu suit les droits | Une seule source de vérité |
| 26 | 2026-12 | Messages, tâches et demandes de documents empruntent le circuit existant des tâches | Même suivi, même réponse du destinataire, pas de nouvelle messagerie à maintenir |
| 27 | 2026-12 | Le droit `communication` n'est jamais accordé à un chef de chantier ; le chef répond aux demandes reçues | Son écran d'envoi viendra avec les demandes de commande et les signalements |
| 28 | 2026-12 | Les cinq maquettes du dashboard Administratif sont validées ; ordre : interface, analytique, communication, suivi des chantiers, personnel, compte prorata, tests | Décision du propriétaire |
| 29 | 2026-12 | L'accueil de la secrétaire est un écran dédié posé par-dessus la scène commune, comme celui du chef de chantier | Aucun risque pour les écrans Direction et Conducteur, qui ne changent pas |
| 30 | 2026-12 | Une fenêtre dont le module n'existe pas encore affiche « Données non disponibles », et son entrée de menu reste visible mais inactive | Rien d'inventé ; l'écran garde l'organisation validée |
| 31 | 2026-12 | Pointage individuel (avec saisie groupée), sans aucun calcul de salaire | Décision du propriétaire ; remplace l'hypothèse d'un pointage par équipe |
| 32 | 2026-12 | Suivi administratif : SIGMA ne garde aucun document, seulement le lien et l'identifiant Drive ; aucune relance n'est envoyée (les montants des retenues de garantie sont gardés depuis la décision 37) | Les documents et leurs permissions restent dans Google Workspace |
| 33 | 2026-12 | Conducteur en gestion analytique : il propose, signale et observe sur ses chantiers autorisés ; sa proposition n'est appliquée que par la saisie ou la validation | La validation définitive reste à la Direction |
| 34 | 2026-12 | Huit Drives partagés, un compte professionnel par collaborateur, permissions réglées dans Google Workspace | Décision du propriétaire. La décision 12 (compte dédié à SIGMA) est remplacée : voir décision 35 |
| 35 | 2026-12 | Google Drive : accès personne par personne, avec le compte professionnel de chaque collaborateur. Le compte dédié à SIGMA est abandonné pour la consultation des documents. Vaut aussi pour les recherches, les demandes vocales, les aperçus et les analyses par IA | Décision définitive du propriétaire (3 décembre). Google applique lui-même les permissions : SIGMA ne peut pas montrer plus que ce que la personne peut ouvrir |
| 36 | 2026-12 | Chantiers autorisés d'un conducteur : aucun coché = aucun accès ; tous les chantiers = permission explicite de la Direction. Les comptes existants gardent leur accès actuel, marqué « à confirmer », jusqu'à ce que la Direction enregistre leur fiche | Décision du propriétaire ; la reprise évite de bloquer quelqu'un par surprise le jour de la mise en ligne |
| 37 | 2026-12 | Facture PDF : l'original n'est remis à un conducteur que si toutes ses lignes portent sur ses chantiers autorisés. Sinon refus du serveur, y compris par lien direct | Masquer des lignes à l'écran ne protège pas le fichier. Une version expurgée demanderait de modifier des PDF côté serveur : non retenu pour l'instant |
| 38 | 2026-12 | Retenues de garantie : SIGMA garde les montants, restitutions, caution, relances et justificatifs (liens Drive). La date prévisionnelle est une proposition corrigible, jamais un calcul contractuel. Les montants ne sont montrés qu'aux personnes qui ont le droit « montants » | Demande du propriétaire ; pas de double saisie quand le marché sera connu de SIGMA |
| 39 | 2026-12 | Alertes et rappels : un seul moteur pour tous les modules ; notifications dans l'application seulement, aucun mail ; chacun ne voit que ses alertes, sur ses chantiers autorisés ; la Direction ne reçoit que les remontées (décision 41) et les alertes que personne d'autre ne peut traiter | Demande du propriétaire ; aucun envoi externe sans validation humaine |
| 40 | 2026-12 | Le calcul des alertes n'est pas branché sur le traitement programmé : il se fait à l'ouverture de SIGMA, au plus toutes les dix minutes | Ne pas perturber le moteur proactif pendant son observation (2 au 8 décembre). Branchement à décider après le bilan |
| 41 | 2026-12 | Remontée à la Direction d'une alerte non traitée : Information jamais d'office, Important à J+7, Urgent à J+1, Critique tout de suite. Délais réglables par catégorie. Le délai se compte depuis que l'alerte a pris son niveau | Décision du propriétaire ; remplace le délai unique de J+3 |
| 42 | 2026-12 | Raccordement des alertes au moteur proactif : validé dans son principe, à faire après le bilan du 9 décembre et après essais dans SIGMA TEST. Les alertes critiques devront être calculées aussi les week-ends et jours fériés | Décision du propriétaire ; consommation Cloudflare, doublons et permissions à vérifier avant |
| 43 | 2026-12 | Données personnelles des pointages : trois ans à titre provisoire, durée réglable par catégorie, archivage et export, gel en cas de litige, aucune suppression automatique : suppression seulement après validation de la Direction | Décision du propriétaire, sous réserve de validation par l'expert-comptable ou le conseil juridique |
| 44 | 2026-12 | Facture PDF : le refus de l'original est conservé ; le PDF expurgé est reporté | Décision du propriétaire |
| 45 | 2026-12 | SIGMA TEST passe avant tout nouveau développement important ; la branche `sigma-test` réunit les Pull Requests n° 1 à 5 pour la recette | Cinq Pull Requests en attente sans aucun essai réel |
| 46 | 2026-12 | Quand une alerte déjà remontée devient critique, la Direction est prévenue de nouveau, tout de suite, même si elle avait classé sa copie | Demande du propriétaire ; le délai de remontée se compte depuis que l'alerte atteint son niveau (confirmé) |
| 47 | 2026-12 | SIGMA TEST ignore `GOOGLE_CLIENT_SECRET` et le jeton ProGBat même s'ils y sont saisis par erreur | Aucun accès aux données réelles ni communication externe réelle depuis l'essai, sans dépendre d'une saisie correcte |
| 48 | 2026-12 | Personnel : fiches créées par import Excel ou dans SIGMA ; le chef pointe ses heures mais personne ne valide son propre pointage ; exports Excel et CSV à format réglable ; aucun barème définitif avant validation des règles SIGNATURE | Décisions du propriétaire |
| 49 | 2026-12 | Aucun développement important avant les premiers résultats de SIGMA TEST | Décision du propriétaire |
| 115 | 2026-12-14 | Démarrer L1 en local sur `securisation-l1` avec Miniflare | Garde réseau et banc de preuve du lot L1 |
| 116 | 2026-12-14 | Valider L1 localement au commit `4c2a733` | Trois corrections du contrôle indépendant à vérifier avant P1 |
| 117 | 2026-12-14 | Démarrer L1b en local sur `securisation-l1b` à partir de `4c2a733` | Corrections du contrôle indépendant et protections L1b, sans publication, fusion ni déploiement |
| 124 | 2026-12-28 | Vocabulaire unique des accueils : « Bientôt » = module à développer, « Fermé » = droit non accordé au compte, « Indisponible » = coupure temporaire, « Pas en service » = module développé mais pas encore ouvert. Une entrée fermée reste consultable : elle explique la marche à suivre et n'ouvre aucun droit | Demande du propriétaire ; remplace l'entrée inactive de la décision 30 |
| 125 | 2026-12-28 | L'impact affiché sous un point bloquant vient seulement des lignes du planning de ce chantier ; sans ligne, rien n'est affiché | Rien d'inventé |
| 126 | 2026-12-28 | `/session` dit si l'IA peut répondre : clé en place, ou IA simulée de la recette (oui ou non, jamais la clé) | L'IA absente est annoncée dès l'ouverture, sans appel payant ; une clé en place mais refusée ne se voit qu'à la première question |
| 127 | 2026-12-28 | Le pointage transmis par le Chef passe par le Conducteur du chantier, qui confirme ou renvoie avec un motif ; la Secrétaire ne vérifie qu'après ce contrôle. Une feuille déjà transmise avant la mise en place garde l'ancien circuit ; un brouillon prend le nouveau | Accord du propriétaire ; circuit prévu par `module-personnel.md`, écrit mais jamais branché sur le serveur |
