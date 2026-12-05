# Audit v0.6 : « on règle tout »

> Après l'[audit v0.5](./audit-v05.md), tu as demandé ce que le moteur ne prenait pas encore en compte, puis « on règle tout ». Ce document dit ce que la v0.6 a réglé, ce que les simulations ont décidé, et ce qui reste. Les règles sont dans la [spécification v0.6](./specification.md), le code et ses tests dans le [moteur de référence](./reference/README.md).

---

## 1. En bref

- **Tout ce que la spécification décrit est codé et testé.** Le travail a été fait en 8 lots, un commit chacun.
  - `test.js` : 167 vérifications, dont les cas T44 à T99 ajoutés en v0.6.
  - `audit.js` : 41 472 plans générés, 0 violation des 12 invariants, et 35 contrôles de cohérence.
- **Chaque angle mort de la v0.5 a maintenant une règle** : incertitude de l'e1RM, poids mesuré, séance du jour, douleur, technique dégradée, fatigue par lift, calendrier, point de blocage, percentiles, réponse à l'affûtage, fiabilité du RPE, données réelles.
- **Parmi les règles candidates qui touchent l'e1RM, une seule devient la règle par défaut** : le filtre de Kalman, en mode auto. Il réduit de 15,3 % l'erreur de suivi de la vraie force, sans dégrader aucun profil d'athlète. Les autres restent des options, car la simulation ne les justifie pas.
- **Pour ton programme**, les charges des mouvements principaux ne changent pas. Ce qui change, détaillé dans le [programme en cours](./programme-actuel.md) :
  - les échauffements, avec la série témoin ;
  - le check-in en une note ;
  - les tractions sans lest ;
  - l'e1RM affiché avec sa fourchette ;
  - plus aucun diet break proposé.

---

## 2. Tes réponses

| Question | Ta réponse | Ce que fait le moteur |
|---|---|---|
| Matériel | Rien de plus que la barre et les disques | Variantes et substituts de douleur à la barre seule (pauses, tempo, déficit, Larsen, Spoto, prise serrée). Pas de SSB, de blocs, de pins ni d'élastiques. Sans blocs, le deadlift n'a pas de substitut pour le bas du dos : il reste, à RPE 7 au plus et avec une série en moins |
| Tractions | 6 à 10 reps, pas de lest | 6–10 dans tous les blocs ; le haut de plage monte jusqu'à 12, puis viennent les tractions tempo, puis tempo et pause. Sous 6 reps, une rep de plus visée à chaque séance |
| Check-in | Un geste et la série témoin | Une note de 1 à 5, facultative. La série témoin (≈ 90 % du top set, 1 rep) prime sur la note |
| Fin de sèche | Le moteur ne propose pas | C'est toi seul qui changes de phase. Ni fin de sèche ni diet break proposés, même quand la fatigue monte : le poids est mesuré et affiché, c'est tout |

---

## 3. Ce qui a été réglé, lot par lot

