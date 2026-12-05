// Moteur de référence de la spécification v0.8 (docs/moteur/specification.md).
// Fonctions pures, sans dépendance : utilisable dans Node (require) et dans le navigateur (window.PLEngine).
//
// Implémenté : table RPE et arrondis (§9.1, §9.5), templates 3, 4 et 5 jours (§6.5), vagues RPE et séries
// (§7.3, §7.4) avec leurs modulateurs (lift prioritaire §6.4, déficit agressif §8.2, volume adaptatif §12.3),
// top set et back-offs (§9.2, §9.3), deload planifié et repoussé (§7.7), single de contrôle (§7.6),
// planificateur avec compétition pour toute durée (§7.5), cycles off-season (§7.6), semaines de pic (§13.1),
// tentatives (§13.3), renforcement par bloc (§9.7), validation en un geste avec « de combien » (§10.3, §10.5),
// prédiction, lissage et tendance de l'e1RM (§11.3), ratios des variantes appris (§11.4),
// vitesse de progression attendue, apprise par lift, et projections (§11.7), signaux et score de fatigue
// (§12.1, §12.2), bilan de cycle (§12.3), validateur d'invariants (§2).
// v0.6, lot 1 : tendance du poids, déficit agressif mesuré et signal F4 (§8.2, §8.3), projection de pesée et score
// IPF GL (§8.4), changement de phase par l'athlète seulement, vague figée et lissage réactif (§8.5), calendrier :
// deloads déplacés, semaines chargées, semaines sans salle (§7.10, §14).
// v0.6, lot 2 : check-in en un geste et séance du jour, série témoin, échange de séance en zone Rouge (§10.1, §10.2),
// règles d'arrêt des back-offs (§10.4), technique dégradée (§10.6), douleur, substitution selon le matériel et retour
// par paliers (§12.4), variantes du §5.3 avec leur matériel.
// v0.6, lot 3 : décision hebdomadaire (RPE −0,5, −1 série, deload réactif avancé, inséré ou à la place d'une semaine,
// §12.2), fatigue par lift et deload partiel (§12.6), séance manquée, manque de temps, semaine perdue, absence,
// compétition annoncée ou déplacée et peak express (§14).
// v0.6, lot 4 : échauffements et série témoin dans la rampe (§9.6, INV-03), incrément par lift (§9.5), buffer de fatigue
// appris par exercice (§9.3), retours sur les back-offs et les séries droites (§11.4), courbe reps-% personnelle (§11.5),
// double progression du renforcement et tractions sans lest (§9.7), option VBT (§11.6).
// v0.6, lot 5 : créneaux de variante, pools filtrés par le matériel et rotation entre cycles (§5.6), RPE −0,5 sur le
// premier bloc d'une variante nouvelle, points faibles et « où ça a coincé ? » (§5.5, §10.7), lift prioritaire détecté
// (ratio, progression, percentile, §6.4), percentiles OpenPowerlifting FFForce (table générée par gen-percentiles.js).
// v0.6, lot 6 : essais au multiple de 2,5 kg (règle IPF), mock meet et e1RM recalé (§13.2), contrôle de l'ouverture,
// 2e et 3e essais en direct, résultat de compétition et, en option, réponse à l'affûtage apprise (§13.3), échauffement
// du jour J (§13.4), compétition d'entraînement et test de max (§13.5), contrôles INV-10 à INV-12 par compétition.
// v0.6, lot 7 : incertitude de l'e1RM par un filtre de Kalman à 2 états par lift (e1RM et vitesse), mode auto (le filtre
// fixe l'e1RM quand les retours de l'athlète sont informatifs, sinon la règle v0.5), fourchette et projection à 80 %
// (§11.9), fiabilité du RPE (option), versionnage des règles (CONFIG_VERSION) et journal d'entraînement (§15.1).
// v0.6, lot 8 : spécification, documents et simulateur à jour. Tout ce que la spécification décrit est codé ; ce qui
// reste à faire (données réelles, app) est dans docs/moteur/audit-v06.md.
// v0.7 (docs/moteur/audit-v07.md) : repos prescrits série par série (§9.8), durée d'une séance calculée sur son déroulé
// réel et rythme appris de l'athlète (§14), rampe d'échauffement courte pour les séries qui ne sont pas un top set
// (§9.6), semaine de transition après une compétition ou un test de max (§13.6).
// v0.8 (docs/moteur/audit-v08.md) : au maintien et en surplus, la semaine répétée d'une longue Accumulation se fait au
// plateau (RPE 8) et plus en bas de vague (§7.3), et un single lourd à RPE 8 précède le top set du jour Lourd une semaine
// d'Intensification sur deux (§7.6).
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
  // s (v0.6, §11.5) : pente de la courbe reps-% de l'athlète, %_athlète(n) = %_RTS(1 + s × (n − 1)). s = 1 (défaut) : la
  // table telle quelle. Sinon, interpolation linéaire entre les demi-points, prolongée au-delà de n = 15 par la dernière pente.
  function tableAt(x) {
    if (x <= 1) return RPE_TABLE[1];
    if (x >= 15) return RPE_TABLE[15] + (x - 15) * (RPE_TABLE[15] - RPE_TABLE[14.5]) / 0.5;
    const lo = Math.floor(x * 2 + 1e-9) / 2, hi = lo + 0.5;
    return RPE_TABLE[lo] + (RPE_TABLE[hi] - RPE_TABLE[lo]) * (x - lo) / 0.5;
  }
  function pct(reps, rpe, s) {
    const n = Math.round((reps + 10 - rpe) * 2) / 2;
    if (s != null && s !== 1) return tableAt(1 + s * (n - 1)) / 100;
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

  // ---------- Exercices principaux, ratios a priori et leur plage (§5.3)
  const EXERCISES = {
    squat: { name: 'Squat compétition', lift: 'squat', ratio: 1 },
    squat_hb: { name: 'Squat high-bar', lift: 'squat', ratio: 0.92, range: [0.88, 0.96] },
    squat_paused: { name: 'Squat pausé 2 s', lift: 'squat', ratio: 0.87, range: [0.82, 0.90] },
    bench: { name: 'Bench compétition', lift: 'bench', ratio: 1 },
    bench_2ct: { name: 'Bench 2ct (pause 2 s)', lift: 'bench', ratio: 0.95, range: [0.92, 0.97] },
    deadlift: { name: 'Deadlift compétition', lift: 'deadlift', ratio: 1 },
    dl_paused: { name: 'Deadlift pausé (sous les genoux)', lift: 'deadlift', ratio: 0.83, range: [0.78, 0.87] },
    dl_deficit: { name: 'Deadlift en déficit', lift: 'deadlift', ratio: 0.92, range: [0.88, 0.95] },
    // v0.6 : les autres variantes du §5.3, pour la substitution en cas de douleur (§12.4) et les pools de rotation (§5.6).
    // needs : matériel requis en plus de la barre, des disques, du rack et du banc (profil, §4.1)
    squat_paused3: { name: 'Squat pausé 3 s', lift: 'squat', ratio: 0.84, range: [0.80, 0.88] },
    squat_tempo: { name: 'Squat tempo 3-0-0', lift: 'squat', ratio: 0.82, range: [0.78, 0.86] },
    squat_ssb: { name: 'Squat safety bar (SSB)', lift: 'squat', ratio: 0.85, range: [0.80, 0.90], needs: ['ssb'] },
    front_squat: { name: 'Front squat', lift: 'squat', ratio: 0.78, range: [0.72, 0.82] },
    bench_3ct: { name: 'Bench 3ct (pause 3 s)', lift: 'bench', ratio: 0.93, range: [0.90, 0.95] },
    bench_larsen: { name: 'Larsen press', lift: 'bench', ratio: 0.93, range: [0.90, 0.96] },
    bench_close: { name: 'Bench prise serrée', lift: 'bench', ratio: 0.93, range: [0.88, 0.97] },
    bench_spoto: { name: 'Spoto press', lift: 'bench', ratio: 0.92, range: [0.88, 0.95] },
    dl_blocks: { name: 'Deadlift sur blocs (sous les genoux)', lift: 'deadlift', ratio: 1.05, range: [1.00, 1.12], needs: ['blocks'] },
    // v0.6, lot 5 : variantes des points faibles du §5.5 qui demandent des sécurités réglables (pins). Ratios estimés :
    // corrigés dès la première séance (§11.4)
    squat_pin: { name: 'Pin squat (départ bas, sur les sécurités)', lift: 'squat', ratio: 0.80, range: [0.74, 0.86], needs: ['pins'] },
    bench_pin: { name: 'Pin press haut (sur les sécurités)', lift: 'bench', ratio: 1.00, range: [0.92, 1.10], needs: ['pins'] },
  };
  // Ratio en vigueur d'un exercice : appris (§11.4) s'il existe, sinon a priori
  function ratioOf(exId, ratios) {
    return ratios && ratios[exId] != null ? ratios[exId] : EXERCISES[exId].ratio;
  }

  // ---------- Renforcement (§9.7, §8.1). assoc : renforcement associé au lift prioritaire (§6.4) ;
  // optional : premier coupé quand le temps manque (§14, v0.6)
  // equip (v0.6, §9.7) : ce qui donne le pas de la double progression (haltères, barre, machine, poulie, poids du corps)
  const ACCESSORIES = {
    row_chest: { name: 'Rowing buste appuyé', type: 'compound', equip: 'dumbbell' },
    row: { name: 'Rowing', type: 'compound', equip: 'barbell' },
    leg_curl: { name: 'Leg curl', type: 'isolation', lower: true, assoc: 'deadlift', equip: 'machine' },
    hammer: { name: 'Curl marteau', type: 'isolation', optional: true, equip: 'dumbbell' },
    lateral: { name: 'Élévations latérales', type: 'light', optional: true, equip: 'dumbbell' },
    triceps: { name: 'Triceps', type: 'isolation', assoc: 'bench', equip: 'cable' },
    rear_delt: { name: 'Oiseau', type: 'light', optional: true, equip: 'dumbbell' },
    pullup: { name: 'Tractions', type: 'bodyweight', equip: 'bodyweight' },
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
  // mods = { priorityLift, aggressive, volumeOffset: { lift: −1 | 0 | 1 }, rpeBonus: { lift: 0 | 0,5 },
  //          techCap: { lift: true } (technique dégradée, v0.6 : RPE max −0,5) }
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
      priorityRole: mods.priorityRole || 'heavy',
      aggressive: !!mods.aggressive,
      offset: (mods.volumeOffset && mods.volumeOffset[lift]) || 0,
      offsetRoles: mods.offsetRoles ? mods.offsetRoles[lift] : ['volume', 'medium'],
      rpeBonus: (mods.rpeBonus && mods.rpeBonus[lift]) || 0,
      techCap: !!(mods.techCap && mods.techCap[lift]),
    };
  }
  function isModulated(block) { return block === 'ACC' || block === 'TRANS' || block === 'INT'; }
  // Lift prioritaire (§6.4) : la série en plus va sur le Lourd du lift. S'il est déjà à 4 séries (maintien et surplus),
  // elle va sur son premier créneau Volume, Modéré ou Technique qui n'est pas à 4. Sans ce report, la priorité
  // n'avait aucun effet sur les principaux en ACC et TRANS au maintien, ni nulle part en surplus.
  const PRIORITY_ORDER = ['heavy', 'volume', 'medium', 'technique'];
  // wk (v0.8) : la semaine. Une semaine à single lourd (§7.6), le Lourd est déjà à 4 séries (single, top set, 2 back-offs) :
  // la série en plus va sur le créneau suivant.
  function priorityRoleFor(tplId, block, phase, mods, wk) {
    if (!mods || !mods.priorityLift || !isModulated(block)) return null;
    const lift = mods.priorityLift, has = {};
    TEMPLATES[tplId].days.forEach(function (d) { d.slots.forEach(function (sl) { if (EXERCISES[sl[0]].lift === lift) has[sl[1]] = true; }); });
    const m = liftMods(Object.assign({}, mods, { priorityLift: null, offsetRoles: adaptiveRoles(tplId) }), lift);
    const singleWeek = !!(wk && wk.single && !wk.control && block === 'INT' && (wk.wavePhase || phase) !== 'deficit');
    for (let i = 0; i < PRIORITY_ORDER.length; i++) {
      const r = PRIORITY_ORDER[i];
      if (r === 'heavy' && singleWeek) continue;
      if (has[r] && setsFor(block, r, phase, m) < 4) return r;
    }
    return null;
  }

  // ---------- Vague RPE (§7.3)
  function rpeMaxFor(block, wavePhase, m) {
    let x = BLOCKS[block].rpeMax[PI[wavePhase]];
    if (m && m.aggressive) x -= 0.5;                 // déficit agressif (§8.2)
    if (m && m.rpeBonus) x += m.rpeBonus;            // déficit sous l'attendu (§12.3)
    if (m && m.techCap) x -= 0.5;                    // technique dégradée (v0.6)
    return Math.min(9, x);                           // INV-04
  }
  // Longue Accumulation (v0.8) : un bloc ACC qui a plus de semaines que sa vague n'a de niveaux (5 semaines au maintien,
  // 6 en surplus) répète une semaine. Jusqu'en v0.7, c'était la première, à RPE 7 : deux semaines identiques à près de
  // 4 reps en réserve, dans le bloc qui construit du muscle. Au maintien et en surplus, la vague monte maintenant de
  // 0,5 par semaine dès la semaine 1, s'arrête au plateau (RPE 8, et au plus un demi-point sous le plafond), y reste le
  // temps des semaines en trop, puis finit au plafond : 7 · 7,5 · 8 · 8 · 8,5 au maintien, 7 · 7,5 · 8 · 8 · 8,5 · 9 en
  // surplus. Le plafond ne change pas, la hausse reste de 0,5 par semaine au plus (INV-09). En déficit, rien ne change.
  const WAVE_PLATEAU = 8;
  function rpeFor(role, block, k, L, wavePhase, m) {
    if (block === 'CALIB') return CALIB_RPE[role];
    const b = BLOCKS[block];
    const cap = rpeMaxFor(block, wavePhase, m);
    const down = cap - 0.5 * (L - k), up = b.rpeStart + 0.5 * (k - 1);
    let heavy = Math.max(b.rpeStart, down);
    if (block === 'ACC' && wavePhase !== 'deficit' && up > down + 1e-9) heavy = Math.min(up, Math.max(Math.min(WAVE_PLATEAU, cap - 0.5), down));
    if (role === 'heavy') return heavy;
    if (role === 'volume' || role === 'medium') return heavy - 0.5;
    return b.tech + (k <= Math.floor(L / 2) ? 0 : 0.5);
  }
  // La série du lift prioritaire s'ajoute après les autres modulateurs, une fois ceux-ci bornés à 2–4 : sinon, avec
  // un volume adaptatif à −1, elle disparaissait dans le plancher de 2 séries.
  function setsFor(block, role, phase, m) {
    let n = SETS[block][role][PI[phase]];
    if (m && isModulated(block)) {
      if (m.offset && (m.offsetRoles || ['volume', 'medium']).indexOf(role) >= 0) n += m.offset;
      if (m.aggressive && (role === 'volume' || role === 'medium')) n -= 1;
      n = Math.min(4, Math.max(2, n));
      if (m.priority && role === (m.priorityRole || 'heavy')) n += 1;
    }
    return Math.min(4, Math.max(2, n));              // INV-01
  }
  // e1RM d'un exercice = e1RM du lift × ratio (appris si ratios est fourni, §11.4)
  function e1rmOf(exId, E, ratios) {
    return E[EXERCISES[exId].lift] * ratioOf(exId, ratios);
  }

  // ---------- Options résolues pour un exercice (v0.6)
  // opt.inc : un nombre, ou un incrément par lift { squat, bench, deadlift } (§9.5) ; opt.buffers { exId: b } : buffers de
  // fatigue appris (§9.3), opt.buffer sinon ; opt.curves { lift: s } : pentes de la courbe reps-% (§11.5), 1 sinon.
  // Les fonctions de charge reçoivent les options résolues (optFor) : incrément, buffer et pente de l'exercice.
  function incOf(lift, opt) {
    const inc = opt && opt.inc;
    if (inc == null) return 2.5;
    if (typeof inc === 'number') return inc;
    if (lift == null || inc[lift] == null) throw new Error('Incrément par lift : lift ' + lift + ' inconnu (passer optFor(exId, opt))');
    return inc[lift];
  }
  function optFor(exId, opt) {
    const base = (opt && opt.base) || opt || {};
    const lift = EXERCISES[exId].lift;
    const b = base.buffers && base.buffers[exId] != null ? base.buffers[exId] : base.buffer;
    const sv = base.curves && base.curves[lift] != null ? base.curves[lift] : 1;
    return Object.assign({}, base, { inc: incOf(lift, base), buffer: b == null ? 0.02 : b, s: sv, lift: lift, exId: exId, base: base });
  }

  // Top set + back-offs (§9.2, §9.3) ; back-off = e1RM du jour × %(reps, RPE − Δ) × (1 − b). opt : options résolues.
  function topBackoff(e, topReps, topRpe, boReps, boRpe, nBo, opt) {
    const inc = opt.inc, b = opt.buffer, sv = opt.s;
    const top = roundLoad(e * pct(topReps, topRpe, sv), inc);
    const eDay = top / pct(topReps, topRpe, sv);
    const lines = [{ kind: 'top', n: 1, reps: topReps, rpe: topRpe, load: top }];
    if (nBo > 0) {
      const bo = Math.min(roundLoad(eDay * pct(boReps, boRpe, sv) * (1 - b), inc), top - inc);
      lines.push({ kind: 'backoff', n: nBo, reps: boReps, rpe: boRpe, load: bo });
    }
    return lines;
  }
  function straight(e, n, reps, rpe, opt) {
    return [{ kind: 'straight', n: n, reps: reps, rpe: rpe, load: roundLoad(e * pct(reps, rpe, opt.s), opt.inc) }];
  }

  // Créneau d'un bloc de charge (CALIB, ACC, TRANS, INT). La vague suit la phase figée au début du bloc (§7.3).
  // Ajustements d'une semaine (v0.6), posés par la décision hebdomadaire (§12.2), le calendrier (§7.10) ou une reprise (§14) :
  //   wk.rpeAdj  { lift: Δ ≤ 0 } sur les rôles Lourd, Volume et Modéré ; wk.techAdj { lift: Δ ≤ 0 } sur les créneaux
  //              Technique (reprise seulement). Ils restent jusqu'à la fin du bloc, car le RPE d'un créneau ne remonte
  //              que de 0,5 par semaine (INV-09), comme la vague ;
  //   wk.setsAdj { lift: −1 } sur les créneaux du volume adaptatif (Volume et Modéré, Technique pour le deadlift) ;
  //   wk.floorSets : tous les créneaux principaux au plancher de 2 séries ;
  //   wk.deloadLifts [lift], wk.deloadRef { block, k, L } : deload partiel d'un lift (§12.6) ;
  //   wk.missed [jour] : séances manquées de la semaine (§14).
  function rpeAdjFor(wk, lift, role) {
    const a = role === 'technique' ? wk.techAdj : wk.rpeAdj;
    return (a && a[lift]) || 0;
  }
  function loadingSlot(exId, role, wk, phase, E, opt, mods) {
    opt = optFor(exId, opt);
    const block = wk.block, lift = EXERCISES[exId].lift;
    const m = liftMods(mods, lift);
    const e = e1rmOf(exId, E, opt.ratios);
    const reps = BLOCKS[block].reps[role];
    // Variante nouvelle (§5.6, v0.6) : RPE −0,5 pendant son premier bloc (markNewVariants), plancher 6
    const adj = rpeAdjFor(wk, lift, role) + (wk.newVariants && wk.newVariants.indexOf(exId) >= 0 ? -0.5 : 0);
    const rpe = Math.max(6, rpeFor(role, block, wk.k, wk.L, wk.wavePhase || phase, m) + adj);
    let n = setsFor(block, role, phase, m);
    if (wk.floorSets) n = 2;
    else if (wk.setsAdj && wk.setsAdj[lift] && (m.offsetRoles || ['volume', 'medium']).indexOf(role) >= 0) n = Math.max(2, n + wk.setsAdj[lift]);
    if (role === 'technique') return straight(e, n, reps, rpe, opt);
    const boRpe = Math.max(6, rpe - (m.aggressive ? 1.5 : opt.delta));
    if (wk.control && role === 'heavy') {
      // Single de contrôle (§7.6) : 1 @ 8, puis les back-offs prévues (reps du bloc @ RPE prévu − Δ)
      return topBackoff(e, 1, Math.max(6, 8 + adj), reps, boRpe, n - 1, opt).map(function (l) {
        return l.kind === 'top' ? Object.assign({}, l, { kind: 'single', control: true }) : l;
      });
    }
    // Single lourd (§7.6, v0.8) : 1 @ 8 avant le top set, qui garde la charge d'une semaine normale. Le total reste à
    // 4 séries au plus (INV-01) : le créneau a donc 2 back-offs au plus cette semaine-là, que le single soit fait ou qu'il
    // saute (semaine allégée, technique dégradée). Quand il saute, rien ne le remplace.
    const lead = isSingleSlot(exId, role, wk, wk.wavePhase || phase);
    const normal = topBackoff(e, reps, rpe, reps, boRpe, lead ? Math.min(n - 1, SINGLE.backoffs) : n - 1, opt);
    if (lead && !wk.floorSets && !(adj < 0) && !m.aggressive && !m.techCap) {
      const single = { kind: 'single', n: 1, reps: 1, rpe: SINGLE.rpe, load: roundLoad(e * pct(1, SINGLE.rpe, opt.s), opt.inc), lead: true };
      const top = Object.assign({}, normal[0], { load: Math.min(normal[0].load, single.load - opt.inc) });
      const out = [single, top];
      if (normal[1]) out.push(Object.assign({}, normal[1], { load: Math.min(normal[1].load, top.load - opt.inc) }));
      return out;
    }
    return normal;
  }
  // Créneau à single lourd (§7.6, v0.8) : semaine marquée par le plan (buildPlan : une semaine d'Intensification sur deux
  // hors déficit), créneau Lourd du mouvement de compétition, vague hors déficit. Le single lui-même saute une semaine
  // allégée (séries au plancher, RPE abaissé par la décision hebdomadaire ou une reprise), en déficit agressif et avec
  // une technique dégradée (loadingSlot), et le jour où la séance est allégée (zone Orange ou Rouge, douleur : reshapeItem).
  const SINGLE = { rpe: 8, backoffs: 2 };
  function isSingleSlot(exId, role, wk, wavePhase) {
    return !!wk.single && !wk.control && role === 'heavy' && wk.block === 'INT' && wavePhase !== 'deficit' && EXERCISES[exId].lift === exId;
  }

  // Deload (§7.7) : 2 × max(2 ; reps − 2) à 90 % de la charge prévue la dernière semaine de charge
  // (semaine prevK du bloc prevBlock de prevL semaines ; un deload planifié suit la dernière, prevK = prevL ;
  // un deload réactif suit la semaine où la fatigue est apparue, §12.2)
  function deloadSlot(exId, role, wk, phase, E, opt, mods) {
    opt = optFor(exId, opt);
    const m = liftMods(mods, EXERCISES[exId].lift);
    const prevReps = BLOCKS[wk.prevBlock].reps[role];
    const prevRpe = rpeFor(role, wk.prevBlock, wk.prevK || wk.prevL, wk.prevL, wk.wavePhase || phase, m);
    const planned = roundLoad(e1rmOf(exId, E, opt.ratios) * pct(prevReps, prevRpe, opt.s), opt.inc);
    return [{ kind: 'deload', n: 2, reps: Math.max(2, prevReps - 2), load: roundLoad(0.9 * planned, opt.inc), planned: planned }];
  }

  // ---------- Tentatives (§13.3). Charges au multiple de 2,5 kg (règle IPF, meetIncOf, v0.6). Bonus d'affûtage : 1 %,
  // 0 en déficit ; v0.6 : appris pour l'athlète (opt.taper, learnTaper), en option
  function taperBonus(phase, opt) { return phase === 'deficit' ? 0 : opt && opt.taper != null ? opt.taper : 0.01; }
  function attempts(E, phase, opt) {
    const out = {};
    LIFTS.forEach(function (lift) {
      const o = optFor(lift, opt), inc = meetIncOf(lift, o);
      const pm = E[lift] * (1 + taperBonus(phase, o));
      const opener = roundDown((phase === 'deficit' ? 0.90 : 0.91) * pm, inc);
      const second = roundLoad(0.96 * pm, inc);
      const third = roundLoad(pm, inc);
      const mock2 = Math.min(second, roundLoad(E[lift] * pct(1, 9, o.s), inc));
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
    opt = optFor(exId, opt);
    const e = e1rmOf(exId, E, opt.ratios);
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

  // ---------- Planificateur avec compétition (§7.5)
  const PLANNER = {
    weights: { deficit: { ACC: 30, TRANS: 35, INT: 35 }, maintenance: { ACC: 40, TRANS: 30, INT: 30 }, surplus: { ACC: 50, TRANS: 30, INT: 20 } },
    preferred: { deficit: { ACC: 3, TRANS: 3, INT: 3 }, maintenance: { ACC: 4, TRANS: 3, INT: 3 }, surplus: { ACC: 5, TRANS: 4, INT: 3 } },
    bounds: { ACC: [3, 6], TRANS: [2, 5], INT: [2, 4] },
    sequences: [['INT'], ['TRANS', 'INT'], ['ACC', 'TRANS', 'INT'], ['ACC', 'ACC', 'TRANS', 'INT']],
    shortPrep: 10, longPrep: 20, minPrep: 12,
  };
  function sumOf(a) { return a.reduce(function (x, y) { return x + y; }, 0); }
  // Plus forts restes, calculés en entiers ; à égalité de reste, le premier bloc de la séquence
  function largestRemainder(total, weights) {
    const W = sumOf(weights);
    const out = weights.map(function (w) { return Math.floor(total * w / W); });
    const rest = weights.map(function (w, i) { return { i: i, r: (total * w) % W }; });
    rest.sort(function (a, b) { return b.r - a.r || a.i - b.i; });
    const left = total - sumOf(out);
    for (let j = 0; j < left; j++) out[rest[j].i]++;
    return out;
  }
  // Répartition de L semaines de charge entre les blocs d'une séquence, selon les poids de la phase.
  // 'bounded' (v0.5) : un bloc dont la part tombe sous son minimum, ou dépasse son maximum, y est fixé, et le reste
  // est réparti entre les autres. 'proportional' (v0.4) : répartition, puis bornes, et rejet si la somme change ;
  // cette version-là ne trouve aucun plan pour certaines durées (W = 15 en déficit, par exemple).
  function distributeWeeks(total, seq, phase, mode) {
    const w = seq.map(function (b) { return PLANNER.weights[phase][b]; });
    const lo = seq.map(function (b) { return PLANNER.bounds[b][0]; }), hi = seq.map(function (b) { return PLANNER.bounds[b][1]; });
    if (mode === 'proportional') {
      const b = largestRemainder(total, w).map(function (x, i) { return Math.min(hi[i], Math.max(lo[i], x)); });
      return sumOf(b) === total ? b : null;
    }
    if (sumOf(lo) > total || sumOf(hi) < total) return null;
    const fixed = seq.map(function () { return null; });
    for (;;) {
      const free = seq.map(function (x, i) { return i; }).filter(function (i) { return fixed[i] == null; });
      const rem = total - sumOf(fixed.filter(function (x) { return x != null; }));
      if (!free.length) return rem === 0 ? fixed : null;
      const wf = sumOf(free.map(function (i) { return w[i]; }));
      const ideal = function (i) { return rem * w[i] / wf; };
      const low = free.filter(function (i) { return ideal(i) < lo[i] - 1e-9; });
      if (low.length) { low.forEach(function (i) { fixed[i] = lo[i]; }); continue; }
      const high = free.filter(function (i) { return ideal(i) > hi[i] + 1e-9; });
      if (high.length) { high.forEach(function (i) { fixed[i] = hi[i]; }); continue; }
      const lr = largestRemainder(rem, free.map(function (i) { return w[i]; }));
      free.forEach(function (i, j) { fixed[i] = lr[j]; });
      return fixed;
    }
  }
  function combinations(n, k) {
    const out = [];
    (function rec(start, acc) {
      if (acc.length === k) { out.push(acc.slice()); return; }
      for (let i = start; i < n; i++) { acc.push(i); rec(i + 1, acc); acc.pop(); }
    })(0, []);
    return out;
  }
  // Milieu d'une prépa (§7.5, étape 2) : M semaines de blocs de charge et de deloads aux frontières de blocs.
  // head : semaines de charge juste avant (semaine CALIB ajoutée en tête), comptées dans la première suite (INV-08).
  function solveMiddle(M, phase, short, head, mode) {
    if (M === 0) return { seq: [], lens: [], deloads: [], score: 0, longest: head };
    const max = MAX_LOADING_STREAK[phase];
    let best = null;
    PLANNER.sequences.forEach(function (seq) {
      const nb = seq.length;
      for (let d = 0; d < nb; d++) {
        const lens = distributeWeeks(M - d, seq, phase, mode);
        if (!lens) continue;
        combinations(nb - 1, d).forEach(function (pos) {
          const runs = []; let cur = head;
          for (let i = 0; i < nb; i++) { cur += lens[i]; if (pos.indexOf(i) >= 0 || i === nb - 1) { runs.push(cur); cur = 0; } }
          // Faisable si chaque suite respecte INV-08 ; la dernière, avant RÉAL, a droit à +1 pour une prépa courte
          if (!runs.every(function (r, j) { return r <= max + (short && j === runs.length - 1 ? 1 : 0); })) return;
          let score = 0.5 * d;
          seq.forEach(function (b, i) { score += Math.abs(lens[i] - PLANNER.preferred[phase][b]); });
          const hasAcc = seq.indexOf('ACC') >= 0;
          if (phase === 'surplus' && !hasAcc) score += 2;
          if (phase !== 'deficit' && hasAcc) score -= 0.25;
          const c = { seq: seq, lens: lens, deloads: pos, score: score, longest: Math.max.apply(null, runs) };
          // Score le plus bas ; à égalité, le moins de blocs, puis la plus courte suite sans deload, puis le premier trouvé
          if (!best || c.score < best.score - 1e-9 || (Math.abs(c.score - best.score) < 1e-9 &&
            (c.seq.length < best.seq.length || (c.seq.length === best.seq.length && c.longest < best.longest)))) best = c;
        });
      }
    });
    return best;
  }
  // Étapes 1 et 2 : la fin (RÉAL, Affûtage, Compét) puis le milieu. Sans solution : une semaine CALIB en tête, et W − 1,
  // une seule fois. Avec la répartition bornée, ce cas n'arrive pour aucune durée de 2 à 60 semaines (audit) ; avec la
  // répartition de la v0.4, il arrivait à 15, 23, 31 et 39 semaines en déficit, et la reprise ajoutait 10 semaines CALIB.
  function planPrep(W, phase, mode, head) {
    const R = W <= 2 ? 0 : W <= 5 ? W - 2 : W < 12 ? 2 : 3;
    const mid = solveMiddle(W - R - Math.min(W, 2), phase, W <= PLANNER.shortPrep, head, mode);
    if (mid) return { W: W, R: R, mid: mid, added: head };
    if (W > 2 && head === 0) return planPrep(W - 1, phase, mode, 1);
    if (mode === 'proportional' && W > 2) return planPrep(W - 1, phase, mode, head + 1);   // comportement de la v0.4, pour l'audit
    throw new Error('Planificateur : aucun plan pour W = ' + W + ' en ' + phase);
  }

  // ---------- Plans : avec compétition (§7.5) et cycles off-season (§7.6)
  // o : { goal: 'offseason' | 'comp' | 'comp16', weeks (W, compétition comprise), phase, level, calib, newAthlete, plannerMode,
  //       afterMeet (v0.7 : cycle off-season qui suit une compétition ou un test de max) }
  function buildPlan(o) {
    const weeks = [];
    function push(block, L, extra) { for (let k = 1; k <= L; k++) weeks.push(Object.assign({ block: block, k: k, L: L }, extra || {}, { control: !!(extra && extra.controlLast && k === L) })); }
    function deload(prevBlock, prevL, extra) { weeks.push(Object.assign({ block: 'DELOAD', k: 1, L: 1, prevBlock: prevBlock, prevL: prevL }, extra || {})); }
    if (o.goal === 'offseason') {
      const accL = { deficit: 3, maintenance: 4, surplus: 5 }[o.phase] + (o.level === 'intermediate' && o.phase !== 'deficit' ? 1 : 0);
      const intL = { deficit: 3, maintenance: 4, surplus: 4 }[o.phase];
      // Semaine de transition (§13.6, v0.7) : le cycle qui suit une compétition ou un test de max commence par une
      // semaine au format deload, calculée sur la dernière semaine du bloc ACC qui vient. Sans elle, l'Accumulation
      // reprenait le lundi, deux jours après des essais maximaux.
      if (o.afterMeet) deload('ACC', accL, { post: true });
      push('ACC', accL); deload('ACC', accL);
      push('INT', intL, { controlLast: true }); deload('INT', intL, { cycleReview: true });
      // Single lourd (§7.6, v0.8) : hors déficit, une semaine d'Intensification sur deux en remontant depuis le single
      // de contrôle (semaine 2 d'un bloc de 4). Le cycle touche ainsi 90 % deux fois au lieu d'une.
      if (o.phase !== 'deficit') weeks.forEach(function (w) { if (w.block === 'INT' && w.k < w.L && (w.L - w.k) % 2 === 0) w.single = true; });
    } else {
      let W = o.goal === 'comp16' ? 16 : o.weeks;
      // Étape 3 : prépa longue (W > 20) → cycles off-season complets avant la prépa
      if (W > PLANNER.longPrep) {
        const cyc = buildPlan({ goal: 'offseason', phase: o.phase, level: o.level });
        let k = Math.ceil((W - PLANNER.longPrep) / cyc.length);
        if (W - k * cyc.length < PLANNER.minPrep) k -= 1;
        for (let c = 0; c < k; c++) cyc.forEach(function (x) { weeks.push(Object.assign({}, x, { cycle: c + 1 })); });
        W -= k * cyc.length;
      }
      const p = planPrep(W, o.phase, o.plannerMode || 'bounded', 0);
      for (let i = 0; i < p.added; i++) weeks.push({ block: 'CALIB', k: 1, L: 1, added: true });
      p.mid.seq.forEach(function (b, i) { push(b, p.mid.lens[i]); if (p.mid.deloads.indexOf(i) >= 0) deload(b, p.mid.lens[i]); });
      ['R1', 'R2', 'R3'].slice(3 - p.R).forEach(function (pk, i) { weeks.push({ block: 'REAL', k: i + 1, L: p.R, peak: pk }); });
      if (p.W >= 2) weeks.push({ block: 'TAPER', k: 1, L: 1, peak: 'TAPER' });
      weeks.push({ block: 'COMP', k: 1, L: 1, peak: 'COMP' });
    }
    // Semaine d'introduction (§7.2) : elle remplace la 1re semaine du 1er bloc de charge, sans allonger le plan.
    // La vague du bloc ne change pas : il reprend à sa semaine 2.
    if (o.calib && !weeks.some(function (w) { return w.block === 'CALIB'; })) {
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

  // opt.pullups (v0.6, profil) : { weighted: false } pour des tractions sans lest (§9.7). state (v0.6) : état de la double
  // progression de cet exercice ({ load, target, level, top }, accessoryNext) ; il ajoute à la prescription les reps visées,
  // la charge et, pour les tractions sans lest, le niveau. Sans état ni option, la prescription est celle de la v0.5.
  function accessoryFor(accId, wk, phase, dayOffset, mods, opt, state) {
    const a = ACCESSORIES[accId];
    const pu = isUnweightedPullup(accId, opt);
    const st = state || null;
    const range = function (r) { return pu ? [PULLUP.range[0], (st && st.top) || PULLUP.range[1]] : r; };
    const withState = function (x, frozen) {
      if (pu) { const lv = (st && st.level) || 0; x.name = PULLUP.levels[lv]; x.level = lv; }
      if (frozen) x.frozen = true;
      if (!st) return x;
      if (st.load != null) { x.load = st.load; x.unit = ACC_UNIT[a.equip]; }
      if (!frozen) x.target = st.target == null ? x.reps[0] : pu ? Math.min(st.target, x.reps[1]) : Math.min(x.reps[1], Math.max(x.reps[0], st.target));
      return x;
    };
    if (wk.block === 'DELOAD') {
      const r = a.type === 'bodyweight' ? PULLUP.deload : ACC_REPS[a.type].ACC[0];
      return withState({ accId: accId, name: a.name, sets: ACC_SETS[phase].DELOAD, reps: [r, r], rir: '3–4' }, !!(st || pu));
    }
    if (wk.block === 'COMP') return null;
    if (wk.block === 'TAPER') {
      // §13.1 et INV-11 : haut du corps seulement, 1 série, rien à partir de J-7
      if (a.lower || dayOffset <= 7) return null;
      return withState({ accId: accId, name: a.name, sets: 1, reps: range(ACC_REPS[a.type].REAL), rir: '2–3' }, !!(st || pu));
    }
    const bk = wk.block === 'CALIB' ? 'ACC' : wk.block;
    let sets = wk.block === 'CALIB' ? 2 : ACC_SETS[phase][bk];
    // Lift prioritaire (§6.4) : +1 série sur son renforcement associé, dans la limite de 3 (INV-02)
    if (mods && a.assoc && mods.priorityLift === a.assoc) sets = Math.min(3, sets + 1);
    // Semaine chargée (§7.10) ou semaine de reprise (§14) : −1 série de renforcement, au moins 1
    if (wk.floorSets) sets = Math.max(1, sets - 1);
    return withState({ accId: accId, name: a.name, sets: sets, reps: range(ACC_REPS[a.type][bk]), rir: bk === 'REAL' ? '2–3' : '1–2' }, false);
  }
  // ---------- Double progression du renforcement (§9.7, v0.6)
  // Pas de charge : haltères +2 kg, barre +2,5 kg (l'incrément de l'athlète), machine et poulie +1 cran, lest +1,25 kg.
  const ACC_STEP = { dumbbell: 2, machine: 1, cable: 1, bodyweight: 1.25 };
  const ACC_UNIT = { dumbbell: 'kg', barbell: 'kg', machine: 'cran', cable: 'cran', bodyweight: 'kg de lest' };
  // Tractions sans lest (profil) : plage 6–10 dans tous les blocs. Quand toutes les séries sont en haut de plage au RIR visé,
  // le haut de plage monte d'une rep, jusqu'à 12 ; au-delà, niveau suivant, qui repart à 6–10 : tempo (descente en 3 s),
  // puis tempo et pause (1 s menton au-dessus de la barre). Sous 6 reps : sans élastique (matériel), on garde les reps
  // faites et on remonte d'une rep par séance ; un niveau au-dessus du premier redescend d'un niveau. Deload : 5 reps.
  const PULLUP = { range: [6, 10], topMax: 12, deload: 5,
    levels: ['Tractions', 'Tractions tempo (descente en 3 s)', 'Tractions tempo et pause (1 s menton au-dessus de la barre)'] };
  function isUnweightedPullup(accId, opt) { return ACCESSORIES[accId].equip === 'bodyweight' && !!(opt && opt.pullups && opt.pullups.weighted === false); }
  function accStep(a, opt) { return a.equip === 'barbell' ? (opt && typeof opt.inc === 'number' ? opt.inc : 2.5) : ACC_STEP[a.equip]; }
  // state : { load (null : à choisir à la 1re séance ; tractions : lest en kg, 0 au poids du corps), target (reps visées par
  //          série), level et top (tractions sans lest) } ; presc : prescription du jour (accessoryFor, avec l'état) ;
  // res : { done: true } (✓ : toutes les séries aux reps visées, au RIR visé), { sets: n } (v0.7 : n séries cochées),
  //       { reps: [..] } (détail), { skipped: true } (✗ : rien ne change), load (charge faite, si l'athlète l'a changée).
  // Règles : toutes les séries en haut de plage → +1 pas et retour en bas de plage ; une série sous le bas de plage → −5 %
  // (au moins un pas) et retour en bas de plage ; sinon +1 rep (au plus le haut de plage). Deload et affûtage : rien ne
  // change. Un changement de bloc garde la charge et ramène les reps visées dans la nouvelle plage.
  function accessoryNext(accId, state, presc, res, opt) {
    const a = ACCESSORIES[accId];
    const pu = isUnweightedPullup(accId, opt);
    const st = Object.assign({ load: a.equip === 'bodyweight' ? 0 : null, target: null, level: 0, top: null }, state || {});
    if (res && res.load != null) st.load = res.load;
    const out = function (change) { return { state: st, change: change }; };
    if (!presc || presc.frozen || !res || res.skipped) return out('none');
    // Une coche par série (v0.7, §10.5) : { sets: n } séries faites aux reps visées. Toutes cochées : comme ✓. S'il en
    // manque : rien ne change ('partial'), l'exercice ne progresse que sur une séance complète.
    if (res.sets != null && !(res.reps && res.reps.length)) {
      if (res.sets < presc.sets) return out(res.sets > 0 ? 'partial' : 'none');
      res = Object.assign({}, res, { done: true });
    }
    const lo = presc.reps[0], hi = presc.reps[1];
    const target = st.target == null ? lo : pu ? Math.min(st.target, hi) : Math.min(hi, Math.max(lo, st.target));
    const reps = res.reps && res.reps.length ? res.reps : res.done ? [target] : null;
    if (!reps) return out('none');
    const minR = Math.min.apply(null, reps);
    if (pu) {
      const top = st.top || PULLUP.range[1];
      if (minR < lo) {
        if (st.level > 0) { st.level -= 1; st.top = PULLUP.topMax; st.target = PULLUP.range[1]; return out('level_down'); }
        st.target = Math.max(1, minR + 1); return out('below_range');
      }
      if (minR >= top) {
        if (top < PULLUP.topMax) { st.top = top + 1; st.target = top + 1; return out('range_up'); }
        if (st.level < PULLUP.levels.length - 1) { st.level += 1; st.top = PULLUP.range[1]; st.target = PULLUP.range[0]; return out('level_up'); }
        st.target = top; return out('max');
      }
      st.target = Math.min(top, minR + 1); return out('reps_up');
    }
    const step = accStep(a, opt);
    if (minR < lo) {
      // Poids du corps sans lest : élastique d'assistance (§9.7)
      if (a.equip === 'bodyweight' && !(st.load > 0)) { st.target = lo; return out('assist'); }
      if (st.load != null) st.load = +Math.max(0, Math.min(st.load - step, Math.round(st.load * 0.95 / step) * step)).toFixed(2);
      st.target = lo; return out('load_down');
    }
    if (minR >= hi) { if (st.load != null) st.load = +(st.load + step).toFixed(2); st.target = lo; return out('load_up'); }
    st.target = Math.min(hi, minR + 1); return out('reps_up');
  }

  // ---------- Génération d'une semaine
  // o : { plan, w, tpl, phase, E, opt, mods, ratios (ratios appris des variantes, §11.4),
  //       pain (état de douleur, §12.4, v0.6), acc (état de la double progression du renforcement { accId: état }, §9.7, v0.6) } ;
  // opt (v0.6) : equipment (matériel en plus de la barre), inc (nombre ou { squat, bench, deadlift }), buffers { exId: b },
  // curves { lift: s }, pullups ({ weighted: false } : tractions sans lest)
  function optionsOf(o) {
    return Object.assign({ inc: 2.5, buffer: 0.02, delta: 1 }, o.opt || {}, o.ratios ? { ratios: o.ratios } : {});
  }
  function weekSessions(o) {
    const opt = optionsOf(o);
    let wk = o.plan[o.w];
    const tpl = TEMPLATES[o.tpl];
    // Semaine sans salle (§7.10, §14) : aucune séance
    if (wk.off) return tpl.days.map(function (d) { return { day: d.day, special: 'off', items: [], acc: [] }; });
    // Semaine chargée sans deload à déplacer (§7.10) : séries au plancher, RPE inchangés
    if (wk.busy && isLoadingWeek(wk)) wk = Object.assign({}, wk, { floorSets: true });
    // Compétition d'entraînement (§13.5, v0.6) : mini-affûtage, séries au plancher (≈ −30 % de volume)
    if (wk.meet && isLoadingWeek(wk)) wk = Object.assign({}, wk, { floorSets: true });
    const mods = Object.assign({}, o.mods || {}, { offsetRoles: adaptiveRoles(o.tpl) });
    mods.priorityRole = priorityRoleFor(o.tpl, wk.block, o.phase, mods, wk);
    // Douleur (§12.4, v0.6) : mouvement douloureux remplacé, RPE plafonné et −1 série sur les lifts de la zone
    const capsAt = function (dayName) { return o.pain ? painCaps(o.pain, 7 * o.w + DAY_INDEX[dayName], opt.equipment) : null; };
    const subOf = function (caps, exId) { const c = caps && caps.lifts[EXERCISES[exId].lift]; return (c && c.subs[exId]) || exId; };
    const painItem = function (item, caps) {
      const c = caps && caps.lifts[item.lift];
      if (!c || (c.cap >= 9 && !c.minus)) return item;
      return Object.assign({}, reshapeItem(item, { cap: c.cap, minus: c.minus }, e1rmOf(item.exId, o.E, opt.ratios), opt), { pain: true });
    };
    const painAcc = function (a, caps) {
      return caps && caps.acc[a.accId] ? Object.assign({}, a, { sets: Math.max(1, a.sets - 1), rir: '3–4', pain: true }) : a;
    };
    if (wk.peak) {
      const sched = PEAK[o.tpl][wk.peak];
      const weeksBefore = PEAK_WEEKS_BEFORE[wk.peak];
      const days = Object.keys(DAY_OFFSET).filter(function (d) { return sched[d] !== undefined; });
      return applyMissed(days.map(function (d) {
        const dayOffset = 7 * weeksBefore + DAY_OFFSET[d];
        const s = sched[d];
        if (s === 'rest' || s === 'meet') return { day: d, j: dayOffset, special: s, items: [], acc: [] };
        const caps = capsAt(d);
        const items = s.map(function (en) {
          // Le mock, les ouvertures et les % de l'ouverture restent sur le mouvement de compétition. Les variantes en
          // place au début de la prépa y restent (pas de rotation en prépa, §5.4, §5.6)
          const fixed = ['mock', 'opener', 'pctop'].indexOf(en[2]) >= 0;
          const base = fixed ? en[0] : variantFor(en[0], en[1], o.variants);
          const sub = fixed ? base : subOf(caps, base);
          const it = peakSlot(sub === en[0] ? en : [sub].concat(en.slice(1)), wk.peak, o.phase, o.E, opt);
          if (base !== en[0]) it.slot = slotKey(en[0], en[1]);
          return painItem(sub === base ? it : Object.assign(it, { replaces: base }), caps);
        });
        const tday = tpl.days.find(function (x) { return x.day === d; });
        const isMock = items.some(function (it) { return it.role === 'mock'; });
        const acc = (tday && !isMock && wk.peak !== 'COMP')
          ? tday.acc.map(function (a) { return accessoryFor(a, wk, o.phase, dayOffset, mods, opt, o.acc && o.acc[a]); }).filter(Boolean).map(function (a) { return painAcc(a, caps); }) : [];
        return { day: d, j: dayOffset, items: items, acc: acc };
      }), wk.missed);
    }
    // Deload partiel (§12.6, v0.6) : les créneaux du lift fatigué passent en deload, référence = semaine où la fatigue est apparue
    const partial = wk.deloadLifts && wk.deloadRef
      ? { block: 'DELOAD', prevBlock: wk.deloadRef.block, prevK: wk.deloadRef.k, prevL: wk.deloadRef.L, wavePhase: wk.wavePhase } : null;
    const res = applyMissed(tpl.days.map(function (d) {
      const caps = capsAt(d.day);
      const items = d.slots.map(function (sl) {
        // Variante en vigueur du créneau (rotation, §5.6), puis substitution en cas de douleur (§12.4)
        const base = variantFor(sl[0], sl[1], o.variants);
        const exId = subOf(caps, base), role = sl[1], lift = EXERCISES[exId].lift;
        const part = partial && wk.deloadLifts.indexOf(lift) >= 0;
        const lines = wk.block === 'DELOAD' ? deloadSlot(exId, role, wk, o.phase, o.E, opt, mods)
          : part ? deloadSlot(exId, role, partial, o.phase, o.E, opt, mods) : loadingSlot(exId, role, wk, o.phase, o.E, opt, mods);
        const it = { exId: exId, name: EXERCISES[exId].name, lift: lift, role: role, lines: lines };
        if (base !== sl[0]) it.slot = slotKey(sl[0], sl[1]);
        if (exId !== base) it.replaces = base;
        if (part) it.partialDeload = true;
        return painItem(it, caps);
      });
      const acc = d.acc.map(function (a) { return accessoryFor(a, wk, o.phase, 99, mods, opt, o.acc && o.acc[a]); }).filter(Boolean).map(function (a) { return painAcc(a, caps); });
      return { day: d.day, items: items, acc: acc };
    }), wk.missed);
    return wk.meet ? withMeet(res, wk, o, opt) : res;
  }
  // Séances manquées de la semaine (§14), dans l'ordre
  function applyMissed(sessions, missed) {
    return (missed || []).reduce(function (s, day) { return missedSession(s, day).sessions; }, sessions);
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
  // gap (facultatif, « de combien ? ») : reps en réserve de plus (plus facile : 1, 2 ou 3 pour « 3 ou plus ») ou de moins
  // (plus dur : 1, ou 2 pour « à la limite »). Sans réponse : 1.
  const GAP = { easier: [1, 2, 3], harder: [1, 2] };
  function implicitRpe(status, target, gap) {
    const g = gap == null ? 1 : gap;
    if (status === 'easier') return Math.max(4, target - g);
    if (status === 'harder') return Math.min(10, target + g);
    if (status === 'failed') return 10;
    return target;
  }
  // s : pente de la courbe reps-% du lift (§11.5, v0.6), 1 par défaut
  function observeTopSet(line, status, repsDone, gap, s) {
    const reps = status === 'failed' ? Math.max(1, repsDone == null ? line.reps - 1 : repsDone) : line.reps;
    const rpe = implicitRpe(status, line.rpe, gap);
    return { status: status, reps: reps, rpe: rpe, gap: status === 'easier' || status === 'harder' ? (gap == null ? 1 : gap) : 0, e1rm: line.load / pct(reps, rpe, s) };
  }
  // Back-offs recalculées depuis le top set réel (§9.3), avec les règles du §10.3. opt : options résolues de l'exercice
  // (optFor) quand l'incrément dépend du lift ; le buffer et la pente s en viennent aussi.
  function backoffAfter(topLine, boLine, obs, opt) {
    opt = Object.assign({ inc: 2.5, buffer: 0.02 }, opt || {});
    const inc = incOf(opt.lift, opt);
    const minus10 = roundLoad(topLine.load * 0.9, inc);
    // Règle 5 : échec → arrêt de l'exercice, ou 1 back-off à −10 % au choix
    if (obs.status === 'failed') return Object.assign({}, boLine, { n: 1, load: minus10, rule: 5, optional: true });
    // Règle 3 : RPE ≥ 9,5 alors que la cible était ≤ 8,5 → une seule back-off à −10 %
    if (obs.rpe >= 9.5 && topLine.rpe <= 8.5) return Object.assign({}, boLine, { n: 1, load: minus10, rule: 3 });
    const load = Math.min(roundLoad(obs.e1rm * pct(boLine.reps, boLine.rpe, opt.s) * (1 - opt.buffer), inc), topLine.load - inc);
    // Règle 2 : RPE ≥ cible + 1 → une back-off de moins (au moins 1). Règle 4 : jamais de série en plus.
    const fewer = obs.rpe >= topLine.rpe + 1;
    return Object.assign({}, boLine, { n: fewer ? Math.max(1, boLine.n - 1) : boLine.n, load: load, rule: fewer ? 2 : obs.rpe <= topLine.rpe - 1 ? 4 : 1 });
  }
  // Après un single lourd (§7.6, v0.8) : le top set et les back-offs repartent du single réel, comme les back-offs
  // repartent du top set (§9.3). lines : [single fait (sa charge réelle), top set, back-offs] ; obs : observation du
  // single (observeTopSet) ; loadChanged : charge faite ≠ charge prescrite.
  // « Comme prévu » à la charge prescrite : rien ne change. Raté : arrêt de l'exercice, ou 1 série à −10 % au choix
  // (règle 5). RPE ≥ 9,5 pour 8 prévu : une seule série à −10 % (règle 3). Sinon le top set est recalculé depuis l'e1RM
  // du jour, et les back-offs depuis ce top set ; RPE ≥ prévu + 1 : une back-off de moins, au moins 1 (règle 2). Jamais
  // de série en plus (règle 4). Rend { top, bo, rule } ; top : null quand il saute (règles 3 et 5).
  function afterSingle(lines, obs, opt, loadChanged) {
    opt = Object.assign({ inc: 2.5, buffer: 0.02 }, opt || {});
    const inc = incOf(opt.lift, opt);
    const single = lines[0], top = lines[1], bo = lines[2] || null;
    if (obs.status === 'as_planned' && !loadChanged) return { top: top, bo: bo, rule: 1 };
    const minus10 = roundLoad(single.load * 0.9, inc);
    const one = function (rule, optional) {
      return { top: null, bo: Object.assign({}, bo || top, { kind: 'backoff', n: 1, load: minus10, rule: rule }, optional ? { optional: true } : {}), rule: rule };
    };
    if (obs.status === 'failed') return one(5, true);
    if (obs.rpe >= 9.5 && single.rpe <= 8.5) return one(3, false);
    const t = Math.min(roundLoad(obs.e1rm * pct(top.reps, top.rpe, opt.s), inc), single.load - inc);
    const fewer = obs.rpe >= single.rpe + 1;
    const outTop = Object.assign({}, top, { load: t });
    let outBo = null;
    if (bo) {
      const eTop = t / pct(top.reps, top.rpe, opt.s);
      outBo = Object.assign({}, bo, { n: fewer ? Math.max(1, bo.n - 1) : bo.n,
        load: Math.min(roundLoad(eTop * pct(bo.reps, bo.rpe, opt.s) * (1 - opt.buffer), inc), t - inc) });
    }
    return { top: outTop, bo: outBo, rule: fewer ? 2 : obs.rpe <= single.rpe - 1 ? 4 : 1 };
  }

  // Lissage (§11.3). « Comme prévu » confirme la prédiction : l'e1RM ne bouge pas, sauf si la charge faite n'est pas
  // la charge prescrite (série témoin +2,5 %, charge modifiée) : c'est alors une vraie mesure.
  // Tendance : deux validations de suite dans le même sens sur un lift → α = 0,6 (un écart systématique, pas du bruit).
  const ALPHA = { standard: 0.4, trend: 0.6, control: 0.6, calib: 0.6, heavySingle: 0.8, outlier: 0.15, outlierConfirmed: 0.4 };
  const OUTLIER = 0.08;
  function direction(status) { return status === 'easier' ? 1 : status === 'harder' || status === 'failed' ? -1 : 0; }
  // extra : { explicit : écart donné avec « de combien » (2 reps ou plus), loadChanged : charge faite ≠ charge prescrite,
  //          legacyOutlier : règle de la v0.4 pour un écart confirmé (α = 0,4), pour les simulations }
  function updateE1rm(current, obsE1rm, status, kind, prevStatus, extra) {
    extra = extra || {};
    if (status === 'as_planned' && !extra.loadChanged) return { value: current, alpha: 0, deviation: 0, trend: false };
    let a = kind === 'heavySingle' ? ALPHA.heavySingle : kind === 'control' ? ALPHA.control : kind === 'calib' ? ALPHA.calib : ALPHA.standard;
    const trend = prevStatus != null && direction(prevStatus) !== 0 && direction(prevStatus) === direction(status);
    if (trend) a = Math.max(a, ALPHA.trend);
    // Sortie de sèche (§8.5) : pendant 2 semaines, le lissage est aussi réactif qu'en tendance
    if (extra.reactive) a = Math.max(a, ALPHA.trend);
    const dev = (obsE1rm - current) / current;
    // Écart > 8 % : confirmation demandée (erreur de saisie ?), α = 0,15. Confirmé par la validation précédente (tendance)
    // ou par un écart donné explicitement (« 2 reps de plus », « 3 ou plus », « à la limite »), c'est une mesure normale :
    // il garde l'α du cas (0,4 ; 0,6 en tendance, en calibration ou sur un single de contrôle). Avant la v0.5, un écart
    // confirmé repassait à 0,4 (legacyOutlier, gardé pour les simulations de la v0.4) : avec une tendance, « 3 ou plus »
    // pouvait alors faire moins bouger l'e1RM que « 2 », justement quand c'était beaucoup trop facile.
    if (Math.abs(dev) > OUTLIER) {
      if (!(trend || extra.explicit)) a = ALPHA.outlier;
      else if (extra.legacyOutlier) a = ALPHA.outlierConfirmed;
    }
    return { value: current + a * (obsE1rm - current), alpha: a, deviation: dev, trend: trend };
  }
  // Mise à jour de l'état après un top set ou un single validé (§10.5, §11.3, §11.4).
  // Le mouvement de compétition met à jour l'e1RM du lift. Une variante transfère 50 % de son écart (déjà lissé) vers
  // l'e1RM du lift, comme en v0.4 ; si le mouvement de compétition a une donnée de moins de 14 jours, un quart de cet
  // écart corrige aussi le ratio de la variante, dans sa plage du §5.3. Les simulations (§11.8) ont départagé :
  // tout mettre sur le ratio privait l'e1RM du lift de 2 top sets sur 3 et le suivait moins bien ; ne rien mettre sur
  // le ratio (v0.4) laissait un ratio faux tirer l'e1RM du lift à chaque séance.
  // st : { E: { lift }, ratios: { exId }, prev: { lift: dernier statut }, lastComp: { lift: jour } }
  // v : { exId, line, status, repsDone, gap, kind: 'standard' | 'control' | 'calib', day, loadChanged, legacyOutlier,
  //       technique (technique dégradée, v0.6), role (rôle du créneau), failCut (règle des échecs répétés, §14) }
  // mode : 'lift' (mouvement de compétition), 'transfer+ratio' (variante, lift récent), 'transfer' (variante seule)
  const RATIO_WINDOW_DAYS = 14, TRANSFER = 0.5, RATIO_SHARE = 0.25;
  function applyTopSet(st, v) {
    const lift = EXERCISES[v.exId].lift;
    const E = Object.assign({}, st.E), ratios = Object.assign({}, st.ratios), prev = Object.assign({}, st.prev), lastComp = Object.assign({}, st.lastComp);
    const r = ratioOf(v.exId, ratios);
    const obs = observeTopSet(v.line, v.status, v.repsDone, v.gap, curveOf(st, lift, v));
    const eEx = E[lift] * r;
    const reactive = st.reactiveUntil != null && v.day != null && v.day <= st.reactiveUntil;
    let u = updateE1rm(eEx, obs.e1rm, v.status, v.kind || 'standard', prev[lift], { explicit: obs.gap >= 2, loadChanged: !!v.loadChanged, legacyOutlier: !!v.legacyOutlier, reactive: reactive });
    // Technique dégradée (v0.6) : la série ne fait pas monter l'e1RM (une charge levée avec une technique qui casse
    // n'est pas une force acquise) ; elle peut le faire baisser
    if (v.technique && u.value > eEx) u = Object.assign({}, u, { value: eEx, techClamped: true });
    let mode;
    // Jour inconnu (v.day absent) : la donnée est considérée comme récente
    const recent = Object.prototype.hasOwnProperty.call(lastComp, lift) &&
      (v.day == null || lastComp[lift] == null || v.day - lastComp[lift] <= RATIO_WINDOW_DAYS);
    if (v.exId === lift) { E[lift] = u.value; lastComp[lift] = v.day == null ? null : v.day; mode = 'lift'; }
    else {
      const dV = u.value - eEx, e0 = E[lift];
      E[lift] = e0 + TRANSFER * dV / r;
      if (recent) {
        const rg = EXERCISES[v.exId].range;
        ratios[v.exId] = Math.min(rg[1], Math.max(rg[0], r + RATIO_SHARE * dV / e0)); mode = 'transfer+ratio';
      } else mode = 'transfer';
    }
    prev[lift] = v.status;
    // Les autres champs de l'état (fenêtre de sortie de sèche, buffers, indicateurs…) sont conservés
    const out = Object.assign({}, st, { E: E, ratios: ratios, prev: prev, lastComp: lastComp });
    // Indicateurs (v0.6) : technique dégradée, et échecs répétés sur un même créneau (§14) : 2 top sets ratés en 14 jours
    // → un indicateur technique. 2 indicateurs en 14 jours sur un lift : plafond RPE −0,5 (techniqueCap).
    let repeatedFail = false;
    if (v.technique || v.status === 'failed') {
      const day = v.day == null ? null : v.day;
      const recent = function (xs) { return (xs || []).filter(function (d) { return day == null || d == null || day - d < TECH.window; }); };
      const tech = Object.assign({}, st.tech), fails = Object.assign({}, st.fails);
      if (v.technique) tech[lift] = recent(tech[lift]).concat([day]);
      if (v.status === 'failed') {
        const key = v.exId + '|' + (v.role || '');
        const list = recent(fails[key]).concat([day]);
        if (list.length >= 2) {
          repeatedFail = true; fails[key] = [];
          if (!v.technique) tech[lift] = recent(tech[lift]).concat([day]);
          // e1RM −2,5 % : option (RULES.failCut). Les simulations ne la justifient pas : après deux échecs, la tendance
          // (α = 0,6) a déjà fait baisser l'e1RM, et la règle ne change l'erreur de suivi que de 0,01 % (§11.8).
          if (v.failCut != null ? v.failCut : RULES.failCut) {
            if (v.exId === lift) E[lift] *= 1 - TECH.failCut;
            else { const rg = EXERCISES[v.exId].range; ratios[v.exId] = Math.max(rg[0], ratioOf(v.exId, ratios) * (1 - TECH.failCut)); }
          }
        } else fails[key] = list;
      }
      out.tech = tech; out.fails = fails;
    }
    return { st: out, obs: obs, update: u, mode: mode, repeatedFail: repeatedFail };
  }
  const TECH = { window: 14, flags: 2, failCut: 0.025 };
  // Règles de la v0.6 qui touchent l'e1RM : adoptées par défaut seulement si les simulations le justifient (§11.8)
  const RULES = { failCut: false, straightTransfer: false, rpeCurve: false };
  // Plafond « technique » d'un lift : 2 indicateurs en 14 jours → RPE max −0,5 (mods.techCap). Posé tout de suite,
  // levé seulement au début d'un bloc (INV-09), comme le déficit agressif. prev : plafond en cours.
  function techniqueCap(st, lift, day, prev, blockStart) {
    const n = ((st && st.tech && st.tech[lift]) || []).filter(function (d) { return day == null || d == null || day - d < TECH.window; }).length;
    const on = n >= TECH.flags;
    return { cap: on || (!!prev && !blockStart), count: n, note: on };
  }
  // Rappel (§10.5) : 6 top sets de suite « comme prévu » sur un lift → l'app rappelle à quoi servent les boutons
  const NUDGE_STREAK = 6;
  function needsFeedbackNudge(statuses) {
    if (statuses.length < NUDGE_STREAK) return false;
    return statuses.slice(-NUDGE_STREAK).every(function (s) { return s === 'as_planned'; });
  }

  // ---------- v0.6 · Retours sur les back-offs et les séries droites (§9.3, §11.4), courbe reps-% personnelle (§11.5)
  // Sur une back-off ou une série droite, le ressenti est facultatif : ✓ (le RPE prévu), ou les boutons « plus facile » et
  // « plus dur » avec « de combien ? », comme sur un top set (§10.5). Les back-offs ne font jamais bouger l'e1RM (§11.2).
  // Pente s du lift (§11.5) : v.s, sinon celle de l'état (st.curves), sinon 1
  function curveOf(st, lift, v) {
    if (v && v.s != null) return v.s;
    return st && st.curves && st.curves[lift] != null ? st.curves[lift] : 1;
  }
  function clampRatio(exId, x) {
    const rg = EXERCISES[exId].range;
    return rg ? Math.min(rg[1], Math.max(rg[0], x)) : x;
  }
  // Buffer de fatigue appris par exercice (§9.3) : b ← clamp(b + 0,01 × (RPE moyen des back-offs − RPE prévu) ; 0 ; 6 %).
  // RPE d'une back-off : celui saisi, sinon celui du geste (✓ : le RPE prévu ; raté : 10). Seules comptent les back-offs
  // calculées avec le buffer (règles 1, 2 et 4 du §10.3), pas celles à −10 % fixe (règles 3 et 5). Des back-offs toujours
  // validées ✓ laissent b à 2 %.
  const BUFFER = { start: 0.02, step: 0.01, min: 0, max: 0.06 };
  function learnBuffer(b, boLine, sets) {
    b = b == null ? BUFFER.start : b;
    if (!boLine || boLine.rpe == null || boLine.rule === 3 || boLine.rule === 5) return b;
    const xs = (sets || []).map(function (x) { return (x.rpe != null ? x.rpe : implicitRpe(x.status || 'as_planned', boLine.rpe, x.gap)) - boLine.rpe; });
    if (!xs.length) return b;
    return +Math.min(BUFFER.max, Math.max(BUFFER.min, b + BUFFER.step * sumOf(xs) / xs.length)).toFixed(4);
  }
  // État : st.buffers { exId: b }. v : { exId, line (back-off faite, avec sa règle du §10.3), sets: [{ status, gap, rpe }] }
  function applyBackoffs(st, v) {
    const buffers = Object.assign({}, st.buffers);
    const before = buffers[v.exId] != null ? buffers[v.exId] : BUFFER.start;
    buffers[v.exId] = learnBuffer(before, v.line, v.sets);
    return { st: Object.assign({}, st, { buffers: buffers }), before: before, buffer: buffers[v.exId] };
  }
  // Séries droites (créneaux Technique, séries droites de Réalisation et d'Affûtage) : une série droite compte × 0,5 (§11.2),
  // donc l'écart lissé (§11.3, tendance comprise, sur l'exercice) est moitié moindre que celui d'un top set. Par défaut, il
  // ne sert qu'au ratio d'une variante, en entier, quand le mouvement de compétition a une donnée de moins de 14 jours : sa
  // propre mesure fait foi, l'écart vient de la variante. Les créneaux Technique apprennent ainsi leur ratio ; l'e1RM du lift
  // ne bouge pas. Règle candidate (RULES.straightTransfer) : le partage des top sets (50 % au lift, 25 % au ratio), et le
  // mouvement de compétition en séries droites qui met à jour son e1RM ; les simulations la départagent (§11.8).
  // v : { exId, line, status, gap, repsDone, day, technique, loadChanged, transfer (force la règle) }
  const STRAIGHT = { weight: 0.5, ratioShare: 1 };
  function applyStraightSet(st, v) {
    const line = v.line, lift = EXERCISES[v.exId].lift;
    if (!line || line.kind !== 'straight' || line.rpe == null) return { st: st, mode: 'none', dV: 0 };
    const E = Object.assign({}, st.E), ratios = Object.assign({}, st.ratios), prevS = Object.assign({}, st.prevStraight);
    const r = ratioOf(v.exId, ratios);
    const obs = observeTopSet(line, v.status, v.repsDone, v.gap, curveOf(st, lift, v));
    const eEx = E[lift] * r;
    const u = updateE1rm(eEx, obs.e1rm, v.status, 'standard', prevS[v.exId], { explicit: obs.gap >= 2, loadChanged: !!v.loadChanged });
    let dV = STRAIGHT.weight * (u.value - eEx);
    if (v.technique && dV > 0) dV = 0;
    const transfer = v.transfer != null ? v.transfer : RULES.straightTransfer;
    const lastComp = st.lastComp || {};
    const recent = Object.prototype.hasOwnProperty.call(lastComp, lift) && (v.day == null || lastComp[lift] == null || v.day - lastComp[lift] <= RATIO_WINDOW_DAYS);
    let mode = 'none';
    if (dV !== 0) {
      if (v.exId === lift) { if (transfer) { E[lift] += dV; mode = 'lift'; } }
      else if (transfer) {
        const e0 = E[lift];
        E[lift] = e0 + TRANSFER * dV / r; mode = 'transfer';
        if (recent) { ratios[v.exId] = clampRatio(v.exId, r + RATIO_SHARE * dV / e0); mode = 'transfer+ratio'; }
      } else if (recent) { ratios[v.exId] = clampRatio(v.exId, r + STRAIGHT.ratioShare * dV / E[lift]); mode = 'ratio'; }
    }
    prevS[v.exId] = v.status;
    return { st: Object.assign({}, st, { E: E, ratios: ratios, prevStraight: prevS }), obs: obs, update: u, dV: dV, mode: mode };
  }
  // Courbe reps-% personnelle (§11.5). Avec la pente s0 en vigueur, un athlète dont la vraie pente est s fait ses séries à
  // un RPE décalé de d ≈ c + β × (n − 1), n = reps + 10 − RPE prévu, avec β = 1 − s0 / s (c : écart commun, l'e1RM). Le
  // moteur estime β par moindres carrés sur les écarts de ressenti (RPE implicite ou saisi − RPE prévu ; raté : reps
  // manquées comprises), centrés semaine par semaine : seules comptent les différences entre créneaux d'une même semaine
  // (un single, un 5, un 7), pas la fatigue qui monte ni l'e1RM qui bouge d'une semaine à l'autre. Si β est net (au moins
  // 3 erreurs types, chaque semaine centrée comptant pour un degré de liberté) sur au moins 30 séries valides (reps ≤ 8,
  // RPE prévu ≥ 6, §11.1) faites avec s0 : s = s0 / (1 − β), borné à [0,7 ; 1,3]. β pas net : s0 reste (changed: false).
  // Moins de 30 séries ou une seule taille de série par semaine : null. Seul un β grand passe le seuil : la première
  // correction dépasse souvent la vraie pente, et la suivante, sur des séries neuves, la ramène.
  // sets : [{ day, reps, target, rpe, repsDone (raté) }] d'un même lift, faits avec s0
  const CURVE = { min: 0.7, max: 1.3, minSets: 30, z: 3, maxReps: 8, minRpe: 6 };
  function fitRpeCurve(sets, s0) {
    s0 = s0 == null ? 1 : s0;
    const ok = (sets || []).filter(function (x) { return x.reps <= CURVE.maxReps && x.target >= CURVE.minRpe && x.rpe != null; });
    if (ok.length < CURVE.minSets) return null;
    const by = {};
    ok.forEach(function (x) { const k = Math.floor((x.day || 0) / 7); (by[k] = by[k] || []).push(x); });
    const xs = [], ys = [];
    let groups = 0;
    Object.keys(by).forEach(function (k) {
      const g = by[k].map(function (x) {
        const n = x.reps + 10 - x.target, done = x.repsDone == null ? x.reps : x.repsDone;
        return { x: n - 1, y: n - (done + 10 - x.rpe) };
      });
      if (g.length < 2) return;
      groups++;
      const mx = sumOf(g.map(function (p) { return p.x; })) / g.length, my = sumOf(g.map(function (p) { return p.y; })) / g.length;
      g.forEach(function (p) { xs.push(p.x - mx); ys.push(p.y - my); });
    });
    const sxx = sumOf(xs.map(function (v) { return v * v; }));
    if (xs.length < CURVE.minSets || sxx < 1e-9) return null;
    const beta = sumOf(xs.map(function (v, i) { return v * ys[i]; })) / sxx;
    const res = sumOf(ys.map(function (v, i) { return (v - beta * xs[i]) * (v - beta * xs[i]); }));
    // Degrés de liberté : chaque semaine centrée en consomme un (sa moyenne), et la pente un de plus
    const se = Math.sqrt(res / Math.max(1, xs.length - groups - 1) / sxx);
    const out = { s: s0, beta: beta, se: se, sets: ok.length, changed: false };
    if (Math.abs(beta) < CURVE.z * se || beta >= 0.9) return out;
    out.s = +Math.min(CURVE.max, Math.max(CURVE.min, s0 / (1 - beta))).toFixed(2);
    out.changed = out.s !== s0;
    return out;
  }

  // ---------- Séance du jour (v0.6) : check-in, série témoin, règles d'arrêt, douleur (§10.1 à §10.4, §12.4)
  // Check-in en un geste : une note de forme de 1 à 5, facultative. 5 → Vert +, 4 et 3 → Normal, 2 → Orange, 1 → Rouge :
  // avec une seule note, seule la note maximale débloque Vert +. Les 5 questions du §10.1 restent une option (sommeil,
  // énergie, courbatures, stress, motivation, chacune de 1, mauvais, à 5, très bien) : R = moyenne − 3, seuils décalés
  // de +0,25 en déficit agressif. Sans check-in : Normal.
  const ZONE_LABEL = { red: 'Rouge', orange: 'Orange', normal: 'Normal', green_plus: 'Vert +' };
  const NOTE_ZONE = { 1: 'red', 2: 'orange', 3: 'normal', 4: 'normal', 5: 'green_plus' };
  const READINESS = { greenPlus: 0.75, orange: -0.5, red: -1.25, aggressiveShift: 0.25, f3: -0.75 };
  function readinessR(c) {
    if (!c) return null;
    if (c.note != null) return Math.min(5, Math.max(1, Math.round(c.note))) - 3;
    if (c.answers && c.answers.length) return sumOf(c.answers) / c.answers.length - 3;
    return null;
  }
  function readiness(c, ctx) {
    const R = readinessR(c);
    if (R == null) return { zone: 'normal', R: null, source: null };
    if (c.note != null) return { zone: NOTE_ZONE[R + 3], R: R, source: 'note' };
    const sh = ctx && ctx.aggressive ? READINESS.aggressiveShift : 0, eps = 1e-9;
    const zone = R <= READINESS.red + sh + eps ? 'red' : R <= READINESS.orange + sh + eps ? 'orange'
      : R >= READINESS.greenPlus + sh - eps ? 'green_plus' : 'normal';
    return { zone: zone, R: R, source: 'questions' };
  }
  // F3 (§12.1) : moyenne de R sur 7 jours ≤ −0,75, soit une note moyenne de 2,25 ou moins. checkins : [{ day, note | answers }]
  function readiness7(checkins, end) {
    const xs = (checkins || []).filter(function (c) { return c.day > end - 7 && c.day <= end; })
      .map(readinessR).filter(function (r) { return r != null; });
    return xs.length ? sumOf(xs) / xs.length : null;
  }

  // Série témoin (§9.6, §10.2) : le palier d'échauffement à 90 % du top set, pour 1 rep.
  const WITNESS = { pct: 0.9, bonus: 0.025 };
  function witnessSet(topLine, opt) {
    const inc = incOf(opt && opt.lift, opt);
    return { kind: 'witness', n: 1, reps: 1, load: Math.min(roundLoad(WITNESS.pct * topLine.load, inc), topLine.load - inc) };
  }
  // Échauffements (§9.6, v0.6) : rampe vers la 1re charge de travail W, hors plafonds, toujours strictement sous W (INV-03).
  // Barre × 8–10, puis 40 % × 5, 55 % × 3, 70 % × 2, 80 % × 1, 90 % × 1, et 95 % × 1 si W est un single à 90 % de l'e1RM
  // ou plus, ou une ouverture (mock meet, séance d'ouverture). Deadlift : pas de barre à vide, 1er palier à 40 % de W et au
  // moins 60 kg (la barre avec deux disques de 20 kg, à la bonne hauteur). Lift déjà échauffé dans la séance : on démarre à
  // 55 %. Paliers arrondis à l'incrément du lift, au plus W − incrément. Fusion, du plus léger au plus lourd : un palier à
  // moins de 5 kg du dernier palier gardé disparaît, sauf la série témoin, qui prend sa place (le 1er palier reste). Le
  // palier à 90 % d'un top set, d'un single, d'un mock ou d'une ouverture est la série témoin (§10.2).
  // Rampe courte (v0.7) : des séries droites, de deload ou à un % de l'ouverture ne sont ni un top set ni une mesure ;
  // leur rampe s'arrête à 80 % : barre × 8–10, 40 % × 5, 60 % × 3, 80 % × 2, plus 90 % × 1 quand W atteint 85 % de
  // l'e1RM de l'exercice (doublés de la Réalisation et de l'affûtage).
  // o : { E, opt, ratios, warm (lift déjà échauffé) }
  const WARMUP = { bar: 20, barReps: [8, 10], steps: [[0.40, 5], [0.55, 3], [0.70, 2], [0.80, 1], [0.90, 1]], heavy: [0.95, 1], heavyAt: 0.90,
    light: [[0.40, 5], [0.60, 3], [0.80, 2]], lightHeavy: [0.90, 1], lightHeavyAt: 0.85,
    dlMin: 60, warmFrom: 0.55, merge: 5 };
  const WITNESS_KINDS = ['top', 'single', 'mock', 'opener'];
  function warmup(item, o) {
    o = o || {};
    const first = item.lines && item.lines[0];
    if (!first || first.load == null) return [];
    const opt = optFor(item.exId, optionsOf(o));
    const inc = opt.inc, W = first.load, isDl = EXERCISES[item.exId].lift === 'deadlift';
    if (W <= WARMUP.bar + 1e-9) return [];
    const e = o.E ? e1rmOf(item.exId, o.E, opt.ratios) : null;
    const heavy = first.kind === 'mock' || first.kind === 'opener' ||
      (first.reps === 1 && WITNESS_KINDS.indexOf(first.kind) >= 0 && e != null && W >= WARMUP.heavyAt * e - 1e-9);
    const hasWitness = WITNESS_KINDS.indexOf(first.kind) >= 0;
    const ramp = hasWitness ? WARMUP.steps.concat(heavy ? [WARMUP.heavy] : [])
      : WARMUP.light.concat(e != null && W >= WARMUP.lightHeavyAt * e - 1e-9 ? [WARMUP.lightHeavy] : []);
    const cand = [];
    if (!o.warm && !isDl) cand.push({ load: WARMUP.bar, reps: WARMUP.barReps[0], repsTo: WARMUP.barReps[1], bar: true });
    ramp.forEach(function (st) {
      if (o.warm && st[0] < WARMUP.warmFrom - 1e-9) return;
      let x = Math.min(roundLoad(st[0] * W, inc), W - inc);
      if (isDl && !o.warm) x = Math.max(x, WARMUP.dlMin);
      if (x >= W - 1e-9 || x < WARMUP.bar - 1e-9 || (!isDl && !o.warm && x <= WARMUP.bar + 1e-9)) return;
      cand.push({ load: x, reps: st[1], pct: st[0], witness: hasWitness && st[0] === WITNESS.pct });
    });
    // Fusion, du palier le plus léger au plus lourd
    const kept = [];
    cand.forEach(function (c) {
      const last = kept[kept.length - 1];
      if (!last || c.load - last.load >= WARMUP.merge - 1e-9) kept.push(c);
      else if (c.witness && kept.length > 1) kept[kept.length - 1] = c;
    });
    return kept.map(function (c) {
      const l = { kind: 'warmup', n: 1, reps: c.reps, load: c.load };
      if (c.repsTo) l.repsTo = c.repsTo;
      if (c.bar) l.bar = true;
      if (c.pct) l.pct = c.pct;
      if (c.witness) l.witness = true;
      return l;
    });
  }
  // Échauffements d'une séance : un lift déjà travaillé plus tôt dans la séance démarre à 55 %
  function sessionWarmups(session, o) {
    const warm = {};
    return Object.assign({}, session, {
      items: (session.items || []).map(function (it) {
        const w = warmup(it, Object.assign({}, o, { warm: !!warm[it.lift] }));
        warm[it.lift] = true;
        return Object.assign({}, it, { warmup: w });
      }),
    });
  }
  // La série témoin prime sur la note : « plus facile » ramène au moins en Normal et donne +2,5 % sur le top set, à la
  // place du +0,5 RPE de Vert + (sans cumul) ; « plus dur » donne au moins les effets Orange, sans bonus.
  function todayEffects(zone, feel) {
    if (feel === 'easier') return { zone: 'normal', loadBonus: WITNESS.bonus };
    if (feel === 'harder') return { zone: zone === 'red' ? 'red' : 'orange', loadBonus: 0 };
    return { zone: zone || 'normal', loadBonus: 0 };
  }
  // Effets d'une zone (§10.1). Vert + : top set +0,5 RPE sous le plafond du bloc. Orange : −0,5 RPE et une série de moins
  // (plancher 2). Rouge : −0,5 RPE et RPE 7 au plus, séries au plancher : jamais moins prudent qu'Orange, même quand le
  // RPE prévu est déjà de 7. cap : plafond RPE des bonus (null : pas de bonus).
  function zoneParams(eff, cap) {
    if (eff.zone === 'green_plus') return { delta: 0.5, bonusCap: cap };
    if (eff.zone === 'orange') return { delta: -0.5, minus: 1 };
    if (eff.zone === 'red') return { delta: -0.5, cap: 7, floor: true };
    return { loadBonus: eff.loadBonus, bonusCap: cap };
  }
  // Remodèle un créneau. p : { delta (RPE du top set, ou des séries droites quand il baisse), cap (RPE maximal),
  // minus (séries en moins, plancher 2), floor (2 séries), loadBonus (+2,5 % sur le top set), bonusCap (plafond RPE des
  // bonus ; null : pas de bonus) }. Quand le RPE du top set baisse, les back-offs gardent leur écart au top set et restent
  // sous sa charge (INV-05). Les deloads, le mock, les ouvertures et les % de l'ouverture ne changent pas.
  function reshapeItem(item, p, e, opt) {
    // Single lourd (v0.8) : dès que la séance est allégée (RPE abaissé ou plafonné, série en moins, plancher), il saute ;
    // le top set et les back-offs qui restent sont allégés comme d'habitude. Un bonus (Vert +, série témoin plus
    // facile) porte sur le single ; le top set et les back-offs gardent leur prescription, et l'app les recalcule
    // depuis le single réel (afterSingle).
    if (item.lines && item.lines[0] && item.lines[0].lead) {
      if (p.delta < 0 || p.cap != null || p.minus || p.floor) {
        return reshapeItem(Object.assign({}, item, { lines: item.lines.slice(1), singleDropped: true }), p, e, opt);
      }
      const o1 = optFor(item.exId, opt), s0 = item.lines[0];
      let sRpe = s0.rpe;
      if (p.delta > 0 && p.bonusCap != null) sRpe = Math.max(sRpe, Math.min(sRpe + p.delta, p.bonusCap));
      let sLoad = roundLoad(e * pct(1, sRpe, o1.s), o1.inc);
      if (p.loadBonus && p.bonusCap != null) sLoad = Math.max(sLoad, Math.min(roundLoad(sLoad * (1 + p.loadBonus), o1.inc), roundDown(e * pct(1, p.bonusCap, o1.s), o1.inc)));
      if (sRpe === s0.rpe && sLoad === s0.load) return item;
      return Object.assign({}, item, { lines: [Object.assign({}, s0, { rpe: sRpe, load: sLoad })].concat(item.lines.slice(1)) });
    }
    const lines = item.lines, first = lines && lines[0];
    if (!first || first.rpe == null || ['top', 'single', 'straight'].indexOf(first.kind) < 0) return item;
    opt = optFor(item.exId, opt);
    const sv = opt.s;
    const isStraight = first.kind === 'straight';
    let rpe = first.rpe;
    if (p.delta > 0 && !isStraight && p.bonusCap != null) rpe = Math.max(rpe, Math.min(rpe + p.delta, p.bonusCap));
    if (p.delta < 0) rpe = Math.max(6, rpe + p.delta);
    if (p.cap != null) rpe = Math.max(6, Math.min(rpe, p.cap));
    const total = sumOf(lines.map(function (l) { return l.n; }));
    const floor = Math.min(2, total);
    const n = p.floor ? floor : Math.max(floor, total - (p.minus || 0));
    const bonus = !isStraight && p.loadBonus && p.bonusCap != null ? p.loadBonus : 0;
    if (rpe === first.rpe && n === total && !bonus) return item;
    if (isStraight) return Object.assign({}, item, { lines: [Object.assign({}, first, { n: n, rpe: rpe, load: roundLoad(e * pct(first.reps, rpe, sv), opt.inc) })] });
    let top = roundLoad(e * pct(first.reps, rpe, sv), opt.inc);
    if (bonus) top = Math.max(top, Math.min(roundLoad(top * (1 + bonus), opt.inc), roundDown(e * pct(first.reps, p.bonusCap, sv), opt.inc)));
    const out = [Object.assign({}, first, { rpe: rpe, load: top })];
    const bo = lines[1];
    if (bo && n > 1) {
      const boRpe = Math.max(6, Math.min(bo.rpe, rpe - (first.rpe - bo.rpe)));
      const eDay = top / pct(first.reps, rpe, sv);
      out.push(Object.assign({}, bo, { n: n - 1, rpe: boRpe, load: Math.min(roundLoad(eDay * pct(bo.reps, boRpe, sv) * (1 - opt.buffer), opt.inc), top - opt.inc) }));
    }
    return Object.assign({}, item, { lines: out });
  }
  // Séance du jour. o : paramètres de weekSessions + { day, checkin ({ note } ou { answers }), witness ({ exId :
  // 'easier' | 'normal' | 'harder' }) }. Les bonus (Vert +, série témoin) ne s'appliquent qu'en ACC, TRANS et INT, jamais
  // une semaine allégée (décision hebdomadaire, reprise, semaine chargée), ni sur un lift en douleur ou en technique
  // dégradée ; Vert + jamais en déficit agressif (§10.1).
  function sessionToday(o) {
    const opt = optionsOf(o);
    const sessions = weekSessions(o);
    const s = sessions.find(function (x) { return x.day === o.day; });
    if (!s) return null;
    const wk = o.plan[o.w];
    const mods = Object.assign({}, o.mods || {}, { offsetRoles: adaptiveRoles(o.tpl) });
    const rd = readiness(o.checkin, { aggressive: !!mods.aggressive });
    if (s.special) return Object.assign({}, s, { zone: rd.zone, R: rd.R, swap: null });
    const caps = o.pain ? painCaps(o.pain, 7 * o.w + DAY_INDEX[o.day], opt.equipment) : null;
    const open = isLoadingWeek(wk) && !wk.floorSets && !wk.busy;
    const items = s.items.map(function (it) {
      const m = liftMods(mods, it.lift);
      const reduced = (wk.rpeAdj && wk.rpeAdj[it.lift] < 0) || m.techCap || !!(caps && caps.lifts[it.lift]);
      const cap = open && !reduced ? rpeMaxFor(wk.block, wk.wavePhase || o.phase, m) : null;
      const feel = (o.witness && o.witness[it.exId]) || null;
      const eff = todayEffects(rd.zone, feel);
      const p = zoneParams(eff, eff.zone === 'green_plus' && m.aggressive ? null : cap);
      return Object.assign({}, reshapeItem(it, p, e1rmOf(it.exId, o.E, opt.ratios), opt), { zone: eff.zone, witness: feel });
    });
    const acc = rd.zone === 'red' ? s.acc.map(function (a) { return Object.assign({}, a, { sets: Math.max(1, a.sets - 1) }); }) : s.acc;
    return { day: s.day, j: s.j, zone: rd.zone, R: rd.R, items: items, acc: acc,
      swap: rd.zone === 'red' && (isLoadingWeek(wk) || wk.block === 'CALIB') ? swapSuggestion(sessions, o.day) : null };
  }
  // Zone Rouge (§10.1) : échange proposé avec la séance la plus légère qui reste dans la semaine. Lourdeur d'une séance :
  // créneau Lourd 3, Volume ou Modéré 2, Technique 1. Les séances gardent leur contenu : INV-07 reste respecté.
  const ROLE_WEIGHT = { heavy: 3, volume: 2, medium: 2, technique: 1 };
  function heaviness(s) { return sumOf(s.items.map(function (it) { return ROLE_WEIGHT[it.role] || 0; })); }
  function swapSuggestion(sessions, day) {
    const i = sessions.findIndex(function (s) { return s.day === day; });
    if (i < 0 || sessions[i].special) return null;
    const h = heaviness(sessions[i]);
    let best = null;
    for (let j = i + 1; j < sessions.length; j++) {
      const s = sessions[j];
      if (s.special || !s.items.length) continue;
      const hj = heaviness(s);
      if (hj < h && (!best || hj < best.weight)) best = { day: s.day, weight: hj, from: h };
    }
    return best;
  }

  // Règles d'arrêt pendant les back-offs (§10.4, INV-04). set : back-off validée { status, gap, rpe (saisi), pain }.
  // RPE réalisé ≥ RPE prévu + 1,5, ou ≥ 9,5 → arrêt des back-offs restantes (ou −5 %) ; série manquée → arrêt ;
  // douleur ≥ 4/10 → arrêt de l'exercice et substitution (§12.4). En un geste, « plus dur » (+1) n'arrête pas,
  // « plus dur, à la limite » (+2) arrête.
  // ---------- Option VBT (§11.6, v0.6), désactivée par défaut : la vitesse complète le ressenti, elle ne le remplace pas.
  // Calibration par exercice : au moins 12 couples (vitesse moyenne du top set, RPE validé) sur au moins 21 jours, avec des
  // RPE qui varient d'au moins 1,5, et une vitesse qui baisse quand le RPE monte (droite v = a + b × RPE, b < 0). Avant,
  // la vitesse est enregistrée mais pas interprétée.
  const VBT = { minPairs: 12, minDays: 21, minSpread: 1.5, slow: 0.06, history: 4, loadTol: 0.025, boLoss: 0.15 };
  function vbtCalibrate(pairs) {
    const xs = (pairs || []).filter(function (p) { return p.v > 0 && p.rpe != null; });
    const n = xs.length;
    if (n < 2) return { ok: false, n: n };
    const mx = sumOf(xs.map(function (p) { return p.rpe; })) / n, my = sumOf(xs.map(function (p) { return p.v; })) / n;
    const sxx = sumOf(xs.map(function (p) { return (p.rpe - mx) * (p.rpe - mx); }));
    const b = sxx > 0 ? sumOf(xs.map(function (p) { return (p.rpe - mx) * (p.v - my); })) / sxx : 0;
    const days = xs.map(function (p) { return p.day == null ? 0 : p.day; });
    const rpes = xs.map(function (p) { return p.rpe; });
    const span = Math.max.apply(null, days) - Math.min.apply(null, days), spread = Math.max.apply(null, rpes) - Math.min.apply(null, rpes);
    return { ok: n >= VBT.minPairs && span >= VBT.minDays && spread >= VBT.minSpread - 1e-9 && b < 0, n: n, a: my - b * mx, b: b, days: span, spread: spread };
  }
  // Top set nettement plus lent (F2, §12.1) : vitesse sous la moyenne des 4 dernières séances à charge comparable (±2,5 %,
  // mêmes reps) de plus de 6 %. history : [{ load, reps, v }] du même exercice, du plus ancien au plus récent.
  function vbtSlow(history, set, cal) {
    if (!cal || !cal.ok || !set || set.v == null) return { slow: false, reason: 'non calibré' };
    const ref = (history || []).filter(function (h) { return h.v > 0 && h.reps === set.reps && Math.abs(h.load - set.load) <= VBT.loadTol * set.load + 1e-9; }).slice(-VBT.history);
    if (ref.length < VBT.history) return { slow: false, reason: 'historique court', n: ref.length };
    const m = sumOf(ref.map(function (h) { return h.v; })) / ref.length, drop = 1 - set.v / m;
    return { slow: drop >= VBT.slow - 1e-9, drop: drop, ref: m, n: ref.length };
  }
  // Perte de vitesse au fil des back-offs : 1 − v / v0 (vitesse de la 1re back-off), si la vitesse est calibrée
  function vbtLoss(set) {
    return set && set.calibrated && set.v != null && set.v0 > 0 ? 1 - set.v / set.v0 : null;
  }
  // VBT (option, §11.6) : set.v (vitesse moyenne de la série) et set.v0 (celle de la 1re back-off) ; une perte de vitesse
  // d'au moins VBT.boLoss arrête aussi, si la vitesse est calibrée pour l'exercice (set.calibrated).
  function backoffCheck(boLine, set, opt) {
    const inc = incOf(opt && opt.lift, opt);
    if (set.pain != null && set.pain >= PAIN.stop) return { action: 'stop_exercise', reason: 'pain' };
    if (set.status === 'failed') return { action: 'stop', reason: 'failed' };
    const rpe = set.rpe != null ? set.rpe : implicitRpe(set.status || 'as_planned', boLine.rpe, set.gap);
    const lighter = Math.min(roundLoad(boLine.load * 0.95, inc), boLine.load - inc);
    if (rpe >= boLine.rpe + 1.5 - 1e-9 || rpe >= 9.5) return { action: 'stop', reason: 'rpe', rpe: rpe, lighter: lighter };
    const loss = vbtLoss(set);
    if (loss != null && loss >= VBT.boLoss - 1e-9) return { action: 'stop', reason: 'velocity', rpe: rpe, loss: loss, lighter: lighter };
    return { action: 'continue', rpe: rpe };
  }

  // Douleur (§12.4). Une douleur ≥ 4/10 pendant un exercice l'arrête et active sa zone : le mouvement douloureux est
  // remplacé par le premier substitut disponible avec le matériel de l'athlète, et les lifts de la zone passent à −1 série
  // et RPE ≤ 7, jusqu'à 2 séances de suite sous 3/10. Retour ensuite par paliers : RPE ≤ 7,5 la première semaine, puis
  // +0,5 par semaine (INV-09). F6 : ≥ 4/10 sur la même zone 2 séances de suite. Consultation recommandée à 7/10, ou après
  // 14 jours de douleur : le moteur n'est pas un outil médical.
  const PAIN = { stop: 4, low: 3, lowSessions: 2, consult: 7, consultDays: 14, cap: 7, rampStep: 0.5 };
  const PAIN_ZONES = {
    shoulder: { label: 'Épaule', lifts: ['bench'], subs: { bench: ['bench_close', 'bench_larsen', 'bench_spoto'] } },
    knee: { label: 'Genou', lifts: ['squat'], subs: { squat: ['squat_tempo', 'squat_ssb'] } },
    low_back: { label: 'Bas du dos', lifts: ['deadlift', 'squat'], subs: { deadlift: ['dl_blocks'], squat: ['squat_hb'] } },
    elbow: { label: 'Coude', lifts: ['bench'], subs: {}, acc: ['triceps'] },
  };
  function isAvailable(exId, equipment) {
    return (EXERCISES[exId].needs || []).every(function (x) { return (equipment || []).indexOf(x) >= 0; });
  }
  function substituteFor(exId, zone, equipment) {
    const z = PAIN_ZONES[zone], list = (z && z.subs[EXERCISES[exId].lift]) || [];
    for (let i = 0; i < list.length; i++) if (list[i] !== exId && isAvailable(list[i], equipment)) return list[i];
    return null;
  }
  // state : { zone : { active, exId, lifts, since, low, streak, resolved, last } } ; rep : { zone, score, exId, day }.
  // Une zone hors du tableau (poignet, hanche…) touche le lift de l'exercice, sans substitut.
  function painUpdate(state, rep) {
    const st = Object.assign({}, state || {});
    const z = Object.assign({ active: false, low: 0, streak: 0 }, st[rep.zone] || {});
    if (rep.score >= PAIN.stop) {
      if (!z.active) {
        z.active = true; z.since = rep.day == null ? null : rep.day; z.exId = rep.exId || null;
        z.lifts = PAIN_ZONES[rep.zone] ? PAIN_ZONES[rep.zone].lifts.slice() : rep.exId ? [EXERCISES[rep.exId].lift] : [];
      }
      z.low = 0; z.streak += 1; z.resolved = null;
    } else {
      z.streak = 0;
      if (z.active) {
        z.low = rep.score < PAIN.low ? z.low + 1 : 0;
        if (z.low >= PAIN.lowSessions) { z.active = false; z.resolved = rep.day == null ? null : rep.day; z.low = 0; }
      }
    }
    z.last = rep.score;
    st[rep.zone] = z;
    return {
      state: st, stop: rep.score >= PAIN.stop, F6: z.streak >= 2,
      consult: rep.score >= PAIN.consult || (z.active && rep.day != null && z.since != null && rep.day - z.since >= PAIN.consultDays),
    };
  }
  // Effets de la douleur un jour donné : { lifts: { lift: { cap, minus, subs: { exId: substitut } } }, acc: { accId: true } }.
  // L'état suffit à retrouver chaque jour : une zone résolue le jour R était active de son début (since) à R − 1.
  function painCaps(state, day, equipment) {
    const out = { lifts: {}, acc: {} };
    const at = function (l) { return out.lifts[l] || (out.lifts[l] = { cap: 9, minus: 0, subs: {} }); };
    Object.keys(state || {}).forEach(function (zone) {
      const z = state[zone];
      const started = z.since == null || day >= z.since;
      if (started && (z.active || (z.resolved != null && day < z.resolved))) {
        (z.lifts || []).forEach(function (l) { const c = at(l); c.cap = Math.min(c.cap, PAIN.cap); c.minus = 1; });
        if (z.exId) { const sub = substituteFor(z.exId, zone, equipment); if (sub) at(EXERCISES[z.exId].lift).subs[z.exId] = sub; }
        ((PAIN_ZONES[zone] && PAIN_ZONES[zone].acc) || []).forEach(function (a) { out.acc[a] = true; });
      } else if (z.resolved != null && day >= z.resolved) {
        const cap = PAIN.cap + PAIN.rampStep * (Math.floor((day - z.resolved) / 7) + 1);
        if (cap < 9) (z.lifts || []).forEach(function (l) { const c = at(l); c.cap = Math.min(c.cap, cap); });
      }
    });
    return out;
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
  //       first : E0 n'est pas un single de contrôle (premier cycle, reprise après une absence),
  //       state : { multiplier, volumeOffset, rpeBonus } }
  // Premier bilan : ΔE mélange la progression et l'erreur de l'e1RM de départ (déclaré, ou un vieux max). Avec un
  // départ sous-estimé de 8 %, la v0.4 croyait à une progression 4 fois plus rapide que prévu et doublait la vitesse
  // prévue ; surestimé, elle la coupait et ajoutait une série. Au premier bilan, le moteur n'apprend donc pas la vitesse
  // et ne juge pas la progression : seule une fatigue élevée retire une série.
  function cycleReview(o) {
    const st = o.state || {};
    const out = { multiplier: {}, volumeOffset: {}, rpeBonus: {}, lifts: {} };
    LIFTS.forEach(function (l) {
      const gDefault = driftFor(o.level, o.phase, { aggressive: o.aggressive });
      const expected = Math.pow(1 + gDefault, o.loadingWeeks) - 1;
      const dE = o.E1[l] / o.E0[l] - 1;
      const below = !o.first && dE < reviewThreshold(expected);
      const fi = typeof o.fatigueIndex === 'number' ? o.fatigueIndex : (o.fatigueIndex && o.fatigueIndex[l]) || 0;
      const high = fi >= REVIEW.fatigueHigh;
      let off = (st.volumeOffset && st.volumeOffset[l]) || 0;
      let bonus = o.phase === 'deficit' ? (st.rpeBonus && st.rpeBonus[l]) || 0 : 0;
      let decision = 'keep';
      if (o.first) {
        if (high) { off = Math.max(-1, off - 1); bonus = 0; decision = 'remove_set'; }
      } else if (!below) {
        if (!high && o.phase === 'surplus' && off < 1) { off += 1; decision = 'add_set'; }
      } else if (high) { off = Math.max(-1, off - 1); bonus = 0; decision = 'remove_set'; }
      else if (o.phase === 'deficit') { if (bonus < 0.5) { bonus = 0.5; decision = 'rpe_bonus'; } }
      else if (off < 1) { off += 1; decision = 'add_set'; }
      // Apprentissage : la vitesse mesurée sur le cycle corrige le facteur de l'athlète, à 50 %, borné entre 0 et 2.
      // Seulement si l'athlète a donné son ressenti : sans « plus facile » ni « plus dur », seuls les échecs feraient
      // bouger l'e1RM, et l'apprentissage ne pourrait que ralentir.
      let m = st.multiplier && st.multiplier[l] != null ? st.multiplier[l] : 1, mObs = null;
      const informed = !o.signals || (o.signals[l] || 0) >= LEARN.minSignals;
      if (!o.first && gDefault > 0 && o.loadingWeeks >= LEARN.minLoadingWeeks && informed) {
        mObs = (Math.pow(o.E1[l] / o.E0[l], 1 / o.loadingWeeks) - 1) / gDefault;
        m = Math.min(LEARN.max, Math.max(LEARN.min, LEARN.weight * mObs + (1 - LEARN.weight) * m));
      }
      out.multiplier[l] = m; out.volumeOffset[l] = off; out.rpeBonus[l] = bonus;
      out.lifts[l] = { dE: dE, expected: expected, threshold: reviewThreshold(expected), below: below, fatigueHigh: high, decision: decision, mObs: mObs };
    });
    return out;
  }

  // ---------- Variantes (v0.6, lot 5) : créneaux, pools, points faibles, rotation entre cycles (§5.4 à §5.6)
  // Un créneau de variante est désigné par son exercice par défaut et son rôle (« dl_paused/technique ») : la même clé dans
  // les trois templates (§6.5). pool : les variantes du créneau, dans l'ordre de préférence, filtrées par le matériel
  // (needs, §4.1). Les mouvements de compétition ne tournent jamais.
  const VARIANT_SLOTS = {
    'squat_hb/volume': { lift: 'squat', label: 'Squat (Volume)', goal: 'Quadriceps, buste droit, volume spécifique', pool: ['squat_hb', 'squat_ssb', 'squat_tempo'] },
    'squat_paused/technique': { lift: 'squat', label: 'Squat (Technique)', goal: 'Position et sortie du trou', pool: ['squat_paused', 'squat_paused3', 'squat_tempo', 'squat_pin'] },
    'bench_2ct/medium': { lift: 'bench', label: 'Bench (Modéré)', goal: 'Force au bench avec un autre stimulus', pool: ['bench_2ct', 'bench_close', 'bench_larsen', 'bench_spoto', 'bench_pin'] },
    'bench_2ct/technique': { lift: 'bench', label: 'Bench (Technique)', goal: 'Pause et contrôle sur la poitrine', pool: ['bench_2ct', 'bench_3ct'] },
    'dl_paused/technique': { lift: 'deadlift', label: 'Deadlift (Technique)', goal: 'Position et force, du sol au verrouillage', pool: ['dl_paused', 'dl_deficit', 'dl_blocks'] },
  };
  function slotKey(exId, role) { return exId + '/' + role; }
  // Variante en vigueur d'un créneau. variants : { clé: exId } ou { clé: { exId, since } } (état de rotateVariants)
  function variantFor(exId, role, variants) {
    const v = variants && variants[slotKey(exId, role)];
    const id = typeof v === 'string' ? v : v && v.exId;
    return id && EXERCISES[id] && EXERCISES[id].lift === EXERCISES[exId].lift ? id : exId;
  }
  // Créneaux de variante d'un template, dans l'ordre de la semaine, et leur variante par défaut
  function variantSlotsOf(tplId) {
    const keys = [];
    TEMPLATES[tplId || 5].days.forEach(function (d) {
      d.slots.forEach(function (sl) { const k = slotKey(sl[0], sl[1]); if (VARIANT_SLOTS[k] && keys.indexOf(k) < 0) keys.push(k); });
    });
    return keys;
  }
  function poolFor(key, equipment) {
    return VARIANT_SLOTS[key].pool.filter(function (id) { return isAvailable(id, equipment); });
  }
  // Points faibles (§5.5). variants : les variantes qui les ciblent, de la plus à la moins directe ; acc : renforcement
  // conseillé, affiché au bilan et jamais ajouté sans l'accord de l'athlète (§6.3). ask : la puce de « où ça a coincé ? »
  const WEAK_POINTS = {
    squat: {
      hole: { label: 'Sortie du trou', acc: null, ask: 'En bas, à la sortie du trou', variants: ['squat_paused', 'squat_paused3', 'squat_pin'] },
      torso: { label: 'Bascule du buste à mi-parcours', acc: 'Extension lombaire, gainage', ask: 'À mi-parcours, le buste bascule', variants: ['squat_hb', 'squat_ssb', 'squat_tempo'] },
      depth: { label: 'Profondeur, position', acc: null, ask: 'Position, profondeur', variants: ['squat_paused', 'squat_tempo'] },
    },
    bench: {
      chest: { label: 'Décollage de la poitrine', acc: null, ask: 'Au décollage de la poitrine', variants: ['bench_2ct', 'bench_3ct', 'bench_spoto'] },
      lockout: { label: 'Verrouillage', acc: 'Triceps lourds', ask: 'Au verrouillage', variants: ['bench_close', 'bench_pin'] },
      path: { label: 'Trajectoire, stabilité', acc: 'Tractions, oiseau', ask: 'La barre part, trajectoire', variants: ['bench_larsen'] },
    },
    deadlift: {
      floor: { label: 'Décollage du sol', acc: 'Quadriceps', ask: 'Au sol', variants: ['dl_deficit', 'dl_paused'] },
      knees: { label: 'Passage des genoux, verrouillage', acc: 'RDL, extension lombaire', ask: 'Au passage des genoux, au verrouillage', variants: ['dl_blocks', 'dl_paused'] },
      back: { label: 'Position du dos', acc: 'Rowing, gainage', ask: 'Le dos s\'arrondit', variants: ['dl_paused'] },
    },
  };
  // « Où ça a coincé ? » (v0.6) : un geste facultatif après un top set « plus dur » ou « raté », qui répond par l'un des
  // points faibles du lift. Sur les 12 dernières semaines, au moins 3 réponses dont 60 % au même endroit désignent un
  // point faible. Un point faible déclaré au profil (§4.1) l'emporte toujours.
  // o : { declared: { lift: point }, sticking: [{ day, lift, point }], day (jour du bilan) }
  const STICKING = { window: 84, min: 3, share: 0.6 };
  function weakPointOf(lift, o) {
    o = o || {};
    if (o.declared && o.declared[lift] && WEAK_POINTS[lift][o.declared[lift]]) return { point: o.declared[lift], source: 'declared' };
    const xs = (o.sticking || []).filter(function (x) {
      return x.lift === lift && WEAK_POINTS[lift][x.point] && (o.day == null || x.day == null || (x.day <= o.day && o.day - x.day < STICKING.window));
    });
    const count = {};
    xs.forEach(function (x) { count[x.point] = (count[x.point] || 0) + 1; });
    const top = Object.keys(count).sort(function (a, b) { return count[b] - count[a]; })[0];
    if (xs.length >= STICKING.min && count[top] / xs.length >= STICKING.share - 1e-9) return { point: top, source: 'sticking', n: xs.length, count: count[top] };
    return { point: null, source: null, n: xs.length };
  }
  function weakPoints(o) {
    const out = {};
    LIFTS.forEach(function (l) { const w = weakPointOf(l, o); if (w.point) out[l] = w.point; });
    return out;
  }
  // Rotation des variantes à la fin d'un cycle (§5.6). Score de chaque créneau :
  //   en place depuis 1 cycle +1, depuis 2 cycles ou plus +2 ; stagnation (progression de l'e1RM de la variante sur le
  //   cycle sous le seuil du bilan, §12.3) +2 ; lift prioritaire +1 ; point faible mieux ciblé par une autre variante
  //   disponible du pool (plus haut dans la liste de WEAK_POINTS) +1.
  // Un créneau tourne à 2 points ou plus, du score le plus haut au plus bas (à égalité : la variante qui a le moins
  // progressé), dans la limite du quota du niveau : 1 créneau en intermédiaire, 2 en avancé et en élite. Un créneau
  // sans variante libre garde la sienne et ne consomme pas le quota. Variante suivante : celle du pool qui cible le mieux
  // le point faible du lift, sinon la première du pool ; elle doit être disponible avec le matériel, ne pas être en place
  // dans un autre créneau, et ne pas avoir été retirée (d'aucun créneau) depuis moins de 2 cycles. Une variante reste en
  // place au moins un cycle. Rien quand le cycle suivant est une préparation de compétition (prep, §5.4).
  // o : { state: { variants: { clé: { exId, since } }, retired: { exId: cycle } }, cycle (numéro du cycle qui se
  //       termine, 1 pour le premier), tpl, level, priorityLift, weak: { lift: point } (weakPoints), equipment, prep,
  //       gains: { clé: progression de la variante sur le cycle } ou bien E0, E1, ratios0, ratios1 ; expected (progression
  //       attendue du cycle : nombre ou { lift: nombre }, celle du bilan) }
  // Les variantes nouvelles démarrent avec leur ratio en vigueur (appris s'il existe, sinon a priori, §5.3) et RPE −0,5
  // pendant le premier bloc du cycle suivant (markNewVariants).
  const ROTATION = { min: 2, quota: { intermediate: 1, advanced: 2, elite: 2 }, rest: 2 };
  function rotateVariants(o) {
    const keys = variantSlotsOf(o.tpl);
    const st0 = o.state || {}, cycle = o.cycle || 1;
    const variants = {}, retired = Object.assign({}, st0.retired);
    // Les créneaux absents du template (après un changement de template) gardent leur état, sans être notés
    Object.keys(VARIANT_SLOTS).forEach(function (k) {
      const v = st0.variants && st0.variants[k];
      if (!v && keys.indexOf(k) < 0) return;
      variants[k] = typeof v === 'string' ? { exId: v, since: 1 } : v ? { exId: v.exId, since: v.since != null ? v.since : 1 } : { exId: VARIANT_SLOTS[k].pool[0], since: 1 };
    });
    const out = { state: { variants: variants, retired: retired }, changes: [], scores: [], quota: ROTATION.quota[o.level || 'intermediate'] };
    if (o.prep) { out.reason = 'prep'; return out; }
    const inUse = function (exId, except) { return keys.some(function (k) { return k !== except && variants[k].exId === exId; }); };
    const eligible = function (k, exId) {
      return exId !== variants[k].exId && isAvailable(exId, o.equipment) && !inUse(exId, k) && !(retired[exId] != null && cycle - retired[exId] < ROTATION.rest);
    };
    const targetOf = function (lift) { const wp = o.weak && o.weak[lift]; return wp && WEAK_POINTS[lift][wp] ? WEAK_POINTS[lift][wp].variants : []; };
    // Rang d'une variante pour le point faible : 0 = la plus directe ; hors liste = Infinity
    const rankOf = function (target, id) { const i = target.indexOf(id); return i < 0 ? Infinity : i; };
    const gainOf = function (k) {
      if (o.gains && o.gains[k] != null) return o.gains[k];
      if (!o.E0 || !o.E1) return null;
      const lift = VARIANT_SLOTS[k].lift, id = variants[k].exId;
      return (o.E1[lift] * ratioOf(id, o.ratios1)) / (o.E0[lift] * ratioOf(id, o.ratios0)) - 1;
    };
    const expectedOf = function (lift) { return o.expected == null ? null : typeof o.expected === 'number' ? o.expected : o.expected[lift]; };
    out.scores = keys.map(function (k, i) {
      const s = VARIANT_SLOTS[k], cur = variants[k].exId, reasons = [];
      const inPlace = cycle - variants[k].since + 1;
      let score = 0;
      if (inPlace >= 2) { score += 2; reasons.push('en place depuis ' + inPlace + ' cycles'); }
      else if (inPlace >= 1) { score += 1; reasons.push('en place depuis 1 cycle'); }
      const g = gainOf(k), exp = expectedOf(s.lift);
      if (g != null && exp != null && g < reviewThreshold(exp)) { score += 2; reasons.push('stagnation'); }
      if (o.priorityLift === s.lift) { score += 1; reasons.push('lift prioritaire'); }
      const target = targetOf(s.lift);
      if (s.pool.some(function (id) { return rankOf(target, id) < rankOf(target, cur) && eligible(k, id); })) {
        score += 1; reasons.push('point faible : ' + WEAK_POINTS[s.lift][o.weak[s.lift]].label);
      }
      return { slot: k, exId: cur, score: score, reasons: reasons, gain: g, inPlace: inPlace, order: i };
    });
    out.scores.filter(function (x) { return x.score >= ROTATION.min && x.inPlace >= 1; })
      .sort(function (a, b) { return b.score - a.score || (a.gain != null && b.gain != null ? a.gain - b.gain : 0) || a.order - b.order; })
      .forEach(function (x) {
        if (out.changes.length >= out.quota) return;
        const lift = VARIANT_SLOTS[x.slot].lift, target = targetOf(lift);
        // La variante qui cible le mieux le point faible, sinon la première du pool (sort est stable : ordre du pool)
        const cands = VARIANT_SLOTS[x.slot].pool.filter(function (id) { return eligible(x.slot, id); })
          .sort(function (a, b) { const ra = rankOf(target, a), rb = rankOf(target, b); return ra === rb ? 0 : ra < rb ? -1 : 1; });
        const pick = cands[0];
        if (!pick) { x.blocked = true; return; }
        retired[x.exId] = cycle;
        variants[x.slot] = { exId: pick, since: cycle + 1 };
        out.changes.push({ slot: x.slot, from: x.exId, to: pick, score: x.score, reasons: x.reasons, targeted: target.indexOf(pick) >= 0 });
      });
    return out;
  }
  // RPE −0,5 sur les variantes nouvelles pendant le premier bloc de charge à partir de la semaine w (plancher 6). Sur une
  // semaine seulement, INV-09 (+0,5 au plus d'une semaine à l'autre) empêcherait de toute façon de rattraper la vague
  // avant la fin du bloc.
  function markNewVariants(plan, w, exIds) {
    if (!exIds || !exIds.length) return plan;
    for (let i = w; i < plan.length; i++) {
      if (!isLoadingWeek(plan[i])) continue;
      const r = runOf(plan, i), p = plan.slice();
      for (let j = i; j <= r.e; j++) p[j] = Object.assign({}, plan[j], { newVariants: exIds.slice() });
      return p;
    }
    return plan;
  }

  // ---------- Lift prioritaire (§6.4 ; v0.6, lot 5 : dans le moteur, toujours soumis à l'athlète)
  // Trois critères :
  //   ratio hors de sa plage raw : D/S 1,05–1,25 ; B/S 0,60–0,75 (H), 0,50–0,65 (F) ;
  //   progression la plus faible : sous le seuil des 2 derniers bilans de cycle (§12.3), alors qu'un autre lift est
  //     au-dessus au dernier ;
  //   percentile le plus bas (table PERCENTILES), d'au moins 15 points sous la moyenne des deux autres lifts.
  // Le lift qui remplit le plus de critères est proposé ; à égalité : progression, puis ratio (le plus éloigné de sa
  // plage), puis percentile. Le choix de l'athlète l'emporte toujours (chosen : un lift, ou 'none').
  // o : { E, sex, bodyweight (ou percentiles: { lift: rang }), reviews (sorties de cycleReview, de la plus ancienne à la
  //       plus récente), chosen }
  const PRIORITY = { ds: [1.05, 1.25], bs: { M: [0.60, 0.75], F: [0.50, 0.65] }, pctGap: 15 };
  function detectPriority(o) {
    const E = o.E, sex = o.sex === 'F' ? 'F' : 'M', cand = { squat: [], bench: [], deadlift: [] };
    const f2 = function (x) { return x.toFixed(2).replace('.', ','); };
    const ds = E.deadlift / E.squat, bs = E.bench / E.squat, rds = PRIORITY.ds, rbs = PRIORITY.bs[sex];
    if (ds < rds[0] - 1e-9) cand.deadlift.push({ id: 'ratio', off: rds[0] / ds, detail: 'D/S = ' + f2(ds) + ', sous ' + f2(rds[0]) });
    if (ds > rds[1] + 1e-9) cand.squat.push({ id: 'ratio', off: ds / rds[1], detail: 'D/S = ' + f2(ds) + ', au-dessus de ' + f2(rds[1]) });
    if (bs < rbs[0] - 1e-9) cand.bench.push({ id: 'ratio', off: rbs[0] / bs, detail: 'B/S = ' + f2(bs) + ', sous ' + f2(rbs[0]) });
    if (bs > rbs[1] + 1e-9) cand.squat.push({ id: 'ratio', off: bs / rbs[1], detail: 'B/S = ' + f2(bs) + ', au-dessus de ' + f2(rbs[1]) });
    const rv = (o.reviews || []).filter(function (r) { return r && r.lifts; }).slice(-2);
    if (rv.length === 2) {
      const gap = {};
      LIFTS.forEach(function (l) { gap[l] = sumOf(rv.map(function (r) { return r.lifts[l].dE - r.lifts[l].expected; })); });
      const low = LIFTS.slice().sort(function (a, b) { return gap[a] - gap[b]; })[0];
      if (rv.every(function (r) { return r.lifts[low].below; }) && LIFTS.some(function (l) { return l !== low && !rv[1].lifts[l].below; })) {
        cand[low].push({ id: 'progress', gap: gap[low], detail: 'sous l\'attendu aux 2 derniers bilans (' + (gap[low] * 100).toFixed(1).replace('.', ',').replace('-', '−') + ' % sur 2 cycles)' });
      }
    }
    const pc = o.percentiles || (o.bodyweight ? liftPercentiles(E, sex, o.bodyweight) : null);
    if (pc && LIFTS.every(function (l) { return pc[l] != null; })) {
      const low = LIFTS.slice().sort(function (a, b) { return pc[a] - pc[b]; })[0];
      const others = LIFTS.filter(function (l) { return l !== low; });
      const gap = (pc[others[0]] + pc[others[1]]) / 2 - pc[low];
      if (gap >= PRIORITY.pctGap - 1e-9) cand[low].push({ id: 'percentile', gap: gap, detail: Math.round(pc[low]) + 'e percentile, ' + Math.round(gap) + ' points sous les deux autres' });
    }
    const has = function (l, id) { return cand[l].filter(function (c) { return c.id === id; })[0]; };
    const ranked = LIFTS.filter(function (l) { return cand[l].length; }).sort(function (a, b) {
      const pa = has(a, 'progress'), pb = has(b, 'progress'), ra = has(a, 'ratio'), rb = has(b, 'ratio'), qa = has(a, 'percentile'), qb = has(b, 'percentile');
      return cand[b].length - cand[a].length || (pb ? 1 : 0) - (pa ? 1 : 0) || (rb ? rb.off : 0) - (ra ? ra.off : 0) || (qb ? qb.gap : 0) - (qa ? qa.gap : 0);
    });
    const out = { lift: ranked[0] || null, source: ranked.length ? 'criteria' : null, candidates: cand, ranked: ranked, ratios: { ds: ds, bs: bs }, percentiles: pc };
    if (o.chosen === 'none') { out.lift = null; out.source = 'athlete'; }
    else if (o.chosen && LIFTS.indexOf(o.chosen) >= 0) { out.lift = o.chosen; out.source = 'athlete'; }
    return out;
  }

  // ---------- Percentiles (§6.4) : rang d'un e1RM parmi les résultats de compétition de la catégorie
  // Les e1RM d'entraînement sont comparés à des résultats de compétition : le rang absolu est indicatif, l'écart entre
  // les lifts sert à la détection. Sous le 5e percentile ou au-dessus du 99e, le rang est borné (5 ou 99).
  // <percentiles> Généré par gen-percentiles.js : ne pas modifier à la main.
  // OpenPowerlifting (domaine public), FFForce, SBD raw, compétitions du 2021-10-10 au 2026-10-10 : 586 compétitions,
  // 20838 résultats valides, 9712 athlètes par catégorie (meilleur total de chacun). Catégories d'au moins 30 athlètes.
  const PERCENTILES = {
    source: 'OpenPowerlifting (openpowerlifting.org), FFForce, SBD raw, 2021-2026', from: '2021-10-10', to: '2026-10-10',
    p: [5, 10, 25, 50, 75, 90, 95, 99],
    M: {
      '59': { n: 261, squat: [100, 107.5, 130, 145, 162.5, 180, 195, 212], bench: [60, 65, 77.5, 92.5, 105, 120, 125, 137.5], deadlift: [125, 140, 162.5, 177.5, 200, 215, 230, 263.5], total: [285, 320, 377.5, 415, 465, 510, 540, 600.5] },
      '66': { n: 729, squat: [115, 125, 142.5, 162.5, 185, 203, 215, 227.5], bench: [75, 80, 92.5, 105, 117.5, 132.5, 140, 154.5], deadlift: [150, 160, 177.5, 200, 220, 240, 250, 270], total: [345, 375, 417.5, 465, 520, 567.5, 595, 634.5] },
      '74': { n: 1438, squat: [124.5, 135, 155, 175, 199.5, 220, 232.5, 255], bench: [80, 87.5, 100, 112.5, 125, 140, 150, 170], deadlift: [160, 170, 190, 210, 230, 250, 267.5, 298], total: [374.5, 402.5, 447.5, 499, 547.5, 605.5, 640, 704] },
      '83': { n: 1953, squat: [140, 150, 170, 190, 212.5, 235, 250, 275], bench: [90, 97.5, 110, 122.5, 137.5, 152.5, 162.5, 180], deadlift: [172.5, 185, 202.5, 225, 250, 270, 282.5, 310], total: [410, 440, 487.5, 540, 595, 647.5, 683, 751] },
      '93': { n: 1550, squat: [150, 160, 182.5, 205, 230, 250, 260, 290], bench: [95, 102.5, 115, 132.5, 149.5, 162.5, 170, 192.5], deadlift: [180, 195, 215, 237.5, 260, 285, 297.5, 324], total: [437.5, 462.5, 520, 575, 632.5, 690, 715, 789] },
      '105': { n: 742, squat: [155, 170, 195, 220, 245, 270, 280, 311.5], bench: [102.5, 112.5, 125, 140, 157.5, 172.5, 185, 205], deadlift: [185, 200, 225, 250, 275, 300, 315, 341], total: [457.5, 492.5, 550, 610, 668, 730, 772.5, 830] },
      '120': { n: 285, squat: [165, 182.5, 210, 230, 255, 282.5, 302, 330], bench: [110, 117.5, 135, 152.5, 170, 187.5, 207, 223], deadlift: [193, 210, 235, 260, 282.5, 307.5, 320, 344], total: [483, 525, 577.5, 647.5, 702.5, 775, 798.5, 880] },
      '120+': { n: 72, squat: [155.5, 180, 210, 239, 268, 304.5, 329.5, 371], bench: [108, 120, 137, 155, 180, 200, 220, 227], deadlift: [176.5, 193.5, 225, 251.5, 275, 309.5, 360, 365], total: [442, 512.5, 589.5, 636.5, 711.5, 828.5, 861, 940.5] },
    },
    F: {
      '47': { n: 100, squat: [57.5, 65, 80, 100, 115, 125, 130, 150], bench: [30, 35, 42.5, 52.5, 61.5, 67.5, 75, 90], deadlift: [79.5, 90, 102, 124, 141, 155, 160, 175.5], total: [167.5, 189.5, 227, 277.5, 315, 345.5, 365, 410] },
      '52': { n: 252, squat: [75, 80, 90, 102.5, 118, 135, 146, 165], bench: [37.5, 40, 47.5, 57.5, 65.5, 75, 85, 95], deadlift: [91.5, 100.5, 115, 127.5, 143.5, 160, 164, 183.5], total: [210, 230, 257, 290, 325, 365, 387.5, 439] },
      '57': { n: 474, squat: [77.5, 85, 97.5, 111, 125, 142.5, 153.5, 173], bench: [40, 45, 52.5, 60, 70, 82.5, 88.5, 100.5], deadlift: [100, 107.5, 122.5, 137.5, 150, 165, 176, 200.5], total: [220, 245, 275, 310, 345, 382.5, 415, 464] },
      '63': { n: 692, squat: [80, 90, 102.5, 117.5, 132.5, 150, 160, 180], bench: [45, 47.5, 55, 62.5, 75, 85, 92.5, 110], deadlift: [105, 110, 125, 140, 160, 175, 185, 212.5], total: [235, 252.5, 285, 325, 365, 407.5, 435, 484] },
      '69': { n: 588, squat: [90, 95, 110, 122.5, 140, 160, 170, 190], bench: [47.5, 50, 57.5, 67.5, 80, 90, 97.5, 115.5], deadlift: [110, 120, 132, 147.5, 165, 185, 194.5, 215.5], total: [250, 270, 302, 337.5, 380, 423, 457.5, 516.5] },
      '76': { n: 321, squat: [95, 102.5, 115, 130, 147.5, 170, 180, 201], bench: [50, 52.5, 60, 70, 82.5, 95, 105, 123], deadlift: [115, 125, 137.5, 152.5, 172.5, 190, 200, 228.5], total: [262.5, 287.5, 315, 352.5, 397.5, 457.5, 476.5, 544] },
      '84': { n: 150, squat: [91, 100, 110.5, 130, 150, 172.5, 179, 207.5], bench: [50, 52.5, 57.5, 65, 82.5, 92.5, 102.5, 121.5], deadlift: [110, 120, 132.5, 152.5, 170, 195.5, 207.5, 234], total: [256, 270, 305, 351.5, 410, 452.5, 479, 556.5] },
      '84+': { n: 105, squat: [71, 93.5, 115, 140, 165, 182.5, 190, 244.5], bench: [45.5, 50, 60, 72.5, 85, 98, 107, 140], deadlift: [110, 117, 132.5, 155, 175, 195, 206.5, 240], total: [221, 271, 315, 375, 422.5, 465, 501, 645.5] },
    },
  };
  // </percentiles>
  function weightClassOf(bodyweight, sex) {
    const cl = IPF_CLASSES[sex === 'F' ? 'F' : 'M'];
    for (let i = 0; i < cl.length; i++) if (bodyweight <= cl[i] + 1e-9) return String(cl[i]);
    return cl[cl.length - 1] + '+';
  }
  function percentileOf(lift, kg, sex, cls) {
    const row = PERCENTILES[sex === 'F' ? 'F' : 'M'][cls], xs = row && row[lift], ps = PERCENTILES.p;
    if (!xs) return null;
    if (kg <= xs[0]) return ps[0];
    for (let i = 1; i < xs.length; i++) {
      if (kg <= xs[i]) return xs[i] === xs[i - 1] ? ps[i] : ps[i - 1] + (ps[i] - ps[i - 1]) * (kg - xs[i - 1]) / (xs[i] - xs[i - 1]);
    }
    return ps[ps.length - 1];
  }
  function liftPercentiles(E, sex, bodyweight) {
    const cls = weightClassOf(bodyweight, sex), row = PERCENTILES[sex === 'F' ? 'F' : 'M'][cls];
    if (!row) return null;
    const out = { cls: cls, n: row.n, source: PERCENTILES.source };
    LIFTS.forEach(function (l) { out[l] = percentileOf(l, E[l], sex, cls); });
    out.total = percentileOf('total', E.squat + E.bench + E.deadlift, sex, cls);
    return out;
  }

  // ---------- Signaux de fatigue de la semaine (§12.1) et score (§12.2)
  // F1 : baisse de l'e1RM lissé sur 14 jours, d'au moins le seuil du niveau (§7.8) sur 2 lifts, ou de 4 % sur un seul.
  const F1_DROP = { intermediate: 0.03, advanced: 0.025, elite: 0.02 }, F1_DROP_ONE = 0.04;
  // o : { tops: [{ target, rpe, failed, lift }] (top sets et singles de la semaine, RPE implicite ou saisi),
  //       e1rmChange14: { lift: ΔE / E sur 14 jours }, misses (autres séries manquées : nombre, ou { lift: nombre }),
  //       readiness7 (moyenne de R sur 7 j), weightSignal (F4, calculé depuis la courbe de poids, §8.3), pain (F6),
  //       painLifts (lifts de la zone douloureuse) }
  // v0.6 (§12.6) : lifts[F] = lifts d'où vient chaque signal de performance (F1, F2, F5) et de douleur (F6). Un signal
  // qu'on ne peut pas rattacher à un lift (top set sans lift, séries manquées sans lift, douleur sans zone) les concerne
  // tous. F3 (forme) et F4 (poids) concernent tout l'athlète : systemic.
  // VBT (option, §11.6, v0.6) : un top set nettement plus lent (slow, vbtSlow) compte au moins comme « plus dur » (+1).
  function fatigueSignals(o, level) {
    const tops = o.tops || [];
    const rpeOf = function (x) { return x.slow ? Math.max(x.rpe, x.target + 1) : x.rpe; };
    const mean = function (t) { return t.length ? sumOf(t.map(function (x) { return rpeOf(x) - x.target; })) / t.length : 0; };
    const drift = mean(tops);
    const drops = LIFTS.map(function (l) { return o.e1rmChange14 && o.e1rmChange14[l] != null ? -o.e1rmChange14[l] : 0; });
    const thr = F1_DROP[level || 'intermediate'];
    const missN = typeof o.misses === 'number' ? o.misses : o.misses ? sumOf(LIFTS.map(function (l) { return o.misses[l] || 0; })) : 0;
    const sig = {
      F1: drops.filter(function (d) { return d >= thr - 1e-12; }).length >= 2 || drops.some(function (d) { return d >= F1_DROP_ONE - 1e-12; }),
      F2: drift >= 0.75 - 1e-12,
      F3: o.readiness7 != null && o.readiness7 <= -0.75 + 1e-12,
      F4: !!o.weightSignal,
      F5: tops.filter(function (t) { return t.failed; }).length + missN >= 2,
      F6: !!o.pain,
      drift: drift,
    };
    const lifts = {};
    if (sig.F1) lifts.F1 = LIFTS.filter(function (l, i) { return drops[i] >= thr - 1e-12; });
    if (sig.F2) lifts.F2 = tops.some(function (t) { return !t.lift; }) ? LIFTS.slice()
      : LIFTS.filter(function (l) { const t = tops.filter(function (x) { return x.lift === l; }); return t.length > 0 && mean(t) >= 0.75 - 1e-12; });
    if (sig.F5) lifts.F5 = tops.some(function (t) { return t.failed && !t.lift; }) || typeof o.misses === 'number' && o.misses > 0 ? LIFTS.slice()
      : LIFTS.filter(function (l) { return tops.some(function (t) { return t.failed && t.lift === l; }) || (o.misses && o.misses[l] > 0); });
    if (sig.F6) lifts.F6 = o.painLifts && o.painLifts.length ? o.painLifts.slice() : LIFTS.slice();
    sig.lifts = lifts;
    sig.systemic = sig.F3 || sig.F4;
    return sig;
  }
  // Score : nombre de signaux de la semaine ; en déficit, F1 (performance) et F4 (poids) comptent double
  function fatigueScore(sig, phase) {
    const dbl = phase === 'deficit' ? 2 : 1;
    return (sig.F1 ? dbl : 0) + (sig.F2 ? 1 : 0) + (sig.F3 ? 1 : 0) + (sig.F4 ? dbl : 0) + (sig.F5 ? 1 : 0) + (sig.F6 ? 1 : 0);
  }

  // ---------- Deload repoussé (§7.7)
  // Quand tout va bien sur un bloc, la semaine au plafond du bloc est refaite une fois, au même RPE, avant le deload.
  // ACC (ou TRANS) : décision à la fin du bloc. INT : décision à l'avant-dernière semaine, et la semaine répétée passe
  // avant celle du single de contrôle, qui reste la dernière du cycle (les bilans comparent des singles pris au même moment).
  function pushTarget(plan, w) {
    const wk = plan[w], nx = plan[w + 1];
    if (!wk || !nx || !isLoadingWeek(wk) || wk.control) return null;
    if (nx.block === 'DELOAD') return { insertAt: w + 1, copy: wk, end: w };
    if (nx.control && nx.block === wk.block && plan[w + 2] && plan[w + 2].block === 'DELOAD') return { insertAt: w + 1, copy: nx, end: w + 1 };
    return null;
  }
  // Semaines de charge consécutives qui se terminent à la semaine i (comptées comme pour INV-08 : une semaine sans
  // salle remet à zéro)
  function loadingStreakAt(plan, i) {
    let n = 0;
    for (let j = i; j >= 0; j--) {
      if (plan[j].off) break;
      if (isLoadingWeek(plan[j]) || plan[j].block === 'CALIB') n++;
      else if (plan[j].block !== 'REAL') break;
    }
    return n;
  }
  // o : { plan, w (dernière semaine faite), phase, aggressive, scores (score de fatigue de chaque semaine faite du bloc),
  //       drift (dérive moyenne du RPE des top sets du bloc), readiness (moyenne du bloc ; 0 sans check-in),
  //       e1rmDrop (un e1RM a baissé depuis le début du bloc) }
  function canPushDeload(o) {
    const plan = o.plan, t = pushTarget(plan, o.w);
    function no(reason) { return { ok: false, reason: reason }; }
    if (!t) return no('pas de deload juste après ce bloc');
    if (plan.some(function (x) { return !!x.peak; })) return no('préparation de compétition : la date ne bouge pas');
    if (o.aggressive) return no('déficit agressif');
    let s = o.w; while (s > 0 && !plan[s - 1].cycleReview) s--;
    let e = o.w; while (e < plan.length - 1 && !plan[e].cycleReview) e++;
    for (let i = s; i <= e; i++) if (plan[i].pushed) return no('deload déjà repoussé dans ce cycle');
    if (loadingStreakAt(plan, t.end) + 1 > MAX_LOADING_STREAK[o.phase]) return no('INV-08 : ' + MAX_LOADING_STREAK[o.phase] + ' semaines de charge au plus');
    if (!o.scores || !o.scores.length || o.scores.some(function (x) { return x > 0; })) return no('signal de fatigue sur le bloc');
    if (o.drift > 1e-9) return no('top sets plus durs que prévu en moyenne');
    if ((o.readiness || 0) < 0) return no('readiness moyenne négative');
    if (o.e1rmDrop) return no('e1RM en baisse');
    return { ok: true, reason: 'aucun signal de fatigue, top sets comme prévu ou plus faciles, aucun e1RM en baisse' };
  }
  function pushDeload(plan, w) {
    const t = pushTarget(plan, w);
    const out = plan.slice();
    out.splice(t.insertAt, 0, Object.assign({}, t.copy, { control: false, pushed: true }));
    return out;
  }

  // ---------- INV-08 : semaines de charge consécutives (§2)
  // La Réalisation compte 0 sans remettre à zéro ; deload, affûtage et semaine sans salle remettent à zéro.
  // Prépa de 10 semaines ou moins : la dernière suite de semaines de charge avant RÉAL a droit à une semaine de plus (§7.5).
  function streakViolations(plan, phase) {
    const comp = plan.some(function (x) { return !!x.peak; });
    // Une prépa re-planifiée (§14) commence à la semaine prepStart : c'est sa durée qui compte, pas celle de l'historique.
    // Les semaines d'avant sont l'historique, déjà validé avec le plan d'origine : elles comptent dans la série de semaines
    // de charge, mais ne sont pas signalées.
    const ps = Math.max(0, plan.findIndex(function (x) { return x.prepStart; }));
    const firstReal = plan.findIndex(function (x, i) { return i >= ps && x.block === 'REAL'; });
    let lastRunStart = firstReal;
    while (lastRunStart > 0 && (isLoadingWeek(plan[lastRunStart - 1]) || plan[lastRunStart - 1].block === 'CALIB')) lastRunStart--;
    const shortPrep = comp && plan.length - ps <= PLANNER.shortPrep;
    const out = [];
    let streak = 0;
    plan.forEach(function (wk, w) {
      if (wk.off) { streak = 0; return; }
      if (isLoadingWeek(wk) || wk.block === 'CALIB') {
        streak++;
        // Un plan qui couvre plusieurs phases (wk.phase, ex. une année simulée) prend la limite de la phase de la semaine
        const max = MAX_LOADING_STREAK[wk.phase || phase] + (shortPrep && w >= lastRunStart && w < firstReal ? 1 : 0);
        if (streak > max && w >= ps) out.push({ w: w, streak: streak });
      } else if (wk.block !== 'REAL') streak = 0;
    });
    return out;
  }

  // =====================================================================================================
  // v0.6 · Poids de corps et phase nutritionnelle (§8.2 à §8.5)
  // =====================================================================================================
  // Un jour est un entier : jour 0 = lundi de la 1re semaine du plan (7w + DAY_INDEX). Une date « AAAA-MM-JJ » est
  // convertie en nombre de jours ; pour le poids, seules les différences comptent.
  function dayOf(x) {
    if (typeof x === 'number') return x;
    const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(String(x));
    if (!m) throw new Error('Date invalide : ' + x);
    return Math.round(Date.UTC(+m[1], +m[2] - 1, +m[3]) / 86400000);
  }
  const WEIGHT = {
    minWeighIns: 4,            // pesées au moins par fenêtre de 7 jours, sinon pas de moyenne (§8.3)
    aggressive: 0.0075,        // perte > 0,75 %/sem., mesurée sur 2 semaines → déficit agressif (§8.2)
    f4Weekly: 0.01,            // F4 : perte > 1 %/sem. deux semaines de suite…
    f4Single: 0.015,           // … ou > 1,5 % en une semaine (§12.1)
    surplusFactor: 2,          // surplus plus de 2 fois plus rapide que la cible : note « prise de gras » (§8.2)
    stable: 0.001,             // |vitesse| < 0,1 %/sem. : poids stable
    maintenanceBand: 0.005,    // maintien déclaré : note au-delà de ±0,5 %/sem.
    margin: { '2h': 0.015, '24h': 0.03 },   // marge de pesée à J-7 (§8.4)
    maxLoss: 0.01,             // perte la plus rapide proposée pour faire le poids (§8.4)
  };
  // Moyenne des pesées des jours end−6 à end (§8.3)
  function avg7(logs, end) {
    const xs = [];
    (logs || []).forEach(function (l) {
      const d = dayOf(l.day != null ? l.day : l.date);
      if (d <= end && d > end - 7) xs.push(l.kg);
    });
    return xs.length >= WEIGHT.minWeighIns ? sumOf(xs) / xs.length : null;
  }
  // Tendance du poids à la fin du jour end : moyenne sur 7 jours, vitesse de la semaine (§8.3), vitesse de la semaine
  // d'avant, et vitesse sur 2 semaines (par semaine). Mesurée sur une seule semaine, la vitesse est trop bruitée pour
  // classer une sèche : avec un bruit quotidien de 0,5 % du poids et le rythme de la semaine, une sèche à −0,5 %/sem.
  // passe pour agressive une semaine sur 5 ; sur 2 semaines, une sur 25 (§8.2, simulations de la v0.6).
  function weightTrend(logs, end) {
    const a0 = avg7(logs, end), a1 = avg7(logs, end - 7), a2 = avg7(logs, end - 14);
    return {
      avg7: a0,
      rate: a0 != null && a1 != null ? (a0 - a1) / a1 : null,
      prevRate: a1 != null && a2 != null ? (a1 - a2) / a2 : null,
      rate2: a0 != null && a2 != null ? Math.sqrt(a0 / a2) - 1 : null,
    };
  }
  // Statut de la semaine (§8.2) : déficit agressif mesuré, signal F4, notes.
  // o : { declared (phase déclarée), trend (weightTrend), targetRate (vitesse cible signée, par semaine),
  //       prevAggressive (classement de la semaine d'avant), blockStart (la semaine qui suit commence un bloc) }
  // Le classement agressif s'applique dès la semaine suivante (il ne fait que baisser le RPE et le volume) et n'est levé
  // qu'au début d'un bloc : le lever en cours de bloc ferait monter le RPE de 1 en une semaine (INV-09).
  // Le moteur ne propose jamais de changer de phase (§8.5) : un écart entre phase déclarée et poids mesuré est une note.
  function nutritionStatus(o) {
    const t = o.trend || {}, r1 = t.rate, r0 = t.prevRate, r2 = t.rate2;
    const out = { aggressive: false, measuredAggressive: false, F4: false, notes: [] };
    out.F4 = (r1 != null && r1 < -WEIGHT.f4Single) || (r1 != null && r0 != null && r1 < -WEIGHT.f4Weekly && r0 < -WEIGHT.f4Weekly);
    if (o.declared === 'deficit') {
      out.measuredAggressive = r2 != null && r2 < -WEIGHT.aggressive;
      out.aggressive = out.measuredAggressive || (!!o.prevAggressive && !o.blockStart);
      if (out.measuredAggressive) out.notes.push('deficit-aggressive');
      if (r2 != null && r2 > -WEIGHT.stable) out.notes.push('deficit-stable');
    } else if (o.declared === 'maintenance') {
      if (r2 != null && Math.abs(r2) > WEIGHT.maintenanceBand) out.notes.push(r2 < 0 ? 'maintenance-losing' : 'maintenance-gaining');
    } else if (o.declared === 'surplus') {
      if (r2 != null && r2 < WEIGHT.stable) out.notes.push('surplus-stable');
      if (r2 != null && o.targetRate > 0 && r2 > WEIGHT.surplusFactor * o.targetRate) out.notes.push('surplus-fast');
    }
    if (out.F4) out.notes.push('F4');
    return out;
  }
  const NUTRITION_NOTES = {
    'deficit-aggressive': 'Perte de plus de 0,75 % par semaine sur 2 semaines : déficit agressif, une série de moins sur Volume et Modéré, RPE max −0,5 (§8.2)',
    'deficit-stable': 'Sèche déclarée, mais poids stable ou en hausse sur 2 semaines',
    'maintenance-losing': 'Maintien déclaré, mais poids en baisse de plus de 0,5 % par semaine',
    'maintenance-gaining': 'Maintien déclaré, mais poids en hausse de plus de 0,5 % par semaine',
    'surplus-stable': 'Surplus déclaré, mais poids stable ou en baisse sur 2 semaines',
    'surplus-fast': 'Surplus plus de 2 fois plus rapide que la cible : prise de gras probable ; entraînement inchangé',
    F4: 'Perte rapide (plus de 1 % par semaine 2 semaines de suite, ou plus de 1,5 % en une semaine) : signal de fatigue F4',
  };

  // ---------- Catégorie, pesée et score IPF GL (§8.4)
  const IPF_CLASSES = { M: [59, 66, 74, 83, 93, 105, 120], F: [47, 52, 57, 63, 69, 76, 84] };
  // o : { classLimit, sex ('M' | 'F'), weighIn ('2h' | '24h'), avg7, rate (vitesse signée par semaine), weeksToJ7 }
  function weighInProjection(o) {
    const target = o.classLimit * (1 + WEIGHT.margin[o.weighIn || '2h']);
    const projected = o.avg7 * Math.pow(1 + (o.rate || 0), Math.max(0, o.weeksToJ7));
    const out = { target: target, projected: projected, ok: projected <= target + 1e-9, options: [] };
    if (!out.ok) {
      const needed = o.weeksToJ7 > 0 ? Math.pow(target / o.avg7, 1 / o.weeksToJ7) - 1 : -Infinity;
      out.neededRate = needed;
      const next = IPF_CLASSES[o.sex || 'M'].find(function (c) { return c > o.classLimit; });
      out.options.push({ id: 'accelerate', rate: needed, feasible: needed >= -WEIGHT.maxLoss - 1e-12 });
      out.options.push({ id: 'change_class', classLimit: next != null ? next : null });
      out.options.push({ id: 'accept' });
    }
    return out;
  }
  // Rappel d'une prépa (§8.4) : la Réalisation se fait mieux au maintien. C'est une information : la phase ne change pas.
  function deficitReminder(daysOut, phase) {
    if (phase !== 'deficit' || daysOut == null || daysOut > 28) return null;
    return daysOut <= 14 ? 'J-14' : 'J-28';
  }
  // Score IPF GL (formule officielle de l'IPF, en vigueur depuis le 1er mai 2020) : points = total × 100 / (A − B·e^(−C·PC))
  const GL = {
    M: { classic: { SBD: [1199.72839, 1025.18162, 0.00921], B: [320.98041, 281.40258, 0.01008] },
      equipped: { SBD: [1236.25115, 1449.21864, 0.01644], B: [381.22073, 733.79378, 0.02398] } },
    F: { classic: { SBD: [610.32796, 1045.59282, 0.03048], B: [142.40398, 442.52671, 0.04724] },
      equipped: { SBD: [758.63878, 949.31382, 0.02435], B: [221.82209, 357.00377, 0.02937] } },
  };
  function glPoints(total, bodyweight, sex, event, equipment) {
    const c = GL[sex || 'M'][equipment || 'classic'][event || 'SBD'];
    return total * 100 / (c[0] - c[1] * Math.exp(-c[2] * bodyweight));
  }

  // ---------- Changement de phase (§8.5) : seul l'athlète change de phase
  // timeline : [{ start (jour), type, targetRate }] ; phase par défaut : maintien (§4.3)
  function phaseAt(timeline, day) {
    let t = 'maintenance';
    (timeline || []).forEach(function (p) { if (p.start <= day) t = p.type; });
    return t;
  }
  const REACTIVE_DAYS = 14;
  // o : { timeline, type, day (jour de la décision), targetRate }. Effet le lundi suivant. En sortant d'une sèche,
  // l'état reçoit reactiveUntil : pendant 2 semaines, le lissage de l'e1RM est réactif (α = 0,6, §8.5).
  function setPhase(o) {
    const start = 7 * (Math.floor(o.day / 7) + 1);
    const from = phaseAt(o.timeline, start - 1);
    const timeline = (o.timeline || []).filter(function (p) { return p.start < start; })
      .concat([{ start: start, type: o.type, targetRate: o.targetRate }]);
    return { timeline: timeline, start: start, week: start / 7, from: from, to: o.type,
      reactiveUntil: from === 'deficit' && o.type !== 'deficit' ? start + REACTIVE_DAYS - 1 : null };
  }
  // Semaines d'un même bloc de charge autour de la semaine i (un nouveau bloc commence à k = 1)
  function runOf(plan, i) {
    let s = i, e = i;
    while (s > 0 && plan[s].k > 1 && plan[s - 1].block === plan[i].block && isLoadingWeek(plan[s - 1])) s--;
    while (e < plan.length - 1 && plan[e + 1].k > 1 && plan[e + 1].block === plan[i].block && isLoadingWeek(plan[e + 1])) e++;
    return { s: s, e: e, n: e - s + 1 };
  }
  // La vague du bloc en cours reste figée sur la phase du début du bloc (§7.3) : à appliquer au plan à partir de la
  // semaine où la nouvelle phase prend effet. Le deload qui suit le bloc garde aussi l'ancienne vague.
  function freezeWave(plan, w, phase) {
    const out = plan.map(function (x) { return Object.assign({}, x); });
    if (!out[w]) return out;
    let next = w;
    if (isLoadingWeek(out[w]) && out[w].k > 1) {
      const r = runOf(out, w);
      for (let i = w; i <= r.e; i++) if (out[i].wavePhase == null) out[i].wavePhase = phase;
      next = r.e + 1;
    }
    if (out[next] && out[next].block === 'DELOAD' && out[next].wavePhase == null && (next > w || out[w].block === 'DELOAD')) out[next].wavePhase = phase;
    return out;
  }

  // ---------- Calendrier (§7.10) : examens, voyages, vacances
  // Semaines (re)numérotées dans un bloc : k = 1..n ; le single de contrôle reste sur la dernière semaine
  function relabel(plan, s, e, control) {
    const n = e - s + 1;
    if (control == null) control = plan.slice(s, e + 1).some(function (x) { return x.control; });
    for (let i = s; i <= e; i++) {
      plan[i] = Object.assign({}, plan[i], { k: i - s + 1, L: n });
      delete plan[i].control;
      if (control && i === e) plan[i].control = true;
    }
  }
  function fixDeloads(plan) {
    plan.forEach(function (x, i) {
      if (x.block !== 'DELOAD' || i === 0 || !isLoadingWeek(plan[i - 1])) return;
      plan[i] = Object.assign({}, x, { prevBlock: plan[i - 1].block, prevL: plan[i - 1].L, prevK: plan[i - 1].k });
    });
    return plan;
  }
  // Déplace le deload d d'une semaine (dir = −1 : plus tôt, +1 : plus tard). Le bloc d'avant et celui d'après échangent
  // une semaine ; chaque bloc garde au moins 2 semaines. Sans bloc après (fin de cycle off-season), le cycle raccourcit
  // ou s'allonge d'une semaine ; jamais avec une compétition, dont la date est fixe. Renvoie null si c'est impossible.
  function moveDeload(plan, d, dir) {
    if (!plan[d] || plan[d].block !== 'DELOAD' || d === 0 || !isLoadingWeek(plan[d - 1])) return null;
    const comp = plan.some(function (x) { return !!x.peak; });
    const A = runOf(plan, d - 1);
    const hasB = plan[d + 1] && isLoadingWeek(plan[d + 1]) && plan[d + 1].k === 1;
    const B = hasB ? runOf(plan, d + 1) : null;
    if (plan.slice(A.s, d).concat(B ? plan.slice(B.s, B.e + 1) : []).some(function (x) { return x.pushed; })) return null;
    const out = plan.map(function (x) { return Object.assign({}, x); });
    const dl = out[d], ctlA = plan.slice(A.s, d).some(function (x) { return x.control; });
    if (dir < 0) {
      if (A.n < 3) return null;
      if (B) {
        // La dernière semaine de A devient le deload ; l'ancien deload devient la 1re semaine de B
        const first = Object.assign({}, out[B.s]);
        delete first.calib; delete first.replaces;
        out.splice(d - 1, 2, dl, first);
        relabel(out, A.s, d - 2, ctlA); relabel(out, d, B.e);
      } else {
        if (comp) return null;
        out.splice(d - 1, 1);
        relabel(out, A.s, d - 2, ctlA);
      }
    } else {
      if (B) {
        if (B.n < 3) return null;
        // La 1re semaine de B rejoint A ; le deload passe après
        const extra = Object.assign({}, out[d - 1]);
        delete extra.calib; delete extra.replaces;
        out.splice(d, 2, extra, dl);
        relabel(out, A.s, d); relabel(out, d + 2, B.e);
      } else {
        if (comp) return null;
        const extra = Object.assign({}, out[d - 1]);
        delete extra.calib; delete extra.replaces;
        out.splice(d, 0, extra);
        relabel(out, A.s, d);
      }
    }
    return fixDeloads(out);
  }
  // Insère une semaine (deload réactif, semaine sans salle) à l'indice at. Sans compétition, la suite du plan glisse.
  // Avec compétition, la date ne bouge pas : le bloc de charge le plus en amont (à partir de at) qui a au moins
  // 3 semaines perd une semaine ; RÉAL et l'affûtage ne sont jamais touchés (§12.2). Renvoie null si c'est impossible.
  function insertWeek(plan, at, week, phase) {
    const out = plan.map(function (x) { return Object.assign({}, x); });
    // Une semaine insérée au milieu d'un bloc le coupe en deux : la suite du bloc garde ses numéros de semaine
    out.splice(at, 0, Object.assign({ k: 1, L: 1 }, week));
    if (plan.some(function (x) { return !!x.peak; })) {
      let done = false;
      for (let i = at + 1; i < out.length && !done; i++) {
        if (!isLoadingWeek(out[i]) || out[i].k !== 1) continue;
        const r = runOf(out, i);
        if (r.n < 3) continue;
        const ctl = out.slice(r.s, r.e + 1).some(function (x) { return x.control; });
        out.splice(r.e, 1);
        relabel(out, r.s, r.e - 1, ctl);
        done = true;
      }
      if (!done) return null;
    }
    fixDeloads(out);
    return streakViolations(out, phase).length ? null : out;
  }
  // calendar : [{ w (semaine du plan), kind: 'busy' (examens, déplacement : moins de temps et de récupération)
  //                                     | 'off' (pas de salle) }]
  // 1. Un deload à une semaine près glisse sur la semaine du calendrier (d'abord celui d'après, avancé ; sinon celui
  //    d'avant, retardé), si INV-08 le permet.
  // 2. Sinon : semaine chargée → séries au plancher (busy) ; pas de salle → la semaine est insérée (sans salle, off) et le
  //    bloc reprend après, à RPE −1 jusqu'à sa fin (§14 ; INV-09). Les semaines de pic ne bougent jamais.
  function placeDeloads(plan, calendar, phase) {
    let out = plan.map(function (x) { return Object.assign({}, x); });
    const notes = [];
    (calendar || []).slice().sort(function (a, b) { return a.w - b.w; }).forEach(function (c) {
      // L'indice d'une semaine du plan est sa date (semaines depuis le début du plan), même après une insertion
      const b = c.w, wk = out[b];
      if (!wk) return;
      if (wk.block === 'DELOAD') {
        // Pas de salle pendant un deload : il devient une semaine de repos
        if (c.kind === 'off') out[b] = Object.assign({}, wk, { off: true });
        notes.push({ w: b, action: 'already_deload' });
        return;
      }
      if (wk.peak) { notes.push({ w: b, action: 'peak_unchanged' }); return; }
      const tries = [[b + 1, -1], [b - 1, 1]];
      for (let t = 0; t < tries.length; t++) {
        const moved = moveDeload(out, tries[t][0], tries[t][1]);
        if (moved && !streakViolations(moved, phase).length) {
          out = moved;
          if (c.kind === 'off') out[b] = Object.assign({}, out[b], { off: true });
          notes.push({ w: b, action: tries[t][1] < 0 ? 'deload_advanced' : 'deload_delayed' });
          return;
        }
      }
      if (c.kind === 'busy') {
        if (isLoadingWeek(wk)) { out[b] = Object.assign({}, wk, { busy: true }); notes.push({ w: b, action: 'busy' }); }
        return;
      }
      const ins = insertWeek(out, b, { block: 'OFF', off: true }, phase);
      if (!ins) {
        // Prépa sans bloc à raccourcir : la semaine est perdue (sa séance n'est pas rejouée)
        out[b] = Object.assign({}, wk, { off: true });
        markReprise(out, b + 1);
        notes.push({ w: b, action: 'week_lost' });
        return;
      }
      out = ins;
      markReprise(out, b + 1);
      notes.push({ w: b, action: 'off_inserted' });
    });
    return { plan: out, notes: notes };
  }
  // Semaine de reprise après une semaine sans entraînement (§14) : séries au plancher, RPE −1 sur tous les créneaux ;
  // le RPE ne remontant que de 0,5 par semaine (INV-09), le reste du bloc garde −1. L'e1RM × 0,97 est appliqué à l'état
  // (REPRISE, repriseE1rm).
  function markReprise(plan, i) {
    const wk = plan[i];
    if (!wk || !isLoadingWeek(wk)) return plan;
    const r = runOf(plan, i);
    for (let j = i; j <= r.e; j++) {
      const adj = {}, tech = {};
      LIFTS.forEach(function (l) {
        adj[l] = Math.min(0, ((plan[j].rpeAdj || {})[l] || 0)) - 1;
        tech[l] = Math.min(0, ((plan[j].techAdj || {})[l] || 0)) - 1;
      });
      plan[j] = Object.assign({}, plan[j], { rpeAdj: adj, techAdj: tech });
    }
    plan[i] = Object.assign({}, plan[i], { floorSets: true, reprise: true });
    return plan;
  }

  // =====================================================================================================
  // v0.6 · Décision hebdomadaire (§12.2), deload réactif, fatigue par lift (§12.6)
  // =====================================================================================================
  // step : baisse de RPE d'une décision ; minAdj : baisse cumulée au plus ; deload : score qui déclenche un deload réactif ;
  // repeat : score qui le déclenche s'il se répète la semaine suivante ; minStreak : semaines de charge d'affilée avant
  // un deload réactif (jamais la semaine qui suit un deload ou une semaine sans salle).
  const FATIGUE = { step: -0.5, minAdj: -1.5, deload: 3, repeat: 2, minStreak: 2 };
  // Un seul lift concerné : tous les signaux présents viennent de ce lift (F1, F2, F5, F6), sans F3 ni F4
  function fatigueTarget(sig) {
    if (!sig || sig.systemic || !sig.lifts) return null;
    const u = {};
    ['F1', 'F2', 'F5', 'F6'].forEach(function (k) { if (sig[k]) (sig.lifts[k] || LIFTS).forEach(function (l) { u[l] = true; }); });
    const ks = Object.keys(u);
    return ks.length === 1 ? ks[0] : null;
  }
  // Dernière semaine du bloc de la semaine i (elle-même si ce n'est pas une semaine de charge)
  function runEnd(plan, i) { return isLoadingWeek(plan[i]) ? runOf(plan, i).e : i; }
  // RPE −0,5 sur les rôles Lourd, Volume et Modéré des lifts, de la semaine at à la fin de son bloc. Cumulable jusqu'à
  // −1,5 ; une baisse déjà plus forte (reprise) est gardée. Le RPE d'un créneau ne remonte que de 0,5 par semaine
  // (INV-09), comme la vague : le créneau reste donc sous la vague jusqu'au bloc suivant, ou jusqu'au prochain deload.
  function lowerRpe(plan, at, lifts, step) {
    for (let j = at, e = runEnd(plan, at); j <= e; j++) {
      const adj = Object.assign({}, plan[j].rpeAdj || {});
      lifts.forEach(function (l) { const x = adj[l] || 0; adj[l] = Math.min(x, Math.max(FATIGUE.minAdj, x + step)); });
      plan[j] = Object.assign({}, plan[j], { rpeAdj: adj });
    }
    return plan;
  }
  // Après un deload (complet, ou du lift), la suite du même bloc repart sur la vague : ajustements des lifts retirés
  function clearAdj(plan, from, lifts) {
    const wk = plan[from];
    if (!wk || !isLoadingWeek(wk) || wk.k === 1) return plan;
    for (let j = from, e = runOf(plan, from).e; j <= e; j++) {
      const x = Object.assign({}, plan[j]);
      ['rpeAdj', 'techAdj', 'setsAdj'].forEach(function (key) {
        if (!x[key]) return;
        const a = Object.assign({}, x[key]);
        lifts.forEach(function (l) { delete a[l]; });
        if (Object.keys(a).length) x[key] = a; else delete x[key];
      });
      plan[j] = x;
    }
    return plan;
  }
  // Dernière semaine de charge (ou d'introduction) faite jusqu'à la semaine i : référence des charges d'un deload réactif
  function lastLoadingWeek(plan, i) {
    for (let j = Math.min(i, plan.length - 1); j >= 0; j--) if (!plan[j].off && (isLoadingWeek(plan[j]) || plan[j].block === 'CALIB')) return plan[j];
    return null;
  }
  // Deload partiel (§12.6) : les créneaux du lift passent en deload la semaine at (90 % des charges de la semaine w),
  // les autres lifts suivent le plan ; la suite du bloc repart sur la vague pour ce lift
  function partialDeload(plan, at, lift, w) {
    const ref = lastLoadingWeek(plan, w) || plan[at];
    const out = plan.map(function (x) { return Object.assign({}, x); });
    const lifts = (out[at].deloadLifts || []).filter(function (l) { return l !== lift; }).concat([lift]);
    out[at] = Object.assign({}, out[at], { deloadLifts: lifts, deloadRef: { block: ref.block, k: ref.k, L: ref.L } });
    return clearAdj(out, at + 1, [lift]);
  }
  // Deload réactif à la semaine at (§12.2). Sans compétition, la suite du plan glisse d'une semaine ; avec compétition, le
  // bloc de charge le plus en amont qui a au moins 3 semaines en perd une et la date ne bouge pas (insertWeek). Si le
  // deload planifié tombe la semaine d'après, il est avancé d'une semaine plutôt que doublé (moveDeload), sauf quand la
  // semaine at porte le single de contrôle. En prépa, si aucun bloc après la semaine at ne peut raccourcir, le deload
  // prend la place de la semaine at quand son bloc garde au moins 2 semaines. Les charges du deload partent de la
  // dernière semaine faite (prevK). Renvoie null si c'est impossible (semaine de pic, bloc trop court).
  function insertReactiveDeload(plan, at, phase) {
    const nx = plan[at];
    if (!nx || nx.peak) return null;
    if (nx.block === 'DELOAD' || nx.off) return { plan: plan, action: 'already_deload' };
    const nn = plan[at + 1];
    if (nn && nn.block === 'DELOAD' && isLoadingWeek(nx) && !nx.control) {
      const moved = moveDeload(plan, at + 1, -1);
      if (moved && !streakViolations(moved, phase).length) {
        moved[at] = Object.assign({}, moved[at], { reactive: true });
        return { plan: moved, action: 'deload_advanced' };
      }
    }
    let out = insertWeek(plan, at, { block: 'DELOAD', reactive: true }, phase), action = 'reactive_deload';
    if (!out && isLoadingWeek(nx) && !nx.control && runOf(plan, at).n >= 3) {
      // Prépa sans bloc à raccourcir après la semaine at : le deload prend la place de la semaine at, son bloc garde au
      // moins 2 semaines et la date ne bouge pas
      out = plan.map(function (x) { return Object.assign({}, x); });
      out[at] = { block: 'DELOAD', k: 1, L: 1, reactive: true };
      fixDeloads(out);
      action = 'deload_replaces';
      if (streakViolations(out, phase).length) out = null;
    }
    if (!out) return null;
    if (!out[at].prevBlock) {
      const ref = lastLoadingWeek(out, at - 1) || out.slice(at + 1).find(function (x) { return isLoadingWeek(x) || x.block === 'CALIB'; });
      if (!ref) return null;
      out[at] = Object.assign({}, out[at], { prevBlock: ref.block, prevL: ref.L, prevK: ref.k });
    }
    return { plan: clearAdj(out, at + 1, LIFTS), action: action };
  }
  // Décision de fin de semaine (§12.2, §12.5, §12.6).
  // o : { plan, w (semaine qui vient de se terminer), phase, sig (fatigueSignals de la semaine w),
  //       prevScore (score de la semaine d'avant, 0 par défaut) }
  // → { score, lift (seul lift concerné, ou null), action, scale (niveau de l'échelle du §12.5), plan (nouveau plan),
  //     substitute (F6 : substitution du §12.4), blocked ('deload_too_soon' | 'deload_impossible') }
  // action : 'none' | 'rpe' (RPE −0,5) | 'rpe_sets' (RPE −0,5 et −1 série Volume/Modéré) | 'reactive_deload' |
  //          'deload_advanced' | 'deload_replaces' | 'partial_deload' | 'already_deload' | 'peak_unchanged' |
  //          'after_rest' (semaine de deload ou sans salle : pas de décision)
  // Le moteur ne propose jamais de diet break ni de changement de phase (§8.5).
  function weeklyDecision(o) {
    const plan = o.plan, at = o.w + 1, nx = plan[at], sig = o.sig || {};
    const score = fatigueScore(sig, o.phase), lift = fatigueTarget(sig);
    const lifts = lift ? [lift] : LIFTS;
    const out = { score: score, lift: lift, action: 'none', scale: 0, plan: plan, substitute: !!sig.F6 };
    if (score === 0 || !nx) return out;
    // Après un deload ou une semaine sans salle, rien de plus : le repos était la réponse, et la semaine n'a rien remesuré
    // (sans cette règle, un e1RM encore sous celui d'il y a 14 jours, F1, baissait le RPE de tout le bloc suivant)
    const wk = plan[o.w];
    if (wk.off || !(isLoadingWeek(wk) || wk.block === 'CALIB')) return Object.assign(out, { action: 'after_rest' });
    if (nx.block === 'DELOAD' || nx.off) return Object.assign(out, { action: 'already_deload' });
    if (nx.peak) return Object.assign(out, { action: 'peak_unchanged' });
    const wantDeload = score >= FATIGUE.deload || (score >= FATIGUE.repeat && (o.prevScore || 0) >= FATIGUE.repeat);
    if (wantDeload) {
      if (loadingStreakAt(plan, o.w) < FATIGUE.minStreak) out.blocked = 'deload_too_soon';
      else if (lift) return Object.assign(out, { action: 'partial_deload', scale: 5, plan: partialDeload(plan, at, lift, o.w) });
      else {
        const r = insertReactiveDeload(plan, at, o.phase);
        if (r) return Object.assign(out, { action: r.action, scale: 5, plan: r.plan });
        out.blocked = 'deload_impossible';
      }
    }
    const next = plan.map(function (x) { return Object.assign({}, x); });
    lowerRpe(next, at, lifts, FATIGUE.step);
    if (score >= FATIGUE.repeat) {
      const sa = Object.assign({}, next[at].setsAdj || {});
      lifts.forEach(function (l) { sa[l] = -1; });
      next[at] = Object.assign({}, next[at], { setsAdj: sa });
    }
    return Object.assign(out, { action: score >= FATIGUE.repeat ? 'rpe_sets' : 'rpe', scale: 4, plan: next });
  }

  // =====================================================================================================
  // v0.6 · Cas limites (§14) : séance manquée, manque de temps, semaine perdue, absence, compétition déplacée
  // =====================================================================================================
  // Séance manquée : chaque Lourd de la séance va sur la première séance suivante de la semaine où il est permis :
  // INV-07 (pas deux Lourds du même lift, pas de squat Lourd et de deadlift Lourd le même jour), 48 h avant et après un
  // autre Lourd du lift, et rien au-dessus de l'ouverture après J-14 (J-17 au deadlift, INV-10). Il y remplace le créneau
  // Technique du lift, à défaut son Modéré ou son Volume ; sinon il s'ajoute en tête de séance. S'il ne trouve pas de
  // place, il est perdu. Le reste de la séance manquée est abandonné : on ne rattrape jamais deux séances le même jour.
  const MOVE_INTO = ['technique', 'medium', 'volume'];
  function missedSession(sessions, day) {
    const out = sessions.map(function (s) { return Object.assign({}, s, { items: s.items.slice(), acc: s.acc.slice() }); });
    const i = out.findIndex(function (s) { return s.day === day; });
    const res = { sessions: out, moved: [], lost: [] };
    if (i < 0 || out[i].special) return res;
    const heavyOn = function (s, lift) { return s.items.some(function (x) { return x.role === 'heavy' && x.lift === lift; }); };
    out[i].items.forEach(function (it) {
      if (it.role !== 'heavy' || ['top', 'single'].indexOf(it.lines[0].kind) < 0) return;
      for (let j = i + 1; j < out.length; j++) {
        const s = out[j], d = DAY_INDEX[s.day];
        if (s.special || heavyOn(s, it.lift)) continue;
        if ((it.lift === 'squat' && heavyOn(s, 'deadlift')) || (it.lift === 'deadlift' && heavyOn(s, 'squat'))) continue;
        if (s.j != null && s.j < (it.lift === 'deadlift' ? 17 : 14)) continue;
        if (out.some(function (x, k) { return k !== i && k !== j && !x.special && heavyOn(x, it.lift) && Math.abs(DAY_INDEX[x.day] - d) < 2; })) continue;
        let r = -1;
        for (let q = 0; q < MOVE_INTO.length && r < 0; q++) r = s.items.findIndex(function (x) { return x.lift === it.lift && x.role === MOVE_INTO[q]; });
        const mv = Object.assign({}, it, { movedFrom: day });
        res.moved.push({ exId: it.exId, lift: it.lift, to: s.day, replaces: r >= 0 ? s.items[r].exId : null });
        if (r >= 0) s.items[r] = mv; else s.items.unshift(mv);
        return;
      }
      res.lost.push(it.exId);
    });
    out[i] = Object.assign({}, out[i], { special: 'missed', items: [], acc: [] });
    return res;
  }
  // ---------- Repos prescrits (§9.8, v0.7). Jusqu'en v0.6, les repos étaient « indicatifs » (une ligne de plages) ; ils
  // sont maintenant prescrits série par série, parce que le RPE d'une série dépend du repos qui la précède : un repos
  // tenu rend le ressenti comparable d'une séance à l'autre, et c'est lui que le moteur lit.
  // Secondes après une série, [RPE minimal, squat et deadlift, bench] :
  //   top set, single     RPE ≥ 8,5 : 5 min / 4 min · RPE 7,5 à 8 : 4 min / 3 min 30 · en dessous : 3 min 30 / 3 min
  //   back-off            RPE ≥ 7,5 : 3 min 30 / 3 min · en dessous, ou sans RPE : 3 min / 2 min 30
  //   série droite        RPE ≥ 7 : 3 min / 2 min 30 · en dessous : 2 min 30 / 2 min
  //   deload, % de l'ouverture : 2 min · ouverture : 4 min / 3 min 30
  //   essais d'un mock    10 min, comme entre deux essais en compétition (§13.2 : 8 à 12 min, soit les réglages courts,
  //                       normaux et longs)
  //   renforcement        composé et poids du corps 2 min · isolation 1 min 30 · isolation légère 1 min
  //   échauffement        palier sous 65 % de la 1re charge de travail : 1 min · au-delà : 1 min 30 ; dernier palier :
  //                       2 min 30 avant un top set (3 min avant un single lourd, un essai, une ouverture), 2 min sinon
  //   changement d'exercice : 2 min (1 min entre deux exercices de renforcement)
  // Réglage de l'athlète (opt.rest) : 'short' × 0,8 · 'normal' · 'long' × 1,2, arrondi à 15 s, dans les bornes de la
  // famille (REST.range) : quel que soit le réglage, un top set garde 3 à 6 min, une back-off 2 à 4, etc.
  const REST = {
    top: [[8.5, 300, 240], [7.5, 240, 210], [0, 210, 180]],
    backoff: [[7.5, 210, 180], [0, 180, 150]],
    straight: [[7, 180, 150], [0, 150, 120]],
    deload: [[0, 120, 120]], pct: [[0, 120, 120]], opener: [[0, 240, 210]], mock: [[0, 600, 600]],
    accessory: { compound: 120, bodyweight: 120, isolation: 90, light: 60 },
    warmup: [[0.65, 90], [0, 60]], beforeWork: { heavy: 180, top: 150, straight: 120 },
    transition: 120, transitionAcc: 60,
    scale: { short: 0.8, normal: 1, long: 1.2 }, step: 15,
    range: { top: [180, 360], backoff: [120, 240], straight: [120, 210], deload: [90, 150], pct: [90, 150], opener: [180, 300], mock: [480, 720],
      accessory: [45, 150], warmup: [45, 210], transition: [60, 150] },
  };
  function restRound(sec, family, opt) {
    const k = opt && opt.rest, f = typeof k === 'number' ? k : REST.scale[k] || 1, r = REST.range[family];
    return Math.min(r[1], Math.max(r[0], Math.round(sec * f / REST.step) * REST.step));
  }
  function restRow(table, x) {
    for (let i = 0; i < table.length; i++) if (x >= table[i][0] - 1e-9) return table[i];
    return table[table.length - 1];
  }
  // Repos qui suit une série, en secondes.
  // line : la ligne de la série ({ kind, rpe }), un palier d'échauffement ({ kind: 'warmup', load, pct }) ou
  //        { kind: 'accessory' } ;
  // ctx  : { lift (ou exId), accId (renforcement), rpe (RPE réel de la série, quand l'athlète l'a donné : il remplace le
  //          RPE prévu), last (dernière série de l'exercice : le temps de changer d'exercice), first (1re ligne de travail
  //          de l'exercice) et lastWarmup (dernier palier), pour un échauffement, opt ({ rest }) }
  function restFor(line, ctx) {
    ctx = ctx || {};
    const opt = ctx.opt, kind = line.kind;
    if (kind === 'accessory') {
      if (ctx.last) return restRound(REST.transitionAcc, 'transition', opt);
      const a = ACCESSORIES[ctx.accId];
      return restRound(REST.accessory[(a && a.type) || 'isolation'], 'accessory', opt);
    }
    if (kind === 'warmup') {
      const first = ctx.first;
      if (ctx.lastWarmup) {
        const heavy = (line.pct || 0) >= WARMUP.heavy[0] - 1e-9 || !!(first && (first.kind === 'mock' || first.kind === 'opener'));
        const wit = !!first && WITNESS_KINDS.indexOf(first.kind) >= 0;
        return restRound(heavy ? REST.beforeWork.heavy : wit ? REST.beforeWork.top : REST.beforeWork.straight, 'warmup', opt);
      }
      return restRound(restRow(REST.warmup, first && first.load ? line.load / first.load : 0)[1], 'warmup', opt);
    }
    if (ctx.last) return restRound(REST.transition, 'transition', opt);
    const lift = ctx.lift || (ctx.exId && EXERCISES[ctx.exId] ? EXERCISES[ctx.exId].lift : null);
    const family = kind === 'single' ? 'top' : REST[kind] ? kind : 'backoff';
    const rpe = ctx.rpe != null ? ctx.rpe : line.rpe;
    return restRound(restRow(REST[family], rpe == null ? 0 : rpe)[lift === 'bench' ? 2 : 1], family, opt);
  }

  // ---------- Durée d'une séance (§14, v0.7) : le déroulé réel, série par série. Chaque série prend le temps de se
  // mettre en place et de faire ses reps (20 s + 4 s par rep ; renforcement : 10 s + 3 s par rep), puis le repos
  // prescrit (restFor). Les échauffements sont ceux que le moteur génère (sessionWarmups) : une rampe complète pèse
  // 11 à 12 min, une rampe courte 6 à 7. La v0.6 comptait un forfait par série (4 min par top set, 8 min par
  // échauffement) : elle sous-estimait les séances d'environ 15 %.
  // Rythme de l'athlète (pace, learnPace) : rapport entre la durée réelle de ses séances et la durée estimée, appris
  // séance après séance ; il multiplie l'estimation (1 : le rythme de référence).
  const EXEC = { setup: 20, rep: 4, accSetup: 10, accRep: 3, mockAttempts: 3 };
  function execSeconds(reps, acc) { return acc ? EXEC.accSetup + EXEC.accRep * reps : EXEC.setup + EXEC.rep * reps; }
  // Déroulé d'une séance : [{ item (rang du créneau) | acc (accId), exId, kind, li, k, reps, load, rpe, exec, rest }],
  // dans l'ordre, échauffements compris (kind 'warmup'). rest : 0 après la toute dernière série.
  // o : { E, opt, ratios } (ceux de sessionWarmups ; opt.rest : réglage des repos)
  function sessionSteps(s, o) {
    o = o || {};
    const opt = optionsOf(o), steps = [];
    sessionWarmups(s, o).items.forEach(function (it, i) {
      const first = it.lines[0], n0 = steps.length;
      it.warmup.forEach(function (wu, k) {
        steps.push({ item: i, exId: it.exId, kind: 'warmup', k: k, reps: wu.reps, load: wu.load, exec: execSeconds(wu.reps),
          rest: restFor(wu, { lift: it.lift, first: first, lastWarmup: k === it.warmup.length - 1, opt: opt }) });
      });
      it.lines.forEach(function (l, li) {
        const n = l.kind === 'mock' ? EXEC.mockAttempts : l.n;
        for (let k = 0; k < n; k++) {
          steps.push({ item: i, exId: it.exId, kind: l.kind, li: li, k: k, reps: l.reps, load: l.load, rpe: l.rpe == null ? null : l.rpe,
            exec: execSeconds(l.reps), rest: restFor(l, { lift: it.lift, opt: opt }) });
        }
      });
      if (steps.length > n0) steps[steps.length - 1].rest = restFor(steps[steps.length - 1], { lift: it.lift, last: true, opt: opt });
    });
    (s.acc || []).forEach(function (a) {
      const reps = a.target != null ? a.target : Math.round((a.reps[0] + a.reps[1]) / 2);
      for (let k = 0; k < a.sets; k++) {
        steps.push({ acc: a.accId, kind: 'accessory', k: k, reps: reps, load: a.load == null ? null : a.load, exec: execSeconds(reps, true),
          rest: restFor({ kind: 'accessory' }, { accId: a.accId, last: k === a.sets - 1, opt: opt }) });
      }
    });
    if (steps.length) steps[steps.length - 1].rest = 0;
    return steps;
  }
  // Durée estimée, en minutes. o : { E, opt, ratios, pace }
  function sessionMinutes(s, o) {
    const sec = sessionSteps(s, o).reduce(function (a, x) { return a + x.exec + x.rest; }, 0);
    return sec / 60 * (o && o.pace ? o.pace : 1);
  }
  // Rythme appris : moyenne glissante (α = 0,3) du rapport durée réelle / durée estimée au rythme 1, bornée de 0,7 à 1,6.
  // Une séance hors de 0,5 à 2,5 fois l'estimation ne compte pas (séance interrompue, chrono oublié).
  const PACE = { def: 1, alpha: 0.3, min: 0.7, max: 1.6, ignore: [0.5, 2.5] };
  function learnPace(pace, estimated, actual) {
    const p = pace == null ? PACE.def : pace;
    if (!(estimated > 0) || !(actual > 0)) return p;
    const r = actual / estimated;
    if (r < PACE.ignore[0] || r > PACE.ignore[1]) return p;
    return Math.min(PACE.max, Math.max(PACE.min, p + PACE.alpha * (r - p)));
  }
  // Manque de temps (§14) : coupes dans l'ordre, jusqu'à tenir dans le temps donné : renforcement optionnel →
  // renforcement → séries Technique au-delà de la 1re → single lourd (v0.8) → back-offs des Volume et Modéré →
  // back-offs du Lourd → créneaux Technique → créneaux Volume et Modéré. Jamais le top set d'un Lourd, ni un mock, ni
  // une ouverture.
  const HEAVY_ROLES = ['heavy', 'mock', 'opener'];
  // Retire une série « en plus » d'un créneau : la dernière back-off, ou une série droite au-delà de la 1re. La 1re ligne
  // d'un Lourd (top set, single, ou séries du deload) n'est jamais touchée.
  function cutOneSet(it) {
    for (let k = it.lines.length - 1; k >= 1; k--) {
      if (it.lines[k].n > 0) {
        it.lines[k] = Object.assign({}, it.lines[k], { n: it.lines[k].n - 1 });
        if (!it.lines[k].n) it.lines.splice(k, 1);
        return true;
      }
    }
    const l = it.lines[0];
    if (l && HEAVY_ROLES.indexOf(it.role) < 0 && ['straight', 'deload', 'pct'].indexOf(l.kind) >= 0 && l.n > 1) { it.lines[0] = Object.assign({}, l, { n: l.n - 1 }); return true; }
    return false;
  }
  // o (v0.7) : { E, opt, ratios, pace }, ceux de sessionMinutes
  function trimSession(s, minutes, o) {
    const out = Object.assign({}, s, {
      items: s.items.map(function (it) { return Object.assign({}, it, { lines: it.lines.map(function (l) { return Object.assign({}, l); }) }); }),
      acc: (s.acc || []).map(function (a) { return Object.assign({}, a); }),
    });
    const cuts = [];
    const fits = function () { return sessionMinutes(out, o) <= minutes + 1e-9; };
    const note = function (step, id, sets) {
      const c = cuts.find(function (x) { return x.step === step && x.id === id; });
      if (c) c.sets += sets; else cuts.push({ step: step, id: id, sets: sets });
    };
    [true, false].forEach(function (optional) {
      for (let i = out.acc.length - 1; i >= 0 && !fits(); i--) {
        const a = out.acc[i];
        if (!!ACCESSORIES[a.accId].optional !== optional) continue;
        note(optional ? 'optional_accessory' : 'accessory', a.accId, a.sets);
        out.acc.splice(i, 1);
      }
    });
    const isTech = function (it) { return it.role === 'technique'; };
    const isVM = function (it) { return it.role === 'volume' || it.role === 'medium'; };
    const isHeavy = function (it) { return HEAVY_ROLES.indexOf(it.role) >= 0; };
    // Une série à la fois, chaque créneau à son tour en partant du dernier de la séance
    const sets = function (step, pred) {
      let any = true;
      while (!fits() && any) {
        any = false;
        for (let i = out.items.length - 1; i >= 0 && !fits(); i--) if (pred(out.items[i]) && cutOneSet(out.items[i])) { any = true; note(step, out.items[i].exId, 1); }
      }
    };
    const items = function (step, pred) {
      for (let i = out.items.length - 1; i >= 0 && !fits(); i--) {
        if (!pred(out.items[i])) continue;
        note(step, out.items[i].exId, workSets(out.items[i]));
        out.items.splice(i, 1);
      }
    };
    sets('technique_sets', isTech);
    // Single lourd (v0.8) : c'est un supplément, il saute avant les back-offs. Le créneau garde son top set, qui
    // redevient sa première ligne : il n'est jamais coupé.
    for (let i = out.items.length - 1; i >= 0 && !fits(); i--) {
      const it = out.items[i];
      if (it.lines[0] && it.lines[0].lead) { it.lines.shift(); it.singleDropped = true; note('single', it.exId, 1); }
    }
    sets('backoffs', isVM);
    sets('heavy_backoffs', isHeavy);
    items('technique_slot', isTech);
    items('slot', isVM);
    return { session: out, minutes: sessionMinutes(out, o), before: sessionMinutes(s, o), cuts: cuts, fits: fits() };
  }

  // Reprise : e1RM × 0,97 après une semaine perdue, × 0,95 après une absence de 14 jours ou plus
  const REPRISE = { lostWeek: 0.97, absence: 0.95, absenceDays: 14 };
  function repriseE1rm(E, days) {
    const f = days >= REPRISE.absenceDays ? REPRISE.absence : REPRISE.lostWeek;
    const out = {};
    LIFTS.forEach(function (l) { out[l] = E[l] * f; });
    return out;
  }
  // Semaine perdue sans prévenir (maladie, imprévu). Le deload planifié la semaine d'après est avancé sur la semaine
  // perdue, qui tient lieu de repos, sauf si elle portait le single de contrôle ; sinon elle devient une semaine sans
  // salle insérée (sans compétition, le plan glisse ; avec, le bloc le plus en amont raccourcit), ou perdue en prépa.
  // La semaine qui suit est une semaine de reprise (markReprise). e1RM × 0,97 (repriseE1rm, à appliquer à l'état).
  function lostWeek(plan, b, phase) {
    const wk = plan[b];
    const copy = plan.map(function (x) { return Object.assign({}, x); });
    if (!wk) return { plan: copy, action: 'none' };
    if (wk.block === 'DELOAD' || wk.off || wk.peak) {
      copy[b] = Object.assign({}, wk, { off: true });
      return { plan: copy, action: wk.peak ? 'peak_lost' : 'already_deload' };
    }
    if (!wk.control) {
      const moved = moveDeload(plan, b + 1, -1);
      if (moved && !streakViolations(moved, phase).length) {
        moved[b] = Object.assign({}, moved[b], { off: true });
        return { plan: moved, action: 'deload_advanced' };
      }
    }
    const ins = insertWeek(plan, b, { block: 'OFF', off: true }, phase);
    if (!ins) {
      copy[b] = Object.assign({}, wk, { off: true });
      markReprise(copy, b + 1);
      return { plan: copy, action: 'week_lost' };
    }
    markReprise(ins, b + 1);
    return { plan: ins, action: 'off_inserted' };
  }
  // Absence de 2 semaines ou plus : semaines d'absence insérées (sans salle), bloc en cours relancé à sa semaine 1,
  // semaine de reprise, e1RM × 0,95 ; le bilan du cycle est traité comme un premier bilan (firstReview, §12.3). Une
  // absence qui commence sur un deload le remplace. Avec compétition, la date ne bouge pas : la suite est re-planifiée
  // (buildPlan), en peak express (RÉAL → Affûtage → Compét) à 3 semaines ou moins.
  // o : { plan, at (1re semaine manquée), weeks (semaines manquées), phase, level }
  const PEAK_EXPRESS = 3;
  const CLEAN_KEYS = ['calib', 'replaces', 'pushed', 'rpeAdj', 'techAdj', 'setsAdj', 'floorSets', 'reprise', 'deloadLifts', 'deloadRef', 'missed', 'busy', 'off'];
  function cleanWeek(x) { const c = Object.assign({}, x); CLEAN_KEYS.forEach(function (k) { delete c[k]; }); return c; }
  function absence(o) {
    if (o.weeks < 2) return Object.assign(lostWeek(o.plan, o.at, o.phase), { factor: REPRISE.lostWeek, firstReview: false });
    const plan = o.plan, at = o.at, back = at + o.weeks;
    const off = [];
    for (let i = 0; i < o.weeks; i++) off.push({ block: 'OFF', k: 1, L: 1, off: true, absence: true });
    const ci = plan.findIndex(function (x) { return x.block === 'COMP'; });
    let out, action;
    if (ci >= 0) {
      const W = ci - back + 1;
      if (W < 1) return { plan: plan.map(function (x) { return Object.assign({}, x); }), action: 'comp_missed', factor: REPRISE.absence, firstReview: true, back: back };
      const prep = buildPlan({ goal: 'comp', weeks: W, phase: o.phase, level: o.level || 'intermediate' });
      prep[0] = Object.assign({}, prep[0], { prepStart: true });
      out = plan.slice(0, at).concat(off, prep);
      action = W <= PEAK_EXPRESS ? 'peak_express' : 'replanned';
    } else {
      let rest = plan.slice(at);
      if (rest[0] && isLoadingWeek(rest[0])) {
        const r = runOf(plan, at);
        rest = plan.slice(r.s, r.e + 1).map(cleanWeek).concat(plan.slice(r.e + 1));
      } else if (rest[0] && rest[0].block === 'DELOAD') rest = rest.slice(1);
      out = plan.slice(0, at).concat(off, rest);
      fixDeloads(out);
      action = 'block_restarted';
    }
    markReprise(out, back);
    const rv = out.findIndex(function (x, i) { return i >= back && x.cycleReview; });
    if (rv >= 0) out[rv] = Object.assign({}, out[rv], { firstReview: true });
    return { plan: out, action: action, factor: REPRISE.absence, firstReview: true, back: back };
  }
  // Compétition ajoutée, déplacée ou annulée : la suite du plan est re-planifiée à partir de la semaine at, l'historique
  // est gardé. weeks : semaines de at à la compétition comprise (null : cycles off-season) ; 3 ou moins : peak express.
  // Si les semaines de charge déjà faites et le début du nouveau plan dépassent la limite d'INV-08, le nouveau plan
  // commence par un deload (et compte une semaine de moins).
  function replanComp(o) {
    const level = o.level || 'intermediate', head = o.plan.slice(0, o.at);
    const build = function (W) {
      if (!W) return buildPlan({ goal: 'offseason', phase: o.phase, level: level });
      const t = buildPlan({ goal: 'comp', weeks: W, phase: o.phase, level: level });
      t[0] = Object.assign({}, t[0], { prepStart: true });
      return t;
    };
    let tail = build(o.weeks), deloadFirst = false;
    if (streakViolations(head.concat(tail), o.phase).length && (!o.weeks || o.weeks > 2)) {
      const ref = lastLoadingWeek(head, head.length - 1);
      const dl = Object.assign({ block: 'DELOAD', k: 1, L: 1 }, ref ? { prevBlock: ref.block, prevL: ref.L, prevK: ref.k } : {});
      const t2 = [dl].concat(build(o.weeks ? o.weeks - 1 : null));
      if (ref && !streakViolations(head.concat(t2), o.phase).length) { tail = t2; deloadFirst = true; }
    }
    return { plan: head.concat(tail), peakExpress: !!o.weeks && o.weeks <= PEAK_EXPRESS, deloadFirst: deloadFirst };
  }

  // ---------- Compétition (v0.6, lot 6) : essais en direct, mock meet, contrôle de l'ouverture, échauffement du jour J,
  // compétition d'entraînement, test de max, réponse à l'affûtage (§13.2 à §13.5)
  // Règles IPF des essais : charges multiples de 2,5 kg (0,5 kg seulement pour une tentative de record) ; +2,5 kg au moins
  // après un essai réussi ; après un essai raté, la même charge au plus bas.
  const MEET = {
    inc: 2.5,
    second: { rpe: 9, overPlan: 5 },                    // 2e en direct : visé à RPE 9, au plus le 2e planifié + 5 kg
    third: { rpe: 9.5, aggressive: 10, test: 10 },      // 3e en direct : RPE visé (prudent, agressif, test de max)
    light: { rpe: 9, thirdIf: 8 },                      // mock et compétition d'entraînement : RPE 9 au plus, 3e si le 2e ≤ 8
    opener: { maxRpe: 7.5, drop: 2.5, hardRpe: 9, hardDrop: 0.05 },   // contrôle de l'ouverture (J-7, J-10 au deadlift)
    minutesPerLifter: 1, lastWarmup: 8, warmupGap: 4,  // jour J (§13.4)
    trainingWeeks: 8,                                   // compétition d'entraînement : moins de 8 semaines avant la principale
  };
  // Incrément des essais d'un lift : celui du lift s'il est multiple de 2,5 kg (5 kg…), sinon 2,5 kg. Avec des
  // micro-disques au bench (1 kg), les essais restent au multiple de 2,5 kg.
  function meetIncOf(lift, opt) { const i = incOf(lift, optFor(lift, opt)); return isMultiple(i, MEET.inc) ? i : MEET.inc; }
  // Essai suivant en direct (§13.2, §13.3). o : { lift, mode: 'meet' (défaut) | 'test' | 'mock' | 'training', planned
  //   (attempts(...)[lift]), done: [{ load, made, rpe }] (essais faits, dans l'ordre), aggressive, opt }
  // Retour : { attempt, load, rule } ou { attempt, pass: true, reason }.
  //   meet, test : 2e = arrondi(charge × %(1 ; 9) / %(1 ; RPE)), entre la charge + 2,5 et le 2e planifié + 5 ; 3e visé à
  //     RPE 9,5 (10 en agressif et en test de max) ; à moins de 2,5 kg au-dessus du 2e, on passe. Sans RPE saisi : le
  //     plan. Essai raté : on reprend la même charge.
  //   mock, training : 2e et 3e visés à RPE 9 ; pas de 2e si l'ouverture était à RPE 9 ou plus, pas de 3e si le 2e
  //     dépassait RPE 8 ; au mock, le 2e est plafonné à mock2 (§13.2) ; un essai raté arrête le lift. Compétition
  //     d'entraînement : l'ouverture est le 2e essai planifié de la compétition principale (§13.5).
  function nextAttempt(o) {
    const done = o.done || [], n = done.length + 1, mode = o.mode || 'meet', pl = o.planned;
    const ox = optFor(o.lift, o.opt), inc = meetIncOf(o.lift, ox), sv = ox.s;
    const light = mode === 'mock' || mode === 'training';
    if (n === 1) return { attempt: 1, load: mode === 'training' ? pl.second : pl.opener, rule: 'opener' };
    if (n > 3) return { attempt: n, pass: true, reason: 'done' };
    const last = done[n - 2];
    if (!last.made) return light ? { attempt: n, pass: true, reason: 'missed' } : { attempt: n, load: last.load, rule: 'retake' };
    const min = last.load + inc;
    const scale = function (target) { return roundLoad(last.load * pct(1, target, sv) / pct(1, last.rpe, sv), inc); };
    const pass = function (reason) { return { attempt: n, pass: true, reason: reason }; };
    if (light) {
      if (last.rpe == null) return n === 2 && mode === 'mock' && pl.mock2 >= min - 1e-9 ? { attempt: 2, load: pl.mock2, rule: 'plan' } : pass('no_rpe');
      if (n === 2 && last.rpe >= MEET.light.rpe - 1e-9) return pass('opener_hard');
      if (n === 3 && last.rpe > MEET.light.thirdIf + 1e-9) return pass('second_hard');
      let x = scale(MEET.light.rpe);
      if (n === 2 && mode === 'mock') x = Math.min(x, pl.mock2);
      return x >= min - 1e-9 ? { attempt: n, load: x, rule: 'rpe9' } : pass('too_close');
    }
    if (n === 2) {
      if (last.rpe == null) return { attempt: 2, load: Math.max(pl.second, min), rule: 'plan' };
      const x = Math.min(scale(MEET.second.rpe), roundDown(pl.second + MEET.second.overPlan, inc));
      return { attempt: 2, load: Math.max(x, min), rule: x < min - 1e-9 ? 'min' : 'rpe' };
    }
    const target = mode === 'test' ? MEET.third.test : o.aggressive ? MEET.third.aggressive : MEET.third.rpe;
    const x = last.rpe == null ? pl.third : scale(target);
    return x >= min - 1e-9 ? { attempt: 3, load: x, rule: last.rpe == null ? 'plan' : 'rpe', target: target } : pass('too_close');
  }
  // e1RM du jour d'une compétition : meilleur essai réussi dont le RPE est connu
  function meetE1rm(lift, done, opt) {
    const sv = optFor(lift, opt).s;
    const best = (done || []).filter(function (d) { return d.made && d.rpe != null; }).sort(function (a, b) { return b.load - a.load; })[0];
    return best ? best.load / pct(1, best.rpe, sv) : null;
  }
  // Mock meet (§13.2) : le meilleur essai réussi recale l'e1RM comme un single de contrôle (α = 0,6), puis les tentatives
  // sont recalculées (attempts). Il ne dit rien de l'affûtage : à J-21, l'athlète n'est pas affûté.
  // bonus : après une compétition ou un test de max, l'e1RM du jour est divisé par (1 + bonus d'affûtage) (meetResult)
  function applyMock(st, lift, done, opt, bonus) {
    const day = meetE1rm(lift, done, opt);
    if (day == null) return { st: st, changed: false, obs: null };
    const obs = day / (1 + (bonus || 0)), cur = st.E[lift];
    const u = updateE1rm(cur, obs, obs > cur ? 'easier' : obs < cur ? 'harder' : 'as_planned', 'control', null, { explicit: true, loadChanged: true });
    const E = Object.assign({}, st.E); E[lift] = u.value;
    return { st: Object.assign({}, st, { E: E }), changed: true, obs: obs, alpha: u.alpha };
  }
  // Fin du mock meet : chaque lift fait recale son e1RM, puis les tentatives sont recalculées.
  // done : { lift: essais [{ load, made, rpe }] } ; retour : { st, attempts, obs: { lift: e1RM du jour } }
  function mockMeet(st, done, phase, opt) {
    let cur = st; const obs = {};
    LIFTS.forEach(function (l) { const r = applyMock(cur, l, done && done[l], opt); cur = r.st; obs[l] = r.obs; });
    return { st: cur, attempts: attempts(cur.E, phase, opt), obs: obs };
  }
  // Après une compétition ou un test de max (v0.6) : l'e1RM du jour contient le gain d'affûtage ; divisé par (1 + bonus
  // en vigueur, 0 en déficit), il recale l'e1RM comme un single de contrôle. À appeler après learnTaper, qui a besoin de
  // l'e1RM de fin de Réalisation. done : { lift: essais } ; retour : { st, obs: { lift: e1RM sans l'affûtage }, bonus }
  function meetResult(st, done, phase, opt) {
    const b = taperBonus(phase, opt);
    let cur = st; const obs = {};
    LIFTS.forEach(function (l) { const r = applyMock(cur, l, done && done[l], opt, b); cur = r.st; obs[l] = r.obs; });
    return { st: cur, obs: obs, bonus: b };
  }
  // Contrôle de l'ouverture (§13.3) à J-7 (squat, bench) et J-10 (deadlift). o : { lift, opener, done: { rpe, made }, opt }
  //   RPE ≤ 7,5 : confirmée ; au-dessus : −2,5 kg. v0.6 : RPE 9 ou plus, ou ouverture ratée → −5 %, arrondi vers le bas
  //   (une ouverture à RPE 9 vaut ≈ 95,5 % du max du jour : le PM était surestimé d'environ 5 %).
  function checkOpener(o) {
    const inc = meetIncOf(o.lift, o.opt), d = o.done || {}, op = o.opener;
    if (d.made === false || (d.rpe != null && d.rpe >= MEET.opener.hardRpe - 1e-9)) {
      return { opener: roundDown(op * (1 - MEET.opener.hardDrop), inc), changed: true, reason: d.made === false ? 'missed' : 'hard' };
    }
    if (d.rpe != null && d.rpe > MEET.opener.maxRpe + 1e-9) return { opener: roundDown(op - MEET.opener.drop, inc), changed: true, reason: 'rpe' };
    return { opener: op, changed: false, reason: 'ok' };
  }
  // Échauffement du jour J (§13.4), à rebours depuis l'heure de l'essai : la rampe du §9.6 pour l'ouverture (dernier
  // palier à ≈ 95 %), le dernier 8 min avant l'essai, les autres toutes les 4 min. Heure de l'essai : donnée (at), ou début
  // du groupe + 1 min par athlète qui passe avant (start, before). o : { lift, opener, E, opt, at | start, before }
  function hhmm(t) { const m = ((Math.round(t) % 1440) + 1440) % 1440; return (m < 600 ? '0' : '') + Math.floor(m / 60) + ':' + (m % 60 < 10 ? '0' : '') + (m % 60); }
  function minutesOf(s) { const p = String(s).split(':'); return 60 * +p[0] + +p[1]; }
  function meetWarmup(o) {
    const at = o.at != null ? minutesOf(o.at) : minutesOf(o.start) + (o.before || 0) * MEET.minutesPerLifter;
    const ws = warmup({ exId: o.lift, lift: o.lift, lines: [{ kind: 'opener', n: 1, reps: 1, load: o.opener }] }, { E: o.E, opt: o.opt });
    return {
      at: hhmm(at),
      sets: ws.map(function (x, i) { const before = MEET.lastWarmup + MEET.warmupGap * (ws.length - 1 - i); return Object.assign({}, x, { before: before, time: hhmm(at - before) }); }),
    };
  }
  // Compétition d'entraînement (§13.5). o : { plan, w (semaine), day ('Sam' par défaut), weeksToMain (semaines jusqu'à la
  //   compétition principale ; null sans principale), asTraining (choix de l'athlète à 8 semaines ou plus) }
  // La semaine w devient un mini-affûtage : séries au plancher (≈ −30 % de volume), repos la veille et après ; la
  // compétition remplace la séance du jour (weekSessions). Le reste du plan ne change pas. À 8 semaines ou plus de la
  // principale, l'athlète choisit : deux macrocycles, ou compétition d'entraînement (choice). Dans les semaines du pic,
  // le mock meet en tient lieu (refused).
  function trainingMeet(o) {
    const plan = o.plan, wk = plan[o.w];
    if (wk.peak || wk.off) return { plan: plan, refused: wk.peak ? 'peak' : 'off' };
    if (o.weeksToMain != null && o.weeksToMain >= MEET.trainingWeeks && !o.asTraining) return { plan: plan, choice: true };
    const out = plan.slice();
    out[o.w] = Object.assign({}, wk, { meet: { day: o.day || 'Sam', kind: 'training' } });
    return { plan: out };
  }
  const LIFT_NAME = { squat: 'Squat', bench: 'Bench', deadlift: 'Deadlift' };
  function withMeet(sessions, wk, o, opt) {
    const md = wk.meet.day || 'Sam', mi = DAY_INDEX[md];
    const att = attempts(o.E, o.phase, opt);
    const items = LIFTS.map(function (l) {
      return { exId: l, name: LIFT_NAME[l] + ' · compétition d\'entraînement', lift: l, role: 'mock', meet: 'training',
        note: 'ouverture = 2e essai planifié ; 2e et 3e en direct, RPE 9 au plus',
        lines: [{ kind: 'mock', n: 1, reps: 1, load: att[l].second, second: null, meet: 'training' }] };
    });
    const meetDay = { day: md, items: items, acc: [], meet: 'training' };
    const out = sessions.map(function (s) {
      const d = DAY_INDEX[s.day];
      if (d === mi) return meetDay;
      return d === mi - 1 || d > mi ? { day: s.day, special: 'rest', items: [], acc: [] } : s;
    });
    if (!sessions.some(function (s) { return DAY_INDEX[s.day] === mi; })) out.push(meetDay);
    return out;
  }
  // Test de max sur demande (§13.5) : un mini-peak de 3 semaines (une semaine de Réalisation, l'affûtage, le test) ou de
  // 2 (sans la Réalisation), placé après le prochain bloc INT, à la place de son deload ; le cycle suivant reprend ensuite.
  // Essais comme au §13.3, 3e visé à RPE 10 (nextAttempt, mode 'test') : le seul jour où RPE 10 est permis (INV-04).
  // Refusé en déficit agressif et pendant une prépa (le mock meet en tient lieu) ; déconseillé en déficit (warning).
  // o : { plan, at (première semaine où le chercher), weeks (2 ou 3), phase, aggressive }
  function planHomeTest(o) {
    const plan = o.plan;
    if (o.aggressive) return { plan: plan, refused: 'aggressive_deficit' };
    const i = plan.findIndex(function (x, j) { return j >= (o.at || 0) && x.block === 'INT'; });
    if (i < 0) return { plan: plan, refused: 'no_int' };
    const p = runOf(plan, i).e + 1;
    // Un INT qui mène à un pic sans bilan de cycle entre les deux fait partie d'une prépa
    const nextPeak = plan.findIndex(function (x, j) { return j >= p && !!x.peak; });
    const nextReview = plan.findIndex(function (x, j) { return j >= p && !!x.cycleReview; });
    if (nextPeak >= 0 && (nextReview < 0 || nextPeak < nextReview)) return { plan: plan, refused: 'prep' };
    const peak = (o.weeks === 2 ? [] : [{ block: 'REAL', k: 1, L: 1, peak: 'R3', homeTest: true }]).concat([
      { block: 'TAPER', k: 1, L: 1, peak: 'TAPER', homeTest: true },
      { block: 'COMP', k: 1, L: 1, peak: 'COMP', homeTest: true }]);
    const replaced = !!plan[p] && plan[p].block === 'DELOAD';
    if (replaced && plan[p].cycleReview) peak[peak.length - 1].cycleReview = true;
    // Rappel (§7.6) : les singles de contrôle suffisent pour programmer ; le test ne sert qu'à connaître son max
    return { plan: plan.slice(0, p).concat(peak, plan.slice(replaced ? p + 1 : p)), at: p, replaced: replaced, warning: o.phase === 'deficit' ? 'deficit' : null, note: 'control_singles' };
  }
  // Réponse à l'affûtage (§13.3, v0.6) : après une compétition ou un test de max, l'écart entre l'e1RM du jour (meilleur
  // essai réussi, avec son RPE) et l'e1RM du moteur en fin de Réalisation donne le gain d'affûtage observé : moyenne des
  // lifts mesurés, lissée (α = 0,15) avec le bonus en vigueur, bornée de 0 à 3 %. En option : la simulation (taperStudy)
  // ne la justifie pas comme règle par défaut, et le total réalisé ne bouge pas (l'essai en direct rattrape l'erreur
  // du PM). α = 0,15 est le meilleur compromis de l'étude (de 0,1 à 0,5). Le mock (J-21) et la compétition
  // d'entraînement (une semaine allégée) ne comptent pas, ni une compétition faite en déficit (le bonus y est de 0 et la
  // force du jour ne dit rien de l'affûtage). Le bonus appris remplace le 1 % (opt.taper), sauf en déficit.
  // o : { prev (bonus en vigueur, 1 % par défaut), E (e1RM du moteur en fin de Réalisation), done: { lift: essais }, phase, opt }
  const TAPER = { def: 0.01, min: 0, max: 0.03, alpha: 0.15 };
  function learnTaper(o) {
    const prev = o.prev == null ? TAPER.def : o.prev, obs = [];
    if (o.phase === 'deficit') return { bonus: prev, obs: null, n: 0, changed: false, reason: 'deficit' };
    LIFTS.forEach(function (l) { const e = meetE1rm(l, o.done && o.done[l], o.opt); if (e != null && o.E[l]) obs.push(e / o.E[l] - 1); });
    if (!obs.length) return { bonus: prev, obs: null, n: 0, changed: false };
    const m = sumOf(obs) / obs.length;
    const b = Math.min(TAPER.max, Math.max(TAPER.min, prev + TAPER.alpha * (m - prev)));
    return { bonus: b, obs: m, n: obs.length, changed: Math.abs(b - prev) > 1e-12 };
  }

  // ---------- Incertitude de l'e1RM (v0.6, lot 7 ; §11.9) : filtre de Kalman à 2 états par lift, l'e1RM (kg) et la vitesse
  // g (progression par semaine de charge). Prédiction chaque semaine : e1RM × (1 + g) en semaine de charge, inchangé
  // sinon ; l'incertitude grandit (bruit de processus : fatigue qui monte puis retombe au deload, forme qui varie).
  // Observation : l'e1RM d'un top set validé (observeTopSet), avec un bruit qui dépend du geste et de la forme du jour :
  //   « comme prévu » : le vrai RPE est à ±0,75 du prévu (écart type de la plage : 0,43 RPE) ;
  //   « de combien » : 1 → plage de 0,75 RPE (0,22) ; 2 → plage de 1 RPE (0,29) ; « 3 ou plus », « à la limite » : ouvert (0,7) ;
  //   raté : reps faites connues, à ±0,5 rep (0,5) ;
  //   plus l'écart de saisie de l'athlète, 0,5 RPE par défaut (Helms et al., 2017 ; Zourdos et al., 2021), × ρ, sa fiabilité ;
  //   converti en % d'e1RM par la pente de la table RPE au nombre de reps (≈ 2,5 à 3,5 % par RPE), plus la forme du jour (1,5 %).
  // Une variante observe le lift à travers son ratio (incertitude de 3 % en plus). Après 6 « comme prévu » de suite sur un
  // lift (§10.5), les suivants ne comptent plus : un validateur trop régulier ne rend pas le moteur plus sûr de lui.
  const KALMAN = {
    e0: 0.03, e0Calib: 0.08, g0: 0.001,       // écarts types de départ : e1RM déclaré (3 %, 8 % en calibration), vitesse
    qE: 0.004, qG: 0.0001,                     // bruit de processus par semaine : e1RM (0,4 %), vitesse
    g: [-0.003, 0.008],                        // vitesse bornée (par semaine de charge)
    day: 0.015, report: 0.5, ratio: 0.03,
    capE: 0.03, capG: 0.001,                   // plafonds de l'incertitude (ceux du départ)
    band: { as_planned: 0.43, gap1: 0.22, gap2: 0.29, open: 0.7, failed: 0.5 },
  };
  function sq(x) { return x * x; }
  // Pente relative de la table RPE (par point de RPE) à reps et RPE donnés, courbe de pente s
  function rpeSlope(reps, rpe, s) {
    const sv = s == null ? 1 : s, n = Math.max(1, reps + 10 - rpe), lo = Math.max(1, n - 0.5), hi = n + 0.5;
    return Math.abs(Math.log(tableAt(1 + sv * (hi - 1))) - Math.log(tableAt(1 + sv * (lo - 1)))) / (hi - lo);
  }
  // Écart type relatif d'une observation d'e1RM. v : { status, gap, line, repsDone, s } ; o : { rho (fiabilité du RPE) }
  function obsNoise(v, o) {
    const B = KALMAN.band, rho = o && o.rho != null ? o.rho : 1;
    const band = v.status === 'as_planned' ? B.as_planned : v.status === 'failed' ? B.failed
      : v.status === 'easier' ? (v.gap >= 3 ? B.open : v.gap === 2 ? B.gap2 : B.gap1)
      : v.gap >= 2 ? B.open : B.gap1;
    const rpeSd = v.status === 'failed' ? band : Math.sqrt(sq(band) + sq(rho * KALMAN.report));
    const reps = v.status === 'failed' ? Math.max(1, v.repsDone == null ? v.line.reps - 1 : v.repsDone) : v.line.reps;
    const rpe = v.status === 'failed' ? 10 : implicitRpe(v.status, v.line.rpe, v.gap);
    return Math.sqrt(sq(rpeSd * rpeSlope(reps, rpe, v.s)) + sq(KALMAN.day));
  }
  // État de départ : { lift: { E, g, P: [var(E), cov(E, g), var(g)] } }. o : { level, phase, multiplier, calib }
  function kalmanInit(E, o) {
    o = o || {};
    const kf = {};
    LIFTS.forEach(function (l) {
      const m = o.multiplier && o.multiplier[l] != null ? o.multiplier[l] : 1;
      kf[l] = { E: E[l], g: driftFor(o.level || 'intermediate', o.phase || 'maintenance', { multiplier: m }), P: [sq((o.calib ? KALMAN.e0Calib : KALMAN.e0) * E[l]), 0, sq(KALMAN.g0)] };
    });
    return kf;
  }
  // Une semaine de plus. loading : semaine de charge (ACC, TRANS, INT) ; o : { aggressive (déficit agressif : vitesse nulle, §8.2) }
  function kalmanPredict(kf, loading, o) {
    const out = {};
    LIFTS.forEach(function (l) {
      const k = kf[l], g = loading && !(o && o.aggressive) ? k.g : 0, a = 1 + g, b = loading ? k.E : 0;
      let P0 = a * a * k.P[0] + 2 * a * b * k.P[1] + b * b * k.P[2] + sq(KALMAN.qE * k.E), P1 = a * k.P[1] + b * k.P[2], P2 = k.P[2] + sq(KALMAN.qG);
      // Plafonds : l'incertitude ne dépasse pas celle du départ (e1RM à 3 %, vitesse à g0). Sans retour pendant des
      // semaines (validateur paresseux), le moteur ne devient pas pour autant hyper-réactif au premier raté. Au-dessus
      // (calibration, 8 %), elle ne peut que baisser.
      const m0 = Math.min(P0, Math.max(sq(KALMAN.capE * k.E * a), a * a * k.P[0])), m2 = Math.min(P2, Math.max(sq(KALMAN.capG), k.P[2]));
      if (m0 < P0 || m2 < P2) { P1 = P1 * Math.sqrt((m0 / P0) * (m2 / P2)); P0 = m0; P2 = m2; }
      out[l] = { E: k.E * a, g: k.g, P: [P0, P1, P2] };
    });
    return out;
  }
  // Changement de phase (§8.5) : la vitesse attendue change d'un coup, son incertitude repart de g0
  function kalmanPhase(kf, level, from, to) {
    const out = {};
    LIFTS.forEach(function (l) {
      const k = kf[l], d = driftFor(level, to) - driftFor(level, from);
      out[l] = { E: k.E, g: k.g + d, P: [k.P[0], k.P[1], Math.max(k.P[2], sq(KALMAN.g0))] };
    });
    return out;
  }
  // Mise à jour par un top set validé. v : { exId, line, status, gap, repsDone, obs (observeTopSet), ratio (ratio de la
  // variante avant la mise à jour), streak (« comme prévu » de suite avant celui-ci sur le lift), prev (statut précédent sur
  // le lift), technique, loadChanged, s } ; o : { rho }
  function kalmanObserve(kf, v, o) {
    const lift = EXERCISES[v.exId].lift, k = kf[lift];
    if (v.status === 'as_planned' && (v.streak || 0) >= NUDGE_STREAK) return { kf: kf, skipped: 'streak' };
    const isLift = v.exId === lift, r = isLift ? 1 : (v.ratio || EXERCISES[v.exId].ratio);
    // « Comme prévu » confirme l'estimation sans la déplacer (comme en v0.5, §11.3) : la fourchette se resserre seulement
    const z = v.status === 'as_planned' && !v.loadChanged ? k.E : v.obs.e1rm / r;
    const sd = Math.sqrt(sq(obsNoise(v, o)) + (isLift ? 0 : sq(KALMAN.ratio)));
    const R = sq(sd * k.E), nu = z - k.E;
    let S = k.P[0] + R;
    if (v.technique && nu > 0) return { kf: kf, skipped: 'technique' };
    // Garde-fou de la v0.5 (§11.3) : un écart de plus de 8 % ni confirmé par la validation précédente (même sens) ni
    // donné explicitement (« 2 », « 3 ou plus », « à la limite ») pèse au plus α = 0,15
    const trend = v.prev != null && direction(v.prev) !== 0 && direction(v.prev) === direction(v.status);
    const explicit = !!(v.obs && v.obs.gap >= 2);
    if (Math.abs(nu) / k.E > OUTLIER && !(trend || explicit) && k.P[0] / S > ALPHA.outlier) S = k.P[0] / ALPHA.outlier;
    const K0 = k.P[0] / S, K1 = k.P[1] / S;
    const g = Math.min(KALMAN.g[1], Math.max(KALMAN.g[0], k.g + K1 * nu));
    const out = Object.assign({}, kf);
    out[lift] = { E: k.E + K0 * nu, g: g, P: [(1 - K0) * k.P[0], (1 - K0) * k.P[1], k.P[2] - K1 * k.P[1]] };
    return { kf: out, nu: nu, S: S, gain: K0, sd: sd };
  }
  // Fourchette affichée : e1RM ± un écart type (68 %), vitesse par an ± son écart type
  function kalmanBand(kf, lift) {
    const k = kf[lift], sd = Math.sqrt(Math.max(0, k.P[0]));
    return { E: k.E, sd: sd, low: k.E - sd, high: k.E + sd, rel: sd / k.E, g: k.g, gSd: Math.sqrt(Math.max(0, k.P[2])) };
  }
  // Projection à n semaines de charge, avec l'incertitude de l'e1RM et de la vitesse (méthode delta), ± 1,28 écart type (80 %)
  function kalmanProjection(kf, loadingWeeks) {
    const out = {};
    LIFTS.forEach(function (l) {
      const k = kf[l], n = loadingWeeks, f = Math.pow(1 + k.g, n), dE = f, dG = n * k.E * Math.pow(1 + k.g, n - 1);
      const v = dE * dE * k.P[0] + 2 * dE * dG * k.P[1] + dG * dG * k.P[2] + n * sq(KALMAN.qE * k.E * f);
      const mid = k.E * f, sd = Math.sqrt(Math.max(0, v));
      out[l] = { mid: mid, sd: sd, low: mid - 1.28 * sd, high: mid + 1.28 * sd };
    });
    return out;
  }
  // Fiabilité du RPE de l'athlète : sur ses 30 derniers top sets (hors ratés), la part de « comme prévu » donne l'écart type
  // du ressenti (|écart| < 0,75 RPE : p = 2 Φ(0,75 / σ) − 1). On retire la forme du jour (≈ 0,5 RPE) ; ce qui reste est
  // l'écart de saisie, rapporté aux 0,5 RPE supposés (ρ, borné de 0,5 à 2). Il faut 20 top sets ; à plus de 95 % de
  // « comme prévu », on ne peut pas juger (validateur trop régulier) : ρ = 1.
  const RELIABILITY = { n: 30, min: 20, band: 0.75, form: 0.5, rho: [0.5, 2], lazy: 0.95 };
  function erf(x) {   // Abramowitz et Stegun 7.1.26
    const t = 1 / (1 + 0.3275911 * Math.abs(x));
    const y = 1 - (((((1.061405429 * t - 1.453152027) * t) + 1.421413741) * t - 0.284496736) * t + 0.254829592) * t * Math.exp(-x * x);
    return x >= 0 ? y : -y;
  }
  function rpeReliability(statuses) {
    const xs = (statuses || []).filter(function (s) { return s !== 'failed'; }).slice(-RELIABILITY.n);
    if (xs.length < RELIABILITY.min) return { rho: 1, n: xs.length, enough: false };
    const p = xs.filter(function (s) { return s === 'as_planned'; }).length / xs.length;
    if (p > RELIABILITY.lazy) return { rho: 1, n: xs.length, enough: true, lazy: true, share: p };
    // σ tel que 2 Φ(0,75 / σ) − 1 = p, par dichotomie (p croît quand σ baisse)
    let lo = 0.05, hi = 10;
    for (let i = 0; i < 60; i++) { const mid = (lo + hi) / 2; if (erf(RELIABILITY.band / mid / Math.SQRT2) > p) lo = mid; else hi = mid; }
    const total = (lo + hi) / 2, own = Math.sqrt(Math.max(0, sq(total) - sq(RELIABILITY.form)));
    const rho = Math.min(RELIABILITY.rho[1], Math.max(RELIABILITY.rho[0], own / KALMAN.report));
    return { rho: rho, sigma: own, total: total, share: p, n: xs.length, enough: true };
  }
  // e1RM de la v0.6 (§11.9) : le filtre fixe l'e1RM quand les retours de l'athlète sont informatifs (au moins 20 top sets
  // jugés, pas plus de 95 % de « comme prévu ») ; sinon, la règle de la v0.5 (§11.3, §11.7), et le filtre se recale sur
  // son e1RM : il ne sert plus qu'à la fourchette. Un validateur qui dit tout « comme prévu » garde donc exactement la v0.5.
  // État : st.kf (filtre), st.log (statuts des derniers top sets, tous lifts), st.streak ({ lift: « comme prévu » de suite }).
  // o : { level, phase, calib, mode ('auto' par défaut, 'kalman' ou 'v05' pour forcer), reliability (ρ appris, option) }
  function e1rmMode(st, o) {
    const forced = o && o.mode && o.mode !== 'auto' ? o.mode : null, rel = rpeReliability((st && st.log) || []);
    return { mode: forced || (rel.enough && !rel.lazy ? 'kalman' : 'v05'), reliability: rel };
  }
  // Un e1RM changé hors du filtre (absence ou semaine perdue, §14 ; résultat de compétition ou de test, §13 ; correction à
  // la main) : le filtre reprend la nouvelle valeur ; son incertitude suit en proportion, et remonte à 3 % au moins
  function withKalman(st, o) {
    if (!st.kf) return Object.assign({}, st, { kf: kalmanInit(st.E, o), log: st.log || [], streak: st.streak || {} });
    let kf = st.kf;
    LIFTS.forEach(function (l) {
      const k = kf[l];
      if (st.E[l] == null || Math.abs(st.E[l] - k.E) <= 1e-9 * k.E) return;
      const P0 = Math.max(k.P[0] * sq(st.E[l] / k.E), sq(KALMAN.capE * st.E[l])), f = Math.sqrt(P0 / k.P[0]);
      kf = Object.assign({}, kf); kf[l] = { E: st.E[l], g: k.g, P: [P0, k.P[1] * f, k.P[2]] };
    });
    return kf === st.kf ? st : Object.assign({}, st, { kf: kf });
  }
  // Recalage du filtre sur l'e1RM de la v0.5 : l'incertitude suit en proportion (elle est relative à la force)
  function syncLift(kf, lift, E) {
    const k = kf[lift], r = E / k.E, out = Object.assign({}, kf);
    out[lift] = { E: E, g: k.g, P: [k.P[0] * r * r, k.P[1] * r, k.P[2]] };
    return out;
  }
  // Top set validé : la règle v0.5 (applyTopSet) et le filtre, puis l'e1RM retenu selon le mode. v : comme applyTopSet.
  function applyTopSetKF(st, v, o) {
    o = o || {};
    st = withKalman(st, o);
    const lift = EXERCISES[v.exId].lift, m = e1rmMode(st, o);
    const ratio = ratioOf(v.exId, st.ratios || {}), prev = st.prev ? st.prev[lift] : undefined, streak = st.streak[lift] || 0;
    const res = applyTopSet(st, v);
    const ku = kalmanObserve(st.kf, { exId: v.exId, line: v.line, status: v.status, gap: v.gap, repsDone: v.repsDone, obs: res.obs,
      ratio: ratio, streak: streak, prev: prev, technique: v.technique, loadChanged: v.loadChanged }, { rho: o.reliability && m.reliability.enough ? m.reliability.rho : 1 });
    const E = Object.assign({}, res.st.E);
    let kf = ku.kf;
    if (m.mode === 'kalman') E[lift] = kf[lift].E; else kf = syncLift(kf, lift, E[lift]);
    const s2 = Object.assign({}, st.streak); s2[lift] = v.status === 'as_planned' ? streak + 1 : 0;
    const log = st.log.concat([v.status]).slice(-2 * RELIABILITY.n);
    return Object.assign({}, res, { st: Object.assign({}, res.st, { E: E, kf: kf, log: log, streak: s2 }), mode: m.mode, kalman: ku });
  }
  // Passage à la semaine suivante. o : { loading, level, phase, prevPhase, multiplier ({ lift }, bilan de cycle), aggressive, mode }
  function weekKF(st, o) {
    st = withKalman(st, o);
    const m = e1rmMode(st, o);
    let kf = st.kf;
    if (o.prevPhase && o.phase && o.prevPhase !== o.phase) kf = kalmanPhase(kf, o.level || 'intermediate', o.prevPhase, o.phase);
    kf = kalmanPredict(kf, !!o.loading, { aggressive: o.aggressive });
    const E = Object.assign({}, st.E);
    LIFTS.forEach(function (l) {
      if (m.mode === 'kalman') E[l] = kf[l].E;
      else {
        if (o.loading) E[l] *= 1 + driftFor(o.level || 'intermediate', o.phase || 'maintenance', { aggressive: o.aggressive, multiplier: o.multiplier ? o.multiplier[l] : 1 });
        kf = syncLift(kf, l, E[l]);
      }
    });
    return Object.assign({}, st, { E: E, kf: kf });
  }

  // Versionnage (v0.6, lot 7 ; §15.1) : chaque validation enregistre la version des règles qui l'a prescrite. L'analyse
  // des journaux (calibrate.js) groupe par version : une règle qui change ne mélange pas ses données avec l'ancienne.
  const CONFIG_VERSION = '0.8.0';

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
    const weeks = plan.map(function (wk, w) { return weekSessions({ plan: plan, w: w, tpl: o.tpl, phase: o.phase, E: o.E, opt: opt, mods: o.mods, variants: o.variants }); });
    const comp = plan.some(function (w) { return !!w.peak; });
    const att = attempts(o.E, o.phase, opt);
    const baseVolume = !(o.mods && (o.mods.aggressive || LIFTS.some(function (l) { return o.mods.volumeOffset && o.mods.volumeOffset[l]; })));
    const exposures = { squat: [], bench: [], deadlift: [] }, heavyDays = { squat: [], bench: [], deadlift: [] };
    const streaks = {};
    streakViolations(plan, o.phase).forEach(function (v) { streaks[v.w] = v.streak; });

    weeks.forEach(function (sessions, w) {
      const wk = plan[w];
      // INV-08 : semaines de charge consécutives (la Réalisation compte 0 ; deload, affûtage et semaine sans salle remettent à zéro)
      if (streaks[w]) err('INV-08', w, streaks[w] + ' semaines de charge sans deload');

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
            // Essais (mock, ouverture, compétition d'entraînement) : multiples de 2,5 kg, règle IPF (meetIncOf, v0.6)
            const incL = l.kind === 'mock' || l.kind === 'opener' ? meetIncOf(it.lift, opt) : incOf(it.lift, opt);
            [l.load, l.second].forEach(function (x) {
              if (x == null) return;
              if (!isMultiple(x, incL)) err('INV-06', w, s.day + ' ' + it.exId + ' : ' + x + ' kg (incrément ' + incL + ')');
              if (x < 20) warn('BARRE', w, s.day + ' ' + it.exId + ' : ' + x + ' kg, sous le poids de la barre');
            });
            if (l.rpe != null && l.rpe >= 7) exposures[it.lift].push(day);
          });
          if (it.lines[0].kind === 'mock' || it.lines[0].kind === 'opener') exposures[it.lift].push(day);
          // Single lourd (v0.8) : single > top set > back-offs, y compris après un single plus facile, plus dur ou raté
          if (it.lines[0].lead) {
            const sg = it.lines[0], tp = it.lines[1], b2 = it.lines[2] || null, oEx = optFor(it.exId, opt);
            if (!tp || tp.kind !== 'top' || !(tp.load < sg.load)) err('INV-05', w, s.day + ' ' + it.exId + ' : top set ' + (tp && tp.load) + ' ≥ single ' + sg.load);
            if (b2 && !(b2.load < tp.load)) err('INV-05', w, s.day + ' ' + it.exId + ' : back-off ' + b2.load + ' ≥ top ' + tp.load);
            ['as_planned', 'easier', 'harder', 'failed'].forEach(function (st) {
              const a = afterSingle(it.lines, observeTopSet(sg, st, null, null, oEx.s), oEx, false);
              if (a.top && !(a.top.load < sg.load)) err('INV-05', w, s.day + ' ' + it.exId + ' (single ' + st + ') : top set ' + a.top.load + ' ≥ single ' + sg.load);
              if (a.bo && !(a.bo.load < (a.top ? a.top.load : sg.load))) err('INV-05', w, s.day + ' ' + it.exId + ' (single ' + st + ') : back-off ' + a.bo.load);
              if ((a.top ? 1 : 0) + (a.bo ? a.bo.n : 0) > 1 + (b2 ? b2.n : 0)) err('INV-01', w, s.day + ' ' + it.exId + ' (single ' + st + ') : série ajoutée après le single');
            });
          }
          const top = it.lines[0].lead ? it.lines[1] : it.lines[0], bo = it.lines[0].lead ? it.lines[2] : it.lines[1];
          if ((top.kind === 'top' || top.kind === 'single') && bo && bo.kind === 'backoff') {
            if (!(bo.load < top.load)) err('INV-05', w, s.day + ' ' + it.exId + ' : back-off ' + bo.load + ' ≥ top ' + top.load);
            const oEx = optFor(it.exId, opt);
            ['as_planned', 'easier', 'harder', 'failed'].forEach(function (st) {
              const b = backoffAfter(top, bo, observeTopSet(top, st, null, null, oEx.s), oEx);
              if (!(b.load < top.load)) err('INV-05', w, s.day + ' ' + it.exId + ' (' + st + ') : back-off ' + b.load + ' ≥ top ' + top.load);
              if (b.n > bo.n) err('INV-01', w, s.day + ' ' + it.exId + ' (' + st + ') : série ajoutée après le top set');
            });
          }
          if (it.role === 'heavy') {
            if (heavy[it.lift]) err('INV-07', w, s.day + ' : deux créneaux Lourd en ' + it.lift);
            heavy[it.lift] = true; heavyDays[it.lift].push(day);
          }
        });
        // INV-03 (v0.6) : échauffements croissants, strictement sous la 1re charge de travail, à l'incrément du lift
        sessionWarmups(s, { E: o.E, opt: opt }).items.forEach(function (it) {
          const W = it.lines[0].load, inc = incOf(it.lift, opt);
          it.warmup.forEach(function (x, k) {
            if (!(x.load < W)) err('INV-03', w, s.day + ' ' + it.exId + ' : échauffement à ' + x.load + ' kg pour ' + W + ' kg');
            if (k > 0 && !(x.load > it.warmup[k - 1].load)) err('INV-03', w, s.day + ' ' + it.exId + ' : échauffements non croissants');
            if (!isMultiple(x.load, inc)) err('INV-06', w, s.day + ' ' + it.exId + ' : échauffement à ' + x.load + ' kg (incrément ' + inc + ')');
          });
        });
        const isMock = s.items.some(function (it) { return it.role === 'mock'; });
        if (!isMock && heavy.squat && heavy.deadlift) err('INV-07', w, s.day + ' : squat Lourd et deadlift Lourd le même jour');
        s.acc.forEach(function (a) { if (a.sets > 3) err('INV-02', w, s.day + ' ' + a.accId + ' : ' + a.sets + ' séries'); });
      });

      // Règles souples : séries hebdomadaires par lift (ACC, TRANS ; INT avec un bas de plage abaissé de 2).
      // La plage vérifie le volume de base d'un template : le volume adaptatif et le déficit agressif la déplacent volontairement.
      // Le lift prioritaire a droit à une série de plus que le haut de la plage (§6.4).
      // Les baisses voulues d'une semaine (semaine chargée, reprise, décision hebdomadaire, deload partiel, séance manquée)
      // ne sont pas signalées.
      if (isLoadingWeek(wk) && baseVolume && !wk.floorSets && !wk.busy && !wk.meet && !(wk.missed && wk.missed.length)) {
        const v = weeklySets(sessions);
        LIFTS.forEach(function (l) {
          if ((wk.setsAdj && wk.setsAdj[l]) || (wk.deloadLifts && wk.deloadLifts.indexOf(l) >= 0)) return;
          const r = WEEKLY_SETS_RANGE[o.phase][l], lo = wk.block === 'INT' ? r[0] - 2 : r[0];
          const hi = r[1] + (o.mods && o.mods.priorityLift === l ? 1 : 0);
          if (v[l] < lo || v[l] > hi) warn('SERIES-HEBDO', w, wk.block + ' ' + l + ' : ' + v[l] + ' séries (plage ' + lo + '–' + hi + ')');
        });
      }
      // Deload : −40 à −70 % de volume par rapport à la dernière semaine de charge (§7.7)
      if (wk.block === 'DELOAD' && w > 0 && isLoadingWeek(plan[w - 1]) && !plan[w - 1].off) {
        const drop = 1 - volumeOf(sessions) / volumeOf(weeks[w - 1]);
        if (drop < 0.4 - 1e-9 || drop > 0.7 + 1e-9) warn('DELOAD', w, 'baisse de volume de ' + Math.round(drop * 100) + ' %');
      }
    });

    // INV-09 : le RPE d'un même créneau monte de 0,5 au plus d'une semaine à l'autre dans un bloc (une semaine 1 commence
    // un bloc). Un créneau déplacé (séance manquée) ou en deload partiel n'est pas comparé.
    // Règle souple : la charge d'un même créneau (mêmes reps) monte de 5 % au plus d'une semaine à l'autre
    for (let w = 1; w < plan.length; w++) {
      const a = plan[w - 1], b = plan[w];
      if (!isLoadingWeek(a) || !isLoadingWeek(b) || a.block !== b.block || a.off || b.off || b.k === 1) continue;
      weeks[w].forEach(function (s, si) {
        s.items.forEach(function (it, ii) {
          const ps = weeks[w - 1][si], pi = ps && ps.items[ii];
          if (!pi || pi.lift !== it.lift || pi.role !== it.role || pi.movedFrom || it.movedFrom) return;
          // Semaine à single lourd (v0.8) : la vague se lit sur le top set, qui suit le single
          const p = pi.lines[0].lead ? pi.lines[1] : pi.lines[0], c = it.lines[0].lead ? it.lines[1] : it.lines[0];
          if (p.kind === 'deload' || c.kind === 'deload') return;
          if (c.rpe - p.rpe > 0.5 + 1e-9) err('INV-09', w, s.day + ' ' + it.exId + ' : RPE ' + p.rpe + ' → ' + c.rpe);
          // Un seul incrément de plus n'est jamais signalé : c'est le plus petit saut possible
          if (c.reps === p.reps && c.load - p.load > Math.max(0.05 * p.load, incOf(it.lift, opt)) + 1e-9) warn('SAUT-5%', w, s.day + ' ' + it.exId + ' : ' + p.load + ' → ' + c.load + ' kg');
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
        const prevOk = w > 0 && (plan[w - 1].block === 'DELOAD' || plan[w - 1].block === 'TAPER' || plan[w - 1].off);
        if (plan[w].off) continue;
        if (!prevOk && (last == null ? end + 1 : end - last) > 10) warn('EXPOSITION', w, l + ' : plus de 10 jours sans RPE ≥ 7');
      }
    });

    // Contrôles de compétition, pour chaque semaine COMP (v0.6) : la compétition principale, un test de max (§13.5) ; chacun
    // sur les semaines de pic qui la précèdent d'affilée. Sans semaine COMP, toutes les semaines de pic (comme en v0.5).
    const comps = [];
    plan.forEach(function (wk, w) {
      if (wk.block !== 'COMP') return;
      let a = w;
      while (a > 0 && plan[a - 1].peak && plan[a - 1].block !== 'COMP') a--;
      comps.push({ from: a, to: w });
    });
    if (comp && !comps.length) comps.push({ from: 0, to: plan.length - 1, all: true });
    comps.forEach(function (seg) {
      const at = seg.to;
      const inSeg = function (w) { return w >= seg.from && w <= seg.to && !!plan[w].peak; };
      // INV-10 : rien au-dessus de l'ouverture après J-14 (S, B) et J-17 (D) ; rien au-dessus de 85 % de l'ouverture à partir de J-6
      const openers = { squat: [], bench: [], deadlift: [] };
      let lastSession = Infinity;
      weeks.forEach(function (sessions, w) {
        if (!inSeg(w)) return;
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
        if (!openers[l].length) err('INV-10', at, l + ' : pas de séance d\'ouverture');
        else if (Math.min.apply(null, openers[l]) < lim) err('INV-10', at, l + ' : ouverture après J-' + lim);
      });
      if (lastSession < 2 || lastSession > 3) err('INV-10', at, 'dernière séance à J-' + lastSession);
      // INV-12 : la semaine de compétition fait au plus 50 % du volume moyen des semaines de Réalisation qui la précèdent
      // Les semaines de Réalisation perdues (sans salle, §14) ne comptent pas dans la moyenne
      const real = weeks.filter(function (s, w) { return inSeg(w) && plan[w].block === 'REAL' && !plan[w].off; }).map(volumeOf);
      const compW = seg.all ? weeks.filter(function (s, w) { return plan[w].block === 'COMP'; }).map(volumeOf)[0] : volumeOf(weeks[seg.to]);
      const avg = real.reduce(function (a, b) { return a + b; }, 0) / real.length;
      if (real.length && compW > 0.5 * avg + 1e-9) err('INV-12', at, 'semaine de compétition à ' + Math.round(100 * compW / avg) + ' % de la Réalisation');
    });
    return { errors: errors, warnings: warnings };
  }

  return {
    LIFTS: LIFTS, RPE_TABLE: RPE_TABLE, pct: pct, roundLoad: roundLoad, roundDown: roundDown,
    PHASE_LABEL: PHASE_LABEL, ROLE_LABEL: ROLE_LABEL, EXERCISES: EXERCISES, ACCESSORIES: ACCESSORIES,
    BLOCKS: BLOCKS, SETS: SETS, TEMPLATES: TEMPLATES, ACC_REPS: ACC_REPS, ACC_SETS: ACC_SETS, DAY_INDEX: DAY_INDEX,
    adaptiveRoles: adaptiveRoles, liftMods: liftMods, priorityRoleFor: priorityRoleFor, rpeMaxFor: rpeMaxFor, rpeFor: rpeFor, setsFor: setsFor,
    ratioOf: ratioOf, e1rmOf: e1rmOf, attempts: attempts,
    PLANNER: PLANNER, distributeWeeks: distributeWeeks, planPrep: planPrep,
    buildPlan: buildPlan, weekSessions: weekSessions, weeklySets: weeklySets, loadingSlot: loadingSlot, deloadSlot: deloadSlot,
    accessoryFor: accessoryFor, GAP: GAP, implicitRpe: implicitRpe, observeTopSet: observeTopSet, backoffAfter: backoffAfter,
    ALPHA: ALPHA, OUTLIER: OUTLIER, direction: direction, updateE1rm: updateE1rm, RATIO_WINDOW_DAYS: RATIO_WINDOW_DAYS, TRANSFER: TRANSFER, RATIO_SHARE: RATIO_SHARE, applyTopSet: applyTopSet,
    NUDGE_STREAK: NUDGE_STREAK, needsFeedbackNudge: needsFeedbackNudge,
    DRIFT: DRIFT, driftFor: driftFor, isLoadingWeek: isLoadingWeek, predictNextWeek: predictNextWeek,
    cycleShape: cycleShape, expectedGain: expectedGain, expectedPerYear: expectedPerYear, BAND: BAND, projection: projection,
    LEARN: LEARN, REVIEW: REVIEW, reviewThreshold: reviewThreshold, cycleReview: cycleReview,
    F1_DROP: F1_DROP, fatigueSignals: fatigueSignals, fatigueScore: fatigueScore,
    pushTarget: pushTarget, loadingStreakAt: loadingStreakAt, canPushDeload: canPushDeload, pushDeload: pushDeload,
    MAX_LOADING_STREAK: MAX_LOADING_STREAK, WEEKLY_SETS_RANGE: WEEKLY_SETS_RANGE, volumeOf: volumeOf, validatePlan: validatePlan,
    // v0.6
    streakViolations: streakViolations, rpeAdjFor: rpeAdjFor,
    dayOf: dayOf, WEIGHT: WEIGHT, avg7: avg7, weightTrend: weightTrend, nutritionStatus: nutritionStatus, NUTRITION_NOTES: NUTRITION_NOTES,
    IPF_CLASSES: IPF_CLASSES, weighInProjection: weighInProjection, deficitReminder: deficitReminder, GL: GL, glPoints: glPoints,
    phaseAt: phaseAt, REACTIVE_DAYS: REACTIVE_DAYS, setPhase: setPhase, runOf: runOf, freezeWave: freezeWave,
    relabel: relabel, moveDeload: moveDeload, insertWeek: insertWeek, placeDeloads: placeDeloads, markReprise: markReprise,
    optionsOf: optionsOf, applyMissed: applyMissed, TECH: TECH, RULES: RULES, techniqueCap: techniqueCap,
    ZONE_LABEL: ZONE_LABEL, NOTE_ZONE: NOTE_ZONE, READINESS: READINESS, readinessR: readinessR, readiness: readiness, readiness7: readiness7,
    WITNESS: WITNESS, witnessSet: witnessSet, todayEffects: todayEffects, zoneParams: zoneParams, reshapeItem: reshapeItem,
    sessionToday: sessionToday, ROLE_WEIGHT: ROLE_WEIGHT, heaviness: heaviness, swapSuggestion: swapSuggestion, backoffCheck: backoffCheck,
    PAIN: PAIN, PAIN_ZONES: PAIN_ZONES, isAvailable: isAvailable, substituteFor: substituteFor, painUpdate: painUpdate, painCaps: painCaps,
    FATIGUE: FATIGUE, fatigueTarget: fatigueTarget, runEnd: runEnd, lowerRpe: lowerRpe, clearAdj: clearAdj, lastLoadingWeek: lastLoadingWeek,
    partialDeload: partialDeload, insertReactiveDeload: insertReactiveDeload, weeklyDecision: weeklyDecision,
    MOVE_INTO: MOVE_INTO, missedSession: missedSession, sessionMinutes: sessionMinutes, cutOneSet: cutOneSet, trimSession: trimSession,
    REPRISE: REPRISE, repriseE1rm: repriseE1rm, lostWeek: lostWeek, PEAK_EXPRESS: PEAK_EXPRESS, cleanWeek: cleanWeek, absence: absence, replanComp: replanComp,
    // v0.6, lot 6
    MEET: MEET, meetIncOf: meetIncOf, taperBonus: taperBonus, nextAttempt: nextAttempt, meetE1rm: meetE1rm, applyMock: applyMock, mockMeet: mockMeet, meetResult: meetResult,
    checkOpener: checkOpener, meetWarmup: meetWarmup, trainingMeet: trainingMeet, planHomeTest: planHomeTest, TAPER: TAPER, learnTaper: learnTaper,
    // v0.6, lot 7
    KALMAN: KALMAN, rpeSlope: rpeSlope, obsNoise: obsNoise, kalmanInit: kalmanInit, kalmanPredict: kalmanPredict, kalmanPhase: kalmanPhase,
    kalmanObserve: kalmanObserve, kalmanBand: kalmanBand, kalmanProjection: kalmanProjection, RELIABILITY: RELIABILITY, rpeReliability: rpeReliability,
    CONFIG_VERSION: CONFIG_VERSION, e1rmMode: e1rmMode, applyTopSetKF: applyTopSetKF, weekKF: weekKF,
    // v0.6, lot 4
    tableAt: tableAt, incOf: incOf, optFor: optFor, curveOf: curveOf, BUFFER: BUFFER, learnBuffer: learnBuffer, applyBackoffs: applyBackoffs,
    STRAIGHT: STRAIGHT, applyStraightSet: applyStraightSet, CURVE: CURVE, fitRpeCurve: fitRpeCurve,
    WARMUP: WARMUP, warmup: warmup, sessionWarmups: sessionWarmups,
    ACC_STEP: ACC_STEP, ACC_UNIT: ACC_UNIT, PULLUP: PULLUP, isUnweightedPullup: isUnweightedPullup, accessoryNext: accessoryNext,
    VBT: VBT, vbtCalibrate: vbtCalibrate, vbtSlow: vbtSlow, vbtLoss: vbtLoss,
    // v0.6, lot 5
    VARIANT_SLOTS: VARIANT_SLOTS, slotKey: slotKey, variantFor: variantFor, variantSlotsOf: variantSlotsOf, poolFor: poolFor,
    WEAK_POINTS: WEAK_POINTS, STICKING: STICKING, weakPointOf: weakPointOf, weakPoints: weakPoints,
    ROTATION: ROTATION, rotateVariants: rotateVariants, markNewVariants: markNewVariants,
    PRIORITY: PRIORITY, detectPriority: detectPriority,
    PERCENTILES: PERCENTILES, weightClassOf: weightClassOf, percentileOf: percentileOf, liftPercentiles: liftPercentiles,
    // v0.7
    REST: REST, restFor: restFor, EXEC: EXEC, execSeconds: execSeconds, sessionSteps: sessionSteps, PACE: PACE, learnPace: learnPace,
    // v0.8
    WAVE_PLATEAU: WAVE_PLATEAU, SINGLE: SINGLE, isSingleSlot: isSingleSlot, afterSingle: afterSingle,
  };
});
