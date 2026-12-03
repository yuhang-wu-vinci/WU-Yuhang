# Progression : à quelle vitesse, et comment le moteur te fait progresser

> Généré par [`reference/gen-progression.js`](./reference/gen-progression.js) avec le [moteur de référence](./reference/README.md) (spécification v0.4). Chaque chiffre sort du moteur, de son [audit](./reference/audit.js) ou de ses [simulations](./reference/simulate.js). Pour le mettre à jour : `node gen-progression.js`.

---

## 1. Réponse courte

- **En sèche, tu ne peux pas aller beaucoup plus vite.** Le déficit freine la construction musculaire. Un intermédiaire peut encore gagner un peu de force : le moteur prévoit **+0,6 % par cycle de 8 semaines**, soit environ 4 % par an. C'est la physiologie, pas le programme.
- **Au maintien, tu vas 2,2 fois plus vite** : **+1,8 % par cycle de 11 semaines**, soit 8,9 % par an. Pour toi, cela fait **+8 kg de total par cycle** et +41 kg par an. En surplus : +2,5 % par cycle de 12 semaines, soit 11,4 % par an.
- **Les « 10 kg par bloc »** viennent presque toujours du total plutôt que d'un seul lift, d'un pic (force révélée, pas construite), d'un début de carrière, d'une prise de poids, de critères plus souples, d'un jour exceptionnel ou du dopage (§4).
- **Ces vitesses sont un point de départ, pas un plafond.** Chaque semaine, tes validations recalent les charges sur ta force réelle. À chaque fin de cycle, le moteur mesure ta vitesse et l'apprend : si tu progresses 2 fois plus vite que prévu, la vitesse prévue passe à 1,5 fois au premier bilan, puis s'approche de 2 fois cycle après cycle (§5).
- **Ce qui dépend de toi : valider honnêtement.** Dans les simulations, un athlète qui progresse de 16 % par an mais tape toujours « comme prévu » finit l'année avec un e1RM sous-estimé de 6,7 % et s'entraîne 0,8 RPE en dessous du prévu (§7).

---

## 2. Où tu en es

| Élément | Valeur |
|---|---|
| e1RM | Squat 170 · Bench 115 · Deadlift 180 kg (175 au deadlift dans ton [programme en cours](./programme-actuel.md)) |
| Total | 465 kg à 82,3 kg de poids de corps (catégorie −83 kg) |
| DOTS | 315 points |
| Ratios | Deadlift / squat = 1,06 · Bench / squat = 0,68 |
| Niveau pour le moteur | Intermédiaire |
| Phase | Sèche, sans compétition : cycles de 8 semaines (ACC3, deload, INT3, deload) |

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
| **Le total**, pas un lift | +1,8 % par cycle au maintien | 465 × 1,8 % ≈ **+8 kg de total** par cycle de 11 semaines | Oui : c'est ce que vise le moteur |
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
| Maintien | 11 semaines | 9 | +1,8 % | +8,9 % | S +3,1 · B +2,1 · D +3,3 kg |
| Surplus | 12 semaines | 10 | +2,5 % | +11,4 % | S +4,3 · B +2,9 · D +4,6 kg |

En **déficit agressif** (§8.2), g = 0 : le moteur ne prévoit aucune progression et protège ta récupération.

### 5.2 Il apprend ta vitesse réelle

