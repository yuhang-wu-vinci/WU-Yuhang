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
      // Chaque bloc de charge finit à son plafond (§7.3)
      pl.forEach((w, i) => {
        if (!P.isLoadingWeek(w) || w.k !== w.L) return;
        const r = P.rpeFor('heavy', w.block, w.k, w.L, phase);
        if (r !== P.rpeMaxFor(w.block, phase)) fail(`${tag} : ${w.block} finit à RPE ${r}`);
      });
    }))));
    check('PLAN', 'Structure des plans : durée, calibration, introduction, single de contrôle, bilan, fin de bloc au plafond', n, f, ex);
  }

  // ---------- 3. Même créneau, même charge, quel que soit le template (§6.5)
  {
    let n = 0, f = 0, ex = null;
    const E = PROFILES[1].E;
    PHASES.forEach((phase) => [['ACC', 3], ['ACC', 5], ['TRANS', 3], ['INT', 3], ['INT', 4]].forEach(([block, L]) => {
      for (let k = 1; k <= L; k++) {
        const plan = [{ block, k, L, control: block === 'INT' && k === L }];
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
      const ok = a.opener < a.second && a.second < a.third && a.opener <= 0.93 * a.pm + 1e-9 && a.opener >= 0.90 * a.pm - inc - 1e-9 &&
        a.mock2 <= a.second && Math.abs(a.third - a.pm) <= inc / 2 + 1e-9;
      if (!ok) { f++; if (!ex) ex = `${phase} e1RM ${e} incrément ${inc} : ${JSON.stringify(a)}`; }
    }));
    check('TENTATIVES', 'Tentatives : ouverture < 2e < 3e, ouverture entre 90 et 93 % du PM, mock ≤ 2e, 3e ≈ PM', n, f, ex);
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
    PHASES.forEach((phase) => TPLS.forEach((tpl) => [['ACC', 3], ['ACC', 5], ['ACC', 6], ['TRANS', 3], ['INT', 3], ['INT', 4]].forEach(([block, L]) => {
      const aggrs = phase === 'deficit' ? [false, true] : [false];
      P.LIFTS.forEach((lift) => OFFSETS.forEach((off) => aggrs.forEach((aggressive) => {
        n++;
        const base = { aggressive, volumeOffset: { squat: off, bench: off, deadlift: off } };
        const wk = (mods) => P.weeklySets(P.weekSessions({ plan: [{ block, k: 1, L }], w: 0, tpl, phase, E, mods }))[lift];
        const without = wk(base), withP = wk(Object.assign({ priorityLift: lift }, base));
        // Plafond atteint partout : tous les créneaux du lift sont déjà à 4 séries
        const items = P.weekSessions({ plan: [{ block, k: 1, L }], w: 0, tpl, phase, E, mods: base }).flatMap((s) => s.items).filter((it) => it.lift === lift);
        const full = items.every((it) => it.lines.reduce((a, l) => a + l.n, 0) >= 4);
        if (withP - without !== (full ? 0 : 1)) { f++; if (!ex) ex = `${phase} ${tpl} j ${block}${L} ${lift} offset ${off}${aggressive ? ' agressif' : ''} : ${without} → ${withP}`; }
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

  out.ms = Date.now() - t0;
  out.hardErrors = Object.values(out.errors).reduce((a, b) => a + b.count, 0) + out.checks.reduce((a, c) => a + c.failures, 0);
  return out;
}

if (require.main === module) {
  const r = runAudit();
  console.log(`Plans validés : ${r.plans} (${(r.ms / 1000).toFixed(1)} s)`);
  console.log('\nRègles dures (§2) :');
  ['INV-01', 'INV-02', 'INV-04', 'INV-05', 'INV-06', 'INV-07', 'INV-08', 'INV-09', 'INV-10', 'INV-11', 'INV-12', '48H'].forEach((id) => {
    const e = r.errors[id];
    console.log(`  ${id.padEnd(7)} ${e ? 'ÉCHEC × ' + e.count + ' — ' + e.example : 'OK'}`);
  });
  Object.keys(r.errors).filter((id) => !/^INV-|^48H$/.test(id)).forEach((id) => console.log(`  ${id} ÉCHEC × ${r.errors[id].count} — ${r.errors[id].example}`));
  console.log('\nContrôles de cohérence :');
  r.checks.forEach((c) => console.log(`  ${c.id.padEnd(15)} ${c.failures ? 'ÉCHEC × ' + c.failures + ' / ' + c.n + ' — ' + c.example : 'OK (' + c.n + ')'} · ${c.label}`));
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
