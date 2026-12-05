// Vérifie le moteur de référence contre les cas de test de la spécification (§16)
// et contre les charges déjà publiées. Usage : node test.js
const fs = require('fs');
const path = require('path');
const P = require('./engine.js');
let fails = 0, checks = 0;
function eq(label, got, exp) {
  checks++;
  const ok = typeof exp === 'number' ? Math.abs(got - exp) < 1e-6 : JSON.stringify(got) === JSON.stringify(exp);
  if (!ok) { fails++; console.log('ÉCHEC', label, '→ obtenu', JSON.stringify(got), 'attendu', JSON.stringify(exp)); }
}
const opt = { inc: 2.5, buffer: 0.02, delta: 1 };
const E175 = { squat: 170, bench: 115, deadlift: 175 };

// ---- Cas de test de la spécification
eq('T01 %(5;8)', P.pct(5, 8), 0.811); eq('T01 %(1;8)', P.pct(1, 8), 0.922); eq('T01 %(3;9)', P.pct(3, 9), 0.892);
eq('T01 %(7;6,5)', P.pct(7, 6.5), 0.723); eq('T01 %(6;7,5)', P.pct(6, 7.5), 0.774);
eq('T02', P.roundLoad(170 * P.pct(5, 7.5)), 135);
eq('T03', +(140 / P.pct(3, 8)).toFixed(1), 162.2);
const t04 = P.roundLoad(135 / P.pct(5, 7.5) * P.pct(5, 6.5) * 0.98); eq('T04', t04, 127.5);
eq('T05 Lourd', [1, 2, 3].map(k => P.rpeFor('heavy', 'ACC', k, 3, 'deficit')), [7.5, 8, 8.5]);
eq('T05 Volume', [1, 2, 3].map(k => P.rpeFor('volume', 'ACC', k, 3, 'deficit')), [7, 7.5, 8]);
eq('T08', P.roundLoad(0.9 * 140), 125);
const att = P.attempts({ squat: 170, bench: 115, deadlift: 175 }, 'maintenance', opt);
eq('T11', [att.squat.opener, att.squat.second, att.squat.third], [155, 165, 172.5]);
const t17 = P.loadingSlot('squat', 'heavy', { block: 'INT', k: 3, L: 3, control: true }, 'deficit', E175, opt);
eq('T17', [t17[0].load, t17[1].load, t17[1].n, t17[1].reps, t17[1].rpe], [157.5, 142.5, 2, 3, 7.5]);
const t18 = P.loadingSlot('dl_deficit', 'technique', { block: 'ACC', k: 1, L: 3 }, 'deficit', E175, opt);
eq('T18', [t18[0].n, t18[0].reps, t18[0].rpe, t18[0].load], [2, 4, 6, 127.5]);

// ---- Exemple de compétition publié (D 175, déficit puis maintien), template 5 jours
const planD = [1, 2, 3].map(k => ({ block: 'ACC', k, L: 3 }));
function loads(lines) { return lines.map(l => l.load); }
const expS = {
  1: [[115, 107.5], [85, 80], [82.5, 77.5], [140, 132.5], [115], [85], [135, 127.5], [92.5, 87.5], [115]],
  2: [[117.5, 110], [87.5, 82.5], [85, 80], [142.5, 135], [117.5], [87.5], [137.5, 130], [92.5, 87.5], [115]],
  3: [[120, 115], [87.5, 82.5], [85, 80], [145, 137.5], [117.5], [87.5], [140, 132.5], [95, 90], [115]],
};
[1, 2, 3].forEach(k => {
  const ses = P.weekSessions({ plan: planD, w: k - 1, tpl: 5, phase: 'deficit', E: E175, opt });
  const got = ses.flatMap(s => s.items.map(it => loads(it.lines)));
  eq('Exemple S' + k, got, expS[k]);
});
const dl = P.weekSessions({ plan: [{ block: 'DELOAD', k: 1, L: 1, prevBlock: 'ACC', prevL: 3 }], w: 0, tpl: 5, phase: 'deficit', E: E175, opt });
eq('Exemple S4 deload', dl.flatMap(s => s.items.map(it => [it.lines[0].n, it.lines[0].reps, it.lines[0].load])),
  [[2, 5, 107.5], [2, 5, 77.5], [2, 4, 77.5], [2, 3, 130], [2, 2, 105], [2, 2, 77.5], [2, 3, 125], [2, 3, 85], [2, 2, 102.5]]);

const peakPlan = ['R1', 'R2', 'R3', 'TAPER', 'COMP'].map((p, i) => ({ block: p === 'TAPER' ? 'TAPER' : p === 'COMP' ? 'COMP' : 'REAL', k: i + 1, L: 3, peak: p }));
function peakLoads(w) {
  return P.weekSessions({ plan: peakPlan, w, tpl: 5, phase: 'maintenance', E: E175, opt })
    .filter(s => !s.special).map(s => [s.day, 'J-' + s.j, s.items.map(it => it.lines.map(l => l.kind === 'mock' ? [l.load, l.second] : l.load))]);
}
eq('Exemple S12 (R1)', peakLoads(0), [['Lun', 'J-33', [[142.5, 135], [97.5, 92.5]]], ['Mar', 'J-32', [[92.5, 87.5]]], ['Mer', 'J-31', [[162.5, 145], [125]]], ['Jeu', 'J-30', [[97.5]]], ['Sam', 'J-28', [[157.5, 140], [105, 92.5], [122.5]]]]);
eq('Exemple S13 (R2)', peakLoads(1), [['Lun', 'J-26', [[142.5, 135], [97.5, 92.5]]], ['Mar', 'J-25', [[92.5, 87.5]]], ['Mer', 'J-24', [[150], [125]]], ['Jeu', 'J-23', [[97.5]]], ['Sam', 'J-21', [[[155, 162.5]], [[105, 110]], [[160, 167.5]]]]]);
eq('Exemple S14 (R3)', peakLoads(2), [['Lun', 'J-19', [[140], [97.5, 92.5]]], ['Mar', 'J-18', [[92.5, 87.5]]], ['Mer', 'J-17', [[147.5], [125]]], ['Jeu', 'J-16', [[97.5]]], ['Sam', 'J-14', [[160, 140], [107.5, 95]]]]);
eq('Exemple S15 (affûtage)', peakLoads(3), [['Lun', 'J-12', [[145], [100]]], ['Mar', 'J-11', [[92.5]]], ['Mer', 'J-10', [[160, 145]]], ['Jeu', 'J-9', [[97.5]]], ['Sam', 'J-7', [[155, 140], [105, 95]]]]);
// Semaine de compétition : charges plafonnées à 85 % de l'ouverture, donc arrondies vers le bas (§9.5, INV-10)
eq('Exemple S16 (compét.)', peakLoads(4), [['Lun', 'J-5', [[122.5], [87.5]]], ['Mer', 'J-3', [[115], [87.5], [110]]], ['Jeu', 'J-2', [[77.5]]]]);

// ---- Programme en cours (déficit, D 175) : singles de contrôle S7 et deload S8, à e1RM constant
const int3 = [1, 2, 3].map(k => ({ block: 'INT', k, L: 3, control: k === 3 }));
const s7 = P.weekSessions({ plan: int3, w: 2, tpl: 5, phase: 'deficit', E: E175, opt });
const heavy7 = s7.flatMap(s => s.items.filter(it => it.role === 'heavy').map(it => [it.exId, it.lines[0].kind, it.lines[0].load, it.lines[1].load]));
eq('Programme S7', heavy7, [['deadlift', 'single', 162.5, 147.5], ['squat', 'single', 157.5, 142.5], ['bench', 'single', 105, 95]]);
const s8 = P.weekSessions({ plan: [{ block: 'DELOAD', k: 1, L: 1, prevBlock: 'INT', prevL: 3 }], w: 0, tpl: 5, phase: 'deficit', E: E175, opt });
const sq8 = s8.flatMap(s => s.items.filter(it => it.exId === 'squat' || it.exId === 'deadlift').map(it => [it.exId, it.lines[0].n, it.lines[0].reps, it.lines[0].load]));
eq('Programme S8', sq8, [['deadlift', 2, 2, 137.5], ['squat', 2, 2, 135]]);

