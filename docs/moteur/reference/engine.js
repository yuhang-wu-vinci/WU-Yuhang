// Moteur de référence de la spécification v0.4 (docs/moteur/specification.md).
// Fonctions pures, sans dépendance : utilisable dans Node (require) et dans le navigateur (window.PLEngine).
//
// Implémenté : table RPE et arrondis (§9.1, §9.5), templates 3, 4 et 5 jours (§6.5), vagues RPE et séries
// (§7.3, §7.4) avec leurs modulateurs (lift prioritaire §6.4, déficit agressif §8.2, volume adaptatif §12.3),
// top set et back-offs (§9.2, §9.3), deload (§7.7), single de contrôle (§7.6), semaines de pic (§13.1),
// tentatives (§13.3), renforcement par bloc (§9.7), plans types (§7.5 pour W = 16, §7.6),
// validation en un geste (§10.3, §10.5), prédiction, lissage et tendance de l'e1RM (§11.3),
// vitesse de progression attendue, apprise par lift, et projections (§11.7), bilan de cycle (§12.3),
// validateur d'invariants (§2).
// Pas encore implémenté : planificateur générique (§7.5), readiness (§10.1), signaux de fatigue de la semaine
// (§12.2), rotation des variantes (§5.6).
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.PLEngine = factory();
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  const LIFTS = ['squat', 'bench', 'deadlift'];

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
  // Arrondi vers le bas : pour toute charge soumise à un plafond (§9.5)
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

  // ---------- Renforcement (§9.7, §8.1). assoc : renforcement associé au lift prioritaire (§6.4)
  const ACCESSORIES = {
    row_chest: { name: 'Rowing buste appuyé', type: 'compound' },
    row: { name: 'Rowing', type: 'compound' },
    leg_curl: { name: 'Leg curl', type: 'isolation', lower: true, assoc: 'deadlift' },
    hammer: { name: 'Curl marteau', type: 'isolation' },
    lateral: { name: 'Élévations latérales', type: 'light' },
    triceps: { name: 'Triceps', type: 'isolation', assoc: 'bench' },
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
  // Jours avant la compétition (fixée un samedi) pour chaque jour de semaine, et rang dans la semaine
  const DAY_OFFSET = { Lun: 5, Mar: 4, Mer: 3, Jeu: 2, Ven: 1, Sam: 0 };
  const DAY_INDEX = { Lun: 0, Mar: 1, Mer: 2, Jeu: 3, Ven: 4, Sam: 5, Dim: 6 };

  // ---------- Modulateurs de séries et de RPE (§7.4) : lift prioritaire, déficit agressif, volume adaptatif
  // mods = { priorityLift, aggressive, volumeOffset: { lift: −1 | 0 | 1 }, rpeBonus: { lift: 0 | 0,5 } }
  // Le volume adaptatif agit sur les créneaux Volume et Modéré du lift ; un lift qui n'en a pas (le deadlift dans
  // les trois templates) le reçoit sur ses créneaux Technique. Jamais sur le Lourd.
  function adaptiveRoles(tplId) {
    const out = {};
    LIFTS.forEach(function (l) {
      const has = TEMPLATES[tplId].days.some(function (d) {
        return d.slots.some(function (sl) { return EXERCISES[sl[0]].lift === l && (sl[1] === 'volume' || sl[1] === 'medium'); });
      });
      out[l] = has ? ['volume', 'medium'] : ['technique'];
    });
    return out;
  }
  function liftMods(mods, lift) {
    mods = mods || {};
    return {
      priority: mods.priorityLift === lift,
      aggressive: !!mods.aggressive,
      offset: (mods.volumeOffset && mods.volumeOffset[lift]) || 0,
      offsetRoles: mods.offsetRoles ? mods.offsetRoles[lift] : ['volume', 'medium'],
      rpeBonus: (mods.rpeBonus && mods.rpeBonus[lift]) || 0,
    };
  }
  function isModulated(block) { return block === 'ACC' || block === 'TRANS' || block === 'INT'; }

  // ---------- Vague RPE (§7.3)
  function rpeMaxFor(block, wavePhase, m) {
    let x = BLOCKS[block].rpeMax[PI[wavePhase]];
    if (m && m.aggressive) x -= 0.5;                 // déficit agressif (§8.2)
    if (m && m.rpeBonus) x += m.rpeBonus;            // déficit sous l'attendu (§12.3)
    return Math.min(9, x);                           // INV-04
  }
  function rpeFor(role, block, k, L, wavePhase, m) {
    if (block === 'CALIB') return CALIB_RPE[role];
    const b = BLOCKS[block];
    const heavy = Math.max(b.rpeStart, rpeMaxFor(block, wavePhase, m) - 0.5 * (L - k));
    if (role === 'heavy') return heavy;
    if (role === 'volume' || role === 'medium') return heavy - 0.5;
    return b.tech + (k <= Math.floor(L / 2) ? 0 : 0.5);
  }
  function setsFor(block, role, phase, m) {
    let n = SETS[block][role][PI[phase]];
    if (m && isModulated(block)) {
      if (role === 'heavy' && m.priority) n += 1;
      if (m.offset && (m.offsetRoles || ['volume', 'medium']).indexOf(role) >= 0) n += m.offset;
      if (m.aggressive && (role === 'volume' || role === 'medium')) n -= 1;
    }
    return Math.min(4, Math.max(2, n));              // INV-01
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

  // Créneau d'un bloc de charge (CALIB, ACC, TRANS, INT). La vague suit la phase figée au début du bloc (§7.3).
  function loadingSlot(exId, role, wk, phase, E, opt, mods) {
    const block = wk.block;
    const m = liftMods(mods, EXERCISES[exId].lift);
    const e = e1rmOf(exId, E);
    const reps = BLOCKS[block].reps[role];
    const rpe = rpeFor(role, block, wk.k, wk.L, wk.wavePhase || phase, m);
    const n = setsFor(block, role, phase, m);
    if (role === 'technique') return straight(e, n, reps, rpe, opt);
    const boRpe = Math.max(6, rpe - (m.aggressive ? 1.5 : opt.delta));
    if (wk.control && role === 'heavy') {
      // Single de contrôle (§7.6) : 1 @ 8, puis les back-offs prévues (reps du bloc @ RPE prévu − Δ)
      return topBackoff(e, 1, 8, reps, boRpe, n - 1, opt).map(function (l) {
        return l.kind === 'top' ? Object.assign({}, l, { kind: 'single', control: true }) : l;
      });
    }
    return topBackoff(e, reps, rpe, reps, boRpe, n - 1, opt);
  }

  // Deload (§7.7) : 2 × max(2 ; reps − 2) à 90 % de la charge prévue la dernière semaine de charge
  function deloadSlot(exId, role, wk, phase, E, opt, mods) {
    const m = liftMods(mods, EXERCISES[exId].lift);
    const prevReps = BLOCKS[wk.prevBlock].reps[role];
    const prevRpe = rpeFor(role, wk.prevBlock, wk.prevL, wk.prevL, wk.wavePhase || phase, m);
    const planned = roundLoad(e1rmOf(exId, E) * pct(prevReps, prevRpe), opt.inc);
    return [{ kind: 'deload', n: 2, reps: Math.max(2, prevReps - 2), load: roundLoad(0.9 * planned, opt.inc), planned: planned }];
  }

  // ---------- Tentatives (§13.3)
  function attempts(E, phase, opt) {
    const out = {};
    LIFTS.forEach(function (lift) {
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
    // Semaine de compétition : « rien au-dessus de 85 % de l'ouverture » (INV-10) est un plafond → arrondi vers le bas
    else if (type === 'pctop') { lines = [{ kind: 'pct', n: entry[3], reps: entry[4], pct: entry[5], load: roundDown(att.opener * entry[5], opt.inc) }]; if (entry[6]) note = entry[6]; }
    return { exId: exId, name: EXERCISES[exId].name, lift: lift, role: role, lines: lines, note: note };
  }
  function singleKind(l) { return l.kind === 'top' ? Object.assign({}, l, { kind: 'single' }) : l; }

  // ---------- Plans (§7.5 pour W = 16, §7.6 pour les cycles off-season)
  function buildPlan(o) {
    const weeks = [];
    function push(block, L, extra) { for (let k = 1; k <= L; k++) weeks.push(Object.assign({ block: block, k: k, L: L }, extra || {}, { control: !!(extra && extra.controlLast && k === L) })); }
    function deload(prevBlock, prevL, extra) { weeks.push(Object.assign({ block: 'DELOAD', k: 1, L: 1, prevBlock: prevBlock, prevL: prevL }, extra || {})); }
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
    // Semaine d'introduction (§7.2) : elle remplace la 1re semaine du 1er bloc de charge, sans allonger le plan.
    // La vague du bloc ne change pas : il reprend à sa semaine 2.
    if (o.calib) {
      const i = weeks.findIndex(isLoadingWeek);
      weeks[i] = { block: 'CALIB', k: 1, L: 1, replaces: weeks[i].block };
    }
    // Mode calibration (§10.5) : le ressenti pèse plus (α = 0,6) sur les 2 premières semaines de charge
    if (o.calib || o.newAthlete) {
      let c = 0;
      weeks.forEach(function (w) { if (c < 2 && (w.block === 'CALIB' || isLoadingWeek(w))) { w.calib = true; c++; } });
    }
    return weeks;
  }

  function accessoryFor(accId, wk, phase, dayOffset, mods) {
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
    let sets = wk.block === 'CALIB' ? 2 : ACC_SETS[phase][bk];
    // Lift prioritaire (§6.4) : +1 série sur son renforcement associé, dans la limite de 3 (INV-02)
    if (mods && a.assoc && mods.priorityLift === a.assoc) sets = Math.min(3, sets + 1);
    return { accId: accId, name: a.name, sets: sets, reps: ACC_REPS[a.type][bk], rir: bk === 'REAL' ? '2–3' : '1–2' };
  }

  // ---------- Génération d'une semaine
  function weekSessions(o) {
    const opt = Object.assign({ inc: 2.5, buffer: 0.02, delta: 1 }, o.opt || {});
    const wk = o.plan[o.w];
    const tpl = TEMPLATES[o.tpl];
    const mods = Object.assign({}, o.mods || {}, { offsetRoles: adaptiveRoles(o.tpl) });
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
          ? tday.acc.map(function (a) { return accessoryFor(a, wk, o.phase, dayOffset, mods); }).filter(Boolean) : [];
        return { day: d, j: dayOffset, items: items, acc: acc };
      });
    }
    return tpl.days.map(function (d) {
      const items = d.slots.map(function (sl) {
        const exId = sl[0], role = sl[1];
        const lines = wk.block === 'DELOAD' ? deloadSlot(exId, role, wk, o.phase, o.E, opt, mods) : loadingSlot(exId, role, wk, o.phase, o.E, opt, mods);
        return { exId: exId, name: EXERCISES[exId].name, lift: EXERCISES[exId].lift, role: role, lines: lines };
      });
      const acc = d.acc.map(function (a) { return accessoryFor(a, wk, o.phase, 99, mods); }).filter(Boolean);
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

  // Lissage (§11.3). « Comme prévu » confirme la prédiction : l'e1RM ne bouge pas.
  // Tendance : deux validations de suite dans le même sens sur un lift → α = 0,6 (un écart systématique, pas du bruit).
  const ALPHA = { standard: 0.4, trend: 0.6, control: 0.6, calib: 0.6, heavySingle: 0.8, outlier: 0.15, outlierConfirmed: 0.4 };
  function direction(status) { return status === 'easier' ? 1 : status === 'harder' || status === 'failed' ? -1 : 0; }
  function updateE1rm(current, obsE1rm, status, kind, prevStatus) {
    if (status === 'as_planned') return { value: current, alpha: 0, deviation: 0, trend: false };
    let a = kind === 'heavySingle' ? ALPHA.heavySingle : kind === 'control' ? ALPHA.control : kind === 'calib' ? ALPHA.calib : ALPHA.standard;
    const trend = prevStatus != null && direction(prevStatus) !== 0 && direction(prevStatus) === direction(status);
    if (trend) a = Math.max(a, ALPHA.trend);
    const dev = (obsE1rm - current) / current;
    // Écart > 8 % : confirmation demandée (erreur de saisie ?). Confirmé par la validation précédente → 0,4
    if (Math.abs(dev) > 0.08) a = trend ? ALPHA.outlierConfirmed : ALPHA.outlier;
    return { value: current + a * (obsE1rm - current), alpha: a, deviation: dev, trend: trend };
  }
  // Rappel (§10.5) : 6 top sets de suite « comme prévu » sur un lift → l'app rappelle à quoi servent les boutons
  const NUDGE_STREAK = 6;
  function needsFeedbackNudge(statuses) {
    if (statuses.length < NUDGE_STREAK) return false;
    return statuses.slice(-NUDGE_STREAK).every(function (s) { return s === 'as_planned'; });
  }

  // ---------- Vitesse de progression (§11.3, §11.7)
  // g : progression par défaut de l'e1RM, par semaine de charge (ACC, TRANS, INT). Une seule source pour toute la spec :
  // prédiction de la semaine, progression attendue d'un bloc ou d'un cycle, bilans et projections.
  const DRIFT = {
    intermediate: { deficit: 0.001, maintenance: 0.002, surplus: 0.0025 },
    advanced: { deficit: 0.0005, maintenance: 0.001, surplus: 0.0015 },
    elite: { deficit: 0, maintenance: 0.0003, surplus: 0.0005 },
  };
  // ctx : { aggressive : déficit agressif (§8.2) → 0 ; multiplier : facteur appris de l'athlète pour ce lift }
  function driftFor(level, phase, ctx) {
    if (ctx && ctx.aggressive) return 0;
    const m = ctx && ctx.multiplier != null ? ctx.multiplier : 1;
    return DRIFT[level][phase] * m;
  }
  function isLoadingWeek(wk) { return ['ACC', 'TRANS', 'INT'].indexOf(wk.block) >= 0; }
  // ctx : { aggressive, multiplier: { squat, bench, deadlift } }
  function predictNextWeek(E, nextWeek, level, phase, ctx) {
    if (!nextWeek || !isLoadingWeek(nextWeek)) return Object.assign({}, E);
    const out = {};
    LIFTS.forEach(function (l) {
      const m = ctx && ctx.multiplier && ctx.multiplier[l] != null ? ctx.multiplier[l] : 1;
      out[l] = E[l] * (1 + driftFor(level, phase, { aggressive: ctx && ctx.aggressive, multiplier: m }));
    });
    return out;
  }
  // Part des semaines de charge dans un cycle off-season (§7.6)
  function cycleShape(level, phase) {
    const pl = buildPlan({ goal: 'offseason', phase: phase, level: level });
    return { weeks: pl.length, loading: pl.filter(isLoadingWeek).length };
  }
  // Progression attendue sur n semaines de charge
  function expectedGain(level, phase, loadingWeeks, ctx) {
    return Math.pow(1 + driftFor(level, phase, ctx), loadingWeeks) - 1;
  }
  // Progression attendue sur un an de cycles off-season dans la même phase
  function expectedPerYear(level, phase, ctx) {
    const c = cycleShape(level, phase);
    return expectedGain(level, phase, 52 * c.loading / c.weeks, ctx);
  }
  // Projection (§11.7) : e1RM attendu après N semaines de cycles off-season, avec la fourchette
  // des athlètes qui progressent 2 fois moins ou 1,5 fois plus vite que l'attendu.
  const BAND = { low: 0.5, high: 1.5 };
  function projection(E, o) {
    const c = cycleShape(o.level, o.phase);
    const n = o.weeks * c.loading / c.weeks;
    const out = {};
    LIFTS.forEach(function (l) {
      const m = o.multiplier && o.multiplier[l] != null ? o.multiplier[l] : 1;
      const g = driftFor(o.level, o.phase, { aggressive: o.aggressive, multiplier: m });
      out[l] = { low: E[l] * Math.pow(1 + BAND.low * g, n), mid: E[l] * Math.pow(1 + g, n), high: E[l] * Math.pow(1 + BAND.high * g, n) };
    });
    return out;
  }

  // ---------- Bilan de cycle (§12.3, §11.3) : volume adaptatif et apprentissage de la vitesse
  // La progression se mesure d'un single de contrôle au suivant (fin d'INT) : deux points pris au même moment
  // du cycle, donc avec la même fatigue. À l'intérieur d'un bloc, la fatigue accumulée masque la progression.
  const LEARN = { weight: 0.5, min: 0, max: 2, minLoadingWeeks: 4, minSignals: 2 };
  const REVIEW = { minTolerance: 0.005, fatigueHigh: 1 / 3 };
  function reviewThreshold(expected) { return expected - Math.max(REVIEW.minTolerance, expected / 2); }
  // o : { E0, E1 (e1RM au single de contrôle précédent, ou de départ, et à celui de ce cycle),
  //       loadingWeeks (prédictions appliquées entre les deux), level, phase, aggressive,
  //       fatigueIndex (nombre ou { lift }), signals ({ lift : nombre de « plus facile » et « plus dur » du cycle }),
  //       state : { multiplier, volumeOffset, rpeBonus } }
  function cycleReview(o) {
    const st = o.state || {};
    const out = { multiplier: {}, volumeOffset: {}, rpeBonus: {}, lifts: {} };
    LIFTS.forEach(function (l) {
      const gDefault = driftFor(o.level, o.phase, { aggressive: o.aggressive });
      const expected = Math.pow(1 + gDefault, o.loadingWeeks) - 1;
      const dE = o.E1[l] / o.E0[l] - 1;
      const below = dE < reviewThreshold(expected);
      const fi = typeof o.fatigueIndex === 'number' ? o.fatigueIndex : (o.fatigueIndex && o.fatigueIndex[l]) || 0;
      const high = fi >= REVIEW.fatigueHigh;
      let off = (st.volumeOffset && st.volumeOffset[l]) || 0;
      let bonus = o.phase === 'deficit' ? (st.rpeBonus && st.rpeBonus[l]) || 0 : 0;
      let decision = 'keep';
      if (!below) {
        if (!high && o.phase === 'surplus' && off < 1) { off += 1; decision = 'add_set'; }
      } else if (high) { off = Math.max(-1, off - 1); bonus = 0; decision = 'remove_set'; }
      else if (o.phase === 'deficit') { if (bonus < 0.5) { bonus = 0.5; decision = 'rpe_bonus'; } }
      else if (off < 1) { off += 1; decision = 'add_set'; }
      // Apprentissage : la vitesse mesurée sur le cycle corrige le facteur de l'athlète, à 50 %, borné entre 0 et 2.
      // Seulement si l'athlète a donné son ressenti : sans « plus facile » ni « plus dur », seuls les échecs feraient
      // bouger l'e1RM, et l'apprentissage ne pourrait que ralentir.
      let m = st.multiplier && st.multiplier[l] != null ? st.multiplier[l] : 1, mObs = null;
      const informed = !o.signals || (o.signals[l] || 0) >= LEARN.minSignals;
      if (gDefault > 0 && o.loadingWeeks >= LEARN.minLoadingWeeks && informed) {
        mObs = (Math.pow(o.E1[l] / o.E0[l], 1 / o.loadingWeeks) - 1) / gDefault;
        m = Math.min(LEARN.max, Math.max(LEARN.min, LEARN.weight * mObs + (1 - LEARN.weight) * m));
      }
      out.multiplier[l] = m; out.volumeOffset[l] = off; out.rpeBonus[l] = bonus;
      out.lifts[l] = { dE: dE, expected: expected, threshold: reviewThreshold(expected), below: below, fatigueHigh: high, decision: decision, mObs: mObs };
    });
    return out;
  }

  // ---------- Validateur d'invariants (§2) : erreurs (règles dures) et avertissements (règles souples)
  const MAX_LOADING_STREAK = { deficit: 4, maintenance: 5, surplus: 6 };
  const WEEKLY_SETS_RANGE = {   // §8.1, séries hebdomadaires par lift en ACC et TRANS ; INT : bas de plage − 2
    deficit: { squat: [6, 10], bench: [8, 12], deadlift: [4, 6] },
    maintenance: { squat: [8, 12], bench: [10, 14], deadlift: [5, 7] },
    surplus: { squat: [9, 14], bench: [11, 16], deadlift: [6, 8] },
  };
  function isMultiple(x, inc) { return Math.abs(x / inc - Math.round(x / inc)) < 1e-6; }
  function workSets(it) { return it.lines.reduce(function (a, l) { return a + (l.kind === 'mock' ? 3 : l.n); }, 0); }
  function volumeOf(sessions) {   // séries × reps des principaux (un mock compte 2 singles)
    return sessions.reduce(function (a, s) {
      return a + s.items.reduce(function (b, it) {
        return b + it.lines.reduce(function (c, l) { return c + (l.kind === 'mock' ? 2 : l.n * l.reps); }, 0);
      }, 0);
    }, 0);
  }
  // o : { plan, tpl, phase, E, opt, mods }
  function validatePlan(o) {
    const opt = Object.assign({ inc: 2.5, buffer: 0.02, delta: 1 }, o.opt || {});
    const plan = o.plan, errors = [], warnings = [];
    function err(id, w, msg) { errors.push({ id: id, week: w + 1, msg: msg }); }
    function warn(id, w, msg) { warnings.push({ id: id, week: w + 1, msg: msg }); }
    const weeks = plan.map(function (wk, w) { return weekSessions({ plan: plan, w: w, tpl: o.tpl, phase: o.phase, E: o.E, opt: opt, mods: o.mods }); });
    const comp = plan.some(function (w) { return !!w.peak; });
    const att = attempts(o.E, o.phase, opt);
    const baseVolume = !(o.mods && (o.mods.aggressive || LIFTS.some(function (l) { return o.mods.volumeOffset && o.mods.volumeOffset[l]; })));
    let streak = 0;
    const exposures = { squat: [], bench: [], deadlift: [] }, heavyDays = { squat: [], bench: [], deadlift: [] };

    weeks.forEach(function (sessions, w) {
      const wk = plan[w];
      // INV-08 : semaines de charge consécutives (la Réalisation compte 0, deload et affûtage remettent à zéro)
      if (isLoadingWeek(wk) || wk.block === 'CALIB') {
        streak++;
        if (streak > MAX_LOADING_STREAK[o.phase]) err('INV-08', w, streak + ' semaines de charge sans deload');
      } else if (wk.block !== 'REAL') streak = 0;

      sessions.forEach(function (s) {
        if (s.special) return;
        const day = 7 * w + DAY_INDEX[s.day];
        const heavy = {};
        s.items.forEach(function (it) {
          const n = workSets(it), min = wk.block === 'COMP' ? 1 : 2;
          if (n > 4 || n < min) err('INV-01', w, s.day + ' ' + it.exId + ' : ' + n + ' séries de travail');
          it.lines.forEach(function (l) {
            if (l.rpe != null && l.rpe > 9) err('INV-04', w, s.day + ' ' + it.exId + ' : RPE ' + l.rpe);
            if (l.rpe != null && l.rpe < 6) warn('RPE-6', w, s.day + ' ' + it.exId + ' : RPE ' + l.rpe);
            [l.load, l.second].forEach(function (x) {
              if (x == null) return;
              if (!isMultiple(x, opt.inc)) err('INV-06', w, s.day + ' ' + it.exId + ' : ' + x + ' kg');
              if (x < 20) warn('BARRE', w, s.day + ' ' + it.exId + ' : ' + x + ' kg, sous le poids de la barre');
            });
            if (l.rpe != null && l.rpe >= 7) exposures[it.lift].push(day);
          });
          if (it.lines[0].kind === 'mock' || it.lines[0].kind === 'opener') exposures[it.lift].push(day);
          const top = it.lines[0], bo = it.lines[1];
          if ((top.kind === 'top' || top.kind === 'single') && bo && bo.kind === 'backoff') {
            if (!(bo.load < top.load)) err('INV-05', w, s.day + ' ' + it.exId + ' : back-off ' + bo.load + ' ≥ top ' + top.load);
            ['as_planned', 'easier', 'harder', 'failed'].forEach(function (st) {
              const b = backoffAfter(top, bo, observeTopSet(top, st), opt);
              if (!(b.load < top.load)) err('INV-05', w, s.day + ' ' + it.exId + ' (' + st + ') : back-off ' + b.load + ' ≥ top ' + top.load);
              if (b.n > bo.n) err('INV-01', w, s.day + ' ' + it.exId + ' (' + st + ') : série ajoutée après le top set');
            });
          }
          if (it.role === 'heavy') {
            if (heavy[it.lift]) err('INV-07', w, s.day + ' : deux créneaux Lourd en ' + it.lift);
            heavy[it.lift] = true; heavyDays[it.lift].push(day);
          }
        });
        const isMock = s.items.some(function (it) { return it.role === 'mock'; });
        if (!isMock && heavy.squat && heavy.deadlift) err('INV-07', w, s.day + ' : squat Lourd et deadlift Lourd le même jour');
        s.acc.forEach(function (a) { if (a.sets > 3) err('INV-02', w, s.day + ' ' + a.accId + ' : ' + a.sets + ' séries'); });
      });

      // Règles souples : séries hebdomadaires par lift (ACC, TRANS ; INT avec un bas de plage abaissé de 2).
      // La plage vérifie le volume de base d'un template : le volume adaptatif et le déficit agressif la déplacent volontairement.
      if (isLoadingWeek(wk) && baseVolume) {
        const v = weeklySets(sessions);
        LIFTS.forEach(function (l) {
          const r = WEEKLY_SETS_RANGE[o.phase][l], lo = wk.block === 'INT' ? r[0] - 2 : r[0];
          if (v[l] < lo || v[l] > r[1]) warn('SERIES-HEBDO', w, wk.block + ' ' + l + ' : ' + v[l] + ' séries (plage ' + lo + '–' + r[1] + ')');
        });
      }
      // Deload : −40 à −70 % de volume par rapport à la dernière semaine de charge (§7.7)
      if (wk.block === 'DELOAD' && w > 0 && isLoadingWeek(plan[w - 1])) {
        const drop = 1 - volumeOf(sessions) / volumeOf(weeks[w - 1]);
        if (drop < 0.4 - 1e-9 || drop > 0.7 + 1e-9) warn('DELOAD', w, 'baisse de volume de ' + Math.round(drop * 100) + ' %');
      }
    });

    // INV-09 : le RPE d'un même créneau monte de 0,5 au plus d'une semaine à l'autre dans un bloc
    // Règle souple : la charge d'un même créneau (mêmes reps) monte de 5 % au plus d'une semaine à l'autre
    for (let w = 1; w < plan.length; w++) {
      const a = plan[w - 1], b = plan[w];
      if (!isLoadingWeek(a) || !isLoadingWeek(b) || a.block !== b.block) continue;
      weeks[w].forEach(function (s, si) {
        s.items.forEach(function (it, ii) {
          const p = weeks[w - 1][si].items[ii].lines[0], c = it.lines[0];
          if (c.rpe - p.rpe > 0.5 + 1e-9) err('INV-09', w, s.day + ' ' + it.exId + ' : RPE ' + p.rpe + ' → ' + c.rpe);
          // Un seul incrément de plus n'est jamais signalé : c'est le plus petit saut possible
          if (c.reps === p.reps && c.load - p.load > Math.max(0.05 * p.load, opt.inc) + 1e-9) warn('SAUT-5%', w, s.day + ' ' + it.exId + ' : ' + p.load + ' → ' + c.load + ' kg');
        });
      });
    }
    // 48 h entre deux séances lourdes d'un même lift (§6.5)
    LIFTS.forEach(function (l) {
      for (let i = 1; i < heavyDays[l].length; i++) if (heavyDays[l][i] - heavyDays[l][i - 1] < 2) err('48H', Math.floor(heavyDays[l][i] / 7), l + ' : deux séances lourdes à moins de 48 h');
    });
    // Règle souple : un lift ne reste pas plus de 10 jours sans exposition à RPE ≥ 7 (hors deload, affûtage, compétition)
    LIFTS.forEach(function (l) {
      const days = exposures[l];
      for (let w = 0; w < plan.length; w++) {
        if (!isLoadingWeek(plan[w]) && plan[w].block !== 'REAL' && plan[w].block !== 'CALIB') continue;
        const end = 7 * w + 6;
        const last = days.filter(function (d) { return d <= end; }).pop();
        const prevOk = w > 0 && (plan[w - 1].block === 'DELOAD' || plan[w - 1].block === 'TAPER');
        if (!prevOk && (last == null ? end + 1 : end - last) > 10) warn('EXPOSITION', w, l + ' : plus de 10 jours sans RPE ≥ 7');
      }
    });

    if (comp) {
      // INV-10 : rien au-dessus de l'ouverture après J-14 (S, B) et J-17 (D) ; rien au-dessus de 85 % de l'ouverture à partir de J-6
      const openers = { squat: [], bench: [], deadlift: [] };
      let lastSession = Infinity;
      weeks.forEach(function (sessions, w) {
        if (!plan[w].peak) return;
        sessions.forEach(function (s) {
          if (s.special) return;
          lastSession = Math.min(lastSession, s.j);
          s.items.forEach(function (it) {
            const op = att[it.lift].opener, lim = it.lift === 'deadlift' ? 17 : 14;
            it.lines.forEach(function (l) {
              if (l.kind === 'opener') openers[it.lift].push(s.j);
              [l.load, l.second].forEach(function (x) {
                if (x == null) return;
                if (s.j < lim && x > op + 1e-9) err('INV-10', w, 'J-' + s.j + ' ' + it.exId + ' : ' + x + ' kg au-dessus de l\'ouverture (' + op + ')');
                if (s.j <= 6 && x > 0.85 * op + 1e-9) err('INV-10', w, 'J-' + s.j + ' ' + it.exId + ' : ' + x + ' kg > 85 % de l\'ouverture');
              });
            });
          });
          // INV-11 : pas de renforcement des membres inférieurs dans les 10 derniers jours, aucun dans les 6 derniers
          s.acc.forEach(function (a) {
            if (s.j <= 6) err('INV-11', w, 'J-' + s.j + ' : renforcement ' + a.accId);
            else if (s.j <= 10 && ACCESSORIES[a.accId].lower) err('INV-11', w, 'J-' + s.j + ' : renforcement des jambes ' + a.accId);
          });
        });
      });
      LIFTS.forEach(function (l) {
        const lim = l === 'deadlift' ? 10 : 7;
        if (!openers[l].length) err('INV-10', plan.length - 1, l + ' : pas de séance d\'ouverture');
        else if (Math.min.apply(null, openers[l]) < lim) err('INV-10', plan.length - 1, l + ' : ouverture après J-' + lim);
      });
      if (lastSession < 2 || lastSession > 3) err('INV-10', plan.length - 1, 'dernière séance à J-' + lastSession);
      // INV-12 : la semaine de compétition fait au plus 50 % du volume moyen des semaines de Réalisation
      const real = weeks.filter(function (s, w) { return plan[w].block === 'REAL'; }).map(volumeOf);
      const compW = weeks.filter(function (s, w) { return plan[w].block === 'COMP'; }).map(volumeOf)[0];
      const avg = real.reduce(function (a, b) { return a + b; }, 0) / real.length;
      if (compW > 0.5 * avg + 1e-9) err('INV-12', plan.length - 1, 'semaine de compétition à ' + Math.round(100 * compW / avg) + ' % de la Réalisation');
    }
    return { errors: errors, warnings: warnings };
  }

  return {
    LIFTS: LIFTS, RPE_TABLE: RPE_TABLE, pct: pct, roundLoad: roundLoad, roundDown: roundDown,
    PHASE_LABEL: PHASE_LABEL, ROLE_LABEL: ROLE_LABEL, EXERCISES: EXERCISES, ACCESSORIES: ACCESSORIES,
    BLOCKS: BLOCKS, SETS: SETS, TEMPLATES: TEMPLATES, ACC_REPS: ACC_REPS, ACC_SETS: ACC_SETS, DAY_INDEX: DAY_INDEX,
    adaptiveRoles: adaptiveRoles, liftMods: liftMods, rpeMaxFor: rpeMaxFor, rpeFor: rpeFor, setsFor: setsFor, e1rmOf: e1rmOf, attempts: attempts,
    buildPlan: buildPlan, weekSessions: weekSessions, weeklySets: weeklySets, loadingSlot: loadingSlot, deloadSlot: deloadSlot,
    accessoryFor: accessoryFor, implicitRpe: implicitRpe, observeTopSet: observeTopSet, backoffAfter: backoffAfter,
    ALPHA: ALPHA, direction: direction, updateE1rm: updateE1rm, NUDGE_STREAK: NUDGE_STREAK, needsFeedbackNudge: needsFeedbackNudge,
    DRIFT: DRIFT, driftFor: driftFor, isLoadingWeek: isLoadingWeek, predictNextWeek: predictNextWeek,
    cycleShape: cycleShape, expectedGain: expectedGain, expectedPerYear: expectedPerYear, BAND: BAND, projection: projection,
    LEARN: LEARN, REVIEW: REVIEW, reviewThreshold: reviewThreshold, cycleReview: cycleReview,
    MAX_LOADING_STREAK: MAX_LOADING_STREAK, WEEKLY_SETS_RANGE: WEEKLY_SETS_RANGE, volumeOf: volumeOf, validatePlan: validatePlan,
  };
});
