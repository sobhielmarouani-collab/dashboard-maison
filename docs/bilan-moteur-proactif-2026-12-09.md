# Bilan du moteur proactif — observation du 2 au 8 décembre 2026

Rédigé le 9 décembre 2026, d'après les relevés faits par le propriétaire dans SIGMA PRODUCTION (Réglages → Consommation et coûts SIGMA, vers 11 h, heure de Paris), le contrôle indépendant du contrôleur externe et les rapports des agents Maintenance, Qualité et Sécurité, qui ont lu le code de production `4d3aba7`. Aucune modification de code, de réglage ni aucun déploiement.

## Conclusion

1. **Le moteur programmé est fiable** : 20 briefings prévus, 20 réussis. Aucun oubli, doublon, erreur, interruption ni reprise, et aucun retard mesurable.
2. **Mais aucun briefing n'a été rédigé par l'IA.** Les 20 ont été rédigés « par règles », alors que l'IA a été appelée et facturée environ 27 fois en décembre. Ses réponses ont toutes été rejetées comme « vides ». C'est le défaut P8 (tâche 2.6), qui se révèle **systématique**. Le coût est minime (0,02 $), mais le service attendu, un briefing rédigé et hiérarchisé, n'est pas rendu.
3. **Avis** :
   - maintien du moteur en production : favorable ;
   - maintien de l'offre gratuite de Cloudflare : favorable ;
   - réserve principale : la cause du rejet des réponses de l'IA doit être établie, par les journaux, avant toute correction ; cette correction reste soumise à l'accord du propriétaire.

## Chiffres relevés

| Indicateur | Valeur |
|---|---|
| Briefings prévus / réussis (7 jours glissants) | 20 / 20 (100 %) |
| Dont rédigés par l'IA | **0** (tous par règles) |
| Déjà prêts à l'heure prévue, erreurs, interruptions, reprises, oublis, doublons | 0 |
| Durée moyenne / maximale | 6,3 s / 9,9 s |
| Retard moyen / maximal | 0 min / 0 min |
| Consommation de décembre | 27 appels « briefing », 2 appels à Sigma, 0 facture, 3 952 caractères de voix ; coût estimé 0,02 $, prévision du mois 0,07 $ |
| Novembre | 4 appels « briefing », 0,00 $ |
| Cloudflare | offre gratuite ; 0,5 Mo stockés ; coût réel facturé « non disponible » (estimations seulement) ; aucun seuil d'alerte réglé |

## Réponses aux neuf points du contrôle indépendant

**1. Période couverte.**
- Le bilan est une fenêtre glissante de 7 jours qui se termine au moment du relevé. Il couvrait les passages postérieurs au 2 décembre, 11 h (heure de Paris), donc **du 3 au 9 décembre**, et non du 2 au 8.
- Les briefings ne sont prévus que du lundi au vendredi, hors jours fériés : 5 jours (3, 4, 7, 8 et 9 décembre) × 4 profils = 20.
- **Le 2 décembre n'est pas couvert par ce relevé.** Pour couvrir exactement la période d'observation, il aurait fallu relever le 8 décembre au soir.

**2. Aucun briefing rédigé par l'IA.**
- La consommation « briefing » est notée dès que l'IA a répondu sans erreur, puis le texte est rejeté s'il fait moins de 40 caractères (`proactif.js`, lignes 280 à 283). Le serveur rédige alors par règles et écrit au journal « Briefing : rédaction par règles — réponse vide ».
- Une erreur d'appel ne serait jamais comptée : clé refusée, modèle inconnu, panne ou délai dépassé (un délai dépassé durerait d'ailleurs 25 à 50 s, pas 4 à 10 s).
- Les 27 appels comptés ont donc tous reçu une réponse sans texte utilisable. C'est vérifié en local avec une IA simulée.
- Hypothèse la plus probable : le modèle consacre toute sa réponse à son raisonnement et atteint la limite de 700 unités sans produire de texte. La demande de briefing ne fixe pas le niveau de raisonnement, contrairement à celle de l'assistant. Le coût observé est cohérent avec des réponses d'environ 700 unités.
- Autre hypothèse : un refus du modèle.
- **Pour trancher, sans rien modifier** : lire dans les journaux Cloudflare le motif écrit après « Briefing : rédaction par règles — », et dans la console du fournisseur d'IA le nombre d'unités de sortie par appel (environ 700, ou presque rien).

**3. Qualité et personnalisation.** Rejouées en local avec des données fictives, les rédactions par règles sont correctes sur le fond : prénom, chantiers du profil, aucune rubrique vide, rien d'inventé. Elles sont médiocres à l'écoute :
- trop longues pour la Direction (environ 250 mots, soit 1 min 45 à voix haute) ;
- énumérations sans regroupement ;
- majuscules lues telles quelles ;
- priorités recopiées mot pour mot ;
- très minces pour la Secrétaire (74 mots).

L'auteur du briefing (IA ou règles) n'est affiché nulle part pour l'utilisateur. La qualité des briefings par l'IA ne peut pas être jugée tant qu'aucun n'a été produit.

**4. 27 dans le mois contre 20 dans le bilan.**
- Les 27 sont tous les appels à l'IA du 1er au 9 décembre : programmés, demandés à l'ouverture de l'accueil ou refaits.
- Les 20 sont les seuls passages programmés réussis de la fenêtre.
- L'écart de 7 comprend les 4 passages du 2 décembre, puis environ 3 briefings du 1er décembre ou demandés à la main.

