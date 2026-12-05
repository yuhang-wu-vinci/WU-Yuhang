// Orchestrateur de l'app (« coach ») : il enchaîne les fonctions pures du moteur (engine.js, spécification v0.7) dans le
// temps réel. Le moteur sait calculer une semaine, valider une série, décider en fin de semaine ou faire un bilan de
// cycle ; le coach sait quel jour on est, quelle séance vient, ce qui a été fait, et il appelle la bonne fonction au bon
// moment (boucle automatique, §3 de la spécification) :
//   inscription      create            plan (buildPlan), lift prioritaire (detectPriority), calendrier (placeDeloads)
//   séance du jour   sessionCalc       weekSessions → sessionToday (check-in, série témoin) → sessionWarmups → trimSession
//   série validée    act, sessionCalc   applyTopSetKF, backoffAfter, backoffCheck, applyStraightSet (rejoués depuis l'état
//                                      du début de séance : une erreur de saisie se corrige) ; la première série cochée
//                                      commence la séance ; chaque série porte son repos (restFor) et le déroulé dit
//                                      laquelle vient ensuite (steps)
//   fin de séance    finishSession     état du moteur, buffers (applyBackoffs), renforcement (accessoryNext), douleur,
//                                      journal, rythme de l'athlète (learnPace)
//   fin de semaine   advance           fatigueSignals → weeklyDecision → deload repoussé (canPushDeload) → weekKF
//   semaine perdue   advance           lostWeek, absence, repriseE1rm
//   fin de cycle     runCycleReview    cycleReview, detectPriority, weakPoints, rotateVariants, markNewVariants, cycle suivant
//   phase, compétition, calendrier     setPhase + freezeWave, replanComp, placeDeloads
// Aucune règle d'entraînement n'est écrite ici : elles sont toutes dans le moteur. Le document (« doc ») est un objet JSON
// simple, que l'app enregistre tel quel. Aucune dépendance : Node (require) et navigateur (window.PLCoach).
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory(require('./engine.js'));
  else root.PLCoach = factory(root.PLEngine);
})(typeof self !== 'undefined' ? self : this, function (P) {
  'use strict';

  const LIFTS = P.LIFTS;
  const SCHEMA = 1;
  const DAYS = ['Lun', 'Mar', 'Mer', 'Jeu', 'Ven', 'Sam', 'Dim'];
  const DAY_LONG = { Lun: 'Lundi', Mar: 'Mardi', Mer: 'Mercredi', Jeu: 'Jeudi', Ven: 'Vendredi', Sam: 'Samedi', Dim: 'Dimanche' };
  const LIFT_NAME = { squat: 'Squat', bench: 'Bench', deadlift: 'Deadlift' };
  const RATE_DEFAULT = { deficit: -0.005, maintenance: 0, surplus: 0.0025 };
  const ZONES = { shoulder: 'Épaule', knee: 'Genou', low_back: 'Bas du dos', elbow: 'Coude', hip: 'Hanche', wrist: 'Poignet', other: 'Autre' };
  // Reprise (§14) : une semaine sans entraînement → e1RM × 0,97 ; 14 jours ou plus → × 0,95. Un deload sauté seul est un
  // deload passif (§7.10) : rien.
  const IDLE = { one: P.REPRISE.lostWeek, two: P.REPRISE.absence };
  const REST_KEYS = ['short', 'normal', 'long'];

  // ---------- Dates : un jour est un entier, jour 0 = lundi de la 1re semaine du plan (comme dans le moteur)
  function clone(x) { return x == null ? x : JSON.parse(JSON.stringify(x)); }
  function isoOf(n) { return new Date(n * 86400000).toISOString().slice(0, 10); }
  function addDays(date, n) { return isoOf(P.dayOf(date) + n); }
  function mondayOf(date) { const n = P.dayOf(date); return isoOf(n - ((n % 7) + 10) % 7); }
  function dayNum(doc, date) { return P.dayOf(date) - P.dayOf(doc.start); }
  function weekIndex(doc, date) { return Math.floor(dayNum(doc, date) / 7); }
  function dateOfDay(doc, n) { return addDays(doc.start, n); }
  function dayName(doc, date) { return DAYS[((dayNum(doc, date) % 7) + 7) % 7]; }
  function zeros() { return { squat: 0, bench: 0, deadlift: 0 }; }
  function mean(xs) { return xs.length ? xs.reduce(function (a, b) { return a + b; }, 0) / xs.length : 0; }

  // ---------- Paramètres du moteur
  function normInc(inc) {
    const ok = function (x) { return [1, 2, 2.5, 5].indexOf(+x) >= 0 ? +x : 2.5; };
    if (inc && typeof inc === 'object') return { squat: ok(inc.squat), bench: ok(inc.bench), deadlift: ok(inc.deadlift) };
    return { squat: ok(inc), bench: ok(inc), deadlift: ok(inc) };
  }
  function optOf(doc, st) {
    const p = doc.profile;
    return { inc: p.inc, buffer: 0.02, delta: 1, buffers: (st || doc.st).buffers || {}, equipment: p.equipment || [], pullups: { weighted: !!p.pullupsWeighted },
      rest: REST_KEYS.indexOf(p.rest) >= 0 ? p.rest : 'normal' };
  }
  // Durées (§14) : le déroulé réel de la séance, au rythme appris de l'athlète (learnPace)
  function paceOf(doc) { return doc.pace > 0 ? doc.pace : P.PACE.def; }
  function timeOf(doc, p) { return { E: p.E, opt: p.opt, ratios: p.ratios, pace: paceOf(doc) }; }
  function phaseOf(doc, w) { return P.phaseAt(doc.timeline, 7 * Math.max(0, w)); }
  function rateOf(doc, w) {
    let r = null;
    doc.timeline.forEach(function (p) { if (p.start <= 7 * Math.max(0, w)) r = p.targetRate; });
    return r == null ? RATE_DEFAULT[phaseOf(doc, w)] : r;
  }
  function modsOf(doc, w) {
    const deficit = phaseOf(doc, w) === 'deficit';
    return { priorityLift: doc.flags.priorityLift || null, aggressive: !!doc.flags.aggressive, volumeOffset: doc.learn.volumeOffset,
      rpeBonus: deficit ? doc.learn.rpeBonus : {}, techCap: doc.flags.techCap || {} };
  }
  function accStates(doc) {
    const out = {};
    Object.keys(P.ACCESSORIES).forEach(function (k) { out[k] = doc.acc[k] || {}; });
    return out;
  }
  function params(doc, w, st) {
    st = st || doc.st;
    return { plan: doc.plan, w: w, tpl: doc.profile.tpl, phase: phaseOf(doc, w), E: st.E, opt: optOf(doc, st), mods: modsOf(doc, w),
      ratios: st.ratios, variants: doc.variants.variants, pain: doc.pain, acc: accStates(doc) };
  }
  function weighLogs(doc) { return doc.weighIns.map(function (x) { return { day: dayNum(doc, x.date), kg: x.kg }; }); }
  // Poids de corps connu : moyenne sur 7 jours, sinon dernière pesée, sinon poids du profil
  function bodyweightOf(doc, end) {
    const logs = weighLogs(doc);
    if (logs.length) {
      const last = logs.reduce(function (a, b) { return b.day >= a.day ? b : a; });
      const a7 = P.avg7(logs, end == null ? last.day : end);
      return a7 != null ? a7 : last.kg;
    }
    return doc.profile.bodyweight || null;
  }

  // ---------- Libellés des semaines
  function weekShort(wk) {
    if (wk.off) return 'REPOS';
    if (wk.peak) return { R1: 'RÉAL', R2: 'MOCK', R3: 'RÉAL', TAPER: 'AFF.', COMP: 'COMP.' }[wk.peak];
    if (wk.post) return 'RÉCUP';
    return { ACC: 'ACC', TRANS: 'TRANS', INT: 'INT', DELOAD: 'DELOAD', CALIB: 'INTRO', OFF: 'REPOS' }[wk.block];
  }
  function weekName(wk) {
    if (wk.off) return wk.absence ? 'Absence' : wk.block === 'DELOAD' ? 'Deload passif (sans salle)' : 'Semaine sans salle';
    if (wk.peak) return { R1: 'Réalisation · singles @ 8', R2: 'Réalisation · mock meet', R3: 'Réalisation · derniers singles', TAPER: 'Affûtage · ouvertures', COMP: 'Semaine de compétition' }[wk.peak];
    if (wk.post) return 'Transition · récupération après la compétition';
    if (wk.block === 'DELOAD') return wk.reactive ? 'Deload réactif' : 'Deload' + (wk.prevBlock ? ' après ' + P.BLOCKS[wk.prevBlock].label.toLowerCase() : '');
    if (wk.block === 'CALIB') return 'Semaine d\'introduction';
    const base = P.BLOCKS[wk.block].label;
    if (wk.pushed) return base + ' · semaine en plus';
    return base + ' · semaine ' + wk.k + ' sur ' + wk.L + (wk.reprise ? ' · reprise' : '') + (wk.busy ? ' · allégée' : '');
  }
  function blockClass(wk) {
    if (wk.off) return 'off';
    if (wk.peak) return wk.peak === 'R1' || wk.peak === 'R3' ? 'real' : 'peak';
    return wk.block.toLowerCase();
  }

  // ---------- Événements affichés à l'athlète (bilans de semaine et de cycle, semaine perdue…)
  function pushEvent(doc, ev) {
    doc.seq = (doc.seq || 0) + 1;
    doc.events.push(Object.assign({ id: doc.seq, seen: false }, ev));
    if (doc.events.length > 40) doc.events = doc.events.slice(-40);
    return doc.seq;
  }
  // Le document reste petit au fil des années : au-delà de 13 mois, une pesée et un point de courbe par semaine ; les
  // notes de forme et les e1RM de fin de semaine ne servent que quelques semaines (§12.1).
  function compact(doc) {
    const now = 7 * doc.w, old = now - 400;
    if (doc.hist.length > 600) {
      const seen = {};
      doc.hist = doc.hist.filter(function (h, i) { if (h.d >= old || i === 0) return true; const k = Math.floor(h.d / 7); if (seen[k]) return false; seen[k] = true; return true; });
    }
    if (doc.weighIns.length > 800) {
      const seen = {};
      doc.weighIns = doc.weighIns.filter(function (x) { const d = dayNum(doc, x.date); if (d >= old) return true; const k = Math.floor(d / 7); if (seen[k]) return false; seen[k] = true; return true; });
    }
    if (doc.checkins.length > 120) doc.checkins = doc.checkins.slice(-120);
    for (let i = 0; i < doc.w - 12 && i < doc.eHist.length; i++) doc.eHist[i] = null;
  }

  // ---------- Plan : toute modification passe par setPlan (les semaines à venir ne gardent pas les marques des semaines faites)
  function setPlan(doc, plan) {
    doc.plan = plan.map(function (x, i) {
      if (i <= doc.w) return x;
      if (x.missed == null && x.phase == null && x.reviewed == null) return x;
      const c = Object.assign({}, x);
      delete c.missed; delete c.phase; delete c.reviewed;
      return c;
    });
    keepWave(doc);
  }
  // INV-09 dans le temps réel. Quand le bloc en cours est raccourci (deload avancé par le calendrier ou par un changement
  // de phase), le moteur renumérote ses semaines et la vague RPE remonte d'autant : sur le papier le plan reste valide,
  // mais la semaine suivante sauterait de plus de 0,5 RPE par rapport à la semaine réellement faite. Le bloc garde donc
  // la vague sur laquelle il a commencé (doc.wave, posé à l'entrée dans la semaine) : il finit simplement sous son plafond.
  // Un bloc qui s'allonge garde la renumérotation du moteur (le RPE ne monte pas plus vite). Une semaine 1 pas encore
  // commencée prend la nouvelle vague.
  function keepWave(doc) {
    const a = doc.wave, wk = doc.plan[doc.w];
    if (!a || a.w !== doc.w || !wk || wk.off || !P.isLoadingWeek(wk) || wk.block !== a.block) return;
    if (a.k === 1 && !weekStarted(doc)) { doc.wave = { w: a.w, block: a.block, k: wk.k, L: wk.L }; return; }
    const off = a.L - a.k;
    if (wk.L - wk.k >= off) return;
    const r = P.runOf(doc.plan, doc.w), L = wk.k + off;
    for (let i = r.s; i <= r.e; i++) doc.plan[i] = Object.assign({}, doc.plan[i], { L: L });
    const d = doc.plan[r.e + 1];
    if (d && d.block === 'DELOAD') doc.plan[r.e + 1] = Object.assign({}, d, { prevBlock: wk.block, prevL: L, prevK: doc.plan[r.e].k });
  }
  function newCycle(n, E0, first, ratios0) {
    return { n: n, E0: clone(E0), first: !!first, predictions: 0, loadingWeeks: 0, fatigueWeeks: 0, feedback: zeros(), eControl: null, ratios0: clone(ratios0 || {}) };
  }
  function newWeek() { return { sessions: {}, tops: [], misses: zeros(), F6: false, painLifts: [] }; }
  function buildInitialPlan(doc) {
    const p = doc.profile, phase = phaseOf(doc, 0);
    const o = { phase: phase, level: p.level, calib: p.certainty === 'unsure', newAthlete: p.certainty !== 'known' };
    if (doc.comp && doc.comp.date) {
      const W = weekIndex(doc, doc.comp.date) + 1;
      if (W >= 1) return P.buildPlan(Object.assign({ goal: 'comp', weeks: W }, o));
      doc.comp = null;
    }
    return P.buildPlan(Object.assign({ goal: 'offseason' }, o));
  }
  function appendCycle(doc) {
    const w0 = doc.plan.length, last = doc.plan[w0 - 1];
    const afterMeet = !!last && last.block === 'COMP' && !last.off;
    setPlan(doc, doc.plan.concat(P.buildPlan({ goal: 'offseason', phase: phaseOf(doc, w0), level: doc.profile.level, afterMeet: afterMeet })));
  }

  // ---------- Lift prioritaire (§6.4) : détecté par le moteur, le choix de l'athlète l'emporte
  function refreshPriority(doc) {
    const p = doc.profile, bw = bodyweightOf(doc) || p.classLimit || null;
    const d = P.detectPriority({ E: doc.st.E, sex: p.sex, bodyweight: bw || undefined, reviews: doc.reviews,
      chosen: p.priority && p.priority !== 'auto' ? p.priority : null });
    doc.flags.priorityLift = d.lift;
    const why = d.ranked[0] ? d.candidates[d.ranked[0]].map(function (c) { return c.detail; }) : [];
    doc.flags.priorityInfo = { source: d.source, suggested: d.ranked[0] || null, why: why, ratios: d.ratios,
      percentiles: d.percentiles ? { cls: d.percentiles.cls, squat: d.percentiles.squat, bench: d.percentiles.bench, deadlift: d.percentiles.deadlift, total: d.percentiles.total } : null };
    return d;
  }

  // ---------- Calendrier (§7.10) : les semaines marquées par l'athlète sont des dates. Après chaque changement de structure
  // du plan (semaine insérée, deload déplacé…), les marques sont remises sur leur semaine.
  // Inverse de markReprise du moteur (RPE −1 jusqu'à la fin du bloc, séries au plancher) pour une reprise qui n'a plus lieu
  function unmarkReprise(plan, i) {
    const wk = plan[i];
    if (!wk || !wk.reprise) return;
    const e = P.isLoadingWeek(wk) ? P.runOf(plan, i).e : i;
    for (let j = i; j <= e; j++) {
      const x = Object.assign({}, plan[j]);
      ['rpeAdj', 'techAdj'].forEach(function (key) {
        if (!x[key]) return;
        const a = {};
        LIFTS.forEach(function (l) { const v = (x[key][l] || 0) + 1; if (v < -1e-9) a[l] = v; });
        if (Object.keys(a).length) x[key] = a; else delete x[key];
      });
      if (j === i) { delete x.floorSets; delete x.reprise; }
      plan[j] = x;
    }
  }
  function applyCalendar(doc) {
    const phase = phaseOf(doc, doc.w + 1);
    let plan = doc.plan.map(function (x) { return Object.assign({}, x); });
    doc.calendar = doc.calendar.filter(function (m) { return weekIndex(doc, m.date) > doc.w; });
    const marks = doc.calendar.map(function (m) { return { m: m, b: weekIndex(doc, m.date) }; }).sort(function (a, b) { return a.b - b.b; });
    const at = {};
    marks.forEach(function (x) { at[x.m.id] = x.b; });
    // 1. Marques qui ne sont plus sur leur semaine (plan décalé, marque retirée) : effet annulé. Un deload déplacé pour
    //    la marque retourne à sa place si le plan le permet.
    for (let i = plan.length - 1; i > doc.w; i--) {
      const wk = plan[i];
      if (wk.cal == null || at[wk.cal] === i) continue;
      if (wk.block === 'OFF') { plan.splice(i, 1); unmarkReprise(plan, i); continue; }
      if (wk.off) { delete wk.off; unmarkReprise(plan, i + 1); }
      const act = wk.calAct;
      delete wk.busy; delete wk.cal; delete wk.calAct;
      if (wk.block === 'DELOAD' && (act === 'deload_advanced' || act === 'deload_delayed') && i - 1 > doc.w) {
        const back = P.moveDeload(plan, i, act === 'deload_advanced' ? 1 : -1);
        if (back && !P.streakViolations(back, phase).length) plan = back;
      }
    }
    // 2. Marques à placer
    marks.forEach(function (x) {
      const wk = plan[x.b];
      if (!wk) return;
      const ok = x.m.kind === 'off' ? !!wk.off : (!!wk.busy || wk.block === 'DELOAD' || !!wk.off || !!wk.peak);
      if (!ok) {
        if (x.m.kind === 'off' && wk.reprise) unmarkReprise(plan, x.b);
        const r = P.placeDeloads(plan, [{ w: x.b, kind: x.m.kind }], phase);
        plan = r.plan;
        x.m.action = r.notes[0] ? r.notes[0].action : null;
        if (plan[x.b]) plan[x.b] = Object.assign({}, plan[x.b], { cal: x.m.id, calAct: x.m.action });
      } else if (plan[x.b]) plan[x.b] = Object.assign({}, plan[x.b], { cal: x.m.id });
    });
    setPlan(doc, plan);
  }

  // ---------- INV-08 après un changement de phase : la nouvelle phase peut permettre moins de semaines de charge d'affilée
  // (4 en déficit, 5 au maintien, 6 en surplus). Le deload suivant est alors avancé (moveDeload), autant de fois qu'il le
  // faut ; le bloc en cours garde sa vague (keepWave). Si ça ne suffit pas : en préparation, la suite est re-planifiée
  // avec les limites de la nouvelle phase (replanComp) ; sinon un deload est inséré à la première semaine en trop et le
  // bloc reprend ensuite (insertReactiveDeload).
  function fixStreak(doc, from) {
    const phase = phaseOf(doc, from);
    const bad = function () { return P.streakViolations(doc.plan, phase).filter(function (x) { return x.w >= from; })[0]; };
    for (let guard = 0; guard < 8; guard++) {
      const v = bad();
      if (!v) return true;
      let d = v.w;
      while (d < doc.plan.length && doc.plan[d].block !== 'DELOAD') d++;
      const moved = d < doc.plan.length && d - 1 > doc.w ? P.moveDeload(doc.plan, d, -1) : null;
      if (!moved) break;
      setPlan(doc, moved);
    }
    const v = bad();
    if (!v) return true;
    if (doc.comp && doc.comp.date && doc.plan.some(function (x) { return !!x.peak; })) {
      const at = Math.max(doc.w + 1, from), weeks = weekIndex(doc, doc.comp.date) - at + 1;
      if (weeks >= 1) setPlan(doc, P.replanComp({ plan: doc.plan, at: at, weeks: weeks, phase: phase, level: doc.profile.level }).plan);
    } else if (v.w > doc.w) {
      const r = P.insertReactiveDeload(doc.plan, v.w, phase);
      if (r && r.plan !== doc.plan) {
        const plan = r.plan.slice(), x = Object.assign({}, plan[v.w]);
        delete x.reactive;
        plan[v.w] = x;
        setPlan(doc, plan);
      }
    }
    return !bad();
  }

  // =====================================================================================================
  // Création
  // =====================================================================================================
  // o : { E: { squat, bench, deadlift }, sex, level, phase, targetRate, tpl, inc, equipment, pullupsWeighted, priority
  //       ('auto' | 'none' | lift), weak: { lift: point }, bodyweight, classLimit, weighIn, comp (date ou null),
  //       start (une date de la 1re semaine), certainty ('known' | 'approx' | 'unsure') }
  function create(o) {
    const level = ['intermediate', 'advanced', 'elite'].indexOf(o.level) >= 0 ? o.level : 'intermediate';
    const phase = ['deficit', 'maintenance', 'surplus'].indexOf(o.phase) >= 0 ? o.phase : 'maintenance';
    const E = { squat: +o.E.squat, bench: +o.E.bench, deadlift: +o.E.deadlift };
    LIFTS.forEach(function (l) { if (!(E[l] >= 20 && E[l] <= 600)) throw new Error('e1RM invalide : ' + l); });
    const certainty = ['known', 'approx', 'unsure'].indexOf(o.certainty) >= 0 ? o.certainty : 'known';
    const doc = {
      schema: SCHEMA, config: P.CONFIG_VERSION, start: mondayOf(o.start),
      profile: { sex: o.sex === 'F' ? 'F' : 'M', level: level, tpl: [3, 4, 5].indexOf(+o.tpl) >= 0 ? +o.tpl : 5, inc: normInc(o.inc),
        equipment: (o.equipment || []).slice(), pullupsWeighted: !!o.pullupsWeighted, priority: o.priority || 'auto', weak: clone(o.weak || {}),
        bodyweight: o.bodyweight ? +o.bodyweight : null, classLimit: o.classLimit ? +o.classLimit : null, weighIn: o.weighIn === '24h' ? '24h' : '2h', certainty: certainty,
        rest: REST_KEYS.indexOf(o.rest) >= 0 ? o.rest : 'normal', sound: o.sound !== false, vibrate: o.vibrate !== false },
      E0: clone(E),
      timeline: [{ start: 0, type: phase, targetRate: o.targetRate != null ? +o.targetRate : RATE_DEFAULT[phase] }],
      comp: o.comp ? { date: o.comp } : null, calendar: [], plan: [], w: 0, tplNext: null,
      st: { E: E, ratios: {}, prev: {}, lastComp: {}, buffers: {}, log: [], streak: {}, tech: {}, fails: {}, prevStraight: {},
        kf: P.kalmanInit(E, { level: level, phase: phase, calib: certainty !== 'known' }) },
      learn: { multiplier: { squat: 1, bench: 1, deadlift: 1 }, volumeOffset: zeros(), rpeBonus: zeros() }, pace: P.PACE.def,
      variants: { variants: {}, retired: {} }, acc: {}, pain: {},
      flags: { aggressive: false, techCap: {}, priorityLift: null, priorityInfo: null, nutNotes: [] },
      cycle: newCycle(1, E, true, {}), block: null, wave: null, prevScore: 0, week: newWeek(), idle: { n: 0, f: 1 }, away: null, pre: null,
      pending: { push: null }, meet: { openers: {} },
      weighIns: [], checkins: [], sticking: [], eHist: [], weeksLog: [], hist: [], log: [], reviews: [], events: [], undo: null, seq: 0,
    };
    doc.plan = buildInitialPlan(doc);
    refreshPriority(doc);
    enter(doc, 0);
    doc.hist.push(histPoint(doc, 0));
    return doc;
  }
  function histPoint(doc, d) {
    return { d: d, E: LIFTS.map(function (l) { return +doc.st.E[l].toFixed(2); }),
      sd: LIFTS.map(function (l) { return +(P.kalmanBand(doc.st.kf, l).rel * doc.st.E[l]).toFixed(2); }) };
  }

  // =====================================================================================================
  // Semaines : entrée, clôture, semaine sans entraînement
  // =====================================================================================================
  function snapshot(doc) {
    return clone({ plan: doc.plan, w: doc.w, st: doc.st, learn: doc.learn, variants: doc.variants, acc: doc.acc, pain: doc.pain, flags: doc.flags,
      cycle: doc.cycle, block: doc.block, prevScore: doc.prevScore, week: doc.week, idle: doc.idle, pending: doc.pending, meet: doc.meet, comp: doc.comp,
      pre: doc.pre, wave: doc.wave, seq: doc.seq, n: { reviews: doc.reviews.length, eHist: doc.eHist.length, weeksLog: doc.weeksLog.length, hist: doc.hist.length } });
  }
  function restore(doc, snap) {
    const s = clone(snap);
    ['plan', 'w', 'st', 'learn', 'variants', 'acc', 'pain', 'flags', 'cycle', 'block', 'prevScore', 'week', 'idle', 'pending', 'meet', 'comp', 'pre', 'wave'].forEach(function (k) { doc[k] = s[k]; });
    doc.reviews.length = Math.min(doc.reviews.length, s.n.reviews);
    doc.eHist.length = Math.min(doc.eHist.length, s.n.eHist);
    doc.weeksLog.length = Math.min(doc.weeksLog.length, s.n.weeksLog);
    doc.hist.length = Math.min(doc.hist.length, s.n.hist);
    doc.events = doc.events.filter(function (e) { return e.id <= s.seq; });
  }

  // Entrée dans la semaine w : classement du poids en vigueur (§8.2), plafond technique (§10.6), prédiction de l'e1RM
  // (§11.3, §11.9), puis ouverture (bloc en cours pour le deload repoussé, bilan de cycle pendant le deload de fin de cycle)
  function enter(doc, w) {
    if (w >= doc.plan.length) appendCycle(doc);
    if (doc.tplNext) { doc.profile.tpl = doc.tplNext; doc.tplNext = null; }
    // Date de compétition passée (compétition faite, ou manquée) : retour aux cycles off-season
    if (doc.comp && doc.comp.date && weekIndex(doc, doc.comp.date) < w) { doc.comp = null; doc.meet = { openers: {} }; }
    doc.pre = clone({ st: doc.st, cycle: doc.cycle, block: doc.block, flags: doc.flags, nWeeksLog: doc.weeksLog.length });
    const wk = doc.plan[w], phase = phaseOf(doc, w), prevPhase = w > 0 ? phaseOf(doc, w - 1) : phase, level = doc.profile.level;
    const blockStart = P.isLoadingWeek(wk) && wk.k === 1;
    const trend = P.weightTrend(weighLogs(doc), 7 * w - 1);
    const nut = P.nutritionStatus({ declared: phase, trend: trend, targetRate: rateOf(doc, w), prevAggressive: !!doc.flags.aggressive, blockStart: blockStart });
    // Levé seulement au début d'un bloc, même si la phase vient de changer (INV-09)
    doc.flags.aggressive = nut.aggressive || (!!doc.flags.aggressive && !blockStart);
    doc.flags.nutNotes = nut.notes;
    const cap = {};
    LIFTS.forEach(function (l) { if (P.techniqueCap(doc.st, l, 7 * w, !!(doc.flags.techCap || {})[l], blockStart).cap) cap[l] = true; });
    doc.flags.techCap = cap;
    const loading = P.isLoadingWeek(wk) && !wk.off;
    if (w > 0) {
      doc.st = P.weekKF(doc.st, { loading: loading, level: level, phase: phase, prevPhase: prevPhase, multiplier: doc.learn.multiplier, aggressive: doc.flags.aggressive, mode: 'auto' });
      if (loading && !doc.flags.aggressive) doc.cycle.predictions++;
    }
    doc.w = w;
    doc.weeksLog[w] = Object.assign({ week: w + 1, block: wk.off ? 'OFF' : wk.block, phase: phase, loading: loading },
      LIFTS.some(function (l) { return doc.learn.multiplier[l] !== 1; }) ? { multiplier: clone(doc.learn.multiplier) } : {},
      doc.flags.aggressive ? { aggressive: true } : {});
    doc.plan[w] = Object.assign({}, wk, { phase: phase });
    doc.wave = loading ? { w: w, block: wk.block, k: wk.k, L: wk.L } : null;
    if (!loading) doc.block = null;
    else if (!doc.block || w === 0 || doc.plan[w - 1].block !== wk.block || doc.plan[w - 1].off) doc.block = { E0: clone(doc.st.E), scores: [], gap: 0, tops: 0, rs: [] };
    doc.week = newWeek();
    compact(doc);
    if (wk.cycleReview && !wk.reviewed) runCycleReview(doc, w);
  }
  function weekStarted(doc) {
    return Object.keys(doc.week.sessions).some(function (d) { const s = doc.week.sessions[d]; return s.state === 'active' || s.state === 'done' || s.state === 'skipped'; });
  }
  function weekWorked(doc) {
    return Object.keys(doc.week.sessions).some(function (d) { const s = doc.week.sessions[d]; return s.state === 'done' && s.work > 0; });
  }
  function autoFinish(doc) {
    Object.keys(doc.week.sessions).forEach(function (d) { if (doc.week.sessions[d].state === 'active') finishSession(doc, d); });
  }

  // Fin de la semaine w (au moins une séance faite) : signaux de fatigue (§12.1), décision (§12.2, §12.6), deload repoussé (§7.7)
  function closeWeek(doc, w) {
    const wk = doc.plan[w], phase = phaseOf(doc, w), level = doc.profile.level, end = 7 * w + 6;
    const trend = P.weightTrend(weighLogs(doc), end);
    const f4 = P.nutritionStatus({ declared: phase, trend: trend, targetRate: rateOf(doc, w) }).F4;
    const ref = w >= 2 && doc.eHist[w - 2] ? doc.eHist[w - 2] : doc.E0, ch = {};
    LIFTS.forEach(function (l) { ch[l] = doc.st.E[l] / ref[l] - 1; });
    const sig = P.fatigueSignals({ tops: doc.week.tops, e1rmChange14: ch, misses: doc.week.misses, readiness7: P.readiness7(doc.checkins, end),
      weightSignal: f4, pain: doc.week.F6, painLifts: doc.week.painLifts }, level);
    const score = P.fatigueScore(sig, phase);
    const loading = P.isLoadingWeek(wk) && !wk.off;
    if (loading) { doc.cycle.loadingWeeks++; if (score > 0) doc.cycle.fatigueWeeks++; }
    if (doc.block) doc.block.scores.push(score);
    if (wk.control) doc.cycle.eControl = clone(doc.st.E);
    const dec = P.weeklyDecision({ plan: doc.plan, w: w, phase: phase, sig: sig, prevScore: doc.prevScore });
    doc.prevScore = dec.score;
    if (dec.plan !== doc.plan) setPlan(doc, dec.plan);
    // Deload repoussé : proposé en fin de bloc (en INT, à l'avant-dernière semaine), une fois par cycle au plus
    let push = null;
    const deloaded = ['reactive_deload', 'deload_advanced', 'deload_replaces', 'partial_deload'].indexOf(dec.action) >= 0;
    const tg = deloaded ? null : P.pushTarget(doc.plan, w);
    if (tg && doc.block && !(doc.plan[w + 1] && doc.plan[w + 1].cycleReview)) {
      const drop = LIFTS.some(function (l) { return doc.st.E[l] < doc.block.E0[l] - 1e-9; });
      const pd = P.canPushDeload({ plan: doc.plan, w: w, phase: phaseOf(doc, w + 1), aggressive: !!doc.flags.aggressive, scores: doc.block.scores.slice(),
        drift: doc.block.tops ? doc.block.gap / doc.block.tops : 0, readiness: mean(doc.block.rs), e1rmDrop: drop });
      push = { ok: pd.ok, reason: pd.reason };
    }
    const sessions = Object.keys(doc.week.sessions).map(function (d) { return doc.week.sessions[d]; });
    const dE = {};
    const e0 = w >= 1 && doc.eHist[w - 1] ? doc.eHist[w - 1] : doc.E0;
    LIFTS.forEach(function (l) { dE[l] = +(doc.st.E[l] - e0[l]).toFixed(2); });
    doc.eHist[w] = clone(doc.st.E);
    const flags = {};
    ['F1', 'F2', 'F3', 'F4', 'F5', 'F6'].forEach(function (k) { if (sig[k]) flags[k] = sig.lifts && sig.lifts[k] ? sig.lifts[k] : true; });
    const id = pushEvent(doc, { type: 'week', w: w, name: weekName(wk), done: sessions.filter(function (s) { return s.state === 'done'; }).length,
      score: score, sig: flags, action: dec.action, lift: dec.lift, blocked: dec.blocked || null, E: clone(doc.st.E), dE: dE,
      weight: trend.avg7 != null ? { avg7: trend.avg7, rate: trend.rate, rate2: trend.rate2 } : null,
      push: push && push.ok ? 'pending' : null, pushReason: push ? push.reason : null });
    doc.pending = { push: push && push.ok ? { w: w, event: id, block: wk.block } : null };
    doc.idle = { n: 0, f: 1 };
    doc.away = null;
    applyCalendar(doc);
    if (wk.block === 'COMP' && !wk.homeTest) afterCompetition(doc);
    enter(doc, w + 1);
  }
  // Après la compétition : retour aux cycles off-season ; le prochain bilan est traité comme un premier (pas de single de
  // contrôle précédent : l'e1RM vient d'être recalé par le résultat, §13.3)
  function afterCompetition(doc) {
    doc.comp = null;
    doc.meet = { openers: {} };
    doc.cycle = newCycle(doc.cycle.n + 1, doc.st.E, true, doc.st.ratios);
  }

  // La semaine en cours a été ouverte comme une semaine de charge (progression attendue, §11.3) et s'avère sans
  // entraînement : sa prédiction est rejouée comme celle d'une semaine sans charge.
  function idleEntry(doc) {
    const w = doc.w, log = doc.weeksLog[w];
    if (!log || !log.loading || !doc.pre) return;
    if (w > 0) {
      doc.st = P.weekKF(clone(doc.pre.st), { loading: false, level: doc.profile.level, phase: phaseOf(doc, w), prevPhase: phaseOf(doc, w - 1),
        multiplier: doc.learn.multiplier, aggressive: !!doc.flags.aggressive, mode: 'auto' });
      doc.cycle.predictions = doc.pre.cycle.predictions;
    }
    doc.weeksLog[w] = Object.assign({}, log, { block: 'OFF', loading: false });
  }
  // Changement de l'état du moteur décidé par l'athlète (e1RM corrigé, sortie de sèche) : il vaut aussi pour les états
  // gardés en réserve (avant l'entrée dans la semaine, avant une absence)
  function patchSt(doc, fn) {
    doc.st = fn(doc.st);
    if (doc.pre && doc.pre.st) doc.pre.st = fn(doc.pre.st);
    if (doc.away && doc.away.snap && doc.away.snap.st) {
      doc.away.snap.st = fn(doc.away.snap.st);
      if (doc.away.snap.pre && doc.away.snap.pre.st) doc.away.snap.pre.st = fn(doc.away.snap.pre.st);
    }
  }
  // Semaine w sans aucune séance faite. Prévue sans salle (calendrier) : la structure est déjà en place. Sinon : semaine
  // perdue (lostWeek) ; à partir de la deuxième de suite, absence (absence), rejouée depuis l'état d'avant la première.
  function idleWeek(doc, w) {
    const level = doc.profile.level;
    let wk = doc.plan[w];
    const planned = !!wk.off;
    let action = planned ? 'planned_off' : null, n = 1, factor = 1;
    if (!planned) {
      if (doc.away && doc.away.at + doc.away.n === w) {
        const a = doc.away;
        n = a.n + 1;
        restore(doc, a.snap);
        if (doc.plan[a.at].reprise) { const p0 = doc.plan.slice(); unmarkReprise(p0, a.at); doc.plan = p0; }
        const r = P.absence({ plan: doc.plan, at: a.at, weeks: n, phase: phaseOf(doc, a.at), level: level });
        doc.w = a.at;
        setPlan(doc, r.plan);
        doc.away = { at: a.at, n: n, snap: a.snap };
        action = r.action;
        doc.cycle.first = true;
        if (action === 'comp_missed') doc.comp = null;
      } else {
        idleEntry(doc);
        const snap = snapshot(doc);
        const p0 = doc.plan.slice();
        if (p0[w].reprise) unmarkReprise(p0, w);
        const r = P.lostWeek(p0, w, phaseOf(doc, w));
        setPlan(doc, r.plan);
        doc.away = { at: w, n: 1, snap: snap };
        action = r.action;
      }
    }
    // e1RM au retour (§14), selon le nombre de semaines de suite sans entraînement
    const at = doc.away ? doc.away.at : w;
    const before = doc.idle || { n: 0, f: 1 };
    const total = before.n + (doc.away ? doc.away.n : 1);
    wk = doc.plan[at];
    const passive = total === 1 && (action === 'already_deload' || (planned && wk.block === 'DELOAD') || (action === 'peak_lost' && wk.block !== 'REAL'));
    const target = total >= 2 ? IDLE.two : passive ? 1 : IDLE.one;
    factor = target / before.f;
    if (Math.abs(factor - 1) > 1e-12) {
      const E = {};
      LIFTS.forEach(function (l) { E[l] = doc.st.E[l] * factor; });
      doc.st = Object.assign({}, doc.st, { E: E });
    }
    if (total >= 2) doc.cycle.first = true;
    doc.idle = { n: total, f: target };
    doc.prevScore = 0;
    doc.pending = { push: null };
    pushEvent(doc, { type: 'lost', w: at, n: doc.away ? doc.away.n : 1, total: total, action: action, factor: target });
    // Les semaines d'absence déjà passées, puis la semaine du retour
    const last = doc.away ? doc.away.at + doc.away.n - 1 : w;
    applyCalendar(doc);
    for (let i = doc.w; i <= last; i++) {
      doc.eHist[i] = clone(doc.st.E);
      enter(doc, i + 1);
    }
  }

  // À appeler à chaque ouverture de l'app et à chaque changement de date : clôt les semaines passées
  function advance(doc, today) {
    const out = { closed: 0, shifted: false };
    const calW = weekIndex(doc, today);
    if (calW <= doc.w) return out;
    // Jamais commencé : le programme démarre la semaine où l'athlète commence
    if (doc.w === 0 && !doc.log.length && !weekStarted(doc)) { restart(doc, mondayOf(today)); out.shifted = true; return out; }
    let guard = 0;
    while (doc.w < calW && guard++ < 600) {
      autoFinish(doc);
      if (weekWorked(doc)) closeWeek(doc, doc.w);
      else idleWeek(doc, doc.w);
      out.closed++;
    }
    return out;
  }
  // Recale le début du programme sur une autre semaine tant que rien n'a été fait
  function restart(doc, monday) {
    if (doc.log.length || weekStarted(doc)) return false;
    doc.start = mondayOf(monday);
    doc.w = 0;
    doc.plan = buildInitialPlan(doc);
    doc.calendar.forEach(function (m) { delete m.action; });
    doc.eHist = []; doc.weeksLog = []; doc.pending = { push: null };
    doc.cycle = newCycle(1, doc.st.E, true, {});
    applyCalendar(doc);
    enter(doc, 0);
    return true;
  }

  // Réponse à la proposition de repousser le deload : la semaine au plafond est refaite avant le deload (pushDeload)
  function answerPush(doc, yes) {
    const p = doc.pending && doc.pending.push;
    if (!p) return { applied: false };
    doc.pending.push = null;
    const ev = doc.events.filter(function (e) { return e.id === p.event; })[0];
    const ok = !!yes && p.w === doc.w - 1 && !weekStarted(doc) && !!P.pushTarget(doc.plan, p.w);
    if (ev) ev.push = ok ? 'accepted' : yes ? 'expired' : 'declined';
    if (!ok) return { applied: false };
    const t = P.pushTarget(doc.plan, p.w);
    const plan = P.pushDeload(doc.plan, p.w);
    const ins = Object.assign({}, plan[t.insertAt]);
    ['missed', 'cal', 'busy', 'phase', 'floorSets', 'reprise', 'deloadLifts', 'deloadRef', 'setsAdj', 'reviewed', 'calib', 'replaces', 'newVariants'].forEach(function (k) { delete ins[k]; });
    if (plan[t.insertAt - 1] && plan[t.insertAt - 1].newVariants) ins.newVariants = plan[t.insertAt - 1].newVariants.slice();
    plan[t.insertAt] = ins;
    reenter(doc, plan);
    return { applied: true };
  }
  // La semaine en cours change de nature (deload repoussé) : son entrée est rejouée depuis l'état d'avant
  function reenter(doc, plan) {
    const pre = clone(doc.pre);
    doc.st = pre.st; doc.cycle = pre.cycle; doc.block = pre.block; doc.flags = pre.flags;
    doc.weeksLog.length = Math.min(doc.weeksLog.length, pre.nWeeksLog);
    const w = doc.w;
    doc.w = w - 1;
    setPlan(doc, plan);
    applyCalendar(doc);
    enter(doc, w);
  }

  // =====================================================================================================
  // Bilan de cycle (§7.6, §12.3) : pendant le deload de fin de cycle, puis cycle suivant
  // =====================================================================================================
  function nextIsPrep(plan, w) {
    for (let i = w + 1; i < plan.length; i++) {
      if (plan[i].cycleReview) return false;
      if (plan[i].peak) return true;
    }
    return false;
  }
  function runCycleReview(doc, w) {
    const wk = doc.plan[w], c = doc.cycle, phase = phaseOf(doc, w), level = doc.profile.level;
    const E1 = clone(c.eControl || doc.st.E);
    const first = !!c.first || !!wk.firstReview;
    const fi = c.loadingWeeks ? c.fatigueWeeks / c.loadingWeeks : 0;
    const rev = P.cycleReview({ E0: c.E0, E1: E1, loadingWeeks: c.predictions, level: level, phase: phase, aggressive: !!doc.flags.aggressive,
      fatigueIndex: fi, signals: c.feedback, first: first, state: doc.learn });
    const before = clone(doc.learn);
    doc.learn = { multiplier: rev.multiplier, volumeOffset: rev.volumeOffset, rpeBonus: rev.rpeBonus };
    doc.reviews.push({ w: w, cycle: c.n, first: first, lifts: rev.lifts });
    if (doc.reviews.length > 6) doc.reviews = doc.reviews.slice(-6);
    const pri0 = doc.flags.priorityLift;
    refreshPriority(doc);
    const weak = P.weakPoints({ declared: doc.profile.weak, sticking: doc.sticking, day: 7 * w });
    const prep = nextIsPrep(doc.plan, w);
    const expected = {};
    LIFTS.forEach(function (l) { expected[l] = rev.lifts[l].expected; });
    const rot = P.rotateVariants({ state: doc.variants, cycle: c.n, tpl: doc.profile.tpl, level: level, priorityLift: doc.flags.priorityLift, weak: weak,
      equipment: doc.profile.equipment, prep: prep, E0: c.E0, E1: E1, ratios0: c.ratios0, ratios1: doc.st.ratios, expected: first ? null : expected });
    doc.variants = rot.state;
    if (w + 1 >= doc.plan.length) appendCycle(doc);
    if (rot.changes.length) setPlan(doc, P.markNewVariants(doc.plan, w + 1, rot.changes.map(function (x) { return x.to; })));
    doc.plan[w] = Object.assign({}, doc.plan[w], { reviewed: true });
    const trend = P.weightTrend(weighLogs(doc), 7 * w - 1);
    let next = 0;
    for (let i = w + 1; i < doc.plan.length; i++) { next++; if (doc.plan[i].cycleReview || doc.plan[i].block === 'COMP') break; }
    const lifts = {};
    LIFTS.forEach(function (l) {
      const x = rev.lifts[l];
      lifts[l] = { E0: c.E0[l], E1: E1[l], dE: x.dE, expected: x.expected, below: x.below, fatigueHigh: x.fatigueHigh, decision: x.decision,
        m0: before.multiplier[l], m1: rev.multiplier[l], mObs: x.mObs, offset: rev.volumeOffset[l], bonus: rev.rpeBonus[l], feedback: c.feedback[l] };
    });
    pushEvent(doc, { type: 'cycle', w: w, cycle: c.n, first: first, phase: phase, loadingWeeks: c.predictions, fatigueIndex: fi, lifts: lifts,
      changes: rot.changes.map(function (x) { return { slot: x.slot, from: x.from, to: x.to, reasons: x.reasons, targeted: x.targeted }; }),
      weak: weak, priority: { lift: doc.flags.priorityLift, before: pri0 || null, source: doc.flags.priorityInfo.source, why: doc.flags.priorityInfo.why },
      weight: trend.avg7 != null ? { avg7: trend.avg7, rate2: trend.rate2 } : null, nextWeeks: next, prep: prep });
    doc.cycle = newCycle(c.n + 1, E1, false, doc.st.ratios);
  }

  // =====================================================================================================
  // Séance : calcul (rejoué à chaque saisie) et saisies
  // =====================================================================================================
  function newSession() { return { state: 'todo', work: 0, checkin: null, minutes: null, items: {}, acc: {}, painNow: {}, painNew: [], meet: null }; }
  function sess(doc, day, make) {
    let S = doc.week.sessions[day];
    if (!S && make) S = doc.week.sessions[day] = newSession();
    return S || null;
  }
  function itemKeys(items) {
    const seen = {};
    return items.map(function (it) {
      const base = (it.movedFrom ? 'mv:' : '') + it.exId + '|' + it.role;
      seen[base] = (seen[base] || 0) + 1;
      return seen[base] > 1 ? base + '#' + seen[base] : base;
    });
  }
  // Saisie d'une back-off ou d'une série : 'ok' (✓, le RPE prévu), 'easier', 'harder' (+1), 'limit' (+2), 'failed', 'skip' (✗)
  function toSet(s) {
    if (s === 'easier') return { status: 'easier', gap: 1 };
    if (s === 'harder') return { status: 'harder', gap: 1 };
    if (s === 'limit') return { status: 'harder', gap: 2 };
    if (s === 'failed') return { status: 'failed' };
    return { status: 'as_planned' };
  }
  function attemptsOf(doc, st, phase, opt) {
    const att = P.attempts(st.E, phase, opt), o = (doc.meet && doc.meet.openers) || {};
    LIFTS.forEach(function (l) { if (o[l] != null && o[l] < att[l].opener) att[l] = Object.assign({}, att[l], { opener: o[l] }); });
    return att;
  }

  // Calcul complet d'une séance de la semaine en cours : prescription du jour, saisies appliquées dans l'ordre à partir de
  // l'état du début de séance, et tout ce que la fin de séance enregistrera (eff). Sans effet de bord.
  function sessionCalc(doc, day) {
    const w = doc.w, wk = doc.plan[w];
    const S = sess(doc, day, false) || newSession();
    const p = params(doc, w);
    const sessions = P.weekSessions(p);
    const base = sessions.filter(function (s) { return s.day === day; })[0];
    if (!base) return null;
    const view = { w: w, day: day, dayLong: DAY_LONG[day], state: S.state, special: base.special || null, block: wk.block, weekName: weekName(wk), phase: p.phase, j: base.j == null ? null : base.j };
    const dayN = S.dayNum != null ? S.dayNum : 7 * w + P.DAY_INDEX[day];
    const eff = { st: doc.st, tops: [], misses: zeros(), feedback: zeros(), sticking: [], sets: [], acc: {}, accLog: [], openers: {}, nudge: [], work: 0, dayN: dayN, deltas: {} };
    if (base.special === 'meet') return meetCalc(doc, S, p, view, eff);
    if (base.special) return { view: view, eff: eff };

    const checkin = S.checkin ? { note: S.checkin } : null;
    const t0 = P.sessionToday(Object.assign({}, p, { day: day, checkin: checkin }));
    const warm = P.sessionWarmups(t0, { E: p.E, opt: p.opt, ratios: p.ratios });
    const keys = itemKeys(t0.items);
    const wit = {};
    t0.items.forEach(function (it, i) { const f = S.items[keys[i]] && S.items[keys[i]].witness; if (f) wit[it.exId] = f; });
    const ses = P.sessionToday(Object.assign({}, p, { day: day, checkin: checkin, witness: wit }));
    view.zone = ses.zone; view.zoneLabel = P.ZONE_LABEL[ses.zone]; view.checkin = S.checkin || null; view.swap = ses.swap || null;
    // Durée (§14, v0.7) : le déroulé réel (échauffements, séries, repos prescrits), au rythme appris de l'athlète
    const tOpt = timeOf(doc, p), flow = P.sessionSteps(ses, tOpt);
    eff.estimate = flow.reduce(function (a, x) { return a + x.exec + x.rest; }, 0) / 60;
    view.minutesFull = Math.round(eff.estimate * tOpt.pace);
    // Manque de temps (§14) : séance coupée dans l'ordre du moteur
    let trimmed = null;
    const cutItem = {}, cutAcc = {};
    if (S.minutes) {
      const tr = P.trimSession(ses, S.minutes, tOpt);
      trimmed = {};
      let j = 0;
      ses.items.forEach(function (it, i) {
        const t = tr.session.items[j];
        if (t && t.exId === it.exId && t.role === it.role) { trimmed[i] = t; j++; } else cutItem[i] = true;
      });
      ses.acc.forEach(function (a) { if (!tr.session.acc.some(function (x) { return x.accId === a.accId; })) cutAcc[a.accId] = true; });
      view.trim = { minutes: S.minutes, before: Math.round(tr.before), after: Math.round(tr.minutes), fits: tr.fits, cuts: tr.cuts };
    }
    view.minutes = view.trim ? view.trim.after : view.minutesFull;

    let st = doc.st;
    const painStop = {};
    (S.painNew || []).forEach(function (r) { if (r.score >= P.PAIN.stop && r.key) painStop[r.key] = r; });
    let total = 0, resolved = 0, doneRows = 0, hasMock = false;
    const count = function (state) { total++; if (state !== 'todo') resolved++; if (state === 'done') { eff.work++; doneRows++; } };
    // Déroulé (v0.7) : chaque série comptée, dans l'ordre de la séance. Le repos prescrit après elle (§9.8) dépend de ce
    // qui reste à faire ensuite (même exercice, autre exercice, plus rien) : il est posé une fois la séance calculée.
    // x : { id, ex (exercice), rest(last) → secondes, step() → ce que l'écran affiche, warm() → paliers d'échauffement à faire }
    const seq = [];
    const reg = function (row, x) { x.row = row; seq.push(x); return row; };

    view.items = ses.items.map(function (it0, i) {
      const key = keys[i], inp = S.items[key] || {};
      const it = trimmed && trimmed[i] ? Object.assign({}, it0, { lines: trimmed[i].lines }) : it0;
      const lift = it.lift, o1 = P.optFor(it.exId, Object.assign({}, p.opt, { ratios: st.ratios }));
      const stopped = cutItem[i] ? 'cut' : painStop[key] ? 'pain' : inp.stop ? 'athlete' : null;
      const V = { key: key, i: i, exId: it.exId, name: it.name, lift: lift, role: it.role, roleLabel: P.ROLE_LABEL[it.role] || null, note: it.note || null,
        replaces: it.replaces || null, pain: !!it.pain, partialDeload: !!it.partialDeload, movedFrom: it.movedFrom || null, zone: it0.zone, witness: it0.witness || null,
        warmup: null, warmDone: inp.warm || {}, warmSkip: !!inp.warmSkip, stopped: stopped, inc: o1.inc, lead: null, top: null, bo: null, groups: [], mock: null, opener: null, leadIn: 0,
        singleDropped: !!it0.singleDropped || !!(trimmed && trimmed[i] && trimmed[i].singleDropped) };
      const first = it.lines[0];
      const wu = warm.items[i].warmup;
      V.warmup = wu.map(function (x, k) { return Object.assign({}, x, { rest: P.restFor(x, { lift: lift, first: first, lastWarmup: k === wu.length - 1, opt: p.opt }) }); });
      // Du début de l'exercice à la fin de sa première série de travail (pour dater le début d'une séance commencée sans rien cocher)
      flow.forEach(function (x) { if (x.item === i && x.kind === 'warmup') V.leadIn += x.exec + x.rest; });
      const firstWork = flow.filter(function (x) { return x.item === i && x.kind !== 'warmup'; })[0];
      if (firstWork) V.leadIn += firstWork.exec;
      const set = function (rec) { eff.sets.push(Object.assign({ exId: it.exId, role: it.role }, rec)); };
      const base = function (o) { return Object.assign({ i: i, key: key, name: V.name, lift: lift }, o); };
      // Paliers d'échauffement qui restent à faire : ceux qui suivent le dernier palier coché, tant qu'aucune série de travail n'est validée
      const started = function () {
        return !!(inp.lead && inp.lead.status) || !!(inp.top && inp.top.status) || !!(inp.bo && inp.bo.length) || !!inp.opener || !!(inp.mock && inp.mock.length) ||
          Object.keys(inp.sets || {}).some(function (li) { return (inp.sets[li] || []).length; });
      };
      const warmLeft = function () {
        if (stopped || inp.warmSkip || started()) return [];
        let from = 0;
        V.warmup.forEach(function (x, k) { if (V.warmDone[k]) from = k + 1; });
        return V.warmup.slice(from).map(function (x, q) {
          const k = from + q;
          return base({ id: 'x' + i + '-warm-' + k, kind: 'warmup', k: k, load: x.load, reps: x.reps, repsTo: x.repsTo || null, bar: !!x.bar, witness: !!x.witness, pos: k + 1, of: V.warmup.length, rest: x.rest });
        });
      };
      // Lignes simples : ✓ ou ✗ par série
      const plain = function (line, li, sets) {
        const rows = [];
        let done = 0;
        for (let k = 0; k < line.n; k++) {
          const s = sets && sets[k];
          const state = s === 'ok' || s === 'failed' ? 'done' : s === 'skip' ? 'skipped' : stopped ? 'stopped' : 'todo';
          if (s === 'ok') done++;
          rows.push(reg({ k: k, state: state, s: s || null }, { id: 'x' + i + '-set-' + li + '-' + k, ex: i, warm: warmLeft,
            rest: function (last) { return P.restFor(line, { lift: lift, last: last, opt: p.opt }); },
            step: function () { return base({ kind: line.kind, li: li, k: k, load: line.load, reps: line.reps, rpe: line.rpe == null ? null : line.rpe, pctLabel: line.pctLabel || null, pos: k + 1, of: line.n }); } }));
          count(state);
        }
        return { li: li, kind: line.kind, line: line, rows: rows, done: done };
      };

      if (first.kind === 'top' || first.kind === 'single') {
        const witnessUp = it0.witness === 'easier' && first.load > t0.items[i].lines[0].load + 1e-9;
        // Single lourd (§7.6, v0.8) : il précède le top set, et c'est lui la mesure du jour. Le top set et les back-offs
        // repartent ensuite du single réel (afterSingle) : le top set qui le suit règle les back-offs, pas l'e1RM.
        const lead = first.lead ? first : null;
        let topSrc = first, boSrc = it.lines[1] && it.lines[1].kind === 'backoff' && it.lines[1].rpe != null ? it.lines[1] : null;
        let restFrom = boSrc ? 2 : 1, leadDone = false;
        if (lead) {
          let sLine = lead;
          if (inp.load != null && Math.abs(inp.load - lead.load) > 1e-9) sLine = Object.assign({}, lead, { load: inp.load });
          const sChanged = witnessUp || sLine !== lead;
          const sin = inp.lead && inp.lead.status ? inp.lead : null;
          const sKind = wk.calib ? 'calib' : 'control';
          V.lead = { line: sLine, prescribed: lead.load, base: t0.items[i].lines[0].load, kind: sKind, loadChanged: sChanged, inp: sin,
            before: st.E[lift], state: sin ? 'done' : stopped ? 'stopped' : 'todo', sticking: P.WEAK_POINTS[lift] };
          count(V.lead.state);
          reg(V.lead, { id: 'x' + i + '-lead', ex: i, warm: warmLeft,
            rest: function (last) { return P.restFor(sLine, { lift: lift, rpe: V.lead.obs ? V.lead.obs.rpe : null, last: last, opt: p.opt }); },
            step: function () { return base({ kind: 'single', lead: true, load: sLine.load, reps: 1, rpe: sLine.rpe, pos: 1, of: 1 }); } });
          topSrc = it.lines[1]; boSrc = it.lines[2] && it.lines[2].kind === 'backoff' ? it.lines[2] : null; restFrom = boSrc ? 3 : 2;
          if (sin) {
            const gap = sin.status === 'easier' || sin.status === 'harder' ? (sin.gap == null ? null : sin.gap) : null;
            const repsDone = sin.status === 'failed' ? 0 : null;
            const eBefore = st.E[lift];
            const res = P.applyTopSetKF(st, { exId: it.exId, role: it.role, line: sLine, status: sin.status, repsDone: repsDone, gap: gap, kind: sKind, day: dayN,
              loadChanged: sChanged, technique: !!sin.technique }, { mode: 'auto' });
            st = res.st;
            V.lead.obs = res.obs; V.lead.after = st.E[lift]; V.lead.alpha = res.update.alpha;
            V.lead.outlier = Math.abs(res.update.deviation) > P.OUTLIER && res.update.alpha === P.ALPHA.outlier;
            V.lead.repeatedFail = res.repeatedFail;
            eff.tops.push({ target: sLine.rpe, rpe: res.obs.rpe, failed: sin.status === 'failed', lift: lift });
            if (sin.status === 'easier' || sin.status === 'harder') eff.feedback[lift]++;
            if (sin.sticking && (sin.status === 'harder' || sin.status === 'failed') && P.WEAK_POINTS[lift][sin.sticking]) eff.sticking.push({ day: dayN, lift: lift, point: sin.sticking });
            if (sin.status === 'as_planned' && st.streak[lift] > 0 && st.streak[lift] % P.NUDGE_STREAK === 0 && eff.nudge.indexOf(lift) < 0) eff.nudge.push(lift);
            set(Object.assign({ kind: 'single', lead: true, reps: 1, rpe: sLine.rpe, load: sLine.load, status: sin.status },
              gap != null ? { gap: gap } : {}, repsDone != null ? { repsDone: repsDone } : {}, sin.technique ? { technique: true } : {}, wk.calib ? { calib: true } : {},
              sChanged ? { loadChanged: true } : {}, { e1rm: +eBefore.toFixed(2) }));
            const chain = P.afterSingle([sLine, topSrc].concat(boSrc ? [boSrc] : []), res.obs, o1, sChanged);
            V.lead.rule = chain.rule;
            topSrc = chain.top; boSrc = chain.bo; leadDone = true;
          } else if (stopped) set({ kind: 'skipped', planned: 'single', reps: 1, rpe: sLine.rpe, load: sLine.load });
        }
        let line = topSrc, tin = null;
        if (topSrc) {
          if (!lead && inp.load != null && Math.abs(inp.load - first.load) > 1e-9) line = Object.assign({}, first, { load: inp.load });
          const loadChanged = !lead && (witnessUp || line !== first);
          const kind = wk.calib ? 'calib' : !lead && first.kind === 'single' ? 'control' : 'standard';
          tin = inp.top && inp.top.status && (!lead || leadDone) ? inp.top : null;
          V.top = { line: line, prescribed: lead ? line.load : first.load, base: lead ? it.lines[1].load : t0.items[i].lines[0].load, kind: kind, control: !lead && !!first.control,
            loadChanged: loadChanged, inp: tin, afterLead: !!lead, locked: !!lead && !leadDone,
            before: st.E[lift], state: tin ? 'done' : stopped ? 'stopped' : 'todo', sticking: P.WEAK_POINTS[lift] };
          count(V.top.state);
          // Repos après le top set : d'après le RPE réel dès que l'athlète l'a dit (plus dur : plus long)
          reg(V.top, { id: 'x' + i + '-top', ex: i, warm: warmLeft,
            rest: function (last) { return P.restFor(line, { lift: lift, rpe: V.top.obs ? V.top.obs.rpe : null, last: last, opt: p.opt }); },
            step: function () { return base({ kind: lead ? 'top' : first.kind, load: line.load, reps: line.reps, rpe: line.rpe, control: !lead && !!first.control, afterLead: !!lead, locked: V.top.locked, pos: 1, of: 1 }); } });
          if (tin) {
            const gap = tin.status === 'easier' || tin.status === 'harder' ? (tin.gap == null ? null : tin.gap) : null;
            const repsDone = tin.status === 'failed' ? (tin.repsDone == null ? Math.max(0, line.reps - 1) : tin.repsDone) : null;
            const eBefore = st.E[lift], ratio = P.ratioOf(it.exId, st.ratios);
            if (lead) {
              // Après un single : l'e1RM ne bouge pas (une mesure par créneau et par séance)
              V.top.obs = P.observeTopSet(line, tin.status, repsDone, gap, P.curveOf(st, lift));
              V.top.after = st.E[lift]; V.top.alpha = 0; V.top.outlier = false; V.top.repeatedFail = false;
              if (tin.status === 'failed') eff.misses[lift]++;
            } else {
              const res = P.applyTopSetKF(st, { exId: it.exId, role: it.role, line: line, status: tin.status, repsDone: repsDone, gap: gap, kind: kind, day: dayN,
                loadChanged: loadChanged, technique: !!tin.technique }, { mode: 'auto' });
              st = res.st;
              V.top.obs = res.obs; V.top.after = st.E[lift]; V.top.alpha = res.update.alpha; V.top.outlier = Math.abs(res.update.deviation) > P.OUTLIER && res.update.alpha === P.ALPHA.outlier;
              V.top.repeatedFail = res.repeatedFail;
              eff.tops.push({ target: line.rpe, rpe: res.obs.rpe, failed: tin.status === 'failed', lift: lift });
              if (tin.status === 'easier' || tin.status === 'harder') eff.feedback[lift]++;
              if (tin.sticking && (tin.status === 'harder' || tin.status === 'failed') && P.WEAK_POINTS[lift][tin.sticking]) eff.sticking.push({ day: dayN, lift: lift, point: tin.sticking });
              if (tin.status === 'as_planned' && st.streak[lift] > 0 && st.streak[lift] % P.NUDGE_STREAK === 0 && eff.nudge.indexOf(lift) < 0) eff.nudge.push(lift);
            }
            set(Object.assign({ kind: lead ? 'top' : first.kind, reps: line.reps, rpe: line.rpe, load: line.load, status: tin.status },
              gap != null ? { gap: gap } : {}, repsDone != null ? { repsDone: repsDone } : {}, tin.technique ? { technique: true } : {}, wk.calib ? { calib: true } : {},
              loadChanged ? { loadChanged: true } : {}, it.exId !== lift ? { ratio: +ratio.toFixed(4) } : {}, lead ? { afterSingle: true } : {}, { e1rm: +eBefore.toFixed(2) }));
          } else if (stopped) set({ kind: 'skipped', planned: lead ? 'top' : first.kind, reps: line.reps, rpe: line.rpe, load: line.load });
        }
        const bo = boSrc;
        if (bo) {
          // Les back-offs attendent la série dont elles dépendent : le top set, ou le single quand le top set saute
          const ready = topSrc ? !!tin : leadDone;
          const B = { planned: bo, line: bo, locked: !ready, rows: [], choice: null, stop: null, lighter: false, optional: false, buffer: o1.buffer };
          const boRow = function (row) {
            return reg(row, { id: 'x' + i + '-bo-' + row.k, ex: i, warm: warmLeft,
              rest: function (last) { return P.restFor(B.line, { lift: lift, rpe: row.rpe == null ? null : row.rpe, last: last, opt: p.opt }); },
              step: function () { return base({ kind: 'backoff', k: row.k, load: row.load, reps: B.line.reps, rpe: B.line.rpe, pos: row.k + 1, of: B.rows.length, locked: B.locked }); } });
          };
          if (ready) {
            const after = topSrc ? P.backoffAfter(line, bo, V.top.obs, o1) : bo;
            B.line = after; B.rule = after.rule; B.optional = !!after.optional;
            const sets = inp.bo || [], learn = [];
            let n = after.n, loadNow = after.load, halted = stopped, lighterUsed = false;
            if (after.optional) { B.choice = inp.boChoice || null; if (inp.boChoice !== 'one') n = 0; }
            for (let k = 0; k < n; k++) {
              const s = sets[k];
              if (!s || halted) { const state = halted ? 'stopped' : 'todo'; B.rows.push(boRow({ k: k, state: state, load: loadNow })); count(state); continue; }
              if (s === 'skip') { B.rows.push(boRow({ k: k, state: 'skipped', load: loadNow, s: s })); count('skipped'); continue; }
              const x = toSet(s), chk = P.backoffCheck(Object.assign({}, after, { load: loadNow }), x, o1);
              B.rows.push(boRow({ k: k, state: 'done', load: loadNow, s: s, rpe: chk.rpe }));
              count('done');
              if (loadNow === after.load) learn.push(x);
              if (x.status === 'failed') eff.misses[lift]++;
              if (chk.action !== 'continue') {
                if (chk.reason === 'failed') { halted = 'failed'; B.stop = { reason: 'failed', at: k }; }
                else if (k < n - 1) {
                  if (inp.boLighter && !lighterUsed && chk.lighter >= 20) { loadNow = chk.lighter; lighterUsed = true; B.lighter = true; }
                  else { halted = 'rpe'; B.stop = { reason: 'rpe', at: k, lighter: lighterUsed ? null : chk.lighter }; }
                }
              }
            }
            if (learn.length) st = P.applyBackoffs(st, { exId: it.exId, line: after, sets: learn }).st;
            if (B.rows.length) set(Object.assign({ kind: 'backoff', n: after.n, reps: after.reps, rpe: after.rpe, load: after.load, rule: after.rule,
              sets: B.rows.filter(function (r) { return r.state === 'done'; }).map(function (r) { const x = toSet(r.s); return Object.assign({ status: x.status }, x.gap ? { gap: x.gap } : {}, r.load !== after.load ? { load: r.load } : {}); }) },
              B.stop ? { stopped: B.stop.reason } : {}));
          } else {
            for (let k = 0; k < bo.n; k++) { const state = stopped ? 'stopped' : 'todo'; B.rows.push(boRow({ k: k, state: state, load: bo.load })); count(state); }
          }
          V.bo = B;
        }
        // Autres lignes (rare) : séries simples
        it.lines.slice(restFrom).forEach(function (l, q) { const li = restFrom + q, g = plain(l, li, inp.sets && inp.sets[li]); V.groups.push(g); if (g.done) set({ kind: l.kind, n: l.n, reps: l.reps, load: l.load, done: g.done }); });
      } else if (first.kind === 'mock') {
        const mode = first.meet === 'training' ? 'training' : 'mock';
        const planned = attemptsOf(doc, st, p.phase, p.opt)[lift];
        const done = (inp.mock || []).slice(0, 3);
        let next = null;
        if (!stopped && done.length < 3) next = P.nextAttempt({ lift: lift, mode: mode, planned: planned, done: done, opt: p.opt });
        V.mock = { mode: mode, planned: planned, done: done, next: next && !next.pass ? next : null, pass: next && next.pass ? next.reason : null, before: st.E[lift] };
        const open = !!V.mock.next && !inp.mockEnd;
        hasMock = true;
        V.mock.state = stopped ? 'stopped' : open ? 'todo' : 'done';
        total++; if (!open || stopped) resolved++;
        // Essais : 10 min entre deux essais du même lift, comme en compétition (§9.8, §13.2)
        reg(V.mock, { id: 'x' + i + '-mock', ex: i, warm: warmLeft, same: function () { return open && done.length > 0; },
          rest: function (last) { return P.restFor(first, { lift: lift, last: last, opt: p.opt }); },
          step: function () { return base({ kind: 'mock', load: V.mock.next.load, reps: 1, rpe: null, pos: done.length + 1, of: 3 }); } });
        if (done.length) {
          eff.work += done.length;
          const r = P.applyMock(st, lift, done, p.opt);
          st = r.st;
          V.mock.obs = r.obs; V.mock.after = st.E[lift];
          set({ kind: 'mock', mode: mode, attempts: done });
        }
      } else if (first.kind === 'opener') {
        const oin = inp.opener || null;
        const state = oin ? 'done' : stopped ? 'stopped' : 'todo';
        V.opener = { line: first, inp: oin, state: state };
        count(state);
        reg(V.opener, { id: 'x' + i + '-opener', ex: i, warm: warmLeft,
          rest: function (last) { return P.restFor(first, { lift: lift, last: last, opt: p.opt }); },
          step: function () { return base({ kind: 'opener', load: first.load, reps: 1, rpe: null, pos: 1, of: 1 }); } });
        if (oin) {
          const c = P.checkOpener({ lift: lift, opener: first.load, done: { made: oin.made !== false, rpe: oin.rpe == null ? null : oin.rpe }, opt: p.opt });
          V.opener.check = c;
          eff.openers[lift] = c.opener;
          set({ kind: 'opener', reps: 1, load: first.load, made: oin.made !== false, rpe: oin.rpe == null ? null : oin.rpe, opener: c.opener });
        }
        it.lines.slice(1).forEach(function (l, q) { const g = plain(l, q + 1, inp.sets && inp.sets[q + 1]); V.groups.push(g); if (g.done) set({ kind: l.kind, n: l.n, reps: l.reps, load: l.load, done: g.done }); });
      } else {
        it.lines.forEach(function (l, li) {
          const sets = inp.sets && inp.sets[li], g = plain(l, li, sets);
          V.groups.push(g);
          const failed = (sets || []).filter(function (s) { return s === 'failed'; }).length;
          if (failed) eff.misses[lift] += failed;
          // Série droite (§11.4) : le ressenti, facultatif, corrige le ratio d'une variante ; ✓ vaut le RPE prévu
          if (li === 0 && l.kind === 'straight' && l.rpe != null) {
            const feel = failed ? { status: 'failed' } : inp.feel && inp.feel.status ? inp.feel : null;
            g.feel = feel; g.canFeel = true;
            if (g.done + failed > 0) {
              const r = P.applyStraightSet(st, { exId: it.exId, line: l, status: feel ? feel.status : 'as_planned', gap: feel && feel.gap != null ? feel.gap : null,
                repsDone: feel && feel.status === 'failed' ? Math.max(0, l.reps - 1) : null, day: dayN });
              st = r.st;
            }
            if (g.done + failed > 0) set(Object.assign({ kind: 'straight', n: l.n, reps: l.reps, rpe: l.rpe, load: l.load, done: g.done }, feel ? { status: feel.status } : {}, feel && feel.gap != null ? { gap: feel.gap } : {}));
          } else if (g.done) set(Object.assign({ kind: l.kind, n: l.n, reps: l.reps, load: l.load, done: g.done }, l.rpe != null ? { rpe: l.rpe } : {}));
        });
      }
      return V;
    });

    // Renforcement (§9.7) : double progression
    // Une coche par série (§10.5, v0.7) : inp.sets séries faites aux reps visées. Toutes cochées : l'exercice progresse
    // comme avec ✓ ; s'il en manque à la fin de la séance, rien ne change (accessoryNext, 'partial').
    view.acc = ses.acc.map(function (a) {
      const inp = S.acc[a.accId] || {}, meta = P.ACCESSORIES[a.accId], pu = P.isUnweightedPullup(a.accId, p.opt);
      const cut = !!cutAcc[a.accId];
      const nDone = inp.res === 'done' || inp.res === 'reps' ? a.sets : inp.res === 'skip' ? 0 : Math.max(0, Math.min(a.sets, inp.sets || 0));
      const state = inp.res === 'skip' ? 'skipped' : nDone >= a.sets ? 'done' : cut ? 'stopped' : 'todo';
      const load = inp.load != null ? inp.load : a.load != null ? a.load : null;
      const V = { accId: a.accId, name: a.name, sets: a.sets, reps: a.reps, rir: a.rir, target: a.target == null ? a.reps[0] : a.target, load: load,
        unit: P.ACC_UNIT[meta.equip], step: meta.equip === 'barbell' ? 2.5 : P.ACC_STEP[meta.equip], noLoad: pu, level: a.level || 0, frozen: !!a.frozen, pain: !!a.pain,
        optional: !!meta.optional, cut: cut, state: state, done: nDone, rows: [], inp: inp };
      for (let k = 0; k < a.sets; k++) {
        const rs = k < nDone ? 'done' : state === 'skipped' ? 'skipped' : cut ? 'stopped' : 'todo';
        V.rows.push(reg({ k: k, state: rs }, { id: 'acc-' + a.accId + '-s' + k, ex: 'acc:' + a.accId,
          rest: function (last) { return P.restFor({ kind: 'accessory' }, { accId: a.accId, last: last, opt: p.opt }); },
          step: function () { return { kind: 'accessory', accId: a.accId, k: k, name: a.name, load: pu ? null : load, unit: V.unit, noLoad: pu, reps: V.target, range: a.reps, rir: a.rir, pos: k + 1, of: a.sets }; } }));
        count(rs);
      }
      if (inp.res || nDone > 0) {
        const res = inp.res === 'skip' ? { skipped: true } : inp.res === 'reps' && inp.reps && inp.reps.length ? { reps: inp.reps.slice(0, a.sets) } : nDone >= a.sets ? { done: true } : { sets: nDone };
        if (inp.load != null) res.load = inp.load;
        const nx = P.accessoryNext(a.accId, doc.acc[a.accId] || null, a, res, p.opt);
        eff.acc[a.accId] = nx.state;
        V.change = nx.change;
        if (inp.res !== 'skip') {
          eff.accLog.push(Object.assign({ accId: a.accId, sets: nDone, target: V.target, change: nx.change }, load != null && !pu ? { load: load } : {}, res.reps ? { reps: res.reps } : {}));
        }
      } else if (inp.load != null) {
        eff.acc[a.accId] = Object.assign({}, doc.acc[a.accId] || {}, { load: inp.load });
      }
      return V;
    });

    // Repos prescrit après chaque série, et déroulé de ce qui reste à faire (la première ligne est la prochaine série)
    seq.forEach(function (x, j) {
      if (x.same && x.same()) { x.row.rest = x.rest(false); return; }
      let nx = null;
      for (let q = j + 1; q < seq.length && !nx; q++) if (seq[q].row.state === 'todo') nx = seq[q];
      for (let q = 0; q < j && !nx; q++) if (seq[q].row.state === 'todo') nx = seq[q];
      x.row.rest = nx ? x.rest(nx.ex !== x.ex) : 0;
    });
    view.steps = [];
    let curEx = null;
    seq.forEach(function (x) {
      if (x.row.state !== 'todo') return;
      if (x.ex !== curEx) { curEx = x.ex; if (x.warm) x.warm().forEach(function (st) { view.steps.push(st); }); }
      view.steps.push(Object.assign(x.step(), { id: x.id, rest: x.row.rest }));
    });
    view.next = view.steps[0] || null;
    // Séance faite en entier, telle que prévue : sa durée réelle sert à apprendre le rythme de l'athlète (learnPace)
    view.allDone = total > 0 && doneRows === total && !hasMock && !view.trim;

    // Douleur (§12.4) : zones actives à réévaluer à chaque séance, et nouvelles douleurs signalées
    view.painAsk = Object.keys(doc.pain).filter(function (z) { return doc.pain[z].active; })
      .map(function (z) { return { zone: z, label: ZONES[z] || z, score: S.painNow[z] == null ? null : S.painNow[z] }; });
    view.painNew = (S.painNew || []).slice();
    view.total = total; view.resolved = resolved; view.complete = total > 0 && resolved === total;
    view.E = clone(st.E);
    LIFTS.forEach(function (l) { eff.deltas[l] = +(st.E[l] - doc.st.E[l]).toFixed(2); });
    view.deltas = eff.deltas; view.nudge = eff.nudge;
    eff.st = st; eff.zone = ses.zone;
    return { view: view, eff: eff };
  }

  // Jour de la compétition (§13.3, §13.4) : essais en direct, résultat
  function meetCalc(doc, S, p, view, eff) {
    const att = attemptsOf(doc, doc.st, p.phase, p.opt), m = S.meet || {};
    let st = doc.st;
    const done = {};
    view.meet = LIFTS.map(function (l) {
      const d = (m[l] || []).slice(0, 3);
      done[l] = d;
      const nx = d.length < 3 ? P.nextAttempt({ lift: l, mode: 'meet', planned: att[l], done: d, aggressive: !!m.aggressive, opt: p.opt }) : null;
      let warm = null;
      if (m.times && m.times[l]) { try { warm = P.meetWarmup({ lift: l, opener: att[l].opener, E: doc.st.E, opt: p.opt, at: m.times[l] }); } catch (e) { warm = null; } }
      const best = d.filter(function (x) { return x.made; }).reduce(function (a, x) { return Math.max(a, x.load); }, 0);
      eff.work += d.length;
      return { lift: l, name: LIFT_NAME[l], planned: att[l], done: d, next: nx && !nx.pass ? nx : null, pass: nx && nx.pass ? nx.reason : null, best: best, warm: warm, time: (m.times && m.times[l]) || null };
    });
    view.total = 9; view.resolved = LIFTS.reduce(function (a, l) { return a + done[l].length; }, 0);
    view.meetTotal = view.meet.every(function (x) { return x.best > 0; }) ? view.meet.reduce(function (a, x) { return a + x.best; }, 0) : null;
    view.complete = view.meet.every(function (x) { return x.done.length === 3 || (x.done.length > 0 && !x.next); });
    if (LIFTS.some(function (l) { return done[l].length; })) {
      const r = P.meetResult(st, done, p.phase, p.opt);
      st = r.st;
      LIFTS.forEach(function (l) { if (done[l].length) eff.sets.push({ exId: l, kind: 'meet', attempts: done[l] }); });
    }
    view.E = clone(st.E);
    LIFTS.forEach(function (l) { eff.deltas[l] = +(st.E[l] - doc.st.E[l]).toFixed(2); });
    view.deltas = eff.deltas; view.nudge = [];
    view.steps = []; view.next = null; view.allDone = false;
    eff.st = st;
    return { view: view, eff: eff };
  }

  // ---------- Saisies. Toutes passent par input(doc, day, a) ; a.t est le type de saisie.
  function hasWork(S) {
    return Object.keys(S.items).some(function (k) {
      const x = S.items[k];
      return (x.lead && x.lead.status) || (x.top && x.top.status) || (x.bo && x.bo.length) || x.opener || (x.mock && x.mock.length) || (x.sets && Object.keys(x.sets).some(function (li) { return (x.sets[li] || []).length; }));
    }) || Object.keys(S.acc).some(function (k) { return S.acc[k].res || S.acc[k].sets > 0; });
  }
  function input(doc, day, a) {
    const S = sess(doc, day, true);
    if (S.state === 'done' || S.state === 'skipped') return false;
    const item = function () { return (S.items[a.key] = S.items[a.key] || {}); };
    switch (a.t) {
      case 'checkin':   // note de 1 à 5 avant la séance ; plus de changement une fois une série validée
        if (hasWork(S)) return false;
        S.checkin = a.note >= 1 && a.note <= 5 ? Math.round(a.note) : null;
        return true;
      case 'minutes': S.minutes = a.minutes > 0 ? +a.minutes : null; return true;
      case 'witness': { const x = item(); if ((x.top && x.top.status) || (x.lead && x.lead.status)) return false; x.witness = a.feel || null; return true; }
      case 'warm': {    // palier k coché ou décoché ; { skip } : l'athlète passe l'échauffement (le déroulé va au travail)
        const x = item();
        if (a.skip != null) { x.warmSkip = !!a.skip; return true; }
        x.warm = Object.assign({}, x.warm || {});
        if (a.on) x.warm[a.k] = true; else delete x.warm[a.k];
        return true;
      }
      case 'load': { const x = item(); if ((x.top && x.top.status) || (x.lead && x.lead.status)) return false; x.load = a.load == null ? null : +a.load; return true; }
      case 'lead': {    // single lourd (v0.8) : { status, gap, technique, sticking } ; status null : annule, et tout ce qui le suit
        const x = item(), old = x.lead || {};
        if (!a.status) { x.lead = null; x.top = null; x.bo = []; x.boChoice = null; x.boLighter = false; return true; }
        const nl = { status: a.status, gap: a.gap == null ? null : a.gap, technique: !!a.technique, sticking: a.sticking || null };
        if (old.status !== nl.status || old.gap !== nl.gap) { x.top = null; x.bo = []; x.boChoice = null; x.boLighter = false; }
        x.lead = nl;
        return true;
      }
      case 'leadmore': {
        const x = item();
        if (!x.lead || !x.lead.status) return false;
        if (a.technique != null) x.lead.technique = !!a.technique;
        if (a.sticking !== undefined) x.lead.sticking = a.sticking || null;
        return true;
      }
      case 'top': {     // { status, gap, repsDone, technique, sticking } ; status null : annule la validation
        const x = item(), old = x.top || {};
        if (!a.status) { x.top = null; x.bo = []; x.boChoice = null; x.boLighter = false; return true; }
        const nt = { status: a.status, gap: a.gap == null ? null : a.gap, repsDone: a.repsDone == null ? null : a.repsDone, technique: !!a.technique, sticking: a.sticking || null };
        if (old.status !== nt.status || old.gap !== nt.gap || old.repsDone !== nt.repsDone) { x.bo = []; x.boChoice = null; x.boLighter = false; }
        x.top = nt;
        return true;
      }
      case 'topmore': { // compléments sans effet sur les back-offs : technique dégradée, point de blocage
        const x = item();
        if (!x.top || !x.top.status) return false;
        if (a.technique != null) x.top.technique = !!a.technique;
        if (a.sticking !== undefined) x.top.sticking = a.sticking || null;
        return true;
      }
      case 'bo': {      // back-off k : 'ok' | 'easier' | 'harder' | 'limit' | 'failed' | 'skip' | null (annule à partir de k)
        const x = item(), bo = (x.bo || []).slice(0, a.k);
        if (a.s) bo[a.k] = a.s;
        for (let k = 0; k < bo.length; k++) if (!bo[k]) bo[k] = 'skip';
        x.bo = bo;
        if (!a.s) x.boLighter = false;
        return true;
      }
      case 'bochoice': { const x = item(); x.boChoice = a.choice || null; if (a.choice !== 'one') x.bo = []; return true; }
      case 'bolighter': { const x = item(); x.boLighter = !!a.on; return true; }
      case 'set': {     // série simple k de la ligne li : 'ok' | 'skip' | 'failed' | null
        const x = item();
        x.sets = Object.assign({}, x.sets || {});
        const arr = (x.sets[a.li] || []).slice(0, a.k);
        if (a.s) arr[a.k] = a.s;
        for (let k = 0; k < arr.length; k++) if (!arr[k]) arr[k] = 'skip';
        x.sets[a.li] = arr;
        return true;
      }
      case 'feel': { const x = item(); x.feel = a.status ? { status: a.status, gap: a.gap == null ? null : a.gap } : null; return true; }
      case 'stop': { const x = item(); x.stop = !!a.on; return true; }
      case 'opener': { const x = item(); x.opener = a.made == null && a.rpe == null ? null : { made: a.made !== false, rpe: a.rpe == null ? null : +a.rpe }; return true; }
      case 'mock': { const x = item(); x.mock = (a.attempts || []).slice(0, 3); x.mockEnd = !!a.end; return true; }
      case 'acc': {     // { sets: n séries cochées } ou { res: 'done' | 'reps' | 'skip' | null, reps: [..] }, et { load }
        const x = (S.acc[a.accId] = Object.assign({}, S.acc[a.accId] || {}));
        if (a.sets !== undefined) { x.sets = Math.max(0, Math.round(+a.sets) || 0); if (a.res === undefined) x.res = null; }
        if (a.res !== undefined) { x.res = a.res || null; if (!a.res && a.sets === undefined) x.sets = 0; }
        if (a.reps !== undefined) x.reps = a.reps;
        if (a.load !== undefined) x.load = a.load == null || a.load === '' ? null : Math.max(0, +a.load);
        return true;
      }
      case 'pain': {    // douleur pendant un exercice : { zone, score, key, exId } ; score null : retire
        S.painNew = (S.painNew || []).filter(function (r) { return !(r.zone === a.zone && r.key === a.key); });
        if (a.score != null) S.painNew.push({ zone: a.zone, score: +a.score, key: a.key || null, exId: a.exId || null });
        return true;
      }
      case 'painnow': { S.painNow = Object.assign({}, S.painNow || {}); if (a.score == null) delete S.painNow[a.zone]; else S.painNow[a.zone] = +a.score; return true; }
      case 'meet': {    // jour J : { lift, attempts: [{ load, made, rpe }] } ou { times: { lift: 'HH:MM' } } ou { aggressive }
        S.meet = Object.assign({}, S.meet || {});
        if (a.lift) S.meet[a.lift] = (a.attempts || []).slice(0, 3);
        if (a.times) S.meet.times = Object.assign({}, S.meet.times || {}, a.times);
        if (a.aggressive != null) S.meet.aggressive = !!a.aggressive;
        return true;
      }
    }
    return false;
  }

  // ---------- Cycle de vie d'une séance
  // Une seule séance en cours : en commencer une autre termine la précédente
  function startSession(doc, day, today, now) {
    const S = sess(doc, day, true);
    if (S.state === 'done' || S.state === 'skipped') return false;
    Object.keys(doc.week.sessions).forEach(function (d) { if (d !== day && doc.week.sessions[d].state === 'active') finishSession(doc, d, now); });
    if (S.state !== 'active') {
      S.state = 'active';
      S.date = today || dateOfDay(doc, 7 * doc.w + P.DAY_INDEX[day]);
      S.dayNum = Math.min(7 * doc.w + 6, Math.max(7 * doc.w, dayNum(doc, S.date)));
      S.startedAt = now || null;
    }
    return true;
  }
  // Saisie depuis la page de séance (§10.5, v0.7). Il n'y a plus de bouton « Commencer » : la première saisie commence la
  // séance. Sa durée, elle, court de la première à la dernière série cochée (startedAt, lastAt) : ni la note de forme donnée
  // en avance, ni le moment où l'athlète ferme la séance ne la changent. Si la première coche est une série de travail,
  // la séance a commencé avant, le temps de l'échauffement de l'exercice (leadIn).
  function isWork(a) {
    switch (a.t) {
      case 'top': case 'lead': return !!a.status;
      case 'bo': case 'set': return !!a.s && a.s !== 'skip';
      case 'opener': return a.made != null || a.rpe != null;
      case 'mock': return !!(a.attempts && a.attempts.length);
      case 'meet': return !!(a.lift && a.attempts && a.attempts.length);
      case 'acc': return a.res === 'done' || a.res === 'reps' || a.sets > 0;
      case 'warm': return !!a.on;
      case 'witness': return !!a.feel;
    }
    return false;
  }
  function act(doc, day, a, today, now) {
    const S = sess(doc, day, true);
    if (S.state === 'done' || S.state === 'skipped') return false;
    // Après un single lourd, le top set attend le single : il se recalcule d'après lui (§7.6)
    if (a.t === 'top' && a.status && a.key) {
      const c0 = sessionCalc(doc, day), V0 = c0 && c0.view.items ? c0.view.items.filter(function (x) { return x.key === a.key; })[0] : null;
      if (V0 && (V0.lead ? !V0.top || V0.top.locked : false)) return false;
    }
    if (!input(doc, day, a)) return false;
    const work = isWork(a);
    if (S.state !== 'active') {
      if (!startSession(doc, day, today, now)) return false;
      S.startedAt = null;
    }
    if (work && now) {
      if (!S.startedAt) {
        let lead = 0;
        if (a.key && a.t !== 'warm' && a.t !== 'witness') {
          const c = sessionCalc(doc, day), V = c && c.view.items ? c.view.items.filter(function (x) { return x.key === a.key; })[0] : null;
          if (V && V.leadIn > 0) lead = Math.round(V.leadIn * 1000 * paceOf(doc));
        }
        S.startedAt = now - lead;
      }
      S.lastAt = Math.max(S.lastAt || 0, now);
    }
    return true;
  }
  // Séances pas encore faites prévues plus tôt dans la semaine que celle de `day` : l'athlète les rattrape ou les passe
  // avant de commencer celle-ci (une séance passée reporte son Lourd sur une séance qui reste, §14)
  function before(doc, day) {
    const idx = P.DAY_INDEX[day];
    return P.weekSessions(params(doc, doc.w)).filter(function (x) {
      if (x.special && x.special !== 'meet') return false;
      const S = doc.week.sessions[x.day];
      return P.DAY_INDEX[x.day] < idx && (!S || S.state === 'todo');
    }).map(function (x) { return x.day; });
  }
  // Séance manquée (§14) : chaque Lourd va sur une séance qui reste dans la semaine, ou il est perdu (missedSession)
  function skipSession(doc, day) {
    const S = sess(doc, day, true);
    if (S.state === 'done') return false;
    const wk = doc.plan[doc.w];
    const missed = (wk.missed || []).filter(function (d) { return d !== day; }).concat([day]).sort(function (a, b) { return P.DAY_INDEX[a] - P.DAY_INDEX[b]; });
    doc.plan[doc.w] = Object.assign({}, wk, { missed: missed });
    S.state = 'skipped';
    return true;
  }
  function unskipSession(doc, day) {
    const S = sess(doc, day, false);
    if (!S || S.state !== 'skipped') return false;
    const wk = doc.plan[doc.w], missed = (wk.missed || []).filter(function (d) { return d !== day; });
    const c = Object.assign({}, wk);
    if (missed.length) c.missed = missed; else delete c.missed;
    doc.plan[doc.w] = c;
    S.state = 'todo';
    return true;
  }
  // Zone Rouge (§10.1) : l'athlète fait une autre séance à la place ; sa note du jour la suit
  function swapSession(doc, day, withDay, today, now) {
    const A = sess(doc, day, true);
    if (A.state === 'done' || hasWork(A)) return false;
    const note = A.checkin;
    A.state = 'todo'; A.checkin = null;
    if (!startSession(doc, withDay, today, now)) return false;
    const B = sess(doc, withDay, true);
    if (!hasWork(B)) B.checkin = note;
    return true;
  }

  // Fin de séance : l'état du moteur avance, le journal s'écrit (§15.1). Renvoie le résumé affiché à l'athlète.
  function finishSession(doc, day, now) {
    const S = sess(doc, day, false);
    if (!S || S.state !== 'active') return null;
    const calc = sessionCalc(doc, day);
    if (!calc) return null;
    const eff = calc.eff, view = calc.view, w = doc.w, wk = doc.plan[w];
    const snap = clone({ st: doc.st, acc: doc.acc, pain: doc.pain, flags: doc.flags, cycle: doc.cycle, block: doc.block, meet: doc.meet, idle: doc.idle, away: doc.away, pace: paceOf(doc),
      tops: doc.week.tops, misses: doc.week.misses, F6: doc.week.F6, painLifts: doc.week.painLifts,
      n: { sticking: doc.sticking.length, checkins: doc.checkins.length, log: doc.log.length, hist: doc.hist.length } });
    const E0 = doc.st.E;
    doc.st = eff.st;
    Object.keys(eff.acc).forEach(function (k) { doc.acc[k] = eff.acc[k]; });
    LIFTS.forEach(function (l) { doc.cycle.feedback[l] += eff.feedback[l]; doc.week.misses[l] += eff.misses[l]; });
    doc.week.tops = doc.week.tops.concat(eff.tops);
    if (doc.block) {
      eff.tops.forEach(function (x) { doc.block.gap += x.rpe - x.target; doc.block.tops++; });
      if (S.checkin) doc.block.rs.push(S.checkin - 3);
    }
    if (S.checkin) doc.checkins.push({ day: eff.dayN, note: S.checkin });
    eff.sticking.forEach(function (x) { doc.sticking.push(x); });
    if (doc.sticking.length > 200) doc.sticking = doc.sticking.slice(-200);
    Object.keys(eff.openers).forEach(function (l) { doc.meet.openers[l] = eff.openers[l]; });
    // Douleur : zones actives réévaluées, puis nouvelles douleurs
    const pains = [];
    Object.keys(S.painNow || {}).forEach(function (z) { pains.push({ zone: z, score: S.painNow[z], exId: (doc.pain[z] && doc.pain[z].exId) || null }); });
    (S.painNew || []).forEach(function (r) { pains.push({ zone: r.zone, score: r.score, exId: r.exId }); });
    const painOut = [];
    pains.forEach(function (r) {
      const u = P.painUpdate(doc.pain, { zone: r.zone, score: r.score, exId: r.exId || undefined, day: eff.dayN });
      doc.pain = u.state;
      painOut.push({ zone: r.zone, label: ZONES[r.zone] || r.zone, score: r.score, stop: u.stop, consult: u.consult, resolved: !u.state[r.zone].active && u.state[r.zone].resolved === eff.dayN });
      if (u.F6) { doc.week.F6 = true; (u.state[r.zone].lifts || []).forEach(function (l) { if (doc.week.painLifts.indexOf(l) < 0) doc.week.painLifts.push(l); }); }
    });
    // Technique dégradée (§10.6) : le plafond est posé tout de suite
    LIFTS.forEach(function (l) { if (P.techniqueCap(doc.st, l, eff.dayN, !!doc.flags.techCap[l], false).cap) doc.flags.techCap[l] = true; });
    S.state = 'done'; S.work = eff.work; S.finishedAt = now || null;
    if (eff.work > 0) { doc.idle = { n: 0, f: 1 }; doc.away = null; }
    // Durée réelle : de la première à la dernière série cochée. Une séance faite en entier apprend le rythme de l'athlète.
    const real = S.startedAt && S.lastAt ? (S.lastAt - S.startedAt) / 60000 : S.startedAt && now ? (now - S.startedAt) / 60000 : null;
    if (view.allDone && S.startedAt && S.lastAt && eff.estimate > 0) doc.pace = +P.learnPace(paceOf(doc), eff.estimate, real).toFixed(3);
    const rec = { w: w, day: day, date: S.date || dateOfDay(doc, eff.dayN), dayNum: eff.dayN, config: P.CONFIG_VERSION, block: wk.block, peak: wk.peak || null, weekName: view.weekName, phase: view.phase,
      zone: view.zone || null, checkin: S.checkin || null, sets: eff.sets, acc: eff.accLog, E: LIFTS.map(function (l) { return +doc.st.E[l].toFixed(2); }),
      dE: LIFTS.map(function (l) { return +(doc.st.E[l] - E0[l]).toFixed(2); }), work: eff.work, pain: painOut.length ? painOut : undefined,
      minutes: real != null ? Math.max(1, Math.round(real)) : null, special: view.special || undefined, meetTotal: view.meetTotal || undefined };
    doc.log.push(rec);
    doc.hist.push(histPoint(doc, eff.dayN));
    doc.undo = { w: w, day: day, snap: snap };
    return { rec: rec, deltas: eff.deltas, nudge: eff.nudge, pain: painOut,
      acc: view.acc ? view.acc.filter(function (a) { return a.change && a.change !== 'none'; }).map(function (a) { return { accId: a.accId, name: a.name, change: a.change, next: eff.acc[a.accId] }; }) : [] };
  }
  // Rouvre la dernière séance terminée (erreur de saisie) : l'état revient à celui d'avant la séance
  function reopenSession(doc) {
    const u = doc.undo;
    if (!u || u.w !== doc.w) return false;
    const S = sess(doc, u.day, false);
    if (!S || S.state !== 'done') return false;
    const s = u.snap;
    doc.st = s.st; doc.acc = s.acc; doc.pain = s.pain; doc.flags = s.flags; doc.cycle = s.cycle; doc.block = s.block; doc.meet = s.meet; doc.idle = s.idle; doc.away = s.away;
    if (s.pace > 0) doc.pace = s.pace;
    doc.week.tops = s.tops; doc.week.misses = s.misses; doc.week.F6 = s.F6; doc.week.painLifts = s.painLifts;
    doc.sticking.length = s.n.sticking; doc.checkins.length = s.n.checkins; doc.log.length = s.n.log; doc.hist.length = s.n.hist;
    Object.keys(doc.week.sessions).forEach(function (d) { if (doc.week.sessions[d].state === 'active') doc.week.sessions[d].state = 'todo'; });
    S.state = 'active';
    doc.undo = null;
    return u.day;
  }

  // =====================================================================================================
  // Vues : semaine en cours, programme, progression
  // =====================================================================================================
  function summarize(s, t) {
    return { day: s.day, dayLong: DAY_LONG[s.day], special: s.special || null, j: s.j == null ? null : s.j,
      items: s.items.map(function (it) {
        return { exId: it.exId, name: it.name, lift: it.lift, role: it.role, roleLabel: P.ROLE_LABEL[it.role] || null, lines: it.lines, movedFrom: it.movedFrom || null,
          replaces: it.replaces || null, pain: !!it.pain, partialDeload: !!it.partialDeload, note: it.note || null };
      }),
      acc: s.acc, minutes: s.special ? 0 : Math.round(P.sessionMinutes(s, t)) };
  }
  // Semaine en cours : séances, état de chacune, séance proposée
  function overview(doc, today) {
    const calW = weekIndex(doc, today), w = doc.w, wk = doc.plan[w];
    const dn = dayName(doc, today), di = P.DAY_INDEX[dn];
    const p = params(doc, w), t = timeOf(doc, p);
    const sessions = P.weekSessions(p).map(function (s) {
      const S = doc.week.sessions[s.day];
      const x = summarize(s, t);
      x.state = s.special === 'missed' ? 'skipped' : s.special && s.special !== 'meet' ? s.special : S ? S.state : 'todo';
      x.today = calW === w && s.day === dn;
      x.late = calW === w && P.DAY_INDEX[s.day] < di;
      x.date = dateOfDay(doc, 7 * w + P.DAY_INDEX[s.day]);
      return x;
    });
    const open = sessions.filter(function (s) { return s.state === 'todo' || s.state === 'active'; });
    const active = open.filter(function (s) { return s.state === 'active'; })[0];
    const todays = open.filter(function (s) { return s.today; })[0];
    const suggested = active || todays || open[0] || null;
    const doneToday = calW === w && sessions.some(function (s) { const S = doc.week.sessions[s.day]; return S && S.state === 'done' && S.date === today; });
    // Séance sur laquelle l'app s'ouvre : celle en cours, sinon celle du jour, sinon la plus ancienne pas encore faite.
    // Aucune un jour de repos sans retard, ni une fois la séance du jour faite : l'app s'ouvre alors sur le tableau de bord.
    const late = open.filter(function (s) { return s.late && s.state === 'todo'; })[0];
    const landing = calW !== w ? null : active ? active : doneToday ? null : todays || late || null;
    return { w: w, calW: calW, started: calW >= 0, weekName: weekName(wk), short: weekShort(wk), cls: blockClass(wk), wk: wk, phase: phaseOf(doc, w),
      monday: dateOfDay(doc, 7 * w), dayName: dn, sessions: sessions, suggested: suggested ? suggested.day : null, landing: landing ? landing.day : null,
      done: sessions.filter(function (s) { return s.state === 'done'; }).length, count: sessions.filter(function (s) { return !s.special || s.special === 'meet'; }).length,
      doneToday: doneToday };
  }
  // Programme : toutes les semaines du plan, avec leur date
  function planOverview(doc) {
    return doc.plan.map(function (wk, w) {
      return { w: w, monday: dateOfDay(doc, 7 * w), name: weekName(wk), short: weekShort(wk), cls: blockClass(wk), block: wk.block, k: wk.k, L: wk.L,
        phase: w <= doc.w ? wk.phase || phaseOf(doc, w) : phaseOf(doc, w), past: w < doc.w, current: w === doc.w, control: !!wk.control, review: !!wk.cycleReview,
        off: !!wk.off, busy: !!wk.busy, reprise: !!wk.reprise, pushed: !!wk.pushed, reactive: !!wk.reactive, calib: !!wk.calib, partial: wk.deloadLifts || null,
        newVariants: wk.newVariants || null, cal: wk.cal != null };
    });
  }
  // Séances prévues d'une semaine à venir (ou en cours), calculées avec l'e1RM d'aujourd'hui
  function weekPreview(doc, w) {
    if (w < doc.w || w >= doc.plan.length) return null;
    const p = params(doc, w), t = timeOf(doc, p);
    return P.weekSessions(p).map(function (s) { return summarize(s, t); });
  }
  function weekRecords(doc, w) { return doc.log.filter(function (r) { return r.w === w; }); }

  // Progression : e1RM et fourchettes, total, points, percentiles, projection, poids
  function summary(doc, today) {
    const p = doc.profile, st = doc.st, phase = phaseOf(doc, doc.w), dn = dayNum(doc, today);
    const lifts = {};
    LIFTS.forEach(function (l) {
      const b = P.kalmanBand(st.kf, l), E = st.E[l], sd = b.rel * E;
      lifts[l] = { name: LIFT_NAME[l], E: E, sd: sd, low: E - sd, high: E + sd, start: doc.E0[l], g: b.g, multiplier: doc.learn.multiplier[l] };
    });
    const total = LIFTS.reduce(function (a, l) { return a + st.E[l]; }, 0);
    const logs = weighLogs(doc), trend = P.weightTrend(logs, dn);
    const bw = bodyweightOf(doc, dn);
    const nut = P.nutritionStatus({ declared: phase, trend: trend, targetRate: rateOf(doc, doc.w), prevAggressive: !!doc.flags.aggressive, blockStart: false });
    const proj = P.projection(st.E, { level: p.level, phase: phase, weeks: 12, multiplier: doc.learn.multiplier, aggressive: !!doc.flags.aggressive });
    let weighIn = null;
    if (p.classLimit && trend.avg7 != null && doc.comp && doc.comp.date) {
      const weeksToJ7 = Math.max(0, (dayNum(doc, doc.comp.date) - 7 - dn) / 7);
      weighIn = P.weighInProjection({ classLimit: p.classLimit, sex: p.sex, weighIn: p.weighIn, avg7: trend.avg7, rate: trend.rate2 || 0, weeksToJ7: weeksToJ7 });
    }
    const last7 = logs.filter(function (x) { return x.day <= dn && x.day > dn - 7; }).length;
    const mode = P.e1rmMode(st, { mode: 'auto' });
    return { lifts: lifts, total: total, totalStart: LIFTS.reduce(function (a, l) { return a + doc.E0[l]; }, 0), bodyweight: bw,
      gl: bw ? P.glPoints(total, bw, p.sex) : null, percentiles: bw || p.classLimit ? P.liftPercentiles(st.E, p.sex, bw || p.classLimit) : null,
      mode: mode.mode, reliability: mode.reliability, projection: proj, phase: phase, aggressive: !!doc.flags.aggressive,
      weight: { avg7: trend.avg7, rate: trend.rate, rate2: trend.rate2, last7: last7, need: P.WEIGHT.minWeighIns, notes: nut.notes, targetRate: rateOf(doc, doc.w), classLimit: p.classLimit, weighIn: weighIn,
        last: doc.weighIns.length ? doc.weighIns.reduce(function (a, b) { return b.date >= a.date ? b : a; }) : null },
      priority: { lift: doc.flags.priorityLift, info: doc.flags.priorityInfo }, cycle: { n: doc.cycle.n, first: doc.cycle.first },
      learn: doc.learn, techCap: doc.flags.techCap, pain: doc.pain, hist: doc.hist, ratios: st.ratios, buffers: st.buffers, variants: doc.variants.variants };
  }

  // =====================================================================================================
  // Réglages de l'athlète : poids, phase, compétition, calendrier, profil
  // =====================================================================================================
  function logWeight(doc, date, kg) {
    doc.weighIns = doc.weighIns.filter(function (x) { return x.date !== date; });
    if (kg != null && kg > 20 && kg < 400) doc.weighIns.push({ date: date, kg: +(+kg).toFixed(2) });
    doc.weighIns.sort(function (a, b) { return a.date < b.date ? -1 : a.date > b.date ? 1 : 0; });
    return true;
  }
  // Seul l'athlète change de phase (§8.5) : effet le lundi suivant, vague du bloc figée, lissage réactif en sortie de sèche
  function changePhase(doc, type, today, targetRate) {
    if (['deficit', 'maintenance', 'surplus'].indexOf(type) < 0) return null;
    const started = doc.log.length > 0 || weekStarted(doc);
    const day = started ? Math.max(0, dayNum(doc, today)) : -1;
    const r = P.setPhase({ timeline: doc.timeline, type: type, day: day, targetRate: targetRate != null ? +targetRate : RATE_DEFAULT[type] });
    doc.timeline = r.timeline;
    if (!started) { doc.st = Object.assign({}, doc.st, { kf: P.kalmanInit(doc.st.E, { level: doc.profile.level, phase: type, calib: doc.profile.certainty !== 'known' }) }); restart(doc, doc.start); return { week: 0, from: r.from, to: r.to }; }
    if (r.from !== r.to) {
      if (r.week < doc.plan.length) setPlan(doc, P.freezeWave(doc.plan, r.week, r.from));
      if (r.reactiveUntil != null) patchSt(doc, function (st) { return Object.assign({}, st, { reactiveUntil: r.reactiveUntil }); });
      fixStreak(doc, r.week);
      applyCalendar(doc);
      pushEvent(doc, { type: 'phase', from: r.from, to: r.to, week: r.week, date: dateOfDay(doc, r.start) });
    }
    return { week: r.week, from: r.from, to: r.to, date: dateOfDay(doc, r.start) };
  }
  // Phase qui prendra effet lundi, si elle diffère de celle de la semaine en cours
  function nextPhase(doc) {
    const now = phaseOf(doc, doc.w), nx = phaseOf(doc, doc.w + 1);
    return nx !== now ? nx : null;
  }
  // Compétition ajoutée, déplacée ou annulée (§14) : la suite du plan est re-planifiée à partir de la semaine prochaine
  function setCompetition(doc, date, today) {
    const started = doc.log.length > 0 || weekStarted(doc);
    if (!started) {
      doc.comp = date ? { date: date } : null;
      if (date && weekIndex(doc, date) < 0) { doc.comp = null; return { ok: false, reason: 'past' }; }
      restart(doc, doc.start);
      return { ok: true, weeks: doc.comp ? weekIndex(doc, date) + 1 : null };
    }
    const at = doc.w + 1, level = doc.profile.level, phase = phaseOf(doc, at);
    let weeks = null;
    if (date) {
      weeks = weekIndex(doc, date) - at + 1;
      if (weeks < 1) return { ok: false, reason: 'too_soon' };
    } else if (!doc.comp) return { ok: true, weeks: null };
    const r = P.replanComp({ plan: doc.plan, at: at, weeks: weeks, phase: phase, level: level });
    setPlan(doc, r.plan);
    doc.comp = date ? { date: date } : null;
    doc.meet = { openers: {} };
    doc.calendar.forEach(function (m) { delete m.action; });
    applyCalendar(doc);
    pushEvent(doc, { type: 'comp', date: date || null, weeks: weeks, peakExpress: r.peakExpress, deloadFirst: r.deloadFirst });
    return { ok: true, weeks: weeks, peakExpress: r.peakExpress, deloadFirst: r.deloadFirst };
  }
  // Calendrier (§7.10) : semaine chargée ('busy') ou sans salle ('off') ; kind null retire la marque
  function setCalendar(doc, date, kind) {
    const monday = mondayOf(date);
    if (weekIndex(doc, monday) <= doc.w) return false;
    doc.calendar = doc.calendar.filter(function (m) { return m.date !== monday; });
    if (kind === 'busy' || kind === 'off') { doc.seq = (doc.seq || 0) + 1; doc.calendar.push({ id: doc.seq, date: monday, kind: kind }); }
    applyCalendar(doc);
    return true;
  }
  // Profil. Le template change à la semaine suivante si celle-ci a commencé.
  function updateProfile(doc, patch) {
    const p = doc.profile;
    if (patch.sex) p.sex = patch.sex === 'F' ? 'F' : 'M';
    if (patch.level && ['intermediate', 'advanced', 'elite'].indexOf(patch.level) >= 0) p.level = patch.level;
    if (patch.inc != null) p.inc = normInc(patch.inc);
    if (patch.equipment) p.equipment = patch.equipment.slice();
    if (patch.pullupsWeighted != null) p.pullupsWeighted = !!patch.pullupsWeighted;
    if (patch.weak) p.weak = clone(patch.weak);
    if (patch.bodyweight !== undefined) p.bodyweight = patch.bodyweight ? +patch.bodyweight : null;
    if (patch.classLimit !== undefined) p.classLimit = patch.classLimit ? +patch.classLimit : null;
    if (patch.weighIn) p.weighIn = patch.weighIn === '24h' ? '24h' : '2h';
    if (patch.rest && REST_KEYS.indexOf(patch.rest) >= 0) p.rest = patch.rest;
    if (patch.sound != null) p.sound = !!patch.sound;
    if (patch.vibrate != null) p.vibrate = !!patch.vibrate;
    if (patch.tpl != null && [3, 4, 5].indexOf(+patch.tpl) >= 0 && +patch.tpl !== p.tpl) {
      if (weekStarted(doc)) doc.tplNext = +patch.tpl; else { p.tpl = +patch.tpl; doc.tplNext = null; doc.week = newWeek(); if (doc.plan[doc.w].missed) { const c = Object.assign({}, doc.plan[doc.w]); delete c.missed; doc.plan[doc.w] = c; } }
    } else if (patch.tpl != null && +patch.tpl === p.tpl) doc.tplNext = null;
    if (patch.priority) { p.priority = patch.priority; refreshPriority(doc); }
    return true;
  }
  // Correction à la main des e1RM (nouveau max testé, erreur de départ) : le filtre repart de la nouvelle valeur (§11.9)
  function setE1rm(doc, E) {
    const set = {};
    LIFTS.forEach(function (l) { if (E[l] >= 20 && E[l] <= 600) set[l] = +E[l]; });
    patchSt(doc, function (st) { return Object.assign({}, st, { E: Object.assign({}, st.E, set) }); });
    const out = doc.st.E;
    if (!doc.log.length && !weekStarted(doc)) { doc.E0 = clone(out); doc.cycle.E0 = clone(out); doc.st.kf = P.kalmanInit(out, { level: doc.profile.level, phase: phaseOf(doc, 0), calib: doc.profile.certainty !== 'known' }); doc.hist = [histPoint(doc, 0)]; refreshPriority(doc); }
    else { doc.cycle.first = true; doc.hist.push(histPoint(doc, doc.hist.length ? doc.hist[doc.hist.length - 1].d : 0)); }
    return true;
  }
  // e1RM estimé depuis une série récente (§11.1) : charge × reps @ RPE
  function estimate(load, reps, rpe) {
    try { return load / P.pct(reps, rpe == null ? 10 : rpe); } catch (e) { return null; }
  }
  function seen(doc, id) { doc.events.forEach(function (e) { if (id == null || e.id === id) e.seen = true; }); }

  // ---------- Journal d'entraînement (§15.1) : rejouable par calibrate.js
  function exportJournal(doc) {
    const p = doc.profile, inc = p.inc;
    const sets = [];
    doc.log.forEach(function (r) {
      r.sets.forEach(function (x) { sets.push(Object.assign({ date: r.date, week: r.w + 1 }, x, { configVersion: r.config || doc.config })); });
    });
    return { format: 'journal-moteur', version: 1,
      athlete: { level: p.level, phase: phaseOf(doc, 0), E0: doc.E0, inc: inc.squat === inc.bench && inc.bench === inc.deadlift ? inc.squat : inc, start: doc.start, tpl: p.tpl,
        bodyweight: p.bodyweight || undefined, category: p.classLimit || undefined },
      weeks: doc.weeksLog.filter(Boolean), sets: sets, weighIns: doc.weighIns.slice(),
      checkins: doc.checkins.map(function (c) { return { date: dateOfDay(doc, c.day), note: c.note }; }) };
  }
  // Invariants du plan (validatePlan du moteur), avec l'état en cours
  // Les semaines déjà faites sont jugées sur la vague de leur phase ; les semaines à venir sur la phase en vigueur lundi.
  function validate(doc) {
    const p = params(doc, doc.w), phase = phaseOf(doc, doc.w + 1);
    const plan = doc.plan.map(function (x, i) { return i <= doc.w && x.phase && !x.wavePhase ? Object.assign({}, x, { wavePhase: x.phase }) : x; });
    return P.validatePlan({ plan: plan, tpl: p.tpl, phase: phase, E: p.E, opt: Object.assign({}, p.opt, { ratios: p.ratios }), mods: modsOf(doc, doc.w + 1), variants: p.variants });
  }
  // Document relu depuis le stockage : complété si des champs manquent (versions à venir)
  function load(raw) {
    if (!raw || raw.schema !== SCHEMA || !raw.plan || !raw.st || !raw.profile || !raw.start) return null;
    const d = raw;
    ['weighIns', 'checkins', 'sticking', 'eHist', 'weeksLog', 'hist', 'log', 'reviews', 'events', 'calendar'].forEach(function (k) { if (!Array.isArray(d[k])) d[k] = []; });
    if (!d.week || !d.week.sessions) d.week = newWeek();
    if (!d.pending) d.pending = { push: null };
    if (!d.meet) d.meet = { openers: {} };
    if (!d.idle) d.idle = { n: 0, f: 1 };
    if (!d.flags) d.flags = { aggressive: false, techCap: {}, priorityLift: null, priorityInfo: null, nutNotes: [] };
    // v0.7 : réglage des repos, signaux de fin de repos, rythme appris
    if (REST_KEYS.indexOf(d.profile.rest) < 0) d.profile.rest = 'normal';
    if (d.profile.sound == null) d.profile.sound = true;
    if (d.profile.vibrate == null) d.profile.vibrate = true;
    if (!(d.pace > 0)) d.pace = P.PACE.def;
    return d;
  }

  return {
    SCHEMA: SCHEMA, DAYS: DAYS, DAY_LONG: DAY_LONG, LIFT_NAME: LIFT_NAME, ZONES: ZONES, RATE_DEFAULT: RATE_DEFAULT,
    clone: clone, addDays: addDays, mondayOf: mondayOf, dayNum: dayNum, weekIndex: weekIndex, dateOfDay: dateOfDay, dayName: dayName,
    params: params, optOf: optOf, phaseOf: phaseOf, rateOf: rateOf, modsOf: modsOf, bodyweightOf: bodyweightOf,
    weekName: weekName, weekShort: weekShort, blockClass: blockClass,
    create: create, load: load, advance: advance, restart: restart, answerPush: answerPush,
    sessionCalc: sessionCalc, input: input, act: act, before: before, hasWork: hasWork, startSession: startSession, finishSession: finishSession, reopenSession: reopenSession,
    skipSession: skipSession, unskipSession: unskipSession, swapSession: swapSession, weekStarted: weekStarted, weekWorked: weekWorked,
    overview: overview, planOverview: planOverview, weekPreview: weekPreview, weekRecords: weekRecords, summary: summary,
    logWeight: logWeight, changePhase: changePhase, nextPhase: nextPhase, setCompetition: setCompetition, setCalendar: setCalendar,
    updateProfile: updateProfile, setE1rm: setE1rm, estimate: estimate, seen: seen, refreshPriority: refreshPriority,
    exportJournal: exportJournal, validate: validate, applyCalendar: applyCalendar,
  };
});
