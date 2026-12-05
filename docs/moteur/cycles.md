# Tous les cycles, selon ta phase nutritionnelle

> Généré par [`reference/gen-cycles.js`](./reference/gen-cycles.js) avec le [moteur de référence](./reference/README.md) (spécification v0.7). Pour le mettre à jour : `node gen-cycles.js`.
>
> **Hypothèses** : e1RM de départ S 170 · B 115 · D 175 kg, niveau intermédiaire, template 5 jours (ta semaine), **deadlift prioritaire**, sauts de 2,5 kg. Chaque top set est supposé validé « comme prévu » : le moteur ajoute alors seulement la progression prévue à chaque semaine de charge (+0,1 % en sèche, +0,2 % au maintien, +0,25 % en surplus). En vrai, les charges suivent tes validations, séance après séance (§10, §11).

**Lecture des cases** : `5 @ 7,5 · 140 + 3×5 · 132,5` = top set de 5 reps à RPE 7,5 avec 140 kg, puis 3 séries de 5 à 132,5 kg (les back-offs sont prévues 1 RPE sous le top set). `2×4 @ 6 · 115` = 2 séries de 4 à RPE 6. En deload, `2×3 · 125` = 2 séries de 3, sans RPE (90 % de la charge de la dernière semaine de charge). Toutes les charges sont en kg.

---

## 1. Les trois cycles en un coup d'œil

Sans compétition, le moteur enchaîne des cycles off-season (§7.6). Leur forme dépend de ta phase nutritionnelle : en sèche, la récupération est plus limitée, donc les blocs sont plus courts et les RPE plus bas.

| | Sèche (déficit) | Maintien | Surplus |
|---|---|---|---|
| Durée du cycle | **8 semaines** | **11 semaines** | **12 semaines** |
| Structure | ACC3 · D · INT3 · D | ACC5 · D · INT4 · D | ACC6 · D · INT4 · D |
| Semaines de charge | 6 | 9 | 10 |
| Deload au plus tard après (INV-08) | 4 semaines de charge | 5 semaines de charge | 6 semaines de charge |
| RPE du top set Lourd, accumulation | 7,5 → 8,5 | 7 → 8,5 | 7 → 9 |
| RPE du top set Lourd, intensification | 7,5 → 8,5, puis single de contrôle @ 8 | 7,5 → 9, puis single de contrôle @ 8 | 7,5 → 9, puis single de contrôle @ 8 |
| Reps du Lourd (ACC / INT) | 5 / 3 | 5 / 3 | 5 / 3 |
| Séries de travail par semaine, S / B / D, en accumulation | 8 / 10 / 6 | 10 / 13 / 8 | 11 / 15 / 8 |
| Idem en intensification | 7 / 9 / 6 | 8 / 10 / 6 | 9 / 12 / 7 |
| Renforcement : séries par exercice (ACC / INT / deload) | 2 à 3 / 2 à 3 / 1 à 1 | 3 à 3 / 2 à 3 / 2 à 2 | 3 à 3 / 3 à 3 / 2 à 2 |
| Progression prévue par cycle | +0,6 % | +1,8 % | +2,5 % |
| Progression prévue par an | +4,0 % | +8,9 % | +11,4 % |
| e1RM prévu en fin de cycle | S 170,9 · B 115,6 · D 175,9 | S 172,7 · B 116,9 · D 177,8 | S 173,9 · B 117,6 · D 179,0 |

La progression prévue n'est qu'un point de départ : chaque validation recale l'e1RM sur ta force réelle, et chaque bilan de cycle corrige la vitesse prévue pour toi (facteur m, §11.3). Le [document de progression](./progression.md) détaille d'où viennent ces vitesses.

---

## 2. Comment les cycles s'enchaînent

1. **Un cycle finit toujours par la même séquence** : dernière semaine d'intensification avec un **single de contrôle** @ 8 sur chaque lift (même séance, mêmes séries), puis un **deload** qui porte le **bilan du cycle**. Le bilan compare ce single à celui du cycle précédent : même moment du cycle, même fatigue, donc une comparaison juste (§12.3).
2. **Le bilan décide du cycle suivant**, lift par lift : garder, +1 série, −1 série, ou RPE +0,5 en sèche (§6). Il corrige aussi ta vitesse prévue (facteur m). **Le premier bilan n'apprend rien** (v0.5) : le premier cycle sert à recaler l'e1RM de départ, sa progression apparente n'est pas ta vitesse.
3. **Le cycle suivant repart de ton e1RM du moment**, avec au plus une variante changée (rotation ciblée, §5.6).
4. **Un changement de phase prend effet au cycle suivant.** La vague RPE d'un bloc suit la phase figée à son début (§7.3) : passer de la sèche au maintien au milieu d'un cycle ne change pas le cycle en cours.
5. **Quand tout va bien, un deload peut être repoussé** d'une semaine, une fois par cycle (v0.5, §7). Détail au §7 de ce document.
6. **Avec une date de compétition**, le planificateur construit la préparation à rebours (§8 et §9 de ce document).

### Ta première année probable

Deux cycles de sèche à partir du lundi 7 décembre 2026, comme dans ton [programme en cours](./programme-actuel.md), puis le maintien. e1RM prévus en validant tout « comme prévu » ; ta vraie progression peut être plus rapide ou plus lente, le moteur la suit.

| Cycle | Phase | Semaines | Du … au … | Structure | e1RM prévu en fin de cycle |
|---|---|---|---|---|---|
| 1 | Sèche (déficit) | S1–S8 | 07/12/26 → 31/01/27 | ACC3 · D · INT3 · D | S 170,9 · B 115,6 · D 175,9 |
| 2 | Sèche (déficit) | S9–S16 | 01/02/27 → 28/03/27 | ACC3 · D · INT3 · D | S 171,9 · B 116,3 · D 176,9 |
| 3 | Maintien | S17–S27 | 29/03/27 → 13/06/27 | ACC5 · D · INT4 · D | S 175,0 · B 118,4 · D 180,1 |
| 4 | Maintien | S28–S38 | 14/06/27 → 29/08/27 | ACC5 · D · INT4 · D | S 178,2 · B 120,5 · D 183,4 |
| 5 | Maintien | S39–S49 | 30/08/27 → 14/11/27 | ACC5 · D · INT4 · D | S 181,4 · B 122,7 · D 186,7 |

Soit 49 semaines. Si tu passes au maintien plus tôt (au bilan de S8, par exemple), le cycle suivant prend directement la forme de 11 semaines.

---

## 3. Sèche (déficit) : cycle de 8 semaines

Structure : **ACC3 · D · INT3 · D** (3 semaines d'accumulation, deload, 3 semaines d'intensification avec le single de contrôle en dernière semaine, deload et bilan).

#### Accumulation (S1–S3)

