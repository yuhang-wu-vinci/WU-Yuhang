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
eq('Tendance : 2e « plus facile » de suite → α 0,6', [P.updateE1rm(170, 175, 'easier', 'standard', 'easier').alpha, P.updateE1rm(170, 175, 'easier', 'standard', 'harder').alpha,
  P.updateE1rm(170, 175, 'easier', 'standard', 'as_planned').alpha, P.updateE1rm(170, 150, 'failed', 'standard', 'harder').alpha, P.updateE1rm(170, 150, 'failed', 'standard', null).alpha], [0.6, 0.4, 0.4, 0.4, 0.15]);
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

// ---- Plans
['deficit', 'maintenance', 'surplus'].forEach(ph => {
  ['offseason', 'comp16'].forEach(goal => {
    const pl = P.buildPlan({ goal, phase: ph, level: 'intermediate', calib: false });
    console.log(goal, ph, pl.length, 'sem. :', pl.map(w => w.block + (w.peak ? '(' + w.peak + ')' : '') + (w.control ? '*' : '')).join(' '));
  });
});
console.log(checks - fails + '/' + checks + ' vérifications OK');
process.exit(fails ? 1 : 0);
