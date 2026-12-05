# Programme en cours : sèche, sans compétition

> Calculé avec le [moteur de référence](./reference/README.md) (spécification v0.7) et tes réponses. Les charges sont **indicatives** : l'app les recalcule chaque semaine à partir de tes séries réelles (§11), et en direct après chaque top set (§10.3). Celles de ce document supposent que tu valides chaque top set « comme prévu » : le moteur prévoit alors une progression de +0,1 % de ton e1RM par semaine de charge, même en sèche (§11.3). Le cycle 1 est détaillé semaine par semaine. Le cycle 2 reprend la même structure, avec une variante changée.
>
> **Ce qui change avec la v0.7** : chaque série se valide d'une coche, qui lance le chrono du repos prescrit (§5, §9) ; la durée de chaque séance est annoncée (§5) ; l'échauffement des créneaux Technique et des deloads est plus court (§5). Aucune charge ne change. Le détail est dans l'[audit v0.7](./audit-v07.md).
>
> **Depuis la v0.6** : les échauffements et la série témoin sont affichés (§5) ; le check-in tient en une note facultative (§9) ; les tractions restent au poids du corps (§4) ; l'e1RM est donné avec sa fourchette (§9) ; et la sèche ne s'arrête que quand tu le décides, donc plus de diet break proposé en S4 et S16 (§3). Les charges des mouvements principaux sont les mêmes qu'en v0.4 et v0.5.

---

## 1. Profil et décisions

| Élément | Valeur retenue |
|---|---|
| e1RM de départ | Squat **170** · Bench **115** · Deadlift **175** kg, mesurés en sèche |
| Poids et catégorie | 82,3 kg, catégorie visée −83 kg (IPF) |
| Phase | Sèche à −0,5 %/sem. (≈ −0,4 kg/sem.), sans date de fin. **C'est toi qui décides quand l'arrêter** : le moteur ne le propose jamais (§8.5). Bilan à chaque fin de cycle |
| Compétition | Aucune pour l'instant → cycles de 8 semaines (§7.6) |
| Style | Squat low-bar, deadlift conventionnel |
| Niveau retenu | Intermédiaire : total de 460 kg à 82,3 kg, soit environ 64 points IPF GL |
| Lift prioritaire | **Deadlift**, détecté sur deux critères (§6.4) : D/S = 175 / 170 = 1,03, sous la plage habituelle de 1,05 à 1,25 ; et 6e percentile des −83 kg FFForce, contre le 25e au squat et le 35e au bench. Effets : +1 back-off le mercredi, leg curl en 3 séries |
| Structure | Ta structure de base, plus les tractions le jeudi. Ni gainage ni extension lombaire pour l'instant |
| Variantes | Rotation ciblée : une variante au plus par cycle (§5.6), parmi celles qui se font à la barre |
| Matériel | Barre et disques seulement, jusqu'à 1,25 kg : sauts de 2,5 kg. Variantes à la barre (pauses, tempo, déficit, prise serrée…), sans SSB, blocs, pins ni élastiques. Tractions au poids du corps, jamais lestées |
| Check-in | Avant la séance, une note de forme de 1 à 5, facultative. Puis la **série témoin** : le dernier palier d'échauffement, qui règle la charge du jour (§10.1, §10.2) |
| Affichage | Charge en kg et RPE prévu pour chaque série, échauffements compris |

**Plafonds respectés partout** : 4 séries de travail au maximum sur un mouvement principal, top set compris (seul le deadlift du mercredi les atteint, grâce au statut prioritaire) ; 3 séries au maximum en renforcement (seul le leg curl les atteint).

**Percentiles** : tes e1RM d'entraînement sont comparés aux résultats de compétition FFForce de 2021 à 2026 en −83 kg (OpenPowerlifting, 1953 athlètes). Le rang absolu est indicatif. Ce qui compte, c'est l'écart entre les lifts : 24 points entre le deadlift et la moyenne des deux autres.

---

## 2. Pourquoi il n'y a plus de semaine de test

L'ancienne version finissait chaque cycle par une semaine TEST : un single lourd (RPE 8,5 en sèche) et une série de 3 sur chaque mouvement, le reste de la semaine allégé. Elle ajoutait peu de fatigue, puisque c'était une semaine légère. Mais tu as raison, elle faisait perdre du temps, pour trois raisons :

- **Elle n'apprenait presque rien.** Ton e1RM est déjà mesuré à chaque top set, toutes les semaines.
- **En sèche, un test ment.** Avec moins de glycogène et une récupération réduite, il mesure une force « fatiguée » qui sous-estime ton vrai niveau.
- **Les meilleurs s'en passent.** RTS, Barbell Medicine et Juggernaut AI suivent l'e1RM au quotidien grâce au RPE. Sheiko ne cherche presque jamais le max hors compétition. Le max se teste en compétition.

Ce qui la remplace :

1. **Le single de contrôle (S7 et S15).** Dans la dernière semaine d'intensification, le top set lourd devient 1 rep @ RPE 8, suivi des mêmes back-offs. C'est la même séance, avec le même nombre de séries. Il mesure ta force de façon fiable, t'habitue aux charges proches de 92 % de ton max et vérifie que tes RPE sont justes sur les charges lourdes.
2. **Un deload de fin de cycle.** Tu en as besoin de toute façon pour récupérer. Il sert aussi de bilan.
3. **Un vrai test de max, seulement si tu le demandes**, de préférence hors sèche. Le moteur prépare alors un mini-pic de 2 à 3 semaines et applique les règles de compétition, avec des essais calculés en direct.

---

## 3. Plan sur 16 semaines

