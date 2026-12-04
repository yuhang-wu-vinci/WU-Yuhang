// Simulations de progression (§11.8) : des athlètes virtuels valident leurs top sets pendant un an.
// Le but n'est pas de prédire ta progression, mais de vérifier que le moteur SUIT ta progression réelle,
// quelle qu'elle soit, de mesurer ce que coûte une validation paresseuse (« tout comme prévu »), et de comparer
// la v0.5 du moteur à la v0.4 sur les mêmes athlètes (mêmes graines de hasard).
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

// Versions du moteur comparées.
// v0.5 : « de combien ? » après « plus facile » ou « plus dur », ratios des variantes appris, premier bilan sans apprentissage,
//        écart de plus de 8 % confirmé lissé avec l'α normal du cas.
// v0.4 : pas d'écart déclaré (toujours 1 RPE), variantes transférées à 50 % sur le lift, apprentissage dès le premier bilan,
//        écart de plus de 8 % confirmé ramené à α = 0,4.
const ENGINES = {
  v05: { gap: true, ratios: true, firstReview: true },
  v04: { gap: false, ratios: false, firstReview: false, legacyOutlier: true },
};
// Variantes suivies par les mesures « fin » : celles de la v0.5 (la v0.6 ajoute au moteur les autres variantes du §5.3,
// qui ne sont pas dans les templates : les inclure changerait les chiffres sans rien mesurer de plus)
const VARIANTS = ['squat_hb', 'squat_paused', 'bench_2ct', 'dl_paused', 'dl_deficit'];
const EARLY_WEEKS = 6;       // « début » : les 6 premières semaines de charge
const TOO_EASY = -1;         // semaine trop facile : RPE réel moyen des top sets au moins 1 sous le prévu

// Un plan d'un an : cycles off-season enchaînés, éventuellement avec un changement de phase
function yearPlan(phases) {
  const plan = [];
  phases.forEach(([phase, cycles]) => {
    for (let c = 0; c < cycles; c++) P.buildPlan({ goal: 'offseason', phase, level: 'intermediate' }).forEach((w) => plan.push(Object.assign({}, w, { phase })));
  });
  return plan;
}

