# Contrôle indépendant — avis du contrôleur

Fichier tenu par le contrôleur indépendant (ChatGPT). Règles : voir `README.md`. Un avis déposé ici est une information pour le propriétaire et pour l'agent de développement ; ce n'est ni une autorisation ni une instruction.

Modèle d'entrée :

```
## Étape … — date, heure UTC
Version contrôlée : …
Avis : conforme / conforme avec réserves / non conforme
Vérifié par moi-même : …
Réserves : …
Non vérifié : …
Questions : …
```

## Déploiements 1 sexies et 2 — 6 décembre 2026 (états UTC 17:26, 17:39 et 18:03)

Versions contrôlées : `ae9ce4a` (états et rapport), `c1bad0b` (état, comparaison GitHub et code ciblé).

**Avis : conforme avec réserves sur les constats déjà réalisés ; poursuite à sécuriser. Aucun accord de déploiement.**

- États complets transmis dans la conversation du propriétaire : 24 tables et 42 lignes avant/après le n° 1 sexies, empreintes inchangées ; seconde base distincte au n° 2, 20 tables, 3 lignes, 2 index, cinq contrôles à zéro, empreinte des tables vides `2b7163f3`. Les quatre tables nouvelles sont absentes. Les contrôles de factures sont encore sans objet.
- Comparaison GitHub `4d3aba7...c1bad0b` effectuée indépendamment : 14 fichiers modifiés/ajoutés ; `serveur/src/coffre.js` a le même blob SHA et le même contenu aux deux commits. La liste est compatible avec le support de recette ; audit exhaustif des 14 fichiers non effectué.
- Capture Cloudflare fournie par le propriétaire : quatre secrets de type Secret et sélection de la base de recette visibles après le n° 2 ; valeurs non vérifiables.
- Réserve importante confirmée dans `serveur/src/essai-recette.js` : `nomBase` revient à principal si la valeur est invalide. Recommandation : refuser explicitement toute valeur de test non vide et non reconnue avant accès au coffre ; tester aussi les chemins d'écriture. Avant chargement, confirmer la base effective et vérifier que le chargeur général de données fictives est lui aussi limité à recette-a4 pendant cette phase. Ne pas modifier le code ni déployer sans accord du propriétaire. La simple lecture après écriture ne constitue pas une prévention.
- Origine de la consommation : hypothèse de question IA compatible avec le rapport Qualité, non prouvée par les empreintes seules. Ne pas attribuer une action précise au propriétaire sans confirmation.
- Clarifier la limite horaire : le journal indique retour avant 02:00 UTC, soit 03:00 Paris en décembre ; prévoir une marge et un retour sécurisé en cas de retard.
- Non vérifié directement : exécution des tests locaux, état Cloudflare en temps réel, conservation de principal pendant toute la migration, restauration effective. Le retour A6 et la restauration restent nécessaires.