| Sem. | Lundi | Cycle | Bloc | Phase nutrition | Top set Lourd | Repères |
|---|---|---|---|---|---|---|
| S1 | 07/12/26 | 1 | Accumulation 1/3 | Déficit | 5 reps @ 7,5 | Début du cycle 1 |
| S2 | 14/12/26 | 1 | Accumulation 2/3 | Déficit | 5 reps @ 8 |  |
| S3 | 21/12/26 | 1 | Accumulation 3/3 | Déficit | 5 reps @ 8,5 | Noël vendredi : la séance du samedi peut glisser au dimanche |
| S4 | 28/12/26 | 1 | Deload | Déficit | — | Fêtes : deload |
| S5 | 04/01/27 | 1 | Intensification 1/3 | Déficit | 3 reps @ 7,5 |  |
| S6 | 11/01/27 | 1 | Intensification 2/3 | Déficit | 3 reps @ 8 |  |
| S7 | 18/01/27 | 1 | Intensification 3/3 | Déficit | single @ 8 (contrôle) | **Singles de contrôle** (mer. deadlift, sam. squat et bench) |
| S8 | 25/01/27 | 1 | Deload | Déficit | — | Deload + **bilan du cycle 1** |
| S9 | 01/02/27 | 2 | Accumulation 1/3 | Déficit | 5 reps @ 7,5 | Cycle 2 : **deadlift pausé → deadlift en déficit** (rotation) |
| S10 | 08/02/27 | 2 | Accumulation 2/3 | Déficit | 5 reps @ 8 |  |
| S11 | 15/02/27 | 2 | Accumulation 3/3 | Déficit | 5 reps @ 8,5 |  |
| S12 | 22/02/27 | 2 | Deload | Déficit | — | Deload |
| S13 | 01/03/27 | 2 | Intensification 1/3 | Déficit | 3 reps @ 7,5 |  |
| S14 | 08/03/27 | 2 | Intensification 2/3 | Déficit | 3 reps @ 8 |  |
| S15 | 15/03/27 | 2 | Intensification 3/3 | Déficit | single @ 8 (contrôle) | **Singles de contrôle** |
| S16 | 22/03/27 | 2 | Deload | Déficit | — | Deload + **bilan du cycle 2** |

**Pourquoi cette forme**

- **Un cycle dure 8 semaines** : 3 semaines d'accumulation (reps de 4 à 7 : volume et hypertrophie), un deload, 3 semaines d'intensification (reps de 3 à 5 : force), un deload.
- **En sèche, la récupération est plus limitée.** Le moteur garde donc des blocs courts, avec un deload au plus tard toutes les 4 semaines de charge.
- **Les deloads tombent bien.** Celui de S4 coïncide avec les fêtes. Si tu veux une semaine au maintien (diet break), c'est ta décision : le moteur ne la propose pas (§8.5). Le plus simple est de la placer sur un deload, S4 ou S16 par exemple. Les charges des principaux ne changent pas ; le renforcement passe à 2 séries au lieu de 1.
- **Le RPE monte de 0,5 par semaine dans chaque bloc** et plafonne à 8,5 en sèche. Rien n'est jamais prescrit au-delà de 9.

---

## 4. Renforcement

| Jour | Exercice | Accumulation (S1–S3, S9–S11) | Intensification (S5–S7, S13–S15) | Deload (S4, S8, S12, S16) |
|---|---|---|---|---|
| Lun | Rowing buste appuyé | 2 × 10–12 @ RIR 1–2 | 2 × 8–10 @ RIR 1–2 | 1 × 10 @ RIR 3–4 |
| Lun | Leg curl | 3 × 12–15 @ RIR 1–2 | 3 × 10–12 @ RIR 1–2 | 1 × 12 @ RIR 3–4 |
| Mar | Curl marteau | 2 × 12–15 @ RIR 1–2 | 2 × 10–12 @ RIR 1–2 | 1 × 12 @ RIR 3–4 |
| Mar | Élévations latérales | 2 × 15–20 @ RIR 1–2 | 2 × 12–15 @ RIR 1–2 | 1 × 15 @ RIR 3–4 |
| Mar | Triceps | 2 × 12–15 @ RIR 1–2 | 2 × 10–12 @ RIR 1–2 | 1 × 12 @ RIR 3–4 |
| Mar | Oiseau | 2 × 15–20 @ RIR 1–2 | 2 × 12–15 @ RIR 1–2 | 1 × 15 @ RIR 3–4 |
| Mer | Rowing | 2 × 10–12 @ RIR 1–2 | 2 × 8–10 @ RIR 1–2 | 1 × 10 @ RIR 3–4 |
| Jeu | Tractions (poids du corps) | 2 × 6–10 @ RIR 1–2 | 2 × 6–10 @ RIR 1–2 | 1 × 5 @ RIR 3–4 |
| Jeu | Curl marteau | 2 × 12–15 @ RIR 1–2 | 2 × 10–12 @ RIR 1–2 | 1 × 12 @ RIR 3–4 |
| Jeu | Élévations latérales | 2 × 15–20 @ RIR 1–2 | 2 × 12–15 @ RIR 1–2 | 1 × 15 @ RIR 3–4 |
| Jeu | Triceps | 2 × 12–15 @ RIR 1–2 | 2 × 10–12 @ RIR 1–2 | 1 × 12 @ RIR 3–4 |

- **Tractions** : au poids du corps, jamais lestées, de 6 à 10 reps dans tous les blocs (§9.7).
  - Quand toutes tes séries atteignent le haut de la plage à RIR 1–2, le haut monte d'une rep, jusqu'à 12.
  - Au-delà, l'exercice devient plus dur sans lest : tractions tempo (descente en 3 s), puis tempo et pause (1 s menton au-dessus de la barre). Chaque niveau repart à 6–10.
  - Sous 6 reps, pas d'élastique : l'app garde les reps faites et en vise une de plus à la séance suivante. Sur un niveau tempo, elle te ramène au niveau d'avant.
  - Comme tu vas t'alléger, les tractions vont devenir plus faciles : la progression en tient compte toute seule.
- **Deload** : 1 série par exercice, en sèche. Une semaine au maintien que tu placerais sur un deload en donne 2.
- **Leg curl en 3 séries** : c'est le renforcement associé au deadlift prioritaire, tant que l'extension lombaire est désactivée.
- **Triceps** : à la poulie, l'exercice que tu veux. L'app suit les reps et les crans.
- **Progression** (double progression, §9.7) : quand toutes les séries atteignent le haut de la plage au RIR visé, la charge monte d'un cran et les reps repartent du bas de la plage.

---

## 5. Cycle 1, semaine par semaine

**Lecture** : `1 × 5 @ RPE 7,5 + 2 × 5 @ RPE 6,5 | 135 kg → 127,5 kg` veut dire :

- un **top set** de 5 reps à RPE 7,5 (≈ 135 kg) ;
- puis **2 back-offs** de 5 reps à RPE 6,5 (≈ 127,5 kg), recalculées d'après ton top set **réel**.

