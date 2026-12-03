# Audit complet du moteur (v0.5)

> Audit fait le 3 décembre 2026 sur le [moteur de référence](./reference/README.md), pour S 170 / B 115 / D 175, intermédiaire, template 5 jours, deadlift prioritaire. Tous les chiffres sortent des [tests](./reference/test.js), de l'[audit automatique](./reference/audit.js), des [simulations](./reference/simulate.js) et des cycles générés ([cycles.md](./cycles.md)). Les tableaux de simulation complets sont dans [progression.md §7](./progression.md#7-le-moteur-suit-il-ta-vraie-progression--simulations).

---

## 1. En bref

- **Le programme est pertinent pour toi.** Fréquence, volume, intensités, deloads et autorégulation par RPE sont dans ce que recommandent la recherche et la pratique pour un intermédiaire (§4). Aucun invariant n'est violé sur 41 472 plans.
- **Huit choses n'allaient pas** dans la v0.4. Elles sont corrigées en v0.5 (§5). Les plus importantes pour toi :
  - la priorité du deadlift était sans effet au maintien et en surplus ;
  - le premier bilan apprenait une fausse vitesse ;
  - « plus facile » ne disait pas de combien ;
  - un ratio de variante faux tirait l'e1RM du lift.
- **Il reste des limites** (§6). La principale vient de ta règle des 4 séries : en accumulation au surplus, le bilan ne peut plus ajouter de série.
- **Oui, on peut progresser plus vite quand c'est trop simple** (§7), dans une certaine mesure :
  - le moteur recale tes charges en 2 à 3 semaines au lieu de 5 à 6 ;
  - il apprend une vitesse jusqu'à 2 fois la vitesse par défaut ;
  - il peut repousser un deload quand tout va bien.
- **Le plus gros levier reste la nutrition.** Le maintien progresse 2,2 fois plus vite que la sèche.

---

## 2. Ce qui a été vérifié

| Vérification | Volume | Résultat |
|---|---|---|
| Tests (cas de la spécification, charges des documents, 72 créneaux du programme en cours) | 82 | Tous OK |
| Audit des invariants (INV-01 à INV-12, 48 h) : 2 objectifs × 3 phases × 3 niveaux × 3 templates × calibration × lift prioritaire × volume adaptatif × déficit agressif × 4 profils × 2 incréments | 41 472 plans | Aucune violation |
| Contrôles de cohérence | 11 contrôles, 58 000 cas environ | Tous OK |
| Planificateur de compétition, de 2 à 60 semaines | 1 593 plans | Tous valides |
| Simulations : 16 scénarios × 200 athlètes virtuels × 2 versions du moteur | 6 400 années simulées | §5 et §7 |
| Relecture de tous les cycles, à tes charges | 3 cycles off-season, 3 prépas de 16 semaines, planificateur de 4 à 24 semaines | [cycles.md](./cycles.md) |

L'audit a d'abord trouvé trois alertes dans la v0.5 en cours d'écriture :

- **Un vrai bug** : avec un volume adaptatif à −1, la série du lift prioritaire disparaissait dans le plancher de 2 séries (9 cas sur 648). C'est corrigé.
- **Une incohérence** : un écart de plus de 8 % confirmé repassait à α = 0,4, même quand l'α normal était 0,6 (tendance, calibration). Après un premier « plus facile », « 3 ou plus » pouvait alors faire moins monter ton e1RM que « 2 » : au deadlift 5 @ 8 à 142,5 kg, 182,1 contre 182,2. C'était le cas dans 3 706 combinaisons testées en tendance sur 65 664 (4 profils de force, 2 incréments, tous les blocs, exercices et rôles à top set), justement quand c'est beaucoup trop facile. La règle vient de la v0.4, où elle ne gênait presque jamais. Corrigé : un écart confirmé garde l'α normal. Dans les simulations, le recalage passe de S4 à S3 avec un départ sous-estimé de 12 %, sans coût ailleurs.
- **Une fausse alerte** : un contrôle de l'audit attendait que « plus dur, à la limite » fasse plus baisser l'e1RM que « plus dur ». Or, avec un RPE prévu de 9, les deux donnent RPE 10, le maximum. C'est le contrôle qui a été corrigé.

