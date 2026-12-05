// Génère docs/moteur/progression.md : vitesses de progression réalistes, modèle de progression du moteur,
// projections, simulations et audit de cohérence. Tous les chiffres sortent du moteur, de audit.js et de simulate.js.
// Usage : node gen-progression.js [fichier de sortie]   (≈ 20 s)
const fs = require('fs');
const path = require('path');
const P = require('./engine.js');
const { runAudit } = require('./audit.js');
const SIM = require('./simulate.js');
const OUT = process.argv[2] || path.join(__dirname, '..', 'progression.md');
const N_SIM = 200;

// ---------- Formats
const MINUS = '−';
function num(x, d) {
  const s = Math.abs(x).toFixed(d);
  return (x < 0 && +s !== 0 ? MINUS : '') + s.replace('.', ',');
}
const sg = (x, d) => (x > 0 && +x.toFixed(d) !== 0 ? '+' : '') + num(x, d);
const pc = (x, d = 1) => num(100 * x, d) + ' %';
const spc = (x, d = 1) => sg(100 * x, d) + ' %';
const kg = (x) => num(x, 0);
const range = (lo, hi, f) => (f(lo) === f(hi) ? f(lo) : `${f(lo)} à ${f(hi)}`);
const PH = { deficit: 'Sèche (déficit)', maintenance: 'Maintien', surplus: 'Surplus' };
const LV = { intermediate: 'Intermédiaire', advanced: 'Avancé', elite: 'Élite' };
const LIFT = { squat: 'Squat', bench: 'Bench', deadlift: 'Deadlift' };
const PHASES = ['deficit', 'maintenance', 'surplus'];

// ---------- Athlète
const E = { squat: 170, bench: 115, deadlift: 175 };
const BW = 82.3;
const TOTAL = E.squat + E.bench + E.deadlift;
// Coefficient DOTS (hommes)
function dots(total, bw) {
  const a = -0.000001093, b = 0.0007391293, c = -0.1918759221, d = 24.0900756, e = -307.75076;
  return (total * 500) / (a * bw ** 4 + b * bw ** 3 + c * bw ** 2 + d * bw + e);
}
const sum = (o) => o.squat + o.bench + o.deadlift;

// ---------- Modèle
const LEVEL = 'intermediate';
const shape = {}, perCycle = {}, perYear = {};
PHASES.forEach((ph) => {
  shape[ph] = P.cycleShape(LEVEL, ph);
  perCycle[ph] = P.expectedGain(LEVEL, ph, shape[ph].loading);
  perYear[ph] = P.expectedPerYear(LEVEL, ph);
});
const per8 = (ph) => P.expectedGain(LEVEL, ph, (8 * shape[ph].loading) / shape[ph].weeks);

// Projection enchaînée : [[phase, semaines], ...] ; bas avec bas, haut avec haut
function chain(steps) {
  let cur = { low: Object.assign({}, E), mid: Object.assign({}, E), high: Object.assign({}, E) };
  steps.forEach(([phase, weeks]) => {
    const next = { low: {}, mid: {}, high: {} };
    ['low', 'mid', 'high'].forEach((k) => {
      const pr = P.projection(cur[k], { level: LEVEL, phase, weeks });
      P.LIFTS.forEach((l) => { next[k][l] = pr[l][k]; });
    });
    cur = next;
  });
  return cur;
}
const cellProj = (pr, l) => `**${kg(pr.mid[l])}** (${kg(pr.low[l])}–${kg(pr.high[l])})`;
const cellTotal = (pr) => `**${kg(sum(pr.mid))}** (${kg(sum(pr.low))}–${kg(sum(pr.high))})`;

// ---------- Calculs lourds
const t0 = Date.now();
const audit = runAudit();
const sims = SIM.runAll(N_SIM);
const simBy = {}; sims.forEach((s) => { simBy[s.id] = s; });

// ---------- Document
const L = [];
const w = (s = '') => L.push(s);

w('# Progression : à quelle vitesse, et comment le moteur te fait progresser');
w();
w('> Généré par [`reference/gen-progression.js`](./reference/gen-progression.js) avec le [moteur de référence](./reference/README.md) (spécification v0.7). Chaque chiffre sort du moteur, de son [audit](./reference/audit.js) ou de ses [simulations](./reference/simulate.js). Pour le mettre à jour : `node gen-progression.js`.');
w();
w('---');
w();

