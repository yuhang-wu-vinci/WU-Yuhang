# Blocs et templates prêts à l'emploi (exemple : S 170 / B 115 / D 175)

> Ce document montre **tous les blocs du moteur**, avec leurs templates de séance et les charges calculées à partir des e1RM. Les chiffres sont générés par le [moteur de référence](./reference/engine.js) à partir des règles de la [spécification](./specification.md) (v0.7), sans retouche à la main. Les mêmes blocs, assemblés en cycles complets avec ton lift prioritaire, sont dans [cycles.md](./cycles.md).
>
> **Hypothèses** : e1RM squat 170, bench 115, deadlift 175 · phase **maintien** (les différences en déficit et en surplus sont au §6) · niveau intermédiaire · disques de 1,25 kg, donc sauts de 2,5 kg · e1RM supposés constants pour la lisibilité (en vrai, ils bougent à chaque validation, §8).

---

## 1. Le principe : template + bloc + e1RM = charges

| Brique | Ce qu'elle décide | Exemple |
|---|---|---|
| **Template** | Les jours, les exercices et le rôle de chaque créneau | Samedi : squat compétition, rôle Lourd |
| **Bloc** | Les reps par rôle, la vague de RPE semaine après semaine, le nombre de séries selon la phase | Accumulation, semaine 1 : 5 reps, top set à RPE 7, 3 back-offs |
| **e1RM** | La charge | 170 × %(5 reps ; RPE 7) = 170 × 78,6 % = 133,6 → **132,5 kg** |

La charge n'est **jamais figée à l'avance** : le moteur la recalcule à chaque séance avec l'e1RM à jour. L'athlète n'a rien à saisir : il valide ses séries, et l'app s'occupe du reste (§8).

**Ta technique est la bonne base.** Des templates prêts dont les charges sortent de l'e1RM, c'est le principe de l'autorégulation par RPE popularisée par Mike Tuchscherer (Reactive Training Systems), que reprennent la plupart des apps de powerlifting. Trois ajouts la rendent meilleure que des pourcentages fixes :

1. **e1RM vivant** : recalculé à chaque top set, au lieu d'un 1RM testé une fois et vite périmé ;
2. **RPE cible** : la charge du jour suit la forme du jour (back-offs recalculées après le top set) ;
3. **progression prévue, corrigée et apprise** : l'app fait progresser toute seule, les boutons « plus facile », « plus dur » et « raté » corrigent chaque semaine, et le moteur apprend ta vitesse réelle à chaque fin de cycle (voir [progression.md](./progression.md)).

## 2. Les e1RM de départ (variantes comprises)

| Exercice | Ratio | e1RM |
|---|---|---|
| Squat compétition (low-bar) | 1 | **170** |
| Squat high-bar | 0,92 | 156,4 |
| Squat pausé 2 s | 0,87 | 147,9 |
| Bench compétition | 1 | **115** |
| Bench 2ct (pause 2 s) | 0,95 | 109,3 |
| Deadlift compétition (conventionnel) | 1 | **175** |
| Deadlift pausé (sous les genoux) | 0,83 | 145,3 |
| Deadlift en déficit (variante de rotation) | 0,92 | 161 |

