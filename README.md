# WU-Yuhang

Application de powerlifting moderne pour athlètes intermédiaires et avancés.

Le cœur de l'app est un **moteur de programmation** : il génère et ajuste le programme en fonction de la phase nutritionnelle (déficit, maintien, surplus), d'une éventuelle compétition datée, et des performances réellement enregistrées (RPE, e1RM, fatigue).

## Conception du moteur

| Document | Contenu |
|---|---|
| [Spécification du moteur](docs/moteur/specification.md) | Règles complètes : invariants (≤ 4 séries par mouvement principal top set compris, ≤ 3 séries en renforcement), périodisation par blocs, cycles off-season sans semaine de test, rotation des variantes, modulation selon la nutrition, prescription RPE, autorégulation, estimation de l'e1RM, gestion de la fatigue, module compétition, modèle de données, cas de test et programmes de référence |
| [Programme en cours](docs/moteur/programme-actuel.md) | Le programme réel : sèche sans compétition, 2 cycles de 8 semaines à partir du lundi 7 décembre 2026, charges en kg et RPE prévu pour S 170 / B 115 / D 175 |
| [Exemple de préparation de compétition](docs/moteur/exemple-competition.md) | Préparation de 16 semaines (déficit puis compétition) générée avec les mêmes règles, avec les variantes surplus / maintien / sans compétition |

## État

Phase de conception : la logique du moteur est spécifiée (v0.2) et validée par calcul. L'implémentation n'a pas encore commencé.