// 1. Réponse courte
w('## 1. Réponse courte');
w();
w(`- **En sèche, tu ne peux pas aller beaucoup plus vite.** Le déficit freine la construction musculaire. Un intermédiaire peut encore gagner un peu de force : le moteur prévoit **${spc(perCycle.deficit)} par cycle de ${shape.deficit.weeks} semaines**, soit environ ${pc(perYear.deficit, 0)} par an. C'est la physiologie, pas le programme.`);
w(`- **Au maintien, tu vas ${num(perYear.maintenance / perYear.deficit, 1)} fois plus vite** : **${spc(perCycle.maintenance)} par cycle de ${shape.maintenance.weeks} semaines**, soit ${pc(perYear.maintenance)} par an. Pour toi, cela fait **${sg(TOTAL * perCycle.maintenance, 0)} kg de total par cycle** et ${sg(TOTAL * perYear.maintenance, 0)} kg par an. En surplus : ${spc(perCycle.surplus)} par cycle de ${shape.surplus.weeks} semaines, soit ${pc(perYear.surplus)} par an.`);
w('- **Les « 10 kg par bloc »** viennent presque toujours du total plutôt que d\'un seul lift, d\'un pic (force révélée, pas construite), d\'un début de carrière, d\'une prise de poids, de critères plus souples, d\'un jour exceptionnel ou du dopage (§4).');
w('- **Ces vitesses sont un point de départ, pas un plafond.** Chaque semaine, tes validations recalent les charges sur ta force réelle. À chaque fin de cycle, le moteur mesure ta vitesse et l\'apprend : si tu progresses 2 fois plus vite que prévu, la vitesse prévue passe à 1,5 fois au deuxième bilan (le premier sert à recaler ton e1RM de départ), puis s\'approche de 2 fois cycle après cycle (§5).');
w(`- **Ce qui dépend de toi : valider honnêtement, et dire de combien.** Dans les simulations, un athlète qui progresse de 16 % par an mais tape toujours « comme prévu » finit l'année avec un e1RM sous-estimé de ${pc(-simBy.B1.v05.endErr)} et passe ${num(simBy.B1.v05.tooEasy, 0)} semaines sur ${simBy.B1.weeks} à s'entraîner trop facilement (§7). Quand c'est trop simple, « plus facile » avec « de combien ? » recale tes charges en ${simBy.T2.v05.convergedMedian} semaines au lieu de ${simBy.T2.v04.convergedMedian} en v0.4 (§7).`);
w();
w('---');
w();

// 2. Où tu en es
w('## 2. Où tu en es');
w();
w('| Élément | Valeur |');
w('|---|---|');
w(`| e1RM | Squat ${E.squat} · Bench ${E.bench} · Deadlift ${E.deadlift} kg, comme dans ton [programme en cours](./programme-actuel.md) |`);
w(`| Total | ${TOTAL} kg à ${num(BW, 1)} kg de poids de corps (catégorie −83 kg) |`);
w(`| DOTS | ${num(dots(TOTAL, BW), 0)} points |`);
w(`| Ratios | Deadlift / squat = ${num(E.deadlift / E.squat, 2)}, sous la plage habituelle (1,05 à 1,25) : le moteur met le deadlift en lift prioritaire · Bench / squat = ${num(E.bench / E.squat, 2)}, dans la plage (0,60 à 0,75) |`);
w(`| Niveau pour le moteur | Intermédiaire |`);
w(`| Phase | Sèche, sans compétition : cycles de ${shape.deficit.weeks} semaines (ACC3, deload, INT3, deload). Tous les cycles, selon la phase : [cycles.md](./cycles.md) |`);
w();
w('---');
w();

// 3. Recherche
w('## 3. Ce que dit la recherche sur la vitesse de progression');
w();
w('| Étude | Population | Résultat | Ce qu\'on en retient |');
w('|---|---|---|---|');
w('| [Latella et al. 2020](https://pmc.ncbi.nlm.nih.gov/articles/PMC7448836/) | 1 897 powerlifteurs australiens, compétitions raw de 2003 à 2018 | Total : +0,15 ± 0,44 kg par jour chez les hommes, +0,12 ± 0,69 chez les femmes. Les hommes les plus forts progressent le plus lentement | La moyenne cache une énorme dispersion : certains progressent vite, d\'autres stagnent ou reculent |');
w('| [Latella, van den Hoek et al. 2022](https://ro.ecu.edu.au/ecuworks2022-2026/628) | 1 896 athlètes, 407 compétitions | Gains **maximaux** : squat 20 à 25 kg par an, deadlift 18 à 21 kg par an, bench 10 à 13 kg par an | Ce sont des maxima. Le bench progresse environ 2 fois moins vite en kg que le squat et le deadlift |');
w('| [van den Hoek et al. 2024](https://link.springer.com/article/10.1007/s40279-023-01962-6) | Modèles de croissance sur des données de compétition | +7,5 à 12,5 % la première année de compétition, jusqu\'à ≈ 20 % au bout de 10 ans | La progression ralentit beaucoup après les premières années |');
w('| [Murphy et Koehler 2022](https://www.pubmed.gov/34623696/) | Méta-analyse, entraînement en déficit vs à l\'équilibre | Déficit : gains de masse maigre réduits (ES = −0,57), gains de force pas significativement réduits (ES = −0,31, p = 0,28) | En sèche, la force peut encore monter un peu. Les études portent surtout sur des pratiquants peu entraînés : pour des powerlifteurs confirmés, la question reste ouverte |');
w('| [Izquierdo et al. 2007](https://pubmed.ncbi.nlm.nih.gov/17685721/) | Athlètes entraînés en force, après 16 semaines d\'entraînement | 4 semaines d\'affûtage : encore +2 % de force maximale | Un pic révèle quelques % de force en plus, sans en construire |');
w('| [Bosquet et al. 2007](https://pubmed.ncbi.nlm.nih.gov/17762369/), [Travis et al. 2020](https://www.mdpi.com/2075-4663/8/9/125), [Pritchard et al. 2016](https://pubmed.ncbi.nlm.nih.gov/26670988/) | Méta-analyse de l\'affûtage (surtout en endurance), revue sur l\'affûtage en powerlifting, entretiens avec des powerlifteurs élites | Meilleur effet (Bosquet) : 2 semaines, volume réduit de 41 à 60 %, intensité et fréquence maintenues. Les powerlifteurs réduisent eux aussi le volume en gardant l\'intensité | C\'est le principe de l\'affûtage du moteur (§13) |');
w();
w(`La vitesse par défaut du moteur pour un intermédiaire, ${pc(perYear.maintenance)} par an au maintien, est dans la fourchette d'une première année de compétition (7,5 à 12,5 %). Pour quelqu'un qui progresse depuis plusieurs années, elle est plutôt optimiste : la même étude trouve environ 20 % au bout de 10 ans. Ce n'est qu'un point de départ : le moteur mesure ta vraie vitesse et la corrige dès le premier cycle (§5.2).`);
w();
w('---');
w();