// o : { plan, E0, truth: { factor (S0 = E0 × factor), rate: taux annuel par phase { deficit, maintenance, surplus },
//       ratios: vrais ratios des variantes { exId: ratio } (sinon ceux du moteur) },
//       honest, engine: 'v05' | 'v04', newAthlete, seed, tpl, fatigue, dayNoise, rpeNoise, step: { week, size },
//       rule: règles candidates de la v0.6 { failCut } (§11.8),
//       decisions: décision hebdomadaire de la v0.6 (§12.2, §12.6) appliquée au plan chaque fin de semaine,
//       spikes: pics de fatigue { p (probabilité par semaine de charge), size (capacité masquée), decay (reste après une
//               semaine), recover (reste après un deload), lift (un seul lift, sinon tous) } }
function simulate(o) {
  const r = rng(o.seed);
  const eng = ENGINES[o.engine || 'v05'];
  const tpl = o.tpl || 5, level = 'intermediate';
  const fat = o.fatigue == null ? 0.004 : o.fatigue;
  const dayNoise = o.dayNoise == null ? 0.015 : o.dayNoise;
  const rpeNoise = o.rpeNoise == null ? 0.5 : o.rpeNoise;
  let plan = o.plan.map((w) => Object.assign({}, w));
  if (o.newAthlete) { let c = 0; plan.forEach((w) => { if (c < 2 && P.isLoadingWeek(w)) { w.calib = true; c++; } }); }
  // v0.6 : fatigue par lift (le deload partiel n'efface que celle du lift), pics de fatigue tirés à part (un tirage par
  // semaine du calendrier : mêmes pics avec et sans décision hebdomadaire)
  const rS = rng((o.seed ^ 0x5bd1e995) >>> 0);
  const fL = { squat: 0, bench: 0, deadlift: 0 }, streakL = { squat: 0, bench: 0, deadlift: 0 }, spike = { squat: 0, bench: 0, deadlift: 0 };
  const capOf = (l) => S[l] * (1 - fL[l] - spike[l]);
  const eHist = [];
  let prevScore = 0;
  const dec = { rpe: 0, rpe_sets: 0, deload: 0, partial: 0, blocked: 0 };
  const trueRatio = (exId) => (o.truth.ratios && o.truth.ratios[exId] != null ? o.truth.ratios[exId] : P.EXERCISES[exId].ratio);
  let st = { E: Object.assign({}, o.E0), ratios: {}, prev: {}, lastComp: {} };
  const S = {}; P.LIFTS.forEach((l) => { S[l] = o.E0[l] * (o.truth.factor || 1); });
  const S0 = Object.assign({}, S);
  const state = { multiplier: { squat: 1, bench: 1, deadlift: 1 }, volumeOffset: {}, rpeBonus: {} };
  const nDays = P.TEMPLATES[tpl].days.length;
  let loadingSeen = 0, reviewsDone = 0;
  let eRef = Object.assign({}, st.E), signals = 0, loadingInCycle = 0, predictions = 0;
  let feedback = { squat: 0, bench: 0, deadlift: 0 };
  const m = {
    n: 0, err: 0, absErr: 0, gap: 0, nGap: 0, earlyGap: 0, nEarly: 0, nVar: 0, varErr: 0, grind: 0, over: 0,
    easier: 0, harder: 0, failed: 0, asPlanned: 0, tooEasy: 0, reviews: [], converged: null, mFirst: null,
  };
  for (let w = 0; w < plan.length; w++) {
    const wk = plan[w], phase = wk.phase;
    const rate = o.truth.rate[phase];
    P.LIFTS.forEach((l) => { S[l] *= Math.pow(1 + rate, 1 / 52); });
    // Fatigue : +0,4 % de capacité masquée par semaine de charge consécutive, effacée par le deload
    const loading = (P.isLoadingWeek(wk) || wk.block === 'CALIB') && !wk.off;
    P.LIFTS.forEach((l) => {
      const part = !!(wk.deloadLifts && wk.deloadLifts.indexOf(l) >= 0);
      if (loading && !part) streakL[l]++; else streakL[l] = 0;
      fL[l] = fat * Math.max(0, streakL[l] - 1);
      if (o.spikes) spike[l] *= loading && !part ? o.spikes.decay : o.spikes.recover;
    });
    if (o.spikes) { const x = rS(); if (loading && x < o.spikes.p) (o.spikes.lift ? [o.spikes.lift] : P.LIFTS).forEach((l) => { spike[l] += o.spikes.size; }); }
    if (P.isLoadingWeek(wk)) loadingSeen++;
    const early = P.isLoadingWeek(wk) && loadingSeen <= EARLY_WEEKS;
    // Prédiction du moteur au passage à la semaine
    if (w > 0 && P.isLoadingWeek(wk)) {
      predictions++;
      P.LIFTS.forEach((l) => { st.E[l] *= 1 + P.driftFor(level, phase, { multiplier: state.multiplier[l] }); });
    }
    const mods = { volumeOffset: state.volumeOffset, rpeBonus: state.rpeBonus };
    let weekGap = 0, weekTops = 0, weekFails = 0, weekTrue = 0, weekTrueN = 0;
    const weekList = [];
    for (let d = 0; d < nDays; d++) {
      // Les charges du jour sont calculées avec l'état du moteur du jour (les validations de la veille comptent)
      const ses = P.weekSessions({ plan, w, tpl, phase, E: st.E, mods, ratios: eng.ratios ? st.ratios : undefined })[d];
      const form = 1 + dayNoise * gauss(r);
      const day = 7 * w + P.DAY_INDEX[ses.day];
      ses.items.forEach((it) => {
        const t = it.lines[0];
        if (t.kind !== 'top' && t.kind !== 'single') return;
        const l = it.lift, tr = trueRatio(it.exId);
        const capNoNoise = capOf(l);
        const nMax = repsMax(t.load / (capNoNoise * tr * form));
        let status, repsDone = null, trueRpe = null, gap = null;
        if (nMax < t.reps) { status = 'failed'; repsDone = Math.max(0, Math.floor(nMax)); }
        else {
          trueRpe = Math.min(10, 10 - (nMax - t.reps));
          const dlt = trueRpe + rpeNoise * gauss(r) - t.rpe;   // ressenti − prévu
          status = !o.honest ? 'as_planned' : dlt <= -0.75 ? 'easier' : dlt >= 0.75 ? 'harder' : 'as_planned';
          // « De combien ? » : l'athlète choisit l'écart le plus proche de son ressenti
          if (eng.gap && status === 'easier') gap = Math.min(3, Math.max(1, Math.round(-dlt)));
          if (eng.gap && status === 'harder') gap = dlt >= 1.5 ? 2 : 1;
        }
        // Mesures : écart de suivi (e1RM du moteur vs capacité du moment), écart d'effort (RPE réel − RPE prévu),
        // erreur sur les variantes (e1RM de la variante vu par le moteur vs vraie capacité sur la variante)
        m.n++; const e = st.E[l] / capNoNoise - 1; m.err += e; m.absErr += Math.abs(e);
        if (it.exId !== l) { m.nVar++; m.varErr += Math.abs((st.E[l] * P.ratioOf(it.exId, st.ratios)) / (capNoNoise * tr) - 1); }
        if (trueRpe != null) {
          m.gap += trueRpe - t.rpe; m.nGap++;
          if (trueRpe - t.rpe > 0) m.over += trueRpe - t.rpe;
          if (trueRpe >= 9.5) m.grind++;
          if (early) { m.earlyGap += trueRpe - t.rpe; m.nEarly++; }
          weekTrue += trueRpe - t.rpe; weekTrueN++;
        }
        m[status === 'as_planned' ? 'asPlanned' : status]++;
        // Le moteur ne voit que le geste : RPE implicite
        weekGap += P.implicitRpe(status, t.rpe, gap) - t.rpe; weekTops++; if (status === 'failed') { weekFails++; m.grind++; }
        weekList.push({ target: t.rpe, rpe: P.implicitRpe(status, t.rpe, gap), lift: l, failed: status === 'failed' });
        const kind = wk.calib ? 'calib' : t.kind === 'single' ? 'control' : 'standard';
        // v0.4 : pas de données récentes sur le lift → la variante est toujours transférée à 50 % sur le lift
        const stIn = eng.ratios ? st : Object.assign({}, st, { lastComp: {} });
        st = P.applyTopSet(stIn, { exId: it.exId, role: it.role, line: t, status, repsDone, gap, kind, day, legacyOutlier: !!eng.legacyOutlier, failCut: !!(o.rule && o.rule.failCut) }).st;
        if (status === 'easier' || status === 'harder') feedback[l]++;
      });
    }
    // Signaux de fatigue de la semaine visibles par le moteur : F2 (dérive du RPE) et F5 (échecs)
    if (P.isLoadingWeek(wk)) {
      loadingInCycle++;
      if ((weekTops && weekGap / weekTops >= 0.75) || weekFails >= 2) signals++;
      if (weekTrueN && weekTrue / weekTrueN <= TOO_EASY) m.tooEasy++;
    }
    // Convergence : première semaine où l'e1RM du moteur est à ±2 % de la capacité, sur les 3 lifts
    if (m.converged == null && P.LIFTS.every((l) => Math.abs(st.E[l] / capOf(l) - 1) < 0.02)) m.converged = w + 1;
    // Bilan de cycle : du single de contrôle précédent (ou du départ) à celui de ce cycle
    if (wk.control) m.eControl = Object.assign({}, st.E);
    if (wk.cycleReview) {
      const first = eng.firstReview && reviewsDone === 0;
      const rev = P.cycleReview({ E0: eRef, E1: m.eControl, loadingWeeks: predictions, level, phase, fatigueIndex: signals / loadingInCycle, signals: feedback, state, first });
      state.multiplier = rev.multiplier; state.volumeOffset = rev.volumeOffset; state.rpeBonus = rev.rpeBonus;
      reviewsDone++;
      if (reviewsDone === 1) m.mFirst = P.LIFTS.reduce((a, l) => a + rev.multiplier[l], 0) / 3;
      m.reviews.push({ week: w + 1, lifts: rev.lifts, multiplier: Object.assign({}, rev.multiplier) });
      eRef = Object.assign({}, m.eControl); signals = 0; loadingInCycle = 0; predictions = 0; feedback = { squat: 0, bench: 0, deadlift: 0 };
    }
    if (o.step && w + 1 === o.step.week) P.LIFTS.forEach((l) => { S[l] *= 1 + o.step.size; });
    if (o.step && w + 1 >= o.step.week && m.reconverged == null && P.LIFTS.every((l) => Math.abs(st.E[l] / capOf(l) - 1) < 0.02)) m.reconverged = w + 1 - o.step.week;
    // v0.6 · Décision hebdomadaire (§12.2, §12.6) : signaux vus par le moteur (F1 sur 14 jours, F2, F5), puis le plan change
    eHist[w] = Object.assign({}, st.E);
    if (o.decisions) {
      const past = eHist[w - 2], e14 = {};
      if (past) P.LIFTS.forEach((l) => { e14[l] = st.E[l] / past[l] - 1; });
      const sig = P.fatigueSignals({ tops: weekList, e1rmChange14: past ? e14 : null }, level);
      const d = P.weeklyDecision({ plan, w, phase, sig, prevScore });
      prevScore = d.score;
      if (d.action === 'rpe' || d.action === 'rpe_sets') dec[d.action]++;
      else if (d.action === 'partial_deload') dec.partial++;
      else if (['reactive_deload', 'deload_advanced', 'deload_replaces'].indexOf(d.action) >= 0) dec.deload++;
      if (d.blocked) dec.blocked++;
      if (d.plan !== plan) { plan = d.plan; plan.forEach((x, i) => { if (!x.phase) x.phase = (plan[i - 1] || plan[i + 1]).phase; }); }
    }
  }
  const E = st.E;
  return {
    weeks: plan.length,
    trackErr: m.err / m.n, absTrackErr: m.absErr / m.n,
    effortGap: m.gap / m.nGap, earlyGap: m.nEarly ? m.earlyGap / m.nEarly : 0,
    varErr: m.nVar ? m.varErr / m.nVar : 0,
    endVarErr: VARIANTS.reduce((a, id) => a + Math.abs((E[P.EXERCISES[id].lift] * P.ratioOf(id, st.ratios)) / (S[P.EXERCISES[id].lift] * trueRatio(id)) - 1), 0) / VARIANTS.length,
    tooEasy: m.tooEasy,
    share: { easier: m.easier / m.n, asPlanned: m.asPlanned / m.n, harder: m.harder / m.n, failed: m.failed / m.n },
    gainTrue: P.LIFTS.reduce((a, l) => a + S[l] / S0[l] - 1, 0) / 3,
    gainEngine: P.LIFTS.reduce((a, l) => a + E[l] / o.E0[l] - 1, 0) / 3,
    endErr: P.LIFTS.reduce((a, l) => a + E[l] / S[l] - 1, 0) / 3,
    endE: E, endS: S, ratios: st.ratios, converged: m.converged, reconverged: m.reconverged,
    multiplier: state.multiplier, mFirst: m.mFirst, offsets: state.volumeOffset, reviews: m.reviews,
    grind: m.grind / m.n, over: m.nGap ? m.over / m.nGap : 0, decisions: dec, planWeeks: plan.length,
  };
}