À chaque fin de cycle, le **bilan** compare ton e1RM à deux singles de contrôle successifs (dernière semaine d'intensification). Les deux mesures sont prises au même moment du cycle, donc avec la même fatigue : la comparaison est juste. À l'intérieur d'un bloc, la fatigue accumulée masque la progression, c'est pourquoi le moteur ne juge pas bloc par bloc.

- **Facteur personnel m**, par lift, entre 0 et 2. La vitesse mesurée le corrige à 50 % à chaque cycle. Il faut au moins 4 semaines de charge et au moins 2 « plus facile » ou « plus dur » sur le lift pendant le cycle : sans ton ressenti, seuls les échecs feraient bouger l'e1RM, et le moteur ne pourrait que ralentir.
- **Effet sur ta vitesse au maintien** : m = 0,5 → 4,3 % par an · m = 1 → 8,9 % · m = 1,5 → 13,6 % · m = 2 → 18,5 %.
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

## 6. Projections pour toi (S 170 / B 115 / D 180)

e1RM attendu en kg, avec entre parenthèses la fourchette d'un athlète qui progresse 2 fois moins vite ou 1,5 fois plus vite que la vitesse par défaut. Ce sont des repères, pas des promesses : le moteur suit ta progression réelle, quelle qu'elle soit.

| Phase | Horizon | Squat | Bench | Deadlift | Total |
|---|---|---|---|---|---|
| Sèche (déficit) | 12 semaines | **172** (171–172) | **116** (116–117) | **182** (181–182) | **469** (467–471) |
|  | 6 mois | **173** (172–175) | **117** (116–118) | **184** (182–185) | **474** (470–479) |
|  | 1 an (théorique) | **177** (173–180) | **120** (117–122) | **187** (184–191) | **483** (474–493) |
| Maintien | 12 semaines | **173** (172–175) | **117** (116–118) | **184** (182–185) | **474** (470–479) |
|  | 6 mois | **177** (174–181) | **120** (117–123) | **188** (184–192) | **485** (475–496) |
|  | 1 an | **185** (177–193) | **125** (120–131) | **196** (188–204) | **506** (485–528) |
| Surplus | 12 semaines | **174** (172–176) | **118** (116–119) | **185** (182–187) | **477** (471–483) |
|  | 6 mois | **179** (175–184) | **121** (118–125) | **190** (185–195) | **491** (478–504) |
|  | 1 an | **189** (179–200) | **128** (121–135) | **201** (190–212) | **518** (491–547) |
| **Ton cas probable** | 16 semaines de sèche | **172** (171–173) | **116** (116–117) | **182** (181–183) | **471** (468–473) |
|  | puis maintien jusqu'à 1 an | **182** (176–189) | **123** (119–128) | **193** (186–200) | **499** (482–517) |

**Le coût de la sèche** : sur 8 semaines, le moteur attend +0,6 % en sèche contre +1,3 % au maintien. Sur un an, 16 semaines de sèche puis le maintien donnent un total attendu de 499 kg, contre 506 kg avec une année entière au maintien.

---

## 7. Le moteur suit-il ta vraie progression ? Simulations

Pour vérifier le moteur, on le fait tourner face à des **athlètes virtuels** dont on connaît la vraie force. Chaque scénario est simulé 200 fois (une année chacun), puis on fait la moyenne.

- **Le plan** : cycles off-season au maintien (5 cycles de 11 semaines), template 5 jours, intermédiaire, départ à S 170 / B 115 / D 180.
- **La force réelle** progresse à vitesse constante, de 0 à +16 % par an selon le scénario.
- **La fatigue** masque 0,4 % de force par semaine de charge consécutive. Le deload l'efface.
- **La forme du jour** varie de ±1,5 % (écart type). L'athlète perçoit le RPE de son top set à ±0,5 près.
- **Un athlète honnête** tape « plus facile » ou « plus dur » dès que son ressenti s'écarte d'au moins 0,75 du RPE prévu, et « raté » s'il n'a pas fait ses reps. **Un athlète pressé** tape toujours « comme prévu », sauf en cas d'échec.

**Lecture des colonnes** :

- **Écart de suivi** : écart moyen entre l'e1RM du moteur et la force du moment, fatigue comprise.
- **Effort** : RPE réellement atteint moins RPE prévu, en moyenne. Positif : plus dur que prévu.
- **Facteur appris** : moyenne des 3 lifts en fin d'année. 1 correspond à la vitesse par défaut.

| Scénario | Vraie progression | Vue par le moteur | Écart de suivi | Effort (RPE) | Séries ratées | Facteur appris |
|---|---|---|---|---|---|---|
| A1 · Normal (+8 %/an) | +8,5 % | +7,3 % | 1,0 % | 0,00 | 0,3 % | 0,91 |
| A2 · Rapide (+16 %/an) | +17,0 % | +15,6 % | 1,0 % | −0,04 | 0,2 % | 1,64 |
| A3 · Lent (+4 %/an) | +4,2 % | +3,2 % | 1,0 % | +0,03 | 0,3 % | 0,52 |
| A4 · Stagnation (0 %/an) | 0,0 % | −0,8 % | 1,0 % | +0,06 | 0,3 % | 0,26 |
| B1 · Rapide (+16 %/an), tout « comme prévu » | +17,0 % | +9,1 % | 2,8 % | −0,83 | 0,0 % | 1,00 |
| B2 · Normal (+8 %/an), tout « comme prévu » | +8,5 % | +8,0 % | 1,1 % | +0,15 | 0,5 % | 1,00 |
| B3 · Stagnation (0 %/an), tout « comme prévu » | 0,0 % | +1,4 % | 2,1 % | +0,57 | 3,7 % | 1,00 |
| C1 · Ton cas : 16 sem. de sèche (+3 %/an) puis maintien (+8 %/an) | +6,0 % | +4,8 % | 1,0 % | 0,00 | 0,4 % | 0,85 |
| D1 · e1RM de départ surestimé de 6 %, sans mode calibration | +8,5 % | +1,3 % | 1,2 % | +0,05 | 0,3 % | 0,88 |
| D2 · e1RM de départ surestimé de 6 %, avec mode calibration | +8,5 % | +1,3 % | 1,2 % | +0,04 | 0,3 % | 0,89 |
| E1 · Saut de force de +5 % en semaine 13 (fin de sèche, retour de forme) | +13,9 % | +12,8 % | 1,1 % | −0,01 | 0,3 % | 1,04 |
| E2 · Baisse de force de −5 % en semaine 13 (maladie, manque de sommeil) | +3,1 % | +1,9 % | 1,1 % | +0,03 | 0,6 % | 0,83 |

**Ce qu'on en retient**

- **Avec une validation honnête, le moteur suit n'importe quelle vitesse.** De 0 à +16 % par an, son e1RM reste en moyenne à 1,0 % de ta force du moment, et l'effort moyen reste entre −0,04 et +0,06 RPE du prévu. Le facteur appris va de 0,26 (stagnation) à 1,64 (+16 % par an).
- **Le moteur suit ta force du moment, fatigue comprise.** Il finit l'année environ 1 % sous ta force reposée, ce qui est voulu : les charges se choisissent avec la fatigue que tu as vraiment. Ta force reposée s'exprime après un affûtage.
- **Valider « comme prévu » par réflexe coûte cher quand tu progresses vite** (B1) : le moteur ne voit que +9,1 % sur les +17,0 % réels, l'écart de suivi monte à 2,8 % et tu t'entraînes 0,83 RPE sous le prévu. Si tu stagnes (B3), c'est l'inverse : +0,57 RPE au-dessus du prévu et 3,7 % de séries ratées. Seuls les échecs corrigent alors le moteur.
- **Un e1RM de départ trop optimiste** (6 % au-dessus de ta vraie force, D1 et D2) est rattrapé en 5 semaines (médiane), avec ou sans mode calibration.
- **Un saut de forme** (+5 % d'un coup, E1) est rattrapé en 3 semaines, **une baisse** (−5 %, E2) en 4 semaines.
- **Par rapport à la v0.3**, l'apprentissage et la tendance réduisent l'écart d'effort quand ta vitesse s'éloigne de la vitesse par défaut : A2 −0,09 → −0,04 RPE · A3 +0,08 → +0,03 RPE · A4 +0,15 → +0,06 RPE. Au rythme par défaut (A1), les deux versions font jeu égal.

---

## 8. Audit de cohérence du moteur

L'audit génère **41 472 plans** et vérifie chacune de leurs séances : 2 objectifs (off-season, compétition à 16 semaines) × 3 phases × 3 niveaux × 3 templates (3, 4 et 5 jours) × 4 options de calibration × 4 choix de lift prioritaire × 3 réglages de volume adaptatif (−1, 0, +1) × déficit agressif et bonus de RPE (en sèche) × 4 profils (de S 110 / B 60 / D 130 à S 330 / B 230 / D 360) × 2 incréments (1 et 2,5 kg).

| Règle dure (§2) | Contenu | Résultat |
|---|---|---|
| INV-01 | Principal : 2 à 4 séries top set compris, y compris après chaque bouton de validation | OK |
| INV-02 | Renforcement : 3 séries au plus | OK |
| INV-04 | Rien de prescrit au-delà de RPE 9 | OK |
| INV-05 | Back-off sous le top set, quel que soit le bouton tapé | OK |
| INV-06 | Charges multiples de l'incrément | OK |
| INV-07 | Jamais deux Lourds du même lift, ni squat et deadlift Lourds, le même jour | OK |
| INV-08 | Deload au plus tard après 4 (sèche), 5 (maintien) ou 6 (surplus) semaines de charge | OK |
| INV-09 | RPE d'un créneau : +0,5 au plus d'une semaine à l'autre | OK |
| INV-10 | Ouvertures, rien au-dessus de l'ouverture après J-14 (J-17 au deadlift), 85 % au plus à partir de J-6, dernière séance à J-2 ou J-3 | OK |
| INV-11 | Pas de renforcement des jambes dans les 10 derniers jours, aucun dans les 6 derniers | OK |
| INV-12 | Semaine de compétition : 50 % au plus du volume de la Réalisation | OK |
| 48H | 48 h au moins entre deux séances lourdes d'un même lift | OK |

INV-03 (échauffements) n'est pas vérifié : le moteur de référence ne génère pas encore les échauffements.

| Contrôle | Ce qui est vérifié | Cas | Résultat |
|---|---|---|---|
| PLAN | Structure des plans : durée, calibration, introduction, single de contrôle, bilan, fin de bloc au plafond | 72 | OK |
| TEMPLATES | Un même créneau (exercice × rôle) donne les mêmes séries et charges dans les templates 3, 4 et 5 jours | 1 350 | OK |
| VALIDATION | « Plus facile » fait toujours monter l'e1RM ; « plus dur » et « raté » le font baisser ; « comme prévu » ne le change pas | 40 176 | OK |
| PROGRESSION | Modèle de progression : prédiction = attendu, apprentissage stable, borné et seulement avec ressenti, ordre des vitesses, décisions du bilan, rappel | 28 | OK |
| TENTATIVES | Tentatives : ouverture < 2e < 3e, ouverture entre 90 et 93 % du PM, mock ≤ 2e, 3e ≈ PM | 4 086 | OK |
| BLOCS | Prépa de 16 semaines : l'intensité du squat Lourd monte et le volume baisse à chaque bloc (ACC → TRANS → INT → RÉAL) | 9 | OK |

**Règles souples** : aucun avertissement sur les plans sans modulateur, aucun sur toutes les combinaisons. Les plages de séries hebdomadaires (§8.1) ne sont vérifiées que sur le volume de base : le volume adaptatif et le déficit agressif les déplacent volontairement.

### Ce que l'audit a trouvé dans la v0.3, et qui est corrigé

| Problème | Correction en v0.4 |
|---|---|
| 60 charges sur 204 en semaine de compétition dépassaient 85 % de l'ouverture (INV-10), à cause de l'arrondi au plus proche | Les charges soumises à un plafond sont **arrondies vers le bas** (§9.5) |
| La semaine d'introduction allongeait le plan : 6 semaines de charge d'affilée au maintien et 7 en surplus (INV-08), prépa de 17 semaines | Elle **remplace** la 1re semaine du 1er bloc de charge (§7.2) |
| Trois définitions de la progression attendue (§7.8, §8.1, §11.3), incompatibles entre elles | **Une seule vitesse g** par niveau et par phase (§11.3) |
| Aucune progression prévue en sèche, contrairement à Murphy et Koehler | **+0,1 %** par semaine de charge pour un intermédiaire (0 en déficit agressif) |
| Volume ajusté bloc par bloc, alors que la fatigue du bloc masque la progression | **Bilan de cycle**, d'un single de contrôle au suivant (§12.3) |
| Le volume adaptatif n'atteignait pas le deadlift, qui n'a pas de créneau Volume ou Modéré | Il passe par ses **créneaux Technique** (§7.4) |
| Deload annoncé à −55 à −65 % de volume, alors que le moteur produit −40 à −67 % selon la phase et le bloc | Plage corrigée à **−40 à −70 %** (§7.7) |
| L'apprentissage ralentissait un athlète qui valide tout « comme prévu » : seuls ses échecs comptaient | Apprentissage **seulement avec ton ressenti** : au moins 2 « plus facile » ou « plus dur » par lift et par cycle |

---

## 9. Mon avis de coach pour toi

1. **Ne cherche pas à aller plus vite pendant la sèche.** Plus de séries ou plus de RPE en déficit, c'est surtout plus de fatigue. Le moteur garde le volume qui entretient ta force et prévoit une petite progression.
2. **Tu es déjà sous la limite de la −83.** Continuer la sèche sert à perdre du gras, pas à faire la catégorie. Décide au bilan de S8 (fin janvier) : finis la sèche au plus tard au bilan de S16, puis passe au maintien vers 82–83 kg. Ta vitesse attendue passe alors de 4 % à 8,9 % par an, et le moteur passe à des cycles de 11 semaines, avec plus de volume et des RPE jusqu'à 9.
3. **Valide honnêtement chaque top set.** C'est ce qui permet au moteur d'apprendre ta vitesse. Si tu progresses plus vite que prévu, il le verra en 2 ou 3 séances et l'apprendra au bilan du cycle.
4. **Garde le deadlift en lift prioritaire, par choix.** Deadlift / squat = 1,06 avec un deadlift à 180 (1,03 à 175), en bas de la plage habituelle (1,05 à 1,25). Ton programme en cours, calculé à 175, le met déjà en priorité. À 180, le moteur ne le propose plus de lui-même ([spécification §6.4](./specification.md#64-lift-prioritaire)), mais tu peux le choisir : une back-off de plus le mercredi et une série de leg curl en plus, pour un coût en fatigue faible.
5. **Pour voir ta vraie progression**, fais une compétition ou un test de max après un mini-pic, de préférence hors sèche. Le moteur suit ta force du moment, fatigue comprise ; affûtée, elle est un peu plus haute.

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
