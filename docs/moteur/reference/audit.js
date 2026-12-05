// Audit de cohérence du moteur sur toutes les combinaisons de plans (§2, §7, §11, §12.3, §13.3).
// Usage : node audit.js      (code de sortie 1 si une règle dure est violée)
const P = require('./engine.js');

const PHASES = ['deficit', 'maintenance', 'surplus'];
const LEVELS = ['intermediate', 'advanced', 'elite'];
const GOALS = ['offseason', 'comp16'];
const TPLS = [3, 4, 5];
const CALIBS = [{}, { calib: true }, { newAthlete: true }, { calib: true, newAthlete: true }];
const PRIORITY = [null, 'squat', 'bench', 'deadlift'];
const OFFSETS = [-1, 0, 1];
const PROFILES = [
  { label: 'S 110 / B 60 / D 130', E: { squat: 110, bench: 60, deadlift: 130 } },
  { label: 'S 170 / B 115 / D 180', E: { squat: 170, bench: 115, deadlift: 180 } },
  { label: 'S 230 / B 150 / D 270', E: { squat: 230, bench: 150, deadlift: 270 } },
  { label: 'S 330 / B 230 / D 360', E: { squat: 330, bench: 230, deadlift: 360 } },
];
const INCS = [1, 2.5];
const ROLES_TOP = ['heavy', 'volume', 'medium'];

