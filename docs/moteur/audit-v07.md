# Audit v0.7 : le regard du coach, et une séance en une coche

> Ta demande : améliorer le moteur, faire un audit complet avec le regard d'un coach de powerlifting moderne, et rendre l'app ergonomique : « j'ouvre l'app, je tombe direct sur ma séance, je dois juste cocher mes séries si c'est le RPE auquel ça doit être, et ça lance un chrono pour le temps de pause ». Ce document dit ce que l'audit a mesuré, ce que la v0.7 change dans le moteur et dans l'app, et ce qui attend ta décision. Les règles sont dans la [spécification v0.7](./specification.md), le code et ses tests dans le [moteur de référence](./reference/README.md), l'app dans [`app/`](../../app/README.md). L'[audit v0.6](./audit-v06.md) reste la référence pour tout ce qui touche l'e1RM.

---

## 1. En bref

- **Le contenu de ton programme est sain, et il ne change pas.** Exercices, séries, reps et charges des 16 semaines sont ceux de la v0.6. Fréquence, volume, intensité et effort sont ceux d'un programme moderne à RPE (§3.1).
- **Ce qui manquait était autour des séries** (§3.2). Le moteur :
  - ne prescrivait aucun repos, alors que le repos fait 71 % du temps de tes séances ;
  - sous-estimait leur durée de 17 % ;
  - te renvoyait au plus gros volume du cycle le lundi qui suit une compétition ;
  - te faisait monter la rampe d'échauffement complète avant des séries légères.
- **La v0.7 règle ces quatre points** : un repos prescrit pour chaque série, une durée calculée sur le déroulé réel et corrigée par ton rythme, une semaine de transition après une compétition, une rampe courte pour les créneaux sans top set.
- **L'app fait ce que tu as demandé** (§2) : elle s'ouvre sur ta séance, une coche valide une série faite au RPE prévu, et chaque coche lance le chrono du repos prescrit.
- **Tout est vérifié** (§7) : 177 vérifications du moteur, 41 472 plans générés sans violation des invariants, 38 contrôles de cohérence, et pour l'app 258 + 74 vérifications hors navigateur, puis 632 dans un navigateur au format téléphone.
- **Cinq recommandations de coach attendent ta décision** (§5). Aucune n'est appliquée : chacune change le contenu de ton programme ou revient sur une de tes réponses.

---

## 2. Ta demande, point par point

| Ta demande | Ce que fait la v0.7 | Règle |
|---|---|---|
| « J'ouvre l'app, je tombe direct sur ma séance » | L'app s'ouvre sur la séance à faire : celle en cours, sinon celle du jour, sinon la plus ancienne en retard. Pareil quand tu reviens après 20 min, ou un autre jour. Un jour de repos, ou séance faite : le tableau de bord. Il n'y a plus de bouton « Commencer » : ta première coche commence la séance | [app](../../app/README.md) |
| « Je dois juste cocher mes séries si c'est le RPE auquel ça doit être » | Une barre fixe en bas d'écran montre la prochaine série (charge, reps, RPE, disques par côté) et une grande coche « Fait ». Cocher veut dire : faite, au RPE prévu. Un écart (plus facile, plus dur, raté) reste à un geste, sur le bouton d'à côté ; la charge se corrige dans la carte de l'exercice | §9.7, §10.5 |
| « Ça lance un chrono pour le temps de pause » | Chaque coche lance le décompte du repos prescrit pour cette série : ±15 s, arrêt, dépassement affiché, deux bips et une vibration à la fin. Il survit à un rechargement de la page | §9.8 |
| « Améliore le moteur » | Repos prescrits, durée réelle des séances, rythme appris, rampe d'échauffement courte, semaine de transition | §9.6, §9.8, §13.6, §14 |
| « Audit complet, en coach moderne » | Mesures sur les plans que le moteur génère (§3), recommandations (§5) | ce document |
| « Faut que l'app soit ergonomique » | La séance d'abord (lot 2), puis toutes les autres pages relues (lot 3) | §4 |

**Ta semaine en gestes** (S1 de ton programme) : 93 séries, échauffements et renforcement compris, soit 93 coches. Lundi 23, mardi 16, mercredi 17, jeudi 14, samedi 23. Rien à taper tant que tout se passe comme prévu.

**Une coche vaut « comme prévu ».** En v0.4, tu avais choisi qu'aucun bouton ne soit présélectionné sur les top sets (§18, décision 4). Ta demande d'aujourd'hui la remplace (§18.6). Le risque est connu : cocher sans y penser. Le moteur garde donc trois garde-fous :