| Lot | En v0.5 | En v0.6 | Spécification |
|---|---|---|---|
| 1. Poids, phases, calendrier | Déficit agressif déclaré à la main ; F4 et la pesée décrits, pas calculés ; bascule automatique sur la phase mesurée | Moyenne des pesées sur 7 jours et vitesse sur 2 semaines ; déficit agressif mesuré, F4 ; projection de pesée et score IPF GL ; seul l'athlète change de phase ; examens, voyages et vacances : deload déplacé, semaine chargée ou sans salle | §7.10, §8.2 à §8.5 |
| 2. Séance du jour | Check-in à 5 questions sans effet codé ; douleur décrite seulement | Note de 1 à 5 et zones ; série témoin qui prime sur la note ; règles d'arrêt des back-offs ; échange de séance en zone Rouge ; douleur : arrêt, substitut selon le matériel, retour par paliers ; technique dégradée | §10.1 à §10.6, §12.4 |
| 3. Semaine | Score de fatigue calculé, sans décision codée ; diet break proposé à un score de 3 | Décision hebdomadaire (RPE −0,5, −1 série, deload réactif) ; deload partiel quand un seul lift fatigue ; séance manquée, semaine perdue, absence, compétition déplacée, peak express, manque de temps | §12.2, §12.6, §14 |
| 4. Charges | Échauffements non générés ; buffer des back-offs fixe ; renforcement sans progression codée ; un seul incrément | Échauffements avec série témoin ; buffer appris par exercice ; courbe reps-% personnelle (option) ; double progression du renforcement, tractions sans lest ; incrément par lift ; VBT (option) | §9.3, §9.5 à §9.7, §11.5, §11.6 |
| 5. Variantes | Lift prioritaire détecté par le simulateur seulement ; rotation décrite, pas codée ; matériel ignoré | Lift prioritaire détecté par le moteur (ratios, progression, percentiles OpenPowerlifting) ; rotation complète (quota, 2 cycles de repos, RPE −0,5 au premier bloc) ; « où ça a coincé ? » ; pools filtrés par le matériel | §5.5, §5.6, §6.4, §10.7 |
| 6. Compétition | Tentatives planifiées seulement | Mock meet et e1RM recalé ; contrôle de l'ouverture ; 2e et 3e essais en direct ; échauffement du jour J à rebours ; compétition d'entraînement ; test de max ; réponse à l'affûtage (option) | §13.2 à §13.5 |
| 7. Incertitude et données | e1RM sans incertitude ; pas de format pour de vraies données | Filtre de Kalman : e1RM ± écart type, vitesse apprise, projection à 80 % ; fiabilité du RPE (option) ; version des règles sur chaque série ; journal JSON et `calibrate.js` | §11.9, §15.1 |
| 8. Documents | Spécification v0.5 | Spécification v0.6 (nouveautés, modèle de données, API, décisions) ; programme en cours, exemple de compétition, cycles, catalogue et simulateur à jour | ce document |

---

## 4. Ce que les simulations ont décidé

**Règle d'adoption**, fixée avant les simulations : une règle qui touche l'e1RM ne devient la règle par défaut que si l'erreur moyenne de suivi de la vraie force baisse d'au moins 10 %, et qu'aucun profil d'athlète ne se dégrade de plus de 5 %, validateurs paresseux compris. Toutes les règles sont jugées avec les mêmes graines de hasard.

| Règle candidate | Erreur moyenne de suivi | Pire profil | Décision |
|---|---|---|---|
| e1RM par filtre de Kalman, mode auto (§11.9) | **−15,3 %** | 0,0 % : les validateurs paresseux restent en v0.5 | **Adoptée** |
| Filtre de Kalman seul, sans repli sur la v0.5 | −15,1 % | +30,9 % : validateur paresseux | Non retenue |
| Séries droites qui font aussi bouger l'e1RM du lift (§11.4) | −3,75 % | 0,0 % : aucun profil ne se dégrade | Option |
| Courbe reps-% personnelle (§11.5) | −1,44 % | +3,7 % : e1RM de départ surestimé de 6 % | Option |
| Fiabilité du RPE apprise (§11.9) | +0,9 % | +5,8 % : saut de force de +5 % | Option |
| Échecs répétés : −2,5 % après 2 top sets ratés en 14 jours sur un créneau (§14) | −0,01 % | +0,08 % : baisse de force de −5 % | Option |
| Réponse à l'affûtage apprise (§13.3) | −9,5 % sur l'erreur du PM | +3,5 % : gain d'affûtage de 1 %, le cas par défaut | Option |

**Ce qu'il faut en retenir :**

- **Le filtre fait mieux partout où il reçoit de l'information** : −27 % au rythme normal, −34 % avec un RPE peu fiable, −28 % dans ton cas (sèche puis maintien). Avec un validateur qui tape tout « comme prévu », il n'a rien à filtrer : le moteur garde alors la règle de la v0.5.
- **La fourchette est juste.** La vraie force y est 68 % du temps à ± 1 écart type, et 95 % à ± 2 : ce qu'on attend d'un écart type exact. Posée sur l'e1RM de la v0.5, la même fourchette ne la couvrirait que 58 et 88 % du temps.
- **Son prix** : après une rupture, il se recale plus lentement. Un saut de force de +5 % est rattrapé en 7 semaines au lieu de 2, une baisse de −5 % en 5 semaines au lieu de 3.
- **Les options gardent leur code, leurs tests et leurs chiffres.** Elles seront jugées à nouveau sur de vraies données (§6).