// 4. 10 kg par bloc
const fatigueMask = 0.004 * 4; // fin d'une accumulation de 5 semaines dans le modèle des simulations
const taper = 0.02;
const firstYearLo = 0.075, firstYearHi = 0.125;
const cycleFrac = shape.maintenance.weeks / 52;
w('## 4. D\'où viennent les « 10 kg par bloc » ?');
w();
w('| Explication | Ordre de grandeur | Pour toi | Progression réelle ? |');
w('|---|---|---|---|');
w(`| **Le total**, pas un lift | ${spc(perCycle.maintenance)} par cycle au maintien | ${TOTAL} × ${num(100 * perCycle.maintenance, 1)} % ≈ **${sg(TOTAL * perCycle.maintenance, 0)} kg de total** par cycle de ${shape.maintenance.weeks} semaines | Oui : c'est ce que vise le moteur |`);
w(`| **Le pic** : un test fatigué en début de bloc, puis un test affûté | Fatigue de fin de bloc (≈ ${pc(fatigueMask)} dans nos simulations) + affûtage (+2 %, Izquierdo 2007) | ≈ ${spc(fatigueMask + taper)}, soit ${sg(E.squat * (fatigueMask + taper), 0)} kg au squat | Non : c'est de la force révélée, pas construite |`);
w(`| **Débutant ou reprise** après une pause | +7,5 à 12,5 % la première année | ${range(E.squat * firstYearLo * cycleFrac, E.squat * firstYearHi * cycleFrac, (x) => sg(x, 0))} kg au squat par cycle de ${shape.maintenance.weeks} semaines | Oui, mais ça ralentit vite |`);
w('| **Prise de poids** (surplus, changement de catégorie) | Plus de muscle et de masse | Possible, mais tu sors de la −83 | Oui, au prix de la catégorie |');
w('| **Critères plus souples** : profondeur, pause, verrouillage | Quelques % | Un squat un peu haut « gagne » facilement 5 à 10 kg | Non |');
w(`| **Un jour exceptionnel** | La forme varie de ±1,5 % d'un jour à l'autre (écart type, dans nos simulations) | Un très bon jour (2 écarts types) : ${sg(E.squat * 0.03, 0)} kg au squat | Non |`);
w('| **Biais de sélection** | On voit les meilleurs blocs, rarement les autres | — | Non |');
w('| **Dopage** | En 10 semaines, le groupe testostérone + entraînement gagne nettement plus de force que le groupe placebo + entraînement ([Bhasin 1996](https://pubmed.ncbi.nlm.nih.gov/8637535/)) | — | Oui, mais hors règles en compétition testée |');
w();
w(`**Pour un seul lift**, 10 kg par bloc de ${shape.maintenance.weeks} semaines sur un squat à ${E.squat} kg représentent ${pc(10 / E.squat)} par bloc, soit environ ${pc(Math.pow(1 + 10 / E.squat, 52 / shape.maintenance.weeks) - 1, 0)} par an. C'est 3 fois la première année de compétition d'après van den Hoek et al. 2024. Ce n'est pas une cible réaliste pour un intermédiaire.`);
w();
w('---');
w();