// ---- Programme en cours, tel que publié : les 72 créneaux de S1 à S8 (charges indicatives du document) sont ceux
// du moteur, avec le deadlift prioritaire, S4 en déficit (le moteur ne propose pas de diet break, §8.5) et la prédiction
// de +0,1 % par semaine de charge en sèche
function docWeeks(file) {
  const weeks = {}; let cur = null;
  fs.readFileSync(path.join(__dirname, '..', file), 'utf8').split('\n').forEach((line) => {
    const h = line.match(/^#### S(\d+) — /); if (h) { cur = +h[1]; weeks[cur] = []; return; }
    if (cur && /^#{2,3} /.test(line)) cur = null;
    if (cur && /^\| (Lun|Mar|Mer|Jeu|Sam|)\s*\|/.test(line) && !/Jour/.test(line)) {
      const cells = line.split('|').map((c) => c.trim());
      weeks[cur].push({ ex: cells[2], loads: (cells[5].match(/\d+(,\d+)?(?= kg)/g) || []).map((x) => +x.replace(',', '.')) });
    }
  });
  return weeks;
}
{
  const doc = docWeeks('programme-actuel.md');
  const plan = P.buildPlan({ goal: 'offseason', phase: 'deficit', level: 'intermediate' });
  let Ew = Object.assign({}, E175), diff = [], slots = 0;
  for (let w = 0; w < 8; w++) {
    if (w > 0) Ew = P.predictNextWeek(Ew, plan[w], 'intermediate', 'deficit');
    const got = P.weekSessions({ plan, w, tpl: 5, phase: 'deficit', E: Ew, opt, mods: { priorityLift: 'deadlift' } })
      .flatMap((s) => s.items.map((it) => it.lines.map((l) => l.load)));
    got.forEach((g, i) => { slots++; const d = doc[w + 1][i]; if (!d || JSON.stringify(g) !== JSON.stringify(d.loads)) diff.push('S' + (w + 1) + ' ' + (d ? d.ex : '?') + ' ' + JSON.stringify(g)); });
  }
  eq('Programme en cours S1–S8 (' + slots + ' créneaux)', diff, []);
}

// ---- Validation en un geste
const top = { kind: 'top', n: 1, reps: 5, rpe: 7, load: 132.5 };
const bo = { kind: 'backoff', n: 3, reps: 5, rpe: 6, load: 125 };
function validation(st, repsDone) {
  const o = P.observeTopSet(top, st, repsDone);
  const b = P.backoffAfter(top, bo, o);
  const u = P.updateE1rm(170, o.e1rm, st, 'standard');
  return [o.rpe, +o.e1rm.toFixed(1), b.n, b.load, +u.value.toFixed(1), u.alpha];
}
eq('T21 comme prévu', validation('as_planned'), [7, 168.6, 3, 125, 170, 0]);
eq('T22 plus facile', validation('easier'), [6, 173.9, 3, 130, 171.6, 0.4]);
eq('T23 plus dur', validation('harder'), [8, 163.4, 2, 122.5, 167.4, 0.4]);
eq('T24 raté (4 reps)', validation('failed', 4), [10, 148.5, 1, 120, 166.8, 0.15]);
// Règle 3 : top set prévu à 8,5, validé « plus dur » (9,5) → une seule back-off à −10 %
const top85 = { kind: 'top', n: 1, reps: 5, rpe: 8.5, load: 140 };
const r3 = P.backoffAfter(top85, { kind: 'backoff', n: 3, reps: 5, rpe: 7.5, load: 132.5 }, P.observeTopSet(top85, 'harder'));
eq('Règle 3', [r3.n, r3.load, r3.rule], [1, 125, 3]);

// ---- T26 : progression par défaut sur un cycle off-season validé « comme prévu » (intermédiaire, maintien)
const cyc = P.buildPlan({ goal: 'offseason', phase: 'maintenance', level: 'intermediate' });
let Ed = { squat: 170, bench: 115, deadlift: 180 };
const next = cyc.concat([{ block: 'ACC', k: 1, L: 5 }]);
for (let w = 1; w < next.length; w++) Ed = P.predictNextWeek(Ed, next[w], 'intermediate', 'maintenance');
eq('T26 drift sur un cycle', +Ed.squat.toFixed(1), 173.1);

// ---- v0.4 : modulateurs, vague figée, progression, apprentissage, bilan de cycle, validateur
const E180_ = { squat: 170, bench: 115, deadlift: 180 };
const accW = { block: 'ACC', k: 1, L: 3 };
const t06 = P.loadingSlot('deadlift', 'heavy', accW, 'deficit', E175, opt, { priorityLift: 'deadlift' });
eq('T06 deadlift prioritaire : 4 séries, leg curl à 3', [t06.reduce((a, l) => a + l.n, 0), P.accessoryFor('leg_curl', accW, 'deficit', 99, { priorityLift: 'deadlift' }).sets], [4, 3]);
const saved = P.ACC_SETS.deficit.ACC; P.ACC_SETS.deficit.ACC = 4;
const v07 = P.validatePlan({ plan: P.buildPlan({ goal: 'offseason', phase: 'deficit', level: 'intermediate' }), tpl: 5, phase: 'deficit', E: E180_, opt });
P.ACC_SETS.deficit.ACC = saved;
eq('T07 renforcement à 4 séries → INV-02', v07.errors.some((e) => e.id === 'INV-02'), true);
const int3w = { block: 'INT', k: 3, L: 3, wavePhase: 'deficit' };
eq('T14 vague figée en déficit, séries du maintien', [P.loadingSlot('squat', 'heavy', int3w, 'maintenance', E180_, opt)[0].rpe,
  P.loadingSlot('squat_hb', 'volume', int3w, 'maintenance', E180_, opt).reduce((a, l) => a + l.n, 0),
  P.loadingSlot('squat_hb', 'volume', int3w, 'deficit', E180_, opt).reduce((a, l) => a + l.n, 0)], [8.5, 3, 2]);
eq('Arrondi vers le bas des charges plafonnées', [P.roundDown(124, 2.5), P.roundDown(89.25, 2.5), P.roundDown(122.5, 2.5), P.roundLoad(124, 2.5)], [122.5, 87.5, 122.5, 125]);
const acc2 = { block: 'ACC', k: 2, L: 3 };
eq('Prédiction : +0,1 % en sèche, 0 en déficit agressif, 0 vers un deload', [
  +P.predictNextWeek(E180_, acc2, 'intermediate', 'deficit').squat.toFixed(2),
  P.predictNextWeek(E180_, acc2, 'intermediate', 'deficit', { aggressive: true }).squat,
  P.predictNextWeek(E180_, { block: 'DELOAD', k: 1, L: 1, prevBlock: 'ACC', prevL: 3 }, 'intermediate', 'maintenance').squat,
  +P.predictNextWeek(E180_, acc2, 'intermediate', 'surplus', { multiplier: { squat: 2 } }).squat.toFixed(2)], [170.17, 170, 170, 170.85]);
eq('Tendance : 2e « plus facile » de suite → α 0,6 ; écart de −11,8 % confirmé par la tendance → 0,6 (0,4 en v0.4), non confirmé → 0,15', [P.updateE1rm(170, 175, 'easier', 'standard', 'easier').alpha, P.updateE1rm(170, 175, 'easier', 'standard', 'harder').alpha,
  P.updateE1rm(170, 175, 'easier', 'standard', 'as_planned').alpha, P.updateE1rm(170, 150, 'failed', 'standard', 'harder').alpha, P.updateE1rm(170, 150, 'failed', 'standard', 'harder', { legacyOutlier: true }).alpha,
  P.updateE1rm(170, 150, 'failed', 'standard', null).alpha], [0.6, 0.4, 0.4, 0.6, 0.4, 0.15]);
eq('Rappel après 6 « comme prévu » de suite', [P.needsFeedbackNudge(Array(6).fill('as_planned')), P.needsFeedbackNudge(Array(5).fill('as_planned')), P.needsFeedbackNudge(['easier'].concat(Array(5).fill('as_planned')))], [true, false, false]);
const shape = ['deficit', 'maintenance', 'surplus'].map((ph) => P.cycleShape('intermediate', ph));
eq('Cycles off-season (semaines, dont de charge)', shape.map((c) => [c.weeks, c.loading]), [[8, 6], [11, 9], [12, 10]]);
eq('Progression attendue par an, intermédiaire (%)', ['deficit', 'maintenance', 'surplus'].map((ph) => +(100 * P.expectedPerYear('intermediate', ph)).toFixed(1)), [4, 8.9, 11.4]);
const pj = P.projection(E180_, { level: 'intermediate', phase: 'maintenance', weeks: 52 });
eq('Projection 1 an au maintien : squat bas / milieu / haut', [pj.squat.low, pj.squat.mid, pj.squat.high].map((x) => +x.toFixed(1)), [177.4, 185.1, 193.1]);
{
  const g = P.driftFor('intermediate', 'maintenance'), base = { level: 'intermediate', phase: 'maintenance', loadingWeeks: 9, fatigueIndex: 0 };
  const E1 = (rate) => { const o = {}; P.LIFTS.forEach((l) => { o[l] = E180_[l] * Math.pow(1 + rate, 9); }); return o; };
  const fast = P.cycleReview(Object.assign({ E0: E180_, E1: E1(2 * g), state: {} }, base));
  eq('Apprentissage : 2 fois plus vite que prévu → facteur 1,5, on garde le volume', [+fast.multiplier.squat.toFixed(6), fast.lifts.squat.decision], [1.5, 'keep']);
  const blind = P.cycleReview(Object.assign({ E0: E180_, E1: E1(2 * g), signals: { squat: 0, bench: 1, deadlift: 2 }, state: {} }, base));
  eq('Apprentissage seulement avec au moins 2 « plus facile » ou « plus dur »', [blind.multiplier.squat, blind.multiplier.bench, +blind.multiplier.deadlift.toFixed(6)], [1, 1, 1.5]);
  const flat = P.cycleReview(Object.assign({ E0: E180_, E1: E180_, state: {} }, base));
  eq('Bilan : stagnation sans fatigue au maintien → +1 série, facteur 0,5', [flat.lifts.squat.decision, flat.volumeOffset.squat, flat.multiplier.squat], ['add_set', 1, 0.5]);
  const tired = P.cycleReview(Object.assign({}, base, { E0: E180_, E1: E180_, fatigueIndex: 0.5, state: { volumeOffset: { squat: 1 } } }));
  eq('Bilan : stagnation avec fatigue → −1 série', [tired.lifts.squat.decision, tired.volumeOffset.squat], ['remove_set', 0]);
  const cut = P.cycleReview({ E0: E180_, E1: E180_, loadingWeeks: 6, level: 'intermediate', phase: 'deficit', fatigueIndex: 0, state: {} });
  eq('Bilan : stagnation sans fatigue en sèche → RPE +0,5', [cut.lifts.squat.decision, cut.rpeBonus.squat, cut.volumeOffset.squat], ['rpe_bonus', 0.5, 0]);
  const surplus = P.cycleReview({ E0: E180_, E1: E1(0.003), loadingWeeks: 10, level: 'intermediate', phase: 'surplus', fatigueIndex: 0, state: {} });
  eq('Bilan : progression conforme en surplus sans fatigue → +1 série', surplus.lifts.squat.decision, 'add_set');
}
const p0 = P.buildPlan({ goal: 'offseason', phase: 'maintenance', level: 'intermediate' });
const p1 = P.buildPlan({ goal: 'offseason', phase: 'maintenance', level: 'intermediate', calib: true });
eq('Semaine d\'introduction : remplace la S1 sans allonger le plan', [p1.length - p0.length, p1[0].block, p1[0].replaces, p1[1].block, p1[1].k], [0, 'CALIB', 'ACC', 'ACC', 2]);
eq('Validateur : cycle type sans erreur ni avertissement', (() => { const r = P.validatePlan({ plan: p0, tpl: 5, phase: 'maintenance', E: E180_, opt }); return [r.errors.length, r.warnings.length]; })(), [0, 0]);
eq('Volume adaptatif du deadlift sur ses créneaux Technique', P.adaptiveRoles(5).deadlift, ['technique']);

// ---- Cohérence du RPE affiché : sur tout créneau à top set, « plus facile » fait monter l'e1RM et « plus dur » le fait baisser
const E180 = { squat: 170, bench: 115, deadlift: 180 };
let incoherent = 0, slotsChecked = 0;
['deficit', 'maintenance', 'surplus'].forEach(ph => {
  [['CALIB', 1], ['ACC', 3], ['ACC', 4], ['ACC', 5], ['ACC', 6], ['TRANS', 3], ['INT', 2], ['INT', 3], ['INT', 4]].forEach(([b, L]) => {
    for (let k = 1; k <= L; k++) {
      Object.keys(P.EXERCISES).forEach(exId => ['heavy', 'volume', 'medium'].forEach(role => {
        const l = P.loadingSlot(exId, role, { block: b, k, L }, ph, E180, opt)[0];
        const e = P.e1rmOf(exId, E180);
        const up = P.updateE1rm(e, P.observeTopSet(l, 'easier').e1rm, 'easier', 'calib').value;
        const down = P.updateE1rm(e, P.observeTopSet(l, 'harder').e1rm, 'harder', 'calib').value;
        slotsChecked++;
        if (!(up > e && down < e)) { incoherent++; if (incoherent < 5) console.log('incohérent', ph, b, k, L, exId, role, l, e, up, down); }
      }));
    }
  });
});
eq('Cohérence facile/dur sur ' + slotsChecked + ' créneaux', incoherent, 0);
const cal = P.loadingSlot('squat', 'heavy', { block: 'CALIB', k: 1, L: 1 }, 'maintenance', E180, opt);
eq('CALIB squat Lourd', [cal[0].reps, cal[0].rpe, cal[0].load, cal[1].n, cal[1].rpe, cal[1].load], [5, 7, 132.5, 2, 6, 125]);
const nb = P.buildPlan({ goal: 'offseason', phase: 'maintenance', level: 'intermediate', newAthlete: true });
eq('Mode calibration : 2 premières semaines', nb.map(w => !!w.calib).slice(0, 4), [true, true, false, false]);
const cb = P.buildPlan({ goal: 'offseason', phase: 'maintenance', level: 'intermediate', calib: true });
eq('Semaine d\'introduction + 1 semaine', [cb[0].block, cb[0].calib, cb[1].block, cb[1].calib, !!cb[2].calib], ['CALIB', true, 'ACC', true, false]);

// ---- T09, T10, T16 : plans types
function blocks(pl) {
  const out = []; let i = 0;
  while (i < pl.length) {
    const w = pl[i];
    if (w.peak) { if (w.peak === 'R1') out.push('REAL3'); else if (w.peak === 'TAPER' || w.peak === 'COMP') out.push(w.peak); i++; continue; }
    if (w.block === 'DELOAD') { out.push('DELOAD'); i++; continue; }
    let j = i; while (j < pl.length && pl[j].block === w.block && !pl[j].peak) j++;
    out.push(w.block + (j - i)); i = j;
  }
  return out.join(' ');
}
eq('T09', blocks(P.buildPlan({ goal: 'comp16', phase: 'deficit', level: 'intermediate' })), 'ACC3 DELOAD TRANS3 DELOAD INT3 REAL3 TAPER COMP');
eq('T10', blocks(P.buildPlan({ goal: 'comp16', phase: 'surplus', level: 'intermediate' })), 'ACC5 DELOAD TRANS3 INT2 REAL3 TAPER COMP');
eq('T16', blocks(P.buildPlan({ goal: 'offseason', phase: 'deficit', level: 'intermediate' })), 'ACC3 DELOAD INT3 DELOAD');

// ---- v0.5 : lift prioritaire au plafond (§6.4)
{
  const setsOf = (exId, block, L, phase, mods) => {
    const plan = [{ block, k: 1, L }];
    const it = P.weekSessions({ plan, w: 0, tpl: 5, phase, E: E175, opt, mods }).flatMap((s) => s.items).find((x) => x.exId === exId);
    return it.lines.reduce((a, l) => a + l.n, 0);
  };
  const dl = { priorityLift: 'deadlift' };
  eq('T37 deadlift prioritaire, Lourd / DL pausé : sèche ACC, maintien ACC, maintien INT, surplus ACC, surplus INT', [
    [setsOf('deadlift', 'ACC', 3, 'deficit', dl), setsOf('dl_paused', 'ACC', 3, 'deficit', dl)],
    [setsOf('deadlift', 'ACC', 5, 'maintenance', dl), setsOf('dl_paused', 'ACC', 5, 'maintenance', dl)],
    [setsOf('deadlift', 'INT', 4, 'maintenance', dl), setsOf('dl_paused', 'INT', 4, 'maintenance', dl)],
    [setsOf('deadlift', 'ACC', 6, 'surplus', dl), setsOf('dl_paused', 'ACC', 6, 'surplus', dl)],
    [setsOf('deadlift', 'INT', 4, 'surplus', dl), setsOf('dl_paused', 'INT', 4, 'surplus', dl)],
  ], [[4, 2], [4, 4], [4, 2], [4, 4], [4, 3]]);
  // Sans le report (v0.4), la priorité ne changeait rien au maintien en ACC et nulle part en surplus
  const weekly = (phase, block, L, mods) => P.weeklySets(P.weekSessions({ plan: [{ block, k: 1, L }], w: 0, tpl: 5, phase, E: E175, opt, mods }));
  eq('T37 +1 série par semaine sur le lift prioritaire, quels que soient la phase et le bloc', ['deficit', 'maintenance', 'surplus'].flatMap((ph) =>
    [['ACC', 4], ['TRANS', 3], ['INT', 3]].flatMap(([b, L]) => P.LIFTS.map((l) => weekly(ph, b, L, { priorityLift: l })[l] - weekly(ph, b, L, {})[l]))), Array(27).fill(1));
}

// ---- v0.5 : « de combien ? » et « comme prévu » à charge modifiée (§10.5, §11.3)
{
  const t = { kind: 'top', n: 1, reps: 5, rpe: 7, load: 132.5 };
  const u = (st, gap) => { const o = P.observeTopSet(t, st, null, gap); const r = P.updateE1rm(170, o.e1rm, st, 'standard', null, { explicit: o.gap >= 2 }); return [o.rpe, +o.e1rm.toFixed(1), +r.value.toFixed(1), r.alpha]; };
  eq('T38 plus facile de 1, 2, 3 reps ; plus dur de 2 (à la limite)', [u('easier'), u('easier', 2), u('easier', 3), u('harder', 2)],
    [[6, 173.9, 171.6, 0.4], [5, 179.3, 173.7, 0.4], [4, 187.4, 177, 0.4], [9, 158.3, 165.3, 0.4]]);
  eq('T38 sans « de combien », un écart de 10 % reste un écart à confirmer (α 0,15)', +P.updateE1rm(170, 187.4, 'easier', 'standard', null).alpha, 0.15);
  // Avec une tendance (2e « plus facile » de suite), un écart confirmé de plus de 8 % garde α = 0,6. La v0.4 le ramenait
  // à 0,4 : « 3 ou plus » faisait alors moins bouger l'e1RM que « 2 ». Deadlift Lourd en sèche, ACC S2 : 5 @ 8 à 142,5 kg.
  {
    const dl = P.weekSessions({ plan: [{ block: 'ACC', k: 2, L: 3 }], w: 0, tpl: 5, phase: 'deficit', E: E175, opt }).flatMap((x) => x.items).find((x) => x.exId === 'deadlift').lines[0];
    const tr = (g, legacy) => { const o = P.observeTopSet(dl, 'easier', null, g); return +P.updateE1rm(175, o.e1rm, 'easier', 'standard', 'easier', { explicit: g >= 2, legacyOutlier: legacy }).value.toFixed(1); };
    eq('T38 tendance : « 2 reps » puis « 3 ou plus » sur le deadlift à 142,5 kg (5 @ 8) ; règle de la v0.4 : 3 bouge moins que 2', [dl.load, tr(2), tr(3), tr(2, true), tr(3, true)], [142.5, 182.2, 185.7, 182.2, 182.1]);
  }
  const bumped = Object.assign({}, t, { load: 135 });
  const o = P.observeTopSet(bumped, 'as_planned');
  eq('T39 « comme prévu » à 135 au lieu de 132,5 (série témoin) : l\'e1RM monte', [+o.e1rm.toFixed(1), +P.updateE1rm(170, o.e1rm, 'as_planned', 'standard', null, { loadChanged: true }).value.toFixed(1),
    P.updateE1rm(170, o.e1rm, 'as_planned', 'standard', null).value], [171.8, 170.7, 170]);
  const rule3 = P.backoffAfter({ kind: 'top', n: 1, reps: 5, rpe: 8, load: 137.5 }, { kind: 'backoff', n: 3, reps: 5, rpe: 7, load: 130 },
    P.observeTopSet({ kind: 'top', n: 1, reps: 5, rpe: 8, load: 137.5 }, 'harder', null, 2));
  eq('T38 « plus dur, à la limite » sur un top set à 8 → règle 3 (une back-off à −10 %)', [rule3.n, rule3.load, rule3.rule], [1, 122.5, 3]);
}

// ---- v0.5 : ratios des variantes appris (§11.4)
{
  const hb = P.weekSessions({ plan: [{ block: 'ACC', k: 1, L: 3 }], w: 0, tpl: 5, phase: 'deficit', E: E175, opt }).flatMap((s) => s.items).find((x) => x.exId === 'squat_hb').lines[0];
  const st0 = { E: Object.assign({}, E175), ratios: {}, prev: {}, lastComp: { squat: 5 } };
  const a = P.applyTopSet(st0, { exId: 'squat_hb', line: hb, status: 'easier', day: 7 });
  const b = P.applyTopSet(Object.assign({}, st0, { lastComp: {} }), { exId: 'squat_hb', line: hb, status: 'easier', day: 7 });
  const c = P.applyTopSet(Object.assign({}, st0, { lastComp: { squat: -10 } }), { exId: 'squat_hb', line: hb, status: 'easier', day: 7 });
  eq('T40 high-bar plus facile : 50 % de l\'écart vers l\'e1RM du squat ; un quart corrige aussi le ratio si le squat a une donnée de moins de 14 jours', [
    [a.mode, +a.st.ratios.squat_hb.toFixed(4), +a.st.E.squat.toFixed(2)], [b.mode, b.st.ratios.squat_hb, +b.st.E.squat.toFixed(2)], [c.mode, c.st.ratios.squat_hb, +c.st.E.squat.toFixed(2)]],
    [['transfer+ratio', 0.9237, 171.36], ['transfer', undefined, 171.36], ['transfer', undefined, 171.36]]);
  const learned = P.weekSessions({ plan: [{ block: 'ACC', k: 1, L: 3 }], w: 0, tpl: 5, phase: 'deficit', E: a.st.E, opt, ratios: a.st.ratios }).flatMap((s) => s.items).find((x) => x.exId === 'squat_hb').lines[0];
  eq('T40 la séance suivante utilise l\'e1RM et le ratio appris', [hb.load, learned.load], [115, 117.5]);
  let rep = st0; const trail = [];
  for (let i = 0; i < 4; i++) { rep = P.applyTopSet(rep, { exId: 'squat_hb', line: hb, status: 'easier', day: 7 }).st; trail.push(+rep.ratios.squat_hb.toFixed(4)); }
  eq('T40 « plus facile » répété sur le high-bar : le ratio monte pas à pas', trail, [0.9237, 0.9275, 0.9296, 0.9307]);
  const sq = P.applyTopSet(st0, { exId: 'squat', line: { kind: 'top', n: 1, reps: 5, rpe: 7.5, load: 135 }, status: 'harder', day: 12 });
  eq('T40 le squat de compétition met à jour l\'e1RM du lift et la date de sa dernière donnée', [sq.mode, +sq.st.E.squat.toFixed(1), sq.st.lastComp.squat], ['lift', 167.5, 12]);
  const cap = P.applyTopSet(Object.assign({}, st0, { ratios: { squat_hb: 0.958 } }), { exId: 'squat_hb', line: hb, status: 'easier', gap: 3, day: 7 });
  eq('T40 ratio borné à la plage du §5.3 (high-bar 0,88–0,96)', cap.st.ratios.squat_hb, 0.96);
}

// ---- v0.5 : premier bilan sans apprentissage (§11.3, §12.3)
{
  const E1 = {}; P.LIFTS.forEach((l) => { E1[l] = E175[l] * 1.08; });
  const base = { E0: E175, E1, loadingWeeks: 9, level: 'intermediate', phase: 'maintenance', fatigueIndex: 0, state: {} };
  const v04 = P.cycleReview(base), first = P.cycleReview(Object.assign({ first: true }, base));
  const firstTired = P.cycleReview(Object.assign({ first: true }, base, { E1: E175, fatigueIndex: 0.5 }));
  const firstFlat = P.cycleReview(Object.assign({ first: true }, base, { E1: E175 }));
  eq('T41 départ sous-estimé de 8 % : la v0.4 croyait à une vitesse ×2 ; au 1er bilan, rien n\'est appris', [
    v04.multiplier.squat, first.multiplier.squat, first.lifts.squat.decision, firstFlat.lifts.squat.decision, firstTired.lifts.squat.decision],
  [2, 1, 'keep', 'keep', 'remove_set']);
}

// ---- v0.5 : signaux et score de fatigue (§12.1, §12.2)
{
  const s1 = P.fatigueSignals({ tops: [{ target: 8, rpe: 9 }, { target: 8, rpe: 8.5 }], e1rmChange14: { squat: -0.03, bench: -0.031, deadlift: 0 } }, 'intermediate');
  const s2 = P.fatigueSignals({ tops: [{ target: 8, rpe: 10, failed: true }, { target: 7, rpe: 10, failed: true }], e1rmChange14: { squat: -0.045 } }, 'intermediate');
  const s3 = P.fatigueSignals({ tops: [{ target: 8, rpe: 7 }, { target: 8, rpe: 8 }] }, 'intermediate');
  eq('T42 signaux et score (F1 et F4 doubles en sèche)', [[s1.F1, s1.F2, s1.F5], P.fatigueScore(s1, 'deficit'), P.fatigueScore(s1, 'maintenance'),
    [s2.F1, s2.F2, s2.F5], P.fatigueScore(s2, 'deficit'), P.fatigueScore(s3, 'deficit'), s3.drift], [[true, true, false], 3, 2, [true, true, true], 4, 0, -0.5]);
}

// ---- v0.5 : deload repoussé (§7.7)
{
  const cut = P.buildPlan({ goal: 'offseason', phase: 'deficit', level: 'intermediate' });
  const good = { scores: [0, 0, 0], drift: -0.25, readiness: 0, e1rmDrop: false };
  const ok = P.canPushDeload(Object.assign({ plan: cut, w: 2, phase: 'deficit' }, good));
  const pushed = P.pushDeload(cut, 2);
  const rpe = pushed.slice(0, 4).map((wk) => P.rpeFor('heavy', wk.block, wk.k, wk.L, 'deficit'));
  const v = P.validatePlan({ plan: pushed, tpl: 5, phase: 'deficit', E: E175, opt, mods: { priorityLift: 'deadlift' } });
  eq('T20 ACC3 en sèche sans fatigue → ACC4 (S3 répétée à RPE 8,5), 9 semaines, valide', [ok.ok, pushed.length, pushed[3].block, !!pushed[3].pushed, rpe, pushed[4].block, v.errors.length], [true, 9, 'ACC', true, [7.5, 8, 8.5, 8.5], 'DELOAD', 0]);
  const no = (o) => P.canPushDeload(Object.assign({ plan: cut, w: 2, phase: 'deficit' }, good, o)).ok;
  eq('T20 refusé : déficit agressif, fatigue, top sets plus durs, readiness négative, e1RM en baisse, 2e fois dans le cycle', [
    no({ aggressive: true }), no({ scores: [0, 1, 0] }), no({ drift: 0.25 }), no({ readiness: -0.2 }), no({ e1rmDrop: true }),
    P.canPushDeload(Object.assign({ plan: pushed, w: 6, phase: 'deficit' }, good)).ok], [false, false, false, false, false, false]);
  const maint = P.buildPlan({ goal: 'offseason', phase: 'maintenance', level: 'intermediate' });
  eq('T20 au maintien : ACC5 ne peut pas devenir ACC6 (INV-08 : 5 semaines)', P.canPushDeload(Object.assign({ plan: maint, w: 4, phase: 'maintenance' }, good)).ok, false);
  const intOk = P.canPushDeload(Object.assign({ plan: maint, w: 8, phase: 'maintenance' }, good));
  const mp = P.pushDeload(maint, 8);
  eq('T20 INT4 → INT5 : la semaine au plafond est refaite, le single de contrôle reste la dernière semaine', [intOk.ok, mp.length,
    [mp[9].block, mp[9].k, !!mp[9].control, !!mp[9].pushed], [mp[10].block, !!mp[10].control], mp[11].block, P.validatePlan({ plan: mp, tpl: 5, phase: 'maintenance', E: E175, opt }).errors.length],
  [true, 12, ['INT', 4, false, true], ['INT', true], 'DELOAD', 0]);
  eq('T20 jamais pendant une préparation de compétition', P.canPushDeload(Object.assign({ plan: P.buildPlan({ goal: 'comp16', phase: 'deficit', level: 'intermediate' }), w: 2, phase: 'deficit' }, good)).ok, false);
}

// ---- v0.5 : planificateur avec compétition (§7.5) : la table de la spécification, puis toutes les durées
function chain(pl) {
  const out = []; let i = 0;
  while (i < pl.length) {
    const w = pl[i];
    if (w.block === 'DELOAD') { out.push('Deload'); i++; continue; }
    if (w.block === 'REAL') { out.push('RÉAL' + w.L); i += w.L; continue; }
    if (w.block === 'TAPER' || w.block === 'COMP' || w.block === 'CALIB') { out.push(w.block); i++; continue; }
    out.push(w.block + w.L); i += w.L;
  }
  return out.join(' ');
}
{
  const TABLE = {   // §7.5, colonnes déficit / maintien / surplus (milieu et Réalisation)
    4: ['RÉAL2', 'RÉAL2', 'RÉAL2'], 6: ['INT2 RÉAL2', 'INT2 RÉAL2', 'INT2 RÉAL2'], 8: ['INT4 RÉAL2', 'INT4 RÉAL2', 'INT4 RÉAL2'],
    9: ['TRANS3 INT2 RÉAL2', 'TRANS3 INT2 RÉAL2', 'TRANS3 INT2 RÉAL2'],
    10: ['TRANS3 Deload INT2 RÉAL2', 'TRANS3 INT3 RÉAL2', 'TRANS4 INT2 RÉAL2'],
    12: ['TRANS3 Deload INT3 RÉAL3', 'TRANS3 Deload INT3 RÉAL3', 'TRANS4 Deload INT2 RÉAL3'],
    14: ['TRANS4 Deload INT4 RÉAL3', 'ACC3 Deload TRANS3 INT2 RÉAL3', 'TRANS5 Deload INT3 RÉAL3'],
    16: ['ACC3 Deload TRANS3 Deload INT3 RÉAL3', 'ACC3 Deload TRANS3 Deload INT3 RÉAL3', 'ACC5 Deload TRANS3 INT2 RÉAL3'],
    18: ['ACC3 Deload TRANS4 Deload INT4 RÉAL3', 'ACC5 Deload TRANS3 Deload INT3 RÉAL3', 'ACC6 Deload TRANS4 INT2 RÉAL3'],
    20: ['ACC3 Deload ACC3 Deload TRANS3 Deload INT3 RÉAL3', 'ACC3 Deload ACC3 Deload TRANS3 Deload INT3 RÉAL3', 'ACC6 Deload TRANS4 Deload INT3 RÉAL3'],
  };
  const diff = [];
  Object.keys(TABLE).forEach((W) => ['deficit', 'maintenance', 'surplus'].forEach((ph, j) => {
    const got = chain(P.buildPlan({ goal: 'comp', weeks: +W, phase: ph, level: 'intermediate' }));
    if (got !== TABLE[W][j] + ' TAPER COMP') diff.push(`W${W} ${ph} : ${got}`);
  }));
  eq('T43 planificateur : les 30 cases de la table du §7.5 (4 à 20 semaines)', diff, []);
  eq('T43 W = 16 : identique aux plans de la v0.4 (T09, T10)', ['deficit', 'maintenance', 'surplus'].map((ph) =>
    JSON.stringify(P.buildPlan({ goal: 'comp', weeks: 16, phase: ph, level: 'intermediate' })) === JSON.stringify(P.buildPlan({ goal: 'comp16', phase: ph, level: 'intermediate' }))), [true, true, true]);
  eq('T43 W = 15 en sèche : la v0.4 ne trouvait aucun plan, la répartition bornée en trouve un', [
    chain(P.buildPlan({ goal: 'comp', weeks: 15, phase: 'deficit', level: 'intermediate' })),
    chain(P.buildPlan({ goal: 'comp', weeks: 15, phase: 'deficit', level: 'intermediate', plannerMode: 'proportional' })).split(' ').filter((x) => x === 'CALIB').length],
  ['ACC3 Deload TRANS3 Deload INT2 RÉAL3 TAPER COMP', 10]);
  eq('T43 W = 24 (prépa longue), intermédiaire : un cycle off-season, puis une prépa de 13 (maintien) ou 12 (surplus) semaines', ['deficit', 'maintenance', 'surplus'].map((ph) =>
    chain(P.buildPlan({ goal: 'comp', weeks: 24, phase: ph, level: 'intermediate' }))), [
    'ACC3 Deload INT3 Deload ACC3 Deload TRANS3 Deload INT3 RÉAL3 TAPER COMP',
    'ACC5 Deload INT4 Deload TRANS4 Deload INT3 RÉAL3 TAPER COMP',
    'ACC6 Deload INT4 Deload TRANS4 Deload INT2 RÉAL3 TAPER COMP']);
  const bad = [];
  for (let W = 2; W <= 60; W++) ['deficit', 'maintenance', 'surplus'].forEach((ph) => ['intermediate', 'advanced', 'elite'].forEach((lv) => {
    const pl = P.buildPlan({ goal: 'comp', weeks: W, phase: ph, level: lv });
    const r = P.validatePlan({ plan: pl, tpl: 5, phase: ph, E: E175, opt });
    if (pl.length !== W || pl.some((x) => x.added) || r.errors.length) bad.push(`W${W} ${ph} ${lv}`);
  }));
  eq('T43 de 2 à 60 semaines, 3 phases, 3 niveaux : durée exacte, sans semaine ajoutée, sans erreur du validateur', bad, []);
}

// =====================================================================================================
// v0.6 · Lot 1 : poids, phases et calendrier (§7.10, §8.2 à §8.5)
// =====================================================================================================
const r4 = (x) => (x == null ? null : +x.toFixed(4));
const daily = (rate, days, kg0 = 82.3) => Array.from({ length: days }, (_, d) => ({ day: d, kg: kg0 * Math.pow(1 + rate, d / 7) }));
{
  const t = P.weightTrend(daily(-0.005, 21), 20);
  const sparse = daily(-0.005, 21).filter((x) => x.day % 3 === 0);   // 2 à 3 pesées par semaine
  eq('T44 tendance du poids : moyenne sur 7 jours, vitesse de la semaine, de la semaine d\'avant et sur 2 semaines', [r4(t.avg7), r4(t.rate), r4(t.prevRate), r4(t.rate2)], [81.3043, -0.005, -0.005, -0.005]);
  eq('T44 moins de 4 pesées sur 7 jours : pas de moyenne, pas de vitesse', [P.weightTrend(sparse, 20).avg7, P.weightTrend(sparse, 20).rate2], [null, null]);
  eq('T44 une date « AAAA-MM-JJ » vaut un jour', P.dayOf('2026-12-07') - P.dayOf('2026-11-30'), 7);
}
{
  const st = (rate, extra) => P.nutritionStatus(Object.assign({ declared: 'deficit', trend: P.weightTrend(daily(rate, 21), 20) }, extra));
  const s05 = st(-0.005), s09 = st(-0.009), s12 = st(-0.012);
  eq('T45 sèche à −0,5 / −0,9 / −1,2 %/sem. : agressive, F4', [[s05.aggressive, s05.F4], [s09.aggressive, s09.F4], [s12.aggressive, s12.F4]], [[false, false], [true, false], [true, true]]);
  const oneWeek = P.nutritionStatus({ declared: 'deficit', trend: { rate: -0.016, prevRate: -0.004, rate2: -0.01 } });
  eq('T45 F4 aussi sur une seule semaine à plus de 1,5 %', oneWeek.F4, true);
  eq('T45 un déficit agressif n\'est levé qu\'au début d\'un bloc (INV-09)', [st(-0.005, { prevAggressive: true }).aggressive, st(-0.005, { prevAggressive: true, blockStart: true }).aggressive], [true, false]);
  const notes = (declared, rate, targetRate) => P.nutritionStatus({ declared, targetRate, trend: P.weightTrend(daily(rate, 21), 20) }).notes;
  eq('T45 notes neutres, jamais de proposition de phase (§8.5)', [notes('deficit', 0.0005), notes('maintenance', -0.007), notes('surplus', 0.006, 0.0025), notes('surplus', -0.001, 0.0025)],
    [['deficit-stable'], ['maintenance-losing'], ['surplus-fast'], ['surplus-stable']]);
}
{
  const ok = P.weighInProjection({ classLimit: 83, weighIn: '2h', avg7: 82.3, rate: 0, weeksToJ7: 8 });
  const late = P.weighInProjection({ classLimit: 83, weighIn: '2h', avg7: 86, rate: -0.002, weeksToJ7: 8 });
  eq('T46 pesée −83 kg à 2 h : cible à J-7 = 84,245 kg ; 82,3 kg stable : dans la cible', [r4(ok.target), ok.ok, ok.options.length], [84.245, true, 0]);
  eq('T46 86 kg à −0,2 %/sem., 8 semaines : 84,63 kg projetés → accélérer à −0,26 %/sem. (faisable), passer en −93, ou accepter',
    [r4(late.projected), late.ok, late.options.map((x) => x.id), r4(late.options[0].rate), late.options[0].feasible, late.options[1].classLimit], [84.6336, false, ['accelerate', 'change_class', 'accept'], -0.0026, true, 93]);
  eq('T46 rappel de prépa en sèche à J-28 et J-14, une information sans changement de phase', [P.deficitReminder(35, 'deficit'), P.deficitReminder(28, 'deficit'), P.deficitReminder(10, 'deficit'), P.deficitReminder(10, 'maintenance')], [null, 'J-28', 'J-14', null]);
}
{
  eq('T47 score IPF GL (classic, hommes) : 550 kg à 82,5 kg = 76,37 ; 460 kg (S 170 / B 115 / D 175) à 82,3 kg = 63,95', [+P.glPoints(550, 82.5).toFixed(2), +P.glPoints(460, 82.3).toFixed(2)], [76.37, 63.95]);
}
{
  const ch = P.setPhase({ timeline: [{ start: 0, type: 'deficit', targetRate: -0.005 }], type: 'maintenance', day: 17 });
  eq('T48 changement de phase décidé le jour 17 : effet le lundi suivant (jour 21) ; sortie de sèche → lissage réactif jusqu\'au jour 34',
    [ch.start, ch.from, ch.to, ch.reactiveUntil, P.phaseAt(ch.timeline, 20), P.phaseAt(ch.timeline, 21)], [21, 'deficit', 'maintenance', 34, 'deficit', 'maintenance']);
  const line = P.loadingSlot('squat', 'heavy', { block: 'ACC', k: 1, L: 3 }, 'maintenance', E175, opt)[0];
  const st0 = { E: E175, ratios: {}, prev: {}, lastComp: {}, reactiveUntil: ch.reactiveUntil };
  const inWin = P.applyTopSet(st0, { exId: 'squat', line, status: 'easier', day: 23 });
  const after = P.applyTopSet(st0, { exId: 'squat', line, status: 'easier', day: 40 });
  eq('T48 « plus facile » dans les 2 semaines après la sèche : α = 0,6 (0,4 ensuite) ; l\'état garde sa fenêtre', [inWin.update.alpha, after.update.alpha, inWin.st.reactiveUntil], [0.6, 0.4, 34]);
  const cut = P.buildPlan({ goal: 'offseason', phase: 'deficit', level: 'intermediate' });
  const frozen = P.freezeWave(cut, 1, 'deficit');
  const sq = (pl, w, ph) => P.weekSessions({ plan: pl, w, tpl: 5, phase: ph, E: E175, opt }).find((s) => s.day === 'Sam').items[0].lines[0];
  eq('T49 sèche → surplus à la S2 : l\'ACC garde sa vague de sèche (RPE 8 en S2, pas 8,5), l\'INT prend celle du surplus (8,5 en INT S2, 8 en sèche)',
    [frozen.map((w) => w.wavePhase || '-').join(' '), sq(frozen, 1, 'surplus').rpe, sq(cut, 1, 'surplus').rpe, sq(frozen, 5, 'surplus').rpe, sq(cut, 5, 'deficit').rpe], ['- deficit deficit deficit - - - -', 8, 8.5, 8.5, 8]);
}
{
  const chain1 = (pl) => pl.map((w) => (w.off ? 'OFF' : w.block === 'DELOAD' ? 'D' : w.block[0] + w.k + '/' + w.L) + (w.control ? '*' : '') + (w.busy ? '!' : '')).join(' ');
  const cut = P.buildPlan({ goal: 'offseason', phase: 'deficit', level: 'intermediate' });
  const val = (pl, ph) => P.validatePlan({ plan: pl, tpl: 5, phase: ph, E: E175, opt }).errors.map((e) => e.id);
  const a = P.placeDeloads(cut, [{ w: 2, kind: 'busy' }], 'deficit'), b = P.placeDeloads(cut, [{ w: 4, kind: 'busy' }], 'deficit');
  eq('T50 examens en S3 : le deload est avancé (ACC2 → Deload → INT4) ; en S5 : il est retardé (ACC4 → Deload → INT2) ; plans valides',
    [chain1(a.plan), a.notes[0].action, val(a.plan, 'deficit'), chain1(b.plan), b.notes[0].action, val(b.plan, 'deficit')],
    ['A1/2 A2/2 D I1/4 I2/4 I3/4 I4/4* D', 'deload_advanced', [], 'A1/4 A2/4 A3/4 A4/4 D I1/2 I2/2* D', 'deload_delayed', []]);
  const busy = P.placeDeloads(cut, [{ w: 5, kind: 'busy' }], 'deficit').plan;
  const ses = P.weekSessions({ plan: busy, w: 5, tpl: 5, phase: 'deficit', E: E175, opt, mods: { priorityLift: 'deadlift' } });
  const normal = P.weekSessions({ plan: cut, w: 5, tpl: 5, phase: 'deficit', E: E175, opt, mods: { priorityLift: 'deadlift' } });
  const sets = (ss) => ss.map((s) => s.items.map((it) => it.lines.reduce((x, l) => x + l.n, 0)).join('+') + '|' + s.acc.map((x) => x.sets).join('+')).join(' ');
  const rpes = (ss) => ss.map((s) => s.items.map((it) => it.lines[0].rpe).join('/')).join(' ');
  eq('T50 examens en S6, sans deload à une semaine : séries au plancher, renforcement −1 série, RPE inchangés',
    [sets(normal), sets(ses), rpes(ses) === rpes(normal)], ['2+2|2+3 2|2+2+2+2 4+2|2 2|2+2+2+2 3+3+2|', '2+2|1+2 2|1+1+1+1 2+2|1 2|1+1+1+1 2+2+2|', true]);
  const off = P.placeDeloads(cut, [{ w: 5, kind: 'off' }], 'deficit').plan;
  const rp = (w) => P.weekSessions({ plan: off, w, tpl: 5, phase: 'deficit', E: E175, opt }).find((s) => s.day === 'Sam').items[0];
  eq('T50 pas de salle en S6 : semaine insérée, reprise à RPE −1 et séries au plancher, RPE −1 jusqu\'à la fin du bloc (INV-09), plan valide',
    [chain1(off), [rp(6).lines[0].rpe, rp(6).lines.reduce((x, l) => x + l.n, 0)], rp(7).lines[0].rpe, val(off, 'deficit')],
    ['A1/3 A2/3 A3/3 D I1/3 OFF I2/3 I3/3* D', [7, 2], 7, []]);
  const comp = P.buildPlan({ goal: 'comp16', phase: 'deficit', level: 'intermediate' });
  const c1 = P.placeDeloads(comp, [{ w: 1, kind: 'off' }], 'deficit'), c2 = P.placeDeloads(comp, [{ w: 9, kind: 'off' }], 'deficit');
  eq('T50 prépa de 16 semaines : pas de salle en S2 → la TRANS perd une semaine, la date ne bouge pas ; en S10 → semaine perdue',
    [chain1(c1.plan).split(' ').slice(0, 8).join(' '), c1.plan.length, val(c1.plan, 'deficit'), c2.notes[0].action, c2.plan.length, val(c2.plan, 'deficit')],
    ['A1/3 OFF A2/3 A3/3 D T1/2 T2/2 D', 16, [], 'week_lost', 16, []]);
}

// =====================================================================================================
// v0.6 · Lot 2 : séance du jour (§10.1 à §10.4, §12.4, §14, technique dégradée)
// =====================================================================================================
{
  const cut = P.buildPlan({ goal: 'offseason', phase: 'deficit', level: 'intermediate' });
  const base = { plan: cut, w: 0, tpl: 5, phase: 'deficit', E: E175, opt };
  const today = (day, extra, w) => P.sessionToday(Object.assign({}, base, { day, w: w || 0 }, extra || {}));
  const ln = (it) => it.lines.map((l) => [l.n, l.reps, l.rpe, l.load]);
  const item = (s, exId) => s.items.find((it) => it.exId === exId);
  const plain = P.weekSessions(base).find((s) => s.day === 'Sam');
  eq('T15 readiness Orange sur le squat Lourd prévu à 3 séries (ACC S1 en sèche) : top set −0,5 RPE, 1 back-off (2 séries)',
    [ln(item(plain, 'squat')), ln(item(today('Sam', { checkin: { note: 2 } }), 'squat'))], [[[1, 5, 7.5, 135], [2, 5, 6.5, 127.5]], [[1, 5, 7, 132.5], [1, 5, 6, 125]]]);
  eq('T51 note de forme 1 à 5 → Rouge, Orange, Normal, Normal, Vert + ; sans check-in : Normal, séance identique à celle de la semaine',
    [[1, 2, 3, 4, 5].map((n) => P.readiness({ note: n }).zone), today('Sam').zone, JSON.stringify(today('Sam').items.map(ln)) === JSON.stringify(plain.items.map(ln))],
    [['red', 'orange', 'normal', 'normal', 'green_plus'], 'normal', true]);
  eq('T51 option 5 questions : 4 partout → Vert + ; 3, 2, 3, 2, 3 → Normal, mais Orange en déficit agressif (seuils +0,25)',
    [P.readiness({ answers: [4, 4, 4, 4, 4] }).zone, P.readiness({ answers: [3, 2, 3, 2, 3] }).zone, P.readiness({ answers: [3, 2, 3, 2, 3] }, { aggressive: true }).zone], ['green_plus', 'normal', 'orange']);
  const r7a = P.readiness7([{ day: 1, note: 2 }, { day: 2, note: 2 }, { day: 3, note: 3 }], 6);
  const r7b = P.readiness7([{ day: 1, note: 2 }, { day: 2, note: 2 }, { day: 3, note: 2 }, { day: 4, note: 3 }], 6);
  eq('T51 F3 : notes 2, 2, 3 sur 7 jours → pas de signal ; 2, 2, 2, 3 → moyenne 2,25 → F3',
    [+r7a.toFixed(3), P.fatigueSignals({ readiness7: r7a }).F3, r7b, P.fatigueSignals({ readiness7: r7b }).F3], [-0.667, false, -0.75, true]);
  const green = today('Sam', { checkin: { note: 5 } });
  eq('T52 Vert + : squat 5 @ 8 à 137,5 kg, back-offs inchangées ; rien en déficit agressif, ni en S3 (déjà au plafond du bloc)',
    [ln(item(green, 'squat')), ln(item(today('Sam', { checkin: { note: 5 }, mods: { aggressive: true } }), 'squat'))[0], ln(item(today('Sam', { checkin: { note: 5 } }, 2), 'squat'))[0]],
    [[[1, 5, 8, 137.5], [2, 5, 6.5, 127.5]], [1, 5, 7, 132.5], [1, 5, 8.5, 140]]);
  const easier = today('Sam', { checkin: { note: 2 }, witness: { squat: 'easier' } });
  const harder = today('Sam', { checkin: { note: 5 }, witness: { squat: 'harder' } });
  eq('T53 série témoin à 90 % × 1 (122,5 kg pour un top set à 135 kg) ; « plus facile » avec une note de 2 → Normal et +2,5 % (137,5 kg, back-offs à 130 kg), le bench reste en Orange',
    [P.witnessSet({ load: 135 }, opt).load, ln(item(easier, 'squat')), item(easier, 'bench').zone, ln(item(easier, 'bench'))[0]], [122.5, [[1, 5, 7.5, 137.5], [2, 5, 6.5, 130]], 'orange', [1, 5, 7, 90]]);
  eq('T53 « plus dur » avec une note de 5 → effets Orange sur le squat, Vert + sur le bench ; « plus facile » au plafond du bloc (S3) → pas de bonus',
    [ln(item(harder, 'squat')), ln(item(harder, 'bench'))[0], ln(item(today('Sam', { witness: { squat: 'easier' } }, 2), 'squat'))[0]], [[[1, 5, 7, 132.5], [1, 5, 6, 125]], [1, 5, 8, 92.5], [1, 5, 8.5, 140]]);
  const red = today('Lun', { checkin: { note: 1 } });
  eq('T54 Rouge le lundi : −0,5 RPE et RPE 7 au plus (squat high-bar prévu à 7 → 6,5 à 112,5 kg, jamais moins prudent qu\'Orange), 2 séries, renforcement −1 série ; échange proposé avec la séance la plus légère (jeudi)',
    [ln(item(red, 'squat_hb')), red.acc.map((a) => a.sets), red.swap], [[[1, 7, 6.5, 112.5], [1, 7, 6, 107.5]], [1, 1], { day: 'Jeu', weight: 1, from: 4 }]);
  eq('T54 échange : mercredi → jeudi ; jeudi et samedi : aucune séance plus légère ensuite', ['Mer', 'Jeu', 'Sam'].map((d) => (today(d, { checkin: { note: 1 } }).swap || {}).day || null), ['Jeu', null, null]);
  const bo = { kind: 'backoff', n: 2, reps: 5, rpe: 6.5, load: 127.5 };
  eq('T55 arrêt des back-offs : « plus dur » → on continue ; « à la limite » (RPE 8,5) → arrêt, ou −5 % (120 kg) ; RPE 9,5 saisi → arrêt ; raté → arrêt ; douleur 4/10 → arrêt de l\'exercice',
    [P.backoffCheck(bo, { status: 'harder' }).action, [P.backoffCheck(bo, { status: 'harder', gap: 2 }).action, P.backoffCheck(bo, { status: 'harder', gap: 2 }).lighter], P.backoffCheck(bo, { rpe: 9.5 }).action, P.backoffCheck(bo, { status: 'failed' }).action, P.backoffCheck(bo, { pain: 4 }).action],
    ['continue', ['stop', 120], 'stop', 'stop', 'stop_exercise']);
  const p1 = P.painUpdate({}, { zone: 'shoulder', score: 5, exId: 'bench', day: 5 });
  const wk2 = P.weekSessions(Object.assign({}, base, { w: 1, pain: p1.state }));
  const at = (d, ex) => wk2.find((s) => s.day === d).items.find((it) => it.exId === ex);
  eq('T56 épaule à 5/10 au bench du samedi : en S2, bench remplacé par le bench prise serrée, RPE ≤ 7 et −1 série sur le bench (lundi 80 / 75 kg, samedi 85 / 80 kg, 2ct du mardi 82,5 / 77,5 kg)',
    [p1.stop, at('Lun', 'bench_close').replaces, ln(at('Lun', 'bench_close')), ln(at('Sam', 'bench_close')), ln(at('Mar', 'bench_2ct'))],
    [true, 'bench', [[1, 7, 7, 80], [1, 7, 6, 75]], [[1, 5, 7, 85], [1, 5, 6, 80]], [[1, 6, 7, 82.5], [1, 6, 6, 77.5]]]);
  let ps = P.painUpdate(p1.state, { zone: 'shoulder', score: 2, day: 8 }).state;
  ps = P.painUpdate(ps, { zone: 'shoulder', score: 2, day: 10 }).state;
  const capOn = (d) => { const c = P.painCaps(ps, d).lifts.bench; return c ? c.cap : null; };
  eq('T56 2 séances sous 3/10 (jours 8 et 10) → fin de la restriction ; retour par paliers : RPE ≤ 7,5, 8, 8,5 puis plus rien (INV-09)',
    [ps.shoulder.active, [10, 16, 17, 24, 31].map(capOn)], [false, [7.5, 7.5, 8, 8.5, null]]);
  const k2 = P.painUpdate(P.painUpdate({}, { zone: 'knee', score: 4, exId: 'squat', day: 5 }).state, { zone: 'knee', score: 4, exId: 'squat', day: 7 });
  eq('T56 F6 : 4/10 deux séances de suite ; consultation recommandée à 7/10 ou après 14 jours',
    [k2.F6, P.painUpdate({}, { zone: 'knee', score: 7, exId: 'squat', day: 5 }).consult, P.painUpdate(k2.state, { zone: 'knee', score: 5, exId: 'squat', day: 19 }).consult], [true, true, true]);
  const lb = (eq_) => P.painCaps(P.painUpdate({}, { zone: 'low_back', score: 5, exId: 'deadlift', day: 5 }).state, 6, eq_);
  eq('T56 matériel : genou → squat tempo (barre seule) ; bas du dos → deadlift sans substitut sans blocs, sur blocs s\'ils sont déclarés ; coude → triceps allégé',
    [P.substituteFor('squat', 'knee', []), P.substituteFor('squat_tempo', 'knee', []), P.substituteFor('squat_tempo', 'knee', ['ssb']), lb([]).lifts.deadlift.subs, lb(['blocks']).lifts.deadlift.subs, P.painCaps(P.painUpdate({}, { zone: 'elbow', score: 5, exId: 'bench', day: 5 }).state, 6).acc],
    ['squat_tempo', null, 'squat_ssb', {}, { deadlift: 'dl_blocks' }, { triceps: true }]);
  const line = P.loadingSlot('squat', 'heavy', { block: 'ACC', k: 1, L: 3 }, 'deficit', E175, opt)[0];
  const st0 = { E: E175, ratios: {}, prev: {}, lastComp: {} };
  const t1 = P.applyTopSet(st0, { exId: 'squat', line, status: 'easier', day: 1, technique: true });
  const t2 = P.applyTopSet(st0, { exId: 'squat', line, status: 'harder', day: 1, technique: true });
  const t3 = P.applyTopSet(t1.st, { exId: 'squat', line, status: 'as_planned', day: 9, technique: true });
  eq('T57 technique dégradée : « plus facile » ne fait pas monter l\'e1RM (170), « plus dur » le fait baisser (167,5) ; 2 fois en 14 jours → plafond RPE −0,5, gardé jusqu\'au début du bloc suivant',
    [t1.st.E.squat, +t2.st.E.squat.toFixed(1), P.techniqueCap(t3.st, 'squat', 10).cap, P.techniqueCap(t3.st, 'squat', 30, true, false).cap, P.techniqueCap(t3.st, 'squat', 30, true, true).cap], [170, 167.5, true, true, false]);
  eq('T57 plafond technique sur le squat : 5 @ 7 à 132,5 kg en ACC S1 (au lieu de 7,5 à 135 kg), le bench ne change pas ; pas de Vert + sur le squat',
    [ln(item(P.weekSessions(Object.assign({}, base, { mods: { techCap: { squat: true } } })).find((s) => s.day === 'Sam'), 'squat'))[0], ln(item(today('Sam', { checkin: { note: 5 }, mods: { techCap: { squat: true } } }), 'squat'))[0], ln(item(today('Sam', { checkin: { note: 5 }, mods: { techCap: { squat: true } } }), 'bench'))[0]],
    [[1, 5, 7, 132.5], [1, 5, 7, 132.5], [1, 5, 8, 92.5]]);
  const f1 = P.applyTopSet(st0, { exId: 'squat', role: 'heavy', line, status: 'failed', repsDone: 3, day: 1 });
  const f2 = P.applyTopSet(f1.st, { exId: 'squat', role: 'heavy', line, status: 'failed', repsDone: 3, day: 8 });
  const f2cut = P.applyTopSet(f1.st, { exId: 'squat', role: 'heavy', line, status: 'failed', repsDone: 3, day: 8, failCut: true });
  eq('T58 échecs répétés (2 top sets ratés en 14 jours sur le squat Lourd) : indicateur technique ; e1RM 154,4 par le lissage (tendance), 150,6 avec l\'option −2,5 %, désactivée par défaut',
    [f2.repeatedFail, f2.st.tech.squat, +f2.st.E.squat.toFixed(1), +f2cut.st.E.squat.toFixed(1), P.RULES.failCut], [true, [8], 154.4, 150.6, false]);
}

// =====================================================================================================
// v0.6 · Lot 3 : décision hebdomadaire, deload réactif, fatigue par lift, cas limites (§12.2, §12.5, §12.6, §14)
// =====================================================================================================
{
  const cut = P.buildPlan({ goal: 'offseason', phase: 'deficit', level: 'intermediate' });
  const comp = P.buildPlan({ goal: 'comp16', phase: 'deficit', level: 'intermediate' });
  const chain3 = (pl) => pl.map((w) => (w.off ? 'OFF' : w.block === 'DELOAD' ? 'D' + (w.reactive ? 'r' : '') : w.peak ? w.peak : w.block[0] + w.k + '/' + w.L)
    + (w.control ? '*' : '') + (w.reprise ? '+' : '') + (w.firstReview ? '#' : '') + (w.deloadLifts ? '[' + w.deloadLifts.join(',') + ']' : '')).join(' ');
  const val = (pl) => P.validatePlan({ plan: pl, tpl: 5, phase: 'deficit', E: E175, opt }).errors.map((e) => e.id);
  const day = (pl, w, d) => P.weekSessions({ plan: pl, w, tpl: 5, phase: 'deficit', E: E175, opt }).find((s) => s.day === d);
  const ln = (it) => it.lines.map((l) => [l.n, l.reps, l.rpe == null ? null : l.rpe, l.load]);
  const top = (t, r, lift, failed) => ({ target: t, rpe: r, lift, failed: !!failed });

  // T59 : score 1 → RPE −0,5 sur Lourd, Volume et Modéré, jusqu'à la fin du bloc ; le bloc suivant repart sur la vague
  const s1 = P.fatigueSignals({ tops: [top(7.5, 8.5, 'squat'), top(7.5, 8.5, 'bench')] });
  const d1 = P.weeklyDecision({ plan: cut, w: 0, phase: 'deficit', sig: s1 });
  eq('T59 score 1 (F2 sur squat et bench) en ACC S1 : RPE −0,5 en S2 et S3 (squat du samedi 5 @ 7,5 puis 5 @ 8), Technique inchangé, INT inchangée, plan valide',
    [P.fatigueScore(s1, 'deficit'), d1.action, d1.scale, d1.lift, ln(day(d1.plan, 1, 'Sam').items[0]), ln(day(d1.plan, 2, 'Sam').items[0])[0], ln(day(d1.plan, 1, 'Sam').items[2]),
      JSON.stringify(day(d1.plan, 4, 'Sam').items.map(ln)) === JSON.stringify(day(cut, 4, 'Sam').items.map(ln)), val(d1.plan)],
    [1, 'rpe', 4, null, [[1, 5, 7.5, 135], [2, 5, 6.5, 127.5]], [1, 5, 8, 137.5], ln(day(cut, 1, 'Sam').items[2]), true, []]);

  // T60 : score 2 → −1 série Volume/Modéré la semaine suivante seulement, et RPE −0,5 ; score ≥ 2 une 2e semaine → deload réactif
  const s2 = P.fatigueSignals({ tops: [top(7.5, 8.5, 'squat'), top(7.5, 8.5, 'bench')], e1rmChange14: { squat: -0.031, bench: -0.03 } });
  const d2 = P.weeklyDecision({ plan: cut, w: 0, phase: 'maintenance', sig: s2 });
  const sets = (s) => s.items.map((it) => it.lines.reduce((x, l) => x + l.n, 0));
  eq('T60 score 2 (F1 et F2, maintien) en S1 : S2 à −1 série Volume/Modéré (lundi 2+2, mardi 2), Lourd et Technique inchangés, squat high-bar à RPE 7 (7,5 − 0,5) ; S3 avec ses séries',
    [P.fatigueScore(s2, 'maintenance'), d2.action, sets(day(d2.plan, 1, 'Lun')), sets(day(d2.plan, 1, 'Mar')), sets(day(d2.plan, 1, 'Mer')), sets(day(d2.plan, 1, 'Sam')), sets(day(d2.plan, 2, 'Lun')), day(d2.plan, 1, 'Lun').items[0].lines[0].rpe],
    [2, 'rpe_sets', [2, 2], [2], [3, 2], [3, 3, 2], [3, 3], 7]);
  const d3 = P.weeklyDecision({ plan: d2.plan, w: 1, phase: 'maintenance', sig: s2, prevScore: 2 });
  eq('T60 score 2 deux semaines de suite → deload réactif ; le deload planifié de la semaine d\'après est avancé (l\'INT gagne la semaine), plan valide',
    [d3.action, d3.scale, chain3(d3.plan), val(d3.plan)], ['deload_advanced', 5, 'A1/2 A2/2 Dr I1/4 I2/4 I3/4 I4/4* D', []]);

  // T61 : score ≥ 3 → deload réactif. Sans compétition le plan s'allonge ; avec, la date ne bouge pas
  const s3 = P.fatigueSignals({ tops: [top(7.5, 10, 'squat', true), top(7.5, 10, 'bench', true), top(7.5, 9, 'deadlift')], e1rmChange14: { squat: -0.05 } });
  const d4 = P.weeklyDecision({ plan: cut, w: 0, phase: 'deficit', sig: s3 });
  const d5 = P.weeklyDecision({ plan: cut, w: 5, phase: 'deficit', sig: s3 });
  const dl = day(d5.plan, 6, 'Sam').items[0];
  eq('T61 score 4 : pas de deload réactif après 1 seule semaine de charge (RPE −0,5 et −1 série) ; en INT S2 : deload inséré avant le single de contrôle, plan de 9 semaines, squat 2 × 2 à 90 % de la charge de la S2 (3 @ 8)',
    [P.fatigueScore(s3, 'deficit'), d4.action, d4.blocked, d5.action, chain3(d5.plan), dl.lines[0].kind, dl.lines[0].n, dl.lines[0].reps, dl.lines[0].load, val(d5.plan)],
    [4, 'rpe_sets', 'deload_too_soon', 'reactive_deload', 'A1/3 A2/3 A3/3 D I1/3 I2/3 Dr I3/3* D', 'deload', 2, 2, P.roundLoad(0.9 * P.roundLoad(170 * P.pct(3, 8))), []]);
  const c1 = P.weeklyDecision({ plan: comp, w: 5, phase: 'deficit', sig: s3 });
  const c2 = P.weeklyDecision({ plan: comp, w: 9, phase: 'deficit', sig: s3 });
  const c3 = P.weeklyDecision({ plan: comp, w: 10, phase: 'deficit', sig: s3 });
  eq('T61 prépa de 16 semaines : TRANS S2 → deload avancé, l\'INT passe à 4 semaines ; INT S2 → le deload remplace l\'INT S3 ; INT S3 → semaines de pic inchangées ; 16 semaines, plans valides',
    [chain3(c1.plan), c1.plan.length, val(c1.plan), c2.action, chain3(c2.plan).split(' ').slice(8, 12).join(' '), c2.plan.length, val(c2.plan), c3.action],
    ['A1/3 A2/3 A3/3 D T1/2 T2/2 Dr I1/4 I2/4 I3/4 I4/4 R1 R2 R3 TAPER COMP', 16, [], 'deload_replaces', 'I1/3 I2/3 Dr R1', 16, [], 'peak_unchanged']);

  // T62 : fatigue d'un seul lift (§12.6) → réponse sur ce lift seulement
  const sq = P.fatigueSignals({ tops: [top(7.5, 10, 'squat', true), top(7.5, 10, 'squat', true), top(7.5, 7.5, 'bench')], e1rmChange14: { squat: -0.045 } });
  const d6 = P.weeklyDecision({ plan: cut, w: 1, phase: 'deficit', sig: sq });
  const w2 = P.weekSessions({ plan: d6.plan, w: 2, tpl: 5, phase: 'deficit', E: E175, opt });
  const w2n = P.weekSessions({ plan: cut, w: 2, tpl: 5, phase: 'deficit', E: E175, opt });
  const kinds = (ss) => ss.map((s) => s.items.map((it) => it.exId + ':' + it.lines[0].kind).join(',')).join(' ');
  const others = (ss) => JSON.stringify(ss.map((s) => s.items.filter((it) => it.lift !== 'squat').map(ln)));
  eq('T62 F1, F2 et F5 viennent du squat (score 4) : deload partiel du squat en S3 (tous ses créneaux en deload, samedi 2 × 3 à 122,5 kg), bench et deadlift inchangés, plan valide',
    [JSON.stringify(sq.lifts), P.fatigueTarget(sq), d6.action, d6.lift, chain3(d6.plan), kinds(w2), ln(w2[4].items[0]), others(w2) === others(w2n), val(d6.plan)],
    ['{"F1":["squat"],"F2":["squat"],"F5":["squat"]}', 'squat', 'partial_deload', 'squat', 'A1/3 A2/3 A3/3[squat] D I1/3 I2/3 I3/3* D',
      'squat_hb:deload,bench:top bench_2ct:top deadlift:top,squat_paused:deload bench_2ct:straight squat:deload,bench:top,dl_paused:straight', [[2, 3, null, 122.5]], true, []]);
  const b1 = P.fatigueSignals({ tops: [top(7.5, 9, 'bench'), top(7.5, 8.5, 'bench'), top(7.5, 7.5, 'squat')] });
  const d7 = P.weeklyDecision({ plan: cut, w: 0, phase: 'deficit', sig: b1 });
  const sys = P.fatigueSignals({ tops: [top(7.5, 9, 'bench')], readiness7: -1 });
  eq('T62 F2 du bench seul (score 1) : RPE −0,5 sur le bench seulement ; avec F3 (forme) en plus, la réponse touche tous les lifts',
    [P.fatigueTarget(b1), d7.action, JSON.stringify(d7.plan[1].rpeAdj), P.fatigueTarget(sys), JSON.stringify(P.weeklyDecision({ plan: cut, w: 0, phase: 'deficit', sig: sys }).plan[1].rpeAdj)],
    ['bench', 'rpe', '{"bench":-0.5}', null, '{"squat":-0.5,"bench":-0.5,"deadlift":-0.5}']);

  // T63 : cumul et limites des baisses de RPE ; F6 ; jamais de diet break ni de changement de phase
  let pl = cut;
  [0, 1].forEach((w) => { pl = P.weeklyDecision({ plan: pl, w, phase: 'deficit', sig: s1 }).plan; });
  const f6 = P.weeklyDecision({ plan: cut, w: 0, phase: 'deficit', sig: P.fatigueSignals({ pain: true, painLifts: ['bench'] }) });
  const keys = Object.keys(P.weeklyDecision({ plan: cut, w: 1, phase: 'deficit', sig: s3 }));
  eq('T63 deux scores 1 de suite : S2 à −0,5, S3 à −1 ; F6 (épaule) : substitution signalée, RPE −0,5 sur le bench ; aucune sortie ne parle de phase ni de diet break',
    [pl[1].rpeAdj.squat, pl[2].rpeAdj.squat, val(pl), f6.substitute, f6.lift, f6.action, keys.some((k) => /phase|diet/i.test(k))], [-0.5, -1, [], true, 'bench', 'rpe', false]);

  // T64 : séance manquée (§14)
  const ses5 = P.weekSessions({ plan: cut, w: 0, tpl: 5, phase: 'deficit', E: E175, opt });
  const ses3 = P.weekSessions({ plan: cut, w: 0, tpl: 3, phase: 'deficit', E: E175, opt });
  const ses4 = P.weekSessions({ plan: cut, w: 0, tpl: 4, phase: 'deficit', E: E175, opt });
  const m5 = P.missedSession(ses5, 'Mer'), m3 = P.missedSession(ses3, 'Lun'), m4 = P.missedSession(ses4, 'Jeu'), m5s = P.missedSession(ses5, 'Sam');
  const names = (s) => s.items.map((it) => it.exId + (it.movedFrom ? '<' + it.movedFrom : '')).join(',');
  const missPlan = cut.map((x, i) => (i === 0 ? Object.assign({}, x, { missed: ['Mer'] }) : x));
  eq('T64 séance manquée : 5 jours, mercredi → deadlift Lourd jeudi (pas samedi : squat Lourd, INV-07) ; 3 jours, lundi → squat Lourd vendredi à la place du squat high-bar ; 4 jours, jeudi et 5 jours, samedi → perdu ; plan valide',
    [JSON.stringify(m5.moved), names(m5.sessions[3]), m5.sessions[2].special, names(m3.sessions[2]), JSON.stringify(m4.lost), JSON.stringify(m5s.lost), names(day(missPlan, 0, 'Jeu')), val(missPlan)],
    ['[{"exId":"deadlift","lift":"deadlift","to":"Jeu","replaces":null}]', 'deadlift<Mer,bench_2ct', 'missed', 'bench,squat<Lun', '["deadlift"]', '["squat","bench"]', 'deadlift<Mer,bench_2ct', []]);

  // T65 : manque de temps (§14). v0.7 : la durée vient du déroulé réel (repos prescrits, échauffements générés)
  const ses = P.weekSessions({ plan: cut, w: 0, tpl: 5, phase: 'deficit', E: E175, opt, mods: { priorityLift: 'deadlift' } });
  const tm = { E: E175, opt }, r1 = (x) => Math.round(x * 10) / 10;
  const t45 = P.trimSession(ses[4], 45, tm), t30 = P.trimSession(ses[4], 30, tm), t20 = P.trimSession(ses[4], 20, tm), lun = P.trimSession(ses[0], 40, tm), mar = P.trimSession(ses[1], 20, tm);
  const shape = (t) => t.session.items.map((it) => it.exId + ':' + it.lines.map((l) => l.n + 'x' + l.reps).join('+')).join(' ');
  eq('T65 samedi (54 min) en 45 min : 1 série de dl pausé, 1 back-off de bench et 1 de squat en moins ; en 30 min : top sets de squat et de bench seuls (27 min) ; en 20 min : idem, ça ne tient pas',
    [ses.map((s) => r1(P.sessionMinutes(s, tm))), shape(t45), r1(t45.minutes), shape(t30), r1(t30.minutes), shape(t20), t20.fits],
    [[54.5, 34, 41.3, 28.5, 54], 'squat:1x5+1x5 bench:1x5+1x5 dl_paused:1x4', 44.1, 'squat:1x5 bench:1x5', 27, 'squat:1x5 bench:1x5', false]);
  eq('T65 lundi en 40 min : le renforcement d\'abord (leg curl, rowing), puis une back-off de bench ; mardi en 20 min : l\'optionnel d\'abord (oiseau, élévations, curl), puis le reste',
    [lun.cuts.map((c) => c.step + ':' + c.id), mar.cuts.map((c) => c.step + ':' + c.id), r1(mar.minutes)],
    [['accessory:leg_curl', 'accessory:row_chest', 'backoffs:bench'], ['optional_accessory:rear_delt', 'optional_accessory:lateral', 'optional_accessory:hammer', 'accessory:triceps'], 16.3]);

  // T66 : semaine perdue et absence (§14)
  const lw = [1, 2, 6].map((b) => P.lostWeek(cut, b, 'deficit'));
  eq('T66 semaine perdue : ACC S2 → semaine insérée, reprise ensuite ; ACC S3 (deload la semaine d\'après) → le deload est avancé ; INT S3 (single de contrôle) → le single est gardé, après la reprise ; e1RM × 0,97',
    [lw.map((r) => r.action), lw.map((r) => chain3(r.plan)), lw.map((r) => val(r.plan)), P.repriseE1rm(E175, 7).squat],
    [['off_inserted', 'deload_advanced', 'off_inserted'], ['A1/3 OFF A2/3+ A3/3 D I1/3 I2/3 I3/3* D', 'A1/2 A2/2 OFF I1/4 I2/4 I3/4 I4/4* D', 'A1/3 A2/3 A3/3 D I1/3 I2/3 OFF I3/3*+ D'], [[], [], []], 164.9]);
  const ab = P.absence({ plan: cut, at: 5, weeks: 2, phase: 'deficit' });
  const abc = P.absence({ plan: comp, at: 5, weeks: 3, phase: 'deficit' }), abx = P.absence({ plan: comp, at: 12, weeks: 2, phase: 'deficit' });
  eq('T66 absence de 2 semaines en INT S2 : INT relancée à sa semaine 1 après la reprise, bilan traité comme un premier, e1RM × 0,95 ; en prépa : re-planification à date fixe, peak express à 2 semaines',
    [ab.action, chain3(ab.plan), ab.firstReview, ab.factor, val(ab.plan), abc.action, chain3(abc.plan), abc.plan.length, val(abc.plan), abx.action, chain3(abx.plan).split(' ').slice(11).join(' ')],
    ['block_restarted', 'A1/3 A2/3 A3/3 D I1/3 OFF OFF I1/3+ I2/3 I3/3* D#', true, 0.95, [], 'replanned', 'A1/3 A2/3 A3/3 D T1/3 OFF OFF OFF I1/4+ I2/4 I3/4 I4/4 R2 R3 TAPER COMP', 16, [], 'peak_express', 'R1 OFF OFF TAPER COMP']);

  // T67 : compétition ajoutée ou déplacée, peak express (§14)
  const rp = [3, 6, 12].map((W) => P.replanComp({ plan: cut, at: 2, weeks: W, phase: 'deficit' }));
  eq('T67 compétition annoncée en ACC S3 : dans 3 semaines → peak express (RÉAL, Affûtage, Compét) ; dans 6 → INT puis pic ; dans 12 → deload d\'abord (5 semaines de charge sinon, INV-08) ; plans valides',
    [rp.map((r) => chain3(r.plan)), rp.map((r) => r.peakExpress), rp.map((r) => r.deloadFirst), rp.map((r) => val(r.plan))],
    [['A1/3 A2/3 R3 TAPER COMP', 'A1/3 A2/3 I1/2 I2/2 R2 R3 TAPER COMP', 'A1/3 A2/3 D T1/3 T2/3 T3/3 D I1/3 I2/3 I3/3 R2 R3 TAPER COMP'], [true, false, false], [false, false, true], [[], [], []]]);
}

// ---- v0.6, lot 4 : charges (§9.3, §9.5, §9.6, §9.7, §11.4, §11.5, §11.6)
{
  const cut = P.buildPlan({ goal: 'offseason', phase: 'deficit', level: 'intermediate' });
  const comp = P.buildPlan({ goal: 'comp16', phase: 'deficit', level: 'intermediate' });
  const val = (pl, o) => P.validatePlan({ plan: pl, tpl: 5, phase: 'deficit', E: E175, opt: o || opt }).errors.map((e) => e.id + ' S' + e.week + ' ' + e.msg);
  const wu = (w) => w.map((x) => [x.load, x.reps].concat(x.witness ? ['T'] : []));
  const ses = P.weekSessions({ plan: cut, w: 0, tpl: 5, phase: 'deficit', E: E175, opt });
  const it = (d, exId) => ses.find((s) => s.day === d).items.find((x) => x.exId === exId);
  const ctrl = { exId: 'squat', lift: 'squat', lines: P.loadingSlot('squat', 'heavy', { block: 'INT', k: 3, L: 3, control: true }, 'deficit', E175, opt) };
  const mock = P.weekSessions({ plan: comp, w: 12, tpl: 5, phase: 'deficit', E: E175, opt }).find((s) => s.day === 'Sam').items[0];
  eq('T68 échauffements : squat 135 kg (barre, 40 à 90 %, série témoin à 122,5 kg) ; deadlift 140 kg (60 kg au moins, sans barre à vide) ; DL pausé 115 kg en séries droites (rampe courte, v0.7 : 60, 70 puis 92,5 kg) ; single de contrôle 157,5 kg (+ 95 %), même lift déjà échauffé (dès 55 %) ; bench 50 kg (40 % fusionné avec la barre) ; mock (+ 95 %) ; plans valides (INV-03)',
    [wu(P.warmup(it('Sam', 'squat'), { E: E175, opt })), P.witnessSet(it('Sam', 'squat').lines[0], opt).load, wu(P.warmup(it('Mer', 'deadlift'), { E: E175, opt })), wu(P.warmup(it('Sam', 'dl_paused'), { E: E175, opt })),
      wu(P.warmup(ctrl, { E: E175, opt })), wu(P.warmup(ctrl, { E: E175, opt, warm: true })),
      wu(P.warmup({ exId: 'bench', lift: 'bench', lines: [{ kind: 'top', n: 1, reps: 5, rpe: 7, load: 50 }] }, { E: E175, opt })), wu(P.warmup(mock, { E: E175, opt })).slice(-3), val(cut), val(comp)],
    [[[20, 8], [55, 5], [75, 3], [95, 2], [107.5, 1], [122.5, 1, 'T']], 122.5, [[60, 5], [77.5, 3], [97.5, 2], [112.5, 1], [125, 1, 'T']], [[60, 5], [70, 3], [92.5, 2]],
      [[20, 8], [62.5, 5], [87.5, 3], [110, 2], [125, 1], [142.5, 1, 'T'], [150, 1]], [[87.5, 3], [110, 2], [125, 1], [142.5, 1, 'T'], [150, 1]],
      [[20, 8], [27.5, 3], [35, 2], [40, 1], [45, 1, 'T']], [[122.5, 1], [137.5, 1, 'T'], [145, 1]], [], []]);

  // T69 : incrément par lift (§9.5)
  const oi = { inc: { squat: 2.5, bench: 1, deadlift: 2.5 }, buffer: 0.02, delta: 1 };
  const sI = P.weekSessions({ plan: cut, w: 0, tpl: 5, phase: 'deficit', E: E175, opt: oi });
  const lds = (ss, d, exId) => ss.find((s) => s.day === d).items.find((x) => x.exId === exId).lines.map((l) => l.load);
  let thrown = false; try { P.incOf(null, oi); } catch (e) { thrown = true; }
  eq('T69 incrément de 1 kg au bench, 2,5 kg ailleurs : bench du samedi 92 puis 87 kg (92,5 puis 87,5), 2ct du jeudi 86 kg, ouverture 102,5 kg (essais au multiple de 2,5 kg, règle IPF, v0.6 lot 6) ; squat inchangé ; échauffements au kilo ; plans valides ; un incrément par lift sans lift → erreur',
    [lds(sI, 'Sam', 'bench'), lds(sI, 'Jeu', 'bench_2ct'), P.attempts(E175, 'deficit', oi).bench.opener, lds(sI, 'Sam', 'squat'), P.warmup(sI[4].items[1], { E: E175, opt: oi }).map((x) => x.load), val(cut, oi), val(comp, oi), thrown],
    [[92, 87], [86], 102.5, [135, 127.5], [20, 37, 51, 64, 74, 83], [], [], true]);

  // T70 : buffer de fatigue appris (§9.3)
  const bo = it('Sam', 'squat').lines[1];
  let st = { E: Object.assign({}, E175), buffers: {} }; const seq = [];
  for (let i = 0; i < 5; i++) { st = P.applyBackoffs(st, { exId: 'squat', line: Object.assign({ rule: 1 }, bo), sets: [{ status: 'harder' }, { status: 'harder' }] }).st; seq.push(st.buffers.squat); }
  const boAt = (b) => P.loadingSlot('squat', 'heavy', cut[0], 'deficit', E175, Object.assign({}, opt, { buffers: { squat: b } }))[1].load;
  eq('T70 back-offs 2 × 5 @ 6,5 à 127,5 kg validées « plus dur » : buffer 3, 4, 5, 6 %, puis 6 % (plafond) ; « à la limite » : 4 % d\'un coup ; ✓ : 2 % ; back-off à −10 % (règle 3) : rien ; « plus facile » deux fois depuis 1 % : 0 ; back-offs 127,5 / 125 / 122,5 kg à 2, 4 et 6 % ; bench inchangé',
    [seq, P.learnBuffer(0.02, Object.assign({ rule: 1 }, bo), [{ status: 'harder', gap: 2 }]), P.learnBuffer(0.02, bo, [{ status: 'as_planned' }, { status: 'as_planned' }]),
      P.learnBuffer(0.02, Object.assign({ rule: 3 }, bo), [{ status: 'harder', gap: 2 }]), P.learnBuffer(0.01, bo, [{ status: 'easier' }, { status: 'easier' }]),
      [0.02, 0.04, 0.06].map(boAt), lds(P.weekSessions({ plan: cut, w: 0, tpl: 5, phase: 'deficit', E: E175, opt: Object.assign({}, opt, { buffers: { squat: 0.06 } }) }), 'Sam', 'bench')],
    [[0.03, 0.04, 0.05, 0.06, 0.06], 0.04, 0.02, 0.02, 0, [127.5, 125, 122.5], [92.5, 87.5]]);

  // T71 : séries droites (§11.4)
  const sp = it('Mer', 'squat_paused').lines[0];
  const st0 = { E: Object.assign({}, E175), ratios: {}, prev: {}, lastComp: { squat: 5 } };
  const a1 = P.applyStraightSet(st0, { exId: 'squat_paused', line: sp, status: 'easier', day: 9 });
  const a0 = P.applyStraightSet(Object.assign({}, st0, { lastComp: {} }), { exId: 'squat_paused', line: sp, status: 'easier', day: 9 });
  const a2 = P.applyStraightSet(a1.st, { exId: 'squat_paused', line: sp, status: 'easier', day: 16 });
  const aT = P.applyStraightSet(st0, { exId: 'squat_paused', line: sp, status: 'easier', day: 9, transfer: true });
  const next = P.weekSessions({ plan: cut, w: 0, tpl: 5, phase: 'deficit', E: E175, opt, ratios: a2.st.ratios });
  eq('T71 squat pausé 2 × 4 @ 6 à 115 kg « plus facile », squat mesuré 4 jours plus tôt : ratio 0,87 → 0,8736, E squat inchangé ; sans squat récent : rien ; 2e « plus facile » : tendance (α 0,6), 0,8778, créneau à 117,5 kg à la même semaine du bloc ; règle candidate : E squat 170,35 et ratio 0,8709 ; « comme prévu » : rien',
    [[sp.n, sp.reps, sp.rpe, sp.load], a1.mode, +a1.dV.toFixed(2), r4(a1.st.ratios.squat_paused), a1.st.E.squat, a0.mode, a0.st.ratios, a2.update.alpha, r4(a2.st.ratios.squat_paused), lds(next, 'Mer', 'squat_paused'),
      aT.mode, +aT.st.E.squat.toFixed(2), r4(aT.st.ratios.squat_paused), P.applyStraightSet(st0, { exId: 'squat_paused', line: sp, status: 'as_planned', day: 9 }).mode, P.RULES.straightTransfer],
    [[2, 4, 6, 115], 'ratio', 0.6, 0.8736, 170, 'none', {}, 0.6, 0.8778, [117.5], 'transfer+ratio', 170.35, 0.8709, 'none', false]);

  // T72 : courbe reps-% personnelle (§11.5)
  // Séries saisies en détail par un athlète de pente s, avec la table du moteur (s0 = 1) et un e1RM juste : chaque semaine,
  // bench 7 @ 7, 5 @ 7,5 et 3 @ 8 ; RPE réel = reps + 10 − (1 + (n − 1) / s)
  const gen = (sv, weeks) => [].concat.apply([], Array.from({ length: weeks }, (_, w) => [[7, 7], [5, 7.5], [3, 8]].map(([reps, target]) => {
    const n = reps + 10 - target;
    return { day: 7 * w + (reps === 7 ? 0 : reps === 5 ? 5 : 2), reps, target, rpe: reps + 10 - (1 + (n - 1) / sv) };
  })));
  const fits = [0.8, 1, 1.2].map((sv) => P.fitRpeCurve(gen(sv, 12), 1));
  const oneTap = gen(1.2, 12).map((x) => Object.assign({}, x, { rpe: x.target + Math.round(x.rpe - x.target) }));
  const benchSam = (sv) => P.loadingSlot('bench', 'heavy', cut[0], 'deficit', E175, Object.assign({}, opt, { curves: { bench: sv } })).map((l) => l.load);
  eq('T72 courbe : %(5 ; 8) = 81,1 % (s = 1), 78,1 % (s = 1,2), 84,2 % (s = 0,8) ; un single à RPE 10 reste à 100 % ; pente retrouvée sur 36 séries saisies : 0,8 / 1 / 1,2 (β = −0,25 / 0 / 0,167) ; 20 séries : rien ; écarts arrondis au RPE entier : s = 1,25 ; bench du samedi à s = 1,2 : 87,5 puis 82,5 kg ; à 0,8 : 95 puis 90 kg ; règle désactivée par défaut',
    [[1, 1.2, 0.8].map((sv) => r4(P.pct(5, 8, sv))), P.pct(1, 10, 1.3), fits.map((f) => f.s), fits.map((f) => r4(f.beta)), P.fitRpeCurve(gen(1.2, 6).slice(0, 20), 1), P.fitRpeCurve(oneTap, 1).s, benchSam(1.2), benchSam(0.8), P.RULES.rpeCurve],
    [[0.811, 0.7812, 0.8422], 1, [0.8, 1, 1.2], [-0.25, 0, 0.1667], null, 1.25, [87.5, 82.5], [95, 90], false]);

  // T19 et T73 : double progression du renforcement (§9.7)
  const accW1 = cut[0];
  const pu = P.accessoryFor('pullup', accW1, 'deficit', 99, {}, opt, { load: 0, target: 10 });
  const t19 = P.accessoryNext('pullup', { load: 0, target: 10 }, pu, { done: true }, opt);
  eq('T19 tractions lestées en ACC (6–10) : 2 × 10 au poids du corps, RIR 1–2 → +1,25 kg, retour à 6 reps', [pu.reps, t19.change, t19.state.load, t19.state.target], [[6, 10], 'load_up', 1.25, 6]);
  const rc = (s0) => P.accessoryFor('row_chest', accW1, 'deficit', 99, {}, opt, s0);
  let s1 = { load: 24, target: 10 }; const ladder = [];
  for (let i = 0; i < 4; i++) { const pr = rc(s1); const r = P.accessoryNext('row_chest', s1, pr, { done: true }, opt); ladder.push(pr.target + ' à ' + pr.load + ' → ' + r.change); s1 = r.state; }
  const tri = P.accessoryNext('triceps', { load: 8, target: 15 }, P.accessoryFor('triceps', accW1, 'deficit', 99, {}, opt, { load: 8, target: 15 }), { done: true }, opt);
  const intW = cut.find((w) => w.block === 'INT');
  const triInt = P.accessoryFor('triceps', intW, 'deficit', 99, {}, opt, { load: 9, target: 15 });
  const dlW = cut.find((w) => w.block === 'DELOAD');
  eq('T73 rowing haltères 24 kg (10–12) validé ✓ : 10, 11, 12 reps, puis 26 kg et 10 ; 12 et 9 reps → 22 kg (−5 %, au moins un pas) ; triceps à la poulie, 15 reps ✓ → cran 9 et 12 reps ; en INT (10–12) : 12 reps visées ; deload : rien ne change',
    [ladder, P.accessoryNext('row_chest', { load: 24, target: 11 }, rc({ load: 24, target: 11 }), { reps: [12, 9] }, opt).state, [tri.state.load, tri.state.target, P.ACC_UNIT.cable],
      [triInt.reps, triInt.target], P.accessoryNext('row_chest', s1, rc ? P.accessoryFor('row_chest', dlW, 'deficit', 99, {}, opt, s1) : null, { done: true }, opt).change],
    [['10 à 24 → reps_up', '11 à 24 → reps_up', '12 à 24 → load_up', '10 à 26 → reps_up'], { load: 22, target: 10, level: 0, top: null }, [9, 12, 'cran'], [[10, 12], 12], 'none']);

  // T74 : tractions sans lest (profil, §9.7)
  const ou = Object.assign({}, opt, { pullups: { weighted: false } });
  let ps = { target: 10 }; const pl = [];
  for (let i = 0; i < 4; i++) { const pr = P.accessoryFor('pullup', accW1, 'deficit', 99, {}, ou, ps); const r = P.accessoryNext('pullup', ps, pr, { done: true }, ou); pl.push(pr.name + ' ' + pr.reps.join('–') + ' : ' + pr.target + ' → ' + r.change); ps = r.state; }
  const below = P.accessoryNext('pullup', { target: 6 }, P.accessoryFor('pullup', accW1, 'deficit', 99, {}, ou, { target: 6 }), { reps: [4, 3] }, ou);
  const down = P.accessoryNext('pullup', { target: 6, level: 1 }, P.accessoryFor('pullup', accW1, 'deficit', 99, {}, ou, { target: 6, level: 1 }), { reps: [5, 4] }, ou);
  eq('T74 tractions sans lest : 10 reps ✓ → plage 6–11, puis 6–12, puis tempo (descente en 3 s) en 6–10 ; en INT : 6–10 (5–8 avec lest) ; deload : 5 reps, rien ne change ; 4 et 3 reps : 4 visées ; tempo à 5 et 4 reps : retour aux tractions, 10 visées',
    [pl, P.accessoryFor('pullup', intW, 'deficit', 99, {}, ou).reps, P.accessoryFor('pullup', intW, 'deficit', 99, {}, opt).reps, P.accessoryFor('pullup', dlW, 'deficit', 99, {}, ou).reps,
      [below.change, below.state.target], [down.change, down.state.level, down.state.target]],
    [['Tractions 6–10 : 10 → range_up', 'Tractions 6–11 : 11 → range_up', 'Tractions 6–12 : 12 → level_up', 'Tractions tempo (descente en 3 s) 6–10 : 6 → reps_up'],
      [6, 10], [5, 8], [5, 5], ['below_range', 4], ['level_down', 0, 10]]);

  // T75 : option VBT (§11.6)
  const pairs = Array.from({ length: 12 }, (_, i) => ({ day: 2 * i, rpe: 7 + (i % 4) * 0.5, v: 0.62 - 0.025 * (i % 4) }));
  const cal = P.vbtCalibrate(pairs);
  const hist = [0.55, 0.56, 0.54, 0.55].map((v) => ({ load: 92.5, reps: 5, v }));
  const tops = [{ target: 7.5, rpe: 7.5, lift: 'bench', slow: true }, { target: 7.5, rpe: 7.5, lift: 'bench', slow: true }];
  eq('T75 VBT : 8 couples → pas calibré ; 12 couples sur 22 jours, RPE 7 à 8,5 → calibré (−0,05 m/s par RPE) ; top set à 0,50 m/s pour 0,55 en moyenne → −9 %, plus lent ; 0,53 → non ; deux top sets de bench plus lents, validés « comme prévu » → F2 au bench ; back-off 16 % plus lente → arrêt, sans calibration → on continue',
    [P.vbtCalibrate(pairs.slice(0, 8)).ok, cal.ok, r4(cal.b), P.vbtSlow(hist, { load: 92.5, reps: 5, v: 0.5 }, cal).slow, r4(P.vbtSlow(hist, { load: 92.5, reps: 5, v: 0.5 }, cal).drop), P.vbtSlow(hist, { load: 92.5, reps: 5, v: 0.53 }, cal).slow,
      P.vbtSlow(hist, { load: 92.5, reps: 5, v: 0.5 }, { ok: false }).slow, [P.fatigueSignals({ tops }).F2, JSON.stringify(P.fatigueSignals({ tops }).lifts)], P.fatigueSignals({ tops: tops.map((t) => Object.assign({}, t, { slow: false })) }).F2,
      P.backoffCheck(bo, { status: 'as_planned', v: 0.42, v0: 0.5, calibrated: true }).reason, P.backoffCheck(bo, { status: 'as_planned', v: 0.42, v0: 0.5 }).action],
    [false, true, -0.05, true, 0.0909, false, false, [true, '{"F2":["bench"]}'], false, 'velocity', 'continue']);
}

// ---- v0.6, lot 5 : variantes, lift prioritaire, percentiles, point de blocage (§5.3, §5.5, §5.6, §6.4, §10.5)
{
  const plan = P.buildPlan({ goal: 'offseason', phase: 'deficit', level: 'intermediate' });
  const mar = (pl, w, variants) => P.weekSessions({ plan: pl, w, tpl: 5, phase: 'deficit', E: E175, opt, variants }).find((s) => s.day === 'Mar').items[0];
  const sat = (pl, w, variants) => P.weekSessions({ plan: pl, w, tpl: 5, phase: 'deficit', E: E175, opt, variants }).find((s) => s.day === 'Sam').items;
  const lines = (it) => it.lines.map((l) => [l.n, l.reps, l.rpe, l.load]);
  const moves = (r) => r.changes.map((c) => c.slot + ' : ' + c.from + ' → ' + c.to + ' (' + c.score + ')');
  const scores = (r) => r.scores.map((x) => x.score);

  // T18 : fin du cycle 1, intermédiaire, deadlift prioritaire, progression conforme → DL pausé remplacé par le DL en déficit
  const r1 = P.rotateVariants({ cycle: 1, tpl: 5, level: 'intermediate', priorityLift: 'deadlift', E0: E175, E1: { squat: 171.7, bench: 116.15, deadlift: 176.75 }, expected: 0.01 });
  const next = P.markNewVariants(plan, 0, r1.changes.map((c) => c.to));
  const t18s = sat(next, 0, r1.state.variants);
  eq('T18 complet : scores 1, 1, 1, 1 et 2 (DL pausé : 1 cycle en place + lift prioritaire) ; une seule rotation (quota intermédiaire) : DL pausé → DL en déficit, à partir du cycle 2 ; samedi S1 : 2 × 4 @ 6 (6 − 0,5, plancher 6) à 127,5 kg ; squat et bench du samedi inchangés ; sans variantes, le samedi reste au DL pausé (115 kg)',
    [scores(r1), moves(r1), r1.state.variants['dl_paused/technique'], r1.state.retired, t18s.map((it) => it.exId), lines(t18s[2]), t18s[2].slot, lines(t18s[0]), sat(plan, 0).map((it) => it.exId + (it.slot ? '*' : '')), lines(sat(plan, 0)[2])],
    [[1, 1, 1, 1, 2], ['dl_paused/technique : dl_paused → dl_deficit (2)'], { exId: 'dl_deficit', since: 2 }, { dl_paused: 1 }, ['squat', 'bench', 'dl_deficit'], [[2, 4, 6, 127.5]], 'dl_paused/technique', [[1, 5, 7.5, 135], [2, 5, 6.5, 127.5]], ['squat', 'bench', 'dl_paused'], [[2, 4, 6, 115]]]);

  // T76 : règles de la rotation (§5.6)
  const gains = { 'squat_hb/volume': 0.02, 'bench_2ct/medium': 0.006, 'squat_paused/technique': 0.03, 'bench_2ct/technique': 0.008, 'dl_paused/technique': 0.015 };
  const adv = P.rotateVariants({ cycle: 2, tpl: 5, level: 'advanced', gains, expected: 0.01 });
  const int = P.rotateVariants({ cycle: 2, tpl: 5, level: 'intermediate', gains, expected: 0.01 });
  const stag = P.rotateVariants({ cycle: 1, tpl: 5, level: 'intermediate', gains: { 'squat_paused/technique': 0 }, expected: 0.01 });
  const g2 = { 'squat_hb/volume': 0.02, 'bench_2ct/medium': 0.02, 'squat_paused/technique': 0.02, 'bench_2ct/technique': 0.02, 'dl_paused/technique': 0.012 };
  const c2 = P.rotateVariants({ state: r1.state, cycle: 2, tpl: 5, level: 'intermediate', priorityLift: 'deadlift', gains: g2, expected: 0.01 });
  const c3 = P.rotateVariants({ state: c2.state, cycle: 3, tpl: 5, level: 'intermediate', priorityLift: 'deadlift', gains: g2, expected: 0.01 });
  const prep = P.rotateVariants({ cycle: 1, tpl: 5, level: 'intermediate', priorityLift: 'deadlift', prep: true });
  const noSsb = P.rotateVariants({ cycle: 1, tpl: 5, level: 'intermediate', gains: { 'squat_hb/volume': 0 }, expected: 0.01 });
  const ssb = P.rotateVariants({ cycle: 1, tpl: 5, level: 'intermediate', gains: { 'squat_hb/volume': 0 }, expected: 0.01, equipment: ['ssb'] });
  const path = P.rotateVariants({ cycle: 1, tpl: 5, level: 'intermediate', weak: { bench: 'path' } });
  const tpl4 = P.rotateVariants({ state: { variants: { 'bench_2ct/technique': { exId: 'bench_3ct', since: 2 } } }, cycle: 2, tpl: 4, level: 'intermediate', gains: { 'squat_hb/volume': 0 }, expected: 0.01 });
  eq('T76 rotation : avancé, 5 créneaux à 2 points (2 cycles en place) → 2 rotations, les deux qui ont le moins progressé (bench Modéré 0,6 %, bench Technique 0,8 %) ; intermédiaire : 1 ; stagnation (0 % pour 1 % attendu) : +2 → squat pausé 2 s → 3 s ; DL en déficit retenu au cycle 2 (aucune variante libre : le DL pausé est retiré depuis 1 cycle, les blocs demandent du matériel), le quota passe au squat Volume ; retour du DL pausé au cycle 3 ; prépa : rien ; squat Volume sans SSB → tempo, avec SSB → SSB ; point faible « trajectoire » au bench : +1 et Larsen ; template 4 jours : 4 créneaux notés, le créneau absent garde son état',
    [moves(adv), moves(int), [scores(stag), moves(stag), stag.changes[0].reasons], [scores(c2), c2.scores[4].blocked, moves(c2)], [scores(c3), moves(c3), c3.state.retired], [prep.changes, prep.reason],
      [noSsb.changes[0].to, ssb.changes[0].to], [scores(path), moves(path), path.changes[0].targeted], [tpl4.scores.length, tpl4.state.variants['bench_2ct/technique'], moves(tpl4)]],
    [['bench_2ct/medium : bench_2ct → bench_close (2)', 'bench_2ct/technique : bench_2ct → bench_3ct (2)'], ['bench_2ct/medium : bench_2ct → bench_close (2)'],
      [[1, 1, 3, 1, 1], ['squat_paused/technique : squat_paused → squat_paused3 (3)'], ['en place depuis 1 cycle', 'stagnation']],
      [[2, 2, 2, 2, 2], true, ['squat_hb/volume : squat_hb → squat_tempo (2)']], [[1, 2, 2, 2, 3], ['dl_paused/technique : dl_deficit → dl_paused (3)'], { dl_paused: 1, squat_hb: 2, dl_deficit: 3 }], [[], 'prep'],
      ['squat_tempo', 'squat_ssb'], [[1, 2, 1, 1, 1], ['bench_2ct/medium : bench_2ct → bench_larsen (2)'], true], [4, { exId: 'bench_3ct', since: 2 }, ['squat_hb/volume : squat_hb → squat_tempo (4)']]]);

  // T77 : « Où ça a coincé ? » → point faible (§5.5, §10.5)
  const st = [{ day: 10, lift: 'deadlift', point: 'floor' }, { day: 20, lift: 'deadlift', point: 'floor' }, { day: 30, lift: 'deadlift', point: 'knees' }];
  const wp = (o) => { const x = P.weakPointOf('deadlift', o); return [x.point, x.source]; };
  eq('T77 point de blocage : décollage, décollage, genoux en 3 semaines → décollage du sol (2 sur 3) ; 2 réponses seulement : rien ; décollage, genoux, dos : rien (pas de majorité à 60 %) ; un point déclaré l\'emporte ; réponses de plus de 12 semaines : ignorées ; au bilan, le point faible oriente la rotation (DL pausé → déficit)',
    [wp({ sticking: st, day: 40 }), wp({ sticking: st.slice(0, 2), day: 40 }), wp({ sticking: st.slice(0, 2).concat([{ day: 30, lift: 'deadlift', point: 'back' }]).map((x, i) => i === 1 ? Object.assign({}, x, { point: 'knees' }) : x), day: 40 }),
      wp({ sticking: st, day: 40, declared: { deadlift: 'back' } }), wp({ sticking: st, day: 100 }), P.weakPoints({ sticking: st, day: 40 }),
      moves(P.rotateVariants({ cycle: 1, tpl: 5, level: 'intermediate', weak: P.weakPoints({ sticking: st, day: 40 }) }))],
    [['floor', 'sticking'], [null, null], [null, null], ['back', 'declared'], [null, null], { deadlift: 'floor' }, ['dl_paused/technique : dl_paused → dl_deficit (2)']]);

  // T78 : lift prioritaire détecté (§6.4)
  const crit = (r) => P.LIFTS.map((l) => r.candidates[l].map((c) => c.id).join('+'));
  const rv = { lifts: { squat: { dE: 0, expected: 0.01, below: true }, bench: { dE: 0.012, expected: 0.01, below: false }, deadlift: { dE: 0.01, expected: 0.01, below: false } } };
  const you = P.detectPriority({ E: E175, sex: 'M', bodyweight: 82.3 });
  const d180 = P.detectPriority({ E: { squat: 170, bench: 115, deadlift: 180 }, sex: 'M', bodyweight: 82.3 });
  const prog = P.detectPriority({ E: { squat: 180, bench: 99, deadlift: 198 }, sex: 'M', percentiles: { squat: 40, bench: 30, deadlift: 45 }, reviews: [rv, rv] });
  const one = P.detectPriority({ E: { squat: 180, bench: 99, deadlift: 198 }, sex: 'M', percentiles: { squat: 40, bench: 30, deadlift: 45 }, reviews: [rv] });
  const fem = P.detectPriority({ E: { squat: 100, bench: 55, deadlift: 115 }, sex: 'F' });
  eq('T78 lift prioritaire : S 170 / B 115 / D 175 à 82,3 kg → deadlift (D/S 1,03 sous 1,05 ; 6e percentile, 24 points sous les deux autres) ; D 180 → deadlift par le percentile seul (8e, 22 points) ; squat sous l\'attendu 2 bilans de suite contre B/S 0,55 → squat (la progression passe avant le ratio) ; 1 seul bilan → bench ; B/S 0,55 chez une femme : dans la plage, rien ; choix de l\'athlète : bench ; « aucun » : rien',
    [[you.lift, crit(you), Math.round(you.percentiles.deadlift)], [d180.lift, crit(d180)], [prog.lift, crit(prog), prog.ranked], [one.lift, crit(one)], [fem.lift, crit(fem)],
      P.detectPriority({ E: E175, sex: 'M', bodyweight: 82.3, chosen: 'bench' }).lift, P.detectPriority({ E: E175, sex: 'M', bodyweight: 82.3, chosen: 'none' }).lift],
    [['deadlift', ['', '', 'ratio+percentile'], 6], ['deadlift', ['', '', 'percentile']], ['squat', ['progress', 'ratio', ''], ['squat', 'bench']], ['bench', ['', 'ratio', '']], [null, ['', '', '']], 'bench', null]);

  // T79 : percentiles (§6.4). Valeurs relatives à la table, pour rester vraies quand elle est régénérée
  const row = P.PERCENTILES.M['83'];
  eq('T79 percentiles : la médiane de la catégorie → 50 ; à mi-chemin entre P25 et P50 → 37,5 ; sous P5 → 5 ; au-dessus de P99 → 99 ; 82,3 kg → −83 ; 83,5 kg → −93 ; 125 kg → 120+ ; femme 60 kg → −63 ; catégorie absente → rien ; total de l\'exemple sous la médiane',
    [P.percentileOf('squat', row.squat[3], 'M', '83'), P.percentileOf('squat', (row.squat[2] + row.squat[3]) / 2, 'M', '83'), P.percentileOf('bench', row.bench[0] - 10, 'M', '83'), P.percentileOf('deadlift', row.deadlift[7] + 10, 'M', '83'),
      P.weightClassOf(82.3, 'M'), P.weightClassOf(83.5, 'M'), P.weightClassOf(125, 'M'), P.weightClassOf(60, 'F'), P.percentileOf('squat', 150, 'M', '53'), P.liftPercentiles(E175, 'M', 82.3).total < 50],
    [50, 37.5, 5, 99, '83', '93', '120+', '63', null, true]);

  // T80 : pools filtrés par le matériel (§4.1, §5.6)
  const pool = (k, eqp) => P.poolFor(k, eqp).join(' ');
  eq('T80 pools : barre et disques → squat Volume high-bar et tempo, DL Technique pausé et déficit, squat Technique sans pin squat ; avec SSB, blocs et pins → tout ; mêmes créneaux dans les 3 templates (le bench Technique n\'existe qu\'à 5 jours) ; douleur au dos sur le DL en déficit sans blocs : pas de substitut',
    [pool('squat_hb/volume', []), pool('dl_paused/technique', []), pool('squat_paused/technique', []), pool('bench_2ct/medium', []),
      pool('squat_hb/volume', ['ssb', 'blocks', 'pins']), pool('dl_paused/technique', ['ssb', 'blocks', 'pins']), pool('bench_2ct/medium', ['pins']),
      [5, 4, 3].map((t) => P.variantSlotsOf(t).slice().sort().join(' ')), P.substituteFor('dl_deficit', 'low_back', [])],
    ['squat_hb squat_tempo', 'dl_paused dl_deficit', 'squat_paused squat_paused3 squat_tempo', 'bench_2ct bench_close bench_larsen bench_spoto',
      'squat_hb squat_ssb squat_tempo', 'dl_paused dl_deficit dl_blocks', 'bench_2ct bench_close bench_larsen bench_spoto bench_pin',
      ['bench_2ct/medium bench_2ct/technique dl_paused/technique squat_hb/volume squat_paused/technique', 'bench_2ct/medium dl_paused/technique squat_hb/volume squat_paused/technique', 'bench_2ct/medium dl_paused/technique squat_hb/volume squat_paused/technique'], null]);

  // T81 : variante nouvelle, RPE −0,5 pendant son premier bloc (§5.6)
  const v = { 'bench_2ct/medium': { exId: 'bench_close', since: 2 } };
  const p2 = P.markNewVariants(plan, 0, ['bench_close']);
  const val = (pl, t, vv) => P.validatePlan({ plan: pl, tpl: t, phase: 'deficit', E: E175, opt, variants: vv }).errors.length;
  eq('T81 bench prise serrée nouveau le mardi : top set 6 @ 6,5 / 7 / 7,5 en ACC (au lieu de 7 / 7,5 / 8), 80 / 82,5 / 82,5 kg (au lieu de 82,5 / 82,5 / 85) ; INT inchangé (7, 87,5 kg) ; semaines marquées : le premier bloc seulement ; plans valides avec variantes tournées et nouvelles, 3 templates',
    [[0, 1, 2].map((w) => mar(p2, w, v).lines[0].rpe), [0, 1, 2].map((w) => mar(p2, w, v).lines[0].load), [0, 1, 2].map((w) => mar(plan, w, v).lines[0].rpe), [0, 1, 2].map((w) => mar(plan, w, v).lines[0].load),
      [mar(p2, 4, v).lines[0].rpe, mar(p2, 4, v).lines[0].load], p2.map((w) => (w.newVariants ? 1 : 0)).join(''),
      [5, 4, 3].map((t) => val(P.markNewVariants(plan, 4, ['bench_close', 'dl_deficit', 'squat_tempo']), t, Object.assign({ 'dl_paused/technique': 'dl_deficit', 'squat_hb/volume': 'squat_tempo' }, v)))],
    [[6.5, 7, 7.5], [80, 82.5, 82.5], [7, 7.5, 8], [82.5, 82.5, 85], [7, 87.5], '11100000', [0, 0, 0]]);
}

// ---- v0.6, lot 6 : compétition (§13.2 à §13.5)
{
  const plS = P.attempts(E175, 'maintenance', opt).squat;   // ouverture 155, 2e 165, 3e 172,5
  const nx = (done, extra) => { const x = P.nextAttempt(Object.assign({ lift: 'squat', planned: plS, done, opt }, extra || {})); return x.pass ? 'passe' : x.load; };
  const open = (rpe) => [{ load: 155, made: true, rpe }];
  const two = (rpe) => [{ load: 155, made: true, rpe: 7 }, { load: 165, made: true, rpe }];
  // T12 et T13 : le tableau du §13.3
  eq('T12 2e essai en direct, ouverture à 155 kg (PM 171,7) : RPE 6,5 / 7 / 7,5 / 8 / 8,5 → 167,5 / 165 / 162,5 / 160 / 157,5 ; bornes : RPE 6 → 170 (2e planifié + 5), RPE 9 → 157,5 (ouverture + 2,5) ; ouverture ratée → 155 de nouveau ; sans RPE → le 2e planifié (165)',
    [[6.5, 7, 7.5, 8, 8.5].map((r) => nx(open(r))), nx(open(6)), nx(open(9)), nx([{ load: 155, made: false }]), nx([{ load: 155, made: true }])],
    [[167.5, 165, 162.5, 160, 157.5], 170, 157.5, 155, 165]);
  eq('T13 3e essai en direct, 2e à 165 kg, visé à RPE 9,5 : RPE 7,5 / 8 / 8,5 / 9 / 9,5 → 177,5 / 175 / 172,5 / 170 / on passe ; agressif (RPE 10) → 182,5 / 180 / 175 / 172,5 / 167,5 ; sans RPE → le 3e planifié (172,5) ; après 3 essais → fini',
    [[7.5, 8, 8.5, 9, 9.5].map((r) => nx(two(r))), [7.5, 8, 8.5, 9, 9.5].map((r) => nx(two(r), { aggressive: true })), nx([{ load: 155, made: true, rpe: 7 }, { load: 165, made: true }]),
      nx(two(8).concat([{ load: 175, made: true, rpe: 9 }]))],
    [[177.5, 175, 172.5, 170, 'passe'], [182.5, 180, 175, 172.5, 167.5], 172.5, 'passe']);

  // T82 : mock meet (§13.2), en sèche : ouverture 152,5, 2e plafonné à 162,5 (single @ 9)
  const attD = P.attempts(E175, 'deficit', opt);
  const mk = (done) => { const x = P.nextAttempt({ lift: 'squat', mode: 'mock', planned: attD.squat, done, opt }); return x.pass ? x.reason : x.load; };
  const mm = P.mockMeet({ E: Object.assign({}, E175) }, { squat: [{ load: 152.5, made: true, rpe: 7 }, { load: 162.5, made: true, rpe: 8 }, { load: 167.5, made: true, rpe: 9 }] }, 'deficit', opt);
  eq('T82 mock meet en sèche (E squat 170) : ouverture 152,5 ; à RPE 6 → 2e plafonné à 162,5 (single @ 9) ; ouverture à RPE 9 → pas de 2e ; 2e à RPE 8 → 3e à 167,5 (visé à RPE 9) ; 2e à RPE 8,5 → pas de 3e ; essai raté → arrêt ; 167,5 @ 9 → e1RM 170 → 173,2 (single de contrôle, α = 0,6), tentatives recalculées : 155 / 167,5 / 172,5 ; bench et deadlift non faits : inchangés',
    [mk([]), mk([{ load: 152.5, made: true, rpe: 6 }]), mk([{ load: 152.5, made: true, rpe: 9 }]), mk([{ load: 152.5, made: true, rpe: 7 }, { load: 162.5, made: true, rpe: 8 }]),
      mk([{ load: 152.5, made: true, rpe: 7 }, { load: 162.5, made: true, rpe: 8.5 }]), mk([{ load: 152.5, made: false }]),
      +mm.st.E.squat.toFixed(1), [mm.attempts.squat.opener, mm.attempts.squat.second, mm.attempts.squat.third], mm.st.E.bench, mm.st.E.deadlift],
    [152.5, 162.5, 'opener_hard', 167.5, 'second_hard', 'missed', 173.2, [155, 167.5, 172.5], 115, 175]);

  // T83 : contrôle de l'ouverture à J-7 (J-10 au deadlift)
  const co = (lift, op, d) => P.checkOpener({ lift, opener: op, done: d, opt }).opener;
  eq('T83 contrôle de l\'ouverture (152,5 kg) : RPE 7 et 7,5 → gardée ; RPE 8 → 150 (−2,5) ; RPE 9 → 142,5 (−5 %, arrondi vers le bas) ; ouverture du deadlift (157,5) ratée → 147,5 ; sans saisie → gardée',
    [co('squat', 152.5, { rpe: 7, made: true }), co('squat', 152.5, { rpe: 7.5, made: true }), co('squat', 152.5, { rpe: 8, made: true }), co('squat', 152.5, { rpe: 9, made: true }), co('deadlift', 157.5, { made: false }), co('bench', 102.5, {})],
    [152.5, 152.5, 150, 142.5, 147.5, 102.5]);

  // T84 : échauffement du jour J (§13.4)
  const mw = P.meetWarmup({ lift: 'squat', opener: 152.5, E: E175, opt, start: '10:00', before: 12 });
  const mw2 = P.meetWarmup({ lift: 'bench', opener: 102.5, E: E175, opt, at: '13:05' });
  eq('T84 échauffement du jour J : squat, ouverture 152,5 kg, groupe à 10 h, 12 athlètes avant → essai vers 10:12 ; barre à 09:40, puis 60, 85, 107,5, 122,5, 137,5 et 145 kg (95 %) à 10:04, 8 min avant l\'essai, un palier toutes les 4 min ; bench, essai à 13:05 : dernier palier 97,5 kg à 12:57',
    [mw.at, mw.sets.map((x) => x.load), mw.sets.map((x) => x.time), mw2.sets[mw2.sets.length - 1].load, mw2.sets[mw2.sets.length - 1].time],
    ['10:12', [20, 60, 85, 107.5, 122.5, 137.5, 145], ['09:40', '09:44', '09:48', '09:52', '09:56', '10:00', '10:04'], 97.5, '12:57']);

  // T85 : incrément des essais (règle IPF : multiples de 2,5 kg)
  const oi = { inc: { squat: 2.5, bench: 1, deadlift: 5 }, buffer: 0.02, delta: 1 };
  const comp = P.buildPlan({ goal: 'comp16', phase: 'maintenance', level: 'intermediate' });
  const aI = P.attempts(E175, 'maintenance', oi);
  eq('T85 incrément des essais : bench à 1 kg → essais au multiple de 2,5 (105 / 112,5 / 115), deadlift à 5 kg → au multiple de 5 (160 / 170 / 175, mock 165) ; prépa de 16 semaines valide avec ces incréments (INV-06 sur les essais)',
    [['squat', 'bench', 'deadlift'].map((l) => P.meetIncOf(l, oi)), [aI.bench.opener, aI.bench.second, aI.bench.third], [aI.deadlift.opener, aI.deadlift.second, aI.deadlift.third, aI.deadlift.mock2],
      P.validatePlan({ plan: comp, tpl: 5, phase: 'maintenance', E: E175, opt: oi }).errors.map((e) => e.id + ' S' + e.week + ' ' + e.msg)],
    [[2.5, 2.5, 5], [105, 112.5, 115], [160, 170, 175, 165], []]);

  // T86 : compétition d'entraînement (§13.5)
  const cut = P.buildPlan({ goal: 'offseason', phase: 'deficit', level: 'intermediate' });
  const comp16 = P.buildPlan({ goal: 'comp16', phase: 'deficit', level: 'intermediate' });
  const tm = P.trainingMeet({ plan: cut, w: 5, day: 'Sam', weeksToMain: null }).plan;
  const wsT = (pl, w) => P.weekSessions({ plan: pl, w, tpl: 5, phase: 'deficit', E: E175, opt });
  const sat = wsT(tm, 5).find((x) => x.day === 'Sam');
  const tmV = (pl) => P.validatePlan({ plan: pl, tpl: 5, phase: 'deficit', E: E175, opt }).errors.length;
  const tr = (rpe) => { const x = P.nextAttempt({ lift: 'squat', mode: 'training', planned: attD.squat, done: [{ load: 162.5, made: true, rpe }], opt }); return x.pass ? x.reason : x.load; };
  eq('T86 compétition d\'entraînement le samedi de la 2e semaine d\'INT, en sèche : ouvertures = 2es essais planifiés (162,5 / 110 / 167,5) ; séries au plancher le reste de la semaine : volume 73 → 52 (−29 %) ; semaine suivante inchangée ; 2e en direct visé à RPE 9 (ouverture à 8 → 167,5 ; à 9 → on s\'arrête) ; refusée dans les semaines du pic ; à 8 semaines ou plus de la principale, l\'athlète choisit ; à 6 semaines de la principale : plan valide',
    [sat.items.map((it) => it.lines[0].load), P.volumeOf(wsT(cut, 5)), P.volumeOf(wsT(tm, 5)), JSON.stringify(wsT(tm, 6)) === JSON.stringify(wsT(cut, 6)), [tr(8), tr(9)],
      P.trainingMeet({ plan: comp16, w: 12, weeksToMain: 4 }).refused, !!P.trainingMeet({ plan: comp16, w: 4, weeksToMain: 11 }).choice, tmV(tm), tmV(P.trainingMeet({ plan: comp16, w: 9, weeksToMain: 6 }).plan)],
    [[162.5, 110, 167.5], 73, 52, true, [167.5, 'opener_hard'], 'peak', true, 0, 0]);

  // T87 : test de max sur demande (§13.5)
  const off = P.buildPlan({ goal: 'offseason', phase: 'maintenance', level: 'intermediate' });
  const lbl = (pl) => pl.map((w) => (w.peak || w.block) + (w.homeTest ? '!' : '') + (w.cycleReview ? '*' : '')).join(' ');
  const h3 = P.planHomeTest({ plan: off, weeks: 3, phase: 'maintenance' }), h2 = P.planHomeTest({ plan: off, weeks: 2, phase: 'maintenance' });
  const hV = (pl, ph) => P.validatePlan({ plan: pl, tpl: 5, phase: ph || 'maintenance', E: E175, opt }).errors.map((e) => e.id + ' S' + e.week + ' ' + e.msg);
  eq('T87 test de max au maintien : après l\'INT, à la place de son deload (bilan de cycle gardé) : R3 → affûtage → test (3 semaines), ou affûtage → test (2) ; plans valides ; 3e essai visé à RPE 10 (2e à 165 @ 9 → 172,5) ; refusé en sèche agressive et pendant une prépa ; déconseillé en sèche',
    [lbl(h3.plan), lbl(h2.plan), hV(h3.plan), hV(h2.plan), nx(two(9), { mode: 'test' }),
      P.planHomeTest({ plan: cut, weeks: 3, phase: 'deficit', aggressive: true }).refused, P.planHomeTest({ plan: comp16, weeks: 3, phase: 'deficit' }).refused, P.planHomeTest({ plan: cut, weeks: 3, phase: 'deficit' }).warning],
    ['ACC ACC ACC ACC ACC DELOAD INT INT INT INT R3! TAPER! COMP!*', 'ACC ACC ACC ACC ACC DELOAD INT INT INT INT TAPER! COMP!*', [], [], 172.5, 'aggressive_deficit', 'prep', 'deficit']);

  // T88 : contrôles de compétition segmentés (un test de max au milieu d'une année, puis une prépa)
  const year = off.concat(P.buildPlan({ goal: 'comp16', phase: 'maintenance', level: 'intermediate' }));
  const yH = P.planHomeTest({ plan: year, weeks: 3, phase: 'maintenance' }).plan;
  const tIdx = yH.findIndex((w) => w.homeTest && w.block === 'TAPER');
  const broken = yH.slice(0, tIdx).concat(yH.slice(tIdx + 1));
  eq('T88 contrôles de compétition par semaine COMP : test de max en semaine 13 puis prépa de 16 semaines (29 semaines) valides ; sans son affûtage, le test de max perd ses ouvertures (INV-10 en semaine 12, la sienne) et la compétition principale reste valide',
    [yH.length, hV(yH), hV(broken).filter((e) => e.indexOf('INV-10') === 0)],
    [29, [], ['INV-10 S12 squat : pas de séance d\'ouverture', 'INV-10 S12 bench : pas de séance d\'ouverture', 'INV-10 S12 deadlift : pas de séance d\'ouverture']]);

  // T89 : réponse à l'affûtage apprise (option)
  const lt = P.learnTaper({ prev: 0.01, E: E175, done: { squat: [{ load: 170, made: true, rpe: 9.5 }], bench: [{ load: 115, made: true, rpe: 10 }], deadlift: [{ load: 177.5, made: true, rpe: 9.5 }] } });
  eq('T89 affûtage appris : 170 @ 9,5, 115 @ 10, 177,5 @ 9,5 pour un e1RM de fin de Réalisation 170 / 115 / 175 → gain observé 2,0 %, bonus 1 % → 1,15 % (α = 0,15) ; borné à 3 % et à 0 ; compétition en sèche → rien appris ; bonus de 2 % → PM squat 173,4, ouverture 157,5 ; en sèche → bonus 0',
    [+(100 * lt.obs).toFixed(1), +(100 * lt.bonus).toFixed(2), P.learnTaper({ prev: 0.03, E: E175, done: { squat: [{ load: 180, made: true, rpe: 10 }] } }).bonus,
      P.learnTaper({ prev: 0, E: E175, done: { squat: [{ load: 160, made: true, rpe: 10 }] } }).bonus, P.learnTaper({ prev: 0.01, E: E175, phase: 'deficit', done: { squat: [{ load: 180, made: true, rpe: 10 }] } }).bonus,
      P.attempts(E175, 'maintenance', Object.assign({}, opt, { taper: 0.02 })).squat.pm, P.attempts(E175, 'maintenance', Object.assign({}, opt, { taper: 0.02 })).squat.opener, P.attempts(E175, 'deficit', Object.assign({}, opt, { taper: 0.02 })).squat.pm],
    [2.0, 1.15, 0.03, 0, 0.01, 173.4, 157.5, 170]);

  // T90 : résultat d'une compétition ou d'un test de max
  const res = (ph, o) => P.meetResult({ E: Object.assign({}, E175) }, { squat: [{ load: 155, made: true, rpe: 7 }, { load: 165, made: true, rpe: 8.5 }, { load: 175, made: true, rpe: 10 }], bench: [{ load: 110, made: false }] }, ph, o || opt);
  eq('T90 résultat : 3e squat à 175 kg @ 10 au maintien → e1RM du jour 175, sans l\'affûtage (1 %) 173,3 → e1RM 170 → 172,0 (α = 0,6) ; en sèche (bonus 0) → 173,0 ; bonus appris de 2 % → 170,9 ; bench raté, deadlift non saisi : inchangés',
    [+res('maintenance').st.E.squat.toFixed(1), +res('maintenance').obs.squat.toFixed(1), +res('deficit').st.E.squat.toFixed(1), +res('maintenance', Object.assign({}, opt, { taper: 0.02 })).st.E.squat.toFixed(1), res('maintenance').st.E.bench, res('maintenance').st.E.deadlift],
    [172.0, 173.3, 173.0, 170.9, 115, 175]);
}

// ---- v0.6, lot 7 : incertitude de l'e1RM (filtre de Kalman), fiabilité du RPE, versionnage, journal réel (§11.9, §15.1)
{
  const r2 = (x, d) => +x.toFixed(d == null ? 2 : d);
  const top = { kind: 'top', n: 1, reps: 5, rpe: 8, load: 137.5 };
  // T91 : bruit d'une observation (écart type relatif de l'e1RM observé), 5 @ 8
  const nz = (status, gap, o) => r2(100 * P.obsNoise({ status, gap, line: top, repsDone: status === 'failed' ? 4 : null }, o), 2);
  eq('T91 bruit d\'observation à 5 @ 8 (% de l\'e1RM) : « comme prévu » 2,53 ; « plus facile » 1 → 2,29, 2 → 2,30, « 3 ou plus » → 3,60 ; « plus dur » 1 → 2,26, « à la limite » → 3,17 ; raté (4 reps) → 2,21 ; RPE peu fiable (ρ = 2) → 3,67, fiable (ρ = 0,5) → 2,14 ; pente de la table : 3,08 %/RPE à 5 @ 8, 4,07 à 1 @ 9',
    [nz('as_planned'), nz('easier', 1), nz('easier', 2), nz('easier', 3), nz('harder', 1), nz('harder', 2), nz('failed'), nz('as_planned', null, { rho: 2 }), nz('as_planned', null, { rho: 0.5 }), r2(100 * P.rpeSlope(5, 8), 2), r2(100 * P.rpeSlope(1, 9), 2)],
    [2.53, 2.29, 2.30, 3.60, 2.26, 3.17, 2.21, 3.67, 2.14, 3.08, 4.07]);

  // T92 : départ et prédiction
  const kf = P.kalmanInit(E175, { level: 'intermediate', phase: 'maintenance' });
  const kc = P.kalmanInit(E175, { level: 'intermediate', phase: 'maintenance', calib: true });
  let k52 = kf, kc10 = kc;
  for (let i = 0; i < 52; i++) k52 = P.kalmanPredict(k52, true);
  for (let i = 0; i < 10; i++) kc10 = P.kalmanPredict(kc10, true);
  const band = (k) => P.kalmanBand(k, 'squat');
  eq('T92 départ : squat 170 ± 5,1 kg (3 %), vitesse 0,2 %/semaine de charge ± 0,1 ; semaine de charge → 170,34 ± 5,11 (plafond de 3 %) ; semaine sans charge → 170 ; 52 semaines sans retour → toujours ± 3 % ; calibration ± 8 % (13,6 kg), qui ne peut que baisser ; sèche agressive → vitesse nulle (170)',
    [r2(band(kf).sd), r2(1000 * band(kf).g, 1), r2(1000 * band(kf).gSd, 1), r2(band(P.kalmanPredict(kf, true)).E), r2(band(P.kalmanPredict(kf, true)).sd), r2(band(P.kalmanPredict(kf, false)).E),
      r2(100 * band(k52).rel), r2(band(kc).sd), r2(100 * band(kc10).rel), r2(P.kalmanPredict(kf, true, { aggressive: true }).squat.E)],
    [5.1, 2, 1, 170.34, 5.11, 170, 3, 13.6, 8, 170]);

  // T93 : mise à jour par un top set de squat 137,5 × 5 @ 8 (e1RM 170 ± 5,1)
  const ob = (status, gap, repsDone, extra) => Object.assign({ exId: 'squat', line: top, status, gap, repsDone, obs: P.observeTopSet(top, status, repsDone, gap) }, extra || {});
  const ap = P.kalmanObserve(kf, ob('as_planned')), ez = P.kalmanObserve(kf, ob('easier', 1)), ez2 = P.kalmanObserve(kf, ob('easier', 2));
  const f1 = P.kalmanObserve(kf, ob('failed', null, 3, { prev: 'as_planned' })), f2 = P.kalmanObserve(kf, ob('failed', null, 3, { prev: 'failed' }));
  const varLine = Object.assign({}, top, { load: 115 });
  const vr = P.kalmanObserve(kf, { exId: 'squat_paused', line: varLine, status: 'easier', gap: 1, obs: P.observeTopSet(varLine, 'easier', null, 1), ratio: P.EXERCISES.squat_paused.ratio });
  eq('T93 « comme prévu » : e1RM inchangé (170), fourchette resserrée (± 3,28) ; « plus facile » (e1RM observé 174,9) → 173,11 (gain 0,63, contre α = 0,4 en v0.5) ; « 2 de plus » → 176,58 ; 7e « comme prévu » de suite → ignoré ; technique dégradée vers le haut → ignorée ; raté à 3 reps (−12 %) après un « comme prévu » → garde-fou, gain 0,15 → 166,87 ; confirmé par un raté précédent → gain 0,63 → 156,83 ; squat pausé 115 × 5 « plus facile » (ratio 0,87, 3 % d\'incertitude en plus) → 169,29, gain 0,39',
    [r2(ap.kf.squat.E), r2(band(ap.kf).sd), r2(ez.kf.squat.E), r2(ez.gain), r2(ez2.kf.squat.E), P.kalmanObserve(kf, ob('as_planned', null, null, { streak: 6 })).skipped,
      P.kalmanObserve(kf, ob('easier', 1, null, { technique: true })).skipped, r2(f1.kf.squat.E), r2(f1.gain), r2(f2.kf.squat.E), r2(f2.gain), r2(vr.kf.squat.E), r2(vr.gain)],
    [170, 3.28, 173.11, 0.63, 176.58, 'streak', 'technique', 166.87, 0.15, 156.83, 0.63, 169.29, 0.39]);

  // T94 : fiabilité du RPE (30 derniers top sets jugés)
  const mk = (nAp, nOther) => Array(nAp).fill('as_planned').concat(Array(nOther).fill('easier'));
  const rel = (xs) => { const x = P.rpeReliability(xs); return [x.enough, !!x.lazy, r2(x.rho)]; };
  eq('T94 fiabilité du RPE : 70 % de « comme prévu » → ρ = 1,05 (écart de saisie 0,52 RPE) ; 50 % → ρ = 1,99 ; 20 % → 2 (plafond) ; 100 % ou 97 % → trop régulier pour juger (ρ = 1) ; 15 top sets → pas assez ; les ratés ne comptent pas',
    [rel(mk(21, 9)), r2(P.rpeReliability(mk(21, 9)).sigma), rel(mk(15, 15)), rel(mk(6, 24)), rel(mk(30, 0)), rel(mk(29, 1)), rel(mk(10, 5)), rel(mk(21, 9).concat(Array(10).fill('failed')))],
    [[true, false, 1.05], 0.52, [true, false, 1.99], [true, false, 2], [true, true, 1], [true, true, 1], [false, false, 1], [true, false, 1.05]]);

  // T95 : mode auto (e1rmMode, applyTopSetKF)
  const vt = (status, gap, day) => ({ exId: 'squat', line: top, status, gap, kind: 'standard', day: day || 0 });
  const s0 = { E: Object.assign({}, E175), ratios: {}, prev: {}, lastComp: {} };
  const first = P.applyTopSetKF(s0, vt('easier', 1), { level: 'intermediate', phase: 'maintenance' });
  let s = s0;
  const modes = [], week = ['as_planned', 'easier', 'as_planned', 'as_planned', 'harder', 'as_planned', 'easier'];
  for (let k = 0; k < 3; k++) {
    if (k > 0) s = P.weekKF(s, { loading: true, level: 'intermediate', phase: 'maintenance' });
    week.forEach((x, i) => { const r = P.applyTopSetKF(s, vt(x, x === 'as_planned' ? null : 1, 7 * k + i), { level: 'intermediate', phase: 'maintenance' }); modes.push(r.mode); s = r.st; });
  }
  const s4 = P.weekKF(s, { loading: true, level: 'intermediate', phase: 'maintenance' });
  const nx = P.applyTopSetKF(s4, vt('easier', 1, 21), {});
  let lz = s0;
  for (let i = 0; i < 25; i++) lz = P.applyTopSetKF(lz, vt('as_planned', null, i), {}).st;
  const lzn = P.applyTopSetKF(lz, vt('easier', 1, 26), {});
  eq('T95 mode auto : 1er top set → règle v0.5 (171,97 comme applyTopSet), filtre recalé sur cet e1RM ; 3 semaines de 7 top sets (57 % de « comme prévu ») → le filtre prend la main au 21e ; e1RM 170,32 ± 1,3 en semaine 4, « plus facile » → 170,75 (gain 0,09 : le moteur est sûr de lui) ; 25 « comme prévu » → trop régulier, règle v0.5 (171,97) ; forcé (mode kalman) → filtre',
    [first.mode, r2(first.st.E.squat), r2(P.applyTopSet(s0, vt('easier', 1)).st.E.squat), r2(first.st.kf.squat.E), modes.indexOf('kalman') + 1, modes.filter((x) => x === 'kalman').length,
      r2(s4.E.squat), r2(band(s4.kf).sd, 1), nx.mode, r2(nx.st.E.squat), r2(nx.kalman.gain), P.e1rmMode(lz).reliability.lazy, lzn.mode, r2(lzn.st.E.squat), P.applyTopSetKF(lz, vt('easier', 1, 26), { mode: 'kalman' }).mode],
    ['v05', 171.97, 171.97, 171.97, 21, 1, 170.32, 1.3, 'kalman', 170.75, 0.09, true, 'v05', 171.97, 'kalman']);

  // T96 : passage à la semaine suivante (weekKF)
  const w1 = P.weekKF(s0, { loading: true, level: 'intermediate', phase: 'maintenance', multiplier: { squat: 1.5, bench: 1, deadlift: 1 } });
  const cut = P.weekKF(Object.assign({}, s, { E: Object.assign({}, s.E, { squat: s.E.squat * P.REPRISE.absence }) }), { loading: true, level: 'intermediate', phase: 'maintenance' });
  eq('T96 semaine suivante : mode v0.5 → dérive × multiplicateur du bilan (squat 170 × 1,003 = 170,51 ; bench 115,23), filtre recalé ; mode filtre → sa vitesse (0,2 %) ; passage en sèche → vitesse 0,1 % (0,099 : celle apprise, 0,199, moins 0,1) ; semaine sans charge → e1RM inchangé ; e1RM changé hors du filtre (absence : 169,98 × 0,95 = 161,48) → repris par le filtre, 161,80 ± 4,85 (3 %) la semaine suivante',
    [r2(w1.E.squat), r2(w1.E.bench), r2(w1.kf.squat.E), r2(P.weekKF(s, { loading: true, level: 'intermediate', phase: 'maintenance' }).E.squat / s.E.squat - 1, 4),
      r2(1000 * P.weekKF(s, { loading: true, level: 'intermediate', phase: 'deficit', prevPhase: 'maintenance' }).kf.squat.g, 2), r2(P.weekKF(s, { loading: false, level: 'intermediate', phase: 'maintenance' }).E.squat - s.E.squat, 6),
      r2(s.E.squat * P.REPRISE.absence), r2(cut.E.squat), r2(band(cut.kf).sd)],
    [170.51, 115.23, 170.51, 0.002, 0.99, 0, 161.48, 161.8, 4.85]);

  // T97 : projection à 10 semaines de charge, fourchette à 80 %
  const pj = P.kalmanProjection(kf, 10).squat;
  eq('T97 projection à 10 semaines de charge : 170 × 1,002¹⁰ = 173,4 kg, de 165,9 à 181,0 (80 %)', [r2(pj.mid, 1), r2(pj.low, 1), r2(pj.high, 1)], [173.4, 165.9, 181.0]);

  // T98 : versionnage
  const C = require('./calibrate.js');
  const jFile = JSON.parse(fs.readFileSync(path.join(__dirname, 'exemple-journal.json'), 'utf8'));
  const mixed = JSON.parse(JSON.stringify(jFile));
  mixed.sets.slice(0, 10).forEach((x) => { x.configVersion = '0.5.0'; });
  const cm = C.calibrate(mixed);
  eq('T98 versionnage : CONFIG_VERSION 0.8.0 ; chaque série du journal porte sa version ; calibrate groupe par version (10 séries en 0.5.0, 134 en 0.8.0)',
    [P.CONFIG_VERSION, jFile.sets.every((x) => x.configVersion === '0.8.0'), cm.counts.byVersion, Object.keys(cm.rpe.byVersion).sort()],
    ['0.8.0', true, { '0.5.0': 10, '0.8.0': 134 }, ['0.5.0', '0.8.0']]);

  // T99 : journal d'exemple et calibrate.js
  const S = require('./simulate.js');
  const ex = S.exampleJournal(), cr = C.calibrate(jFile);
  eq('T99 journal d\'exemple à jour (simulate.js --journal) ; calibrate rejoue exactement le moteur (e1RM de fin de la simulation) ; 72 top sets, biais de RPE +0,11, moyenne absolue 0,40 ; fiabilité ρ = 0,76 ; filtre aux commandes ; squat 170,3 ± 1,9 kg ; poids moyen 76,2 kg',
    [fs.readFileSync(path.join(__dirname, 'exemple-journal.json'), 'utf8') === S.journalText(ex.journal), P.LIFTS.every((l) => Math.abs(cr.endE[l] - ex.sim.endE[l]) < 1e-9),
      cr.counts.topSets, r2(cr.rpe.all.bias), r2(cr.rpe.all.abs), r2(cr.reliability.rho), cr.mode, r2(cr.kalman.squat.E, 1), r2(cr.kalman.squat.sd, 1), r2(cr.weight.avg7, 1)],
    [true, true, 72, 0.11, 0.40, 0.76, 'kalman', 170.3, 1.9, 76.2]);
}

// ---- v0.7 : repos prescrits (§9.8), durée et rythme (§14), rampe courte (§9.6), semaine de transition (§13.6)
{
  const cut = P.buildPlan({ goal: 'offseason', phase: 'deficit', level: 'intermediate' });
  const comp = P.buildPlan({ goal: 'comp16', phase: 'deficit', level: 'intermediate' });
  const o = { E: E175, opt }, r1 = (x) => Math.round(x * 10) / 10;
  const week = (pl, w, extra) => P.weekSessions(Object.assign({ plan: pl, w, tpl: 5, phase: 'deficit', E: E175, opt }, extra || {}));
  const day = (pl, w, d, extra) => week(pl, w, extra).find((s) => s.day === d);
  const val = (pl) => P.validatePlan({ plan: pl, tpl: 5, phase: 'deficit', E: E175, opt }).errors.map((e) => e.id + ' S' + e.week + ' ' + e.msg);

  // T100 : repos prescrits. Samedi d'ACC S3 en sèche : squat 1 × 5 @ 8,5 + 2 × 5 @ 7,5, bench idem, DL pausé 2 × 4 @ 6,5
  const sam = day(cut, 2, 'Sam'), sq = sam.items[0], bp = sam.items[1], dp = sam.items[2];
  const rest = (it, li, ctx) => P.restFor(it.lines[li], Object.assign({ lift: it.lift }, ctx || {}));
  eq('T100 repos après une série : top set @ 8,5 → 5 min au squat, 4 min au bench ; back-offs @ 7,5 → 3 min 30 et 3 min ; Technique @ 6,5 → 2 min 30 ; dernière série d\'un exercice → 2 min ; un top set noté « plus dur » (RPE 9,5 réel) garde 5 min, noté « plus facile » (RPE 7) → 3 min 30',
    [rest(sq, 0), rest(bp, 0), rest(sq, 1), rest(bp, 1), rest(dp, 0), rest(sq, 1, { last: true }), rest(sq, 0, { rpe: 9.5 }), rest(sq, 0, { rpe: 7 })],
    [300, 240, 210, 180, 150, 120, 300, 210]);
  const dl = day(cut, 3, 'Mer').items[0], op = day(comp, 14, 'Sam').items[0], mk = day(comp, 12, 'Sam').items[0], pc = day(comp, 15, 'Lun').items[0];
  eq('T100 deload et % de l\'ouverture → 2 min ; ouverture → 4 min (3 min 30 au bench), sa back-off sans RPE → 3 min ; essais d\'un mock → 10 min, comme en compétition (§13.2) ; renforcement : tractions et rowing 2 min, triceps 1 min 30, élévations 1 min, 1 min pour changer d\'exercice',
    [rest(dl, 0), rest(pc, 0), rest(op, 0), P.restFor(op.lines[0], { lift: 'bench' }), rest(op, 1), rest(mk, 0),
      ['pullup', 'row', 'triceps', 'lateral'].map((a) => P.restFor({ kind: 'accessory' }, { accId: a })), P.restFor({ kind: 'accessory' }, { accId: 'row', last: true })],
    [120, 120, 240, 210, 180, 600, [120, 120, 90, 60], 60]);
  const stp = P.sessionSteps(sam, o), wr = (i) => stp.filter((x) => x.item === i && x.kind === 'warmup').map((x) => x.rest);
  const ctrl = { day: 'Sam', items: [{ exId: 'squat', lift: 'squat', role: 'heavy', lines: P.loadingSlot('squat', 'heavy', { block: 'INT', k: 3, L: 3, control: true }, 'deficit', E175, opt) }], acc: [] };
  eq('T100 échauffement : 1 min sous 65 % de la 1re charge, 1 min 30 au-delà, 2 min 30 après la série témoin ; 2 min avant des séries droites ; 3 min après le palier à 95 % d\'un single lourd',
    [wr(0), wr(2), P.sessionSteps(ctrl, o).filter((x) => x.kind === 'warmup').map((x) => x.rest)],
    [[60, 60, 60, 90, 90, 150], [60, 60, 120], [60, 60, 60, 90, 90, 90, 180]]);
  const all = (k) => ['top', 'backoff', 'straight', 'deload', 'opener', 'mock'].map((kind) => [9, 8, 7, 6].map((rpe) => P.restFor({ kind, rpe }, { lift: 'squat', opt: { rest: k } })));
  eq('T100 réglage des repos : courts (× 0,8) et longs (× 1,2), arrondis à 15 s, dans les bornes de la famille (top set 3 à 6 min, back-off 2 à 4, série droite 2 à 3 min 30, deload 1 min 30 à 2 min 30, essais d\'un mock 8 à 12 min)',
    [all('short'), all('normal'), all('long')],
    [[[240, 195, 180, 180], [165, 165, 150, 150], [150, 150, 150, 120], [90, 90, 90, 90], [195, 195, 195, 195], [480, 480, 480, 480]],
      [[300, 240, 210, 210], [210, 210, 180, 180], [180, 180, 180, 150], [120, 120, 120, 120], [240, 240, 240, 240], [600, 600, 600, 600]],
      [[360, 285, 255, 255], [240, 240, 210, 210], [210, 210, 210, 180], [150, 150, 150, 150], [285, 285, 285, 285], [720, 720, 720, 720]]]);

  // T101 : déroulé et durée d'une séance
  const sum = (k) => stp.reduce((a, x) => a + x[k], 0);
  eq('T101 samedi d\'ACC S3 : 23 séries dans l\'ordre, dont 15 d\'échauffement ; 13 min 30 d\'exécution et 43 min de repos, soit 56 min 30 ; rien après la dernière série ; avec un rythme de 1,2 : 67,8 min ; repos courts : 47,5 min',
    [stp.length, stp.filter((x) => x.kind === 'warmup').length, sum('exec'), sum('rest'), r1(P.sessionMinutes(sam, o)), stp[stp.length - 1].rest,
      stp.slice(6, 9).map((x) => [x.kind, x.load, x.reps, x.rpe, x.exec, x.rest]), r1(P.sessionMinutes(sam, { E: E175, opt, pace: 1.2 })), r1(P.sessionMinutes(sam, { E: E175, opt: Object.assign({ rest: 'short' }, opt) }))],
    [23, 15, 812, 2580, 56.5, 0, [['top', 140, 5, 8.5, 40, 300], ['backoff', 132.5, 5, 7.5, 40, 210], ['backoff', 132.5, 5, 7.5, 40, 120]], 67.8, 47.5]);
  eq('T101 durées : semaine d\'ACC S3 en sèche ; deload ; mock meet (1 h 48, avec 10 min entre les essais) ; semaine de compétition',
    [week(cut, 2).map((s) => Math.round(P.sessionMinutes(s, o))), week(cut, 3).map((s) => Math.round(P.sessionMinutes(s, o))), Math.round(P.sessionMinutes(day(comp, 12, 'Sam'), o)),
      week(comp, 15).map((s) => (s.special ? s.special : Math.round(P.sessionMinutes(s, o))))],
    [[53, 35, 39, 28, 57], [28, 19, 24, 18, 32], 108, [23, 'rest', 28, 10, 'meet']]);

  // T102 : rythme appris
  let pace = 1;
  [66, 66, 66, 66, 66, 66, 66, 66].forEach((m) => { pace = P.learnPace(pace, 55, m); });
  eq('T102 rythme : une séance de 66 min estimée à 55 → 1,06, puis vers 1,2 ; une séance de 20 min ou de 3 h ne compte pas ; borné de 0,7 à 1,6',
    [r1(P.learnPace(1, 55, 66) * 100) / 100, Math.round(pace * 100) / 100, P.learnPace(1.1, 55, 20), P.learnPace(1.1, 55, 180), P.learnPace(null, 0, 60), Math.round(P.learnPace(1.6, 50, 120) * 100) / 100, Math.round(P.learnPace(0.7, 100, 51) * 100) / 100],
    [1.06, 1.19, 1.1, 1.1, 1, 1.6, 0.7]);

  // T103 : rampe d'échauffement courte pour les séries qui ne sont pas un top set
  const wu = (it, extra) => P.warmup(it, Object.assign({ E: E175, opt }, extra || {})).map((x) => [x.load, x.reps].concat(x.witness ? ['T'] : []));
  const jeu = day(cut, 0, 'Jeu').items[0], sp = day(cut, 0, 'Mer').items[1], dsq = day(cut, 3, 'Sam').items[0], r2dl = day(comp, 12, 'Mer').items[0];
  eq('T103 rampe courte : bench 2ct Technique 85 kg (barre, 35, 50, 67,5), squat pausé 115 kg, le même déjà échauffé (dès 60 %), squat en deload 125 kg, % de l\'ouverture ; doublé à 86 % de l\'e1RM en Réalisation : un palier à 90 % en plus ; top set inchangé (témoin)',
    [wu(jeu), wu(sp), wu(sp, { warm: true }), wu(dsq), wu(pc), wu(r2dl), wu(day(cut, 0, 'Mar').items[0])],
    [[[20, 8], [35, 5], [50, 3], [67.5, 2]], [[20, 8], [45, 5], [70, 3], [92.5, 2]], [[70, 3], [92.5, 2]], [[20, 8], [50, 5], [75, 3], [100, 2]], [[20, 8], [47.5, 5], [72.5, 3], [95, 2]],
      [[60, 5], [90, 3], [120, 2], [135, 1]], [[20, 8], [32.5, 5], [45, 3], [57.5, 2], [65, 1], [75, 1, 'T']]]);

  // T104 : semaine de transition après une compétition ou un test de max
  const next = P.buildPlan({ goal: 'offseason', phase: 'deficit', level: 'intermediate', afterMeet: true });
  const full = comp.concat(next);
  const lines = (s) => s.items.map((it) => it.exId + ':' + it.lines.map((l) => l.n + 'x' + l.reps + '@' + l.load).join('+')).join(' ');
  eq('T104 cycle qui suit une compétition : une semaine de transition au format deload, puis le cycle (9 semaines) ; ses séances sont celles du deload d\'ACC (2 × 3 à 90 % de la dernière semaine) ; sans afterMeet, rien ne change ; plan valide',
    [next.map((x) => x.block[0] + (x.post ? 't' : '')).join(' '), next[0], lines(week(next, 0)[4]), lines(week(next, 0)[4]) === lines(week(cut, 3)[4]), week(next, 0).map((s) => s.acc.map((a) => a.sets)),
      P.buildPlan({ goal: 'offseason', phase: 'deficit', level: 'intermediate' }).length, val(full), val(next)],
    ['Dt A A A D I I I D', { block: 'DELOAD', k: 1, L: 1, prevBlock: 'ACC', prevL: 3, post: true }, 'squat:2x3@125 bench:2x3@85 dl_paused:2x2@102.5', true, [[1, 1], [1, 1, 1, 1], [1], [1, 1, 1, 1], []], 8, [], []]);

  // T105 : renforcement, une coche par série
  const pr = P.accessoryFor('row_chest', { block: 'ACC', k: 1, L: 3 }, 'maintenance', 99, null, opt, { load: 24, target: 10 });
  const an = (res) => { const r = P.accessoryNext('row_chest', { load: 24, target: 10 }, pr, res, opt); return [r.change, r.state.load, r.state.target]; };
  eq('T105 rowing 3 × 10 à 24 kg : 3 séries cochées → comme ✓ (11 reps visées) ; 2 séries cochées → rien ne change ; aucune → rien ; le détail des reps l\'emporte sur les coches',
    [pr.sets, an({ sets: 3 }), an({ done: true }), an({ sets: 2 }), an({ sets: 0 }), an({ sets: 1, reps: [12, 12, 12] })],
    [3, ['reps_up', 24, 11], ['reps_up', 24, 11], ['partial', 24, 10], ['none', 24, 10], ['load_up', 26, 10]]);
}

// ---- v0.8 : vague des longues Accumulations (§7.3) et single lourd en Intensification (§7.6)
{
  const E175 = { squat: 170, bench: 115, deadlift: 175 };
  const wave = (block, L, phase, m) => Array.from({ length: L }, (x, i) => P.rpeFor('heavy', block, i + 1, L, phase, m));
  // T106 : la semaine répétée d'une longue Accumulation passe du bas de la vague au plateau, au maintien et en surplus
  eq('T106 vague du Lourd : maintien ACC5 7 · 7,5 · 8 · 8 · 8,5 (v0.7 : 7 · 7 · 7,5 · 8 · 8,5) ; surplus ACC6 7 · 7,5 · 8 · 8 · 8,5 · 9 ; Volume et Modéré à −0,5',
    [wave('ACC', 5, 'maintenance'), wave('ACC', 6, 'surplus'), [1, 2, 3, 4, 5].map((k) => P.rpeFor('volume', 'ACC', k, 5, 'maintenance'))],
    [[7, 7.5, 8, 8, 8.5], [7, 7.5, 8, 8, 8.5, 9], [6.5, 7, 7.5, 7.5, 8]]);
  eq('T106 inchangé : sèche ACC3 et ACC4, sèche agressive ACC4 (la semaine répétée reste en bas), maintien ACC4, surplus ACC5, TRANS5 au maintien, INT4 en sèche',
    [wave('ACC', 3, 'deficit'), wave('ACC', 4, 'deficit'), wave('ACC', 4, 'deficit', { aggressive: true }), wave('ACC', 4, 'maintenance'), wave('ACC', 5, 'surplus'),
      wave('TRANS', 5, 'maintenance'), wave('INT', 4, 'deficit')],
    [[7.5, 8, 8.5], [7, 7.5, 8, 8.5], [7, 7, 7.5, 8], [7, 7.5, 8, 8.5], [7, 7.5, 8, 8.5, 9], [7.5, 7.5, 8, 8.5, 9], [7.5, 7.5, 8, 8.5]]);
  eq('T106 technique dégradée au maintien (plafond 8) : le plateau descend à 7,5, deux semaines en trop → 7 · 7,5 · 7,5 · 7,5 · 8',
    wave('ACC', 5, 'maintenance', { techCap: true }), [7, 7.5, 7.5, 7.5, 8]);
  const sat = (phase, w, extra) => {
    const plan = P.buildPlan({ goal: 'offseason', phase, level: 'intermediate' });
    return P.weekSessions(Object.assign({ plan, w, tpl: 5, phase, E: E175, opt }, extra || {})).find((s) => s.day === 'Sam');
  };
  const fmt = (it) => it.lines.map((l) => l.n + 'x' + l.reps + '@' + l.rpe + ' ' + l.load).join(' / ');
  eq('T106 squat Lourd du maintien, S1 à S5 : 132,5 · 135 · 137,5 · 137,5 · 140 kg (v0.7 : 132,5 · 132,5 · 135 · 137,5 · 140), back-offs 3 × 5',
    [0, 1, 2, 3, 4].map((w) => fmt(sat('maintenance', w).items[0])),
    ['1x5@7 132.5 / 3x5@6 125', '1x5@7.5 135 / 3x5@6.5 127.5', '1x5@8 137.5 / 3x5@7 130', '1x5@8 137.5 / 3x5@7 130', '1x5@8.5 140 / 3x5@7.5 132.5']);

  // T107 : semaines à single lourd
  const flags = (o) => P.buildPlan(o).map((x) => (x.single ? 'S' : x.control ? 'C' : x.block[0])).join('');
  eq('T107 single lourd : la semaine 2 de l\'Intensification au maintien et en surplus (tous niveaux) ; jamais en sèche ni dans une prépa ; présent dans les cycles qui précèdent une prépa longue',
    [flags({ goal: 'offseason', phase: 'maintenance', level: 'intermediate' }), flags({ goal: 'offseason', phase: 'maintenance', level: 'advanced' }),
      flags({ goal: 'offseason', phase: 'surplus', level: 'intermediate' }), flags({ goal: 'offseason', phase: 'deficit', level: 'intermediate' }),
      flags({ goal: 'comp16', phase: 'maintenance', level: 'intermediate' }), flags({ goal: 'comp', weeks: 28, phase: 'maintenance', level: 'intermediate' })],
    ['AAAAADISICD', 'AAAADISICD', 'AAAAAADISICD', 'AAADIICD', 'AAADTTTDIIIRRRTC', 'AAAAADISICDAAAADTTTDIIIRRRTC']);
  eq('T107 samedi de la semaine à single (maintien, S8) : squat 1 @ 8 à 157,5 kg, top set 3 @ 8 à 147,5, 2 × 3 @ 7 à 140 ; bench 105, 100, 95 ; le deadlift pausé ne change pas ; mercredi : deadlift 162,5, 150, 142,5',
    [sat('maintenance', 7).items.map(fmt), fmt(P.weekSessions({ plan: P.buildPlan({ goal: 'offseason', phase: 'maintenance', level: 'intermediate' }), w: 7, tpl: 5, phase: 'maintenance', E: E175, opt }).find((s) => s.day === 'Mer').items[0])],
    [['1x1@8 157.5 / 1x3@8 147.5 / 2x3@7 140', '1x1@8 105 / 1x3@8 100 / 2x3@7 95', '2x3@6.5 120'], '1x1@8 162.5 / 1x3@8 150 / 2x3@7 142.5']);
  const sets = (it) => it.lines.reduce((a, l) => a + l.n, 0);
  eq('T107 INV-01 : 4 séries au maintien (3 une semaine normale) et 4 en surplus, où le single prend la place d\'une back-off ; lift prioritaire : sa série en plus va sur un autre créneau (squat 9 → 10 séries dans la semaine)',
    [sets(sat('maintenance', 7).items[0]), sets(sat('maintenance', 6).items[0]), sets(sat('surplus', 8).items[0]), sets(sat('surplus', 7).items[0]),
      fmt(sat('maintenance', 7, { mods: { priorityLift: 'squat' } }).items[0]),
      P.weeklySets(P.weekSessions({ plan: P.buildPlan({ goal: 'offseason', phase: 'maintenance', level: 'intermediate' }), w: 7, tpl: 5, phase: 'maintenance', E: E175, opt, mods: { priorityLift: 'squat' } })).squat],
    [4, 3, 4, 4, '1x1@8 157.5 / 1x3@8 147.5 / 2x3@7 140', 10]);

  // T108 : le single saute quand la semaine ou la séance est allégée, et rien ne le remplace
  const mPlan = P.buildPlan({ goal: 'offseason', phase: 'maintenance', level: 'intermediate' });
  const sq = (plan, extra) => P.weekSessions(Object.assign({ plan, w: 7, tpl: 5, phase: 'maintenance', E: E175, opt }, extra || {})).find((s) => s.day === 'Sam').items[0];
  const alt = (o) => mPlan.map((x, i) => (i === 7 ? Object.assign({}, x, o) : x));
  eq('T108 pas de single : RPE abaissé par la décision hebdomadaire, semaine chargée (séries au plancher), technique dégradée, vague de sèche ; le bench garde le sien quand seul le squat est visé',
    [fmt(sq(alt({ rpeAdj: { squat: -0.5 } }))), fmt(sq(alt({ busy: true }))), fmt(sq(mPlan, { mods: { techCap: { squat: true } } })), fmt(sq(alt({ wavePhase: 'deficit' }))),
      fmt(P.weekSessions({ plan: alt({ rpeAdj: { squat: -0.5 } }), w: 7, tpl: 5, phase: 'maintenance', E: E175, opt }).find((s) => s.day === 'Sam').items[1])],
    ['1x3@7.5 145 / 2x3@6.5 137.5', '1x3@8 147.5 / 1x3@7 140', '1x3@7.5 145 / 2x3@6.5 137.5', '1x3@7.5 145 / 2x3@6.5 137.5', '1x1@8 105 / 1x3@8 100 / 2x3@7 95']);
  const today = (o) => { const s = P.sessionToday(Object.assign({ plan: mPlan, w: 7, tpl: 5, phase: 'maintenance', E: E175, opt, day: 'Sam' }, o)); return [fmt(s.items[0]), !!s.items[0].singleDropped]; };
  eq('T108 séance du jour : note 2 (Orange) et note 1 (Rouge) retirent le single ; note 5 (Vert +) le monte à RPE 8,5 (160 kg) ; série témoin plus facile : +2,5 % (160 kg) ; plus dure : Orange, sans single',
    [today({ checkin: { note: 2 } }), today({ checkin: { note: 1 } }), today({ checkin: { note: 5 } }), today({ witness: { squat: 'easier' } }), today({ witness: { squat: 'harder' } })],
    [['1x3@7.5 145 / 1x3@6.5 137.5', true], ['1x3@7 142.5 / 1x3@6 135', true], ['1x1@8.5 160 / 1x3@8 147.5 / 2x3@7 140', false], ['1x1@8 160 / 1x3@8 147.5 / 2x3@7 140', false], ['1x3@7.5 145 / 1x3@6.5 137.5', true]]);
  const tr = (m) => { const t = P.trimSession(P.weekSessions({ plan: mPlan, w: 7, tpl: 5, phase: 'maintenance', E: E175, opt }).find((s) => s.day === 'Sam'), m, { E: E175, opt }); return [t.cuts.map((c) => c.step + ':' + c.id).join(' '), fmt(t.session.items[0])]; };
  eq('T108 manque de temps : le single saute après les séries Technique et avant les back-offs ; le top set n\'est jamais coupé',
    [P.sessionMinutes(P.weekSessions({ plan: mPlan, w: 7, tpl: 5, phase: 'maintenance', E: E175, opt }).find((s) => s.day === 'Sam'), { E: E175, opt }) > 60, tr(55), tr(20)],
    [true, ['technique_sets:dl_paused single:bench single:squat', '1x3@8 147.5 / 2x3@7 140'],
      ['technique_sets:dl_paused single:bench single:squat heavy_backoffs:bench heavy_backoffs:squat technique_slot:dl_paused', '1x3@8 147.5']]);

  // T109 : après le single, le top set et les back-offs repartent du single réel
  const it = sq(mPlan), o1 = P.optFor('squat', opt);
  const after = (st, gap, changed) => { const a = P.afterSingle(it.lines, P.observeTopSet(it.lines[0], st, null, gap), o1, changed); return [a.rule, a.top ? a.top.load : null, a.bo ? a.bo.n + 'x' + a.bo.load + (a.bo.optional ? '?' : '') : null]; };
  eq('T109 après un single à 157,5 kg : comme prévu → rien ne change ; plus facile (1 rep, 3 ou plus) → 152,5 puis 155 kg, sous le single ; plus dur → 142,5 kg et une back-off de moins ; à la limite → une seule série à −10 % (142,5 kg) ; raté → la même, au choix',
    [after('as_planned'), after('easier', 1), after('easier', 3), after('harder', 1), after('harder', 2), after('failed')],
    [[1, 147.5, '2x140'], [4, 152.5, '2x145'], [4, 155, '2x147.5'], [2, 142.5, '1x135'], [3, null, '1x142.5'], [5, null, '1x142.5?']]);
  const up = Object.assign({}, it.lines[0], { load: 160 });
  const a2 = P.afterSingle([up].concat(it.lines.slice(1)), P.observeTopSet(up, 'as_planned'), o1, true);
  eq('T109 single fait à 160 kg au lieu de 157,5, comme prévu : c\'est une mesure, le top set passe à 150 kg et les back-offs à 142,5',
    [a2.rule, a2.top.load, a2.bo.n, a2.bo.load], [1, 150, 2, 142.5]);

  // T110 : plans valides, et ta sèche ne change pas
  const errs = (phase, level, tpl) => P.validatePlan({ plan: P.buildPlan({ goal: 'offseason', phase, level }), tpl, phase, E: E175, opt, mods: { priorityLift: 'deadlift' } }).errors.length;
  eq('T110 cycles du maintien et du surplus valides (INV-01 à INV-09) dans les 3 templates ; aucune ligne « single lourd » dans un cycle de sèche',
    [[3, 4, 5].map((t) => errs('maintenance', 'intermediate', t) + errs('surplus', 'intermediate', t) + errs('maintenance', 'advanced', t)),
      P.buildPlan({ goal: 'offseason', phase: 'deficit', level: 'intermediate' }).some((wk, w, pl) => P.weekSessions({ plan: pl, w, tpl: 5, phase: 'deficit', E: E175, opt }).some((s) => s.items.some((x) => x.lines[0].lead)))],
    [[0, 0, 0], false]);
}

// ---- Plans
['deficit', 'maintenance', 'surplus'].forEach(ph => {
  ['offseason', 'comp16'].forEach(goal => {
    const pl = P.buildPlan({ goal, phase: ph, level: 'intermediate', calib: false });
    console.log(goal, ph, pl.length, 'sem. :', pl.map(w => w.block + (w.peak ? '(' + w.peak + ')' : '') + (w.control ? '*' : '')).join(' '));
  });
});
console.log(checks - fails + '/' + checks + ' vérifications OK');
process.exit(fails ? 1 : 0);