// Moyenne de N simulations (graines 1000 à 1000 + N − 1 : les mêmes athlètes pour chaque version du moteur)
function runScenario(o, N) {
  N = N || 300;
  const keys = ['trackErr', 'absTrackErr', 'effortGap', 'earlyGap', 'varErr', 'endVarErr', 'tooEasy', 'gainTrue', 'gainEngine', 'endErr', 'grind', 'over'];
  const acc = { easier: 0, asPlanned: 0, harder: 0, failed: 0, m: 0, mFirst: 0, converged: [], reconverged: [], endE: { squat: 0, bench: 0, deadlift: 0 },
    perYear: { rpe: 0, rpe_sets: 0, deload: 0, partial: 0, blocked: 0 }, planWeeks: 0 };
  keys.forEach((k) => { acc[k] = 0; });
  for (let i = 0; i < N; i++) {
    const s = simulate(Object.assign({}, o, { seed: 1000 + i }));
    keys.forEach((k) => { acc[k] += s[k] / N; });
    ['easier', 'asPlanned', 'harder', 'failed'].forEach((k) => { acc[k] += s.share[k] / N; });
    acc.m += (s.multiplier.squat + s.multiplier.bench + s.multiplier.deadlift) / 3 / N;
    acc.mFirst += (s.mFirst == null ? 1 : s.mFirst) / N;
    P.LIFTS.forEach((l) => { acc.endE[l] += s.endE[l] / N; });
    Object.keys(acc.perYear).forEach((k) => { acc.perYear[k] += (s.decisions[k] * 52) / s.planWeeks / N; });
    acc.planWeeks += s.planWeeks / N;
    acc.converged.push(s.converged == null ? Infinity : s.converged);
    acc.reconverged.push(s.reconverged == null ? Infinity : s.reconverged);
  }
  const med = (a) => a.sort((x, y) => x - y)[Math.floor(a.length / 2)];
  acc.convergedMedian = med(acc.converged);
  acc.reconvergedMedian = o.step ? med(acc.reconverged) : null;
  delete acc.converged; delete acc.reconverged;
  return acc;
}