function runAudit() {
  const t0 = Date.now();
  const out = { plans: 0, errors: {}, warnings: {}, defaultWarnings: {}, checks: [] };
  function add(map, id, ex) { if (!map[id]) map[id] = { count: 0, example: ex }; map[id].count++; }
  function check(id, label, n, failures, example) { out.checks.push({ id: id, label: label, n: n, failures: failures, example: example || null }); }
  const EXAMPLES = {};   // AUDIT_EX=1 : quelques exemples de plus par contrôle en échec (mise au point)
  function more(id, msg) { if (process.env.AUDIT_EX) { (EXAMPLES[id] = EXAMPLES[id] || []); if (EXAMPLES[id].length < 12) EXAMPLES[id].push(msg); } }
  out.examples = EXAMPLES;

  // ---------- 1. Invariants (§2) sur toutes les combinaisons, via le validateur du moteur
  GOALS.forEach((goal) => PHASES.forEach((phase) => LEVELS.forEach((level) => TPLS.forEach((tpl) => CALIBS.forEach((cal) => {
    const plan = P.buildPlan(Object.assign({ goal, phase, level }, cal));
    const aggrs = phase === 'deficit' ? [false, true] : [false];
    const bonuses = phase === 'deficit' ? [0, 0.5] : [0];
    PRIORITY.forEach((priorityLift) => OFFSETS.forEach((off) => aggrs.forEach((aggressive) => bonuses.forEach((bonus) => {
      const mods = {
        priorityLift, aggressive,
        volumeOffset: { squat: off, bench: off, deadlift: off },
        rpeBonus: { squat: bonus, bench: bonus, deadlift: bonus },
      };
      const isDefault = !priorityLift && off === 0 && !aggressive && bonus === 0;
      PROFILES.forEach((pr) => INCS.forEach((inc) => {
        const r = P.validatePlan({ plan, tpl, phase, E: pr.E, opt: { inc }, mods });
        out.plans++;
        const where = `${goal} · ${phase} · ${level} · ${tpl} j · ${pr.label} · incrément ${inc}`;
        r.errors.forEach((e) => add(out.errors, e.id, `${where} · S${e.week} : ${e.msg}`));
        r.warnings.forEach((e) => add(out.warnings, e.id, `${where} · S${e.week} : ${e.msg}`));
        if (isDefault) r.warnings.forEach((e) => add(out.defaultWarnings, e.id, `${where} · S${e.week} : ${e.msg}`));
      }));
    }))));
  })))));

  // ---------- 2. Structure des plans (§7.2, §7.5, §7.6, §10.5)
  {
    let n = 0, f = 0, ex = null;
    const fail = (msg) => { f++; if (!ex) ex = msg; };
    GOALS.forEach((goal) => PHASES.forEach((phase) => LEVELS.forEach((level) => CALIBS.forEach((cal) => {
      n++;
      const pl = P.buildPlan(Object.assign({ goal, phase, level }, cal));
      const tag = `${goal} · ${phase} · ${level} · ${JSON.stringify(cal)}`;
      const expLen = goal === 'comp16' ? 16 : { deficit: 8, maintenance: 10, surplus: 11 }[phase] + (level === 'intermediate' && phase !== 'deficit' ? 1 : 0);
      if (pl.length !== expLen) fail(`${tag} : ${pl.length} semaines au lieu de ${expLen}`);
      const flagged = pl.map((w, i) => (w.calib ? i : -1)).filter((i) => i >= 0);
      const firstTwo = pl.map((w, i) => (w.block === 'CALIB' || P.isLoadingWeek(w) ? i : -1)).filter((i) => i >= 0).slice(0, 2);
      if (cal.calib || cal.newAthlete) { if (JSON.stringify(flagged) !== JSON.stringify(firstTwo)) fail(`${tag} : semaines de calibration ${flagged}`); }
      else if (flagged.length) fail(`${tag} : calibration inattendue`);
      const calibIdx = pl.findIndex((w) => w.block === 'CALIB');
      if (!!cal.calib !== (calibIdx >= 0)) fail(`${tag} : semaine d'introduction ${calibIdx}`);
      if (calibIdx >= 0 && calibIdx !== pl.findIndex((w) => w.block === 'CALIB' || P.isLoadingWeek(w))) fail(`${tag} : introduction mal placée`);
      const controls = pl.map((w, i) => (w.control ? i : -1)).filter((i) => i >= 0);
      if (goal === 'offseason') {
        const lastInt = pl.map((w, i) => (w.block === 'INT' ? i : -1)).filter((i) => i >= 0).pop();
        if (JSON.stringify(controls) !== JSON.stringify([lastInt]) || pl[lastInt].k !== pl[lastInt].L) fail(`${tag} : single de contrôle en ${controls}`);
        if (!pl[pl.length - 1].cycleReview || pl[pl.length - 1].block !== 'DELOAD') fail(`${tag} : pas de bilan de cycle en fin de cycle`);
      } else if (controls.length) fail(`${tag} : single de contrôle en prépa`);
      // Single lourd (§7.6, v0.8) : hors déficit, une semaine d'INT sur deux en remontant depuis le single de contrôle ;
      // jamais en déficit ni en prépa
      const singles = pl.map((w, i) => (w.single ? i : -1)).filter((i) => i >= 0);
      const wantSingles = goal === 'offseason' && phase !== 'deficit'
        ? pl.map((w, i) => (w.block === 'INT' && w.k < w.L && (w.L - w.k) % 2 === 0 ? i : -1)).filter((i) => i >= 0) : [];
      if (JSON.stringify(singles) !== JSON.stringify(wantSingles)) fail(`${tag} : singles lourds en ${singles}, attendus en ${wantSingles}`);
      if (goal === 'offseason' && phase !== 'deficit' && singles.length !== 1) fail(`${tag} : ${singles.length} single(s) lourd(s) par cycle`);
      // Chaque bloc de charge finit à son plafond (§7.3)
      pl.forEach((w, i) => {
        if (!P.isLoadingWeek(w) || w.k !== w.L) return;
        const r = P.rpeFor('heavy', w.block, w.k, w.L, phase);
        if (r !== P.rpeMaxFor(w.block, phase)) fail(`${tag} : ${w.block} finit à RPE ${r}`);
      });
    }))));
    check('PLAN', 'Structure des plans : durée, calibration, introduction, single de contrôle, single lourd (hors déficit, une semaine d\'INT sur deux), bilan, fin de bloc au plafond', n, f, ex);
  }

  // ---------- 3. Même créneau, même charge, quel que soit le template (§6.5)
  {
    let n = 0, f = 0, ex = null;
    const E = PROFILES[1].E;
    PHASES.forEach((phase) => [['ACC', 3], ['ACC', 5], ['TRANS', 3], ['INT', 3], ['INT', 4]].forEach(([block, L]) => {
      for (let k = 1; k <= L; k++) {
        const plan = [{ block, k, L, control: block === 'INT' && k === L, single: block === 'INT' && k < L && (L - k) % 2 === 0 }];
        const by = {};
        TPLS.forEach((tpl) => P.weekSessions({ plan, w: 0, tpl, phase, E }).forEach((s) => s.items.forEach((it) => {
          const key = it.exId + '|' + it.role, v = JSON.stringify(it.lines);
          n++;
          if (by[key] && by[key] !== v) { f++; if (!ex) ex = `${phase} ${block}${L} S${k} ${key}`; }
          by[key] = v;
        })));
      }
    }));
    check('TEMPLATES', 'Un même créneau (exercice × rôle) donne les mêmes séries et charges dans les templates 3, 4 et 5 jours', n, f, ex);
  }

  // ---------- 4. Cohérence de la validation (§10.5, T25 généralisé aux modulateurs)
  {
    let n = 0, f = 0, ex = null;
    const E = PROFILES[1].E;
    PHASES.forEach((phase) => [['CALIB', 1], ['ACC', 3], ['ACC', 4], ['ACC', 5], ['ACC', 6], ['TRANS', 3], ['INT', 2], ['INT', 3], ['INT', 4]].forEach(([block, L]) => {
      for (let k = 1; k <= L; k++) {
        [false, true].forEach((control) => [{}, { aggressive: phase === 'deficit' }, { rpeBonus: { squat: phase === 'deficit' ? 0.5 : 0 } }].forEach((mods) => {
          Object.keys(P.EXERCISES).forEach((exId) => ROLES_TOP.forEach((role) => {
            const wk = { block, k, L, control: control && block === 'INT' && k === L };
            const l = P.loadingSlot(exId, role, wk, phase, E, { inc: 2.5, buffer: 0.02, delta: 1 }, mods)[0];
            const e = P.e1rmOf(exId, E);
            [null, 'easier', 'harder'].forEach((prev) => {
              n++;
              const up = P.updateE1rm(e, P.observeTopSet(l, 'easier').e1rm, 'easier', 'standard', prev).value;
              const down = P.updateE1rm(e, P.observeTopSet(l, 'harder').e1rm, 'harder', 'standard', prev).value;
              const fail = P.updateE1rm(e, P.observeTopSet(l, 'failed').e1rm, 'failed', 'standard', prev).value;
              const same = P.updateE1rm(e, P.observeTopSet(l, 'as_planned').e1rm, 'as_planned', 'standard', prev).value;
              if (!(up > e && down < e && fail < e && same === e)) { f++; if (!ex) ex = `${phase} ${block}${L} S${k} ${exId} ${role} (${prev})`; }
            });
          }));
        }));
      }
    }));
    check('VALIDATION', '« Plus facile » fait toujours monter l\'e1RM ; « plus dur » et « raté » le font baisser ; « comme prévu » ne le change pas', n, f, ex);
  }

  // ---------- 5. Modèle de progression (§11.3, §11.7, §12.3)
  {
    let n = 0, f = 0, ex = null;
    const fail = (msg) => { f++; if (!ex) ex = msg; };
    LEVELS.forEach((level) => PHASES.forEach((phase) => [false, true].forEach((aggressive) => {
      if (aggressive && phase !== 'deficit') return;
      n++;
      // a) Un cycle validé « comme prévu » progresse exactement de (1 + g)^(semaines de charge)
      const pl = P.buildPlan({ goal: 'offseason', phase, level }).concat([{ block: 'ACC', k: 1, L: 3 }]);
      let E = { squat: 170, bench: 115, deadlift: 180 };
      for (let w = 1; w < pl.length; w++) E = P.predictNextWeek(E, pl[w], level, phase, { aggressive });
      const loading = pl.slice(1).filter(P.isLoadingWeek).length;
      const exp = 170 * (1 + P.expectedGain(level, phase, loading, { aggressive }));
      if (Math.abs(E.squat - exp) > 1e-9) fail(`${level} ${phase} : ${E.squat} ≠ ${exp}`);
      // b) Bilan : un athlète qui valide tout « comme prévu » garde son facteur appris
      const c = P.cycleShape(level, phase);
      const g = P.driftFor(level, phase, { aggressive });
      const E0 = { squat: 170, bench: 115, deadlift: 180 };
      const lazy = {}; P.LIFTS.forEach((l) => { lazy[l] = E0[l] * Math.pow(1 + 1.3 * g, c.loading); });
      const r = P.cycleReview({ E0, E1: lazy, loadingWeeks: c.loading, level, phase, aggressive, fatigueIndex: 0, state: { multiplier: { squat: 1.3, bench: 1.3, deadlift: 1.3 } } });
      if (g > 0 && Math.abs(r.multiplier.squat - 1.3) > 1e-9) fail(`${level} ${phase} : facteur appris ${r.multiplier.squat} au lieu de 1,3`);
      // c) Facteur borné entre 0 et 2
      const wild = P.cycleReview({ E0, E1: { squat: 250, bench: 50, deadlift: 180 }, loadingWeeks: c.loading, level, phase, aggressive, fatigueIndex: 0, state: {} });
      if (wild.multiplier.squat > 2 || wild.multiplier.bench < 0) fail(`${level} ${phase} : facteur hors bornes`);
      // c') Sans ressenti (moins de 2 « plus facile » ou « plus dur » sur le cycle), le facteur ne bouge pas
      const blind = P.cycleReview({ E0, E1: { squat: 150, bench: 130, deadlift: 180 }, loadingWeeks: c.loading, level, phase, aggressive, fatigueIndex: 0,
        signals: { squat: 0, bench: 1, deadlift: 0 }, state: { multiplier: { squat: 1.3, bench: 1.3, deadlift: 1.3 } } });
      if (['squat', 'bench'].some((l) => Math.abs(blind.multiplier[l] - 1.3) > 1e-9)) fail(`${level} ${phase} : facteur appris sans ressenti`);
    })));
    // d) Ordre des vitesses : intermédiaire ≥ avancé ≥ élite, déficit ≤ maintien ≤ surplus
    PHASES.forEach((phase) => { n++; if (!(P.DRIFT.intermediate[phase] >= P.DRIFT.advanced[phase] && P.DRIFT.advanced[phase] >= P.DRIFT.elite[phase])) fail(`ordre des niveaux en ${phase}`); });
    LEVELS.forEach((level) => { n++; const d = P.DRIFT[level]; if (!(d.deficit <= d.maintenance && d.maintenance <= d.surplus)) fail(`ordre des phases pour ${level}`); });
    // e) Table de décision du bilan (§12.3)
    const cases = [
      ['maintenance', 0.03, 0, 'keep'], ['maintenance', 0.0, 0, 'add_set'], ['maintenance', 0.0, 0.5, 'remove_set'], ['maintenance', 0.03, 0.5, 'keep'],
      ['surplus', 0.05, 0, 'add_set'], ['surplus', 0.0, 0.5, 'remove_set'],
      ['deficit', 0.0, 0, 'rpe_bonus'], ['deficit', 0.0, 0.5, 'remove_set'], ['deficit', 0.02, 0, 'keep'],
    ];
    cases.forEach(([phase, dE, fi, decision]) => {
      n++;
      const c = P.cycleShape('intermediate', phase);
      const E0 = { squat: 170, bench: 115, deadlift: 180 };
      const E1 = { squat: 170 * (1 + dE), bench: 115 * (1 + dE), deadlift: 180 * (1 + dE) };
      const r = P.cycleReview({ E0, E1, loadingWeeks: c.loading, level: 'intermediate', phase, fatigueIndex: fi, state: {} });
      if (r.lifts.squat.decision !== decision) fail(`bilan ${phase}, ΔE ${dE}, FI ${fi} : ${r.lifts.squat.decision} au lieu de ${decision}`);
    });
    // f) Rappel après 6 « comme prévu » de suite
    n++; if (!P.needsFeedbackNudge(Array(6).fill('as_planned')) || P.needsFeedbackNudge(['easier'].concat(Array(5).fill('as_planned')))) fail('rappel de validation');
    check('PROGRESSION', 'Modèle de progression : prédiction = attendu, apprentissage stable, borné et seulement avec ressenti, ordre des vitesses, décisions du bilan, rappel', n, f, ex);
  }

  // ---------- 6. Tentatives (§13.3)
  {
    let n = 0, f = 0, ex = null;
    for (let e = 60; e <= 400; e += 0.5) PHASES.forEach((phase) => INCS.forEach((inc) => {
      n++;
      const a = P.attempts({ squat: e, bench: e, deadlift: e }, phase, { inc }).squat;
      const mi = P.meetIncOf('squat', { inc });   // essais au multiple de 2,5 kg (règle IPF, v0.6)
      const ok = a.opener < a.second && a.second < a.third && a.opener <= 0.93 * a.pm + 1e-9 && a.opener >= 0.90 * a.pm - mi - 1e-9 &&
        a.mock2 <= a.second && Math.abs(a.third - a.pm) <= mi / 2 + 1e-9;
      if (!ok) { f++; if (!ex) ex = `${phase} e1RM ${e} incrément ${inc} : ${JSON.stringify(a)}`; }
    }));
    check('TENTATIVES', 'Tentatives : ouverture < 2e < 3e, ouverture entre 90 et 93 % du PM (à l\'incrément des essais près), mock ≤ 2e, 3e ≈ PM', n, f, ex);
  }

  // ---------- 7. Progression des blocs dans une prépa (§7.2) : l'intensité monte, le volume baisse
  {
    let n = 0, f = 0, ex = null;
    const E = PROFILES[1].E;
    PHASES.forEach((phase) => TPLS.forEach((tpl) => {
      n++;
      const plan = P.buildPlan({ goal: 'comp16', phase, level: 'intermediate' });
      const by = {};
      plan.forEach((wk, w) => {
        if (!P.isLoadingWeek(wk) && wk.peak !== 'R1') return;
        const key = wk.peak ? 'REAL' : wk.block;
        const ses = P.weekSessions({ plan, w, tpl, phase, E });
        const tops = [];
        ses.forEach((s) => s.items.forEach((it) => { if (it.role === 'heavy' && it.lift === 'squat') tops.push(it.lines[0].load / E.squat); }));
        (by[key] = by[key] || { int: [], vol: [] });
        by[key].int.push(...tops); by[key].vol.push(P.volumeOf(ses));
      });
      const order = ['ACC', 'TRANS', 'INT', 'REAL'];
      const mean = (a) => a.reduce((x, y) => x + y, 0) / a.length;
      for (let i = 1; i < order.length; i++) {
        const a = by[order[i - 1]], b = by[order[i]];
        if (!(mean(b.int) > mean(a.int) && mean(b.vol) < mean(a.vol))) { f++; if (!ex) ex = `${phase} ${tpl} j : ${order[i - 1]} → ${order[i]}`; }
      }
    }));
    check('BLOCS', 'Prépa de 16 semaines : l\'intensité du squat Lourd monte et le volume baisse à chaque bloc (ACC → TRANS → INT → RÉAL)', n, f, ex);
  }

  // ---------- 8. Lift prioritaire (§6.4) : +1 série par semaine sur le lift, dans toutes les phases et tous les blocs
  {
    let n = 0, f = 0, ex = null, v04Void = 0;
    const E = PROFILES[1].E;
    // v0.8 : la semaine à single lourd (INT, semaine 2 sur 4) est contrôlée aussi : le Lourd y est déjà à 4 séries
    PHASES.forEach((phase) => TPLS.forEach((tpl) => [['ACC', 3], ['ACC', 5], ['ACC', 6], ['TRANS', 3], ['INT', 3], ['INT', 4], ['INT', 4, 2]].forEach(([block, L, sk]) => {
      const aggrs = phase === 'deficit' ? [false, true] : [false];
      const week = sk ? { block, k: sk, L, single: true } : { block, k: 1, L };
      P.LIFTS.forEach((lift) => OFFSETS.forEach((off) => aggrs.forEach((aggressive) => {
        n++;
        const base = { aggressive, volumeOffset: { squat: off, bench: off, deadlift: off } };
        const wk = (mods) => P.weeklySets(P.weekSessions({ plan: [week], w: 0, tpl, phase, E, mods }))[lift];
        const without = wk(base), withP = wk(Object.assign({ priorityLift: lift }, base));
        // Plafond atteint partout : tous les créneaux du lift sont déjà à 4 séries
        const items = P.weekSessions({ plan: [week], w: 0, tpl, phase, E, mods: base }).flatMap((s) => s.items).filter((it) => it.lift === lift);
        const full = items.every((it) => it.lines.reduce((a, l) => a + l.n, 0) >= 4);
        if (withP - without !== (full ? 0 : 1)) { f++; if (!ex) ex = `${phase} ${tpl} j ${block}${L}${sk ? ' (single)' : ''} ${lift} offset ${off}${aggressive ? ' agressif' : ''} : ${without} → ${withP}`; }
        // Règle de la v0.4 : +1 sur le Lourd seulement, perdu si le Lourd est déjà à 4
        const heavy = items.find((it) => it.role === 'heavy');
        if (heavy && heavy.lines.reduce((a, l) => a + l.n, 0) >= 4) v04Void++;
      })));
    })));
    check('PRIORITE', 'Lift prioritaire : exactement +1 série par semaine sur le lift (sauf si tous ses créneaux sont déjà à 4)', n, f, ex);
    out.priorityV04Void = { n, void: v04Void };
  }

  // ---------- 9. Deload repoussé (§7.7) : jamais hors d'INV-08, une fois par cycle, jamais en prépa ni en déficit agressif
  {
    let n = 0, f = 0, ex = null, pushable = 0;
    const fail = (msg) => { f++; if (!ex) ex = msg; };
    const good = { scores: [0, 0, 0], drift: -0.25, readiness: 0, e1rmDrop: false };
    PHASES.forEach((phase) => LEVELS.forEach((level) => TPLS.forEach((tpl) => CALIBS.forEach((cal) => {
      const plan = P.buildPlan(Object.assign({ goal: 'offseason', phase, level }, cal));
      plan.forEach((wk, w) => {
        if (!P.pushTarget(plan, w)) return;
        n++;
        const tag = `${phase} ${level} ${tpl} j ${JSON.stringify(cal)} S${w + 1}`;
        const d = P.canPushDeload(Object.assign({ plan, w, phase }, good));
        const forced = P.pushDeload(plan, w);
        const r = P.validatePlan({ plan: forced, tpl, phase, E: PROFILES[1].E });
        const inv08 = r.errors.some((e) => e.id === 'INV-08');
        if (d.ok) {
          pushable++;
          if (r.errors.length) fail(`${tag} : ${r.errors[0].id} ${r.errors[0].msg}`);
          if (forced.length !== plan.length + 1) fail(`${tag} : ${forced.length} semaines`);
          const again = forced.findIndex((x, i) => i > w && P.pushTarget(forced, i));
          if (again >= 0 && P.canPushDeload(Object.assign({ plan: forced, w: again, phase }, good)).ok) fail(`${tag} : repoussé deux fois dans le cycle`);
          if (phase === 'deficit' && P.canPushDeload(Object.assign({ plan, w, phase, aggressive: true }, good)).ok) fail(`${tag} : repoussé en déficit agressif`);
        } else if (!inv08) fail(`${tag} : refusé sans raison (${d.reason})`);
      });
    }))));
    PHASES.forEach((phase) => {
      n++;
      const plan = P.buildPlan({ goal: 'comp16', phase, level: 'intermediate' });
      if (plan.some((wk, w) => P.pushTarget(plan, w) && P.canPushDeload(Object.assign({ plan, w, phase }, good)).ok)) fail(`prépa ${phase} : deload repoussé`);
    });
    check('DELOAD-REPOUSSE', 'Deload repoussé : plan valide (INV-08, INV-09), une seule fois par cycle, refusé en prépa et en déficit agressif, refusé seulement si INV-08 l\'interdit', n, f, ex);
    out.pushStats = { n, pushable };
  }

  // ---------- 10. Planificateur avec compétition (§7.5) : toutes les durées, toutes les phases, tous les niveaux
  {
    let n = 0, f = 0, ex = null, v04Fail = [];
    for (let W = 2; W <= 60; W++) PHASES.forEach((phase) => LEVELS.forEach((level) => {
      const plan = P.buildPlan({ goal: 'comp', weeks: W, phase, level });
      TPLS.forEach((tpl) => {
        n++;
        const r = P.validatePlan({ plan, tpl, phase, E: PROFILES[1].E });
        if (plan.length !== W || plan.some((x) => x.added) || r.errors.length) { f++; if (!ex) ex = `W${W} ${phase} ${level} ${tpl} j : ${plan.length} sem., ${r.errors.map((e) => e.id).join(' ')}`; }
      });
      if (level === 'intermediate') {
        const old = P.buildPlan({ goal: 'comp', weeks: W, phase, level, plannerMode: 'proportional' });
        const r = P.validatePlan({ plan: old, tpl: 5, phase, E: PROFILES[1].E });
        if (old.some((x) => x.added) || r.errors.length) v04Fail.push(`${W} (${phase})`);
      }
    }));
    check('PLANIFICATEUR', 'Planificateur, de 2 à 60 semaines : durée exacte, sans semaine ajoutée, sans erreur du validateur (3 phases × 3 niveaux × 3 templates)', n, f, ex);
    out.plannerV04Fail = v04Fail;
  }

  // ---------- 11. « De combien ? » et ratios des variantes (§10.5, §11.4)
  {
    let n = 0, f = 0, ex = null;
    const fail = (msg) => { f++; if (!ex) ex = msg; };
    const E = PROFILES[1].E;
    PHASES.forEach((phase) => [['ACC', 3], ['ACC', 6], ['TRANS', 3], ['INT', 2], ['INT', 4]].forEach(([block, L]) => {
      for (let k = 1; k <= L; k++) Object.keys(P.EXERCISES).forEach((exId) => ROLES_TOP.forEach((role) => {
        const l = P.loadingSlot(exId, role, { block, k, L }, phase, E, { inc: 2.5, buffer: 0.02, delta: 1 })[0];
        const e = P.e1rmOf(exId, E);
        // Un écart plus grand fait bouger plus, sauf quand le RPE implicite est déjà à sa borne (4 ou 10) : il ne change plus.
        // Vérifié sans validation précédente et en tendance (même sens que la précédente), en séance normale et en calibration.
        const more = (a, b, ga, gb, st) => (P.implicitRpe(st, l.rpe, ga) === P.implicitRpe(st, l.rpe, gb) ? Math.abs(a - b) < 1e-9 : (st === 'easier' ? b > a : b < a));
        [false, true].forEach((trend) => ['standard', 'calib'].forEach((kind) => {
          const up = [1, 2, 3].map((g) => { const o = P.observeTopSet(l, 'easier', null, g); return P.updateE1rm(e, o.e1rm, 'easier', kind, trend ? 'easier' : null, { explicit: g >= 2 }).value; });
          const down = [1, 2].map((g) => { const o = P.observeTopSet(l, 'harder', null, g); return P.updateE1rm(e, o.e1rm, 'harder', kind, trend ? 'harder' : null, { explicit: g >= 2 }).value; });
          n++;
          if (!(e < up[0] && more(up[0], up[1], 1, 2, 'easier') && more(up[1], up[2], 2, 3, 'easier') && down[0] < e && more(down[0], down[1], 1, 2, 'harder'))) fail(`${phase} ${block}${L} S${k} ${exId} ${role} ${kind}${trend ? ' tendance' : ''}`);
        }));
        // Variantes : l'e1RM du lift bouge de 50 % de l'écart de la variante, dans le sens du bouton ; avec un mouvement de
        // compétition récent, le ratio bouge aussi dans ce sens (ou reste à la borne de sa plage), sans en sortir
        if (exId === P.EXERCISES[exId].lift) return;
        ['easier', 'harder', 'failed'].forEach((status) => [1, 3].forEach((gap) => {
          n++;
          const lift = P.EXERCISES[exId].lift, rg = P.EXERCISES[exId].range, r0 = P.EXERCISES[exId].ratio, d = P.direction(status);
          const a = P.applyTopSet({ E, ratios: {}, prev: {}, lastComp: { [lift]: 0 } }, { exId, line: l, status, gap, day: 3 });
          const b = P.applyTopSet({ E, ratios: {}, prev: {}, lastComp: {} }, { exId, line: l, status, gap, day: 3 });
          const r = a.st.ratios[exId];
          const rOk = r >= rg[0] - 1e-12 && r <= rg[1] + 1e-12 && (Math.sign(r - r0) === d || r === rg[d > 0 ? 1 : 0]);
          const eOk = Math.sign(a.st.E[lift] - E[lift]) === d && Math.abs(a.st.E[lift] - b.st.E[lift]) < 1e-9;
          if (a.mode !== 'transfer+ratio' || b.mode !== 'transfer' || b.st.ratios[exId] !== undefined || !rOk || !eOk) fail(`${exId} ${status} ${gap} : ${a.mode} ${r} ${a.st.E[lift]} ${b.st.E[lift]}`);
        }));
      }));
    }));
    check('DE-COMBIEN', '« De combien ? » : plus l\'écart déclaré est grand, plus l\'e1RM bouge, dans le bon sens, y compris en tendance et en calibration ; variantes : 50 % vers le lift, ratio corrigé dans sa plage et dans le bon sens', n, f, ex);
  }

  // ---------- 12. Premier bilan (§12.3) : n'apprend jamais la vitesse, ne fait que retirer une série si la fatigue est haute
  {
    let n = 0, f = 0, ex = null;
    LEVELS.forEach((level) => PHASES.forEach((phase) => [0.85, 0.95, 1, 1.05, 1.15].forEach((ratio) => [0, 0.5].forEach((fi) => {
      n++;
      const E0 = PROFILES[1].E, E1 = {}; P.LIFTS.forEach((l) => { E1[l] = E0[l] * ratio; });
      const r = P.cycleReview({ first: true, E0, E1, loadingWeeks: 9, level, phase, fatigueIndex: fi, state: { multiplier: { squat: 1.2, bench: 1.2, deadlift: 1.2 } } });
      const ok = P.LIFTS.every((l) => r.multiplier[l] === 1.2 && r.lifts[l].decision === (fi >= P.REVIEW.fatigueHigh ? 'remove_set' : 'keep'));
      if (!ok) { f++; if (!ex) ex = `${level} ${phase} ΔE ${ratio} FI ${fi}`; }
    }))));
    check('PREMIER-BILAN', 'Premier bilan : facteur appris inchangé, aucune série ajoutée, une série retirée seulement si la fatigue est haute', n, f, ex);
  }

  // ---------- 13. v0.6 · Calendrier (§7.10) : examens et semaines sans salle, à toutes les semaines de tous les plans
  {
    let n = 0, f = 0, ex = null;
    const fail = (msg) => { f++; if (!ex) ex = msg; };
    const plans = [];
    PHASES.forEach((phase) => LEVELS.forEach((level) => CALIBS.forEach((cal) => plans.push({ phase, plan: P.buildPlan(Object.assign({ goal: 'offseason', phase, level }, cal)), tag: `off-season ${phase} ${level} ${JSON.stringify(cal)}` }))));
    PHASES.forEach((phase) => [6, 8, 10, 12, 14, 16, 20, 24].forEach((W) => plans.push({ phase, plan: P.buildPlan({ goal: 'comp', weeks: W, phase, level: 'intermediate' }), tag: `prépa ${W} sem. ${phase}` })));
    plans.forEach(({ phase, plan, tag }) => {
      const comp = plan.some((x) => !!x.peak);
      const cals = [];
      plan.forEach((wk, w) => ['busy', 'off'].forEach((kind) => cals.push([{ w, kind }])));
      for (let w = 0; w + 3 < plan.length; w++) cals.push([{ w, kind: 'busy' }, { w: w + 3, kind: 'off' }]);
      cals.forEach((cal) => {
        n++;
        const r = P.placeDeloads(plan, cal, phase);
        const v = P.validatePlan({ plan: r.plan, tpl: 5, phase, E: PROFILES[1].E });
        const where = `${tag} ${JSON.stringify(cal)}`;
        if (v.errors.length) fail(`${where} : ${v.errors[0].id} ${v.errors[0].msg}`);
        if (comp && (r.plan.length !== plan.length || r.plan.findIndex((x) => x.block === 'COMP') !== plan.findIndex((x) => x.block === 'COMP'))) fail(`${where} : la compétition a bougé`);
        if (comp && JSON.stringify(r.plan.filter((x) => x.peak).map((x) => x.peak)) !== JSON.stringify(plan.filter((x) => x.peak).map((x) => x.peak))) fail(`${where} : semaines de pic modifiées`);
        if (!comp && Math.abs(r.plan.length - plan.length) > cal.length) fail(`${where} : ${r.plan.length} semaines`);
        const controls = r.plan.filter((x) => x.control).length;
        if (controls !== plan.filter((x) => x.control).length) fail(`${where} : ${controls} singles de contrôle`);
        cal.forEach((c) => {
          const x = r.plan[c.w];
          const okBusy = x && (x.block === 'DELOAD' || x.busy || x.peak || !P.isLoadingWeek(x));
          const okOff = x && (x.off || x.peak);
          if (c.kind === 'busy' ? !okBusy : !okOff) fail(`${where} : semaine ${c.w + 1} ni allégée ni déplacée`);
        });
      });
    });
    check('CALENDRIER', 'Calendrier : deload déplacé ou semaine allégée, semaine sans salle insérée ou perdue ; plans valides, compétition et pic inchangés', n, f, ex);
  }

  // ---------- 14. v0.6 · Déficit agressif mesuré (§8.2) : il peut s'activer à n'importe quelle semaine, il n'est levé qu'au
  // début d'un bloc ; le RPE d'un créneau ne monte jamais de plus de 0,5 d'une semaine à l'autre (INV-09)
  {
    let n = 0, f = 0, ex = null;
    const plans = LEVELS.map((level) => P.buildPlan({ goal: 'offseason', phase: 'deficit', level }))
      .concat([8, 12, 16].map((W) => P.buildPlan({ goal: 'comp', weeks: W, phase: 'deficit', level: 'intermediate' })));
    plans.forEach((plan, pi) => TPLS.forEach((tpl) => {
      for (let a = 0; a < plan.length; a++) {
        // Activé à la semaine a, levé au premier début de bloc qui suit (simulation de nutritionStatus)
        const aggr = plan.map((wk, w) => w >= a && !(w > a && plan.slice(a + 1, w + 1).some((x) => P.isLoadingWeek(x) && x.k === 1)));
        const weeks = plan.map((wk, w) => P.weekSessions({ plan, w, tpl, phase: 'deficit', E: PROFILES[1].E, mods: { aggressive: aggr[w] } }));
        for (let w = 1; w < plan.length; w++) {
          const A = plan[w - 1], B = plan[w];
          if (!P.isLoadingWeek(A) || !P.isLoadingWeek(B) || A.block !== B.block || B.k === 1) continue;
          weeks[w].forEach((s, si) => s.items.forEach((it, ii) => {
            n++;
            const p = weeks[w - 1][si].items[ii].lines[0], c = it.lines[0];
            if (c.rpe - p.rpe > 0.5 + 1e-9) { f++; if (!ex) ex = `plan ${pi} ${tpl} j, agressif dès S${a + 1} : S${w + 1} ${it.exId} RPE ${p.rpe} → ${c.rpe}`; }
          }));
        }
      }
    }));
    check('SECHE-AGRESSIVE', 'Déficit agressif mesuré : activé à n\'importe quelle semaine, levé au début d\'un bloc, jamais plus de +0,5 RPE d\'une semaine à l\'autre (INV-09)', n, f, ex);
  }

  // ---------- 15. v0.6 · Séance du jour (§10.1 à §10.4, §12.4) : notes × séries témoins × douleurs, à chaque séance de
  // chaque plan. Règles dures (INV-01, 03, 04, 05, 06, 07), zones ordonnées, bonus seulement là où ils sont permis,
  // « plus dur » = Orange, douleur : RPE ≤ 7, jamais plus de séries, substitut disponible avec le matériel déclaré.
  {
    let n = 0, f = 0, ex = null;
    const fail = (msg) => { f++; if (!ex) ex = msg; };
    const E = PROFILES[1].E, opt = { inc: 2.5, buffer: 0.02, delta: 1 };
    const NOTES = [1, 2, null, 5];           // Rouge, Orange, sans check-in (Normal), Vert +
    const FEELS = [null, 'easier', 'harder'];
    const PAINS = [null,
      P.painUpdate({}, { zone: 'shoulder', score: 5, exId: 'bench', day: -1 }).state,
      P.painUpdate({}, { zone: 'low_back', score: 6, exId: 'deadlift', day: -1 }).state,
      P.painUpdate({}, { zone: 'knee', score: 5, exId: 'squat', day: -1 }).state,
      { knee: { active: false, lifts: ['squat'], resolved: 0, low: 0, streak: 0 } }];   // retour par paliers
    const isRpeItem = (it) => it.lines[0] && it.lines[0].rpe != null && ['top', 'single', 'straight'].indexOf(it.lines[0].kind) >= 0;
    const topLoad = (it) => (isRpeItem(it) ? it.lines[0].load : null);
    const total = (it) => it.lines.reduce((a, l) => a + l.n, 0);
    const same = (a, b) => JSON.stringify(a.map((it) => [it.exId, it.lines])) === JSON.stringify(b.map((it) => [it.exId, it.lines]));
    GOALS.forEach((goal) => PHASES.forEach((phase) => LEVELS.forEach((level) => TPLS.forEach((tpl) => (phase === 'deficit' ? [false, true] : [false]).forEach((aggressive) => {
      const plan = P.buildPlan({ goal, phase, level });
      const mods = { aggressive };
      for (let w = 0; w < plan.length; w++) {
        const wk = plan[w], open = P.isLoadingWeek(wk);
        PAINS.forEach((pain, pi) => {
          const base = { plan, w, tpl, phase, E, opt, mods, pain };
          const week = P.weekSessions(base);
          const noPain = pi ? P.weekSessions(Object.assign({}, base, { pain: null })) : week;
          week.forEach((ses, si) => {
            if (ses.special) return;
            const tag = `${goal} ${phase}${aggressive ? ' agressif' : ''} ${level} ${tpl} j S${w + 1} ${ses.day} douleur ${pi}`;
            const res = {};
            NOTES.forEach((note) => FEELS.forEach((feel) => {
              const witness = {}; if (feel) ses.items.forEach((it) => { witness[it.exId] = feel; });
              const s = P.sessionToday(Object.assign({}, base, { day: ses.day, checkin: note == null ? null : { note }, witness }));
              res[note + '|' + feel] = s;
              n++;
              const heavy = {};
              s.items.forEach((it, ii) => {
                const t = `${tag} note ${note} témoin ${feel} ${it.exId}`;
                if (isRpeItem(it)) {
                  if (total(it) < 2 || total(it) > 4) fail(`${t} : ${total(it)} séries (INV-01)`);
                  if (it.lines[1] && it.lines[1].load >= it.lines[0].load) fail(`${t} : back-off ≥ top set (INV-05)`);
                  if (it.lines[0].kind !== 'straight' && P.witnessSet(it.lines[0], opt).load >= it.lines[0].load) fail(`${t} : série témoin ≥ top set (INV-03)`);
                }
                it.lines.forEach((l) => {
                  if (l.rpe != null && (l.rpe > 9 || l.rpe < 6)) fail(`${t} : RPE ${l.rpe} (INV-04)`);
                  if (Math.abs(l.load / 2.5 - Math.round(l.load / 2.5)) > 1e-6) fail(`${t} : charge ${l.load} (INV-06)`);
                });
                if (it.role === 'heavy') heavy[it.lift] = (heavy[it.lift] || 0) + 1;
                const nb = noPain[si].items[ii];
                if (it.lift !== nb.lift || it.role !== nb.role) fail(`${t} : lift ou rôle changé`);
                if (pi && pi < 4 && pain[Object.keys(pain)[0]].lifts.indexOf(it.lift) >= 0 && isRpeItem(it)) {
                  if (it.lines.some((l) => l.rpe > 7)) fail(`${t} : RPE > 7 avec une douleur active`);
                  if (total(it) > total(nb)) fail(`${t} : plus de séries avec une douleur`);
                }
                if (it.exId !== nb.exId && ((P.EXERCISES[it.exId].needs || []).length || ['mock', 'opener', 'pct'].indexOf(it.lines[0].kind) >= 0)) fail(`${t} : substitut indisponible ou sur une ouverture`);
              });
              if (!wk.peak && (heavy.squat > 1 || heavy.bench > 1 || heavy.deadlift > 1 || (heavy.squat && heavy.deadlift))) fail(`${tag} : INV-07`);
              s.acc.forEach((a) => { if (a.sets < 1 || a.sets > 3) fail(`${tag} : renforcement à ${a.sets} séries (INV-02)`); });
              if (s.swap) {
                const j = week.findIndex((x) => x.day === s.swap.day);
                if (note !== 1 || j <= si || P.heaviness(week[j]) >= P.heaviness(ses)) fail(`${tag} : échange vers ${s.swap.day}`);
              }
            }));
            // Sans check-in ni série témoin : la séance de la semaine, à l'identique
            if (!same(res['null|null'].items, ses.items)) fail(`${tag} : séance du jour ≠ séance de la semaine`);
            ses.items.forEach((it, ii) => {
              if (!isRpeItem(it)) return;
              const top = (k) => topLoad(res[k].items[ii]);
              // Zones ordonnées : Rouge ≤ Orange ≤ Normal ≤ Vert +
              if (!(top('1|null') <= top('2|null') && top('2|null') <= top('null|null') && top('null|null') <= top('5|null'))) fail(`${tag} ${it.exId} : zones non ordonnées`);
              // « Plus dur » : effets Orange (Rouge si la note donne Rouge) ; « plus facile » : au moins Normal, bonus ≤ 2,5 %
              if (!same([res['5|harder'].items[ii]], [res['2|null'].items[ii]]) || !same([res['1|harder'].items[ii]], [res['1|null'].items[ii]])) fail(`${tag} ${it.exId} : « plus dur » ≠ Orange`);
              const e0 = top('null|null'), e1 = top('2|easier');
              if (!(e1 >= e0 && e1 <= P.roundLoad(e0 * 1.025, 2.5) + 1e-9) || !same([res['2|easier'].items[ii]], [res['null|easier'].items[ii]])) fail(`${tag} ${it.exId} : « plus facile » hors de +0 à +2,5 %`);
              // Pas de bonus hors ACC, TRANS, INT, ni en déficit agressif pour Vert +
              if (!open && (top('5|null') !== e0 || e1 !== e0)) fail(`${tag} ${it.exId} : bonus hors d'un bloc de charge`);
              if (aggressive && top('5|null') !== e0) fail(`${tag} ${it.exId} : Vert + en déficit agressif`);
            });
          });
        });
      }
    })))));
    check('SEANCE-DU-JOUR', 'Séance du jour : notes × séries témoins × douleurs sur toutes les séances ; INV-01 à 07, zones ordonnées, bonus seulement en ACC, TRANS et INT, « plus dur » = Orange, douleur : RPE ≤ 7 et jamais plus de séries', n, f, ex);
  }

  // ---------- 16. v0.6 · Retour après une douleur (§12.4) et plafond technique (v0.6) : posés à n'importe quelle semaine,
  // jamais plus de +0,5 RPE d'une semaine à l'autre sur un même créneau (INV-09), hors changement de bloc
  {
    let n = 0, f = 0, ex = null;
    const E = PROFILES[1].E;
    const rise = (weeks, plan, tag) => {
      for (let w = 1; w < plan.length; w++) {
        const A = plan[w - 1], B = plan[w];
        if (!P.isLoadingWeek(A) || !P.isLoadingWeek(B) || A.block !== B.block || B.k === 1) continue;
        weeks[w].forEach((s, si) => s.items.forEach((it, ii) => {
          const prevIt = weeks[w - 1][si].items[ii];
          if (!prevIt || !prevIt.lines[0] || prevIt.lines[0].rpe == null || it.lines[0].rpe == null) return;
          n++;
          if (it.lines[0].rpe - prevIt.lines[0].rpe > 0.5 + 1e-9) { f++; if (!ex) ex = `${tag} : S${w + 1} ${s.day} ${it.exId} RPE ${prevIt.lines[0].rpe} → ${it.lines[0].rpe}`; }
        }));
      }
    };
    PHASES.forEach((phase) => LEVELS.forEach((level) => TPLS.forEach((tpl) => {
      const plan = P.buildPlan({ goal: 'offseason', phase, level });
      for (let a = 0; a < plan.length; a++) {
        // Douleur active de la semaine a à la semaine b, résolue le jour 7b + d (retour par paliers)
        for (let b = a + 1; b <= Math.min(plan.length, a + 3); b++) [0, 3].forEach((d) => Object.keys(P.PAIN_ZONES).forEach((zone) => {
          const state = { [zone]: { active: false, lifts: P.PAIN_ZONES[zone].lifts.slice(), exId: P.PAIN_ZONES[zone].lifts[0], resolved: 7 * b + d, low: 0, streak: 0 } };
          const weeks = plan.map((wk, w) => {
            const st = w < a ? {} : 7 * w + 6 < 7 * b + d ? { [zone]: Object.assign({}, state[zone], { active: true, resolved: null }) } : state;
            return P.weekSessions({ plan, w, tpl, phase, E, pain: st });
          });
          rise(weeks, plan, `${phase} ${level} ${tpl} j, douleur ${zone} S${a + 1} → jour ${7 * b + d}`);
        }));
        // Plafond technique posé à la semaine a sur un lift, levé au début du bloc suivant
        P.LIFTS.forEach((lift) => {
          const on = plan.map((wk, w) => w >= a && !(w > a && plan.slice(a + 1, w + 1).some((x) => P.isLoadingWeek(x) && x.k === 1)));
          const weeks = plan.map((wk, w) => P.weekSessions({ plan, w, tpl, phase, E, mods: { techCap: on[w] ? { [lift]: true } : {} } }));
          rise(weeks, plan, `${phase} ${level} ${tpl} j, technique ${lift} dès S${a + 1}`);
        });
      }
    })));
    check('RETOURS', 'Retour après une douleur (paliers de +0,5) et plafond technique (levé au début d\'un bloc) : jamais plus de +0,5 RPE d\'une semaine à l\'autre (INV-09)', n, f, ex);
  }

  // ---------- 17. v0.6 · Décision hebdomadaire (§12.2, §12.6) : chaque motif de fatigue à chaque semaine de chaque plan,
  // puis des suites de semaines tirées au hasard. Plans valides (INV-01 à 12), compétition et pic inchangés, semaines
  // passées inchangées, action conforme au score, baisses seulement (RPE et séries), jamais de proposition de phase.
  {
    let n = 0, f = 0, ex = null, seqN = 0, seqF = 0, seqEx = null;
    const fail = (msg) => { f++; if (!ex) ex = msg; };
    const E = PROFILES[1].E;
    const T = (lift, d) => ({ target: 8, rpe: 8 + d, lift, failed: d >= 2 });
    const PATTERNS = [
      { id: 'F2 global', o: { tops: P.LIFTS.map((l) => T(l, 1)) } },
      { id: 'F1+F2 global', o: { tops: P.LIFTS.map((l) => T(l, 1)), e1rmChange14: { squat: -0.035, bench: -0.035 } } },
      { id: 'F2+F3+F5', o: { tops: P.LIFTS.map((l) => T(l, 2)), readiness7: -1 } },
      { id: 'F4 seul', o: { weightSignal: true } },
    ].concat(P.LIFTS.map((l) => ({ id: `F2 ${l}`, o: { tops: [T(l, 1.5), T(l, 1)] } })),
      P.LIFTS.map((l) => ({ id: `F1+F2+F5 ${l}`, o: { tops: [T(l, 2), T(l, 2)], e1rmChange14: { [l]: -0.05 } } })));
    const plans = [];
    PHASES.forEach((phase) => LEVELS.forEach((level) => [{}, { calib: true }].forEach((cal) => plans.push({ phase, level, plan: P.buildPlan(Object.assign({ goal: 'offseason', phase, level }, cal)), tag: `off-season ${phase} ${level} ${JSON.stringify(cal)}` }))));
    PHASES.forEach((phase) => [6, 8, 10, 12, 14, 16, 20, 24].forEach((W) => plans.push({ phase, level: 'intermediate', plan: P.buildPlan({ goal: 'comp', weeks: W, phase, level: 'intermediate' }), tag: `prépa ${W} sem. ${phase}` })));
    const DELOADS = ['reactive_deload', 'deload_advanced', 'deload_replaces', 'partial_deload'];
    const compOf = (pl) => [pl.length, pl.findIndex((x) => x.block === 'COMP'), pl.filter((x) => x.peak).map((x) => x.peak).join(',')].join('|');
    const tops = (ss) => ss.map((s) => s.items.map((it) => it.lines[0]));
    plans.forEach(({ phase, level, plan, tag }) => {
      const comp = plan.some((x) => !!x.peak);
      const base = plan.map((wk, w) => P.weekSessions({ plan, w, tpl: 5, phase, E }));
      for (let w = 0; w < plan.length; w++) PATTERNS.forEach((pt) => [0, 2].forEach((prevScore) => {
        n++;
        const sig = P.fatigueSignals(pt.o, level);
        const d = P.weeklyDecision({ plan, w, phase, sig, prevScore });
        const where = `${tag}, S${w + 1}, ${pt.id}, score d'avant ${prevScore}`;
        if (Object.keys(d).some((k) => /phase|diet/i.test(k))) fail(`${where} : la décision parle de phase`);
        const v = P.validatePlan({ plan: d.plan, tpl: 5, phase, E });
        if (v.errors.length) fail(`${where} : ${d.action} → ${v.errors[0].id} ${v.errors[0].msg}`);
        if (comp && compOf(d.plan) !== compOf(plan)) fail(`${where} : la compétition ou le pic a bougé`);
        if (!comp && (d.plan.length < plan.length || d.plan.length > plan.length + 1)) fail(`${where} : ${d.plan.length} semaines`);
        for (let i = 0; i <= w; i++) if (d.plan[i].block !== plan[i].block || !!d.plan[i].off !== !!plan[i].off) fail(`${where} : semaine passée S${i + 1} modifiée`);
        const nx = plan[w + 1], streak = P.loadingStreakAt(plan, w);
        const want = d.score >= P.FATIGUE.deload || (d.score >= P.FATIGUE.repeat && prevScore >= P.FATIGUE.repeat);
        const loadable = nx && !nx.peak && nx.block !== 'DELOAD' && !nx.off;
        if (d.score === 0 && d.action !== 'none') fail(`${where} : action sans signal`);
        if (loadable && want && streak >= P.FATIGUE.minStreak && DELOADS.indexOf(d.action) < 0 && d.blocked !== 'deload_impossible') fail(`${where} : pas de deload (${d.action})`);
        if (DELOADS.indexOf(d.action) >= 0 && (!want || streak < P.FATIGUE.minStreak)) fail(`${where} : deload sans raison`);
        if ((d.action === 'partial_deload') !== (DELOADS.indexOf(d.action) >= 0 && !!d.lift)) fail(`${where} : deload partiel incohérent`);
        if (d.action === 'partial_deload' && (d.plan[w + 1].deloadLifts || []).indexOf(d.lift) < 0) fail(`${where} : deload partiel absent`);
        if (['reactive_deload', 'deload_advanced', 'deload_replaces'].indexOf(d.action) >= 0 && d.plan[w + 1].block !== 'DELOAD') fail(`${where} : pas de deload la semaine suivante`);
        if (d.action === 'rpe' || d.action === 'rpe_sets') {
          // Structure inchangée : RPE et séries jamais plus hauts ; la semaine suivante, −0,5 exactement sur les lifts visés
          const lifts = d.lift ? [d.lift] : P.LIFTS;
          for (let i = w + 1; i < plan.length; i++) {
            const ss = P.weekSessions({ plan: d.plan, w: i, tpl: 5, phase, E });
            ss.forEach((s, si) => s.items.forEach((it, ii) => {
              // Semaine à single lourd (v0.8) : la vague se lit sur le top set, qui suit le single
              const waveLine = (x) => (x.lines[0].lead ? x.lines[1] : x.lines[0]);
              const a = base[i][si].items[ii], la = waveLine(a), lb = waveLine(it);
              if (lb.rpe != null && la.rpe != null && lb.rpe > la.rpe + 1e-9) fail(`${where} : RPE monté en S${i + 1} ${it.exId}`);
              if (it.lines[0].lead && !a.lines[0].lead) fail(`${where} : single lourd ajouté en S${i + 1} ${it.exId}`);
              if (i === w + 1 && lifts.indexOf(it.lift) >= 0 && it.lines[0].lead) fail(`${where} : single lourd gardé sur un lift fatigué en S${i + 1} ${it.exId}`);
              if (P.volumeOf([{ items: [it] }]) > P.volumeOf([{ items: [a] }]) + 1e-9) fail(`${where} : volume monté en S${i + 1} ${it.exId}`);
              if (i === w + 1 && lifts.indexOf(it.lift) >= 0 && it.role !== 'technique' && la.rpe != null && Math.abs(lb.rpe - Math.max(6, la.rpe - 0.5)) > 1e-9) fail(`${where} : ${it.exId} RPE ${la.rpe} → ${lb.rpe}`);
              if (i === w + 1 && lifts.indexOf(it.lift) < 0 && JSON.stringify(it.lines) !== JSON.stringify(a.lines)) fail(`${where} : ${it.exId} modifié alors que le lift n'est pas visé`);
            }));
          }
        }
      }));
      // Suites de semaines tirées au hasard (graines fixes)
      for (let seed = 1; seed <= 6; seed++) TPLS.forEach((tpl) => {
        seqN++;
        let s = seed * 7919 + tpl, pl = plan, prev = 0;
        const rnd = () => { s = (s * 16807) % 2147483647; return s / 2147483647; };
        for (let w = 0; w < pl.length - 1; w++) {
          const x = rnd();
          const pt = x < 0.55 ? null : PATTERNS[Math.floor(rnd() * PATTERNS.length)];
          const sig = P.fatigueSignals(pt ? pt.o : {}, level);
          const d = P.weeklyDecision({ plan: pl, w, phase, sig, prevScore: prev });
          pl = d.plan; prev = d.score;
        }
        const v = P.validatePlan({ plan: pl, tpl, phase, E });
        const bad = v.errors.length ? `${v.errors[0].id} ${v.errors[0].msg}` : comp && compOf(pl) !== compOf(plan) ? 'compétition déplacée' : null;
        if (bad) { seqF++; if (!seqEx) seqEx = `${tag}, ${tpl} j, graine ${seed} : ${bad}`; }
      });
    });
    check('DECISION-HEBDO', 'Décision hebdomadaire, chaque motif de fatigue à chaque semaine : plan valide, compétition fixe, passé intact, action conforme au score, baisses seulement, lift visé seul touché', n, f, ex);
    check('SUITES-FATIGUE', 'Suites de semaines de fatigue tirées au hasard (6 graines × 3 templates par plan) : plans valides, compétition fixe', seqN, seqF, seqEx);
  }

  // ---------- 18. v0.6 · Séance manquée et manque de temps (§14), à chaque séance de chaque semaine
  {
    let n = 0, f = 0, ex = null, tn = 0, tf = 0, tex = null;
    const fail = (msg) => { f++; if (!ex) ex = msg; };
    const tfail = (msg) => { tf++; if (!tex) tex = msg; };
    const E = PROFILES[1].E;
    const ORDER = ['optional_accessory', 'accessory', 'technique_sets', 'single', 'backoffs', 'heavy_backoffs', 'technique_slot', 'slot'];
    GOALS.forEach((goal) => PHASES.forEach((phase) => TPLS.forEach((tpl) => {
      const plan = P.buildPlan({ goal, phase, level: 'intermediate' });
      for (let w = 0; w < plan.length; w++) {
        const ss = P.weekSessions({ plan, w, tpl, phase, E, mods: { priorityLift: 'deadlift' } });
        ss.forEach((s) => {
          if (s.special) return;
          n++;
          const where = `${goal} ${phase} ${tpl} j, S${w + 1} ${s.day}`;
          const r = P.missedSession(ss, s.day);
          const heavies = s.items.filter((it) => it.role === 'heavy' && ['top', 'single'].indexOf(it.lines[0].kind) >= 0);
          if (r.moved.length + r.lost.length !== heavies.length) fail(`${where} : ${heavies.length} Lourds, ${r.moved.length} déplacés, ${r.lost.length} perdus`);
          r.moved.forEach((m) => { if (P.DAY_INDEX[m.to] <= P.DAY_INDEX[s.day]) fail(`${where} : ${m.exId} déplacé avant la séance manquée`); });
          r.sessions.forEach((x) => {
            if (x.special) return;
            const h = x.items.filter((it) => it.role === 'heavy').map((it) => it.lift);
            if (new Set(h).size !== h.length) fail(`${where} : deux Lourds du même lift le ${x.day}`);
            if (h.indexOf('squat') >= 0 && h.indexOf('deadlift') >= 0 && !x.items.some((it) => it.role === 'mock')) fail(`${where} : squat et deadlift Lourds le ${x.day}`);
          });
          const mp = plan.map((x, i) => (i === w ? Object.assign({}, x, { missed: [s.day] }) : x));
          const v = P.validatePlan({ plan: mp, tpl, phase, E, mods: { priorityLift: 'deadlift' } });
          // Une ouverture manquée ne se rattrape pas (plus tard, elle tomberait après J-7, J-10 au deadlift) : INV-10 le signale
          const openers = s.items.filter((it) => it.role === 'opener').map((it) => it.lift);
          // De même, une séance manquée en semaine de compétition peut avancer la dernière séance (INV-10 : J-2 ou J-3)
          const errs = v.errors.filter((e) => !(e.id === 'INV-10' && (openers.some((l) => e.msg === l + ' : pas de séance d\'ouverture')
            || (plan[w].block === 'COMP' && /^dernière séance/.test(e.msg)))));
          if (errs.length) fail(`${where} : ${errs[0].id} ${errs[0].msg}`);
          // Manque de temps : de 15 à 90 min
          let prevKept = -1;
          for (let m = 15; m <= 90; m += 5) {
            tn++;
            const t = P.trimSession(s, m), tw = `${where}, ${m} min`;
            const steps = t.cuts.map((c) => ORDER.indexOf(c.step));
            if (steps.some((x, i) => x < 0 || (i > 0 && x < steps[i - 1]))) tfail(`${tw} : ordre des coupes ${t.cuts.map((c) => c.step).join(' ')}`);
            s.items.forEach((it) => {
              if (['heavy', 'mock', 'opener'].indexOf(it.role) < 0) return;
              const k = t.session.items.find((x) => x.exId === it.exId && x.role === it.role);
              // Semaine à single lourd (v0.8) : le single peut sauter, jamais le top set qui le suit
              const topOf = (x) => (x.lines[0].lead ? x.lines[1] : x.lines[0]);
              if (!k || JSON.stringify(topOf(k)) !== JSON.stringify(topOf(it))) tfail(`${tw} : top set de ${it.exId} touché`);
              if (k && k.lines[0].lead && t.cuts.some((c) => ORDER.indexOf(c.step) > ORDER.indexOf('single'))) tfail(`${tw} : back-offs coupées avant le single de ${it.exId}`);
            });
            if (Math.abs(t.minutes - P.sessionMinutes(t.session)) > 1e-9) tfail(`${tw} : durée incohérente`);
            const onlyProtected = !t.session.acc.length && t.session.items.every((it) => ['heavy', 'mock', 'opener'].indexOf(it.role) >= 0 && it.lines.length === 1);
            if (!t.fits && !onlyProtected) tfail(`${tw} : ne tient pas alors qu'il reste de quoi couper`);
            if (t.fits && t.minutes > m + 1e-9) tfail(`${tw} : ${t.minutes} min`);
            const kept = P.volumeOf([t.session]) + t.session.acc.reduce((a, x) => a + x.sets, 0);
            if (kept < prevKept) tfail(`${tw} : plus de temps, moins de travail`);
            prevKept = kept;
          }
        });
      }
    })));
    check('SEANCE-MANQUEE', 'Séance manquée : chaque Lourd déplacé plus tard dans la semaine ou perdu, jamais deux Lourds du même lift ni squat et deadlift Lourds le même jour ; plans valides (48 h compris)', n, f, ex);
    check('MANQUE-TEMPS', 'Manque de temps (15 à 90 min) : coupes dans l\'ordre du §14 (le single lourd saute avant les back-offs), top sets des Lourds jamais touchés, plus de temps → jamais moins de travail', tn, tf, tex);
  }

  // ---------- 19. v0.6 · Semaine perdue, absence, compétition annoncée ou déplacée (§14), à chaque semaine de chaque plan
  {
    let n = 0, f = 0, ex = null;
    const fail = (msg) => { f++; if (!ex) ex = msg; more('ABSENCES', msg); };
    const E = PROFILES[1].E;
    const plans = [];
    PHASES.forEach((phase) => LEVELS.forEach((level) => plans.push({ phase, level, plan: P.buildPlan({ goal: 'offseason', phase, level }), tag: `off-season ${phase} ${level}` })));
    PHASES.forEach((phase) => [6, 10, 16, 24].forEach((W) => plans.push({ phase, level: 'intermediate', plan: P.buildPlan({ goal: 'comp', weeks: W, phase, level: 'intermediate' }), tag: `prépa ${W} sem. ${phase}` })));
    plans.forEach(({ phase, level, plan, tag }) => {
      const ci = plan.findIndex((x) => x.block === 'COMP');
      const valid = (pl, where, skipPeak) => {
        const v = P.validatePlan({ plan: pl, tpl: 5, phase, E });
        const errs = v.errors.filter((e) => !(skipPeak && e.id === 'INV-10'));
        if (errs.length) fail(`${where} : ${errs[0].id} ${errs[0].msg}`);
      };
      for (let b = 0; b < plan.length; b++) {
        n++;
        const lw = P.lostWeek(plan, b, phase), where = `${tag}, semaine perdue S${b + 1} (${lw.action})`;
        valid(lw.plan, where, !!plan[b].peak);
        if (ci >= 0 && lw.plan.findIndex((x) => x.block === 'COMP') !== ci) fail(`${where} : la compétition a bougé`);
        if (lw.plan.filter((x) => x.control).length !== plan.filter((x) => x.control).length) fail(`${where} : single de contrôle perdu`);
        [2, 3, 4].forEach((weeks) => {
          n++;
          const a = P.absence({ plan, at: b, weeks, phase, level }), aw = `${tag}, absence de ${weeks} sem. dès S${b + 1} (${a.action})`;
          if (a.action === 'comp_missed') { if (b + weeks <= ci) fail(`${aw} : compétition déclarée manquée`); return; }
          const W = ci >= 0 ? ci - (b + weeks) + 1 : null;
          valid(a.plan, aw, W === 1);
          if (ci >= 0 && (a.plan.length !== plan.length || a.plan.findIndex((x) => x.block === 'COMP') !== ci)) fail(`${aw} : la compétition a bougé`);
          if (a.factor !== P.REPRISE.absence || !a.firstReview) fail(`${aw} : reprise incomplète`);
          if (a.plan.slice(b, b + weeks).some((x) => !x.off)) fail(`${aw} : semaines d'absence non marquées`);
          const back = a.plan[b + weeks];
          if (ci < 0 && back && P.isLoadingWeek(back) && (back.k !== 1 || !back.reprise)) fail(`${aw} : bloc non relancé à sa semaine 1`);
        });
      }
      // Compétition annoncée ou déplacée à chaque semaine, de 2 à 24 semaines
      for (let at = 0; at < plan.length; at++) for (let W = 2; W <= 24; W += 1) {
        n++;
        const r = P.replanComp({ plan, at, weeks: W, phase, level }), where = `${tag}, compétition à ${W} sem. annoncée en S${at + 1}`;
        valid(r.plan, where, false);
        if (r.plan.length !== at + W || r.plan[r.plan.length - 1].block !== 'COMP') fail(`${where} : ${r.plan.length} semaines`);
        if (r.peakExpress !== (W <= P.PEAK_EXPRESS)) fail(`${where} : peak express`);
      }
    });
    check('ABSENCES', 'Semaine perdue, absence de 2 à 4 semaines, compétition annoncée (2 à 24 semaines) à chaque semaine : plans valides, compétition fixe, bloc relancé, singles de contrôle gardés', n, f, ex);
  }

  // ---------- 20. v0.6 · Charges (§9.3, §9.5, §9.6, §9.7, §11.5) : échauffements, incrément par lift, buffer, courbe reps-%,
  // double progression du renforcement
  {
    // a. Échauffements de toutes les séances de tous les plans (profils, incréments, dont un incrément par lift)
    let n = 0, f = 0, ex = null;
    const fail = (msg) => { f++; if (!ex) ex = msg; more('ECHAUFFEMENTS', msg); };
    const INC_LIFT = [{ squat: 2.5, bench: 1, deadlift: 2.5 }, { squat: 2, bench: 1.25, deadlift: 5 }];
    GOALS.forEach((goal) => PHASES.forEach((phase) => LEVELS.forEach((level) => TPLS.forEach((tpl) => {
      const plan = P.buildPlan({ goal, phase, level });
      PROFILES.forEach((pr) => INCS.concat(INC_LIFT).forEach((inc) => {
        const opt = { inc, buffer: 0.02, delta: 1 };
        plan.forEach((wk, w) => P.weekSessions({ plan, w, tpl, phase, E: pr.E, opt }).forEach((s) => {
          if (s.special) return;
          P.sessionWarmups(s, { E: pr.E, opt }).items.forEach((it, i) => {
            n++;
            const tag = `${goal} ${phase} ${level} ${tpl} j ${pr.label} inc ${JSON.stringify(inc)} S${w + 1} ${s.day} ${it.exId}`;
            const W = it.lines[0].load, li = P.incOf(it.lift, opt), wu = it.warmup;
            const warm = s.items.slice(0, i).some((x) => x.lift === it.lift);
            wu.forEach((x, k) => {
              if (!(x.load < W)) fail(`${tag} : ${x.load} ≥ ${W}`);
              if (Math.abs(x.load / li - Math.round(x.load / li)) > 1e-6) fail(`${tag} : ${x.load} hors incrément ${li}`);
              if (k > 0 && x.load - wu[k - 1].load < P.WARMUP.merge - 1e-9) fail(`${tag} : paliers ${wu[k - 1].load} et ${x.load} à moins de 5 kg`);
            });
            if (W > 60 + P.WARMUP.merge && !wu.length) fail(`${tag} : pas d'échauffement pour ${W} kg`);
            if (wu.length && !warm) {
              const f0 = wu[0];
              if (it.lift === 'deadlift' ? f0.load < P.WARMUP.dlMin - 1e-9 : !f0.bar) fail(`${tag} : 1er palier ${f0.load}`);
            }
            if (warm && wu.some((x) => x.bar || x.load < 0.55 * W - li)) fail(`${tag} : lift déjà échauffé, palier sous 55 %`);
            const k0 = it.lines[0].kind;
            if (['top', 'single', 'mock', 'opener'].indexOf(k0) >= 0) {
              const ws = wu.filter((x) => x.witness), wl = P.witnessSet(it.lines[0], P.optFor(it.exId, opt)).load;
              if (ws.length > 1 || (ws.length === 1 && ws[0].load !== wl)) fail(`${tag} : série témoin ${JSON.stringify(ws)} au lieu de ${wl}`);
              // La série témoin ne disparaît que si elle tombe à moins de 5 kg du 1er palier (barre, ou 60 kg au deadlift)
              if (!ws.length && wu.length && !(Math.abs(wl - wu[0].load) < P.WARMUP.merge)) fail(`${tag} : série témoin absente (${wl}) : ${wu.map((x) => x.load).join(' ')}`);
            } else {
              if (wu.some((x) => x.witness)) fail(`${tag} : série témoin sur une ligne ${k0}`);
              // Rampe courte (v0.7) : 3 paliers après la barre, à 80 % au plus ; un palier à 90 % si la charge atteint 85 % de l'e1RM
              const e = P.e1rmOf(it.exId, pr.E), lim = W >= P.WARMUP.lightHeavyAt * e - 1e-9 ? 0.9 : 0.8;
              const top = Math.max(P.roundLoad(lim * W, li), it.lift === 'deadlift' ? P.WARMUP.dlMin : 0);
              if (wu.length > (lim === 0.9 ? 5 : 4)) fail(`${tag} : rampe courte de ${wu.length} paliers`);
              if (wu.some((x) => x.load > top + 1e-9)) fail(`${tag} : rampe courte au-dessus de ${lim * 100} % (${wu.map((x) => x.load).join(' ')} pour ${W})`);
            }
          });
        }));
      }));
    }))));
    check('ECHAUFFEMENTS', 'Échauffements de toutes les séances (profils, incréments, incrément par lift) : sous la 1re charge (INV-03), croissants d\'au moins 5 kg, à l\'incrément du lift, 1er palier à la barre (deadlift : 60 kg au moins), dès 55 % pour un lift déjà échauffé, série témoin = 90 % du top set ; rampe courte (80 % au plus, 90 % si la charge atteint 85 % de l\'e1RM) pour les séries droites, le deload et les % de l\'ouverture', n, f, ex);
  }
  {
    // b. Incrément par lift : plans valides, et l'incrément du bench (1 kg) sert vraiment
    let n = 0, f = 0, ex = null, used = 0;
    const fail = (msg) => { f++; if (!ex) ex = msg; more('INCREMENT-LIFT', msg); };
    const INC_LIFT = [{ squat: 2.5, bench: 1, deadlift: 2.5 }, { squat: 2, bench: 1.25, deadlift: 5 }];
    GOALS.forEach((goal) => PHASES.forEach((phase) => LEVELS.forEach((level) => TPLS.forEach((tpl) => PROFILES.forEach((pr) => INC_LIFT.forEach((inc) => {
      n++;
      const plan = P.buildPlan({ goal, phase, level });
      const opt = { inc, buffer: 0.02, delta: 1 };
      const r = P.validatePlan({ plan, tpl, phase, E: pr.E, opt });
      if (r.errors.length) fail(`${goal} ${phase} ${level} ${tpl} j ${pr.label} ${JSON.stringify(inc)} : ${r.errors[0].id} ${r.errors[0].msg}`);
      plan.forEach((wk, w) => P.weekSessions({ plan, w, tpl, phase, E: pr.E, opt }).forEach((s) => s.items.forEach((it) => it.lines.forEach((l) => {
        if (it.lift === 'bench' && l.load != null && Math.abs(l.load / 2.5 - Math.round(l.load / 2.5)) > 1e-6) used++;
      }))));
    }))))));
    if (!used) fail('incrément du bench jamais utilisé');
    check('INCREMENT-LIFT', `Incrément par lift (bench 1 kg ou 1,25 kg, deadlift 5 kg…) : plans valides dans toutes les combinaisons ; ${String(used).replace(/\B(?=(\d{3})+(?!\d))/g, ' ')} charges de bench hors des multiples de 2,5 kg`, n, f, ex);
  }
  {
    // c. Buffer de 0 à 6 % et d. pente s de 0,7 à 1,3 sur tous les créneaux de charge
    let nb = 0, fb = 0, exb = null, nc = 0, fc = 0, exc = null;
    const failB = (msg) => { fb++; if (!exb) exb = msg; more('BUFFER', msg); };
    const failC = (msg) => { fc++; if (!exc) exc = msg; more('COURBE', msg); };
    const E = PROFILES[1].E;
    const exIds = Object.keys(P.EXERCISES);
    PHASES.forEach((phase) => ['ACC', 'TRANS', 'INT'].forEach((block) => [3, 4].forEach((L) => { for (let k = 1; k <= L; k++) ROLES_TOP.forEach((role) => exIds.forEach((exId) => {
      const wk = { block, k, L, control: block === 'INT' && k === L && role === 'heavy' && exId === P.EXERCISES[exId].lift };
      let prev = null;
      for (let b = 0; b <= 0.06 + 1e-9; b += 0.005) {
        nb++;
        const opt = { inc: 2.5, buffer: 0.02, delta: 1, buffers: { [exId]: +b.toFixed(3) } };
        const ls = P.loadingSlot(exId, role, wk, phase, E, opt);
        const t = ls[0], bo = ls[1];
        const tag = `${phase} ${block} ${k}/${L} ${role} ${exId} b ${b.toFixed(3)}`;
        if (bo && !(bo.load < t.load)) failB(`${tag} : back-off ${bo.load} ≥ ${t.load}`);
        if (bo && prev != null && bo.load > prev + 1e-9) failB(`${tag} : back-off ${bo.load} plus lourde qu'avec un buffer plus petit (${prev})`);
        if (bo) {
          prev = bo.load;
          const oEx = P.optFor(exId, opt);
          ['as_planned', 'easier', 'harder', 'failed'].forEach((st) => { const x = P.backoffAfter(t, bo, P.observeTopSet(t, st), oEx); if (!(x.load < t.load)) failB(`${tag} ${st} : back-off recalculée ${x.load} ≥ ${t.load}`); });
        }
      }
      for (let sv = 0.7; sv <= 1.3 + 1e-9; sv += 0.05) {
        nc++;
        const s2 = +sv.toFixed(2);
        const opt = { inc: 2.5, buffer: 0.02, delta: 1, curves: { [P.EXERCISES[exId].lift]: s2 } };
        const ls = P.loadingSlot(exId, role, wk, phase, E, opt);
        const t = ls[0], bo = ls[1], e = E[P.EXERCISES[exId].lift] * P.EXERCISES[exId].ratio;
        const tag = `${phase} ${block} ${k}/${L} ${role} ${exId} s ${s2}`;
        if (bo && !(bo.load < t.load)) failC(`${tag} : back-off ${bo.load} ≥ ${t.load}`);
        if (Math.abs(t.load / 2.5 - Math.round(t.load / 2.5)) > 1e-6) failC(`${tag} : ${t.load} hors incrément`);
        const up = P.updateE1rm(e, P.observeTopSet(t, 'easier', null, null, s2).e1rm, 'easier', 'standard').value;
        const down = P.updateE1rm(e, P.observeTopSet(t, 'harder', null, null, s2).e1rm, 'harder', 'standard').value;
        if (!(up > e) && t.load / P.pct(t.reps, t.rpe - 1, s2) > e) failC(`${tag} : « plus facile » ne fait pas monter l'e1RM`);
        if (!(down < e) && t.load / P.pct(t.reps, t.rpe + 1, s2) < e) failC(`${tag} : « plus dur » ne fait pas baisser l'e1RM`);
      }
    }));
    })));
    // La courbe reste monotone : plus de reps ou un RPE plus bas → un pourcentage plus bas ; un single à RPE 10 = 100 %
    for (let sv = 0.7; sv <= 1.3 + 1e-9; sv += 0.01) {
      nc++;
      for (let reps = 1; reps <= 10; reps++) for (let rpe = 6; rpe <= 10; rpe += 0.5) {
        const p = P.pct(reps, rpe, sv);
        if (reps < 10 && !(P.pct(reps + 1, rpe, sv) < p)) failC(`s ${sv.toFixed(2)} : %(${reps + 1} ; ${rpe}) ≥ %(${reps} ; ${rpe})`);
        if (rpe < 10 && !(P.pct(reps, rpe + 0.5, sv) > p)) failC(`s ${sv.toFixed(2)} : %(${reps} ; ${rpe + 0.5}) ≤ %(${reps} ; ${rpe})`);
      }
      if (Math.abs(P.pct(1, 10, sv) - 1) > 1e-12) failC(`s ${sv.toFixed(2)} : %(1 ; 10) ≠ 100 %`);
    }
    check('BUFFER', 'Buffer de fatigue de 0 à 6 % sur tous les créneaux de charge : back-offs sous le top set (INV-05), plus légères quand le buffer monte, et après les 4 validations', nb, fb, exb);
    check('COURBE', 'Courbe reps-% (s de 0,7 à 1,3) : charges à l\'incrément, back-offs sous le top set, « plus facile » et « plus dur » dans le bon sens, pourcentages monotones, single à RPE 10 = 100 %', nc, fc, exc);
  }
  {
    // e. Double progression : 300 séances au hasard par exercice, option de tractions et bloc
    let n = 0, f = 0, ex = null;
    const fail = (msg) => { f++; if (!ex) ex = msg; more('RENFORCEMENT', msg); };
    let seed = 99;
    const rnd = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
    const weeks = [{ block: 'ACC', k: 1, L: 3 }, { block: 'TRANS', k: 1, L: 3 }, { block: 'INT', k: 1, L: 3 }, { block: 'REAL', k: 1, L: 3 }, { block: 'DELOAD', k: 1, L: 1 }, { block: 'TAPER', k: 1, L: 1 }];
    Object.keys(P.ACCESSORIES).forEach((accId) => [{}, { pullups: { weighted: false } }].forEach((extra) => PHASES.forEach((phase) => {
      const opt = Object.assign({ inc: 2.5, buffer: 0.02, delta: 1 }, extra);
      const a = P.ACCESSORIES[accId], pu = P.isUnweightedPullup(accId, opt);
      const step = a.equip === 'barbell' ? 2.5 : P.ACC_STEP[a.equip];
      let st = { load: a.equip === 'bodyweight' ? 0 : a.equip === 'machine' || a.equip === 'cable' ? 6 : 20, target: null };
      for (let i = 0; i < 300; i++) {
        n++;
        const wk = weeks[Math.floor(rnd() * weeks.length)];
        const pr = P.accessoryFor(accId, wk, phase, 99, {}, opt, st);
        if (!pr) continue;
        const tag = `${accId} ${JSON.stringify(extra)} ${phase} séance ${i} ${wk.block}`;
        if (pr.sets > 3 || pr.sets < 1) fail(`${tag} : ${pr.sets} séries`);
        const lo = pr.reps[0], hi = pr.reps[1];
        const x = rnd();
        const res = x < 0.5 ? { done: true } : x < 0.9 ? { reps: Array.from({ length: pr.sets }, () => Math.max(1, Math.round(lo - 2 + rnd() * (hi - lo + 3)))) } : { skipped: true };
        const r = P.accessoryNext(accId, st, pr, res, opt);
        const ns = r.state;
        if (pr.frozen && JSON.stringify(ns) !== JSON.stringify(Object.assign({ load: a.equip === 'bodyweight' ? 0 : null, target: null, level: 0, top: null }, st))) fail(`${tag} : progression en deload ou en affûtage`);
        if (ns.load != null && (ns.load < 0 || Math.abs(ns.load / step - Math.round(ns.load / step)) > 1e-6)) fail(`${tag} : charge ${ns.load} (pas ${step})`);
        if (pu && (ns.level < 0 || ns.level >= P.PULLUP.levels.length || (ns.top != null && (ns.top < 10 || ns.top > P.PULLUP.topMax)) || (ns.load || 0) !== 0)) fail(`${tag} : tractions sans lest ${JSON.stringify(ns)}`);
        if (ns.target != null && (ns.target < 1 || ns.target > (pu ? P.PULLUP.topMax : Math.max(hi, 20)))) fail(`${tag} : reps visées ${ns.target}`);
        if (!pu && !pr.frozen && ns.target != null && ns.target < lo && !res.skipped) fail(`${tag} : reps visées ${ns.target} sous la plage ${lo}–${hi}`);
        st = ns;
      }
    })));
    check('RENFORCEMENT', 'Double progression : 300 séances au hasard par exercice, phase et option de tractions : 1 à 3 séries (INV-02), charges au pas de l\'équipement, rien en deload ni en affûtage, tractions sans lest jamais lestées, niveaux et plage bornés', n, f, ex);
  }

  // ---------- 21. v0.6 · Variantes (§5.3, §5.5, §5.6) et lift prioritaire (§6.4) : rotations sur 4 cycles pour chaque
  // niveau, lift prioritaire, matériel, point faible et profil de progression ; plans validés avec les variantes obtenues
  {
    // a. Rotations : quota, score, durée minimale, pas de retour avant 2 cycles, variantes éligibles, rien en prépa
    let n = 0, f = 0, ex = null, nv = 0, fv = 0, exv = null, rot = 0;
    const fail = (msg) => { f++; if (!ex) ex = msg; more('ROTATION', msg); };
    const failV = (msg) => { fv++; if (!exv) exv = msg; more('VARIANTES-PLANS', msg); };
    const EQUIP = [[], ['ssb'], ['blocks', 'pins'], ['ssb', 'blocks', 'pins']];
    const WEAK = [{}].concat(...P.LIFTS.map((l) => Object.keys(P.WEAK_POINTS[l]).map((pt) => ({ [l]: pt }))), [{ squat: 'hole', bench: 'lockout', deadlift: 'knees' }]);
    const COMP = { squat: 1, bench: 1, deadlift: 1 };
    let seed = 4242;
    const rnd = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
    const states = new Map();
    LEVELS.forEach((level) => PRIORITY.forEach((priorityLift) => EQUIP.forEach((equipment) => WEAK.forEach((weak) => ['conform', 'random', 'stalled'].forEach((gp) => TPLS.forEach((tpl) => {
      let state = null;
      const keys = P.variantSlotsOf(tpl), retiredAt = {};
      for (let cycle = 1; cycle <= 4; cycle++) {
        n++;
        const tag = `${level}, ${tpl} j, prioritaire ${priorityLift || 'aucun'}, matériel [${equipment.join(' ')}], ${JSON.stringify(weak)}, ${gp}, cycle ${cycle}`;
        const gains = {};
        keys.forEach((k) => { gains[k] = gp === 'conform' ? 0.01 : gp === 'stalled' ? 0 : Math.round(rnd() * 30) / 1000 - 0.005; });
        const prep = gp === 'random' && cycle === 3;
        const r = P.rotateVariants({ state, cycle, tpl, level, priorityLift, weak, equipment, gains, expected: 0.01, prep });
        const before = state ? state.variants : null;
        const cur = (k) => (before && before[k] ? before[k].exId : P.VARIANT_SLOTS[k].pool[0]);
        if (prep && r.changes.length) fail(`${tag} : rotation en prépa`);
        if (r.changes.length > P.ROTATION.quota[level]) fail(`${tag} : ${r.changes.length} rotations pour un quota de ${P.ROTATION.quota[level]}`);
        r.changes.forEach((c, i) => {
          rot++;
          const sc = r.scores.find((x) => x.slot === c.slot);
          if (keys.indexOf(c.slot) < 0) fail(`${tag} : créneau ${c.slot} hors du template`);
          if (!P.VARIANT_SLOTS[c.slot] || COMP[c.from] || COMP[c.to]) fail(`${tag} : mouvement de compétition dans une rotation (${c.from} → ${c.to})`);
          if (c.score < P.ROTATION.min || sc.score !== c.score) fail(`${tag} : rotation à ${c.score} points`);
          if (i > 0 && c.score > r.changes[i - 1].score) fail(`${tag} : rotations dans le désordre`);
          if (c.from !== cur(c.slot)) fail(`${tag} : ${c.slot} retire ${c.from} au lieu de ${cur(c.slot)}`);
          if (sc.inPlace < 1) fail(`${tag} : ${c.from} retiré après ${sc.inPlace} cycle`);
          if (P.VARIANT_SLOTS[c.slot].pool.indexOf(c.to) < 0) fail(`${tag} : ${c.to} hors du pool ${c.slot}`);
          if (!P.isAvailable(c.to, equipment)) fail(`${tag} : ${c.to} sans le matériel`);
          if (retiredAt[c.to] != null && cycle - retiredAt[c.to] < P.ROTATION.rest) fail(`${tag} : ${c.to} revient ${cycle - retiredAt[c.to]} cycle après son retrait`);
          if (keys.some((k) => k !== c.slot && r.state.variants[k].exId === c.to)) fail(`${tag} : ${c.to} en place dans deux créneaux`);
          if (r.state.variants[c.slot].exId !== c.to || r.state.variants[c.slot].since !== cycle + 1) fail(`${tag} : état ${JSON.stringify(r.state.variants[c.slot])}`);
          retiredAt[c.from] = cycle;
        });
        // Un créneau à 2 points ou plus qui ne tourne pas : quota atteint, ou aucune variante libre
        r.scores.forEach((x) => {
          if (x.score >= P.ROTATION.min && !r.changes.some((c) => c.slot === x.slot) && !prep && r.changes.length < P.ROTATION.quota[level] && !x.blocked) fail(`${tag} : ${x.slot} à ${x.score} points ne tourne pas`);
        });
        keys.forEach((k) => { if (!r.changes.some((c) => c.slot === k) && before && before[k] && r.state.variants[k].exId !== before[k].exId) fail(`${tag} : ${k} change sans rotation`); });
        state = r.state;
        const key = tpl + '|' + keys.map((k) => state.variants[k].exId).join(',');
        if (!states.has(key)) states.set(key, { tpl, variants: state.variants, news: r.changes.map((c) => c.to) });
      }
    }))))));
    check('ROTATION', 'Rotation des variantes sur 4 cycles (niveaux × lift prioritaire × matériel × point faible × progression × templates) : quota du niveau, 2 points au moins, du score le plus haut au plus bas, 1 cycle en place au moins, pas de retour avant 2 cycles, variante du pool, disponible et unique, jamais un mouvement de compétition, rien en prépa (' + String(rot).replace(/\B(?=(\d{3})+(?!\d))/g, ' ') + ' rotations)', n, f, ex);

    // b. Plans validés avec chaque jeu de variantes obtenu, variantes nouvelles marquées sur le premier bloc
    const opt = { inc: 2.5, buffer: 0.02, delta: 1 };
    states.forEach((s) => GOALS.forEach((goal) => PHASES.forEach((phase) => {
      nv++;
      const plan = P.markNewVariants(P.buildPlan({ goal, phase, level: 'intermediate' }), 0, s.news);
      const v = P.validatePlan({ plan, tpl: s.tpl, phase, E: PROFILES[1].E, opt, variants: s.variants });
      const tag = `${s.tpl} j, ${goal}, ${phase}, ${Object.values(s.variants).map((x) => x.exId).join(' ')}`;
      if (v.errors.length) failV(`${tag} : ${v.errors[0].id} S${v.errors[0].week} ${v.errors[0].msg}`);
      // Chaque créneau de variante affiche la variante en vigueur (sauf en prépa, où le chemin de spécificité retire certains créneaux)
      const ses = P.weekSessions({ plan, w: 0, tpl: s.tpl, phase, E: PROFILES[1].E, opt, variants: s.variants });
      P.TEMPLATES[s.tpl].days.forEach((d, i) => d.slots.forEach((sl, j) => {
        const k = P.slotKey(sl[0], sl[1]), it = ses[i].items[j];
        const want = P.VARIANT_SLOTS[k] ? s.variants[k].exId : sl[0];
        if (it.exId !== want) failV(`${tag} : ${d.day} ${k} affiche ${it.exId} au lieu de ${want}`);
        if ((want !== sl[0]) !== (it.slot === k)) failV(`${tag} : ${d.day} ${k} : marque de créneau ${it.slot}`);
      }));
      // Toutes les semaines, deloads et prépa compris : aucun créneau de variante ne revient à sa variante par défaut
      plan.forEach((wk, w) => P.weekSessions({ plan, w, tpl: s.tpl, phase, E: PROFILES[1].E, opt, variants: s.variants }).forEach((se) => se.items.forEach((it) => {
        const k0 = P.slotKey(it.exId, it.role);
        if (P.VARIANT_SLOTS[k0] && s.variants[k0] && s.variants[k0].exId !== it.exId) failV(`${tag} : S${w + 1} ${se.day} ${k0} reste à la variante par défaut`);
        if (it.slot && s.variants[it.slot].exId !== it.exId) failV(`${tag} : S${w + 1} ${se.day} ${it.slot} affiche ${it.exId}`);
      })));
    })));
    check('VARIANTES-PLANS', 'Plans (2 objectifs × 3 phases) avec chacun des ' + states.size + ' jeux de variantes obtenus par rotation, RPE −0,5 sur le premier bloc des variantes nouvelles : invariants respectés, chaque créneau affiche sa variante à chaque semaine (deloads et prépa compris)', nv, fv, exv);
  }
  {
    // c. Lift prioritaire et percentiles : une grille de profils
    let n = 0, f = 0, ex = null;
    const fail = (msg) => { f++; if (!ex) ex = msg; more('PRIORITAIRE', msg); };
    // La table est croissante par lift, catégorie et sexe ; le percentile est croissant avec la charge
    ['M', 'F'].forEach((sex) => Object.keys(P.PERCENTILES[sex]).forEach((cls) => ['squat', 'bench', 'deadlift', 'total'].forEach((l) => {
      n++;
      const xs = P.PERCENTILES[sex][cls][l];
      if (xs.length !== P.PERCENTILES.p.length || xs.some((x, i) => i > 0 && x < xs[i - 1])) fail(`${sex} ${cls} ${l} : table non croissante ${xs.join(' ')}`);
      let prev = -1;
      for (let kg = 20; kg <= 450; kg += 2.5) {
        const p = P.percentileOf(l, kg, sex, cls);
        if (p == null || p < prev - 1e-9 || p < 5 || p > 99) { fail(`${sex} ${cls} ${l} : percentile ${p} à ${kg} kg`); break; }
        prev = p;
      }
    })));
    // Lift proposé : un lift qui remplit au moins un critère, sinon rien ; le choix de l'athlète l'emporte
    const rv = (low) => ({ lifts: { squat: { dE: low === 'squat' ? 0 : 0.012, expected: 0.01, below: low === 'squat' }, bench: { dE: low === 'bench' ? 0 : 0.012, expected: 0.01, below: low === 'bench' }, deadlift: { dE: low === 'deadlift' ? 0 : 0.012, expected: 0.01, below: low === 'deadlift' } } });
    ['M', 'F'].forEach((sex) => [55, 66, 82.3, 100, 130].forEach((bw) => [100, 140, 180, 220].forEach((S) => [0.5, 0.6, 0.7, 0.8].forEach((bs) => [0.95, 1.05, 1.15, 1.3].forEach((ds) => [null, 'squat', 'bench', 'deadlift'].forEach((low) => {
      n++;
      const E = { squat: S, bench: P.roundLoad(S * bs), deadlift: P.roundLoad(S * ds) };
      const reviews = low ? [rv(low), rv(low)] : [];
      const r = P.detectPriority({ E, sex, bodyweight: bw, reviews });
      const tag = `${sex} ${bw} kg, S ${E.squat} / B ${E.bench} / D ${E.deadlift}, progression faible : ${low || 'aucune'}`;
      const nb = (l) => r.candidates[l].length;
      if (r.lift == null && P.LIFTS.some((l) => nb(l))) fail(`${tag} : aucun lift proposé malgré des critères`);
      if (r.lift != null && (!nb(r.lift) || P.LIFTS.some((l) => nb(l) > nb(r.lift)))) fail(`${tag} : ${r.lift} proposé avec ${nb(r.lift)} critère(s)`);
      if (low && !r.candidates[low].some((c) => c.id === 'progress')) fail(`${tag} : progression faible non détectée`);
      if (r.percentiles && P.LIFTS.some((l) => r.percentiles[l] == null)) fail(`${tag} : percentile manquant`);
      ['squat', 'none'].forEach((ch) => { const c = P.detectPriority({ E, sex, bodyweight: bw, reviews, chosen: ch }); if (c.lift !== (ch === 'none' ? null : ch) || c.source !== 'athlete') fail(`${tag} : choix ${ch} ignoré`); });
    }))))));
    // Point de blocage : au moins 3 réponses dans les 12 semaines, dont 60 % au même endroit ; un point déclaré l'emporte
    let seed = 777;
    const rnd = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
    for (let i = 0; i < 2000; i++) {
      n++;
      const lift = P.LIFTS[i % 3], pts = Object.keys(P.WEAK_POINTS[lift]), day = 200;
      const xs = Array.from({ length: Math.floor(rnd() * 7) }, () => ({ day: Math.floor(rnd() * 150) + 50, lift, point: pts[Math.floor(rnd() * pts.length)] }));
      const w = P.weakPointOf(lift, { sticking: xs, day });
      const inW = xs.filter((x) => x.day <= day && day - x.day < P.STICKING.window);
      const share = w.point ? inW.filter((x) => x.point === w.point).length / inW.length : 0;
      if (w.point && (inW.length < P.STICKING.min || share < P.STICKING.share - 1e-9)) fail(`${lift} : ${w.point} sur ${inW.length} réponses (${share})`);
      if (!w.point && inW.length >= P.STICKING.min && pts.some((pt) => inW.filter((x) => x.point === pt).length / inW.length >= P.STICKING.share - 1e-9)) fail(`${lift} : majorité ignorée`);
      if (P.weakPointOf(lift, { sticking: xs, day, declared: { [lift]: pts[0] } }).point !== pts[0]) fail(`${lift} : point déclaré ignoré`);
    }
    check('PRIORITAIRE', 'Lift prioritaire sur une grille (sexe × poids de corps × squat × ratios B/S et D/S × progression) : le lift proposé remplit le plus de critères, le choix de l\'athlète l\'emporte ; table des percentiles croissante, rang borné de 5 à 99 ; point de blocage : 3 réponses et 60 % au moins', n, f, ex);
  }

  // ---------- 22. v0.6 · Compétition (§13.2 à §13.5) : essais planifiés et en direct, test de max, compétition
  // d'entraînement, réponse à l'affûtage
  {
    // a. Essais : planifiés (attempts) puis en direct (nextAttempt), pour chaque profil, phase, incrément et bonus
    let n = 0, f = 0, ex = null, seq = 0;
    const fail = (msg) => { f++; if (!ex) ex = msg; more('ESSAIS', msg); };
    const INC_OPTS = [2.5, 1, 5, { squat: 2.5, bench: 1, deadlift: 5 }];
    const RPES = [6, 6.5, 7, 7.5, 8, 8.5, 9, 9.5, 10, null];
    const mult = (x, inc) => Math.abs(x / inc - Math.round(x / inc)) < 1e-9;
    PROFILES.forEach((pr) => PHASES.forEach((phase) => INC_OPTS.forEach((inc) => [undefined, 0, 0.02, 0.03].forEach((taper) => {
      const opt = { inc, buffer: 0.02, delta: 1, taper };
      const att = P.attempts(pr.E, phase, opt);
      P.LIFTS.forEach((lift) => {
        n++;
        const a = att[lift], mi = P.meetIncOf(lift, opt), tag = `${pr.label} · ${phase} · incrément ${JSON.stringify(inc)} · bonus ${taper} · ${lift}`;
        const bonus = phase === 'deficit' ? 0 : taper == null ? 0.01 : taper;
        if (Math.abs(a.pm - pr.E[lift] * (1 + bonus)) > 1e-9) fail(`${tag} : PM ${a.pm}`);
        if (!mult(mi, 2.5)) fail(`${tag} : incrément des essais ${mi}`);
        [a.opener, a.second, a.third, a.mock2].forEach((x) => { if (!mult(x, mi)) fail(`${tag} : essai à ${x} kg (incrément ${mi})`); });
        if (!(a.opener < a.second && a.second <= a.third)) fail(`${tag} : essais ${a.opener} / ${a.second} / ${a.third}`);
        const k0 = phase === 'deficit' ? 0.90 : 0.91;
        if (a.opener > k0 * a.pm + 1e-9 || a.opener <= k0 * a.pm - mi - 1e-9) fail(`${tag} : ouverture ${a.opener} pour un PM de ${a.pm}`);
        if (a.mock2 > a.second + 1e-9) fail(`${tag} : 2e du mock ${a.mock2} au-dessus du 2e planifié`);
        // En direct : toutes les suites d'essais (réussi ou raté, RPE de 6 à 10 ou non saisi), 4 modes, prudent ou agressif
        ['meet', 'test', 'mock', 'training'].forEach((mode) => [false, true].forEach((aggressive) => {
          const light = mode === 'mock' || mode === 'training';
          const first = P.nextAttempt({ lift, mode, planned: a, done: [], opt, aggressive });
          if (first.load !== (mode === 'training' ? a.second : a.opener)) fail(`${tag} · ${mode} : ouverture ${first.load}`);
          const outcomes = [];
          RPES.forEach((rpe) => outcomes.push({ made: true, rpe }));
          outcomes.push({ made: false, rpe: null });
          outcomes.forEach((o1) => outcomes.forEach((o2) => {
            seq++;
            const done = [{ load: first.load, made: o1.made, rpe: o1.rpe }];
            const s2 = P.nextAttempt({ lift, mode, planned: a, done, opt, aggressive });
            const chk = (x, last, k) => {
              if (x.pass) {
                if (!light && !last.made) fail(`${tag} · ${mode} : passe après un essai raté`);
                return;
              }
              if (!mult(x.load, mi)) fail(`${tag} · ${mode} · essai ${k} : ${x.load} kg (incrément ${mi})`);
              if (!last.made) { if (light) fail(`${tag} · ${mode} : essai après un raté`); else if (x.load !== last.load) fail(`${tag} · ${mode} : ${x.load} après un raté à ${last.load}`); return; }
              if (x.load < last.load + mi - 1e-9) fail(`${tag} · ${mode} · essai ${k} : ${x.load} kg après ${last.load} (+${mi} au moins)`);
              if (light) {
                if (last.rpe != null && k === 2 && last.rpe >= 9) fail(`${tag} · ${mode} : 2e après une ouverture à RPE ${last.rpe}`);
                if (last.rpe != null && k === 3 && last.rpe > 8) fail(`${tag} · ${mode} : 3e après un 2e à RPE ${last.rpe}`);
                if (mode === 'mock' && k === 2 && x.load > a.mock2 + 1e-9) fail(`${tag} · mock : 2e à ${x.load} au-dessus de ${a.mock2}`);
                if (last.rpe != null && x.load > last.load * P.pct(1, 9) / P.pct(1, last.rpe) + mi / 2 + 1e-9) fail(`${tag} · ${mode} : ${x.load} au-delà de RPE 9`);
              } else if (k === 2 && x.load > Math.max(P.roundDown(a.second + 5, mi), last.load + mi) + 1e-9) fail(`${tag} · ${mode} : 2e à ${x.load} au-dessus du 2e planifié + 5`);
              else if (k === 3 && last.rpe != null) {
                const target = mode === 'test' || aggressive ? 10 : 9.5;
                if (x.load > last.load * P.pct(1, target) / P.pct(1, last.rpe) + mi / 2 + 1e-9) fail(`${tag} · ${mode} : 3e à ${x.load} au-delà de RPE ${target}`);
              }
            };
            chk(s2, done[0], 2);
            if (s2.pass) return;
            done.push({ load: s2.load, made: o2.made, rpe: o2.rpe });
            const s3 = P.nextAttempt({ lift, mode, planned: a, done, opt, aggressive });
            chk(s3, done[1], 3);
            if (!s3.pass) { done.push({ load: s3.load, made: true, rpe: 9 }); if (!P.nextAttempt({ lift, mode, planned: a, done, opt, aggressive }).pass) fail(`${tag} · ${mode} : un 4e essai`); }
          }));
        }));
      });
    }))));
    check('ESSAIS', 'Essais (profils × phases × incréments, dont 1 et 5 kg × bonus d\'affûtage) : PM = e1RM × (1 + bonus), 0 en sèche ; ouverture < 2e ≤ 3e, ouverture = 0,91 × PM (0,90 en sèche) arrondi vers le bas ; tout au multiple de 2,5 kg (règle IPF) ou de l\'incrément s\'il en est un multiple. En direct (' + String(seq).replace(/\B(?=(\d{3})+(?!\d))/g, ' ') + ' suites de 2 essais, 4 modes, prudent et agressif) : +2,5 kg au moins après un essai réussi, la même charge après un raté (compétition, test) ou l\'arrêt (mock, compétition d\'entraînement), 2e au plus le 2e planifié + 5, 3e au plus au RPE visé ; mock et entraînement : RPE 9 au plus, 2e du mock plafonné, pas de 3e après un 2e à RPE 8,5 ; 3 essais au plus', n, f, ex);
  }
  {
    // b. Test de max après chaque INT de chaque plan off-season (1 et 2 cycles), et pendant une prépa : refusé
    let n = 0, f = 0, ex = null;
    const fail = (msg) => { f++; if (!ex) ex = msg; more('TEST-MAX', msg); };
    const opt = { inc: 2.5, buffer: 0.02, delta: 1 };
    PHASES.forEach((phase) => LEVELS.forEach((level) => TPLS.forEach((tpl) => [1, 2].forEach((cycles) => [2, 3].forEach((weeks) => [false, true].forEach((aggressive) => {
      if (aggressive && phase !== 'deficit') return;
      const one = P.buildPlan({ goal: 'offseason', phase, level });
      const plan = cycles === 1 ? one : one.concat(one.map((w) => Object.assign({}, w, { cycle: 2 })));
      let at = 0;
      for (;;) {
        const i = plan.findIndex((x, j) => j >= at && x.block === 'INT');
        if (i < 0) break;
        n++;
        const tag = `${phase} · ${level} · ${tpl} j · ${cycles} cycle(s) · ${weeks} semaines · INT en S${i + 1}${aggressive ? ' · sèche agressive' : ''}`;
        const r = P.planHomeTest({ plan, at, weeks, phase, aggressive });
        at = P.runOf(plan, i).e + 1;
        if (aggressive) { if (r.refused !== 'aggressive_deficit') fail(`${tag} : non refusé`); continue; }
        if (r.refused) { fail(`${tag} : refusé (${r.refused})`); continue; }
        const hp = r.plan, c = hp.findIndex((x) => x.homeTest && x.block === 'COMP');
        if (hp.length !== plan.length + weeks - (r.replaced ? 1 : 0)) fail(`${tag} : ${hp.length} semaines`);
        if (c !== r.at + weeks - 1 || hp.filter((x) => x.homeTest).length !== weeks) fail(`${tag} : semaines du test mal placées`);
        if (r.replaced && !!plan[r.at].cycleReview !== !!hp[c].cycleReview) fail(`${tag} : bilan de cycle perdu`);
        if ((phase === 'deficit') !== (r.warning === 'deficit')) fail(`${tag} : avertissement ${r.warning}`);
        const v = P.validatePlan({ plan: hp, tpl, phase, E: PROFILES[1].E, opt });
        if (v.errors.length) fail(`${tag} : ${v.errors[0].id} S${v.errors[0].week} ${v.errors[0].msg}`);
      }
    }))))));
    // Pendant une prépa (l'INT mène au pic) : refusé ; dans les cycles off-season d'une prépa longue : accepté et valide
    PHASES.forEach((phase) => TPLS.forEach((tpl) => {
      n++;
      const comp = P.buildPlan({ goal: 'comp16', phase, level: 'intermediate' });
      if (P.planHomeTest({ plan: comp, weeks: 3, phase }).refused !== 'prep') fail(`${phase} · ${tpl} j : test de max accepté pendant la prépa`);
      const long = P.buildPlan({ goal: 'comp', weeks: 40, phase, level: 'intermediate' });
      const r = P.planHomeTest({ plan: long, weeks: 3, phase });
      const v = r.refused ? null : P.validatePlan({ plan: r.plan, tpl, phase, E: PROFILES[1].E, opt });
      if (r.refused) fail(`${phase} · ${tpl} j : test de max refusé avant une prépa longue (${r.refused})`);
      else if (v.errors.length) fail(`${phase} · ${tpl} j · prépa longue : ${v.errors[0].id} S${v.errors[0].week} ${v.errors[0].msg}`);
    }));
    check('TEST-MAX', 'Test de max après chaque INT (phases × niveaux × templates × 1 ou 2 cycles × 2 ou 3 semaines) : à la place du deload qui suit, bilan de cycle gardé, plan valide (INV-01 à INV-12, contrôles de compétition sur la semaine du test) ; déconseillé en sèche, refusé en sèche agressive et pendant une prépa ; accepté et valide dans les cycles qui précèdent une prépa longue', n, f, ex);
  }
  {
    // c. Compétition d'entraînement à chaque semaine possible de chaque plan, samedi ou dimanche
    let n = 0, f = 0, ex = null, drops = [], kept = [];
    const fail = (msg) => { f++; if (!ex) ex = msg; more('COMP-ENTRAINEMENT', msg); };
    const opt = { inc: 2.5, buffer: 0.02, delta: 1 };
    const E = PROFILES[1].E;
    GOALS.forEach((goal) => PHASES.forEach((phase) => LEVELS.forEach((level) => TPLS.forEach((tpl) => ['Sam', 'Dim'].forEach((day) => {
      const plan = P.buildPlan({ goal, phase, level });
      const att = P.attempts(E, phase, opt);
      plan.forEach((wk, w) => {
        n++;
        const tag = `${goal} · ${phase} · ${level} · ${tpl} j · ${day} · S${w + 1} ${wk.peak || wk.block}`;
        const r = P.trainingMeet({ plan, w, day, weeksToMain: goal === 'comp16' ? plan.length - 1 - w : null, asTraining: true });
        if (wk.peak) { if (r.refused !== 'peak') fail(`${tag} : accepté dans le pic`); return; }
        const v = P.validatePlan({ plan: r.plan, tpl, phase, E, opt });
        if (v.errors.length) fail(`${tag} : ${v.errors[0].id} S${v.errors[0].week} ${v.errors[0].msg}`);
        const ws = P.weekSessions({ plan: r.plan, w, tpl, phase, E, opt }), base = P.weekSessions({ plan, w, tpl, phase, E, opt });
        const md = ws.filter((s) => s.meet === 'training');
        if (md.length !== 1 || md[0].day !== day) { fail(`${tag} : jour de compétition ${md.map((s) => s.day).join(' ')}`); return; }
        P.LIFTS.forEach((l) => { const it = md[0].items.find((x) => x.lift === l); if (!it || it.lines[0].load !== att[l].second) fail(`${tag} : ouverture ${l} ${it && it.lines[0].load} au lieu de ${att[l].second}`); });
        ws.forEach((s) => { const d = P.DAY_INDEX[s.day], m = P.DAY_INDEX[day]; if ((d === m - 1 || d > m) && s.items.length) fail(`${tag} : séance ${s.day} la veille ou après`); });
        const vb = P.volumeOf(base), vm = P.volumeOf(ws);
        if (P.isLoadingWeek(wk)) {
          if (!(vm < vb)) fail(`${tag} : volume ${vb} → ${vm}`); else drops.push(1 - vm / vb);
          // Séances gardées (ni le jour de la compétition ni les jours de repos) : séries au plancher
          const days = ws.filter((s) => !s.special && !s.meet).map((s) => s.day), on = (ss) => ss.filter((s) => days.indexOf(s.day) >= 0);
          const kb = P.volumeOf(on(base)), km = P.volumeOf(on(ws));
          if (km > kb) fail(`${tag} : séances gardées ${kb} → ${km}`); else if (kb > 0) kept.push(1 - km / kb);
        }
        if (w + 1 < plan.length && JSON.stringify(P.weekSessions({ plan: r.plan, w: w + 1, tpl, phase, E, opt })) !== JSON.stringify(P.weekSessions({ plan, w: w + 1, tpl, phase, E, opt }))) fail(`${tag} : la semaine suivante change`);
      });
    })))));
    const stat = (xs) => ({ mean: xs.reduce((a, b) => a + b, 0) / xs.length, min: Math.min.apply(null, xs), max: Math.max.apply(null, xs) });
    const pc = (x) => Math.round(100 * x);
    out.trainingMeetDrop = { week: stat(drops), kept: stat(kept) };
    const w = out.trainingMeetDrop.week, k = out.trainingMeetDrop.kept;
    check('COMP-ENTRAINEMENT', 'Compétition d\'entraînement à chaque semaine de chaque plan (objectifs × phases × niveaux × templates × samedi ou dimanche) : refusée dans le pic ; ailleurs, plan valide, ouvertures = 2es essais planifiés, repos la veille et après, semaine suivante inchangée ; sur les semaines de charge, volume des séances gardées −' + pc(k.mean) + ' % en moyenne (de −' + pc(k.min) + ' à −' + pc(k.max) + ' %, séries au plancher), de la semaine entière −' + pc(w.mean) + ' % (de −' + pc(w.min) + ' à −' + pc(w.max) + ' %)', n, f, ex);
  }
  {
    // d. Réponse à l'affûtage : bonus appris borné de 0 à 3 %, rien en sèche ; le bonus ne touche pas les essais en sèche
    let n = 0, f = 0, ex = null;
    const fail = (msg) => { f++; if (!ex) ex = msg; more('AFFUTAGE', msg); };
    let seed = 99;
    const rnd = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
    for (let i = 0; i < 5000; i++) {
      n++;
      const prev = Math.round(rnd() * 30) / 1000, E = PROFILES[i % 4].E, phase = PHASES[i % 3];
      const done = {};
      P.LIFTS.forEach((l) => { if (rnd() < 0.8) done[l] = [{ load: P.roundLoad(E[l] * (0.9 + 0.2 * rnd())), made: rnd() < 0.9, rpe: rnd() < 0.9 ? 6 + Math.round(8 * rnd()) / 2 : null }]; });
      const r = P.learnTaper({ prev, E, done, phase });
      if (r.bonus < -1e-12 || r.bonus > 0.03 + 1e-12) fail(`bonus ${r.bonus}`);
      if (phase === 'deficit' && r.bonus !== prev) fail(`bonus appris en sèche : ${prev} → ${r.bonus}`);
      if (r.n === 0 && r.bonus !== prev) fail(`bonus changé sans mesure`);
      if (r.n > 0 && phase !== 'deficit' && Math.abs(r.bonus - prev) > P.TAPER.alpha * Math.abs(r.obs - prev) + 1e-12) fail(`pas plus grand que α × écart`);
      const a = P.attempts(E, 'deficit', { inc: 2.5, taper: r.bonus });
      if (P.LIFTS.some((l) => a[l].pm !== E[l])) fail(`bonus appliqué en sèche`);
    }
    check('AFFUTAGE', 'Réponse à l\'affûtage apprise (option, 5 000 résultats tirés au hasard) : bonus borné de 0 à 3 %, pas plus grand que α × l\'écart observé, inchangé sans mesure et pour une compétition en sèche ; jamais appliqué en sèche', n, f, ex);
  }

  // ---------- 23. v0.6, lot 7 : incertitude de l'e1RM (filtre de Kalman, mode auto), fiabilité du RPE, journal réel
  {
    // a. Suites d'événements tirées au hasard : semaines (de charge ou non, changements de phase, sèche agressive), top sets
    //    (lifts et variantes, tous les gestes, ratés, technique dégradée, séries témoins), e1RM changé hors du filtre
    let n = 0, f = 0, ex = null, steps = 0;
    const fail = (msg) => { f++; if (!ex) ex = msg; more('KALMAN', msg); };
    let seed = 2027;
    const rnd = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
    const pick = (xs) => xs[Math.floor(rnd() * xs.length)];
    const EXS = ['squat', 'squat_paused', 'squat_hb', 'bench', 'bench_2ct', 'deadlift', 'dl_paused', 'dl_deficit'];
    const STATUSES = ['as_planned', 'as_planned', 'as_planned', 'easier', 'harder', 'failed'];
    for (let i = 0; i < 1500; i++) {
      n++;
      const mode = pick(['auto', 'auto', 'kalman', 'v05']), reliability = rnd() < 0.3, level = pick(LEVELS), lazy = rnd() < 0.2;
      let phase = pick(PHASES);
      let st = { E: Object.assign({}, PROFILES[i % 4].E), ratios: {}, prev: {}, lastComp: {} };
      st = Object.assign({}, st, { kf: P.kalmanInit(st.E, { level, phase, calib: rnd() < 0.2 }), log: [], streak: {} });
      const tag = `suite ${i} (${mode}${reliability ? ', ρ appris' : ''}${lazy ? ', paresseux' : ''})`;
      const maxRel = Math.max(P.KALMAN.e0Calib, P.KALMAN.capE) + 1e-9;
      for (let e = 0; e < 80; e++) {
        steps++;
        const r = rnd();
        if (r < 0.12) {
          const prevPhase = phase; if (rnd() < 0.1) phase = pick(PHASES);
          st = P.weekKF(st, { loading: rnd() < 0.75, level, phase, prevPhase, aggressive: phase === 'deficit' && rnd() < 0.3, multiplier: { squat: 0.5 + rnd(), bench: 1, deadlift: 1 }, mode });
        } else if (r < 0.15) {
          const l = pick(P.LIFTS); st = Object.assign({}, st, { E: Object.assign({}, st.E, { [l]: st.E[l] * pick([P.REPRISE.absence, P.REPRISE.lostWeek, 1.03]) }) });
          continue;
        } else {
          const exId = pick(EXS), l = P.EXERCISES[exId].lift, reps = pick([1, 2, 3, 4, 5, 6, 8]), rpe = pick([6, 7, 7.5, 8, 8.5, 9]);
          const load = P.roundLoad(st.E[l] * P.ratioOf(exId, st.ratios) * P.pct(reps, rpe) * (0.92 + 0.16 * rnd()));
          const status = lazy && rnd() < 0.95 ? 'as_planned' : pick(STATUSES), gap = status === 'easier' ? pick([1, 2, 3]) : status === 'harder' ? pick([1, 2]) : null;
          const v = { exId, line: { kind: reps === 1 ? 'single' : 'top', n: 1, reps, rpe, load }, status, gap, repsDone: status === 'failed' ? Math.floor(rnd() * reps) : null,
            kind: pick(['standard', 'standard', 'control', 'calib']), day: e, technique: rnd() < 0.05, loadChanged: rnd() < 0.05 };
          const m = P.e1rmMode(st, { mode });
          const res = P.applyTopSetKF(st, v, { mode, reliability });
          if (res.mode !== m.mode) fail(`${tag} : mode ${res.mode} au lieu de ${m.mode}`);
          if (mode === 'auto' && res.mode === 'kalman' && !(m.reliability.enough && !m.reliability.lazy)) fail(`${tag} : filtre aux commandes sans retours informatifs`);
          if (res.mode === 'v05') {
            const ref = P.applyTopSet(Object.assign({}, st, { E: Object.assign({}, st.E) }), v).st.E[l];
            if (Math.abs(res.st.E[l] - ref) > 1e-9) fail(`${tag} : mode v0.5, e1RM ${res.st.E[l]} au lieu de ${ref}`);
          }
          if (res.mode === 'kalman' && status === 'as_planned' && !v.loadChanged && exId === l && Math.abs(res.st.E[l] - st.E[l]) > 1e-9) fail(`${tag} : « comme prévu » a déplacé l'e1RM`);
          if (res.mode === 'kalman' && v.technique && res.st.E[l] > st.E[l] + 1e-9 && exId === l) fail(`${tag} : technique dégradée, e1RM monté`);
          st = res.st;
        }
        P.LIFTS.forEach((l) => {
          const k = st.kf[l], b = P.kalmanBand(st.kf, l);
          if (!(k.P[0] > 0 && k.P[2] > 0 && k.P[1] * k.P[1] <= k.P[0] * k.P[2] * (1 + 1e-9))) fail(`${tag} : covariance non définie positive (${l})`);
          if (k.g < P.KALMAN.g[0] - 1e-12 || k.g > P.KALMAN.g[1] + 1e-12) fail(`${tag} : vitesse ${k.g} hors bornes`);
          if (!(st.E[l] > 0 && isFinite(st.E[l]))) fail(`${tag} : e1RM ${st.E[l]}`);
          if (Math.abs(st.E[l] - k.E) > 1e-9 * k.E) fail(`${tag} : filtre ${k.E} et e1RM ${st.E[l]} décalés (${l})`);
          if (b.rel > maxRel) fail(`${tag} : fourchette ±${(100 * b.rel).toFixed(1)} %`);
        });
      }
    }
    check('KALMAN', 'Filtre de Kalman et mode auto (1 500 suites de 80 événements : semaines, changements de phase, sèche agressive, top sets de lifts et de variantes avec tous les gestes, ratés, technique dégradée, charges changées, e1RM changé hors du filtre ; modes auto, filtre, v0.5 ; validateurs paresseux) : covariance définie positive, vitesse bornée, fourchette au plus de ± 8 % ; e1RM du moteur = e1RM du filtre après chaque événement ; filtre aux commandes seulement avec des retours informatifs ; en mode v0.5, exactement l\'e1RM d\'applyTopSet ; « comme prévu » ne déplace pas l\'e1RM, la technique dégradée ne le fait pas monter (' + String(steps).replace(/\B(?=(\d{3})+(?!\d))/g, ' ') + ' événements)', n, f, ex);
  }
  {
    // b. Fiabilité du RPE : suites de statuts tirées au hasard
    let n = 0, f = 0, ex = null;
    const fail = (msg) => { f++; if (!ex) ex = msg; more('FIABILITE-RPE', msg); };
    let seed = 31;
    const rnd = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
    for (let i = 0; i < 5000; i++) {
      n++;
      const pAp = rnd(), len = Math.floor(rnd() * 60);
      const xs = [];
      for (let j = 0; j < len; j++) { const r = rnd(); xs.push(r < 0.05 ? 'failed' : r < 0.05 + 0.95 * pAp ? 'as_planned' : rnd() < 0.5 ? 'easier' : 'harder'); }
      const r = P.rpeReliability(xs), judged = xs.filter((x) => x !== 'failed').slice(-30);
      if (r.rho < P.RELIABILITY.rho[0] - 1e-12 || r.rho > P.RELIABILITY.rho[1] + 1e-12) fail(`ρ ${r.rho}`);
      if (r.enough !== (judged.length >= P.RELIABILITY.min)) fail(`assez : ${r.enough} pour ${judged.length} top sets jugés`);
      const share = judged.length ? judged.filter((x) => x === 'as_planned').length / judged.length : 0;
      if (r.enough && !!r.lazy !== (share > P.RELIABILITY.lazy)) fail(`paresseux : ${r.lazy} pour ${share}`);
      if ((!r.enough || r.lazy) && r.rho !== 1) fail(`ρ ${r.rho} sans pouvoir juger`);
      if (r.enough && !r.lazy) {
        const more1 = P.rpeReliability(xs.concat(['easier'])), more2 = P.rpeReliability(xs.concat(['as_planned']));
        if (more1.enough && !more1.lazy && more2.enough && !more2.lazy && more1.rho < more2.rho - 1e-12) fail(`ρ baisse avec un retour franc de plus`);
      }
    }
    check('FIABILITE-RPE', 'Fiabilité du RPE (5 000 suites de statuts) : ρ borné de 0,5 à 2 ; jugée seulement sur 20 top sets ou plus, hors ratés, et à 95 % de « comme prévu » au plus (sinon ρ = 1) ; un retour franc de plus ne rend jamais le RPE plus fiable qu\'un « comme prévu » de plus', n, f, ex);
  }
  {
    // c. Journal d'exemple : format, et rejeu exact du moteur par calibrate.js
    let n = 0, f = 0, ex = null;
    const fail = (msg) => { f++; if (!ex) ex = msg; more('JOURNAL', msg); };
    const S = require('./simulate.js'), C = require('./calibrate.js');
    const j = JSON.parse(require('fs').readFileSync(require('path').join(__dirname, 'exemple-journal.json'), 'utf8'));
    const DATE = /^\d{4}-\d{2}-\d{2}$/;
    j.weeks.forEach((w, i) => { n++; if (w.week !== i + 1) fail(`semaine ${w.week} en position ${i + 1}`); });
    let last = '';
    j.sets.forEach((x, i) => {
      n++;
      const tag = `série ${i + 1} (${x.date} ${x.exId})`;
      if (!DATE.test(x.date) || x.date < last) fail(`${tag} : date`); last = x.date;
      if (!P.EXERCISES[x.exId]) fail(`${tag} : exercice inconnu`);
      if (x.configVersion !== P.CONFIG_VERSION) fail(`${tag} : version ${x.configVersion}`);
      if (['top', 'single', 'backoff'].indexOf(x.kind) < 0) fail(`${tag} : type ${x.kind}`);
      if (x.kind !== 'backoff' && ['as_planned', 'easier', 'harder', 'failed'].indexOf(x.status) < 0) fail(`${tag} : statut ${x.status}`);
      if (x.kind !== 'backoff' && P.EXERCISES[x.exId].lift !== x.exId && !(x.ratio > 0)) fail(`${tag} : variante sans ratio`);
      if (Math.abs(x.load / 2.5 - Math.round(x.load / 2.5)) > 1e-9) fail(`${tag} : charge ${x.load}`);
    });
    j.weighIns.concat(j.checkins).forEach((x) => { n++; if (!DATE.test(x.date)) fail(`date ${x.date}`); });
    n++;
    const sim = S.exampleJournal(), cr = C.calibrate(j);
    if (S.journalText(sim.journal) !== require('fs').readFileSync(require('path').join(__dirname, 'exemple-journal.json'), 'utf8')) fail('exemple-journal.json pas à jour (node simulate.js --journal)');
    P.LIFTS.forEach((l) => { if (Math.abs(cr.endE[l] - sim.sim.endE[l]) > 1e-9) fail(`rejeu : ${l} ${cr.endE[l]} au lieu de ${sim.sim.endE[l]}`); });
    check('JOURNAL', 'Journal d\'exemple (' + j.weeks.length + ' semaines, ' + j.sets.length + ' séries, ' + j.weighIns.length + ' pesées, ' + j.checkins.length + ' check-ins) : semaines dans l\'ordre, dates croissantes, exercices connus, version des règles sur chaque série, ratio noté pour les variantes, charges au multiple de 2,5 kg ; à jour ; calibrate.js rejoue exactement le moteur (e1RM de fin de la simulation)', n, f, ex);
  }

  // ---------- v0.7 : repos prescrits (§9.8), durée d'une séance (§14), semaine de transition (§13.6)
  {
    // a. Repos de toutes les séries de tous les plans, avec les trois réglages, et durée des séances
    let n = 0, f = 0, ex = null, dn = 0, df = 0, dex = null;
    const fail = (msg) => { f++; if (!ex) ex = msg; more('REPOS', msg); };
    const dfail = (msg) => { df++; if (!dex) dex = msg; more('DUREES', msg); };
    const FAMILY = { top: 'top', single: 'top', backoff: 'backoff', straight: 'straight', deload: 'deload', pct: 'pct', opener: 'opener', mock: 'mock', accessory: 'accessory', warmup: 'warmup' };
    // Plages du §9.8 au réglage normal, en secondes
    const NORMAL = { top: [180, 300], backoff: [150, 210], straight: [120, 180], deload: [120, 120], pct: [120, 120], opener: [210, 240], mock: [600, 600], accessory: [60, 120], warmup: [60, 180] };
    const E = PROFILES[0].E, stats = {};
    GOALS.forEach((goal) => PHASES.forEach((phase) => LEVELS.forEach((level) => TPLS.forEach((tpl) => {
      const plan = P.buildPlan({ goal, phase, level });
      let prevWeek = null;
      plan.forEach((wk, w) => {
        const sessions = P.weekSessions({ plan, w, tpl, phase, E, mods: { priorityLift: 'deadlift' } }).filter((s) => !s.special);
        let weekMin = 0;
        sessions.forEach((s) => {
          const where = `${goal} ${phase} ${level} ${tpl} j S${w + 1} ${s.day}`;
          const by = {};
          ['short', 'normal', 'long'].forEach((k) => { by[k] = P.sessionSteps(s, { E, opt: { rest: k } }); });
          const st = by.normal;
          if (JSON.stringify(st) !== JSON.stringify(P.sessionSteps(s, { E }))) fail(`${where} : le réglage normal n'est pas le défaut`);
          const sets = s.items.reduce((a, it) => a + it.lines.reduce((b, l) => b + (l.kind === 'mock' ? P.EXEC.mockAttempts : l.n), 0), 0) + s.acc.reduce((a, x) => a + x.sets, 0);
          if (st.filter((x) => x.kind !== 'warmup').length !== sets) fail(`${where} : ${st.length} séries dans le déroulé pour ${sets} prévues`);
          st.forEach((x, i) => {
            n++;
            const tag = `${where} ${x.acc || x.exId} ${x.kind} ${i + 1}`, fam = FAMILY[x.kind], last = i === st.length - 1;
            const endOfExercise = !last && (x.acc ? st[i + 1].acc !== x.acc : st[i + 1].item !== x.item);
            ['short', 'normal', 'long'].forEach((k) => {
              const r = by[k][i].rest;
              if (last) { if (r !== 0) fail(`${tag} : repos ${r} s après la dernière série`); return; }
              if (r % P.REST.step) fail(`${tag} : repos ${r} s (${k}), pas un multiple de 15 s`);
              const rg = P.REST.range[endOfExercise ? 'transition' : fam];
              if (r < rg[0] || r > rg[1]) fail(`${tag} : repos ${r} s (${k}) hors de ${rg[0]}–${rg[1]}`);
            });
            if (last) return;
            if (by.short[i].rest > x.rest || x.rest > by.long[i].rest) fail(`${tag} : courts ${by.short[i].rest}, normaux ${x.rest}, longs ${by.long[i].rest}`);
            if (endOfExercise) { if (x.rest !== (x.acc ? P.REST.transitionAcc : P.REST.transition)) fail(`${tag} : changement d'exercice ${x.rest} s`); return; }
            if (x.rest < NORMAL[fam][0] || x.rest > NORMAL[fam][1]) fail(`${tag} : repos ${x.rest} s hors de la plage du §9.8 (${NORMAL[fam].join('–')})`);
            // Dans un même exercice : un palier d'échauffement ne repose jamais plus que le top set, une back-off jamais plus que lui
            const nx = st[i + 1];
            if (x.kind === 'warmup' && nx.kind === 'warmup' && nx.rest < x.rest) fail(`${tag} : repos d'échauffement décroissants`);
            if ((x.kind === 'top' || x.kind === 'single') && nx.kind === 'backoff' && nx.item === x.item && st[i + 2] && st[i + 2].item === x.item && nx.rest > x.rest) fail(`${tag} : back-off ${nx.rest} s > top set ${x.rest} s`);
            if (x.exec !== (x.acc ? P.execSeconds(x.reps, true) : P.execSeconds(x.reps))) fail(`${tag} : exécution ${x.exec} s`);
          });
          // Durée : somme du déroulé, proportionnelle au rythme, croissante avec le réglage des repos, plausible
          dn++;
          const m = P.sessionMinutes(s, { E }), sum = st.reduce((a, x) => a + x.exec + x.rest, 0) / 60;
          if (Math.abs(m - sum) > 1e-9) dfail(`${where} : ${m} min pour un déroulé de ${sum}`);
          if (Math.abs(P.sessionMinutes(s, { E, pace: 1.3 }) - 1.3 * m) > 1e-9) dfail(`${where} : le rythme ne multiplie pas la durée`);
          const ms = P.sessionMinutes(s, { E, opt: { rest: 'short' } }), ml = P.sessionMinutes(s, { E, opt: { rest: 'long' } });
          if (!(ms < m && m < ml)) dfail(`${where} : ${ms} / ${m} / ${ml} min (courts, normaux, longs)`);
          const isMock = s.items.some((it) => it.role === 'mock');
          if (m < 5 || m > (isMock ? 120 : 80)) dfail(`${where} : ${m.toFixed(1)} min`);
          const t = P.trimSession(s, m - 5, { E });
          if (t.fits && !(t.minutes <= m - 5 + 1e-9)) dfail(`${where} : coupe à ${t.minutes} min pour ${m - 5}`);
          if (Math.abs(t.minutes - P.sessionMinutes(t.session, { E })) > 1e-9) dfail(`${where} : durée de la séance coupée incohérente`);
          weekMin += m;
          const key = tpl + ' j ' + (wk.peak ? 'pic' : wk.block === 'DELOAD' ? 'deload' : 'charge');
          (stats[key] = stats[key] || []).push(m);
        });
        // Un deload dure moins longtemps que la semaine de charge qui le précède
        if (wk.block === 'DELOAD' && prevWeek != null && P.isLoadingWeek(plan[w - 1]) && !(weekMin < prevWeek)) dfail(`${goal} ${phase} ${level} ${tpl} j S${w + 1} : deload de ${weekMin.toFixed(0)} min après une semaine de ${prevWeek.toFixed(0)}`);
        prevWeek = weekMin;
      });
    }))));
    out.durations = {};
    Object.keys(stats).sort().forEach((k) => { const a = stats[k]; out.durations[k] = { n: a.length, mean: a.reduce((x, y) => x + y, 0) / a.length, min: Math.min.apply(null, a), max: Math.max.apply(null, a) }; });
    check('REPOS', 'Repos prescrits de toutes les séries de tous les plans, échauffements et renforcement compris, avec les trois réglages : multiples de 15 s, dans les bornes de leur famille, courts ≤ normaux ≤ longs, plages du §9.8 au réglage normal, rien après la dernière série, changement d\'exercice à 2 min (1 min en renforcement)', n, f, ex);
    check('DUREES', 'Durée de toutes les séances : égale à la somme du déroulé, proportionnelle au rythme de l\'athlète, croissante avec le réglage des repos, de 5 à 80 min (2 h pour un mock meet) ; un deload dure moins que la semaine de charge d\'avant ; « manque de temps » cohérent avec la durée', dn, df, dex);
  }
  {
    // b. Semaine de transition : le cycle qui suit une compétition ou un test de max
    let n = 0, f = 0, ex = null;
    const fail = (msg) => { f++; if (!ex) ex = msg; more('TRANSITION', msg); };
    PHASES.forEach((phase) => LEVELS.forEach((level) => TPLS.forEach((tpl) => PROFILES.forEach((pr) => {
      const tag = `${phase} ${level} ${tpl} j ${pr.label}`;
      const base = P.buildPlan({ goal: 'offseason', phase, level });
      const next = P.buildPlan({ goal: 'offseason', phase, level, afterMeet: true });
      const comp = P.buildPlan({ goal: 'comp16', phase, level });
      const test = P.planHomeTest({ plan: base, at: 0, weeks: 3, phase }).plan;
      n++;
      const t = next[0];
      if (next.length !== base.length + 1 || t.block !== 'DELOAD' || !t.post || t.prevBlock !== 'ACC' || t.prevL !== base[0].L) fail(`${tag} : 1re semaine ${JSON.stringify(t)}`);
      if (JSON.stringify(next.slice(1)) !== JSON.stringify(base)) fail(`${tag} : le cycle qui suit la transition a changé`);
      [['compétition', comp], ['test de max', test]].forEach((c) => {
        n++;
        const full = c[1].concat(next), at = c[1].length;
        if (c[1][at - 1].block !== 'COMP') fail(`${tag}, ${c[0]} : le plan ne finit pas par la semaine de compétition`);
        const v = P.validatePlan({ plan: full, tpl, phase, E: pr.E });
        if (v.errors.length) fail(`${tag}, ${c[0]} : ${v.errors[0].id} S${v.errors[0].week} ${v.errors[0].msg}`);
        const tr = P.weekSessions({ plan: full, w: at, tpl, phase, E: pr.E }), acc1 = P.weekSessions({ plan: full, w: at + 1, tpl, phase, E: pr.E });
        // Format deload : 2 séries par créneau, sans RPE, à 80 % de l'e1RM de l'exercice au plus ; moitié du volume d'une semaine d'ACC au plus
        tr.forEach((s) => s.items.forEach((it) => {
          if (it.lines.length !== 1 || it.lines[0].kind !== 'deload' || it.lines[0].n !== 2) fail(`${tag}, ${c[0]} : ${s.day} ${it.exId} ${JSON.stringify(it.lines)}`);
          if (it.lines[0].load > 0.8 * P.e1rmOf(it.exId, pr.E) + 1e-9) fail(`${tag}, ${c[0]} : ${s.day} ${it.exId} à ${it.lines[0].load} kg`);
        }));
        const drop = 1 - P.volumeOf(tr) / P.volumeOf(acc1);
        if (drop < 0.4 - 1e-9) fail(`${tag}, ${c[0]} : volume de la transition à ${Math.round(100 * (1 - drop))} % de la 1re semaine d'ACC`);
        const deload = P.weekSessions({ plan: full, w: at + 1 + base[0].L, tpl, phase, E: pr.E });
        if (JSON.stringify(tr.map((s) => s.items)) !== JSON.stringify(deload.map((s) => s.items))) fail(`${tag}, ${c[0]} : la transition n'est pas le deload d'ACC`);
      });
    }))));
    check('TRANSITION', 'Semaine de transition après une compétition ou un test de max (phases × niveaux × templates × profils) : le cycle suivant commence par une semaine au format deload (2 séries par créneau, 80 % de l\'e1RM au plus, 40 % de volume en moins que la 1re semaine d\'ACC au moins), identique au deload du bloc ACC ; plan complet valide', n, f, ex);
  }

  // ---------- v0.8 : vague des longues Accumulations (§7.3) et single lourd en Intensification (§7.6)
  {
    let n = 0, f = 0, ex = null;
    const fail = (msg) => { f++; if (!ex) ex = msg; };
    const BOUNDS = { ACC: [3, 6], TRANS: [2, 5], INT: [2, 4] };
    let changed = 0;
    PHASES.forEach((phase) => Object.keys(BOUNDS).forEach((block) => {
      const MODS = [null, { techCap: true }].concat(phase === 'deficit' ? [{ aggressive: true }, { rpeBonus: 0.5 }, { aggressive: true, rpeBonus: 0.5 }] : []);
      for (let L = BOUNDS[block][0]; L <= BOUNDS[block][1]; L++) MODS.forEach((m) => {
        n++;
        const tag = `${block}${L} ${phase} ${JSON.stringify(m)}`;
        const b = P.BLOCKS[block], cap = P.rpeMaxFor(block, phase, m);
        const wave = [], old = [];
        for (let k = 1; k <= L; k++) { wave.push(P.rpeFor('heavy', block, k, L, phase, m)); old.push(Math.max(b.rpeStart, cap - 0.5 * (L - k))); }
        if (wave[L - 1] !== cap) fail(`${tag} : finit à ${wave[L - 1]}, plafond ${cap}`);
        wave.forEach((r, i) => {
          if (r > cap + 1e-9 || r < Math.min(b.rpeStart, cap) - 1e-9) fail(`${tag} : RPE ${r} hors de ${b.rpeStart}–${cap}`);
          if (i > 0 && (r < wave[i - 1] - 1e-9 || r - wave[i - 1] > 0.5 + 1e-9)) fail(`${tag} : ${wave.join(' · ')}`);
          if (r < old[i] - 1e-9) fail(`${tag} : plus bas qu'en v0.7 (${wave.join(' · ')} contre ${old.join(' · ')})`);
          ['volume', 'medium'].forEach((role) => { if (P.rpeFor(role, block, i + 1, L, phase, m) !== r - 0.5) fail(`${tag} : ${role} ≠ Lourd − 0,5`); });
        });
        const levels = Math.round((cap - b.rpeStart) / 0.5) + 1, extra = L - levels;
        const long = block === 'ACC' && phase !== 'deficit' && extra > 0;
        if (!long) { if (JSON.stringify(wave) !== JSON.stringify(old)) fail(`${tag} : vague changée hors des longues Accumulations (${wave.join(' · ')})`); return; }
        changed++;
        // Longue Accumulation : plus de semaine répétée en bas de vague ; les semaines en trop sont au plateau
        const plateau = Math.min(P.WAVE_PLATEAU, cap - 0.5);
        if (wave[0] !== b.rpeStart || (plateau > b.rpeStart && wave[1] !== b.rpeStart + 0.5)) fail(`${tag} : début ${wave.join(' · ')}`);
        if (wave.filter((r) => r === plateau).length !== 1 + extra) fail(`${tag} : ${wave.join(' · ')}, ${1 + extra} semaine(s) attendue(s) à RPE ${plateau}`);
        wave.forEach((r, i) => { if (r !== plateau && wave.indexOf(r) !== i) fail(`${tag} : semaine répétée hors du plateau (${wave.join(' · ')})`); });
      });
    }));
    // Les deux cas des cycles off-season, tels qu'annoncés
    const waveOf = (phase, L) => Array.from({ length: L }, (x, i) => P.rpeFor('heavy', 'ACC', i + 1, L, phase)).join(' · ');
    if (waveOf('maintenance', 5) !== '7 · 7.5 · 8 · 8 · 8.5') fail(`maintien ACC5 : ${waveOf('maintenance', 5)}`);
    if (waveOf('surplus', 6) !== '7 · 7.5 · 8 · 8 · 8.5 · 9') fail(`surplus ACC6 : ${waveOf('surplus', 6)}`);
    if (waveOf('deficit', 3) !== '7.5 · 8 · 8.5') fail(`déficit ACC3 : ${waveOf('deficit', 3)}`);
    check('VAGUE-LONGUE', `Vague RPE de tous les blocs (durées du planificateur × phases × modulateurs) : croissante, +0,5 par semaine au plus, fin au plafond, Volume et Modéré à −0,5 ; inchangée depuis la v0.7 sauf les longues Accumulations au maintien et en surplus (${changed} cas), où aucune semaine n'est répétée en bas de vague : les semaines en trop sont au plateau (RPE 8, un demi-point sous le plafond au plus)`, n, f, ex);
  }
  {
    let n = 0, f = 0, ex = null, slots = 0, exposures = { with: 0, without: 0, cycles: 0 };
    const fail = (msg) => { f++; if (!ex) ex = msg; };
    const fmt = (it) => it.lines.map((l) => `${l.kind} ${l.n}×${l.reps}@${l.rpe} ${l.load}`).join(' / ');
    const heavyComp = (it) => it.role === 'heavy' && it.exId === it.lift;
    PHASES.forEach((phase) => LEVELS.forEach((level) => TPLS.forEach((tpl) => PROFILES.forEach((pr) => INCS.forEach((inc) => PRIORITY.forEach((priorityLift) => {
      const plan = P.buildPlan({ goal: 'offseason', phase, level });
      const E = pr.E, opt = { inc }, mods = { priorityLift };
      const tag = `${phase} ${level} ${tpl} j ${pr.label} inc ${inc}${priorityLift ? ' priorité ' + priorityLift : ''}`;
      exposures.cycles++;
      plan.forEach((wk, w) => {
        const ss = P.weekSessions({ plan, w, tpl, phase, E, opt, mods });
        const leads = ss.flatMap((s) => s.items).filter((it) => it.lines[0].lead);
        // Séries à 90 % de l'e1RM ou plus, squat seulement (mesure de l'audit v0.7)
        ss.forEach((s) => s.items.forEach((it) => { if (it.lift === 'squat') it.lines.forEach((l) => { if (l.load >= 0.9 * P.e1rmOf(it.exId, E) - 1e-9) exposures.with += l.n; }); }));
        if (!wk.single || phase === 'deficit') { if (leads.length) fail(`${tag}, S${w + 1} : single lourd inattendu (${fmt(leads[0])})`); return; }
        const normal = P.weekSessions({ plan: plan.map((x) => Object.assign({}, x, { single: false })), w, tpl, phase, E, opt, mods });
        ss.forEach((s, si) => s.items.forEach((it, ii) => {
          const no = normal[si].items[ii];
          if (!heavyComp(it)) {
            if (it.lines[0].lead) fail(`${tag}, S${w + 1} ${s.day} ${it.exId} : single hors du Lourd de compétition`);
            // Les autres créneaux ne changent pas, sauf celui qui reçoit la série du lift prioritaire à la place du Lourd
            if (JSON.stringify(it.lines) !== JSON.stringify(no.lines) && it.lift !== priorityLift) fail(`${tag}, S${w + 1} ${s.day} ${it.exId} : créneau modifié par la semaine à single`);
            return;
          }
          n++; slots++;
          const sg = it.lines[0], tp = it.lines[1], bo = it.lines[2] || null, e = P.e1rmOf(it.exId, E), o1 = P.optFor(it.exId, opt);
          if (!sg.lead || sg.kind !== 'single' || sg.n !== 1 || sg.reps !== 1 || sg.rpe !== P.SINGLE.rpe) { fail(`${tag}, S${w + 1} ${s.day} ${it.exId} : ${fmt(it)}`); return; }
          if (sg.load !== P.roundLoad(e * P.pct(1, P.SINGLE.rpe), o1.inc)) fail(`${tag}, S${w + 1} ${it.exId} : single à ${sg.load} kg`);
          if (sg.load < 0.9 * e - o1.inc) fail(`${tag}, S${w + 1} ${it.exId} : single sous 90 % (${sg.load} kg pour ${e})`);
          if (!tp || tp.kind !== 'top' || tp.n !== 1 || tp.reps !== no.lines[0].reps || tp.rpe !== no.lines[0].rpe || tp.load > no.lines[0].load || tp.load < no.lines[0].load - o1.inc) fail(`${tag}, S${w + 1} ${it.exId} : top set ${fmt(it)} contre ${fmt(no)}`);
          if (bo && (bo.kind !== 'backoff' || bo.n > P.SINGLE.backoffs || bo.rpe !== no.lines[1].rpe)) fail(`${tag}, S${w + 1} ${it.exId} : back-offs ${fmt(it)}`);
          const total = it.lines.reduce((a, l) => a + l.n, 0), totalNo = no.lines.reduce((a, l) => a + l.n, 0);
          if (total !== 4) fail(`${tag}, S${w + 1} ${it.exId} : ${total} séries la semaine à single`);
          if (total > totalNo + 1) fail(`${tag}, S${w + 1} ${it.exId} : ${total} séries contre ${totalNo} une semaine normale`);
          // Après le single : jamais plus de séries, charges dans le bon sens, sous le single, à l'incrément
          const ref = P.afterSingle(it.lines, P.observeTopSet(sg, 'as_planned'), o1, false);
          if (ref.top !== tp || ref.bo !== bo) fail(`${tag}, S${w + 1} ${it.exId} : « comme prévu » change la suite`);
          [['easier', 1], ['easier', 2], ['easier', 3], ['harder', 1], ['harder', 2], ['failed', null]].forEach(([st, gap]) => {
            const a = P.afterSingle(it.lines, P.observeTopSet(sg, st, null, gap), o1, false), where = `${tag}, S${w + 1} ${it.exId}, single ${st} ${gap || ''}`;
            const sets = (a.top ? 1 : 0) + (a.bo ? a.bo.n : 0);
            if (sets > total - 1) fail(`${where} : ${sets} séries après le single`);
            [a.top, a.bo].forEach((l) => { if (l && (Math.abs(l.load / o1.inc - Math.round(l.load / o1.inc)) > 1e-6 || !(l.load < sg.load))) fail(`${where} : ${l.load} kg`); });
            if (a.top && a.bo && !(a.bo.load < a.top.load)) fail(`${where} : back-off ${a.bo.load} ≥ top ${a.top.load}`);
            if (st === 'easier' && (!a.top || a.top.load < tp.load || (bo && a.bo.load < bo.load) || (bo && a.bo.n !== bo.n))) fail(`${where} : plus facile, suite plus légère`);
            if (st === 'harder' && gap === 1 && (!a.top || a.top.load > tp.load || (bo && (a.bo.load > bo.load || a.bo.n !== Math.max(1, bo.n - 1))))) fail(`${where} : plus dur, suite pas allégée`);
            if ((st === 'failed' || gap === 2) && st !== 'easier' && (a.top || !a.bo || a.bo.n !== 1 || a.bo.load !== P.roundLoad(sg.load * 0.9, o1.inc) || !!a.bo.optional !== (st === 'failed'))) fail(`${where} : ${JSON.stringify(a)}`);
          });
          // Semaine allégée, technique dégradée : pas de single sur ce lift, et rien à la place
          [{ wk: { rpeAdj: { [it.lift]: -0.5 } } }, { wk: { floorSets: true } }, { mods: { techCap: { [it.lift]: true } } }].forEach((c) => {
            const p2 = plan.map((x, i) => (i === w ? Object.assign({}, x, c.wk || {}) : x));
            const s2 = P.weekSessions({ plan: p2, w, tpl, phase, E, opt, mods: Object.assign({}, mods, c.mods || {}) });
            const i2 = s2[si].items[ii];
            if (i2.lines[0].lead) fail(`${tag}, S${w + 1} ${it.exId} ${JSON.stringify(c)} : single gardé`);
            if (i2.lines.reduce((a, l) => a + l.n, 0) > total - 1) fail(`${tag}, S${w + 1} ${it.exId} ${JSON.stringify(c)} : une série a remplacé le single`);
          });
          // Séance du jour : Rouge et Orange retirent le single ; Vert + et série témoin plus facile le montent, sous le plafond
          [1, 2, 3, 4, 5].forEach((note) => ['normal', 'easier', 'harder'].forEach((wit) => {
            const today = P.sessionToday({ plan, w, tpl, phase, E, opt, mods, day: s.day, checkin: { note }, witness: wit === 'normal' ? null : { [it.exId]: wit } });
            const t = today.items[ii], lighter = (note <= 2 && wit !== 'easier') || wit === 'harder', where = `${tag}, S${w + 1} ${it.exId}, note ${note}, témoin ${wit}`;
            if (lighter !== !t.lines[0].lead || lighter !== !!t.singleDropped) fail(`${where} : ${fmt(t)}`);
            if (t.lines.reduce((a, l) => a + l.n, 0) > total) fail(`${where} : séries ajoutées`);
            if (t.lines[0].lead) {
              const cap = P.rpeMaxFor(wk.block, phase);
              if (t.lines[0].rpe > cap || t.lines[0].load < sg.load || t.lines[0].load > P.roundLoad(e * P.pct(1, cap), o1.inc)) fail(`${where} : single ${fmt(t)}`);
              if (JSON.stringify(t.lines.slice(1)) !== JSON.stringify(it.lines.slice(1))) fail(`${where} : top set ou back-offs modifiés`);
              if (note === 5 && wit === 'normal' && t.lines[0].rpe !== Math.min(cap, sg.rpe + 0.5)) fail(`${where} : Vert + sans effet`);
            }
          }));
        }));
      });
      // Sans le single : combien de séries à 90 % ou plus sur le cycle
      const plain = plan.map((x) => Object.assign({}, x, { single: false }));
      plain.forEach((wk, w) => P.weekSessions({ plan: plain, w, tpl, phase, E, opt, mods }).forEach((s) => s.items.forEach((it) => {
        if (it.lift === 'squat') it.lines.forEach((l) => { if (l.load >= 0.9 * P.e1rmOf(it.exId, E) - 1e-9) exposures.without += l.n; });
      })));
      const v = P.validatePlan({ plan, tpl, phase, E, opt, mods });
      if (v.errors.length) fail(`${tag} : ${v.errors[0].id} S${v.errors[0].week} ${v.errors[0].msg}`);
    }))))));
    out.singleStats = { slots, perCycleWith: exposures.with / exposures.cycles, perCycleWithout: exposures.without / exposures.cycles };
    check('SINGLE-LOURD', `Single lourd (phases × niveaux × templates × profils × incréments × lift prioritaire, ${slots} créneaux) : hors déficit, la semaine 2 de l'Intensification, sur le Lourd de chaque mouvement de compétition : 1 @ 8 à 92 % de l'e1RM, puis le top set d'une semaine normale et 2 back-offs au plus, 4 séries en tout (INV-01) ; les autres créneaux inchangés ; après le single (plus facile, plus dur, raté) : charges dans le bon sens, sous le single, jamais de série en plus ; pas de single une semaine allégée, en technique dégradée, en zone Orange ou Rouge ; Vert + et série témoin plus facile le montent sous le plafond du bloc`, n, f, ex);
  }

  out.ms = Date.now() - t0;
  out.hardErrors = Object.values(out.errors).reduce((a, b) => a + b.count, 0) + out.checks.reduce((a, c) => a + c.failures, 0);
  return out;
}