**Échauffements** (§9.6) : l'app les affiche avant chaque mouvement. Ils ne comptent pas dans les séries.

- **Avant un top set ou un single** : barre × 8–10, puis 40, 55, 70, 80 et 90 % de la première charge de travail, et 95 % avant un single lourd.
- **Avant un créneau Technique ou en deload** (v0.7) : une rampe courte, barre × 8–10, puis 40, 60 et 80 %. Ces séries sont à RPE 6 ou 6,5 : six paliers avant elles, c'était 12 min pour rien. La rampe courte en prend 7 min 30.
- Le deadlift part de 60 kg (la barre avec deux disques de 20 kg).
- Un lift déjà échauffé dans la séance démarre à 55 %.
- Deux paliers à moins de 5 kg d'écart sont fusionnés.
- Le palier à 90 % est la **série témoin** : 1 rep, que tu notes « plus facile », « comme prévu » ou « plus dur ». « Plus facile » ajoute 2,5 % au top set ; « plus dur » l'allège (exemples au §9). Les créneaux Technique, en séries droites, n'en ont pas.
- Entre deux paliers : 1 min, puis 1 min 30 à partir de 65 % de la charge de travail, et 2 min 30 après la série témoin.

Échauffements de S1 :

| Jour | Mouvement (1re charge de travail) | Échauffement |
|---|---|---|
| Lun | Squat high-bar (115 kg) | barre × 8–10 · 45 × 5 · 62,5 × 3 · 80 × 2 · 92,5 × 1 · **102,5 × 1 (témoin)** |
| Lun | Bench compétition (85 kg) | barre × 8–10 · 35 × 5 · 47,5 × 3 · 60 × 2 · 67,5 × 1 · **77,5 × 1 (témoin)** |
| Mar | Bench 2ct (82,5 kg) | barre × 8–10 · 32,5 × 5 · 45 × 3 · 57,5 × 2 · 65 × 1 · **75 × 1 (témoin)** |
| Mer | Deadlift compétition (140 kg) | 60 × 5 · 77,5 × 3 · 97,5 × 2 · 112,5 × 1 · **125 × 1 (témoin)** |
| Mer | Squat pausé 2 s (115 kg) | barre × 8–10 · 45 × 5 · 70 × 3 · 92,5 × 2 |
| Jeu | Bench 2ct (85 kg) | barre × 8–10 · 35 × 5 · 50 × 3 · 67,5 × 2 |
| Sam | Squat compétition (135 kg) | barre × 8–10 · 55 × 5 · 75 × 3 · 95 × 2 · 107,5 × 1 · **122,5 × 1 (témoin)** |
| Sam | Bench compétition (92,5 kg) | barre × 8–10 · 37,5 × 5 · 50 × 3 · 65 × 2 · 75 × 1 · **82,5 × 1 (témoin)** |
| Sam | Deadlift pausé (115 kg) | 60 × 5 · 70 × 3 · 92,5 × 2 |

Le mercredi, le squat pausé vient après le deadlift : le squat n'est pas encore échauffé, il repart de la barre.

**Repos** (§9.8) : chaque série cochée lance le chrono de son repos. Il dépend de la série, de son RPE et du lift.

| Série | Squat, deadlift | Bench |
|---|---|---|
| Top set ou single @ 8,5 (S3) | 5 min | 4 min |
| Top set ou single @ 7,5 ou 8 | 4 min | 3 min 30 |
| Top set @ 7 (lundi et mardi de S1) | 3 min 30 | 3 min |
| Back-off @ 7,5 | 3 min 30 | 3 min |
| Back-off @ 7 ou moins | 3 min | 2 min 30 |
| Technique @ 7 (S7) | 3 min | 2 min 30 |
| Technique @ 6 ou 6,5 | 2 min 30 | 2 min |
| Deload | 2 min | 2 min |

- **Renforcement** : rowing et tractions 2 min ; leg curl, curl marteau et triceps 1 min 30 ; élévations latérales et oiseau 1 min.
- **Changement d'exercice** : 2 min, 1 min entre deux exercices de renforcement.
- Si tu notes un top set « plus facile » ou « plus dur », le repos suit le RPE réel.
- Tu peux choisir des repos courts (× 0,8) ou longs (× 1,2) dans ton profil. Ce sont des cibles : le chrono signale la fin, à toi de repartir.

**Durée des séances** (§14), échauffements et repos compris, en minutes :

| Semaine | Lun | Mar | Mer | Jeu | Sam |
|---|---|---|---|---|---|
| S1 (ACC) | 55 | 34 | 41 | 28 | 54 |
| S2 | 56 | 35 | 41 | 28 | 54 |
| S3 | 56 | 35 | 43 | 28 | 57 |
| S4 (deload) | 28 | 19 | 24 | 18 | 32 |
| S5 (INT) | 46 | 32 | 40 | 27 | 53 |
| S6 | 47 | 33 | 41 | 28 | 54 |
| S7 (singles de contrôle) | 47 | 33 | 44 | 28 | 59 |
| S8 (deload) | 28 | 19 | 24 | 18 | 34 |

Ce sont des estimations à un rythme de référence : 3 h 30 par semaine de charge, 2 h en deload. L'app apprend ton rythme réel au fil des séances et corrige ces durées. Le renforcement est compté ici au milieu de sa plage de reps : l'app, qui part du bas de la plage, annonce jusqu'à 1 min de moins les premières semaines (54 min au lieu de 55 le premier lundi). Avec des repos courts, la semaine de S1 passe de 3 h 32 à 3 h 05 ; avec des repos longs, à 4 h 06.

### Bloc 1 · Accumulation (S1–S3)

#### S1 — Accumulation 1 · Déficit · semaine du 07/12/2026

