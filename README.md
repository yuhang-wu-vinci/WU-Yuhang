# WU-Yuhang

Application de powerlifting moderne pour athlètes intermédiaires et avancés.

Le cœur de l'app est un **moteur de programmation** : il génère et ajuste le programme en fonction de la phase nutritionnelle (déficit, maintien, surplus), d'une éventuelle compétition datée, et des performances réellement enregistrées (RPE, e1RM, fatigue).

## Conception du moteur

| Document | Contenu |
|---|---|
| [Spécification du moteur](docs/moteur/specification.md) | Règles complètes : invariants (≤ 4 séries par mouvement principal top set compris, ≤ 3 séries en renforcement), périodisation par blocs, planificateur, modulation selon la nutrition, prescription RPE, autorégulation, estimation de l'e1RM, gestion de la fatigue, module compétition, modèle de données et cas de test |
| [Exemple de programme](docs/moteur/exemple-programme.md) | Programme complet de 16 semaines (déficit puis compétition) généré avec ces règles pour S 170 / B 115 / D 175, avec les variantes surplus / maintien / sans compétition |

## État

Phase de conception : la logique du moteur est spécifiée et validée par calcul. L'implémentation n'a pas encore commencé.
