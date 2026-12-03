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
// du moteur, avec le deadlift prioritaire, le diet break de S4 et la prédiction de +0,1 % par semaine de charge en sèche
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
    const got = P.weekSessions({ plan, w, tpl: 5, phase: w === 3 ? 'maintenance' : 'deficit', E: Ew, opt, mods: { priorityLift: 'deadlift' } })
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

// ---- Plans
['deficit', 'maintenance', 'surplus'].forEach(ph => {
  ['offseason', 'comp16'].forEach(goal => {
    const pl = P.buildPlan({ goal, phase: ph, level: 'intermediate', calib: false });
    console.log(goal, ph, pl.length, 'sem. :', pl.map(w => w.block + (w.peak ? '(' + w.peak + ')' : '') + (w.control ? '*' : '')).join(' '));
  });
});
console.log(checks - fails + '/' + checks + ' vérifications OK');
process.exit(fails ? 1 : 0);
