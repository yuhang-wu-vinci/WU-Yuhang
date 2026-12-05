# Moteur de programmation powerlifting — Spécification v0.7

> **Statut** : conception. Ce document décrit *la logique* du moteur : règles, formules, tables, algorithmes et invariants. Il est volontairement indépendant du langage et du framework. Depuis la v0.6, toutes ses règles de calcul sont codées dans le moteur de référence, et vérifiées par ses tests et son audit (ci-dessous).
>
> **Public visé** : athlètes intermédiaires, avancés et élite, en raw/classic, avec les règles IPF (FFForce) par défaut.
>
> **Programmes calculés avec ces règles** :
>
> - [`blocs-et-templates.md`](./blocs-et-templates.md) : tous les blocs et les templates 3, 4 et 5 jours, avec leurs charges pour S 170 / B 115 / D 175 ;
> - [`cycles.md`](./cycles.md) : tous les cycles, en sèche, au maintien et en surplus, semaine par semaine (même base) ;
> - [`programme-actuel.md`](./programme-actuel.md) : le programme en cours, en sèche et sans compétition (même base) ;
> - [`exemple-competition.md`](./exemple-competition.md) : une préparation de compétition sur 16 semaines (même base) ;
> - [`progression.md`](./progression.md) : vitesses de progression réalistes, projections, simulations et audit du moteur ;
> - [`audit-v05.md`](./audit-v05.md) : audit complet du moteur v0.5, ce qui a été corrigé et ce qui reste ;
> - [`audit-v06.md`](./audit-v06.md) : ce que la v0.6 a réglé, les résultats des simulations (règles adoptées ou laissées en option) et les limites restantes ;
> - [`audit-v07.md`](./audit-v07.md) : audit de coach du programme et audit d'ergonomie de l'app, ce que la v0.7 a réglé (repos, durées, échauffements, après-compétition, séance en une coche par série) et les recommandations laissées à ta décision.
>
> **Moteur de référence** : [`reference/engine.js`](./reference/engine.js) implémente en JavaScript les règles de prescription, de planification, de progression et de validation (fonctions pures, sans dépendance). [`reference/test.js`](./reference/test.js) vérifie les tableaux publiés et les cas de test du §16 ; [`reference/audit.js`](./reference/audit.js) vérifie les invariants sur toutes les combinaisons de plans ; [`reference/simulate.js`](./reference/simulate.js) simule des athlètes virtuels ; [`reference/gen-catalog.js`](./reference/gen-catalog.js), [`reference/gen-cycles.js`](./reference/gen-cycles.js) et [`reference/gen-progression.js`](./reference/gen-progression.js) régénèrent le catalogue des blocs, les cycles et le document de progression ; [`reference/gen-percentiles.js`](./reference/gen-percentiles.js) régénère la table des percentiles (§6.4) ; [`reference/calibrate.js`](./reference/calibrate.js) rejoue un journal d'entraînement (§15.1), par exemple [`reference/exemple-journal.json`](./reference/exemple-journal.json).
>
> **Nouveautés de la v0.7** : le moteur prescrit aussi le temps, plus seulement la charge ([audit v0.7](./audit-v07.md)).
>
> - **Repos prescrits** série par série, selon le type de série, son RPE et le lift, avec un réglage courts, normaux ou longs (§9.8).
> - **Durée d'une séance** calculée sur son déroulé réel (exécution, repos, échauffements générés), et rythme de l'athlète appris séance après séance ; « manque de temps » coupe sur cette durée (§14).
> - **Rampe d'échauffement courte** pour les séries qui ne sont pas un top set : Technique, deload, % de l'ouverture (§9.6).
> - **Semaine de transition** après une compétition ou un test de max (§13.6).
> - **Une coche par série** : la coche vaut « comme prévu » et lance le repos ; le renforcement se coche série par série (§9.7, §10.5).
> - **Tests** T100 à T105 (§16) ; décisions de la v0.7 (§18.6).
>
> **Nouveautés de la v0.6** : tout ce que la spécification décrit est codé et testé dans le moteur de référence, et chaque angle mort de la v0.5 a reçu une règle ([audit v0.6](./audit-v06.md)).
>
> - **Poids et phases** : tendance du poids et déficit agressif mesuré (§8.2, §8.3) ; F4 tiré de la courbe de poids (§12.1) ; projection de pesée et score IPF GL (§8.4) ; seul l'athlète change de phase, le moteur ne propose ni fin de sèche ni diet break (§8.5, §12.2) ; calendrier : examens, voyages, vacances (§7.10).
> - **Séance du jour** : check-in en une note, et série témoin qui prime sur la note (§10.1, §10.2) ; règles d'arrêt (§10.4) ; douleur et substitution, avec retour par paliers (§12.4) ; technique dégradée (§10.6).
> - **Semaine** : décision hebdomadaire et deload réactif (§12.2) ; fatigue par lift et deload partiel (§12.6) ; cas limites (§14).
> - **Charges** : échauffements générés (§9.6) ; buffer des back-offs appris (§9.3) ; courbe reps-% personnelle (§11.5) ; double progression du renforcement et tractions sans lest (§9.7) ; incrément par lift (§9.5) ; option VBT (§11.6).
> - **Variantes** : lift prioritaire détecté sur les ratios, la progression et les percentiles OpenPowerlifting (§6.4) ; rotation complète (§5.6) ; point de blocage (§10.7) ; variantes filtrées par le matériel déclaré (§4.1, §5.3).
> - **Compétition** : mock meet, contrôle de l'ouverture, essais en direct, échauffement du jour J (§13.2 à §13.4) ; compétitions d'entraînement et test de max (§13.5) ; réponse à l'affûtage apprise, en option (§13.3).
> - **Incertitude et données réelles** : e1RM donné avec sa fourchette par un filtre de Kalman, en mode auto (§11.9) ; fiabilité du RPE, en option (§11.9) ; versionnage des règles, journal d'entraînement et `calibrate.js` (§15.1).
> - **Tests** T44 à T99 (§16) ; décisions de la v0.6 (§18.5).
>
> **Nouveautés de la v0.5** : « de combien ? » après « plus facile » ou « plus dur », et écart confirmé lissé avec l'α normal (§10.5, §11.3) ; « comme prévu » à une charge modifiée compté comme une mesure (§10.2, §11.3) ; premier bilan sans apprentissage de la vitesse (§11.3, §12.3) ; ratios des variantes appris (§11.4) ; série du lift prioritaire reportée sur un créneau qui n'est pas à 4 (§6.4, §7.4) ; planificateur à répartition bornée et exception d'INV-08 pour les prépas courtes (§2, §7.5) ; signaux et score de fatigue, deload repoussé, dans le moteur de référence (§7.7, §12.1, §12.2) ; seuils de F1 unifiés (§12.1) ; tests T37 à T43 (§16) ; décisions de la v0.5 (§18.4).
>
> **Nouveautés de la v0.4** : une seule vitesse de progression `g`, positive aussi en sèche, apprise pour chaque athlète et chaque lift, avec détection de tendance (§11.3) ; projections (§11.7) et simulations (§11.8) ; bilan de cycle d'un single de contrôle au suivant (§12.3) ; volume adaptatif étendu au deadlift (§7.4) ; semaine d'introduction qui remplace la 1re semaine au lieu de s'ajouter (§7.2) ; arrondi vers le bas des charges plafonnées (§9.5) ; deload à −40 à −70 % de volume (§7.7) ; pas de bouton présélectionné sur les top sets (§10.5) ; validateur d'invariants et audit de toutes les combinaisons de plans (§2, §16) ; décisions de la v0.4 (§18.3).
>
> **Nouveautés de la v0.3** : app entièrement automatisée, où l'athlète ne fait que valider ses séries. Boucle automatique (§3), validation en un geste avec RPE implicite (§10.5), prédiction de l'e1RM avec progression par défaut (§11.3), templates 3, 4 et 5 jours (§6.5), calibration sans semaine perdue (§7.2, §14), check-in facultatif (§10.1), option VBT (§11.6), décisions de la v0.3 (§18.2).
>
> **Nouveautés de la v0.2** : plus de semaine de test (single de contrôle à la place, §7.6), rotation des variantes entre cycles (§5.6), deload flexible (§7.7), leviers de progression (§7.9), échelle de réponse à la fatigue (§12.5), programmes et coachs de référence (§17.1), décisions de l'athlète (§18).

---

## Sommaire

0. [Le moteur en 10 décisions](#0-le-moteur-en-10-décisions)
1. [Vocabulaire](#1-vocabulaire)
2. [Invariants (règles dures)](#2-invariants-règles-dures)
3. [Architecture](#3-architecture)
4. [Entrées](#4-entrées)
5. [Bibliothèque d'exercices](#5-bibliothèque-dexercices)
6. [Template hebdomadaire](#6-template-hebdomadaire)
7. [Périodisation : blocs, vagues, planification](#7-périodisation--blocs-vagues-planification)
8. [Modulation nutritionnelle (déficit / maintien / surplus)](#8-modulation-nutritionnelle-déficit--maintien--surplus)
9. [Prescription des charges](#9-prescription-des-charges)
10. [Autorégulation en séance](#10-autorégulation-en-séance)
11. [Estimation et suivi de l'e1RM](#11-estimation-et-suivi-de-le1rm)
12. [Fatigue, deload réactif, volume adaptatif](#12-fatigue-deload-réactif-volume-adaptatif)
13. [Module compétition](#13-module-compétition)
14. [Cas limites et re-planification](#14-cas-limites-et-re-planification)
15. [Modèle de données et API du moteur](#15-modèle-de-données-et-api-du-moteur)
16. [Cas de test de référence](#16-cas-de-test-de-référence)
17. [Fondements](#17-fondements)
18. [Décisions validées et questions restantes](#18-décisions-validées-et-questions-restantes)

---

## 0. Le moteur en 10 décisions

1. **Autorégulation par RPE.** Chaque série de travail d'un mouvement principal s'écrit `reps @ RPE`. La charge affichée est une *suggestion* calculée depuis l'e1RM et la table RPE. Elle est recalculée en direct après le top set. **L'athlète n'a qu'à valider ses séries** : une coche par série faite comme prévu, un geste de plus seulement quand le top set s'écarte du RPE prévu ; tout le reste est automatique, repos compris (§3, §9.8, §10.5).
2. **Structure de séance fixe et bornée.** Mouvements principaux : top set + back-offs, **4 séries de travail maximum, top set compris**. Renforcement : **3 séries maximum**. Ces deux règles sont des invariants durs, vérifiés à chaque génération.
3. **Périodisation par blocs.** Accumulation → Transmutation → Intensification → Réalisation → Affûtage. Les deloads sont planifiés mais flexibles : avancés si la fatigue l'exige, repoussés d'une semaine si tout va bien. **Pas de semaine de test hors compétition** : l'e1RM est mesuré à chaque top set.
4. **Ondulation dans la semaine** grâce aux *rôles de séance* : Lourd, Volume, Modéré, Technique. Chaque créneau du template porte un rôle. Le volume hebdomadaire vient de la fréquence (S 3×, B 4×, D 2×), pas du nombre de séries par séance.
5. **La phase nutritionnelle module, elle ne restructure pas.** Déficit, maintien ou surplus changent le nombre de séries, les plafonds de RPE, la longueur des blocs, la fréquence des deloads et le volume de renforcement. La semaine et les exercices ne changent jamais.
6. **Compétition optionnelle, dans toutes les phases.** Le plan est construit à rebours depuis le jour J, avec des règles exprimées en J-x : mock meet, derniers lourds, ouvertures et choix des tentatives.
7. **La spécificité augmente à l'approche de la compétition.** Les variantes glissent vers le mouvement de compétition (high-bar → squat compét., 2ct → bench avec commandes, DL pausé → mock meet). Hors préparation, elles tournent entre les cycles, de façon ciblée (§5.6).
8. **Un e1RM par exercice, variantes comprises.** Il est lissé, et les ratios variante/compétition sont appris à partir des données réelles. Entre deux séances, il suit une vitesse de progression prévue : les validations la corrigent chaque semaine, et le moteur l'apprend pour chaque athlète et chaque lift à chaque fin de cycle (§11.3).
9. **Détection de fatigue multi-signaux.** La réponse est graduée, de la série jusqu'au deload (§12.5) : micro-ajustement d'abord, deload réactif si nécessaire. La nutrition reste la décision de l'athlète : le moteur la mesure et l'informe, il ne propose jamais de changer de phase (§8.5). Le volume s'adapte aussi d'un cycle à l'autre selon la réponse de l'athlète (§12.3).
10. **Piloté par la configuration et explicable.** Toutes les tables vivent dans une config versionnée. Chaque décision du moteur porte une `raison` lisible par l'athlète.

Ces choix reprennent ce qui marche chez les meilleurs programmes et coachs (RTS, Juggernaut, Sheiko, Renaissance Periodization, Barbell Medicine, Stronger By Science, 3DMJ), ainsi que la recherche récente : voir §17.

---

## 1. Vocabulaire

| Terme | Définition dans le moteur |
|---|---|
| **Mouvement principal** | Squat, bench et deadlift de compétition, et leurs variantes à la barre (squat high-bar, squat pausé, bench 2ct, deadlift pausé…). Plafond : 4 séries de travail par séance, top set compris. |
| **Renforcement** (accessoire) | Tout le reste : rowing, curl, élévations, triceps, leg curl… Plafond : 3 séries par séance. |
| **Série de travail** | Toute série qui n'est pas un échauffement. Seules les séries de travail comptent dans les plafonds. |
| **Top set** | La série la plus lourde de l'exercice dans la séance, prescrite en `reps @ RPE`. |
| **Back-off (BO)** | Les séries qui suivent le top set, plus légères. Leur charge est dérivée du top set *réalisé*. |
| **Séries droites** | Séries identiques sans top set (rôle Technique, deload). |
| **RPE / RIR** | RPE de 6 à 10 par pas de 0,5. RIR = 10 − RPE, soit le nombre de répétitions en réserve. |
| **e1RM** | 1RM estimé à partir d'une série `charge × reps @ RPE`. |
| **Rôle de séance** | Lourd, Volume, Modéré ou Technique (voir §6). Il détermine les reps, le RPE et le nombre de séries. |
| **Bloc** (mésocycle) | Suite de 1 à 6 semaines qui ont le même objectif (ACC, TRANS, INT…). |
| **Vague RPE** | Montée du RPE de semaine en semaine à l'intérieur d'un bloc. |
| **Deload** | Semaine de décharge : −40 à −70 % de volume (séries × reps), −10 % d'intensité, même fréquence. |
| **Cycle** (off-season) | Accumulation → Deload → Intensification → Deload, répété tant qu'aucune compétition n'est planifiée (§7.6). |
| **Single de contrôle** | Single @ 8 qui remplace le top set Lourd la dernière semaine d'intensification d'un cycle. Il mesure l'e1RM sans semaine de test (§7.6). |
| **Vitesse de progression** (`g`) | Progression prévue de l'e1RM par semaine de charge, apprise pour chaque athlète et chaque lift (§11.3). |
| **Bilan de cycle** | Revue de fin de cycle : progression d'un single de contrôle au suivant, apprentissage de la vitesse, volume adaptatif, variantes, poids (§7.6, §12.3). |
| **Diet break** | 1 à 2 semaines au maintien pendant une sèche. C'est l'athlète qui le décide ; le moteur le cale alors sur un deload (§8.5). |
| **Affûtage** (taper) | Réduction du volume avant la compétition, en gardant l'intensité. |
| **Mock meet** | Compétition simulée à J-21 : ouverture puis 2e essai, avec les commandes officielles. |
| **J-x** | Nombre de jours avant la compétition (J = jour de compétition). |
| **PM** | Performance projetée le jour J (sert au choix des tentatives). |
| **Phase nutritionnelle** | Déficit, maintien ou surplus, avec une vitesse cible en % du poids de corps par semaine. |
| **Repos prescrit** | Temps de repos après une série, donné par le moteur selon le type de série, son RPE et le lift (§9.8, v0.7). |
| **Rythme** (`pace`) | Rapport entre la durée réelle des séances de l'athlète et leur durée estimée, appris séance après séance (§14, v0.7). |
| **Semaine de transition** | Semaine au format deload qui ouvre le cycle après une compétition ou un test de max (§13.6, v0.7). |

---

## 2. Invariants (règles dures)

Le **validateur** vérifie ces règles avant de publier une séance ou un plan. Une violation bloque la publication : le moteur corrige, et ne se contente jamais d'avertir.

| ID | Règle | Origine |
|---|---|---|
| **INV-01** | Mouvement principal : **4 séries de travail maximum** par exercice et par séance, **top set compris**. Minimum 2 (1 en semaine de compétition). | Exigence produit |
| **INV-02** | Renforcement : **3 séries maximum** par exercice et par séance. | Exigence produit |
| **INV-03** | Les échauffements ne comptent pas comme séries de travail et restent strictement plus légers que la 1re série de travail. | Cohérence |
| **INV-04** | Aucune prescription au-delà de RPE 9. RPE 10 n'existe que le jour J d'une compétition ou d'un test de max (§13.5). Un RPE ≥ 9,5 *réalisé* déclenche les règles d'arrêt du §10.4. | Sécurité / fatigue |
| **INV-05** | Charge d'un back-off < charge du top set réalisé. | Cohérence |
| **INV-06** | Toutes les charges sont arrondies aux incréments disponibles (§9.5). | Pratique |
| **INV-07** | Une même séance ne contient jamais deux créneaux Lourd sur le même lift parent, ni un Lourd squat et un Lourd deadlift. Seuls le mock meet et le jour J font exception. | Récupération |
| **INV-08** | Pas plus de N semaines de charge consécutives sans deload : N = 4 en déficit, 5 en maintien, 6 en surplus. La semaine d'introduction (CALIB) compte comme une semaine de charge, la Réalisation compte 0, l'Affûtage remet le compteur à zéro. **Exception** : dans une prépa de 10 semaines ou moins, la dernière suite de semaines de charge avant la Réalisation peut en compter une de plus (§7.5). | Fatigue |
| **INV-09** | Le RPE prescrit d'un même créneau augmente de **+0,5 maximum** d'une semaine à l'autre. Le changement de bloc fait exception. | Progressivité |
| **INV-10** | Avec compétition : rien au-dessus de l'ouverture après J-14 (squat, bench) et après J-17 (deadlift). Ouvertures au plus tard J-7 (squat, bench) et J-10 (deadlift). À partir de J-6, rien au-dessus de 85 % de l'ouverture. Dernière séance à J-2 ou J-3. | Affûtage |
| **INV-11** | Avec compétition : aucun renforcement des membres inférieurs dans les 10 derniers jours, aucun renforcement du tout dans les 6 derniers jours. | Affûtage |
| **INV-12** | Avec compétition : la semaine de compétition fait au plus 50 % du volume (séries × reps des principaux) de la moyenne des semaines de Réalisation. | Affûtage |

INV-01 et INV-05 sont vérifiés aussi après le recalcul en direct des back-offs, pour chacun des quatre boutons de validation (§10.3, §10.5) : un top set validé n'ajoute jamais de série et ne remonte jamais une back-off au niveau du top set.

**Précisions de la v0.6**, pour les plans modifiés en cours de route (§12.2, §14) :

- **INV-08.** Une prépa re-planifiée (compétition annoncée ou déplacée, absence) est jugée à partir de sa première semaine (`prepStart`) : l'exception des prépas courtes dépend de la durée de la nouvelle prépa, et les semaines déjà faites comptent dans la suite en cours sans être signalées. Dans un plan qui traverse plusieurs phases, chaque semaine prend la limite de sa phase.
- **INV-09.** La semaine 1 d'un bloc fait exception, y compris un bloc relancé après une absence. Un créneau n'est comparé qu'à lui-même (même lift, même rôle). Un Lourd reporté après une séance manquée n'est donc pas comparé au créneau qu'il remplace, et un lift en deload partiel (§12.6) n'est pas comparé à ses semaines de charge.
- **INV-12.** Une semaine de Réalisation perdue (§14) ne compte pas dans la moyenne : sinon, une semaine à 0 série la ferait baisser.
- **INV-03.** Le validateur génère les échauffements de chaque séance (§9.6) et vérifie que chaque palier est plus léger que la 1re série de travail, plus lourd que le palier précédent, et multiple de l'incrément du lift.
- **INV-06.** L'incrément peut différer d'un lift à l'autre (§9.5) : chaque charge est vérifiée avec l'incrément de son lift, variantes comprises. Les essais (mock meet, ouvertures, compétition d'entraînement) sont vérifiés au multiple de 2,5 kg, la règle IPF (§13.3).
- **INV-10 à INV-12.** Ils sont vérifiés pour chaque compétition du plan, principale ou test de max (§13.5), sur les semaines de pic qui la précèdent d'affilée.

Règles **souples** (simples avertissements) :

- séries hebdomadaires par lift hors de la plage du §8.1, vérifiées sur le volume de base du template (le volume adaptatif et le déficit agressif la déplacent volontairement) ;
- durée de séance estimée supérieure à 120 min ;
- un créneau dont la charge planifiée augmente de plus de 5 % d'une semaine à l'autre (un seul incrément de plus n'est jamais signalé : c'est le plus petit saut possible) ;
- un lift qui reste plus de 10 jours sans exposition à RPE ≥ 7, hors deload et affûtage ;
- un deload dont la baisse de volume sort de la plage −40 à −70 % (§7.7) ;
- une charge sous le poids de la barre (20 kg), ou un RPE prescrit sous 6.

Le moteur de référence implémente ce validateur (`validatePlan`). L'[audit](./reference/audit.js) le fait tourner sur toutes les combinaisons de plans (objectifs, phases, niveaux, templates, calibration, lift prioritaire, volume adaptatif, déficit agressif, profils de force, incréments) : voir §16 et [progression.md](./progression.md#8-audit-de-cohérence-du-moteur).

---

## 3. Architecture

```mermaid
flowchart LR
  P["Profil + config versionnée"] --> PL["Planificateur macro"]
  N["Timeline nutrition"] --> PL
  C["Compétitions"] --> PL
  PL --> G["Générateur de semaine"]
  T["Template hebdo"] --> G
  ST[("État athlète : e1RM et incertitude, ratios, buffers, offsets, flags")] --> G
  G --> PR["Prescripteur de charges"]
  PR --> V{"Validateur d'invariants"}
  V --> S["Séance affichée + raisons"]
  S <--> AR["Autorégulation live"]
  S --> L[("Logs : séries, readiness, poids, douleurs")]
  L --> E["Estimateur e1RM"]
  L --> A["Analyse : semaine et fin de cycle"]
  E --> ST
  A --> ST
  A -->|"re-planification"| PL
  ST --> CM["Module compétition : J-x, tentatives"]
  CM --> G
```

**Principes d'implémentation**

- **Le squelette est fixé, les charges sont calculées au dernier moment.** Le planificateur fige la suite des blocs et des semaines. Les charges ne sont calculées qu'à la génération de la semaine, et recalculées en séance, toujours avec l'état le plus récent. Aucune charge n'est figée des semaines à l'avance.
- **Fonctions pures, état dérivé des logs.** L'état athlète (e1RM, ratios, buffers…) est toujours recalculable en rejouant les logs. Cela rend possible un *replay* après un changement de config, ainsi que des tests déterministes.
- **Config versionnée.** Toutes les tables de ce document (reps, RPE, séries, seuils…) sont des données, pas du code. Chaque plan et chaque série enregistrent la version des règles qui les a produits (`CONFIG_VERSION`, §15.1).
- **Explicabilité.** Chaque prescription porte une liste `raison[]`, par exemple : *« 2 back-offs au lieu de 3 : phase déficit (table 7.4) »* ou *« +1 back-off au deadlift : lift prioritaire (ratio D/S = 1,03) »*.

**Boucle automatique.** L'app tourne sans intervention : chaque événement déclenche une fonction pure du moteur (§15).

| Événement | Ce que fait le moteur | Fonctions |
|---|---|---|
| Inscription | e1RM tirés de séries récentes (§4.2) ; template choisi selon les jours disponibles (§6.5) ; plan construit (§7.5, §7.6) ; 2 semaines en mode calibration (§10.5) | `buildMacroPlan` |
| Début de semaine | Revue de la semaine écoulée : signaux, score, puis RPE −0,5, −1 série ou deload réactif, sur un lift ou sur tous (§12.2, §12.6) ; e1RM prédit, avec son incertitude (§11.3, §11.9) ; génération des séances ; en option, pente reps-% réestimée toutes les 4 semaines (§11.5) | `weeklyReview` (référence : `fatigueSignals`, `weeklyDecision`, `fitRpeCurve`), `predictE1rm` (référence : `weekKF`), `generateWeek` |
| Avant la séance | Échauffements générés, le palier à 90 % servant de série témoin (§9.6) ; check-in facultatif en un geste, série témoin, douleur en cours (§10.1, §10.2, §12.4) ; durée de la séance estimée sur son déroulé, au rythme de l'athlète (§14, v0.7) | `adjustForReadiness` (référence : `sessionToday`, `sessionWarmups`, `sessionSteps`, `sessionMinutes`) |
| Série validée | Top set : RPE implicite, e1RM du jour, back-offs recalculées (§10.3, §10.5), e1RM et fourchette mis à jour (§11.9) ; après un « plus dur » ou un raté, « où ça a coincé ? » facultatif (§10.7). Back-off : règles d'arrêt (§10.4), ressenti facultatif pour le buffer (§9.3). Série droite : ressenti facultatif pour le ratio de la variante (§11.4). Autres séries : simple enregistrement. Après chaque série, le repos prescrit, calculé sur le RPE réel quand l'athlète l'a donné (§9.8, v0.7) | `onSetValidated` (référence : `applyTopSetKF`, `backoffCheck`, `applyStraightSet`, `restFor`) |
| Douleur signalée | Arrêt de l'exercice, substitution, −1 série et RPE ≤ 7 sur le pattern, retour par paliers (§12.4) | `painUpdate`, `painCaps` |
| Fin de séance | e1RM mis à jour (§11.3) ; buffer de fatigue appris (§9.3) ; double progression du renforcement (§9.7) ; rythme de l'athlète appris sur la durée réelle d'une séance faite en entier (§14, v0.7) | `updateState` (référence : `applyBackoffs`, `accessoryNext`, `learnPace`) |
| Fin de bloc | Volume adaptatif (§12.3) ; deload repoussé ou avancé (§7.7) | `weeklyReview` |
| Pesée | Moyenne sur 7 jours, vitesse sur 2 semaines, déficit agressif mesuré, F4, notes (§8.2, §8.3) | `weightTrend`, `nutritionStatus` |
| Fin de cycle | Bilan : apprentissage de la vitesse, volume adaptatif, point sur le poids (§7.6, §11.3, §12.3, §8.5) ; lift prioritaire proposé (§6.4) ; points faibles tirés des points de blocage (§10.7) ; rotation des variantes, RPE −0,5 sur le premier bloc des nouvelles (§5.6) | `cycleReview` (référence : `cycleReview`, `detectPriority`, `weakPoints`, `rotateVariants`, `markNewVariants`) |
| Changement de phase (par l'athlète) | Effet le lundi suivant, vague du bloc figée, lissage réactif 2 semaines après une sèche (§8.5) | `setPhase`, `freezeWave` |
| Calendrier (examens, voyage, vacances) | Deload déplacé, semaine allégée ou semaine sans salle insérée (§7.10) | `placeDeloads` |
| Séance manquée | Le Lourd de la séance est reporté plus tard dans la semaine, ou perdu ; le reste est abandonné (§14) | `missedSession` |
| Peu de temps aujourd'hui | Séance coupée dans l'ordre du §14 pour tenir dans le temps donné, sur sa durée réelle (v0.7) ; jamais le top set d'un Lourd | `trimSession` |
| Semaine perdue, absence | Deload avancé ou semaine insérée, semaine de reprise, e1RM × 0,97 ou × 0,95, bloc relancé après 2 semaines ou plus (§14) | `lostWeek`, `absence`, `repriseE1rm` |
| Compétition annoncée, déplacée ou annulée | Suite du plan re-planifiée, historique gardé ; peak express à 3 semaines ou moins (§14) | `replanComp` |
| Compétition | Tentatives (§13.3) ; mock meet à J-21, e1RM recalé (§13.2) ; ouverture contrôlée à J-7 et J-10 (§13.3) ; échauffement du jour J à rebours (§13.4) ; 2e et 3e essais recalculés en direct ; après la compétition, e1RM recalé et, en option, réponse à l'affûtage apprise (§13.3) ; le cycle suivant s'ouvre par une semaine de transition (§13.6, v0.7) | `selectAttempts`, `nextAttempt` (référence : `attempts`, `mockMeet`, `checkOpener`, `meetWarmup`, `nextAttempt`, `meetResult`, `learnTaper`, `buildPlan` avec `afterMeet`) |
| Compétition d'entraînement, test de max demandé | Mini-affûtage d'une semaine ; mini-peak de 2 ou 3 semaines après un INT (§13.5) | `trainingMeet`, `planHomeTest` |

L'athlète n'intervient que pour valider ses séries : l'app s'ouvre sur la séance du jour, chaque série se coche d'un geste et la coche lance le repos prescrit (§10.5, v0.7). Il *peut* en faire plus (saisir le détail d'une série, répondre au check-in, changer ses jours, ses repos ou sa phase nutritionnelle), mais rien de tout cela n'est obligatoire.

---

## 4. Entrées

### 4.1 Profil athlète

| Champ | Valeurs | Effet |
|---|---|---|
| `niveau` | intermédiaire · avancé · élite | Longueur des blocs, vitesse de progression par défaut, seuils de fatigue (§7.8, §11.3) |
| `sexe` | H · F | Plages de ratios de référence, catégories de poids, scores |
| `année de naissance` | — | Masters (40 ans et plus) : seuil de fatigue −0,25, deload toutes les N−1 semaines |
| `style` | squat low-/high-bar · deadlift conventionnel/sumo | Ratios des variantes, variantes proposées |
| `fédération` / `pesée` | IPF/FFForce · 2 h ou 24 h | Commandes du mock meet, marge de pesée |
| `jours d'entraînement` | défaut lun, mar, mer, jeu, sam | Template 3, 4 ou 5 jours (§6.5) |
| `incrément minimal` | 2 × le plus petit disque : 2,5 kg avec des disques de 1,25 kg. Un incrément par lift est possible (v0.6), par exemple 1 kg au bench avec des micro-disques | Arrondis (§9.5) |
| `tractions` | lestées (défaut) · sans lest (ton profil) | Double progression : lest de +1,25 kg, ou plage puis variante qui montent (§9.7, v0.6) |
| `VBT` | non (défaut) · oui | Vitesse du top set et des back-offs, interprétée après calibration (§11.6) |
| `repos` | courts · normaux (défaut) · longs | Repos prescrits × 0,8 ou × 1,2, dans les bornes de chaque famille de séries (§9.8, v0.7) ; la durée estimée des séances suit (§14) |
| `catégorie visée` | ex. −83 kg | Projection de poids et alertes (§8.4), même sans compétition ; catégorie des percentiles quand le poids n'est pas connu (§6.4) |
| `matériel` | barre et disques (avec rack et banc) par défaut ; SSB, blocs, sécurités réglables (pins) | Variantes des pools (§5.3, §5.6) et substituts en cas de douleur (§12.4). La bibliothèque n'a pas de variante à élastiques ni à chaînes |
| `utilise le RPE` | oui · non | Si non : échelle guidée. La validation en un geste ne demande pas de connaître le RPE (§10.5) |
| `lift prioritaire` | aucun · S · B · D | Proposé par le moteur (ratio, progression, percentile, §6.4), validé par l'athlète ; « aucun » est un choix |
| `points faibles` | un par lift au plus (§5.5) ; sans réponse, déduit des points de blocage (§10.7) | Variante choisie à la rotation (§5.6) |
| `calendrier` | semaines chargées (examens, déplacement) ou sans salle (vacances) | Deload déplacé dessus si possible, sinon semaine allégée ou insérée (§7.10) |

### 4.2 Performances de départ

- Soit un 1RM testé (avec sa date), soit des séries récentes `charge × reps @ RPE`, converties en e1RM (§11.1).
- Pour les variantes sans donnée : ratio *a priori* (§5.3), corrigé ensuite à chaque séance par les données (§11.4).
- **Exemple** : S 170 / B 115 / D 175, en déficit. Le moteur prend ces valeurs comme e1RM de compétition. En v0.3, l'athlète avait annoncé un deadlift à 180 ; en v0.5, il garde 175. C'est la base de tous les documents ([catalogue des blocs](./blocs-et-templates.md), [cycles](./cycles.md), [progression](./progression.md)).

### 4.3 Timeline nutritionnelle

Liste de phases `{début, fin?, type: déficit|maintien|surplus, vitesse cible %PC/semaine}`. Sans information, la phase par défaut est le maintien. La phase d'une semaine est celle de son lundi.

### 4.4 Compétition (0..n)

`{date, priorité: principale|entraînement, pesée: 2h|24h, catégorie?}`. Le jour de la semaine de la compétition est quelconque : les règles en J-x sont projetées sur les jours d'entraînement disponibles (§13.1).

### 4.5 Template hebdomadaire

Liste de jours. Chaque jour contient des créneaux ordonnés `{exercice par bloc, catégorie, rôle, priorité de coupe, activation}` (§6).

### 4.6 Historique

Logs de séries (charge, reps, RPE, échec), readiness, pesées, douleurs, séances manquées. Tout le reste en est dérivé.

---

## 5. Bibliothèque d'exercices

### 5.1 Catégories et plafonds

| Catégorie | Exemples | Plafond de séries | Prescription |
|---|---|---|---|
| **Compétition** | Squat, bench (pause marquée), deadlift (style de l'athlète) | **4, top set compris** | `reps @ RPE` + charge calculée |
| **Variante principale** | Squat high-bar, squat pausé, bench 2ct, deadlift pausé, Larsen, déficit… | **4, top set compris** | `reps @ RPE` + charge calculée |
| **Renforcement** | Rowing, tractions, curl marteau, élévations latérales, triceps, oiseau, leg curl… | **3** | `séries × plage de reps @ RIR`, double progression (poids du corps : reps, puis lest) |

### 5.2 Métadonnées d'un exercice

`id`, `nom`, `catégorie`, `lift parent`, `ratio a priori` (et sa plage), `spécificité` de 0 à 1, `coût de fatigue`, `pattern / muscles`, `type de charge` (barre, haltères, poulie, machine, poids du corps + lest), `plage de reps par défaut` (renforcement), `incrément propre` (haltères +2 kg, poulie +1 cran, lest +1,25 kg), `matériel requis`, `substituts en cas de douleur`.

Coût de fatigue indicatif, par série dure : deadlift 1,5 · squat 1,3 · variantes squat/DL 1,2 · bench et variantes 0,8 · renforcement composé 0,5 · isolation 0,3. Il sert à estimer la charge de séance et à choisir l'ordre des créneaux.

### 5.3 Ratios a priori des variantes

Ces ratios servent à la première séance de chaque variante. Ensuite, chaque top set de la variante corrige son ratio, dans la plage du tableau (§11.4).

| Variante | Ratio / lift de compét. | Plage | Spécificité |
|---|---|---|---|
| Squat high-bar (si compét. en low-bar) | 0,92 | 0,88–0,96 | 0,80 |
| Squat pausé 2 s | 0,87 | 0,82–0,90 | 0,85 |
| Squat pausé 3 s | 0,84 | 0,80–0,88 | 0,80 |
| Squat tempo 3-0-0 | 0,82 | 0,78–0,86 | 0,75 |
| Squat safety bar (SSB) | 0,85 | 0,80–0,90 | 0,65 |
| Front squat | 0,78 | 0,72–0,82 | 0,55 |
| Bench 2ct (pause 2 s) | 0,95 | 0,92–0,97 | 0,95 |
| Bench 3ct | 0,93 | 0,90–0,95 | 0,90 |
| Larsen press | 0,93 | 0,90–0,96 | 0,80 |
| Bench prise serrée | 0,93 | 0,88–0,97 | 0,80 |
| Spoto press | 0,92 | 0,88–0,95 | 0,80 |
| Deadlift pausé (2 s sous les genoux) | 0,83 | 0,78–0,87 | 0,85 |
| Deadlift en déficit (3–5 cm) | 0,92 | 0,88–0,95 | 0,85 |
| Deadlift sur blocs (sous les genoux) | 1,05 | 1,00–1,12 | 0,70 |
| Pin squat bas (départ arrêté sur les sécurités) | 0,80\* | 0,74–0,86 | 0,70 |
| Pin press haut (départ sur les sécurités) | 1,00\* | 0,92–1,10 | 0,60 |

\* Estimés (v0.6), faute de données publiées. Comme pour toutes les variantes, la première séance corrige le ratio, dans sa plage (§11.4).

Valeurs calculées pour l'exemple : high-bar 156,4 · squat pausé 147,9 · bench 2ct 109,2 · deadlift pausé 145,2 · deadlift en déficit 161 kg.

Le SSB, le deadlift sur blocs, le pin squat et le pin press demandent du matériel en plus de la barre, des disques, du rack et du banc (une safety bar, des blocs, des sécurités réglables) : ils ne sont proposés que si l'athlète l'a déclaré (§4.1). Pour l'athlète de l'exemple, barre et disques seulement. Toutes ces variantes sont dans le moteur de référence depuis la v0.6 ; aucune ne demande d'élastiques ni de chaînes.

### 5.4 Chemin de spécificité (rotation par bloc)

Chaque créneau définit son exercice **par type de bloc**. Pour la structure de base :

| Créneau | ACC | TRANS | INT | RÉAL | Affûtage / compét. |
|---|---|---|---|---|---|
| Lun · Squat (Volume) | High-bar | High-bar | High-bar | **Squat compét.** | Squat compét. léger |
| Lun · Bench (Volume) | Compét. | Compét. | Compét. | Compét. | Compét. |
| Mar · Bench (Modéré) | 2ct | 2ct | 2ct | 2ct | 2ct léger |
| Mer · Deadlift (Lourd) | Compét. | Compét. | Compét. | Compét. (modéré la semaine du mock) | Ouverture à J-10 |
| Mer · Squat (Technique) | Pausé (2 s, option 3 s) | Pausé 2 s | Pausé 2 s | Pausé 2 s | Retiré |
| Jeu · Bench (Technique) | 2ct | 2ct | 2ct | **Compét. + commandes** | Compét. + commandes |
| Sam · Squat (Lourd) | Compét. | Compét. | Compét. | Compét. / mock | Ouverture à J-7 |
| Sam · Bench (Lourd) | Compét. | Compét. | Compét. | Compét. / mock | Ouverture à J-7 |
| Sam · Deadlift (Technique) | Pausé | Pausé | Pausé | Pausé → **mock meet** → retiré | Retiré |

Ce chemin s'applique pendant une préparation de compétition. Hors prépa, les variantes tournent entre les cycles selon les règles du §5.6.

### 5.5 Points faibles → variantes

| Lift | Point faible (`id`) | Variantes, de la plus à la moins directe | Renforcement associé |
|---|---|---|---|
| Squat | Sortie du trou (`hole`) | Squat pausé 2 s, pausé 3 s, pin squat bas\* | — |
| Squat | Bascule du buste à mi-parcours (`torso`) | High-bar, SSB\*, tempo | Extension lombaire, gainage |
| Squat | Profondeur / position (`depth`) | Pausé 2 s, tempo | — |
| Bench | Décollage de la poitrine (`chest`) | 2ct, 3ct, Spoto | — |
| Bench | Verrouillage (`lockout`) | Prise serrée, pin press haut\* | Triceps lourds |
| Bench | Trajectoire / stabilité (`path`) | Larsen | Tractions, oiseau |
| Deadlift | Décollage du sol (`floor`) | Déficit, pausé sous les genoux | Quadriceps |
| Deadlift | Passage des genoux / verrouillage (`knees`) | Blocs\*, pausé sous les genoux | RDL, extension lombaire |
| Deadlift | Position du dos (`back`) | Pausé sous les genoux | Rowing, gainage |

\* Avec le matériel déclaré (§4.1). Le deadlift tempo, cité jusqu'en v0.5 pour la position du dos, n'est pas dans la bibliothèque.

**Le point faible d'un lift** est celui que l'athlète déclare au profil (§4.1). Sans réponse, le moteur le déduit des points de blocage (§10.7). Il agit à la rotation des variantes (§5.6), jamais en cours de cycle :

- +1 point au score d'un créneau quand une variante disponible de son pool cible mieux le point faible que la variante en place (plus haut dans la liste ci-dessus) ;
- la variante suivante est celle du pool qui le cible le mieux.

Le deadlift pausé cible aussi le décollage du sol, mais moins directement que le déficit : un deadlift qui coince au sol fait donc passer le créneau au déficit (T77). Le renforcement associé est affiché au bilan comme une suggestion.

Un renforcement désactivé par l'athlète (§6.3), comme le gainage ou l'extension lombaire aujourd'hui, n'est jamais ajouté. Le moteur s'en tient alors aux variantes, ou suggère un autre renforcement de la liste.

### 5.6 Rotation des variantes entre cycles (activée par défaut)

Les meilleurs coachs ne changent pas d'exercice au hasard. Ils gardent une variante assez longtemps pour progresser dessus et mesurer cette progression. Ils la changent quand elle n'apporte plus rien, ou quand un point faible le demande : c'est la *variation dirigée*. Le moteur applique la même logique, uniquement aux frontières de cycle (`rotateVariants`, v0.6).

**Chaque créneau de variante a un objectif et un pool** de variantes équivalentes pour cet objectif, filtré par le matériel disponible. Un créneau est désigné par son exercice par défaut et son rôle (`dl_paused/technique`), la même clé dans les trois templates (§6.5). Le bench Technique n'existe qu'à 5 jours.

| Créneau | Objectif | Pool (ordre de préférence) |
|---|---|---|
| Lun · Squat (Volume) | Quadriceps, buste droit, volume spécifique | High-bar → SSB\* → squat tempo 3-0-0 |
| Mer · Squat (Technique) | Position et sortie du trou | Pausé 2 s → pausé 3 s → tempo 3-0-0 → pin squat bas\* |
| Mar · Bench (Modéré) | Force au bench avec un autre stimulus | 2ct → prise serrée → Larsen → Spoto → pin press haut\* |
| Jeu · Bench (Technique) | Pause et contrôle sur la poitrine | 2ct → 3ct |
| Sam · Deadlift (Technique) | Position et force, du sol au verrouillage | Pausé sous les genoux → déficit 3–5 cm → blocs\* |
| Mouvements de compétition | — | **Jamais de rotation** |

\* Seulement si le matériel est déclaré (§4.1). Avec barre et disques seulement, comme l'athlète de l'exemple : squat Volume high-bar → tempo ; deadlift Technique pausé → déficit.

**Score de rotation**, calculé pour chaque créneau à la fin de chaque cycle :

| Critère | Points |
|---|---|
| Variante en place depuis 1 cycle / depuis 2 cycles ou plus | +1 / +2 |
| Stagnation : progression d'e1RM de la variante sur le cycle sous le seuil du bilan (§12.3) | +2 |
| Créneau du lift prioritaire (§6.4) | +1 |
| Point faible du lift (déclaré, ou déduit des points de blocage, §10.7) mieux ciblé par une autre variante disponible du pool (§5.5) | +1 |

**Règles**

- Un créneau tourne si son score atteint 2, en commençant par le score le plus haut. En cas d'égalité, on change d'abord la variante qui a le moins progressé, puis on suit l'ordre de la semaine.
- Quota par cycle selon le niveau (§7.8) : 1 créneau pour un intermédiaire, 2 pour un avancé ou un élite. Changer peu de choses à la fois garde la technique stable et la progression mesurable.
- **Variante suivante** : celle du pool qui cible le mieux le point faible du lift (§5.5), sinon la première du pool. Elle doit être disponible avec le matériel, et ne pas être déjà en place dans un autre créneau (à 5 jours, le bench 2ct occupe deux créneaux).
- Une variante reste en place au moins un cycle (2 blocs). Une variante retirée ne revient dans aucun créneau avant 2 cycles.
- **Un créneau sans variante libre garde la sienne** et ne consomme pas le quota : le créneau suivant dans l'ordre peut tourner.
- **Une nouvelle variante** démarre avec son ratio en vigueur (appris s'il existe, sinon *a priori*, §5.3) et un **RPE −0,5 pendant son premier bloc**, plancher RPE 6 (`markNewVariants`). Jusqu'en v0.5, la baisse ne valait que la première semaine. Mais la 2e semaine aurait alors repris la vague d'un coup, soit +1 RPE, ce qu'interdit INV-09 (+0,5 au plus d'une semaine à l'autre dans un bloc). Les données remplacent le ratio dès 1 ou 2 séances (§11.4). Un créneau Technique déjà au plancher (RPE 6) ne change pas.
- Une douleur (F6) déclenche une substitution immédiate (§12.4), hors quota et hors calendrier.
- **Pendant une préparation de compétition, pas de rotation** : seul le chemin de spécificité s'applique (§5.4). Le bilan du cycle qui précède une prépa ne change rien non plus. Les variantes en place au début de la prépa y restent, jusqu'à ce que le chemin de spécificité les retire.
- **Changement de template** : un créneau absent du nouveau template garde son état, sans être noté.
- La rotation ne touche pas l'e1RM des lifts de compétition, et le simulateur (§11.8) ne modélise pas l'effet d'une variante sur la progression : la règle n'est pas passée par la règle d'adoption des simulations. L'audit la vérifie sur 4 cycles, pour chaque niveau, lift prioritaire, matériel, point faible et profil de progression (`ROTATION`, `VARIANTES-PLANS`) : quotas, scores, durées, retours, variantes éligibles, et plans valides avec les variantes obtenues.

**Exemple (fin du cycle 1 du programme en cours, T18)** : le deadlift pausé a 2 points (+1 pour un cycle en place, +1 pour le lift prioritaire). Il est remplacé par le **deadlift en déficit**. Les autres variantes n'ont qu'un point et restent en place. Pour un intermédiaire, c'est la seule rotation du cycle. Au samedi de la semaine 1 du cycle 2 : 2 × 4 @ 6 (6 − 0,5, plancher 6) à **127,5 kg**.

- **Fin du cycle 2** : le déficit a 2 points, mais aucune variante n'est libre. Le pausé est retiré depuis un cycle seulement, et l'athlète n'a pas de blocs. Le déficit reste. Les autres variantes, en place depuis 2 cycles, ont 2 points : celle qui a le moins progressé tourne, par exemple le squat Volume, qui passe au tempo 3-0-0 faute de SSB.
- **Fin du cycle 3** : le pausé revient (T76).

---

## 6. Template hebdomadaire

### 6.1 Rôles de séance

| Rôle | Intention | Structure | RPE (top set) |
|---|---|---|---|
| **Lourd** | Exposition principale à l'intensité du lift dans la semaine | Top set + back-offs | Le plus haut de la semaine |
| **Volume** | Reps plus hautes : volume spécifique, hypertrophie | Top set + back-offs | Lourd − 0,5 |
| **Modéré** | Variante à reps intermédiaires | Top set + back-offs | Lourd − 0,5 |
| **Technique** | Pratique du geste à faible fatigue (pause, position, commandes) | Séries droites | 6 à 7 |

### 6.2 Structure de base (la tienne) et rôles attribués

| Jour | Exercice | Catégorie | Rôle | Pourquoi ce rôle |
|---|---|---|---|---|
| **Lundi** | Squat high-bar | Variante | Volume | 48 h après le squat lourd du samedi : reps plus hautes, moins de charge absolue |
| | Bench compét. | Compét. | Volume | 1re séance bench de la semaine, volume spécifique |
| | Rowing buste appuyé | Renfo | — | Haut du dos sans charge lombaire |
| | Leg curl | Renfo | — | Ischios sans charge axiale |
| **Mardi** | Bench 2ct | Variante | Modéré | Lendemain du bench Volume : la pause fait baisser la charge (≈ −5 %) |
| | Curl marteau, élévations latérales, triceps, oiseau | Renfo | — | Bras et épaules |
| **Mercredi** | Deadlift compét. | Compét. | Lourd | Seule exposition lourde au DL, 4 jours après le squat lourd |
| | Squat pausé | Variante | Technique | Dos déjà sollicité : charge modérée, travail de position |
| | Rowing | Renfo | — | |
| **Jeudi** | Bench 2ct | Variante | Technique | 48 h avant le bench lourd : rester frais pour samedi |
| | Tractions | Renfo | — | Seul tirage vertical de la semaine (ajout A1, validé) |
| | Curl marteau, élévations latérales, triceps | Renfo | — | |
| **Samedi** | Squat compét. | Compét. | Lourd | Journée « type compétition », dans l'ordre S → B → D |
| | Bench compét. | Compét. | Lourd | |
| | Deadlift pausé | Variante | Technique | Après S et B lourds : position et vitesse hors du sol, sans gros coût |

**Analyse de la structure.** Elle est solide pour du powerlifting intermédiaire à avancé :

- Fréquences adaptées aux profils de récupération : squat 3×, bench 4×, deadlift 2× par semaine.
- Le squat lourd (samedi) et le deadlift lourd (mercredi) sont séparés de 3 à 4 jours.
- Mardi et jeudi sont réservés au haut du corps : les jambes récupèrent entre les jours lourds.

Le seul point dense est lundi + mardi bench, consécutifs. C'est pour cela que mardi est en Modéré, et jeudi en Technique pour arriver frais au bench lourd du samedi. Sur la variation, la Réalisation passe à la variante de compétition : squat compét. le lundi, bench avec commandes le jeudi.

### 6.3 Ajouts proposés (spécificité, dans le respect des plafonds)

| # | Ajout | Où | Pourquoi | Statut |
|---|---|---|---|---|
| A1 | **Tractions**, 2–3 séries | Jeudi | Le template n'avait aucun tirage vertical. Les dorsaux stabilisent la trajectoire du bench et gardent la barre près du corps au deadlift. Ils équilibrent aussi les épaules avec 4 séances de bench par semaine. | **Validé** |
| A2 | **Extension lombaire 45°**, 2–3 séries | Mercredi | Volume de chaîne postérieure à faible coût, juste après le DL lourd | Désactivé pour l'instant (choix de l'athlète). Le moteur le reproposera si le deadlift stagne |
| A3 | **Gainage** (roue abdominale ou gainage lesté), 2 séries | Samedi ou lundi | Gainage et bracing | Désactivé pour l'instant (choix de l'athlète) |
| A4 | **Chemins de spécificité** (§5.4) | — | La spécificité augmente vers la compétition | Par défaut |
| A5 | **Variantes par point faible** (§5.5) | Créneaux Modéré / Technique | Cibler le point faible | Si un point faible est déclaré, ou déduit des points de blocage (§10.7) |
| A6 | **Rotation des variantes entre cycles** (§5.6) | Créneaux de variantes | Relancer la progression sans perdre la technique | **Activé** |

Ordre du mercredi : le deadlift passe d'abord, car c'est la priorité du jour. Si le squat devient le lift prioritaire, le moteur peut inverser l'ordre, et le squat pausé passe alors en Modéré.

### 6.4 Lift prioritaire

**Détection** (`detectPriority`, v0.6 : dans le moteur, toujours soumise à l'athlète). Trois critères :

- **Ratio hors de la plage de référence.** Les plages raw, configurables par sexe, sont : D/S 1,05–1,25 ; B/S 0,60–0,75 (H) et 0,50–0,65 (F). Un D/S trop bas désigne le deadlift, un B/S trop bas le bench, un ratio trop haut le squat.
- **Progression d'e1RM la plus faible** des 3 lifts, rapportée à l'attendu, sur les 2 derniers bilans de cycle (§12.3). Le lift doit être sous le seuil aux deux bilans, et un autre lift au-dessus au dernier : quand tout stagne, c'est une question de fatigue ou de phase, pas de priorité.
- **Percentile le plus bas (v0.6).** C'est le rang de l'e1RM de chaque lift parmi les résultats de compétition de sa catégorie (table ci-dessous). Le lift le plus bas est candidat s'il est au moins **15 points** sous la moyenne des deux autres.

Le lift qui remplit le plus de critères est proposé. En cas d'égalité, la progression passe avant le ratio, car c'est une mesure sur l'athlète et non une norme. Le ratio passe ensuite avant le percentile. Entre deux ratios, c'est le plus éloigné de sa plage qui compte. **Le choix de l'athlète l'emporte toujours**, « aucun » compris. Le moteur repropose à chaque bilan de cycle. Jusqu'en v0.5, la détection était faite par le simulateur, sur le ratio seul.

**Percentiles (v0.6)**

- **Source** : [OpenPowerlifting](https://www.openpowerlifting.org), dont les données sont dans le domaine public. Fédération **FFForce**, épreuve SBD, **raw**, résultats valides des 5 années qui précèdent la compétition la plus récente des données : d'octobre 2021 à octobre 2026, 586 compétitions et 20 838 résultats. Un athlète compte une fois par catégorie, avec son meilleur total. Les catégories sont celles de l'IPF ; seules celles d'au moins 30 athlètes sont gardées.
- **Pourquoi la FFForce seule** : c'est la fédération de l'athlète (§4.1). Les championnats internationaux de l'IPF ne réunissent que des athlètes sélectionnés, et on y serait toujours en bas du classement.
- **Contenu de la table** : les percentiles 5, 10, 25, 50, 75, 90, 95 et 99 de chaque lift et du total, en kg, par sexe et par catégorie. Aucun nom ni aucune ligne des données n'en sort. Entre deux percentiles, le rang est interpolé ; il est borné à 5 et 99.
- **Catégorie** : celle du poids moyen sur 7 jours (§8.2), à défaut la catégorie visée.
- **Limite** : l'e1RM d'entraînement est comparé à des résultats de compétition, obtenus avec un affûtage et sur 3 essais. Le rang absolu est donc indicatif. La détection se sert de l'écart entre les lifts, et ce biais touche les trois à peu près autant.
- **Mise à jour** : [`reference/gen-percentiles.js`](./reference/gen-percentiles.js) relit un export des données (dossier `meet-data/ffforce` du dépôt opl-data) et réécrit la table dans le moteur. Le moteur ne touche jamais au réseau.

| −83 kg, hommes (1 953 athlètes) | P5 | P10 | P25 | P50 | P75 | P90 | P95 | P99 |
|---|---|---|---|---|---|---|---|---|
| Squat | 140 | 150 | 170 | 190 | 212,5 | 235 | 250 | 275 |
| Bench | 90 | 97,5 | 110 | 122,5 | 137,5 | 152,5 | 162,5 | 180 |
| Deadlift | 172,5 | 185 | 202,5 | 225 | 250 | 270 | 282,5 | 310 |
| Total | 410 | 440 | 487,5 | 540 | 595 | 647,5 | 683 | 751 |

**Effets** :

- **+1 série par semaine sur le lift**, en ACC, TRANS et INT : sur son créneau Lourd (une back-off de plus) ; si le Lourd est déjà à 4 séries, sur le premier de ses créneaux Volume, Modéré puis Technique qui n'est pas à 4. La série s'ajoute après les autres modulateurs (§7.4) : un volume adaptatif à −1 ne l'annule pas. Si tous les créneaux du lift sont à 4, la priorité ne change rien aux principaux ;
- +1 série sur son renforcement associé (dans la limite de 3) : pour le deadlift, l'extension lombaire si elle est activée, sinon le leg curl ; pour le bench, les triceps ; pour le squat, rien dans la structure de base ;
- +1 point au score de rotation de ses créneaux de variante (§5.6) : ses variantes tournent plus souvent, vers celle qui cible le mieux son point faible (§5.5).

En v0.4, la série n'allait que sur le Lourd. Au maintien et en surplus, où le Lourd est souvent déjà à 4, la priorité n'avait alors aucun effet sur les principaux (270 cas sur 648 dans l'audit).

| Deadlift prioritaire, template 5 jours : séries Lourd / DL pausé | ACC | INT |
|---|---|---|
| Sèche | 3 / 2 → **4** / 2 | 3 / 2 → **4** / 2 |
| Maintien | 4 / 3 → 4 / **4** | 3 / 2 → **4** / 2 |
| Surplus | 4 / 3 → 4 / **4** | 4 / 2 → 4 / **3** |

**Exemple (T78)** : S 170 / B 115 / D 175 à 82,3 kg, en −83 kg. Le squat est au **25e** percentile, le bench au **35e**, le deadlift au **6e** et le total au 16e. Le deadlift remplit deux critères : D/S = 175 / 170 = **1,03**, sous 1,05, et un percentile 24 points sous la moyenne des deux autres. Il est proposé comme lift prioritaire. L'athlète l'a gardé : le deadlift est prioritaire dans tous les documents. À 180, D/S vaudrait 1,06, dans la plage, mais le deadlift resterait au 8e percentile, 22 points sous les autres : le moteur le proposerait encore, par le percentile seul.

### 6.5 Templates 3, 4 et 5 jours

Le moteur choisit le template d'après les jours disponibles du profil. Les trois templates utilisent les **mêmes créneaux** (exercice × rôle) : seules la répartition et la fréquence changent, et un même créneau donne la même charge quel que soit le template.

| Template | Jours | Fréquence S / B / D | Différences avec le 5 jours |
|---|---|---|---|
| **5 jours** | lun, mar, mer, jeu, sam | 3 / 4 / 2 | Structure de base (§6.2) |
| **4 jours** | lun, mar, jeu, sam | 3 / 3 / 2 | Le bench Technique du jeudi disparaît. La séance du mercredi passe au jeudi. Les tractions passent au mardi, l'oiseau au jeudi ; curl, élévations et triceps passent à une séance par semaine |
| **3 jours** | lun, mer, ven | 3 / 3 / 2 | Lun : squat Lourd, bench Volume, DL pausé. Mer : DL Lourd, bench 2ct Modéré, squat pausé. Ven : bench Lourd, squat high-bar Volume. Renforcement réparti sur les trois jours |

- **Règles communes**, vérifiées par le validateur : INV-07, et au moins 48 h entre deux séances lourdes d'un même lift.
- **En Réalisation et en Affûtage**, les ancres du calendrier J-x (§13.1) se placent sur le jour disponible le plus proche, de préférence la veille : avec 3 jours, le mock meet tombe le vendredi J-22.
- Le détail jour par jour, avec les charges de chaque bloc, est dans le [catalogue des blocs](./blocs-et-templates.md#3-les-templates-prêts-à-lemploi).

---

## 7. Périodisation : blocs, vagues, planification

### 7.1 Niveaux

```
Macrocycle (prépa ou cycle off-season)
 └── Bloc (ACC, TRANS, INT, RÉAL, Affûtage, Compét, Deload, CALIB)
      └── Semaine (vague RPE, phase nutritionnelle de la semaine)
           └── Séance (template du jour)
                └── Créneau (exercice du bloc × rôle) → séries
```

### 7.2 Types de blocs

| Bloc | Objectif | Reps Lourd / Volume / Modéré / Technique | RPE Lourd | Durée |
|---|---|---|---|---|
| **CALIB** · Introduction (optionnelle) | Recaler un e1RM incertain (vieux max, reprise). Par défaut, pas de semaine dédiée : les 2 premières semaines de charge servent de calibration (§10.5). Si elle est demandée, elle **remplace** la 1re semaine du 1er bloc de charge, sans allonger le plan : le bloc reprend à sa semaine 2, avec la même vague. Elle compte comme une semaine de charge (INV-08) | 5 / 6 / 5 / 4, top sets à RPE 7 (Lourd), 6,5 (Volume, Modéré), 6 (Technique). Charges calculées normalement : la prudence vient du RPE cible | 7 | 0–1 sem. |
| **ACC** · Accumulation | Hypertrophie, capacité de travail, technique | **5 / 7 / 6 / 4** | vague jusqu'à 8,5 (9 en surplus) | 3–6 sem. |
| **TRANS** · Transmutation | Force sur volume modéré | **4 / 6 / 5 / 3** | jusqu'à 8,5–9 | 2–5 sem. |
| **INT** · Intensification | Force maximale | **3 / 5 / 4 / 3**. Hors prépa, single de contrôle la dernière semaine (§7.6) | jusqu'à 8,5–9 | 2–4 sem. |
| **RÉAL** · Réalisation | Expression du max (singles), spécificité maximale | **1 (+ BO de 3) / 3 / 3 / 2** | single 8 → mock (≤ 9) → 8,5 | 1–3 sem. |
| **Affûtage** | Dissiper la fatigue, valider les ouvertures | 2 / 2 / 2 / 2, ouvertures | ≤ 7 | 1 sem. |
| **Compét** | Semaine de compétition | séries à 70–85 % de l'ouverture | — | 1 sem. |
| **Deload** | Récupération ; bilan en fin de cycle | 2 × max(2 ; reps du bloc − 2) à 90 % de la charge prévue en S-1 | — | 1 sem., repoussable d'une semaine (§7.7) |

### 7.3 Vague RPE

Notations : `k` est la semaine dans le bloc (de 1 à L) et `L` la longueur du bloc.

```
RPE_Lourd(k, L)      = max( RPE_départ(bloc) ; RPE_max(bloc, phase_du_bloc) − 0,5 × (L − k) )
RPE_Volume/Modéré    = RPE_Lourd − 0,5
RPE_Technique        = 1re moitié du bloc : 6 (ACC, TRANS) ou 6,5 (INT) ; 2de moitié : +0,5
RPE_back-off         = max( 6 ; RPE_top − Δ ),  Δ = 1  (1,5 en déficit agressif)
```

| | ACC | TRANS | INT |
|---|---|---|---|
| `RPE_départ` | 7 | 7,5 | 7,5 |
| `RPE_max` déficit | 8,5 | 8,5 | 8,5 |
| `RPE_max` maintien | 8,5 | 9 | 9 |
| `RPE_max` surplus | 9 | 9 | 9 |

- **Le bloc finit toujours à son plafond** : la dernière semaine avant le deload est la plus dure. Un bloc court commence donc plus haut.
- **La vague est figée au début du bloc** avec la phase en vigueur à ce moment-là. Si la phase change en cours de bloc, seul le nombre de séries suit la nouvelle phase. Cela respecte INV-09 (+0,5 par semaine au maximum).
- **Modulateurs du plafond** : −0,5 en déficit agressif (§8.2) ; +0,5 de bonus pour un lift resté sous l'attendu sans fatigue en sèche (§12.3). Le plafond ne dépasse jamais 9 (INV-04).

Exemple : bloc ACC de 3 semaines en déficit → Lourd 7,5 / 8 / 8,5, Volume et Modéré 7 / 7,5 / 8.

### 7.4 Séries de travail par rôle (top set compris)

| Bloc | Rôle | Déficit | Maintien | Surplus |
|---|---|---|---|---|
| ACC | Lourd | 3 | 4 | 4 |
| | Volume | 3 | 3 | 4 |
| | Modéré | 2 | 3 | 4 |
| | Technique | 2 | 3 | 3 |
| TRANS | Lourd | 3 | 4 | 4 |
| | Volume | 3 | 3 | 4 |
| | Modéré | 2 | 3 | 3 |
| | Technique | 2 | 2 | 3 |
| INT | Lourd | 3 | 3 | 4 |
| | Volume | 2 | 3 | 3 |
| | Modéré | 2 | 2 | 3 |
| | Technique | 2 | 2 | 2 |
| RÉAL | Lourd (single + BO) | 3 | 3 | 3 |
| | Volume | 2 | 2 | 3 |
| | Modéré | 2 | 2 | 2 |
| | Technique | 2 | 2 | 2 |

**Formule finale** :

```
n      = clamp( base(bloc, rôle, phase_de_la_semaine)
              − 1  si déficit agressif et rôle ∈ {Volume, Modéré}
              + offset_adaptatif(lift) ∈ {−1, 0, +1}   (rôles Volume/Modéré ; Technique si le lift n'en a pas, §12.3)
              , 2, 4 )
séries = clamp( n
              + 1  si c'est le créneau prioritaire du lift prioritaire (§6.4)
              − ajustement_readiness                    (§10.1)
              , 2, 4 )                                  ← INV-01
créneau prioritaire = le Lourd du lift ; s'il est à 4, son premier créneau Volume, Modéré puis Technique avec n < 4
```

- Les modulateurs (lift prioritaire, déficit agressif, offset adaptatif) ne s'appliquent qu'en ACC, TRANS et INT.
- La série du lift prioritaire s'ajoute **après** le premier clamp : sinon, avec un offset de −1 sur un créneau au plancher (2 − 1 + 1 = 2), elle disparaîtrait.
- Le deadlift n'a de créneau Volume ou Modéré dans aucun template : son offset adaptatif passe par ses créneaux Technique (deadlift pausé, puis en déficit). Sans cette règle, le volume adaptatif n'aurait jamais agi sur le deadlift. Le Lourd ne reçoit jamais l'offset.

Séries par semaine qui en résultent avec la structure de base (S / B / D, sans lift prioritaire) :

| Bloc | Déficit | Maintien | Surplus |
|---|---|---|---|
| ACC | 8 / 10 / 5 | 10 / 13 / 7 | 11 / 15 / 7 |
| TRANS | 8 / 10 / 5 | 9 / 12 / 6 | 11 / 14 / 7 |
| INT | 7 / 9 / 5 | 8 / 10 / 5 | 9 / 12 / 6 |
| RÉAL | 7 / 9 / 5 | 7 / 9 / 5 | 8 / 10 / 5 |

### 7.5 Planification avec compétition

**Étape 1 — la fin du plan, fixe, construite à rebours :**

- W ≤ 2 : Affûtage → Compét ;
- 3 ≤ W ≤ 5 : RÉAL (W − 2) → Affûtage → Compét ;
- W ≥ 6 : RÉAL (2 semaines si W < 12, sinon 3) → Affûtage → Compét.

W est le nombre de semaines jusqu'à la compétition, semaine de compétition comprise.

**Étape 2 — le milieu** (M semaines restantes), résolu comme une petite optimisation discrète :

1. Séquences candidates : `[INT]`, `[TRANS, INT]`, `[ACC, TRANS, INT]`, `[ACC, ACC, TRANS, INT]`.
2. Pour chaque nombre de deloads possible, les semaines de charge sont réparties entre les blocs selon des poids par phase, **dans les bornes de longueur** : un bloc dont la part tombe sous son minimum, ou dépasse son maximum, y est fixé, et le reste est réparti entre les autres blocs (méthode des plus forts restes, en entiers ; à égalité, le premier bloc de la séquence).
3. Les deloads ne se placent qu'aux frontières de blocs.

En v0.4, la répartition était proportionnelle, puis bornée, et rejetée si la somme changeait. Elle ne trouvait aucun plan pour 15, 23, 31, 39, 47 et 55 semaines en déficit, et la reprise ajoutait jusqu'à 10 semaines CALIB. La répartition bornée donne les mêmes plans partout ailleurs, sauf quand la prépa (après les cycles off-season d'une prépa longue) fait 19 semaines en déficit ou 21 en surplus : elle trouve alors un plan plus proche des longueurs préférées (score 2,5 au lieu de 4 en déficit, 2,75 au lieu de 3,75 en surplus). Voir T43.

| Paramètre | Déficit | Maintien | Surplus |
|---|---|---|---|
| Poids ACC / TRANS / INT | 30 / 35 / 35 | 40 / 30 / 30 | 50 / 30 / 20 |
| Longueur préférée ACC / TRANS / INT | 3 / 3 / 3 | 4 / 3 / 3 | 5 / 4 / 3 |
| Bornes de longueur | ACC 3–6, TRANS 2–5, INT 2–4 | idem | idem |
| Semaines de charge max sans deload (INV-08) | 4 | 5 | 6 |

- **Faisable** si chaque suite de semaines de charge respecte le maximum. Pour une prépa de 10 semaines ou moins, la dernière suite avant RÉAL a droit à +1 : c'est l'exception d'INV-08 (§2). En v0.4, le planificateur l'autorisait mais pas INV-08, si bien que la table ci-dessous violait INV-08 à 9 semaines en déficit et à 10 au maintien. Une prépa re-planifiée en cours de route (§14) a droit à la même exception, d'après sa propre durée (`prepStart`, §2).
- **Score** = Σ |L − L_préférée| + 0,5 × nb_deloads, + 2 s'il n'y a pas d'ACC en surplus, − 0,25 s'il y a un ACC hors déficit. Le score le plus bas gagne ; en cas d'égalité, le moins de blocs, puis la plus courte suite de semaines de charge.
- **Aucune solution** : 1 semaine CALIB est ajoutée en tête (elle compte dans la première suite, INV-08) et on recommence avec W − 1, **une seule fois**. Avec la répartition bornée, ce cas n'arrive pour aucune durée de 2 à 60 semaines.

**Étape 3 — prépa longue (W > 20).** Le moteur insère k = ⌈(W − 20) / L_cycle⌉ cycles off-season complets (§7.6) avant la prépa. Si la prépa restante ferait moins de 12 semaines, il en insère k − 1.

**Étape 4 — post-traitement.**

- Calendrier : un deload est déplacé sur une semaine chargée ou sans salle proche (± 1 semaine) si les invariants le permettent (§7.10).
- Un diet break décidé par l'athlète est aligné sur un deload.
- Les semaines spéciales sont taguées : mock meet, ouvertures.

**Résultats de l'algorithme** (identiques pour tous les niveaux jusqu'à 20 semaines ; au-delà, les cycles off-season insérés sont ceux du niveau de l'athlète, §7.6) :

| W | Déficit | Maintien | Surplus |
|---|---|---|---|
| 4 | RÉAL2 → Affût. → Compét | idem | idem |
| 6 | INT2 → RÉAL2 → Affût. → Compét | idem | idem |
| 8 | INT4 → RÉAL2 → Affût. → Compét | idem | idem |
| 9 | TRANS3 → INT2 → RÉAL2 → Affût. → Compét | idem | idem |
| 10 | TRANS3 → Deload → INT2 → RÉAL2 → … | TRANS3 → INT3 → RÉAL2 → … | TRANS4 → INT2 → RÉAL2 → … |
| 12 | TRANS3 → Deload → INT3 → RÉAL3 → … | TRANS3 → Deload → INT3 → RÉAL3 → … | TRANS4 → Deload → INT2 → RÉAL3 → … |
| 14 | TRANS4 → Deload → INT4 → RÉAL3 → … | ACC3 → Deload → TRANS3 → INT2 → RÉAL3 → … | TRANS5 → Deload → INT3 → RÉAL3 → … |
| **16** | **ACC3 → Deload → TRANS3 → Deload → INT3 → RÉAL3 → Affût. → Compét** | idem déficit | **ACC5 → Deload → TRANS3 → INT2 → RÉAL3 → Affût. → Compét** |
| 18 | ACC3 → Deload → TRANS4 → Deload → INT4 → RÉAL3 → … | ACC5 → Deload → TRANS3 → Deload → INT3 → RÉAL3 → … | ACC6 → Deload → TRANS4 → INT2 → RÉAL3 → … |
| 20 | ACC3 → Deload → ACC3 → Deload → TRANS3 → Deload → INT3 → RÉAL3 → … | idem déficit | ACC6 → Deload → TRANS4 → Deload → INT3 → RÉAL3 → … |
| 24, intermédiaire | [ACC3 → Deload → INT3 → Deload] + prépa de 16 | [ACC5 → Deload → INT4 → Deload] + prépa de 13 | [ACC6 → Deload → INT4 → Deload] + prépa de 12 |
| 24, avancé ou élite | idem | [ACC4 → Deload → INT4 → Deload] + prépa de 14 | [ACC5 → Deload → INT4 → Deload] + prépa de 13 |

La v0.4 publiait la ligne « avancé » pour tous les niveaux. La phase utilisée pour dimensionner les blocs est la phase **dominante** sur la partie milieu.

### 7.6 Sans compétition : cycles off-season

| Phase | Cycle répété | Durée |
|---|---|---|
| Déficit | ACC3 → Deload → INT3 → Deload | 8 sem. |
| Maintien | ACC4 → Deload → INT4 → Deload | 10 sem. |
| Surplus | ACC5 → Deload → INT4 → Deload | 11 sem. |

Pour un intermédiaire, l'ACC dure une semaine de plus hors déficit (§7.8) : 11 semaines au maintien, 12 en surplus.

**Pas de semaine de test.** La v0.1 terminait chaque cycle par une semaine TEST : un single @ 8,5–9 sur chaque lift, puis une back-off légère. Elle fatiguait peu, mais elle apportait peu :

- le moteur connaît déjà l'e1RM, recalculé à chaque top set (§11) ;
- un single @ 8,5 n'apprend presque rien de plus que les top sets de la semaine d'avant ;
- en déficit, un max est sous-estimé, et un mauvais jour décourage pour rien ;
- c'était une semaine entière qui ne servait ni à progresser ni à récupérer.

Les meilleurs programmes procèdent de la même façon : RTS et Barbell Medicine suivent la force par l'e1RM des top sets, et Sheiko fait très rarement des maxes à l'entraînement. Trois mécanismes remplacent la semaine TEST.

1. **Single de contrôle.** La dernière semaine d'INT, sur les créneaux Lourd, le top set devient `1 × 1 @ 8`. Il est suivi des back-offs prévues : reps du bloc @ RPE prévu − Δ, calculées sur l'e1RM du jour (§9.3). Le nombre de séries ne change pas. Un single @ 8 coûte moins qu'un triple @ 8,5, et il donne l'e1RM le plus fiable du cycle : la charge est la plus proche du max, donc l'estimation dépend moins de la table RPE. Le moteur lui donne plus de poids dans le lissage (α = 0,6, §11.3).
2. **Deload de fin de cycle et bilan.** Le cycle se termine par un vrai deload (§7.7). Pendant ce deload, le moteur fait le bilan du cycle (`cycleReview`, §15) :
   - progression de l'e1RM d'un single de contrôle au suivant, comparée à la progression attendue, et apprentissage de la vitesse de l'athlète (§11.3), à partir du 2e bilan : le premier n'a pas de single de contrôle précédent ;
   - indice de fatigue et volume adaptatif (§12.3) ;
   - poids moyen, vitesse de perte et écart à la catégorie visée (§8.4), affichés sans proposition : la phase reste la décision de l'athlète (§8.5) ;
   - rotation des variantes (§5.6).

   Le cycle suivant repart en ACC, avec ses RPE bas, sur les e1RM à jour.
3. **Test de max sur demande.** Si l'athlète veut connaître son vrai max, le moteur le traite comme une compétition à domicile, avec un mini-peak (§13.5).

**Si la phase change**, le cycle en cours continue avec les nouveaux modulateurs de séries, et le cycle suivant prend la forme de la nouvelle phase.

**Après une compétition ou un test de max (v0.7)**, le premier cycle s'ouvre par une semaine de transition au format deload, puis vient l'ACC (§13.6).

### 7.7 Deload planifié (et flexible)

- **Principaux** : pas de top set. `2 × max(2 ; reps du bloc − 2)` à **90 % de la charge prévue la dernière semaine de charge**, c'est-à-dire reps du bloc @ RPE prévu, recalculée avec l'e1RM lissé à jour. On part de la charge prévue, pas du top set réalisé, pour qu'un top set exceptionnel ou raté ne fausse pas le deload. Cela donne −40 à −70 % de volume (séries × reps des principaux) et −10 % d'intensité. La baisse est plus forte après une accumulation, où les reps sont hautes, qu'après une intensification :

  | Baisse de volume (template 5 jours, intermédiaire) | Après ACC | Après TRANS | Après INT |
  |---|---|---|---|
  | Déficit | 53 % | 54 % | 40 % |
  | Maintien | 63 % | 61 % | 48 % |
  | Surplus | 67 % | — | 56 % |

- **Renforcement** : 1 série en déficit, 2 sinon, à RIR 3–4.
- **Même fréquence, mêmes exercices** : toutes les séances restent, elles sont juste plus courtes. Le geste reste entretenu.
- **Deload repoussé** : le moteur propose de repousser le deload d'une semaine si, sur tout le bloc, le score de fatigue est resté à 0, la dérive du RPE des top sets est ≤ 0, la readiness moyenne est ≥ 0 (0 sans check-in) et aucun e1RM n'a baissé. On ne compare pas l'e1RM à l'attendu à l'intérieur d'un bloc : la fatigue accumulée masque la progression (§12.3). La semaine au plafond du bloc est alors refaite une fois, au même RPE. C'est possible une fois par cycle au maximum, jamais pendant une préparation de compétition, jamais en déficit agressif, et toujours dans la limite d'INV-08.
  - **ACC ou TRANS** : décision à la fin du bloc ; la dernière semaine est répétée.
  - **INT** : décision à l'avant-dernière semaine ; la semaine répétée passe avant celle du single de contrôle, qui reste la dernière du cycle, pour que les bilans comparent toujours des singles pris au même moment.
  - **Avec les cycles d'un intermédiaire** : après ACC3 ou INT3 en sèche (ACC4, INT4) ; après INT4 seulement au maintien et en surplus (INT5), car ACC5 et ACC6 sont déjà au maximum d'INV-08. Dans l'audit, 192 fins de bloc sur 219 le permettent ; les 27 autres sont refusées par INV-08 (T20, `canPushDeload`, `pushDeload`).
- **Deload avancé** : si la fatigue monte, un deload réactif arrive plus tôt. Quand le deload planifié tombe la semaine d'après, c'est lui qui est avancé d'une semaine, plutôt que d'en faire deux de suite (§12.2).
- Un diet break décidé par l'athlète (§8.5) est aligné sur un deload chaque fois que possible.

**Pourquoi ce format.** Dans l'enquête de Rogerson et al. (2024) auprès de 246 athlètes de force et de physique, le deload est surtout planifié à l'avance, parfois combiné à l'autorégulation. Il est déclenché quand la performance stagne ou quand les courbatures et les douleurs articulaires augmentent, et les athlètes gardent en général les mêmes exercices. Coleman et al. (2024) ont comparé une semaine d'arrêt complet, au milieu de 9 semaines d'entraînement, à un entraînement continu : l'arrêt n'a rien changé à l'hypertrophie et a freiné les gains de force du bas du corps. D'où un deload actif : on réduit le volume, on garde la fréquence et une intensité modérée.

### 7.8 Modulateurs de niveau

| Paramètre | Intermédiaire | Avancé | Élite |
|---|---|---|---|
| Longueur préférée ACC | +1 semaine (hors déficit) | standard | standard |
| Vitesse de progression par défaut `g` au maintien (§11.3) | 0,2 % par semaine de charge, ≈ 8,9 %/an | 0,1 %, ≈ 4,3 %/an | 0,03 %, ≈ 1,3 %/an |
| Seuil F1 (baisse d'e1RM sur 14 j) | −3 % | −2,5 % | −2 % |
| Rotation des variantes (§5.6) : créneaux par cycle | 1 au maximum | 2 au maximum | 2 au maximum |
| Calibration individuelle de la table RPE | après 8 semaines | après 4 semaines | dès que les données suffisent |

### 7.9 Progression : les leviers

Le moteur ne repose pas sur une seule recette. Il combine plusieurs leviers, chacun repris d'une école qui l'a éprouvé.

| Levier | Ce que fait le moteur | Inspiration |
|---|---|---|
| **Charges calées sur l'e1RM** | Les charges suivent l'e1RM lissé. Quand tu progresses, elles montent toutes seules, sans pourcentage à mettre à jour (§9, §11). | RTS, Barbell Medicine |
| **Vague RPE** | +0,5 RPE par semaine jusqu'au plafond du bloc, à reps constantes (§7.3). | RTS ; vagues de Juggernaut |
| **Enchaînement des blocs** | Les reps baissent d'ACC à RÉAL : le volume construit, l'intensité exprime (§7.2). | Périodisation par blocs ; potentiation des phases (RP) |
| **Vitesse apprise** | La progression prévue chaque semaine est apprise pour chaque lift au bilan de cycle : un athlète qui progresse vite voit ses charges monter plus vite, un athlète qui stagne n'est pas surchargé (§11.3). | Autorégulation (RTS) ; ajustements de Stronger By Science |
| **Volume adaptatif** | Au bilan de cycle : ±1 série sur Volume/Modéré (Technique pour le deadlift), ou +0,5 de plafond RPE en sèche, selon la progression et la fatigue (§12.3). | Renaissance Periodization |
| **Variation dirigée** | Une variante qui ne fait plus progresser est remplacée entre deux cycles (§5.6). | RP, RTS |
| **Double progression** | Renforcement : les reps d'abord, puis la charge (§9.7). Tractions : les reps, puis 1,25 kg de lest. | Helms, *The Muscle and Strength Pyramid* |
| **Ajustement d'une semaine à l'autre** | Les charges de la semaine suivante tiennent compte des séries réalisées. Deux validations de suite dans le même sens accélèrent la correction (§11.3). | Stronger By Science |
| **Récupération** | Deload planifié, flexible et calé sur le calendrier, check-in, série témoin (§7.7, §7.10, §10.1, §10.2). | Juggernaut, RP, 3DMJ |
| **Phase nutritionnelle** | Le surplus pousse le volume et le RPE ; le déficit vise d'abord le maintien de la force, avec une petite progression prévue (§8.1, §11.3). | 3DMJ / Helms |

**Pas d'échec sur les principaux.** D'après les méta-régressions de Robinson et al. (2024), les gains de force restent comparables sur une large plage de répétitions en réserve, alors que l'hypertrophie augmente quand on s'approche de l'échec. D'où la répartition : principaux entre RPE 6 et 9 (INV-04), renforcement plus près de l'échec (RIR 1–2, voire 0 sur l'isolation en surplus).

**En sèche, peu de volume suffit.** La méta-analyse d'Androulakis-Korakakis et al. (2020) trouve que, chez des hommes entraînés, une seule série de 6 à 12 reps à 70–85 % du 1RM, 2 à 3 fois par semaine, fait déjà progresser le 1RM, même si ce n'est pas optimal. En déficit, le moteur garde donc l'intensité et la fréquence, et coupe le volume (§8.1).

**Quand ça stagne**, le moteur agit dans cet ordre :

1. Chercher la cause : fatigue (§12), sèche trop rapide (§8.2), sommeil ou stress (readiness, §10.1).
2. Au bilan de cycle : +1 série si la fatigue est basse (+0,5 de plafond RPE en sèche), −1 si elle est haute. La vitesse prévue s'aligne sur la vitesse mesurée (§11.3, §12.3).
3. Changer la variante du créneau concerné (§5.6).
4. Montrer le poids et sa vitesse : la nutrition est la décision de l'athlète (§8.5). Le moteur ne propose ni diet break ni fin de sèche.

### 7.10 Calendrier : examens, voyages, vacances (v0.6)

L'athlète peut marquer des semaines à l'avance. Deux sortes :

- **semaine chargée** (examens, déplacement, travail) : il s'entraîne, mais avec moins de temps et une moins bonne récupération ;
- **semaine sans salle** (vacances, voyage) : aucune séance.

Le moteur (`placeDeloads`) traite chaque semaine marquée dans cet ordre :

1. **Un deload à une semaine près glisse dessus**, si INV-08 le permet. Il essaie d'abord le deload d'après (avancé d'une semaine : le bloc d'avant perd sa dernière semaine, le bloc d'après en gagne une), puis celui d'avant (retardé). Chaque bloc garde au moins 2 semaines, le single de contrôle reste la dernière semaine d'INT, et les numéros de semaine sont recalculés, donc la vague aussi (§7.3). Une semaine sans salle qui tombe sur un deload le remplace : c'est un deload passif.
2. **Sinon, une semaine chargée est allégée** : tous les créneaux principaux au plancher de 2 séries, −1 série de renforcement (au moins 1). Les RPE et les charges ne changent pas : la séance est plus courte, pas plus facile.
3. **Sinon, une semaine sans salle est insérée.** Sans compétition, la suite du plan glisse d'une semaine et le bloc reprend où il s'était arrêté. Avec compétition, la date ne bouge pas : le premier bloc de charge à venir qui a au moins 3 semaines en perd une (jamais RÉAL ni l'affûtage). S'il n'y en a pas, la semaine est perdue. Dans les deux cas, la semaine qui suit est une **semaine de reprise** (§14).

Une semaine sans salle remet à zéro le compteur d'INV-08, comme un deload. Les semaines de pic (RÉAL, affûtage, compétition) ne bougent jamais.

**Exemple (cycle en sèche, ACC3 → Deload → INT3 → Deload)** :

| Semaine marquée | Résultat |
|---|---|
| Examens en S3 | Deload avancé : ACC2 → Deload → INT4 (INT4 tient dans INV-08 : 4 semaines en sèche) |
| Examens en S5 | Deload retardé : ACC4 → Deload → INT2 |
| Examens en S6 | Pas de deload à une semaine : S6 allégée (séries au plancher, renforcement −1) |
| Vacances en S6 | Semaine insérée ; S7 = reprise de l'INT à sa semaine 2, RPE −1 jusqu'à la fin du bloc ; le cycle fait 9 semaines |

Dans l'audit, 1 878 placements (toutes les semaines de 36 cycles off-season et de 24 prépas, seules ou par deux) donnent tous un plan valide, sans déplacer la compétition ni les semaines de pic.

---

## 8. Modulation nutritionnelle (déficit / maintien / surplus)

### 8.1 Table des modulateurs

| Paramètre | **Déficit** | **Maintien** | **Surplus** |
|---|---|---|---|
| Objectif d'entraînement | Conserver la force et le muscle : intensité gardée, volume réduit | Progresser | Hypertrophie et force : volume au plafond |
| Séries principaux (table 7.4) | Plancher | Médian | Plafond (4) |
| Séries renforcement ACC / TRANS / INT / RÉAL | 2 / 2 / 2 / 2 (3 si prioritaire) | 3 / 3 / 2 / 2 | 3 / 3 / 3 / 2 |
| RPE max du top set ACC / TRANS / INT | 8,5 / 8,5 / 8,5 | 8,5 / 9 / 9 | 9 / 9 / 9 |
| Longueur préférée ACC / TRANS / INT | 3 / 3 / 3 | 4 / 3 / 3 | 5 / 4 / 3 |
| Pondération des blocs (ACC / TRANS / INT) | 30 / 35 / 35 (biais intensité) | 40 / 30 / 30 | 50 / 30 / 20 (biais volume) |
| Semaines de charge max sans deload | 4 | 5 | 6 |
| Cycle off-season (§7.6) | ACC3 → DL → INT3 → DL | ACC4 → DL → INT4 → DL | ACC5 → DL → INT4 → DL |
| Plage de séries hebdo S / B / D en ACC, TRANS et INT (alerte si hors plage) | 6–10 / 8–12 / 4–6 | 8–12 / 10–14 / 5–7 | 9–14 / 11–16 / 6–8 |
| Progression d'e1RM attendue, intermédiaire (§11.3) | +0,6 % par cycle de 8 sem. (≈ 4 %/an) | +1,8 % par cycle de 11 sem. (≈ 8,9 %/an) | +2,5 % par cycle de 12 sem. (≈ 11,4 %/an) |
| Réactivité aux signaux de fatigue (§12.2) | **F1 et F4 comptent double** | Standard | Standard |
| Renforcement, dernière série | RIR ≥ 1 | RIR ≥ 1 | RIR 0 autorisé (isolation) |
| Vitesse de poids cible | −0,25 à −1 %/sem. (défaut −0,5) | ± 0,25 %/sem. | +0,1 à +0,5 %/sem. selon le niveau |

### 8.2 Intensité de la phase

| Mesure (moyennes sur 7 jours, §8.3) | Classement | Effets supplémentaires |
|---|---|---|
| Perte de 0 à 0,75 %/sem. **sur 2 semaines** | Déficit standard | Table 8.1 |
| Perte > 0,75 %/sem. **sur 2 semaines** | **Déficit agressif** | −1 série Volume/Modéré (plancher 2), Δ back-off 1,5, RPE max −0,5, note |
| Perte > 1 %/sem. deux semaines de suite, ou > 1,5 % en une semaine | Signal F4 (§12.1) | Compte dans le score de fatigue, double en sèche (§12.2) ; note |
| Gain > 2 × la cible en surplus | Surplus trop rapide | Note « prise de gras », entraînement inchangé |

**Le classement se fait sur 2 semaines (v0.6).** Le poids du matin varie d'un jour à l'autre : chez de jeunes soldats pesés chaque jour, une variation sur trois atteint 0,5 kg (Edholm, Adam et Best, 1974). Il est aussi plus haut en début de semaine, après le week-end (Orsama et al., 2014). Une vitesse mesurée sur une seule semaine est donc trop bruitée pour classer une sèche. Simulation (`simulate.js`, 4 000 sèches par vitesse, 15 % de pesées oubliées) :

| Vitesse réelle | Classée agressive (vitesse d'une semaine, v0.5) | Classée agressive (vitesse sur 2 semaines, v0.6) | F4 |
|---|---|---|---|
| −0,25 %/sem. | 4,4 % des semaines | 0,0 % | 0,0 % |
| −0,5 %/sem. | 20,2 % | **4,2 %** | 0,0 % |
| −0,75 %/sem. (seuil) | 49,8 % | 49,8 % | 1,7 % |
| −1 %/sem. | 80,0 % | **94,9 %** | 20,2 % |
| −1,25 %/sem. | 94,8 % | 100 % | 69,7 % |

Sur 2 semaines, une sèche normale à −0,5 %/sem. n'est presque plus jamais prise pour une sèche agressive, et une vraie sèche agressive est mieux détectée.

**Activé tout de suite, levé au début d'un bloc.** Le classement agressif s'applique dès la semaine suivante : il ne fait que baisser le RPE et le volume. Il n'est levé qu'au début d'un bloc : le lever en cours de bloc ferait monter le RPE de 1 en une semaine (vague + 0,5 de RPE max rendu), ce qu'interdit INV-09. L'audit le vérifie en activant le déficit agressif à chaque semaine des plans en sèche (`SECHE-AGRESSIVE`).

**Phase déclarée et phase mesurée.** Le moteur module selon la phase *déclarée*. Si le poids mesuré diverge sur 2 semaines, il l'affiche comme une note neutre, par exemple « sèche déclarée, mais poids stable ou en hausse sur 2 semaines ». La bascule automatique sur la phase mesurée, possible en v0.5, est retirée : seul l'athlète change de phase (§8.5).

### 8.3 Suivi du poids de corps

- Pesée quotidienne recommandée (le matin, à jeun), puis moyenne sur 7 jours. Il faut **au moins 4 pesées** dans la fenêtre, sinon la semaine n'a pas de moyenne (v0.6).
- `vitesse(sem N) = (moy7(N) − moy7(N−1)) / moy7(N−1)` ; `vitesse sur 2 semaines = (moy7(N) / moy7(N−2))^(1/2) − 1`, par semaine.
- La vitesse d'une semaine alimente F4 (§12.1). La vitesse sur 2 semaines classe le déficit (§8.2) et sert aux notes et à la projection de catégorie (§8.4).
- Fonctions du moteur : `weightTrend`, `nutritionStatus` (T44, T45).

### 8.4 Catégorie de poids et pesée

- **Catégories IPF** : hommes −59 / −66 / −74 / −83 / −93 / −105 / −120 / +120 ; femmes −47 / −52 / −57 / −63 / −69 / −76 / −84 / +84.
- **Poids cible à J-7** = limite × (1 + marge aiguë). Par défaut, la marge est de **1,5 % pour une pesée à 2 h** et de **3 % pour une pesée à 24 h**. Au-delà, le moteur affiche une alerte et recommande un accompagnement diététique.
- **Projection** : `PC(J-7) = PC_moy7 × (1 + vitesse)^semaines`, avec la vitesse sur 2 semaines. Si la projection dépasse la cible, le moteur l'affiche avec trois options, que l'athlète choisit : accélérer (la vitesse nécessaire est calculée, et marquée faisable si elle ne dépasse pas 1 %/sem.), changer de catégorie, ou accepter (`weighInProjection`, T46). Exemple : 86 kg à −0,2 %/sem., 8 semaines avant J-7, catégorie −83 kg (cible 84,245 kg) : 84,63 kg projetés ; il faudrait −0,26 %/sem.
- **Rappel à J-28 et à J-14** si la sèche continue (`deficitReminder`) : la Réalisation se fait mieux au maintien. C'est une information : le moteur ne change pas la phase (§8.5). Si l'athlète garde le déficit pendant la Réalisation : bonus d'affûtage du PM à 0 (§13.3) et ouvertures à 90 %.
- **Surplus avec catégorie** : le moteur signale la première semaine où la projection dépasserait la cible. L'athlète décide.
- **Score IPF GL**, formule officielle de l'IPF depuis le 1er mai 2020 : `points = total × 100 / (A − B·e^(−C·PC))`, avec A, B et C selon le sexe, le mouvement (total ou bench seul) et l'équipement (`glPoints`). Exemple : S 170 / B 115 / D 175 = 460 kg à 82,3 kg, en classic, font **63,95 points** (T47).

### 8.5 Transitions de phase

- **Seul l'athlète change de phase (décision de la v0.6).** Le moteur ne propose jamais de finir une sèche, de faire un diet break ou de changer de phase, y compris quand la fatigue monte (§12.2). Il mesure et il affiche ; l'athlète décide.
- Un changement de phase prend effet **le lundi suivant** (`setPhase`, T48). Le bloc n'est pas réinitialisé : seules les séries et le renforcement changent, la vague RPE du bloc en cours et de son deload reste celle de la phase du début du bloc (`freezeWave`, T49). Le cycle suivant prend la forme de la nouvelle phase (§7.6).
- **Diet break** : si l'athlète en décide un, le moteur le cale sur un deload : manger au maintien pendant la semaine la plus légère aide à récupérer. Dans l'essai ICECAP (Peos et al., 2021), une sèche entrecoupée de semaines au maintien a donné la même perte de gras et la même conservation de la masse maigre qu'un déficit continu, avec moins de faim.
- **Déficit sans date de fin** : à chaque bilan de cycle (§7.6), le moteur affiche le poids moyen sur 7 jours, la vitesse sur 2 semaines, l'écart à la catégorie visée et l'évolution des e1RM. Il ne propose pas de passer au maintien : en v0.5, il le proposait quand les e1RM restaient sous le seuil du bilan deux bilans de suite.
- **Sortie de déficit** : l'e1RM remonte souvent vite (glycogène, récupération). Pendant 2 semaines, le lissage est aussi réactif qu'en tendance (α = 0,6 au lieu de 0,4) : `setPhase` renvoie la fin de cette fenêtre (`reactiveUntil`), que `applyTopSet` applique (T48).
- Avec compétition, le moteur montre la projection de pesée et ses options (§8.4) ; la timeline nutritionnelle reste celle de l'athlète.

---

## 9. Prescription des charges

### 9.1 Table RPE (pourcentage de l'e1RM)

Le moteur indexe la table par `n = reps + (10 − RPE)`. Une seule table 1D suffit donc, au pas de 0,5. Version lisible :

| Reps | RPE 10 | 9,5 | 9 | 8,5 | 8 | 7,5 | 7 | 6,5 | 6 |
|---|---|---|---|---|---|---|---|---|---|
| 1 | 100 | 97,8 | 95,5 | 93,9 | 92,2 | 90,7 | 89,2 | 87,8 | 86,3 |
| 2 | 95,5 | 93,9 | 92,2 | 90,7 | 89,2 | 87,8 | 86,3 | 85 | 83,7 |
| 3 | 92,2 | 90,7 | 89,2 | 87,8 | 86,3 | 85 | 83,7 | 82,4 | 81,1 |
| 4 | 89,2 | 87,8 | 86,3 | 85 | 83,7 | 82,4 | 81,1 | 79,9 | 78,6 |
| 5 | 86,3 | 85 | 83,7 | 82,4 | 81,1 | 79,9 | 78,6 | 77,4 | 76,2 |
| 6 | 83,7 | 82,4 | 81,1 | 79,9 | 78,6 | 77,4 | 76,2 | 75,1 | 73,9 |
| 7 | 81,1 | 79,9 | 78,6 | 77,4 | 76,2 | 75,1 | 73,9 | 72,3 | 70,7 |
| 8 | 78,6 | 77,4 | 76,2 | 75,1 | 73,9 | 72,3 | 70,7 | 69,4 | 68 |
| 9 | 76,2 | 75,1 | 73,9 | 72,3 | 70,7 | 69,4 | 68 | 66,7 | 65,3 |
| 10 | 73,9 | 72,3 | 70,7 | 69,4 | 68 | 66,7 | 65,3 | 64 | 62,6 |

C'est la table de type RTS. Elle sert d'*a priori* et peut être personnalisée par lift (§11.5).

### 9.2 Top set

```
charge_top = arrondi( e1RM_exercice × %(reps, RPE_cible) )
fourchette affichée = [ charge(RPE_cible − 0,5) ; charge(RPE_cible) ]
```

### 9.3 Back-offs

```
e1RM_jour  = charge_top_réalisée / %(reps_top, RPE_top_réalisé)
charge_BO  = arrondi( e1RM_jour × %(reps_BO, RPE_BO) × (1 − b) )   avec charge_BO < charge_top (INV-05)
```

- `b` est le **buffer de fatigue** : la force perdue entre le top set et les back-offs. Il vaut 2 % au départ et il est appris **par exercice** (v0.6, `learnBuffer`, `applyBackoffs`) :

  ```
  b ← clamp( b + 0,01 × (RPE moyen des back-offs − RPE prévu) ; 0 % ; 6 % )      après chaque séance
  ```

  - Le RPE d'une back-off est celui saisi, sinon celui du geste (§10.5) : ✓ vaut le RPE prévu, « plus dur » +1, « à la limite » +2, « plus facile » −1 (ou l'écart donné), raté 10.
  - Des back-offs toujours validées ✓ laissent b à 2 %. Seuls les ratés le font alors bouger.
  - Les back-offs à −10 % fixe (règles 3 et 5 du §10.3) ne comptent pas : leur charge ne dépend pas de b.
  - Exemple (T70) : squat du samedi en ACC S1 en sèche, back-offs 2 × 5 @ 6,5 à 127,5 kg. Validées « plus dur » à chaque séance : b passe à 3, 4, 5 puis 6 % (le plafond), et les back-offs à 125 kg (b = 4 %) puis 122,5 kg (6 %). « À la limite » une fois : 4 % d'un coup. Le buffer du squat ne change pas le bench.
  - **Simulations** (§11.8) : quand les back-offs fatiguent de 5 % au lieu de 2 %, l'effort réel des back-offs passe de +0,82 à +0,09 RPE du prévu, et les arrêts de 32 % à 7 % des créneaux. Quand 2 % est juste, b bouge un peu pour rien (écart absolu au RPE prévu de 0,41 à 0,45). Le buffer ne touche pas l'e1RM : c'est la règle par défaut.
  - **Audit** (contrôle `BUFFER`) : b de 0 à 6 % sur tous les créneaux de charge ; back-offs toujours sous le top set (INV-05), plus légères quand b monte, y compris après chacune des 4 validations du top set.
- Le back-off est calculé à partir du top set **réellement réalisé**. Un top set plus dur que prévu allège donc automatiquement les back-offs.
- Baisses typiques qui en résultent : −4 à −7 % pour le même nombre de reps, et −11 à −13 % après un single (back-offs de 3).

### 9.4 Séries droites (Technique, deload, affûtage)

`charge = arrondi(e1RM_exercice × %(reps, RPE))`. En deload : 90 % de la charge prévue en S-1 (§7.7). En affûtage et en semaine de compétition : un pourcentage de l'ouverture (§13.1). Un ressenti facultatif sur une série droite corrige le ratio de sa variante (§11.4, v0.6).

### 9.5 Arrondis

- L'incrément à la barre vaut 2 × le plus petit disque : 2,5 kg avec des disques de 1,25 kg (défaut), 1 kg avec des micro-disques de 0,5 kg.
- **Charge calculée depuis un RPE** (top set, back-off, série droite, deload, 2e essai) : arrondi au multiple le plus proche (égalité → vers le bas).
- **Charge soumise à un plafond** : arrondi **vers le bas**. C'est le cas de l'ouverture et des séries de la semaine de compétition (au plus 85 % de l'ouverture à partir de J-6, INV-10). Un arrondi au plus proche peut dépasser le plafond : 85 % d'une ouverture à 105 kg font 89,25 kg, arrondis à 90 kg, soit 85,7 %. L'audit v0.3 a trouvé 60 charges sur 204 dans ce cas.
- Back-off : au maximum `charge_top − incrément` (INV-05).
- **Incrément par lift (v0.6)** : l'incrément peut être un nombre ou un incrément par lift (`{ squat, bench, deadlift }`), par exemple 1 kg au bench avec des micro-disques et 2,5 kg ailleurs. Chaque charge d'un exercice est arrondie à l'incrément de son lift, variantes et échauffements compris (`incOf`, `optFor`) ; les essais de compétition restent au multiple de 2,5 kg (règle IPF, §13.3). Exemple (T69) : bench du samedi en ACC S1 en sèche à **92 puis 87 kg** (92,5 puis 87,5 kg avec 2,5 kg), bench 2ct du jeudi à 86 kg, ouverture du bench à 102,5 kg ; squat inchangé. Pour toi : 2,5 kg partout. L'audit fait tourner tous les plans avec un incrément par lift (bench à 1 ou 1,25 kg, deadlift à 5 kg…) : tous valides (contrôle `INCREMENT-LIFT`).

### 9.6 Échauffement (généré, hors plafonds)

Généré pour chaque exercice principal (`warmup`, `sessionWarmups`), par rapport à la 1re charge de travail W. Il y a deux rampes, selon ce qui suit.

**Rampe complète**, avant un top set, un single, un essai de mock ou une ouverture :

| Palier | Barre | 40 % | 55 % | 70 % | 80 % | 90 % | 95 % |
|---|---|---|---|---|---|---|---|
| Reps | 8–10 | 5 | 3 | 2 | 1 | 1 : série témoin | 1, seulement avant un single lourd |

**Rampe courte (v0.7)**, avant des séries droites (Technique), un deload ou des séries à un % de l'ouverture :

| Palier | Barre | 40 % | 60 % | 80 % | 90 % |
|---|---|---|---|---|---|
| Reps | 8–10 | 5 | 3 | 2 | 1, seulement si W atteint 85 % de l'e1RM de l'exercice |

Ces séries ne sont ni un top set ni une mesure : elles se font à RPE 6 à 7, ou à 90 % de la charge de la semaine d'avant. La v0.6 leur donnait pourtant la rampe complète, avec des singles à 80 et 90 % d'une charge déjà légère : environ 12 min d'échauffement avant deux séries faciles. La rampe courte en prend 7 min 30 (5 min 30 au deadlift, qui n'a pas de barre à vide), et garde ce qui sert : la barre, puis trois paliers qui montent. Le palier à 90 % revient quand la charge est lourde dans l'absolu : les doublés et triplés à 85 % de l'e1RM ou plus de la Réalisation et de l'affûtage (§13.1).

- **Single lourd** : un single à 90 % de l'e1RM ou plus, un essai du mock meet ou une ouverture. En sèche, les ouvertures tombent à 89 ou 90 % de l'e1RM (squat : 152,5 kg pour 170, soit 89,7 %) : sans cette règle, certaines n'auraient pas eu leur palier à 95 %.
- **Deadlift** : pas de barre à vide ; 1er palier à 40 % de W et au moins 60 kg (la barre avec deux disques de 20 kg, à la bonne hauteur).
- **Lift déjà échauffé dans la séance** (le même lift parent, plus tôt) : on démarre à 55 %, sans barre à vide ; avec la rampe courte, il reste les paliers à 60 et 80 %.
- **Arrondis** : chaque palier est arrondi à l'incrément du lift (§9.5) et reste sous W d'au moins un incrément (INV-03).
- **Fusion**, du palier le plus léger au plus lourd : un palier à moins de 5 kg du dernier palier gardé disparaît. La série témoin, elle, prend la place du palier précédent (le 1er palier reste).
- **Série témoin** : le palier à 90 % d'un top set, d'un single, d'un mock ou d'une ouverture (§10.2). Les séries droites (Technique, deload, % de l'ouverture) n'en ont pas : le palier à 90 % d'une rampe courte est un simple palier.
- **Repos entre les paliers** : 1 min, puis 1 min 30 à partir de 65 % de W, et 2 à 3 min avant la première série de travail (§9.8).

Exemples (T68, T103), ACC S1 en sèche sauf mention :

| Exercice | 1re charge de travail | Échauffement |
|---|---|---|
| Squat, top set | 135 kg | barre × 8–10 · 55 × 5 · 75 × 3 · 95 × 2 · 107,5 × 1 · **122,5 × 1** (témoin) |
| Deadlift, top set | 140 kg | 60 × 5 · 77,5 × 3 · 97,5 × 2 · 112,5 × 1 · **125 × 1** (témoin) |
| DL pausé, séries droites | 115 kg | 60 × 5 · 70 × 3 · 92,5 × 2 : rampe courte ; le palier à 40 % (45 kg) monte à 60 kg |
| Bench 2ct, séries droites | 85 kg | barre × 8–10 · 35 × 5 · 50 × 3 · 67,5 × 2 : rampe courte |
| Squat pausé, séries droites, après le deadlift | 115 kg | barre × 8–10 · 45 × 5 · 70 × 3 · 92,5 × 2 : le squat n'est pas encore échauffé, il repart de la barre |
| Squat, deload (S4) | 125 kg | barre × 8–10 · 50 × 5 · 75 × 3 · 100 × 2 |
| Deadlift, 2 × 3 à 86 % de l'e1RM (prépa, S13) | 150 kg | 60 × 5 · 90 × 3 · 120 × 2 · 135 × 1 : rampe courte, avec son palier à 90 % |
| Squat, single de contrôle | 157,5 kg | barre × 8–10 · 62,5 × 5 · 87,5 × 3 · 110 × 2 · 125 × 1 · **142,5 × 1** (témoin) · 150 × 1 |
| Le même, squat déjà fait dans la séance | 157,5 kg | 87,5 × 3 · 110 × 2 · 125 × 1 · **142,5 × 1** (témoin) · 150 × 1 |
| Bench, top set léger | 50 kg | barre × 8–10 · 27,5 × 3 · 35 × 2 · 40 × 1 · **45 × 1** (témoin) : le palier à 40 % tombe sur la barre |

L'audit génère les échauffements de tous les exercices de tous les plans, avec tous les profils et incréments, dont un incrément par lift (contrôle `ECHAUFFEMENTS`, 91 040 exercices) : paliers sous la 1re charge de travail, croissants d'au moins 5 kg, multiples de l'incrément du lift ; 1er palier à la barre (au deadlift : 60 kg au moins), ou dès 55 % pour un lift déjà échauffé ; série témoin à 90 % du top set, absente seulement quand elle tombe à moins de 5 kg du premier palier ; rampe courte : 3 paliers après la barre, à 80 % de W au plus, ou 4 paliers jusqu'à 90 % quand W atteint 85 % de l'e1RM.

### 9.7 Renforcement : double progression

| Type | ACC | TRANS | INT | RÉAL |
|---|---|---|---|---|
| Composé (rowing, tirage) | 10–12 | 8–12 | 8–10 | 8–10 |
| Isolation (curl, triceps, leg curl…) | 12–15 | 10–15 | 10–12 | 10–12 |
| Isolation légère (élévations latérales, oiseau) | 15–20 | 12–20 | 12–15 | 12–15 |
| Poids du corps (tractions) | 6–10 | 6–10 | 5–8 (sans lest : 6–10) | 5–8 (sans lest : 6–10) |
| RIR | 1–2 | 1–2 | 1–2 | 2–3 |

Dans le moteur de référence : `accessoryNext` (v0.6), qui tient pour chaque exercice une charge, des reps visées et, pour les tractions sans lest, un niveau.

- **Toutes les séries au haut de la plage, au RIR visé** → séance suivante : +1 pas de charge, et les reps visées repartent du bas de la plage. Pas : haltères +2 kg, machine et poulie +1 cran, barre +2,5 kg (l'incrément de l'athlète), lest +1,25 kg.
- **Sinon, les reps montent** : +1 rep visée à la séance suivante, jusqu'au haut de la plage. Le geste ✓ vaut « toutes les séries aux reps visées, au RIR visé » ; le détail donne les reps de chaque série.
- **Une coche par série (v0.7).** L'app coche les séries une à une (`{ sets: n }`). Toutes cochées : c'est le geste ✓. S'il en manque une : rien ne change, l'exercice ne progresse que sur une séance complète. Le détail des reps, quand il est saisi, l'emporte sur les coches (T105).
- **Une série sous le bas de la plage** → −5 %, au moins un pas, et retour en bas de plage.
- **Changement de bloc** : la charge reste, et les reps visées sont ramenées dans la nouvelle plage. **Deload et affûtage** : rien ne change, quelle que soit la validation.
- Exemple (T73) : rowing haltères à 24 kg en ACC (10–12), validé ✓ : 10, 11 puis 12 reps, ensuite 26 kg et 10 reps. 12 et 9 reps saisies → 22 kg et 10 reps. Triceps à la poulie au cran 8, 15 reps ✓ → cran 9 et 12 reps.
- **Tractions lestées** (défaut) : les reps montent d'abord. Quand toutes les séries atteignent le haut de la plage, on ajoute 1,25 kg de lest (T19). L'app affiche le lest : « PDC », « +1,25 kg »… Sous le bas de la plage au poids du corps, on prend un élastique d'assistance. En deload : 5 reps à RIR 3–4.
- **Tractions sans lest** (v0.6, ton profil : jamais de lest) : plage 6–10 dans tous les blocs.
  - Toutes les séries en haut de plage, au RIR visé → le haut de plage monte d'une rep, jusqu'à 12.
  - Au-delà, niveau suivant, qui repart à 6–10 : tractions tempo (descente en 3 s), puis tempo et pause (1 s menton au-dessus de la barre).
  - Sous 6 reps : les reps visées repartent de la série la plus faible + 1 (pas d'élastique : barre et disques seulement). À un niveau au-dessus du premier, on revient au niveau précédent, 10 reps visées.
  - Deload : 5 reps à RIR 3–4.
  - Exemple (T74) : 10 reps ✓ → plage 6–11, puis 6–12, puis tractions tempo en 6–10. 4 et 3 reps → 4 visées. Tempo à 5 et 4 reps → retour aux tractions, 10 visées.
- Une perte de poids rend les exercices au poids du corps plus faciles, et la double progression en tient compte toute seule.
- L'audit tire 300 séances au hasard par exercice, phase et option de tractions (contrôle `RENFORCEMENT`) : 1 à 3 séries (INV-02), charges au pas de l'équipement, rien ne change en deload ni en affûtage, tractions sans lest jamais lestées, niveau et plage dans leurs bornes.
- **Exercices au nom générique** (ex. « Triceps », à la poulie ou autrement) : la précision de l'exercice importe peu, seule la double progression compte.
- Le nombre de séries suit la table 8.1, avec 3 au maximum (INV-02).

### 9.8 Repos prescrits (v0.7)

Jusqu'en v0.6, les repos étaient indicatifs : une ligne de plages, que rien n'appliquait. Ils sont maintenant **prescrits série par série** (`restFor`), pour deux raisons.

- **Le RPE d'une série dépend du repos qui la précède.** Le moteur lit le ressenti des top sets pour suivre l'e1RM (§11). Un top set fait après 2 min un jour et après 6 min un autre ne mesure pas la même chose : un repos tenu rend le ressenti comparable d'une séance à l'autre.
- **Le repos long sert la force.** Entre 50 et 90 % du 1RM, 3 à 5 min de repos permettent plus de reps sur plusieurs séries, et de plus grands gains de force, qu'un repos court (de Salles et al., 2009). Chez des pratiquants entraînés, il faut plus de 2 min pour maximiser la force (Grgic et al., 2018) ; en 8 semaines, 3 min ont donné plus de force et de masse que 1 min (Schoenfeld et al., 2016). Pour l'hypertrophie, donc pour le renforcement, l'effet du repos s'efface au-delà de 60 à 90 s (Singer et al., 2024).

Repos après une série, au réglage normal :

| Série | Squat, deadlift | Bench |
|---|---|---|
| Top set ou single, RPE 8,5 ou plus | 5 min | 4 min |
| Top set ou single, RPE 7,5 ou 8 | 4 min | 3 min 30 |
| Top set ou single, RPE 7 ou moins | 3 min 30 | 3 min |
| Back-off, RPE 7,5 ou plus | 3 min 30 | 3 min |
| Back-off, RPE 7 ou moins, ou sans RPE (charge à −10 %) | 3 min | 2 min 30 |
| Série droite (Technique), RPE 7 ou plus | 3 min | 2 min 30 |
| Série droite (Technique), RPE 6,5 ou moins | 2 min 30 | 2 min |
| Deload, série à un % de l'ouverture | 2 min | 2 min |
| Ouverture (J-7, J-10) | 4 min | 3 min 30 |
| Essai d'un mock meet | 10 min | 10 min |

| Renforcement | Repos |
|---|---|
| Composé (rowing, tirage) et poids du corps (tractions) | 2 min |
| Isolation (curl, triceps, leg curl) | 1 min 30 |
| Isolation légère (élévations latérales, oiseau) | 1 min |

| Échauffement et enchaînements | Repos |
|---|---|
| Palier sous 65 % de la 1re charge de travail | 1 min |
| Palier à 65 % ou plus | 1 min 30 |
| Dernier palier avant un top set (la série témoin) | 2 min 30 |
| Dernier palier avant un single lourd, un essai de mock ou une ouverture | 3 min |
| Dernier palier avant des séries droites, un deload ou des % de l'ouverture | 2 min |
| Dernière série d'un exercice : le temps de changer de barre | 2 min (1 min entre deux exercices de renforcement) |

- **Le bench repose moins** que le squat et le deadlift : moins de masse musculaire en jeu, charges plus légères, fatigue générale plus faible.
- **Les essais d'un mock meet** reposent comme en compétition, où il faut compter 8 à 12 min entre deux passages (§13.2) : c'est une répétition du jour J, pas une séance à boucler vite.
- **Le RPE réel remplace le RPE prévu** dès que l'athlète l'a donné. Un top set prévu à 8,5 et noté « plus facile » (RPE 7,5) : 4 min au lieu de 5 au squat. Noté « plus dur » : 5 min, le maximum de la table.
- **Réglage de l'athlète** (`opt.rest`) : courts (× 0,8), normaux, longs (× 1,2). Le résultat est arrondi à 15 s et reste dans les bornes de sa famille, quel que soit le réglage :

  | Famille | Bornes | Exemple au squat : courts · normaux · longs |
  |---|---|---|
  | Top set, single | 3 à 6 min | @ 8,5 ou plus : 4 min · 5 min · 6 min ; @ 8 : 3 min 15 · 4 min · 4 min 45 |
  | Back-off | 2 à 4 min | @ 7,5 ou plus : 2 min 45 · 3 min 30 · 4 min |
  | Série droite | 2 à 3 min 30 | @ 7 ou plus : 2 min 30 · 3 min · 3 min 30 |
  | Deload, % de l'ouverture | 1 min 30 à 2 min 30 | 1 min 30 · 2 min · 2 min 30 |
  | Ouverture | 3 à 5 min | 3 min 15 · 4 min · 4 min 45 |
  | Essai d'un mock meet | 8 à 12 min | 8 min · 10 min · 12 min, la plage du §13.2 |
  | Renforcement | 45 s à 2 min 30 | composé : 1 min 30 · 2 min · 2 min 30 |
  | Échauffement | 45 s à 3 min 30 | |
  | Changement d'exercice | 1 min à 2 min 30 | |

- **Rien après la dernière série** de la séance.
- **C'est une cible, pas une contrainte.** L'app lance le compte à rebours à chaque série cochée (§10.5) et signale la fin. Repartir 15 s plus tôt ou plus tard ne change rien ; ce qui compte pour le suivi, c'est que les repos se ressemblent d'une semaine à l'autre.

Exemple (T100), samedi d'ACC S3 en sèche : squat 1 × 5 @ 8,5 → 5 min, puis 2 × 5 @ 7,5 → 3 min 30, et 2 min pour passer au bench ; bench 1 × 5 @ 8,5 → 4 min, puis 3 min ; deadlift pausé 2 × 4 @ 6,5 → 2 min 30.

L'audit calcule le repos de chaque série de chaque plan, échauffements et renforcement compris, avec les trois réglages (contrôle `REPOS`, 53 274 séries) : multiples de 15 s, dans les bornes de leur famille, courts ≤ normaux ≤ longs, dans les plages du tableau au réglage normal, un top set jamais moins reposé que ses back-offs.

---

## 10. Autorégulation en séance

### 10.1 Check-in avant séance

**Facultatif.** Sans réponse, la séance reste en zone Normale : rien n'est exigé avant de s'entraîner. Les données passives (sommeil ou VFC d'une montre, poids d'une balance connectée) peuvent alimenter les signaux F3 et F4 (§12.1), mais ne modifient jamais une séance à elles seules.

**En un geste (v0.6, choix de l'athlète).** Une seule note de forme, de 1 à 5, tapée avant la séance. Une seule note de récupération demandée avant l'effort suit déjà le sens de la performance de la séance (échelle PRS, Laurent et al., 2011). La série témoin (§10.2), qui mesure au lieu de demander, prime sur la note.

| Note | Zone | Effets sur la séance |
|---|---|---|
| 5 | **Vert +** | Top set +0,5 RPE sous le plafond du bloc ; back-offs inchangées |
| 4 ou 3 | **Normal** | Séance prévue |
| 2 | **Orange** | Top set −0,5 RPE et une série de moins (plancher : 2 séries au total) ; les back-offs gardent leur écart de RPE au top set |
| 1 | **Rouge** | −0,5 RPE et RPE 7 au plus, séries au plancher, renforcement −1 série. Échange proposé avec la séance la plus légère qui reste dans la semaine |

- Avec une seule note, plus grossière que cinq, seule la note maximale débloque Vert +.
- **Rouge n'est jamais moins prudent qu'Orange (v0.6).** Un créneau prévu à RPE 7 restait à 7 en Rouge alors qu'Orange le descendait à 6,5 : Rouge enlève donc aussi 0,5 RPE avant de plafonner à 7. L'audit l'a trouvé (contrôle `SEANCE-DU-JOUR`).
- **Bonus seulement en ACC, TRANS et INT** (Vert +, et le +2,5 % de la série témoin), jamais une semaine allégée (décision hebdomadaire, reprise, semaine chargée), ni sur un lift en douleur (§12.4) ou en technique dégradée (§10.6). Vert + jamais en déficit agressif. Le plafond est celui du bloc (`rpeMaxFor`), donc INV-04 et INV-10 tiennent.
- **Créneaux Technique** (séries droites) : Orange et Rouge baissent le RPE et le nombre de séries de la même façon ; Vert + ne les change pas.
- **Échange (Rouge)** : la séance la plus légère qui reste dans la semaine (Lourd 3 points, Volume ou Modéré 2, Technique 1). Les deux séances gardent leur contenu, donc INV-07 tient. Pas d'échange en deload ni pendant le pic.
- **Les deloads, le mock, les ouvertures et les % de l'ouverture ne changent jamais.**

**Option : les 5 questions.** Sommeil, énergie, courbatures, stress, motivation, chacune notée de 1 (mauvais) à 5 (très bien). `R = moyenne − 3`, donc R ∈ [−2 ; +2] : Vert + si R ≥ 0,75, Normal si −0,5 < R < 0,75, Orange si −1,25 < R ≤ −0,5, Rouge si R ≤ −1,25. En déficit agressif, les seuils sont décalés de +0,25 : on bascule plus tôt en Orange ou en Rouge. Avec la note unique, ce décalage ne change aucune note.

Dans le moteur de référence : `readiness`, `sessionToday`, `swapSuggestion` (T15, T51 à T54). L'audit applique les notes, les séries témoins et les douleurs à chaque séance de chaque plan (`SEANCE-DU-JOUR`, 216 720 séances) : INV-01 à INV-07, zones ordonnées (Rouge ≤ Orange ≤ Normal ≤ Vert +), bonus seulement là où ils sont permis.

### 10.2 Série témoin

Après le palier d'échauffement à 90 % du top set, pour 1 rep (`witnessSet`), l'athlète peut indiquer « plus facile / normal / plus dur que d'habitude » (facultatif, « normal » par défaut). La vitesse est mesurée si l'option VBT est activée (§11.6).

- **La série témoin prime sur la note du check-in (v0.6)** : elle mesure le jour même, la note est un ressenti. Elle vaut pour l'exercice qu'elle précède.
- **Plus dur** → effets Orange, ou Rouge si la note donnait Rouge. Pas de bonus, même avec une note de 5.
- **Plus facile** → au moins Normal, même avec une note de 1 ou 2, et +2,5 % sur le top set, sous le plafond RPE du bloc (arrondi vers le bas) ; les back-offs suivent l'e1RM du jour. Ce bonus remplace le +0,5 RPE de Vert + : ils ne se cumulent pas. Au plafond du bloc (dernière semaine), il n'y a pas de bonus.
- Exemple (T53) : squat Lourd en ACC S1, sèche, top set prévu 5 @ 7,5 à 135 kg. Série témoin à 122,5 kg. « Plus facile » : 137,5 kg, back-offs à 130 kg. « Plus dur » : 5 @ 7 à 132,5 kg, puis 1 back-off à 125 kg.
- Si l'athlète a fait le top set à une autre charge que la charge prescrite (série témoin, ou charge changée à la main) et le valide « comme prévu », le moteur le compte à la charge réellement faite : c'est une vraie mesure, pas une confirmation de la prédiction (§11.3, T39). En v0.4, cette séance plus lourde était perdue.

### 10.3 Après le top set (recalcul en direct)

1. L'athlète valide le top set en un geste (§10.5), ou saisit le détail `charge × reps @ RPE` → `e1RM_jour` → les back-offs sont recalculées (§9.3).
2. RPE réalisé ≥ cible + 1 → −1 back-off (au moins 1 back-off restant) et flag.
3. RPE réalisé ≥ 9,5 alors que la cible était ≤ 8,5 → une seule back-off à −10 % fixe, et signal de fatigue.
4. RPE réalisé ≤ cible − 1 → back-offs recalculés (donc plus lourds), **jamais de série supplémentaire** (INV-01). L'e1RM est mis à jour pour la suite.
5. Échec (reps manquées) → arrêt de l'exercice, ou 1 back-off à −10 % au choix ; signal F5.

Avec la validation en un geste : « plus dur » déclenche la règle 2, ou la règle 3 si la cible était 8,5 ou plus ; « plus facile » déclenche la règle 4, et « raté » la règle 5. Les charges à −10 % sont calculées depuis le top set.

### 10.4 Règles d'arrêt

- Pendant les back-offs : si le RPE dépasse la cible de 1,5 ou plus, ou atteint 9,5 (INV-04), on arrête les back-offs restantes (ou −5 %).
- Une back-off manquée arrête l'exercice (signal F5).
- Douleur ≥ 4/10 pendant l'exercice → arrêt de l'exercice et substitution proposée (§12.4).
- **En un geste (v0.6)** : une back-off « plus dur » (+1 RPE) n'arrête rien ; « plus dur, à la limite » (+2) arrête. Exemple (T55) : back-offs prévues 2 × 5 @ 6,5 à 127,5 kg ; « à la limite » sur la première → arrêt, ou la seconde à 120 kg (`backoffCheck`).
- **VBT (option, §11.6)** : une back-off au moins 15 % plus lente que la 1re back-off arrête aussi les suivantes, si la vitesse est calibrée pour l'exercice (T75).

### 10.5 Validation en un geste

L'app est conçue pour que l'athlète **n'ait rien d'autre à faire que valider ses séries**. Chaque série s'affiche avec sa charge, ses reps et son RPE prévu.

**Une coche par série (v0.7).** La demande de l'athlète : ouvrir l'app, tomber sur sa séance, cocher chaque série faite au RPE prévu, et voir le chrono de repos partir. La coche ✓ est donc le geste de toutes les séries, top sets compris. Elle veut dire « faite comme prévu, au RPE prévu », et elle lance le repos prescrit (§9.8). Quand un top set ne s'est pas passé comme prévu, un autre bouton le dit, en un geste lui aussi.

| Série | Geste | Ce que le moteur en déduit |
|---|---|---|
| Échauffement | **✓** par palier ; « passer » pour un palier ou pour tout l'échauffement | Enregistrement. La série témoin garde ses trois réponses (§10.2) |
| Renforcement | **✓** par série ; ✗ si l'exercice n'a pas été fait | Double progression quand toutes les séries sont cochées (§9.7) |
| Back-off, série droite | **✓** (ou ✗). Facultatif (v0.6) : « plus facile », « plus dur » ou « à la limite » | ✓ vaut le RPE prévu. Un ressenti donné sert aux règles d'arrêt (§10.4), au buffer des back-offs (§9.3) et au ratio d'une variante en séries droites (§11.4) |
| Top set ou single | **✓** : comme prévu | RPE réalisé = RPE prévu : l'e1RM prédit est confirmé (§11.3) |
| | **Plus facile**, puis « de combien ? » (facultatif) : **1 rep** de plus en réserve, **2**, ou **3 ou plus** | RPE réalisé = prévu − écart (au moins 4). Sans réponse : écart de 1 |
| | **Plus dur**, puis « de combien ? » (facultatif) : **1 rep** de moins, ou **à la limite** | RPE réalisé = prévu + 1, ou + 2 à la limite (au plus 10). Sans réponse : + 1 |
| | **Raté**, avec le nombre de reps réussies | `reps réussies @ RPE 10` |
| | Après « plus dur » ou « raté », facultatif (v0.6) : **« où ça a coincé ? »**, trois puces par lift | Point faible du lift après 3 réponses concordantes (§10.7) |
| Toute série | **Détail** (optionnel) | Charge, reps et RPE saisis : ils remplacent les valeurs implicites |

- **Le ressenti n'est demandé que sur les top sets et les singles.** Estimer ses répétitions en réserve est plus précis près de l'échec et sur les séries courtes et lourdes (Halperin et al., 2022) : c'est là que l'information a de la valeur. Sur les back-offs et les séries droites, le moteur suppose le RPE prévu, sauf si l'athlète en dit plus (v0.6) : rien n'y est demandé, et ✓ reste le geste par défaut.
- **La coche vaut « comme prévu », sur les top sets et les singles aussi (v0.7).** De la v0.4 à la v0.6, aucun des quatre boutons n'était mis en avant, pour ne pas pousser à valider par réflexe : dans les simulations, un athlète qui progresse de 16 % par an mais valide tout « comme prévu » finit l'année avec un e1RM sous-estimé de 7 % et s'entraîne 0,8 RPE sous le prévu (§11.8). Ce risque n'a pas disparu avec la coche. Trois garde-fous le tiennent :
  - « plus facile », « plus dur » et « raté » restent à un geste, à côté de la coche du top set, pas au fond d'un menu ;
  - le rappel après 6 « comme prévu » de suite (ci-dessous) ;
  - le mode auto de l'e1RM (§11.9) : quand presque tout est validé « comme prévu », le moteur ne s'y fie pas. Il garde la règle de la v0.5, et le filtre ignore les « comme prévu » au-delà de 6 de suite.

  La coche n'est juste que si la série était vraiment au RPE prévu. C'est la seule chose que l'app demande à l'athlète.
- **Le ressenti pèse plus** dans le **mode calibration** (les 2 premières semaines de charge d'un nouvel athlète) et sur les singles de contrôle (§7.6) : α = 0,6.
- **Rappel** : après 6 top sets de suite validés « comme prévu » sur un même lift, l'app rappelle à quoi servent « plus facile » et « plus dur ». Sans eux, le moteur ne peut pas apprendre la vitesse de l'athlète (§11.3).
- **Les quatre réponses suffisent** (la coche et les trois boutons) pour l'écart courant. Un écart de 1 RPE vaut environ 3 % d'e1RM, et l'erreur moyenne d'estimation des répétitions en réserve est de l'ordre d'une répétition (Halperin et al., 2022). Une échelle plus fine donnerait une précision illusoire. L'athlète qui veut plus de précision saisit le détail.
- **« De combien ? »** (v0.5) n'affine pas l'échelle : il distingue « un peu » de « beaucoup », ce que l'athlète sait dire même quand son estimation exacte est imprécise. En v0.4, « plus facile » valait toujours 1 RPE : quand les charges étaient beaucoup trop légères, chaque « plus facile » ne faisait monter l'e1RM que de 1 à 2 % (3 % observés × α de 0,4 ou 0,6). Dans les simulations, avec une force réelle 12 % au-dessus de l'e1RM de départ, le moteur est recalé en 3 semaines au lieu de 6, et les semaines trop faciles passent de 3,1 à 1,4 sur l'année (§11.8). Les puces s'affichent sous le bouton tapé, sans rien présélectionner ; ne pas répondre garde l'écart de 1. Un écart de 2 ou plus, donné ainsi, confirme aussi un écart de plus de 8 % (§11.3).
- **Le RPE affiché doit toujours correspondre à la charge**, sinon les boutons perdent leur sens. Une charge minorée en cachette sous un RPE prévu de 8 ferait *baisser* l'e1RM chaque fois que l'athlète répond « plus facile ». C'est pourquoi la semaine d'introduction baisse le RPE cible au lieu de minorer la charge (§7.2). Le test T25 vérifie cette propriété sur tous les créneaux.

**Exemple** : squat Lourd en ACC S1, maintien, E = 170. Le moteur prévoit un top set de 5 @ 7 à 132,5 kg, puis 3 × 5 @ 6 à 125 kg.

| Validation | RPE retenu | e1RM du jour | Back-offs (§10.3) | E après la séance (§11.3) |
|---|---|---|---|---|
| Comme prévu | 7 | 168,6 | 3 × 5 à 125 kg | 170 (prédiction confirmée) |
| Plus facile | 6 | 173,9 | 3 × 5 à 130 kg (règle 4) | 171,6 (α = 0,4) |
| Plus facile, de 2 reps | 5 | 179,3 | 3 × 5 à 130 kg (règle 4, sous le top set : INV-05) | 173,7 (α = 0,4) |
| Plus facile, de 3 ou plus | 4 | 187,4 | 3 × 5 à 130 kg (idem) | 177,0 (écart de +10,2 %, confirmé par « 3 ou plus » : α = 0,4) |
| Plus dur | 8 | 163,4 | 2 × 5 à 122,5 kg (règle 2) | 167,4 (α = 0,4) |
| Plus dur, à la limite | 9 | 158,3 | 2 × 5 à 117,5 kg (règle 2) | 165,3 (α = 0,4) |
| Raté, 4 reps | 10 | 148,5 | arrêt, ou 1 × 5 à 120 kg (règle 5) | 166,8 (écart de −12,6 % : α = 0,15 et confirmation demandée) |

### 10.6 Technique dégradée (v0.6)

Un geste facultatif sur un top set ou un single : **« technique dégradée »** (dos qui s'arrondit, genoux qui rentrent, barre qui part loin…). Un RPE ne dit rien de la technique : une charge levée avec une technique qui casse n'est pas une force acquise.

- **La série ne fait pas monter l'e1RM.** « Plus facile » avec ce geste laisse l'e1RM tel quel ; « plus dur » le fait baisser normalement (T57 : 170 reste 170, ou passe à 167,5).
- **2 indicateurs en 14 jours sur un lift** → plafond RPE du lift −0,5 et une note technique (filmer la série, revoir le placement, alléger la variante). Le plafond est posé tout de suite et levé seulement au début d'un bloc, comme le déficit agressif, pour respecter INV-09 (`techniqueCap`). Pas de bonus de séance sur ce lift (§10.1).
- **Échecs répétés** (2 top sets ratés en 14 jours sur un même créneau, §14) : un indicateur technique de plus.
- L'audit pose le plafond à chaque semaine de chaque plan, sur chaque lift : jamais plus de +0,5 RPE d'une semaine à l'autre (`RETOURS`).

### 10.7 Point de blocage (v0.6)

Après un top set ou un single validé « plus dur » ou « raté », l'app pose une question facultative : **« Où ça a coincé ? »**. Trois puces par lift y répondent ; ne pas répondre ne change rien.

| Lift | Puces → point faible (§5.5) |
|---|---|
| Squat | En bas, à la sortie du trou → `hole` · À mi-parcours, le buste bascule → `torso` · Position, profondeur → `depth` |
| Bench | Au décollage de la poitrine → `chest` · Au verrouillage → `lockout` · La barre part, trajectoire → `path` |
| Deadlift | Au sol → `floor` · Au passage des genoux, au verrouillage → `knees` · Le dos s'arrondit → `back` |

- **Règle** (`weakPointOf`) : sur les 12 dernières semaines, au moins **3 réponses** pour un lift, dont **60 %** au même endroit, désignent son point faible. Une réponse isolée ne dit rien, car un raté peut venir de la fatigue du jour.
- **Un point faible déclaré au profil l'emporte toujours** (§4.1).
- Le point faible agit à la rotation suivante (§5.6), jamais en cours de cycle. Il ne change ni l'e1RM ni les charges.
- **Exemple (T77)** : au deadlift, les réponses des 3 dernières semaines sont « au sol », « au sol », « aux genoux ». Le point faible est le décollage du sol (2 sur 3). À la fin du cycle, le deadlift pausé gagne 1 point, car le déficit cible mieux le décollage. Il passe au déficit, même sans lift prioritaire.

---

## 11. Estimation et suivi de l'e1RM

### 11.1 e1RM d'une série

`e1RM_série = charge / %(reps, RPE)`. La série est valide si reps ≤ 8 (mouvements principaux) et RPE ≥ 6. Une série faite à RPE 10 est valide, et une série ratée compte comme `reps réussies @ RPE 10` (§10.5).

### 11.2 e1RM de séance

Moyenne pondérée des top sets et singles valides. Le poids est le produit de deux facteurs :

- **reps** : 1–3 → 1 · 4–5 → 0,9 · 6–8 → 0,7 ;
- **RPE** : ≥ 8 → 1 · 7–7,5 → 0,8 · 6–6,5 → 0,6.

Les séries droites comptent × 0,5. Les back-offs sont exclues, car biaisées par la fatigue, sauf s'il n'y a aucune autre donnée.

### 11.3 Prédiction, lissage et vitesse de progression

**v0.6** : ces règles fixent l'e1RM au départ, et tant que les retours de l'athlète sont trop rares. Ensuite, le filtre de Kalman du §11.9 les remplace (mode auto, adopté sur simulation : écart de suivi −15 %).

Au passage à chaque semaine de charge (ACC, TRANS, INT), le moteur **prédit** l'e1RM avec la vitesse de progression de l'athlète. Les validations de la semaine **corrigent** ensuite cette prédiction :

```
E ← E × (1 + g × m_lift)           prédiction, au passage à une semaine de charge
E ← E + α × (e1RM_séance − E)      correction, après chaque séance       α = 0,4
```

`g` est la vitesse par défaut, par semaine de charge, et `m_lift` le facteur appris pour l'athlète et le lift (1 au départ). C'est la **seule** définition de la progression attendue dans cette spécification : prédiction de la semaine, progression attendue d'un cycle (bilan, §12.3), rotation des variantes (§5.6), passage au maintien (§8.5) et projections (§11.7) en dérivent.

| `g`, par semaine de charge | Déficit | Maintien | Surplus |
|---|---|---|---|
| Intermédiaire | +0,1 % | +0,2 % | +0,25 % |
| Avancé | +0,05 % | +0,1 % | +0,15 % |
| Élite | 0 | +0,03 % | +0,05 % |

En déficit agressif (§8.2), g = 0. Pour un intermédiaire en cycles off-season (§7.6) validés « comme prévu », cela donne +0,6 % par cycle de 8 semaines en déficit (≈ 4 %/an), +1,8 % par cycle de 11 semaines au maintien (≈ 8,9 %/an) et +2,5 % par cycle de 12 semaines en surplus (≈ 11,4 %/an).

- **D'où viennent ces valeurs.** Les données de compétition montrent +7,5 à 12,5 % la première année, puis un net ralentissement : ≈ 20 % au bout de 10 ans (van den Hoek et al., 2024). La moyenne cache une forte dispersion, et les plus forts progressent le plus lentement (Latella et al., 2020). En déficit, les gains de force sont bien moins touchés que ceux de masse maigre (Murphy & Koehler, 2022) : g reste positif, mais 2 fois plus petit qu'au maintien. Ce sont des points de départ : la vitesse de chaque athlète est apprise.
- **« Comme prévu » confirme la prédiction** : E ne bouge pas. Sans cette règle, l'arrondi à 2,5 kg ferait dériver l'e1RM à chaque séance : 132,5 kg pour 5 @ 7 donne 168,6, pas 170. **Sauf si la charge faite n'est pas la charge prescrite** (série témoin, §10.2) : la série est alors une vraie mesure, lissée avec α = 0,4. 135 kg au lieu de 132,5 pour 5 @ 7 « comme prévu » donne un e1RM du jour de 171,8, et E passe de 170 à 170,7 (T39).
- **Pourquoi une progression prévue.** Sans elle, un athlète qui ne fait que valider « comme prévu » ne progresserait jamais. Avec elle, l'app fait monter les charges toute seule, et chaque « plus dur » ou « raté » ramène la prédiction à la réalité. Pas de progression en deload, en Réalisation ni en Affûtage.
- **Apprentissage de la vitesse** (au bilan de cycle, §12.3). La progression se mesure d'un single de contrôle au suivant : deux points pris au même moment du cycle, donc avec la même fatigue.

  ```
  m_obs = ( (E1 / E0)^(1/n) − 1 ) / g        n = prédictions appliquées entre les deux singles
  m     ← clamp( 0,5 × m_obs + 0,5 × m ; 0 ; 2 )
  ```

  Conditions : g > 0, n ≥ 4, au moins 2 « plus facile » ou « plus dur » sur le lift pendant le cycle, et **pas au premier bilan**. Sans ressenti, seuls les échecs feraient bouger l'e1RM, et l'apprentissage ne pourrait que ralentir l'athlète. Avec m = 2, un intermédiaire au maintien est prévu à +18,5 % par an au lieu de 8,9 %.
- **Pas d'apprentissage au premier bilan** (premier cycle, ou reprise après une absence, §14). Son point de départ n'est pas un single de contrôle mais l'e1RM déclaré, ou un vieux max : ΔE mélange la progression et l'erreur de départ. En v0.4, un départ sous-estimé de 8 % faisait croire à une vitesse 4 fois plus rapide que prévu (m = 2 dès le premier bilan), un départ surestimé de 6 % à une vitesse nulle (m = 0 : aucune progression prévue pendant tout le cycle suivant), et même un départ juste donnait m = 0,72, parce qu'il comparait un e1RM reposé à un single pris avec la fatigue du cycle (T41, §11.8).
- **Tendance** : deux validations de suite dans le même sens sur un lift (« plus facile » puis « plus facile » ; « plus dur » ou « raté », deux fois) signalent un écart systématique, pas du bruit → α = 0,6. L'e1RM rattrape alors la vraie force en 2 ou 3 séances au lieu de 5 ou 6.
- Écart > 8 % → α = 0,15, et l'application demande une confirmation (erreur de saisie ?). Si la validation précédente allait dans le même sens, ou si l'athlète a répondu « 2 », « 3 ou plus » ou « à la limite » à « de combien ? » (§10.5), l'écart est confirmé : c'est une mesure normale, qui garde l'α du cas (0,4 ; 0,6 en tendance, en calibration ou sur un single de contrôle). La v0.4 ramenait tout écart confirmé à 0,4 : en tendance, « 3 ou plus » pouvait alors faire moins bouger l'e1RM que « 2 » (deadlift 5 @ 8 à 142,5 kg : 182,1 contre 182,2), justement quand c'était beaucoup trop facile (T38).
- Single à RPE ≥ 9, ou essai validé en compétition → α = 0,8.
- Single de contrôle @ 8 (§7.6) et mode calibration (§10.5) → α = 0,6.
- Semaine perdue → E × 0,97 ; absence de 14 jours ou plus → E × 0,95, et semaine de reprise (§14).
- Sortie de déficit → α = 0,6 pendant 2 semaines.
- Chaque e1RM porte son **incertitude** (v0.6, §11.9) : un écart type qui grandit sans retour et se resserre à chaque validation. L'app affiche l'e1RM ± cet écart type.

### 11.4 Ratios des variantes

`E_variante = E_compét × ratio`. Après le top set d'une variante, le moteur lisse son e1RM comme au §11.3 : `ΔE_variante = E_variante lissé − E_variante`. Puis :

```
E_compét ← E_compét + 0,5 × ΔE_variante / ratio                                   toujours
ratio    ← clamp( ratio + 0,25 × ΔE_variante / E_compét ; plage du §5.3 )          si le mouvement de compét. a une donnée de moins de 14 jours
```

- Le **mouvement de compétition** met à jour E_compét (§11.3) et date sa dernière donnée.
- **La moitié de l'écart va toujours au lift**, comme en v0.4 : une variante qui progresse fait progresser son lift.
- **Un quart corrige le ratio** quand le mouvement de compétition a été mesuré récemment : l'écart qui reste vient alors en partie de la variante elle-même. Le ratio reste dans sa plage du §5.3.
- **Pourquoi ce partage.** Les simulations (§11.8) ont départagé trois règles, avec des ratios réels différents de ceux du moteur (high-bar 0,96 au lieu de 0,92, bench 2ct 0,92 au lieu de 0,95) :
  - **ratio fixe (v0.4)** : un ratio faux tirait l'e1RM du lift à chaque séance (erreur sur les variantes 3,0 %, séries ratées 1,1 %) ;
  - **tout sur le ratio** (première version de la v0.5) : le squat ne recevait plus qu'un top set sur trois et son suivi se dégradait (écart de suivi de 1,0 à 1,1 %, séries ratées de 0,3 à 0,4 % dans nos essais) ;
  - **partage 50 % lift, 25 % ratio** (retenu) : erreur sur les variantes 1,6 %, séries ratées 0,4 %, sans coût sur le suivi du lift.
- **Exemple** (T40) : squat high-bar en ACC S1, sèche, 115 kg. « Plus facile » avec un squat mesuré 2 jours plus tôt : E squat passe de 170 à 171,4 et le ratio de 0,92 à 0,924. À la même semaine du bloc, le high-bar passerait de 115 à 117,5 kg.
- **Séries droites (v0.6)** : les variantes tenues en séries droites (créneaux Technique : squat pausé, deadlift pausé, bench 2ct du jeudi) acceptent le ressenti facultatif des back-offs (§10.5). En v0.5, leur ratio ne bougeait jamais, et un ratio faux de 3 à 5 % y décalait le RPE réel d'environ 1 séance après séance.
  - **Règle** (`applyStraightSet`) : une série droite compte × 0,5 (§11.2). L'écart lissé (§11.3, tendance comprise) est donc divisé par deux, et **il va en entier au ratio de la variante**, si le mouvement de compétition a une donnée de moins de 14 jours. L'e1RM du lift ne bouge pas, et une série droite du mouvement de compétition lui-même ne change rien.
  - **Pourquoi tout au ratio** : le mouvement de compétition est mesuré par ses propres top sets chaque semaine. Une série droite de variante qui s'écarte dit surtout que son ratio est faux.
  - **Exemple** (T71) : squat pausé 2 × 4 @ 6 à 115 kg (ACC S1, sèche), « plus facile », squat mesuré 4 jours plus tôt : écart de 0,6 kg, ratio 0,87 → **0,8736**, E squat inchangé. Un 2e « plus facile » la semaine suivante (tendance, α = 0,6) : **0,8778**, et le créneau passe à 117,5 kg à la même semaine du bloc. Sans squat récent, rien ne change.
  - **Règle candidate** (`RULES.straightTransfer`, désactivée) : le partage des top sets (50 % au lift, 25 % au ratio), et le mouvement de compétition en séries droites qui met à jour son e1RM. Même exemple : E squat 170,35 et ratio 0,8709. Elle touche l'e1RM : la règle d'adoption l'a laissée en option (§11.8).
  - **Simulations** (§11.8) : avec des ratios faux de 3 à 5 %, les séries droites faites à +1,5 RPE ou plus du prévu passent de 33 % à 5 %, et l'erreur sur les variantes de 3,5 à 1,4 %. Avec des ratios justes, le ressenti ajoute un peu de bruit : 1,3 % → 1,9 % de séries à +1,5 RPE.

### 11.5 Calibration individuelle de la table RPE (avancé)

Certains athlètes font plus de reps que la moyenne à un pourcentage donné, d'autres moins. On modélise cela par lift avec un facteur `s` :

```
%_athlète(n) = %_RTS( 1 + s × (n − 1) ),   s ∈ [0,7 ; 1,3]
```

Entre deux points de la table, le pourcentage est interpolé (`pct(reps, RPE, s)`). Exemple (T72) : %(5 ; 8) = 81,1 % à s = 1, 78,1 % à s = 1,2, 84,2 % à s = 0,8 ; un single à RPE 10 reste à 100 %. Bench du samedi en ACC S1 en sèche : 92,5 puis 87,5 kg à s = 1, **87,5 puis 82,5 kg** à s = 1,2, **95 puis 90 kg** à s = 0,8.

**Option, désactivée par défaut (v0.6, `RULES.rpeCurve`).** Elle ne passe pas la règle d'adoption (§11.8).

- **Ce qu'on mesure.** Avec la pente s0 en vigueur, un athlète dont la vraie pente est s fait ses séries à un RPE décalé de `d ≈ c + β × (n − 1)`, avec `β = 1 − s0 / s`. `c` est l'écart commun à toutes les séries, celui de l'e1RM.
- **Estimation** (`fitRpeCurve`) : β par moindres carrés sur les écarts de ressenti des top sets et singles du mouvement de compétition (RPE implicite ou saisi − RPE prévu ; un raté compte ses reps manquées). Les écarts sont **centrés semaine par semaine** : seules comptent les différences entre créneaux d'une même semaine (un single, un 5, un 7), pas la fatigue qui monte ni l'e1RM qui bouge d'une semaine à l'autre.
- **Conditions** : au moins 30 séries valides (reps ≤ 8, RPE prévu ≥ 6) faites avec s0, et au moins deux tailles de série dans une semaine. β doit être net : au moins 3 erreurs types, chaque semaine centrée comptant pour un degré de liberté. Alors `s = s0 / (1 − β)`, borné à [0,7 ; 1,3], réestimé toutes les 4 semaines sur les séries faites avec la nouvelle pente.
- **Avec des RPE saisis en détail**, la pente est retrouvée exactement : 0,8, 1 ou 1,2 sur 36 séries (T72). Avec des écarts arrondis au RPE entier, comme ceux de la validation en un geste : 1,25 pour une vraie pente de 1,2.
- **Pourquoi pas la règle de la v0.5.** Elle ajustait s pour minimiser la dispersion des e1RM sur différentes plages de reps dans une fenêtre de 2 semaines. Codée, elle envoyait le squat et le deadlift à la borne de 0,7 et dégradait le suivi de 72 %. En 2 semaines, l'e1RM bouge et la plage de reps change avec la semaine du bloc. Et un « comme prévu » confirme toujours la pente en vigueur, quelle qu'elle soit.
- **Seulement le mouvement de compétition** : avec les variantes, l'erreur de leur ratio se mêlait à la pente (+66 % d'erreur de suivi avec des ratios faux, dans nos essais).
- **Limites** (simulations, §11.8) :
  - dans le template 5 jours, seul le bench a deux top sets de tailles différentes dans la semaine : la pente du squat et du deadlift n'est jamais identifiable, et elle reste à 1 ;
  - plus d'un quart des athlètes à pente 0,8 ou 1,2 ne la voient pas apprise en un an. Entre les deux créneaux du bench (7 et 5 reps), la pente ne décale le ressenti que de 0,4 à 0,6 RPE, sous la zone morte de la validation en un geste (±0,75 RPE) ;
  - seul un β grand passe le seuil : la première correction dépasse souvent la vraie pente, et la moitié des athlètes à s = 1,2 finissent l'année à la borne de 1,3.
- **Audit** (contrôle `COURBE`) : s de 0,7 à 1,3 sur tous les créneaux ; charges à l'incrément, back-offs sous le top set, « plus facile » et « plus dur » qui font bouger l'e1RM dans le bon sens, pourcentages monotones, single à RPE 10 = 100 %.

### 11.6 Option VBT (vitesse de barre)

Une caméra de smartphone ou un capteur peut mesurer la vitesse moyenne concentrique. L'option est désactivée par défaut, et aucun écran n'en dépend. Quand elle est activée, la vitesse **complète** le ressenti, elle ne le remplace pas :

- **Tendance et fatigue** (`vbtSlow`). Un top set plus lent de 6 % ou plus que la moyenne des 4 dernières séances à charge comparable (±2,5 %, mêmes reps) compte dans le signal F2 comme un top set à +1 RPE au moins (§12.1). Exemple (T75) : 0,50 m/s pour 0,55 en moyenne, soit −9 % → plus lent ; 0,53 m/s → non. Deux top sets de bench plus lents, validés « comme prévu » → F2 au bench.
- **Arrêt des back-offs.** Une back-off au moins 15 % plus lente que la 1re back-off arrête les suivantes (§10.4).
- **Pas de 1RM tiré de la vitesse seule.** Les profils charge-vitesse individuels ont tendance à surestimer le 1RM (Greig et al., 2023). La validité des apps varie beaucoup : Metric VBT compte bien les reps mais mesure mal la vitesse (Trowell et al., 2024), alors que Qwik VBT a donné les meilleurs résultats dans une validation sur 20 powerlifteurs (PLOS ONE, 2024).
- **Calibration par athlète** (`vbtCalibrate`). La vitesse n'est interprétée qu'après au moins 12 couples (vitesse moyenne du top set, RPE validé) sur au moins 21 jours, pour cet athlète et ce mouvement, avec des RPE qui varient d'au moins 1,5 et une vitesse qui baisse quand le RPE monte (droite `v = a + b × RPE`, b < 0). Avant, elle est enregistrée sans rien changer. Exemple (T75) : 8 couples → pas calibré ; 12 couples sur 22 jours, RPE de 7 à 8,5 → calibré, −0,05 m/s par point de RPE.
- **Seuils** : 6 % et 15 % sont des valeurs de départ (`VBT`), à régler avec les données réelles.

### 11.7 Projections

`projection(E, niveau, phase, semaines, m)` donne l'e1RM attendu après N semaines de cycles off-season dans une phase, avec la fourchette d'un athlète qui progresse 0,5 à 1,5 fois la vitesse attendue. L'app l'affiche au bilan de cycle et quand l'athlète envisage un changement de phase, pour montrer ce que coûte une sèche ou ce que rapporte un surplus. Tableaux pour S 170 / B 115 / D 175 : [progression.md](./progression.md#6-projections-pour-toi-s-170--b-115--d-175). En v0.6, `kalmanProjection` donne aussi une fourchette à 80 %, tirée de l'incertitude de l'e1RM et de la vitesse apprise (§11.9).

### 11.8 Simulations

[`reference/simulate.js`](./reference/simulate.js) fait valider leurs top sets, pendant un an, à des athlètes virtuels dont on connaît la vraie force : progression de 0 à +16 % par an, fatigue (0,4 % de force masquée par semaine de charge consécutive), forme du jour (±1,5 %), ressenti bruité (±0,5 RPE), validation honnête (avec « de combien ? ») ou « tout comme prévu ». Résultats sur 200 années simulées par scénario, avec la v0.5 et la v0.4 sur les mêmes athlètes ([progression.md](./progression.md#7-le-moteur-suit-il-ta-vraie-progression--simulations)) :

- **Validation honnête** : l'e1RM du moteur reste en moyenne à 1,0 ou 1,1 % de la force du moment, quelle que soit la vitesse, et l'effort moyen à moins de 0,1 RPE du prévu. Le facteur appris va de 0,27 (stagnation) à 1,59 (+16 % par an).
- **« Trop simple »** (force réelle 8 ou 12 % au-dessus de l'e1RM de départ) : recalage en 3 semaines (5 ou 6 en v0.4), 2 avec le mode calibration ; effort des 6 premières semaines de charge à −0,43 ou −0,63 RPE du prévu (−0,69 ou −1,23 en v0.4).
- **Validation « tout comme prévu »** : un athlète rapide finit l'année avec un e1RM sous-estimé de 6,7 %, s'entraîne 0,85 RPE sous le prévu et passe 19 semaines de charge sur 55 trop faciles. Un athlète qui stagne s'entraîne 0,55 RPE au-dessus, et seuls ses échecs (3,7 % des séries) corrigent le moteur. Aucune version ne corrige ce qu'elle ne voit pas.
- **Erreurs et ruptures** : un e1RM de départ surestimé de 6 % est rattrapé en 3 semaines (5 en v0.4) ; un saut de forme de +5 % en 2 semaines (3), une baisse de 5 % en 3 (4).
- **Ratios des variantes faux** : erreur sur les variantes en top set 1,6 % (3,0 % en v0.4), séries ratées 0,4 % (1,1 %).
- **Coût de la v0.5 au rythme normal** : écart de suivi inchangé (1,0 %), séries ratées 0,3 % dans les deux versions.
- **Limite** : la force de l'athlète virtuel progresse à vitesse fixe, quoi que fasse le moteur. Les simulations mesurent si le moteur suit la force et dose bien l'effort, pas si un meilleur dosage rend plus fort.
- **Règles candidates de la v0.6.** Une règle nouvelle qui touche l'e1RM ne devient la règle par défaut que si, sur les mêmes athlètes, l'erreur moyenne de suivi baisse d'au moins 10 % et qu'aucun scénario ne se dégrade de plus de 5 %, validateurs paresseux compris (`compareRule`). Sinon elle reste une option, avec ses chiffres :

| Règle | Erreur moyenne de suivi | Pire scénario | Décision |
|---|---|---|---|
| Échecs répétés : e1RM −2,5 % après 2 top sets ratés en 14 jours sur un créneau (§14) | −0,01 % | +0,08 % (baisse de forme de −5 %) | Option, désactivée. Les échecs sont rares (0,3 à 3,7 % des top sets), et après deux échecs la tendance (α = 0,6) a déjà fait baisser l'e1RM |
| Séries droites : partage des top sets, l'e1RM du lift bouge aussi (§11.4), contre le ratio appris seul | −3,75 % | 0,0 % (aucun scénario ne se dégrade) | Option, désactivée. Gain régulier (−4,5 à −5,9 % par scénario avec ressenti, −8,4 % avec des ratios faux, rien chez les validateurs paresseux), mais sous les 10 % : une série droite compte deux fois moins qu'un top set |
| Courbe reps-% personnelle (§11.5), sur 20 scénarios dont 4 à pente ≠ 1 | −1,44 % | +3,7 % (e1RM de départ surestimé de 6 %) | Option, désactivée. −10,1 % à pente 0,8, −7,5 % à 1,2, −3,1 % avec une pente par lift ; 0 à +3,7 % à pente 1 |
| e1RM par filtre de Kalman, mode auto (§11.9), sur 20 scénarios dont 4 nouveaux (RPE précis ou peu fiable, validateurs à moitié ou presque paresseux) | −15,3 % | 0,0 % (validateurs paresseux : exactement la v0.5) | **Adoptée**, règle par défaut de la v0.6. −20 à −34 % avec un ressenti honnête ; −4 à −8 % en stagnation, après une rupture et chez le presque paresseux. Fourchette juste : la vraie force y est 68 % du temps à ± 1 écart type |
| Filtre seul, sans repli sur la v0.5 (§11.9) | −15,1 % | +30,9 % (validateur paresseux, +8 %/an) | Non retenue : sans retour, le filtre ne voit presque que les échecs |
| Fiabilité du RPE apprise, ρ (§11.9), avec le mode auto | +0,9 % | +5,8 % (saut de force de +5 %) | Option, désactivée. Elle surestime ρ quand le RPE est normal ; −8,3 % seulement avec un RPE très peu fiable |

- **Pics de fatigue et décision hebdomadaire (v0.6, §12.2, §12.6).**
  - **Le modèle** : un pic masque 6 % de la force, sur les trois lifts ou sur un seul. Il en reste 60 % la semaine suivante, 20 % après un deload. Il arrive dans 8 % des semaines de charge, environ 3 fois par an.
  - **La comparaison** : mêmes athlètes et mêmes pics, sans puis avec la décision hebdomadaire, sur 300 années par scénario. Le moteur ne voit que les validations des top sets (F1, F2, F5).

  | Scénario | Top sets ratés | Séries à la limite (RPE ≥ 9,5 ou ratées) | Écart de suivi | Décisions par an |
  |---|---|---|---|---|
  | Sans pic | 0,32 → 0,31 % | 1,93 → 1,90 % | 1,04 → 1,05 % | 0,7 baisse de RPE, 0,06 avec une série en moins, aucun deload |
  | Pics sur les 3 lifts | 2,13 → 1,95 % | 4,63 → 4,18 % | 1,56 → 1,56 % | 2,0 baisses de RPE, 1,1 avec une série en moins, 0,55 deload réactif ; année de 55,4 semaines au lieu de 55 |
  | Pics sur le squat seul | 1,03 → 1,00 % | 2,93 → 2,85 % | 1,25 → 1,25 % | 1,7, 0,4, 0,07 deload complet et 0,08 partiel |
  | Ton cas (sèche puis maintien), pics sur les 3 lifts | 2,15 → 1,88 % | 4,78 → 4,28 % | 1,53 → 1,53 % | 1,9, 1,1, 0,66 deload complet et 0,04 partiel ; 49,4 semaines au lieu de 49 |
  | Pics sur les 3 lifts, tout validé « comme prévu » | 2,28 → 2,20 % | 4,90 → 4,80 % | 2,65 → 2,52 % | 0,2, 0,3, 0,29 deload |

  - **Sans pic**, la décision ne déclenche aucun deload : il n'y a pas de fausse alerte.
  - **Avec des pics**, elle évite environ un échec sur dix et une série à la limite sur dix, pour 0,55 à 0,66 deload réactif par an. Le suivi de l'e1RM ne change pas : la décision joue sur l'effort, pas sur l'estimation.
  - **Quand tout est validé « comme prévu »**, le moteur ne voit presque que les échecs : il décide peu et l'effet est plus faible.
  - **Limite** : dans le modèle, le repos efface la fatigue, sans effet d'entraînement en plus. Ces chiffres mesurent ce que la décision évite et ce qu'elle coûte en semaines, pas un gain de force.

- **Charges (v0.6, §9.3, §11.4, §11.5).** Mêmes athlètes, une année au maintien (cycles off-season, +8 %/an), 300 années par scénario, sans puis avec chaque règle. Pour les back-offs et les séries droites, l'athlète virtuel les valide aussi : ✓, ou « plus facile » ou « plus dur » quand son ressenti s'écarte d'au moins 0,75 RPE (± 0,75 RPE de bruit sur les séries droites).
  - **Buffer de fatigue appris (§9.3)**, selon la vraie fatigue des back-offs. Il ne touche pas l'e1RM : écart de suivi inchangé (1,04 %, 1,10 % pour le validateur paresseux).

    | Fatigue des back-offs | Effort réel − RPE prévu | Écart absolu au RPE prévu | Back-offs à RPE ≥ 9,5 ou ratées | Créneaux arrêtés (§10.4) |
    |---|---|---|---|---|
    | 0 % | −0,66 → −0,27 | 0,70 → 0,50 | 0 → 0,01 % | 0,3 → 1,9 % |
    | 2 % (le défaut) | −0,06 → −0,04 | 0,41 → 0,45 | 0,03 → 0,03 % | 3,0 → 4,2 % |
    | 5 % | +0,82 → +0,09 | 0,85 → 0,46 | 0,91 → 0,07 % | 31,9 → 7,0 % |
    | 5 %, back-offs toujours validées ✓ | +1,06 → +0,98 | 1,09 → 1,02 | 3,69 → 2,91 % | 0 → 0 % |

    Sans fatigue, des back-offs à leur vrai RPE s'arrêtent un peu plus souvent (1,9 % au lieu de 0,3 %) : c'est le bruit du ressenti, à RPE prévu au lieu de 0,66 en dessous. Validées toujours ✓, seuls les ratés font bouger le buffer.
  - **Séries droites (§11.4)** : sans ressenti (v0.5) / ratio appris (défaut de la v0.6) / partage des top sets (option). Ratios faux : squat pausé 0,83, deadlift pausé 0,80, bench 2ct 0,92, au lieu de 0,87, 0,83 et 0,95.

    | Scénario | Séries droites à +1,5 RPE ou plus | Erreur sur les variantes | Écart de suivi | Top sets ratés |
    |---|---|---|---|---|
    | Ratios justes | 1,3 / 1,9 / 1,3 % | 1,0 / 1,2 / 1,0 % | 1,04 / 1,06 / 1,00 % | 0,32 / 0,36 / 0,28 % |
    | Ratios faux | 33,2 / 5,1 / 8,5 % | 3,5 / 1,4 / 1,7 % | 1,12 / 1,11 / 1,02 % | 0,44 / 0,43 / 0,29 % |
    | Ratios faux, ton cas (sèche puis maintien) | 33,2 / 5,5 / 9,6 % | 3,5 / 1,5 / 1,8 % | 1,09 / 1,09 / 1,00 % | 0,50 / 0,49 / 0,32 % |

    Le ratio appris corrige l'essentiel. Le partage fait un peu mieux sur le suivi et les échecs, un peu moins bien sur les séries droites, et il touche l'e1RM : il reste une option (tableau des règles ci-dessus).
  - **Courbe reps-% personnelle (§11.5).** Pente apprise au bench en fin d'année ; celle du squat et du deadlift reste à 1 (§11.5).

    | Scénario | Écart de suivi | Pente apprise au bench |
    |---|---|---|
    | Pente 1, rythme normal | 1,04 → 1,07 % | 1 pour 98 % des athlètes |
    | Pente 1, e1RM de départ surestimé de 6 % (le pire) | 1,18 → 1,22 % | 1 pour 95 % |
    | Pente 0,8 | 3,94 → 3,55 % | 0,70 à 0,83 pour 68 % (0,70 pour 20 %), 1 pour 26 % |
    | Pente 1,2 | 3,59 → 3,32 % | 1,18 à 1,30 pour 66 % (1,30 pour 49 %), 1 pour 28 % |
    | Pente par lift : squat 1,15, bench 0,85, deadlift 1,25 | 3,06 → 2,96 % | 0,70 à 0,83 pour 43 %, 1 pour 53 % |
    | Pente 1,2, tout validé « comme prévu » | 1,62 → 1,62 % | 1 : aucun écart à voir |

    Une première version estimait mal son incertitude : elle comptait chaque série comme un degré de liberté, alors que centrer chaque semaine en consomme un. Elle se trompait de pente chez 14 % des athlètes à pente 1 et dégradait leur suivi de 10 %. Corrigée : 2 % des athlètes, et +2 % sur le suivi.

### 11.9 Incertitude de l'e1RM : filtre de Kalman (v0.6)

Jusqu'à la v0.5, l'e1RM est un nombre sans marge d'erreur, que chaque validation corrige d'une part fixe (α, §11.3). La v0.6 suit, pour chaque lift, l'e1RM `E` (kg) et la vitesse `g` (progression par semaine de charge, §11.3), avec leur incertitude : c'est un filtre de Kalman à deux états. L'incertitude grandit d'une semaine à l'autre et se resserre à chaque validation. Le poids d'une validation, le gain, dépend de sa précision et de ce que le moteur sait déjà, au lieu d'un α fixe. Code de référence : `kalmanInit`, `kalmanPredict`, `kalmanObserve`, `kalmanBand` et `kalmanProjection`, branchés sur l'état de l'athlète par `applyTopSetKF` (top set validé) et `weekKF` (semaine suivante).

**Départ.** `E` est l'e1RM déclaré, à ± 3 % (± 8 % en mode calibration, §10.5). `g` est la vitesse du §11.3 × `m_lift`, à ± 0,1 % par semaine de charge.

**Prédiction**, à chaque semaine :

```
E ← E × (1 + g)        en semaine de charge (ACC, TRANS, INT) ; sinon E ne bouge pas ; g ne bouge pas
P ← F P Fᵀ + Q         P : covariance de (E, g)

F = | 1 + g   E |      en semaine de charge ; l'identité sinon
    |   0     1 |
Q = diag( (0,4 % × E)² ; (0,01 %)² )
```

- `Q` est le bruit de processus : la fatigue qui monte puis retombe au deload, la forme qui varie d'une semaine à l'autre.
- En déficit agressif (§8.2), `g` = 0 dans la prédiction, comme en v0.5.
- **Plafonds** : l'incertitude ne dépasse pas celle du départ, 3 % sur `E` et 0,1 % sur `g`. Sans plafond, des semaines sans retour (validateur paresseux) rendraient le moteur si peu sûr de lui que le premier raté ferait chuter l'e1RM. Au-dessus des plafonds (départ en calibration), l'incertitude ne peut que baisser.
- **Changement de phase** (§8.5) : `g` change de la différence entre les vitesses du §11.3, et son incertitude remonte à 0,1 % au moins.
- `g` reste entre −0,3 % et +0,8 % par semaine de charge.

**Observation**, à chaque top set ou single validé. La mesure est l'e1RM du jour (§11.2), divisé par le ratio pour une variante (§11.4). Son écart type, en % de l'e1RM :

```
σ_obs² = (σ_RPE × pente)² + forme²     forme du jour : 1,5 % ; variante : + (3 %)², le ratio est incertain
σ_RPE² = plage² + (ρ × 0,5)²            raté : plage seule
```

- **Plage** : ce que dit le geste (§10.5), exprimé comme l'écart type d'une plage uniforme.
  - « Comme prévu » : vrai RPE à ± 0,75 du prévu, soit 0,43 RPE.
  - « De combien ? » 1 : plage de 0,75 RPE, soit 0,22 ; 2 : plage de 1 RPE, soit 0,29 ; « 3 ou plus » et « à la limite » : ouvert, 0,7.
  - Raté : reps faites connues à ± 0,5 rep, soit 0,5.
- **Écart de saisie** : 0,5 RPE par défaut, × ρ, la fiabilité de l'athlète (option, plus bas). Des powerlifteurs choisissent la charge d'un RPE visé à 0,33 RPE près en moyenne (Helms et al., 2017). L'estimation est moins bonne loin de l'échec et sur les séries longues (Zourdos et al., 2021). 0,5 RPE est donc un défaut prudent.
- **Pente** : ce que vaut 1 RPE en % de l'e1RM, d'après la table (§9.1) au nombre de reps de la série : 3,1 % à 5 @ 8, 4,1 % à 1 @ 9.
- **Exemples** à 5 @ 8 (T91) : « comme prévu », 2,5 % ; « plus facile » de 1, 2,3 % ; « 3 ou plus », 3,6 % ; raté à 4 reps, 2,2 %.

**Mise à jour** :

```
ν = mesure − E        R = (σ_obs × E)²        S = P_EE + R        K = (P_EE ; P_Eg) / S
E ← E + K_E × ν       g ← g + K_g × ν          P ← P − K (P_EE ; P_Eg)ᵀ
```

- `K_E` remplace α : il est grand quand le moteur est incertain ou la mesure précise, petit sinon. Au départ (± 3 %), un « plus facile » à 5 @ 8 a un gain de 0,63, contre α = 0,4 en v0.5. Après 3 semaines de retours (± 1,3 kg), le même a un gain de 0,09 (T93, T95).
- `K_g` apprend la vitesse à chaque séance, sans attendre le bilan de cycle. Quand le filtre fixe l'e1RM, la prédiction utilise cette vitesse, et le facteur `m` du bilan (§11.3) ne sert plus.

**Garde-fous**, repris de la v0.5 :

- **« Comme prévu »** sans changement de charge : la mesure est `E` lui-même. La validation confirme la prédiction sans la déplacer (§11.3) ; seule l'incertitude baisse. Avec la série témoin (charge changée, §10.2), c'est une vraie mesure.
- Après **6 « comme prévu » de suite** sur un lift (le rappel du §10.5), les suivants ne comptent plus : un validateur trop régulier ne rend pas le moteur plus sûr de lui.
- **Technique dégradée** (§10.6) : une série qui ferait monter l'e1RM ne compte pas.
- **Écart de plus de 8 %** non confirmé, ni par la validation précédente dans le même sens, ni par « 2 », « 3 ou plus » ou « à la limite » : gain de 0,15 au plus, comme α en v0.5. Un raté à 3 reps (−12 %) après un « comme prévu » donne 170 → 166,9 ; après un autre raté, 156,8 (T93).

**Mode auto**, le défaut de la v0.6 (`e1rmMode`) :

- Le filtre fixe l'e1RM quand les retours de l'athlète sont informatifs : au moins 20 top sets jugés (hors ratés), et pas plus de 95 % de « comme prévu » parmi les 30 derniers.
- Sinon, l'e1RM est celui de la v0.5 (§11.3), et le filtre se recale dessus, son incertitude suivant en proportion : il ne donne que la fourchette.
  - Les premières semaines (moins de 20 top sets), c'est donc la v0.5 qui recale un e1RM de départ faux.
  - Un validateur qui dit tout « comme prévu » garde exactement la v0.5.
- Un e1RM changé hors du filtre (absence ou semaine perdue, §14 ; résultat de compétition ou de test, §13 ; correction à la main) : le filtre reprend la nouvelle valeur. Son incertitude suit en proportion, et remonte à 3 % au moins.
- Le mode peut être forcé : `kalman` (le filtre seul) ou `v05`.

**Affichage.**

- L'e1RM ± un écart type, où la vraie force se trouve environ 2 fois sur 3 : « squat 170,3 ± 1,9 kg ». Puis la vitesse apprise ± son écart type, ramenée à l'année (`kalmanBand`). Cela remplace le score de confiance de la v0.5.
- **Projection** : `kalmanProjection` donne l'e1RM après n semaines de charge, avec une fourchette à 80 % (± 1,28 écart type). Elle combine l'incertitude de l'e1RM, celle de la vitesse et le bruit de processus. 170 kg à 0,2 % par semaine donnent 173,4 kg après 10 semaines de charge, de 165,9 à 181,0 (T97). La fourchette du §11.7 (0,5 à 1,5 fois la vitesse attendue) reste celle des projections de phase.

**Fiabilité du RPE**, en option (`rpeReliability`, `reliability: true`) :

- Sur les 30 derniers top sets jugés (hors ratés), la part `p` de « comme prévu » donne l'écart type `σ` du ressenti autour du prévu : `p = 2 Φ(0,75 / σ) − 1`.
- On retire la forme du jour (0,5 RPE). Ce qui reste est l'écart de saisie de l'athlète, rapporté aux 0,5 RPE supposés : c'est ρ, borné de 0,5 à 2.
- Il faut 20 top sets. Au-delà de 95 % de « comme prévu », on ne peut pas juger : ρ = 1.
- 70 % de « comme prévu » donnent ρ = 1,05 ; 50 % donnent ρ = 1,99 (T94).
- **Pas adoptée** : erreur moyenne de suivi +0,9 %, pire scénario +5,8 % (saut de force de +5 %).
  - Le calcul attribue à l'écart de saisie tout ce qui fait sortir de « comme prévu », y compris l'erreur de suivi de l'e1RM et l'arrondi des charges. Il surestime donc ρ quand le RPE est normal (1,2 à 1,35 au lieu de 1), et le filtre devient trop prudent.
  - Il ne gagne que pour un RPE très peu fiable (± 1 RPE : −8,3 %, ρ estimé à 1,87 pour un vrai 2).
  - `calibrate.js` affiche ρ (§15.1).

**Simulations** (`kalmanStudy`, 200 années par scénario). Les athlètes sont ceux du §11.8, d'abord avec la v0.5 (le filtre ne donne que la fourchette), puis avec le mode auto. S'y ajoutent quatre profils : RPE précis (± 0,25 au lieu de ± 0,5), RPE peu fiable (± 1), validateur à moitié paresseux (50 % des top sets validés « comme prévu » d'office) et presque paresseux (80 %).

| Scénario | Écart de suivi | Top sets ratés | Filtre aux commandes (part des top sets) | Fourchette (± 1 écart type) | Vraie force dans la fourchette, à ± 1 / ± 2 écarts types |
|---|---|---|---|---|---|
| Normal (+8 %/an) | 1,04 → 0,76 % (−27 %) | 0,33 → 0,23 % | 93 % | ± 1,10 % | 73 / 98 % |
| Rapide (+16 %/an) | 1,05 → 0,81 % (−22 %) | 0,25 → 0,12 % | 93 % | ± 1,10 % | 69 / 96 % |
| Lent (+4 %/an) | 1,04 → 0,83 % (−20 %) | 0,36 → 0,31 % | 93 % | ± 1,10 % | 68 / 96 % |
| Stagnation | 1,06 → 0,99 % (−7 %) | 0,42 → 0,43 % | 93 % | ± 1,10 % | 59 / 93 % |
| Tout « comme prévu » : +16, +8 et 0 %/an | 2,79, 1,10 et 2,14 %, inchangés | 0,02, 0,44 et 3,70 %, inchangés | 0 % | ± 2,55, 2,41 et 1,73 % | 49 / 94, 92 / 100 et 41 / 90 % |
| Ton cas (sèche puis maintien) | 1,03 → 0,74 % (−28 %) | 0,36 → 0,29 % | 91 % | ± 1,11 % | 75 / 98 % |
| « Trop simple » : +8 %, +12 % au départ, +8 % avec calibration | −23 %, −21 %, −24 % | 0,40 → 0,32 %, 0,34 → 0,23 %, 0,41 → 0,31 % | 91 % | ± 1,11 à 1,19 % | 70 / 95, 69 / 94 et 71 / 97 % |
| Départ surestimé de 6 %, sans et avec calibration | −23 %, −23 % | 0,39 → 0,31 %, 0,37 → 0,28 % | 93 % | ± 1,10 et 1,18 % | 69 / 96 et 72 / 97 % |
| Ratios des variantes faux | 1,11 → 0,85 % (−24 %) | 0,44 → 0,36 % | 93 % | ± 1,10 % | 68 / 96 % |
| Saut de force de +5 % | 1,12 → 1,04 % (−8 %), recalage en 7 semaines au lieu de 2 | 0,40 → 0,29 % | 93 % | ± 1,09 % | 62 / 89 % |
| Baisse de force de −5 % | 1,17 → 1,10 % (−6 %), recalage en 5 semaines au lieu de 3 | 0,55 → 1,13 % | 93 % | ± 1,10 % | 64 / 89 % |
| RPE précis (± 0,25) | 0,85 → 0,68 % (−20 %) | 0,21 → 0,19 % | 92 % | ± 1,14 % | 80 / 99 % |
| RPE peu fiable (± 1) | 1,55 → 1,03 % (−34 %) | 1,20 → 0,57 % | 93 % | ± 1,09 % | 59 / 90 % |
| À moitié paresseux (50 %) | 1,04 → 0,82 % (−21 %) | 0,36 → 0,29 % | 90 % | ± 1,21 % | 74 / 97 % |
| Presque paresseux (80 %) | 1,01 → 0,97 % (−4 %) | 0,38 → 0,42 % | 57 % | ± 1,50 % | 75 / 96 % |

- **Adopté.** L'erreur moyenne de suivi baisse de 15,3 % sur les 20 scénarios, et aucun ne se dégrade : les validateurs paresseux restent exactement en v0.5. Avec deux autres e1RM de départ (171,3 / 116,2 / 176,4 et 168,7 / 113,9 / 173,6, pour varier l'arrondi des premières charges), le gain est de 15,4 et 15,5 %.
- **La fourchette est juste.** Sur tous les scénarios, la vraie force y est 68 % du temps à ± 1 écart type et 95 % à ± 2 : c'est ce qu'on attend d'un écart type exact. Posée sur l'e1RM de la v0.5, la même fourchette ne couvrirait que 58 et 88 %.
- **Le filtre seul**, sans le mode auto, fait −15,1 % en moyenne. Mais il dégrade de 30,9 % le validateur paresseux qui progresse de 8 %/an, qui ne lui donne presque que des échecs : il n'est pas retenu.
- **Top sets ratés** : ils baissent dans 14 scénarios sur 20, de moitié avec un RPE peu fiable. Ils montent à peine en stagnation et chez le presque paresseux (+0,01 et +0,04 point), et doublent après une baisse de force soudaine (0,55 → 1,13 %).

**Limites.**

- **Recalage plus lent après une rupture.** Un saut de +5 % est rattrapé en 7 semaines au lieu de 2, une baisse de −5 % en 5 semaines au lieu de 3, avec deux fois plus de top sets ratés. Après des mois de retours cohérents, le filtre est sûr de lui et prend d'abord la rupture pour du bruit.
  - Un plancher de gain en tendance (deux écarts de suite dans le même sens) accélérait le recalage. Mais il faisait tomber le gain moyen sous les 10 % : 5,5 % avec un plancher de 0,6, 7,8 % avec 0,5. Il n'est pas retenu.
- **Stagnation** : léger biais vers le haut (+0,78 % au lieu de +0,31 %), le temps que la vitesse apprise baisse. L'écart de suivi baisse quand même (−7 %).
- **Le modèle de bruit** vient de la littérature et des hypothèses des simulations (ressenti à ± 0,5 RPE, forme du jour 1,5 %). Sur de vraies données, `calibrate.js` mesure l'erreur de prédiction du RPE (§15.1) : c'est elle qui dira s'il faut le changer.
- Comme au §11.8, la force virtuelle progresse à vitesse fixe : ces chiffres mesurent le suivi, pas un gain de force.

---

## 12. Fatigue, deload réactif, volume adaptatif

### 12.1 Signaux

Les signaux sont évalués chaque semaine, et en continu pour F6.

| ID | Signal | Seuil par défaut |
|---|---|---|
| **F1** | Performance | e1RM lissé en baisse sur 14 j d'au moins 3 % (intermédiaire), 2,5 % (avancé) ou 2 % (élite) sur au moins 2 lifts, ou de 4 % sur un seul (§7.8). La v0.4 donnait ici 2,5 % pour tous les niveaux, en contradiction avec le §7.8 |
| **F2** | Dérive du RPE | Moyenne (RPE réalisé − cible) des top sets de la semaine ≥ +0,75. Avec l'option VBT (§11.6), un top set nettement plus lent compte au moins +1 |
| **F3** | Readiness | Moyenne de R sur 7 j ≤ −0,75, soit une note de forme moyenne de 2,25 ou moins (`readiness7`, T51). Sans check-in, pas de F3 |
| **F4** | Poids | Perte > 1 %/sem. pendant 2 semaines, ou > 1,5 % en 1 semaine |
| **F5** | Échecs | Au moins 2 séries manquées non planifiées dans la semaine |
| **F6** | Douleur | ≥ 4/10 sur la même zone 2 séances de suite |

Chaque signal note aussi **les lifts d'où il vient** (v0.6, `sig.lifts`) : F1 les lifts dont l'e1RM a baissé d'au moins le seuil du niveau, F2 ceux dont la dérive moyenne atteint +0,75, F5 ceux des échecs et des séries manquées, F6 ceux de la zone douloureuse (§12.4). Un signal qu'on ne peut pas attribuer, par exemple un top set saisi sans son lift, compte pour les trois. F3 (forme) et F4 (poids) viennent de l'athlète entier : ils sont **systémiques**. C'est ce qui permet de répondre sur un seul lift (§12.6).

### 12.2 Décision hebdomadaire

**Score de fatigue** = nombre de signaux de la semaine. En déficit, F1 (performance) et F4 (poids) comptent **double** : en déficit, ce sont les deux signaux qui annoncent une vraie perte de force.

| Score | Action |
|---|---|
| 0, et dérive RPE ≤ −0,75 pendant 2 semaines | L'e1RM monte déjà via le lissage et la tendance (§11.3). Le volume ne change qu'au bilan de cycle (§12.3) |
| 0 sur tout le bloc, dérive RPE ≤ 0, readiness moyenne ≥ 0 et aucun e1RM en baisse | Le moteur propose de repousser le deload planifié d'une semaine (§7.7) |
| 1 | RPE −0,5 sur les rôles Lourd, Volume et Modéré, de la semaine suivante à la fin du bloc |
| 2 | Idem, et −1 série la semaine suivante sur les créneaux du volume adaptatif (Volume et Modéré, Technique pour le deadlift, §7.4), sans descendre sous 2. Si le score reste ≥ 2 une 2e semaine → deload réactif |
| ≥ 3 | Deload réactif la semaine suivante. Le moteur ne propose pas de diet break (v0.6) : la nutrition reste la décision de l'athlète (§8.5) |
| F6 (quel que soit le score) | Substitution du mouvement douloureux et −1 série sur le pattern (§12.4). F6 compte aussi dans le score |

Quand tous les signaux viennent d'un seul lift, la réponse ne touche que ce lift, et le deload réactif devient un deload partiel (§12.6).

**Règles d'application** (v0.6, `weeklyDecision`) :

- **La baisse de RPE dure jusqu'à la fin du bloc.** Le RPE d'un créneau ne remonte que de 0,5 par semaine (INV-09), comme la vague : un créneau baissé de 0,5 reste donc 0,5 sous la vague jusqu'à la fin du bloc, et le bloc suivant repart normalement. La v0.4 ne le précisait pas, et un retour direct sur la vague aurait fait +1 RPE en une semaine. Deux décisions de suite se cumulent (−1), jusqu'à −1,5 au plus. Une baisse déjà plus forte, comme celle d'une semaine de reprise (§14), est gardée. Les créneaux Technique ne changent pas.
- **La série en moins ne vaut que pour la semaine suivante.** Si le score retombe, les séries reviennent la semaine d'après : une série de plus ne fait pas monter le RPE, et INV-09 ne la limite pas.
- **Pas de décision après un repos.** Le moteur ne décide rien à la fin d'une semaine de deload ou sans salle (`after_rest`) : le repos était déjà la réponse, et la semaine n'a rien remesuré. Sans cette règle, un e1RM encore sous celui d'il y a 14 jours (F1) baissait le RPE de tout le bloc suivant ; les simulations l'ont montré.
- **Rien à changer** quand la semaine suivante est déjà un deload ou une semaine sans salle (`already_deload`), ou une semaine de pic (`peak_unchanged`) : RÉAL, affûtage et compétition ne bougent pas, ce sont les règles du module compétition qui s'appliquent (§13).
- **Pas de deload réactif trop tôt.** Il faut au moins 2 semaines de charge d'affilée : la première semaine de charge après un deload ne suffit pas à en déclencher un autre. Le moteur applique alors les actions du score 2 (`deload_too_soon`).

**Placement d'un deload réactif** (`insertReactiveDeload`). Le moteur essaie dans cet ordre et garde le premier placement qui respecte INV-08 :

1. **Le deload planifié tombe la semaine d'après** : il est avancé d'une semaine, plutôt que d'en faire deux de suite (`deload_advanced`). Le bloc en cours perd sa dernière semaine, le bloc d'après en gagne une, comme au §7.10. Pas si la semaine qui vient porte le single de contrôle : il reste la dernière semaine d'INT.
2. **Sinon, un deload est inséré** (`reactive_deload`). Sans compétition, la suite du plan glisse d'une semaine. Avec compétition, la date ne bouge pas : le premier bloc de charge à venir qui a au moins 3 semaines en perd une. RÉAL et l'affûtage ne bougent jamais.
3. **En prépa, s'il ne reste aucun bloc à raccourcir**, le deload prend la place de la semaine qui vient, si son bloc garde au moins 2 semaines et qu'elle ne porte pas de single de contrôle (`deload_replaces`).
4. **Sinon, le deload est impossible** (`deload_impossible`) et le moteur applique les actions du score 2.

- **Charges** : celles d'un deload planifié (§7.7), calculées sur la dernière semaine de charge faite. Après l'INT S2 en sèche, le squat prévu 3 @ 8 à 147,5 kg donne un deload de 2 × 2 à **132,5 kg** (T61).
- **Après le deload**, la suite du même bloc repart sur la vague, sans les baisses de RPE ni de séries d'avant : le deload a effacé la fatigue qui les justifiait. INV-09 ne compare que deux semaines de charge consécutives d'un même bloc, et le deload les sépare.

**Exemples** (T59 à T61) :

| Fin de semaine | Score | Décision | Plan |
|---|---|---|---|
| Cycle en sèche (ACC3 → D → INT3* → D), ACC S1 | 1 (F2 au squat et au bench) | RPE −0,5 en S2 et S3 : squat du samedi 5 @ 7,5 à 135 kg, puis 5 @ 8 à 137,5 kg | inchangé |
| Même cycle, ACC S1 | 4 | Une seule semaine de charge : RPE −0,5 et −1 série | inchangé |
| Même cycle, ACC S2, 2e semaine à 2 | 2 | Deload planifié avancé | ACC2 → **D** → INT4* → D, 8 semaines |
| Même cycle, INT S2 | 4 | Deload inséré avant le single de contrôle | ACC3 → D → INT2 → **D** → INT S3* → D, 9 semaines |
| Prépa de 16 semaines en sèche, TRANS S2 | 4 | Deload planifié avancé, l'INT passe à 4 semaines | … → TRANS2 → **D** → INT4 → RÉAL3 → Affût. → Compét, 16 semaines |
| Même prépa, INT S2 | 4 | Plus de bloc à raccourcir : le deload remplace l'INT S3 | … → INT2 → **D** → RÉAL3 → …, 16 semaines |
| Même prépa, INT S3 | 4 | Semaine de pic ensuite : rien ne change | inchangé |

Dans l'audit (`DECISION-HEBDO`, `SUITES-FATIGUE`), chaque motif de fatigue à chaque semaine de chaque plan (10 160 cas), puis des suites de semaines de fatigue tirées au hasard (756), donnent des plans valides. La compétition ne bouge pas, les semaines passées restent intactes, le RPE et les séries ne font que baisser, et seulement sur le lift visé quand il y en a un.

### 12.3 Bilan de cycle et volume adaptatif

La progression se juge **d'un cycle à l'autre**, au bilan de fin de cycle (§7.6), pas d'un bloc à l'autre : à l'intérieur d'un bloc, la fatigue accumulée masque la progression, et une décision prise en fin d'accumulation pénaliserait justement les blocs les plus productifs. Pour chaque lift, le moteur compare deux singles de contrôle successifs, pris au même moment du cycle :

```
ΔE       = E(single de contrôle de ce cycle) / E(précédent) − 1
attendu  = (1 + g)^n − 1             n = prédictions appliquées entre les deux (§11.3)
seuil    = attendu − max(0,5 % ; attendu / 2)
FI       = part des semaines de charge du cycle avec au moins un signal de fatigue (§12.1)
```

| | FI faible (< 1/3) | FI élevé (≥ 1/3) |
|---|---|---|
| **ΔE ≥ seuil** | Garder (+1 série en surplus) | Garder |
| **ΔE < seuil** | +1 série (en déficit : +0,5 de plafond RPE à la place) | −1 série, et le bonus de RPE est retiré |

- Le résultat est stocké par lift : `offset_adaptatif` ∈ {−1, 0, +1}, appliqué dans la formule du §7.4 (Volume et Modéré, ou Technique pour le deadlift, jamais le Lourd), et `bonus_rpe` ∈ {0 ; 0,5}, en déficit seulement, remis à 0 en sortant du déficit.
- **Le seuil laisse une marge** d'au moins 0,5 % : un single de contrôle varie d'un jour à l'autre, et un seul mauvais jour ne doit pas ajouter une série.
- **Le même bilan apprend la vitesse** de l'athlète pour chaque lift (§11.3) : un athlète qui progresse plus vite que prévu voit ses charges monter plus vite dès le cycle suivant, sans changer son volume.
- **Premier bilan** (premier cycle, ou reprise après une absence, §14) : il n'y a pas de single de contrôle précédent, seulement l'e1RM de départ. Le moteur ne juge donc pas la progression et n'apprend pas la vitesse : seule une fatigue élevée (FI ≥ 1/3) retire une série (T41). En v0.4, il comparait ce cycle à l'e1RM de départ, et l'erreur de départ décidait du volume et de la vitesse du cycle suivant.
- **Avec la règle des 4 séries** (INV-01), « +1 série » est sans effet là où les créneaux Volume et Modéré sont déjà à 4 (ACC en surplus), et « −1 série » là où ils sont au plancher de 2 (INT en déficit). Le levier passe alors par la charge, qui suit les validations, et par la vitesse apprise. Les options pour aller au-delà sont dans l'[audit v0.5](./audit-v05.md#61-le-volume-plafonné-par-la-règle-des-4-séries). La v0.6 garde la règle des 4 séries : reporter la série sur le renforcement associé ne changerait rien, car il est déjà à 3 séries en accumulation au surplus (§18.5).

### 12.4 Douleur et substitution

| Zone | Lifts touchés | Substitutions (même pattern, moins de contrainte), dans l'ordre | Avec la barre seule (v0.6) |
|---|---|---|---|
| Épaule | Bench | Prise serrée, Larsen, Spoto ; pin press (pins) | **Bench prise serrée** |
| Genou | Squat | Squat tempo 3-0-0, SSB (SSB) ; box squat (box) | **Squat tempo** |
| Bas du dos | Deadlift, squat | Deadlift sur blocs (blocs) ; squat high-bar léger ; hip thrust à la place du renforcement lombaire | Deadlift gardé, à RPE ≤ 7 ; **squat high-bar** |
| Coude | Bench | Retirer les extensions triceps lourdes, prise neutre | Triceps allégé (−1 série, RIR 3–4) |

- **Douleur ≥ 4/10 pendant un exercice** → arrêt de l'exercice ; sa zone devient active. Le mouvement douloureux est remplacé par le premier substitut disponible avec le matériel déclaré (§4.1), au même rôle (`substituteFor`). Les lifts de la zone passent à **−1 série et RPE ≤ 7**, jusqu'à ce que la douleur reste sous 3/10 pendant 2 séances.
- **Retour par paliers (v0.6).** Revenir d'un coup sur la vague ferait +1,5 RPE en une semaine, ce qu'interdit INV-09. Le plafond remonte donc de 0,5 par semaine : 7,5 la première semaine sans douleur, puis 8, puis 8,5, puis plus de plafond (T56). Le mouvement de compétition revient dès la fin de la restriction, sous ce plafond.
- **F6** : ≥ 4/10 sur la même zone 2 séances de suite (§12.1).
- Le mock, les ouvertures et les % de l'ouverture restent sur le mouvement de compétition.
- L'état de douleur suffit à retrouver chaque jour : une zone résolue le jour R était active de son début à R − 1. Sans cette règle, une douleur résolue un mercredi levait aussi le plafond du lundi précédent ; l'audit l'a trouvé (`RETOURS`).
- Exemple (T56) : épaule à 5/10 au bench du samedi, en sèche. La semaine suivante, le bench du lundi et du samedi devient du bench prise serrée (lundi 7 @ 7 à 80 kg, puis 7 @ 6 à 75 kg), le bench 2ct du mardi passe à 6 @ 7 à 82,5 kg, et chaque créneau perd une série.

> ⚠️ Le moteur n'est pas un outil médical. Une douleur ≥ 7/10, ou qui persiste plus de 2 semaines, déclenche la recommandation de consulter un professionnel de santé (`painUpdate`).

### 12.5 Échelle de réponse à la fatigue

Le moteur répond au niveau le plus bas qui suffit, et ne monte d'un cran que si le niveau précédent n'a pas suffi. Une mauvaise série ne justifie pas de couper une semaine. À l'inverse, une sèche trop rapide ne se règle pas en retirant une back-off.

| Niveau | Déclencheur | Réponse | Inspiration |
|---|---|---|---|
| 1. Série | Top set plus dur que prévu | Back-offs recalculées plus légères, ou une de moins (§10.3, §10.4) | RTS : baisse de charge, arrêt sur un pourcentage de fatigue |
| 2. Séance | Readiness Orange ou Rouge, série témoin plus dure | RPE −0,5, une back-off de moins, échange de séance (§10.1, §10.2) | Autorégulation avant séance (Juggernaut AI), RTS |
| 3. Exercice | Douleur, échecs répétés sur un créneau | Substitution, −1 série sur le pattern (§12.4) ; indicateur technique après 2 échecs en 14 jours (§10.6, §14) | Pratique de coaching : adapter plutôt qu'arrêter |
| 4. Semaine | Score de fatigue 1 ou 2 | Score 1 : RPE −0,5 jusqu'à la fin du bloc. Score 2 : en plus, −1 série Volume/Modéré la semaine suivante. Sur un seul lift quand les signaux ne viennent que de lui (§12.2, §12.6) | Gestion de la fatigue (RP) |
| 5. Deload | Score ≥ 3, ou ≥ 2 deux semaines de suite, après au moins 2 semaines de charge | Deload réactif, ou deload partiel du lift concerné (§12.2, §12.6) | Juggernaut, RP |
| 6. Cycle | Au bilan : indice de fatigue élevé, progression sous le seuil | −1 série au cycle suivant (§12.3), rotation de variante (§5.6) | Volume adaptatif (RP) |
| 7. Information | F4, déficit agressif, e1RM en baisse pendant la sèche | Le moteur affiche la vitesse de perte, le signal F4 et les e1RM. La nutrition reste la décision de l'athlète : pas de proposition de diet break ni de fin de sèche (§8.5) | 3DMJ / Helms ; essai ICECAP |

Dans l'autre sens, quand c'est trop simple : « plus facile » et « de combien ? » recalent les charges dès la séance suivante (§10.5), la série témoin permet de prendre 2,5 % de plus sur le top set (§10.2), la zone Vert + autorise +0,5 RPE sur le top set (§10.1), le bilan apprend une vitesse plus rapide (§11.3), un cycle sans fatigue mais sous l'attendu gagne une série (§12.3), et le deload peut être repoussé d'une semaine (§7.7).

### 12.6 Fatigue par lift (v0.6)

Une mauvaise semaine au squat ne justifie pas d'alléger le bench. Le moteur regarde donc d'où viennent les signaux (§12.1) avant de répondre :

- **Un seul lift visé** (`fatigueTarget`) : tous les signaux présents parmi F1, F2, F5 et F6 viennent du même lift, et il n'y a ni F3 (forme) ni F4 (poids). F3 et F4 disent que c'est l'athlète entier qui est fatigué : la réponse touche alors les trois lifts.
- **Scores 1 et 2** : la baisse de RPE et la série en moins ne touchent que les créneaux de ce lift, variantes comprises. Les autres lifts suivent le plan.
- **Deload partiel** au lieu d'un deload réactif (`partialDeload`) : la semaine suivante, tous les créneaux du lift passent en deload (§7.7, sur la dernière semaine de charge faite), et les autres lifts suivent le plan. Le plan ne s'allonge pas et la compétition ne bouge pas. Pour ce lift, la suite du bloc repart sur la vague. Un deload partiel ne remet pas à zéro le compteur d'INV-08 : la semaine reste une semaine de charge.
- **Exemple (T62)**, en sèche : en ACC S2, deux top sets de squat ratés et un e1RM du squat à −4,5 % sur 14 jours. F1, F2 et F5 viennent tous du squat (score 4). En S3, tous les créneaux du squat passent en deload, dont le squat du samedi en 2 × 3 à **122,5 kg** (90 % des 137,5 kg prévus en S2). Le bench et le deadlift ne changent pas. Une semaine où seul le bench dérive (F2, score 1) baisse le RPE du bench seulement ; avec une forme moyenne basse en plus (F3), la baisse touche les trois lifts.
- **Dans les simulations** (§11.8), quand les pics de fatigue ne touchent que le squat, un peu plus de la moitié des deloads sont partiels. Les autres restent complets parce qu'un autre lift a aussi donné un signal la même semaine, le plus souvent une dérive du RPE au deadlift.

---

## 13. Module compétition

### 13.1 Calendrier en J-x

Règles par défaut, toutes configurables :

| Fenêtre | Squat | Bench | Deadlift | Renforcement |
|---|---|---|---|---|
| RÉAL 1 (≈ J-33 → J-28) | Single @ 8 + 2 × 3 @ 7 | Single @ 8 + 2 × 3 @ 7 | Single @ 8 + 2 × 3 @ 7 | 2 séries, RIR 2–3 |
| **J-21 : mock meet** | Ouverture → 2e essai (≤ RPE 9, §13.2) | idem | idem | Aucun ce jour-là |
| J-20 → J-15 | 2 × 3 @ 6,5 (récupération du mock) | 1 × 3 @ 7 + 1 × 3 @ 6 | 2 × 3 @ 7 (pas de lourd) | 2 séries |
| **J-14** | Single @ 8,5 (dernier au-dessus de l'ouverture) | idem | — | 2 séries |
| J-12 → J-8 | 2 × 2 @ 6,5 | 2 × 2 @ 7 | **J-10 : ouverture** + 1 × 2 @ −10 % | Haut du corps, 1 série |
| **J-7** | **Ouverture** + 1 × 2 @ −10 % | **Ouverture** + 1 × 2 @ −10 % | — | — |
| J-5 | 2 × 2 @ 80 % de l'ouverture | 2 × 2 @ 85 % de l'ouverture (commandes) | — | — |
| J-3 | 1 × 2 @ 75 % | 2 × 1 @ 85 % (commandes) | 1 × 2 @ 70 % (optionnel) | — |
| J-2 | — | 2 × 1 @ 75 % (optionnel) | — | — |
| J-1 | Repos (pesée si 24 h) | | | |

Les séries en % de l'ouverture sont arrondies vers le bas (§9.5).

**Projection sur le calendrier.** Les ancres (mock J-21, lourds J-14, ouverture DL J-10, ouvertures S/B J-7, dernière séance J-2/J-3) sont placées sur le jour d'entraînement disponible le plus proche, en préférant le jour d'avant (tolérance ± 2 jours). Pour une compétition le dimanche, tout glisse d'un jour. Le validateur contrôle ensuite INV-10 à INV-12, pour chaque compétition du plan (v0.6 : un test de max placé avant une prépa en est une, §13.5).

### 13.2 Mock meet (J-21 ± 3)

- Ordre S → B → D, commandes officielles, 8 à 12 min entre essais, équipement de compétition. Le repos prescrit entre deux essais est de 10 min ; 8 avec des repos courts, 12 avec des repos longs (§9.8, v0.7).
- Deux essais : l'ouverture, puis le 2e essai visé (RPE ≤ 9). Un 3e essai n'est autorisé que si le 2e était à RPE ≤ 8, et toujours plafonné à RPE 9.
- **Cible du 2e essai au mock** = `min( 2e planifié ; arrondi(E × %(1 ; 9)) )`. À J-21, l'athlète n'est pas encore affûté : le 2e planifié (calculé avec le bonus d'affûtage) peut tomber vers RPE 9,5. On le plafonne donc à la charge d'un single @ 9.
- Pas de back-off, pas de renforcement.
- **En direct (v0.6, `nextAttempt`, mode `mock`).** Le 2e se calcule comme au §13.3, mais visé à RPE 9 et plafonné à la cible ci-dessus. Pas de 2e si l'ouverture était à RPE 9 ou plus ; un 3e, visé lui aussi à RPE 9, seulement si le 2e était à RPE 8 ou moins. Un essai raté arrête le lift : au mock, on ne retente pas.
- **Résultats (v0.6, `mockMeet`).** Le meilleur essai réussi donne l'e1RM du jour (charge / %(1 ; RPE)). Il recale l'e1RM comme un single de contrôle (α = 0,6, §11.3), puis les tentatives sont recalculées. Le mock ne dit rien de l'affûtage : à J-21, l'athlète n'est pas affûté.

Exemple (T82), en sèche, e1RM squat 170 : ouverture 152,5 kg. À RPE 6, le 2e calculé serait 170 kg : il est plafonné à **162,5**. 2e à RPE 8 → 3e à **167,5** ; 2e à RPE 8,5 → pas de 3e. Avec 167,5 @ 9, l'e1RM passe de 170 à **173,2**, et les tentatives à 155 / 167,5 / 172,5.

### 13.3 Choix des tentatives

```
PM          = E_lissé (fin de Réalisation) × (1 + bonus_affûtage)    bonus = 1 % (0 % si déficit pendant RÉAL)
Ouverture   = arrondi_bas( 0,91 × PM )   0,90 en déficit ; plage 0,90–0,93 — « triplable un mauvais jour », RPE ≤ 7
2e essai    = arrondi( 0,96 × PM )       plage 0,95–0,97 — cohérent avec le mock meet
3e essai    = décidé en direct (ci-dessous), autour de 1,00–1,02 × PM
```

- **Incrément des essais (v0.6, `meetIncOf`).** Les charges d'essai sont des multiples de 2,5 kg (règle IPF ; 0,5 kg seulement pour une tentative de record). Un incrément plus fin, comme 1 kg au bench avec des micro-disques (§9.5), ne s'applique donc ni aux essais, ni au mock et aux séances d'ouverture qui les préparent. Un incrément de 5 kg, si : il est multiple de 2,5. Exemple (T85) : bench à 1 kg → 105 / 112,5 / 115 ; deadlift à 5 kg → 160 / 170 / 175.
- **Validation de l'ouverture** à J-7 (squat, bench) et J-10 (deadlift) (`checkOpener`) : un RPE réalisé > 7,5 entraîne une ouverture −2,5 kg. v0.6 : à RPE 9 ou plus, ou ouverture ratée, −5 % arrondi vers le bas. Une ouverture à RPE 9 vaut environ 95,5 % du max du jour : le PM était surestimé d'environ 5 %, et 2,5 kg de moins ne suffiraient pas. Exemple (T83) : 152,5 kg à RPE 8 → 150 ; à RPE 9 → 142,5.
- **2e essai en direct** (`nextAttempt`) : `arrondi( ouverture × %(1 ; 9) / %(1 ; RPE_ouverture) )`, borné à [ouverture + 2,5 ; 2e planifié + 5]. Sans RPE saisi : le 2e planifié. Ouverture ratée : la même charge, qui ne peut pas baisser (règle IPF).
- **3e essai en direct** : `arrondi( 2e × %(1 ; RPE_visé) / %(1 ; RPE_2e) )`. RPE_visé vaut 9,5 par défaut (prudent) ou 10 (agressif, et au test de max). À moins de 2,5 kg au-dessus du 2e, on passe et le 2e reste le résultat : après un essai réussi, l'essai suivant prend 2,5 kg de plus au moins. 2e raté : la même charge.

**Pourquoi un bonus d'affûtage de 1 % seulement.** Quatre semaines d'affûtage après 16 semaines d'entraînement ont encore apporté +2 % de force maximale chez des athlètes entraînés en force (Izquierdo et al., 2007), et la méta-analyse de Bosquet et al. (2007) trouve le meilleur effet avec 2 semaines d'affûtage, un volume réduit de 41 à 60 %, une intensité et une fréquence maintenues. Mais l'e1RM de fin de Réalisation profite déjà d'une partie de cette récupération, et une ouverture surestimée coûte plus cher qu'une ouverture prudente : le moteur garde 1 %.

Exemple avec PM squat = 170 × 1,01 = 171,7 → ouverture **155**, 2e **165**, 3e planifié **172,5**.

| RPE de l'ouverture (155) | 2e calculé | RPE du 2e (165) | 3e calculé (visé 9,5) |
|---|---|---|---|
| 6,5 | 167,5 | 7,5 | 177,5 (+7,8 %) |
| 7 | **165** | 8 | 175 (+6,1 %) |
| 7,5 | 162,5 | 8,5 | **172,5** (+4,2 %) |
| 8 | 160 | 9 | 170 (+2,4 %) |
| 8,5 | 157,5 | 9,5 | on passe (165 reste le résultat) |

Le moteur vérifie ce tableau (T12, T13).

Option « stratégie de total » : le 3e deadlift peut être choisi pour atteindre un total ou un placement cible. C'est une fonctionnalité de l'interface, qui utilise les mêmes formules.

**Après la compétition ou le test de max (v0.6, `meetResult`).** L'e1RM du jour contient le gain d'affûtage. Divisé par (1 + bonus en vigueur, 0 en déficit), il recale l'e1RM comme un single de contrôle (α = 0,6). Exemple (T90) : 3e squat à 175 kg @ 10 au maintien → 175 / 1,01 = 173,3 → e1RM 170 → **172,0**.

**Réponse à l'affûtage apprise (v0.6, option, `learnTaper`).** Après une compétition ou un test de max, l'écart entre l'e1RM du jour (meilleur essai réussi, avec son RPE) et l'e1RM du moteur en fin de Réalisation donne le gain d'affûtage observé. Le moteur en fait la moyenne sur les lifts mesurés, la lisse avec le bonus en vigueur (α = 0,15) et la borne de 0 à 3 %. Le bonus appris remplace le 1 % à la prépa suivante, sauf en déficit où il reste 0. Ne comptent pas : le mock (J-21, l'athlète n'est pas affûté), la compétition d'entraînement (une semaine allégée seulement) et une compétition faite en déficit. L'apprentissage se fait avant `meetResult`, sur l'e1RM de fin de Réalisation. Exemple (T89) : 170 @ 9,5, 115 @ 10 et 177,5 @ 9,5 pour un e1RM de 170 / 115 / 175 → gain observé 2,0 %, bonus 1 % → 1,15 %.

La simulation (`taperStudy` dans `simulate.js`) fait passer à 4 000 athlètes par scénario 4 compétitions chacun, au maintien. À chaque compétition, l'e1RM du moteur en fin de Réalisation s'écarte de la vraie force de σ = 1,25 % (l'ordre de l'erreur de suivi du §11.8), la forme du jour de σ = 1,5 %, et le RPE annoncé après chaque essai de σ = 0,5. Les essais suivent le moteur : tentatives, puis 2e et 3e en direct. Les mesures portent sur les compétitions 2 à 4, la 1re étant la même dans les deux cas :

| Scénario | Erreur du PM : bonus fixe → appris | Total / vrais max du jour | Essais ratés | Bonus appris à la fin |
|---|---|---|---|---|
| R0 : aucun gain d'affûtage | 1,32 → 1,21 % (−8,0 %) | 97,44 → 97,43 % | 5,44 → 5,39 % | 0,55 % |
| R1 : gain de 1 % (le défaut) | 1,00 → 1,03 % (**+3,5 %**) | 97,41 % | 5,23 → 5,24 % | 1,01 % |
| R2 : gain de 2 % | 1,27 → 1,17 % (−7,8 %) | 97,38 → 97,39 % | 4,88 → 4,92 % | 1,48 % |
| R3 : gain de 3 % | 1,99 → 1,58 % (−20,6 %) | 97,34 → 97,36 % | 4,52 → 4,67 % | 1,95 % |
| RX : gain propre à chacun, de −0,5 à 3,5 % | 1,41 → 1,26 % (−10,5 %) | 97,38 % | 5,11 → 5,15 % | 1,25 % |
| RL : idem, validateur paresseux (suivi à σ = 2 %) | 1,87 → 1,77 % (−5,4 %) | 97,37 → 97,38 % | 5,14 → 5,17 % | 1,27 % |
| RB : idem, RPE peu fiable (σ = 0,75) | 1,41 → 1,27 % (−10,3 %) | 96,90 → 96,92 % | 9,24 → 9,33 % | 1,41 % |

L'erreur moyenne du PM baisse de 9,5 %, sous le seuil de 10 % de la règle d'adoption, et R1 se dégrade de 3,5 % : **la règle reste une option**. α = 0,15 est le meilleur compromis essayé. À α = 0,2, l'erreur baisse de 10,8 % mais R1 se dégrade de 5,7 % ; à α = 0,5, de 9,9 % et de 19,9 %. Le total réalisé, lui, ne bouge pas (2 centièmes de point au plus) : les 2e et 3e essais en direct rattrapent l'erreur du PM. Seuls l'ouverture et le 2e planifié dépendent du bonus.

### 13.4 Jour J

- **Échauffement planifié à rebours** depuis l'heure estimée du 1er essai (≈ 1 min par athlète avant soi dans le groupe). Dernier échauffement à 92–95 % de l'ouverture, 6 à 10 min avant l'essai. v0.6 (`meetWarmup`) : la rampe du §9.6 vers l'ouverture (barre, puis 40 à 90 %, puis 95 %), le dernier palier 8 min avant l'essai, les autres toutes les 4 min. Exemple (T84) : ouverture du squat à 152,5 kg, groupe à 10 h, 12 athlètes avant → essai vers 10 h 12 ; barre à 9 h 40, puis 60, 85, 107,5, 122,5, 137,5 et 145 kg, ce dernier à 10 h 04.
- **Après chaque essai** : saisie du RPE (ou de la vitesse) → l'essai suivant est calculé (§13.3, `nextAttempt`).

### 13.5 Compétitions secondaires

- **Moins de 8 semaines avant la compétition principale** : c'est une compétition d'entraînement (`trainingMeet`, v0.6). Mini-affûtage d'une semaine : les séances gardées passent au plancher de séries, la veille et les jours suivants deviennent du repos, et la compétition remplace la séance du jour. Ouvertures = 2es essais planifiés de la principale. Les 2e et 3e essais se calculent en direct, visés à RPE 9 au plus : pas de 3e si le 2e dépassait RPE 8, et un essai raté arrête le lift (`nextAttempt`, mode `training`). Pas de 3e essai maximal, donc. Le plan principal reste intact : la semaine suivante est inchangée. Dans les semaines du pic, une compétition d'entraînement est refusée : le mock meet (§13.2) en tient lieu.
  - Volume, dans l'audit : −32 % en moyenne sur les séances gardées (de −6 à −48 %), −44 % sur la semaine entière (de −4 à −61 % selon le template et le jour). Le cas à −4 % : 3 séances par semaine et une compétition le dimanche, où la séance du vendredi (J-2) reste, au plancher.
  - Exemple (T86), 2e semaine d'INT en sèche, compétition le samedi : ouvertures 162,5 / 110 / 167,5 ; volume de la semaine 73 → 52 ; ouverture à RPE 8 → 2e à 167,5.
- **8 semaines avant ou plus** : soit deux macrocycles successifs (chacun sa prépa), soit traitement en compétition d'entraînement. C'est l'athlète qui choisit (`trainingMeet` renvoie ce choix).
- **Test de max sur demande** : sans compétition, l'athlète peut vouloir connaître son vrai max. Le moteur le traite comme une compétition d'entraînement à domicile (`kind: 'home-test'` ; `planHomeTest`, v0.6). Il le place après le prochain bloc INT, à la place de son deload, en gardant le bilan de cycle.
  - Mini-peak de 3 semaines (la semaine de Réalisation de J-14, avec son single @ 8,5 et l'ouverture du deadlift à J-10 ; l'affûtage ; le test) ou de 2 (l'affûtage et le test). Le cycle suivant reprend ensuite.
  - Essais comme au §13.3, 3e visé à RPE 10 (mode `test`). RPE 10 est autorisé ce jour-là seulement (INV-04), et les règles d'affûtage (INV-10 à INV-12) s'appliquent, vérifiées sur les semaines du test. Il n'y a pas de pesée.
  - Le test est déconseillé en déficit (max sous-estimé, récupération plus lente) et refusé en déficit agressif. Il est aussi refusé pendant une prépa, c'est-à-dire après un INT qui mène au pic sans bilan de cycle entre les deux : le mock meet en tient lieu. Le moteur rappelle que les singles de contrôle suffisent pour programmer (§7.6).
  - Exemple (T87), au maintien : ACC × 5, deload, INT × 4, puis R3, affûtage et test (avec le bilan de cycle), et le cycle suivant.

L'audit vérifie les essais planifiés et en direct (contrôle `ESSAIS`, 557 568 suites de 2 essais), place un test de max après chaque INT de chaque plan off-season (`TEST-MAX`, 225 cas) et une compétition d'entraînement à chaque semaine de chaque plan (`COMP-ENTRAINEMENT`, 1 398 cas), et contrôle l'apprentissage de l'affûtage (`AFFUTAGE`). Tous les plans restent valides.

### 13.6 Après la compétition : semaine de transition (v0.7)

Jusqu'en v0.6, le cycle qui suivait une compétition ou un test de max reprenait par sa première semaine d'Accumulation. Le lundi, deux jours après trois lifts poussés à RPE 9,5 ou 10, l'athlète retrouvait le volume le plus haut du cycle. Les RPE étaient bas, mais rien ne laissait le temps de récupérer d'un effort maximal, d'une pesée et d'une journée de compétition.

- **Règle** : le cycle off-season qui suit une compétition ou un test de max commence par une **semaine de transition** (`buildPlan` avec `afterMeet`). Elle a le format d'un deload (§7.7) : pas de top set, 2 séries par créneau, renforcement réduit, même fréquence, mêmes exercices.
- **Charges** : celles du deload du bloc ACC qui vient, soit 90 % de la charge prévue en dernière semaine d'ACC : 80 % de l'e1RM au plus.
- **Ensuite**, le cycle normal : ACC, deload, INT, deload. La transition n'est pas une semaine de charge (INV-08), et elle ne décale rien d'autre.
- **L'e1RM** est recalé par le résultat de la compétition avant la transition (`meetResult`, §13.3) : la transition et le cycle partent de la force mesurée.
- **Pas après une compétition d'entraînement** (§13.5) : son mini-affûtage ne prend qu'une semaine, sans essai maximal, et le plan principal reprend la semaine suivante.

Exemple (T104), en sèche, après la prépa de 16 semaines : **transition → ACC3 → Deload → INT3\* → Deload**, 9 semaines au lieu de 8. Samedi de la transition : squat 2 × 3 à 125 kg, bench 2 × 3 à 85 kg, deadlift pausé 2 × 2 à 102,5 kg, en 32 min ; le renforcement de la semaine est à 1 série. Volume des principaux : 53 % de moins que la 1re semaine d'ACC.

**Pourquoi ce format.** C'est une pratique de coachs plus qu'un résultat de recherche : une à deux semaines légères après un pic, avant de reprendre le volume (le « repos actif » de Renaissance Periodization, par exemple). Le consensus d'experts de Bell et al. (2023) définit le deload comme une période de stress réduit, pour dissiper la fatigue et préparer le cycle suivant. Et un arrêt complet n'apporte rien de plus, tout en freinant la force du bas du corps (Coleman et al., 2024, §7.7) : la transition garde donc la fréquence et le geste.

L'audit ajoute cette semaine après chaque prépa et après chaque test de max (contrôle `TRANSITION`, 324 cas) : format deload, 80 % de l'e1RM au plus, au moins 40 % de volume en moins que la 1re semaine d'ACC, séances identiques à celles du deload d'ACC, plan complet valide.

---

## 14. Cas limites et re-planification

| Événement | Règle |
|---|---|
| **1 séance manquée** | Chaque Lourd de la séance va sur la première séance suivante de la semaine où il est permis (conditions ci-dessous), à la place du créneau Technique de son lift, à défaut de son Modéré ou de son Volume. Sinon, il est perdu. Le reste de la séance est abandonné (`missedSession`). |
| **Semaine perdue** (maladie, imprévu) | Si le deload planifié tombait la semaine d'après, il est avancé sur la semaine perdue, qui sert de repos. Sinon, une semaine sans salle est insérée comme au §7.10, puis vient une semaine de reprise : séries au plancher, RPE −1 jusqu'à la fin du bloc, créneaux Technique compris, car remonter de 1 la semaine suivante violerait INV-09 (`lostWeek`, `markReprise`). Le bloc reprend où il s'était arrêté. e1RM × 0,97 au retour. Une semaine sans salle connue à l'avance est placée par le calendrier (§7.10). |
| **Absence ≥ 14 jours** | Semaines d'absence insérées, bloc en cours relancé à sa semaine 1, semaine de reprise, e1RM × 0,95. Le bilan de ce cycle est traité comme un premier bilan, sans apprentissage de la vitesse (§12.3). Avec compétition, la date ne bouge pas et la suite est re-planifiée (`absence`). |
| **Compétition annoncée, déplacée ou annulée** | La suite du plan est re-planifiée à partir de la semaine en cours (§7.5, ou cycles off-season si elle est annulée), l'historique est gardé. La nouvelle prépa commence par un deload si INV-08 l'exige (`replanComp`). |
| **Phase nutritionnelle modifiée** | Par l'athlète seulement (§8.5). Modulateurs appliqués dès le lundi suivant. La vague RPE du bloc en cours et de son deload reste figée (`freezeWave`). |
| **Compétition dans 3 semaines ou moins** | Mode « peak express » : RÉAL → Affûtage → Compét uniquement (Affûtage → Compét à 2 semaines). |
| **Nouvel utilisateur** | Mode calibration sur les 2 premières semaines de charge : le ressenti des top sets pèse plus, α = 0,6 (§10.5). Aucune semaine n'est ajoutée. Échelle RPE guidée (descriptions et vidéos) si l'athlète ne connaît pas le RPE. Semaine d'introduction CALIB seulement si l'e1RM est incertain (§7.2). |
| **Échecs répétés sur un même créneau** | 2 top sets ratés en 14 jours : indicateur technique (§10.6). L'e1RM du créneau −2,5 % est une option, désactivée : dans les simulations, elle ne change presque rien (§11.8). |
| **Manque de temps** | La séance est coupée pour tenir dans le temps donné, dans l'ordre ci-dessous. **Jamais le top set d'un Lourd**, ni un mock, ni une ouverture (`trimSession`). La durée est celle du déroulé réel, au rythme de l'athlète (v0.7). |
| **Après une compétition ou un test de max** | Le cycle suivant s'ouvre par une semaine de transition au format deload (§13.6, v0.7). |
| **Rattrapage de deux séances le même jour** | Interdit par défaut. |
| **Envie de connaître son max** | Test de max sur demande (§13.5) : mini-peak de 2–3 semaines, traité comme une compétition à domicile. Hors déficit de préférence, refusé en déficit agressif. |

**Séance manquée (v0.6, T64).** Un Lourd reporté doit respecter, sur la séance qui le reçoit :

- pas d'autre Lourd du même lift ce jour-là, ni de squat Lourd avec un deadlift Lourd (INV-07) ;
- 48 h d'écart avec les autres Lourds du lift (§6.5) ;
- rien au-dessus de l'ouverture après J-14, ou J-17 au deadlift (INV-10).

S'il n'y a pas de créneau du lift à remplacer, il s'ajoute en tête de séance. Exemples en ACC S1, en sèche :

- template 5 jours, mercredi manqué : deadlift Lourd le jeudi, pas le samedi (squat Lourd ce jour-là) ;
- 3 jours, lundi manqué : squat Lourd le vendredi, à la place du squat high-bar ;
- 5 jours, samedi manqué, ou 4 jours, jeudi manqué : perdu, la semaine est finie.

**Durée d'une séance (v0.7, T101).** Le moteur déroule la séance série par série (`sessionSteps`) : les échauffements qu'il génère (§9.6), les séries de travail, le renforcement. Chaque série compte deux temps :

- **l'exécution** : se mettre en place et faire les reps, soit 20 s + 4 s par rep pour un mouvement principal, 10 s + 3 s par rep pour le renforcement. Le renforcement est compté aux reps visées par sa double progression (§9.7) ; quand son état n'est pas connu, comme dans les documents, au milieu de sa plage. L'écart reste sous 1 min par séance ;
- **le repos prescrit** qui la suit (§9.8), nul après la dernière série.

La durée est la somme, multipliée par le rythme de l'athlète (`sessionMinutes`). Un mock meet compte 3 essais par lift.

La v0.6 comptait un forfait par série (4 min par top set, 3 par back-off, 8 min d'échauffement par lift). Sur la semaine d'ACC S1 en sèche, elle annonçait 43,5 / 27 / 37 / 25 / 49 min ; le déroulé réel donne **54,5 / 34 / 41 / 28,5 / 54 min**, soit 17 % de plus sur la semaine. Une durée annoncée trop courte fausse le « manque de temps » : la séance coupée pour tenir en 45 min en durait encore 48.

Exemple, samedi d'ACC S3 en sèche (squat et bench Lourds, deadlift pausé) : 23 séries dans l'ordre, dont 15 d'échauffement ; 13 min 30 d'exécution et 43 min de repos, soit **56 min 30**. Avec des repos courts : 47 min 30. Durées moyennes dans l'audit, semaines de charge : 64 min à 3 séances par semaine (de 49 à 77), 50 min à 4 (de 29 à 68), 46 min à 5 (de 26 à 68) ; en deload : 35, 27 et 26 min ; un mock meet : 1 h 50 environ, avec ses 10 min entre les essais.

**Rythme de l'athlète (v0.7, T102).** Le déroulé suppose un rythme de référence. Chaque athlète a le sien : plus ou moins de temps pour charger la barre, des repos tenus ou non. Le moteur l'apprend (`learnPace`) :

```
rythme ← rythme + 0,3 × (durée réelle / durée estimée au rythme 1 − rythme)      borné de 0,7 à 1,6
```

- Seule une séance faite en entier, telle que prévue, compte : sa durée court de la première série cochée à la dernière.
- Une séance hors de 0,5 à 2,5 fois l'estimation ne compte pas (séance interrompue, app restée ouverte).
- Exemple : 66 min pour 55 estimées → rythme 1,06 ; la même chose 8 séances de suite → 1,19, et les durées annoncées suivent.

**Manque de temps (v0.6, T65).** L'athlète donne le temps dont il dispose. Le moteur compare ce temps à la durée de la séance, puis coupe dans cet ordre, en partant de la fin de la séance, jusqu'à ce qu'elle tienne :

1. renforcement optionnel (curl marteau, élévations latérales, oiseau), exercice par exercice ;
2. reste du renforcement, exercice par exercice ;
3. séries des créneaux Technique au-delà de la 1re, une à la fois ;
4. back-offs des Volume et Modéré, une à la fois ;
5. back-offs des Lourds, une à la fois ;
6. créneaux Technique entiers ;
7. créneaux Volume et Modéré entiers.

Si la séance ne tient toujours pas, elle garde ses top sets et le moteur le signale. La v0.5 s'arrêtait à l'étape 4 : une séance de Lourds ne pouvait pas être raccourcie.

Exemple en ACC S1, en sèche, deadlift prioritaire : le samedi dure 54 min.

- En 45 min : 1 série de deadlift pausé, 1 back-off de bench et 1 de squat en moins (44 min).
- En 30 min : il reste les top sets du squat et du bench (27 min).
- En 20 min : ça ne tient pas.

**Semaine perdue, absence, compétition (v0.6, T66, T67).** Exemples dans le cycle en sèche (ACC3 → D → INT3* → D) et la prépa de 16 semaines en sèche :

| Événement | Plan |
|---|---|
| ACC S2 perdue | ACC S1 → **sans salle** → ACC S2 (reprise) → ACC S3 → D → INT3* → D, 9 semaines |
| ACC S3 perdue | Le deload est avancé sur la semaine perdue : ACC2 → **semaine perdue** → INT4* → D, 8 semaines |
| INT S3 perdue (single de contrôle) | INT S2 → **sans salle** → INT S3* (reprise) → D : le single est gardé |
| 2 semaines d'absence à partir de l'INT S2 | INT S1 → **2 semaines sans salle** → INT relancée à sa S1 (reprise), puis S2, S3* → D. Bilan traité comme un premier ; 11 semaines |
| Prépa, 3 semaines d'absence à partir de la TRANS S2 | La date ne bouge pas : INT4 (S1 en reprise) → RÉAL2 → Affût. → Compét sur les 8 semaines qui restent |
| Prépa, 2 semaines d'absence à partir de la RÉAL S2 | Peak express : Affût. → Compét |
| Cycle, compétition annoncée en ACC S3, dans 3 semaines | Peak express : RÉAL1 → Affût. → Compét |
| Idem, dans 6 semaines | INT2 → RÉAL2 → Affût. → Compét |
| Idem, dans 12 semaines | **Deload** → TRANS3 → Deload → INT3 → RÉAL2 → Affût. → Compét. Sans le deload d'abord, les 2 semaines faites et la TRANS feraient 5 semaines de charge, une de trop en sèche (INV-08) |

Dans l'audit (`SEANCE-MANQUEE`, `MANQUE-TEMPS`, `ABSENCES`, 22 851 cas) :

- chaque séance manquée, chaque semaine perdue, chaque absence de 2 à 4 semaines et chaque compétition annoncée de 2 à 24 semaines à l'avance, à chaque semaine de chaque plan, donnent un plan valide, sans déplacer la compétition ;
- chaque séance coupée, de 15 à 90 min, suit l'ordre ci-dessus et ne touche jamais le top set d'un Lourd ; plus de temps ne donne jamais moins de travail ;
- la durée de chaque séance (contrôle `DUREES`, 2 760 séances) est la somme de son déroulé, proportionnelle au rythme, croissante avec le réglage des repos, entre 5 et 80 min (2 h pour un mock meet) ; un deload dure moins que la semaine de charge qui le précède.

---

## 15. Modèle de données et API du moteur

Les identifiants de code sont en anglais pour faciliter l'implémentation.

```ts
// ---------- Énumérations
type Lift = 'squat' | 'bench' | 'deadlift';
type ExerciseCategory = 'competition' | 'variant' | 'accessory';
type SlotRole = 'heavy' | 'volume' | 'medium' | 'technique' | 'accessory';
type BlockType = 'CALIB' | 'ACC' | 'TRANS' | 'INT' | 'REAL' | 'TAPER' | 'COMP' | 'DELOAD';
type NutritionPhaseType = 'deficit' | 'maintenance' | 'surplus';
type SetKind = 'warmup' | 'top' | 'backoff' | 'straight' | 'single' | 'attempt' | 'accessory';
type SetValidation = 'done' | 'skipped'                          // toute série (§10.5)
                   | 'as_planned' | 'easier' | 'harder' | 'failed'; // top sets et singles
type Weekday = 'MON' | 'TUE' | 'WED' | 'THU' | 'FRI' | 'SAT' | 'SUN';

// ---------- Entrées
interface AthleteProfile {
  id: string;
  sex: 'M' | 'F';
  birthYear?: number;
  level: 'intermediate' | 'advanced' | 'elite';
  squatStyle: 'lowbar' | 'highbar';
  deadliftStance: 'conventional' | 'sumo';
  federation: 'IPF' | 'other';
  trainingDays: Weekday[];                 // défaut : MON TUE WED THU SAT
  loadIncrementKg: number | Partial<Record<Lift, number>>;  // 2 × plus petit disque : 2.5 (disques de 1,25) | 1 (micro-disques de 0,5) ; un par lift possible (§9.5)
  targetWeightClassKg?: number;            // ex. 83, même sans compétition (§8.4)
  equipment?: string[];                    // 'ssb' | 'blocks' | 'pins' (variantes, §5.3, §5.6) ; 'bands' | 'dipBelt' (tractions, §9.7)
  pullups?: { weighted: boolean };         // false : tractions sans lest, 6–10 reps puis niveaux tempo (§9.7)
  rest?: 'short' | 'normal' | 'long';      // réglage des repos prescrits (§9.8, v0.7) ; défaut : normal
  usesRpe: boolean;
  priorityLift?: Lift;                     // proposé par le moteur, validé par l'athlète
  weakPoints?: Partial<Record<Lift, WeakPoint>>;  // un par lift au plus (§5.5) ; sans réponse, déduit des points de blocage (§10.7)
  unavailability?: { from: string; to: string }[];
}

interface NutritionPhase { start: string; end?: string; type: NutritionPhaseType; targetRatePctPerWeek: number; }
interface Competition {
  date: string;
  kind: 'meet' | 'home-test';              // home-test : test de max sur demande (§13.5)
  priority: 'main' | 'training';
  weighIn?: '2h' | '24h';                  // absent pour un home-test
  weightClassKg?: number;
}

interface Exercise {
  id: string; name: string; category: ExerciseCategory;
  parentLift?: Lift; ratioPrior?: number; ratioRange?: [number, number];
  specificity: number;                     // 0..1
  fatigueCost: number;                     // 0.3 .. 1.5
  loadType: 'barbell' | 'dumbbell' | 'cable' | 'machine' | 'bodyweight';  // bodyweight : la charge affichée est le lest
  repRange?: [number, number];             // renforcement
  loadStepKg?: number;                     // haltères 2, lest 1.25…
  requiredEquipment?: string[];
  painSubstitutes?: string[];
}

interface TemplateSlot {
  id: string;
  exerciseByBlock: { default: string } & Partial<Record<BlockType, string>>;
  role: SlotRole;
  cutPriority: 1 | 2 | 3;                  // 1 = jamais coupé
  activation: 'always' | 'optional' | 'disabled' | { ifPriorityLift: Lift };
  purpose?: string;                        // objectif d'un créneau de variante (§5.6)
  variantPool?: string[];                  // variantes candidates, par ordre de préférence
}
interface TemplateDay { weekday: Weekday; slots: TemplateSlot[]; }

// ---------- Plan
interface MacroPlan { start: string; competition?: Competition; weeks: PlannedWeek[]; configVersion: string; }
interface PlannedWeek {
  index: number; monday: string;
  block: BlockType; weekInBlock: number; blockLength: number;
  wavePhase: NutritionPhaseType;           // phase figée au début du bloc (vague RPE)
  nutrition: NutritionPhaseType;           // phase de la semaine (séries)
  cycle?: number;                          // numéro du cycle off-season (§7.6)
  tags: ('mock-meet' | 'openers' | 'diet-break' | 'reactive-deload' | 'pushed-deload' | 'partial-deload'
       | 'control-single' | 'cycle-review' | 'reentry' | 'calibration' | 'busy' | 'no-gym' | 'training-meet' | 'transition')[];
                                           // diet-break : déclaré par l'athlète, jamais proposé (§8.5) ; busy, no-gym : calendrier (§7.10) ;
                                           // transition : semaine au format deload après une compétition ou un test de max (§13.6)
  newVariants?: string[];                  // variantes nouvelles : RPE −0,5 pendant leur premier bloc (§5.6)
  rpeAdjust?: Partial<Record<Lift, number>>;  // décision hebdomadaire (§12.2) ; retour à la vague à +0,5 par semaine au plus (INV-09)
}

interface SetPrescription {
  kind: SetKind;
  reps: number | [number, number];
  rpe?: number; rir?: number | [number, number];
  loadKg?: number; loadRangeKg?: [number, number];
  derivedFrom?: 'e1rm' | 'topSetActual' | 'opener' | 'lastTopSet';
  restSec?: number;                        // repos prescrit après la série (§9.8, v0.7)
}
interface ExercisePrescription { exerciseId: string; role: SlotRole; sets: SetPrescription[]; rationale: string[]; }
interface SessionPrescription { date: string; daysOut?: number; exercises: ExercisePrescription[]; rationale: string[];
  estimatedMinutes?: number; }             // durée du déroulé, au rythme de l'athlète (§14, v0.7)
interface SessionStep {                    // une série du déroulé, échauffements compris (§14, v0.7)
  exerciseId: string; kind: SetKind; reps: number; loadKg?: number; rpe?: number;
  execSec: number; restSec: number;        // exécution, puis repos prescrit (0 après la dernière série)
}

// ---------- Logs et état
interface SetLog {
  date: string; exerciseId: string; kind: SetKind;
  loadKg: number; reps: number;            // reps réussies
  rpe?: number; failed?: boolean;
  validation: SetValidation;               // le geste de l'athlète (§10.5)
  gap?: 1 | 2 | 3;                         // « de combien ? » (§10.5) : reps en réserve de plus (easier) ou de moins (harder, 2 = à la limite)
  prescribedLoadKg?: number;               // si loadKg diffère, « comme prévu » compte comme une mesure (§10.2, §11.3)
  rpeSource?: 'implicit' | 'entered';      // implicit : déduit du geste
  velocityMs?: number;                     // option VBT (§11.6)
  stickingPoint?: WeakPoint;               // « où ça a coincé ? » après un top set plus dur ou raté (§10.7)
  technique?: boolean;                     // technique dégradée (§10.6)
  e1rmBeforeKg?: number;                   // e1RM du lift dans le moteur au moment de la séance (§15.1)
  configVersion: string;                   // version des règles qui a prescrit la série (§15.1)
}
type WeakPoint = 'hole' | 'torso' | 'depth' | 'chest' | 'lockout' | 'path' | 'floor' | 'knees' | 'back';  // §5.5
interface ReadinessLog {                   // check-in (§10.1) : une note facultative ; les 5 questions restent une option
  date: string;
  note?: 1 | 2 | 3 | 4 | 5;                // 1 Rouge, 2 Orange, 3 et 4 Normal, 5 Vert +
  answers?: { sleep: number; energy: number; soreness: number; stress: number; motivation: number };
  witness?: Record<string, 'easier' | 'as_planned' | 'harder'>;  // série témoin par exercice (§10.2) : prime sur la note
  pain?: { zone: 'shoulder' | 'knee' | 'low_back' | 'elbow' | string; score: number; exerciseId?: string }[];  // §12.4
}
interface BodyweightLog { date: string; kg: number; }

interface AthleteState {
  e1rm: Record<string, { value: number; updatedAt: string }>;  // par exerciseId ; le score de confiance de la v0.5 devient l'incertitude du filtre
  kalman: Record<Lift, { e1rm: number; speed: number; cov: [number, number, number] }>;  // §11.9 : E, g et covariance [var E ; cov(E, g) ; var g]
  recentTopSets: SetValidation[];          // gestes des 60 derniers top sets, tous lifts : mode auto, fiabilité du RPE (§11.9)
  asPlannedStreak: Record<Lift, number>;   // « comme prévu » de suite, par lift (§10.5, §11.9)
  variantRatio: Record<string, number>;    // appris, borné à la plage du §5.3 (§11.4)
  lastCompetitionLiftData: Record<Lift, string>;  // date de la dernière donnée du mouvement de compétition (§11.4)
  fatigueBuffer: Record<string, number>;   // b par exercice (§9.3)
  volumeOffset: Record<Lift, -1 | 0 | 1>;  // §12.3
  rpeBonus: Record<Lift, 0 | 0.5>;         // §12.3, en déficit seulement
  progressFactor: Record<Lift, number>;    // m : vitesse apprise, entre 0 et 2 (§11.3)
  lastControlE1rm: Record<Lift, { value: number; fromControlSingle: boolean }>;  // false : e1RM de départ ou de reprise → premier bilan (§12.3)
  lastValidation: Record<Lift, SetValidation>;  // pour la tendance (§11.3)
  rpeScale?: Partial<Record<Lift, number>>;// §11.5
  slotVariant: Record<string, { exerciseId: string; sinceCycle: number }>;  // clé : exercice par défaut/rôle, ex. 'dl_paused/technique' (§5.6)
  retiredVariants: Record<string, number>; // exerciseId → cycle du retrait : pas de retour avant 2 cycles, tous créneaux confondus
  weight: { avg7: number | null; rate: number | null; aggressive: boolean };  // tendance du poids, déficit agressif mesuré (§8.2, §8.3)
  phaseTimeline: NutritionPhase[];         // changée par l'athlète seulement (§8.5)
  reactiveUntil?: string;                  // α = 0,6 pendant 2 semaines après une sortie de sèche (§8.5)
  pain: Record<string, { active: boolean; exerciseId?: string; lifts: Lift[]; since?: string; resolved?: string; lowSessions: number; streak: number }>;  // §12.4
  techniqueFlags: Record<Lift, string[]>;  // dates des séries en technique dégradée (§10.6)
  accessories: Record<string, { load: number | null; target: number | null; level?: number; top?: number }>;  // double progression (§9.7)
  pace: number;                            // rythme : durée réelle / durée estimée, appris (§14, v0.7) ; 1 au départ, de 0,7 à 1,6
  rpeReliability?: number;                 // ρ, option (§11.9)
  taperBonus?: number;                     // réponse à l'affûtage apprise, option (§13.3)
  vbt?: Record<string, { a: number; b: number; ok: boolean }>;  // calibration vitesse et RPE, option (§11.6)
  flags: { code: string; since: string; data?: unknown }[];
}

// ---------- API (fonctions pures)
declare function buildMacroPlan(profile: AthleteProfile, phases: NutritionPhase[], comps: Competition[], start: string, cfg: Config,
  o?: { afterMeet?: boolean }): MacroPlan;  // afterMeet : le cycle s'ouvre par une semaine de transition (§13.6, v0.7)
declare function generateWeek(plan: MacroPlan, weekIndex: number, template: TemplateDay[], state: AthleteState, cfg: Config): SessionPrescription[];
declare function adjustForReadiness(session: SessionPrescription, readiness: ReadinessLog, state: AthleteState, cfg: Config): SessionPrescription;  // note, série témoin, douleur (§10.1, §10.2, §12.4)
declare function warmups(ex: ExercisePrescription, state: AthleteState, cfg: Config, liftAlreadyWarm?: boolean): SetPrescription[];  // §9.6 ; le palier à 90 % est la série témoin
declare function onSetValidated(ex: ExercisePrescription, setIndex: number, log: SetLog, state: AthleteState, cfg: Config): ExercisePrescription;  // §10.3, §10.5
declare function predictE1rm(state: AthleteState, week: PlannedWeek, profile: AthleteProfile, cfg: Config): AthleteState;  // §11.3
declare function updateState(state: AthleteState, logs: SetLog[], cfg: Config): AthleteState;
declare function weeklyReview(plan: MacroPlan, state: AthleteState, logs: { sets: SetLog[]; readiness: ReadinessLog[]; bw: BodyweightLog[] }, cfg: Config):
  { state: AthleteState; plan: MacroPlan; actions: string[]; alerts: string[] };  // §12.2 : RPE −0,5, −1 série, deload réactif ou partiel (§12.6) ; jamais de changement de phase (§8.5)
declare function cycleReview(plan: MacroPlan, cycle: number, state: AthleteState, logs: { sets: SetLog[]; readiness: ReadinessLog[]; bw: BodyweightLog[] }, cfg: Config):
  { state: AthleteState; plan: MacroPlan; rotations: { slotId: string; from: string; to: string; score: number; reasons: string[] }[]; notes: string[];  // poids et phase mesurée : des notes, jamais une proposition de phase (§8.5)
    priority: { lift: Lift | null; criteria: Record<Lift, ('ratio' | 'progress' | 'percentile')[]>; percentiles: Record<Lift, number> | null };  // §6.4
    review: Record<Lift, { first: boolean; dE: number; expected: number; threshold: number; mObs: number | null;
      decision: 'keep' | 'add_set' | 'remove_set' | 'rpe_bonus' }> };  // §7.6, §5.6, §11.3, §12.3
declare function canPushDeload(plan: MacroPlan, weekIndex: number, state: AthleteState, logs: { sets: SetLog[]; readiness: ReadinessLog[]; bw: BodyweightLog[] }, cfg: Config):
  { ok: boolean; reason: string };  // §7.7 ; si ok et accepté, la semaine au plafond du bloc est insérée (tag 'pushed-deload')
declare function projection(state: AthleteState, profile: AthleteProfile, phase: 'deficit' | 'maintenance' | 'surplus', weeks: number, cfg: Config):
  Record<Lift, { low: number; mid: number; high: number }>;  // §11.7
declare function e1rmBand(state: AthleteState, lift: Lift, cfg: Config): { e1rm: number; sd: number; speed: number; speedSd: number; mode: 'kalman' | 'v05' };  // §11.9
declare function projectionBand(state: AthleteState, loadingWeeks: number, cfg: Config): Record<Lift, { low: number; mid: number; high: number }>;  // §11.9, à 80 %
declare function weightStatus(bw: BodyweightLog[], date: string, declared: NutritionPhaseType, cfg: Config):
  { avg7: number | null; rate: number | null; rate2: number | null; aggressive: boolean; F4: boolean; notes: string[] };  // §8.2, §8.3
declare function setPhase(state: AthleteState, phase: NutritionPhase, date: string, cfg: Config): AthleteState;  // §8.5 : seul l'athlète change de phase
declare function weighInProjection(state: AthleteState, comp: Competition, cfg: Config):
  { targetKg: number; projectedKg: number; ok: boolean; options: ('accelerate' | 'change_class' | 'accept')[] };  // §8.4
declare function glPoints(totalKg: number, bodyweightKg: number, sex: 'M' | 'F'): number;  // §8.4, IPF GL classic
declare function placeDeloads(plan: MacroPlan, calendar: { weekIndex: number; kind: 'busy' | 'off' }[], cfg: Config): MacroPlan;  // §7.10
declare function painUpdate(state: AthleteState, report: { zone: string; score: number; exerciseId?: string; date: string }):
  { state: AthleteState; stop: boolean; F6: boolean; consult: boolean };  // §12.4
declare function accessoryNext(accessoryId: string, state: AthleteState, prescription: ExercisePrescription,
  result: { done?: boolean; sets?: number; reps?: number[]; skipped?: boolean; loadKg?: number }): AthleteState;  // §9.7 ; sets : séries cochées (v0.7)
declare function selectAttempts(state: AthleteState, comp: Competition, cfg: Config): Record<Lift, { opener: number; second: number; third: number; pm: number; mock2: number }>;  // §13.3
declare function mockMeet(state: AthleteState, done: Record<Lift, { loadKg: number; made: boolean; rpe?: number }[]>, cfg: Config):
  { state: AthleteState; attempts: Record<Lift, { opener: number; second: number; third: number; pm: number }> };  // §13.2 : e1RM recalé, tentatives recalculées
declare function checkOpener(lift: Lift, openerKg: number, done: { rpe?: number; made: boolean }, cfg: Config):
  { openerKg: number; changed: boolean; reason: 'ok' | 'rpe' | 'hard' | 'missed' };  // §13.3, à J-7 (J-10 au deadlift)
declare function nextAttempt(o: { lift: Lift; mode: 'meet' | 'test' | 'mock' | 'training'; planned: { opener: number; second: number; third: number; pm: number; mock2: number };
  done: { loadKg: number; made: boolean; rpe?: number }[] }, cfg: Config): { attempt: 2 | 3; loadKg?: number; pass?: boolean; reason?: string };  // §13.2, §13.3
declare function meetWarmup(lift: Lift, openerKg: number, at: string, state: AthleteState, cfg: Config): { time: string; loadKg: number; reps: number }[];  // §13.4, à rebours depuis l'heure de l'essai (« HH:MM »)
declare function trainingMeet(plan: MacroPlan, weekIndex: number, cfg: Config): MacroPlan;  // §13.5 : mini-affûtage d'une semaine
declare function planHomeTest(plan: MacroPlan, fromWeek: number, weeks: 2 | 3, cfg: Config): MacroPlan;  // §13.5 : test de max sur demande
declare function restFor(set: SetPrescription, ctx: { lift?: Lift; accessoryId?: string; actualRpe?: number; lastOfExercise?: boolean;
  firstWorkSet?: SetPrescription; lastWarmup?: boolean }, profile: AthleteProfile, cfg: Config): number;  // §9.8 : repos après la série, en secondes
declare function sessionSteps(session: SessionPrescription, state: AthleteState, profile: AthleteProfile, cfg: Config): SessionStep[];  // §14 : le déroulé, série par série
declare function sessionMinutes(session: SessionPrescription, state: AthleteState, profile: AthleteProfile, cfg: Config): number;  // §14 : durée au rythme de l'athlète
declare function learnPace(pace: number, estimatedMinutes: number, actualMinutes: number, cfg: Config): number;  // §14
declare function trimSession(session: SessionPrescription, minutes: number, state: AthleteState, profile: AthleteProfile, cfg: Config):
  { session: SessionPrescription; minutes: number; before: number; fits: boolean; cuts: { step: string; id: string; sets: number }[] };  // §14 : manque de temps
declare function validate(target: SessionPrescription | MacroPlan, cfg: Config): { id: string; message: string }[];
```

Extrait de configuration (données, pas du code) :

```yaml
version: 0.7.0                  # CONFIG_VERSION, enregistrée sur chaque série (§15.1)
caps: { mainLiftMaxWorkSets: 4, mainLiftMinWorkSets: 2, accessoryMaxSets: 3 }   # exigences produit
templates: { 5: [MON, TUE, WED, THU, SAT], 4: [MON, TUE, THU, SAT], 3: [MON, WED, FRI] }   # §6.5
priorityLift: { extraSet: 1, roleOrder: [heavy, volume, medium, technique], afterOtherModulators: true }   # §6.4, §7.4
validation:                     # §10.5
  implicitRpe: { easier: -1.0, harder: 1.0, failed: 10.0, min: 4.0, max: 10.0 }
  gap: { easier: [1, 2, 3], harder: [1, 2], default: 1, explicitConfirmsOutlierFrom: 2 }   # « de combien ? », facultatif
  asPlannedWithChangedLoadIsMeasure: true   # série témoin (§10.2)
  askOn: [top, single]          # ressenti demandé seulement sur les top sets et les singles
  defaultChoiceOn: { top: as_planned, single: as_planned, other: done }   # v0.7 : la coche vaut « comme prévu » ; v0.4 à v0.6 : none sur les top sets
  tickStartsRest: true          # v0.7 : chaque série cochée lance le repos prescrit (§9.8)
  nudgeAfterAsPlanned: 6        # rappel après 6 « comme prévu » de suite sur un lift
calibration: { weeks: 2, alpha: 0.6, introWeekRpe: { heavy: 7.0, volume: 6.5, medium: 6.5, technique: 6.0 } }
smoothing:                      # §11.3
  alpha: { standard: 0.4, trend: 0.6, controlSingle: 0.6, calibration: 0.6, heavySingle: 0.8, outlier: 0.15 }
  outlierThreshold: 0.08
  confirmedOutlier: keepCaseAlpha   # confirmé par la tendance ou par « de combien ? » ; v0.4 : 0.4
  asPlannedConfirmsPrediction: true
  variants: { transferToLift: 0.5, ratioShare: 0.25, recentCompetitionDataDays: 14, clampToRange: true }   # §11.4
e1rm:                           # §11.9
  mode: auto                    # auto | kalman | v05 ; auto : le filtre si les retours sont informatifs, sinon smoothing (v0.5)
  auto: { window: 30, minJudged: 20, maxAsPlannedShare: 0.95 }
  kalman:
    startSd: { e1rm: 0.03, e1rmCalibration: 0.08, speed: 0.001 }
    processNoise: { e1rm: 0.004, speed: 0.0001 }   # par semaine
    capSd: { e1rm: 0.03, speed: 0.001 }
    speedBounds: [-0.003, 0.008]                    # par semaine de charge
    observation: { dayForm: 0.015, reportRpe: 0.5, variantRatio: 0.03,
                   rpeBand: { asPlanned: 0.43, gap1: 0.22, gap2: 0.29, open: 0.7, failedReps: 0.5 } }
    ignoreAsPlannedAfter: 6     # §10.5
    outlierMaxGain: 0.15        # écart de plus de 8 % non confirmé (§11.3)
    projectionZ: 1.28           # fourchette à 80 %
  reliability: { enabled: false, window: 30, minJudged: 20, band: 0.75, dayFormRpe: 0.5, rho: [0.5, 2.0], lazyShare: 0.95 }
progression:                    # g, par semaine de charge (ACC, TRANS, INT) : seule définition de la progression attendue
  weeklyDrift:
    intermediate: { deficit: 0.001, maintenance: 0.002, surplus: 0.0025 }
    advanced:     { deficit: 0.0005, maintenance: 0.001, surplus: 0.0015 }
    elite:        { deficit: 0.0, maintenance: 0.0003, surplus: 0.0005 }
  aggressiveDeficitDrift: 0.0
  learn: { weight: 0.5, minFactor: 0.0, maxFactor: 2.0, minLoadingWeeks: 4, minFeedbackPerLift: 2, skipFirstReview: true }   # au bilan de cycle
  projectionBand: [0.5, 1.5]    # §11.7
cycleReview:                    # §12.3
  minTolerance: 0.005           # seuil = attendu − max(0,5 % ; attendu / 2)
  fatigueIndexHigh: 0.333
  volumeOffsetRange: [-1, 1]
  deficitRpeBonus: 0.5
  firstReview: { judgeProgress: false, removeSetIfFatigueHigh: true }
fatigue:                        # §12.1, §12.2
  f1Drop14d: { intermediate: 0.03, advanced: 0.025, elite: 0.02 }   # sur au moins 2 lifts
  f1DropOneLift: 0.04
  f2RpeDrift: 0.75
  f3Readiness7d: -0.75
  f5Misses: 2
  doubleInDeficit: [F1, F4]
  returnToWave: { maxRpeStepPerWeek: 0.5 }   # INV-09
rounding: { fromRpe: nearest, capped: down }   # §9.5
readiness: { optional: true, default: normal, note: { 1: red, 2: orange, 3: normal, 4: normal, 5: green_plus }, questions: optional }   # §10.1
witness: { pct: 0.90, easierBonus: 0.025, overridesNote: true }   # §10.2
warmup: { barReps: [8, 10], steps: [[0.40, 5], [0.55, 3], [0.70, 2], [0.80, 1], [0.90, 1]], heavySingle: [0.95, 1], deadliftMinKg: 60, alreadyWarmFrom: 0.55, mergeKg: 5,
          light: { steps: [[0.40, 5], [0.60, 3], [0.80, 2]], heavy: [0.90, 1], heavyFromE1rmShare: 0.85, for: [straight, deload, pct] } }   # §9.6 ; light : rampe courte (v0.7)
rest:                           # §9.8 (v0.7), en secondes : [RPE minimal, squat et deadlift, bench]
  top:      [[8.5, 300, 240], [7.5, 240, 210], [0, 210, 180]]   # single : comme un top set
  backoff:  [[7.5, 210, 180], [0, 180, 150]]
  straight: [[7, 180, 150], [0, 150, 120]]
  deload: 120
  pct: 120
  opener: [240, 210]
  mock: 600                     # 10 min entre deux essais, comme en compétition (§13.2)
  accessory: { compound: 120, bodyweight: 120, isolation: 90, light: 60 }
  warmup: { below65pct: 60, from65pct: 90, beforeTopSet: 150, beforeHeavySingle: 180, beforeStraightSets: 120 }
  exerciseChange: { main: 120, accessory: 60 }
  setting: { short: 0.8, normal: 1.0, long: 1.2 }
  roundTo: 15
  bounds: { top: [180, 360], backoff: [120, 240], straight: [120, 210], deload: [90, 150], pct: [90, 150], opener: [180, 300], mock: [480, 720],
            accessory: [45, 150], warmup: [45, 210], exerciseChange: [60, 150] }
duration:                       # §14 (v0.7)
  exec: { setupSec: 20, perRepSec: 4, accessorySetupSec: 10, accessoryPerRepSec: 3, mockAttemptsPerLift: 3 }
  pace: { start: 1.0, alpha: 0.3, bounds: [0.7, 1.6], ignoreOutside: [0.5, 2.5], onlyCompleteSessions: true }
transitionWeek: { after: [meet, home-test], format: deload, ofBlock: ACC }   # §13.6 (v0.7)
weight: { minWeighIns: 4, aggressive: 0.0075, f4Weekly: 0.01, f4Single: 0.015, weighInMargin: { 2h: 0.015, 24h: 0.03 } }   # §8.2 à §8.4
phase: { changedBy: athlete, proposals: none, reactiveAfterDeficitDays: 14 }   # §8.5
pain: { stopAt: 4, lowBelow: 3, lowSessions: 2, rpeCap: 7, rampPerWeek: 0.5, consultAt: 7, consultAfterDays: 14 }   # §12.4
pullups: { unweighted: { range: [6, 10], topMax: 12, deloadReps: 5, levels: [standard, tempo3s, tempoPause] } }   # §9.7
meet: { attemptIncrement: 2.5, second: { rpe: 9, maxOverPlan: 5 }, third: { rpe: 9.5, aggressive: 10, test: 10 },
        opener: { maxRpe: 7.5, drop: 2.5, hardRpe: 9, hardDrop: 0.05 }, warmup: { lastBeforeMin: 8, gapMin: 4 } }   # §13.2 à §13.4
vbt: { enabled: false }                          # §11.6
rpeTable: rts            # n = reps + (10 - RPE)
backoff: { rpeDelta: 1.0, rpeDeltaAggressiveDeficit: 1.5, rpeFloor: 6.0, fatigueBuffer: { init: 0.02, min: 0.0, max: 0.06 } }
blocks:
  ACC:
    reps: { heavy: 5, volume: 7, medium: 6, technique: 4 }
    rpeStart: 7.0
    rpeMax: { deficit: 8.5, maintenance: 8.5, surplus: 9.0 }
    techniqueRpe: [6.0, 6.5]
    sets:
      heavy:     { deficit: 3, maintenance: 4, surplus: 4 }
      volume:    { deficit: 3, maintenance: 3, surplus: 4 }
      medium:    { deficit: 2, maintenance: 3, surplus: 4 }
      technique: { deficit: 2, maintenance: 3, surplus: 3 }
planner:
  weights:   { deficit: [0.30, 0.35, 0.35], maintenance: [0.40, 0.30, 0.30], surplus: [0.50, 0.30, 0.20] }
  preferred: { deficit: [3, 3, 3], maintenance: [4, 3, 3], surplus: [5, 4, 3] }
  bounds:    { ACC: [3, 6], TRANS: [2, 5], INT: [2, 4] }
  distribution: bounded         # v0.4 : proportional (sans solution à 15, 23, 31… semaines en déficit)
  maxLoadingWeeksWithoutDeload: { deficit: 4, maintenance: 5, surplus: 6 }
  shortPrepWeeks: 10            # dernière suite de charge avant RÉAL : +1 semaine (exception d'INV-08)
  maxAddedCalibWeeks: 1
offSeason:
  cycle: { deficit: [ACC3, DELOAD, INT3, DELOAD], maintenance: [ACC4, DELOAD, INT4, DELOAD], surplus: [ACC5, DELOAD, INT4, DELOAD] }
  intermediateExtraAccWeek: { deficit: 0, maintenance: 1, surplus: 1 }   # §7.8 : ACC5 au maintien, ACC6 en surplus
  controlSingle: { reps: 1, rpe: 8.0, smoothingAlpha: 0.6 }     # dernière semaine d'INT, créneaux Lourd
deload:
  sets: 2
  reps: { minusBlockReps: 2, min: 2 }
  loadPctOfPlannedPrevWeek: 0.90
  push: { maxPerCycle: 1, fatigueScore: 0, rpeDriftMax: 0.0, noE1rmDecline: true, readinessMin: 0.0, forbiddenIn: [compPrep, aggressiveDeficit],
          repeat: { ACC: lastWeek, TRANS: lastWeek, INT: ceilingWeekInsertedBeforeControlSingle } }   # §7.7
  volumeDropRange: [0.40, 0.70] # règle souple (§2, §7.7)
rotation:
  enabled: true
  threshold: 2
  quotaPerCycle: { intermediate: 1, advanced: 2, elite: 2 }
  minCyclesInPlace: 1
  cooldownCycles: 2
  newVariantRpeOffset: -0.5     # tout le premier bloc de la variante, plancher RPE 6 (INV-09)
  slots: { 'squat_hb/volume': [squat_hb, squat_ssb, squat_tempo], 'squat_paused/technique': [squat_paused, squat_paused3, squat_tempo, squat_pin],
           'bench_2ct/medium': [bench_2ct, bench_close, bench_larsen, bench_spoto, bench_pin], 'bench_2ct/technique': [bench_2ct, bench_3ct],
           'dl_paused/technique': [dl_paused, dl_deficit, dl_blocks] }   # filtrés par le matériel (§4.1)
priorityDetection:              # §6.4
  ratioRanges: { DS: [1.05, 1.25], BS: { M: [0.60, 0.75], F: [0.50, 0.65] } }
  progressReviews: 2
  percentileGap: 15
  tieOrder: [progress, ratio, percentile]
percentiles: { source: OpenPowerlifting, federation: FFForce, equipment: raw, years: 5, p: [5, 10, 25, 50, 75, 90, 95, 99], minAthletes: 30 }   # gen-percentiles.js
stickingPoint: { windowDays: 84, minAnswers: 3, share: 0.6 }   # §10.7
```

### 15.1 Journal d'entraînement, versionnage et calibration (v0.6)

**Versionnage.** `CONFIG_VERSION` (0.7.0) est la version des règles. Elle change avec toute règle ou constante qui modifie une prescription. Chaque série enregistrée porte la version qui l'a prescrite (`configVersion`). L'analyse groupe les séries par version : quand une règle change, ses données ne se mélangent pas avec celles de l'ancienne.

**Format du journal** : un fichier JSON par athlète, qui sert d'échange entre l'app et les outils d'analyse.

```json
{
  "format": "journal-moteur", "version": 1,
  "athlete": { "level": "intermediate", "phase": "deficit", "E0": { "squat": 170, "bench": 115, "deadlift": 175 },
               "inc": 2.5, "start": "2026-09-07", "tpl": 5, "bodyweight": 82.3, "category": 83 },
  "weeks": [ { "week": 1, "block": "ACC", "phase": "deficit", "loading": true } ],
  "sets": [
    { "date": "2026-09-07", "week": 1, "exId": "squat_hb", "role": "volume", "kind": "top", "reps": 7, "rpe": 7, "load": 115,
      "status": "as_planned", "ratio": 0.92, "e1rm": 170, "configVersion": "0.7.0" },
    { "date": "2026-09-07", "week": 1, "exId": "squat_hb", "kind": "backoff", "n": 2, "reps": 7, "rpe": 6, "load": 107.5, "rule": 1,
      "sets": [ { "status": "as_planned" }, { "status": "as_planned" } ], "configVersion": "0.7.0" }
  ],
  "weighIns": [ { "date": "2026-09-07", "kg": 82.5 } ],
  "checkins": [ { "date": "2026-09-07", "note": 5 } ]
}
```

- **`athlete`** : niveau, phase et e1RM de départ, incrément, date de début, template, poids et catégorie.
- **`weeks`** : le plan suivi, avec le bloc, la phase et le type de semaine (charge ou non). `multiplier`, facultatif, donne le facteur `m` du bilan (§11.3).
- **`sets`, top sets et singles** (`kind` : `top` ou `single`) :
  - la prescription : reps, RPE, charge ;
  - le geste (§10.5) : `status`, `gap`, `repsDone` pour un raté, `technique` (§10.6), `calib` (§10.5) ;
  - l'e1RM du lift dans le moteur au moment de la séance (`e1rm`), et le ratio de la variante (`ratio`).
- **`sets`, back-offs** (`kind` : `backoff`) : la ligne prescrite, la règle de calcul de la charge (`rule`, §9.3) et le geste de chaque série.
- **`weighIns`** : les pesées du matin (§8.3). **`checkins`** : la note de forme de 1 à 5 (§10.1).

**`calibrate.js`** (`node calibrate.js [journal.json] [--json]`) rejoue le journal avec le moteur, en mode auto (§11.9), et rapporte :

- l'erreur de prédiction du RPE (ressenti − RPE prévu par l'e1RM du moteur), par version des règles et par lift ;
- la pente de la courbe reps-% (§11.5), à partir de 30 séries par lift ;
- les buffers des back-offs (§9.3) ;
- l'e1RM et la vitesse ± leur écart type (§11.9), et qui fixe l'e1RM (le filtre ou la v0.5) ;
- la fiabilité du RPE, ρ (§11.9) ;
- la tendance du poids (§8.3) et les notes du check-in.

**Journal d'exemple.** `node simulate.js --journal` écrit `exemple-journal.json`. Ce sont 16 semaines de sèche d'un athlète virtuel :

- tes e1RM de départ, +3 %/an en sèche, validations honnêtes ;
- pesées du matin : −0,5 %/sem., bruit de 0,5 %, rythme de la semaine, 15 % d'oubli ;
- un check-in à 4 séances sur 5.

`calibrate.js` y retrouve exactement l'e1RM de la simulation, et rapporte :

- 72 top sets, biais de RPE +0,11, moyenne absolue 0,40 ;
- ρ = 0,76 ;
- squat 170,3 ± 1,9 kg ;
- poids moyen 76,2 kg (T99).

**Avec de vraies données.**

- Un biais de RPE durable dit que l'e1RM est mal estimé.
- Une moyenne absolue nettement au-dessus de celle des simulations dit que le bruit supposé (§11.9) est trop petit.
- Rien ne change tout seul : on change une règle, on passe à la version suivante, et on compare les versions.
- Le journal d'un athlète reste chez lui. Seul le journal d'exemple, virtuel, est dans le dépôt.

---

## 16. Cas de test de référence

Valeurs calculées avec les formules de ce document. Elles serviront de tests unitaires à l'implémentation. Le [moteur de référence](./reference/test.js) vérifie T01 à T35 et T37 à T105 ; son [audit](./reference/audit.js) vérifie T36.

| # | Entrée | Attendu |
|---|---|---|
| T01 | `%(5 ; 8)` · `%(1 ; 8)` · `%(3 ; 9)` · `%(7 ; 6,5)` · `%(6 ; 7,5)` | 81,1 % · 92,2 % · 89,2 % · 72,3 % · 77,4 % |
| T02 | e1RM 170, top set 5 @ 7,5 | 170 × 0,799 = 135,8 → **135 kg** |
| T03 | Série 140 × 3 @ 8 | e1RM = 140 / 0,863 = **162,2 kg** |
| T04 | Top 135 × 5 @ 7,5 réalisé, BO 5 @ 6,5, b = 2 % | e1RM_jour 169,0 → 169,0 × 0,774 × 0,98 = 128,2 → **127,5 kg** |
| T05 | Bloc ACC, L = 3, déficit, rôle Lourd, k = 1, 2, 3 | RPE **7,5 / 8 / 8,5** ; Volume 7 / 7,5 / 8 |
| T06 | Séries ACC, Lourd, déficit, deadlift prioritaire | min(4 ; 3 + 1) = **4** |
| T07 | Template contenant 5 séries sur un principal, ou 4 sur un renforcement | Rejet **INV-01** / **INV-02**. Le moteur de référence borne les séries à la génération (INV-01 ne peut pas être violé) ; le test force 4 séries de renforcement et vérifie le rejet INV-02 |
| T08 | Deload après ACC, squat Lourd, charge prévue en S-1 = 140 kg | 2 × 3 @ 0,9 × 140 = 126 → **125 kg** |
| T09 | Planificateur W = 16, déficit | ACC3 → Deload → TRANS3 → Deload → INT3 → RÉAL3 → Affûtage → Compét |
| T10 | Planificateur W = 16, surplus | ACC5 → Deload → TRANS3 → INT2 → RÉAL3 → Affûtage → Compét |
| T11 | Tentatives, e1RM squat 170, bonus 1 % | PM 171,7 → **155 / 165 / 172,5** |
| T12 | 2e en direct : ouverture 155 @ RPE 7 | 155 × 0,955 / 0,892 = 165,9 → **165** |
| T13 | 3e en direct : 2e = 165 @ RPE 8,5, RPE visé 9,5 | 165 × 0,978 / 0,939 = 171,9 → **172,5** |
| T14 | Phase déficit → maintien en semaine 3 d'un bloc INT commencé en déficit | Le RPE reste 8,5 (vague figée) ; le Volume passe de 2 à 3 séries |
| T15 | Readiness Orange sur un créneau Lourd prévu à 3 séries | Top set −0,5 RPE, 1 back-off (2 séries au total). Squat en ACC S1 en sèche : 5 @ 7,5 à 135 kg puis 2 × 5 à 127,5 kg → **5 @ 7 à 132,5 kg, puis 1 × 5 @ 6 à 125 kg** |
| T16 | Planificateur sans compétition, déficit | ACC3 → Deload → INT3 → Deload (8 semaines), sans semaine de test |
| T17 | Single de contrôle, squat, e1RM 170, INT en déficit, k = L (RPE prévu 8,5), 3 séries | Single @ 8 : 170 × 0,922 = 156,7 → **157,5 kg** ; e1RM du jour 170,8 → 2 back-offs de 3 @ 7,5 : 170,8 × 0,85 × 0,98 = 142,3 → **142,5 kg** |
| T18 | Fin du cycle 1, intermédiaire, deadlift prioritaire. DL pausé du samedi en place depuis 1 cycle, progression conforme | Score 1 + 1 = 2 → rotation vers le **DL en déficit** (ratio 0,92 → 161 kg). Semaine 1 : 2 × 4 @ max(6 ; 6 − 0,5) = RPE 6 → 161 × 0,786 = 126,5 → **127,5 kg**. Les créneaux à 1 point ne changent pas ; état : déficit depuis le cycle 2, pausé retiré au cycle 1 (v0.6 : toute la chaîne, du score à la séance) |
| T19 | Tractions lestées en ACC (plage 6–10) : 2 séries de 10 au poids du corps, RIR 1–2 | Séance suivante : lest **+1,25 kg**, reps visées ramenées à 6 |
| T20 | Bloc ACC3 en déficit standard : score de fatigue 0 sur les 3 semaines, dérive du RPE ≤ 0, readiness ≥ 0, aucun e1RM en baisse | Deload repoussé : **ACC4** (S3 répétée à RPE 8,5), cycle de 9 semaines, valide. 4 semaines de charge, le maximum d'INV-08 en déficit. **Refusé** en déficit agressif, avec un signal de fatigue, une dérive positive, une readiness négative, un e1RM en baisse, une 2e fois dans le cycle, ou en prépa de compétition. Au maintien : ACC5 ne devient pas ACC6 (INV-08), mais INT4 devient **INT5**, le single de contrôle restant la dernière semaine. La v0.4 écrivait « e1RM ≥ attendu », en contradiction avec le §7.7 |
| T21 | Squat Lourd, ACC S1 en maintien, E = 170 : top set 5 @ 7 à 132,5 kg, back-offs 3 × 5 @ 6. Validation « comme prévu » | e1RM du jour 132,5 / 0,786 = 168,6 → back-offs **3 × 5 à 125 kg** ; E reste **170** (prédiction confirmée) |
| T22 | Même top set, « plus facile » | RPE 6 → e1RM du jour 132,5 / 0,762 = 173,9 → back-offs 173,9 × 0,762 × 0,98 = 129,9 → **3 × 5 à 130 kg** ; E = 170 + 0,4 × 3,9 = **171,6** |
| T23 | Même top set, « plus dur » | RPE 8 → e1RM du jour 163,4 → **2 × 5 à 122,5 kg** (règle 2 du §10.3) ; E = **167,4** |
| T24 | Même top set, « raté » à 4 reps | 4 @ 10 → e1RM du jour 132,5 / 0,892 = 148,5 ; écart −12,6 % → α = 0,15 → E = **166,8**, confirmation demandée ; arrêt ou **1 × 5 à 120 kg** |
| T25 | Cohérence du RPE affiché : 17 exercices (8 avant la v0.6) × 3 rôles à top set × toutes les semaines d'ACC (3 à 6), TRANS 3, INT (2 à 4) et CALIB, dans les 3 phases (4 743 combinaisons) | « Plus facile » fait **toujours monter** l'e1RM, « plus dur » le fait **toujours baisser** |
| T26 | Progression par défaut, intermédiaire, maintien : cycle off-season ACC5 → Deload → INT4 → Deload validé entièrement « comme prévu », E squat = 170 | 9 passages à une semaine de charge jusqu'à la S1 du cycle suivant : 170 × 1,002⁹ = **173,1** |
| T27 | Prédiction en sèche, intermédiaire, E squat = 170, passage à une semaine de charge | 170 × 1,001 = **170,17** ; en déficit agressif : **170** ; vers un deload : **170** |
| T28 | Tendance : squat validé « plus facile » deux fois de suite | 2e validation : α = **0,6** (0,4 si la précédente était « comme prévu » ou « plus dur ») |
| T29 | Bilan de cycle, intermédiaire, maintien : E squat 170 → 170 × 1,004⁹ (2 fois la vitesse prévue), 9 semaines de charge, FI = 0, au moins 2 « plus facile » ou « plus dur » | m = 0,5 × 2 + 0,5 × 1 = **1,5**, volume **gardé**. Sans ressenti sur le lift : m reste **1** |
| T30 | Bilan de cycle au maintien : ΔE = 0 | FI = 0 : **+1 série**, m = **0,5**. FI = 0,5 : **−1 série** |
| T31 | Bilan de cycle en sèche : ΔE = 0, FI = 0 | **+0,5 de plafond RPE**, séries inchangées |
| T32 | Semaine d'introduction demandée, cycle off-season au maintien, intermédiaire | CALIB **remplace** la S1 : toujours **11 semaines**, l'ACC reprend à sa semaine 2 |
| T33 | Semaine de compétition : ouverture bench 105 kg, 2 × 2 @ 85 % de l'ouverture | 89,25 → arrondi vers le bas : **87,5 kg** (90 kg ferait 85,7 %, INV-10) |
| T34 | Projection à 1 an au maintien, intermédiaire, E squat = 170 | **185,1** (fourchette 177,4 à 193,1) |
| T35 | Programme en cours, S1 à S8 : deadlift prioritaire, S4 en déficit (le moteur ne propose pas de diet break, §8.5), prédiction de +0,1 % par semaine de charge | Les **72 créneaux** publiés dans [programme-actuel.md](./programme-actuel.md) |
| T36 | Audit : toutes les combinaisons de plans (`node audit.js`) | Aucune violation des règles dures ; aucun avertissement sur le volume de base |
| T37 | Deadlift prioritaire, template 5 jours : séries Lourd / DL pausé en sèche ACC, maintien ACC, maintien INT, surplus ACC, surplus INT | **4 / 2 · 4 / 4 · 4 / 2 · 4 / 4 · 4 / 3**. Et +1 série par semaine sur le lift prioritaire dans les 27 cas (3 phases × ACC, TRANS, INT × 3 lifts) |
| T38 | Top set 5 @ 7 à 132,5 kg, E = 170 : « plus facile » de 1, 2, 3 ; « plus dur, à la limite » | RPE **6 / 5 / 4** → E **171,6 / 173,7 / 177,0** ; à la limite : RPE 9 → E **165,3**. « 3 ou plus » confirme l'écart de 10,2 % (α 0,4) ; sans « de combien ? », le même écart garde α = 0,15. « À la limite » sur un top set à 8 → règle 3 : **1 back-off à 122,5 kg**. En tendance (2e « plus facile » de suite), deadlift 5 @ 8 à 142,5 kg, E = 175 : « 2 » → **182,2**, « 3 ou plus » → **185,7** (182,1 avec la règle de la v0.4) |
| T39 | Même top set fait à 135 kg (série témoin), validé « comme prévu » | e1RM du jour 171,8 → E = **170,7** (170 si la charge faite était la charge prescrite) |
| T40 | Squat high-bar en ACC S1 en sèche (115 kg), « plus facile », squat mesuré 2 jours plus tôt | E squat 170 → **171,36**, ratio 0,92 → **0,9237** ; high-bar recalculé **117,5 kg**. Sans donnée du squat de moins de 14 jours : même E squat, ratio inchangé. Ratio borné à **0,96** (plage du §5.3) |
| T41 | Premier bilan, maintien, e1RM de départ sous-estimé de 8 % (E1 = 1,08 × E0), FI = 0 | m reste **1** (la v0.4 donnait **2**), volume gardé ; avec ΔE = 0 : gardé si FI = 0, **−1 série** si FI = 0,5 |
| T42 | Top sets à 9 et 8,5 pour 8 prévu, e1RM −3 % au squat et −3,1 % au bench sur 14 j, intermédiaire | F1 et F2 → score **3** en sèche (F1 double), **2** au maintien. Deux échecs et −4,5 % sur un lift : F1, F2, F5 → **4** en sèche |
| T43 | Planificateur | Les **30 cases** du tableau du §7.5 ; W = 15 en sèche : **ACC3 → Deload → TRANS3 → Deload → INT2 → RÉAL3 → Affût. → Compét** (la v0.4 ajoutait 10 semaines CALIB) ; W = 24, intermédiaire : cycle du niveau puis prépa de **16 / 13 / 12** semaines ; de 2 à 60 semaines × 3 phases × 3 niveaux : durée exacte, aucune semaine ajoutée, aucune erreur du validateur |
| T44 | Pesées quotidiennes de 82,3 kg à −0,5 %/sem. pendant 21 jours | Moyenne sur 7 jours **81,30 kg** ; vitesse −0,5 %/sem. sur 1 et sur 2 semaines. Une pesée tous les 3 jours (moins de 4 par fenêtre) : **pas de moyenne** |
| T45 | Sèches à −0,5, −0,9 et −1,2 %/sem. | Agressive : **non / oui / oui** ; F4 : **non / non / oui**. Une semaine à −1,6 % : F4. Déficit agressif à −0,5 %/sem. : gardé en cours de bloc, **levé au début du bloc suivant**. Notes neutres : sèche à +0,05 %/sem. → « poids stable » ; maintien à −0,7 % → « en baisse » ; surplus à +0,6 % pour +0,25 % visé → « trop rapide » ; à −0,1 % → « stable » |
| T46 | Pesée −83 kg 2 h avant | Cible à J-7 : 83 × 1,015 = **84,245 kg**. 82,3 kg stables : dans la cible. 86 kg à −0,2 %/sem., 8 semaines : **84,63 kg** projetés → accélérer (**−0,26 %/sem.**, faisable), passer en −93 kg, ou accepter. Rappels en sèche à **J-28** et **J-14** |
| T47 | Score IPF GL, classic, hommes | 550 kg à 82,5 kg : **76,37** ; S 170 / B 115 / D 175 = 460 kg à 82,3 kg : **63,95** |
| T48 | Sèche → maintien décidé le jour 17 | Effet le **jour 21** (lundi suivant) ; « plus facile » le jour 23 : α = **0,6** ; le jour 40 : α = 0,4 |
| T49 | Sèche → surplus en S2 du cycle off-season (ACC3, Deload, INT3, Deload) | L'ACC garde sa vague de sèche : RPE **8** en S2 (8,5 en surplus) ; l'INT prend celle du surplus : **8,5** en INT S2 (8 en sèche) |
| T50 | Calendrier, cycle off-season en sèche (ACC3 → D → INT3* → D) | Examens en S3 : **ACC2 → D → INT4*** ; en S5 : **ACC4 → D → INT2*** ; en S6 : séries au plancher, renforcement −1 série, RPE inchangés. Pas de salle en S6 : **ACC3 → D → INT1 → OFF → INT2 → INT3* → D**, reprise à RPE −1 et 2 séries, RPE −1 jusqu'à la fin de l'INT. Prépa de 16 semaines : pas de salle en S2 → la TRANS passe de 3 à 2 semaines, date inchangée ; en S10 → semaine perdue. Plans valides |
| T51 | Check-in en un geste | Notes 1 à 5 → **Rouge, Orange, Normal, Normal, Vert +** ; sans check-in : séance prévue, à l'identique. 5 questions : 4 partout → Vert + ; 3, 2, 3, 2, 3 → Normal, **Orange en déficit agressif**. F3 : notes 2, 2, 3 → non ; 2, 2, 2, 3 (moyenne 2,25) → **oui** |
| T52 | Vert +, squat en ACC S1 en sèche | **5 @ 8 à 137,5 kg**, back-offs inchangées (2 × 5 @ 6,5 à 127,5 kg). Rien en déficit agressif ; rien en S3 (déjà au plafond du bloc) |
| T53 | Série témoin, même créneau | Témoin à **122,5 kg** (90 % de 135). « Plus facile » avec une note de 2 : Normal et **137,5 kg**, back-offs à **130 kg** ; le bench reste en Orange. « Plus dur » avec une note de 5 : effets Orange (132,5 puis 1 × 125 kg) ; le bench garde Vert +. « Plus facile » en S3 : pas de bonus (140 kg) |
| T54 | Rouge le lundi (template 5 jours, ACC S1 en sèche) | Squat high-bar prévu 7 @ 7 → **7 @ 6,5 à 112,5 kg** et 2 séries ; renforcement 2 → **1** série ; échange proposé avec le **jeudi**. Mercredi → jeudi ; jeudi et samedi : pas d'échange |
| T55 | Back-offs prévues 2 × 5 @ 6,5 à 127,5 kg | « Plus dur » : on continue ; « à la limite » : **arrêt, ou 120 kg** ; RPE 9,5 saisi : arrêt ; raté : arrêt ; douleur 4/10 : **arrêt de l'exercice** |
| T56 | Épaule à 5/10 au bench du samedi, en sèche | S2 : bench → **bench prise serrée** (lundi 80 puis 75 kg, samedi 85 puis 80 kg), 2ct du mardi à 82,5 puis 77,5 kg, −1 série. Sous 3/10 aux jours 8 et 10 → fin ; plafond **7,5 / 8 / 8,5** puis rien. F6 après 2 séances à 4/10 ; consultation à 7/10 ou après 14 jours. Genou → squat tempo ; bas du dos → deadlift gardé sans blocs, sur blocs s'ils sont déclarés |
| T57 | Technique dégradée, squat 5 @ 7,5 à 135 kg | « Plus facile » : E reste **170** ; « plus dur » : **167,5**. 2 fois en 14 jours → plafond −0,5 : **5 @ 7 à 132,5 kg**, pas de Vert + sur le squat, gardé jusqu'au début du bloc suivant |
| T58 | 2 top sets ratés en 14 jours sur le squat Lourd (3 reps sur 5) | Indicateur technique ; E = **154,4** par le lissage (tendance) ; 150,6 avec l'option −2,5 %, **désactivée** par défaut (§11.8) |
| T59 | Cycle en sèche (ACC3 → D → INT3* → D), fin de l'ACC S1 : top sets de squat et de bench à 8,5 pour 7,5 (F2, score 1) | RPE −0,5 en S2 et S3 : squat du samedi **5 @ 7,5 à 135 kg** (back-offs 2 × 5 @ 6,5 à 127,5 kg), puis **5 @ 8 à 137,5 kg**. Technique et INT inchangés, plan valide |
| T60 | Même cycle, au maintien : F1 (squat −3,1 %, bench −3 % sur 14 j) et F2, score 2 | S2 : **−1 série** Volume/Modéré (lundi 2 + 2 au lieu de 3 + 3 ; les créneaux déjà à 2 restent à 2), squat high-bar à RPE **7** (7,5 − 0,5) ; S3 retrouve ses séries. Score 2 une 2e semaine : le deload planifié est **avancé**, ACC2 → D → INT4* → D, plan valide |
| T61 | Même cycle en sèche : top sets de squat et de bench ratés, deadlift à 9 pour 7,5, squat −5 % sur 14 j (score 4) | ACC S1 : pas de deload réactif après une seule semaine de charge, RPE −0,5 et −1 série. INT S2 : deload **inséré** avant le single de contrôle, 9 semaines, squat 2 × 2 à **132,5 kg** (90 % des 147,5 kg prévus en S2). Prépa de 16 semaines : TRANS S2 → deload avancé, INT4 ; INT S2 → le deload **remplace** l'INT S3 ; INT S3 → pic inchangé. Toujours 16 semaines, plans valides |
| T62 | En sèche, ACC S2 : 2 top sets de squat ratés, squat −4,5 % sur 14 j (F1, F2 et F5 au squat, score 4) | **Deload partiel du squat** en S3 : tous ses créneaux en deload, samedi 2 × 3 à **122,5 kg** ; bench et deadlift inchangés ; plan valide. F2 au bench seul (score 1) : RPE −0,5 sur le bench seulement ; avec F3 en plus, sur les 3 lifts |
| T63 | Deux semaines de suite à score 1 ; douleur à l'épaule (F6) | RPE **−0,5** en S2, **−1** en S3 ; F6 : substitution signalée et RPE −0,5 sur le bench. Aucune sortie ne parle de phase ni de diet break |
| T64 | Séance manquée, ACC S1 en sèche | 5 jours, mercredi : deadlift Lourd **le jeudi** (pas le samedi : squat Lourd, INV-07) ; 3 jours, lundi : squat Lourd le vendredi, à la place du squat high-bar ; 4 jours, jeudi, et 5 jours, samedi : **perdu**. Plan valide |
| T65 | Manque de temps, ACC S1 en sèche, deadlift prioritaire : séances de 54,5 / 34 / 41,3 / 28,5 / 54 min (v0.7 : durée du déroulé réel ; 43,5 / 27 / 37 / 25 / 49 avec le forfait de la v0.6) | Samedi en 45 min : 1 série de DL pausé, 1 back-off de bench et 1 de squat en moins (**44,1 min**) ; en 30 min : top sets du squat et du bench seuls (**27 min**) ; en 20 min : ne tient pas. Lundi en 40 min : leg curl, rowing, puis une back-off de bench. Mardi en 20 min : oiseau, élévations latérales, curl marteau, puis triceps (**16,3 min**) |
| T66 | Semaine perdue, absence | ACC S2 perdue → semaine insérée, puis reprise ; ACC S3 → deload avancé ; INT S3 → single de contrôle gardé, après la reprise ; squat 170 × 0,97 = **164,9**. 2 semaines d'absence en INT S2 → INT relancée à sa S1, bilan traité comme un premier, e1RM × 0,95. Prépa de 16 semaines : 3 semaines d'absence en TRANS S2 → re-planifiée, toujours 16 semaines ; 2 semaines en RÉAL S2 → **peak express** |
| T67 | Compétition annoncée en ACC S3 d'un cycle en sèche, dans 3, 6 ou 12 semaines | **RÉAL1 → Affût. → Compét** (peak express) ; **INT2 → RÉAL2 → Affût. → Compét** ; **Deload → TRANS3 → Deload → INT3 → RÉAL2 → Affût. → Compét** (deload d'abord : INV-08). Plans valides |
| T68 | Échauffements, ACC S1 en sèche (§9.6) | Squat 135 kg : barre × 8, 55 × 5, 75 × 3, 95 × 2, 107,5 × 1, **122,5 × 1** (témoin). Deadlift 140 kg : **60** × 5, 77,5 × 3, 97,5 × 2, 112,5 × 1, 125 × 1. DL pausé 115 kg, en séries droites : **60 × 5, 70 × 3, 92,5 × 2** (rampe courte, v0.7). Single de contrôle 157,5 kg : … 142,5 × 1 (témoin), **150 × 1** (95 %) ; squat déjà échauffé : dès **87,5 × 3**. Bench 50 kg : barre, 27,5, 35, 40, 45. Mock : …, 137,5 (témoin), 145. Plans valides (INV-03) |
| T69 | Incrément de 1 kg au bench, 2,5 kg ailleurs (§9.5) | Bench du samedi **92 puis 87 kg** ; 2ct du jeudi **86 kg** ; ouverture **102,5 kg** (essais au multiple de 2,5 kg, §13.3) ; squat inchangé (135, 127,5) ; échauffement du bench 20, 37, 51, 64, 74, 83 kg ; plans valides. Un incrément par lift demandé sans lift : erreur |
| T70 | Back-offs 2 × 5 @ 6,5 à 127,5 kg, squat du samedi (§9.3) | « Plus dur » à chaque séance : buffer **3, 4, 5, 6, 6 %** ; « à la limite » : **4 %** ; ✓ : 2 % ; back-off à −10 % fixe (règle 3) : 2 % ; « plus facile » deux fois depuis 1 % : **0** ; back-offs **127,5 / 125 / 122,5 kg** à 2, 4 et 6 % ; bench inchangé (92,5 puis 87,5) |
| T71 | Squat pausé 2 × 4 @ 6 à 115 kg, « plus facile », squat mesuré 4 jours plus tôt (§11.4) | Écart 0,6 kg : ratio 0,87 → **0,8736**, E squat **170** ; sans squat récent : rien ; 2e « plus facile » : α 0,6, ratio **0,8778**, créneau à **117,5 kg** à la même semaine du bloc ; partage (option) : E squat 170,35, ratio 0,8709 ; « comme prévu » : rien |
| T72 | Courbe reps-% (§11.5) | %(5 ; 8) = 81,1 / **78,1** / **84,2 %** à s = 1 / 1,2 / 0,8 ; %(1 ; 10) = 100 % à s = 1,3. 36 séries saisies (7 @ 7, 5 @ 7,5, 3 @ 8 par semaine) : s = **0,8 / 1 / 1,2** retrouvé (β = −0,25 / 0 / 0,167) ; 20 séries : rien ; écarts arrondis au RPE entier : 1,25. Bench du samedi : **87,5 puis 82,5 kg** à s = 1,2, **95 puis 90 kg** à 0,8. Option désactivée |
| T73 | Double progression (§9.7) | Rowing haltères 24 kg, ACC (10–12), ✓ : 10, 11, 12 reps, puis **26 kg** et 10 ; 12 et 9 reps → **22 kg** et 10 ; triceps poulie cran 8, 15 reps ✓ → **cran 9** et 12 reps ; en INT : 12 visées ; deload : rien ne change |
| T74 | Tractions sans lest (§9.7) | 10 ✓ → plage **6–11**, puis 6–12, puis **tempo** en 6–10 ; en INT : 6–10 (5–8 avec lest) ; deload : 5 reps ; 4 et 3 reps → **4** visées ; tempo à 5 et 4 reps → retour aux tractions, 10 visées |
| T75 | VBT (§11.6) | 8 couples : pas calibré ; 12 couples sur 22 jours, RPE 7 à 8,5 : **calibré** (−0,05 m/s par RPE). Top set à 0,50 m/s pour 0,55 : **−9 %, plus lent** ; 0,53 : non ; sans calibration : non. 2 top sets de bench plus lents, « comme prévu » : **F2 au bench**. Back-off 16 % plus lente : **arrêt** ; sans calibration : on continue |
| T76 | Rotation (§5.6) | Avancé, 5 créneaux en place depuis 2 cycles (2 points chacun), progression de 0,6 à 3 % pour 1 % attendu : **2 rotations**, les deux créneaux qui ont le moins progressé (bench Modéré → prise serrée, bench Technique → 3ct) ; intermédiaire : 1. Stagnation (0 %) : 1 + 2 = **3** → squat pausé 3 s. Cycle 2 de T18 : le déficit (2 points) **reste**, faute de variante libre ; le quota passe au squat Volume (→ tempo, sans SSB). Cycle 3 : **retour du pausé**. Prépa : rien. Avec SSB : squat Volume → **SSB**. Point faible « trajectoire » : bench Modéré à 2 points → **Larsen**. Template 4 jours : 4 créneaux notés, le bench Technique garde son état |
| T77 | Point de blocage (§10.7) | Deadlift « au sol », « au sol », « aux genoux » en 3 semaines → **décollage du sol** ; 2 réponses : rien ; « au sol », « aux genoux », « le dos » : rien ; point déclaré : il l'emporte ; réponses de plus de 12 semaines : ignorées. Au bilan : DL pausé 1 + 1 = 2 → **déficit** |
| T78 | Lift prioritaire (§6.4) | S 170 / B 115 / D 175 à 82,3 kg : **deadlift** (ratio et percentile : 6e, 24 points sous les autres) ; D 180 : **deadlift** par le percentile seul (8e) ; squat sous l'attendu 2 bilans de suite, contre B/S = 0,55 : **squat** (la progression passe avant le ratio) ; 1 seul bilan : bench ; B/S = 0,55 chez une femme : rien ; choix de l'athlète, « aucun » compris : respecté |
| T79 | Percentiles (§6.4) | Médiane de la catégorie → **50** ; à mi-chemin entre P25 et P50 → **37,5** ; bornes **5** et **99** ; 82,3 kg → −83 ; 83,5 kg → −93 ; 125 kg → 120+ ; femme 60 kg → −63 ; catégorie absente → rien |
| T80 | Pools et matériel (§4.1, §5.6) | Barre et disques : squat Volume high-bar → tempo ; DL Technique pausé → déficit ; squat Technique sans pin squat. Avec SSB, blocs et pins : pools complets. Mêmes créneaux dans les 3 templates (bench Technique à 5 jours seulement). Douleur au dos sur le déficit, sans blocs : pas de substitut |
| T81 | Variante nouvelle (§5.6) | Bench prise serrée nouveau le mardi : top set 6 @ **6,5 / 7 / 7,5** en ACC (au lieu de 7 / 7,5 / 8), **80 / 82,5 / 82,5 kg** (au lieu de 82,5 / 82,5 / 85) ; INT inchangé (7, 87,5 kg) ; seul le premier bloc est marqué ; plans valides dans les 3 templates |
| T82 | Mock meet en sèche, e1RM squat 170 (§13.2) | Ouverture **152,5** ; à RPE 6, 2e plafonné à **162,5** (170 calculé) ; ouverture à RPE 9 : pas de 2e ; 2e à RPE 8 → 3e **167,5** ; 2e à RPE 8,5 : pas de 3e ; raté : arrêt. 167,5 @ 9 → e1RM **173,2**, tentatives 155 / 167,5 / 172,5 |
| T83 | Contrôle de l'ouverture à 152,5 kg (§13.3) | RPE 7 et 7,5 : gardée ; RPE 8 : **150** ; RPE 9 : **142,5** (−5 %) ; deadlift à 157,5 raté : **147,5** |
| T84 | Échauffement du jour J (§13.4) | Squat, ouverture 152,5, groupe à 10 h, 12 athlètes avant → essai à **10 h 12** ; barre à 9 h 40, puis 60, 85, 107,5, 122,5, 137,5 et **145 kg à 10 h 04** ; bench, essai à 13 h 05 : dernier palier 97,5 kg à 12 h 57 |
| T85 | Incrément des essais (§13.3) | Bench à 1 kg : **105 / 112,5 / 115** ; deadlift à 5 kg : **160 / 170 / 175**, mock 165 ; prépa de 16 semaines valide avec ces incréments |
| T86 | Compétition d'entraînement, 2e semaine d'INT en sèche (§13.5) | Ouvertures **162,5 / 110 / 167,5** (2es essais planifiés) ; volume **73 → 52** ; semaine suivante inchangée ; ouverture à RPE 8 → 2e **167,5**, à RPE 9 → arrêt ; refusée dans le pic ; à 8 semaines ou plus de la principale : choix de l'athlète |
| T87 | Test de max au maintien (§13.5) | Après l'INT, à la place de son deload : **R3 → affûtage → test** (ou affûtage → test), bilan de cycle gardé, plans valides ; 2e à 165 @ 9 → 3e **172,5** (RPE 10) ; refusé en sèche agressive et pendant une prépa ; déconseillé en sèche |
| T88 | Test de max puis prépa de 16 semaines (§2, §13.1) | 29 semaines, valides ; sans l'affûtage du test : **INV-10 en semaine 12**, celle du test, et la prépa reste valide |
| T89 | Réponse à l'affûtage, option (§13.3) | 170 @ 9,5, 115 @ 10 et 177,5 @ 9,5 pour un e1RM de 170 / 115 / 175 : gain observé **2,0 %**, bonus 1 % → **1,15 %** ; bornes 0 et 3 % ; compétition en sèche : rien appris ; bonus de 2 % → PM squat 173,4, ouverture 157,5 |
| T90 | Résultat de compétition (§13.3) | 3e squat à 175 kg @ 10 au maintien → 175 / 1,01 = 173,3 → e1RM 170 → **172,0** ; en sèche → 173,0 ; bonus de 2 % → 170,9 ; bench raté : inchangé |
| T91 | Bruit d'une observation, top set 5 @ 8 (§11.9) | « Comme prévu » **2,53 %** ; « plus facile » 1 → 2,29, 2 → 2,30, « 3 ou plus » → 3,60 ; « plus dur » 1 → 2,26, « à la limite » → 3,17 ; raté à 4 reps → 2,21 ; ρ = 2 → 3,67, ρ = 0,5 → 2,14 ; pente de la table : 3,08 %/RPE à 5 @ 8, 4,07 à 1 @ 9 |
| T92 | Départ et prédiction, squat 170 (§11.9) | **170 ± 5,1 kg** (3 %), vitesse 0,2 % ± 0,1 par semaine de charge ; semaine de charge → **170,34 ± 5,11** (plafond de 3 %) ; semaine sans charge → 170 ; 52 semaines sans retour → toujours ± 3 % ; calibration : ± 8 % (13,6 kg), qui ne peut que baisser ; sèche agressive → 170 |
| T93 | Top set de squat 137,5 × 5 @ 8, e1RM 170 ± 5,1 (§11.9) | « Comme prévu » → **170 ± 3,28** ; « plus facile » (174,9 observé) → **173,11**, gain 0,63 (α = 0,4 en v0.5) ; « 2 de plus » → 176,58 ; 7e « comme prévu » de suite → ignoré ; technique dégradée vers le haut → ignorée ; raté à 3 reps (−12 %) après un « comme prévu » → gain 0,15, **166,87** ; après un raté → gain 0,63, 156,83 ; squat pausé 115 × 5 « plus facile » (ratio 0,87) → 169,29, gain 0,39 |
| T94 | Fiabilité du RPE, 30 derniers top sets jugés (§11.9) | 70 % de « comme prévu » → **ρ = 1,05** (écart de saisie 0,52 RPE) ; 50 % → 1,99 ; 20 % → 2 (plafond) ; 97 ou 100 % → trop régulier, ρ = 1 ; 15 top sets → pas assez ; les ratés ne comptent pas |
| T95 | Mode auto (§11.9) | 1er top set « plus facile » → règle v0.5, **171,97**, filtre recalé ; 3 semaines de 7 top sets (57 % de « comme prévu ») → le filtre prend la main au 21e ; semaine 4 : **170,32 ± 1,3**, « plus facile » → 170,75 (gain 0,09) ; 25 « comme prévu » → trop régulier, v0.5 (171,97) ; mode forcé → filtre |
| T96 | Semaine suivante (§11.9) | Mode v0.5, m = 1,5 au squat → 170 × 1,003 = **170,51**, bench 115,23, filtre recalé ; mode filtre → sa vitesse (0,2 %) ; passage en sèche → vitesse 0,099 % (0,199 − 0,1) ; semaine sans charge → inchangé ; absence (169,98 × 0,95 = 161,48) → reprise par le filtre, **161,80 ± 4,85** (3 %) la semaine suivante |
| T97 | Projection à 10 semaines de charge (§11.9) | 170 × 1,002¹⁰ = **173,4 kg**, de **165,9 à 181,0** (80 %) |
| T98 | Versionnage (§15.1) | `CONFIG_VERSION` = **0.7.0** ; chaque série du journal porte sa version ; journal mêlé (10 séries en 0.5.0, 134 en 0.7.0) → erreurs de RPE groupées par version |
| T99 | Journal d'exemple et `calibrate.js` (§15.1) | Journal à jour (`simulate.js --journal`) ; rejeu exact de l'e1RM de la simulation ; **72 top sets**, biais de RPE **+0,11**, moyenne absolue **0,40** ; ρ = **0,76** ; filtre aux commandes ; squat **170,3 ± 1,9 kg** ; poids moyen **76,2 kg** |
| T100 | Repos prescrits (§9.8). Samedi d'ACC S3 en sèche : squat 1 × 5 @ 8,5 + 2 × 5 @ 7,5, bench idem, DL pausé 2 × 4 @ 6,5 | Top set : **5 min** au squat, **4 min** au bench ; back-offs **3 min 30** et **3 min** ; Technique **2 min 30** ; dernière série d'un exercice **2 min**. Top set noté « plus dur » (RPE 9,5 réel) : 5 min ; « plus facile » (RPE 7) : 3 min 30. Deload et % de l'ouverture **2 min** ; ouverture 4 min (3 min 30 au bench), sa back-off sans RPE 3 min ; essai d'un mock **10 min** (8 à 12 selon le réglage). Renforcement : tractions et rowing 2 min, triceps 1 min 30, élévations 1 min, 1 min pour changer d'exercice. Échauffement du squat : 1 min × 3, 1 min 30 × 2, puis **2 min 30** après la série témoin ; 2 min avant des séries droites ; **3 min** après le palier à 95 % d'un single lourd. Réglages courts et longs : × 0,8 et × 1,2, arrondis à 15 s, dans les bornes de la famille (top set @ 9 : 4 min · 5 min · 6 min) |
| T101 | Déroulé et durée (§14), même samedi | **23 séries** dans l'ordre, dont 15 d'échauffement ; 812 s d'exécution et 2 580 s de repos : **56,5 min** ; rien après la dernière série ; rythme 1,2 : 67,8 min ; repos courts : 47,5 min. Semaine d'ACC S3 : 53 / 35 / 39 / 28 / 57 min ; deload : 28 / 19 / 24 / 18 / 32 ; mock meet : **108 min** ; semaine de compétition : 23 / repos / 28 / 10 min |
| T102 | Rythme appris (§14) | 66 min pour 55 estimées : 1 → **1,06** ; 8 fois de suite : **1,19** ; une séance de 20 min ou de 3 h ne compte pas ; bornes **0,7** et **1,6** |
| T103 | Rampe d'échauffement courte (§9.6), ACC S1 en sèche | Bench 2ct Technique 85 kg : **barre × 8, 35 × 5, 50 × 3, 67,5 × 2** ; squat pausé 115 kg : barre, 45, 70, 92,5 ; le même déjà échauffé : 70 × 3, 92,5 × 2 ; squat en deload 125 kg : barre, 50, 75, 100 ; 2 × 2 à 80 % de l'ouverture (120 kg) : barre, 47,5, 72,5, 95. Deadlift 2 × 3 à 150 kg en prépa (86 % de l'e1RM) : 60, 90, 120, puis **135 × 1**. Top set du mardi inchangé, avec sa série témoin |
| T104 | Semaine de transition (§13.6), cycle en sèche demandé après une compétition | **Transition → ACC3 → Deload → INT3\* → Deload**, 9 semaines (8 sans `afterMeet`) ; samedi de la transition : squat **2 × 3 à 125 kg**, bench 2 × 3 à 85 kg, DL pausé 2 × 2 à 102,5 kg, comme le deload d'ACC ; renforcement à 1 série ; prépa de 16 semaines suivie de ce cycle : plan valide |
| T105 | Renforcement, une coche par série (§9.7) : rowing 3 × 10 à 24 kg | 3 séries cochées : comme ✓, **11 reps** visées ; 2 cochées : rien ne change ; aucune : rien ; reps saisies (12, 12, 12) : elles l'emportent, **26 kg** |

---

## 17. Fondements

Le moteur combine des pratiques de coaching établies et des résultats de recherche. Il ne prétend pas qu'une seule « bonne » valeur existe : d'où la configuration et l'apprentissage par athlète.

### 17.1 Programmes et coachs de référence

| Source | Ce que le moteur en reprend | Où |
|---|---|---|
| **RTS**, Reactive Training Systems (Mike Tuchscherer) | Échelle RPE, top set puis back-offs avec baisse de charge, arrêt sur la fatigue, e1RM du jour, singles @ 8, variantes ciblées sur les points faibles | §5.5, §9, §10, §11 |
| **Juggernaut** (Chad Wesley Smith) | Vagues accumulation → intensification → réalisation, suivies d'un deload ; autorégulation avant séance dans Juggernaut AI | §7.3, §7.7, §10.1 |
| **Sheiko** (Boris Sheiko) | Haute fréquence, beaucoup de volume technique sous-maximal, très peu de maxes à l'entraînement | §6, §7.6 |
| **Renaissance Periodization** (Israetel, Hoffmann, Smith) | Spécificité, surcharge, gestion de la fatigue, variation dirigée, potentiation des phases ; volume adaptatif | §5.6, §7, §12 |
| **Barbell Medicine** (Feigenbaum, Baraki) | Top set au RPE puis back-offs ; suivi de la force par l'e1RM | §7.6, §9 |
| **Stronger By Science** (Greg Nuckols) | Charges ajustées d'une semaine à l'autre selon la performance réalisée | §11 |
| **3DMJ** et *The Muscle and Strength Pyramid* (Eric Helms et al.) | RPE fondé sur les répétitions en réserve, double progression, sèche à 0,5–1 %/sem., diet breaks | §8, §9.7 |

### 17.2 Recherche

- **RPE basé sur les répétitions en réserve** : Zourdos et al., 2016 (*JSCR*) ; Helms et al., 2016 (*Strength & Conditioning Journal*). Table de type RTS : M. Tuchscherer, *The Reactive Training Manual*.
- **Périodisation par blocs** (accumulation → transmutation → réalisation) : Issurin, 2010 (*Sports Medicine*).
- **Affûtage et pic en powerlifting** : Pritchard et al., 2016 (*JSCR*) ; Travis et al., 2020 (*Sports*). Quatre semaines d'affûtage après 16 semaines d'entraînement : encore +2 % de force maximale (Izquierdo et al., 2007, *JSCR*). Méta-analyse de l'affûtage, surtout en endurance : meilleur effet avec 2 semaines, volume −41 à −60 %, intensité et fréquence maintenues (Bosquet et al., 2007, *MSSE*).
- **Vitesse de progression en powerlifting** : progression du total sur 15 ans de compétitions australiennes, très dispersée et plus lente chez les plus forts (Latella et al., 2020, *JSCR*) ; gains maximaux par lift, deux fois plus faibles en kg au bench (Latella, van den Hoek et al., 2022) ; +7,5 à 12,5 % la première année de compétition, ≈ 20 % au bout de 10 ans (van den Hoek et al., 2024, *Sports Medicine*). D'où les valeurs de `g` (§11.3).
- **Déficit énergétique** : le déficit freine surtout les gains de masse maigre (ES = −0,57), beaucoup moins ceux de force (ES = −0,31, non significatif) (Murphy & Koehler, 2022, *Scand J Med Sci Sports*). Maintenir les adaptations demande beaucoup moins de volume que les développer, à condition de garder l'intensité (Bickel et al., 2011, *MSSE*).
- **Vitesse de perte de poids** de 0,5 à 1 % du poids de corps par semaine pour préserver la masse maigre : Helms et al., 2014 (*JISSN*).
- **Proximité de l'échec** : les gains de force restent comparables sur une large plage de répétitions en réserve, alors que l'hypertrophie augmente près de l'échec (Robinson et al., 2024, *Sports Medicine*).
- **Dose minimale pour la force** : chez des hommes entraînés, une série de 6–12 reps à 70–85 % du 1RM, 2 à 3 fois par semaine, suffit à faire progresser le 1RM, sans être optimale (Androulakis-Korakakis et al., 2020, *Sports Medicine*).
- **Deload** : pratiques des athlètes de force et de physique (Rogerson et al., 2024, *Sports Medicine – Open*). Une semaine d'arrêt complet freine la force du bas du corps, sans bénéfice pour l'hypertrophie (Coleman et al., 2024, *PeerJ*).
- **Diet breaks** : même perte de gras et même conservation de la masse maigre qu'un déficit continu, avec moins de faim (essai ICECAP, Peos et al., 2021, *Medicine & Science in Sports & Exercise*).
- **Variations du poids de corps** : chez 140 jeunes soldats pesés chaque jour, un tiers des variations d'un jour à l'autre atteignent 0,5 kg, et 6 % atteignent 1 kg (Edholm, Adam et Best, 1974, *Annals of Human Biology*). Le poids monte à partir du samedi et redescend à partir du mardi (Orsama et al., 2014, *Obesity Facts*). D'où la moyenne sur 7 jours et le classement de la sèche sur 2 semaines (§8.2, §8.3).
- **Score IPF GL** : formule et coefficients publiés par l'IPF, en vigueur depuis le 1er mai 2020 (§8.4).
- **Autorégulation contre charges fixes** : chez des athlètes, l'autorégulation (RPE, vitesse, APRE) développe un peu plus la force maximale que des charges fixes (Zhang et al., 2021, *Frontiers in Physiology*). Autoréguler la charge fait au moins aussi bien que des pourcentages standardisés (Hickmott et al., 2022, *Sports Medicine – Open*). À séries et reps égales, le RPE a donné des gains de force au squat et au bench au moins égaux à ceux des pourcentages, avec un léger avantage non significatif (Helms et al., 2018, *Frontiers in Physiology*).
- **Périodisation** : à volume égal, un programme périodisé fait plus progresser le 1RM qu'un programme non périodisé, et l'ondulation fait mieux que la périodisation linéaire chez les pratiquants entraînés (Moesgaard et al., 2022, *Sports Medicine*). Le moteur combine les deux : des blocs, et une ondulation dans la semaine grâce aux rôles.
- **Check-in en une note** : une seule note de récupération, donnée avant l'effort, a suivi le sens de la performance de la séance (échelle PRS, Laurent et al., 2011, *JSCR*). D'où le check-in en un geste (§10.1), complété par la série témoin, qui mesure au lieu de demander.
- **Précision du RIR** : en moyenne, on sous-estime d'environ une répétition le nombre de reps qu'il reste, et l'estimation est plus précise près de l'échec et sur les séries lourdes (Halperin et al., 2022, *Sports Medicine*). D'où le ressenti demandé seulement sur les top sets (§10.5).
- **Bruit du RPE** : des powerlifteurs choisissent la charge d'un RPE visé à 0,33 RPE près en moyenne, de 0,22 à 0,44 selon le lift et le type de série (Helms et al., 2017, *JSCR*). Pendant une série à 70 % menée à l'échec, l'erreur sur les reps en réserve est d'environ 2 reps à RPE 9, et plus grande loin de l'échec et sur les séries longues (Zourdos et al., 2021, *JSCR*). Le filtre suppose 0,5 RPE (§11.9) : un peu plus que pour les séries lourdes de Helms et al., bien moins que pour les séries longues de Zourdos et al., qui ne ressemblent pas à des top sets.
- **Filtre de Kalman** : Kalman, 1960 (*Journal of Basic Engineering*). Ici à deux états par lift, l'e1RM et la vitesse de progression (§11.9).
- **Volume et fréquence** : volume et fréquence ont des relations dose-réponse distinctes avec la force et l'hypertrophie, et la relation volume-force n'est pas celle du volume-hypertrophie (Pelland et al., 2024, prépublication SportRxiv). Durée et intensité sont les facteurs qui pèsent le plus sur les gains (Swinton, Schoenfeld et Murphy, 2024, *Sports Medicine*).
- **VBT** : prédiction du 1RM par la vitesse (Greig et al., 2023, *Sports Medicine*) ; validité des apps smartphone (Trowell et al., 2024, *PeerJ* ; validation sur des powerlifteurs, *PLOS ONE*, 2024).
- **Repos entre les séries** : entre 50 et 90 % du 1RM, 3 à 5 min de repos permettent plus de reps sur plusieurs séries et de plus grands gains de force absolue (revue de de Salles et al., 2009, *Sports Medicine*). Chez des pratiquants entraînés, il faut plus de 2 min pour maximiser les gains de force (revue systématique de Grgic et al., 2018, *Sports Medicine*). Chez 21 hommes entraînés, 8 semaines à 3 min de repos ont donné plus de force et d'épaisseur musculaire qu'à 1 min (Schoenfeld et al., 2016, *JSCR*). Pour l'hypertrophie, un petit avantage au-delà de 60 s, et plus de différence nette au-delà de 90 s (méta-analyse bayésienne de Singer et al., 2024, *Frontiers in Sports and Active Living*). D'où les repos prescrits (§9.8) : longs sur les séries lourdes, courts sur le renforcement.
- **Deload, définition** : une période de stress d'entraînement réduit, pour dissiper la fatigue, récupérer et préparer la suite (consensus Delphi de coachs experts, Bell et al., 2023, *Sports Medicine – Open*). D'où le format de la semaine de transition après une compétition (§13.6), qui reste une pratique de coachs plus qu'un résultat de recherche.

---

## 18. Décisions validées et questions restantes

### 18.1 Réponses de l'athlète (v0.2)

| # | Question de la v0.1 | Réponse | Effet dans le moteur |
|---|---|---|---|
| 1 | Squat de compétition | Low-bar | Le créneau du lundi est un squat high-bar (ratio 0,92) |
| 2 | Deadlift | Conventionnel | Variantes : pausé sous les genoux, puis en déficit (§5.6). D/S = 1,03 : deadlift prioritaire (§6.4) |
| 3 | Poids, catégorie, fédération | 82,3 kg, vise les −83 kg, veut continuer à sécher pour l'instant | Sèche à −0,5 %/sem. sans date de fin, projection sur les −83 kg, bilan à chaque cycle (§8.4, §8.5) |
| 4 | Date de compétition | Aucune pour l'instant | Cycles off-season (§7.6) |
| 5 | Ajouts | Tractions le jeudi : oui. Gainage et extension lombaire : pas pour l'instant | A1 validé, A2 et A3 désactivés (§6.3) |
| 6 | Rotation des variantes | Oui, quand c'est pertinent | Activée (§5.6) |
| 7 | Exercice « Triceps » | À la poulie, nom générique gardé | Incrément de la poulie : +1 cran |
| 8 | Plus petits disques | 1,25 kg | Incrément de 2,5 kg à la barre, lest des tractions par 1,25 kg |
| 9 | Affichage | Charge en kg et RPE prévu | Les deux sont affichés |

La semaine TEST est supprimée (§7.6). Elle est remplacée par le single de contrôle, le deload de fin de cycle avec bilan, et le test de max sur demande.

### 18.2 Décisions de la v0.3

| # | Demande | Décision | Où |
|---|---|---|---|
| 1 | App entièrement automatisée : l'athlète ne fait que valider ses séries | Boucle automatique ; validation en un geste avec RPE implicite ; ressenti seulement sur les top sets ; check-in facultatif | §3, §10.1, §10.5 |
| 2 | Blocs et templates prêts à l'emploi, adaptés à l'e1RM | Templates 3, 4 et 5 jours sur les mêmes créneaux ; charges calculées à la génération de chaque semaine | §6.5, [catalogue](./blocs-et-templates.md) |
| 3 | Une meilleure technique que des templates + e1RM ? | La garder, avec trois ajouts : e1RM recalculé à chaque top set, RPE cible avec back-offs recalculées, progression par défaut corrigée par les validations. VBT en option | §11.3, §11.6 |
| 4 | Calibration | Pas de semaine perdue : les 2 premières semaines calibrent. La semaine d'introduction devient optionnelle et son RPE affiché correspond à la charge | §7.2, §10.5 |
| 5 | Deadlift à 180 | D/S = 1,06 : plus de lift prioritaire. Le programme en cours (D 175) n'est pas recalculé tant que l'athlète ne le demande pas | §6.4 |

### 18.3 Décisions de la v0.4

| # | Demande ou constat | Décision | Où |
|---|---|---|---|
| 1 | « Faut que je puisse progresser plus vite » | Une seule vitesse `g`, positive aussi en sèche, apprise pour chaque lift au bilan de cycle (facteur 0 à 2), tendance sur 2 validations, projections | §11.3, §11.7, [progression](./progression.md) |
| 2 | « Comment certains prennent 10 kg par bloc ? » | Le total plutôt qu'un lift, le pic, les débuts de carrière, la prise de poids, des critères plus souples, un jour exceptionnel, le dopage | [progression](./progression.md#4-doù-viennent-les--10-kg-par-bloc--) |
| 3 | Vérifier la cohérence du programme, de la progression et des cycles | Validateur d'invariants, audit de toutes les combinaisons de plans, simulations. 8 problèmes trouvés et corrigés : arrondi des charges plafonnées, semaine d'introduction qui allongeait le plan, trois définitions de la progression, aucune progression en sèche, volume jugé bloc par bloc, deadlift hors du volume adaptatif, plage du deload, apprentissage sans ressenti | §2, §16, [progression](./progression.md#8-audit-de-cohérence-du-moteur) |
| 4 | Simulations : valider « comme prévu » par réflexe fausse le suivi | Aucun bouton présélectionné sur les top sets, rappel après 6 « comme prévu » de suite | §10.5 |
| 5 | Programme en cours | Recalculé avec le moteur v0.4 : la prédiction de +0,1 % par semaine en sèche change 8 charges sur 72 de 2,5 kg d'ici S8. Toujours à D 175 avec le deadlift prioritaire | [programme](./programme-actuel.md), T35 |

### 18.4 Décisions de la v0.5

| # | Demande ou constat | Décision | Où |
|---|---|---|---|
| 1 | « Garde 175 pour le dead » | Base S 170 / B 115 / D 175 pour tous les documents. D/S = 1,03 : deadlift prioritaire | §4.2, §6.4, [catalogue](./blocs-et-templates.md), [progression](./progression.md) |
| 2 | « Renvoie-moi tous les cycles selon sèche ou surplus » | Cycles off-season des 3 phases semaine par semaine, avec renforcement, décisions du bilan et deload repoussé ; prépas de 16 semaines ; planificateur de 4 à 24 semaines ; une année type | [cycles](./cycles.md) |
| 3 | « Refais un audit complet, dis-moi ce qui ne va pas » | 8 problèmes de la v0.4 corrigés : lift prioritaire sans effet au plafond de 4 séries, ratios des variantes fixes, premier bilan qui apprenait l'erreur de départ, « plus facile » limité à 1 RPE, série témoin ignorée, planificateur (INV-08 en prépa courte, durées sans solution, ligne W = 24), signaux de fatigue et deload repoussé absents du moteur, incohérences de la spécification (T20, §11.4, seuils de F1, §6.4) | [audit v0.5](./audit-v05.md), §16 |
| 4 | « Progresser plus vite quand c'est trop simple » | « De combien ? », écart confirmé lissé avec l'α normal, série témoin comptée, premier bilan sans apprentissage, deload repoussé quand tout va bien. Recalage en 3 semaines au lieu de 5 ou 6 avec un e1RM de départ sous-estimé de 8 ou 12 % | §7.7, §10.5, §11.3, [audit v0.5 §7](./audit-v05.md#7-progresser-plus-vite-quand-cest-trop-simple) |
| 5 | Règle des 4 séries : le bilan ne peut plus ajouter de série en ACC au surplus | Règle gardée. Trois options laissées au choix de l'athlète (question 5), réglée en v0.6 : décision 7 du §18.5 | §12.3, [audit v0.5 §6.1](./audit-v05.md#61-le-volume-plafonné-par-la-règle-des-4-séries) |
| 6 | Simulations : tout mettre sur le ratio des variantes dégradait le suivi du lift | Partage 50 % lift, 25 % ratio | §11.4 |

### 18.5 Décisions de la v0.6

| # | Demande ou constat | Décision | Où |
|---|---|---|---|
| 1 | « Qu'est-ce que je peux améliorer dans ce moteur ? Qu'est-ce qui n'est pas pris en compte ? », puis « on règle tout » | Deux sortes de manques : des règles écrites mais pas codées, et des angles morts (incertitude de l'e1RM, retours sur les back-offs, fatigue par lift, calendrier, point de blocage, percentiles, technique dégradée, réponse à l'affûtage, fiabilité du RPE, données réelles). Tout est réglé en 8 lots : chaque règle est écrite, codée, testée (T44 à T99) et auditée | [audit v0.6](./audit-v06.md), §16 |
| 2 | Fin de sèche : « il ne propose pas » (ancienne question 1) | Seul l'athlète change de phase. Le moteur ne propose ni fin de sèche ni diet break, même à un score de fatigue de 3 ou plus ; un écart entre la phase déclarée et le poids mesuré est une simple note | §8.5, §12.2 |
| 3 | Matériel : « rien de plus » (ancienne question 2) | Barre et disques : variantes à la barre seule, sans SSB, blocs, pins ni élastiques ; substitutions de douleur faisables à la barre | §4.1, §5.3, §5.6, §12.4 |
| 4 | Tractions : « 6-10, pas de lest » (ancienne question 4) | 6 à 10 reps dans tous les blocs ; haut de plage jusqu'à 12, puis tempo, puis tempo et pause ; jamais de lest ni d'élastique | §9.7 |
| 5 | Check-in : « 1 geste + série témoin » | Une note de 1 à 5, facultative, et la série témoin, qui prime sur la note. Les 5 questions restent une option | §10.1, §10.2 |
| 6 | Fédération et pesée (ancienne question 3) | Par défaut : FFForce/IPF, pesée 2 h avant, −83 kg dans les exemples (projection de pesée, score GL, percentiles) | §6.4, §8.4 |
| 7 | Volume en surplus (ancienne question 5) | Règle des 4 séries gardée. Reporter « +1 série » sur le renforcement associé ne changerait rien : là où les principaux sont au plafond (accumulation au surplus), ce renforcement est déjà à 3 séries. Le levier reste la charge et la vitesse apprise | §12.3 |
| 8 | Disques de 0,5 kg (ancienne question 6) | Pas de micro-disques (décision 3) : sauts de 2,5 kg partout. Le moteur accepte un incrément par lift le jour où il y en a | §9.5 |
| 9 | Règles nouvelles qui touchent l'e1RM | Adoptées seulement si la simulation le justifie : erreur de suivi en baisse d'au moins 10 %, aucun scénario dégradé de plus de 5 %, validateurs paresseux compris. **Adoptée** : le filtre de Kalman en mode auto (−15,3 %, aucun scénario dégradé). **Laissées en option** : courbe reps-% personnelle (−1,4 %), séries droites qui font bouger l'e1RM (−3,8 %), échecs répétés (−0,01 %), fiabilité du RPE (+0,9 %), réponse à l'affûtage apprise (−9,5 % sur l'erreur du PM, mais +3,5 % pour le cas par défaut) | §11.8, §11.9, §13.3 |

### 18.6 Décisions de la v0.7

| # | Demande ou constat | Décision | Où |
|---|---|---|---|
| 1 | « J'ouvre l'app, je tombe direct sur ma séance, je dois juste cocher mes séries si c'est le RPE auquel ça doit être, et ça lance un chrono pour le temps de pause » | Une coche par série, top sets compris : elle vaut « comme prévu » et lance le repos prescrit. « Plus facile », « plus dur » et « raté » restent à un geste. Cela remplace la décision 4 de la v0.4 (aucun bouton mis en avant) ; son rappel après 6 « comme prévu » de suite est gardé, et le mode auto de l'e1RM ne se fie pas à des validations toutes identiques | §10.5, §11.9, [app](../../app/README.md) |
| 2 | Audit de coach : les repos étaient une ligne indicative, alors que le RPE lu par le moteur en dépend | Repos prescrits série par série, selon le type de série, le RPE et le lift ; réglage courts, normaux ou longs, dans des bornes | §9.8 |
| 3 | Audit : la durée annoncée des séances était sous-estimée de 17 % sur la semaine | Durée calculée sur le déroulé réel (exécution, repos, échauffements générés) ; rythme de l'athlète appris ; « manque de temps » coupe sur cette durée | §14 |
| 4 | Audit : 12 min d'échauffement avant deux séries Technique à RPE 6, ou avant un deload | Rampe courte pour les séries qui ne sont pas un top set ; rampe complète et série témoin inchangées avant un top set | §9.6 |
| 5 | Audit : après une compétition ou un test de max, l'Accumulation reprenait le lundi | Semaine de transition au format deload en tête du cycle suivant | §13.6 |
| 6 | Renforcement coché série par série | L'exercice ne progresse que si toutes ses séries sont cochées ; le détail des reps l'emporte | §9.7 |
| 7 | Recommandations de l'audit qui reviendraient sur un de tes choix, ou que rien ne mesure encore | Non appliquées sans ton accord : elles sont listées, avec leurs raisons, dans l'[audit v0.7](./audit-v07.md#5-recommandations-non-appliquées-sans-ton-accord) | [audit v0.7](./audit-v07.md) |

### 18.7 Questions restantes (non bloquantes)

1. **Données réelles** : les règles sont calibrées sur des athlètes virtuels. Quelques mois de ton journal (§15.1), rejoués par `calibrate.js`, diront si le bruit du RPE, la pente de la courbe reps-% et les buffers supposés tiennent. Les options laissées désactivées seront jugées à nouveau sur ces données.
2. **Date de compétition** : aucune pour l'instant. Le jour où tu en fixes une, le planificateur construit la prépa à rebours et vérifie la pesée (§7.5, §8.4, §13).
3. **Gainage et extension lombaire** : désactivés (réponse 5 de la v0.2). Activée, l'extension lombaire redevient le renforcement associé du deadlift (§6.4).

La question de la v0.4 « deadlift à 175 ou à 180 ? » est réglée : 175 (décision 1 de la v0.5).