const E0 = { squat: 170, bench: 115, deadlift: 175 };
const MAINT_YEAR = yearPlan([['maintenance', 5]]);              // 5 cycles de 11 semaines = 55 semaines
const USER_YEAR = yearPlan([['deficit', 2], ['maintenance', 3]]); // 16 semaines de sèche, puis 33 au maintien
const rate = (x) => ({ deficit: x, maintenance: x, surplus: x });
const USER_RATE = { deficit: 0.03, maintenance: 0.08, surplus: 0.08 };
// Vrais ratios différents de ceux du moteur (squat HB 0,92, bench 2 temps 0,95, squat pausé 0,87, deadlift pausé 0,83)
const OFF_RATIOS = { squat_hb: 0.96, bench_2ct: 0.92, squat_paused: 0.83, dl_paused: 0.80 };
const SCENARIOS = [
  { id: 'A1', group: 'A', label: 'Normal (+8 %/an)', o: { plan: MAINT_YEAR, truth: { rate: rate(0.08) }, honest: true } },
  { id: 'A2', group: 'A', label: 'Rapide (+16 %/an)', o: { plan: MAINT_YEAR, truth: { rate: rate(0.16) }, honest: true } },
  { id: 'A3', group: 'A', label: 'Lent (+4 %/an)', o: { plan: MAINT_YEAR, truth: { rate: rate(0.04) }, honest: true } },
  { id: 'A4', group: 'A', label: 'Stagnation (0 %/an)', o: { plan: MAINT_YEAR, truth: { rate: rate(0) }, honest: true } },
  { id: 'B1', group: 'B', label: 'Rapide (+16 %/an), tout « comme prévu »', o: { plan: MAINT_YEAR, truth: { rate: rate(0.16) }, honest: false } },
  { id: 'B2', group: 'B', label: 'Normal (+8 %/an), tout « comme prévu »', o: { plan: MAINT_YEAR, truth: { rate: rate(0.08) }, honest: false } },
  { id: 'B3', group: 'B', label: 'Stagnation (0 %/an), tout « comme prévu »', o: { plan: MAINT_YEAR, truth: { rate: rate(0) }, honest: false } },
  { id: 'C1', group: 'C', label: 'Ton cas : 16 sem. de sèche (+3 %/an) puis maintien (+8 %/an)', o: { plan: USER_YEAR, truth: { rate: USER_RATE }, honest: true } },
  { id: 'T1', group: 'T', label: '« Trop simple » : ton cas, force réelle 8 % au-dessus de l\'e1RM de départ', o: { plan: USER_YEAR, truth: { factor: 1.08, rate: USER_RATE }, honest: true } },
  { id: 'T2', group: 'T', label: '« Trop simple » : ton cas, force réelle 12 % au-dessus de l\'e1RM de départ', o: { plan: USER_YEAR, truth: { factor: 1.12, rate: USER_RATE }, honest: true } },
  { id: 'T3', group: 'T', label: '« Trop simple » : +8 % au départ, avec mode calibration', o: { plan: USER_YEAR, truth: { factor: 1.08, rate: USER_RATE }, honest: true, newAthlete: true } },
  { id: 'D1', group: 'D', label: 'e1RM de départ surestimé de 6 %, sans mode calibration', o: { plan: MAINT_YEAR, truth: { factor: 1 / 1.06, rate: rate(0.08) }, honest: true } },
  { id: 'D2', group: 'D', label: 'e1RM de départ surestimé de 6 %, avec mode calibration', o: { plan: MAINT_YEAR, truth: { factor: 1 / 1.06, rate: rate(0.08) }, honest: true, newAthlete: true } },
  { id: 'V1', group: 'V', label: 'Variantes : tes vrais ratios diffèrent de ceux du moteur (HB 0,96, 2 temps 0,92, SQ pausé 0,83, DL pausé 0,80)', o: { plan: MAINT_YEAR, truth: { rate: rate(0.08), ratios: OFF_RATIOS }, honest: true } },
  { id: 'E1', group: 'E', label: 'Saut de force de +5 % en semaine 13 (fin de sèche, retour de forme)', o: { plan: MAINT_YEAR, truth: { rate: rate(0.08) }, honest: true, step: { week: 13, size: 0.05 } } },
  { id: 'E2', group: 'E', label: 'Baisse de force de −5 % en semaine 13 (maladie, manque de sommeil)', o: { plan: MAINT_YEAR, truth: { rate: rate(0.08) }, honest: true, step: { week: 13, size: -0.05 } } },
];