// 5. Moteur
w('## 5. Comment le moteur te fait progresser');
w();
w('### 5.1 Il prévoit ta progression');
w();
w('À chaque semaine de charge (accumulation, transmutation, intensification), l\'e1RM prévu de chaque lift monte de **g**, et toutes les charges suivent. C\'est la seule vitesse du moteur : elle sert pour la prédiction de la semaine, la progression attendue d\'un cycle, les bilans et les projections (§11.3).');
w();
w('| g par semaine de charge | Sèche | Maintien | Surplus |');
w('|---|---|---|---|');
['intermediate', 'advanced', 'elite'].forEach((lv) => {
  w(`| ${LV[lv]} | ${PHASES.map((ph) => pc(P.DRIFT[lv][ph], 2)).join(' | ')} |`);
});
w();
w('Ce que cela donne pour un intermédiaire, en cycles off-season validés « comme prévu » :');
w();
w('| Phase | Cycle | Semaines de charge | Par cycle | Par an | Pour toi, par cycle |');
w('|---|---|---|---|---|---|');
PHASES.forEach((ph) => {
  const g = perCycle[ph];
  w(`| ${PH[ph]} | ${shape[ph].weeks} semaines | ${shape[ph].loading} | ${spc(g)} | ${spc(perYear[ph])} | S ${sg(E.squat * g, 1)} · B ${sg(E.bench * g, 1)} · D ${sg(E.deadlift * g, 1)} kg |`);
});
w();
w('En **déficit agressif** (§8.2), g = 0 : le moteur ne prévoit aucune progression et protège ta récupération.');
w();
w('### 5.2 Il apprend ta vitesse réelle');
w();
w('À chaque fin de cycle, le **bilan** compare ton e1RM à deux singles de contrôle successifs (dernière semaine d\'intensification). Les deux mesures sont prises au même moment du cycle, donc avec la même fatigue : la comparaison est juste. À l\'intérieur d\'un bloc, la fatigue accumulée masque la progression, c\'est pourquoi le moteur ne juge pas bloc par bloc.');
w();
w(`- **Facteur personnel m**, par lift, entre ${num(P.LEARN.min, 0)} et ${num(P.LEARN.max, 0)}. La vitesse mesurée le corrige à ${pc(P.LEARN.weight, 0)} à chaque cycle. Il faut au moins ${P.LEARN.minLoadingWeeks} semaines de charge et au moins ${P.LEARN.minSignals} « plus facile » ou « plus dur » sur le lift pendant le cycle : sans ton ressenti, seuls les échecs feraient bouger l'e1RM, et le moteur ne pourrait que ralentir.`);
w(`- **Effet sur ta vitesse au maintien** : m = 0,5 → ${pc(P.expectedPerYear(LEVEL, 'maintenance', { multiplier: 0.5 }))} par an · m = 1 → ${pc(perYear.maintenance)} · m = 1,5 → ${pc(P.expectedPerYear(LEVEL, 'maintenance', { multiplier: 1.5 }))} · m = 2 → ${pc(P.expectedPerYear(LEVEL, 'maintenance', { multiplier: 2 }))}.`);
w(`- **Le premier bilan n'apprend rien** (v0.5). Le premier cycle sert à recaler ton e1RM de départ : s'il était sous-estimé de 8 %, l'e1RM monte vite et la v0.4 en concluait une vitesse 2 fois plus rapide (m = 2) ; s'il était surestimé, une vitesse nulle (m = 0). Dans les simulations, la v0.5 garde m = 1 au premier bilan et apprend à partir du deuxième.`);
w(`- **« De combien ? »** (v0.5) : après « plus facile » ou « plus dur », tu peux préciser l'écart (1, 2, 3 reps ou plus en réserve de plus ; 1 de moins ou « à la limite »). Sans réponse, l'écart compte pour 1. Un écart de 2 ou plus confirme aussi un écart de plus de 8 % : l'e1RM le prend en compte à α = ${num(P.ALPHA.outlierConfirmed, 1)} au lieu de ${num(P.ALPHA.outlier, 2)}.`);
w(`- **Tendance** : deux validations de suite dans le même sens sur un lift (« plus facile » puis « plus facile », ou « plus dur » puis « raté ») indiquent un écart systématique, pas du bruit. Le lissage passe de α = ${num(P.ALPHA.standard, 1)} à α = ${num(P.ALPHA.trend, 1)} : l'e1RM rattrape ta vraie force en 2 ou 3 séances au lieu de 5 ou 6.`);
w(`- **Rappel** : après ${P.NUDGE_STREAK} top sets de suite « comme prévu » sur un lift, l'app rappelle à quoi servent les boutons. Aucun bouton n'est choisi par défaut sur un top set : il faut un geste.`);
w();
w('### 5.3 Il ajuste le volume au bilan de cycle');
w();
w(`Seuil : progression attendue du cycle − max(${pc(P.REVIEW.minTolerance)} ; la moitié de l'attendu). Fatigue haute : signaux de fatigue sur au moins un tiers des semaines de charge du cycle.`);
w();
w('| Progression du cycle | Fatigue | Décision |');
w('|---|---|---|');
w('| Au-dessus du seuil | Basse, en surplus | **+1 série** sur les créneaux Volume et Modéré du lift |');
w('| Au-dessus du seuil | Autres cas | On garde |');
w('| Sous le seuil | Haute | **−1 série**, et le bonus de RPE est retiré |');
w('| Sous le seuil | Basse, en sèche | **RPE +0,5** au plafond du bloc (au maximum 9) |');
w('| Sous le seuil | Basse, au maintien ou en surplus | **+1 série** |');
w();
w('Les séries ajoutées ou retirées restent entre −1 et +1 par rapport au template, toujours dans la limite de 4 séries top set compris. Le deadlift n\'a pas de créneau Volume ou Modéré : son ajustement passe par ses créneaux Technique (deadlift pausé, en déficit). Le Lourd n\'est jamais modifié.');
w();
w('---');
w();

// 6. Projections
w('## 6. Projections pour toi (S 170 / B 115 / D 175)');
w();
w('e1RM attendu en kg, avec entre parenthèses la fourchette d\'un athlète qui progresse 2 fois moins vite ou 1,5 fois plus vite que la vitesse par défaut. Ce sont des repères, pas des promesses : le moteur suit ta progression réelle, quelle qu\'elle soit.');
w();
w('| Phase | Horizon | Squat | Bench | Deadlift | Total |');
w('|---|---|---|---|---|---|');
PHASES.forEach((ph) => {
  [[12, '12 semaines'], [26, '6 mois'], [52, '1 an']].forEach(([weeks, label], i) => {
    const pr = chain([[ph, weeks]]);
    const note = ph === 'deficit' && weeks === 52 ? ' (théorique)' : '';
    w(`| ${i === 0 ? PH[ph] : ''} | ${label}${note} | ${P.LIFTS.map((l) => cellProj(pr, l)).join(' | ')} | ${cellTotal(pr)} |`);
  });
});
const cut16 = chain([['deficit', 16]]);
const cutThenMaint = chain([['deficit', 16], ['maintenance', 36]]);
const maint52 = chain([['maintenance', 52]]);
w(`| **Ton cas probable** | 16 semaines de sèche | ${P.LIFTS.map((l) => cellProj(cut16, l)).join(' | ')} | ${cellTotal(cut16)} |`);
w(`|  | puis maintien jusqu'à 1 an | ${P.LIFTS.map((l) => cellProj(cutThenMaint, l)).join(' | ')} | ${cellTotal(cutThenMaint)} |`);
w();
w(`**Le coût de la sèche** : sur 8 semaines, le moteur attend ${spc(per8('deficit'))} en sèche contre ${spc(per8('maintenance'))} au maintien. Sur un an, 16 semaines de sèche puis le maintien donnent un total attendu de ${kg(sum(cutThenMaint.mid))} kg, contre ${kg(sum(maint52.mid))} kg avec une année entière au maintien.`);
w();
w('---');
w();

