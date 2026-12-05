# WU-Yuhang

Application de powerlifting moderne pour athlètes intermédiaires et avancés.

Le cœur de l'app est un **moteur de programmation** : il génère et ajuste le programme en fonction de la phase nutritionnelle (déficit, maintien, surplus), d'une éventuelle compétition datée, et des performances réellement enregistrées (RPE, e1RM, fatigue). L'app est entièrement automatisée : l'athlète ouvre l'app, tombe sur sa séance et coche ses séries.

## L'app

| Document | Contenu |
|---|---|
| [Coach Powerlifting](app/README.md) | L'app mobile (`app/`) : elle s'ouvre sur la séance du jour, chaque série se valide d'une coche (faite, au RPE prévu), et la coche lance le chrono du repos prescrit. Autour : inscription, aujourd'hui, programme, progression, historique et profil. Elle s'installe sur l'écran d'accueil et marche sans réseau. Elle fait tourner le moteur tel quel, par un orchestrateur qui enchaîne ses fonctions dans le temps réel (séance du jour, série validée, fin de semaine, fin de cycle, compétition). Avec ses tests : l'orchestrateur seul, la sauvegarde entre plusieurs appareils, puis l'app entière dans un navigateur au format téléphone |

## Conception du moteur

| Document | Contenu |
|---|---|
| [Spécification du moteur](docs/moteur/specification.md) | Règles complètes : invariants (≤ 4 séries par mouvement principal top set compris, ≤ 3 séries en renforcement), périodisation par blocs, cycles off-season sans semaine de test, rotation des variantes, modulation selon la nutrition, prescription RPE, repos prescrits, durée des séances, autorégulation, estimation de l'e1RM et de son incertitude, vitesse de progression prévue et apprise, bilan de cycle, gestion de la fatigue, module compétition, modèle de données, cas de test et programmes de référence |
| [Blocs et templates](docs/moteur/blocs-et-templates.md) | Tous les blocs (calibration, accumulation, transmutation, intensification, deload, réalisation, affûtage, compétition) et les templates 3, 4 et 5 jours, avec les charges calculées pour S 170 / B 115 / D 175, plus la validation en un geste |
| [Tous les cycles](docs/moteur/cycles.md) | Les cycles off-season en sèche, au maintien et en surplus, semaine par semaine, avec le renforcement, les décisions du bilan et le deload repoussé ; les prépas de compétition de 16 semaines et le planificateur de 4 à 24 semaines, pour S 170 / B 115 / D 175 |
| [Progression](docs/moteur/progression.md) | À quelle vitesse un intermédiaire peut progresser selon la recherche, d'où viennent les « 10 kg par bloc », comment le moteur prévoit puis apprend ta vitesse, projections pour S 170 / B 115 / D 175, simulations et audit de cohérence |
| [Audit v0.5](docs/moteur/audit-v05.md) | Audit complet du moteur : pertinence du programme, ce qui n'allait pas et ce qui est corrigé, ce qui reste, et comment progresser plus vite quand c'est trop simple |
| [Audit v0.6](docs/moteur/audit-v06.md) | « On règle tout » : chaque règle de la spécification codée et testée, les angles morts de la v0.5 couverts (incertitude de l'e1RM, poids, séance du jour, douleur, fatigue par lift, compétition…), les règles adoptées ou laissées en option par la simulation, et les limites restantes |
| [Audit v0.7](docs/moteur/audit-v07.md) | Le regard du coach et l'ergonomie : ce que l'audit a mesuré sur le programme (volume, intensité, effort, temps), les quatre manques réglés dans le moteur (repos prescrits, durée réelle des séances, semaine de transition après une compétition, rampe d'échauffement courte), l'app qui s'ouvre sur la séance avec une coche par série et le chrono de repos, et cinq recommandations laissées à la décision de l'athlète |
| [Moteur de référence](docs/moteur/reference/README.md) | Implémentation JavaScript des règles (fonctions pures), ses tests, l'audit de toutes les combinaisons de plans, les simulations de progression, les générateurs des documents et un simulateur interactif |
| [Programme en cours](docs/moteur/programme-actuel.md) | Le programme réel : sèche sans compétition, 2 cycles de 8 semaines à partir du lundi 7 décembre 2026, charges en kg et RPE prévu pour S 170 / B 115 / D 175, calculés avec le moteur (charges des principaux identiques de la v0.4 à la v0.7), avec les échauffements, la série témoin, le check-in en une note, les repos prescrits et la durée de chaque séance |
| [Exemple de préparation de compétition](docs/moteur/exemple-competition.md) | Préparation de 16 semaines (déficit puis compétition) générée avec les mêmes règles, avec les variantes surplus / maintien / sans compétition |

## État

La logique du moteur est spécifiée (v0.7). Un moteur de référence en JavaScript code toutes ses règles, les vérifie par des tests, un audit de toutes les combinaisons de plans et des simulations d'athlètes virtuels, et génère les documents.

L'app mobile est écrite au-dessus de ce moteur (`app/`) et vérifiée de bout en bout dans un navigateur au format téléphone. Il reste à la mettre en ligne (un hébergement statique en HTTPS suffit) et à confronter le moteur à des données réelles : l'app exporte le journal d'entraînement que `calibrate.js` sait rejouer.
