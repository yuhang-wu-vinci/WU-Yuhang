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

// Athlète dont la courbe reps-% a la pente s (§11.5) : %_athlète(n) = %_RTS(1 + s × (n − 1)), donc n = 1 + (n_RTS − 1) / s
function repsMaxS(ratio, sv) { return sv === 1 ? repsMax(ratio) : 1 + (repsMax(ratio) - 1) / sv; }

// o : { plan, E0, truth: { factor (S0 = E0 × factor), rate: taux annuel par phase { deficit, maintenance, surplus },
//       ratios: vrais ratios des variantes { exId: ratio } (sinon ceux du moteur), s: pente de la courbe reps-% (nombre ou
//       { lift }, 1 par défaut), boFatigue: vraie fatigue des back-offs (2 % par défaut) },
//       honest, engine: 'v05' | 'v04', newAthlete, seed, tpl, fatigue, dayNoise, rpeNoise, step: { week, size },
//       rule: règles candidates de la v0.6 { failCut } (§11.8),
//       decisions: décision hebdomadaire de la v0.6 (§12.2, §12.6) appliquée au plan chaque fin de semaine,
//       spikes: pics de fatigue { p (probabilité par semaine de charge), size (capacité masquée), decay (reste après une
//               semaine), recover (reste après un deload), lift (un seul lift, sinon tous) },
//       v0.6, lot 4 : backoffs (les back-offs sont faites et validées, règles d'arrêt du §10.4 comprises), learnBuffer (le
//               buffer est appris, §9.3), straight ('none' : séries droites faites sans ressenti ; 'ratio' : ressenti, ratio
//               appris ; 'transfer' : règle candidate, partage des top sets), straightNoise (bruit du ressenti à RPE 6),
//               rule.rpeCurve (courbe reps-% apprise toutes les 4 semaines, §11.5) }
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
  let st = { E: Object.assign({}, o.E0), ratios: {}, prev: {}, lastComp: {}, buffers: {}, curves: {} };
  // v0.6, lot 4 : vraie pente de l'athlète, vraie fatigue des back-offs, flux de hasard à part pour les back-offs et les séries
  // droites (un nombre fixe de tirages par créneau : les top sets restent les mêmes avec et sans ces options)
  const sTrue = (l) => (o.truth.s == null ? 1 : typeof o.truth.s === 'number' ? o.truth.s : (o.truth.s[l] || 1));
  const boFat = o.truth.boFatigue == null ? 0.02 : o.truth.boFatigue;
  const rB = rng((o.seed ^ 0x27d4eb2f) >>> 0), rT = rng((o.seed ^ 0x165667b1) >>> 0);
  const curveRule = !!(o.rule && o.rule.rpeCurve);
  const obsLog = { squat: [], bench: [], deadlift: [] };
  // v0.6, lot 7 (§11.9) : o.e1rm 'auto' (le défaut de la v0.6 : le filtre de Kalman fixe l'e1RM quand les retours sont
  // informatifs, sinon la règle v0.5), 'kalman' (le filtre toujours), 'v05' (la règle v0.5, le filtre ne donne que la
  // fourchette) ; sans o.e1rm, la v0.5 sans filtre (les études des lots 1 à 6 ne changent pas). o.reliability : ρ appris.
  // o.lazyShare : part des top sets validés « comme prévu » sans y penser (flux de hasard à part).
  const kfMode = o.e1rm || null;
  if (kfMode) st = Object.assign({}, st, { kf: P.kalmanInit(st.E, { level, phase: plan[0].phase, calib: !!o.newAthlete }), log: [], streak: {} });
  const rLz = rng((o.seed ^ 0x9e3779b9) >>> 0);
  let prevPhase = plan[0].phase, lastMode = null;
  const cov = { n: 0, in1: 0, in2: 0, rel: 0, rho: 0, nRho: 0, switches: 0, kfShare: 0 };
  const lb = { n: 0, gap: 0, abs: 0, grind: 0, fail: 0, stops: 0, sessions: 0 }, lt = { n: 0, gap: 0, abs: 0, varErr: 0, nVar: 0, hard: 0 };
  const byReps = { lo: 0, nLo: 0, hi: 0, nHi: 0 };
  const S = {}; P.LIFTS.forEach((l) => { S[l] = o.E0[l] * (o.truth.factor || 1); });
  const S0 = Object.assign({}, S);
  const state = { multiplier: { squat: 1, bench: 1, deadlift: 1 }, volumeOffset: {}, rpeBonus: {} };
  const nDays = P.TEMPLATES[tpl].days.length;
  let loadingSeen = 0, reviewsDone = 0;
  let eRef = Object.assign({}, st.E), signals = 0, loadingInCycle = 0, predictions = 0;
  let feedback = { squat: 0, bench: 0, deadlift: 0 };
  const m = {
    n: 0, err: 0, absErr: 0, sq: 0, gap: 0, nGap: 0, earlyGap: 0, nEarly: 0, nVar: 0, varErr: 0, grind: 0, over: 0,
    easier: 0, harder: 0, failed: 0, asPlanned: 0, tooEasy: 0, reviews: [], converged: null, mFirst: null,
  };
  // Back-offs : la vraie capacité est celle du jour, moins la vraie fatigue des back-offs. L'athlète honnête valide avec son
  // ressenti (bruit habituel) ; « à la limite » ou RPE ≥ 9,5 arrête (§10.4). Le moteur apprend le buffer si learnBuffer.
  function backoffSets(it, t, obs, form, cap, tr, engOpt) {
    const boLine = it.lines[1];
    const noise = [0, 1, 2, 3].map(() => gauss(rB));
    if (!boLine || boLine.kind !== 'backoff' || obs.status === 'failed') return;
    const bo = P.backoffAfter(t, boLine, obs, P.optFor(it.exId, engOpt));
    const sets = [];
    lb.sessions++;
    for (let j = 0; j < bo.n; j++) {
      const nB = repsMaxS(bo.load / (cap * tr * form * (1 - boFat)), sTrue(it.lift));
      lb.n++;
      if (nB < bo.reps) { lb.fail++; lb.grind++; lb.gap += 10 - bo.rpe + (bo.reps - nB); lb.abs += 10 - bo.rpe + (bo.reps - nB); sets.push({ status: 'failed' }); break; }
      const tRpe = Math.min(10, 10 - (nB - bo.reps));
      lb.gap += tRpe - bo.rpe; lb.abs += Math.abs(tRpe - bo.rpe); if (tRpe >= 9.5) lb.grind++;
      const dlt = tRpe + rpeNoise * noise[j] - bo.rpe;
      const status = !o.honest ? 'as_planned' : dlt <= -0.75 ? 'easier' : dlt >= 0.75 ? 'harder' : 'as_planned';
      const g = status === 'easier' ? Math.min(3, Math.max(1, Math.round(-dlt))) : status === 'harder' ? (dlt >= 1.5 ? 2 : 1) : null;
      const set = { status, gap: g };
      sets.push(set);
      if (P.backoffCheck(bo, set, P.optFor(it.exId, engOpt)).action !== 'continue') { lb.stops++; break; }
    }
    if (o.learnBuffer) st = P.applyBackoffs(st, { exId: it.exId, line: bo, sets }).st;
    if (o.journal) o.journal.sets.push({ day: obs.day, week: obs.week, exId: it.exId, kind: 'backoff', n: bo.n, reps: bo.reps, rpe: bo.rpe, load: bo.load, rule: bo.rule,
      sets: sets.map((x) => (x.gap != null ? { status: x.status, gap: x.gap } : { status: x.status })), configVersion: P.CONFIG_VERSION });
  }
  // Séries droites (créneaux Technique) : le ressenti est plus bruité à RPE 6 (straightNoise, 0,75 par défaut)
  function straightSet(it, t, form, day) {
    const l = it.lift, tr = trueRatio(it.exId), cap = capOf(l);
    const noise = gauss(rT);
    const nMax = repsMaxS(t.load / (cap * tr * form), sTrue(l));
    const tRpe = nMax < t.reps ? 10 + (t.reps - nMax) : 10 - (nMax - t.reps);
    lt.n++; lt.gap += tRpe - t.rpe; lt.abs += Math.abs(tRpe - t.rpe); if (tRpe >= t.rpe + 1.5) lt.hard++;
    if (it.exId !== l) { lt.nVar++; lt.varErr += Math.abs((st.E[l] * P.ratioOf(it.exId, st.ratios)) / (cap * tr) - 1); }
    if (o.straight === 'none' || !o.honest) return;
    const dlt = Math.min(10, tRpe) + (o.straightNoise == null ? 0.75 : o.straightNoise) * noise - t.rpe;
    const status = nMax < t.reps ? 'failed' : dlt <= -0.75 ? 'easier' : dlt >= 0.75 ? 'harder' : 'as_planned';
    const g = status === 'easier' ? Math.min(3, Math.max(1, Math.round(-dlt))) : status === 'harder' ? (dlt >= 1.5 ? 2 : 1) : null;
    st = P.applyStraightSet(st, { exId: it.exId, line: t, status, gap: g, repsDone: status === 'failed' ? Math.max(0, Math.floor(nMax)) : null, day, transfer: o.straight === 'transfer' }).st;
  }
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
    if (o.journal) o.journal.weeks.push(Object.assign({ week: w + 1, block: wk.block, phase, loading: P.isLoadingWeek(wk) },
      P.LIFTS.some((l) => state.multiplier[l] !== 1) ? { multiplier: Object.assign({}, state.multiplier) } : {}));
    const early = P.isLoadingWeek(wk) && loadingSeen <= EARLY_WEEKS;
    // Prédiction du moteur au passage à la semaine (v0.6, lot 7 : par le filtre de Kalman et sa vitesse apprise, ou la v0.5)
    if (kfMode) {
      if (w > 0) {
        if (P.isLoadingWeek(wk)) predictions++;
        st = P.weekKF(st, { loading: P.isLoadingWeek(wk), level, phase, prevPhase, multiplier: state.multiplier, mode: kfMode });
      }
      prevPhase = phase;
    } else if (w > 0 && P.isLoadingWeek(wk)) {
      predictions++;
      P.LIFTS.forEach((l) => { st.E[l] *= 1 + P.driftFor(level, phase, { multiplier: state.multiplier[l] }); });
    }
    const mods = { volumeOffset: state.volumeOffset, rpeBonus: state.rpeBonus };
    let weekGap = 0, weekTops = 0, weekFails = 0, weekTrue = 0, weekTrueN = 0;
    const weekList = [];
    for (let d = 0; d < nDays; d++) {
      // Les charges du jour sont calculées avec l'état du moteur du jour (les validations de la veille comptent)
      const engOpt = { inc: 2.5, buffer: 0.02, delta: 1, buffers: o.learnBuffer ? st.buffers : undefined, curves: curveRule ? st.curves : undefined };
      const ses = P.weekSessions({ plan, w, tpl, phase, E: st.E, mods, ratios: eng.ratios ? st.ratios : undefined, opt: engOpt })[d];
      const form = 1 + dayNoise * gauss(r);
      const day = 7 * w + P.DAY_INDEX[ses.day];
      ses.items.forEach((it) => {
        const t = it.lines[0];
        if (t.kind === 'straight' && o.straight) { straightSet(it, t, form, day); return; }
        if (t.kind !== 'top' && t.kind !== 'single') return;
        const l = it.lift, tr = trueRatio(it.exId);
        const capNoNoise = capOf(l);
        const nMax = repsMaxS(t.load / (capNoNoise * tr * form), sTrue(l));
        let status, repsDone = null, trueRpe = null, gap = null;
        if (nMax < t.reps) { status = 'failed'; repsDone = Math.max(0, Math.floor(nMax)); }
        else {
          trueRpe = Math.min(10, 10 - (nMax - t.reps));
          const dlt = trueRpe + rpeNoise * gauss(r) - t.rpe;   // ressenti − prévu
          // o.lazyShare : part des top sets validés « comme prévu » sans y penser (flux de hasard à part)
          const lazyNow = o.lazyShare ? rLz() < o.lazyShare : false;
          status = !o.honest || lazyNow ? 'as_planned' : dlt <= -0.75 ? 'easier' : dlt >= 0.75 ? 'harder' : 'as_planned';
          // « De combien ? » : l'athlète choisit l'écart le plus proche de son ressenti
          if (eng.gap && status === 'easier') gap = Math.min(3, Math.max(1, Math.round(-dlt)));
          if (eng.gap && status === 'harder') gap = dlt >= 1.5 ? 2 : 1;
        }
        // Mesures : écart de suivi (e1RM du moteur vs capacité du moment), écart d'effort (RPE réel − RPE prévu),
        // erreur sur les variantes (e1RM de la variante vu par le moteur vs vraie capacité sur la variante)
        m.n++; const e = st.E[l] / capNoNoise - 1; m.err += e; m.absErr += Math.abs(e); m.sq += e * e;
        // Fourchette du filtre : la vraie capacité est-elle à ± 1 et ± 2 écarts types ?
        // (fourchette centrée sur l'e1RM qui fixe les charges : celui du filtre, ou celui de la v0.5 avec l'écart type du filtre)
        if (kfMode) {
          const b = P.kalmanBand(st.kf, l), dd = Math.abs(st.E[l] - capNoNoise), md = P.e1rmMode(st, { mode: kfMode });
          cov.n++; if (dd <= b.sd) cov.in1++; if (dd <= 2 * b.sd) cov.in2++; cov.rel += b.rel; if (md.mode === 'kalman') cov.kfShare++;
          if (o.reliability && md.reliability.enough) { cov.rho += md.reliability.rho; cov.nRho++; }
        }
        if (it.exId !== l) { m.nVar++; m.varErr += Math.abs((st.E[l] * P.ratioOf(it.exId, st.ratios)) / (capNoNoise * tr) - 1); }
        if (trueRpe != null) {
          m.gap += trueRpe - t.rpe; m.nGap++;
          if (t.reps <= 3) { byReps.lo += trueRpe - t.rpe; byReps.nLo++; } else if (t.reps >= 6) { byReps.hi += trueRpe - t.rpe; byReps.nHi++; }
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
        const eBefore = st.E[l];
        const vTop = { exId: it.exId, role: it.role, line: t, status, repsDone, gap, kind, day, legacyOutlier: !!eng.legacyOutlier, failCut: !!(o.rule && o.rule.failCut) };
        const res = kfMode ? P.applyTopSetKF(stIn, vTop, { mode: kfMode, reliability: !!o.reliability }) : P.applyTopSet(stIn, vTop);
        st = res.st;
        if (kfMode) { if (lastMode && res.mode !== lastMode) cov.switches++; lastMode = res.mode; }
        if (status === 'easier' || status === 'harder') feedback[l]++;
        // Courbe reps-% (§11.5) : le moteur garde les séries validées (RPE implicite) pour l'ajuster
        if (curveRule && it.exId === l) obsLog[l].push({ day, reps: t.reps, target: t.rpe, rpe: res.obs.rpe, repsDone: status === 'failed' ? res.obs.reps : null, s0: P.curveOf(st, l) });
        // v0.6, lot 4 : back-offs recalculées depuis le top set validé, faites et validées (§9.3, §10.3, §10.4)
        if (o.journal) o.journal.sets.push(Object.assign({ day, week: w + 1, exId: it.exId, role: it.role, kind: t.kind, reps: t.reps, rpe: t.rpe, load: t.load, status },
          gap != null ? { gap } : {}, repsDone != null ? { repsDone } : {}, wk.calib ? { calib: true } : {},
          it.exId !== l ? { ratio: +P.ratioOf(it.exId, eng.ratios ? st.ratios : {}).toFixed(4) } : {}, { e1rm: +eBefore.toFixed(2), configVersion: P.CONFIG_VERSION }));
        if (o.backoffs) backoffSets(it, t, Object.assign({}, res.obs, { day, week: w + 1 }), form, capNoNoise, tr, engOpt);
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
    // v0.6, lot 4 · Courbe reps-% apprise toutes les 4 semaines, sur toutes les séries validées du lift (§11.5)
    if (curveRule && (w + 1) % 4 === 0) {
      const curves = Object.assign({}, st.curves);
      P.LIFTS.forEach((l) => {
        const s0 = P.curveOf(st, l), f = P.fitRpeCurve(obsLog[l].filter((x) => x.s0 === s0), s0);
        if (f && f.changed) curves[l] = f.s;
      });
      st = Object.assign({}, st, { curves });
    }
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
    trackErr: m.err / m.n, absTrackErr: m.absErr / m.n, sqErr: Math.sqrt(m.sq / m.n),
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
    // v0.6, lot 4
    gapLo: byReps.nLo ? byReps.lo / byReps.nLo : 0, gapHi: byReps.nHi ? byReps.hi / byReps.nHi : 0, curves: st.curves, buffers: st.buffers,
    boGap: lb.n ? lb.gap / lb.n : 0, boAbs: lb.n ? lb.abs / lb.n : 0, boGrind: lb.n ? lb.grind / lb.n : 0, boStops: lb.sessions ? lb.stops / lb.sessions : 0,
    techGap: lt.n ? lt.gap / lt.n : 0, techAbs: lt.n ? lt.abs / lt.n : 0, techHard: lt.n ? lt.hard / lt.n : 0, techVarErr: lt.nVar ? lt.varErr / lt.nVar : 0,
    // v0.6, lot 7
    cover1: cov.n ? cov.in1 / cov.n : 0, cover2: cov.n ? cov.in2 / cov.n : 0, bandRel: cov.n ? cov.rel / cov.n : 0, rho: cov.nRho ? cov.rho / cov.nRho : 1,
    switches: cov.switches, kfShare: cov.n ? cov.kfShare / cov.n : 0,
    kalmanG: st.kf ? P.LIFTS.reduce((a, l) => a + st.kf[l].g, 0) / 3 : null,
  };
}

// Moyenne de N simulations (graines 1000 à 1000 + N − 1 : les mêmes athlètes pour chaque version du moteur)
function runScenario(o, N) {
  N = N || 300;
  const keys = ['trackErr', 'absTrackErr', 'effortGap', 'earlyGap', 'varErr', 'endVarErr', 'tooEasy', 'gainTrue', 'gainEngine', 'endErr', 'grind', 'over',
    'gapLo', 'gapHi', 'boGap', 'boAbs', 'boGrind', 'boStops', 'techGap', 'techAbs', 'techHard', 'techVarErr', 'cover1', 'cover2', 'bandRel', 'rho', 'sqErr', 'switches', 'kfShare'];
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
// baseExtra, ruleExtra : options ajoutées à chaque scénario, sans puis avec la règle ; scenarios : SCENARIOS par défaut
function compareOptions(baseExtra, ruleExtra, N, scenarios) {
  const rows = (scenarios || SCENARIOS).map((sc) => {
    const base = Object.assign({ E0 }, sc.o, baseExtra);
    const a = runScenario(base, N), b = runScenario(Object.assign({}, base, ruleExtra), N);
    return { id: sc.id, label: sc.label, base: a.absTrackErr, rule: b.absTrackErr, change: b.absTrackErr / a.absTrackErr - 1, a, b };
  });
  const mean = (k) => rows.reduce((x, r) => x + r[k], 0) / rows.length;
  const gain = 1 - mean('rule') / mean('base');
  const worst = rows.reduce((x, r) => (r.change > x.change ? r : x), rows[0]);
  return { rows, gain, worst, adopt: gain >= ADOPT.gain && worst.change <= ADOPT.worst };
}
function compareRule(rule, N) { return compareOptions({}, { rule }, N); }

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

// ---------- v0.6, lot 4 · Courbe reps-% personnelle (§11.5) : des athlètes dont la vraie pente s n'est pas 1. La règle
// candidate (courbe apprise toutes les 4 semaines par fitRpeCurve, sur les séries validées en un geste) est jugée par la
// règle d'adoption sur les scénarios habituels (s = 1) et sur ceux-ci.
const CURVE_SCENARIOS = [
  { id: 'K1', label: 'Courbe plate (s = 0,8 : plus de reps que la moyenne à un % donné)', o: { plan: MAINT_YEAR, truth: { rate: rate(0.08), s: 0.8 }, honest: true } },
  { id: 'K2', label: 'Courbe raide (s = 1,2 : moins de reps que la moyenne)', o: { plan: MAINT_YEAR, truth: { rate: rate(0.08), s: 1.2 }, honest: true } },
  { id: 'K3', label: 'Courbes différentes par lift (squat 1,15, bench 0,85, deadlift 1,25)', o: { plan: MAINT_YEAR, truth: { rate: rate(0.08), s: { squat: 1.15, bench: 0.85, deadlift: 1.25 } }, honest: true } },
  { id: 'K4', label: 'Courbe raide (s = 1,2), tout « comme prévu »', o: { plan: MAINT_YEAR, truth: { rate: rate(0.08), s: 1.2 }, honest: false } },
];
function curveStudy(N) { return compareOptions({}, { rule: { rpeCurve: true } }, N, SCENARIOS.concat(CURVE_SCENARIOS)); }

// ---------- v0.6, lot 4 · Buffer de fatigue appris (§9.3) : la vraie fatigue des back-offs n'est pas toujours 2 %. Les
// back-offs sont faites et validées (règles d'arrêt du §10.4 comprises), sans puis avec l'apprentissage du buffer.
// Le buffer ne touche pas l'e1RM : on mesure l'effort réel des back-offs (écart au RPE prévu, séries à la limite, arrêts).
const BUFFER_SCENARIOS = [
  { id: 'F0', label: 'Back-offs sans fatigue (0 %)', o: { plan: MAINT_YEAR, truth: { rate: rate(0.08), boFatigue: 0 }, honest: true } },
  { id: 'F2', label: 'Fatigue des back-offs de 2 % (le défaut du moteur)', o: { plan: MAINT_YEAR, truth: { rate: rate(0.08), boFatigue: 0.02 }, honest: true } },
  { id: 'F5', label: 'Fatigue des back-offs de 5 %', o: { plan: MAINT_YEAR, truth: { rate: rate(0.08), boFatigue: 0.05 }, honest: true } },
  { id: 'F5p', label: 'Fatigue de 5 %, back-offs toujours validées ✓', o: { plan: MAINT_YEAR, truth: { rate: rate(0.08), boFatigue: 0.05 }, honest: false } },
];
function bufferStudy(N) {
  return BUFFER_SCENARIOS.map((sc) => {
    const base = Object.assign({ E0, backoffs: true }, sc.o);
    return { id: sc.id, label: sc.label, off: runScenario(base, N), on: runScenario(Object.assign({}, base, { learnBuffer: true }), N) };
  });
}

// ---------- v0.6, lot 4 · Séries droites (§11.4) : les créneaux Technique avec ou sans ressenti. 'none' : pas de ressenti
// (v0.5) ; 'ratio' : le ratio de la variante apprend (défaut de la v0.6) ; 'transfer' : règle candidate, l'e1RM du lift
// bouge aussi (partage des top sets), jugée par la règle d'adoption contre 'ratio'.
const STRAIGHT_SCENARIOS = [
  { id: 'S1', label: 'Ratios justes, ressenti honnête', o: { plan: MAINT_YEAR, truth: { rate: rate(0.08) }, honest: true } },
  { id: 'S2', label: 'Ratios faux (V1 : SQ pausé 0,83, DL pausé 0,80, 2 temps 0,92), ressenti honnête', o: { plan: MAINT_YEAR, truth: { rate: rate(0.08), ratios: OFF_RATIOS }, honest: true } },
  { id: 'S3', label: 'Ratios faux, ton cas (sèche puis maintien)', o: { plan: USER_YEAR, truth: { rate: USER_RATE, ratios: OFF_RATIOS }, honest: true } },
];
function straightStudy(N) {
  return STRAIGHT_SCENARIOS.map((sc) => {
    const base = Object.assign({ E0 }, sc.o);
    return { id: sc.id, label: sc.label, modes: ['none', 'ratio', 'transfer'].reduce((a, mode) => { a[mode] = runScenario(Object.assign({}, base, { straight: mode }), N); return a; }, {}) };
  });
}
function straightTransferRule(N) { return compareOptions({ straight: 'ratio' }, { straight: 'transfer' }, N); }

// ---------- v0.6, lot 6 · Réponse à l'affûtage apprise (§13.3). Des athlètes dont le vrai gain d'affûtage r n'est pas
// toujours 1 % font 4 compétitions, une par prépa, au maintien. À chacune, l'e1RM du moteur en fin de Réalisation s'écarte
// de la vraie force de σ = 1,25 % (l'ordre de l'erreur de suivi des simulations du §11.8), la forme du jour de σ = 1,5 %,
// et le RPE annoncé après chaque essai de σ = 0,5 (arrondi au demi-point). Les essais suivent le moteur : attempts, puis
// nextAttempt en direct (3e visé à RPE 9,5) ; un essai passe si sa charge ne dépasse pas le vrai max du jour. Bonus fixe
// (1 %) contre bonus appris (learnTaper), avec les mêmes tirages. Mesures sur les compétitions 2 à 4 (la 1re est la même
// dans les deux cas) : erreur du PM (|PM / (S × (1 + r)) − 1|, la règle d'adoption porte sur elle), total réalisé / somme
// des vrais max du jour, part des essais ratés.
const TAPER_SCENARIOS = [
  { id: 'R0', label: 'Aucun gain d\'affûtage (r = 0 %)', r: () => 0 },
  { id: 'R1', label: 'Gain de 1 % (le défaut du moteur)', r: () => 0.01 },
  { id: 'R2', label: 'Gain de 2 %', r: () => 0.02 },
  { id: 'R3', label: 'Gain de 3 %', r: () => 0.03 },
  { id: 'RX', label: 'Gain propre à chacun, de −0,5 à 3,5 %', r: (rr) => -0.005 + 0.04 * rr() },
  { id: 'RL', label: 'Gain propre à chacun, validateur paresseux (e1RM suivi à σ = 2 %)', r: (rr) => -0.005 + 0.04 * rr(), noise: { track: 0.02 } },
  { id: 'RB', label: 'Gain propre à chacun, RPE peu fiable (σ = 0,75)', r: (rr) => -0.005 + 0.04 * rr(), noise: { rpe: 0.75 } },
];
const TAPER_NOISE = { track: 0.0125, form: 0.015, rpe: 0.5, meets: 4 };
// RPE ressenti d'un single à la fraction x du vrai max du jour (table RPE), annoncé avec un bruit, au demi-point, de 6 à 10
function singleRpe(x, noise) { return Math.min(10, Math.max(6, Math.round(2 * (11 - repsMax(x) + noise)) / 2)); }
function taperAthlete(sc, seed, learn) {
  const r0 = rng(seed), r = sc.r(r0), opt = { inc: 2.5, buffer: 0.02, delta: 1 }, nz = Object.assign({}, TAPER_NOISE, sc.noise || {});
  // Tous les tirages d'abord : les deux règles voient les mêmes athlètes, les mêmes jours et les mêmes RPE annoncés
  const draws = [];
  for (let m = 0; m < nz.meets; m++) {
    const d = {};
    P.LIFTS.forEach((l) => { d[l] = { e: nz.track * gauss(r0), f: nz.form * gauss(r0), rpe: [0, 1, 2].map(() => nz.rpe * gauss(r0)) }; });
    draws.push(d);
  }
  let bonus = P.TAPER.def;
  const out = { pmErr: 0, eff: 0, miss: 0, n: 0, bonus: 0 };
  let tried = 0, missed = 0;
  draws.forEach((d, m) => {
    const S = {}, E = {}, M = {};
    P.LIFTS.forEach((l) => { S[l] = E0[l] * (1 + 0.03 * m); E[l] = S[l] * (1 + d[l].e); M[l] = S[l] * (1 + r) * (1 + d[l].f); });
    const att = P.attempts(E, 'maintenance', Object.assign({}, opt, { taper: bonus }));
    const done = {};
    let total = 0, best = 0, err = 0;
    P.LIFTS.forEach((l) => {
      done[l] = [];
      for (let n = 1; n <= 3; n++) {
        const nx = P.nextAttempt({ lift: l, mode: 'meet', planned: att[l], done: done[l], opt });
        if (nx.pass) break;
        const made = nx.load <= M[l] + 1e-9;
        done[l].push({ load: nx.load, made, rpe: made ? singleRpe(nx.load / M[l], d[l].rpe[n - 1]) : null });
      }
      const ok = done[l].filter((x) => x.made).map((x) => x.load);
      total += ok.length ? Math.max.apply(null, ok) : 0; best += M[l];
      err += Math.abs(att[l].pm / (S[l] * (1 + r)) - 1) / 3;
      if (m > 0) { tried += done[l].length; missed += done[l].filter((x) => !x.made).length; }
    });
    if (m > 0) { out.pmErr += err; out.eff += total / best; out.n++; }
    if (learn) bonus = P.learnTaper({ prev: bonus, E, done, phase: 'maintenance', opt }).bonus;
  });
  out.pmErr /= out.n; out.eff /= out.n; out.miss = tried ? missed / tried : 0; out.bonus = bonus; out.r = r;
  return out;
}
function taperStudy(N) {
  N = N || 2000;
  const rows = TAPER_SCENARIOS.map((sc) => {
    const arms = [false, true].map((learn) => {
      const a = { pmErr: 0, eff: 0, miss: 0, bonus: 0, bonusErr: 0 };
      for (let i = 0; i < N; i++) {
        const x = taperAthlete(sc, 7000 + i, learn);
        a.pmErr += x.pmErr / N; a.eff += x.eff / N; a.miss += x.miss / N; a.bonus += x.bonus / N; a.bonusErr += Math.abs(x.bonus - x.r) / N;
      }
      return a;
    });
    return { id: sc.id, label: sc.label, fixed: arms[0], learned: arms[1], base: arms[0].pmErr, rule: arms[1].pmErr, change: arms[1].pmErr / arms[0].pmErr - 1 };
  });
  const mean = (k) => rows.reduce((x, r) => x + r[k], 0) / rows.length;
  const gain = 1 - mean('rule') / mean('base');
  const worst = rows.reduce((x, r) => (r.change > x.change ? r : x), rows[0]);
  return { rows, gain, worst, adopt: gain >= ADOPT.gain && worst.change <= ADOPT.worst };
}

// ---------- v0.6, lot 7 · e1RM par filtre de Kalman (§11.9). Base : la v0.5, où le filtre ne donne que la fourchette ;
// règle : le mode auto, où le filtre fixe l'e1RM quand les retours sont informatifs (sinon la v0.5). Scénarios habituels,
// plus des athlètes au RPE plus ou moins fiable et des validateurs à moitié paresseux. Le filtre seul (« kalman ») est
// comparé aussi. Robustesse : la même comparaison avec deux autres e1RM de départ (l'arrondi des premières charges pèse
// sur les validateurs paresseux, qui ne corrigent jamais rien).
const KALMAN_SCENARIOS = [
  { id: 'N1', label: 'RPE précis (σ = 0,25)', o: { plan: MAINT_YEAR, truth: { rate: rate(0.08) }, honest: true, rpeNoise: 0.25 } },
  { id: 'N2', label: 'RPE peu fiable (σ = 1)', o: { plan: MAINT_YEAR, truth: { rate: rate(0.08) }, honest: true, rpeNoise: 1 } },
  { id: 'L1', label: 'À moitié paresseux : 50 % des top sets validés « comme prévu » d\'office', o: { plan: MAINT_YEAR, truth: { rate: rate(0.08) }, honest: true, lazyShare: 0.5 } },
  { id: 'L2', label: 'Presque paresseux : 80 % des top sets validés « comme prévu » d\'office', o: { plan: MAINT_YEAR, truth: { rate: rate(0.08) }, honest: true, lazyShare: 0.8 } },
];
const E0_ALT = [{ squat: 171.3, bench: 116.2, deadlift: 176.4 }, { squat: 168.7, bench: 113.9, deadlift: 173.6 }];
function kalmanStudy(N) {
  const scs = SCENARIOS.concat(KALMAN_SCENARIOS);
  return {
    auto: compareOptions({ e1rm: 'v05' }, { e1rm: 'auto' }, N, scs),
    kalman: compareOptions({ e1rm: 'v05' }, { e1rm: 'kalman' }, N, scs),
    alt: E0_ALT.map((e0) => compareOptions({ e1rm: 'v05', E0: e0 }, { e1rm: 'auto' }, N, scs)),
  };
}
// ---------- v0.6, lot 7 · Fiabilité du RPE (§11.9) : ρ estimé par rpeReliability règle le bruit d'observation du filtre
function reliabilityStudy(N) { return compareOptions({ e1rm: 'auto' }, { e1rm: 'auto', reliability: true }, N, SCENARIOS.concat(KALMAN_SCENARIOS)); }

// ---------- v0.6, lot 7 · Journal d'exemple (§15.1) : 16 semaines de sèche d'un athlète virtuel (tes e1RM de départ,
// gain réel de 3 %/an en sèche), au format d'un vrai journal : semaines du plan, top sets et back-offs validés en un geste,
// pesées du matin (−0,5 %/sem., bruit de 0,5 %, rythme de la semaine, 15 % d'oubli), check-ins (note de 1 à 5).
// calibrate.js le rejoue ; test.js vérifie qu'il retrouve l'e1RM du moteur. Usage : node simulate.js --journal
const JOURNAL_START = '2026-09-07';
function dateOf(start, day) { return new Date(Date.parse(start + 'T00:00:00Z') + day * 86400000).toISOString().slice(0, 10); }
function exampleJournal(seed) {
  seed = seed == null ? 4242 : seed;
  const plan = yearPlan([['deficit', 2]]);
  const journal = { weeks: [], sets: [] };
  const sim = simulate({ plan, E0, truth: { rate: USER_RATE }, honest: true, backoffs: true, e1rm: 'auto', seed, journal });
  const r = rng(seed ^ 0x51ed27), days = 7 * plan.length, weighIns = [], checkins = [];
  for (let d = 0; d < days; d++) {
    if (r() < 0.15) continue;
    const dow = d % 7, wk = dow === 6 || dow === 0 ? 0.0035 : dow === 5 ? 0.00175 : 0;
    weighIns.push({ date: dateOf(JOURNAL_START, d), kg: +(82.3 * Math.pow(1 - 0.005, d / 7) * (1 + wk + 0.005 * gauss(r))).toFixed(1) });
  }
  const trainDays = [...new Set(journal.sets.map((x) => x.day))];
  trainDays.forEach((d) => { if (r() < 0.8) checkins.push({ date: dateOf(JOURNAL_START, d), note: [2, 3, 3, 4, 4, 4, 4, 5, 5, 5][Math.floor(r() * 10)] }); });
  const out = {
    format: 'journal-moteur', version: 1,
    athlete: { level: 'intermediate', phase: 'deficit', E0: Object.assign({}, E0), inc: 2.5, start: JOURNAL_START, tpl: 5, bodyweight: 82.3, category: 83 },
    weeks: journal.weeks,
    sets: journal.sets.map((x) => { const y = Object.assign({ date: dateOf(JOURNAL_START, x.day) }, x); delete y.day; return y; }),
    weighIns, checkins,
  };
  return { journal: out, sim };
}

// Texte du journal : une entrée par ligne (lisible, et un diff court quand une règle change)
function journalText(j) {
  const arr = (xs) => '[\n' + xs.map((x) => '  ' + JSON.stringify(x)).join(',\n') + '\n ]';
  return '{\n' + Object.keys(j).map((k) => ' ' + JSON.stringify(k) + ': ' + (Array.isArray(j[k]) ? arr(j[k]) : JSON.stringify(j[k]))).join(',\n') + '\n}\n';
}

function runAll(N) {
  return SCENARIOS.map((sc) => {
    const base = Object.assign({ E0 }, sc.o);
    return { id: sc.id, group: sc.group, label: sc.label, weeks: sc.o.plan.length, v05: runScenario(base, N), v04: runScenario(Object.assign({}, base, { engine: 'v04' }), N) };
  });
}

if (require.main === module && process.argv.indexOf('--journal') >= 0) {
  const f = require('path').join(__dirname, 'exemple-journal.json');
  require('fs').writeFileSync(f, journalText(exampleJournal().journal));
  console.log('écrit :', f);
} else if (require.main === module) {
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
  console.log('\nv0.6, lot 4 · Courbe reps-% apprise (§11.5), règle d\'adoption sur les scénarios habituels et K1 à K4');
  {
    const c = curveStudy(N);
    console.log(`   erreur moyenne ${c.gain >= 0 ? '−' : '+'}${pc(Math.abs(c.gain))}, pire scénario ${c.worst.id} ${c.worst.change >= 0 ? '+' : '−'}${pc(Math.abs(c.worst.change))} → ${c.adopt ? 'ADOPTÉE' : 'option'}`);
    c.rows.forEach((r) => console.log(`      ${r.id} : |suivi| ${pc(r.base)} → ${pc(r.rule)} (${r.change >= 0 ? '+' : ''}${(r.change * 100).toFixed(1)} %), raté ${pc(r.a.failed)} → ${pc(r.b.failed)}, ` +
      `effort 1–3 reps ${r.a.gapLo.toFixed(2)} → ${r.b.gapLo.toFixed(2)}, 6 reps et plus ${r.a.gapHi.toFixed(2)} → ${r.b.gapHi.toFixed(2)}`));
  }
  console.log('\nv0.6, lot 4 · Buffer de fatigue appris (§9.3) : back-offs sans → avec apprentissage');
  bufferStudy(N).forEach((x) => console.log(`   ${x.id} ${x.label} : écart au RPE prévu ${x.off.boGap.toFixed(2)} → ${x.on.boGap.toFixed(2)} (|${x.off.boAbs.toFixed(2)}| → |${x.on.boAbs.toFixed(2)}|), ` +
    `back-offs à la limite ${pc(x.off.boGrind)} → ${pc(x.on.boGrind)}, arrêts ${pc(x.off.boStops)} → ${pc(x.on.boStops)}, |suivi| ${pc(x.off.absTrackErr)} → ${pc(x.on.absTrackErr)}`));
  console.log('\nv0.6, lot 4 · Séries droites (§11.4) : sans ressenti / ratio appris / règle candidate (lift aussi)');
  straightStudy(N).forEach((x) => {
    const f = (v) => `|écart| ${v.techAbs.toFixed(2)} RPE, ≥ +1,5 RPE ${pc(v.techHard)}, variantes |${pc(v.techVarErr)}|, |suivi| ${pc(v.absTrackErr)}, raté ${pc(v.failed)}`;
    console.log(`   ${x.id} ${x.label}\n      sans : ${f(x.modes.none)}\n      ratio : ${f(x.modes.ratio)}\n      lift aussi : ${f(x.modes.transfer)}`);
  });
  {
    const c = straightTransferRule(N);
    console.log(`   Règle candidate (le lift bouge aussi), contre « ratio » : erreur moyenne ${c.gain >= 0 ? '−' : '+'}${pc(Math.abs(c.gain))}, pire scénario ${c.worst.id} ${c.worst.change >= 0 ? '+' : '−'}${pc(Math.abs(c.worst.change))} → ${c.adopt ? 'ADOPTÉE' : 'option'}`);
    c.rows.forEach((r) => console.log(`      ${r.id} : |suivi| ${pc(r.base)} → ${pc(r.rule)} (${r.change >= 0 ? '+' : ''}${(r.change * 100).toFixed(1)} %)`));
  }
  console.log('\nv0.6, lot 6 · Réponse à l\'affûtage (§13.3) : bonus fixe de 1 % → bonus appris, compétitions 2 à 4');
  {
    const c = taperStudy(Math.max(N * 10, 2000));
    console.log(`   erreur moyenne du PM ${c.gain >= 0 ? '−' : '+'}${pc(Math.abs(c.gain))}, pire scénario ${c.worst.id} ${c.worst.change >= 0 ? '+' : '−'}${pc(Math.abs(c.worst.change))} → ${c.adopt ? 'ADOPTÉE' : 'option'}`);
    c.rows.forEach((r) => console.log(`      ${r.id} ${r.label} : |PM| ${pc(r.fixed.pmErr)} → ${pc(r.learned.pmErr)} (${r.change >= 0 ? '+' : ''}${(r.change * 100).toFixed(1)} %), ` +
      `total / max du jour ${pc(r.fixed.eff)} → ${pc(r.learned.eff)}, essais ratés ${pc(r.fixed.miss)} → ${pc(r.learned.miss)}, bonus appris ${pc(r.learned.bonus)} (écart au vrai ${pc(r.learned.bonusErr)})`));
  }
  console.log('\nv0.6, lot 7 · e1RM (§11.9) : v0.5 (le filtre ne donne que la fourchette) → mode auto (le filtre fixe l\'e1RM si les retours sont informatifs)');
  {
    const k = kalmanStudy(N);
    const verdict = (c) => `erreur moyenne ${c.gain >= 0 ? '−' : '+'}${pc(Math.abs(c.gain))}, pire scénario ${c.worst.id} ${c.worst.change >= 0 ? '+' : '−'}${pc(Math.abs(c.worst.change))} → ${c.adopt ? 'ADOPTÉE' : 'option'}`;
    const avg = (c, f) => c.rows.reduce((a, r) => a + f(r), 0) / c.rows.length;
    console.log(`   mode auto : ${verdict(k.auto)} ; fourchette à ± 1 écart type ${pc(avg(k.auto, (r) => r.b.cover1))}, ± 2 ${pc(avg(k.auto, (r) => r.b.cover2))} (v0.5 : ${pc(avg(k.auto, (r) => r.a.cover1))}, ${pc(avg(k.auto, (r) => r.a.cover2))})`);
    k.auto.rows.forEach((r) => console.log(`      ${r.id} ${r.label} : |suivi| ${pc(r.base)} → ${pc(r.rule)} (${r.change >= 0 ? '+' : ''}${(r.change * 100).toFixed(1)} %), ` +
      `biais ${pc(r.a.trackErr)} → ${pc(r.b.trackErr)}, quadratique ${pc(r.a.sqErr)} → ${pc(r.b.sqErr)}, filtre aux commandes ${pc(r.b.kfShare)} des top sets, ` +
      `fourchette ±${pc(r.b.bandRel)} (± 1 σ : ${pc(r.b.cover1)}), raté ${pc(r.a.failed)} → ${pc(r.b.failed)}, à la limite ${pc(r.a.grind)} → ${pc(r.b.grind)}` +
      (r.a.reconvergedMedian != null ? `, recalage ${r.a.reconvergedMedian} → ${r.b.reconvergedMedian} sem.` : '')));
    console.log(`   filtre seul (toujours aux commandes) : ${verdict(k.kalman)}`);
    k.kalman.rows.filter((r) => r.change > ADOPT.worst).forEach((r) => console.log(`      ${r.id} : |suivi| ${pc(r.base)} → ${pc(r.rule)} (+${(r.change * 100).toFixed(1)} %)`));
    k.alt.forEach((c, i) => console.log(`   mode auto, e1RM de départ ${E0_ALT[i].squat} / ${E0_ALT[i].bench} / ${E0_ALT[i].deadlift} : ${verdict(c)}`));
  }
  console.log('\nv0.6, lot 7 · Fiabilité du RPE (§11.9) : mode auto, ρ = 1 → ρ appris');
  {
    const c = reliabilityStudy(N);
    console.log(`   erreur moyenne ${c.gain >= 0 ? '−' : '+'}${pc(Math.abs(c.gain))}, pire scénario ${c.worst.id} ${c.worst.change >= 0 ? '+' : '−'}${pc(Math.abs(c.worst.change))} → ${c.adopt ? 'ADOPTÉE' : 'option'}`);
    c.rows.forEach((r) => console.log(`      ${r.id} : |suivi| ${pc(r.base)} → ${pc(r.rule)} (${r.change >= 0 ? '+' : ''}${(r.change * 100).toFixed(1)} %), ρ estimé ${r.b.rho.toFixed(2)}`));
  }
  console.log('\nv0.6 · Bruit des pesées : part des semaines classées « sèche agressive » (> 0,75 %/sem.) et F4');
  weightNoise(4000).forEach((x) => console.log(`   vitesse réelle ${(x.rate * 100).toFixed(2)} %/sem. : agressive sur 1 semaine ${pc(x.oneWeek)}, sur 2 semaines ${pc(x.twoWeeks)}, F4 ${pc(x.F4)}`));
  console.log(`(${((Date.now() - t0) / 1000).toFixed(1)} s)`);
}
module.exports = { simulate, runScenario, runAll, yearPlan, SCENARIOS, ENGINES, E0, OFF_RATIOS, USER_RATE, EARLY_WEEKS, TOO_EASY, repsMax, rng, gauss, weightNoise, WEIGHT_RATES, ADOPT, RULES_TESTED, compareRule,
  SPIKE, FATIGUE_SCENARIOS, fatigueStudy,
  repsMaxS, compareOptions, CURVE_SCENARIOS, curveStudy, BUFFER_SCENARIOS, bufferStudy, STRAIGHT_SCENARIOS, straightStudy, straightTransferRule, MAINT_YEAR, USER_YEAR,
  TAPER_SCENARIOS, TAPER_NOISE, singleRpe, taperAthlete, taperStudy,
  KALMAN_SCENARIOS, E0_ALT, kalmanStudy, reliabilityStudy, JOURNAL_START, dateOf, exampleJournal, journalText };