| Jour · exercice (rôle) | S1 · ACC 1/3 | S2 · ACC 2/3 | S3 · ACC 3/3 |
|---|---|---|---|
| Lun · Squat high-bar (Volume) | 7 @ 7 · **115** + 2×7 · 107,5 | 7 @ 7,5 · **117,5** + 2×7 · 110 | 7 @ 8 · **120** + 2×7 · 115 |
| Lun · Bench compétition (Volume) | 7 @ 7 · **85** + 2×7 · 80 | 7 @ 7,5 · **87,5** + 2×7 · 82,5 | 7 @ 8 · **87,5** + 2×7 · 82,5 |
| Mar · Bench 2ct (pause 2 s) (Modéré) | 6 @ 7 · **82,5** + 1×6 · 77,5 | 6 @ 7,5 · **85** + 1×6 · 80 | 6 @ 8 · **85** + 1×6 · 80 |
| Mer · Deadlift compétition (Lourd) | 5 @ 7,5 · **140** + 3×5 · 132,5 | 5 @ 8 · **142,5** + 3×5 · 135 | 5 @ 8,5 · **145** + 3×5 · 137,5 |
| Mer · Squat pausé 2 s (Technique) | 2×4 @ 6 · 115 | 2×4 @ 6,5 · 117,5 | 2×4 @ 6,5 · 117,5 |
| Jeu · Bench 2ct (pause 2 s) (Technique) | 2×4 @ 6 · 85 | 2×4 @ 6,5 · 87,5 | 2×4 @ 6,5 · 87,5 |
| Sam · Squat compétition (Lourd) | 5 @ 7,5 · **135** + 2×5 · 127,5 | 5 @ 8 · **137,5** + 2×5 · 130 | 5 @ 8,5 · **140** + 2×5 · 132,5 |
| Sam · Bench compétition (Lourd) | 5 @ 7,5 · **92,5** + 2×5 · 87,5 | 5 @ 8 · **92,5** + 2×5 · 87,5 | 5 @ 8,5 · **95** + 2×5 · 90 |
| Sam · Deadlift pausé (sous les genoux) (Technique) | 2×4 @ 6 · 115 | 2×4 @ 6,5 · 115 | 2×4 @ 6,5 · 117,5 |
| *Séries de travail S / B / D* | *8 / 10 / 6* | *8 / 10 / 6* | *8 / 10 / 6* |

#### Intensification (S5–S7)

| Jour · exercice (rôle) | S5 · INT 1/3 | S6 · INT 2/3 | S7 · INT 3/3 · contrôle |
|---|---|---|---|
| Lun · Squat high-bar (Volume) | 5 @ 7 · **122,5** + 1×5 · 117,5 | 5 @ 7,5 · **125** + 1×5 · 117,5 | 5 @ 8 · **127,5** + 1×5 · 120 |
| Lun · Bench compétition (Volume) | 5 @ 7 · **90** + 1×5 · 85 | 5 @ 7,5 · **92,5** + 1×5 · 87,5 | 5 @ 8 · **92,5** + 1×5 · 87,5 |
| Mar · Bench 2ct (pause 2 s) (Modéré) | 4 @ 7 · **90** + 1×4 · 85 | 4 @ 7,5 · **90** + 1×4 · 85 | 4 @ 8 · **92,5** + 1×4 · 87,5 |
| Mer · Deadlift compétition (Lourd) | 3 @ 7,5 · **150** + 3×3 · 142,5 | 3 @ 8 · **152,5** + 3×3 · 145 | 1 @ 8 · **162,5** (contrôle) + 3×3 · 147,5 |
| Mer · Squat pausé 2 s (Technique) | 2×3 @ 6,5 · 122,5 | 2×3 @ 7 · 125 | 2×3 @ 7 · 125 |
| Jeu · Bench 2ct (pause 2 s) (Technique) | 2×3 @ 6,5 · 90 | 2×3 @ 7 · 92,5 | 2×3 @ 7 · 92,5 |
| Sam · Squat compétition (Lourd) | 3 @ 7,5 · **145** + 2×3 · 137,5 | 3 @ 8 · **147,5** + 2×3 · 140 | 1 @ 8 · **157,5** (contrôle) + 2×3 · 142,5 |
| Sam · Bench compétition (Lourd) | 3 @ 7,5 · **97,5** + 2×3 · 92,5 | 3 @ 8 · **100** + 2×3 · 95 | 1 @ 8 · **107,5** (contrôle) + 2×3 · 97,5 |
| Sam · Deadlift pausé (sous les genoux) (Technique) | 2×3 @ 6,5 · 120 | 2×3 @ 7 · 122,5 | 2×3 @ 7 · 122,5 |
| *Séries de travail S / B / D* | *7 / 9 / 6* | *7 / 9 / 6* | *7 / 9 / 6* |

#### Deloads (S4 et S8)

| Jour · exercice (rôle) | S4 · Deload | S8 · Deload · bilan |
|---|---|---|
| Lun · Squat high-bar (Volume) | 2×5 · 107,5 | 2×3 · 115 |
| Lun · Bench compétition (Volume) | 2×5 · 77,5 | 2×3 · 82,5 |
| Mar · Bench 2ct (pause 2 s) (Modéré) | 2×4 · 77,5 | 2×2 · 82,5 |
| Mer · Deadlift compétition (Lourd) | 2×3 · 130 | 2×2 · 140 |
| Mer · Squat pausé 2 s (Technique) | 2×2 · 105 | 2×2 · 112,5 |
| Jeu · Bench 2ct (pause 2 s) (Technique) | 2×2 · 77,5 | 2×2 · 82,5 |
| Sam · Squat compétition (Lourd) | 2×3 · 125 | 2×2 · 135 |
| Sam · Bench compétition (Lourd) | 2×3 · 85 | 2×2 · 92,5 |
| Sam · Deadlift pausé (sous les genoux) (Technique) | 2×2 · 105 | 2×2 · 110 |
| *Séries de travail S / B / D* | *6 / 8 / 4* | *6 / 8 / 4* |

#### Renforcement

| Jour · exercice | Accumulation | Intensification | Deload |
|---|---|---|---|
| Lun · Rowing buste appuyé | 2 × 10–12 @ RIR 1–2 | 2 × 8–10 @ RIR 1–2 | 1 × 10 @ RIR 3–4 |
| Lun · Leg curl | 3 × 12–15 @ RIR 1–2 | 3 × 10–12 @ RIR 1–2 | 1 × 12 @ RIR 3–4 |
| Mar · Curl marteau | 2 × 12–15 @ RIR 1–2 | 2 × 10–12 @ RIR 1–2 | 1 × 12 @ RIR 3–4 |
| Mar · Élévations latérales | 2 × 15–20 @ RIR 1–2 | 2 × 12–15 @ RIR 1–2 | 1 × 15 @ RIR 3–4 |
| Mar · Triceps | 2 × 12–15 @ RIR 1–2 | 2 × 10–12 @ RIR 1–2 | 1 × 12 @ RIR 3–4 |
| Mar · Oiseau | 2 × 15–20 @ RIR 1–2 | 2 × 12–15 @ RIR 1–2 | 1 × 15 @ RIR 3–4 |
| Mer · Rowing | 2 × 10–12 @ RIR 1–2 | 2 × 8–10 @ RIR 1–2 | 1 × 10 @ RIR 3–4 |
| Jeu · Tractions | 2 × 6–10 @ RIR 1–2 | 2 × 6–10 @ RIR 1–2 | 1 × 5 @ RIR 3–4 |
| Jeu · Curl marteau | 2 × 12–15 @ RIR 1–2 | 2 × 10–12 @ RIR 1–2 | 1 × 12 @ RIR 3–4 |
| Jeu · Élévations latérales | 2 × 15–20 @ RIR 1–2 | 2 × 12–15 @ RIR 1–2 | 1 × 15 @ RIR 3–4 |
| Jeu · Triceps | 2 × 12–15 @ RIR 1–2 | 2 × 10–12 @ RIR 1–2 | 1 × 12 @ RIR 3–4 |

## 4. Maintien : cycle de 11 semaines

Structure : **ACC5 · D · INT4 · D** (5 semaines d'accumulation, deload, 4 semaines d'intensification avec le single de contrôle en dernière semaine, deload et bilan).

#### Accumulation (S1–S5)