// 7. Simulations
// « 15 (deficit) », « 23 (deficit) » → « 15, 23 et 31 semaines en sèche »
function weeksList(items) {
  const by = {};
  items.forEach((x) => { const m = /^(\d+) \((\w+)\)$/.exec(x); if (m) (by[m[2]] = by[m[2]] || []).push(m[1]); });
  const PHS = { deficit: 'en sèche', maintenance: 'au maintien', surplus: 'en surplus' };
  return Object.keys(by).map((ph) => { const v = by[ph]; return `${v.length > 1 ? v.slice(0, -1).join(', ') + ' et ' + v[v.length - 1] : v[0]} semaines ${PHS[ph]}`; }).join(' ; ') || 'aucune durée';
}
const SC = {}; SIM.SCENARIOS.forEach((sc) => { SC[sc.id] = sc; });
w('## 7. Le moteur suit-il ta vraie progression ? Simulations');
w();
w(`Pour vérifier le moteur, on le fait tourner face à des **athlètes virtuels** dont on connaît la vraie force. Chaque scénario est simulé ${N_SIM} fois (une année chacun), avec la v0.5 et avec la v0.4 du moteur sur **les mêmes athlètes** (mêmes tirages au sort), puis on fait la moyenne.`);
w();
w(`- **Le plan** : cycles off-season au maintien (5 cycles de 11 semaines), ou **ton cas** (2 cycles de sèche puis 3 cycles au maintien, 49 semaines). Template 5 jours, intermédiaire, départ à S ${E.squat} / B ${E.bench} / D ${E.deadlift}.`);
w('- **La force réelle** progresse à vitesse constante, de 0 à +16 % par an selon le scénario (ton cas : +3 %/an en sèche, +8 %/an au maintien).');
w('- **La fatigue** masque 0,4 % de force par semaine de charge consécutive. Le deload l\'efface.');
w('- **La forme du jour** varie de ±1,5 % (écart type). L\'athlète perçoit le RPE de son top set à ±0,5 près.');
w('- **Un athlète honnête** tape « plus facile » ou « plus dur » dès que son ressenti s\'écarte d\'au moins 0,75 du RPE prévu, et « raté » s\'il n\'a pas fait ses reps. En v0.5, il répond à « de combien ? » avec l\'écart le plus proche de son ressenti. **Un athlète pressé** tape toujours « comme prévu », sauf en cas d\'échec.');
w(`- **« Trop simple »** (T1 à T3) : ta vraie force est 8 ou 12 % au-dessus de l'e1RM de départ. **Variantes** (V1) : tes vrais ratios diffèrent de ceux du moteur (${Object.keys(SIM.OFF_RATIOS).map((id) => `${P.EXERCISES[id].name.toLowerCase()} ${num(SIM.OFF_RATIOS[id], 2)} au lieu de ${num(P.EXERCISES[id].ratio, 2)}`).join(', ')}).`);
w();
w('**Lecture des colonnes** :');
w();
w('- **Écart de suivi** : écart moyen entre l\'e1RM du moteur et ta force du moment, fatigue comprise.');
w('- **Effort** : RPE réellement atteint moins RPE prévu, en moyenne. Négatif : plus facile que prévu.');
w(`- **Semaines trop faciles** : semaines de charge où le RPE réel moyen des top sets est au moins 1 sous le prévu (stimulus perdu).`);
w('- **Variantes** : écart moyen entre l\'e1RM d\'une variante vu par le moteur et ta vraie force sur cette variante, mesuré sur les variantes en top set (squat high-bar, bench 2ct du mardi). Les variantes en séries droites (squat pausé, deadlift pausé, bench 2ct du jeudi) ne demandent pas de ressenti : le moteur ne peut pas apprendre leur ratio (spécification §11.4).');
w('- **Recalage** : médiane de la première semaine où l\'e1RM du moteur est à ±2 % de ta force sur les 3 lifts.');
w('- **Facteur appris** : moyenne des 3 lifts, au premier bilan puis en fin d\'année. 1 correspond à la vitesse par défaut.');
w();
w('### 7.1 Moteur v0.5, tous les scénarios');
w();
w('| Scénario | Vraie progression | Vue par le moteur | Écart de suivi | Effort (RPE) | Semaines trop faciles | Variantes | Séries ratées | Recalage | Facteur appris (1er bilan → fin) |');
w('|---|---|---|---|---|---|---|---|---|---|');
sims.forEach((s) => {
  const v = s.v05;
  w(`| ${s.id} · ${s.label} | ${spc(v.gainTrue)} | ${spc(v.gainEngine)} | ${pc(v.absTrackErr)} | ${sg(v.effortGap, 2)} | ${num(v.tooEasy, 1)} sur ${s.weeks} | ${pc(v.varErr)} | ${pc(v.failed)} | S${v.convergedMedian} | ${num(v.mFirst, 2)} → ${num(v.m, 2)} |`);
});
w();
w('### 7.2 Ce que la v0.5 change par rapport à la v0.4');
w();
w('| Scénario | Recalage | Effort des 6 premières semaines de charge | Semaines trop faciles | Variantes | Séries ratées | Facteur appris au 1er bilan |');
w('|---|---|---|---|---|---|---|');
const arrow = (a, b, f) => `${f(a)} → **${f(b)}**`;
['A1', 'T1', 'T2', 'T3', 'D1', 'D2', 'V1', 'E1', 'E2'].forEach((id) => {
  const s = simBy[id], a = s.v04, b = s.v05;
  const rec = s.v05.reconvergedMedian != null ? `${a.reconvergedMedian} → **${b.reconvergedMedian}** sem. après le changement` : `S${a.convergedMedian} → **S${b.convergedMedian}**`;
  w(`| ${id} · ${s.label} | ${rec} | ${arrow(a.earlyGap, b.earlyGap, (x) => sg(x, 2))} | ${arrow(a.tooEasy, b.tooEasy, (x) => num(x, 1))} | ${arrow(a.varErr, b.varErr, (x) => pc(x))} | ${arrow(a.failed, b.failed, (x) => pc(x))} | ${arrow(a.mFirst, b.mFirst, (x) => num(x, 2))} |`);
});
w();
w('**Ce qu\'on en retient**');
w();
const A = ['A1', 'A2', 'A3', 'A4'].map((id) => simBy[id].v05);
w(`- **Avec une validation honnête, le moteur suit n'importe quelle vitesse.** De 0 à +16 % par an, son e1RM reste en moyenne à ${range(Math.min(...A.map((v) => v.absTrackErr)), Math.max(...A.map((v) => v.absTrackErr)), (x) => pc(x))} de ta force du moment, et l'effort moyen reste entre ${sg(Math.min(...A.map((v) => v.effortGap)), 2)} et ${sg(Math.max(...A.map((v) => v.effortGap)), 2)} RPE du prévu. Le facteur appris va de ${num(simBy.A4.v05.m, 2)} (stagnation) à ${num(simBy.A2.v05.m, 2)} (+16 % par an).`);
w(`- **Quand c'est trop simple, la v0.5 recale plus vite.** Avec une force réelle 12 % au-dessus de l'e1RM de départ (T2), le moteur est recalé en S${simBy.T2.v05.convergedMedian} au lieu de S${simBy.T2.v04.convergedMedian}, l'effort des 6 premières semaines passe de ${sg(simBy.T2.v04.earlyGap, 2)} à ${sg(simBy.T2.v05.earlyGap, 2)} RPE, et les semaines trop faciles de ${num(simBy.T2.v04.tooEasy, 1)} à ${num(simBy.T2.v05.tooEasy, 1)}. C'est l'effet du « de combien ? ».`);
w(`- **Un départ faux ne fausse plus la vitesse apprise.** La v0.4 apprenait au premier bilan la vitesse du recalage : m = ${num(simBy.T1.v04.mFirst, 2)} avec un départ sous-estimé (T1), m = ${num(simBy.D1.v04.mFirst, 2)} avec un départ surestimé (D1), donc une progression prévue nulle pendant tout le cycle suivant. La v0.5 garde m = 1 au premier bilan.`);
w(`- **Des ratios de variantes faux ne contaminent plus le lift** (V1) : l'erreur sur les variantes passe de ${pc(simBy.V1.v04.varErr)} à ${pc(simBy.V1.v05.varErr)} et les séries ratées de ${pc(simBy.V1.v04.failed)} à ${pc(simBy.V1.v05.failed)}.`);
w(`- **Le prix à payer est faible** : au rythme par défaut (A1), écart de suivi ${pc(simBy.A1.v04.absTrackErr)} en v0.4 et ${pc(simBy.A1.v05.absTrackErr)} en v0.5, séries ratées ${pc(simBy.A1.v04.failed)} et ${pc(simBy.A1.v05.failed)}. Un « de combien ? » donné au hasard (bruit de perception) fait un peu plus bouger l'e1RM.`);
w(`- **Valider « comme prévu » par réflexe reste le vrai problème** (B1) : le moteur ne voit que ${spc(simBy.B1.v05.gainEngine)} sur les ${spc(simBy.B1.v05.gainTrue)} réels, et ${num(simBy.B1.v05.tooEasy, 0)} semaines de charge sur ${simBy.B1.weeks} sont trop faciles. Aucune version du moteur ne peut corriger ce qu'elle ne voit pas. Si tu stagnes (B3), c'est l'inverse : ${sg(simBy.B3.v05.effortGap, 2)} RPE au-dessus du prévu et ${pc(simBy.B3.v05.failed)} de séries ratées.`);
w(`- **Un saut de forme** (+5 % d'un coup, E1) est rattrapé en ${simBy.E1.v05.reconvergedMedian} semaines, **une baisse** (−5 %, E2) en ${simBy.E2.v05.reconvergedMedian} semaines.`);
w('- **Limite de ces simulations** : la force de l\'athlète virtuel progresse à vitesse fixe, quoi que fasse le moteur. Elles mesurent si le moteur **suit** ta force et dose bien l\'effort, pas si un meilleur dosage te rend plus fort. Ce lien existe (un top set trop facile stimule moins), mais il n\'est pas modélisé.');
w();
w('---');
w();