| Jour | Exercice | Rôle | Prescription | Charges indicatives |
|---|---|---|---|---|
| Lun | Squat high-bar | Volume | 1 × 7 @ RPE 7 + 2 × 7 @ RPE 6 | 115 kg → 107,5 kg (−6,5 %) |
|  | Bench compétition | Volume | 1 × 7 @ RPE 7 + 2 × 7 @ RPE 6 | 85 kg → 80 kg (−5,9 %) |
| Mar | Bench 2ct (pause 2 s) | Modéré | 1 × 6 @ RPE 7 + 1 × 6 @ RPE 6 | 82,5 kg → 77,5 kg (−6,1 %) |
| Mer | Deadlift compétition | Lourd | 1 × 5 @ RPE 7,5 + 3 × 5 @ RPE 6,5 | 140 kg → 132,5 kg (−5,4 %) |
|  | Squat pausé 2 s | Technique | 2 × 4 @ RPE 6 | 115 kg |
| Jeu | Bench 2ct (pause 2 s) | Technique | 2 × 4 @ RPE 6 | 85 kg |
| Sam | Squat compétition | Lourd | 1 × 5 @ RPE 7,5 + 2 × 5 @ RPE 6,5 | 135 kg → 127,5 kg (−5,6 %) |
|  | Bench compétition | Lourd | 1 × 5 @ RPE 7,5 + 2 × 5 @ RPE 6,5 | 92,5 kg → 87,5 kg (−5,4 %) |
|  | Deadlift pausé (2 s sous les genoux) | Technique | 2 × 4 @ RPE 6 | 115 kg |

#### S2 — Accumulation 2 · Déficit · semaine du 14/12/2026

| Jour | Exercice | Rôle | Prescription | Charges indicatives |
|---|---|---|---|---|
| Lun | Squat high-bar | Volume | 1 × 7 @ RPE 7,5 + 2 × 7 @ RPE 6,5 | 117,5 kg → 110 kg (−6,4 %) |
|  | Bench compétition | Volume | 1 × 7 @ RPE 7,5 + 2 × 7 @ RPE 6,5 | 87,5 kg → 82,5 kg (−5,7 %) |
| Mar | Bench 2ct (pause 2 s) | Modéré | 1 × 6 @ RPE 7,5 + 1 × 6 @ RPE 6,5 | 85 kg → 80 kg (−5,9 %) |
| Mer | Deadlift compétition | Lourd | 1 × 5 @ RPE 8 + 3 × 5 @ RPE 7 | 142,5 kg → 135 kg (−5,3 %) |
|  | Squat pausé 2 s | Technique | 2 × 4 @ RPE 6,5 | 117,5 kg |
| Jeu | Bench 2ct (pause 2 s) | Technique | 2 × 4 @ RPE 6,5 | 87,5 kg |
| Sam | Squat compétition | Lourd | 1 × 5 @ RPE 8 + 2 × 5 @ RPE 7 | 137,5 kg → 130 kg (−5,5 %) |
|  | Bench compétition | Lourd | 1 × 5 @ RPE 8 + 2 × 5 @ RPE 7 | 92,5 kg → 87,5 kg (−5,4 %) |
|  | Deadlift pausé (2 s sous les genoux) | Technique | 2 × 4 @ RPE 6,5 | 115 kg |

#### S3 — Accumulation 3 · Déficit · semaine du 21/12/2026

| Jour | Exercice | Rôle | Prescription | Charges indicatives |
|---|---|---|---|---|
| Lun | Squat high-bar | Volume | 1 × 7 @ RPE 8 + 2 × 7 @ RPE 7 | 120 kg → 115 kg (−4,2 %) |
|  | Bench compétition | Volume | 1 × 7 @ RPE 8 + 2 × 7 @ RPE 7 | 87,5 kg → 82,5 kg (−5,7 %) |
| Mar | Bench 2ct (pause 2 s) | Modéré | 1 × 6 @ RPE 8 + 1 × 6 @ RPE 7 | 85 kg → 80 kg (−5,9 %) |
| Mer | Deadlift compétition | Lourd | 1 × 5 @ RPE 8,5 + 3 × 5 @ RPE 7,5 | 145 kg → 137,5 kg (−5,2 %) |
|  | Squat pausé 2 s | Technique | 2 × 4 @ RPE 6,5 | 117,5 kg |
| Jeu | Bench 2ct (pause 2 s) | Technique | 2 × 4 @ RPE 6,5 | 87,5 kg |
| Sam | Squat compétition | Lourd | 1 × 5 @ RPE 8,5 + 2 × 5 @ RPE 7,5 | 140 kg → 132,5 kg (−5,4 %) |
|  | Bench compétition | Lourd | 1 × 5 @ RPE 8,5 + 2 × 5 @ RPE 7,5 | 95 kg → 90 kg (−5,3 %) |
|  | Deadlift pausé (2 s sous les genoux) | Technique | 2 × 4 @ RPE 6,5 | 117,5 kg |

### S4 · Deload (fêtes)

#### S4 — Deload · Déficit · semaine du 28/12/2026

| Jour | Exercice | Rôle | Prescription | Charges indicatives |
|---|---|---|---|---|
| Lun | Squat high-bar | Volume | 2 × 5 @ 90 % de la charge prévue en S-1 (pas de top set) | 107,5 kg |
|  | Bench compétition | Volume | 2 × 5 @ 90 % de la charge prévue en S-1 (pas de top set) | 77,5 kg |
| Mar | Bench 2ct (pause 2 s) | Modéré | 2 × 4 @ 90 % de la charge prévue en S-1 (pas de top set) | 77,5 kg |
| Mer | Deadlift compétition | Lourd | 2 × 3 @ 90 % de la charge prévue en S-1 (pas de top set) | 130 kg |
|  | Squat pausé 2 s | Technique | 2 × 2 @ 90 % de la charge prévue en S-1 (pas de top set) | 105 kg |
| Jeu | Bench 2ct (pause 2 s) | Technique | 2 × 2 @ 90 % de la charge prévue en S-1 (pas de top set) | 77,5 kg |
| Sam | Squat compétition | Lourd | 2 × 3 @ 90 % de la charge prévue en S-1 (pas de top set) | 125 kg |
|  | Bench compétition | Lourd | 2 × 3 @ 90 % de la charge prévue en S-1 (pas de top set) | 85 kg |
|  | Deadlift pausé (2 s sous les genoux) | Technique | 2 × 2 @ 90 % de la charge prévue en S-1 (pas de top set) | 105 kg |

> Deload : 2 séries par exercice, sans top set, à 90 % de la charge prévue la semaine précédente, avec la même fréquence. Le volume (séries × reps) baisse de 55 %, l'intensité de 10 %. Renforcement : 1 série par exercice.

### Bloc 2 · Intensification (S5–S7)

