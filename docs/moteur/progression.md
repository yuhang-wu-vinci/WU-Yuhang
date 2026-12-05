# Progression : à quelle vitesse, et comment le moteur te fait progresser

> Généré par [`reference/gen-progression.js`](./reference/gen-progression.js) avec le [moteur de référence](./reference/README.md) (spécification v0.7). Chaque chiffre sort du moteur, de son [audit](./reference/audit.js) ou de ses [simulations](./reference/simulate.js). Pour le mettre à jour : `node gen-progression.js`.

---

## 1. Réponse courte

- **En sèche, tu ne peux pas aller beaucoup plus vite.** Le déficit freine la construction musculaire. Un intermédiaire peut encore gagner un peu de force : le moteur prévoit **+0,6 % par cycle de 8 semaines**, soit environ 4 % par an. C'est la physiologie, pas le programme.
- **Au maintien, tu vas 2,2 fois plus vite** : **+1,8 % par cycle de 11 semaines**, soit 8,9 % par an. Pour toi, cela fait **+8 kg de total par cycle** et +41 kg par an. En surplus : +2,5 % par cycle de 12 semaines, soit 11,4 % par an.
- **Les « 10 kg par bloc »** viennent presque toujours du total plutôt que d'un seul lift, d'un pic (force révélée, pas construite), d'un début de carrière, d'une prise de poids, de critères plus souples, d'un jour exceptionnel ou du dopage (§4).
- **Ces vitesses sont un point de départ, pas un plafond.** Chaque semaine, tes validations recalent les charges sur ta force réelle. À chaque fin de cycle, le moteur mesure ta vitesse et l'apprend : si tu progresses 2 fois plus vite que prévu, la vitesse prévue passe à 1,5 fois au deuxième bilan (le premier sert à recaler ton e1RM de départ), puis s'approche de 2 fois cycle après cycle (§5).
- **Ce qui dépend de toi : valider honnêtement, et dire de combien.** Dans les simulations, un athlète qui progresse de 16 % par an mais tape toujours « comme prévu » finit l'année avec un e1RM sous-estimé de 6,7 % et passe 19 semaines sur 55 à s'entraîner trop facilement (§7). Quand c'est trop simple, « plus facile » avec « de combien ? » recale tes charges en 3 semaines au lieu de 6 en v0.4 (§7).

---

## 2. Où tu en es

| Élément | Valeur |
|---|---|
| e1RM | Squat 170 · Bench 115 · Deadlift 175 kg, comme dans ton [programme en cours](./programme-actuel.md) |
| Total | 460 kg à 82,3 kg de poids de corps (catégorie −83 kg) |
| DOTS | 312 points |
| Ratios | Deadlift / squat = 1,03, sous la plage habituelle (1,05 à 1,25) : le moteur met le deadlift en lift prioritaire · Bench / squat = 0,68, dans la plage (0,60 à 0,75) |
| Niveau pour le moteur | Intermédiaire |
| Phase | Sèche, sans compétition : cycles de 8 semaines (ACC3, deload, INT3, deload). Tous les cycles, selon la phase : [cycles.md](./cycles.md) |

---

## 3. Ce que dit la recherche sur la vitesse de progression

