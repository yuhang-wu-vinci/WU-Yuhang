# Moteur de programmation powerlifting — Spécification v0.1

> **Statut** : conception, avant implémentation. Ce document décrit *la logique* du moteur : règles, formules, tables, algorithmes et invariants. Il est volontairement indépendant du langage et du framework.
>
> **Public visé** : athlètes intermédiaires, avancés et élite, en raw/classic, avec les règles IPF (FFForce) par défaut.
>
> **Exemple complet** (16 semaines, déficit puis compétition, base S 170 / B 115 / D 175) : [`exemple-programme.md`](./exemple-programme.md).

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
18. [Questions ouvertes](#18-questions-ouvertes)

---

## 0. Le moteur en 10 décisions

1. **Autorégulation par RPE.** Chaque série de travail d'un mouvement principal s'écrit `reps @ RPE`. La charge affichée est une *suggestion* calculée depuis l'e1RM et la table RPE. Elle est recalculée en direct après le top set.
2. **Structure de séance fixe et bornée.** Mouvements principaux : top set + back-offs, **4 séries de travail maximum, top set compris**. Renforcement : **3 séries maximum**. Ces deux règles sont des invariants durs, vérifiés à chaque génération.
3. **Périodisation par blocs.** Accumulation → Transmutation → Intensification → Réalisation → Affûtage. Les deloads sont planifiés, et des deloads réactifs s'ajoutent si la fatigue l'exige.
4. **Ondulation dans la semaine** grâce aux *rôles de séance* : Lourd, Volume, Modéré, Technique. Chaque créneau du template porte un rôle. Le volume hebdomadaire vient de la fréquence (S 3×, B 4×, D 2×), pas du nombre de séries par séance.
5. **La phase nutritionnelle module, elle ne restructure pas.** Déficit, maintien ou surplus changent le nombre de séries, les plafonds de RPE, la longueur des blocs, la fréquence des deloads et le volume de renforcement. La semaine et les exercices ne changent jamais.
6. **Compétition optionnelle, dans toutes les phases.** Le plan est construit à rebours depuis le jour J, avec des règles exprimées en J-x : mock meet, derniers lourds, ouvertures et choix des tentatives.
7. **La spécificité augmente à l'approche de la compétition.** Les variantes glissent vers le mouvement de compétition (high-bar → squat compét., 2ct → bench avec commandes, DL pausé → mock meet).
8. **Un e1RM par exercice, variantes comprises.** Il est lissé, et les ratios variante/compétition sont appris à partir des données réelles.
9. **Détection de fatigue multi-signaux.** Selon le nombre de signaux : micro-ajustement, ou deload réactif. Le volume s'adapte aussi d'un bloc à l'autre selon la réponse de l'athlète.
10. **Piloté par la configuration et explicable.** Toutes les tables vivent dans une config versionnée. Chaque décision du moteur porte une `raison` lisible par l'athlète.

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
| **Deload** | Semaine de décharge : −55 à −65 % de volume et −10 % d'intensité. |
| **Affûtage** (taper) | Réduction du volume avant la compétition, en gardant l'intensité. |
| **Mock meet** | Compétition simulée à J-21 : ouverture puis 2e essai, avec les commandes officielles. |
| **J-x** | Nombre de jours avant la compétition (J = jour de compétition). |
| **PM** | Performance projetée le jour J (sert au choix des tentatives). |
| **Phase nutritionnelle** | Déficit, maintien ou surplus, avec une vitesse cible en % du poids de corps par semaine. |

---

## 2. Invariants (règles dures)

Le **validateur** vérifie ces règles avant de publier une séance ou un plan. Une violation bloque la publication : le moteur corrige, et ne se contente jamais d'avertir.

| ID | Règle | Origine |
|---|---|---|
| **INV-01** | Mouvement principal : **4 séries de travail maximum** par exercice et par séance, **top set compris**. Minimum 2 (1 en semaine de compétition). | Exigence produit |
| **INV-02** | Renforcement : **3 séries maximum** par exercice et par séance. | Exigence produit |
| **INV-03** | Les échauffements ne comptent pas comme séries de travail et restent strictement plus légers que la 1re série de travail. | Cohérence |
| **INV-04** | Aucune prescription au-delà de RPE 9 (RPE 10 n'existe que le jour J). Un RPE ≥ 9,5 *réalisé* déclenche les règles d'arrêt du §10.4. | Sécurité / fatigue |
| **INV-05** | Charge d'un back-off < charge du top set réalisé. | Cohérence |
| **INV-06** | Toutes les charges sont arrondies aux incréments disponibles (§9.5). | Pratique |
| **INV-07** | Une même séance ne contient jamais deux créneaux Lourd sur le même lift parent, ni un Lourd squat et un Lourd deadlift. Seuls le mock meet et le jour J font exception. | Récupération |
| **INV-08** | Pas plus de N semaines de charge consécutives sans deload : N = 4 en déficit, 5 en maintien, 6 en surplus. La Réalisation compte 0, l'Affûtage remet le compteur à zéro. | Fatigue |
| **INV-09** | Le RPE prescrit d'un même créneau augmente de **+0,5 maximum** d'une semaine à l'autre. Le changement de bloc fait exception. | Progressivité |
| **INV-10** | Avec compétition : rien au-dessus de l'ouverture après J-14 (squat, bench) et après J-17 (deadlift). Ouvertures au plus tard J-7 (squat, bench) et J-10 (deadlift). À partir de J-6, rien au-dessus de 85 % de l'ouverture. Dernière séance à J-2 ou J-3. | Affûtage |
| **INV-11** | Avec compétition : aucun renforcement des membres inférieurs dans les 10 derniers jours, aucun renforcement du tout dans les 6 derniers jours. | Affûtage |
| **INV-12** | Avec compétition : la semaine de compétition fait au plus 50 % du volume (séries × reps des principaux) de la moyenne des semaines de Réalisation. | Affûtage |

Règles **souples** (simples avertissements) :

- séries hebdomadaires par lift hors de la plage du §8.1 ;
- durée de séance estimée supérieure à 120 min ;
- un créneau dont la charge planifiée augmente de plus de 5 % d'une semaine à l'autre ;
- un lift qui reste plus de 10 jours sans exposition à RPE ≥ 7, hors deload et affûtage.

---

## 3. Architecture

```mermaid
flowchart LR
  P["Profil + config versionnée"] --> PL["Planificateur macro"]
  N["Timeline nutrition"] --> PL
  C["Compétitions"] --> PL
  PL --> G["Générateur de semaine"]
  T["Template hebdo"] --> G
  ST[("État athlète : e1RM, ratios, buffers, offsets, flags")] --> G
  G --> PR["Prescripteur de charges"]
  PR --> V{"Validateur d'invariants"}
  V --> S["Séance affichée + raisons"]
  S <--> AR["Autorégulation live"]
  S --> L[("Logs : séries, readiness, poids, douleurs")]
  L --> E["Estimateur e1RM"]
  L --> A["Analyse hebdo : fatigue, poids"]
  E --> ST
  A --> ST
  A -->|"re-planification"| PL
  ST --> CM["Module compétition : J-x, tentatives"]
  CM --> G
```

**Principes d'implémentation**

- **Le squelette est fixé, les charges sont calculées au dernier moment.** Le planificateur fige la suite des blocs et des semaines. Les charges ne sont calculées qu'à la génération de la semaine, et recalculées en séance, toujours avec l'état le plus récent. Aucune charge n'est figée des semaines à l'avance.
- **Fonctions pures, état dérivé des logs.** L'état athlète (e1RM, ratios, buffers…) est toujours recalculable en rejouant les logs. Cela rend possible un *replay* après un changement de config, ainsi que des tests déterministes.
- **Config versionnée.** Toutes les tables de ce document (reps, RPE, séries, seuils…) sont des données, pas du code. Chaque plan enregistre la version de config qui l'a produit.
- **Explicabilité.** Chaque prescription porte une liste `raison[]`, par exemple : *« 2 back-offs au lieu de 3 : phase déficit (table 7.4) »* ou *« +1 back-off au deadlift : lift prioritaire (ratio D/S = 1,03) »*.

---

## 4. Entrées

### 4.1 Profil athlète

| Champ | Valeurs | Effet |
|---|---|---|
| `niveau` | intermédiaire · avancé · élite | Longueur des blocs, progression attendue, seuils de fatigue (§7.8) |
| `sexe` | H · F | Plages de ratios de référence, catégories de poids, scores |
| `année de naissance` | — | Masters (40 ans et plus) : seuil de fatigue −0,25, deload toutes les N−1 semaines |
| `style` | squat low-/high-bar · deadlift conventionnel/sumo | Ratios des variantes, variantes proposées |
| `fédération` / `pesée` | IPF/FFForce · 2 h ou 24 h | Commandes du mock meet, marge de pesée |
| `jours d'entraînement` | défaut lun, mar, mer, jeu, sam | Template (§6) |
| `incrément minimal` | 2,5 kg (1,25 kg avec micro-disques) | Arrondis |
| `utilise le RPE` | oui · non | Si non : semaine CALIB et échelle guidée |
| `lift prioritaire` | aucun · S · B · D | Proposé par le moteur (§6.4), validé par l'athlète |
| `points faibles` | liste (§5.5) | Choix des variantes |
| `indisponibilités` | plages de dates | Déplacement des deloads dessus si possible |

### 4.2 Performances de départ

- Soit un 1RM testé (avec sa date), soit des séries récentes `charge × reps @ RPE`, converties en e1RM (§11.1).
- Pour les variantes sans donnée : ratio *a priori* (§5.3), remplacé par la mesure dès 1 ou 2 séances.
- **Exemple** : S 170 / B 115 / D 175, en déficit. Le moteur prend ces valeurs comme e1RM de compétition.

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
| **Renforcement** | Rowing, curl marteau, élévations latérales, triceps, oiseau, leg curl… | **3** | `séries × plage de reps @ RIR`, double progression |

### 5.2 Métadonnées d'un exercice

`id`, `nom`, `catégorie`, `lift parent`, `ratio a priori` (et sa plage), `spécificité` de 0 à 1, `coût de fatigue`, `pattern / muscles`, `plage de reps par défaut` (renforcement), `incrément propre` (haltères +2 kg, poulie +1 cran), `substituts en cas de douleur`.

Coût de fatigue indicatif, par série dure : deadlift 1,5 · squat 1,3 · variantes squat/DL 1,2 · bench et variantes 0,8 · renforcement composé 0,5 · isolation 0,3. Il sert à estimer la charge de séance et à choisir l'ordre des créneaux.

### 5.3 Ratios a priori des variantes

Ces ratios ne servent qu'à la première séance de chaque variante. Ensuite, ce sont les données qui pilotent (§11.4).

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

Valeurs calculées pour l'exemple : high-bar 156,4 · squat pausé 147,9 · bench 2ct 109,2 · deadlift pausé 145,2 kg.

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

**Rotation entre cycles** (option activable) : les variantes peuvent changer *uniquement* aux frontières de cycle. Par exemple, high-bar → SSB, DL pausé → DL en déficit, 2ct → Larsen. Une variante est gardée au moins 2 blocs, pour l'apprentissage et pour avoir des données. Aucune rotation dans les 8 dernières semaines avant une compétition.

### 5.5 Points faibles → variantes

| Lift | Point faible | Variantes prioritaires | Renforcement associé |
|---|---|---|---|
| Squat | Sortie du trou | Squat pausé 2–3 s, pin squat bas | — |
| Squat | Bascule du buste à mi-parcours | High-bar, SSB, tempo | Extension lombaire, gainage |
| Squat | Profondeur / position | Pausé, tempo | — |
| Bench | Décollage de la poitrine | 2ct / 3ct, Spoto | — |
| Bench | Verrouillage | Prise serrée, pin press haut | Triceps lourds |
| Bench | Trajectoire / stabilité | Larsen | Tirage vertical, oiseau |
| Deadlift | Décollage du sol | Déficit, pausé sous les genoux | Quadriceps |
| Deadlift | Passage des genoux / verrouillage | Blocs, pausé au genou | RDL, extension lombaire |
| Deadlift | Position du dos | Pausé, tempo | Rowing, gainage |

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

| # | Ajout | Où | Pourquoi | Activation |
|---|---|---|---|---|
| A1 | **Tirage vertical** (tirage poitrine ou tractions), 2–3 séries | Jeudi | Le template n'a aucun tirage vertical. Les dorsaux stabilisent la trajectoire du bench et gardent la barre près du corps au deadlift. Ils équilibrent aussi les épaules avec 4 séances bench par semaine. | Proposé, l'athlète valide |
| A2 | **Extension lombaire 45°**, 2–3 séries | Mercredi | Volume de chaîne postérieure à faible coût, juste après le DL lourd | Automatique si le deadlift est prioritaire |
| A3 | **Gainage** (roue abdominale ou gainage lesté), 2 séries | Samedi ou lundi | Gainage et bracing | Optionnel |
| A4 | **Chemins de spécificité** (§5.4) | — | La spécificité augmente vers la compétition | Par défaut |
| A5 | **Variantes par point faible** (§5.5) | Créneaux Modéré / Technique | Cibler le point faible | Si points faibles renseignés |

Ordre du mercredi : le deadlift passe d'abord, car c'est la priorité du jour. Si le squat devient le lift prioritaire, le moteur peut inverser l'ordre, et le squat pausé passe alors en Modéré.

### 6.4 Lift prioritaire

**Détection** (heuristique, toujours soumise à l'athlète) :

- **Ratio hors de la plage de référence.** Les plages raw, configurables par sexe, sont : D/S 1,05–1,25 ; B/S 0,60–0,75 (H) et 0,50–0,65 (F).
- **Ou progression d'e1RM la plus faible** des 3 lifts sur les 2 derniers blocs.
- **Ou choix explicite** de l'athlète.

**Effets** :

- +1 back-off sur le créneau Lourd du lift (dans la limite de 4) ;
- +1 série sur son renforcement associé (dans la limite de 3), et activation de l'ajout A2 pour le deadlift ;
- variante orientée point faible sur son créneau Technique ou Modéré.

**Exemple** : D/S = 175 / 170 = **1,03** → le deadlift est proposé comme lift prioritaire.

---

## 7. Périodisation : blocs, vagues, planification

### 7.1 Niveaux

```
Macrocycle (prépa ou cycle off-season)
 └── Bloc (ACC, TRANS, INT, RÉAL, Affûtage, Compét, Deload, TEST, CALIB)
      └── Semaine (vague RPE, phase nutritionnelle de la semaine)
           └── Séance (template du jour)
                └── Créneau (exercice du bloc × rôle) → séries
```

### 7.2 Types de blocs

| Bloc | Objectif | Reps Lourd / Volume / Modéré / Technique | RPE Lourd | Durée |
|---|---|---|---|---|
| **CALIB** | Calibrer l'e1RM et l'échelle RPE (nouvel utilisateur) | 5 / 6 / 5 / 4, top sets à RPE 7–8 | 7–8 | 0–1 sem. |
| **ACC** · Accumulation | Hypertrophie, capacité de travail, technique | **5 / 7 / 6 / 4** | vague jusqu'à 8,5 (9 en surplus) | 3–6 sem. |
| **TRANS** · Transmutation | Force sur volume modéré | **4 / 6 / 5 / 3** | jusqu'à 8,5–9 | 2–5 sem. |
| **INT** · Intensification | Force maximale | **3 / 5 / 4 / 3** | jusqu'à 8,5–9 | 2–4 sem. |
| **RÉAL** · Réalisation | Expression du max (singles), spécificité maximale | **1 (+ BO de 3) / 3 / 3 / 2** | single 8 → mock (≤ 9) → 8,5 | 1–3 sem. |
| **Affûtage** | Dissiper la fatigue, valider les ouvertures | 2 / 2 / 2 / 2, ouvertures | ≤ 7 | 1 sem. |
| **Compét** | Semaine de compétition | séries à 70–85 % de l'ouverture | — | 1 sem. |
| **Deload** | Récupération | 2 × max(2 ; reps du bloc − 2) à 90 % du top set de S-1 | — | 1 sem. |
| **TEST** | Réévaluer l'e1RM sans compétition | single @ 8,5 (déficit) / 9, + 1 BO × 3 @ 7 | 8,5–9 | 1 sem. |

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
séries = clamp( base(bloc, rôle, phase_de_la_semaine)
              + 1  si créneau Lourd du lift prioritaire
              − 1  si déficit agressif et rôle ∈ {Volume, Modéré}
              + offset_adaptatif(lift) ∈ {−1, 0, +1}   (rôles Volume/Modéré, §12.3)
              − ajustement_readiness                    (§10.1)
              , 2, 4 )                                  ← INV-01
```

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
2. Pour chaque nombre de deloads possible, les semaines de charge sont réparties entre les blocs selon des poids par phase (méthode des plus forts restes), puis bornées.
3. Les deloads ne se placent qu'aux frontières de blocs.

| Paramètre | Déficit | Maintien | Surplus |
|---|---|---|---|
| Poids ACC / TRANS / INT | 30 / 35 / 35 | 40 / 30 / 30 | 50 / 30 / 20 |
| Longueur préférée ACC / TRANS / INT | 3 / 3 / 3 | 4 / 3 / 3 | 5 / 4 / 3 |
| Bornes de longueur | ACC 3–6, TRANS 2–5, INT 2–4 | idem | idem |
| Semaines de charge max sans deload (INV-08) | 4 | 5 | 6 |

- **Faisable** si chaque suite de semaines de charge respecte le maximum. Pour une prépa de 10 semaines ou moins, la dernière suite avant RÉAL a droite à +1.
- **Score** = Σ |L − L_préférée| + 0,5 × nb_deloads, + 2 s'il n'y a pas d'ACC en surplus, − 0,25 s'il y a un ACC hors déficit. Le score le plus bas gagne ; en cas d'égalité, le moins de blocs.
- **Aucune solution** : 1 semaine CALIB est ajoutée en tête et on recommence avec W − 1.

**Étape 3 — prépa longue (W > 20).** Le moteur insère k = ⌈(W − 20) / L_cycle⌉ cycles off-season complets (§7.6) avant la prépa. Si la prépa restante ferait moins de 12 semaines, il en insère k − 1.

**Étape 4 — post-traitement.**

- Un deload est déplacé sur une indisponibilité proche (± 1 semaine) si les invariants le permettent.
- Le diet break est aligné sur un deload.
- Les semaines spéciales sont taguées : mock meet, ouvertures.

**Résultats de l'algorithme** :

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
| 24 | [ACC3 → Deload → INT3 → TEST] + prépa de 16 | [ACC4 → Deload → INT4 → TEST] + prépa de 14 | [ACC5 → Deload → INT4 → TEST] + prépa de 13 |

La phase utilisée pour dimensionner les blocs est la phase **dominante** sur la partie milieu.

### 7.6 Sans compétition : cycles off-season

| Phase | Cycle répété | Durée |
|---|---|---|
| Déficit | ACC3 → Deload → INT3 → TEST | 8 sem. |
| Maintien | ACC4 → Deload → INT4 → TEST | 10 sem. |
| Surplus | ACC5 → Deload → INT4 → TEST | 11 sem. |

- La semaine **TEST** remplace un peak complet. Samedi, squat et bench montent à un single @ 9 (8,5 en déficit), puis 1 back-off × 3 @ 7. Mercredi, même chose pour le deadlift. Le reste de la semaine reprend la semaine RÉAL 1.
- La TEST recale les e1RM et fait office de demi-deload. Le cycle suivant redémarre en ACC avec ses RPE bas.
- **Si la phase change**, le cycle en cours continue avec les nouveaux modulateurs de séries, et le cycle suivant prend la forme de la nouvelle phase.

### 7.7 Deload planifié

- **Principaux** : pas de top set. `2 × max(2 ; reps du bloc − 2)` à **90 % de la charge du top set** (ou des séries droites) de la dernière semaine de charge. Cela donne −55 à −65 % de volume et −10 % d'intensité.
- **Renforcement** : 1 série en déficit, 2 sinon, à RIR 3–4.
- Le diet break (§8.5) est aligné sur un deload chaque fois que possible.

### 7.8 Modulateurs de niveau

| Paramètre | Intermédiaire | Avancé | Élite |
|---|---|---|---|
| Longueur préférée ACC | +1 semaine | standard | standard |
| Progression d'e1RM attendue par bloc (au maintien) | +2 à +3 % | +1 à +2 % | +0,5 à +1 % |
| Seuil F1 (baisse d'e1RM sur 14 j) | −3 % | −2,5 % | −2 % |
| Rotation des variantes | tous les 2 cycles | chaque cycle | chaque cycle, ciblée sur les points faibles |
| Calibration individuelle de la table RPE | après 8 semaines | après 4 semaines | dès que les données suffisent |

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
| Cycle off-season | ACC3 → DL → INT3 → TEST | ACC4 → DL → INT4 → TEST | ACC5 → DL → INT4 → TEST |
| Plage de séries hebdo S / B / D en ACC, TRANS et INT (alerte si hors plage) | 6–10 / 8–12 / 4–6 | 8–12 / 10–14 / 5–7 | 9–14 / 11–16 / 6–8 |
| Progression d'e1RM attendue par bloc (intermédiaire) | −1 à +1 % (maintien = réussite) | +1 à +3 % | +2 à +5 % |
| Réactivité aux signaux de fatigue (§12.2) | **F1 et F4 comptent double** | Standard | Standard |
| Renforcement, dernière série | RIR ≥ 1 | RIR ≥ 1 | RIR 0 autorisé (isolation) |
| Vitesse de poids cible | −0,25 à −1 %/sem. (défaut −0,5) | ± 0,25 %/sem. | +0,1 à +0,5 %/sem. selon le niveau |

### 8.2 Intensité de la phase

| Mesure (moyenne 7 j) | Classement | Effets supplémentaires |
|---|---|---|
| Perte de 0 à 0,75 %/sem. | Déficit standard | Table 8.1 |
| Perte > 0,75 %/sem. | **Déficit agressif** | −1 série Volume/Modéré (plancher 2), Δ back-off 1,5, RPE max −0,5, alerte |
| Perte > 1 %/sem. pendant 2 semaines | Signal F4 | Voir §12 ; le moteur propose de remonter les calories |
| Gain > 2 × la cible en surplus | Surplus trop rapide | Alerte « prise de gras », entraînement inchangé |

**Phase déclarée et phase mesurée.** Le moteur module selon la phase *déclarée*. Si la phase *mesurée* (vitesse de poids) diverge pendant 2 semaines, il le signale, par exemple : « déficit déclaré mais poids stable ». Une option permet de basculer automatiquement sur la phase mesurée.

### 8.3 Suivi du poids de corps

- Pesée quotidienne recommandée (le matin, à jeun), puis moyenne mobile sur 7 jours.
- `vitesse(sem N) = (moy7(N) − moy7(N−1)) / moy7(N−1)`.
- La vitesse alimente F4 (§12.1) et la projection de catégorie (§8.4).

### 8.4 Catégorie de poids et pesée

- **Catégories IPF** : hommes −59 / −66 / −74 / −83 / −93 / −105 / −120 / +120 ; femmes −47 / −52 / −57 / −63 / −69 / −76 / −84 / +84.
- **Poids cible à J-7** = limite × (1 + marge aiguë). Par défaut, la marge est de **1,5 % pour une pesée à 2 h** et de **3 % pour une pesée à 24 h**. Au-delà, le moteur affiche une alerte et recommande un accompagnement diététique.
- **Projection** : `PC(J-7) = PC_moy7 × (1 + vitesse)^semaines`. Si la projection dépasse la cible, le moteur alerte et propose trois options : accélérer (sans dépasser 1 %/sem.), changer de catégorie, ou accepter.
- **Fin du déficit** recommandée **à J-28 ou avant**, pour que la Réalisation se fasse au maintien, et **à J-14 au plus tard**. Si le déficit doit continuer pendant la Réalisation : déficit léger seulement (≤ 0,5 %/sem.), bonus d'affûtage du PM à 0 (§13.3) et ouvertures à 90 %.
- **Surplus avec catégorie** : le passage au maintien est daté à la première semaine où la projection dépasserait la cible.
- **Score IPF GL** (formule officielle) affiché pour comparer des scénarios de catégorie.

### 8.5 Transitions de phase

- Un changement de phase prend effet **la semaine suivante**. Le bloc n'est pas réinitialisé : seules les séries et le renforcement changent, la vague RPE reste figée (§7.3).
- **Diet break** : 1 à 2 semaines au maintien toutes les 6 à 12 semaines de déficit, alignées sur un deload.
- **Sortie de déficit** : l'e1RM remonte souvent vite (glycogène, récupération). Le lissage devient plus réactif pendant 2 semaines (α = 0,6 au lieu de 0,4).
- Avec compétition, le planificateur propose une timeline nutritionnelle compatible avec la catégorie et la date (§8.4).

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

- `b` est le **buffer de fatigue**. Il vaut 2 % au départ et il est appris par exercice : après chaque séance, `b ← clamp(b + 0,01 × (RPE_BO_réel_moyen − RPE_BO_cible), 0 %, 6 %)`.
- Le back-off est calculé à partir du top set **réellement réalisé**. Un top set plus dur que prévu allège donc automatiquement les back-offs.
- Baisses typiques qui en résultent : −4 à −7 % pour le même nombre de reps, et −11 à −13 % après un single (back-offs de 3).

### 9.4 Séries droites (Technique, deload, affûtage)

`charge = arrondi(e1RM_exercice × %(reps, RPE))`. En deload : 90 % du top set de S-1 (§7.7). En affûtage et en semaine de compétition : un pourcentage de l'ouverture (§13.1).

### 9.5 Arrondis

- Arrondi au multiple de l'incrément le plus proche (égalité → vers le bas). L'incrément vaut 2,5 kg par défaut, 1,25 kg avec micro-disques.
- Ouverture : arrondi vers le bas.
- Back-off : au maximum `charge_top − incrément`.

### 9.6 Échauffement (généré, hors plafonds)

- Rampe standard par rapport à la 1re charge de travail W : barre × 8–10 → 40 % × 5 → 55 % × 3 → 70 % × 2 → 80 % × 1 → 90 % × 1. On ajoute 95 % × 1 si W est un single à 90 % de l'e1RM ou plus.
- Deadlift : 1er palier à 40 % de W, et au moins 60 kg.
- Lift parent déjà échauffé dans la séance : on démarre à 55 %.
- Les paliers à moins de 5 kg d'écart sont fusionnés.
- **Série témoin** : le dernier palier sert au check de forme (§10.2).

### 9.7 Renforcement : double progression

| Type | ACC | TRANS | INT | RÉAL |
|---|---|---|---|---|
| Composé (rowing, tirage) | 10–12 | 8–12 | 8–10 | 8–10 |
| Isolation (curl, triceps, leg curl…) | 12–15 | 10–15 | 10–12 | 10–12 |
| Isolation légère (élévations latérales, oiseau) | 15–20 | 12–20 | 12–15 | 12–15 |
| RIR | 1–2 | 1–2 | 1–2 | 2–3 |

- **Toutes les séries au haut de la plage à RIR ≥ cible** → séance suivante : +1 incrément (haltères +2 kg, poulie +1 cran, barre +2,5 kg), et les reps repartent du bas de la plage.
- **Une série sous le bas de la plage** → −5 à −10 %.
- Le nombre de séries suit la table 8.1, avec 3 au maximum (INV-02).

### 9.8 Repos indicatifs

Top set et singles 3–5 min · back-offs 2–4 min · Technique 2–3 min · renforcement 1–2 min.

---

## 10. Autorégulation en séance

### 10.1 Check-in avant séance

Cinq questions notées de 1 à 5 : sommeil, énergie, courbatures (inversée), stress (inversée), motivation. On ajoute une douleur par zone, de 0 à 10.
`R = moyenne − 3`, donc R ∈ [−2 ; +2].

| Zone | Score R | Effets sur la séance |
|---|---|---|
| **Vert +** | ≥ 0,75 | Standard. Top set +0,5 RPE autorisé sous le plafond du bloc (jamais en déficit agressif, en RÉAL ou en affûtage) |
| **Normal** | −0,5 < R < 0,75 | Standard |
| **Orange** | −1,25 < R ≤ −0,5 | Top set −0,5 RPE ; −1 back-off (plancher : 2 séries au total) |
| **Rouge** | ≤ −1,25 | Top set plafonné à RPE 7, séries au plancher, renforcement −1 série. Le moteur propose d'échanger avec une séance moins lourde de la semaine |

En déficit agressif, les seuils sont décalés de +0,25 : on bascule plus tôt en Orange ou en Rouge.

### 10.2 Série témoin

Après le dernier palier d'échauffement (environ 90 % du top set, 1 rep), l'athlète indique « plus facile / normal / plus dur que d'habitude », ou la vitesse si un capteur VBT est connecté.

- **Plus dur** → effets Orange.
- **Plus facile** → +2,5 % autorisé sur le top set, sous le plafond RPE du bloc.

### 10.3 Après le top set (recalcul en direct)

1. L'athlète saisit `charge × reps @ RPE` → `e1RM_jour` → les back-offs sont recalculés (§9.3).
2. RPE réalisé ≥ cible + 1 → −1 back-off (au moins 1 back-off restant) et flag.
3. RPE réalisé ≥ 9,5 alors que la cible était ≤ 8,5 → une seule back-off à −10 % fixe, et signal de fatigue.
4. RPE réalisé ≤ cible − 1 → back-offs recalculés (donc plus lourds), **jamais de série supplémentaire** (INV-01). L'e1RM est mis à jour pour la suite.
5. Échec (reps manquées) → arrêt de l'exercice, ou 1 back-off à −10 % au choix ; signal F5.

### 10.4 Règles d'arrêt

- Pendant les back-offs : si le RPE dépasse la cible de 1,5 ou plus, on arrête les back-offs restantes (ou −5 %).
- Douleur ≥ 4/10 pendant l'exercice → arrêt de l'exercice et substitution proposée (§12.4).

---

## 11. Estimation et suivi de l'e1RM

### 11.1 e1RM d'une série

`e1RM_série = charge / %(reps, RPE)`. La série est valide si reps ≤ 8 (mouvements principaux), RPE ≥ 6,5 et sans échec. Une série faite à RPE 10 est valide.

### 11.2 e1RM de séance

Moyenne pondérée des top sets et singles valides. Le poids est le produit de deux facteurs :

- **reps** : 1–3 → 1 · 4–5 → 0,9 · 6–8 → 0,7 ;
- **RPE** : ≥ 8 → 1 · 7–7,5 → 0,8 · 6,5 → 0,6.

Les séries droites comptent × 0,5. Les back-offs sont exclues, car biaisées par la fatigue, sauf s'il n'y a aucune autre donnée.

### 11.3 Lissage

```
E ← E + α × (e1RM_séance − E)      α = 0,4
```

- Écart > 8 % → α = 0,15, et l'application demande une confirmation (erreur de saisie ?).
- Single à RPE ≥ 9, ou essai validé en compétition → α = 0,8.
- Plus de 14 jours sans donnée → E × 0,98, et semaine de reprise (§14).
- Sortie de déficit → α = 0,6 pendant 2 semaines.
- Chaque e1RM porte un **score de confiance** (volume de données, fraîcheur). Si la confiance est faible, la fourchette de charge affichée s'élargit.

### 11.4 Ratios des variantes

- `ratio = E_variante / E_compét`, mis à jour (α = 0,3) quand les deux ont des données de moins de 14 jours.
- Si seule la variante a des données récentes, transfert partiel : `E_compét ← E_compét × (1 + 0,5 × ΔE_variante / E_variante)`.

### 11.5 Calibration individuelle de la table RPE (avancé)

Certains athlètes font plus de reps que la moyenne à un pourcentage donné, d'autres moins. On modélise cela par lift avec un facteur `s` :

```
%_athlète(n) = %_RTS( 1 + s × (n − 1) ),   s ∈ [0,7 ; 1,3]
```

`s` est ajusté pour minimiser la dispersion des e1RM estimés sur différentes plages de reps dans une même fenêtre de 2 semaines. Il faut au moins 30 séries valides.

---

## 12. Fatigue, deload réactif, volume adaptatif

### 12.1 Signaux

Les signaux sont évalués chaque semaine, et en continu pour F6.

| ID | Signal | Seuil par défaut |
|---|---|---|
| **F1** | Performance | e1RM lissé à −2,5 % sur 14 j sur au moins 2 lifts, ou −4 % sur un seul (seuil ajusté par niveau, §7.8) |
| **F2** | Dérive du RPE | Moyenne (RPE réalisé − cible) des top sets de la semaine ≥ +0,75 |
| **F3** | Readiness | Moyenne sur 7 j ≤ −0,75 |
| **F4** | Poids | Perte > 1 %/sem. pendant 2 semaines, ou > 1,5 % en 1 semaine |
| **F5** | Échecs | Au moins 2 séries manquées non planifiées dans la semaine |
| **F6** | Douleur | ≥ 4/10 sur la même zone 2 séances de suite |

### 12.2 Décision hebdomadaire

**Score de fatigue** = nombre de signaux de la semaine. En déficit, F1 (performance) et F4 (poids) comptent **double** : en déficit, ce sont les deux signaux qui annoncent une vraie perte de force.

| Score | Action |
|---|---|
| 0, et dérive RPE ≤ −0,75 pendant 2 semaines | L'e1RM monte déjà via le lissage. Hors déficit : +1 série Volume/Modéré au bloc suivant (plafond 4) |
| 1 | Semaine suivante : RPE −0,5 sur les rôles Lourd, Volume et Modéré |
| 2 | Semaine suivante : −1 série Volume/Modéré et RPE −0,5. Si le score reste ≥ 2 une 2e semaine → deload réactif |
| ≥ 3 | Deload réactif la semaine suivante. En déficit, le moteur propose aussi d'aligner un diet break sur ce deload |
| F6 (quel que soit le score) | Substitution du mouvement douloureux (§12.4) et −1 série sur le pattern |

**Insertion d'un deload réactif :**

- **Sans compétition** : le bloc est prolongé d'une semaine (les semaines restantes glissent).
- **Avec compétition** : la date ne bouge pas. Le moteur raccourcit le bloc le plus en amont qui le permet, et ne touche jamais à RÉAL ni à l'Affûtage.

### 12.3 Volume adaptatif d'un bloc à l'autre

En fin de bloc, pour chaque lift, le moteur compare la progression d'e1RM ΔE à la progression attendue (§8.1, §7.8). L'indice de fatigue FI est la part des semaines avec au moins un signal.

| | FI faible (< 1/3) | FI élevé (≥ 1/3) |
|---|---|---|
| **ΔE ≥ attendu** | Garder (+1 série Modéré en surplus) | Garder |
| **ΔE < attendu** | +1 série Volume/Modéré (en déficit : +0,5 de plafond RPE à la place) | −1 série Volume/Modéré |

Le résultat est stocké par lift dans `offset_adaptatif` ∈ {−1, 0, +1} et appliqué dans la formule §7.4.

### 12.4 Douleur et substitution

| Zone | Substitutions proposées (même pattern, moins de contrainte) |
|---|---|
| Épaule (bench) | Prise plus serrée, Larsen, amplitude réduite (Spoto ou pin press), RPE ≤ 7 |
| Genou (squat) | Tempo, box squat, SSB, amplitude contrôlée |
| Bas du dos (DL / squat) | Deadlift sur blocs, high-bar léger, hip thrust à la place du renforcement lombaire |
| Coude (bench / bras) | Retirer les extensions triceps lourdes, prise neutre |

Le moteur applique alors −1 série et RPE ≤ 7 sur le pattern, jusqu'à ce que la douleur reste sous 3/10 pendant 2 séances.

> ⚠️ Le moteur n'est pas un outil médical. Une douleur ≥ 7/10, ou qui persiste plus de 2 semaines, déclenche la recommandation de consulter un professionnel de santé.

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

**Projection sur le calendrier.** Les ancres (mock J-21, lourds J-14, ouverture DL J-10, ouvertures S/B J-7, dernière séance J-2/J-3) sont placées sur le jour d'entraînement disponible le plus proche, en préférant le jour d'avant (tolérance ± 2 jours). Pour une compétition le dimanche, tout glisse d'un jour. Le validateur contrôle ensuite INV-10 à INV-12.

### 13.2 Mock meet (J-21 ± 3)

- Ordre S → B → D, commandes officielles, 8 à 12 min entre essais, équipement de compétition.
- Deux essais : l'ouverture, puis le 2e essai visé (RPE ≤ 9). Un 3e essai n'est autorisé que si le 2e était à RPE ≤ 8, et toujours plafonné à RPE 9.
- **Cible du 2e essai au mock** = `min( 2e planifié ; arrondi(E × %(1 ; 9)) )`. À J-21, l'athlète n'est pas encore affûté : le 2e planifié (calculé avec le bonus d'affûtage) peut tomber vers RPE 9,5. On le plafonne donc à la charge d'un single @ 9.
- Pas de back-off, pas de renforcement.
- Les résultats mettent à jour le PM et les tentatives.

### 13.3 Choix des tentatives

```
PM          = E_lissé (fin de Réalisation) × (1 + bonus_affûtage)    bonus = 1 % (0 % si déficit pendant RÉAL)
Ouverture   = arrondi_bas( 0,91 × PM )   plage 0,90–0,93 — « triplable un mauvais jour », RPE ≤ 7
2e essai    = arrondi( 0,96 × PM )       plage 0,95–0,97 — cohérent avec le mock meet
3e essai    = décidé en direct (ci-dessous), autour de 1,00–1,02 × PM
```

- **Validation de l'ouverture** à J-7 (squat, bench) et J-10 (deadlift) : un RPE réalisé > 7,5 entraîne une ouverture −2,5 kg.
- **2e essai en direct** : `arrondi( ouverture × %(1 ; 9) / %(1 ; RPE_ouverture) )`, borné à [ouverture + 2,5 ; 2e planifié + 5].
- **3e essai en direct** : `arrondi( 2e × %(1 ; RPE_visé) / %(1 ; RPE_2e) )`. RPE_visé vaut 9,5 par défaut (prudent) ou 10 (agressif).

Exemple avec PM squat = 170 × 1,01 = 171,7 → ouverture **155**, 2e **165**, 3e planifié **172,5**.

| RPE de l'ouverture (155) | 2e calculé | RPE du 2e (165) | 3e calculé (visé 9,5) |
|---|---|---|---|
| 6,5 | 167,5 | 7,5 | 177,5 (+7,8 %) |
| 7 | **165** | 8 | 175 (+6,1 %) |
| 7,5 | 162,5 | 8,5 | **172,5** (+4,2 %) |
| 8 | 160 | 9 | 170 (+2,4 %) |
| 8,5 | 157,5 | 9,5 | 165 (on reste) |

Option « stratégie de total » : le 3e deadlift peut être choisi pour atteindre un total ou un placement cible. C'est une fonctionnalité de l'interface, qui utilise les mêmes formules.

### 13.4 Jour J

- **Échauffement planifié à rebours** depuis l'heure estimée du 1er essai (≈ 1 min par athlète avant soi dans le groupe). Dernier échauffement à 92–95 % de l'ouverture, 6 à 10 min avant l'essai.
- **Après chaque essai** : saisie du RPE (ou de la vitesse) → l'essai suivant est calculé (§13.3).

### 13.5 Compétitions secondaires

- **Moins de 8 semaines avant la compétition principale** : c'est une compétition d'entraînement. Mini-affûtage d'une semaine (volume −30 %), ouvertures = 2e essais planifiés, pas de 3e essai maximal. Le plan principal reste intact.
- **8 semaines avant ou plus** : soit deux macrocycles successifs (chacun sa prépa), soit traitement en compétition d'entraînement. C'est l'athlète qui choisit.

---

## 14. Cas limites et re-planification

| Événement | Règle |
|---|---|
| **1 séance manquée** | Le créneau Lourd d'un lift qui n'a pas encore été travaillé lourd cette semaine est reporté sur la séance suivante, à la place de son créneau Technique, dans le respect d'INV-07. Le reste de la séance est abandonné. |
| **Semaine perdue** | Semaine de reprise : RPE −1, séries au plancher, e1RM × 0,97. Le bloc reprend où il s'était arrêté. |
| **Absence ≥ 14 jours** | e1RM × 0,95, semaine de reprise, bloc relancé à sa semaine 1. Avec compétition : re-planification. |
| **Date de compétition modifiée** | Re-planification à partir de la semaine en cours. L'historique est conservé. |
| **Phase nutritionnelle modifiée** | Modulateurs appliqués dès la semaine suivante. La vague RPE du bloc reste figée. |
| **Compétition dans moins de 3 semaines** | Mode « peak express » : RÉAL → Affûtage → Compét uniquement. |
| **Nouvel utilisateur sans expérience du RPE** | Semaine CALIB : charges −5 %, échelle RPE guidée (descriptions et vidéos), α = 0,6 pendant 2 semaines. |
| **Échecs répétés sur un même créneau** | e1RM du créneau −2,5 % et flag technique. |
| **Manque de temps** | On coupe dans cet ordre : renforcement optionnel → renforcement → back-offs des créneaux Technique → back-offs des Modéré/Volume. **Jamais le top set d'un Lourd.** |
| **Rattrapage de deux séances le même jour** | Interdit par défaut. |

---

## 15. Modèle de données et API du moteur

Les identifiants de code sont en anglais pour faciliter l'implémentation.

```ts
// ---------- Énumérations
type Lift = 'squat' | 'bench' | 'deadlift';
type ExerciseCategory = 'competition' | 'variant' | 'accessory';
type SlotRole = 'heavy' | 'volume' | 'medium' | 'technique' | 'accessory';
type BlockType = 'CALIB' | 'ACC' | 'TRANS' | 'INT' | 'REAL' | 'TAPER' | 'COMP' | 'DELOAD' | 'TEST';
type NutritionPhaseType = 'deficit' | 'maintenance' | 'surplus';
type SetKind = 'warmup' | 'top' | 'backoff' | 'straight' | 'single' | 'attempt' | 'accessory';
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
  loadIncrementKg: number;                 // 2.5 | 1.25
  usesRpe: boolean;
  priorityLift?: Lift;                     // proposé par le moteur, validé par l'athlète
  weakPoints?: { lift: Lift; point: string }[];
  unavailability?: { from: string; to: string }[];
}

interface NutritionPhase { start: string; end?: string; type: NutritionPhaseType; targetRatePctPerWeek: number; }
interface Competition { date: string; priority: 'main' | 'training'; weighIn: '2h' | '24h'; weightClassKg?: number; }

interface Exercise {
  id: string; name: string; category: ExerciseCategory;
  parentLift?: Lift; ratioPrior?: number; ratioRange?: [number, number];
  specificity: number;                     // 0..1
  fatigueCost: number;                     // 0.3 .. 1.5
  repRange?: [number, number];             // renforcement
  loadStepKg?: number;
  painSubstitutes?: string[];
}

interface TemplateSlot {
  id: string;
  exerciseByBlock: { default: string } & Partial<Record<BlockType, string>>;
  role: SlotRole;
  cutPriority: 1 | 2 | 3;                  // 1 = jamais coupé
  activation: 'always' | 'optional' | { ifPriorityLift: Lift };
}
interface TemplateDay { weekday: Weekday; slots: TemplateSlot[]; }

// ---------- Plan
interface MacroPlan { start: string; competition?: Competition; weeks: PlannedWeek[]; configVersion: string; }
interface PlannedWeek {
  index: number; monday: string;
  block: BlockType; weekInBlock: number; blockLength: number;
  wavePhase: NutritionPhaseType;           // phase figée au début du bloc (vague RPE)
  nutrition: NutritionPhaseType;           // phase de la semaine (séries)
  tags: ('mock-meet' | 'openers' | 'diet-break' | 'reactive-deload' | 'reentry')[];
}

interface SetPrescription {
  kind: SetKind;
  reps: number | [number, number];
  rpe?: number; rir?: number | [number, number];
  loadKg?: number; loadRangeKg?: [number, number];
  derivedFrom?: 'e1rm' | 'topSetActual' | 'opener' | 'lastTopSet';
}
interface ExercisePrescription { exerciseId: string; role: SlotRole; sets: SetPrescription[]; rationale: string[]; }
interface SessionPrescription { date: string; daysOut?: number; exercises: ExercisePrescription[]; rationale: string[]; }

// ---------- Logs et état
interface SetLog { date: string; exerciseId: string; kind: SetKind; loadKg: number; reps: number; rpe?: number; failed?: boolean; }
interface ReadinessLog { date: string; sleep: number; energy: number; soreness: number; stress: number; motivation: number; pain?: { zone: string; score: number }[]; }
interface BodyweightLog { date: string; kg: number; }

interface AthleteState {
  e1rm: Record<string, { value: number; updatedAt: string; confidence: number }>;  // par exerciseId
  variantRatio: Record<string, number>;
  fatigueBuffer: Record<string, number>;   // b par exercice (§9.3)
  volumeOffset: Record<Lift, -1 | 0 | 1>;  // §12.3
  rpeScale?: Partial<Record<Lift, number>>;// §11.5
  flags: { code: string; since: string; data?: unknown }[];
}

// ---------- API (fonctions pures)
declare function buildMacroPlan(profile: AthleteProfile, phases: NutritionPhase[], comps: Competition[], start: string, cfg: Config): MacroPlan;
declare function generateWeek(plan: MacroPlan, weekIndex: number, template: TemplateDay[], state: AthleteState, cfg: Config): SessionPrescription[];
declare function adjustForReadiness(session: SessionPrescription, readiness: ReadinessLog, state: AthleteState, cfg: Config): SessionPrescription;
declare function onTopSetLogged(ex: ExercisePrescription, log: SetLog, state: AthleteState, cfg: Config): ExercisePrescription;
declare function updateState(state: AthleteState, logs: SetLog[], cfg: Config): AthleteState;
declare function weeklyReview(plan: MacroPlan, state: AthleteState, logs: { sets: SetLog[]; readiness: ReadinessLog[]; bw: BodyweightLog[] }, cfg: Config):
  { state: AthleteState; plan: MacroPlan; actions: string[]; alerts: string[] };
declare function selectAttempts(state: AthleteState, comp: Competition, cfg: Config): Record<Lift, { opener: number; second: number; third: number; pm: number }>;
declare function nextAttempt(prev: { loadKg: number; rpe: number; good: boolean; attempt: 1 | 2 }, planned: number, cfg: Config): number;
declare function validate(target: SessionPrescription | MacroPlan, cfg: Config): { id: string; message: string }[];
```

Extrait de configuration (données, pas du code) :

```yaml
version: 0.1.0
caps: { mainLiftMaxWorkSets: 4, mainLiftMinWorkSets: 2, accessoryMaxSets: 3 }   # exigences produit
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
  maxLoadingWeeksWithoutDeload: { deficit: 4, maintenance: 5, surplus: 6 }
```

---

## 16. Cas de test de référence

Valeurs calculées avec les formules de ce document. Elles serviront de tests unitaires à l'implémentation.

| # | Entrée | Attendu |
|---|---|---|
| T01 | `%(5 ; 8)` · `%(1 ; 8)` · `%(3 ; 9)` · `%(7 ; 6,5)` · `%(6 ; 7,5)` | 81,1 % · 92,2 % · 89,2 % · 72,3 % · 77,4 % |
| T02 | e1RM 170, top set 5 @ 7,5 | 170 × 0,799 = 135,8 → **135 kg** |
| T03 | Série 140 × 3 @ 8 | e1RM = 140 / 0,863 = **162,2 kg** |
| T04 | Top 135 × 5 @ 7,5 réalisé, BO 5 @ 6,5, b = 2 % | e1RM_jour 169,0 → 169,0 × 0,774 × 0,98 = 128,2 → **127,5 kg** |
| T05 | Bloc ACC, L = 3, déficit, rôle Lourd, k = 1, 2, 3 | RPE **7,5 / 8 / 8,5** ; Volume 7 / 7,5 / 8 |
| T06 | Séries ACC, Lourd, déficit, deadlift prioritaire | min(4 ; 3 + 1) = **4** |
| T07 | Template contenant 5 séries sur un principal, ou 4 sur un renforcement | Rejet **INV-01** / **INV-02** |
| T08 | Deload après ACC, squat Lourd, top set S-1 = 140 kg | 2 × 3 @ 0,9 × 140 = 126 → **125 kg** |
| T09 | Planificateur W = 16, déficit | ACC3 → Deload → TRANS3 → Deload → INT3 → RÉAL3 → Affûtage → Compét |
| T10 | Planificateur W = 16, surplus | ACC5 → Deload → TRANS3 → INT2 → RÉAL3 → Affûtage → Compét |
| T11 | Tentatives, e1RM squat 170, bonus 1 % | PM 171,7 → **155 / 165 / 172,5** |
| T12 | 2e en direct : ouverture 155 @ RPE 7 | 155 × 0,955 / 0,892 = 165,9 → **165** |
| T13 | 3e en direct : 2e = 165 @ RPE 8,5, RPE visé 9,5 | 165 × 0,978 / 0,939 = 171,9 → **172,5** |
| T14 | Phase déficit → maintien en semaine 3 d'un bloc INT commencé en déficit | Le RPE reste 8,5 (vague figée) ; le Volume passe de 2 à 3 séries |
| T15 | Readiness Orange sur un créneau Lourd prévu à 3 séries | Top set −0,5 RPE, 1 back-off (2 séries au total) |

---

## 17. Fondements

Le moteur combine des pratiques de coaching établies et des résultats de recherche. Il ne prétend pas qu'une seule « bonne » valeur existe : d'où la configuration et l'apprentissage par athlète.

- **RPE basé sur les répétitions en réserve** : Zourdos et al., 2016 (*JSCR*) ; Helms et al., 2016 (*Strength & Conditioning Journal*). Table de type RTS : M. Tuchscherer, *The Reactive Training Manual*.
- **Périodisation par blocs** (accumulation → transmutation → réalisation) : Issurin, 2010 (*Sports Medicine*).
- **Affûtage et pic en powerlifting** : Pritchard et al., 2016 (*JSCR*) ; Travis et al., 2020 (*Sports*).
- **Déficit énergétique** : le déficit freine surtout les gains de masse maigre, beaucoup moins ceux de force (Murphy & Koehler, 2022, *Scand J Med Sci Sports*). Maintenir les adaptations demande beaucoup moins de volume que les développer, à condition de garder l'intensité (Bickel et al., 2011, *MSSE*).
- **Vitesse de perte de poids** de 0,5 à 1 % du poids de corps par semaine pour préserver la masse maigre : Helms et al., 2014 (*JISSN*).

---

## 18. Questions ouvertes

Points à valider avant l'implémentation :

1. **Squat de compétition** : low-bar ? Cela fixe le ratio high-bar à 0,92 ; en high-bar, ce créneau deviendrait une autre variante.
2. **Deadlift** : conventionnel ou sumo ? Cela change les variantes et la référence D/S.
3. **Poids de corps, catégorie visée, fédération et type de pesée** (FFForce/IPF à 2 h ?).
4. **Date réelle de compétition**, s'il y en a une. L'exemple utilise une date hypothétique.
5. **Ajouts proposés** (tirage vertical, extension lombaire, gainage) : oui ou non ?
6. **Rotation des variantes entre cycles** : activée par défaut, ou structure figée ?
7. **Exercice exact de « Triceps »** : poulie, barre au front, JM press ? Cela fixe l'incrément.
8. **Micro-disques** disponibles (1,25 kg) ?
9. Affichage dans l'app : **charge en kg ou RPE seul** (avec la charge en suggestion) ?
