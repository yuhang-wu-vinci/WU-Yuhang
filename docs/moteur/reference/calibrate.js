// Calibration sur données réelles (v0.6, lot 7 ; §15.1). Rejoue un journal d'entraînement et rapporte ce que le moteur
// en apprend : erreur de prédiction du RPE, courbe reps-% (s, §11.5), buffers des back-offs (§9.3), e1RM et vitesse
// avec leur incertitude (filtre de Kalman, mode auto du §11.9), fiabilité du RPE, tendance du poids (§8.3) et notes du
// check-in. Les séries sont groupées par version des règles (configVersion) : quand une règle change, ses données ne se
// mélangent pas avec celles de l'ancienne.
// Usage : node calibrate.js [journal.json] [--json]
//   sans fichier : exemple-journal.json (16 semaines de sèche d'un athlète virtuel, généré par node simulate.js --journal)
'use strict';
const fs = require('fs');
const path = require('path');
const P = require('./engine.js');

const DAY = 86400000;
function dayOf(date, start) { return Math.round((Date.parse(date + 'T00:00:00Z') - Date.parse(start + 'T00:00:00Z')) / DAY); }
function mean(xs) { return xs.length ? xs.reduce((a, x) => a + x, 0) / xs.length : null; }

// n (reps + 10 − RPE) que la table prévoit à la fraction x de l'e1RM, courbe de pente s : %(n) = x (dichotomie, la table
// décroît avec n). Au-dessus de l'e1RM, n reste à 0,5.
function nAt(x, s) {
  const sv = s == null ? 1 : s, target = 100 * x;
  let lo = 0.5, hi = 25;
  for (let i = 0; i < 60; i++) { const mid = (lo + hi) / 2; if (P.tableAt(1 + sv * (mid - 1)) > target) lo = mid; else hi = mid; }
  return (lo + hi) / 2;
}
// RPE que l'e1RM du moteur prévoyait pour une série (charge, reps), variante comprise (e1RM × ratio)
function rpePredicted(set, e1rm, s) { return set.reps + 10 - nAt(set.load / (e1rm * (set.ratio || 1)), s); }
// RPE ressenti, d'après le geste (§10.5) ; un raté vaut 10 + les reps manquées
function rpeFelt(set) {
  if (set.status === 'failed') return 10 + (set.reps - (set.repsDone == null ? set.reps - 1 : set.repsDone));
  return set.rpe != null && set.felt != null ? set.felt : P.implicitRpe(set.status, set.rpe, set.gap);
}