- les écarts restent à un geste, sur la même barre ;
- après 6 top sets « comme prévu » de suite sur un lift, l'app te le signale en fin de séance et te rappelle le bouton « Autre RPE » ;
- le filtre de l'e1RM passe tout seul sur la règle de la v0.5 quand tu valides tout « comme prévu » (mode auto, §11.9) : il ne prend pas des coches pour des mesures.

---

## 3. Ce que l'audit a mesuré

**Méthode.** J'ai fait générer au moteur ton programme (sèche, 5 jours, intermédiaire, deadlift prioritaire, S 170 / B 115 / D 175), les cycles au maintien et en surplus, les templates 3 et 4 jours et trois préparations de compétition. Puis j'ai compté, semaine par semaine : séries, reps, pourcentage de l'e1RM, RPE, et temps, en déroulant chaque séance série par série.

### 3.1 Le programme : sain, inchangé

Ton cycle de 8 semaines, en sèche :

| | Accumulation (S1–S3) | Intensification (S5–S7) | Deloads (S4, S8) |
|---|---|---|---|
| Séries de travail par semaine, S / B / D | 8 / 10 / 6 | 7 / 9 / 6 | 6 / 8 / 4 |
| Reps par semaine, S / B / D | 44 / 56 / 28 | 25 / 33 / 18 | 20 / 28 / 10, puis 14 / 18 / 8 |
| Intensité moyenne (% de l'e1RM de l'exercice) | 74 à 80 % | 80 à 85 % | 71 à 77 % |
| Charge la plus lourde (% de l'e1RM du lift) | 79 à 83 % | 85 à 87 % ; 92–93 % pour le single de contrôle | 73 à 80 % |
| RPE moyen des séries | 6,4 → 6,9 → 7,3 | 6,6 → 7,1 → 7,4 | charges fixes, sans RPE |
| Renforcement, séries par semaine | 23 | 23 | 11 |

Lecture du coach :

- **Fréquence** : squat 3 fois par semaine, bench 4 fois, deadlift 2 fois. Chaque lift a un jour Lourd et des jours plus légers (Volume, Modéré, Technique). C'est une ondulation dans la semaine, à l'intérieur de blocs. Chez les pratiquants entraînés, un programme périodisé fait plus progresser le 1RM qu'un programme qui ne l'est pas, et l'ondulation plus que la progression linéaire (Moesgaard et al., 2022, §17.2).
- **Volume** : au plancher en sèche, plus haut au maintien (10 / 13 / 8 séries) et en surplus (11 / 15 / 8). Tant que l'intensité est gardée, bien moins de volume suffit à conserver les acquis (Bickel et al., 2011), et un déficit freine la masse maigre plus que la force (Murphy et Koehler, 2022).
- **Effort** : un RPE moyen de 6,4 à 7,4, un plafond à 8,5. C'est loin de l'échec. Pour la force, les gains restent comparables sur une large plage de reps en réserve (Robinson et al., 2024) ; en sèche, c'est ce qui garde la fatigue basse.
- **Lourd** : rien à 90 % ou plus avant le single de contrôle de S7, à RPE 8. C'est prudent, et cohérent avec ton choix d'un programme sans semaine de test (voir §5, recommandation 1).
- **Deload** : une semaine sur 4 en sèche, à 2 séries par créneau et 90 % des charges. Le moteur propose déjà de le repousser quand tous les signaux sont au vert (§7.7), et l'avance quand la fatigue monte (§12.2).
- **Préparation de compétition** (16 semaines, au maintien) : les séries de squat passent de 10 par semaine à 9, 8, 7, 6, 6, 4 puis 3 pendant que les charges montent ; mock meet à J-21, ouvertures à J-10 et J-7, plus rien au-dessus de l'ouverture après J-14 (J-17 au deadlift). C'est un affûtage classique.

Rien de tout cela ne change en v0.7.

### 3.2 Le moteur : quatre manques

| Constat | Mesure | Ce que fait la v0.7 |
|---|---|---|
| **Aucun repos prescrit.** Les repos n'étaient qu'une ligne indicative, que rien n'appliquait. Or le RPE d'une série dépend du repos qui la précède, et c'est ce RPE qui règle tes charges | Dans ta S1, le repos fait 150 min sur 212 : 71 % du temps passé en salle | Un repos pour chaque série, selon son rôle, son RPE et le lift (§9.8). Top set : 3 min 30 à 5 min au squat et au deadlift, 3 à 4 min au bench. Back-offs : 2 min 30 à 3 min 30. Renforcement : 1 à 2 min. Trois réglages : courts, normaux, longs |
| **Durées sous-estimées.** La durée était un forfait par série, sans les échauffements réels ni les repos | Ta S1 : 3 h 01 annoncées, 3 h 32 en déroulant les séances (+17 %). Une séance coupée « pour tenir en 45 min » en durait 48 | La durée est la somme du déroulé : exécution, repos prescrits, échauffements (§14). Elle est multipliée par ton rythme, appris de tes séances réelles. « Manque de temps » coupe sur cette durée |
| **Reprise à plein volume après une compétition.** Le cycle suivant commençait par sa première semaine d'accumulation | Deux jours après trois lifts à RPE 9,5 ou 10 : le plus gros volume du cycle | Une semaine de transition au format deload ouvre le cycle qui suit une compétition ou un test de max (§13.6) : 53 % de volume en moins, 80 % de l'e1RM au plus, séances de 18 à 32 min |
| **Rampe complète avant des séries légères.** Un créneau Technique, un deload ou une série à 80 % de l'ouverture recevait la même rampe qu'un top set | Environ 12 min d'échauffement avant 2 × 4 à RPE 6 | Une rampe courte pour les créneaux sans top set (§9.6) : barre, 40, 60, 80 %, soit 7 min 30 (5 min 30 au deadlift, sans palier à la barre). Un palier à 90 % s'ajoute quand la charge atteint 85 % de l'e1RM |

Ce que ça donne sur ton programme (repos normaux) :

| Semaine | Lun | Mar | Mer | Jeu | Sam | Total |
|---|---|---|---|---|---|---|
| S1 (accumulation) | 55 min | 34 min | 41 min | 28 min | 54 min | 3 h 32 |
| S4 (deload) | 28 min | 19 min | 24 min | 18 min | 32 min | 2 h 01 |
| S7 (singles de contrôle) | 47 min | 33 min | 44 min | 28 min | 59 min | 3 h 31 |

Avec des repos courts, la S1 dure 3 h 05 ; avec des repos longs, 4 h 06. Le détail des 16 semaines est dans le [programme en cours](./programme-actuel.md).

**D'où viennent les repos.** Entre 50 et 90 % du 1RM, 3 à 5 min de repos permettent plus de reps sur plusieurs séries et de plus grands gains de force (de Salles et al., 2009). Chez des pratiquants entraînés, il faut plus de 2 min pour maximiser la force (Grgic et al., 2018) ; en 8 semaines, 3 min ont donné plus de force et de muscle que 1 min (Schoenfeld et al., 2016). Pour l'hypertrophie, donc pour le renforcement, l'effet s'efface au-delà de 60 à 90 s (Singer et al., 2024). Les références complètes sont au §17.2 de la spécification.

### 3.3 L'app : la séance n'était pas au premier plan

| Avant | Maintenant |
|---|---|
| L'app s'ouvrait sur le tableau de bord. Il fallait toucher « Commencer la séance » | L'app s'ouvre sur la séance. La première coche la commence |
| Les boutons de validation étaient dans la carte de chaque exercice : leur place changeait à chaque série, et il fallait faire défiler la page | La prochaine série est toujours au même endroit, en bas, sous le pouce : sa charge, ses reps, son RPE, les disques à mettre de chaque côté, et une grande coche |
| Sur un top set : quatre réponses, aucune présélectionnée | Une coche vaut « comme prévu » ; les trois écarts sont sur le bouton d'à côté |
| Un compteur de repos qui montait, sans objectif | Le décompte du repos prescrit, lancé par la coche, avec un signal à la fin |
| Le renforcement se validait par exercice, en un bouton | Une pastille par série, suivie de son repos ; l'exercice ne progresse que si toutes les séries sont cochées |
| La durée d'une séance allait du bouton « Commencer » au bouton de fin | Elle va de la première à la dernière série cochée, et sert à apprendre ton rythme |

Les autres pages ont été relues avec la même règle : ce qui se fait d'abord, ce qui se lit ensuite (§4, lot 3).

---

## 4. Ce qui a été fait, lot par lot

Quatre lots, un commit chacun.

| Lot | Contenu | Vérifié par |
|---|---|---|
| 1. Moteur v0.7 | Repos prescrits (`restFor`) ; déroulé et durée d'une séance (`sessionSteps`, `sessionMinutes`) ; rythme appris (`learnPace`) ; « manque de temps » sur la durée réelle (`trimSession`) ; rampe courte ; semaine de transition (`buildPlan`, `afterMeet`) ; renforcement coché série par série | T100 à T105 ; contrôles `REPOS` (53 274 séries), `DUREES` (2 760 séances), `TRANSITION` (324 cas), `ECHAUFFEMENTS` étendu (91 040) |
| 2. App : la séance | Ouverture directe sur la séance ; barre du bas avec la prochaine série et la coche ; chrono du repos prescrit (±15 s, arrêt, dépassement, bips, vibration, reprise après rechargement) ; coche ronde par série, pastille par série de renforcement ; anti-double-toucher ; lignes « à lire ou à trancher » en tête de séance ; réglages des repos, du son et de la vibration au Profil | Tests navigateur : ouverture directe, coche depuis la barre, chrono, rechargement, écran de 320 px, tablette, thème sombre |
| 3. App : les autres pages | Tableau de bord : ce qui se fait d'abord, les bilans ensuite, un seul bilan non lu affiché en entier ; inscription : « Retour » et « Continuer » toujours à l'écran ; programme : une séance à faire s'ouvre depuis la liste ; historique : durée réelle de chaque séance | 632 vérifications dans le navigateur |
| 4. Documents | Spécification v0.7 (§9.6, §9.8, §10.5, §13.6, §14, §15, T100 à T105, §18.6) ; cet audit ; programme en cours, exemple de compétition, cycles, catalogue, progression et simulateur à jour | Tous les tests relancés (§7) |

**Constat en route.** En écrivant la spécification, j'ai trouvé un écart que j'avais introduit au lot 1 : le moteur prescrivait 6 min entre deux essais d'un mock meet, alors que le §13.2 demande 8 à 12 min, comme en compétition. Le moteur prescrit maintenant 10 min (8 avec des repos courts, 12 avec des repos longs). Un mock meet dure environ 1 h 50.

---

## 5. Recommandations non appliquées sans ton accord

Ce sont des choix de coach. Chacun change le contenu de ton programme, ou revient sur une de tes réponses : la v0.7 n'en applique aucun. Réponds par le numéro de celles que tu veux.

### 1. Un single lourd plus souvent, une fois sorti de la sèche

- **Mesure** : hors compétition, tu ne touches 90 % qu'une fois par cycle, au single de contrôle. Soit 3 séries à 90 % ou plus en 8 semaines de sèche, et en 11 semaines au maintien.
- **Proposition** : au maintien ou en surplus, un single à RPE 8 avant le top set du jour Lourd, une semaine d'intensification sur deux. Environ 5 min de plus par séance concernée.
- **Pourquoi** : tenir une barre lourde est une compétence qui se pratique, et chaque single donne au moteur une mesure directe de ta force. C'est une pratique de coachs, pas un résultat de recherche tranché.
- **Pourquoi pas maintenant** : tu as choisi un programme sans semaine de test (§18), et en sèche le lourd coûte plus qu'il ne rapporte.

### 2. Réactiver l'extension lombaire pour ton lift prioritaire

- **Mesure** : le deadlift est ton lift prioritaire (D/S = 1,03, sous la plage de 1,05 à 1,25). Son seul renforcement associé est le leg curl, en 3 séries.
- **Proposition** : l'extension lombaire, 2 séries le mercredi après le deadlift. Environ 4 min de plus.
- **Pourquoi** : c'est le renforcement le plus direct de la chaîne postérieure, à faible coût de récupération (§6.3).
- **Pourquoi pas maintenant** : tu l'as désactivée, avec le gainage (réponse 5 de la v0.2). Elle le reste. Le moteur te la reproposera de lui-même si le deadlift stagne.

### 3. Démarrer plus haut les longues accumulations (maintien, surplus)

- **Mesure** : au maintien, l'accumulation dure 5 semaines et ses top sets Lourds sont à RPE 7 · 7 · 7,5 · 8 · 8,5. Les deux premières semaines sont identiques, à 6,2 de RPE moyen, soit près de 4 reps en réserve. En surplus : 7 · 7 · 7,5 · 8 · 8,5 · 9.
- **Proposition** : au maintien, 7 · 7,5 · 8 · 8 · 8,5. La semaine répétée passe du bas de la vague au haut. Le plafond ne bouge pas, et la hausse reste de 0,5 RPE par semaine au plus (INV-09).
- **Pourquoi** : c'est le bloc qui construit du muscle, et l'hypertrophie augmente quand les séries se rapprochent de l'échec, contrairement à la force (Robinson et al., 2024).
- **Pourquoi pas maintenant** : ta sèche n'est pas concernée, sa vague monte déjà chaque semaine (7,5 · 8 · 8,5). Et ce réglage change toutes les charges du maintien et du surplus : il se décide quand tu changeras de phase.

### 4. Une rampe d'échauffement plus courte les jours Volume et Modéré

- **Mesure** : l'échauffement prend 24 min sur 55 le lundi et 29 min sur 54 le samedi. Chaque top set reçoit la rampe complète (6 paliers, environ 12 min), y compris celui du lundi : 7 reps à RPE 7, à 115 kg, soit 68 % de ton max au squat.
- **Proposition** : garder la rampe complète pour les jours Lourds ; pour les top sets des jours Volume et Modéré, 4 paliers dont la série témoin (barre, 50 %, 75 %, 90 %). Gain : 3 à 4 min par créneau, environ 10 min par semaine ; le lundi passerait de 55 à 48 min.
- **Pourquoi** : plus la charge est loin de ton max, moins il faut de paliers pour y arriver.
- **Pourquoi pas maintenant** : la rampe et sa série témoin ont été validées en v0.6, et la série témoin prime sur ta note du jour (§10.1). La v0.7 n'a raccourci que les créneaux sans top set.

### 5. Des superséries au renforcement

- **Mesure** : le mardi et le jeudi, le renforcement prend 16 min sur 34 et sur 28, dont 8 à 9 min de repos.
- **Proposition** : enchaîner deux exercices qui ne se gênent pas (curl et élévations latérales, triceps et oiseau) et ne se reposer qu'après la paire. Gain : 3 à 4 min par séance, pour le même travail.
- **Pourquoi** : une méta-analyse de 19 études ne trouve pas de différence de gains de force ni de muscle entre les superséries et les séries classiques, pour des séances plus courtes (Zhang et al., 2025, *Sports Medicine*). L'effort ressenti est plus élevé.
- **Pourquoi pas maintenant** : la barre du bas et le chrono suivent les séries dans l'ordre, une par une. Alterner deux exercices change ce déroulé, et demande que deux postes soient libres en même temps dans ta salle.

---

## 6. Ce qui reste

- **Une coche n'est juste que si la série était au RPE prévu.** Le moteur te croit. Les trois garde-fous du §2 limitent le risque, ils ne le suppriment pas.
- **Les durées sont un modèle.** L'exécution est comptée au forfait (20 s d'installation et 4 s par rep sur un mouvement principal). Ton rythme réel corrige l'estimation séance après séance (§14), mais il n'y a pas encore de vraie séance pour le régler.
- **Les repos sont des repères**, tirés de la recherche et de la pratique, pas de mesures faites sur toi. Le chrono n'empêche rien : tu peux cocher la série suivante avant la fin, ou attendre plus longtemps. Trois réglages au Profil.
- **Le signal de fin de repos peut manquer** :
  - dans la version artefact, l'app ne peut pas garder l'écran allumé : si le téléphone se met en veille, tu n'entends pas la fin du repos ;
  - un iPhone ne vibre pas pour une page web ;
  - après un rechargement de la page, le chrono reprend, mais sans son jusqu'à ce que tu touches l'écran.
