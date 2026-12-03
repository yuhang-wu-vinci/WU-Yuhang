// Moteur de référence de la spécification v0.3 (docs/moteur/specification.md).
// Fonctions pures, sans dépendance : utilisable dans Node (require) et dans le navigateur (window.PLEngine).
//
// Implémenté : table RPE et arrondis (§9.1, §9.5), templates 3, 4 et 5 jours (§6.5), vagues RPE et séries
// (§7.3, §7.4), top set et back-offs (§9.2, §9.3), deload (§7.7), single de contrôle (§7.6), semaines de pic
// (§13.1), tentatives (§13.3), renforcement par bloc (§9.7), plans types (§7.5 pour W = 16, §7.6),
// validation en un geste (§10.3, §10.5), prédiction et lissage de l'e1RM (§11.3).
// Pas encore implémenté : planificateur générique (§7.5), lift prioritaire (§6.4), readiness (§10.1),
// fatigue et volume adaptatif (§12), rotation des variantes (§5.6), validateur d'invariants (§2).
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.PLEngine = factory();
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  // ---------- Table RPE de type RTS, indexée par n = reps + (10 − RPE)
  const RPE_TABLE = {
    1: 100, 1.5: 97.8, 2: 95.5, 2.5: 93.9, 3: 92.2, 3.5: 90.7, 4: 89.2, 4.5: 87.8,
    5: 86.3, 5.5: 85.0, 6: 83.7, 6.5: 82.4, 7: 81.1, 7.5: 79.9, 8: 78.6, 8.5: 77.4,
    9: 76.2, 9.5: 75.1, 10: 73.9, 10.5: 72.3, 11: 70.7, 11.5: 69.4, 12: 68.0,
    12.5: 66.7, 13: 65.3, 13.5: 64.0, 14: 62.6, 14.5: 61.3, 15: 60.0,
  };
  function pct(reps, rpe) {
    const n = Math.round((reps + 10 - rpe) * 2) / 2;
    const v = RPE_TABLE[n];
    if (v === undefined) throw new Error('Table RPE : n = ' + n + ' hors table');
    return v / 100;
  }
  // Arrondi au multiple le plus proche de l'incrément, égalité vers le bas (§9.5)
  function roundLoad(x, inc) {
    inc = inc || 2.5;
    const lo = Math.floor(x / inc + 1e-9) * inc;
    const hi = lo + inc;
    return +((x - lo) <= (hi - x) + 1e-9 ? lo : hi).toFixed(2);
  }
  function roundDown(x, inc) {
    inc = inc || 2.5;
    return +(Math.floor(x / inc + 1e-9) * inc).toFixed(2);
  }

  const PI = { deficit: 0, maintenance: 1, surplus: 2 };
  const PHASE_LABEL = { deficit: 'Déficit', maintenance: 'Maintien', surplus: 'Surplus' };
  const ROLE_LABEL = { heavy: 'Lourd', volume: 'Volume', medium: 'Modéré', technique: 'Technique' };

  // ---------- Exercices principaux et ratios a priori (§5.3)
  const EXERCISES = {
    squat: { name: 'Squat compétition', lift: 'squat', ratio: 1 },
    squat_hb: { name: 'Squat high-bar', lift: 'squat', ratio: 0.92 },
    squat_paused: { name: 'Squat pausé 2 s', lift: 'squat', ratio: 0.87 },
    bench: { name: 'Bench compétition', lift: 'bench', ratio: 1 },
    bench_2ct: { name: 'Bench 2ct (pause 2 s)', lift: 'bench', ratio: 0.95 },
    deadlift: { name: 'Deadlift compétition', lift: 'deadlift', ratio: 1 },
    dl_paused: { name: 'Deadlift pausé (sous les genoux)', lift: 'deadlift', ratio: 0.83 },
    dl_deficit: { name: 'Deadlift en déficit', lift: 'deadlift', ratio: 0.92 },
  };

  // ---------- Renforcement (§9.7, §8.1)
  const ACCESSORIES = {
    row_chest: { name: 'Rowing buste appuyé', type: 'compound' },
    row: { name: 'Rowing', type: 'compound' },
    leg_curl: { name: 'Leg curl', type: 'isolation', lower: true },
    hammer: { name: 'Curl marteau', type: 'isolation' },
    lateral: { name: 'Élévations latérales', type: 'light' },
    triceps: { name: 'Triceps', type: 'isolation' },
    rear_delt: { name: 'Oiseau', type: 'light' },
    pullup: { name: 'Tractions', type: 'bodyweight' },
  };
  const ACC_REPS = {
    compound: { ACC: [10, 12], TRANS: [8, 12], INT: [8, 10], REAL: [8, 10] },
    isolation: { ACC: [12, 15], TRANS: [10, 15], INT: [10, 12], REAL: [10, 12] },
    light: { ACC: [15, 20], TRANS: [12, 20], INT: [12, 15], REAL: [12, 15] },
    bodyweight: { ACC: [6, 10], TRANS: [6, 10], INT: [5, 8], REAL: [5, 8] },
  };
  const ACC_SETS = {
    deficit: { ACC: 2, TRANS: 2, INT: 2, REAL: 2, DELOAD: 1 },
    maintenance: { ACC: 3, TRANS: 3, INT: 2, REAL: 2, DELOAD: 2 },
    surplus: { ACC: 3, TRANS: 3, INT: 3, REAL: 2, DELOAD: 2 },
  };

  // ---------- Blocs (§7.2, §7.3) et séries (§7.4) : [déficit, maintien, surplus]
  const BLOCKS = {
    CALIB: { label: 'Calibration', reps: { heavy: 5, volume: 6, medium: 5, technique: 4 } },
    ACC: { label: 'Accumulation', reps: { heavy: 5, volume: 7, medium: 6, technique: 4 }, rpeStart: 7, rpeMax: [8.5, 8.5, 9], tech: 6 },
    TRANS: { label: 'Transmutation', reps: { heavy: 4, volume: 6, medium: 5, technique: 3 }, rpeStart: 7.5, rpeMax: [8.5, 9, 9], tech: 6 },
    INT: { label: 'Intensification', reps: { heavy: 3, volume: 5, medium: 4, technique: 3 }, rpeStart: 7.5, rpeMax: [8.5, 9, 9], tech: 6.5 },
    REAL: { label: 'Réalisation', reps: { heavy: 1, volume: 3, medium: 3, technique: 2 } },
    DELOAD: { label: 'Deload' },
    TAPER: { label: 'Affûtage' },
    COMP: { label: 'Semaine de compétition' },
  };
  const SETS = {
    CALIB: { heavy: [3, 3, 3], volume: [3, 3, 3], medium: [2, 2, 2], technique: [2, 2, 2] },
    ACC: { heavy: [3, 4, 4], volume: [3, 3, 4], medium: [2, 3, 4], technique: [2, 3, 3] },
    TRANS: { heavy: [3, 4, 4], volume: [3, 3, 4], medium: [2, 3, 3], technique: [2, 2, 3] },
    INT: { heavy: [3, 3, 4], volume: [2, 3, 3], medium: [2, 2, 3], technique: [2, 2, 2] },
    REAL: { heavy: [3, 3, 3], volume: [2, 2, 3], medium: [2, 2, 2], technique: [2, 2, 2] },
  };
  // Semaine d'introduction (§7.2) : la prudence vient du RPE cible bas, pas d'un facteur caché.
  // Le RPE affiché correspond donc toujours à la charge, et « plus facile » fait monter l'e1RM.
  const CALIB_RPE = { heavy: 7, volume: 6.5, medium: 6.5, technique: 6 };

  // ---------- Templates prêts à l'emploi (§6.5)
  const TEMPLATES = {
    5: {
      label: '5 jours',
      days: [
        { day: 'Lun', slots: [['squat_hb', 'volume'], ['bench', 'volume']], acc: ['row_chest', 'leg_curl'] },
        { day: 'Mar', slots: [['bench_2ct', 'medium']], acc: ['hammer', 'lateral', 'triceps', 'rear_delt'] },
        { day: 'Mer', slots: [['deadlift', 'heavy'], ['squat_paused', 'technique']], acc: ['row'] },
        { day: 'Jeu', slots: [['bench_2ct', 'technique']], acc: ['pullup', 'hammer', 'lateral', 'triceps'] },
        { day: 'Sam', slots: [['squat', 'heavy'], ['bench', 'heavy'], ['dl_paused', 'technique']], acc: [] },
      ],
    },
    4: {
      label: '4 jours',
      days: [
        { day: 'Lun', slots: [['squat_hb', 'volume'], ['bench', 'volume']], acc: ['row_chest', 'leg_curl'] },
        { day: 'Mar', slots: [['bench_2ct', 'medium']], acc: ['pullup', 'hammer', 'lateral', 'triceps'] },
        { day: 'Jeu', slots: [['deadlift', 'heavy'], ['squat_paused', 'technique']], acc: ['row', 'rear_delt'] },
        { day: 'Sam', slots: [['squat', 'heavy'], ['bench', 'heavy'], ['dl_paused', 'technique']], acc: [] },
      ],
    },
    3: {
      label: '3 jours',
      days: [
        { day: 'Lun', slots: [['squat', 'heavy'], ['bench', 'volume'], ['dl_paused', 'technique']], acc: ['row_chest'] },
        { day: 'Mer', slots: [['deadlift', 'heavy'], ['bench_2ct', 'medium'], ['squat_paused', 'technique']], acc: ['pullup', 'leg_curl'] },
        { day: 'Ven', slots: [['bench', 'heavy'], ['squat_hb', 'volume']], acc: ['triceps', 'lateral', 'hammer'] },
      ],
    },
  };
  // Jours avant la compétition (fixée un samedi) pour chaque jour de semaine
  const DAY_OFFSET = { Lun: 5, Mar: 4, Mer: 3, Jeu: 2, Ven: 1, Sam: 0 };

  // ---------- Vague RPE (§7.3)
  function rpeFor(role, block, k, L, wavePhase) {
    if (block === 'CALIB') return CALIB_RPE[role];
    const b = BLOCKS[block];
    const heavy = Math.max(b.rpeStart, b.rpeMax[PI[wavePhase]] - 0.5 * (L - k));
    if (role === 'heavy') return heavy;
    if (role === 'volume' || role === 'medium') return heavy - 0.5;
    return b.tech + (k <= Math.floor(L / 2) ? 0 : 0.5);
  }
  function setsFor(block, role, phase) {
    return Math.min(4, Math.max(2, SETS[block][role][PI[phase]]));
  }
  function e1rmOf(exId, E) {
    const ex = EXERCISES[exId];
    return E[ex.lift] * ex.ratio;
  }

  // Top set + back-offs (§9.2, §9.3) ; back-off = e1RM du jour × %(reps, RPE − Δ) × (1 − b)
  function topBackoff(e, topReps, topRpe, boReps, boRpe, nBo, opt) {
    const inc = opt.inc, b = opt.buffer;
    const top = roundLoad(e * pct(topReps, topRpe), inc);
    const eDay = top / pct(topReps, topRpe);
    const lines = [{ kind: 'top', n: 1, reps: topReps, rpe: topRpe, load: top }];
    if (nBo > 0) {
      const bo = Math.min(roundLoad(eDay * pct(boReps, boRpe) * (1 - b), inc), top - inc);
      lines.push({ kind: 'backoff', n: nBo, reps: boReps, rpe: boRpe, load: bo });
    }
    return lines;
  }
  function straight(e, n, reps, rpe, opt) {
    return [{ kind: 'straight', n: n, reps: reps, rpe: rpe, load: roundLoad(e * pct(reps, rpe), opt.inc) }];
  }

  // Créneau d'un bloc de charge (CALIB, ACC, TRANS, INT)
  function loadingSlot(exId, role, wk, phase, E, opt) {
    const block = wk.block;
    const e = e1rmOf(exId, E);
    const reps = BLOCKS[block].reps[role];
    const rpe = rpeFor(role, block, wk.k, wk.L, phase);
    const n = setsFor(block, role, phase);
    if (role === 'technique') return straight(e, n, reps, rpe, opt);
    const boRpe = Math.max(6, rpe - opt.delta);
    if (wk.control && role === 'heavy') {
      // Single de contrôle (§7.6) : 1 @ 8, puis les back-offs prévues (reps du bloc @ RPE prévu − Δ)
      return topBackoff(e, 1, 8, reps, boRpe, n - 1, opt).map(function (l) {
        return l.kind === 'top' ? Object.assign({}, l, { kind: 'single', control: true }) : l;
      });
    }
    return topBackoff(e, reps, rpe, reps, boRpe, n - 1, opt);
  }

  // Deload (§7.7) : 2 × max(2 ; reps − 2) à 90 % de la charge prévue la dernière semaine de charge
  function deloadSlot(exId, role, wk, phase, E, opt) {
    const prevReps = BLOCKS[wk.prevBlock].reps[role];
    const prevRpe = rpeFor(role, wk.prevBlock, wk.prevL, wk.prevL, phase);
    const planned = roundLoad(e1rmOf(exId, E) * pct(prevReps, prevRpe), opt.inc);
    return [{ kind: 'deload', n: 2, reps: Math.max(2, prevReps - 2), load: roundLoad(0.9 * planned, opt.inc), planned: planned }];
  }

  // ---------- Tentatives (§13.3)
  function attempts(E, phase, opt) {
    const out = {};
    ['squat', 'bench', 'deadlift'].forEach(function (lift) {
      const bonus = phase === 'deficit' ? 0 : 0.01;
      const pm = E[lift] * (1 + bonus);
      const opener = roundDown((phase === 'deficit' ? 0.90 : 0.91) * pm, opt.inc);
      const second = roundLoad(0.96 * pm, opt.inc);
      const third = roundLoad(pm, opt.inc);
      const mock2 = Math.min(second, roundLoad(E[lift] * pct(1, 9), opt.inc));
      out[lift] = { pm: pm, opener: opener, second: second, third: third, mock2: mock2 };
    });
    return out;
  }

  // ---------- Semaines de pic (Réalisation, Affûtage, Compétition), par template, compétition un samedi
  // Chaque entrée : [exId, rôle affiché, type, paramètres]
  const PEAK = {
    5: {
      R1: { Lun: [['squat', 'volume', 'rvm'], ['bench', 'volume', 'rvm']], Mar: [['bench_2ct', 'medium', 'rvm']], Mer: [['deadlift', 'heavy', 'rsingle', 8], ['squat_paused', 'technique', 'rtech']], Jeu: [['bench', 'technique', 'rtech', 'commandes']], Sam: [['squat', 'heavy', 'rsingle', 8], ['bench', 'heavy', 'rsingle', 8], ['dl_paused', 'technique', 'rtech']] },
      R2: { Lun: [['squat', 'volume', 'rvm'], ['bench', 'volume', 'rvm']], Mar: [['bench_2ct', 'medium', 'rvm']], Mer: [['deadlift', 'medium', 'straight', 2, 2, 7], ['squat_paused', 'technique', 'rtech']], Jeu: [['bench', 'technique', 'rtech', 'commandes']], Sam: [['squat', 'mock', 'mock'], ['bench', 'mock', 'mock'], ['deadlift', 'mock', 'mock']] },
      R3: { Lun: [['squat', 'volume', 'straight', 2, 3, 6.5], ['bench', 'volume', 'rvm']], Mar: [['bench_2ct', 'medium', 'rvm']], Mer: [['deadlift', 'medium', 'straight', 2, 3, 7], ['squat_paused', 'technique', 'rtech']], Jeu: [['bench', 'technique', 'rtech', 'commandes']], Sam: [['squat', 'heavy', 'rlast'], ['bench', 'heavy', 'rlast']] },
      TAPER: { Lun: [['squat', 'volume', 'straight', 2, 2, 6.5], ['bench', 'volume', 'straight', 2, 2, 7]], Mar: [['bench_2ct', 'medium', 'straight', 2, 2, 6.5]], Mer: [['deadlift', 'opener', 'opener']], Jeu: [['bench', 'technique', 'straight', 2, 2, 6]], Sam: [['squat', 'opener', 'opener'], ['bench', 'opener', 'opener']] },
      COMP: { Lun: [['squat', 'technique', 'pctop', 2, 2, 0.80], ['bench', 'technique', 'pctop', 2, 2, 0.85, 'commandes']], Mar: 'rest', Mer: [['squat', 'technique', 'pctop', 1, 2, 0.75], ['bench', 'technique', 'pctop', 2, 1, 0.85, 'commandes'], ['deadlift', 'technique', 'pctop', 1, 2, 0.70, 'optionnel']], Jeu: [['bench', 'technique', 'pctop', 2, 1, 0.75, 'optionnel']], Sam: 'meet' },
    },
    4: {
      R1: { Lun: [['squat', 'volume', 'rvm'], ['bench', 'volume', 'rvm']], Mar: [['bench_2ct', 'medium', 'rvm']], Jeu: [['deadlift', 'heavy', 'rsingle', 8], ['squat_paused', 'technique', 'rtech']], Sam: [['squat', 'heavy', 'rsingle', 8], ['bench', 'heavy', 'rsingle', 8], ['dl_paused', 'technique', 'rtech']] },
      R2: { Lun: [['squat', 'volume', 'rvm'], ['bench', 'volume', 'rvm']], Mar: [['bench_2ct', 'medium', 'rvm']], Jeu: [['deadlift', 'medium', 'straight', 2, 2, 7], ['squat_paused', 'technique', 'rtech']], Sam: [['squat', 'mock', 'mock'], ['bench', 'mock', 'mock'], ['deadlift', 'mock', 'mock']] },
      R3: { Lun: [['squat', 'volume', 'straight', 2, 3, 6.5], ['bench', 'volume', 'rvm']], Mar: [['bench_2ct', 'medium', 'rvm']], Jeu: [['deadlift', 'medium', 'straight', 2, 3, 7], ['squat_paused', 'technique', 'rtech']], Sam: [['squat', 'heavy', 'rlast'], ['bench', 'heavy', 'rlast']] },
      TAPER: { Lun: [['squat', 'volume', 'straight', 2, 2, 6.5], ['bench', 'volume', 'straight', 2, 2, 7]], Mar: [['deadlift', 'opener', 'opener'], ['bench_2ct', 'medium', 'straight', 2, 2, 6.5]], Jeu: [['bench', 'technique', 'straight', 2, 2, 6]], Sam: [['squat', 'opener', 'opener'], ['bench', 'opener', 'opener']] },
      COMP: { Lun: [['squat', 'technique', 'pctop', 2, 2, 0.80], ['bench', 'technique', 'pctop', 2, 2, 0.85, 'commandes']], Mar: [['squat', 'technique', 'pctop', 1, 2, 0.75], ['bench', 'technique', 'pctop', 2, 1, 0.85, 'commandes'], ['deadlift', 'technique', 'pctop', 1, 2, 0.70, 'optionnel']], Jeu: [['bench', 'technique', 'pctop', 2, 1, 0.75, 'optionnel']], Sam: 'meet' },
    },
    3: {
      R1: { Lun: [['squat', 'heavy', 'rsingle', 8], ['bench', 'volume', 'rvm'], ['dl_paused', 'technique', 'rtech']], Mer: [['deadlift', 'heavy', 'rsingle', 8], ['bench_2ct', 'medium', 'rvm'], ['squat_paused', 'technique', 'rtech']], Ven: [['bench', 'heavy', 'rsingle', 8], ['squat', 'volume', 'rvm']] },
      R2: { Lun: [['squat', 'medium', 'straight', 2, 2, 7], ['bench', 'volume', 'rvm'], ['dl_paused', 'technique', 'rtech']], Mer: [['deadlift', 'medium', 'straight', 2, 2, 7], ['bench_2ct', 'medium', 'rvm'], ['squat_paused', 'technique', 'rtech']], Ven: [['squat', 'mock', 'mock'], ['bench', 'mock', 'mock'], ['deadlift', 'mock', 'mock']] },
      R3: { Lun: [['squat', 'volume', 'straight', 2, 3, 6.5], ['bench', 'volume', 'rvm']], Mer: [['deadlift', 'medium', 'straight', 2, 3, 7], ['bench_2ct', 'medium', 'rvm'], ['squat_paused', 'technique', 'rtech']], Ven: [['squat', 'heavy', 'rlast'], ['bench', 'heavy', 'rlast']] },
      TAPER: { Lun: [['squat', 'volume', 'straight', 2, 2, 6.5], ['bench', 'volume', 'straight', 2, 2, 7]], Mer: [['deadlift', 'opener', 'opener'], ['bench_2ct', 'medium', 'straight', 2, 2, 6.5]], Ven: [['squat', 'opener', 'opener'], ['bench', 'opener', 'opener']] },
      COMP: { Lun: [['squat', 'technique', 'pctop', 2, 2, 0.80], ['bench', 'technique', 'pctop', 2, 2, 0.85, 'commandes']], Mer: [['squat', 'technique', 'pctop', 1, 2, 0.75], ['bench', 'technique', 'pctop', 2, 1, 0.85, 'commandes'], ['deadlift', 'technique', 'pctop', 1, 2, 0.70, 'optionnel']], Ven: 'rest', Sam: 'meet' },
    },
  };
  const PEAK_WEEKS_BEFORE = { R1: 4, R2: 3, R3: 2, TAPER: 1, COMP: 0 };

  function peakSlot(entry, peak, phase, E, opt) {
    const exId = entry[0], role = entry[1], type = entry[2];
    const e = e1rmOf(exId, E);
    const lift = EXERCISES[exId].lift;
    const att = attempts(E, phase, opt)[lift];
    let lines, note = null;
    if (type === 'rvm') lines = topBackoff(e, 3, 7, 3, 6, setsFor('REAL', role, phase) - 1, opt);
    else if (type === 'rtech') { lines = straight(e, setsFor('REAL', 'technique', phase), 2, 6, opt); if (entry[3]) note = entry[3]; }
    else if (type === 'rsingle') lines = topBackoff(e, 1, entry[3], 3, 7, setsFor('REAL', 'heavy', phase) - 1, opt).map(singleKind);
    else if (type === 'rlast') lines = topBackoff(e, 1, 8.5, 3, 7, 1, opt).map(singleKind);
    else if (type === 'straight') lines = straight(e, entry[3], entry[4], entry[5], opt);
    else if (type === 'mock') lines = [{ kind: 'mock', n: 1, reps: 1, load: att.opener, second: att.mock2 }];
    else if (type === 'opener') lines = [{ kind: 'opener', n: 1, reps: 1, load: att.opener }, { kind: 'backoff', n: 1, reps: 2, load: roundLoad(att.opener * 0.9, opt.inc), pctLabel: '−10 %' }];
    else if (type === 'pctop') { lines = [{ kind: 'pct', n: entry[3], reps: entry[4], pct: entry[5], load: roundLoad(att.opener * entry[5], opt.inc) }]; if (entry[6]) note = entry[6]; }
    return { exId: exId, name: EXERCISES[exId].name, lift: lift, role: role, lines: lines, note: note };
  }
  function singleKind(l) { return l.kind === 'top' ? Object.assign({}, l, { kind: 'single' }) : l; }

  // ---------- Plans (§7.5 pour W = 16, §7.6 pour les cycles off-season)
  function buildPlan(o) {
    const weeks = [];
    function push(block, L, extra) { for (let k = 1; k <= L; k++) weeks.push(Object.assign({ block: block, k: k, L: L }, extra || {}, { control: !!(extra && extra.controlLast && k === L) })); }
    function deload(prevBlock, prevL, extra) { weeks.push(Object.assign({ block: 'DELOAD', k: 1, L: 1, prevBlock: prevBlock, prevL: prevL }, extra || {})); }
    if (o.calib) push('CALIB', 1);
    if (o.goal === 'offseason') {
      const accL = { deficit: 3, maintenance: 4, surplus: 5 }[o.phase] + (o.level === 'intermediate' && o.phase !== 'deficit' ? 1 : 0);
      const intL = { deficit: 3, maintenance: 4, surplus: 4 }[o.phase];
      push('ACC', accL); deload('ACC', accL);
      push('INT', intL, { controlLast: true }); deload('INT', intL, { cycleReview: true });
    } else {
      if (o.phase === 'surplus') { push('ACC', 5); deload('ACC', 5); push('TRANS', 3); push('INT', 2); }
      else { push('ACC', 3); deload('ACC', 3); push('TRANS', 3); deload('TRANS', 3); push('INT', 3); }
      ['R1', 'R2', 'R3'].forEach(function (p, i) { weeks.push({ block: 'REAL', k: i + 1, L: 3, peak: p }); });
      weeks.push({ block: 'TAPER', k: 1, L: 1, peak: 'TAPER' });
      weeks.push({ block: 'COMP', k: 1, L: 1, peak: 'COMP' });
    }
    // Mode calibration (§10.5) : ressenti obligatoire et α = 0,6 sur les 2 premières semaines de charge
    if (o.calib || o.newAthlete) {
      let c = 0;
      weeks.forEach(function (w) { if (c < 2 && (w.block === 'CALIB' || isLoadingWeek(w))) { w.calib = true; c++; } });
    }
    return weeks;
  }

  function accessoryFor(accId, wk, phase, dayOffset) {
    const a = ACCESSORIES[accId];
    if (wk.block === 'DELOAD') {
      const r = a.type === 'bodyweight' ? 5 : ACC_REPS[a.type].ACC[0];
      return { accId: accId, name: a.name, sets: ACC_SETS[phase].DELOAD, reps: [r, r], rir: '3–4' };
    }
    if (wk.block === 'COMP') return null;
    if (wk.block === 'TAPER') {
      // §13.1 et INV-11 : haut du corps seulement, 1 série, rien à partir de J-7
      if (a.lower || dayOffset <= 7) return null;
      return { accId: accId, name: a.name, sets: 1, reps: ACC_REPS[a.type].REAL, rir: '2–3' };
    }
    const bk = wk.block === 'CALIB' ? 'ACC' : wk.block;
    return { accId: accId, name: a.name, sets: wk.block === 'CALIB' ? 2 : ACC_SETS[phase][bk], reps: ACC_REPS[a.type][bk], rir: bk === 'REAL' ? '2–3' : '1–2' };
  }

  // ---------- Génération d'une semaine
  function weekSessions(o) {
    const opt = Object.assign({ inc: 2.5, buffer: 0.02, delta: 1 }, o.opt || {});
    const wk = o.plan[o.w];
    const tpl = TEMPLATES[o.tpl];
    if (wk.peak) {
      const sched = PEAK[o.tpl][wk.peak];
      const weeksBefore = PEAK_WEEKS_BEFORE[wk.peak];
      const days = Object.keys(DAY_OFFSET).filter(function (d) { return sched[d] !== undefined; });
      return days.map(function (d) {
        const dayOffset = 7 * weeksBefore + DAY_OFFSET[d];
        const s = sched[d];
        if (s === 'rest' || s === 'meet') return { day: d, j: dayOffset, special: s, items: [], acc: [] };
        const items = s.map(function (en) { return peakSlot(en, wk.peak, o.phase, o.E, opt); });
        const tday = tpl.days.find(function (x) { return x.day === d; });
        const isMock = items.some(function (it) { return it.role === 'mock'; });
        const acc = (tday && !isMock && wk.peak !== 'COMP')
          ? tday.acc.map(function (a) { return accessoryFor(a, wk, o.phase, dayOffset); }).filter(Boolean) : [];
        return { day: d, j: dayOffset, items: items, acc: acc };
      });
    }
    return tpl.days.map(function (d) {
      const items = d.slots.map(function (sl) {
        const exId = sl[0], role = sl[1];
        const lines = wk.block === 'DELOAD' ? deloadSlot(exId, role, wk, o.phase, o.E, opt) : loadingSlot(exId, role, wk, o.phase, o.E, opt);
        return { exId: exId, name: EXERCISES[exId].name, lift: EXERCISES[exId].lift, role: role, lines: lines };
      });
      const acc = d.acc.map(function (a) { return accessoryFor(a, wk, o.phase, 99); }).filter(Boolean);
      return { day: d.day, items: items, acc: acc };
    });
  }

  function weeklySets(sessions) {
    const v = { squat: 0, bench: 0, deadlift: 0 };
    sessions.forEach(function (s) {
      s.items.forEach(function (it) { it.lines.forEach(function (l) { v[it.lift] += l.n; }); });
    });
    return v;
  }

  // ---------- Validation en un geste (§10.5) et mise à jour de l'e1RM (§11.3)
  // status : 'as_planned' | 'easier' | 'harder' | 'failed'
  function implicitRpe(status, target) {
    if (status === 'easier') return Math.max(5, target - 1);
    if (status === 'harder') return Math.min(10, target + 1);
    if (status === 'failed') return 10;
    return target;
  }
  function observeTopSet(line, status, repsDone) {
    const reps = status === 'failed' ? Math.max(1, repsDone == null ? line.reps - 1 : repsDone) : line.reps;
    const rpe = implicitRpe(status, line.rpe);
    return { status: status, reps: reps, rpe: rpe, e1rm: line.load / pct(reps, rpe) };
  }
  // Back-offs recalculées depuis le top set réel (§9.3), avec les règles du §10.3
  function backoffAfter(topLine, boLine, obs, opt) {
    opt = Object.assign({ inc: 2.5, buffer: 0.02 }, opt || {});
    const minus10 = roundLoad(topLine.load * 0.9, opt.inc);
    // Règle 5 : échec → arrêt de l'exercice, ou 1 back-off à −10 % au choix
    if (obs.status === 'failed') return Object.assign({}, boLine, { n: 1, load: minus10, rule: 5, optional: true });
    // Règle 3 : RPE ≥ 9,5 alors que la cible était ≤ 8,5 → une seule back-off à −10 %
    if (obs.rpe >= 9.5 && topLine.rpe <= 8.5) return Object.assign({}, boLine, { n: 1, load: minus10, rule: 3 });
    const load = Math.min(roundLoad(obs.e1rm * pct(boLine.reps, boLine.rpe) * (1 - opt.buffer), opt.inc), topLine.load - opt.inc);
    // Règle 2 : RPE ≥ cible + 1 → une back-off de moins (au moins 1). Règle 4 : jamais de série en plus.
    const fewer = obs.rpe >= topLine.rpe + 1;
    return Object.assign({}, boLine, { n: fewer ? Math.max(1, boLine.n - 1) : boLine.n, load: load, rule: fewer ? 2 : obs.rpe <= topLine.rpe - 1 ? 4 : 1 });
  }
  const ALPHA = { standard: 0.4, control: 0.6, calib: 0.6, heavySingle: 0.8, outlier: 0.15 };
  // « Comme prévu » confirme la prédiction : l'e1RM ne bouge pas. Sinon, lissage exponentiel.
  function updateE1rm(current, obsE1rm, status, kind) {
    if (status === 'as_planned') return { value: current, alpha: 0, deviation: 0 };
    let a = kind === 'control' ? ALPHA.control : kind === 'calib' ? ALPHA.calib : ALPHA.standard;
    const dev = (obsE1rm - current) / current;
    if (Math.abs(dev) > 0.08) a = ALPHA.outlier; // écart > 8 % : confirmation demandée (§11.3)
    return { value: current + a * (obsE1rm - current), alpha: a, deviation: dev };
  }
  // Progression par défaut : dérive hebdomadaire attendue (§11.3), appliquée aux semaines de charge
  const DRIFT = {
    intermediate: { deficit: 0, maintenance: 0.002, surplus: 0.003 },
    advanced: { deficit: 0, maintenance: 0.001, surplus: 0.0015 },
    elite: { deficit: 0, maintenance: 0.0005, surplus: 0.001 },
  };
  function isLoadingWeek(wk) { return ['ACC', 'TRANS', 'INT'].indexOf(wk.block) >= 0; }
  function predictNextWeek(E, nextWeek, level, phase) {
    if (!nextWeek || !isLoadingWeek(nextWeek)) return Object.assign({}, E);
    const g = DRIFT[level][phase];
    return { squat: E.squat * (1 + g), bench: E.bench * (1 + g), deadlift: E.deadlift * (1 + g) };
  }

  return {
    RPE_TABLE: RPE_TABLE, pct: pct, roundLoad: roundLoad, roundDown: roundDown,
    PHASE_LABEL: PHASE_LABEL, ROLE_LABEL: ROLE_LABEL, EXERCISES: EXERCISES, ACCESSORIES: ACCESSORIES,
    BLOCKS: BLOCKS, SETS: SETS, TEMPLATES: TEMPLATES, ACC_REPS: ACC_REPS, ACC_SETS: ACC_SETS,
    rpeFor: rpeFor, setsFor: setsFor, e1rmOf: e1rmOf, attempts: attempts, buildPlan: buildPlan,
    weekSessions: weekSessions, weeklySets: weeklySets, loadingSlot: loadingSlot, deloadSlot: deloadSlot,
    implicitRpe: implicitRpe, observeTopSet: observeTopSet, backoffAfter: backoffAfter,
    updateE1rm: updateE1rm, predictNextWeek: predictNextWeek, isLoadingWeek: isLoadingWeek,
    DRIFT: DRIFT, ALPHA: ALPHA,
  };
});