if (require.main === module) {
  const r = runAudit();
  console.log(`Plans validés : ${r.plans} (${(r.ms / 1000).toFixed(1)} s)`);
  console.log('\nRègles dures (§2) :');
  ['INV-01', 'INV-02', 'INV-03', 'INV-04', 'INV-05', 'INV-06', 'INV-07', 'INV-08', 'INV-09', 'INV-10', 'INV-11', 'INV-12', '48H'].forEach((id) => {
    const e = r.errors[id];
    console.log(`  ${id.padEnd(7)} ${e ? 'ÉCHEC × ' + e.count + ' — ' + e.example : 'OK'}`);
  });
  Object.keys(r.errors).filter((id) => !/^INV-|^48H$/.test(id)).forEach((id) => console.log(`  ${id} ÉCHEC × ${r.errors[id].count} — ${r.errors[id].example}`));
  console.log('\nContrôles de cohérence :');
  r.checks.forEach((c) => console.log(`  ${c.id.padEnd(15)} ${c.failures ? 'ÉCHEC × ' + c.failures + ' / ' + c.n + ' — ' + c.example : 'OK (' + c.n + ')'} · ${c.label}`));
  Object.keys(r.examples).forEach((id) => r.examples[id].forEach((m) => console.log(`    ${id} : ${m}`)));
  console.log('\nDurée estimée des séances (min : moyenne, de … à …) :');
  Object.keys(r.durations).forEach((k) => { const d = r.durations[k]; console.log(`  ${k.padEnd(12)} ${d.mean.toFixed(0)} (${d.min.toFixed(0)} à ${d.max.toFixed(0)}), ${d.n} séances`); });
  console.log('\nComparaison avec la v0.4 :');
  console.log(`  Lift prioritaire : la règle de la v0.4 (+1 sur le Lourd seulement) était sans effet sur les principaux dans ${r.priorityV04Void.void} cas sur ${r.priorityV04Void.n}`);
  console.log(`  Planificateur de la v0.4 (répartition puis bornes) : plan invalide ou semaines CALIB ajoutées pour W = ${r.plannerV04Fail.join(', ') || 'aucun'}`);
  console.log(`  Deload repoussé : possible (si tout va bien) à ${r.pushStats.pushable} fins de bloc sur ${r.pushStats.n} ; les autres sont refusées par INV-08`);
  console.log('\nRègles souples (avertissements), sans modulateur (tous profils, incréments et options de calibration) :');
  const dw = Object.keys(r.defaultWarnings);
  if (!dw.length) console.log('  aucun');
  dw.forEach((id) => console.log(`  ${id} × ${r.defaultWarnings[id].count} — ${r.defaultWarnings[id].example}`));
  console.log('\nRègles souples, toutes combinaisons (modulateurs compris) :');
  Object.keys(r.warnings).forEach((id) => console.log(`  ${id} × ${r.warnings[id].count} — ${r.warnings[id].example}`));
  if (!Object.keys(r.warnings).length) console.log('  aucun');
  process.exit(r.hardErrors ? 1 : 0);
}
module.exports = { runAudit };