**D'autres règles**, qui ne touchent pas l'e1RM, ont aussi été vérifiées en simulation :

- **Poids** (§8.2). Classée sur une seule semaine, une sèche normale à −0,5 %/sem. passait pour agressive une semaine sur cinq (20,2 %). Sur 2 semaines, c'est 4,2 %. Une vraie sèche à −1 %/sem. est détectée 94,9 % du temps au lieu de 80 %.
- **Fatigue** (§12.2). Avec des pics de fatigue sur les 3 lifts, la décision hebdomadaire fait baisser les top sets ratés de 2,13 à 1,95 % et les séries à la limite de 4,63 à 4,18 %. Elle coûte 0,55 deload réactif par an.
- **Buffer des back-offs** (§9.3). Quand la vraie fatigue entre le top set et les back-offs est de 5 % au lieu des 2 % supposés, le buffer appris ramène l'écart entre l'effort réel et le RPE prévu de +0,82 à +0,09, et les créneaux arrêtés de 31,9 à 7,0 %.

---

## 5. Constats en route

- **Volume en surplus.** Le plan prévoyait de reporter le « +1 série » du bilan sur le renforcement associé quand les principaux sont au plafond. En le codant, on voit que ça ne changerait rien : ce cas n'arrive qu'en accumulation au surplus, où ce renforcement est déjà à 3 séries. La règle des 4 séries est donc simplement gardée (§12.3, §18.5).
- **Diet break du programme en cours.** La v0.5 plaçait un diet break en S4 et en S16. Le moteur n'en propose plus : S4 et S16 sont en déficit. Les charges des principaux ne changent pas, et le renforcement de ces deloads passe à 1 série.
- **Tractions en intensification** : 6–10 reps au lieu de 5–8, dans le programme en cours comme dans les [cycles](./cycles.md).
- **Variante nouvelle et deload.** Le deadlift en déficit du cycle 2 démarre à RPE −0,5 pendant son premier bloc : 127,5 kg en S10 et S11 au lieu de 130. Le deload de S12 se calcule sur la vague (117,5 kg), pas sur ce RPE réduit.

---

## 6. Ce qui reste

- **Pas encore de données réelles.** Tout est calibré sur des athlètes virtuels : ressenti à ± 0,5 RPE (ordre de grandeur de Helms et al., 2017, et de Zourdos et al., 2021), forme du jour à 1,5 %, progression à vitesse fixe. Quelques mois de ton journal, rejoués par `calibrate.js` (§15.1), diront si ces hypothèses tiennent.
- **Recalage plus lent après une rupture**, le prix du filtre de Kalman (§4).
- **Un validateur qui tape tout « comme prévu »** garde la v0.5 et sa lenteur : sans retour, aucune règle ne peut apprendre.
- **Percentiles** : tes e1RM d'entraînement sont comparés à des résultats de compétition (FFForce, 2021 à 2026). Le rang absolu est indicatif ; seul l'écart entre les lifts sert à la détection du lift prioritaire.
- **Variantes** : la simulation ne modélise pas l'effet propre d'une variante sur la force. La rotation se juge sur la progression mesurée, cycle après cycle.
- **Douleur** : le moteur n'est pas un outil médical. Il arrête l'exercice, propose un substitut et conseille de consulter à partir de 7/10, ou après 2 semaines de douleur.
- **L'app mobile**, qui restait à écrire à la date de cet audit, existe depuis ([`app/`](../../app/README.md)) : elle fait tourner ce moteur tel quel. Le [simulateur](./reference/simulateur.html) reste l'outil pour explorer une règle à la main.

---

## 7. Vérifier soi-même

Dans `docs/moteur/reference/` :

```
node test.js                               # 167 vérifications
node audit.js                              # 41 472 plans et 35 contrôles (≈ 50 s)
node simulate.js                           # athlètes virtuels, règles candidates
node calibrate.js exemple-journal.json     # rejoue le journal d'exemple
```

Les références de la recherche (RPE, bruit du ressenti, poids de corps, filtre de Kalman, score IPF GL…) sont au §17.2 de la spécification.