---

## 3. Tes cycles, selon la phase

| | Sèche | Maintien | Surplus |
|---|---|---|---|
| Cycle | 8 semaines : ACC3 · D · INT3 · D | 11 semaines : ACC5 · D · INT4 · D | 12 semaines : ACC6 · D · INT4 · D |
| RPE du Lourd (ACC / INT) | 7,5 → 8,5 / 7,5 → 8,5 | 7 → 8,5 / 7,5 → 9 | 7 → 9 / 7,5 → 9 |
| Séries par semaine S / B / D (ACC / INT) | 8 / 10 / 6 · 7 / 9 / 6 | 10 / 13 / 8 · 8 / 10 / 6 | 11 / 15 / 8 · 9 / 12 / 7 |
| Progression prévue | +0,6 % par cycle, 4 % par an | +1,8 % par cycle, 8,9 % par an | +2,5 % par cycle, 11,4 % par an |
| Deload repoussé possible | Après ACC3 ou INT3 | Après INT4 seulement | Après INT4 seulement |
| Prépa de compétition de 16 semaines | ACC3 · D · TRANS3 · D · INT3 · RÉAL3 · AFF · COMP | Identique | ACC5 · D · TRANS3 · INT2 · RÉAL3 · AFF · COMP |

Chaque cycle finit par un single de contrôle @ 8 puis un deload avec bilan. Le cycle suivant repart de ton e1RM du moment. Les charges semaine par semaine, le renforcement, les décisions du bilan, les prépas de compétition et le planificateur sont dans [cycles.md](./cycles.md).

---

## 4. Le programme est-il pertinent ?