| Étude | Population | Résultat | Ce qu'on en retient |
|---|---|---|---|
| [Latella et al. 2020](https://pmc.ncbi.nlm.nih.gov/articles/PMC7448836/) | 1 897 powerlifteurs australiens, compétitions raw de 2003 à 2018 | Total : +0,15 ± 0,44 kg par jour chez les hommes, +0,12 ± 0,69 chez les femmes. Les hommes les plus forts progressent le plus lentement | La moyenne cache une énorme dispersion : certains progressent vite, d'autres stagnent ou reculent |
| [Latella, van den Hoek et al. 2022](https://ro.ecu.edu.au/ecuworks2022-2026/628) | 1 896 athlètes, 407 compétitions | Gains **maximaux** : squat 20 à 25 kg par an, deadlift 18 à 21 kg par an, bench 10 à 13 kg par an | Ce sont des maxima. Le bench progresse environ 2 fois moins vite en kg que le squat et le deadlift |
| [van den Hoek et al. 2024](https://link.springer.com/article/10.1007/s40279-023-01962-6) | Modèles de croissance sur des données de compétition | +7,5 à 12,5 % la première année de compétition, jusqu'à ≈ 20 % au bout de 10 ans | La progression ralentit beaucoup après les premières années |
| [Murphy et Koehler 2022](https://www.pubmed.gov/34623696/) | Méta-analyse, entraînement en déficit vs à l'équilibre | Déficit : gains de masse maigre réduits (ES = −0,57), gains de force pas significativement réduits (ES = −0,31, p = 0,28) | En sèche, la force peut encore monter un peu. Les études portent surtout sur des pratiquants peu entraînés : pour des powerlifteurs confirmés, la question reste ouverte |
| [Izquierdo et al. 2007](https://pubmed.ncbi.nlm.nih.gov/17685721/) | Athlètes entraînés en force, après 16 semaines d'entraînement | 4 semaines d'affûtage : encore +2 % de force maximale | Un pic révèle quelques % de force en plus, sans en construire |
| [Bosquet et al. 2007](https://pubmed.ncbi.nlm.nih.gov/17762369/), [Travis et al. 2020](https://www.mdpi.com/2075-4663/8/9/125), [Pritchard et al. 2016](https://pubmed.ncbi.nlm.nih.gov/26670988/) | Méta-analyse de l'affûtage (surtout en endurance), revue sur l'affûtage en powerlifting, entretiens avec des powerlifteurs élites | Meilleur effet (Bosquet) : 2 semaines, volume réduit de 41 à 60 %, intensité et fréquence maintenues. Les powerlifteurs réduisent eux aussi le volume en gardant l'intensité | C'est le principe de l'affûtage du moteur (§13) |

La vitesse par défaut du moteur pour un intermédiaire, 8,9 % par an au maintien, est dans la fourchette d'une première année de compétition (7,5 à 12,5 %). Pour quelqu'un qui progresse depuis plusieurs années, elle est plutôt optimiste : la même étude trouve environ 20 % au bout de 10 ans. Ce n'est qu'un point de départ : le moteur mesure ta vraie vitesse et la corrige dès le premier cycle (§5.2).

---

## 4. D'où viennent les « 10 kg par bloc » ?

| Explication | Ordre de grandeur | Pour toi | Progression réelle ? |
|---|---|---|---|
| **Le total**, pas un lift | +1,8 % par cycle au maintien | 460 × 1,8 % ≈ **+8 kg de total** par cycle de 11 semaines | Oui : c'est ce que vise le moteur |
| **Le pic** : un test fatigué en début de bloc, puis un test affûté | Fatigue de fin de bloc (≈ 1,6 % dans nos simulations) + affûtage (+2 %, Izquierdo 2007) | ≈ +3,6 %, soit +6 kg au squat | Non : c'est de la force révélée, pas construite |
| **Débutant ou reprise** après une pause | +7,5 à 12,5 % la première année | +3 à +4 kg au squat par cycle de 11 semaines | Oui, mais ça ralentit vite |
| **Prise de poids** (surplus, changement de catégorie) | Plus de muscle et de masse | Possible, mais tu sors de la −83 | Oui, au prix de la catégorie |
| **Critères plus souples** : profondeur, pause, verrouillage | Quelques % | Un squat un peu haut « gagne » facilement 5 à 10 kg | Non |
| **Un jour exceptionnel** | La forme varie de ±1,5 % d'un jour à l'autre (écart type, dans nos simulations) | Un très bon jour (2 écarts types) : +5 kg au squat | Non |
| **Biais de sélection** | On voit les meilleurs blocs, rarement les autres | — | Non |
| **Dopage** | En 10 semaines, le groupe testostérone + entraînement gagne nettement plus de force que le groupe placebo + entraînement ([Bhasin 1996](https://pubmed.ncbi.nlm.nih.gov/8637535/)) | — | Oui, mais hors règles en compétition testée |

**Pour un seul lift**, 10 kg par bloc de 11 semaines sur un squat à 170 kg représentent 5,9 % par bloc, soit environ 31 % par an. C'est 3 fois la première année de compétition d'après van den Hoek et al. 2024. Ce n'est pas une cible réaliste pour un intermédiaire.

---

## 5. Comment le moteur te fait progresser

### 5.1 Il prévoit ta progression

À chaque semaine de charge (accumulation, transmutation, intensification), l'e1RM prévu de chaque lift monte de **g**, et toutes les charges suivent. C'est la seule vitesse du moteur : elle sert pour la prédiction de la semaine, la progression attendue d'un cycle, les bilans et les projections (§11.3).

| g par semaine de charge | Sèche | Maintien | Surplus |
|---|---|---|---|
| Intermédiaire | 0,10 % | 0,20 % | 0,25 % |
| Avancé | 0,05 % | 0,10 % | 0,15 % |
| Élite | 0,00 % | 0,03 % | 0,05 % |

Ce que cela donne pour un intermédiaire, en cycles off-season validés « comme prévu » :

| Phase | Cycle | Semaines de charge | Par cycle | Par an | Pour toi, par cycle |
|---|---|---|---|---|---|
| Sèche (déficit) | 8 semaines | 6 | +0,6 % | +4,0 % | S +1,0 · B +0,7 · D +1,1 kg |
| Maintien | 11 semaines | 9 | +1,8 % | +8,9 % | S +3,1 · B +2,1 · D +3,2 kg |
| Surplus | 12 semaines | 10 | +2,5 % | +11,4 % | S +4,3 · B +2,9 · D +4,4 kg |

En **déficit agressif** (§8.2), g = 0 : le moteur ne prévoit aucune progression et protège ta récupération.

### 5.2 Il apprend ta vitesse réelle

À chaque fin de cycle, le **bilan** compare ton e1RM à deux singles de contrôle successifs (dernière semaine d'intensification). Les deux mesures sont prises au même moment du cycle, donc avec la même fatigue : la comparaison est juste. À l'intérieur d'un bloc, la fatigue accumulée masque la progression, c'est pourquoi le moteur ne juge pas bloc par bloc.

- **Facteur personnel m**, par lift, entre 0 et 2. La vitesse mesurée le corrige à 50 % à chaque cycle. Il faut au moins 4 semaines de charge et au moins 2 « plus facile » ou « plus dur » sur le lift pendant le cycle : sans ton ressenti, seuls les échecs feraient bouger l'e1RM, et le moteur ne pourrait que ralentir.
- **Effet sur ta vitesse au maintien** : m = 0,5 → 4,3 % par an · m = 1 → 8,9 % · m = 1,5 → 13,6 % · m = 2 → 18,5 %.
- **Le premier bilan n'apprend rien** (v0.5). Le premier cycle sert à recaler ton e1RM de départ : s'il était sous-estimé de 8 %, l'e1RM monte vite et la v0.4 en concluait une vitesse 2 fois plus rapide (m = 2) ; s'il était surestimé, une vitesse nulle (m = 0). Dans les simulations, la v0.5 garde m = 1 au premier bilan et apprend à partir du deuxième.
- **« De combien ? »** (v0.5) : après « plus facile » ou « plus dur », tu peux préciser l'écart (1, 2, 3 reps ou plus en réserve de plus ; 1 de moins ou « à la limite »). Sans réponse, l'écart compte pour 1. Un écart de 2 ou plus confirme aussi un écart de plus de 8 % : l'e1RM le prend en compte à α = 0,4 au lieu de 0,15.
- **Tendance** : deux validations de suite dans le même sens sur un lift (« plus facile » puis « plus facile », ou « plus dur » puis « raté ») indiquent un écart systématique, pas du bruit. Le lissage passe de α = 0,4 à α = 0,6 : l'e1RM rattrape ta vraie force en 2 ou 3 séances au lieu de 5 ou 6.
- **Rappel** : après 6 top sets de suite « comme prévu » sur un lift, l'app rappelle à quoi servent les boutons. Aucun bouton n'est choisi par défaut sur un top set : il faut un geste.

### 5.3 Il ajuste le volume au bilan de cycle

Seuil : progression attendue du cycle − max(0,5 % ; la moitié de l'attendu). Fatigue haute : signaux de fatigue sur au moins un tiers des semaines de charge du cycle.

| Progression du cycle | Fatigue | Décision |
|---|---|---|
| Au-dessus du seuil | Basse, en surplus | **+1 série** sur les créneaux Volume et Modéré du lift |
| Au-dessus du seuil | Autres cas | On garde |
| Sous le seuil | Haute | **−1 série**, et le bonus de RPE est retiré |
| Sous le seuil | Basse, en sèche | **RPE +0,5** au plafond du bloc (au maximum 9) |
| Sous le seuil | Basse, au maintien ou en surplus | **+1 série** |

Les séries ajoutées ou retirées restent entre −1 et +1 par rapport au template, toujours dans la limite de 4 séries top set compris. Le deadlift n'a pas de créneau Volume ou Modéré : son ajustement passe par ses créneaux Technique (deadlift pausé, en déficit). Le Lourd n'est jamais modifié.

---

## 6. Projections pour toi (S 170 / B 115 / D 175)

e1RM attendu en kg, avec entre parenthèses la fourchette d'un athlète qui progresse 2 fois moins vite ou 1,5 fois plus vite que la vitesse par défaut. Ce sont des repères, pas des promesses : le moteur suit ta progression réelle, quelle qu'elle soit.

| Phase | Horizon | Squat | Bench | Deadlift | Total |
|---|---|---|---|---|---|
| Sèche (déficit) | 12 semaines | **172** (171–172) | **116** (116–117) | **177** (176–177) | **464** (462–466) |
|  | 6 mois | **173** (172–175) | **117** (116–118) | **178** (177–180) | **469** (465–474) |
|  | 1 an (théorique) | **177** (173–180) | **120** (117–122) | **182** (178–186) | **478** (469–488) |
| Maintien | 12 semaines | **173** (172–175) | **117** (116–118) | **178** (177–180) | **469** (465–474) |
|  | 6 mois | **177** (174–181) | **120** (117–123) | **183** (179–187) | **480** (470–490) |
|  | 1 an | **185** (177–193) | **125** (120–131) | **191** (183–199) | **501** (480–523) |
| Surplus | 12 semaines | **174** (172–176) | **118** (116–119) | **179** (177–182) | **472** (466–478) |
|  | 6 mois | **179** (175–184) | **121** (118–125) | **185** (180–190) | **486** (473–499) |
|  | 1 an | **189** (179–200) | **128** (121–135) | **195** (185–206) | **513** (486–541) |
| **Ton cas probable** | 16 semaines de sèche | **172** (171–173) | **116** (116–117) | **177** (176–178) | **466** (463–468) |
|  | puis maintien jusqu'à 1 an | **182** (176–189) | **123** (119–128) | **188** (181–195) | **494** (477–512) |

**Le coût de la sèche** : sur 8 semaines, le moteur attend +0,6 % en sèche contre +1,3 % au maintien. Sur un an, 16 semaines de sèche puis le maintien donnent un total attendu de 494 kg, contre 501 kg avec une année entière au maintien.

---

## 7. Le moteur suit-il ta vraie progression ? Simulations

Pour vérifier le moteur, on le fait tourner face à des **athlètes virtuels** dont on connaît la vraie force. Chaque scénario est simulé 200 fois (une année chacun), avec la v0.5 et avec la v0.4 du moteur sur **les mêmes athlètes** (mêmes tirages au sort), puis on fait la moyenne.

- **Le plan** : cycles off-season au maintien (5 cycles de 11 semaines), ou **ton cas** (2 cycles de sèche puis 3 cycles au maintien, 49 semaines). Template 5 jours, intermédiaire, départ à S 170 / B 115 / D 175.
- **La force réelle** progresse à vitesse constante, de 0 à +16 % par an selon le scénario (ton cas : +3 %/an en sèche, +8 %/an au maintien).
- **La fatigue** masque 0,4 % de force par semaine de charge consécutive. Le deload l'efface.
- **La forme du jour** varie de ±1,5 % (écart type). L'athlète perçoit le RPE de son top set à ±0,5 près.
- **Un athlète honnête** tape « plus facile » ou « plus dur » dès que son ressenti s'écarte d'au moins 0,75 du RPE prévu, et « raté » s'il n'a pas fait ses reps. En v0.5, il répond à « de combien ? » avec l'écart le plus proche de son ressenti. **Un athlète pressé** tape toujours « comme prévu », sauf en cas d'échec.
- **« Trop simple »** (T1 à T3) : ta vraie force est 8 ou 12 % au-dessus de l'e1RM de départ. **Variantes** (V1) : tes vrais ratios diffèrent de ceux du moteur (squat high-bar 0,96 au lieu de 0,92, bench 2ct (pause 2 s) 0,92 au lieu de 0,95, squat pausé 2 s 0,83 au lieu de 0,87, deadlift pausé (sous les genoux) 0,80 au lieu de 0,83).

**Lecture des colonnes** :

- **Écart de suivi** : écart moyen entre l'e1RM du moteur et ta force du moment, fatigue comprise.
- **Effort** : RPE réellement atteint moins RPE prévu, en moyenne. Négatif : plus facile que prévu.
- **Semaines trop faciles** : semaines de charge où le RPE réel moyen des top sets est au moins 1 sous le prévu (stimulus perdu).
- **Variantes** : écart moyen entre l'e1RM d'une variante vu par le moteur et ta vraie force sur cette variante, mesuré sur les variantes en top set (squat high-bar, bench 2ct du mardi). Les variantes en séries droites (squat pausé, deadlift pausé, bench 2ct du jeudi) ne demandent pas de ressenti : le moteur ne peut pas apprendre leur ratio (spécification §11.4).
- **Recalage** : médiane de la première semaine où l'e1RM du moteur est à ±2 % de ta force sur les 3 lifts.
- **Facteur appris** : moyenne des 3 lifts, au premier bilan puis en fin d'année. 1 correspond à la vitesse par défaut.

### 7.1 Moteur v0.5, tous les scénarios

| Scénario | Vraie progression | Vue par le moteur | Écart de suivi | Effort (RPE) | Semaines trop faciles | Variantes | Séries ratées | Recalage | Facteur appris (1er bilan → fin) |
|---|---|---|---|---|---|---|---|---|---|
| A1 · Normal (+8 %/an) | +8,5 % | +7,3 % | 1,0 % | +0,02 | 0,2 sur 55 | 1,1 % | 0,3 % | S1 | 1,00 → 0,93 |
| A2 · Rapide (+16 %/an) | +17,0 % | +15,5 % | 1,0 % | −0,03 | 0,3 sur 55 | 1,1 % | 0,3 % | S1 | 1,00 → 1,59 |
| A3 · Lent (+4 %/an) | +4,2 % | +3,2 % | 1,0 % | +0,04 | 0,1 sur 55 | 1,1 % | 0,4 % | S1 | 1,00 → 0,55 |
| A4 · Stagnation (0 %/an) | 0,0 % | −0,9 % | 1,1 % | +0,07 | 0,1 sur 55 | 1,1 % | 0,4 % | S1 | 1,00 → 0,27 |
| B1 · Rapide (+16 %/an), tout « comme prévu » | +17,0 % | +9,1 % | 2,8 % | −0,85 | 18,9 sur 55 | 2,8 % | 0,0 % | S1 | 1,00 → 1,00 |
| B2 · Normal (+8 %/an), tout « comme prévu » | +8,5 % | +8,2 % | 1,1 % | +0,15 | 0,1 sur 55 | 1,1 % | 0,4 % | S1 | 1,00 → 1,00 |
| B3 · Stagnation (0 %/an), tout « comme prévu » | 0,0 % | +1,3 % | 2,1 % | +0,55 | 0,0 sur 55 | 1,9 % | 3,7 % | S1 | 1,00 → 1,00 |
| C1 · Ton cas : 16 sem. de sèche (+3 %/an) puis maintien (+8 %/an) | +6,0 % | +4,8 % | 1,0 % | +0,02 | 0,1 sur 49 | 1,1 % | 0,4 % | S1 | 1,00 → 0,88 |
| T1 · « Trop simple » : ton cas, force réelle 8 % au-dessus de l'e1RM de départ | +6,0 % | +13,2 % | 1,2 % | −0,05 | 1,2 sur 49 | 1,3 % | 0,4 % | S3 | 1,00 → 0,89 |
| T2 · « Trop simple » : ton cas, force réelle 12 % au-dessus de l'e1RM de départ | +6,0 % | +17,3 % | 1,3 % | −0,08 | 1,4 sur 49 | 1,4 % | 0,3 % | S3 | 1,00 → 0,86 |
| T3 · « Trop simple » : +8 % au départ, avec mode calibration | +6,0 % | +13,2 % | 1,2 % | −0,04 | 1,2 sur 49 | 1,3 % | 0,4 % | S2 | 1,00 → 0,88 |
| D1 · e1RM de départ surestimé de 6 %, sans mode calibration | +8,5 % | +1,3 % | 1,2 % | +0,07 | 0,2 sur 55 | 1,3 % | 0,4 % | S3 | 1,00 → 0,94 |
| D2 · e1RM de départ surestimé de 6 %, avec mode calibration | +8,5 % | +1,2 % | 1,2 % | +0,06 | 0,2 sur 55 | 1,3 % | 0,4 % | S3 | 1,00 → 0,92 |
| V1 · Variantes : tes vrais ratios diffèrent de ceux du moteur (HB 0,96, 2 temps 0,92, SQ pausé 0,83, DL pausé 0,80) | +8,5 % | +7,3 % | 1,1 % | +0,01 | 0,2 sur 55 | 1,6 % | 0,4 % | S1 | 1,00 → 0,93 |
| E1 · Saut de force de +5 % en semaine 13 (fin de sèche, retour de forme) | +13,9 % | +12,6 % | 1,1 % | +0,01 | 0,7 sur 55 | 1,2 % | 0,4 % | S1 | 1,00 → 1,02 |
| E2 · Baisse de force de −5 % en semaine 13 (maladie, manque de sommeil) | +3,1 % | +1,9 % | 1,2 % | +0,03 | 0,1 sur 55 | 1,2 % | 0,5 % | S1 | 1,00 → 0,84 |

### 7.2 Ce que la v0.5 change par rapport à la v0.4

| Scénario | Recalage | Effort des 6 premières semaines de charge | Semaines trop faciles | Variantes | Séries ratées | Facteur appris au 1er bilan |
|---|---|---|---|---|---|---|
| A1 · Normal (+8 %/an) | S1 → **S1** | +0,06 → **+0,03** | 0,2 → **0,2** | 1,0 % → **1,1 %** | 0,3 % → **0,3 %** | 0,72 → **1,00** |
| T1 · « Trop simple » : ton cas, force réelle 8 % au-dessus de l'e1RM de départ | S5 → **S3** | −0,69 → **−0,43** | 1,8 → **1,2** | 1,2 % → **1,3 %** | 0,4 % → **0,4 %** | 2,00 → **1,00** |
| T2 · « Trop simple » : ton cas, force réelle 12 % au-dessus de l'e1RM de départ | S6 → **S3** | −1,23 → **−0,63** | 3,1 → **1,4** | 1,5 % → **1,4 %** | 0,3 % → **0,3 %** | 2,00 → **1,00** |
| T3 · « Trop simple » : +8 % au départ, avec mode calibration | S5 → **S2** | −0,63 → **−0,35** | 1,5 → **1,2** | 1,2 % → **1,3 %** | 0,4 % → **0,4 %** | 2,00 → **1,00** |
| D1 · e1RM de départ surestimé de 6 %, sans mode calibration | S5 → **S3** | +0,58 → **+0,43** | 0,2 → **0,2** | 1,2 % → **1,3 %** | 0,3 % → **0,4 %** | 0,00 → **1,00** |
| D2 · e1RM de départ surestimé de 6 %, avec mode calibration | S4 → **S3** | +0,54 → **+0,36** | 0,2 → **0,2** | 1,2 % → **1,3 %** | 0,3 % → **0,4 %** | 0,00 → **1,00** |
| V1 · Variantes : tes vrais ratios diffèrent de ceux du moteur (HB 0,96, 2 temps 0,92, SQ pausé 0,83, DL pausé 0,80) | S1 → **S1** | +0,04 → **+0,02** | 0,2 → **0,2** | 3,0 % → **1,6 %** | 1,1 % → **0,4 %** | 0,78 → **1,00** |
| E1 · Saut de force de +5 % en semaine 13 (fin de sèche, retour de forme) | 3 → **2** sem. après le changement | +0,06 → **+0,03** | 0,9 → **0,7** | 1,1 % → **1,2 %** | 0,3 % → **0,4 %** | 0,72 → **1,00** |
| E2 · Baisse de force de −5 % en semaine 13 (maladie, manque de sommeil) | 4 → **3** sem. après le changement | +0,06 → **+0,03** | 0,1 → **0,1** | 1,1 % → **1,2 %** | 0,6 % → **0,5 %** | 0,72 → **1,00** |

**Ce qu'on en retient**

- **Avec une validation honnête, le moteur suit n'importe quelle vitesse.** De 0 à +16 % par an, son e1RM reste en moyenne à 1,0 % à 1,1 % de ta force du moment, et l'effort moyen reste entre −0,03 et +0,07 RPE du prévu. Le facteur appris va de 0,27 (stagnation) à 1,59 (+16 % par an).
- **Quand c'est trop simple, la v0.5 recale plus vite.** Avec une force réelle 12 % au-dessus de l'e1RM de départ (T2), le moteur est recalé en S3 au lieu de S6, l'effort des 6 premières semaines passe de −1,23 à −0,63 RPE, et les semaines trop faciles de 3,1 à 1,4. C'est l'effet du « de combien ? ».
- **Un départ faux ne fausse plus la vitesse apprise.** La v0.4 apprenait au premier bilan la vitesse du recalage : m = 2,00 avec un départ sous-estimé (T1), m = 0,00 avec un départ surestimé (D1), donc une progression prévue nulle pendant tout le cycle suivant. La v0.5 garde m = 1 au premier bilan.
- **Des ratios de variantes faux ne contaminent plus le lift** (V1) : l'erreur sur les variantes passe de 3,0 % à 1,6 % et les séries ratées de 1,1 % à 0,4 %.
- **Le prix à payer est faible** : au rythme par défaut (A1), écart de suivi 1,0 % en v0.4 et 1,0 % en v0.5, séries ratées 0,3 % et 0,3 %. Un « de combien ? » donné au hasard (bruit de perception) fait un peu plus bouger l'e1RM.
- **Valider « comme prévu » par réflexe reste le vrai problème** (B1) : le moteur ne voit que +9,1 % sur les +17,0 % réels, et 19 semaines de charge sur 55 sont trop faciles. Aucune version du moteur ne peut corriger ce qu'elle ne voit pas. Si tu stagnes (B3), c'est l'inverse : +0,55 RPE au-dessus du prévu et 3,7 % de séries ratées.
- **Un saut de forme** (+5 % d'un coup, E1) est rattrapé en 2 semaines, **une baisse** (−5 %, E2) en 3 semaines.
- **Limite de ces simulations** : la force de l'athlète virtuel progresse à vitesse fixe, quoi que fasse le moteur. Elles mesurent si le moteur **suit** ta force et dose bien l'effort, pas si un meilleur dosage te rend plus fort. Ce lien existe (un top set trop facile stimule moins), mais il n'est pas modélisé.

---

## 8. Audit de cohérence du moteur

L'audit génère **41 472 plans** et vérifie chacune de leurs séances : 2 objectifs (off-season, compétition à 16 semaines) × 3 phases × 3 niveaux × 3 templates (3, 4 et 5 jours) × 4 options de calibration × 4 choix de lift prioritaire × 3 réglages de volume adaptatif (−1, 0, +1) × déficit agressif et bonus de RPE (en sèche) × 4 profils (de S 110 / B 60 / D 130 à S 330 / B 230 / D 360) × 2 incréments (1 et 2,5 kg).

| Règle dure (§2) | Contenu | Résultat |
|---|---|---|
| INV-01 | Principal : 2 à 4 séries top set compris, y compris après chaque bouton de validation | OK |
| INV-02 | Renforcement : 3 séries au plus | OK |
| INV-03 | Échauffements générés : sous la 1re série de travail, croissants, à l'incrément du lift | OK |
| INV-04 | Rien de prescrit au-delà de RPE 9 | OK |
| INV-05 | Back-off sous le top set, quel que soit le bouton tapé | OK |
| INV-06 | Charges multiples de l'incrément de leur lift | OK |
| INV-07 | Jamais deux Lourds du même lift, ni squat et deadlift Lourds, le même jour | OK |
| INV-08 | Deload au plus tard après 4 (sèche), 5 (maintien) ou 6 (surplus) semaines de charge | OK |
| INV-09 | RPE d'un créneau : +0,5 au plus d'une semaine à l'autre | OK |
| INV-10 | Ouvertures, rien au-dessus de l'ouverture après J-14 (J-17 au deadlift), 85 % au plus à partir de J-6, dernière séance à J-2 ou J-3 | OK |
| INV-11 | Pas de renforcement des jambes dans les 10 derniers jours, aucun dans les 6 derniers | OK |
| INV-12 | Semaine de compétition : 50 % au plus du volume de la Réalisation | OK |
| 48H | 48 h au moins entre deux séances lourdes d'un même lift | OK |

| Contrôle | Ce qui est vérifié | Cas | Résultat |
|---|---|---|---|
| PLAN | Structure des plans : durée, calibration, introduction, single de contrôle, bilan, fin de bloc au plafond | 72 | OK |
| TEMPLATES | Un même créneau (exercice × rôle) donne les mêmes séries et charges dans les templates 3, 4 et 5 jours | 1 350 | OK |
| VALIDATION | « Plus facile » fait toujours monter l'e1RM ; « plus dur » et « raté » le font baisser ; « comme prévu » ne le change pas | 95 418 | OK |
| PROGRESSION | Modèle de progression : prédiction = attendu, apprentissage stable, borné et seulement avec ressenti, ordre des vitesses, décisions du bilan, rappel | 28 | OK |
| TENTATIVES | Tentatives : ouverture < 2e < 3e, ouverture entre 90 et 93 % du PM (à l'incrément des essais près), mock ≤ 2e, 3e ≈ PM | 4 086 | OK |
| BLOCS | Prépa de 16 semaines : l'intensité du squat Lourd monte et le volume baisse à chaque bloc (ACC → TRANS → INT → RÉAL) | 9 | OK |
| PRIORITE | Lift prioritaire : exactement +1 série par semaine sur le lift (sauf si tous ses créneaux sont déjà à 4) | 648 | OK |
| DELOAD-REPOUSSE | Deload repoussé : plan valide (INV-08, INV-09), une seule fois par cycle, refusé en prépa et en déficit agressif, refusé seulement si INV-08 l'interdit | 219 | OK |
| PLANIFICATEUR | Planificateur, de 2 à 60 semaines : durée exacte, sans semaine ajoutée, sans erreur du validateur (3 phases × 3 niveaux × 3 templates) | 1 593 | OK |
| DE-COMBIEN | « De combien ? » : plus l'écart déclaré est grand, plus l'e1RM bouge, dans le bon sens, y compris en tendance et en calibration ; variantes : 50 % vers le lift, ratio corrigé dans sa plage et dans le bon sens | 27 864 | OK |
| PREMIER-BILAN | Premier bilan : facteur appris inchangé, aucune série ajoutée, une série retirée seulement si la fatigue est haute | 90 | OK |
| CALENDRIER | Calendrier : deload déplacé ou semaine allégée, semaine sans salle insérée ou perdue ; plans valides, compétition et pic inchangés | 1 878 | OK |
| SECHE-AGRESSIVE | Déficit agressif mesuré : activé à n'importe quelle semaine, levé au début d'un bloc, jamais plus de +0,5 RPE d'une semaine à l'autre (INV-09) | 6 600 | OK |
| SEANCE-DU-JOUR | Séance du jour : notes × séries témoins × douleurs sur toutes les séances ; INV-01 à 07, zones ordonnées, bonus seulement en ACC, TRANS et INT, « plus dur » = Orange, douleur : RPE ≤ 7 et jamais plus de séries | 216 720 | OK |
| RETOURS | Retour après une douleur (paliers de +0,5) et plafond technique (levé au début d'un bloc) : jamais plus de +0,5 RPE d'une semaine à l'autre (INV-09) | 334 725 | OK |
| DECISION-HEBDO | Décision hebdomadaire, chaque motif de fatigue à chaque semaine : plan valide, compétition fixe, passé intact, action conforme au score, baisses seulement, lift visé seul touché | 10 160 | OK |
| SUITES-FATIGUE | Suites de semaines de fatigue tirées au hasard (6 graines × 3 templates par plan) : plans valides, compétition fixe | 756 | OK |
| SEANCE-MANQUEE | Séance manquée : chaque Lourd déplacé plus tard dans la semaine ou perdu, jamais deux Lourds du même lift ni squat et deadlift Lourds le même jour ; plans valides (48 h compris) | 936 | OK |
| MANQUE-TEMPS | Manque de temps (15 à 90 min) : coupes dans l'ordre du §14, top sets des Lourds jamais touchés, plus de temps → jamais moins de travail | 14 976 | OK |
| ABSENCES | Semaine perdue, absence de 2 à 4 semaines, compétition annoncée (2 à 24 semaines) à chaque semaine : plans valides, compétition fixe, bloc relancé, singles de contrôle gardés | 6 939 | OK |
| ECHAUFFEMENTS | Échauffements de toutes les séances (profils, incréments, incrément par lift) : sous la 1re charge (INV-03), croissants d'au moins 5 kg, à l'incrément du lift, 1er palier à la barre (deadlift : 60 kg au moins), dès 55 % pour un lift déjà échauffé, série témoin = 90 % du top set ; rampe courte (80 % au plus, 90 % si la charge atteint 85 % de l'e1RM) pour les séries droites, le deload et les % de l'ouverture | 91 040 | OK |
| INCREMENT-LIFT | Incrément par lift (bench 1 kg ou 1,25 kg, deadlift 5 kg…) : plans valides dans toutes les combinaisons ; 20 070 charges de bench hors des multiples de 2,5 kg | 432 | OK |
| BUFFER | Buffer de fatigue de 0 à 6 % sur tous les créneaux de charge : back-offs sous le top set (INV-05), plus légères quand le buffer monte, et après les 4 validations | 46 683 | OK |
| COURBE | Courbe reps-% (s de 0,7 à 1,3) : charges à l'incrément, back-offs sous le top set, « plus facile » et « plus dur » dans le bon sens, pourcentages monotones, single à RPE 10 = 100 % | 46 744 | OK |
| RENFORCEMENT | Double progression : 300 séances au hasard par exercice, phase et option de tractions : 1 à 3 séries (INV-02), charges au pas de l'équipement, rien en deload ni en affûtage, tractions sans lest jamais lestées, niveaux et plage bornés | 14 400 | OK |
| ROTATION | Rotation des variantes sur 4 cycles (niveaux × lift prioritaire × matériel × point faible × progression × templates) : quota du niveau, 2 points au moins, du score le plus haut au plus bas, 1 cycle en place au moins, pas de retour avant 2 cycles, variante du pool, disponible et unique, jamais un mouvement de compétition, rien en prépa (28 103 rotations) | 19 008 | OK |
| VARIANTES-PLANS | Plans (2 objectifs × 3 phases) avec chacun des 397 jeux de variantes obtenus par rotation, RPE −0,5 sur le premier bloc des variantes nouvelles : invariants respectés, chaque créneau affiche sa variante à chaque semaine (deloads et prépa compris) | 2 382 | OK |
| PRIORITAIRE | Lift prioritaire sur une grille (sexe × poids de corps × squat × ratios B/S et D/S × progression) : le lift proposé remplit le plus de critères, le choix de l'athlète l'emporte ; table des percentiles croissante, rang borné de 5 à 99 ; point de blocage : 3 réponses et 60 % au moins | 4 624 | OK |
| ESSAIS | Essais (profils × phases × incréments, dont 1 et 5 kg × bonus d'affûtage) : PM = e1RM × (1 + bonus), 0 en sèche ; ouverture < 2e ≤ 3e, ouverture = 0,91 × PM (0,90 en sèche) arrondi vers le bas ; tout au multiple de 2,5 kg (règle IPF) ou de l'incrément s'il en est un multiple. En direct (557 568 suites de 2 essais, 4 modes, prudent et agressif) : +2,5 kg au moins après un essai réussi, la même charge après un raté (compétition, test) ou l'arrêt (mock, compétition d'entraînement), 2e au plus le 2e planifié + 5, 3e au plus au RPE visé ; mock et entraînement : RPE 9 au plus, 2e du mock plafonné, pas de 3e après un 2e à RPE 8,5 ; 3 essais au plus | 576 | OK |
| TEST-MAX | Test de max après chaque INT (phases × niveaux × templates × 1 ou 2 cycles × 2 ou 3 semaines) : à la place du deload qui suit, bilan de cycle gardé, plan valide (INV-01 à INV-12, contrôles de compétition sur la semaine du test) ; déconseillé en sèche, refusé en sèche agressive et pendant une prépa ; accepté et valide dans les cycles qui précèdent une prépa longue | 225 | OK |
| COMP-ENTRAINEMENT | Compétition d'entraînement à chaque semaine de chaque plan (objectifs × phases × niveaux × templates × samedi ou dimanche) : refusée dans le pic ; ailleurs, plan valide, ouvertures = 2es essais planifiés, repos la veille et après, semaine suivante inchangée ; sur les semaines de charge, volume des séances gardées −32 % en moyenne (de −6 à −48 %, séries au plancher), de la semaine entière −44 % (de −4 à −61 %) | 1 398 | OK |
| AFFUTAGE | Réponse à l'affûtage apprise (option, 5 000 résultats tirés au hasard) : bonus borné de 0 à 3 %, pas plus grand que α × l'écart observé, inchangé sans mesure et pour une compétition en sèche ; jamais appliqué en sèche | 5 000 | OK |
| KALMAN | Filtre de Kalman et mode auto (1 500 suites de 80 événements : semaines, changements de phase, sèche agressive, top sets de lifts et de variantes avec tous les gestes, ratés, technique dégradée, charges changées, e1RM changé hors du filtre ; modes auto, filtre, v0.5 ; validateurs paresseux) : covariance définie positive, vitesse bornée, fourchette au plus de ± 8 % ; e1RM du moteur = e1RM du filtre après chaque événement ; filtre aux commandes seulement avec des retours informatifs ; en mode v0.5, exactement l'e1RM d'applyTopSet ; « comme prévu » ne déplace pas l'e1RM, la technique dégradée ne le fait pas monter (120 000 événements) | 1 500 | OK |
| FIABILITE-RPE | Fiabilité du RPE (5 000 suites de statuts) : ρ borné de 0,5 à 2 ; jugée seulement sur 20 top sets ou plus, hors ratés, et à 95 % de « comme prévu » au plus (sinon ρ = 1) ; un retour franc de plus ne rend jamais le RPE plus fiable qu'un « comme prévu » de plus | 5 000 | OK |
| JOURNAL | Journal d'exemple (16 semaines, 144 séries, 96 pesées, 38 check-ins) : semaines dans l'ordre, dates croissantes, exercices connus, version des règles sur chaque série, ratio noté pour les variantes, charges au multiple de 2,5 kg ; à jour ; calibrate.js rejoue exactement le moteur (e1RM de fin de la simulation) | 295 | OK |
| REPOS | Repos prescrits de toutes les séries de tous les plans, échauffements et renforcement compris, avec les trois réglages : multiples de 15 s, dans les bornes de leur famille, courts ≤ normaux ≤ longs, plages du §9.8 au réglage normal, rien après la dernière série, changement d'exercice à 2 min (1 min en renforcement) | 53 274 | OK |
| DUREES | Durée de toutes les séances : égale à la somme du déroulé, proportionnelle au rythme de l'athlète, croissante avec le réglage des repos, de 5 à 80 min (2 h pour un mock meet) ; un deload dure moins que la semaine de charge d'avant ; « manque de temps » cohérent avec la durée | 2 760 | OK |
| TRANSITION | Semaine de transition après une compétition ou un test de max (phases × niveaux × templates × profils) : le cycle suivant commence par une semaine au format deload (2 séries par créneau, 80 % de l'e1RM au plus, 40 % de volume en moins que la 1re semaine d'ACC au moins), identique au deload du bloc ACC ; plan complet valide | 324 | OK |

**Règles souples** : aucun avertissement sur les plans sans modulateur, aucun sur toutes les combinaisons. Les plages de séries hebdomadaires (§8.1) ne sont vérifiées que sur le volume de base : le volume adaptatif et le déficit agressif les déplacent volontairement.

### Ce que l'audit et les simulations ont trouvé dans la v0.4, et qui est corrigé en v0.5

| Problème | Correction en v0.5 |
|---|---|
| Lift prioritaire : +1 série sur le Lourd seulement. Déjà à 4 séries au maintien et en surplus, il restait sans effet sur les principaux dans 270 cas sur 648 | La série va sur le premier créneau du lift qui n'est pas à 4 (Lourd, Volume, Modéré, Technique). Elle s'ajoute après les autres modulateurs : un volume adaptatif à −1 ne l'annule pas |
| Variantes : ratio fixe. Un ratio faux tirait l'e1RM du lift à chaque séance (erreur 3,0 % sur les variantes, 1,1 % de séries ratées) | 50 % de l'écart va au lift, un quart corrige le ratio si le mouvement de compétition a une donnée de moins de 14 jours (1,6 %, 0,4 %). Tout mettre sur le ratio a été écarté : le lift perdait 2 top sets sur 3 et était moins bien suivi |
| Premier bilan : la vitesse apprise venait du recalage de l'e1RM de départ (m = 2 ou m = 0 selon le sens de l'erreur), et même bien estimé (m = 0,72) : il comparait un e1RM de départ reposé à un single pris avec la fatigue du cycle | Le premier bilan n'apprend rien et ne retire une série que si la fatigue est haute |
| « Plus facile » valait toujours 1 RPE, même quand c'était beaucoup trop facile | « De combien ? » : 1, 2, 3 ou plus ; 1 ou « à la limite ». Recalage S6 → S3 avec un départ sous-estimé de 12 % |
| « Comme prévu » avec une charge changée (série témoin, +2,5 kg) : ignoré | Compté comme une observation à la charge réellement faite |
| Planificateur : la table de la spécification violait INV-08 en prépa courte (9 semaines en sèche, 10 au maintien), et la répartition de la v0.4 échouait pour 15, 23, 31, 39, 47 et 55 semaines en sèche (jusqu'à 10 semaines de calibration ajoutées) | Répartition bornée, exception d'une semaine pour la dernière suite de charge des prépas de 10 semaines ou moins, 1 semaine de calibration au plus. Vérifié de 2 à 60 semaines |
| Ligne W = 24 de la table : calculée avec les cycles d'un avancé | Cycles off-season du niveau de l'athlète |
| Signaux de fatigue de la semaine (F1 à F6) et deload repoussé : spécifiés, pas implémentés | Implémentés et audités : deload repoussé possible à 192 fins de bloc sur 219, les autres refusées par INV-08 |

Le détail, avec ce qui reste à faire, est dans l'[audit v0.5](./audit-v05.md).

---

## 9. Mon avis de coach pour toi

1. **Ne cherche pas à aller plus vite pendant la sèche.** Plus de séries ou plus de RPE en déficit, c'est surtout plus de fatigue. Le moteur garde le volume qui entretient ta force et prévoit une petite progression.
2. **Tu es déjà sous la limite de la −83.** Continuer la sèche sert à perdre du gras, pas à faire la catégorie. Décide au bilan de S8 (fin janvier) : finis la sèche au plus tard au bilan de S16, puis passe au maintien vers 82–83 kg. Ta vitesse attendue passe alors de 4 % à 8,9 % par an, et le moteur passe à des cycles de 11 semaines, avec plus de volume et des RPE jusqu'à 9.
3. **Valide honnêtement chaque top set, et dis de combien quand c'est nettement plus facile.** C'est ce qui permet au moteur de suivre et d'apprendre ta progression. Depuis la v0.7, une coche suffit quand la série était au RPE prévu ; elle n'est juste que dans ce cas. Avec « de combien ? », un e1RM de départ trop bas de 12 % est rattrapé en 3 semaines au lieu de 6.
4. **Le deadlift est ton lift prioritaire** : deadlift / squat = 1,03, sous la plage habituelle (1,05 à 1,25), donc le moteur le propose de lui-même ([spécification §6.4](./specification.md#64-lift-prioritaire)). En sèche, il a 4 séries le mercredi ; au maintien et en surplus, où le Lourd est déjà à 4, la série en plus va sur le deadlift pausé du samedi. Le leg curl passe à 3 séries. Coût en fatigue faible.
5. **Pour voir ta vraie progression**, fais une compétition ou un test de max après un mini-pic, de préférence hors sèche. Le moteur suit ta force du moment, fatigue comprise ; affûtée, elle est un peu plus haute.
6. **Quand c'est trop simple**, les leviers sont dans l'ordre : « plus facile » avec « de combien ? », la tendance (2 validations de suite dans le même sens), la vitesse apprise au bilan, le volume ou le RPE ajoutés au bilan, et le deload repoussé quand tout va bien. Le détail et les limites sont dans l'[audit v0.5](./audit-v05.md).

---

## Sources

- Latella C, Teo W-P, Spathis J, van den Hoek D (2020). *Long-Term Strength Adaptation: A 15-Year Analysis of Powerlifting Athletes*. J Strength Cond Res 34(9):2412-2418. [PMC7448836](https://pmc.ncbi.nlm.nih.gov/articles/PMC7448836/)
- Latella C, van den Hoek D et al. (2022). *Long-term adaptations in the squat, bench press, and deadlift: Assessing strength gain in powerlifting athletes*. [ECU Research Online](https://ro.ecu.edu.au/ecuworks2022-2026/628)
- van den Hoek D et al. (2024). Sports Medicine 54. [doi:10.1007/s40279-023-01962-6](https://link.springer.com/article/10.1007/s40279-023-01962-6)
- Murphy C, Koehler K (2022). *Energy deficiency impairs resistance training gains in lean mass but not strength: A meta-analysis and meta-regression*. Scand J Med Sci Sports. [PubMed 34623696](https://www.pubmed.gov/34623696/)
- Izquierdo M et al. (2007). *Detraining and tapering effects on hormonal responses and strength performance*. J Strength Cond Res 21(3):768-775. [PubMed 17685721](https://pubmed.ncbi.nlm.nih.gov/17685721/)
- Bosquet L et al. (2007). *Effects of tapering on performance: a meta-analysis*. Med Sci Sports Exerc. [PubMed 17762369](https://pubmed.ncbi.nlm.nih.gov/17762369/)
- Travis SK et al. (2020). *Tapering and Peaking Maximal Strength for Powerlifting Performance: A Review*. Sports 8(9):125. [MDPI](https://www.mdpi.com/2075-4663/8/9/125)
- Pritchard H et al. (2016). *Tapering Practices of New Zealand's Elite Raw Powerlifters*. J Strength Cond Res 30(7):1796-1804. [PubMed 26670988](https://pubmed.ncbi.nlm.nih.gov/26670988/)
- Bhasin S et al. (1996). *The effects of supraphysiologic doses of testosterone on muscle size and strength in normal men*. N Engl J Med 335:1-7. [PubMed 8637535](https://pubmed.ncbi.nlm.nih.gov/8637535/)