// 8. Audit
w('## 8. Audit de cohérence du moteur');
w();
w(`L'audit génère **${audit.plans.toLocaleString('fr-FR').replace(/ | /g, ' ')} plans** et vérifie chacune de leurs séances : 2 objectifs (off-season, compétition à 16 semaines) × 3 phases × 3 niveaux × 3 templates (3, 4 et 5 jours) × 4 options de calibration × 4 choix de lift prioritaire × 3 réglages de volume adaptatif (−1, 0, +1) × déficit agressif et bonus de RPE (en sèche) × 4 profils (de S 110 / B 60 / D 130 à S 330 / B 230 / D 360) × 2 incréments (1 et 2,5 kg).`);
w();
w('| Règle dure (§2) | Contenu | Résultat |');
w('|---|---|---|');
const INV = {
  'INV-01': 'Principal : 2 à 4 séries top set compris, y compris après chaque bouton de validation',
  'INV-02': 'Renforcement : 3 séries au plus',
  'INV-03': 'Échauffements générés : sous la 1re série de travail, croissants, à l\'incrément du lift',
  'INV-04': 'Rien de prescrit au-delà de RPE 9',
  'INV-05': 'Back-off sous le top set, quel que soit le bouton tapé',
  'INV-06': 'Charges multiples de l\'incrément de leur lift',
  'INV-07': 'Jamais deux Lourds du même lift, ni squat et deadlift Lourds, le même jour',
  'INV-08': 'Deload au plus tard après 4 (sèche), 5 (maintien) ou 6 (surplus) semaines de charge',
  'INV-09': 'RPE d\'un créneau : +0,5 au plus d\'une semaine à l\'autre',
  'INV-10': 'Ouvertures, rien au-dessus de l\'ouverture après J-14 (J-17 au deadlift), 85 % au plus à partir de J-6, dernière séance à J-2 ou J-3',
  'INV-11': 'Pas de renforcement des jambes dans les 10 derniers jours, aucun dans les 6 derniers',
  'INV-12': 'Semaine de compétition : 50 % au plus du volume de la Réalisation',
  '48H': '48 h au moins entre deux séances lourdes d\'un même lift',
};
Object.keys(INV).forEach((id) => {
  const e = audit.errors[id];
  w(`| ${id} | ${INV[id]} | ${e ? `**ÉCHEC** × ${e.count}` : 'OK'} |`);
});
w();
w('| Contrôle | Ce qui est vérifié | Cas | Résultat |');
w('|---|---|---|---|');
audit.checks.forEach((c) => {
  w(`| ${c.id} | ${c.label} | ${c.n.toLocaleString('fr-FR').replace(/ | /g, ' ')} | ${c.failures ? `**ÉCHEC** × ${c.failures}` : 'OK'} |`);
});
w();
const dw = Object.keys(audit.defaultWarnings), aw = Object.keys(audit.warnings);
w(`**Règles souples** : ${dw.length ? dw.map((id) => `${id} × ${audit.defaultWarnings[id].count}`).join(', ') : 'aucun avertissement'} sur les plans sans modulateur, ${aw.length ? aw.map((id) => `${id} × ${audit.warnings[id].count}`).join(', ') : 'aucun'} sur toutes les combinaisons. Les plages de séries hebdomadaires (§8.1) ne sont vérifiées que sur le volume de base : le volume adaptatif et le déficit agressif les déplacent volontairement.`);
w();
w('### Ce que l\'audit et les simulations ont trouvé dans la v0.4, et qui est corrigé en v0.5');
w();
w('| Problème | Correction en v0.5 |');
w('|---|---|');
w(`| Lift prioritaire : +1 série sur le Lourd seulement. Déjà à 4 séries au maintien et en surplus, il restait sans effet sur les principaux dans ${audit.priorityV04Void.void} cas sur ${audit.priorityV04Void.n} | La série va sur le premier créneau du lift qui n'est pas à 4 (Lourd, Volume, Modéré, Technique). Elle s'ajoute après les autres modulateurs : un volume adaptatif à −1 ne l'annule pas |`);
w(`| Variantes : ratio fixe. Un ratio faux tirait l'e1RM du lift à chaque séance (erreur ${pc(simBy.V1.v04.varErr)} sur les variantes, ${pc(simBy.V1.v04.failed)} de séries ratées) | 50 % de l'écart va au lift, un quart corrige le ratio si le mouvement de compétition a une donnée de moins de 14 jours (${pc(simBy.V1.v05.varErr)}, ${pc(simBy.V1.v05.failed)}). Tout mettre sur le ratio a été écarté : le lift perdait 2 top sets sur 3 et était moins bien suivi |`);
w(`| Premier bilan : la vitesse apprise venait du recalage de l'e1RM de départ (m = ${num(simBy.T1.v04.mFirst, 0)} ou m = ${num(simBy.D1.v04.mFirst, 0)} selon le sens de l'erreur), et même bien estimé (m = ${num(simBy.A1.v04.mFirst, 2)}) : il comparait un e1RM de départ reposé à un single pris avec la fatigue du cycle | Le premier bilan n'apprend rien et ne retire une série que si la fatigue est haute |`);
w(`| « Plus facile » valait toujours 1 RPE, même quand c'était beaucoup trop facile | « De combien ? » : 1, 2, 3 ou plus ; 1 ou « à la limite ». Recalage S${simBy.T2.v04.convergedMedian} → S${simBy.T2.v05.convergedMedian} avec un départ sous-estimé de 12 % |`);
w('| « Comme prévu » avec une charge changée (série témoin, +2,5 kg) : ignoré | Compté comme une observation à la charge réellement faite |');
w(`| Planificateur : la table de la spécification violait INV-08 en prépa courte (9 semaines en sèche, 10 au maintien), et la répartition de la v0.4 échouait pour ${weeksList(audit.plannerV04Fail)} (jusqu'à 10 semaines de calibration ajoutées) | Répartition bornée, exception d'une semaine pour la dernière suite de charge des prépas de 10 semaines ou moins, 1 semaine de calibration au plus. Vérifié de 2 à 60 semaines |`);
w('| Ligne W = 24 de la table : calculée avec les cycles d\'un avancé | Cycles off-season du niveau de l\'athlète |');
w(`| Signaux de fatigue de la semaine (F1 à F6) et deload repoussé : spécifiés, pas implémentés | Implémentés et audités : deload repoussé possible à ${audit.pushStats.pushable} fins de bloc sur ${audit.pushStats.n}, les autres refusées par INV-08 |`);
w();
w('Le détail, avec ce qui reste à faire, est dans l\'[audit v0.5](./audit-v05.md).');
w();
w('---');
w();