**5. Précision des retards.**
- Le retard est calculé ainsi : minute de début du passage, à l'heure de Paris et tronquée, moins la minute prévue. Il ne compte pas la durée de rédaction et peut perdre jusqu'à 59 s.
- Le déclencheur passe toutes les 5 minutes, une personne par passage. Une heure qui n'est pas un multiple de 5, ou deux personnes à la même heure, donneraient mécaniquement 1 à 5 minutes de retard.
- Avec les horaires actuels (6 h 00, 6 h 15, 6 h 30, 7 h 30), « 0 min » signifie un départ dans la minute prévue.

**6. Essais d'interruption, de reprise et d'échec.** Ils sont à faire plus tard, dans SIGMA TEST ou en local seulement, avec l'IA simulée (tâches 1.21 et 1.22). Liste proposée par l'agent Sécurité :
- réponse vide, raisonnement seul, refus, réponse coupée ;
- délai dépassé, panne ;
- passage interrompu puis repris, trois essais au plus ;
- échec puis réussite sans doublon ;
- traitement désactivé ;
- réglage de base inconnu ;
- droits par profil ;
- objet de mail piégé ;
- seuil d'alerte franchi.

**7. Limites de Cloudflare.**
- Aucun indice de dépassement : aucune interruption, et les 6 s mesurées sont surtout de l'attente de l'IA, non du calcul (limite de 10 ms de calcul par exécution du déclencheur sur l'offre gratuite).
- Stockage : 0,5 Mo, très loin de la limite.
- Pour confirmer, à relever par le propriétaire sur le Worker `assistant-dashboard-travail` :
  - les métriques : erreurs « Exceeded CPU » ou « Exceeded resources » ;
  - le statut des passages programmés sur 7 jours ;
  - l'utilisation des Durable Objects.
- Les limites chiffrées de l'offre gratuite sont à confirmer dans la documentation de Cloudflare.

**8. Seuil d'alerte mensuel.**
- Le réglage existe déjà : la Direction le saisit dans la page Consommation, et aucun développement n'est nécessaire pour le régler.
- Son seul effet est une phrase d'alerte dans cette page : il ne bloque rien et n'envoie aucune notification.
- Valeur raisonnable, en étude : 1 à 2 $ par mois, soit 15 à 30 fois la prévision actuelle.
- La vraie barrière serait un plafond de dépense chez le fournisseur d'IA. Le coût affiché reste une estimation, calculée sur les tarifs relevés le 1er décembre.

**9. Défaut d'affichage de la colonne de droite**, reproduit en local aux tailles 1920×1080, 1366×768, 1280×800 et téléphone :
- la liste « Derniers passages » (`#co-prog`) impose sa largeur minimale (416 px pour 374 px utiles), à cause des adresses complètes sur une ligne ;
- toute la carte s'élargit, ce qui provoque un défilement horizontal de 42 px et coupe les valeurs alignées à droite (oubliés et doublons, durées, retards, étiquettes « Fait ») ;
- des adresses plus longues aggravent le défaut.

Défaut mineur relevé au passage : « 6 briefings prévus n'ont pas été préparé » (accord manquant, `conso.js`, ligne 70).

## Sécurité et données

- Pas de faille de droits : chaque briefing est rédigé avec le compte de la personne servie, sans mélange entre profils.
- Données envoyées à l'IA sans être strictement nécessaires :
  - expéditeurs et objets d'au plus 8 mails non lus, balisés « non fiables » ;
  - noms des personnes à qui des tâches sont confiées ;
  - 1 500 caractères du briefing de la veille.
- Le passage aux règles est silencieux : la Direction ne voit ni l'appel payé pour rien, ni sa cause, ni un éventuel refus du modèle.

## Suites proposées (aucune n'est autorisée ici)

Elles sont inscrites au tableau de suivi :
- 2.6 : établir la cause par les journaux, puis proposer une correction ;
- 2.7 : afficher l'auteur et la cause d'un passage aux règles ;
- 2.8 : améliorer la rédaction par règles ;
- 2.9 : seuil d'alerte et plafond de dépense ;
- 2.10 : essais d'échec et de reprise dans SIGMA TEST, avec l'IA simulée ;
- 2.11 : défaut d'affichage de « Consommation et coûts » et accord grammatical ;
- 2.12 : réduire les données envoyées à l'IA.

## Complément du 9 décembre, 11 h 40 — cause établie et suite décidée

- **Relevés du propriétaire** :
  - journaux Cloudflare de la production : les 4 passages du 9 décembre (06 h 00, 06 h 15, 06 h 30, 07 h 30) ont le même motif, « Briefing : rédaction par règles — réponse vide » ;
  - console Anthropic, clé de production, journée du 9 décembre : 7 296 unités en entrée et **2 800 en sortie, soit 700 par briefing**.
- **Cause** : Claude Haiku 5.5 réfléchit par défaut, et sa réflexion compte dans `max_tokens`, fixé à 700 pour les briefings. La limite est atteinte avant tout texte. La documentation d'Anthropic décrit ce cas.
  - Restent à prouver : le motif d'arrêt (`stop_reason`) et les types de blocs, que SIGMA ne journalise pas.
- **Étude de correction** : `protocole-briefing-ia.md`. Option A (réflexion désactivée) recommandée, option D (effort « low », 2 048) en repli ; protocole de 8 appels réels sur des bases fictives dédiées.
- **Décision du propriétaire** :
  - les briefings automatiques ne sont pas indispensables : **pause** par le réglage existant, sans modification du code (tâche 2.13) ;
  - le moteur, les horaires, les historiques et les briefings à la demande sont conservés ;
  - la correction est reportée et sera reprise avec SIGMA BRAIN.