function calibrate(j) {
  const a = j.athlete || {}, start = a.start, level = a.level || 'intermediate';
  const weeks = (j.weeks || []).slice().sort((x, y) => x.week - y.week);
  const sets = (j.sets || []).map((x, i) => Object.assign({ i, day: dayOf(x.date, start) }, x)).sort((x, y) => x.day - y.day || x.i - y.i);
  const tops = sets.filter((x) => x.kind === 'top' || x.kind === 'single');
  const backoffs = sets.filter((x) => x.kind === 'backoff');
  const liftOf = (exId) => P.EXERCISES[exId].lift;
  const out = { counts: {}, rpe: { byVersion: {}, byLift: {} }, curve: {}, buffers: {}, kalman: {}, reliability: null, weight: null, readiness: null };

  // Données et versions
  const lastDay = Math.max.apply(null, sets.map((x) => x.day).concat((j.weighIns || []).map((x) => dayOf(x.date, start))).concat([0]));
  out.period = { from: start, to: new Date(Date.parse(start + 'T00:00:00Z') + lastDay * DAY).toISOString().slice(0, 10), weeks: weeks.length };
  out.counts = { topSets: tops.length, backoffs: backoffs.length, weighIns: (j.weighIns || []).length, checkins: (j.checkins || []).length, byVersion: {} };
  sets.forEach((x) => { const v = x.configVersion || 'inconnue'; out.counts.byVersion[v] = (out.counts.byVersion[v] || 0) + 1; });

  // Rejeu du moteur, semaine par semaine : e1RM (mode auto), filtre, statuts ; l'erreur de RPE se mesure avec l'e1RM que
  // le moteur avait au moment de la séance (celui du journal s'il est noté, sinon celui du rejeu)
  let st = { E: Object.assign({}, a.E0), ratios: {}, prev: {}, lastComp: {}, buffers: {}, curves: {} };
  st = Object.assign({}, st, { kf: P.kalmanInit(st.E, { level, phase: (weeks[0] || {}).phase || a.phase, calib: (weeks[0] || {}).block === 'CALIB' }), log: [], streak: {} });
  const errs = [], curveSets = { squat: [], bench: [], deadlift: [] };
  let prevPhase = (weeks[0] || {}).phase || a.phase;
  weeks.forEach((wk, w) => {
    if (w > 0) st = P.weekKF(st, { loading: wk.loading, level, phase: wk.phase, prevPhase, multiplier: wk.multiplier, mode: 'auto' });
    prevPhase = wk.phase;
    tops.filter((x) => x.week === wk.week).forEach((x) => {
      const l = liftOf(x.exId), e = x.e1rm != null ? x.e1rm : st.E[l];
      const err = rpeFelt(x) - rpePredicted(x, e, 1);
      errs.push({ lift: l, version: x.configVersion || 'inconnue', err });
      if (x.exId === l) curveSets[l].push({ day: x.day, reps: x.reps, target: x.rpe, rpe: x.status === 'failed' ? 10 : P.implicitRpe(x.status, x.rpe, x.gap), repsDone: x.status === 'failed' ? (x.repsDone == null ? x.reps - 1 : x.repsDone) : null });
      const line = { kind: x.kind, n: 1, reps: x.reps, rpe: x.rpe, load: x.load };
      const kind = x.calib ? 'calib' : x.kind === 'single' ? 'control' : 'standard';
      // Top set fait après un single lourd (v0.8, afterSingle) : la mesure du jour est le single, l'e1RM ne bouge pas
      if (x.afterSingle) return;
      st = P.applyTopSetKF(st, { exId: x.exId, role: x.role, line, status: x.status, gap: x.gap, repsDone: x.repsDone, kind, day: x.day, technique: !!x.technique, loadChanged: !!x.loadChanged }, { mode: 'auto' }).st;
    });
  });
  const summarize = (xs) => ({ n: xs.length, bias: mean(xs.map((x) => x.err)), abs: mean(xs.map((x) => Math.abs(x.err))) });
  [...new Set(errs.map((x) => x.version))].forEach((v) => { out.rpe.byVersion[v] = summarize(errs.filter((x) => x.version === v)); });
  P.LIFTS.forEach((l) => { out.rpe.byLift[l] = summarize(errs.filter((x) => x.lift === l)); });
  out.rpe.all = summarize(errs);

  // Courbe reps-% (§11.5) : sur les séries du mouvement de compétition (il en faut 30 par lift)
  P.LIFTS.forEach((l) => { out.curve[l] = P.fitRpeCurve(curveSets[l], 1); });
  // Buffers des back-offs (§9.3), rejoués dans l'ordre
  const buf = {};
  backoffs.forEach((x) => { buf[x.exId] = P.learnBuffer(buf[x.exId], { rpe: x.rpe, rule: x.rule }, x.sets || []); });
  out.buffers = buf;
  // e1RM et vitesse (§11.9) : fourchette à ± 1 écart type ; vitesse par semaine de charge et par an (semaines de charge du journal)
  const loadShare = weeks.length ? weeks.filter((x) => x.loading).length / weeks.length : 0.75;
  P.LIFTS.forEach((l) => {
    const b = P.kalmanBand(st.kf, l);
    out.kalman[l] = { E: st.E[l], sd: b.sd, rel: b.rel, g: b.g, gSd: b.gSd, perYear: Math.pow(1 + b.g, 52 * loadShare) - 1 };
  });
  const m = P.e1rmMode(st);
  out.mode = m.mode;
  out.reliability = m.reliability;
  out.endE = Object.assign({}, st.E);

  // Poids (§8.3) et check-ins (§10.1)
  const logs = (j.weighIns || []).map((x) => ({ day: dayOf(x.date, start), kg: x.kg }));
  if (logs.length) {
    const end = Math.max.apply(null, logs.map((x) => x.day)), t = P.weightTrend(logs, end);
    out.weight = Object.assign({ end }, t, { status: P.nutritionStatus({ declared: a.phase, trend: t }) });
  }
  const notes = (j.checkins || []).map((x) => ({ day: dayOf(x.date, start), note: x.note }));
  if (notes.length) {
    const end = Math.max.apply(null, notes.map((x) => x.day));
    out.readiness = { mean: mean(notes.map((x) => x.note)), last28: mean(notes.filter((x) => x.day > end - 28).map((x) => x.note)), n: notes.length };
  }
  return out;
}

