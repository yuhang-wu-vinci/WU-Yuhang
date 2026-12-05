# Exemple : préparation de compétition sur 16 semaines (déficit puis compétition, S 170 / B 115 / D 175)

> Tu n'as pas de date de compétition pour l'instant : ton programme en cours est dans [`programme-actuel.md`](./programme-actuel.md). Ce document montre ce que ferait le moteur avec une compétition, ici hypothétique.
>
> Programme produit par les règles de la [spécification](./specification.md) (v0.7 : charges des 16 semaines vérifiées avec le moteur de référence, identiques à la v0.5 ; la v0.7 y ajoute les repos prescrits, la durée des séances et la semaine de transition après la compétition). Chaque charge est calculée avec ses formules (table RPE, back-offs, arrondis). Toutes les charges sont **indicatives** : dans l'app, elles sont recalculées chaque semaine à partir de tes séries réelles (§11), et en direct après chaque top set (§10.3).

---

## 1. Hypothèses

| Élément | Valeur retenue |
|---|---|
| e1RM de départ | Squat **170** · Bench **115** · Deadlift **175** kg (performances actuelles, en déficit) |
| Variantes (ratios a priori) | Squat high-bar 156,4 · squat pausé 147,9 · bench 2ct 109,2 · deadlift pausé 145,2 kg |
| Nutrition | Déficit modéré (−0,5 %/sem.) en S1–S3, **diet break en S4** (les fêtes), déficit en S5–S10, **maintien en S11–S16**. Ces choix sont ceux de l'athlète : le moteur cale le diet break sur le deload et rappelle de finir le déficit avant J-28, mais il ne change jamais la phase lui-même (§8.4, §8.5). Ici, le déficit se termine à J-41 |
| Compétition | **Hypothétique** : samedi 27 mars 2027, soit 16 semaines à partir du lundi 7 décembre 2026. Pesée IPF à 2 h : poids projeté ≈ 78,7 kg à J-7, sous la cible de 84,2 kg (83 kg + 1,5 %), donc rien à faire (§8.4) |
| Style | Squat low-bar (d'où le high-bar à 0,92), deadlift conventionnel |
| Lift prioritaire | **Deadlift** (D/S = 175 / 170 = 1,03, sous la plage de référence 1,05–1,25). Effets : +1 back-off sur le DL du mercredi, leg curl en 3 séries (l'extension lombaire est désactivée pour l'instant) |
| Ajout A1 | Tractions le jeudi (validé) |
| Matériel et incrément | Barre et disques seulement : variantes à la barre, 2,5 kg d'incrément (disques de 1,25 kg) |
| Simplification | e1RM **constants** sur les 16 semaines. En réel, si tu progresses, toutes les charges suivent (§9) |

**Contraintes respectées partout** : mouvements principaux à 4 séries de travail maximum, top set compris (dans cet exemple, seul le deadlift du mercredi atteint 4 séries, grâce au statut prioritaire) ; renforcement à 3 séries maximum (seul le leg curl les atteint).

---

## 2. Plan macro (planificateur, W = 16, phase dominante : déficit)

| Sem. | Lundi | Bloc | Sem. du bloc | Phase nutrition | RPE top set Lourd | Repères |
|---|---|---|---|---|---|---|
| S1 | 07/12/26 | Accumulation | 1/3 | Déficit | 5 reps @ 7,5 |  |
| S2 | 14/12/26 | Accumulation | 2/3 | Déficit | 5 reps @ 8 |  |
| S3 | 21/12/26 | Accumulation | 3/3 | Déficit | 5 reps @ 8,5 |  |
| S4 | 28/12/26 | Deload | 1/1 | Maintien | — | Fêtes : deload, diet break décidé par l'athlète |
| S5 | 04/01/27 | Transmutation | 1/3 | Déficit | 4 reps @ 7,5 |  |
| S6 | 11/01/27 | Transmutation | 2/3 | Déficit | 4 reps @ 8 |  |
| S7 | 18/01/27 | Transmutation | 3/3 | Déficit | 4 reps @ 8,5 |  |
| S8 | 25/01/27 | Deload | 1/1 | Déficit | — | Deload |
| S9 | 01/02/27 | Intensification | 1/3 | Déficit | 3 reps @ 7,5 |  |
| S10 | 08/02/27 | Intensification | 2/3 | Déficit | 3 reps @ 8 | Dernière semaine de déficit |
| S11 | 15/02/27 | Intensification | 3/3 | Maintien | 3 reps @ 8,5 | Retour au maintien |
| S12 | 22/02/27 | Réalisation | 1/3 | Maintien | single @ 8 | Premiers singles |
| S13 | 01/03/27 | Réalisation | 2/3 | Maintien | 2e essai ≤ 9 | **Mock meet samedi (J-21)** |
| S14 | 08/03/27 | Réalisation | 3/3 | Maintien | single @ 8,5 | Derniers lourds S/B samedi (J-14) |
| S15 | 15/03/27 | Affûtage | 1/1 | Maintien | ouvertures ≤ 7 | Ouvertures DL (J-10) puis S/B (J-7) |
| S16 | 22/03/27 | Semaine de compétition | 1/1 | Maintien | ≤ 85 % ouverture | **Compétition samedi 27/03/2027** |

Pourquoi cette forme ? En déficit, le planificateur penche vers l'intensité (pondération 30/35/35) et des blocs courts de 3 semaines, avec un deload au maximum toutes les 4 semaines de charge. Le deload de S4 tombe sur les fêtes : le moteur y cale le diet break que tu as décidé (§8.5).

---

## 3. Renforcement par bloc

| Jour | Exercice | ACC (S1–S3) | TRANS (S5–S7) | INT (S9–S11) | RÉAL (S12–S14) |
|---|---|---|---|---|---|
| Lun | Rowing buste appuyé | 2 × 10–12 @ RIR 1–2 | 2 × 8–12 @ RIR 1–2 | 2 × 8–10 @ RIR 1–2 | 2 × 8–10 @ RIR 2–3 |
| Lun | Leg curl | 3 × 12–15 @ RIR 1–2 | 3 × 10–15 @ RIR 1–2 | 3 × 10–12 @ RIR 1–2 | 3 × 10–12 @ RIR 2–3 |
| Mar | Curl marteau | 2 × 12–15 @ RIR 1–2 | 2 × 10–15 @ RIR 1–2 | 2 × 10–12 @ RIR 1–2 | 2 × 10–12 @ RIR 2–3 |
| Mar | Élévations latérales | 2 × 15–20 @ RIR 1–2 | 2 × 12–20 @ RIR 1–2 | 2 × 12–15 @ RIR 1–2 | 2 × 12–15 @ RIR 2–3 |
| Mar | Triceps | 2 × 12–15 @ RIR 1–2 | 2 × 10–15 @ RIR 1–2 | 2 × 10–12 @ RIR 1–2 | 2 × 10–12 @ RIR 2–3 |
| Mar | Oiseau | 2 × 15–20 @ RIR 1–2 | 2 × 12–20 @ RIR 1–2 | 2 × 12–15 @ RIR 1–2 | 2 × 12–15 @ RIR 2–3 |
| Mer | Rowing | 2 × 10–12 @ RIR 1–2 | 2 × 8–12 @ RIR 1–2 | 2 × 8–10 @ RIR 1–2 | 2 × 8–10 @ RIR 2–3 |
| Jeu | Tractions | 2 × 6–10 @ RIR 1–2 | 2 × 6–10 @ RIR 1–2 | 2 × 5–8 @ RIR 1–2 | 2 × 5–8 @ RIR 2–3 |
| Jeu | Curl marteau | 2 × 12–15 @ RIR 1–2 | 2 × 10–15 @ RIR 1–2 | 2 × 10–12 @ RIR 1–2 | 2 × 10–12 @ RIR 2–3 |
| Jeu | Élévations latérales | 2 × 15–20 @ RIR 1–2 | 2 × 12–20 @ RIR 1–2 | 2 × 12–15 @ RIR 1–2 | 2 × 12–15 @ RIR 2–3 |
| Jeu | Triceps | 2 × 12–15 @ RIR 1–2 | 2 × 10–15 @ RIR 1–2 | 2 × 10–12 @ RIR 1–2 | 2 × 10–12 @ RIR 2–3 |

- **Deload** : 2 séries au maintien (S4), 1 série en déficit (S8), RIR 3–4, mêmes exercices.
- **Affûtage (S15)** : haut du corps seulement, 1 série à RIR ≥ 3. Rien pour les jambes.
- **Semaine de compétition (S16)** : aucun renforcement.
- **Progression** : double progression (§9.7). Quand toutes les séries atteignent le haut de la plage au RIR visé, la charge monte d'un incrément.

---

## 4. Mouvements principaux, semaine par semaine

**Lecture** : `1 × 5 @ RPE 7,5 + 2 × 5 @ RPE 6,5 | 135 kg → 127,5 kg` se lit ainsi :

- un **top set** de 5 reps à RPE 7,5 (≈ 135 kg) ;
- puis **2 back-offs** de 5 reps à RPE 6,5 (≈ 127,5 kg).

Les back-offs sont recalculées d'après ton top set **réel**. 3 séries au total, donc ≤ 4. Les échauffements sont générés à part et ne comptent pas.

### Bloc 1 · Accumulation (S1–S3) : hypertrophie, capacité de travail, technique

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
|  | Deadlift pausé (2 s sous les genoux) | Technique | 2 × 4 @ RPE 6,5 | 115 kg |

### S4 · Deload (fêtes, diet break décidé par l'athlète)

#### S4 — Deload · Maintien · semaine du 28/12/2026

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
|  | Deadlift pausé (2 s sous les genoux) | Technique | 2 × 2 @ 90 % de la charge prévue en S-1 (pas de top set) | 102,5 kg |

> Deload = 2 × (reps du bloc − 2) à 90 % de la charge prévue en S3, pas de top set. Le volume baisse de moitié environ et l'intensité de 10 %.

### Bloc 2 · Transmutation (S5–S7) : force sur volume modéré

#### S5 — Transmutation 1 · Déficit · semaine du 04/01/2027

| Jour | Exercice | Rôle | Prescription | Charges indicatives |
|---|---|---|---|---|
| Lun | Squat high-bar | Volume | 1 × 6 @ RPE 7 + 2 × 6 @ RPE 6 | 120 kg → 115 kg (−4,2 %) |
|  | Bench compétition | Volume | 1 × 6 @ RPE 7 + 2 × 6 @ RPE 6 | 87,5 kg → 82,5 kg (−5,7 %) |
| Mar | Bench 2ct (pause 2 s) | Modéré | 1 × 5 @ RPE 7 + 1 × 5 @ RPE 6 | 85 kg → 80 kg (−5,9 %) |
| Mer | Deadlift compétition | Lourd | 1 × 4 @ RPE 7,5 + 3 × 4 @ RPE 6,5 | 145 kg → 137,5 kg (−5,2 %) |
|  | Squat pausé 2 s | Technique | 2 × 3 @ RPE 6 | 120 kg |
| Jeu | Bench 2ct (pause 2 s) | Technique | 2 × 3 @ RPE 6 | 87,5 kg |
| Sam | Squat compétition | Lourd | 1 × 4 @ RPE 7,5 + 2 × 4 @ RPE 6,5 | 140 kg → 132,5 kg (−5,4 %) |
|  | Bench compétition | Lourd | 1 × 4 @ RPE 7,5 + 2 × 4 @ RPE 6,5 | 95 kg → 90 kg (−5,3 %) |
|  | Deadlift pausé (2 s sous les genoux) | Technique | 2 × 3 @ RPE 6 | 117,5 kg |

#### S6 — Transmutation 2 · Déficit · semaine du 11/01/2027

| Jour | Exercice | Rôle | Prescription | Charges indicatives |
|---|---|---|---|---|
| Lun | Squat high-bar | Volume | 1 × 6 @ RPE 7,5 + 2 × 6 @ RPE 6,5 | 120 kg → 115 kg (−4,2 %) |
|  | Bench compétition | Volume | 1 × 6 @ RPE 7,5 + 2 × 6 @ RPE 6,5 | 90 kg → 85 kg (−5,6 %) |
| Mar | Bench 2ct (pause 2 s) | Modéré | 1 × 5 @ RPE 7,5 + 1 × 5 @ RPE 6,5 | 87,5 kg → 82,5 kg (−5,7 %) |
| Mer | Deadlift compétition | Lourd | 1 × 4 @ RPE 8 + 3 × 4 @ RPE 7 | 147,5 kg → 140 kg (−5,1 %) |
|  | Squat pausé 2 s | Technique | 2 × 3 @ RPE 6,5 | 122,5 kg |
| Jeu | Bench 2ct (pause 2 s) | Technique | 2 × 3 @ RPE 6,5 | 90 kg |
| Sam | Squat compétition | Lourd | 1 × 4 @ RPE 8 + 2 × 4 @ RPE 7 | 142,5 kg → 135 kg (−5,3 %) |
|  | Bench compétition | Lourd | 1 × 4 @ RPE 8 + 2 × 4 @ RPE 7 | 97,5 kg → 92,5 kg (−5,1 %) |
|  | Deadlift pausé (2 s sous les genoux) | Technique | 2 × 3 @ RPE 6,5 | 120 kg |

#### S7 — Transmutation 3 · Déficit · semaine du 18/01/2027

| Jour | Exercice | Rôle | Prescription | Charges indicatives |
|---|---|---|---|---|
| Lun | Squat high-bar | Volume | 1 × 6 @ RPE 8 + 2 × 6 @ RPE 7 | 122,5 kg → 117,5 kg (−4,1 %) |
|  | Bench compétition | Volume | 1 × 6 @ RPE 8 + 2 × 6 @ RPE 7 | 90 kg → 85 kg (−5,6 %) |
| Mar | Bench 2ct (pause 2 s) | Modéré | 1 × 5 @ RPE 8 + 1 × 5 @ RPE 7 | 87,5 kg → 82,5 kg (−5,7 %) |
| Mer | Deadlift compétition | Lourd | 1 × 4 @ RPE 8,5 + 3 × 4 @ RPE 7,5 | 147,5 kg → 140 kg (−5,1 %) |
|  | Squat pausé 2 s | Technique | 2 × 3 @ RPE 6,5 | 122,5 kg |
| Jeu | Bench 2ct (pause 2 s) | Technique | 2 × 3 @ RPE 6,5 | 90 kg |
| Sam | Squat compétition | Lourd | 1 × 4 @ RPE 8,5 + 2 × 4 @ RPE 7,5 | 145 kg → 137,5 kg (−5,2 %) |
|  | Bench compétition | Lourd | 1 × 4 @ RPE 8,5 + 2 × 4 @ RPE 7,5 | 97,5 kg → 92,5 kg (−5,1 %) |
|  | Deadlift pausé (2 s sous les genoux) | Technique | 2 × 3 @ RPE 6,5 | 120 kg |

### S8 · Deload

#### S8 — Deload · Déficit · semaine du 25/01/2027

| Jour | Exercice | Rôle | Prescription | Charges indicatives |
|---|---|---|---|---|
| Lun | Squat high-bar | Volume | 2 × 4 @ 90 % de la charge prévue en S-1 (pas de top set) | 110 kg |
|  | Bench compétition | Volume | 2 × 4 @ 90 % de la charge prévue en S-1 (pas de top set) | 80 kg |
| Mar | Bench 2ct (pause 2 s) | Modéré | 2 × 3 @ 90 % de la charge prévue en S-1 (pas de top set) | 77,5 kg |
| Mer | Deadlift compétition | Lourd | 2 × 2 @ 90 % de la charge prévue en S-1 (pas de top set) | 132,5 kg |
|  | Squat pausé 2 s | Technique | 2 × 2 @ 90 % de la charge prévue en S-1 (pas de top set) | 110 kg |
| Jeu | Bench 2ct (pause 2 s) | Technique | 2 × 2 @ 90 % de la charge prévue en S-1 (pas de top set) | 80 kg |
| Sam | Squat compétition | Lourd | 2 × 2 @ 90 % de la charge prévue en S-1 (pas de top set) | 130 kg |
|  | Bench compétition | Lourd | 2 × 2 @ 90 % de la charge prévue en S-1 (pas de top set) | 87,5 kg |
|  | Deadlift pausé (2 s sous les genoux) | Technique | 2 × 2 @ 90 % de la charge prévue en S-1 (pas de top set) | 107,5 kg |

### Bloc 3 · Intensification (S9–S11) : force maximale, retour au maintien en S11

#### S9 — Intensification 1 · Déficit · semaine du 01/02/2027

| Jour | Exercice | Rôle | Prescription | Charges indicatives |
|---|---|---|---|---|
| Lun | Squat high-bar | Volume | 1 × 5 @ RPE 7 + 1 × 5 @ RPE 6 | 122,5 kg → 117,5 kg (−4,1 %) |
|  | Bench compétition | Volume | 1 × 5 @ RPE 7 + 1 × 5 @ RPE 6 | 90 kg → 85 kg (−5,6 %) |
| Mar | Bench 2ct (pause 2 s) | Modéré | 1 × 4 @ RPE 7 + 1 × 4 @ RPE 6 | 87,5 kg → 82,5 kg (−5,7 %) |
| Mer | Deadlift compétition | Lourd | 1 × 3 @ RPE 7,5 + 3 × 3 @ RPE 6,5 | 147,5 kg → 140 kg (−5,1 %) |
|  | Squat pausé 2 s | Technique | 2 × 3 @ RPE 6,5 | 122,5 kg |
| Jeu | Bench 2ct (pause 2 s) | Technique | 2 × 3 @ RPE 6,5 | 90 kg |
| Sam | Squat compétition | Lourd | 1 × 3 @ RPE 7,5 + 2 × 3 @ RPE 6,5 | 145 kg → 137,5 kg (−5,2 %) |
|  | Bench compétition | Lourd | 1 × 3 @ RPE 7,5 + 2 × 3 @ RPE 6,5 | 97,5 kg → 92,5 kg (−5,1 %) |
|  | Deadlift pausé (2 s sous les genoux) | Technique | 2 × 3 @ RPE 6,5 | 120 kg |

#### S10 — Intensification 2 · Déficit · semaine du 08/02/2027

| Jour | Exercice | Rôle | Prescription | Charges indicatives |
|---|---|---|---|---|
| Lun | Squat high-bar | Volume | 1 × 5 @ RPE 7,5 + 1 × 5 @ RPE 6,5 | 125 kg → 117,5 kg (−6 %) |
|  | Bench compétition | Volume | 1 × 5 @ RPE 7,5 + 1 × 5 @ RPE 6,5 | 92,5 kg → 87,5 kg (−5,4 %) |
| Mar | Bench 2ct (pause 2 s) | Modéré | 1 × 4 @ RPE 7,5 + 1 × 4 @ RPE 6,5 | 90 kg → 85 kg (−5,6 %) |
| Mer | Deadlift compétition | Lourd | 1 × 3 @ RPE 8 + 3 × 3 @ RPE 7 | 150 kg → 142,5 kg (−5 %) |
|  | Squat pausé 2 s | Technique | 2 × 3 @ RPE 7 | 125 kg |
| Jeu | Bench 2ct (pause 2 s) | Technique | 2 × 3 @ RPE 7 | 92,5 kg |
| Sam | Squat compétition | Lourd | 1 × 3 @ RPE 8 + 2 × 3 @ RPE 7 | 147,5 kg → 140 kg (−5,1 %) |
|  | Bench compétition | Lourd | 1 × 3 @ RPE 8 + 2 × 3 @ RPE 7 | 100 kg → 95 kg (−5 %) |
|  | Deadlift pausé (2 s sous les genoux) | Technique | 2 × 3 @ RPE 7 | 122,5 kg |

#### S11 — Intensification 3 · Maintien · semaine du 15/02/2027

| Jour | Exercice | Rôle | Prescription | Charges indicatives |
|---|---|---|---|---|
| Lun | Squat high-bar | Volume | 1 × 5 @ RPE 8 + 2 × 5 @ RPE 7 | 127,5 kg → 120 kg (−5,9 %) |
|  | Bench compétition | Volume | 1 × 5 @ RPE 8 + 2 × 5 @ RPE 7 | 92,5 kg → 87,5 kg (−5,4 %) |
| Mar | Bench 2ct (pause 2 s) | Modéré | 1 × 4 @ RPE 8 + 1 × 4 @ RPE 7 | 92,5 kg → 87,5 kg (−5,4 %) |
| Mer | Deadlift compétition | Lourd | 1 × 3 @ RPE 8,5 + 3 × 3 @ RPE 7,5 | 152,5 kg → 145 kg (−4,9 %) |
|  | Squat pausé 2 s | Technique | 2 × 3 @ RPE 7 | 125 kg |
| Jeu | Bench 2ct (pause 2 s) | Technique | 2 × 3 @ RPE 7 | 92,5 kg |
| Sam (J-35) | Squat compétition | Lourd | 1 × 3 @ RPE 8,5 + 2 × 3 @ RPE 7,5 | 150 kg → 142,5 kg (−5 %) |
|  | Bench compétition | Lourd | 1 × 3 @ RPE 8,5 + 2 × 3 @ RPE 7,5 | 100 kg → 95 kg (−5 %) |
|  | Deadlift pausé (2 s sous les genoux) | Technique | 2 × 3 @ RPE 7 | 122,5 kg |

> Passage au maintien : le nombre de séries suit la nouvelle phase (Volume 2 → 3 séries), mais la vague RPE reste celle du bloc, figée en déficit (8,5 et pas 9). C'est la règle INV-09.

### Bloc 4 · Réalisation (S12–S14) : singles, mock meet, derniers lourds

#### S12 — Réalisation 1 · Maintien · semaine du 22/02/2027

| Jour | Exercice | Rôle | Prescription | Charges indicatives |
|---|---|---|---|---|
| Lun (J-33) | Squat compétition | Volume | 1 × 3 @ RPE 7 + 1 × 3 @ RPE 6 | 142,5 kg → 135 kg |
|  | Bench compétition | Volume | 1 × 3 @ RPE 7 + 1 × 3 @ RPE 6 | 97,5 kg → 92,5 kg |
| Mar (J-32) | Bench 2ct (pause 2 s) | Modéré | 1 × 3 @ RPE 7 + 1 × 3 @ RPE 6 | 92,5 kg → 87,5 kg |
| Mer (J-31) | Deadlift compétition | Lourd | 1 × 1 @ RPE 8 + 2 × 3 @ RPE 7 | 162,5 kg → 145 kg |
|  | Squat pausé 2 s | Technique | 2 × 2 @ RPE 6 | 125 kg |
| Jeu (J-30) | Bench compétition | Technique | 2 × 2 @ RPE 6 | 97,5 kg |
| Sam (J-28) | Squat compétition | Lourd | 1 × 1 @ RPE 8 + 2 × 3 @ RPE 7 | 157,5 kg → 140 kg |
|  | Bench compétition | Lourd | 1 × 1 @ RPE 8 + 2 × 3 @ RPE 7 | 105 kg → 92,5 kg |
|  | Deadlift pausé (2 s sous les genoux) | Technique | 2 × 2 @ RPE 6 | 122,5 kg |

> Le lundi passe au squat de compétition et le jeudi au bench de compétition avec commandes : la spécificité monte (§5.4).

#### S13 — Réalisation 2 · Maintien · semaine du 01/03/2027

| Jour | Exercice | Rôle | Prescription | Charges indicatives |
|---|---|---|---|---|
| Lun (J-26) | Squat compétition | Volume | 1 × 3 @ RPE 7 + 1 × 3 @ RPE 6 | 142,5 kg → 135 kg |
|  | Bench compétition | Volume | 1 × 3 @ RPE 7 + 1 × 3 @ RPE 6 | 97,5 kg → 92,5 kg |
| Mar (J-25) | Bench 2ct (pause 2 s) | Modéré | 1 × 3 @ RPE 7 + 1 × 3 @ RPE 6 | 92,5 kg → 87,5 kg |
| Mer (J-24) | Deadlift compétition | Modéré | 2 × 2 @ RPE 7 | 150 kg |
|  | Squat pausé 2 s | Technique | 2 × 2 @ RPE 6 | 125 kg |
| Jeu (J-23) | Bench compétition | Technique | 2 × 2 @ RPE 6 | 97,5 kg |
| Sam (J-21) | Squat compétition | Mock meet | Ouverture (RPE ≈ 7) puis 2e essai (RPE ≤ 9) ; 3e seulement si 2e ≤ RPE 8 | 155 kg → 162,5 kg |
|  | Bench compétition | Mock meet | Ouverture (RPE ≈ 7) puis 2e essai (RPE ≤ 9) ; 3e seulement si 2e ≤ RPE 8 | 105 kg → 110 kg |
|  | Deadlift compétition | Mock meet | Ouverture (RPE ≈ 7) puis 2e essai (RPE ≤ 9) ; 3e seulement si 2e ≤ RPE 8 | 160 kg → 167,5 kg |

> Mercredi, le deadlift passe en modéré (pas de single) parce que le mock meet du samedi contient le deadlift lourd.
>
> **Repos (v0.7)** : 10 min entre deux essais d'un même lift, comme en compétition (§9.8, §13.2) ; 8 min avec des repos courts, 12 avec des repos longs. Avec les échauffements, la séance dure environ 1 h 50.
>
> **Après le mock meet**, le meilleur essai réussi de chaque lift recale son e1RM comme un single de contrôle (α = 0,6), puis les tentatives sont recalculées (§13.2). Par exemple, au squat, 155 kg @ 7 puis 162,5 kg @ 8,5 : e1RM 170 → 171,8, ouverture 157,5, 2e 167,5, 3e 172,5. Un 2e à RPE 8 ou moins ouvre un 3e (167,5 kg) ; au-delà, on s'arrête là.

#### S14 — Réalisation 3 · Maintien · semaine du 08/03/2027

| Jour | Exercice | Rôle | Prescription | Charges indicatives |
|---|---|---|---|---|
| Lun (J-19) | Squat compétition | Volume | 2 × 3 @ RPE 6,5 | 140 kg |
|  | Bench compétition | Volume | 1 × 3 @ RPE 7 + 1 × 3 @ RPE 6 | 97,5 kg → 92,5 kg |
| Mar (J-18) | Bench 2ct (pause 2 s) | Modéré | 1 × 3 @ RPE 7 + 1 × 3 @ RPE 6 | 92,5 kg → 87,5 kg |
| Mer (J-17) | Deadlift compétition | Modéré | 2 × 3 @ RPE 7 | 147,5 kg |
|  | Squat pausé 2 s | Technique | 2 × 2 @ RPE 6 | 125 kg |
| Jeu (J-16) | Bench compétition | Technique | 2 × 2 @ RPE 6 | 97,5 kg |
| Sam (J-14) | Squat compétition | Lourd | 1 × 1 @ RPE 8,5 + 1 × 3 @ RPE 7 | 160 kg → 140 kg |
|  | Bench compétition | Lourd | 1 × 1 @ RPE 8,5 + 1 × 3 @ RPE 7 | 107,5 kg → 95 kg |

> Le deadlift pausé du samedi est retiré. Le single de squat et de bench à J-14 est le dernier au-dessus de l'ouverture (INV-10).

### S15 · Affûtage : validation des ouvertures

#### S15 — Affûtage · Maintien · semaine du 15/03/2027

| Jour | Exercice | Rôle | Prescription | Charges indicatives |
|---|---|---|---|---|
| Lun (J-12) | Squat compétition | Volume | 2 × 2 @ RPE 6,5 | 145 kg |
|  | Bench compétition | Volume | 2 × 2 @ RPE 7 | 100 kg |
| Mar (J-11) | Bench 2ct (pause 2 s) | Modéré | 2 × 2 @ RPE 6,5 | 92,5 kg |
| Mer (J-10) | Deadlift compétition | Ouverture | 1 × 1 @ ouverture (RPE ≤ 7) + 1 × 2 @ −10 % | 160 kg → 145 kg |
| Jeu (J-9) | Bench compétition | Technique | 2 × 2 @ RPE 6 | 97,5 kg |
| Sam (J-7) | Squat compétition | Ouverture | 1 × 1 @ ouverture (RPE ≤ 7) + 1 × 2 @ −10 % | 155 kg → 140 kg |
|  | Bench compétition | Ouverture | 1 × 1 @ ouverture (RPE ≤ 7) + 1 × 2 @ −10 % | 105 kg → 95 kg |

### S16 · Semaine de compétition

#### S16 — Semaine de compétition · Maintien · semaine du 22/03/2027

| Jour | Exercice | Rôle | Prescription | Charges indicatives |
|---|---|---|---|---|
| Lun (J-5) | Squat compétition | Technique | 2 × 2 @ 80 % de l'ouverture | 122,5 kg |
|  | Bench compétition | Technique | 2 × 2 @ 85 % de l'ouverture (commandes) | 87,5 kg |
| Mar (J-4) | **Repos (mobilité légère)** | | | |
| Mer (J-3) | Squat compétition | Technique | 1 × 2 @ 75 % de l'ouverture | 115 kg |
|  | Bench compétition | Technique | 2 × 1 @ 85 % de l'ouverture (commandes) | 87,5 kg |
|  | Deadlift compétition | Technique | 1 × 2 @ 70 % de l'ouverture — optionnel | 110 kg |
| Jeu (J-2) | Bench compétition | Technique | 2 × 1 @ 75 % de l'ouverture — optionnel | 77,5 kg |
| Sam (J) | **COMPÉTITION (J)** | | | |

> Cette semaine, les charges sont **arrondies vers le bas** : à partir de J-6, rien ne doit dépasser 85 % de l'ouverture (INV-10, §9.5). Un bench à 90 kg ferait 85,7 % d'une ouverture à 105 kg.

---

## 5. Volume hebdomadaire (séries de travail des principaux)

| Semaine | Bloc | Phase | Squat | Bench | Deadlift |
|---|---|---|---|---|---|
| S1 | Accumulation | Déficit | 8 | 10 | 6 |
| S2 | Accumulation | Déficit | 8 | 10 | 6 |
| S3 | Accumulation | Déficit | 8 | 10 | 6 |
| S4 | Deload | Maintien | 6 | 8 | 4 |
| S5 | Transmutation | Déficit | 8 | 10 | 6 |
| S6 | Transmutation | Déficit | 8 | 10 | 6 |
| S7 | Transmutation | Déficit | 8 | 10 | 6 |
| S8 | Deload | Déficit | 6 | 8 | 4 |
| S9 | Intensification | Déficit | 7 | 9 | 6 |
| S10 | Intensification | Déficit | 7 | 9 | 6 |
| S11 | Intensification | Maintien | 8 | 10 | 6 |
| S12 | Réalisation | Maintien | 7 | 9 | 5 |
| S13 | Réalisation | Maintien | 6 | 8 | 4 |
| S14 | Réalisation | Maintien | 6 | 8 | 2 |
| S15 | Affûtage | Maintien | 4 | 8 | 2 |
| S16 | Semaine de compétition | Maintien | 3 | 6 | 1 |

**Lecture** :

- Le volume reste stable en déficit (8 / 10 / 6, puis 7 / 9 / 6 en Intensification), dans la plage d'alerte du §8.1 (6–10 / 8–12 / 4–6). Le 6 au deadlift vient du statut prioritaire.
- Il monte légèrement au retour au maintien (S11).
- Il descend ensuite en Réalisation et en affûtage, pendant que l'intensité monte (singles, mock meet, ouvertures).

---

## 6. Compétition : tentatives

Avec les e1RM actuels et un bonus d'affûtage de +1 % (PM = e1RM × 1,01) :

| Lift | PM | Ouverture (≈ 91 %) | 2e (≈ 96 %) | 3e planifié | Cible au mock meet (J-21) |
|---|---|---|---|---|---|
| Squat | 171,7 | **155** | **165** | **172,5** | 155 → 162,5 |
| Bench | 116,2 | **105** | **112,5** | **115** | 105 → 110 |
| Deadlift | 176,8 | **160** | **170** | **177,5** | 160 → 167,5 |

- **Ouvertures validées** à J-10 (deadlift, 160 kg) et J-7 (squat 155, bench 105). Un RPE au-dessus de 7,5 entraîne une ouverture −2,5 kg ; un RPE de 9 ou plus, ou une ouverture ratée, −5 % arrondi vers le bas (squat : 155 → 145 kg).
- **Le jour J**, le 2e et le 3e se recalculent en direct à partir du RPE de l'essai précédent (§13.3) :
  - squat : ouverture à RPE 7 → 2e à 165 (160 à RPE 8, 170 à RPE 6) ; 2e à RPE 8,5 → 3e à 172,5 ; à RPE 8 → 175 ; à RPE 9 → 170 ;
  - bench : 2e à 112,5 @ 8,5 → 3e à 117,5 ; @ 8 → 120 ; @ 9 → 115 ;
  - un essai raté se retente à la même charge.
- **Échauffement du jour J** (§13.4), à rebours de l'heure de ton ouverture : la rampe du §9.6 jusqu'à ≈ 95 % de l'ouverture, le dernier palier 8 min avant l'essai, les autres toutes les 4 min. Pour une ouverture à 10:00 :

  | Lift (ouverture) | Échauffement |
  |---|---|
  | Squat (155) | 09:28 barre × 8–10 · 09:32 62,5 × 5 · 09:36 85 × 3 · 09:40 107,5 × 2 · 09:44 125 × 1 · 09:48 140 × 1 · 09:52 147,5 × 1 |
  | Bench (105) | 09:28 barre × 8–10 · 09:32 42,5 × 5 · 09:36 57,5 × 3 · 09:40 72,5 × 2 · 09:44 85 × 1 · 09:48 95 × 1 · 09:52 100 × 1 |
  | Deadlift (160) | 09:32 65 × 5 · 09:36 87,5 × 3 · 09:40 112,5 × 2 · 09:44 127,5 × 1 · 09:48 145 × 1 · 09:52 152,5 × 1 |

- **Si tu progresses pendant la prépa** (par exemple e1RM 175 / 117,5 / 180 en fin de Réalisation), le moteur recalcule tout : ouvertures 160 / 107,5 / 165, 2es 170 / 115 / 175, 3es planifiés 177,5 / 117,5 / 182,5.
- **Après la compétition** (§13.6, v0.7) : tes résultats recalent les e1RM, puis le cycle suivant s'ouvre par une **semaine de transition** au format deload, avant de reprendre le volume. Avec ces e1RM, en déficit : 5 séances de 18 à 32 min, 2 séries par créneau, 80 % de l'e1RM au plus. Le samedi : squat 2 × 3 à 125 kg, bench 2 × 3 à 85 kg, deadlift pausé 2 × 2 à 102,5 kg. Viennent ensuite ACC3 → Deload → INT3 → Deload, soit 9 semaines au lieu de 8.

---

## 7. Le même début de programme selon la phase nutritionnelle

Semaine 1 d'un bloc d'accumulation de 4 semaines, structure de base, sans lift prioritaire :

| Jour | Exercice (rôle) | Déficit | Maintien | Surplus |
|---|---|---|---|---|
| Lun | Squat high-bar (Volume) | 1 × 7 @ RPE 6,5 + 2 × 7 @ RPE 6 — 112,5 kg → 107,5 kg (−4,4 %) | 1 × 7 @ RPE 6,5 + 2 × 7 @ RPE 6 — 112,5 kg → 107,5 kg (−4,4 %) | 1 × 7 @ RPE 7 + 3 × 7 @ RPE 6 — 115 kg → 107,5 kg (−6,5 %) |
| Lun | Bench compétition (Volume) | 1 × 7 @ RPE 6,5 + 2 × 7 @ RPE 6 — 82,5 kg → 80 kg (−3 %) | 1 × 7 @ RPE 6,5 + 2 × 7 @ RPE 6 — 82,5 kg → 80 kg (−3 %) | 1 × 7 @ RPE 7 + 3 × 7 @ RPE 6 — 85 kg → 80 kg (−5,9 %) |
| Mar | Bench 2ct (pause 2 s) (Modéré) | 1 × 6 @ RPE 6,5 + 1 × 6 @ RPE 6 — 82,5 kg → 80 kg (−3 %) | 1 × 6 @ RPE 6,5 + 2 × 6 @ RPE 6 — 82,5 kg → 80 kg (−3 %) | 1 × 6 @ RPE 7 + 3 × 6 @ RPE 6 — 82,5 kg → 77,5 kg (−6,1 %) |
| Mer | Deadlift compétition (Lourd) | 1 × 5 @ RPE 7 + 2 × 5 @ RPE 6 — 137,5 kg → 130 kg (−5,5 %) | 1 × 5 @ RPE 7 + 3 × 5 @ RPE 6 — 137,5 kg → 130 kg (−5,5 %) | 1 × 5 @ RPE 7,5 + 3 × 5 @ RPE 6,5 — 140 kg → 132,5 kg (−5,4 %) |
| Mer | Squat pausé 2 s (Technique) | 2 × 4 @ RPE 6 — 115 kg | 3 × 4 @ RPE 6 — 115 kg | 3 × 4 @ RPE 6 — 115 kg |
| Jeu | Bench 2ct (pause 2 s) (Technique) | 2 × 4 @ RPE 6 — 85 kg | 3 × 4 @ RPE 6 — 85 kg | 3 × 4 @ RPE 6 — 85 kg |
| Sam | Squat compétition (Lourd) | 1 × 5 @ RPE 7 + 2 × 5 @ RPE 6 — 132,5 kg → 125 kg (−5,7 %) | 1 × 5 @ RPE 7 + 3 × 5 @ RPE 6 — 132,5 kg → 125 kg (−5,7 %) | 1 × 5 @ RPE 7,5 + 3 × 5 @ RPE 6,5 — 135 kg → 127,5 kg (−5,6 %) |
| Sam | Bench compétition (Lourd) | 1 × 5 @ RPE 7 + 2 × 5 @ RPE 6 — 90 kg → 85 kg (−5,6 %) | 1 × 5 @ RPE 7 + 3 × 5 @ RPE 6 — 90 kg → 85 kg (−5,6 %) | 1 × 5 @ RPE 7,5 + 3 × 5 @ RPE 6,5 — 92,5 kg → 87,5 kg (−5,4 %) |
| Sam | Deadlift pausé (2 s sous les genoux) (Technique) | 2 × 4 @ RPE 6 — 115 kg | 3 × 4 @ RPE 6 — 115 kg | 3 × 4 @ RPE 6 — 115 kg |
| | **Séries/sem. S / B / D** | **8 / 10 / 5** | **10 / 13 / 7** | **11 / 15 / 7** |

Ce qui change d'une phase à l'autre : le **nombre de séries** (plancher en déficit, plafond en surplus), le **renforcement** (2 séries en déficit, 3 au maintien et en surplus) et, plus loin dans le bloc, le **plafond de RPE** (8,5 en déficit, jusqu'à 9 en surplus). Les exercices et la structure de la semaine ne bougent jamais.

---

## 8. Les quatre scénarios demandés (et le maintien)

| Scénario | Structure générée | Spécificités |
|---|---|---|
| **Déficit, sans compét** | Cycles de 8 semaines : ACC3 → Deload → INT3 → Deload | Séries au plancher, RPE max 8,5, deload toutes les 4 semaines ; un diet break, si tu en décides un, est calé sur un deload. Pas de semaine de test : single de contrôle @ 8 en fin d'intensification. C'est ton programme actuel ([`programme-actuel.md`](./programme-actuel.md)) |
| **Déficit + compét** | ACC3 → Deload → TRANS3 → Deload → INT3 → RÉAL3 → Affûtage → Compét (cet exemple) | Fin du déficit recommandée ≥ J-28. Sinon, déficit léger pendant RÉAL, PM sans bonus, ouvertures à 90 % |
| **Surplus, sans compét** | Cycles de 11 semaines : ACC5 → Deload → INT4 → Deload | Séries au plafond (4), renforcement à 3 séries, RPE jusqu'à 9 (dès l'ACC en semaine 5), single de contrôle en fin d'intensification |
| **Surplus + compét** | ACC5 → Deload → TRANS3 → INT2 → RÉAL3 → Affûtage → Compét | Accumulation longue au début. Si la catégorie l'impose, la projection de pesée l'affiche, avec 3 options (§8.4) ; c'est toi qui changes de phase (§8.5). Sinon, surplus possible jusqu'au bout |
| Maintien (bonus) | Sans compét : ACC4 → Deload → INT4 → Deload. Avec compét (16 sem.) : identique au déficit | Valeurs médianes des tables |

Durées données pour le niveau avancé. Hors déficit, un intermédiaire a une semaine d'accumulation de plus (§7.8 de la spécification).

Exemple en surplus (prépa de 16 semaines, ACC de 5 semaines), squat de compétition du samedi :

- S1 : 1 × 5 @ RPE 7 + 3 × 5 @ RPE 6 → 132,5 → 125 kg ;
- S5 : 1 × 5 @ RPE 9 + 3 × 5 @ RPE 8 → 142,5 → 135 kg.

Soit 4 séries par séance, contre 3 en déficit.

---

## 9. Ce que le moteur ferait en vrai (exemples d'adaptation)

**Top set plus dur que prévu**

- S2, samedi, le squat est prévu à 5 @ 8 = 137,5 kg, mais tu le notes à **RPE 9**.
- e1RM du jour = 137,5 / 0,837 = 164,3 → back-off recalculée à 5 @ 7 = **127,5 kg**.
- Comme le RPE réel dépasse la cible de 1, la séance passe à **1 seule back-off** au lieu de 2 (§10.3).
- L'e1RM lissé baisse légèrement, et la semaine suivante est un peu plus légère.

**Déficit qui s'emballe**

- Ton poids baisse de 1,2 %/sem. pendant 2 semaines (signal F4), et tes e1RM squat et bench perdent 3 % (signal F1).
- En déficit, F1 et F4 comptent double : le score vaut 4 (≥ 3), donc **deload réactif** la semaine suivante.
- L'app affiche ta vitesse de perte et le signal F4. La nutrition reste ta décision : le moteur ne propose ni diet break ni fin de sèche (§8.5).
- Au-delà de 0,75 %/sem. sur 2 semaines, la sèche est classée agressive : une série de moins sur Volume et Modéré, RPE max −0,5 (§8.2).
- Le bloc en cours (TRANS) est raccourci d'une semaine. La Réalisation, l'affûtage et la date de compétition ne bougent pas.

**Bonne réponse à l'entraînement**

- Tes RPE réels sortent sous les cibles pendant 2 semaines → les e1RM montent par lissage, et toutes les charges suivantes avec.
- Au bloc suivant (hors déficit), +1 série possible sur les rôles Volume/Modéré, toujours sous le plafond de 4.

**Douleur à l'épaule au bench**

- 4/10 sur 2 séances (signal F6) → le bench 2ct du mardi devient Larsen ou prise serrée.
- RPE ≤ 7 et −1 série sur le pattern, jusqu'à ce que la douleur reste sous 3/10 pendant 2 séances.