| Jour · exercice (rôle) | S1 · ACC 1/5 | S2 · ACC 2/5 | S3 · ACC 3/5 | S4 · ACC 4/5 | S5 · ACC 5/5 |
|---|---|---|---|---|---|
| Lun · Squat high-bar (Volume) | 7 @ 6,5 · **112,5** + 2×7 · 107,5 | 7 @ 6,5 · **112,5** + 2×7 · 107,5 | 7 @ 7 · **115** + 2×7 · 107,5 | 7 @ 7,5 · **117,5** + 2×7 · 110 | 7 @ 8 · **120** + 2×7 · 115 |
| Lun · Bench compétition (Volume) | 7 @ 6,5 · **82,5** + 2×7 · 80 | 7 @ 6,5 · **82,5** + 2×7 · 80 | 7 @ 7 · **85** + 2×7 · 80 | 7 @ 7,5 · **87,5** + 2×7 · 82,5 | 7 @ 8 · **87,5** + 2×7 · 82,5 |
| Mar · Bench 2ct (pause 2 s) (Modéré) | 6 @ 6,5 · **82,5** + 2×6 · 80 | 6 @ 6,5 · **82,5** + 2×6 · 80 | 6 @ 7 · **82,5** + 2×6 · 77,5 | 6 @ 7,5 · **85** + 2×6 · 80 | 6 @ 8 · **87,5** + 2×6 · 82,5 |
| Mer · Deadlift compétition (Lourd) | 5 @ 7 · **137,5** + 3×5 · 130 | 5 @ 7 · **137,5** + 3×5 · 130 | 5 @ 7,5 · **140** + 3×5 · 132,5 | 5 @ 8 · **142,5** + 3×5 · 135 | 5 @ 8,5 · **145** + 3×5 · 137,5 |
| Mer · Squat pausé 2 s (Technique) | 3×4 @ 6 · 115 | 3×4 @ 6 · 117,5 | 3×4 @ 6,5 · 117,5 | 3×4 @ 6,5 · 120 | 3×4 @ 6,5 · 120 |
| Jeu · Bench 2ct (pause 2 s) (Technique) | 3×4 @ 6 · 85 | 3×4 @ 6 · 85 | 3×4 @ 6,5 · 87,5 | 3×4 @ 6,5 · 87,5 | 3×4 @ 6,5 · 87,5 |
| Sam · Squat compétition (Lourd) | 5 @ 7 · **132,5** + 3×5 · 125 | 5 @ 7 · **135** + 3×5 · 127,5 | 5 @ 7,5 · **137,5** + 3×5 · 130 | 5 @ 8 · **137,5** + 3×5 · 130 | 5 @ 8,5 · **140** + 3×5 · 132,5 |
| Sam · Bench compétition (Lourd) | 5 @ 7 · **90** + 3×5 · 85 | 5 @ 7 · **90** + 3×5 · 85 | 5 @ 7,5 · **92,5** + 3×5 · 87,5 | 5 @ 8 · **95** + 3×5 · 90 | 5 @ 8,5 · **95** + 3×5 · 90 |
| Sam · Deadlift pausé (sous les genoux) (Technique) | 4×4 @ 6 · 115 | 4×4 @ 6 · 115 | 4×4 @ 6,5 · 117,5 | 4×4 @ 6,5 · 117,5 | 4×4 @ 6,5 · 117,5 |
| *Séries de travail S / B / D* | *10 / 13 / 8* | *10 / 13 / 8* | *10 / 13 / 8* | *10 / 13 / 8* | *10 / 13 / 8* |

#### Intensification (S7–S10)

| Jour · exercice (rôle) | S7 · INT 1/4 | S8 · INT 2/4 | S9 · INT 3/4 | S10 · INT 4/4 · contrôle |
|---|---|---|---|---|
| Lun · Squat high-bar (Volume) | 5 @ 7 · **125** + 2×5 · 120 | 5 @ 7,5 · **127,5** + 2×5 · 120 | 5 @ 8 · **127,5** + 2×5 · 120 | 5 @ 8,5 · **130** + 2×5 · 122,5 |
| Lun · Bench compétition (Volume) | 5 @ 7 · **92,5** + 2×5 · 87,5 | 5 @ 7,5 · **92,5** + 2×5 · 87,5 | 5 @ 8 · **95** + 2×5 · 90 | 5 @ 8,5 · **97,5** + 2×5 · 92,5 |
| Mar · Bench 2ct (pause 2 s) (Modéré) | 4 @ 7 · **90** + 1×4 · 85 | 4 @ 7,5 · **90** + 1×4 · 85 | 4 @ 8 · **92,5** + 1×4 · 87,5 | 4 @ 8,5 · **95** + 1×4 · 90 |
| Mer · Deadlift compétition (Lourd) | 3 @ 7,5 · **150** + 3×3 · 142,5 | 3 @ 8 · **152,5** + 3×3 · 145 | 3 @ 8,5 · **155** + 3×3 · 147,5 | 1 @ 8 · **165** (contrôle) + 3×3 · 152,5 |
| Mer · Squat pausé 2 s (Technique) | 2×3 @ 6,5 · 122,5 | 2×3 @ 6,5 · 122,5 | 2×3 @ 7 · 125 | 2×3 @ 7 · 125 |
| Jeu · Bench 2ct (pause 2 s) (Technique) | 2×3 @ 6,5 · 90 | 2×3 @ 6,5 · 90 | 2×3 @ 7 · 92,5 | 2×3 @ 7 · 92,5 |
| Sam · Squat compétition (Lourd) | 3 @ 7,5 · **145** + 2×3 · 137,5 | 3 @ 8 · **147,5** + 2×3 · 140 | 3 @ 8,5 · **152,5** + 2×3 · 145 | 1 @ 8 · **160** (contrôle) + 2×3 · 147,5 |
| Sam · Bench compétition (Lourd) | 3 @ 7,5 · **97,5** + 2×3 · 92,5 | 3 @ 8 · **100** + 2×3 · 95 | 3 @ 8,5 · **102,5** + 2×3 · 97,5 | 1 @ 8 · **107,5** (contrôle) + 2×3 · 97,5 |
| Sam · Deadlift pausé (sous les genoux) (Technique) | 2×3 @ 6,5 · 120 | 2×3 @ 6,5 · 120 | 2×3 @ 7 · 122,5 | 2×3 @ 7 · 122,5 |
| *Séries de travail S / B / D* | *8 / 10 / 6* | *8 / 10 / 6* | *8 / 10 / 6* | *8 / 10 / 6* |

#### Deloads (S6 et S11)

| Jour · exercice (rôle) | S6 · Deload | S11 · Deload · bilan |
|---|---|---|
| Lun · Squat high-bar (Volume) | 2×5 · 107,5 | 2×3 · 117,5 |
| Lun · Bench compétition (Volume) | 2×5 · 77,5 | 2×3 · 87,5 |
| Mar · Bench 2ct (pause 2 s) (Modéré) | 2×4 · 77,5 | 2×2 · 85 |
| Mer · Deadlift compétition (Lourd) | 2×3 · 130 | 2×2 · 142,5 |
| Mer · Squat pausé 2 s (Technique) | 2×2 · 107,5 | 2×2 · 112,5 |
| Jeu · Bench 2ct (pause 2 s) (Technique) | 2×2 · 77,5 | 2×2 · 82,5 |
| Sam · Squat compétition (Lourd) | 2×3 · 125 | 2×2 · 140 |
| Sam · Bench compétition (Lourd) | 2×3 · 85 | 2×2 · 95 |
| Sam · Deadlift pausé (sous les genoux) (Technique) | 2×2 · 105 | 2×2 · 110 |
| *Séries de travail S / B / D* | *6 / 8 / 4* | *6 / 8 / 4* |

#### Renforcement