#### S5 — Intensification 1 · Déficit · semaine du 04/01/2027

| Jour | Exercice | Rôle | Prescription | Charges indicatives |
|---|---|---|---|---|
| Lun | Squat high-bar | Volume | 1 × 5 @ RPE 7 + 1 × 5 @ RPE 6 | 122,5 kg → 117,5 kg (−4,1 %) |
|  | Bench compétition | Volume | 1 × 5 @ RPE 7 + 1 × 5 @ RPE 6 | 90 kg → 85 kg (−5,6 %) |
| Mar | Bench 2ct (pause 2 s) | Modéré | 1 × 4 @ RPE 7 + 1 × 4 @ RPE 6 | 90 kg → 85 kg (−5,6 %) |
| Mer | Deadlift compétition | Lourd | 1 × 3 @ RPE 7,5 + 3 × 3 @ RPE 6,5 | 150 kg → 142,5 kg (−5 %) |
|  | Squat pausé 2 s | Technique | 2 × 3 @ RPE 6,5 | 122,5 kg |
| Jeu | Bench 2ct (pause 2 s) | Technique | 2 × 3 @ RPE 6,5 | 90 kg |
| Sam | Squat compétition | Lourd | 1 × 3 @ RPE 7,5 + 2 × 3 @ RPE 6,5 | 145 kg → 137,5 kg (−5,2 %) |
|  | Bench compétition | Lourd | 1 × 3 @ RPE 7,5 + 2 × 3 @ RPE 6,5 | 97,5 kg → 92,5 kg (−5,1 %) |
|  | Deadlift pausé (2 s sous les genoux) | Technique | 2 × 3 @ RPE 6,5 | 120 kg |

#### S6 — Intensification 2 · Déficit · semaine du 11/01/2027

| Jour | Exercice | Rôle | Prescription | Charges indicatives |
|---|---|---|---|---|
| Lun | Squat high-bar | Volume | 1 × 5 @ RPE 7,5 + 1 × 5 @ RPE 6,5 | 125 kg → 117,5 kg (−6 %) |
|  | Bench compétition | Volume | 1 × 5 @ RPE 7,5 + 1 × 5 @ RPE 6,5 | 92,5 kg → 87,5 kg (−5,4 %) |
| Mar | Bench 2ct (pause 2 s) | Modéré | 1 × 4 @ RPE 7,5 + 1 × 4 @ RPE 6,5 | 90 kg → 85 kg (−5,6 %) |
| Mer | Deadlift compétition | Lourd | 1 × 3 @ RPE 8 + 3 × 3 @ RPE 7 | 152,5 kg → 145 kg (−4,9 %) |
|  | Squat pausé 2 s | Technique | 2 × 3 @ RPE 7 | 125 kg |
| Jeu | Bench 2ct (pause 2 s) | Technique | 2 × 3 @ RPE 7 | 92,5 kg |
| Sam | Squat compétition | Lourd | 1 × 3 @ RPE 8 + 2 × 3 @ RPE 7 | 147,5 kg → 140 kg (−5,1 %) |
|  | Bench compétition | Lourd | 1 × 3 @ RPE 8 + 2 × 3 @ RPE 7 | 100 kg → 95 kg (−5 %) |
|  | Deadlift pausé (2 s sous les genoux) | Technique | 2 × 3 @ RPE 7 | 122,5 kg |

#### S7 — Intensification 3 · Déficit · semaine du 18/01/2027

| Jour | Exercice | Rôle | Prescription | Charges indicatives |
|---|---|---|---|---|
| Lun | Squat high-bar | Volume | 1 × 5 @ RPE 8 + 1 × 5 @ RPE 7 | 127,5 kg → 120 kg (−5,9 %) |
|  | Bench compétition | Volume | 1 × 5 @ RPE 8 + 1 × 5 @ RPE 7 | 92,5 kg → 87,5 kg (−5,4 %) |
| Mar | Bench 2ct (pause 2 s) | Modéré | 1 × 4 @ RPE 8 + 1 × 4 @ RPE 7 | 92,5 kg → 87,5 kg (−5,4 %) |
| Mer | Deadlift compétition | Lourd | 1 × 1 @ RPE 8 (single de contrôle) + 3 × 3 @ RPE 7,5 | 162,5 kg → 147,5 kg (−9,2 %) |
|  | Squat pausé 2 s | Technique | 2 × 3 @ RPE 7 | 125 kg |
| Jeu | Bench 2ct (pause 2 s) | Technique | 2 × 3 @ RPE 7 | 92,5 kg |
| Sam | Squat compétition | Lourd | 1 × 1 @ RPE 8 (single de contrôle) + 2 × 3 @ RPE 7,5 | 157,5 kg → 142,5 kg (−9,5 %) |
|  | Bench compétition | Lourd | 1 × 1 @ RPE 8 (single de contrôle) + 2 × 3 @ RPE 7,5 | 107,5 kg → 97,5 kg (−9,3 %) |
|  | Deadlift pausé (2 s sous les genoux) | Technique | 2 × 3 @ RPE 7 | 122,5 kg |

> **S7, singles de contrôle** : mercredi pour le deadlift, samedi pour le squat et le bench. Les back-offs restent celles d'une semaine normale. L'app met ton e1RM à jour avec ces singles, et tout le cycle 2 est calculé à partir de là.
>
> Avant un single, l'échauffement ajoute un palier à 95 % :
>
> - deadlift 162,5 kg : 65 × 5 · 90 × 3 · 112,5 × 2 · 130 × 1 · **145 × 1 (témoin)** · 155 × 1 ;
> - squat 157,5 kg : barre × 8–10 · 62,5 × 5 · 87,5 × 3 · 110 × 2 · 125 × 1 · **142,5 × 1 (témoin)** · 150 × 1 ;
> - bench 107,5 kg : barre × 8–10 · 42,5 × 5 · 60 × 3 · 75 × 2 · 85 × 1 · **97,5 × 1 (témoin)** · 102,5 × 1.

### S8 · Deload et bilan du cycle 1

#### S8 — Deload · Déficit · semaine du 25/01/2027

