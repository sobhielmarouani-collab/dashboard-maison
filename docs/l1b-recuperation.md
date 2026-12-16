# L1b — fermeture et récupération de SIGMA TEST

Procédure à exécuter uniquement dans une fenêtre autorisée. L1b est préparé en local et aucune opération Cloudflare ne fait partie de sa recette. Référence [plan de sécurisation, R2 et C2](https://github.com/sobhielmarouani-collab/dashboard-maison/blob/recette-sigma-test/docs/plan-securisation-sigma-test.md).

## Identifier la fermeture

Les pages, les fichiers et les routes répondent 503 si la construction, la garde, le mode, la base, la configuration ou l’hôte ne concordent pas. Le programme ignore un événement planifié dans l’état fermé. La réponse publique ne révèle aucune valeur de configuration. L1b ferme le service pour toute présence de la clé IA, même vide. L’autorisation et la vérification d’une séance réelle relèvent de L5. La référence de base portée par cette construction est `principal`. Une version destinée à une autre base doit fixer cette référence à la construction et dans sa configuration approuvée.

## Rétablir après présence d’une clé IA

1. Confirmer l’identité du Worker de TEST et l’autorisation d’intervenir. Relever le statut du service et l’identité de la version, sans afficher de secret ni accéder à PROD.
2. Retirer le secret IA du Worker de TEST selon la procédure autorisée. L3 traite la présence et les exigences de cette clé. Ne pas rétablir le service en changeant le mode, la base, le code actif ou le programme.
3. Vérifier depuis l’adresse de TEST que le service répond de nouveau et que les en-têtes attendus sont présents. Comparer l’empreinte métier sur la même base avec le relevé avant intervention. Si le service reste fermé, vérifier le marqueur, le mode exact, la base, l’origine et les liaisons. Une incohérence reste un motif d’arrêt.
4. Consigner l’événement, l’heure, la version, le résultat de la reprise et la comparaison d’empreinte au journal de recette.

## Rapports CSP

La route répond 204 aux rapports POST après contrôle initial et n’analyse ni ne journalise le corps. Chaque isolat écrit au maximum dix lignes de rapport par minute UTC. Ce plafond local ne s’additionne pas en un plafond global entre isolats. Les en-têtes des pages et le calcul des empreintes sont vérifiés dans le banc local. La connexion Google et les restrictions de navigateur restent à vérifier dans la fenêtre prévue par le plan.