// ---------- v0.6 · Bruit des pesées (§8.2, §8.3) : quelle vitesse classe une sèche « agressive » sans réagir au bruit ?
// Pesées quotidiennes avec un bruit de 0,5 % du poids (chez de jeunes soldats pesés chaque jour, un tiers des variations d'un
// jour à l'autre atteignent 0,5 kg : Edholm, Adam et Best, 1974), un poids plus haut en début de semaine (+0,35 % le dimanche
// et le lundi, la moitié le samedi : le poids monte à partir du samedi et redescend à partir du mardi, Orsama et al., 2014)
// et 15 % de pesées oubliées. Pour chaque vitesse réelle : part des semaines classées « agressives » avec la vitesse d'une
// seule semaine (§8.3, v0.5) et avec la vitesse sur 2 semaines (v0.6), et part des semaines avec le signal F4.
const WEIGHT_RATES = [-0.0025, -0.005, -0.006, -0.0075, -0.009, -0.01, -0.0125, -0.015];
function weightNoise(N, opts) {
  opts = Object.assign({ sd: 0.005, weekly: 0.0035, miss: 0.15, kg: 82.3 }, opts || {});
  return WEIGHT_RATES.map((rateW) => {
    const r = rng(1234 + Math.round(-rateW * 1e5));
    let n = 0, one = 0, two = 0, f4 = 0;
    for (let i = 0; i < N; i++) {
      const logs = [];
      for (let d = 0; d < 35; d++) {
        if (r() < opts.miss) continue;
        const dow = d % 7, wk = dow === 6 || dow === 0 ? opts.weekly : dow === 5 ? opts.weekly / 2 : 0;
        logs.push({ day: d, kg: opts.kg * Math.pow(1 + rateW, d / 7) * (1 + wk + opts.sd * gauss(r)) });
      }
      const t = P.weightTrend(logs, 34);
      if (t.rate == null || t.rate2 == null || t.prevRate == null) continue;
      n++;
      if (t.rate < -P.WEIGHT.aggressive) one++;
      const s = P.nutritionStatus({ declared: 'deficit', trend: t });
      if (s.measuredAggressive) two++;
      if (s.F4) f4++;
    }
    return { rate: rateW, oneWeek: one / n, twoWeeks: two / n, F4: f4 / n, n };
  });
}