| Jour | Exercice | Rôle | Prescription | Charges indicatives |
|---|---|---|---|---|
| Lun | Squat high-bar | Volume | 2 × 3 @ 90 % de la charge prévue en S-1 (pas de top set) | 115 kg |
|  | Bench compétition | Volume | 2 × 3 @ 90 % de la charge prévue en S-1 (pas de top set) | 82,5 kg |
| Mar | Bench 2ct (pause 2 s) | Modéré | 2 × 2 @ 90 % de la charge prévue en S-1 (pas de top set) | 82,5 kg |
| Mer | Deadlift compétition | Lourd | 2 × 2 @ 90 % de la charge prévue en S-1 (pas de top set) | 140 kg |
|  | Squat pausé 2 s | Technique | 2 × 2 @ 90 % de la charge prévue en S-1 (pas de top set) | 112,5 kg |
| Jeu | Bench 2ct (pause 2 s) | Technique | 2 × 2 @ 90 % de la charge prévue en S-1 (pas de top set) | 82,5 kg |
| Sam | Squat compétition | Lourd | 2 × 2 @ 90 % de la charge prévue en S-1 (pas de top set) | 135 kg |
|  | Bench compétition | Lourd | 2 × 2 @ 90 % de la charge prévue en S-1 (pas de top set) | 92,5 kg |
|  | Deadlift pausé (2 s sous les genoux) | Technique | 2 × 2 @ 90 % de la charge prévue en S-1 (pas de top set) | 110 kg |

> **Bilan** (§12.3) : ce que l'app affiche.
>
> - **Tes e1RM avec leur fourchette**, et leur progression par rapport à l'attendu. Par exemple, si tout a été « comme prévu » : squat 170,9 ± 2,6 kg, bench 115,6 ± 1,8 kg, deadlift 175,9 ± 2,2 kg.
> - **Ton poids** : moyenne des 7 derniers jours, vitesse de perte, et statut de la sèche (normale ou agressive, §8).
> - **La fatigue et les douleurs** du cycle.
> - **Les variantes** qui changent au cycle 2.
>
> L'app ne te propose ni d'arrêter la sèche ni de faire un diet break : c'est toi qui décides (§8.5). Si ton poids ne suit pas la phase déclarée (stable alors que tu es en sèche, par exemple), c'est une simple note.

---

## 6. Cycle 2 (S9–S16) : ce qui change

**Une seule rotation : le deadlift pausé du samedi devient un deadlift en déficit (3–5 cm).**

- **Pourquoi celui-là** : c'est le créneau de ton lift prioritaire, et la variante est en place depuis un cycle. Son score de rotation vaut 2, le seuil (§5.6). Les autres variantes n'ont qu'un point : elles restent en place pour que tu continues à progresser dessus. Le déficit se fait avec ton matériel : debout sur des disques.
- **Ce qu'il travaille** : le décollage et la position de départ, sur une amplitude plus grande. Ce sont des points qui limitent souvent un deadlift conventionnel en retard sur le squat.
- **Une variante nouvelle démarre plus bas** : RPE −0,5 pendant son premier bloc, avec un plancher à 6, le temps d'apprendre le mouvement et son ratio au deadlift (§5.6).

| Sem. | Bloc | Deadlift en déficit (samedi, Technique) | Charge indicative |
|---|---|---|---|
| S9 | Accumulation 1 | 2 × 4 @ RPE 6 | 127,5 kg |
| S10 | Accumulation 2 | 2 × 4 @ RPE 6 (6,5 − 0,5) | 127,5 kg |
| S11 | Accumulation 3 | 2 × 4 @ RPE 6 (6,5 − 0,5) | 127,5 kg |
| S12 | Deload | 2 × 2 @ 90 % de la charge prévue en S-1 (pas de top set) | 117,5 kg |
| S13 | Intensification 1 | 2 × 3 @ RPE 6,5 | 135 kg |
| S14 | Intensification 2 | 2 × 3 @ RPE 7 | 135 kg |
| S15 | Intensification 3 | 2 × 3 @ RPE 7 | 135 kg |
| S16 | Deload | 2 × 2 @ 90 % de la charge prévue en S-1 (pas de top set) | 122,5 kg |

Le deload de S12 se calcule sur la vague du bloc (S11 à RPE 6,5, soit 130 kg), pas sur le RPE réduit de la variante nouvelle : d'où 117,5 kg.

**Tout le reste est identique** au cycle 1 : mêmes séries, mêmes RPE, singles de contrôle en S15. Les charges seront recalculées avec tes e1RM de fin de cycle 1.

**Si tu décides d'arrêter la sèche**, au bilan de S8 ou à un autre moment, tu changes la phase dans l'app. Elle s'applique dès le lundi suivant ; le bloc en cours garde sa vague jusqu'à son deload (§7.3). Ensuite, la structure reste la même, mais au maintien :

- un peu plus de séries (par exemple 10 séries de squat par semaine au lieu de 8) ;
- 3 séries de renforcement en accumulation ;
- un RPE qui peut monter jusqu'à 9 en intensification ;
- une accumulation plus longue (5 semaines pour un intermédiaire) ;
- en accumulation, la série en plus du deadlift prioritaire passe sur le deadlift pausé du samedi (4 séries), car le deadlift du mercredi est déjà à 4 ;
- pendant 2 semaines, ton e1RM se recale plus vite (α = 0,6), car la force remonte souvent vite à la sortie d'une sèche (§8.5).

Tous les cycles, phase par phase, sont dans [cycles.md](./cycles.md).

---

## 7. Volume hebdomadaire (séries de travail des principaux)

| Semaine | Bloc | Squat | Bench | Deadlift |
|---|---|---|---|---|
| S1 | Accumulation 1 | 8 | 10 | 6 |
| S2 | Accumulation 2 | 8 | 10 | 6 |
| S3 | Accumulation 3 | 8 | 10 | 6 |
| S4 | Deload | 6 | 8 | 4 |
| S5 | Intensification 1 | 7 | 9 | 6 |
| S6 | Intensification 2 | 7 | 9 | 6 |
| S7 | Intensification 3 | 7 | 9 | 6 |
| S8 | Deload | 6 | 8 | 4 |
| S9 | Accumulation 1 | 8 | 10 | 6 |
| S10 | Accumulation 2 | 8 | 10 | 6 |
| S11 | Accumulation 3 | 8 | 10 | 6 |
| S12 | Deload | 6 | 8 | 4 |
| S13 | Intensification 1 | 7 | 9 | 6 |
| S14 | Intensification 2 | 7 | 9 | 6 |
| S15 | Intensification 3 | 7 | 9 | 6 |
| S16 | Deload | 6 | 8 | 4 |