- **L'app est vérifiée dans Chromium**, aux formats téléphone (dont 320 px de large) et tablette, en clair et en sombre. Elle n'a pas été essayée sur un vrai téléphone.
- **La semaine de transition** est une pratique de coachs, cohérente avec la définition du deload de Bell et al. (2023), pas un résultat d'essai contrôlé.
- **Sans écran pour l'instant** : le test de max à la maison, la mesure de vitesse de barre et la réponse à l'affûtage apprise. Le moteur les code, l'app ne les montre pas.
- **Toujours pas de données réelles** : ce que l'[audit v0.6](./audit-v06.md#6-ce-qui-reste) disait des athlètes virtuels reste vrai. L'app exporte ton journal ; `calibrate.js` le rejoue.

---

## 7. Vérifier soi-même

À la racine du dépôt :

```
node docs/moteur/reference/test.js      # 177 vérifications du moteur
node docs/moteur/reference/audit.js     # 41 472 plans et 38 contrôles (≈ 50 s)
node app/test/coach.test.js             # 258 vérifications de l'orchestrateur
node app/test/store.test.js             # 74 vérifications de la sauvegarde
node app/test/e2e.js                    # 632 vérifications dans un navigateur
```

Les références de la recherche sont au §17.2 de la spécification. Celles que la v0.7 ajoute : de Salles et al., 2009 ; Grgic et al., 2018 ; Schoenfeld et al., 2016 ; Singer et al., 2024 (repos) ; Bell et al., 2023 (deload).