| Critère | Ton programme | Repère | Verdict |
|---|---|---|---|
| Fréquence | Squat 3 fois par semaine, bench 4, deadlift 2 | À volume égal, la fréquence change peu la force ([Grgic 2018](https://pubmed.ncbi.nlm.nih.gov/29470825), [Ralston 2018](https://pmc.ncbi.nlm.nih.gov/articles/PMC6081873)). Elle sert surtout à répartir le volume et à répéter la technique | Bon. Le bench, qui progresse le plus lentement en kg, a le plus d'expositions |
| Volume | 6 à 10 séries par semaine et par lift en sèche, 8 à 15 au maintien et en surplus | Relation dose-réponse graduée : un volume moyen ou élevé fait un peu mieux qu'un volume faible chez les pratiquants entraînés ([Ralston 2017](https://pubmed.ncbi.nlm.nih.gov/28755103/)) | Bon. Réduit en sèche pour la récupération, plus haut en surplus pour construire |
| Intensité | Lourd : 5 reps à 80–82 % en accumulation, 3 reps à 85–88 % en intensification, single à 92 % en fin de cycle. Volume : 7 reps à 72–77 % | Toute la plage utile à la force, avec des singles lourds une fois par cycle hors compétition | Bon |
| Autorégulation | Charges calculées depuis l'e1RM et un RPE cible, back-offs recalculées après le top set | Le RPE fait au moins aussi bien que les pourcentages fixes ([Helms 2018](https://pubmed.ncbi.nlm.nih.gov/29628895/)). Échelle RPE basée sur les reps en réserve ([Zourdos 2016](https://openrepository.aut.ac.nz/items/efef3b25-6701-4fb5-bb82-55fcd2a26027)) | Bon. C'est la base du moteur |
| Deloads | Toutes les 3 à 6 semaines de charge selon la phase, au plus tard après 4 (sèche), 5 (maintien) ou 6 (surplus) | Les coachs placent un deload de 5 à 7 jours toutes les 4 à 6 semaines ([Bell 2022](https://www.ncbi.nlm.nih.gov/pmc/articles/PMC9811819/)). Les athlètes le planifient ou le déclenchent quand la performance stagne ([Rogerson 2024](https://pmc.ncbi.nlm.nih.gov/articles/PMC10948666)) | Bon. Plus fréquent en sèche, ce qui est voulu |
| Sèche | Intensité gardée, volume et RPE plafonnés (8,5), petite progression prévue | En déficit, la masse maigre progresse moins, mais la force n'est pas significativement réduite ([Murphy et Koehler 2022](https://www.pubmed.gov/34623696/)) | Bon |
| Spécificité | Squat low-bar et deadlift conventionnel en Lourd, variantes pausées et high-bar en Volume et Technique, une seule variante changée par cycle | — | Bon |
| Priorité du deadlift | D/S = 1,03, sous la plage habituelle (1,05–1,25) : +1 série par semaine sur le deadlift, leg curl à 3 séries | — | Bon, pour un coût de fatigue faible |

**Points d'attention** (aucun n'est grave) :

1. **Ta règle des 4 séries plafonne le volume.** L'accumulation du surplus est déjà à 4 séries sur tous les créneaux Volume et Modéré (§6.1).
2. **Au bench, les sauts de 2,5 kg sont gros.** Une hausse de RPE de 0,5 vaut environ 1,5 % de charge, soit 1,7 kg à 115 kg. L'arrondi donne donc tantôt 0, tantôt 2,5 kg. Exemple en sèche : le bench du lundi reste à 87,5 kg de S2 à S3 alors que le RPE prévu monte de 7,5 à 8. Des disques de 0,5 kg (sauts de 1 kg) suivraient mieux ta progression au bench (§6.4).
3. **Au maintien et en surplus, les deux premières semaines d'accumulation sont au même RPE** (7, 7, puis 7,5…). Une vague de 5 ou 6 semaines n'a que 4 crans entre 7 et 8,5 ou 9. C'est voulu (entrée en douceur), mais c'est la semaine où « trop simple » est le plus probable : c'est le moment de répondre à « de combien ? ».

---

## 5. Ce qui n'allait pas, et qui est corrigé en v0.5

| # | Problème dans la v0.4 | Ce qu'il coûtait | Correction en v0.5 | Résultat mesuré |
|---|---|---|---|---|
| 1 | **Lift prioritaire** : +1 série sur le Lourd seulement | Déjà à 4 séries au maintien et en surplus : aucun effet sur les principaux dans 270 cas sur 648. Pour toi, la priorité du deadlift ne faisait rien au maintien | La série va sur le premier créneau du lift qui n'est pas à 4 (Lourd, Volume, Modéré, Technique). Elle s'ajoute après les autres modulateurs, pour qu'un volume adaptatif à −1 ne l'annule pas (le bug trouvé au §2) | +1 série par semaine sur le lift dans les 648 cas (sauf si tous ses créneaux sont à 4). Au maintien, ton deadlift pausé passe à 4 séries |
| 2 | **Variantes à ratio fixe** : l'écart d'une variante passait pour moitié dans l'e1RM du lift | Avec des ratios faux (high-bar 0,96 au lieu de 0,92…), l'e1RM du lift était tiré à chaque séance | 50 % de l'écart va toujours au lift. Si le mouvement de compétition a une donnée de moins de 14 jours, un quart corrige aussi le ratio, dans sa plage | Erreur sur les variantes 3,0 % → 1,6 % ; séries ratées 1,1 % → 0,4 % |
| 3 | **Premier bilan** : la vitesse apprise venait du recalage de l'e1RM de départ | Départ sous-estimé de 8 % : vitesse ×2 (m = 2). Surestimé de 6 % : vitesse nulle pendant tout le cycle suivant (m = 0). Bien estimé : m = 0,72, car le premier bilan comparait un e1RM reposé à un single pris avec la fatigue du cycle | Le premier bilan n'apprend rien. Il ne retire une série que si la fatigue est haute | m = 1 au premier bilan dans tous les scénarios ; apprentissage à partir du deuxième bilan |
| 4 | **« Plus facile » valait toujours 1 RPE** | Quand c'était beaucoup trop facile, l'e1RM rattrapait lentement | « De combien ? » (facultatif) : 1, 2, 3 reps ou plus en réserve de plus ; 1 de moins ou « à la limite ». Un écart de 2 ou plus confirme aussi un écart de plus de 8 %, qui garde alors l'α normal | Départ sous-estimé de 12 % : recalé en S3 au lieu de S6, semaines trop faciles 3,1 → 1,4 |
| 5 | **Série témoin ignorée** : « comme prévu » avec +2,5 kg sur le top set ne changeait rien | Une séance réussie plus lourde que prévu était perdue | Compté comme une observation à la charge réellement faite | Test T39 |
| 6 | **Planificateur** : la table de la spécification violait INV-08 en prépa courte (9 semaines en sèche, 10 au maintien) ; la répartition échouait à 15, 23, 31, 39, 47 et 55 semaines en sèche (jusqu'à 10 semaines de calibration ajoutées) ; la ligne W = 24 supposait les cycles d'un avancé | Prépas invalides ou rallongées | Répartition bornée ; une semaine de charge de plus autorisée avant la réalisation dans les prépas de 10 semaines ou moins ; 1 semaine de calibration au plus ; cycles du niveau de l'athlète | 1 593 plans valides de 2 à 60 semaines ; les 30 cases de la table reproduites |
| 7 | **Signaux de fatigue** (F1 à F6) et **deload repoussé** : écrits dans la spécification, pas dans le moteur | Pas de réaction automatique à la fatigue, pas de semaine en plus quand tout va bien | Implémentés : score de fatigue (F1 et F4 comptent double en sèche) ; deload repoussé une fois par cycle | Deload repoussé possible à 192 fins de bloc sur 219, les autres refusées par INV-08 |
| 8 | **Incohérences de la spécification** | Règles contradictoires pour qui implémente l'app | Corrigées dans la [spécification v0.5](./specification.md) | Voir ci-dessous |

Les incohérences de la spécification (n° 8) :

- Le test T20 disait « e1RM ≥ attendu », le §7.7 « aucun e1RM en baisse » : c'est le second qui est retenu.
- Le §11.4 annonçait un α de 0,3 et des ratios appris que le moteur n'avait pas : c'est maintenant la règle n° 3.
- Les seuils de F1 différaient entre le §12.1 et le §7.8 : c'est désormais 3 % (intermédiaire), 2,5 % (avancé) ou 2 % (élite) sur 2 lifts, ou 4 % sur un seul.
- Le §6.4 ne disait pas où va la série prioritaire quand le Lourd est déjà à 4.

**Une décision prise grâce aux simulations** : la première version des ratios appris mettait tout l'écart d'une variante sur le ratio. Le lift ne recevait plus alors qu'un top set sur trois au squat. Son suivi se dégradait (écart de suivi de 1,0 à 1,1 %, séries ratées de 0,3 à 0,4 % dans nos essais). Le partage 50 % lift et 25 % ratio garde presque tout le gain sur des ratios faux, sans ce coût.

---

## 6. Ce qui reste

### 6.1 Le volume plafonné par la règle des 4 séries

Avec 4 séries au plus par mouvement principal, top set compris :

- **en accumulation au surplus**, tous les créneaux Volume et Modéré sont déjà à 4. La décision « +1 série » du bilan n'y change rien ; elle n'agit qu'en intensification (S 9 → 10, B 12 → 14, D 7 → 8 par semaine) ;
- **au maintien**, c'est le cas du deadlift en accumulation : sa série prioritaire est déjà sur le deadlift pausé ;
- **en sèche**, à l'inverse, « −1 série » est sans effet en intensification : les créneaux sont déjà au plancher de 2.

Ce n'est pas un bug : ta règle borne le volume, et c'est un choix raisonnable. Si tu veux plus de volume en surplus, trois options, à toi de choisir :

1. **Garder la règle** (ma recommandation pour l'instant). La charge continue de monter avec tes validations.
2. **Reporter « +1 série » sur le renforcement associé** quand les principaux sont au plafond : leg curl pour le deadlift, rowing pour le squat, triceps pour le bench, dans la limite de 3 séries.
3. **Autoriser une 5e série** sur les créneaux Volume en surplus seulement. C'est une exception à ta règle.

### 6.2 Autres points ouverts

| Point | État | Proposition |
|---|---|---|
| Réponse hebdomadaire « RPE −0,5 » à la fatigue (§12.2) et INV-09 (+0,5 RPE au plus par semaine) : au retour sur la vague, le RPE remonterait de plus de 0,5 | Règle écrite dans la [spécification v0.5](./specification.md#122-décision-hebdomadaire) : le RPE remonte de 0,5 au plus par semaine. Les actions des scores 1 à 3 ne sont pas encore dans le moteur de référence | À implémenter dans l'app |
| Ratios des variantes en séries droites (squat pausé, deadlift pausé, bench 2ct du jeudi) | Pas de ressenti demandé sur les séries droites, donc pas de ratio appris : seuls le squat high-bar et le bench 2ct du mardi apprennent le leur. Un ratio faux de 3 % décale le RPE réel d'environ 1, à RPE 6 à 7 | Si tu sens qu'une variante est nettement trop facile ou trop dure, saisis le détail (RPE) d'une série ; l'app pourra s'en servir à demi-poids ([spécification §11.4](./specification.md#114-ratios-des-variantes)) |
| Check-in de forme (§10.1), rotation des variantes (§5.6), échauffements (INV-03) | Spécifiés, pas dans le moteur de référence | À implémenter dans l'app |
| Incrément par lift (1 kg au bench, 2,5 kg ailleurs) | Le moteur gère un incrément par plan, pas par lift | Ajouter `inc` par lift ; achète des disques de 0,5 kg pour le bench |
| Deload repoussé impossible après l'ACC5 du maintien et l'ACC6 du surplus | Voulu : INV-08 (5 et 6 semaines de charge au plus) | Garder |
| Bruit de la v0.5 | Un écart déclaré au hasard, ou un ratio corrigé à tort, fait un peu plus bouger l'e1RM : au rythme normal, séries ratées 0,25 % en v0.4 et 0,33 % en v0.5, écart de suivi 0,97 % et 1,04 % | Accepté : le gain quand c'est trop simple ou quand un ratio est faux est bien plus grand |
| Validation paresseuse | Un athlète qui progresse de 16 % par an mais tape toujours « comme prévu » passe 19 semaines sur 55 trop faciles ; le moteur ne voit que +9,1 % sur +17,0 % | Aucun moteur ne corrige ce qu'il ne voit pas. Le rappel après 6 « comme prévu » de suite reste le seul garde-fou |
| Limite des simulations | La force de l'athlète virtuel progresse à vitesse fixe, quoi que fasse le moteur | Elles mesurent si le moteur suit et dose bien l'effort, pas si un meilleur dosage te rend plus fort |

---

## 7. Progresser plus vite quand c'est trop simple

« Trop simple » recouvre trois situations différentes. Le moteur ne répond pas de la même façon à chacune.

| Situation | Signe | Ce que tu fais | Ce que fait le moteur | Effet mesuré |
|---|---|---|---|---|
| **Ton e1RM est sous-estimé** (début de programme, retour de forme) | Toutes les charges paraissent légères, dès le départ | « Plus facile » et **« de combien ? »** sur chaque top set concerné. Tu peux aussi mettre 2,5 kg de plus sur le top set (série témoin) et valider ce que tu as fait | e1RM recalé à chaque séance ; deux validations de suite dans le même sens → lissage plus rapide (α 0,6), même pour un gros écart ; un écart de 2 ou plus confirme les gros écarts | Force réelle 12 % au-dessus de l'e1RM de départ : recalé en **S3 au lieu de S6**, effort des 6 premières semaines −1,23 → −0,63 RPE, semaines trop faciles **3,1 → 1,4** |
| **Tu progresses plus vite que prévu** | Semaine après semaine, la même charge relative paraît plus facile | Continue de valider honnêtement | Au bilan (à partir du 2e), le facteur m se corrige à 50 % vers ta vitesse mesurée, jusqu'à 2 ; au maintien, s'ajoute « +1 série » si tu es sous le seuil, ou en surplus même au-dessus | Athlète à +16 % par an : m appris **1,59** en fin d'année ; vitesse prévue au maintien de 8,9 % par an jusqu'à 18,5 % avec m = 2 |
| **Le bloc se passe sans aucune fatigue** | Pas de signal de fatigue, top sets comme prévu ou plus faciles, e1RM stable ou en hausse | Rien de spécial | L'app propose de **repousser le deload** : la semaine au plafond est refaite une fois, au même RPE | Une semaine de charge de plus par cycle (sèche : ACC3 → ACC4 ou INT3 → INT4 ; maintien et surplus : INT4 → INT5) |

**Le levier qui compte le plus : la nutrition.** À même programme, le moteur prévoit +4 % par an en sèche, 8,9 % au maintien et 11,4 % en surplus. Pour toi :

- tu es déjà sous la limite de la −83 ;
- finir la sèche au bilan de S8 ou de S16 te fera progresser plus que n'importe quel réglage.

**Ce qui ne marche pas, ou pas pour toi :**

- **Plus de séries** : en sèche, c'est surtout plus de fatigue ; en surplus, ta règle des 4 séries est déjà atteinte en accumulation.
- **Plus de RPE** : rien au-delà de 9 (INV-04). En sèche, le bilan peut ajouter +0,5 au plafond du bloc quand tu es sous le seuil sans fatigue.
- **Viser 10 kg par bloc sur un lift** : ce serait environ 3 fois la progression d'une première année de compétition ([progression.md §4](./progression.md#4-doù-viennent-les--10-kg-par-bloc--)).

**En pratique, quand c'est trop simple :**

1. Tape « plus facile » et réponds à « de combien ? » honnêtement. 2 ou 3 reps de plus en réserve, ce n'est pas « un peu » : dis-le.
2. Ne compense pas en ajoutant des séries ou du poids sur les back-offs : elles sont recalculées depuis ton top set.
3. Si tu veux tester, mets 2,5 kg de plus sur le top set et valide ce que tu as fait : la série compte.
4. Si un bloc entier est facile et sans fatigue, accepte la semaine en plus quand l'app la propose.
5. Laisse le bilan apprendre ta vitesse. Ce n'est possible qu'avec au moins 2 « plus facile » ou « plus dur » par lift et par cycle.

---

## Sources

- Grgic J et al. (2018). *Effect of Resistance Training Frequency on Gains in Muscular Strength: A Systematic Review and Meta-Analysis*. Sports Med 48(5). [PubMed 29470825](https://pubmed.ncbi.nlm.nih.gov/29470825)
- Ralston GW et al. (2018). *Weekly Training Frequency Effects on Strength Gain: A Meta-Analysis*. Sports Med Open 4:36. [PMC6081873](https://pmc.ncbi.nlm.nih.gov/articles/PMC6081873)
- Ralston GW, Kilgore L, Wyatt FB, Baker JS (2017). *The Effect of Weekly Set Volume on Strength Gain: A Meta-Analysis*. Sports Med 47(12):2585-2601. [PubMed 28755103](https://pubmed.ncbi.nlm.nih.gov/28755103/)
- Helms ER et al. (2018). *RPE vs. Percentage 1RM Loading in Periodized Programs Matched for Sets and Repetitions*. Front Physiol 9:247. [PubMed 29628895](https://pubmed.ncbi.nlm.nih.gov/29628895/)
- Zourdos MC et al. (2016). *Novel Resistance Training-Specific Rating of Perceived Exertion Scale Measuring Repetitions in Reserve*. J Strength Cond Res 30(1):267-275. [AUT Open Repository](https://openrepository.aut.ac.nz/items/efef3b25-6701-4fb5-bb82-55fcd2a26027)
- Bell L et al. (2022). *“You can't shoot another bullet until you've reloaded the gun”: Coaches' perceptions, practices and experiences of deloading in strength and physique sports*. Front Sports Act Living. [PMC9811819](https://www.ncbi.nlm.nih.gov/pmc/articles/PMC9811819/)
- Rogerson D et al. (2024). *Deloading Practices in Strength and Physique Sports: A Cross-sectional Survey*. Sports Med Open 10:26. [PMC10948666](https://pmc.ncbi.nlm.nih.gov/articles/PMC10948666)
- Murphy C, Koehler K (2022). *Energy deficiency impairs resistance training gains in lean mass but not strength: A meta-analysis and meta-regression*. Scand J Med Sci Sports. [PubMed 34623696](https://www.pubmed.gov/34623696/)
