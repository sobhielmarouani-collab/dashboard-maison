# Liste du jour J : mise en service de SIGMA

Complète `publication.md` (règles et commandes) et `retour-arriere.md`. « Vous » : le propriétaire. « Claude » : l'agent, jamais sans l'accord écrit de l'étape prévue.

## La veille (tout préparer, sans rien changer en ligne)

- [ ] **Claude** : Relecture indépendante de la version, contrôles au vert, répétition refaite sur des données fictives. Vous recevez le nom exact de la version.
- [ ] **Vous** : Console Google, identifiant de connexion de SIGMA, « Origines JavaScript autorisées » : ajoutez l'adresse du serveur, celle affichée dans « Réglages », « Adresse du serveur ». Sans cela, la page d'urgence ne laisse entrer personne.
- [ ] **Vous** : Console Google, « Audience » : l'état doit être « Interne » ou « En production », pas « Test ». En « Test », les boîtes mail se délient au bout de sept jours.
- [ ] **Vous** : Liste des personnes : adresse Google, profil, et chantiers autorisés pour chaque conducteur.
- [ ] **Vous** : Choisissez une heure après 10 h, quand les briefings du matin sont passés, et prévenez l'équipe : personne ne saisit pendant l'opération.

## Le jour J : la mise en ligne (dans cet ordre)

- [ ] **Vous** : Sauvegarde : page « sauvegarde.html » de SIGMA, « Créer une sauvegarde », puis « Vérifier une sauvegarde » avec le fichier obtenu. Gardez le fichier et la phrase secrète à deux endroits différents.
- [ ] **Vous** : Écrivez votre accord : « oui, mets en production la version [nom exact] de la branche sigma-test ».
- [ ] **Claude** : Point de retour créé sur la version en ligne, puis publication. Ne touchez à aucun compte avant mon signal.
- [ ] **Claude** : Contrôle de la page et du serveur : même version des deux côtés, modules de chantier fermés, page d'urgence présente. Je vous donne le signal.

## Le jour J : vos vérifications (environ une demi-heure)

- [ ] **Vous** : Fermez puis rouvrez SIGMA (ou touche F5). Vos chantiers, vos factures, votre agenda et vos mails sont là ; comparez trois montants que vous connaissez.
- [ ] **Vous** : « Gérer les comptes » : ouvrez chaque conducteur et chaque secrétaire marqué « à configurer », choisissez ses droits et ses chantiers, enregistrez.
- [ ] **Vous** : Une secrétaire puis un conducteur se connectent : chacun voit seulement les rubriques et les montants qui le concernent, ouvre ses mails, et voit un brouillon arriver dans Gmail. Un conducteur garde la liste commune des chantiers et des livraisons ; ses chantiers autorisés limitent les factures, les pièces et les alertes.
- [ ] **Vous** : Connectez-vous sur un deuxième appareil, puis « Réglages », « Fermer mes autres connexions » : rechargez le deuxième, il doit redemander la connexion.
- [ ] **Vous** : Ouvrez la page d'urgence (adresse du serveur suivie de /urgence), connectez-vous. Si la liste propose un compte « déjà désactivé, accès Google gardé », confirmez-le : son accès est effacé, sa fiche ne change pas. Ne choisissez aucun autre compte, puis déconnectez-vous.

## La première semaine

- [ ] **Vous** : Une sauvegarde vérifiée chaque vendredi. Notez toute lenteur ou tout refus : l'offre gratuite de Cloudflare a des limites, à surveiller sur les factures et la sauvegarde.
- [ ] **Claude** : Bilan, corrections, puis ouverture des modules de chantier avec un accord séparé.

## Revenir en arrière tout de suite si

- Quelqu'un voit des données qui ne sont pas pour lui.
- Un montant ou un chantier manque ou a changé.
- Vous ne pouvez plus vous connecter, ou plus gérer les comptes, après 30 minutes.

Écrivez « oui, reviens à la version précédente ». Les données restent. Jusqu'à la fin du retour, ne modifiez aucun compte.

## Ce qui reste fermé

Pas encore ouverts ce jour-là : pointages, rapports, signalements et avancement de chantier ; Personnel et Appels d'offres de la secrétaire ; photo, commande et briefing du soir du chef.

La fenêtre Facturation s'ouvre à la secrétaire dès la mise en ligne, sans aucun montant. Pour qu'elle voie les sommes et prépare les relances, la direction coche « Montants » sur sa fiche, dans « Gérer les comptes et les profils ».