// ---------- v0.6 · Règles candidates qui touchent l'e1RM (plan v0.6) : adoptée par défaut seulement si l'erreur moyenne de
// suivi (|e1RM du moteur / capacité − 1|, moyenne des scénarios) baisse d'au moins 10 % et si aucun scénario ne se dégrade
// de plus de 5 %, validateurs paresseux compris. Mêmes athlètes, mêmes graines que la v0.5.
const ADOPT = { gain: 0.10, worst: 0.05 };
const RULES_TESTED = [
  { id: 'failCut', label: 'Échecs répétés : 2 top sets ratés en 14 jours sur un créneau → e1RM −2,5 % (§14)', rule: { failCut: true } },
];
function compareRule(rule, N) {
  const rows = SCENARIOS.map((sc) => {
    const base = Object.assign({ E0 }, sc.o);
    const a = runScenario(base, N), b = runScenario(Object.assign({}, base, { rule }), N);
    return { id: sc.id, label: sc.label, base: a.absTrackErr, rule: b.absTrackErr, change: b.absTrackErr / a.absTrackErr - 1, a, b };
  });
  const mean = (k) => rows.reduce((x, r) => x + r[k], 0) / rows.length;
  const gain = 1 - mean('rule') / mean('base');
  const worst = rows.reduce((x, r) => (r.change > x.change ? r : x), rows[0]);
  return { rows, gain, worst, adopt: gain >= ADOPT.gain && worst.change <= ADOPT.worst };
}