function report(r) {
  const pc = (x, d) => (x * 100).toFixed(d == null ? 1 : d).replace('.', ',') + ' %';
  const n1 = (x, d) => (x == null ? '—' : x.toFixed(d == null ? 2 : d).replace('.', ','));
  const sg = (x, d) => (x == null ? '—' : (x >= 0 ? '+' : '−') + n1(Math.abs(x), d));
  const L = [];
  L.push(`Journal du ${r.period.from} au ${r.period.to} (${r.period.weeks} semaines) : ${r.counts.topSets} top sets, ${r.counts.backoffs} back-offs, ${r.counts.weighIns} pesées, ${r.counts.checkins} check-ins`);
  L.push('Versions des règles : ' + Object.keys(r.counts.byVersion).map((v) => `${v} (${r.counts.byVersion[v]} séries)`).join(', '));
  L.push('Erreur de prédiction du RPE (ressenti − prévu par l\'e1RM du moteur, en RPE) :');
  Object.keys(r.rpe.byVersion).forEach((v) => { const x = r.rpe.byVersion[v]; L.push(`  version ${v} : biais ${sg(x.bias)}, moyenne absolue ${n1(x.abs)} (${x.n} top sets)`); });
  P.LIFTS.forEach((l) => { const x = r.rpe.byLift[l]; if (x.n) L.push(`  ${l} : biais ${sg(x.bias)}, moyenne absolue ${n1(x.abs)} (${x.n})`); });
  L.push('Courbe reps-% (s) :');
  P.LIFTS.forEach((l) => { const c = r.curve[l]; L.push(`  ${l} : ` + (c ? `s = ${n1(c.s)}${c.changed ? ' (à changer)' : ' (pas de pente nette, la table reste)'}, β = ${sg(c.beta, 3)} ± ${n1(c.se, 3)} sur ${c.sets} séries` : 'moins de 30 séries valides, rien à conclure')); });
  L.push('Buffers des back-offs : ' + (Object.keys(r.buffers).length ? Object.keys(r.buffers).map((k) => `${k} ${pc(r.buffers[k])}`).join(', ') : 'aucune back-off'));
  L.push(`e1RM et vitesse (filtre de Kalman, mode ${r.mode === 'kalman' ? 'filtre aux commandes' : 'v0.5, filtre pour la fourchette'}) :`);
  P.LIFTS.forEach((l) => { const k = r.kalman[l]; L.push(`  ${l} : ${n1(k.E, 1)} ± ${n1(k.sd, 1)} kg (± ${pc(k.rel)}), vitesse ${sg(100 * k.g, 2)} %/semaine de charge ± ${n1(100 * k.gSd, 2)} (≈ ${sg(100 * k.perYear, 1)} %/an)`); });
  const rel = r.reliability;
  L.push('Fiabilité du RPE : ' + (!rel.enough ? `pas assez de top sets jugés (${rel.n} sur 20)` : rel.lazy ? `${pc(rel.share, 0)} de « comme prévu » : trop régulier pour juger (ρ = 1)` :
    `${pc(rel.share, 0)} de « comme prévu », écart de saisie ≈ ${n1(rel.sigma)} RPE, ρ = ${n1(rel.rho)}`));
  if (r.weight) L.push(`Poids : moyenne sur 7 jours ${n1(r.weight.avg7, 1)} kg, vitesse ${r.weight.rate == null ? '—' : sg(100 * r.weight.rate, 2) + ' %/sem.'} (sur 2 semaines ${r.weight.rate2 == null ? ': moins de 4 pesées dans une des semaines' : sg(100 * r.weight.rate2, 2) + ' %/sem.'})` +
    (r.weight.status.notes.length ? ', notes : ' + r.weight.status.notes.join(', ') : ''));
  if (r.readiness) L.push(`Check-in : note moyenne ${n1(r.readiness.mean)} (4 dernières semaines ${n1(r.readiness.last28)}), ${r.readiness.n} notes`);
  return L.join('\n');
}

if (require.main === module) {
  const args = process.argv.slice(2), file = args.find((x) => !x.startsWith('--')) || path.join(__dirname, 'exemple-journal.json');
  const r = calibrate(JSON.parse(fs.readFileSync(file, 'utf8')));
  console.log(args.indexOf('--json') >= 0 ? JSON.stringify(r, null, 1) : report(r));
}
module.exports = { calibrate, report, nAt, rpePredicted, rpeFelt, dayOf };