| Jour · exercice | Accumulation | Intensification | Deload |
|---|---|---|---|
| Lun · Rowing buste appuyé | 3 × 10–12 @ RIR 1–2 | 2 × 8–10 @ RIR 1–2 | 2 × 10 @ RIR 3–4 |
| Lun · Leg curl | 3 × 12–15 @ RIR 1–2 | 3 × 10–12 @ RIR 1–2 | 2 × 12 @ RIR 3–4 |
| Mar · Curl marteau | 3 × 12–15 @ RIR 1–2 | 2 × 10–12 @ RIR 1–2 | 2 × 12 @ RIR 3–4 |
| Mar · Élévations latérales | 3 × 15–20 @ RIR 1–2 | 2 × 12–15 @ RIR 1–2 | 2 × 15 @ RIR 3–4 |
| Mar · Triceps | 3 × 12–15 @ RIR 1–2 | 2 × 10–12 @ RIR 1–2 | 2 × 12 @ RIR 3–4 |
| Mar · Oiseau | 3 × 15–20 @ RIR 1–2 | 2 × 12–15 @ RIR 1–2 | 2 × 15 @ RIR 3–4 |
| Mer · Rowing | 3 × 10–12 @ RIR 1–2 | 2 × 8–10 @ RIR 1–2 | 2 × 10 @ RIR 3–4 |
| Jeu · Tractions | 3 × 6–10 @ RIR 1–2 | 2 × 6–10 @ RIR 1–2 | 2 × 5 @ RIR 3–4 |
| Jeu · Curl marteau | 3 × 12–15 @ RIR 1–2 | 2 × 10–12 @ RIR 1–2 | 2 × 12 @ RIR 3–4 |
| Jeu · Élévations latérales | 3 × 15–20 @ RIR 1–2 | 2 × 12–15 @ RIR 1–2 | 2 × 15 @ RIR 3–4 |
| Jeu · Triceps | 3 × 12–15 @ RIR 1–2 | 2 × 10–12 @ RIR 1–2 | 2 × 12 @ RIR 3–4 |

## 5. Surplus : cycle de 12 semaines

Structure : **ACC6 · D · INT4 · D** (6 semaines d'accumulation, deload, 4 semaines d'intensification avec le single de contrôle en dernière semaine, deload et bilan).

#### Accumulation (S1–S6)

| Jour · exercice (rôle) | S1 · ACC 1/6 | S2 · ACC 2/6 | S3 · ACC 3/6 | S4 · ACC 4/6 | S5 · ACC 5/6 | S6 · ACC 6/6 |
|---|---|---|---|---|---|---|
| Lun · Squat high-bar (Volume) | 7 @ 6,5 · **112,5** + 3×7 · 107,5 | 7 @ 6,5 · **112,5** + 3×7 · 107,5 | 7 @ 7 · **115** + 3×7 · 107,5 | 7 @ 7,5 · **117,5** + 3×7 · 110 | 7 @ 8 · **120** + 3×7 · 115 | 7 @ 8,5 · **122,5** + 3×7 · 117,5 |
| Lun · Bench compétition (Volume) | 7 @ 6,5 · **82,5** + 3×7 · 80 | 7 @ 6,5 · **82,5** + 3×7 · 80 | 7 @ 7 · **85** + 3×7 · 80 | 7 @ 7,5 · **87,5** + 3×7 · 82,5 | 7 @ 8 · **87,5** + 3×7 · 82,5 | 7 @ 8,5 · **90** + 3×7 · 85 |
| Mar · Bench 2ct (pause 2 s) (Modéré) | 6 @ 6,5 · **82,5** + 3×6 · 80 | 6 @ 6,5 · **82,5** + 3×6 · 80 | 6 @ 7 · **82,5** + 3×6 · 77,5 | 6 @ 7,5 · **85** + 3×6 · 80 | 6 @ 8 · **87,5** + 3×6 · 82,5 | 6 @ 8,5 · **87,5** + 3×6 · 82,5 |
| Mer · Deadlift compétition (Lourd) | 5 @ 7 · **137,5** + 3×5 · 130 | 5 @ 7 · **137,5** + 3×5 · 130 | 5 @ 7,5 · **140** + 3×5 · 132,5 | 5 @ 8 · **142,5** + 3×5 · 135 | 5 @ 8,5 · **145** + 3×5 · 137,5 | 5 @ 9 · **147,5** + 3×5 · 140 |
| Mer · Squat pausé 2 s (Technique) | 3×4 @ 6 · 115 | 3×4 @ 6 · 117,5 | 3×4 @ 6 · 117,5 | 3×4 @ 6,5 · 120 | 3×4 @ 6,5 · 120 | 3×4 @ 6,5 · 120 |
| Jeu · Bench 2ct (pause 2 s) (Technique) | 3×4 @ 6 · 85 | 3×4 @ 6 · 85 | 3×4 @ 6 · 87,5 | 3×4 @ 6,5 · 87,5 | 3×4 @ 6,5 · 87,5 | 3×4 @ 6,5 · 87,5 |
| Sam · Squat compétition (Lourd) | 5 @ 7 · **132,5** + 3×5 · 125 | 5 @ 7 · **135** + 3×5 · 127,5 | 5 @ 7,5 · **137,5** + 3×5 · 130 | 5 @ 8 · **140** + 3×5 · 132,5 | 5 @ 8,5 · **142,5** + 3×5 · 135 | 5 @ 9 · **145** + 3×5 · 137,5 |
| Sam · Bench compétition (Lourd) | 5 @ 7 · **90** + 3×5 · 85 | 5 @ 7 · **90** + 3×5 · 85 | 5 @ 7,5 · **92,5** + 3×5 · 87,5 | 5 @ 8 · **95** + 3×5 · 90 | 5 @ 8,5 · **95** + 3×5 · 90 | 5 @ 9 · **97,5** + 3×5 · 92,5 |
| Sam · Deadlift pausé (sous les genoux) (Technique) | 4×4 @ 6 · 115 | 4×4 @ 6 · 115 | 4×4 @ 6 · 115 | 4×4 @ 6,5 · 117,5 | 4×4 @ 6,5 · 117,5 | 4×4 @ 6,5 · 117,5 |
| *Séries de travail S / B / D* | *11 / 15 / 8* | *11 / 15 / 8* | *11 / 15 / 8* | *11 / 15 / 8* | *11 / 15 / 8* | *11 / 15 / 8* |

#### Intensification (S8–S11)

| Jour · exercice (rôle) | S8 · INT 1/4 | S9 · INT 2/4 | S10 · INT 3/4 | S11 · INT 4/4 · contrôle |
|---|---|---|---|---|
| Lun · Squat high-bar (Volume) | 5 @ 7 · **125** + 2×5 · 120 | 5 @ 7,5 · **127,5** + 2×5 · 120 | 5 @ 8 · **130** + 2×5 · 122,5 | 5 @ 8,5 · **132,5** + 2×5 · 125 |
| Lun · Bench compétition (Volume) | 5 @ 7 · **92,5** + 2×5 · 87,5 | 5 @ 7,5 · **92,5** + 2×5 · 87,5 | 5 @ 8 · **95** + 2×5 · 90 | 5 @ 8,5 · **97,5** + 2×5 · 92,5 |
| Mar · Bench 2ct (pause 2 s) (Modéré) | 4 @ 7 · **90** + 2×4 · 85 | 4 @ 7,5 · **92,5** + 2×4 · 87,5 | 4 @ 8 · **92,5** + 2×4 · 87,5 | 4 @ 8,5 · **95** + 2×4 · 90 |
| Mer · Deadlift compétition (Lourd) | 3 @ 7,5 · **150** + 3×3 · 142,5 | 3 @ 8 · **152,5** + 3×3 · 145 | 3 @ 8,5 · **157,5** + 3×3 · 150 | 1 @ 8 · **165** (contrôle) + 3×3 · 152,5 |
| Mer · Squat pausé 2 s (Technique) | 2×3 @ 6,5 · 122,5 | 2×3 @ 6,5 · 125 | 2×3 @ 7 · 127,5 | 2×3 @ 7 · 127,5 |
| Jeu · Bench 2ct (pause 2 s) (Technique) | 2×3 @ 6,5 · 92,5 | 2×3 @ 6,5 · 92,5 | 2×3 @ 7 · 92,5 | 2×3 @ 7 · 92,5 |
| Sam · Squat compétition (Lourd) | 3 @ 7,5 · **147,5** + 3×3 · 140 | 3 @ 8 · **150** + 3×3 · 142,5 | 3 @ 8,5 · **152,5** + 3×3 · 145 | 1 @ 8 · **160** (contrôle) + 3×3 · 147,5 |
| Sam · Bench compétition (Lourd) | 3 @ 7,5 · **100** + 3×3 · 95 | 3 @ 8 · **100** + 3×3 · 95 | 3 @ 8,5 · **102,5** + 3×3 · 97,5 | 1 @ 8 · **107,5** (contrôle) + 3×3 · 97,5 |
| Sam · Deadlift pausé (sous les genoux) (Technique) | 3×3 @ 6,5 · 122,5 | 3×3 @ 6,5 · 122,5 | 3×3 @ 7 · 125 | 3×3 @ 7 · 125 |
| *Séries de travail S / B / D* | *9 / 12 / 7* | *9 / 12 / 7* | *9 / 12 / 7* | *9 / 12 / 7* |