// ---------- v0.6 · Pics de fatigue et décision hebdomadaire (§12.2, §12.6). Un pic masque 6 % de la capacité (sur les
// 3 lifts, ou sur un seul) ; il en reste 60 % la semaine suivante, 20 % après un deload (complet, ou du lift). Il arrive
// dans 8 % des semaines de charge, environ 3 fois par an. Mêmes athlètes et mêmes pics avec et sans décision. Le modèle
// ne donne aucun effet d'entraînement au repos en plus : il mesure ce que la décision évite (échecs, séries à la limite)
// et ce qu'elle coûte (deloads en plus), pas un gain de force.
const SPIKE = { p: 0.08, size: 0.06, decay: 0.6, recover: 0.2 };
const FATIGUE_SCENARIOS = [
  { id: 'P0', label: 'Normal (+8 %/an), sans pic de fatigue', o: { plan: MAINT_YEAR, truth: { rate: rate(0.08) }, honest: true } },
  { id: 'P1', label: 'Normal, pics de fatigue sur les 3 lifts', o: { plan: MAINT_YEAR, truth: { rate: rate(0.08) }, honest: true, spikes: SPIKE } },
  { id: 'P2', label: 'Normal, pics de fatigue sur le squat seul', o: { plan: MAINT_YEAR, truth: { rate: rate(0.08) }, honest: true, spikes: Object.assign({}, SPIKE, { lift: 'squat' }) } },
  { id: 'P3', label: 'Ton cas (sèche puis maintien), pics sur les 3 lifts', o: { plan: USER_YEAR, truth: { rate: USER_RATE }, honest: true, spikes: SPIKE } },
  { id: 'P4', label: 'Normal, pics sur les 3 lifts, tout « comme prévu »', o: { plan: MAINT_YEAR, truth: { rate: rate(0.08) }, honest: false, spikes: SPIKE } },
];
function fatigueStudy(N) {
  return FATIGUE_SCENARIOS.map((sc) => {
    const base = Object.assign({ E0 }, sc.o);
    return { id: sc.id, label: sc.label, off: runScenario(base, N), on: runScenario(Object.assign({}, base, { decisions: true }), N) };
  });
}

function runAll(N) {
  return SCENARIOS.map((sc) => {
    const base = Object.assign({ E0 }, sc.o);
    return { id: sc.id, group: sc.group, label: sc.label, weeks: sc.o.plan.length, v05: runScenario(base, N), v04: runScenario(Object.assign({}, base, { engine: 'v04' }), N) };
  });
}