- Les ratios sont des points de départ. Chaque top set de variante validé « plus facile », « plus dur » ou « raté » corrige l'e1RM du lift (50 % de l'écart) et, si le mouvement de compétition a une donnée de moins de 14 jours, le ratio lui-même (un quart de l'écart), sans sortir de sa plage (§11.4 de la spec, v0.5).
- **Lift prioritaire proposé : le deadlift.** D/S = 175 / 170 = 1,03, sous la plage de référence (1,05–1,25) ; B/S = 115 / 170 = 0,68 est dans la sienne (0,60–0,75). La priorité ajoute 1 série par semaine sur le premier créneau du deadlift qui n'est pas déjà à 4 séries (Lourd, puis Volume, Modéré, Technique), et 1 série sur le leg curl. Pour rester génériques, les tableaux de ce document sont **sans** lift prioritaire ; tes cycles avec la priorité sont dans [cycles.md](./cycles.md).

## 3. Les templates prêts à l'emploi

L'app choisit le template d'après les jours disponibles déclarés à l'inscription. Les trois templates utilisent les **mêmes créneaux** (exercice + rôle) : les tableaux de charges du §4 valent donc pour les trois.

### 5 jours (ta structure)

| Jour | Mouvements principaux (rôle) | Renforcement |
|---|---|---|
| Lun | Squat high-bar (Volume) · Bench compétition (Volume) | Rowing buste appuyé, Leg curl |
| Mar | Bench 2ct (pause 2 s) (Modéré) | Curl marteau, Élévations latérales, Triceps, Oiseau |
| Mer | Deadlift compétition (Lourd) · Squat pausé 2 s (Technique) | Rowing |
| Jeu | Bench 2ct (pause 2 s) (Technique) | Tractions, Curl marteau, Élévations latérales, Triceps |
| Sam | Squat compétition (Lourd) · Bench compétition (Lourd) · Deadlift pausé (sous les genoux) (Technique) | — |

Fréquence : squat 3×, bench 4×, deadlift 2× par semaine.

### 4 jours (le jeudi technique disparaît, la séance du mercredi passe au jeudi)

| Jour | Mouvements principaux (rôle) | Renforcement |
|---|---|---|
| Lun | Squat high-bar (Volume) · Bench compétition (Volume) | Rowing buste appuyé, Leg curl |
| Mar | Bench 2ct (pause 2 s) (Modéré) | Tractions, Curl marteau, Élévations latérales, Triceps |
| Jeu | Deadlift compétition (Lourd) · Squat pausé 2 s (Technique) | Rowing, Oiseau |
| Sam | Squat compétition (Lourd) · Bench compétition (Lourd) · Deadlift pausé (sous les genoux) (Technique) | — |

Fréquence : squat 3×, bench 3×, deadlift 2× par semaine.

### 3 jours

| Jour | Mouvements principaux (rôle) | Renforcement |
|---|---|---|
| Lun | Squat compétition (Lourd) · Bench compétition (Volume) · Deadlift pausé (sous les genoux) (Technique) | Rowing buste appuyé |
| Mer | Deadlift compétition (Lourd) · Bench 2ct (pause 2 s) (Modéré) · Squat pausé 2 s (Technique) | Tractions, Leg curl |
| Ven | Bench compétition (Lourd) · Squat high-bar (Volume) | Triceps, Élévations latérales, Curl marteau |

Fréquence : squat 3×, bench 3×, deadlift 2× par semaine. Les séances sont plus longues : 7 à 10 séries de principaux.

Les trois templates respectent les règles du moteur :

- pas deux créneaux Lourd sur le même lift dans une séance ;
- jamais squat Lourd et deadlift Lourd le même jour (INV-07) ;
- au moins 48 h entre deux séances lourdes d'un même lift.

---

## 4. Les blocs, semaine par semaine

**Lecture des cellules** : `5 @ 7 · **132,5** → 125` signifie :

- un **top set** de 5 reps à RPE 7, à 132,5 kg ;
- puis les **back-offs** (nombre de séries dans la colonne « Séries ») avec les mêmes reps, à RPE 6 et 125 kg.

Les back-offs sont recalculées d'après le top set réellement validé. Comme elles partent du top set arrondi à 2,5 kg, elles peuvent stagner, voire reculer d'un cran, d'une semaine à l'autre : c'est normal. Une cellule sans flèche (`4 @ 6 · 115`) correspond à des séries droites, toutes à la même charge.

### 4.1 Calibration : pas de semaine perdue

**Par défaut, aucune semaine n'est ajoutée.** Pour un nouvel athlète, les **2 premières semaines du premier bloc** servent de calibration :

- chaque top set validé pèse plus dans l'e1RM (α = 0,6 au lieu de 0,4), qui se recale donc plus vite ;
- la vague RPE commence bas (top sets à RPE 7 en maintien), donc ces semaines sont prudentes par construction.

**Semaine d'introduction (CALIB), en option** : seulement si l'e1RM est incertain (vieux max, reprise après plusieurs semaines d'arrêt). Elle **remplace** la 1re semaine du premier bloc : le plan ne s'allonge pas, et le bloc reprend à sa semaine 2. Les top sets sont à RPE 7 au plus, avec moins de séries. La prudence vient du RPE cible, pas d'une charge minorée en cachette : le RPE affiché correspond toujours à la charge, sinon « plus facile » ferait baisser l'e1RM.

| Créneau | Prescription | Charges |
|---|---|---|
| Squat compétition · Lourd | 1 × 5 @ RPE 7 + 2 × 5 @ RPE 6 | 132,5 kg → 125 kg |
| Squat high-bar · Volume | 1 × 6 @ RPE 6,5 + 2 × 6 @ RPE 6 | 117,5 kg → 112,5 kg |
| Squat pausé 2 s · Technique | 2 × 4 @ RPE 6 | 115 kg |
| Bench compétition · Lourd | 1 × 5 @ RPE 7 + 2 × 5 @ RPE 6 | 90 kg → 85 kg |
| Bench compétition · Volume | 1 × 6 @ RPE 6,5 + 2 × 6 @ RPE 6 | 87,5 kg → 85 kg |
| Bench 2ct (pause 2 s) · Modéré | 1 × 5 @ RPE 6,5 + 1 × 5 @ RPE 6 | 85 kg → 82,5 kg |
| Bench 2ct (pause 2 s) · Technique | 2 × 4 @ RPE 6 | 85 kg |
| Deadlift compétition · Lourd | 1 × 5 @ RPE 7 + 2 × 5 @ RPE 6 | 137,5 kg → 130 kg |
| Deadlift pausé (sous les genoux) · Technique | 2 × 4 @ RPE 6 | 115 kg |

### 4.2 Accumulation (ACC, 3 à 6 semaines selon le plan, ici 4)

**But** : hypertrophie, capacité de travail, technique. Reps hautes, RPE modéré, volume maximal.

RPE du top set : Lourd 7 / 7,5 / 8 / 8,5 · Volume et Modéré 6,5 / 7 / 7,5 / 8 · Technique 6 / 6 / 6,5 / 6,5. Le bloc finit toujours à son plafond : s'il dure 3 ou 5 semaines selon le plan, la vague est recalculée.

| Créneau | Jour (5 j · 4 j · 3 j) | Séries | S1 | S2 | S3 | S4 |
|---|---|---|---|---|---|---|
| Squat compétition · Lourd | Sam · Sam · Lun | 1 × 5 + 3 × 5 | 5 @ 7 · **132,5** → 125 | 5 @ 7,5 · **135** → 127,5 | 5 @ 8 · **137,5** → 130 | 5 @ 8,5 · **140** → 132,5 |
| Squat high-bar · Volume | Lun · Lun · Ven | 1 × 7 + 2 × 7 | 7 @ 6,5 · **112,5** → 107,5 | 7 @ 7 · **115** → 107,5 | 7 @ 7,5 · **117,5** → 110 | 7 @ 8 · **120** → 115 |
| Squat pausé 2 s · Technique | Mer · Jeu · Mer | 3 × 4 | 4 @ 6 · 115 | 4 @ 6 · 115 | 4 @ 6,5 · 117,5 | 4 @ 6,5 · 117,5 |
| Bench compétition · Lourd | Sam · Sam · Ven | 1 × 5 + 3 × 5 | 5 @ 7 · **90** → 85 | 5 @ 7,5 · **92,5** → 87,5 | 5 @ 8 · **92,5** → 87,5 | 5 @ 8,5 · **95** → 90 |
| Bench compétition · Volume | Lun · Lun · Lun | 1 × 7 + 2 × 7 | 7 @ 6,5 · **82,5** → 80 | 7 @ 7 · **85** → 80 | 7 @ 7,5 · **87,5** → 82,5 | 7 @ 8 · **87,5** → 82,5 |
| Bench 2ct (pause 2 s) · Modéré | Mar · Mar · Mer | 1 × 6 + 2 × 6 | 6 @ 6,5 · **82,5** → 80 | 6 @ 7 · **82,5** → 77,5 | 6 @ 7,5 · **85** → 80 | 6 @ 8 · **85** → 80 |
| Bench 2ct (pause 2 s) · Technique | Jeu · — · — | 3 × 4 | 4 @ 6 · 85 | 4 @ 6 · 85 | 4 @ 6,5 · 87,5 | 4 @ 6,5 · 87,5 |
| Deadlift compétition · Lourd | Mer · Jeu · Mer | 1 × 5 + 3 × 5 | 5 @ 7 · **137,5** → 130 | 5 @ 7,5 · **140** → 132,5 | 5 @ 8 · **142,5** → 135 | 5 @ 8,5 · **145** → 137,5 |
| Deadlift pausé (sous les genoux) · Technique | Sam · Sam · Lun | 3 × 4 | 4 @ 6 · 115 | 4 @ 6 · 115 | 4 @ 6,5 · 115 | 4 @ 6,5 · 115 |

Séries par semaine (squat / bench / deadlift) : 5 jours : 10 / 13 / 7 · 4 jours : 10 / 10 / 7 · 3 jours : 10 / 10 / 7.

### 4.3 Transmutation (TRANS, ici 3 semaines)

**But** : convertir le volume en force. Reps intermédiaires, RPE plus haut. Ce bloc sert surtout en prépa de compétition, entre l'accumulation et l'intensification.

RPE du top set : Lourd 8 / 8,5 / 9 · Volume et Modéré 7,5 / 8 / 8,5 · Technique 6 / 6,5 / 6,5.

| Créneau | Jour (5 j · 4 j · 3 j) | Séries | S1 | S2 | S3 |
|---|---|---|---|---|---|
| Squat compétition · Lourd | Sam · Sam · Lun | 1 × 4 + 3 × 4 | 4 @ 8 · **142,5** → 135 | 4 @ 8,5 · **145** → 137,5 | 4 @ 9 · **147,5** → 140 |
| Squat high-bar · Volume | Lun · Lun · Ven | 1 × 6 + 2 × 6 | 6 @ 7,5 · **120** → 115 | 6 @ 8 · **122,5** → 117,5 | 6 @ 8,5 · **125** → 117,5 |
| Squat pausé 2 s · Technique | Mer · Jeu · Mer | 2 × 3 | 3 @ 6 · 120 | 3 @ 6,5 · 122,5 | 3 @ 6,5 · 122,5 |
| Bench compétition · Lourd | Sam · Sam · Ven | 1 × 4 + 3 × 4 | 4 @ 8 · **97,5** → 92,5 | 4 @ 8,5 · **97,5** → 92,5 | 4 @ 9 · **100** → 95 |
| Bench compétition · Volume | Lun · Lun · Lun | 1 × 6 + 2 × 6 | 6 @ 7,5 · **90** → 85 | 6 @ 8 · **90** → 85 | 6 @ 8,5 · **92,5** → 87,5 |
| Bench 2ct (pause 2 s) · Modéré | Mar · Mar · Mer | 1 × 5 + 2 × 5 | 5 @ 7,5 · **87,5** → 82,5 | 5 @ 8 · **87,5** → 82,5 | 5 @ 8,5 · **90** → 85 |
| Bench 2ct (pause 2 s) · Technique | Jeu · — · — | 2 × 3 | 3 @ 6 · 87,5 | 3 @ 6,5 · 90 | 3 @ 6,5 · 90 |
| Deadlift compétition · Lourd | Mer · Jeu · Mer | 1 × 4 + 3 × 4 | 4 @ 8 · **147,5** → 140 | 4 @ 8,5 · **147,5** → 140 | 4 @ 9 · **150** → 142,5 |
| Deadlift pausé (sous les genoux) · Technique | Sam · Sam · Lun | 2 × 3 | 3 @ 6 · 117,5 | 3 @ 6,5 · 120 | 3 @ 6,5 · 120 |

Séries par semaine : 5 jours : 9 / 12 / 6 · 4 jours : 9 / 10 / 6 · 3 jours : 9 / 10 / 6.

### 4.4 Intensification (INT, 2 à 4 semaines selon le plan, ici 3)

**But** : force maximale. Reps basses, charges lourdes, volume réduit.

RPE du top set : Lourd 8 / 8,5 / 9 · Volume et Modéré 7,5 / 8 / 8,5 · Technique 6,5 / 7 / 7.

| Créneau | Jour (5 j · 4 j · 3 j) | Séries | S1 | S2 | S3 |
|---|---|---|---|---|---|
| Squat compétition · Lourd | Sam · Sam · Lun | 1 × 3 + 2 × 3 | 3 @ 8 · **147,5** → 140 | 3 @ 8,5 · **150** → 142,5 | 3 @ 9 · **152,5** → 145 |
| Squat high-bar · Volume | Lun · Lun · Ven | 1 × 5 + 2 × 5 | 5 @ 7,5 · **125** → 117,5 | 5 @ 8 · **127,5** → 120 | 5 @ 8,5 · **130** → 122,5 |
| Squat pausé 2 s · Technique | Mer · Jeu · Mer | 2 × 3 | 3 @ 6,5 · 122,5 | 3 @ 7 · 125 | 3 @ 7 · 125 |
| Bench compétition · Lourd | Sam · Sam · Ven | 1 × 3 + 2 × 3 | 3 @ 8 · **100** → 95 | 3 @ 8,5 · **100** → 95 | 3 @ 9 · **102,5** → 97,5 |
| Bench compétition · Volume | Lun · Lun · Lun | 1 × 5 + 2 × 5 | 5 @ 7,5 · **92,5** → 87,5 | 5 @ 8 · **92,5** → 87,5 | 5 @ 8,5 · **95** → 90 |
| Bench 2ct (pause 2 s) · Modéré | Mar · Mar · Mer | 1 × 4 + 1 × 4 | 4 @ 7,5 · **90** → 85 | 4 @ 8 · **92,5** → 87,5 | 4 @ 8,5 · **92,5** → 87,5 |
| Bench 2ct (pause 2 s) · Technique | Jeu · — · — | 2 × 3 | 3 @ 6,5 · 90 | 3 @ 7 · 92,5 | 3 @ 7 · 92,5 |
| Deadlift compétition · Lourd | Mer · Jeu · Mer | 1 × 3 + 2 × 3 | 3 @ 8 · **150** → 142,5 | 3 @ 8,5 · **152,5** → 145 | 3 @ 9 · **155** → 147,5 |
| Deadlift pausé (sous les genoux) · Technique | Sam · Sam · Lun | 2 × 3 | 3 @ 6,5 · 120 | 3 @ 7 · 122,5 | 3 @ 7 · 122,5 |

Séries par semaine : 5 jours : 8 / 10 / 5 · 4 jours : 8 / 8 / 5 · 3 jours : 8 / 8 / 5.

**Hors préparation de compétition**, la dernière semaine d'INT remplace le top set Lourd par un **single de contrôle** : il mesure l'e1RM sans semaine de test (§7.6 de la spec).

| Lift | S3 en prépa de compétition | S3 hors prépa (single de contrôle) |
|---|---|---|
| Squat compétition | 1 × 3 @ RPE 9 + 2 × 3 @ RPE 8 · 152,5 kg → 145 kg | 1 × 1 @ RPE 8 + 2 × 3 @ RPE 8 · 157,5 kg → 145 kg |
| Bench compétition | 1 × 3 @ RPE 9 + 2 × 3 @ RPE 8 · 102,5 kg → 97,5 kg | 1 × 1 @ RPE 8 + 2 × 3 @ RPE 8 · 105 kg → 97,5 kg |
| Deadlift compétition | 1 × 3 @ RPE 9 + 2 × 3 @ RPE 8 · 155 kg → 147,5 kg | 1 × 1 @ RPE 8 + 2 × 3 @ RPE 8 · 162,5 kg → 150 kg |

### 4.5 Deload (1 semaine, après chaque bloc de charge)

`2 × max(2 ; reps du bloc − 2)` à **90 % de la charge prévue la dernière semaine du bloc**, sans top set.

- Le volume (séries × reps) baisse de 63 % après l'accumulation, 61 % après la transmutation et 52 % après l'intensification, car les reps baissent aussi. L'intensité baisse de 10 %.
- Toutes les séances restent : elles sont juste plus courtes.
- Le renforcement passe à 2 séries à RIR 3–4.

| Créneau | Après ACC (4 sem.) | Après TRANS (3 sem.) | Après INT (3 sem.) |
|---|---|---|---|
| Squat compétition · Lourd | 2 × 3 · 125 | 2 × 2 · 132,5 | 2 × 2 · 137,5 |
| Squat high-bar · Volume | 2 × 5 · 107,5 | 2 × 4 · 112,5 | 2 × 3 · 117,5 |
| Squat pausé 2 s · Technique | 2 × 2 · 105 | 2 × 2 · 110 | 2 × 2 · 112,5 |
| Bench compétition · Lourd | 2 × 3 · 85 | 2 × 2 · 90 | 2 × 2 · 92,5 |
| Bench compétition · Volume | 2 × 5 · 77,5 | 2 × 4 · 82,5 | 2 × 3 · 85 |
| Bench 2ct (pause 2 s) · Modéré | 2 × 4 · 77,5 | 2 × 3 · 80 | 2 × 2 · 82,5 |
| Bench 2ct (pause 2 s) · Technique | 2 × 2 · 77,5 | 2 × 2 · 80 | 2 × 2 · 82,5 |
| Deadlift compétition · Lourd | 2 × 3 · 130 | 2 × 2 · 135 | 2 × 2 · 140 |
| Deadlift pausé (sous les genoux) · Technique | 2 × 2 · 102,5 | 2 × 2 · 107,5 | 2 × 2 · 110 |

Le deload est **flexible** : le moteur le repousse d'une semaine si tout le bloc s'est passé sans signal de fatigue, ou l'avance si la fatigue monte (§7.7 et §12 de la spec).

### 4.6 Réalisation (RÉAL, 3 semaines, uniquement en prépa de compétition)

**But** : exprimer le max. Singles, mock meet, spécificité maximale.

- Le lundi passe au squat de compétition et le jeudi au bench de compétition avec commandes.
- Les semaines suivent le calendrier en J-x (compétition un samedi).
- Les tableaux sont ceux du template 5 jours ; pour 3 et 4 jours, les ancres sont à la fin du §4.8.

**Tentatives prévues**, avec un PM = e1RM × 1,01 :

| | Squat | Bench | Deadlift |
|---|---|---|---|
| Ouverture | 155 | 105 | 160 |
| 2e essai | 165 | 112,5 | 170 |
| 3e prévu | 172,5 | 115 | 177,5 |

#### RÉAL 1 (J-33 → J-28) : singles @ 8

| Jour | Exercice | Prescription | Charges |
|---|---|---|---|
| Lun (J-33) | Squat compétition · volume | 1 × 3 @ RPE 7 + 1 × 3 @ RPE 6 | 142,5 kg → 135 kg |
|  | Bench compétition · volume | 1 × 3 @ RPE 7 + 1 × 3 @ RPE 6 | 97,5 kg → 92,5 kg |
| Mar (J-32) | Bench 2ct (pause 2 s) · modéré | 1 × 3 @ RPE 7 + 1 × 3 @ RPE 6 | 92,5 kg → 87,5 kg |
| Mer (J-31) | Deadlift compétition · lourd | 1 × 1 @ RPE 8 + 2 × 3 @ RPE 7 | 162,5 kg → 145 kg |
|  | Squat pausé 2 s · technique | 2 × 2 @ RPE 6 | 125 kg |
| Jeu (J-30) | Bench compétition · technique | 2 × 2 @ RPE 6 (commandes) | 97,5 kg |
| Sam (J-28) | Squat compétition · lourd | 1 × 1 @ RPE 8 + 2 × 3 @ RPE 7 | 157,5 kg → 140 kg |
|  | Bench compétition · lourd | 1 × 1 @ RPE 8 + 2 × 3 @ RPE 7 | 105 kg → 92,5 kg |
|  | Deadlift pausé (sous les genoux) · technique | 2 × 2 @ RPE 6 | 122,5 kg |

#### RÉAL 2 (J-26 → J-21) : mock meet

| Jour | Exercice | Prescription | Charges |
|---|---|---|---|
| Lun (J-26) | Squat compétition · volume | 1 × 3 @ RPE 7 + 1 × 3 @ RPE 6 | 142,5 kg → 135 kg |
|  | Bench compétition · volume | 1 × 3 @ RPE 7 + 1 × 3 @ RPE 6 | 97,5 kg → 92,5 kg |
| Mar (J-25) | Bench 2ct (pause 2 s) · modéré | 1 × 3 @ RPE 7 + 1 × 3 @ RPE 6 | 92,5 kg → 87,5 kg |
| Mer (J-24) | Deadlift compétition · modéré | 2 × 2 @ RPE 7 | 150 kg |
|  | Squat pausé 2 s · technique | 2 × 2 @ RPE 6 | 125 kg |
| Jeu (J-23) | Bench compétition · technique | 2 × 2 @ RPE 6 (commandes) | 97,5 kg |
| Sam (J-21) | Squat compétition · mock meet | Ouverture (RPE ≈ 7), puis 2e essai (RPE ≤ 9) | 155 kg → 162,5 kg |
|  | Bench compétition · mock meet | Ouverture (RPE ≈ 7), puis 2e essai (RPE ≤ 9) | 105 kg → 110 kg |
|  | Deadlift compétition · mock meet | Ouverture (RPE ≈ 7), puis 2e essai (RPE ≤ 9) | 160 kg → 167,5 kg |

> Au mock meet, le 2e essai est plafonné à un single @ 9 (l'athlète n'est pas encore affûté). Le mercredi, le deadlift reste modéré, car le mock du samedi contient le deadlift lourd.

#### RÉAL 3 (J-19 → J-14) : derniers singles

| Jour | Exercice | Prescription | Charges |
|---|---|---|---|
| Lun (J-19) | Squat compétition · volume | 2 × 3 @ RPE 6,5 | 140 kg |
|  | Bench compétition · volume | 1 × 3 @ RPE 7 + 1 × 3 @ RPE 6 | 97,5 kg → 92,5 kg |
| Mar (J-18) | Bench 2ct (pause 2 s) · modéré | 1 × 3 @ RPE 7 + 1 × 3 @ RPE 6 | 92,5 kg → 87,5 kg |
| Mer (J-17) | Deadlift compétition · modéré | 2 × 3 @ RPE 7 | 147,5 kg |
|  | Squat pausé 2 s · technique | 2 × 2 @ RPE 6 | 125 kg |
| Jeu (J-16) | Bench compétition · technique | 2 × 2 @ RPE 6 (commandes) | 97,5 kg |
| Sam (J-14) | Squat compétition · lourd | 1 × 1 @ RPE 8,5 + 1 × 3 @ RPE 7 | 160 kg → 140 kg |
|  | Bench compétition · lourd | 1 × 1 @ RPE 8,5 + 1 × 3 @ RPE 7 | 107,5 kg → 95 kg |

### 4.7 Affûtage (J-12 → J-7) : validation des ouvertures

| Jour | Exercice | Prescription | Charges |
|---|---|---|---|
| Lun (J-12) | Squat compétition · volume | 2 × 2 @ RPE 6,5 | 145 kg |
|  | Bench compétition · volume | 2 × 2 @ RPE 7 | 100 kg |
| Mar (J-11) | Bench 2ct (pause 2 s) · modéré | 2 × 2 @ RPE 6,5 | 92,5 kg |
| Mer (J-10) | Deadlift compétition · ouverture | 1 × 1 à l'ouverture (RPE ≤ 7) + 1 × 2 à −10 % | 160 kg → 145 kg |
| Jeu (J-9) | Bench compétition · technique | 2 × 2 @ RPE 6 | 97,5 kg |
| Sam (J-7) | Squat compétition · ouverture | 1 × 1 à l'ouverture (RPE ≤ 7) + 1 × 2 à −10 % | 155 kg → 140 kg |
|  | Bench compétition · ouverture | 1 × 1 à l'ouverture (RPE ≤ 7) + 1 × 2 à −10 % | 105 kg → 95 kg |

> Un RPE réalisé supérieur à 7,5 sur une ouverture la fait baisser de 2,5 kg. Renforcement : haut du corps seulement, 1 série, rien à partir de J-7.

### 4.8 Semaine de compétition

| Jour | Exercice | Prescription | Charges |
|---|---|---|---|
| Lun (J-5) | Squat compétition · technique | 2 × 2 à 80 % de l'ouverture | 122,5 kg |
|  | Bench compétition · technique | 2 × 2 à 85 % de l'ouverture (commandes) | 87,5 kg |
| Mar (J-4) | **Repos** | | |
| Mer (J-3) | Squat compétition · technique | 1 × 2 à 75 % de l'ouverture | 115 kg |
|  | Bench compétition · technique | 2 × 1 à 85 % de l'ouverture (commandes) | 87,5 kg |
|  | Deadlift compétition · technique | 1 × 2 à 70 % de l'ouverture (optionnel) | 110 kg |
| Jeu (J-2) | Bench compétition · technique | 2 × 1 à 75 % de l'ouverture (optionnel) | 77,5 kg |
| Sam (J) | **Compétition** | | |

> Les charges en % de l'ouverture sont **arrondies vers le bas** : à partir de J-6, rien ne doit dépasser 85 % de l'ouverture (INV-10).

**Avec 3 ou 4 jours d'entraînement**, les mêmes ancres sont placées sur le jour disponible le plus proche, de préférence la veille :

| Ancre | 5 jours | 4 jours | 3 jours |
|---|---|---|---|
| Mock meet | Sam J-21 | Sam J-21 | Ven J-22 |
| Derniers singles squat et bench | Sam J-14 | Sam J-14 | Ven J-15 |
| Ouverture du deadlift | Mer J-10 | Mar J-11 | Mer J-10 |
| Ouvertures squat et bench | Sam J-7 | Sam J-7 | Ven J-8 |
| Dernière séance | Jeu J-2 | Jeu J-2 | Mer J-3 |

---

## 5. Renforcement (maintien)

| Type | Accumulation | Transmutation | Intensification | Réalisation | Deload |
|---|---|---|---|---|---|
| Composé (rowing) | 3 × 10–12 @ RIR 1–2 | 3 × 8–12 @ RIR 1–2 | 2 × 8–10 @ RIR 1–2 | 2 × 8–10 @ RIR 2–3 | 2 × 10 @ RIR 3–4 |
| Isolation (curl, triceps, leg curl) | 3 × 12–15 @ RIR 1–2 | 3 × 10–15 @ RIR 1–2 | 2 × 10–12 @ RIR 1–2 | 2 × 10–12 @ RIR 2–3 | 2 × 12 @ RIR 3–4 |
| Isolation légère (élévations latérales, oiseau) | 3 × 15–20 @ RIR 1–2 | 3 × 12–20 @ RIR 1–2 | 2 × 12–15 @ RIR 1–2 | 2 × 12–15 @ RIR 2–3 | 2 × 15 @ RIR 3–4 |
| Poids du corps (tractions) | 3 × 6–10 @ RIR 1–2 | 3 × 6–10 @ RIR 1–2 | 2 × 5–8 @ RIR 1–2 | 2 × 5–8 @ RIR 2–3 | 2 × 5 @ RIR 3–4 |

- **Double progression** : quand toutes les séries atteignent le haut de la plage au RIR visé, la charge monte d'un cran et les reps repartent du bas de la plage.
- **Tractions** : on ajoute d'abord des reps, puis 1,25 kg de lest. Sans lest (option du profil, v0.6) : 6 à 10 reps dans tous les blocs ; le haut de plage monte jusqu'à 12, puis viennent les tractions tempo (descente en 3 s), puis tempo et pause.
- **Plafond** : 3 séries par exercice, jamais plus (INV-02).

## 6. Selon la phase : déficit, maintien, surplus

La phase **module** le programme, elle ne le restructure pas : mêmes templates, mêmes exercices, mêmes reps. Ce qui change :

| Phase | RPE max ACC / TRANS / INT | Accumulation | Squat compét. Lourd en S1 | Séries par semaine S / B / D (5 j, ACC) | Renforcement en ACC |
|---|---|---|---|---|---|
| Déficit | 8,5 / 8,5 / 8,5 | ACC3 | 1 × 5 @ RPE 7,5 + 2 × 5 @ RPE 6,5 · 135 kg → 127,5 kg | 8 / 10 / 5 | 2 séries |
| Maintien | 8,5 / 9 / 9 | ACC4 | 1 × 5 @ RPE 7 + 3 × 5 @ RPE 6 · 132,5 kg → 125 kg | 10 / 13 / 7 | 3 séries |
| Surplus | 9 / 9 / 9 | ACC5 | 1 × 5 @ RPE 7 + 3 × 5 @ RPE 6 · 132,5 kg → 125 kg | 11 / 15 / 7 | 3 séries |

- **Déficit** : intensité gardée, volume réduit, plafond de RPE à 8,5. Le but est de conserver la force.
- **Surplus** : plus de séries, RPE jusqu'à 9, accumulation plus longue. Le but est de construire.

## 7. Comment les blocs s'enchaînent

| Objectif | Déficit | Maintien | Surplus |
|---|---|---|---|
| Cycle off-season (intermédiaire) | ACC3 → Deload → INT3 → Deload (8 sem.) | ACC5 → Deload → INT4 → Deload (11 sem.) | ACC6 → Deload → INT4 → Deload (12 sem.) |
| Prépa compétition, 16 semaines | ACC3 → Deload → TRANS3 → Deload → INT3 → RÉAL3 → Affûtage → Compét (16 sem.) | ACC3 → Deload → TRANS3 → Deload → INT3 → RÉAL3 → Affûtage → Compét (16 sem.) | ACC5 → Deload → TRANS3 → INT2 → RÉAL3 → Affûtage → Compét (16 sem.) |

- **Nouvel athlète** : aucune semaine en plus, les 2 premières semaines servent de calibration (§4.1). La semaine d'introduction n'est ajoutée que si l'e1RM est incertain.
- **Hors prépa** : chaque cycle se termine par un deload et un bilan (vitesse de progression, volume, rotation des variantes, poids). Le cycle suivant repart sur les e1RM à jour.
- **Compétition planifiée** : le moteur construit le plan à rebours depuis la date (§7.5 de la spec). Les prépas de 4 à 24 semaines sont gérées.

---

## 8. Automatisation : l'athlète valide, l'app fait le reste

### Ce que fait l'athlète

L'app s'ouvre sur la séance du jour. Chaque série s'affiche avec sa charge, ses reps et son RPE prévu. L'athlète coche **✓** quand elle est faite : la coche vaut « faite au RPE prévu » et lance le chrono du repos prescrit (v0.7). Sur le top set, la coche veut dire **comme prévu** ; trois autres boutons, à un geste eux aussi, disent **plus facile**, **plus dur** ou **raté**. C'est ce retour qui permet au moteur de suivre et d'apprendre ta progression : la coche n'est juste que si la série était vraiment au RPE prévu. Après « plus facile » ou « plus dur », l'app propose **« de combien ? »** (facultatif, v0.5) : 1, 2, 3 reps ou plus en réserve de plus, ou 1 de moins / à la limite. Sans réponse, l'écart compte pour 1. Plus l'écart est grand, plus l'e1RM se recale vite : c'est le levier principal quand c'est trop simple. On ne demande pas de RPE chiffré : estimer ses répétitions en réserve est plus fiable près de l'échec et sur les charges lourdes, donc sur le top set, pas sur les back-offs. Après 6 top sets de suite « comme prévu » sur un lift, l'app rappelle à quoi servent les autres boutons.

**Exemple** : squat du samedi, accumulation S1, top set 5 @ 7 à **132,5 kg**, puis 3 back-offs prévues à 125 kg.

| Validation du top set | RPE retenu | e1RM du jour | Back-offs | e1RM après la séance |
|---|---|---|---|---|
| ✓ Comme prévu | 7 | 168,6 | 3 × 5 à 125 kg | 170 (prédiction confirmée) |
| ↑ Plus facile · 1 rep de plus en réserve (par défaut) | 6 | 173,9 | 3 × 5 à 130 kg (plus lourdes, jamais de série en plus) | 171,6 (α = 0,4) |
| ↑ Plus facile · 2 reps de plus | 5 | 179,3 | 3 × 5 à 130 kg (plus lourdes, jamais de série en plus) | 173,7 (α = 0,4) |
| ↑ Plus facile · 3 ou plus | 4 | 187,4 | 3 × 5 à 130 kg (plus lourdes, jamais de série en plus) | 177 (α = 0,4, écart > 8 % confirmé par ta réponse) |
| ↓ Plus dur · 1 rep de moins en réserve (par défaut) | 8 | 163,4 | 2 × 5 à 122,5 kg (une back-off de moins) | 167,4 (α = 0,4) |
| ↓ Plus dur · à la limite | 9 | 158,3 | 2 × 5 à 117,5 kg (une back-off de moins) | 165,3 (α = 0,4) |
| ✗ Raté (4 reps) | 10 | 148,5 | arrêt, ou 1 × 5 à −10 % (120 kg) | 166,8 (α = 0,15, écart > 8 % : confirmation demandée) |

### Ce que fait l'app, sans rien demander

| Moment | Action automatique |
|---|---|
| Inscription | e1RM déduits de séries récentes (charge × reps @ RPE) ; template choisi selon les jours disponibles ; 2 semaines en mode calibration |
| Chaque dimanche | e1RM prédit pour la semaine, puis génération : bloc, RPE, séries, charges |
| Avant la séance | Échauffements générés, dont la série témoin (le palier à 90 %) ; durée de la séance annoncée (v0.7) ; check-in facultatif, une note de forme de 1 à 5 (« normal » par défaut) |
| Après chaque série | Chrono du repos prescrit : 5 min après un top set à RPE 8,5 au squat, 2 min en deload, 1 à 2 min en renforcement (v0.7) |
| Après le top set | Back-offs recalculées depuis le top set validé |
| Fin de séance | e1RM mis à jour, avec sa fourchette (v0.6) ; double progression du renforcement ; rythme de l'athlète appris sur la durée réelle (v0.7) |
| Fin de semaine | Signaux de fatigue analysés : RPE allégé, séries retirées ou deload réactif ; poids moyen et statut de la sèche (normale ou agressive) |
| Fin de bloc | Deload repoussé d'une semaine si tout va bien (une fois par cycle, v0.5), ou avancé si la fatigue monte |
| Fin de cycle | Bilan d'un single de contrôle au suivant : vitesse de progression apprise (pas au premier bilan), volume adaptatif (±1 série), rotation des variantes, point sur le poids. La phase (sèche, maintien, surplus) reste la décision de l'athlète : le moteur ne propose ni diet break ni changement de phase (v0.6) |
| Compétition | Plan à rebours, mock meet, ouvertures vérifiées, 2e et 3e essais recalculés en direct, échauffement du jour J ; semaine de transition au format deload avant le cycle suivant (v0.7) |

**Progression prévue.** Chaque semaine de charge, l'app prévoit une petite progression : **+0,2 % au maintien** pour un intermédiaire (+0,25 % en surplus, +0,1 % en sèche, 0 en déficit agressif). Les boutons « plus facile », « plus dur » et « raté » corrigent cette prévision chaque semaine, et le bilan de cycle apprend ta vraie vitesse, lift par lift (facteur de 0 à 2) : si tu progresses vite, tes charges montent plus vite. Vitesses réalistes, projections et simulations : [progression.md](./progression.md).