// 9. Conseil
w('## 9. Mon avis de coach pour toi');
w();
w('1. **Ne cherche pas à aller plus vite pendant la sèche.** Plus de séries ou plus de RPE en déficit, c\'est surtout plus de fatigue. Le moteur garde le volume qui entretient ta force et prévoit une petite progression.');
w(`2. **Tu es déjà sous la limite de la −83.** Continuer la sèche sert à perdre du gras, pas à faire la catégorie. Décide au bilan de S8 (fin janvier) : finis la sèche au plus tard au bilan de S16, puis passe au maintien vers 82–83 kg. Ta vitesse attendue passe alors de ${pc(perYear.deficit, 0)} à ${pc(perYear.maintenance)} par an, et le moteur passe à des cycles de ${shape.maintenance.weeks} semaines, avec plus de volume et des RPE jusqu'à 9.`);
w(`3. **Valide honnêtement chaque top set, et dis de combien quand c'est nettement plus facile.** C'est ce qui permet au moteur de suivre et d'apprendre ta progression. Depuis la v0.7, une coche suffit quand la série était au RPE prévu ; elle n'est juste que dans ce cas. Avec « de combien ? », un e1RM de départ trop bas de 12 % est rattrapé en ${simBy.T2.v05.convergedMedian} semaines au lieu de ${simBy.T2.v04.convergedMedian}.`);
w(`4. **Le deadlift est ton lift prioritaire** : deadlift / squat = ${num(E.deadlift / E.squat, 2)}, sous la plage habituelle (1,05 à 1,25), donc le moteur le propose de lui-même ([spécification §6.4](./specification.md#64-lift-prioritaire)). En sèche, il a 4 séries le mercredi ; au maintien et en surplus, où le Lourd est déjà à 4, la série en plus va sur le deadlift pausé du samedi. Le leg curl passe à 3 séries. Coût en fatigue faible.`);
w('5. **Pour voir ta vraie progression**, fais une compétition ou un test de max après un mini-pic, de préférence hors sèche. Le moteur suit ta force du moment, fatigue comprise ; affûtée, elle est un peu plus haute.');
w('6. **Quand c\'est trop simple**, les leviers sont dans l\'ordre : « plus facile » avec « de combien ? », la tendance (2 validations de suite dans le même sens), la vitesse apprise au bilan, le volume ou le RPE ajoutés au bilan, et le deload repoussé quand tout va bien. Le détail et les limites sont dans l\'[audit v0.5](./audit-v05.md).');
w();
w('---');
w();
w('## Sources');
w();
w('- Latella C, Teo W-P, Spathis J, van den Hoek D (2020). *Long-Term Strength Adaptation: A 15-Year Analysis of Powerlifting Athletes*. J Strength Cond Res 34(9):2412-2418. [PMC7448836](https://pmc.ncbi.nlm.nih.gov/articles/PMC7448836/)');
w('- Latella C, van den Hoek D et al. (2022). *Long-term adaptations in the squat, bench press, and deadlift: Assessing strength gain in powerlifting athletes*. [ECU Research Online](https://ro.ecu.edu.au/ecuworks2022-2026/628)');
w('- van den Hoek D et al. (2024). Sports Medicine 54. [doi:10.1007/s40279-023-01962-6](https://link.springer.com/article/10.1007/s40279-023-01962-6)');
w('- Murphy C, Koehler K (2022). *Energy deficiency impairs resistance training gains in lean mass but not strength: A meta-analysis and meta-regression*. Scand J Med Sci Sports. [PubMed 34623696](https://www.pubmed.gov/34623696/)');
w('- Izquierdo M et al. (2007). *Detraining and tapering effects on hormonal responses and strength performance*. J Strength Cond Res 21(3):768-775. [PubMed 17685721](https://pubmed.ncbi.nlm.nih.gov/17685721/)');
w('- Bosquet L et al. (2007). *Effects of tapering on performance: a meta-analysis*. Med Sci Sports Exerc. [PubMed 17762369](https://pubmed.ncbi.nlm.nih.gov/17762369/)');
w('- Travis SK et al. (2020). *Tapering and Peaking Maximal Strength for Powerlifting Performance: A Review*. Sports 8(9):125. [MDPI](https://www.mdpi.com/2075-4663/8/9/125)');
w('- Pritchard H et al. (2016). *Tapering Practices of New Zealand\'s Elite Raw Powerlifters*. J Strength Cond Res 30(7):1796-1804. [PubMed 26670988](https://pubmed.ncbi.nlm.nih.gov/26670988/)');
w('- Bhasin S et al. (1996). *The effects of supraphysiologic doses of testosterone on muscle size and strength in normal men*. N Engl J Med 335:1-7. [PubMed 8637535](https://pubmed.ncbi.nlm.nih.gov/8637535/)');
w();

fs.writeFileSync(OUT, L.join('\n'));
console.log(`${OUT} : ${L.length} lignes (${((Date.now() - t0) / 1000).toFixed(1)} s)`);
if (audit.hardErrors) { console.log('Attention : l\'audit signale des règles dures violées'); process.exit(1); }