#### Deloads (S7 et S12)

| Jour · exercice (rôle) | S7 · Deload | S12 · Deload · bilan |
|---|---|---|
| Lun · Squat high-bar (Volume) | 2×5 · 110 | 2×3 · 120 |
| Lun · Bench compétition (Volume) | 2×5 · 80 | 2×3 · 87,5 |
| Mar · Bench 2ct (pause 2 s) (Modéré) | 2×4 · 77,5 | 2×2 · 85 |
| Mer · Deadlift compétition (Lourd) | 2×3 · 132,5 | 2×2 · 145 |
| Mer · Squat pausé 2 s (Technique) | 2×2 · 107,5 | 2×2 · 115 |
| Jeu · Bench 2ct (pause 2 s) (Technique) | 2×2 · 77,5 | 2×2 · 82,5 |
| Sam · Squat compétition (Lourd) | 2×3 · 130 | 2×2 · 140 |
| Sam · Bench compétition (Lourd) | 2×3 · 87,5 | 2×2 · 95 |
| Sam · Deadlift pausé (sous les genoux) (Technique) | 2×2 · 105 | 2×2 · 112,5 |
| *Séries de travail S / B / D* | *6 / 8 / 4* | *6 / 8 / 4* |

#### Renforcement

| Jour · exercice | Accumulation | Intensification | Deload |
|---|---|---|---|
| Lun · Rowing buste appuyé | 3 × 10–12 @ RIR 1–2 | 3 × 8–10 @ RIR 1–2 | 2 × 10 @ RIR 3–4 |
| Lun · Leg curl | 3 × 12–15 @ RIR 1–2 | 3 × 10–12 @ RIR 1–2 | 2 × 12 @ RIR 3–4 |
| Mar · Curl marteau | 3 × 12–15 @ RIR 1–2 | 3 × 10–12 @ RIR 1–2 | 2 × 12 @ RIR 3–4 |
| Mar · Élévations latérales | 3 × 15–20 @ RIR 1–2 | 3 × 12–15 @ RIR 1–2 | 2 × 15 @ RIR 3–4 |
| Mar · Triceps | 3 × 12–15 @ RIR 1–2 | 3 × 10–12 @ RIR 1–2 | 2 × 12 @ RIR 3–4 |
| Mar · Oiseau | 3 × 15–20 @ RIR 1–2 | 3 × 12–15 @ RIR 1–2 | 2 × 15 @ RIR 3–4 |
| Mer · Rowing | 3 × 10–12 @ RIR 1–2 | 3 × 8–10 @ RIR 1–2 | 2 × 10 @ RIR 3–4 |
| Jeu · Tractions | 3 × 6–10 @ RIR 1–2 | 3 × 6–10 @ RIR 1–2 | 2 × 5 @ RIR 3–4 |
| Jeu · Curl marteau | 3 × 12–15 @ RIR 1–2 | 3 × 10–12 @ RIR 1–2 | 2 × 12 @ RIR 3–4 |
| Jeu · Élévations latérales | 3 × 15–20 @ RIR 1–2 | 3 × 12–15 @ RIR 1–2 | 2 × 15 @ RIR 3–4 |
| Jeu · Triceps | 3 × 12–15 @ RIR 1–2 | 3 × 10–12 @ RIR 1–2 | 2 × 12 @ RIR 3–4 |

**Lift prioritaire (deadlift)** : la série en plus va sur le premier créneau du deadlift qui n'est pas déjà à 4 séries, dans l'ordre Lourd, Volume, Modéré, Technique (v0.5). En sèche, c'est le deadlift du mercredi (4 séries) ; au maintien et en surplus, où le Lourd est déjà à 4 en accumulation, c'est le deadlift pausé du samedi. En v0.4, la série n'allait que sur le Lourd : au maintien et en surplus, la priorité n'avait alors aucun effet sur les principaux en accumulation. Le leg curl, associé au deadlift, passe aussi à 3 séries.

---

## 6. Ce que le bilan peut changer au cycle suivant

Le bilan juge chaque lift sur le cycle (single de contrôle contre single de contrôle) et décide pour le cycle suivant (§12.3). Effet concret sur tes cycles :

| Phase | Décision | Quand | Effet sur ton cycle suivant |
|---|---|---|---|
| Sèche | **RPE +0,5** | Sous le seuil, fatigue basse | Top set Lourd en ACC : 7,5 → 8 → 8,5 devient 8 → 8,5 → 9 ; en INT : 7,5 → 8 → 8,5 devient 8 → 8,5 → 9. Le plafond reste 9 (INV-04) |
| Sèche | −1 série | Sous le seuil, fatigue haute | séries par semaine en ACC : S 8 → 7 · B 10 → 9 · D 6 (inchangé) ; en INT : S 7 (inchangé) · B 9 (inchangé) · D 6 (inchangé) ; le bonus de RPE est retiré |
| Maintien | +1 série | Sous le seuil, fatigue basse | séries par semaine en ACC : S 10 → 11 · B 13 → 15 · D 8 (inchangé) ; en INT : S 8 → 9 · B 10 → 12 · D 6 → 7 |
| Maintien | −1 série | Sous le seuil, fatigue haute | séries par semaine en ACC : S 10 → 9 · B 13 → 11 · D 8 → 7 ; en INT : S 8 → 7 · B 10 → 9 · D 6 (inchangé) |
| Surplus | +1 série | Sous le seuil, fatigue basse, **ou au-dessus du seuil avec une fatigue basse** | séries par semaine en ACC : S 11 (inchangé) · B 15 (inchangé) · D 8 (inchangé) ; en INT : S 9 → 10 · B 12 → 14 · D 7 → 8 |
| Surplus | −1 série | Sous le seuil, fatigue haute | séries par semaine en ACC : S 11 → 10 · B 15 → 13 · D 8 → 7 ; en INT : S 9 → 8 · B 12 → 10 · D 7 (inchangé) |
| Toutes | Garder | Au-dessus du seuil (sauf surplus ci-dessus) | Rien ne change, sauf l'e1RM et la vitesse prévue |
| Toutes | Vitesse prévue | À partir du 2e bilan, s'il y a eu au moins 2 « plus facile » ou « plus dur » sur le lift | Facteur m corrigé à 50 % vers la vitesse mesurée, entre 0 et 2 : au maintien, m = 1,5 fait passer la progression prévue de +8,9 % à +13,6 % par an |