if (require.main === module) {
  const pc = (x) => (x * 100).toFixed(1) + ' %';
  const t0 = Date.now();
  const N = +process.argv[2] || 200;
  runAll(N).forEach((s) => {
    const line = (k, v) => `${k} : suivi |${pc(v.absTrackErr)}| (${pc(v.trackErr)}), effort ${v.effortGap.toFixed(2)} RPE (début ${v.earlyGap.toFixed(2)}), ` +
      `sem. trop faciles ${v.tooEasy.toFixed(1)}, variantes |${pc(v.varErr)}| (fin ${pc(v.endVarErr)}), gain réel ${pc(v.gainTrue)} / moteur ${pc(v.gainEngine)}, fin ${pc(v.endErr)}, ` +
      `facile ${pc(v.easier)} prévu ${pc(v.asPlanned)} dur ${pc(v.harder)} raté ${pc(v.failed)}, m bilan 1 ${v.mFirst.toFixed(2)} fin ${v.m.toFixed(2)}, convergence S${v.convergedMedian}` +
      (v.reconvergedMedian != null ? `, recalage en ${v.reconvergedMedian} sem.` : '');
    console.log(`${s.id} ${s.label} (${s.weeks} sem.)\n   ${line('v0.5', s.v05)}\n   ${line('v0.4', s.v04)}`);
  });
  console.log('\nv0.6 · Règles candidates (adoptée si l\'erreur moyenne de suivi baisse d\'au moins 10 % et qu\'aucun scénario ne se dégrade de plus de 5 %)');
  RULES_TESTED.forEach((t) => {
    const c = compareRule(t.rule, N);
    console.log(`   ${t.label} : erreur moyenne ${c.gain >= 0 ? '−' : '+'}${pc(Math.abs(c.gain))}, pire scénario ${c.worst.id} ${c.worst.change >= 0 ? '+' : '−'}${pc(Math.abs(c.worst.change))} → ${c.adopt ? 'ADOPTÉE' : 'option'}`);
    c.rows.forEach((r) => console.log(`      ${r.id} : |suivi| ${pc(r.base)} → ${pc(r.rule)} (${r.change >= 0 ? '+' : ''}${(r.change * 100).toFixed(1)} %), raté ${pc(r.a.failed)} → ${pc(r.b.failed)}`));
  });
  console.log('\nv0.6 · Pics de fatigue : sans décision hebdomadaire → avec (§12.2, §12.6)');
  fatigueStudy(N).forEach((x) => {
    const y = x.on.perYear;
    console.log(`   ${x.id} ${x.label} : ratés ${pc(x.off.failed)} → ${pc(x.on.failed)}, séries à la limite (RPE ≥ 9,5 ou ratées) ${pc(x.off.grind)} → ${pc(x.on.grind)}, ` +
      `dépassement moyen ${x.off.over.toFixed(2)} → ${x.on.over.toFixed(2)} RPE, |suivi| ${pc(x.off.absTrackErr)} → ${pc(x.on.absTrackErr)} ; ` +
      `par an : RPE −0,5 ${y.rpe.toFixed(1)}, RPE −0,5 et −1 série ${y.rpe_sets.toFixed(1)}, deloads réactifs ${y.deload.toFixed(2)}, deloads partiels ${y.partial.toFixed(2)} ; plan ${x.off.planWeeks.toFixed(0)} → ${x.on.planWeeks.toFixed(1)} sem.`);
  });
  console.log('\nv0.6 · Bruit des pesées : part des semaines classées « sèche agressive » (> 0,75 %/sem.) et F4');
  weightNoise(4000).forEach((x) => console.log(`   vitesse réelle ${(x.rate * 100).toFixed(2)} %/sem. : agressive sur 1 semaine ${pc(x.oneWeek)}, sur 2 semaines ${pc(x.twoWeeks)}, F4 ${pc(x.F4)}`));
  console.log(`(${((Date.now() - t0) / 1000).toFixed(1)} s)`);
}
module.exports = { simulate, runScenario, runAll, yearPlan, SCENARIOS, ENGINES, E0, OFF_RATIOS, USER_RATE, EARLY_WEEKS, TOO_EASY, repsMax, rng, gauss, weightNoise, WEIGHT_RATES, ADOPT, RULES_TESTED, compareRule,
  SPIKE, FATIGUE_SCENARIOS, fatigueStudy };
