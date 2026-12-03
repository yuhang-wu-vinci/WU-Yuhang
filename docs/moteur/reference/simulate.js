// Simulations de progression (§11.8) : des athlètes virtuels valident leurs top sets pendant un an.
// Le but n'est pas de prédire ta progression, mais de vérifier que le moteur SUIT ta progression réelle,
// quelle qu'elle soit, et de mesurer ce que coûte une validation paresseuse (« tout comme prévu »).
// Usage : node simulate.js
const P = require('./engine.js');

// ---------- Hasard reproductible
function rng(seed) {
  let a = seed >>> 0;
  return function () {
    a = (a + 0x6D2B79F5) >>> 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
function gauss(r) { let u = 0; while (u === 0) u = r(); return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * r()); }

// Nombre de reps possibles à une charge donnée (table RPE à RPE 10, interpolée)
const KEYS = Object.keys(P.RPE_TABLE).map(Number).sort((a, b) => a - b);
function repsMax(ratio) {
  const p = ratio * 100;
  if (p >= 100) return 1 - (p - 100) / 2.3;
  for (let i = 1; i < KEYS.length; i++) {
    const a = KEYS[i - 1], b = KEYS[i], pa = P.RPE_TABLE[a], pb = P.RPE_TABLE[b];
    if (p <= pa && p >= pb) return a + ((pa - p) / (pa - pb)) * (b - a);
  }
  return 15;
}

// Version v0.3 du modèle, pour comparaison : pas de tendance, pas d'apprentissage, pas de progression en déficit
const DRIFT_V03 = { intermediate: { deficit: 0, maintenance: 0.002, surplus: 0.003 } };

// Un plan d'un an : cycles off-season enchaînés, éventuellement avec un changement de phase
function yearPlan(phases) {
  const plan = [];
  phases.forEach(([phase, cycles]) => {
    for (let c = 0; c < cycles; c++) P.buildPlan({ goal: 'offseason', phase, level: 'intermediate' }).forEach((w) => plan.push(Object.assign({}, w, { phase })));
  });
  return plan;
}

// o : { plan, E0, truth: { factor (S0 = E0 × factor), rate: taux annuel par phase { deficit, maintenance, surplus } },
//       honest, engine: 'v04' | 'v03', newAthlete, seed, tpl, fatigue, dayNoise, rpeNoise }
function simulate(o) {
  const r = rng(o.seed);
  const tpl = o.tpl || 5, level = 'intermediate';
  const fat = o.fatigue == null ? 0.004 : o.fatigue;
  const dayNoise = o.dayNoise == null ? 0.015 : o.dayNoise;
  const rpeNoise = o.rpeNoise == null ? 0.5 : o.rpeNoise;
  const v04 = o.engine !== 'v03';
  const plan = o.plan.map((w) => Object.assign({}, w));
  if (o.newAthlete) { let c = 0; plan.forEach((w) => { if (c < 2 && P.isLoadingWeek(w)) { w.calib = true; c++; } }); }
  let E = Object.assign({}, o.E0);
  const S = {}; P.LIFTS.forEach((l) => { S[l] = o.E0[l] * (o.truth.factor || 1); });
  const S0 = Object.assign({}, S);
  const state = { multiplier: { squat: 1, bench: 1, deadlift: 1 }, volumeOffset: {}, rpeBonus: {} };
  const prev = {};
  let streak = 0, f = 0;
  let eRef = Object.assign({}, E), signals = 0, loadingInCycle = 0, predictions = 0;
  let feedback = { squat: 0, bench: 0, deadlift: 0 };
  const m = { n: 0, err: 0, absErr: 0, gap: 0, nGap: 0, easier: 0, harder: 0, failed: 0, asPlanned: 0, reviews: [], converged: null };
  for (let w = 0; w < plan.length; w++) {
    const wk = plan[w], phase = wk.phase;
    const rate = o.truth.rate[phase];
    P.LIFTS.forEach((l) => { S[l] *= Math.pow(1 + rate, 1 / 52); });
    // Fatigue : +0,4 % de capacité masquée par semaine de charge consécutive, effacée par le deload
    if (P.isLoadingWeek(wk) || wk.block === 'CALIB') { streak++; f = fat * (streak - 1); } else { streak = 0; f = 0; }
    // Prédiction du moteur au passage à la semaine
    if (w > 0 && P.isLoadingWeek(wk)) {
      predictions++;
      P.LIFTS.forEach((l) => {
        const g = v04 ? P.driftFor(level, phase, { multiplier: state.multiplier[l] }) : DRIFT_V03[level][phase];
        E[l] *= 1 + g;
      });
    }
    const mods = v04 ? { volumeOffset: state.volumeOffset, rpeBonus: state.rpeBonus } : {};
    const nDays = P.weekSessions({ plan, w, tpl, phase, E, mods }).length;
    let weekGap = 0, weekTops = 0, weekFails = 0;
    for (let d = 0; d < nDays; d++) {
      const ses = P.weekSessions({ plan, w, tpl, phase, E, mods })[d];
      const day = 1 + dayNoise * gauss(r);
      ses.items.forEach((it) => {
        const t = it.lines[0];
        if (t.kind !== 'top' && t.kind !== 'single') return;
        const ratio = P.EXERCISES[it.exId].ratio, l = it.lift;
        const capNoNoise = S[l] * (1 - f);
        const C = capNoNoise * ratio * day;
        const nMax = repsMax(t.load / C);
        let status, repsDone = null, trueRpe = null;
        if (nMax < t.reps) { status = 'failed'; repsDone = Math.max(0, Math.floor(nMax)); }
        else {
          trueRpe = Math.min(10, 10 - (nMax - t.reps));
          const perceived = trueRpe + rpeNoise * gauss(r);
          status = !o.honest ? 'as_planned' : perceived - t.rpe <= -0.75 ? 'easier' : perceived - t.rpe >= 0.75 ? 'harder' : 'as_planned';
        }
        // Mesures : écart de suivi (e1RM du moteur vs capacité du moment) et écart d'effort (RPE réel − RPE prévu)
        m.n++; const e = E[l] / capNoNoise - 1; m.err += e; m.absErr += Math.abs(e);
        if (trueRpe != null) { m.gap += trueRpe - t.rpe; m.nGap++; }
        m[status === 'as_planned' ? 'asPlanned' : status]++;
        // Le moteur ne voit que le geste : RPE implicite
        const implicit = P.implicitRpe(status, t.rpe);
        weekGap += implicit - t.rpe; weekTops++; if (status === 'failed') weekFails++;
        const obs = P.observeTopSet(t, status, repsDone);
        const kind = wk.calib ? 'calib' : t.kind === 'single' ? 'control' : 'standard';
        const u = P.updateE1rm(E[l], obs.e1rm / ratio, status, kind, v04 ? prev[l] : null);
        E[l] += (u.value - E[l]) * (ratio === 1 ? 1 : 0.5);
        prev[l] = status;
        if (status === 'easier' || status === 'harder') feedback[l]++;
      });
    }
    // Signaux de fatigue de la semaine visibles par le moteur : F2 (dérive du RPE) et F5 (échecs)
    if (P.isLoadingWeek(wk)) { loadingInCycle++; if ((weekTops && weekGap / weekTops >= 0.75) || weekFails >= 2) signals++; }
    // Convergence : première semaine où l'e1RM du moteur est à ±2 % de la capacité, sur les 3 lifts
    if (m.converged == null && P.LIFTS.every((l) => Math.abs(E[l] / (S[l] * (1 - f)) - 1) < 0.02)) m.converged = w + 1;
    // Bilan de cycle : du single de contrôle précédent (ou du départ) à celui de ce cycle
    if (wk.control) m.eControl = Object.assign({}, E);
    if (wk.cycleReview && v04) {
      const rev = P.cycleReview({ E0: eRef, E1: m.eControl, loadingWeeks: predictions, level, phase, fatigueIndex: signals / loadingInCycle, signals: feedback, state });
      state.multiplier = rev.multiplier; state.volumeOffset = rev.volumeOffset; state.rpeBonus = rev.rpeBonus;
      m.reviews.push({ week: w + 1, lifts: rev.lifts, multiplier: Object.assign({}, rev.multiplier) });
    }
    if (wk.cycleReview) { eRef = Object.assign({}, m.eControl); signals = 0; loadingInCycle = 0; predictions = 0; feedback = { squat: 0, bench: 0, deadlift: 0 }; }
    if (o.step && w + 1 === o.step.week) P.LIFTS.forEach((l) => { S[l] *= 1 + o.step.size; });
    if (o.step && w + 1 >= o.step.week && m.reconverged == null && P.LIFTS.every((l) => Math.abs(E[l] / (S[l] * (1 - f)) - 1) < 0.02)) m.reconverged = w + 1 - o.step.week;
  }
  return {
    weeks: plan.length,
    trackErr: m.err / m.n, absTrackErr: m.absErr / m.n,
    effortGap: m.gap / m.nGap,
    share: { easier: m.easier / m.n, asPlanned: m.asPlanned / m.n, harder: m.harder / m.n, failed: m.failed / m.n },
    gainTrue: P.LIFTS.reduce((a, l) => a + S[l] / S0[l] - 1, 0) / 3,
    gainEngine: P.LIFTS.reduce((a, l) => a + E[l] / o.E0[l] - 1, 0) / 3,
    endErr: P.LIFTS.reduce((a, l) => a + E[l] / S[l] - 1, 0) / 3,
    endE: E, endS: S, converged: m.converged, reconverged: m.reconverged,
    multiplier: v04 ? state.multiplier : null, offsets: v04 ? state.volumeOffset : null, reviews: m.reviews,
  };
}

// Moyenne de N simulations
function runScenario(o, N) {
  N = N || 300;
  const acc = { trackErr: 0, absTrackErr: 0, effortGap: 0, gainTrue: 0, gainEngine: 0, endErr: 0, easier: 0, asPlanned: 0, harder: 0, failed: 0, m: 0, converged: [], reconverged: [], endE: { squat: 0, bench: 0, deadlift: 0 } };
  for (let i = 0; i < N; i++) {
    const s = simulate(Object.assign({}, o, { seed: 1000 + i }));
    ['trackErr', 'absTrackErr', 'effortGap', 'gainTrue', 'gainEngine', 'endErr'].forEach((k) => { acc[k] += s[k] / N; });
    ['easier', 'asPlanned', 'harder', 'failed'].forEach((k) => { acc[k] += s.share[k] / N; });
    if (s.multiplier) acc.m += (s.multiplier.squat + s.multiplier.bench + s.multiplier.deadlift) / 3 / N;
    P.LIFTS.forEach((l) => { acc.endE[l] += s.endE[l] / N; });
    acc.converged.push(s.converged == null ? Infinity : s.converged);
    acc.reconverged.push(s.reconverged == null ? Infinity : s.reconverged);
  }
  const med = (a) => a.sort((x, y) => x - y)[Math.floor(a.length / 2)];
  acc.convergedMedian = med(acc.converged);
  acc.reconvergedMedian = o.step ? med(acc.reconverged) : null;
  delete acc.converged; delete acc.reconverged;
  return acc;
}

const E0 = { squat: 170, bench: 115, deadlift: 180 };
const MAINT_YEAR = yearPlan([['maintenance', 5]]);              // 5 cycles de 11 semaines = 55 semaines
const USER_YEAR = yearPlan([['deficit', 2], ['maintenance', 3]]); // 16 semaines de sèche, puis 33 au maintien
const rate = (x) => ({ deficit: x, maintenance: x, surplus: x });
const SCENARIOS = [
  { id: 'A1', group: 'A', label: 'Normal (+8 %/an)', o: { plan: MAINT_YEAR, truth: { rate: rate(0.08) }, honest: true } },
  { id: 'A2', group: 'A', label: 'Rapide (+16 %/an)', o: { plan: MAINT_YEAR, truth: { rate: rate(0.16) }, honest: true } },
  { id: 'A3', group: 'A', label: 'Lent (+4 %/an)', o: { plan: MAINT_YEAR, truth: { rate: rate(0.04) }, honest: true } },
  { id: 'A4', group: 'A', label: 'Stagnation (0 %/an)', o: { plan: MAINT_YEAR, truth: { rate: rate(0) }, honest: true } },
  { id: 'B1', group: 'B', label: 'Rapide (+16 %/an), tout « comme prévu »', o: { plan: MAINT_YEAR, truth: { rate: rate(0.16) }, honest: false } },
  { id: 'B2', group: 'B', label: 'Normal (+8 %/an), tout « comme prévu »', o: { plan: MAINT_YEAR, truth: { rate: rate(0.08) }, honest: false } },
  { id: 'B3', group: 'B', label: 'Stagnation (0 %/an), tout « comme prévu »', o: { plan: MAINT_YEAR, truth: { rate: rate(0) }, honest: false } },
  { id: 'C1', group: 'C', label: 'Ton cas : 16 sem. de sèche (+3 %/an) puis maintien (+8 %/an)', o: { plan: USER_YEAR, truth: { rate: { deficit: 0.03, maintenance: 0.08, surplus: 0.08 } }, honest: true } },
  { id: 'D1', group: 'D', label: 'e1RM de départ surestimé de 6 %, sans mode calibration', o: { plan: MAINT_YEAR, truth: { factor: 1 / 1.06, rate: rate(0.08) }, honest: true } },
  { id: 'D2', group: 'D', label: 'e1RM de départ surestimé de 6 %, avec mode calibration', o: { plan: MAINT_YEAR, truth: { factor: 1 / 1.06, rate: rate(0.08) }, honest: true, newAthlete: true } },
  { id: 'E1', group: 'E', label: 'Saut de force de +5 % en semaine 13 (fin de sèche, retour de forme)', o: { plan: MAINT_YEAR, truth: { rate: rate(0.08) }, honest: true, step: { week: 13, size: 0.05 } } },
  { id: 'E2', group: 'E', label: 'Baisse de force de −5 % en semaine 13 (maladie, manque de sommeil)', o: { plan: MAINT_YEAR, truth: { rate: rate(0.08) }, honest: true, step: { week: 13, size: -0.05 } } },
];

function runAll(N) {
  return SCENARIOS.map((sc) => {
    const base = Object.assign({ E0 }, sc.o);
    const v04 = runScenario(base, N);
    const v03 = sc.group !== 'B' ? runScenario(Object.assign({}, base, { engine: 'v03' }), N) : null;
    return { id: sc.id, group: sc.group, label: sc.label, weeks: sc.o.plan.length, v04, v03 };
  });
}

if (require.main === module) {
  const pc = (x) => (x * 100).toFixed(1) + ' %';
  const t0 = Date.now();
  runAll(200).forEach((s) => {
    const line = (k, v) => `${k} : suivi ${pc(v.trackErr)} (|${pc(v.absTrackErr)}|), effort ${v.effortGap.toFixed(2)} RPE, gain réel ${pc(v.gainTrue)} / moteur ${pc(v.gainEngine)}, fin ${pc(v.endErr)}, ` +
      `facile ${pc(v.easier)} prévu ${pc(v.asPlanned)} dur ${pc(v.harder)} raté ${pc(v.failed)}` + (v.m ? `, facteur ${v.m.toFixed(2)}` : '') + `, convergence S${v.convergedMedian}` + (v.reconvergedMedian != null ? `, recalage en ${v.reconvergedMedian} sem.` : '');
    console.log(`${s.id} ${s.label} (${s.weeks} sem.)\n   ${line('v0.4', s.v04)}` + (s.v03 ? `\n   ${line('v0.3', s.v03)}` : ''));
  });
  console.log(`(${((Date.now() - t0) / 1000).toFixed(1)} s)`);
}
module.exports = { simulate, runScenario, runAll, yearPlan, SCENARIOS, E0, repsMax };