Les séries ajoutées ou retirées vont sur les créneaux Volume et Modéré du lift (Technique pour le deadlift, qui n'en a pas) ; le Lourd n'est jamais modifié. Elles restent entre −1 et +1 par rapport au template, toujours dans la limite de 4 séries top set compris.

**Limite à connaître** : avec ta règle de 4 séries au plus par mouvement principal, l'accumulation du surplus est déjà au plafond sur tous les créneaux concernés, et celle du maintien l'est pour le deadlift (sa série prioritaire est déjà sur le deadlift pausé). « +1 série » n'agit alors que sur l'intensification. Ce n'est pas un bug : c'est ta limite de 4 séries qui borne le volume. Quand c'est trop simple dans ces blocs, c'est la charge qui monte (par tes validations), pas le nombre de séries.

---

## 7. Deload repoussé : quand tout va bien (v0.5)

Si un bloc se passe sans aucun signal de fatigue, avec des top sets comme prévu ou plus faciles en moyenne, une readiness positive ou neutre et aucun e1RM en baisse, l'app propose de **refaire la semaine au plafond du bloc** avant le deload (au même RPE). Une seule fois par cycle, jamais en préparation de compétition (la date ne bouge pas) ni en déficit agressif, et jamais au-delà de la limite d'INV-08. En intensification, la semaine refaite passe **avant** celle du single de contrôle, qui reste la dernière du cycle.

| Phase | Fin de bloc | Si tout va bien | Nouveau cycle |
|---|---|---|---|
| Sèche (déficit) | ACC3 | Semaine au plafond refaite (Lourd @ 8,5) | ACC4 · D · INT3 · D, 9 semaines |
| Sèche (déficit) | INT3 | Semaine avant le contrôle refaite (Lourd @ 8,5) | ACC3 · D · INT4 · D, 9 semaines |
| Maintien | ACC5 | Refusé : INV-08 : 5 semaines de charge au plus | — |
| Maintien | INT4 | Semaine avant le contrôle refaite (Lourd @ 9) | ACC5 · D · INT5 · D, 12 semaines |
| Surplus | ACC6 | Refusé : INV-08 : 6 semaines de charge au plus | — |
| Surplus | INT4 | Semaine avant le contrôle refaite (Lourd @ 9) | ACC6 · D · INT5 · D, 13 semaines |

Repousser un deload ne rend pas plus fort à lui seul : cela donne une semaine de charge de plus au moment où tu la supportes bien. C'est un des leviers du « c'est trop simple » (voir l'[audit v0.5](./audit-v05.md)).

---

## 8. Préparation de compétition de 16 semaines, selon la phase

Avec une date de compétition, la préparation remplace les cycles off-season. Chaque tableau donne, semaine par semaine, la séance la plus lourde de chaque lift (Lourd, single, essais blancs ou ouvertures). Le [détail jour par jour en sèche](./exemple-competition.md) est dans l'exemple de compétition.

### Sèche (déficit) : ACC3 · D · TRANS3 · D · INT3 · RÉAL3 · AFF · COMP

| Sem. | Bloc | Squat | Bench | Deadlift |
|---|---|---|---|---|
| S1 | ACC 1/3 | Sam : 5 @ 7,5 · **135** + 2×5 · 127,5 | Sam : 5 @ 7,5 · **92,5** + 2×5 · 87,5 | Mer : 5 @ 7,5 · **140** + 3×5 · 132,5 |
| S2 | ACC 2/3 | Sam : 5 @ 8 · **137,5** + 2×5 · 130 | Sam : 5 @ 8 · **92,5** + 2×5 · 87,5 | Mer : 5 @ 8 · **142,5** + 3×5 · 135 |
| S3 | ACC 3/3 | Sam : 5 @ 8,5 · **140** + 2×5 · 132,5 | Sam : 5 @ 8,5 · **95** + 2×5 · 90 | Mer : 5 @ 8,5 · **145** + 3×5 · 137,5 |
| S4 | Deload | Sam : 2×3 · 125 | Sam : 2×3 · 85 | Mer : 2×3 · 130 |
| S5 | TRANS 1/3 | Sam : 4 @ 7,5 · **140** + 2×4 · 132,5 | Sam : 4 @ 7,5 · **95** + 2×4 · 90 | Mer : 4 @ 7,5 · **145** + 3×4 · 137,5 |
| S6 | TRANS 2/3 | Sam : 4 @ 8 · **142,5** + 2×4 · 135 | Sam : 4 @ 8 · **97,5** + 2×4 · 92,5 | Mer : 4 @ 8 · **147,5** + 3×4 · 140 |
| S7 | TRANS 3/3 | Sam : 4 @ 8,5 · **145** + 2×4 · 137,5 | Sam : 4 @ 8,5 · **97,5** + 2×4 · 92,5 | Mer : 4 @ 8,5 · **150** + 3×4 · 142,5 |
| S8 | Deload | Sam : 2×2 · 130 | Sam : 2×2 · 87,5 | Mer : 2×2 · 135 |
| S9 | INT 1/3 | Sam : 3 @ 7,5 · **145** + 2×3 · 137,5 | Sam : 3 @ 7,5 · **97,5** + 2×3 · 92,5 | Mer : 3 @ 7,5 · **150** + 3×3 · 142,5 |
| S10 | INT 2/3 | Sam : 3 @ 8 · **147,5** + 2×3 · 140 | Sam : 3 @ 8 · **100** + 2×3 · 95 | Mer : 3 @ 8 · **152,5** + 3×3 · 145 |
| S11 | INT 3/3 | Sam : 3 @ 8,5 · **150** + 2×3 · 142,5 | Sam : 3 @ 8,5 · **102,5** + 2×3 · 97,5 | Mer : 3 @ 8,5 · **155** + 3×3 · 147,5 |
| S12 | Réalisation 1 | Sam : 1 @ 8 · **157,5** + 2×3 · 140 | Sam : 1 @ 8 · **107,5** + 2×3 · 95 | Mer : 1 @ 8 · **162,5** + 2×3 · 145 |
| S13 | Réalisation 2 (essais blancs) | Sam : essais blancs 152,5 puis 162,5 | Sam : essais blancs 102,5 puis 110 | Sam : essais blancs 157,5 puis 167,5 |
| S14 | Réalisation 3 | Sam : 1 @ 8,5 · **160** + 1×3 · 140 | Sam : 1 @ 8,5 · **110** + 1×3 · 95 | Mer : 2×3 @ 7 · 147,5 |
| S15 | Affûtage | Sam : ouverture **152,5** + 1×2 · 137,5 | Sam : ouverture **102,5** + 1×2 · 92,5 | Mer : ouverture **157,5** + 1×2 · 142,5 |
| S16 | Compétition | Lun : 2×2 · 120 | Lun : 2×2 · 85 | Mer : 1×2 · 110 |

**Tentatives prévues** (calculées en direct le jour J, §13.3) : Squat 152,5 / 165 / 172,5 · Bench 102,5 / 112,5 / 115 · Deadlift 157,5 / 170 / 177,5 · total visé 465 kg. En sèche, pas de bonus d'affûtage : ouverture à 90 % de l'e1RM.

### Maintien : ACC3 · D · TRANS3 · D · INT3 · RÉAL3 · AFF · COMP

| Sem. | Bloc | Squat | Bench | Deadlift |
|---|---|---|---|---|
| S1 | ACC 1/3 | Sam : 5 @ 7,5 · **135** + 3×5 · 127,5 | Sam : 5 @ 7,5 · **92,5** + 3×5 · 87,5 | Mer : 5 @ 7,5 · **140** + 3×5 · 132,5 |
| S2 | ACC 2/3 | Sam : 5 @ 8 · **137,5** + 3×5 · 130 | Sam : 5 @ 8 · **92,5** + 3×5 · 87,5 | Mer : 5 @ 8 · **142,5** + 3×5 · 135 |
| S3 | ACC 3/3 | Sam : 5 @ 8,5 · **140** + 3×5 · 132,5 | Sam : 5 @ 8,5 · **95** + 3×5 · 90 | Mer : 5 @ 8,5 · **145** + 3×5 · 137,5 |
| S4 | Deload | Sam : 2×3 · 125 | Sam : 2×3 · 85 | Mer : 2×3 · 130 |
| S5 | TRANS 1/3 | Sam : 4 @ 8 · **142,5** + 3×4 · 135 | Sam : 4 @ 8 · **97,5** + 3×4 · 92,5 | Mer : 4 @ 8 · **147,5** + 3×4 · 140 |
| S6 | TRANS 2/3 | Sam : 4 @ 8,5 · **145** + 3×4 · 137,5 | Sam : 4 @ 8,5 · **97,5** + 3×4 · 92,5 | Mer : 4 @ 8,5 · **150** + 3×4 · 142,5 |
| S7 | TRANS 3/3 | Sam : 4 @ 9 · **147,5** + 3×4 · 140 | Sam : 4 @ 9 · **100** + 3×4 · 95 | Mer : 4 @ 9 · **152,5** + 3×4 · 145 |
| S8 | Deload | Sam : 2×2 · 132,5 | Sam : 2×2 · 90 | Mer : 2×2 · 137,5 |
| S9 | INT 1/3 | Sam : 3 @ 8 · **147,5** + 2×3 · 140 | Sam : 3 @ 8 · **100** + 2×3 · 95 | Mer : 3 @ 8 · **152,5** + 3×3 · 145 |
| S10 | INT 2/3 | Sam : 3 @ 8,5 · **152,5** + 2×3 · 145 | Sam : 3 @ 8,5 · **102,5** + 2×3 · 97,5 | Mer : 3 @ 8,5 · **155** + 3×3 · 147,5 |
| S11 | INT 3/3 | Sam : 3 @ 9 · **155** + 2×3 · 147,5 | Sam : 3 @ 9 · **105** + 2×3 · 100 | Mer : 3 @ 9 · **157,5** + 3×3 · 150 |
| S12 | Réalisation 1 | Sam : 1 @ 8 · **160** + 2×3 · 142,5 | Sam : 1 @ 8 · **107,5** + 2×3 · 95 | Mer : 1 @ 8 · **165** + 2×3 · 147,5 |
| S13 | Réalisation 2 (essais blancs) | Sam : essais blancs 157,5 puis 165 | Sam : essais blancs 105 puis 112,5 | Sam : essais blancs 162,5 puis 170 |
| S14 | Réalisation 3 | Sam : 1 @ 8,5 · **162,5** + 1×3 · 142,5 | Sam : 1 @ 8,5 · **110** + 1×3 · 95 | Mer : 2×3 @ 7 · 150 |
| S15 | Affûtage | Sam : ouverture **157,5** + 1×2 · 142,5 | Sam : ouverture **105** + 1×2 · 95 | Mer : ouverture **162,5** + 1×2 · 145 |
| S16 | Compétition | Lun : 2×2 · 125 | Lun : 2×2 · 87,5 | Mer : 1×2 · 112,5 |

**Tentatives prévues** (calculées en direct le jour J, §13.3) : Squat 157,5 / 167,5 / 175 · Bench 105 / 112,5 / 117,5 · Deadlift 162,5 / 172,5 / 180 · total visé 472,5 kg. Hors sèche, le moteur compte +1 % d'affûtage : ouverture à 91 %.

### Surplus : ACC5 · D · TRANS3 · INT2 · RÉAL3 · AFF · COMP

| Sem. | Bloc | Squat | Bench | Deadlift |
|---|---|---|---|---|
| S1 | ACC 1/5 | Sam : 5 @ 7 · **132,5** + 3×5 · 125 | Sam : 5 @ 7 · **90** + 3×5 · 85 | Mer : 5 @ 7 · **137,5** + 3×5 · 130 |
| S2 | ACC 2/5 | Sam : 5 @ 7,5 · **135** + 3×5 · 127,5 | Sam : 5 @ 7,5 · **92,5** + 3×5 · 87,5 | Mer : 5 @ 7,5 · **140** + 3×5 · 132,5 |
| S3 | ACC 3/5 | Sam : 5 @ 8 · **137,5** + 3×5 · 130 | Sam : 5 @ 8 · **92,5** + 3×5 · 87,5 | Mer : 5 @ 8 · **142,5** + 3×5 · 135 |
| S4 | ACC 4/5 | Sam : 5 @ 8,5 · **140** + 3×5 · 132,5 | Sam : 5 @ 8,5 · **95** + 3×5 · 90 | Mer : 5 @ 8,5 · **145** + 3×5 · 137,5 |
| S5 | ACC 5/5 | Sam : 5 @ 9 · **142,5** + 3×5 · 135 | Sam : 5 @ 9 · **97,5** + 3×5 · 92,5 | Mer : 5 @ 9 · **147,5** + 3×5 · 140 |
| S6 | Deload | Sam : 2×3 · 127,5 | Sam : 2×3 · 87,5 | Mer : 2×3 · 132,5 |
| S7 | TRANS 1/3 | Sam : 4 @ 8 · **145** + 3×4 · 137,5 | Sam : 4 @ 8 · **97,5** + 3×4 · 92,5 | Mer : 4 @ 8 · **147,5** + 3×4 · 140 |
| S8 | TRANS 2/3 | Sam : 4 @ 8,5 · **147,5** + 3×4 · 140 | Sam : 4 @ 8,5 · **100** + 3×4 · 95 | Mer : 4 @ 8,5 · **150** + 3×4 · 142,5 |
| S9 | TRANS 3/3 | Sam : 4 @ 9 · **150** + 3×4 · 142,5 | Sam : 4 @ 9 · **100** + 3×4 · 95 | Mer : 4 @ 9 · **152,5** + 3×4 · 145 |
| S10 | INT 1/2 | Sam : 3 @ 8,5 · **152,5** + 3×3 · 145 | Sam : 3 @ 8,5 · **102,5** + 3×3 · 97,5 | Mer : 3 @ 8,5 · **157,5** + 3×3 · 150 |
| S11 | INT 2/2 | Sam : 3 @ 9 · **155** + 3×3 · 147,5 | Sam : 3 @ 9 · **105** + 3×3 · 100 | Mer : 3 @ 9 · **160** + 3×3 · 152,5 |
| S12 | Réalisation 1 | Sam : 1 @ 8 · **160** + 2×3 · 142,5 | Sam : 1 @ 8 · **107,5** + 2×3 · 95 | Mer : 1 @ 8 · **165** + 2×3 · 147,5 |
| S13 | Réalisation 2 (essais blancs) | Sam : essais blancs 157,5 puis 165 | Sam : essais blancs 107,5 puis 112,5 | Sam : essais blancs 162,5 puis 170 |
| S14 | Réalisation 3 | Sam : 1 @ 8,5 · **162,5** + 1×3 · 142,5 | Sam : 1 @ 8,5 · **110** + 1×3 · 95 | Mer : 2×3 @ 7 · 150 |
| S15 | Affûtage | Sam : ouverture **157,5** + 1×2 · 142,5 | Sam : ouverture **107,5** + 1×2 · 97,5 | Mer : ouverture **162,5** + 1×2 · 145 |
| S16 | Compétition | Lun : 2×2 · 125 | Lun : 2×2 · 90 | Mer : 1×2 · 112,5 |

**Tentatives prévues** (calculées en direct le jour J, §13.3) : Squat 157,5 / 167,5 / 175 · Bench 107,5 / 115 / 120 · Deadlift 162,5 / 172,5 / 180 · total visé 475 kg. Hors sèche, le moteur compte +1 % d'affûtage : ouverture à 91 %.

### Après la compétition

Le cycle off-season qui suit une compétition, ou un test de max, commence par une **semaine de transition** au format deload (§13.6 de la spécification, v0.7) : 2 séries par créneau, sans top set, à 80 % de l'e1RM au plus, avec le renforcement d'un deload. L'accumulation reprend la semaine d'après.

| Phase | Cycle après la compétition | Samedi de la transition |
|---|---|---|
| Sèche (déficit) | T · ACC3 · D · INT3 · D (9 sem.) | Squat compétition 2×3 · 125 ; Bench compétition 2×3 · 85 ; Deadlift pausé (sous les genoux) 2×2 · 102,5 |
| Maintien | T · ACC5 · D · INT4 · D (12 sem.) | Squat compétition 2×3 · 125 ; Bench compétition 2×3 · 85 ; Deadlift pausé (sous les genoux) 2×2 · 102,5 |
| Surplus | T · ACC6 · D · INT4 · D (13 sem.) | Squat compétition 2×3 · 127,5 ; Bench compétition 2×3 · 87,5 ; Deadlift pausé (sous les genoux) 2×2 · 102,5 |

T : semaine de transition. Les charges sont calculées ici sur les e1RM de départ ; dans l'app, elles partent des e1RM recalés par le résultat de la compétition.

---

## 9. La forme de la préparation selon le temps restant

Le planificateur (§7.5) construit la préparation à rebours depuis la date : compétition, affûtage, réalisation, puis les blocs du milieu répartis selon la phase, avec un deload au plus tard toutes les 4 (sèche), 5 (maintien) ou 6 (surplus) semaines de charge. Au-delà de 20 semaines, il place d'abord des cycles off-season complets.

| Semaines avant la compétition | Sèche | Maintien | Surplus |
|---|---|---|---|
| 4 | RÉAL2 · AFF · COMP | RÉAL2 · AFF · COMP | RÉAL2 · AFF · COMP |
| 5 | RÉAL3 · AFF · COMP | RÉAL3 · AFF · COMP | RÉAL3 · AFF · COMP |
| 6 | INT2 · RÉAL2 · AFF · COMP | INT2 · RÉAL2 · AFF · COMP | INT2 · RÉAL2 · AFF · COMP |
| 7 | INT3 · RÉAL2 · AFF · COMP | INT3 · RÉAL2 · AFF · COMP | INT3 · RÉAL2 · AFF · COMP |
| 8 | INT4 · RÉAL2 · AFF · COMP | INT4 · RÉAL2 · AFF · COMP | INT4 · RÉAL2 · AFF · COMP |
| 9 | TRANS3 · INT2 · RÉAL2 · AFF · COMP | TRANS3 · INT2 · RÉAL2 · AFF · COMP | TRANS3 · INT2 · RÉAL2 · AFF · COMP |
| 10 | TRANS3 · D · INT2 · RÉAL2 · AFF · COMP | TRANS3 · INT3 · RÉAL2 · AFF · COMP | TRANS4 · INT2 · RÉAL2 · AFF · COMP |
| 11 | TRANS3 · D · INT3 · RÉAL2 · AFF · COMP | TRANS3 · D · INT3 · RÉAL2 · AFF · COMP | TRANS4 · D · INT2 · RÉAL2 · AFF · COMP |
| 12 | TRANS3 · D · INT3 · RÉAL3 · AFF · COMP | TRANS3 · D · INT3 · RÉAL3 · AFF · COMP | TRANS4 · D · INT2 · RÉAL3 · AFF · COMP |
| 13 | TRANS4 · D · INT3 · RÉAL3 · AFF · COMP | TRANS4 · D · INT3 · RÉAL3 · AFF · COMP | TRANS4 · D · INT3 · RÉAL3 · AFF · COMP |
| 14 | TRANS4 · D · INT4 · RÉAL3 · AFF · COMP | ACC3 · D · TRANS3 · INT2 · RÉAL3 · AFF · COMP | TRANS5 · D · INT3 · RÉAL3 · AFF · COMP |
| 15 | ACC3 · D · TRANS3 · D · INT2 · RÉAL3 · AFF · COMP | ACC3 · D · TRANS3 · D · INT2 · RÉAL3 · AFF · COMP | ACC4 · D · TRANS3 · INT2 · RÉAL3 · AFF · COMP |
| 16 | ACC3 · D · TRANS3 · D · INT3 · RÉAL3 · AFF · COMP | ACC3 · D · TRANS3 · D · INT3 · RÉAL3 · AFF · COMP | ACC5 · D · TRANS3 · INT2 · RÉAL3 · AFF · COMP |
| 17 | ACC3 · D · TRANS4 · D · INT3 · RÉAL3 · AFF · COMP | ACC4 · D · TRANS3 · D · INT3 · RÉAL3 · AFF · COMP | ACC5 · D · TRANS3 · D · INT2 · RÉAL3 · AFF · COMP |
| 18 | ACC3 · D · TRANS4 · D · INT4 · RÉAL3 · AFF · COMP | ACC5 · D · TRANS3 · D · INT3 · RÉAL3 · AFF · COMP | ACC6 · D · TRANS4 · INT2 · RÉAL3 · AFF · COMP |
| 19 | ACC3 · D · ACC3 · D · TRANS3 · D · INT2 · RÉAL3 · AFF · COMP | ACC5 · D · TRANS4 · D · INT3 · RÉAL3 · AFF · COMP | ACC6 · D · TRANS4 · D · INT2 · RÉAL3 · AFF · COMP |
| 20 | ACC3 · D · ACC3 · D · TRANS3 · D · INT3 · RÉAL3 · AFF · COMP | ACC3 · D · ACC3 · D · TRANS3 · D · INT3 · RÉAL3 · AFF · COMP | ACC6 · D · TRANS4 · D · INT3 · RÉAL3 · AFF · COMP |
| 21 | 1 cycle off-season (8 sem.) · TRANS4 · D · INT3 · RÉAL3 · AFF · COMP | ACC4 · D · ACC3 · D · TRANS3 · D · INT3 · RÉAL3 · AFF · COMP | ACC6 · D · TRANS5 · D · INT3 · RÉAL3 · AFF · COMP |
| 22 | 1 cycle off-season (8 sem.) · TRANS4 · D · INT4 · RÉAL3 · AFF · COMP | ACC4 · D · ACC4 · D · TRANS3 · D · INT3 · RÉAL3 · AFF · COMP | ACC5 · D · ACC5 · D · TRANS3 · INT2 · RÉAL3 · AFF · COMP |
| 23 | 1 cycle off-season (8 sem.) · ACC3 · D · TRANS3 · D · INT2 · RÉAL3 · AFF · COMP | 1 cycle off-season (11 sem.) · TRANS3 · D · INT3 · RÉAL3 · AFF · COMP | ACC5 · D · ACC5 · D · TRANS3 · D · INT2 · RÉAL3 · AFF · COMP |
| 24 | 1 cycle off-season (8 sem.) · ACC3 · D · TRANS3 · D · INT3 · RÉAL3 · AFF · COMP | 1 cycle off-season (11 sem.) · TRANS4 · D · INT3 · RÉAL3 · AFF · COMP | 1 cycle off-season (12 sem.) · TRANS4 · D · INT2 · RÉAL3 · AFF · COMP |

Abréviations : ACC accumulation, TRANS transmutation, INT intensification, D deload, RÉAL réalisation, AFF affûtage, COMP semaine de compétition. Chaque ligne passe le validateur d'invariants (§2) ; l'[audit](./reference/audit.js) le vérifie de 2 à 60 semaines, pour les 3 phases, les 3 niveaux et les 3 templates.