**Lecture** :

- Le volume reste stable, dans la plage prévue pour une sèche : squat 6–10, bench 8–12 et deadlift 4–6 séries par semaine.
- Le 6 au deadlift vient du statut prioritaire.
- Les deloads coupent 43 à 55 % du volume (séries × reps), car les reps baissent aussi.

---

## 8. Poids et catégorie

Projection à −0,5 %/sem., toutes les semaines en déficit :

| Fin de | Phase | Poids projeté |
|---|---|---|
| S3 (27/12) | Déficit | 81,1 kg |
| S4 (03/01) | Déficit | 80,7 kg |
| S8 (31/01), bilan du cycle 1 | Déficit | 79,1 kg |
| S12 (28/02) | Déficit | 77,5 kg |
| S16 (28/03), bilan du cycle 2 | Déficit | 76,0 kg |

- **Ce que l'app mesure** (§8.3) : la moyenne de tes pesées du matin sur 7 jours, avec 4 pesées au moins, et sa vitesse d'une semaine à l'autre. Sur une seule semaine, la vitesse est trop bruitée pour classer ta sèche : le classement se fait sur 2 semaines.
- **Sèche agressive** (§8.2) : plus de 0,75 %/sem. (≈ 0,6 kg) sur 2 semaines. Dès la semaine suivante : une série de moins sur les créneaux Volume et Modéré, RPE max −0,5, et pas de progression prévue tant que ça dure. Le classement est levé au début d'un bloc.
- **Garde-fou F4** : plus de 1 %/sem. (≈ 0,8 kg) 2 semaines de suite, ou plus de 1,5 % en une semaine. C'est un signal de fatigue, qui compte double en sèche.
- **La −83 n'impose rien pour l'instant** : tu es déjà sous la limite.
- **Ce que disent les chiffres** (la décision reste la tienne) :
  - au bilan du cycle 1, fin janvier, tu seras vers 79 kg ; à la fin du cycle 2, vers 76 kg, à 7 kg sous la limite de 83 kg ;
  - plus on concourt loin sous la limite de sa catégorie, plus on laisse de force de côté ;
  - si tu vises la −83 en compétition, une option est d'arrêter la sèche avant, puis de remonter lentement (maintien, puis léger surplus) vers 82–83 kg ;
  - le moteur ne propose rien : il affiche ton poids, ta vitesse et ces repères, et applique la phase que tu choisis.

---

## 9. Ce que l'app fera en pratique

**La séance, en trois gestes** (v0.7)

- **Tu ouvres l'app : elle est sur la séance du jour.** Pas de bouton « commencer » : la séance démarre à ta première série cochée.
- **En bas de l'écran, la prochaine série** : exercice, charge, reps, RPE prévu et disques par côté, avec une grande coche. Tu coches quand la série est faite au RPE prévu.
- **La coche lance le chrono du repos** prescrit, puis affiche la série suivante. À la fin du repos, le téléphone sonne, et vibre s'il le peut.

« Autre RPE », à côté de la coche, sert quand un top set était plus facile, plus dur ou raté : c'est ce retour qui fait bouger tes charges (exemples plus bas). Après 6 top sets « comme prévu » de suite sur un lift, l'app te le rappelle.

**Check-in et série témoin**

Exemple : S1, samedi. Le squat est prévu à 5 @ 7,5 = 135 kg, avec 2 back-offs à 127,5 kg ; sa série témoin est 122,5 × 1.

| Ta note (facultative) | Série témoin du squat | Squat du jour |
|---|---|---|
| Aucune, 3 ou 4 | « comme prévu », ou pas de réponse | 5 @ 7,5 = 135 kg + 2 × 5 @ 6,5 = 127,5 kg |
| 2 (Orange) | « comme prévu » | 5 @ 7 = 132,5 kg + 1 × 5 @ 6 = 125 kg : RPE −0,5 et une série de moins |
| 2 (Orange) | « plus facile » | Normal, et +2,5 % : 137,5 kg + 2 × 5 @ 6,5 = 130 kg |
| 5 (Vert +) | « comme prévu » | 5 @ 8 = 137,5 kg + 2 × 5 @ 6,5 = 127,5 kg : top set à +0,5 RPE |
| 5 (Vert +) | « plus dur » | Orange : 5 @ 7 = 132,5 kg + 1 × 5 @ 6 = 125 kg |
| 1 (Rouge) | — | 5 @ 7 = 132,5 kg + 1 × 5 @ 6 = 125 kg : RPE 7 au plus, séries au plancher |

- **La série témoin prime sur la note**, mouvement par mouvement : le jour où ton squat est « plus facile », le bench garde la zone de ta note, jusqu'à sa propre série témoin.
- **Zone Rouge** : le renforcement perd aussi une série. Un lundi, l'app propose en plus d'échanger la séance avec la plus légère de la semaine (le jeudi).
- **Les bonus** (Vert +, témoin « plus facile ») ne jouent qu'en semaine de charge, jamais en deload, ni sur un lift en douleur. Vert + ne joue pas non plus en sèche agressive.
- **Top set fait à la charge du bonus** : si tu valides 137,5 kg « comme prévu », c'est une vraie mesure, et ton e1RM de squat passe de 170 à 170,8.

**Top set plus dur que prévu**

- S2, samedi : le squat est prévu à 5 @ 8 = 137,5 kg, mais tu le notes à **RPE 9**.
- e1RM du jour = 137,5 / 0,837 = 164,3 → back-off recalculée à 5 @ 7 = **127,5 kg**, et une seule back-off au lieu de 2 (§10.3).

**C'est trop simple**

- S1, samedi : le squat est prévu à 5 @ 7,5 = 135 kg, et tu le trouves beaucoup trop léger. Tape « plus facile », puis réponds à « de combien ? » :

| Ta réponse | RPE retenu | e1RM du squat après la séance | Squat du samedi de S2 (5 @ 8) |
|---|---|---|---|
| Comme prévu | 7,5 | 170 (+0,1 % de progression prévue) | 137,5 kg, back-offs 130 kg |
| Plus facile, 1 rep (ou pas de réponse) | 6,5 | 171,8 | 140 kg, back-offs 132,5 kg |
| Plus facile, 2 reps | 5,5 | 173,9 | 140 kg, back-offs 132,5 kg |
| Plus facile, 3 ou plus | 4,5 | 176,7 (écart de +9,8 %, confirmé par ta réponse) | **142,5 kg**, back-offs 135 kg |

- Les back-offs du jour même passent de 127,5 à 132,5 kg : elles restent sous le top set (INV-05), et jamais de série en plus.
- Si le top set de squat suivant est encore « plus facile », la tendance accélère le recalage (α = 0,6 au lieu de 0,4), même pour un gros écart. Dans les simulations, un e1RM de départ trop bas de 12 % est rattrapé en 3 semaines.
- La série témoin peut le voir avant même le top set (exemple plus haut). Les autres leviers, comme le deload repoussé, sont dans l'[audit v0.5](./audit-v05.md#7-progresser-plus-vite-quand-cest-trop-simple).

**Fourchette de l'e1RM**

- **Au départ**, l'app affiche squat 170 ± 5,1 kg : ± 3 %, l'incertitude d'un e1RM déclaré (§11.9).
- **Chaque top set la resserre.** Après S3, si tout est « comme prévu » : squat ± 2,0 kg (2 top sets par semaine), bench ± 1,4 kg (3 par semaine), deadlift ± 2,4 kg (1 par semaine).
- **Qui fixe l'e1RM.** Le filtre de Kalman prend la main dès que 20 top sets ont été jugés, soit au 21e, le mardi de S5 (6 top sets par semaine). Il faut aussi que tes validations ne soient pas « comme prévu » à plus de 95 %. Dans les simulations, ce fonctionnement (le filtre quand tes retours sont informatifs, la règle de la v0.5 sinon) réduit de 15 % l'erreur de suivi de l'e1RM réel.
- **Si tu valides tout « comme prévu »**, le moteur garde exactement la règle de la v0.5, et la fourchette sert seulement à l'affichage.
- **Au bilan**, la projection du cycle suivant est donnée à 80 % : par exemple, squat 171,9 kg, entre 167,4 et 176,4, après les 6 semaines de charge du cycle 2.

**Single de contrôle en S7**

- Squat prévu : 157,5 kg @ RPE 8.
- Ton e1RM prévu à ce moment : 170,9 kg (170 plus la progression attendue de 5 semaines de charge).
- Noté à **RPE 7** : e1RM du jour = 176,6 → e1RM lissé à **174,3 kg** (α = 0,6). Le top set de squat de S9 passe de 137,5 à **140 kg**.
- Noté à **RPE 9** : e1RM du jour = 164,9 → e1RM lissé à **167,3 kg**. Le top set de S9 descend de 137,5 à **135 kg**.
- Ces chiffres suivent la règle de la v0.5, celle qui s'applique quand tout le reste a été « comme prévu ». Si le filtre a pris la main, le recalage dépend de la précision de tes validations précédentes.

**Sèche qui va trop vite**

- Ton poids baisse de 1,2 %/sem. pendant 2 semaines : la sèche est classée agressive et le signal F4 s'allume.
- Dès la semaine suivante : une série de moins sur les créneaux Volume et Modéré, RPE max −0,5.
- Si tes e1RM de squat et de bench perdent aussi 3 % (signal F1) : en sèche, F1 et F4 comptent double, le score vaut 4, donc **deload réactif** la semaine suivante. Sans compétition, le bloc est simplement prolongé d'une semaine.
- L'app ne te propose ni de remonter les calories ni de diet break. Elle t'affiche la vitesse de perte et le statut de la sèche ; la décision t'appartient (§8.5).

**Tout va bien : deload flexible**

- De S9 à S11 : aucun signal de fatigue, top sets comme prévu ou plus faciles, forme moyenne bonne, aucun e1RM en baisse.
- L'app propose de **repousser le deload de S12 d'une semaine**. S12 reprend alors S11 (squat 5 @ 8,5 = 140 kg), et le deload passe en S13.
- La limite reste de 4 semaines de charge d'affilée en sèche (INV-08).

**Variante qui stagne**

- Fin du cycle 2 : plusieurs variantes atteignent 2 cycles en place (score 2).
- Pour un intermédiaire, le moteur n'en change qu'une : celle qui a le moins progressé. Par exemple, le bench 2ct du mardi passe en prise serrée.

**Douleur à l'épaule au bench**

- S1, samedi : 5/10 au bench. L'exercice s'arrête, et la zone « épaule » devient active (§12.4).
- S2 :
  - le bench du lundi et du samedi devient du **bench prise serrée**, le substitut qui se fait à la barre seule ;
  - ces créneaux passent à RPE 7 au plus, avec une série de moins : lundi 7 @ 7 = 80 kg + 1 × 7 @ 6 = 75 kg, samedi 5 @ 7 = 85 kg + 1 × 5 @ 6 = 80 kg ;
  - le bench 2ct du mardi reste, à 6 @ 7 = 82,5 kg + 1 × 6 @ 6 = 77,5 kg : il est déjà au plancher de 2 séries.
- Retour quand la douleur reste sous 3/10 pendant 2 séances : le bench de compétition revient, et son plafond de RPE remonte de 0,5 par semaine (7,5, puis 8, puis 8,5).
- 4/10 ou plus deux séances de suite : signal de fatigue F6. 7/10 ou plus, ou une douleur qui dure plus de 2 semaines : l'app te conseille de consulter un professionnel de santé.

---

## 10. Le jour où tu fixes une compétition

- Le planificateur construit la préparation à rebours depuis la date : blocs, mock meet à J-21, ouvertures, tentatives en direct et échauffement du jour J. Voir l'[exemple de préparation sur 16 semaines](./exemple-competition.md).
- Idéalement, garde au moins 12 semaines de prépa.
- **Pesée** : l'app projette ton poids à J-7 et le compare à la cible de 84,2 kg pour la −83 (limite + 1,5 %, pour une pesée 2 h avant). Elle te rappelle aussi qu'une sèche se termine au mieux à J-28, et à J-14 au plus tard, car la Réalisation se fait mieux au maintien. Ce sont des informations : la phase ne change que si tu la changes.
- Le cycle en cours se termine proprement avant le début de la prépa.
