// Tests de l'orchestrateur (coach.js) : node app/test/coach.test.js
// Chaque test joue l'app comme un athlète (séances, validations, semaines qui passent) et vérifie que le coach appelle le
// moteur comme le prévoit la boucle automatique (§3) : mêmes charges que le programme de référence, mêmes e1RM que le
// rejeu du journal (calibrate.js), invariants du plan respectés à chaque semaine, cas limites du §14.
'use strict';
const fs = require('fs');
const path = require('path');
const P = require('../js/engine.js');
const C = require('../js/coach.js');
const calibrate = require('../../docs/moteur/reference/calibrate.js');

let passed = 0, failed = 0;
function ok(label, cond, detail) {
  if (cond) { passed++; return; }
  failed++;
  console.log('ÉCHEC  ' + label + (detail !== undefined ? '\n       ' + (typeof detail === 'string' ? detail : JSON.stringify(detail)) : ''));
}
function eq(label, got, exp) { ok(label, JSON.stringify(got) === JSON.stringify(exp), 'obtenu ' + JSON.stringify(got) + ' · attendu ' + JSON.stringify(exp)); }
function near(label, got, exp, tol) { ok(label, Math.abs(got - exp) <= (tol == null ? 1e-9 : tol), 'obtenu ' + got + ' · attendu ' + exp); }
function section(name, fn) { try { fn(); } catch (e) { failed++; console.log('ÉCHEC  ' + name + ' : exception\n       ' + (e && e.stack ? e.stack.split('\n').slice(0, 4).join('\n       ') : e)); } }

// ---------- Athlète de référence (programme-actuel.md) et pilote de séance
function profile(over) {
  return Object.assign({ E: { squat: 170, bench: 115, deadlift: 175 }, sex: 'M', level: 'intermediate', phase: 'deficit', tpl: 5, inc: 2.5,
    equipment: [], pullupsWeighted: false, priority: 'auto', bodyweight: 82.3, classLimit: 83, start: '2026-12-07', certainty: 'known' }, over || {});
}
// Joue une séance : policy { checkin, lead(it, view) → saisie du single lourd, top(it, view) → saisie, bo(it, row) → 'ok'…, set(it, groupe, row), boChoice, acc }
function play(doc, day, date, policy) {
  policy = policy || {};
  if (!C.startSession(doc, day, date, 0)) return null;
  if (policy.checkin) C.input(doc, day, { t: 'checkin', note: policy.checkin });
  for (let guard = 0; guard < 400; guard++) {
    const v = C.sessionCalc(doc, day).view;
    if (v.special === 'meet') {
      const m = v.meet.filter(function (x) { return x.next; })[0];
      if (!m) break;
      C.input(doc, day, { t: 'meet', lift: m.lift, attempts: m.done.concat([{ load: m.next.load, made: true, rpe: [8, 9, 9.5][m.done.length] }]) });
      continue;
    }
    if (v.special) break;
    let acted = false;
    for (const it of v.items) {
      if (it.stopped) continue;
      if (it.lead && it.lead.state === 'todo') { C.input(doc, day, Object.assign({ t: 'lead', key: it.key }, policy.lead ? policy.lead(it, v) : { status: 'as_planned' })); acted = true; break; }
      if (it.top && it.top.state === 'todo' && !it.top.locked) { C.input(doc, day, Object.assign({ t: 'top', key: it.key }, policy.top ? policy.top(it, v) : { status: 'as_planned' })); acted = true; break; }
      if (it.bo && !it.bo.locked) {
        if (it.bo.optional && !it.bo.choice) { C.input(doc, day, { t: 'bochoice', key: it.key, choice: policy.boChoice || 'stop' }); acted = true; break; }
        const r = it.bo.rows.filter(function (x) { return x.state === 'todo'; })[0];
        if (r) { C.input(doc, day, { t: 'bo', key: it.key, k: r.k, s: policy.bo ? policy.bo(it, r, v) : 'ok' }); acted = true; break; }
      }
      let hit = null;
      it.groups.forEach(function (g) { const r = g.rows.filter(function (x) { return x.state === 'todo'; })[0]; if (r && !hit) hit = { g: g, r: r }; });
      if (hit) { C.input(doc, day, { t: 'set', key: it.key, li: hit.g.li, k: hit.r.k, s: policy.set ? policy.set(it, hit.g, hit.r, v) : 'ok' }); acted = true; break; }
      if (it.opener && it.opener.state === 'todo') { C.input(doc, day, { t: 'opener', key: it.key, made: true, rpe: 7.5 }); acted = true; break; }
      if (it.mock && it.mock.next && !(doc.week.sessions[day].items[it.key] || {}).mockEnd) {
        C.input(doc, day, { t: 'mock', key: it.key, attempts: it.mock.done.concat([{ load: it.mock.next.load, made: true, rpe: it.mock.done.length ? 9 : 8 }]) }); acted = true; break;
      }
    }
    if (acted) continue;
    const a = v.acc.filter(function (x) { return x.state === 'todo'; })[0];
    if (!a) break;
    C.input(doc, day, Object.assign({ t: 'acc', accId: a.accId, res: policy.acc || 'done' }, a.load == null && !a.noLoad ? { load: 20 } : {}));
  }
  const view = C.sessionCalc(doc, day).view;
  return { out: C.finishSession(doc, day, 3600000), view: view };
}
function playWeek(doc, policy, skip) {
  const ov = C.overview(doc, C.dateOfDay(doc, 7 * doc.w));
  const res = [];
  ov.sessions.forEach(function (s) {
    if (s.state !== 'todo' && s.state !== 'active') return;
    if (skip && skip(s)) return;
    res.push(play(doc, s.day, s.date, typeof policy === 'function' ? policy(s, doc) : policy));
  });
  return res;
}
function nextMonday(doc) { return C.dateOfDay(doc, 7 * (doc.w + 1)); }
function weeks(doc, n, policy) {
  let errors = 0;
  for (let i = 0; i < n; i++) {
    playWeek(doc, policy);
    C.advance(doc, nextMonday(doc));
    errors += C.validate(doc).errors.length;
  }
  return errors;
}
function shape(doc) { return doc.plan.map(function (x) { return C.weekShort(x) + (x.k && !x.peak && x.block !== 'DELOAD' && !x.off ? x.k : ''); }).join(' '); }
function loads(s) {
  return s.items.map(function (it) { return it.exId + ' ' + it.lines.map(function (l) { return l.n + 'x' + l.reps + (l.rpe != null ? '@' + l.rpe : '') + '=' + l.load; }).join(' → '); });
}
function rng(seed) { let a = seed >>> 0; return function () { a = (a + 0x6D2B79F5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }

// =====================================================================================================
section('C01 moteur embarqué', function () {
  const a = fs.readFileSync(path.join(__dirname, '../js/engine.js'), 'utf8');
  const b = fs.readFileSync(path.join(__dirname, '../../docs/moteur/reference/engine.js'), 'utf8');
  ok('C01 app/js/engine.js est la copie exacte du moteur de référence', a === b);
  eq('C01 version de configuration', P.CONFIG_VERSION, '0.8.0');
});

section('C02 inscription : plan, lift prioritaire, semaine 1 du programme de référence', function () {
  const doc = C.create(profile({ start: '2026-12-09' }));
  eq('C02 le programme commence le lundi de la semaine choisie', doc.start, '2026-12-07');
  eq('C02 cycle off-season en sèche', shape(doc), 'ACC1 ACC2 ACC3 DELOAD INT1 INT2 INT3 DELOAD');
  eq('C02 deadlift prioritaire, détecté', [doc.flags.priorityLift, doc.flags.priorityInfo.source], ['deadlift', 'criteria']);
  const ov = C.overview(doc, '2026-12-07');
  eq('C02 séance proposée le lundi', ov.suggested, 'Lun');
  eq('C02 Lun', loads(ov.sessions[0]), ['squat_hb 1x7@7=115 → 2x7@6=107.5', 'bench 1x7@7=85 → 2x7@6=80']);
  eq('C02 Mar', loads(ov.sessions[1]), ['bench_2ct 1x6@7=82.5 → 1x6@6=77.5']);
  eq('C02 Mer : +1 back-off, lift prioritaire', loads(ov.sessions[2]), ['deadlift 1x5@7.5=140 → 3x5@6.5=132.5', 'squat_paused 2x4@6=115']);
  eq('C02 Jeu', loads(ov.sessions[3]), ['bench_2ct 2x4@6=85']);
  eq('C02 Sam', loads(ov.sessions[4]), ['squat 1x5@7.5=135 → 2x5@6.5=127.5', 'bench 1x5@7.5=92.5 → 2x5@6.5=87.5', 'dl_paused 2x4@6=115']);
  eq('C02 renforcement du lundi', ov.sessions[0].acc.map(function (a) { return a.accId + ' ' + a.sets + 'x' + a.reps.join('-'); }), ['row_chest 2x10-12', 'leg_curl 3x12-15']);
  const pu = ov.sessions[3].acc[0];
  eq('C02 tractions au poids du corps', [pu.name, pu.sets, pu.reps], ['Tractions', 2, [6, 10]]);
  const s = C.summary(doc, '2026-12-07');
  near('C02 e1RM affiché ± 3 %', s.lifts.squat.sd, 5.1, 0.01);
  near('C02 points IPF GL', s.gl, 63.9, 0.1);
  eq('C02 plan valide', C.validate(doc).errors, []);
});

section('C03 séance : échauffements, série témoin, validation en un geste, journal', function () {
  const doc = C.create(profile());
  eq('C03 la séance démarre', C.startSession(doc, 'Sam', '2026-12-12', 1000), true);
  let v = C.sessionCalc(doc, 'Sam').view;
  eq('C03 échauffement du squat (programme de référence)', v.items[0].warmup.map(function (w) { return (w.bar ? 'barre' : w.load) + 'x' + w.reps; }), ['barrex8', '55x5', '75x3', '95x2', '107.5x1', '122.5x1']);
  ok('C03 le dernier palier est la série témoin', v.items[0].warmup[5].witness === true);
  eq('C03 back-offs verrouillés avant le top set', [v.items[0].bo.locked, v.items[0].top.state, v.complete], [true, 'todo', false]);
  // Série témoin « plus facile » : la charge du jour monte ; « normale » la remet
  C.input(doc, 'Sam', { t: 'witness', key: 'squat|heavy', feel: 'easier' });
  v = C.sessionCalc(doc, 'Sam').view;
  ok('C03 témoin plus facile : top set plus lourd', v.items[0].top.line.load > 135, v.items[0].top.line);
  ok('C03 charge modifiée : comptée comme une mesure', v.items[0].top.loadChanged === true);
  C.input(doc, 'Sam', { t: 'witness', key: 'squat|heavy', feel: 'normal' });
  v = C.sessionCalc(doc, 'Sam').view;
  eq('C03 témoin normal : charge prévue', v.items[0].top.line.load, 135);
  // « Comme prévu »
  C.input(doc, 'Sam', { t: 'top', key: 'squat|heavy', status: 'as_planned' });
  v = C.sessionCalc(doc, 'Sam').view;
  eq('C03 back-offs débloqués, charge confirmée', [v.items[0].bo.locked, v.items[0].bo.rule, v.items[0].bo.rows.length, v.items[0].bo.rows[0].load], [false, 1, 2, 127.5]);
  near('C03 « comme prévu » ne bouge pas l\'e1RM', v.E.squat, 170, 1e-6);
  eq('C03 le check-in ne change plus après une série validée', C.input(doc, 'Sam', { t: 'checkin', note: 1 }), false);
  // « Plus dur » d'1 rep sur le bench : e1RM en baisse, back-offs recalculés
  C.input(doc, 'Sam', { t: 'top', key: 'bench|heavy', status: 'harder', gap: 1, sticking: 'lockout' });
  v = C.sessionCalc(doc, 'Sam').view;
  ok('C03 « plus dur » : e1RM bench en baisse', v.E.bench < 115 && v.deltas.bench < 0, v.E);
  eq('C03 RPE observé = prévu + 1', v.items[1].top.obs.rpe, 8.5);
  ok('C03 back-offs allégés', v.items[1].bo.rows[0].load < 87.5 || v.items[1].bo.rows.length < 2, v.items[1].bo);
  // Correction : l'athlète revient sur sa saisie
  C.input(doc, 'Sam', { t: 'top', key: 'bench|heavy', status: 'as_planned' });
  v = C.sessionCalc(doc, 'Sam').view;
  near('C03 saisie corrigée : e1RM bench revenu', v.E.bench, 115, 1e-6);
  const out = play(doc, 'Sam', '2026-12-12');
  const rec = out.out.rec;
  eq('C03 séance terminée', [doc.week.sessions.Sam.state, doc.log.length, rec.day, rec.date], ['done', 1, 'Sam', '2026-12-12']);
  eq('C03 journal : top sets et back-offs', rec.sets.map(function (x) { return x.exId + ':' + x.kind; }), ['squat:top', 'squat:backoff', 'bench:top', 'bench:backoff', 'dl_paused:straight']);
  eq('C03 journal exporté : série au format du §15.1', Object.keys(C.exportJournal(doc).sets[0]).sort(), ['configVersion', 'date', 'e1rm', 'exId', 'kind', 'load', 'reps', 'role', 'rpe', 'status', 'week']);
  eq('C03 une séance terminée ne se modifie plus', C.input(doc, 'Sam', { t: 'top', key: 'squat|heavy', status: 'failed' }), false);
  // Réouverture : état d'avant la séance
  const E = JSON.stringify(doc.st.E);
  eq('C03 réouverture', C.reopenSession(doc), 'Sam');
  eq('C03 réouverture : état du moteur et journal revenus', [doc.week.sessions.Sam.state, doc.log.length, doc.hist.length], ['active', 0, 1]);
  C.finishSession(doc, 'Sam', 3600000);
  eq('C03 même résultat une fois la séance refermée', JSON.stringify(doc.st.E), E);
});

section('C04 règles en direct après le top set (§10.3, §10.4)', function () {
  const doc = C.create(profile());
  C.startSession(doc, 'Mer', '2026-12-09', 0);
  const k = 'deadlift|heavy';
  const bo = function () { return C.sessionCalc(doc, 'Mer').view.items[0].bo; };
  C.input(doc, 'Mer', { t: 'top', key: k, status: 'easier', gap: 2 });
  let b = bo();
  ok('C04 plus facile de 2 : back-offs plus lourds, jamais plus de séries', b.rows[0].load > 132.5 && b.rows.length <= 3, b.line);
  ok('C04 plus facile : e1RM en hausse', C.sessionCalc(doc, 'Mer').view.E.deadlift > 175);
  C.input(doc, 'Mer', { t: 'top', key: k, status: 'harder', gap: 2 });
  b = bo();
  eq('C04 à la limite : une seule back-off, −10 %', [b.rule, b.rows.length], [3, 1]);
  C.input(doc, 'Mer', { t: 'top', key: k, status: 'failed', repsDone: 3 });
  b = bo();
  eq('C04 raté : back-off facultative', [b.rule, b.optional, b.rows.length], [5, true, 0]);
  C.input(doc, 'Mer', { t: 'bochoice', key: k, choice: 'one' });
  eq('C04 raté : une back-off si l\'athlète la veut', bo().rows.length, 1);
  ok('C04 raté : e1RM en baisse', C.sessionCalc(doc, 'Mer').view.E.deadlift < 175);
  // Arrêt des back-offs : 2 RPE au-dessus du prévu
  C.input(doc, 'Mer', { t: 'top', key: k, status: 'as_planned' });
  C.input(doc, 'Mer', { t: 'bo', key: k, k: 0, s: 'limit' });
  b = bo();
  eq('C04 back-off à la limite : arrêt proposé', [b.stop && b.stop.reason, b.rows[1].state, b.rows[2].state], ['rpe', 'stopped', 'stopped']);
  ok('C04 ou suite à −5 %', b.stop.lighter < 132.5 && b.stop.lighter >= 122.5, b.stop);
  C.input(doc, 'Mer', { t: 'bolighter', key: k, on: true });
  b = bo();
  eq('C04 suite allégée', [b.lighter, b.rows[1].state, b.rows[1].load < 132.5], [true, 'todo', true]);
  C.input(doc, 'Mer', { t: 'bo', key: k, k: 0, s: 'failed' });
  b = bo();
  eq('C04 back-off ratée : exercice arrêté', [b.stop.reason, b.rows[1].state], ['failed', 'stopped']);
  const calc = C.sessionCalc(doc, 'Mer');
  eq('C04 back-off ratée : comptée comme un échec', calc.eff.misses.deadlift, 1);
});

section('C05 un cycle « tout comme prévu » : valeurs du programme de référence, bilan, rotation', function () {
  const doc = C.create(profile());
  let errors = 0;
  for (let i = 0; i < 7; i++) { playWeek(doc); C.advance(doc, nextMonday(doc)); errors += C.validate(doc).errors.length; }
  eq('C05 invariants respectés chaque semaine', errors, 0);
  eq('C05 semaine 8 : deload de fin de cycle', [doc.w, doc.plan[7].block, !!doc.plan[7].cycleReview], [7, 'DELOAD', true]);
  const s = C.summary(doc, C.dateOfDay(doc, 49));
  eq('C05 e1RM au bilan (programme : 170,9 ± 2,6 · 115,6 ± 1,8 · 175,9 ± 2,2)',
    P.LIFTS.map(function (l) { return s.lifts[l].E.toFixed(1) + '±' + s.lifts[l].sd.toFixed(1); }), ['170.9±2.6', '115.6±1.8', '175.9±2.2']);
  const ev = doc.events.filter(function (e) { return e.type === 'cycle'; });
  eq('C05 un bilan de cycle, traité comme un premier', [ev.length, ev[0].first, ev[0].cycle], [1, true, 1]);
  eq('C05 premier bilan : vitesse non apprise', P.LIFTS.map(function (l) { return doc.learn.multiplier[l]; }), [1, 1, 1]);
  eq('C05 rotation : deadlift pausé → deadlift en déficit', ev[0].changes.map(function (c) { return c.from + '→' + c.to; }), ['dl_paused→dl_deficit']);
  eq('C05 cycle 2 planifié à la suite', shape(doc), 'ACC1 ACC2 ACC3 DELOAD INT1 INT2 INT3 DELOAD ACC1 ACC2 ACC3 DELOAD INT1 INT2 INT3 DELOAD');
  eq('C05 la nouvelle variante est annoncée en semaine 9', doc.plan[8].newVariants, ['dl_deficit']);
  playWeek(doc); C.advance(doc, nextMonday(doc));
  const sam = C.overview(doc, C.dateOfDay(doc, 56)).sessions[4];
  eq('C05 semaine 9 : la variante a changé', sam.items[2].exId, 'dl_deficit');
  eq('C05 singles de contrôle en semaine 7', doc.log.filter(function (r) { return r.w === 6; }).reduce(function (a, r) { return a.concat(r.sets.filter(function (x) { return x.kind === 'single'; }).map(function (x) { return x.exId; })); }, []), ['deadlift', 'squat', 'bench']);
  // Le journal exporté, rejoué par calibrate.js, redonne les mêmes e1RM
  const j = C.exportJournal(doc);
  eq('C05 journal : en-tête', [j.format, j.version, j.athlete.start, j.weeks.length, j.weeks[0].block, j.weeks[3].loading], ['journal-moteur', 1, '2026-12-07', 9, 'ACC', false]);
  const r = calibrate.calibrate(j);
  P.LIFTS.forEach(function (l) { near('C05 rejeu du journal : ' + l, r.endE[l], doc.st.E[l], 1e-9); });
  eq('C05 document sérialisable (JSON)', JSON.stringify(C.load(JSON.parse(JSON.stringify(doc)))), JSON.stringify(doc));
});

section('C06 une année avec des réponses variées : plan valide chaque semaine, état cohérent', function () {
  [11, 23, 37].forEach(function (seed) {
    const r = rng(seed);
    const doc = C.create(profile({ tpl: [5, 4, 3][seed % 3], phase: ['deficit', 'maintenance', 'surplus'][seed % 3], level: seed === 23 ? 'advanced' : 'intermediate' }));
    const policy = function () {
      return { checkin: r() < 0.7 ? 1 + Math.floor(r() * 5) : null,
        top: function () { const x = r(); return x < 0.55 ? { status: 'as_planned' } : x < 0.75 ? { status: 'easier', gap: 1 + Math.floor(r() * 3) } : x < 0.95 ? { status: 'harder', gap: 1 + Math.floor(r() * 2) } : { status: 'failed', repsDone: 1 }; },
        lead: function () { const x = r(); return x < 0.5 ? { status: 'as_planned' } : x < 0.7 ? { status: 'easier', gap: 1 + Math.floor(r() * 3) } : x < 0.93 ? { status: 'harder', gap: 1 + Math.floor(r() * 2) } : { status: 'failed' }; },
        bo: function () { const x = r(); return x < 0.8 ? 'ok' : x < 0.9 ? 'easier' : x < 0.97 ? 'harder' : 'limit'; },
        acc: r() < 0.9 ? 'done' : 'skip', boChoice: r() < 0.5 ? 'one' : 'stop' };
    };
    let errors = [], lost = 0;
    for (let i = 0; i < 52; i++) {
      // Une pesée par jour, et de temps en temps une semaine sans entraînement
      for (let d = 0; d < 7; d++) C.logWeight(doc, C.dateOfDay(doc, 7 * doc.w + d), 82 - 0.05 * doc.w + (r() - 0.5));
      if (r() < 0.06) { lost++; C.advance(doc, C.dateOfDay(doc, 7 * (doc.w + 1))); }
      else { playWeek(doc, policy, function () { return r() < 0.04; }); C.advance(doc, nextMonday(doc)); }
      if (doc.pending.push && r() < 0.5) C.answerPush(doc, true);
      const v = C.validate(doc);
      if (v.errors.length) errors.push({ w: doc.w, e: v.errors[0] });
    }
    eq('C06 graine ' + seed + ' : aucun invariant violé sur 52 semaines', errors.slice(0, 3), []);
    ok('C06 graine ' + seed + ' : e1RM plausibles', P.LIFTS.every(function (l) { return doc.st.E[l] > 0.7 * doc.E0[l] && doc.st.E[l] < 1.4 * doc.E0[l]; }), doc.st.E);
    ok('C06 graine ' + seed + ' : semaine en cours dans le plan', doc.w >= 52 && doc.w < doc.plan.length, [doc.w, doc.plan.length]);
    // Single lourd (v0.8) : seulement en semaine prévue, jamais une semaine allégée, et une seule mesure par créneau
    const withLead = doc.log.filter(function (rec) { return rec.sets.some(function (x) { return x.lead; }); });
    ok('C06 graine ' + seed + ' : single lourd en semaine prévue, une mesure par créneau', withLead.every(function (rec) {
      return doc.plan[rec.w].single && rec.sets.filter(function (x) { return x.lead; }).every(function (x) {
        return !rec.sets.some(function (y) { return y.exId === x.exId && y.role === x.role && y.kind === 'top' && !y.afterSingle; });
      });
    }), withLead.map(function (rec) { return rec.w; }));
    ok('C06 graine ' + seed + ' : des singles faits hors sèche, sauf semaines allégées', seed === 23 ? withLead.length === 0 : withLead.length >= 3, withLead.length);
    ok('C06 graine ' + seed + ' : cycles enchaînés, bilans faits', doc.cycle.n >= 4 && doc.events.some(function (e) { return e.type === 'cycle'; }), doc.cycle.n);
    ok('C06 graine ' + seed + ' : document hors journal bien sous 256 Kio', JSON.stringify(Object.assign({}, doc, { log: [] })).length < 120000, JSON.stringify(Object.assign({}, doc, { log: [] })).length);
    eq('C06 graine ' + seed + ' : document sérialisable', JSON.stringify(JSON.parse(JSON.stringify(doc))), JSON.stringify(doc));
  });
});

section('C07 semaine perdue (§14)', function () {
  // En plein bloc : semaine sans salle insérée, reprise à RPE −1, e1RM × 0,97
  let doc = C.create(profile());
  weeks(doc, 1);
  let E = doc.st.E.squat;
  C.advance(doc, C.dateOfDay(doc, 14));
  eq('C07 semaine insérée, le bloc reprend', [doc.w, shape(doc)], [2, 'ACC1 REPOS ACC2 ACC3 DELOAD INT1 INT2 INT3 DELOAD']);
  eq('C07 reprise marquée', [!!doc.plan[2].reprise, !!doc.plan[2].floorSets, doc.plan[2].rpeAdj.squat], [true, true, -1]);
  near('C07 e1RM × 0,97 (puis la prédiction de la semaine)', doc.st.E.squat, E * 0.97, 0.01);
  const ev = doc.events[doc.events.length - 1];
  eq('C07 événement affiché', [ev.type, ev.action, ev.n, ev.factor], ['lost', 'off_inserted', 1, 0.97]);
  eq('C07 plan valide', C.validate(doc).errors, []);
  // Juste avant le deload : le deload est avancé sur la semaine perdue
  doc = C.create(profile());
  weeks(doc, 2);
  C.advance(doc, C.dateOfDay(doc, 21));
  eq('C07 deload avancé sur la semaine perdue', [doc.events[doc.events.length - 1].action, shape(doc)], ['deload_advanced', 'ACC1 ACC2 REPOS INT1 INT2 INT3 INT4 DELOAD']);
  eq('C07 plan valide (deload avancé)', C.validate(doc).errors, []);
  // Un deload sauté est un deload passif : l'e1RM ne baisse pas
  doc = C.create(profile());
  weeks(doc, 3);
  E = doc.st.E.squat;
  C.advance(doc, C.dateOfDay(doc, 28));
  eq('C07 deload passif', [doc.events[doc.events.length - 1].action, doc.events[doc.events.length - 1].factor], ['already_deload', 1]);
  ok('C07 deload passif : e1RM gardé', doc.st.E.squat >= E - 1e-9, [E, doc.st.E.squat]);
  // Une séance d'accessoires seule ne compte pas comme une semaine faite… mais une vraie séance, si
  doc = C.create(profile());
  play(doc, 'Lun', '2026-12-07');
  C.advance(doc, C.dateOfDay(doc, 7));
  eq('C07 une séance faite : semaine clôturée normalement', [doc.events[doc.events.length - 1].type, doc.events[doc.events.length - 1].done], ['week', 1]);
});

section('C08 absence (§14)', function () {
  const a = C.create(profile()), b = C.create(profile());
  weeks(a, 1); weeks(b, 1);
  const E = a.st.E.squat;
  // Découverte semaine après semaine
  C.advance(a, C.dateOfDay(a, 14)); C.advance(a, C.dateOfDay(a, 21)); C.advance(a, C.dateOfDay(a, 28));
  // Découverte d'un coup
  C.advance(b, C.dateOfDay(b, 28));
  eq('C08 trois semaines d\'absence : le bloc repart de sa semaine 1', shape(a), 'ACC1 REPOS REPOS REPOS ACC1 ACC2 ACC3 DELOAD INT1 INT2 INT3 DELOAD');
  eq('C08 même plan, que l\'absence soit vue d\'un coup ou non', shape(b), shape(a));
  near('C08 même e1RM', b.st.E.squat, a.st.E.squat, 1e-9);
  near('C08 e1RM × 0,95', a.st.E.squat, E * 0.95, 0.01);
  eq('C08 semaine de retour', [a.w, !!a.plan[4].reprise, a.cycle.first], [4, true, true]);
  eq('C08 événement', [a.events[a.events.length - 1].action, a.events[a.events.length - 1].total], ['block_restarted', 3]);
  eq('C08 plan valide', C.validate(a).errors, []);
  ok('C08 l\'athlète reprend et la suite s\'enchaîne', weeks(a, 10) === 0);
  // Jamais commencé : le programme démarre la semaine où l'athlète ouvre l'app
  const c = C.create(profile());
  const r = C.advance(c, '2026-12-30');
  eq('C08 jamais commencé : début recalé, rien de perdu', [r.shifted, c.start, c.w, c.events.length, c.st.E.squat], [true, '2026-12-28', 0, 0, 170]);
});

section('C09 changement de phase (§8.5) : lundi suivant, vague figée, INV-08 et INV-09', function () {
  // Maintien → sèche en semaine 2 d'une ACC5
  let doc = C.create(profile({ phase: 'maintenance' }));
  eq('C09 cycle au maintien', shape(doc), 'ACC1 ACC2 ACC3 ACC4 ACC5 DELOAD INT1 INT2 INT3 INT4 DELOAD');
  weeks(doc, 1);
  const before = C.overview(doc, C.dateOfDay(doc, 7)).sessions.map(loads);
  const r = C.changePhase(doc, 'deficit', C.dateOfDay(doc, 9));
  eq('C09 effet le lundi suivant', [r.week, r.date, C.phaseOf(doc, 1), C.phaseOf(doc, 2), C.nextPhase(doc)], [2, '2026-12-21', 'maintenance', 'deficit', 'deficit']);
  eq('C09 4 semaines de charge au plus en sèche : deload avancé', shape(doc), 'ACC1 ACC2 ACC3 ACC4 DELOAD INT1 INT2 INT3 INT4 DELOAD');
  eq('C09 la semaine en cours ne change pas', C.overview(doc, C.dateOfDay(doc, 9)).sessions.map(loads), before);
  eq('C09 la vague du bloc reste celle du maintien', [doc.plan[2].wavePhase, doc.plan[3].wavePhase, doc.plan[4].wavePhase, doc.plan[5].wavePhase], ['maintenance', 'maintenance', 'maintenance', undefined]);
  eq('C09 le bloc garde sa vague de 5 semaines (pas de saut de RPE)', [doc.plan[1].L, doc.plan[3].k, doc.plan[3].L, doc.plan[4].prevK, doc.plan[4].prevL], [5, 4, 5, 4, 5]);
  eq('C09 plan valide', C.validate(doc).errors, []);
  eq('C09 suite valide', weeks(doc, 9), 0);
  eq('C09 phase de chaque semaine au journal', doc.weeksLog.map(function (x) { return x.phase[0]; }).join(''), 'mmddddddddd');
  eq('C09 le cycle suivant prend la forme de la sèche', shape(doc).split(' ').slice(10).join(' '), 'ACC1 ACC2 ACC3 DELOAD INT1 INT2 INT3 DELOAD');
  // Surplus → sèche en semaine 3 d'une ACC6 : le RPE des top sets ne saute jamais de plus de 0,5
  doc = C.create(profile({ phase: 'surplus' }));
  const tops = [];
  for (let i = 0; i < 6; i++) {
    if (i === 2) C.changePhase(doc, 'deficit', C.dateOfDay(doc, 16));
    const sam = C.overview(doc, C.dateOfDay(doc, 7 * doc.w)).sessions.filter(function (s) { return s.day === 'Sam'; })[0];
    tops.push(doc.plan[doc.w].block + ':' + (sam.items[0].lines[0].rpe || '-'));
    playWeek(doc); C.advance(doc, nextMonday(doc));
    eq('C09 surplus → sèche, semaine ' + doc.w + ' : plan valide', C.validate(doc).errors, []);
  }
  // v0.8 : la vague du surplus monte dès la semaine 2 (7 · 7,5 · 8 · 8 · 8,5 · 9) ; figée, elle est coupée à 4 semaines par la sèche
  eq('C09 surplus → sèche : vague continue puis deload', tops, ['ACC:7', 'ACC:7.5', 'ACC:8', 'ACC:8', 'DELOAD:-', 'INT:7.5']);
  // Sortie de sèche : lissage réactif pendant 2 semaines
  doc = C.create(profile());
  weeks(doc, 2);
  const out = C.changePhase(doc, 'maintenance', C.dateOfDay(doc, 15));
  eq('C09 sortie de sèche', [out.from, out.to, doc.st.reactiveUntil], ['deficit', 'maintenance', 21 + P.REACTIVE_DAYS - 1]);
  eq('C09 sortie de sèche : suite valide', weeks(doc, 8), 0);
  // Avant le début : le plan est simplement reconstruit
  doc = C.create(profile());
  C.changePhase(doc, 'surplus', '2026-12-05');
  eq('C09 phase changée avant le début', [C.phaseOf(doc, 0), shape(doc)], ['surplus', 'ACC1 ACC2 ACC3 ACC4 ACC5 ACC6 DELOAD INT1 INT2 INT3 INT4 DELOAD']);
});

section('C10 calendrier (§7.10) : semaines chargées et sans salle, à leur date', function () {
  const doc = C.create(profile());
  C.setCalendar(doc, C.dateOfDay(doc, 16), 'busy');     // un jour de la semaine 3
  eq('C10 examens en S3 : deload avancé, INT4', [doc.calendar[0].date, doc.calendar[0].action, shape(doc)], ['2026-12-21', 'deload_advanced', 'ACC1 ACC2 DELOAD INT1 INT2 INT3 INT4 DELOAD']);
  C.setCalendar(doc, C.dateOfDay(doc, 14), null);
  eq('C10 marque retirée : le deload retourne à sa place', [doc.calendar.length, shape(doc)], [0, 'ACC1 ACC2 ACC3 DELOAD INT1 INT2 INT3 DELOAD']);
  C.setCalendar(doc, C.dateOfDay(doc, 35), 'off');      // semaine 6 sans salle
  eq('C10 semaine sans salle insérée, reprise ensuite', [doc.calendar[0].action, shape(doc), !!doc.plan[6].reprise], ['off_inserted', 'ACC1 ACC2 ACC3 DELOAD INT1 REPOS INT2 INT3 DELOAD', true]);
  eq('C10 plan valide', C.validate(doc).errors, []);
  // Une semaine perdue avant la marque décale le plan : la marque reste sur sa date
  weeks(doc, 1);
  C.advance(doc, C.dateOfDay(doc, 14));
  const off = doc.plan.map(function (x, i) { return x.cal != null ? i : -1; }).filter(function (i) { return i >= 0; });
  eq('C10 la semaine sans salle reste à sa date', [off, C.weekIndex(doc, doc.calendar[0].date), !!doc.plan[5].off], [[5], 5, true]);
  eq('C10 plan valide après le décalage', C.validate(doc).errors, []);
  eq('C10 suite valide', weeks(doc, 10), 0);
  eq('C10 la semaine sans salle n\'a pas baissé l\'e1RM comme une semaine perdue de plus', doc.events.filter(function (e) { return e.type === 'lost'; }).map(function (e) { return e.action; }), ['off_inserted', 'planned_off']);
  eq('C10 on ne marque pas une semaine passée ou en cours', C.setCalendar(doc, C.dateOfDay(doc, 7 * doc.w), 'off'), false);
});

section('C11 compétition (§13, §14)', function () {
  // Annoncée à l'inscription, 12 semaines : prépa complète jouée jusqu'au jour J
  let doc = C.create(profile({ comp: '2027-02-27', phase: 'maintenance' }));
  eq('C11 prépa de 12 semaines', shape(doc), 'TRANS1 TRANS2 TRANS3 DELOAD INT1 INT2 INT3 RÉAL MOCK RÉAL AFF. COMP.');
  eq('C11 la compétition tombe la bonne semaine', [C.weekIndex(doc, '2027-02-27'), doc.plan[11].block], [11, 'COMP']);
  let errors = 0, mock = null, opener = null;
  for (let i = 0; i < 12; i++) {
    errors += C.validate(doc).errors.length;
    const wk = doc.plan[doc.w], res = playWeek(doc);
    if (wk.peak === 'R2') mock = res[res.length - 1];
    if (wk.peak === 'TAPER') opener = res[res.length - 1];
    if (wk.peak === 'COMP') {
      const last = res[res.length - 1];
      eq('C11 jour J : 9 essais, total', [last.view.special, last.view.resolved, last.view.meetTotal > 400], ['meet', 9, true]);
      eq('C11 jour J : essais au journal', last.out.rec.sets.map(function (x) { return x.kind + ':' + x.attempts.length; }), ['meet:3', 'meet:3', 'meet:3']);
    }
    C.advance(doc, nextMonday(doc));
  }
  eq('C11 prépa valide chaque semaine', errors, 0);
  eq('C11 mock meet : 2 essais par lift', mock.out.rec.sets.filter(function (x) { return x.kind === 'mock'; }).map(function (x) { return x.attempts.length; }), [2, 2, 2]);
  eq('C11 ouvertures contrôlées', opener.out.rec.sets.filter(function (x) { return x.kind === 'opener'; }).map(function (x) { return x.exId; }), ['squat', 'bench']);
  // v0.7 (§13.6) : la semaine qui suit la compétition est une semaine de transition, puis l'accumulation
  eq('C11 après la compétition : cycles off-season, bilan suivant traité comme un premier', [doc.comp, doc.w, doc.cycle.first], [null, 12, true]);
  eq('C11 semaine de transition après la compétition', [doc.plan[12].block, !!doc.plan[12].post, C.weekShort(doc.plan[12]), C.weekName(doc.plan[12]), C.blockClass(doc.plan[12]), doc.plan[13].block, doc.plan[13].k],
    ['DELOAD', true, 'RÉCUP', 'Transition · récupération après la compétition', 'deload', 'ACC', 1]);
  eq('C11 semaine de transition : séances de deload', C.overview(doc, C.dateOfDay(doc, 7 * 12)).sessions.filter(function (x) { return !x.special; }).every(function (x) { return x.items.every(function (it) { return it.lines.every(function (l) { return l.kind === 'deload'; }); }); }), true);
  eq('C11 suite valide', weeks(doc, 9), 0);
  // Annoncée en cours de cycle, déplacée, annulée
  doc = C.create(profile());
  weeks(doc, 2);
  const at = function (n) { return C.dateOfDay(doc, 7 * (doc.w + n) + 5); }, today = C.dateOfDay(doc, 15);
  let r = C.setCompetition(doc, at(12), today);
  eq('C11 dans 12 semaines : deload d\'abord (INV-08)', [r.weeks, r.deloadFirst, shape(doc)], [12, true, 'ACC1 ACC2 ACC3 DELOAD TRANS1 TRANS2 TRANS3 DELOAD INT1 INT2 INT3 MOCK RÉAL AFF. COMP.']);
  eq('C11 plan valide (12)', C.validate(doc).errors, []);
  r = C.setCompetition(doc, at(6), today);
  eq('C11 déplacée à 6 semaines', shape(doc), 'ACC1 ACC2 ACC3 INT1 INT2 MOCK RÉAL AFF. COMP.');
  eq('C11 plan valide (6)', C.validate(doc).errors, []);
  r = C.setCompetition(doc, at(3), today);
  eq('C11 déplacée à 3 semaines : pic express', [r.peakExpress, shape(doc)], [true, 'ACC1 ACC2 ACC3 RÉAL AFF. COMP.']);
  eq('C11 cette semaine : refusé', C.setCompetition(doc, at(0), today).ok, false);
  r = C.setCompetition(doc, null, today);
  eq('C11 annulée : retour aux cycles', [doc.comp, shape(doc)], [null, 'ACC1 ACC2 ACC3 DELOAD ACC1 ACC2 ACC3 DELOAD INT1 INT2 INT3 DELOAD']);
  eq('C11 annulée : suite valide', weeks(doc, 6), 0);
});

section('C12 séance manquée, manque de temps, zone rouge (§10.1, §14)', function () {
  let doc = C.create(profile());
  play(doc, 'Lun', '2026-12-07'); play(doc, 'Mar', '2026-12-08');
  eq('C12 séance passée', C.skipSession(doc, 'Mer'), true);
  let ov = C.overview(doc, '2026-12-10');
  eq('C12 le Lourd manqué est reporté sur la séance suivante', [ov.sessions[2].state, ov.suggested, ov.sessions[3].items[0].exId, ov.sessions[3].items[0].movedFrom], ['skipped', 'Jeu', 'deadlift', 'Mer']);
  C.unskipSession(doc, 'Mer');
  eq('C12 annulation', [C.overview(doc, '2026-12-10').sessions[2].state, doc.plan[0].missed], ['todo', undefined]);
  C.skipSession(doc, 'Mer');
  playWeek(doc); C.advance(doc, nextMonday(doc));
  eq('C12 semaine clôturée avec 4 séances', [doc.events[0].done, doc.w], [4, 1]);
  // Manque de temps
  doc = C.create(profile());
  C.startSession(doc, 'Sam', '2026-12-12', 0);
  const full = C.sessionCalc(doc, 'Sam').view;
  C.input(doc, 'Sam', { t: 'minutes', minutes: 30 });
  const cut = C.sessionCalc(doc, 'Sam').view;
  ok('C12 séance raccourcie dans le temps donné', cut.trim.fits && cut.minutes <= 30 && cut.minutes < full.minutes, cut.trim);
  eq('C12 les top sets restent, la technique est coupée', [cut.items[0].top.state, cut.items[1].top.state, cut.items[2].stopped], ['todo', 'todo', 'cut']);
  const res = play(doc, 'Sam', '2026-12-12');
  eq('C12 séance coupée : seuls les top sets au journal', res.out.rec.sets.map(function (x) { return x.exId + ':' + x.kind; }), ['squat:top', 'bench:top']);
  // Zone rouge : note 1, le moteur propose d'échanger avec une séance plus légère
  doc = C.create(profile());
  C.startSession(doc, 'Sam', '2026-12-12', 0);
  C.input(doc, 'Sam', { t: 'checkin', note: 1 });
  const red = C.sessionCalc(doc, 'Sam').view;
  eq('C12 note 1 : zone rouge', [red.zone, red.zoneLabel], ['red', 'Rouge']);
  ok('C12 zone rouge : RPE plafonné à 7', red.items.every(function (it) { return (it.top ? it.top.line.rpe : it.groups[0].line.rpe) <= 7; }));
  C.input(doc, 'Sam', { t: 'checkin', note: 5 });
  const green = C.sessionCalc(doc, 'Sam').view;
  eq('C12 note 5 : vert +', [green.zone, green.items[0].top.line.rpe], ['green_plus', 8]);
});

section('C13 douleur (§12.4)', function () {
  const doc = C.create(profile());
  C.startSession(doc, 'Lun', '2026-12-07', 0);
  C.input(doc, 'Lun', { t: 'pain', zone: 'shoulder', score: 5, key: 'bench|volume', exId: 'bench' });
  const v = C.sessionCalc(doc, 'Lun').view;
  eq('C13 douleur ≥ 4 : exercice arrêté tout de suite', [v.items[1].stopped, v.items[1].top.state, v.items[0].stopped], ['pain', 'stopped', null]);
  const out = play(doc, 'Lun', '2026-12-07');
  eq('C13 fin de séance : zone suivie', [out.out.pain[0].stop, doc.pain.shoulder.active, doc.pain.shoulder.lifts], [true, true, ['bench']]);
  eq('C13 l\'exercice arrêté n\'est pas compté comme un top set fait', out.out.rec.sets.filter(function (x) { return x.exId === 'bench'; }).map(function (x) { return x.kind; }), ['skipped']);
  C.startSession(doc, 'Mar', '2026-12-08', 0);
  const mar = C.sessionCalc(doc, 'Mar').view;
  eq('C13 séance suivante : la zone est redemandée, le bench est plafonné', [mar.painAsk.map(function (x) { return x.zone; }), mar.items[0].pain], [['shoulder'], true]);
  C.input(doc, 'Mar', { t: 'painnow', zone: 'shoulder', score: 4 });
  play(doc, 'Mar', '2026-12-08');
  eq('C13 deux séances de suite à 4 ou plus : signal F6', [doc.week.F6, doc.week.painLifts], [true, ['bench']]);
  playWeek(doc); C.advance(doc, nextMonday(doc));
  const ev = doc.events[0];
  eq('C13 décision de la semaine : RPE −0,5 sur le bench', [ev.sig.F6, ev.action, ev.lift, doc.plan[1].rpeAdj.bench], [['bench'], 'rpe', 'bench', -0.5]);
  // Deux séances à 3 ou moins : zone résolue
  ['Lun', 'Mar'].forEach(function (d, i) {
    C.startSession(doc, d, C.dateOfDay(doc, 7 + i), 0);
    C.input(doc, d, { t: 'painnow', zone: 'shoulder', score: 1 });
    play(doc, d, C.dateOfDay(doc, 7 + i));
  });
  eq('C13 douleur résolue', doc.pain.shoulder.active, false);
});

section('C14 fin de semaine : fatigue, décision, deload repoussé (§7.7, §12)', function () {
  // Tout « plus dur » : le score monte, le moteur baisse le RPE puis déclenche un deload
  let doc = C.create(profile());
  const hard = { top: function () { return { status: 'harder', gap: 2 }; }, checkin: 2 };
  playWeek(doc, hard); C.advance(doc, nextMonday(doc));
  let ev = doc.events[doc.events.length - 1];
  ok('C14 semaine dure : signaux de fatigue', ev.score >= 1 && !!ev.sig.F2, ev);
  ok('C14 semaine dure : e1RM en baisse', ev.dE.squat < 0 && ev.dE.bench < 0, ev.dE);
  ok('C14 la décision est appliquée au plan', ev.action !== 'none', ev.action);
  playWeek(doc, hard); C.advance(doc, nextMonday(doc));
  ev = doc.events[doc.events.length - 1];
  ok('C14 deuxième semaine dure : deload', ['reactive_deload', 'deload_advanced', 'deload_replaces'].indexOf(ev.action) >= 0 && doc.plan[doc.w].block === 'DELOAD', [ev.action, shape(doc)]);
  eq('C14 plan valide après la décision', C.validate(doc).errors, []);
  // Tout « plus facile » : le deload peut être repoussé d'une semaine
  doc = C.create(profile());
  const easy = { top: function () { return { status: 'easier', gap: 1 }; }, checkin: 4 };
  for (let i = 0; i < 3; i++) { playWeek(doc, easy); C.advance(doc, nextMonday(doc)); }
  ev = doc.events.filter(function (e) { return e.type === 'week'; })[2];
  eq('C14 fin de bloc sans fatigue : proposition', [ev.push, !!doc.pending.push, doc.plan[doc.w].block], ['pending', true, 'DELOAD']);
  const r = C.answerPush(doc, true);
  eq('C14 accepté : la semaine au plafond est refaite, le deload suit', [r.applied, ev.push, shape(doc), !!doc.plan[3].pushed, doc.plan[4].block], [true, 'accepted', 'ACC1 ACC2 ACC3 ACC3 DELOAD INT1 INT2 INT3 DELOAD', true, 'DELOAD']);
  eq('C14 semaine refaite au même RPE', C.overview(doc, C.dateOfDay(doc, 21)).sessions[4].items[0].lines[0].rpe, 8.5);
  eq('C14 plan valide (4 semaines de charge, maximum en sèche)', C.validate(doc).errors, []);
  eq('C14 une seule réponse', C.answerPush(doc, true).applied, false);
  eq('C14 suite valide', weeks(doc, 8, easy), 0);
  eq('C14 pas de deuxième proposition dans le cycle', doc.events.filter(function (e) { return e.type === 'week' && e.push; }).length, 1);
  // Refusé, ou ignoré : le deload prévu a lieu
  doc = C.create(profile());
  for (let i = 0; i < 3; i++) { playWeek(doc, easy); C.advance(doc, nextMonday(doc)); }
  play(doc, 'Lun', C.dateOfDay(doc, 21));
  eq('C14 séance du deload commencée : la proposition expire', [C.answerPush(doc, true).applied, doc.plan[3].block], [false, 'DELOAD']);
});

section('C15 e1RM : apprentissage, plus facile / plus dur, rappel de feedback', function () {
  const doc = C.create(profile());
  const easy = { top: function (it) { return it.lift === 'squat' ? { status: 'easier', gap: 2 } : { status: 'as_planned' }; } };
  for (let i = 0; i < 7; i++) { playWeek(doc, easy); C.advance(doc, nextMonday(doc)); }
  ok('C15 squat validé plus facile : e1RM nettement en hausse', doc.st.E.squat > 175 && doc.st.E.bench < 116.5, doc.st.E);
  const ev = doc.events.filter(function (e) { return e.type === 'cycle'; })[0];
  ok('C15 bilan : retours comptés par lift', ev.lifts.squat.feedback > 0 && ev.lifts.bench.feedback === 0, ev.lifts);
  // 6 « comme prévu » de suite sur un lift : rappel
  const d2 = C.create(profile());
  let nudges = [];
  for (let i = 0; i < 4; i++) { playWeek(d2).forEach(function (r) { nudges = nudges.concat(r.out.nudge); }); C.advance(d2, nextMonday(d2)); }
  ok('C15 rappel après 6 « comme prévu » de suite', nudges.indexOf('bench') >= 0, nudges);
  // Correction manuelle
  C.setE1rm(d2, { squat: 180 });
  eq('C15 e1RM corrigé à la main', [d2.st.E.squat, d2.cycle.first], [180, true]);
  near('C15 e1RM estimé depuis une série (5 reps @ 8 à 140 kg)', C.estimate(140, 5, 8), 140 / P.pct(5, 8), 1e-9);
  eq('C15 série hors table', C.estimate(100, 30, 5), null);
});

section('C16 poids de corps et nutrition (§8)', function () {
  const doc = C.create(profile());
  // Perte rapide : 1,2 % par semaine → déficit agressif au bloc suivant
  for (let d = -7; d < 28; d++) C.logWeight(doc, C.dateOfDay(doc, d), 83 * (1 - 0.012 * (d + 7) / 7));
  const s = C.summary(doc, C.dateOfDay(doc, 20));
  ok('C16 tendance mesurée', s.weight.avg7 != null && s.weight.rate < -0.008, s.weight);
  weeks(doc, 4);
  eq('C16 déficit agressif au début du bloc suivant', [doc.w, doc.plan[4].block, doc.flags.aggressive], [4, 'INT', true]);
  const wk = doc.events.filter(function (e) { return e.type === 'week'; })[2];
  ok('C16 signal F4 en fin de semaine', !!wk.sig.F4, wk.sig);
  eq('C16 plafond de RPE abaissé de 0,5 (INT 2/3 : 7,5 au lieu de 8)', C.weekPreview(doc, 5)[4].items[0].lines[0].rpe, 7.5);
  eq('C16 plan valide', C.validate(doc).errors, []);
  C.logWeight(doc, C.dateOfDay(doc, 3), null);
  ok('C16 pesée supprimée', !doc.weighIns.some(function (x) { return x.date === C.dateOfDay(doc, 3); }));
  // Renforcement : double progression
  const d2 = C.create(profile());
  C.startSession(d2, 'Lun', '2026-12-07', 0);
  C.input(d2, 'Lun', { t: 'acc', accId: 'row_chest', load: 12, res: 'reps', reps: [12, 12] });
  C.input(d2, 'Lun', { t: 'acc', accId: 'leg_curl', load: 8, res: 'done' });
  const v = C.sessionCalc(d2, 'Lun').view;
  eq('C16 toutes les séries en haut de plage : charge en hausse', [v.acc[0].change, v.acc[1].change], ['load_up', 'reps_up']);
  play(d2, 'Lun', '2026-12-07');
  eq('C16 état du renforcement', [d2.acc.row_chest.load, d2.acc.row_chest.target, d2.acc.leg_curl.load, d2.acc.leg_curl.target], [14, 10, 8, 13]);
});

section('C16b renforcement avant une séance, séances enchaînées', function () {
  const doc = C.create(profile());
  C.startSession(doc, 'Lun', '2026-12-07', 0);
  C.input(doc, 'Lun', { t: 'top', key: 'squat_hb|volume', status: 'as_planned' });
  // Commencer une autre séance termine celle en cours
  C.startSession(doc, 'Mar', '2026-12-08', 0);
  eq('C16b une seule séance en cours', [doc.week.sessions.Lun.state, doc.week.sessions.Mar.state, doc.log.length], ['done', 'active', 1]);
  // Une séance laissée ouverte est terminée à la clôture de la semaine
  C.input(doc, 'Mar', { t: 'top', key: 'bench_2ct|medium', status: 'as_planned' });
  C.advance(doc, C.dateOfDay(doc, 7));
  eq('C16b séance ouverte terminée à la fin de la semaine', [doc.log.length, doc.w, doc.events[0].done], [2, 1, 2]);
});

section('C17 profil : template, incréments, matériel', function () {
  const doc = C.create(profile());
  C.updateProfile(doc, { tpl: 3 });
  eq('C17 template changé avant la première séance', [doc.profile.tpl, C.overview(doc, '2026-12-07').sessions.map(function (s) { return s.day; })], [3, ['Lun', 'Mer', 'Ven']]);
  play(doc, 'Lun', '2026-12-07');
  C.updateProfile(doc, { tpl: 4 });
  eq('C17 semaine commencée : le template change lundi', [doc.profile.tpl, doc.tplNext], [3, 4]);
  playWeek(doc); C.advance(doc, nextMonday(doc));
  eq('C17 nouveau template la semaine suivante', [doc.profile.tpl, C.overview(doc, C.dateOfDay(doc, 7)).sessions.length], [4, 4]);
  eq('C17 plan valide', C.validate(doc).errors, []);
  C.updateProfile(doc, { inc: { squat: 5, bench: 1, deadlift: 5 } });
  const ov = C.overview(doc, C.dateOfDay(doc, 7));
  ok('C17 charges à l\'incrément du lift', ov.sessions.every(function (s) { return s.items.every(function (it) { return it.lines.every(function (l) { const inc = { squat: 5, bench: 1, deadlift: 5 }[it.lift]; return Math.abs(l.load / inc - Math.round(l.load / inc)) < 1e-9; }); }); }));
  C.updateProfile(doc, { priority: 'bench' });
  eq('C17 lift prioritaire choisi par l\'athlète', [doc.flags.priorityLift, doc.flags.priorityInfo.source], ['bench', 'athlete']);
  C.updateProfile(doc, { priority: 'none' });
  eq('C17 aucun lift prioritaire', doc.flags.priorityLift, null);
  // Niveaux d'incertitude à l'inscription
  eq('C17 max approximatifs : pas de semaine d\'introduction', C.create(profile({ certainty: 'approx' })).plan[0].block, 'ACC');
  const unsure = C.create(profile({ certainty: 'unsure' }));
  eq('C17 max très incertains : semaine d\'introduction', [unsure.plan[0].block, C.weekName(unsure.plan[0])], ['CALIB', 'Semaine d\'introduction']);
  near('C17 max incertains : fourchette de ± 8 %', C.summary(unsure, '2026-12-07').lifts.squat.sd, 13.6, 0.01);
  eq('C17 semaine d\'introduction valide', weeks(unsure, 9), 0);
  ok('C17 e1RM invalide refusé', (function () { try { C.create(profile({ E: { squat: 5, bench: 100, deadlift: 100 } })); return false; } catch (e) { return true; } })());
  eq('C17 document inconnu refusé', [C.load(null), C.load({ schema: 99 })], [null, null]);
});

// ---------- C19. Séance guidée (v0.7) : ouverture directe, une coche par série, repos prescrits, rythme appris
section('C19 séance guidée : ouverture directe, une coche par série, repos, rythme', function () {
  const T0 = Date.UTC(2026, 11, 7, 17, 0, 0), MIN = 60000;
  // --- Séance sur laquelle l'app s'ouvre
  let doc = C.create(profile());
  eq('C19 lundi : l\'app s\'ouvre sur la séance du jour', C.overview(doc, '2026-12-07').landing, 'Lun');
  eq('C19 avant le début du programme : tableau de bord', C.overview(doc, '2026-12-05').landing, null);
  eq('C19 mercredi, lundi et mardi pas faits : séance du jour, les deux autres à régler d\'abord', [C.overview(doc, '2026-12-09').landing, C.before(doc, 'Mer'), C.before(doc, 'Lun')], ['Mer', ['Lun', 'Mar'], []]);
  eq('C19 vendredi (repos), séances en retard : la plus ancienne', C.overview(doc, '2026-12-11').landing, 'Lun');
  C.skipSession(doc, 'Lun');
  eq('C19 une séance passée n\'est plus à régler', [C.before(doc, 'Mer'), C.overview(doc, '2026-12-11').landing], [['Mar'], 'Mar']);
  C.unskipSession(doc, 'Lun');

  // --- Rien ne commence tant que rien n'est saisi ; la première saisie commence la séance
  let v = C.sessionCalc(doc, 'Lun').view;
  eq('C19 séance affichée sans être commencée', [v.state, doc.week.sessions.Lun.state, doc.week.sessions.Lun.startedAt, C.weekStarted(doc)], ['todo', 'todo', undefined, false]);
  eq('C19 durée estimée, rythme de référence', [v.minutes, doc.pace], [54, 1]);
  // Déroulé : échauffement, top set, back-offs, exercice suivant, renforcement
  eq('C19 déroulé de la séance', v.steps.map(function (x) { return x.id; }), ['x0-warm-0', 'x0-warm-1', 'x0-warm-2', 'x0-warm-3', 'x0-warm-4', 'x0-warm-5', 'x0-top', 'x0-bo-0', 'x0-bo-1',
    'x1-warm-0', 'x1-warm-1', 'x1-warm-2', 'x1-warm-3', 'x1-warm-4', 'x1-warm-5', 'x1-top', 'x1-bo-0', 'x1-bo-1', 'acc-row_chest-s0', 'acc-row_chest-s1', 'acc-leg_curl-s0', 'acc-leg_curl-s1', 'acc-leg_curl-s2']);
  eq('C19 prochaine série : le premier palier d\'échauffement', [v.next.kind, v.next.name, v.next.bar, v.next.reps, v.next.repsTo, v.next.pos, v.next.of, v.next.rest], ['warmup', 'Squat high-bar', true, 8, 10, 1, 6, 60]);
  eq('C19 repos de l\'échauffement (§9.8)', v.items[0].warmup.map(function (x) { return x.rest; }), [60, 60, 60, 90, 90, 150]);
  eq('C19 repos du squat Volume : top set @ 7, back-off, changement d\'exercice', [v.items[0].top.rest, v.items[0].bo.rows[0].rest, v.items[0].bo.rows[1].rest], [210, 180, 120]);
  eq('C19 repos du bench : 30 s de moins', [v.items[1].top.rest, v.items[1].bo.rows[0].rest, v.items[1].bo.rows[1].rest], [180, 150, 120]);
  eq('C19 repos du renforcement : composé 2 min, isolation 1 min 30, 1 min pour changer', v.acc.map(function (a) { return a.rows.map(function (r) { return r.rest; }); }), [[120, 60], [90, 90, 60]]);
  eq('C19 séries comptées une à une, renforcement compris', [v.total, v.resolved, v.complete], [11, 0, false]);
  // La note de forme commence la séance ; sa durée, elle, court depuis la première série cochée
  eq('C19 première saisie', C.act(doc, 'Lun', { t: 'checkin', note: 3 }, '2026-12-07', T0 - 45 * MIN), true);
  eq('C19 la séance a commencé, pas encore son horloge', [doc.week.sessions.Lun.state, doc.week.sessions.Lun.date, doc.week.sessions.Lun.startedAt, doc.week.sessions.Lun.lastAt], ['active', '2026-12-07', null, undefined]);
  // Paliers cochés : le déroulé avance ; on peut sauter des paliers, ou passer l'échauffement
  C.act(doc, 'Lun', { t: 'warm', key: 'squat_hb|volume', k: 0, on: true }, '2026-12-07', T0);
  v = C.sessionCalc(doc, 'Lun').view;
  eq('C19 palier coché : le suivant, et l\'horloge part', [v.next.id, v.next.load, v.next.reps, doc.week.sessions.Lun.startedAt, doc.week.sessions.Lun.lastAt], ['x0-warm-1', 45, 5, T0, T0]);
  C.act(doc, 'Lun', { t: 'warm', key: 'squat_hb|volume', k: 3, on: true }, '2026-12-07', T0 + 4 * MIN);
  eq('C19 palier 4 coché directement : les précédents ne sont plus proposés', C.sessionCalc(doc, 'Lun').view.next.id, 'x0-warm-4');
  C.act(doc, 'Lun', { t: 'warm', key: 'squat_hb|volume', skip: true }, '2026-12-07', T0 + 4 * MIN);
  eq('C19 échauffement passé : le top set', C.sessionCalc(doc, 'Lun').view.next.id, 'x0-top');
  C.act(doc, 'Lun', { t: 'warm', key: 'squat_hb|volume', skip: false }, '2026-12-07', T0 + 4 * MIN);
  // Top set coché : c'était le RPE prévu
  C.act(doc, 'Lun', { t: 'top', key: 'squat_hb|volume', status: 'as_planned' }, '2026-12-07', T0 + 12 * MIN);
  v = C.sessionCalc(doc, 'Lun').view;
  eq('C19 top set coché : plus d\'échauffement, la back-off', [v.next.id, v.next.kind, v.next.load, v.next.reps, v.next.rpe, v.next.pos, v.next.of, v.items[0].top.rest], ['x0-bo-0', 'backoff', 107.5, 7, 6, 1, 2, 210]);
  // Plus dur d'un RPE : le repos s'allonge (RPE 8 : 4 min au squat)
  C.act(doc, 'Lun', { t: 'top', key: 'squat_hb|volume', status: 'harder', gap: 1 }, '2026-12-07', T0 + 12 * MIN);
  v = C.sessionCalc(doc, 'Lun').view;
  eq('C19 top set plus dur : repos plus long', [v.items[0].top.obs.rpe, v.items[0].top.rest], [8, 240]);
  C.act(doc, 'Lun', { t: 'top', key: 'squat_hb|volume', status: 'as_planned' }, '2026-12-07', T0 + 12 * MIN);
  C.act(doc, 'Lun', { t: 'bo', key: 'squat_hb|volume', k: 0, s: 'ok' }, '2026-12-07', T0 + 17 * MIN);
  C.act(doc, 'Lun', { t: 'bo', key: 'squat_hb|volume', k: 1, s: 'ok' }, '2026-12-07', T0 + 21 * MIN);
  v = C.sessionCalc(doc, 'Lun').view;
  eq('C19 exercice fini : échauffement du suivant', [v.next.id, v.next.name, v.resolved], ['x1-warm-0', 'Bench compétition', 3]);
  // Réglage des repos de l'athlète
  C.updateProfile(doc, { rest: 'long' });
  eq('C19 repos longs : × 1,2', [C.sessionCalc(doc, 'Lun').view.items[1].top.rest, C.optOf(doc).rest], [210, 'long']);
  C.updateProfile(doc, { rest: 'court' });
  eq('C19 réglage inconnu ignoré', doc.profile.rest, 'long');
  C.updateProfile(doc, { rest: 'normal', sound: false, vibrate: false });
  eq('C19 signaux de fin de repos réglables', [doc.profile.rest, doc.profile.sound, doc.profile.vibrate], ['normal', false, false]);
  C.act(doc, 'Lun', { t: 'top', key: 'bench|volume', status: 'as_planned' }, '2026-12-07', T0 + 33 * MIN);
  C.act(doc, 'Lun', { t: 'bo', key: 'bench|volume', k: 0, s: 'ok' }, '2026-12-07', T0 + 37 * MIN);
  C.act(doc, 'Lun', { t: 'bo', key: 'bench|volume', k: 1, s: 'ok' }, '2026-12-07', T0 + 41 * MIN);
  // Renforcement : une coche par série
  C.act(doc, 'Lun', { t: 'acc', accId: 'row_chest', load: 24 }, '2026-12-07', T0 + 42 * MIN);
  C.act(doc, 'Lun', { t: 'acc', accId: 'row_chest', sets: 1 }, '2026-12-07', T0 + 44 * MIN);
  v = C.sessionCalc(doc, 'Lun').view;
  eq('C19 renforcement : 1 série sur 2 cochée', [v.acc[0].done, v.acc[0].state, v.acc[0].rows.map(function (r) { return r.state; }), v.next.id, v.next.load, v.next.reps, v.resolved], [1, 'todo', ['done', 'todo'], 'acc-row_chest-s1', 24, 10, 7]);
  C.act(doc, 'Lun', { t: 'acc', accId: 'row_chest', sets: 2 }, '2026-12-07', T0 + 47 * MIN);
  C.act(doc, 'Lun', { t: 'acc', accId: 'leg_curl', sets: 2 }, '2026-12-07', T0 + 51 * MIN);
  v = C.sessionCalc(doc, 'Lun').view;
  eq('C19 toutes les séries cochées : l\'exercice progresse', [v.acc[0].state, v.acc[0].change, v.acc[1].done, v.acc[1].state, v.next.id, v.next.rest], ['done', 'reps_up', 2, 'todo', 'acc-leg_curl-s2', 0]);
  eq('C19 dernière série de la séance : pas de repos après', [v.steps.length, v.acc[1].rows[2].rest, v.allDone], [1, 0, false]);
  // Fin de séance avec une série de renforcement en moins : l'exercice ne progresse pas, le rythme n'est pas appris
  let out = C.finishSession(doc, 'Lun', T0 + 90 * MIN);
  eq('C19 séance incomplète : renforcement inchangé, durée réelle jusqu\'à la dernière coche', [out.rec.acc.map(function (a) { return a.accId + ':' + a.sets + ':' + a.change; }), out.rec.minutes, out.rec.work, doc.pace],
    [['row_chest:2:reps_up', 'leg_curl:2:partial'], 51, 10, 1]);
  eq('C19 renforcement partiel : la cible ne monte pas', [doc.acc.leg_curl.target, doc.acc.row_chest.target, doc.acc.row_chest.load], [null, 11, 24]);
  // Réouverture, dernière série cochée : la séance est complète, le rythme s'apprend
  C.reopenSession(doc);
  C.act(doc, 'Lun', { t: 'acc', accId: 'leg_curl', sets: 3 }, '2026-12-07', T0 + 60 * MIN);
  v = C.sessionCalc(doc, 'Lun').view;
  eq('C19 séance complète', [v.complete, v.allDone, v.steps.length, v.next], [true, true, 0, null]);
  const est = C.sessionCalc(doc, 'Lun').eff.estimate;
  out = C.finishSession(doc, 'Lun', T0 + 61 * MIN);
  near('C19 rythme appris (learnPace) : 60 min pour ' + est.toFixed(1) + ' estimées', doc.pace, +P.learnPace(1, est, 60).toFixed(3), 1e-9);
  ok('C19 rythme plus lent que la référence', doc.pace > 1 && out.rec.minutes === 60, [doc.pace, out.rec.minutes]);
  ok('C19 les durées affichées suivent le rythme', C.overview(doc, '2026-12-08').sessions[1].minutes === Math.round(P.sessionMinutes(P.weekSessions(C.params(doc, 0))[1], { E: doc.st.E, opt: C.optOf(doc), ratios: doc.st.ratios, pace: doc.pace })) &&
    C.overview(doc, '2026-12-08').sessions[1].minutes > 33, C.overview(doc, '2026-12-08').sessions[1].minutes);
  C.reopenSession(doc);
  eq('C19 réouverture : rythme d\'avant la séance', doc.pace, 1);
  C.finishSession(doc, 'Lun', T0 + 61 * MIN);
  eq('C19 après la séance du jour : tableau de bord', C.overview(doc, '2026-12-07').landing, null);

  // --- Séance commencée par une série de travail : elle a débuté avant, le temps de l'échauffement
  const T1 = T0 + 24 * 60 * MIN;
  const lead = C.sessionCalc(doc, 'Mar').view.items[0].leadIn;
  ok('C19 échauffement + première série : entre 8 et 14 min', lead > 8 * 60 && lead < 14 * 60, lead);
  const key = C.sessionCalc(doc, 'Mar').view.items[0].key;
  C.act(doc, 'Mar', { t: 'top', key: key, status: 'as_planned' }, '2026-12-08', T1);
  eq('C19 début de séance antidaté', [doc.week.sessions.Mar.state, doc.week.sessions.Mar.startedAt, doc.week.sessions.Mar.lastAt], ['active', T1 - Math.round(lead * 1000 * doc.pace), T1]);
  eq('C19 annuler une coche ne déplace pas la fin de séance', [C.act(doc, 'Mar', { t: 'top', key: key, status: null }, '2026-12-08', T1 + 5 * MIN), doc.week.sessions.Mar.lastAt], [true, T1]);
  eq('C19 saisie refusée : rien ne change', [C.act(doc, 'Lun', { t: 'top', key: 'squat_hb|volume', status: 'failed' }, '2026-12-08', T1), C.act(doc, 'Mar', { t: 'inconnu' }, '2026-12-08', T1)], [false, false]);
  // Une autre séance commencée termine celle en cours
  const T2 = T1 + 24 * 60 * MIN;
  C.act(doc, 'Mer', { t: 'checkin', note: 4 }, '2026-12-09', T2);
  eq('C19 une seule séance en cours', [doc.week.sessions.Mar.state, doc.week.sessions.Mer.state, C.overview(doc, '2026-12-09').landing], ['done', 'active', 'Mer']);
  // Note de forme d'abord, puis une série de travail cochée sans passer par l'échauffement : début antidaté de la même façon
  const vW = C.sessionCalc(doc, 'Mer').view, sW = vW.steps.filter(function (x) { return x.kind !== 'warmup'; })[0], leadW = vW.items[sW.i].leadIn;
  C.act(doc, 'Mer', sW.kind === 'top' || sW.kind === 'single' ? { t: 'top', key: sW.key, status: 'as_planned' } : { t: 'set', key: sW.key, li: sW.li, k: sW.k, s: 'ok' }, '2026-12-09', T2 + 50 * MIN);
  eq('C19 note de forme, puis série de travail : la durée part de l\'échauffement', [leadW > 0, doc.week.sessions.Mer.startedAt, doc.week.sessions.Mer.lastAt], [true, T2 + 50 * MIN - Math.round(leadW * 1000 * doc.pace), T2 + 50 * MIN]);

  // --- Document d'une version précédente : les réglages de la v0.7 sont complétés
  const old = C.clone(doc);
  delete old.pace; delete old.profile.rest; delete old.profile.sound; delete old.profile.vibrate;
  const up = C.load(old);
  eq('C19 document complété au chargement', [up.pace, up.profile.rest, up.profile.sound, up.profile.vibrate], [1, 'normal', true, true]);
  // Ancienne saisie du renforcement (✓ sur l'exercice entier) : toujours comprise
  doc = C.create(profile());
  C.startSession(doc, 'Lun', '2026-12-07', 0);
  C.input(doc, 'Lun', { t: 'acc', accId: 'row_chest', res: 'done' });
  v = C.sessionCalc(doc, 'Lun').view;
  eq('C19 ✓ sur l\'exercice : toutes ses séries', [v.acc[0].state, v.acc[0].done, v.resolved], ['done', 2, 2]);
  C.input(doc, 'Lun', { t: 'acc', accId: 'row_chest', res: null });
  eq('C19 annulation : aucune série', [C.sessionCalc(doc, 'Lun').view.acc[0].done, doc.week.sessions.Lun.acc.row_chest.sets], [0, 0]);
  C.input(doc, 'Lun', { t: 'acc', accId: 'row_chest', res: 'skip' });
  eq('C19 exercice passé', [C.sessionCalc(doc, 'Lun').view.acc[0].state, C.sessionCalc(doc, 'Lun').view.acc[0].rows.map(function (r) { return r.state; })], ['skipped', ['skipped', 'skipped']]);
});

// ---------- C20. Single lourd (§7.6, v0.8) : hors sèche, une semaine d'Intensification sur deux, avant le top set du jour Lourd
section('C20 single lourd : déroulé, mesure du jour, suite recalculée', function () {
  const MIN = 60000, T0 = 1e9, D = '2027-01-30';
  const base = C.create(profile({ phase: 'maintenance' }));
  eq('C20 cycle au maintien : single en INT2, contrôle en INT4', base.plan.map(function (x) { return C.weekShort(x) + (x.single ? '+single' : '') + (x.control ? '+contrôle' : ''); }).join(' '),
    'ACC ACC ACC ACC ACC DELOAD INT INT+single INT INT+contrôle DELOAD');
  eq('C20 en sèche : aucun single en cours de bloc', C.create(profile()).plan.filter(function (x) { return x.single; }).length, 0);
  eq('C20 sept semaines comme prévu : plan valide', weeks(base, 7), 0);
  const ov = C.overview(base, C.dateOfDay(base, 49));
  eq('C20 Mer : single, top set, 2 back-offs (4 séries, INV-01) ; la série en plus du lift prioritaire va ailleurs', loads(ov.sessions[2]), ['deadlift 1x1@8=162.5 → 1x3@8=152.5 → 2x3@7=145', 'squat_paused 2x3@6.5=122.5']);
  eq('C20 Sam', loads(ov.sessions[4]), ['squat 1x1@8=157.5 → 1x3@8=147.5 → 2x3@7=140', 'bench 1x1@8=107.5 → 1x3@8=100 → 2x3@7=95', 'dl_paused 3x3@6.5=120']);
  eq('C20 les autres jours ne changent pas', [loads(ov.sessions[0]), loads(ov.sessions[1]), loads(ov.sessions[3])], [['squat_hb 1x5@7.5=127.5 → 2x5@6.5=120', 'bench 1x5@7.5=92.5 → 2x5@6.5=87.5'], ['bench_2ct 1x4@7.5=90 → 1x4@6.5=85'], ['bench_2ct 2x3@6.5=90']]);
  const work = function (v) { return v.steps.filter(function (x) { return x.kind !== 'warmup' && x.i === 0; }).map(function (x) { return x.id + ':' + x.load + 'x' + x.reps + (x.locked ? ':attend' : ''); }); };
  const sq = function (doc) { return C.sessionCalc(doc, 'Sam').view.items[0]; };
  const E0 = base.st.E.squat;

  // --- Déroulé : le single d'abord, le top set attend
  let doc = C.clone(base);
  let v = C.sessionCalc(doc, 'Sam').view;
  eq('C20 déroulé du squat', work(v), ['x0-lead:157.5x1', 'x0-top:147.5x3:attend', 'x0-bo-0:140x3:attend', 'x0-bo-1:140x3:attend']);
  eq('C20 échauffement jusqu\'au single', v.items[0].warmup.map(function (w) { return (w.bar ? 'barre' : w.load) + 'x' + w.reps; }), ['barrex8', '62.5x5', '87.5x3', '110x2', '125x1', '142.5x1', '150x1']);
  eq('C20 repos après le single : 4 min', [v.items[0].lead.rest, v.items[0].top.rest, v.items[0].top.kind, v.items[0].top.afterLead], [240, 240, 'standard', true]);
  eq('C20 top set coché avant le single : refusé, la séance ne commence pas', [C.act(doc, 'Sam', { t: 'top', key: 'squat|heavy', status: 'as_planned' }, D, T0), doc.week.sessions.Sam.state], [false, 'todo']);
  eq('C20 single coché', C.act(doc, 'Sam', { t: 'lead', key: 'squat|heavy', status: 'as_planned' }, D, T0), true);
  v = C.sessionCalc(doc, 'Sam').view;
  eq('C20 single comme prévu : la suite ne change pas, l\'e1RM non plus', [work(v), v.next.id, v.next.rest, v.items[0].lead.rule, v.E.squat === E0], [['x0-top:147.5x3', 'x0-bo-0:140x3:attend', 'x0-bo-1:140x3:attend'], 'x0-top', 240, 1, true]);
  eq('C20 séance commencée par le single : début antidaté de l\'échauffement', doc.week.sessions.Sam.startedAt, T0 - Math.round(v.items[0].leadIn * 1000 * doc.pace));
  // --- Le top set qui suit le single règle les back-offs, pas l'e1RM
  C.act(doc, 'Sam', { t: 'top', key: 'squat|heavy', status: 'harder', gap: 1 }, D, T0 + 5 * MIN);
  let it = sq(doc);
  eq('C20 top set plus dur après le single : 1 back-off plus léger, e1RM inchangé', [it.top.alpha, C.sessionCalc(doc, 'Sam').view.E.squat === E0, it.bo.line.n, it.bo.line.load, it.bo.rule], [0, true, 1, 135, 2]);
  C.act(doc, 'Sam', { t: 'top', key: 'squat|heavy', status: 'failed' }, D, T0 + 5 * MIN);
  it = sq(doc);
  eq('C20 top set raté après le single : une série facultative, échec compté, e1RM inchangé', [it.bo.optional, it.bo.rule, C.sessionCalc(doc, 'Sam').eff.misses.squat, C.sessionCalc(doc, 'Sam').view.E.squat === E0], [true, 5, 1, true]);
  C.act(doc, 'Sam', { t: 'top', key: 'squat|heavy', status: 'as_planned' }, D, T0 + 5 * MIN);
  C.act(doc, 'Sam', { t: 'bo', key: 'squat|heavy', k: 0, s: 'ok' }, D, T0 + 9 * MIN);
  C.act(doc, 'Sam', { t: 'bo', key: 'squat|heavy', k: 1, s: 'ok' }, D, T0 + 13 * MIN);
  v = C.sessionCalc(doc, 'Sam').view;
  eq('C20 squat fini : échauffement du bench', [v.next.id, v.resolved, v.items[0].bo.rows.map(function (r) { return r.state; })], ['x1-warm-0', 4, ['done', 'done']]);
  eq('C20 journal de la séance : single (mesure), top set marqué « après single », back-offs',
    C.sessionCalc(doc, 'Sam').eff.sets.filter(function (x) { return x.exId === 'squat'; }).map(function (x) { return x.kind + (x.lead ? ':mesure' : '') + (x.afterSingle ? ':après single' : '') + ':' + (x.n || 1) + 'x' + x.reps + '=' + x.load; }),
    ['single:mesure:1x1=157.5', 'top:après single:1x3=147.5', 'backoff:2x3=140']);

  // --- Corriger le single remet à zéro ce qui le suit, et recalcule (afterSingle)
  const after = function (a) {
    C.act(doc, 'Sam', Object.assign({ t: 'lead', key: 'squat|heavy' }, a), D, T0 + 14 * MIN);
    const c = C.sessionCalc(doc, 'Sam'), x = c.view.items[0];
    return [x.lead.rule, x.lead.alpha, +c.view.E.squat.toFixed(1), x.top ? x.top.line.load : null, x.top ? x.top.state : null, x.bo.line.n + 'x' + x.bo.line.load + (x.bo.optional ? '?' : ''), x.bo.rows.map(function (r) { return r.state; }).join(',')];
  };
  eq('C20 single plus facile (1 rep de plus) : top set et back-offs montent', after({ status: 'easier', gap: 1 }), [4, 0.6, 174.8, 152.5, 'todo', '2x145', 'todo,todo']);
  eq('C20 single bien plus facile : le top set reste sous le single', after({ status: 'easier', gap: 3 }), [4, 0.6, 181.7, 155, 'todo', '2x147.5', 'todo,todo']);
  eq('C20 single plus dur : plus léger, un back-off de moins', after({ status: 'harder', gap: 1 }), [2, 0.6, 167.8, 142.5, 'todo', '1x135', 'todo']);
  eq('C20 single à RPE 10 : pas de top set, une série à −10 %', after({ status: 'harder', gap: 2 }), [3, 0.6, 163.3, null, null, '1x142.5', 'todo']);
  eq('C20 single raté : pas de top set, une série facultative à −10 %', after({ status: 'failed' }), [5, 0.15, 169.9, null, null, '1x142.5?', '']);
  eq('C20 single raté : top set refusé', C.act(doc, 'Sam', { t: 'top', key: 'squat|heavy', status: 'as_planned' }, D, T0 + 15 * MIN), false);
  C.act(doc, 'Sam', { t: 'bochoice', key: 'squat|heavy', choice: 'one' }, D, T0 + 15 * MIN);
  eq('C20 la série facultative, choisie', [sq(doc).bo.rows.map(function (r) { return r.state + ':' + r.load; }), C.sessionCalc(doc, 'Sam').view.next.id], [['todo:142.5'], 'x0-bo-0']);
  C.act(doc, 'Sam', { t: 'lead', key: 'squat|heavy', status: null }, D, T0 + 16 * MIN);
  v = C.sessionCalc(doc, 'Sam').view;
  eq('C20 single annulé : tout revient, e1RM d\'avant', [work(v), v.E.squat === E0, v.next.id], [['x0-lead:157.5x1', 'x0-top:147.5x3:attend', 'x0-bo-0:140x3:attend', 'x0-bo-1:140x3:attend'], true, 'x0-warm-0']);
  // --- Charge du single changée par l'athlète
  C.act(doc, 'Sam', { t: 'load', key: 'squat|heavy', load: 160 }, D, T0 + 16 * MIN);
  C.act(doc, 'Sam', { t: 'lead', key: 'squat|heavy', status: 'as_planned' }, D, T0 + 17 * MIN);
  it = sq(doc);
  eq('C20 single fait à 160 kg, RPE 8 : la suite monte avec lui', [it.lead.line.load, it.lead.prescribed, it.lead.loadChanged, it.lead.alpha, it.top.line.load, it.bo.line.load], [160, 157.5, true, 0.6, 150, 142.5]);
  eq('C20 charge figée une fois le single validé', C.act(doc, 'Sam', { t: 'load', key: 'squat|heavy', load: 165 }, D, T0 + 17 * MIN), false);

  // --- Forme du jour (§10.1) : pas de single un jour sans
  const zone = function (note) {
    const d = C.clone(base);
    C.act(d, 'Sam', { t: 'checkin', note: note }, D, T0);
    return C.sessionCalc(d, 'Sam').view.items.slice(0, 2).map(function (x) {
      return (x.lead ? '1@' + x.lead.line.rpe + '=' + x.lead.line.load : x.singleDropped ? 'single retiré' : '-') + ' · ' + x.top.line.reps + '@' + x.top.line.rpe + '=' + x.top.line.load + ' · ' + x.bo.line.n + 'x' + x.bo.line.load;
    });
  };
  eq('C20 forme 1 (rouge) : single retiré, rien ne le remplace', zone(1), ['single retiré · 3@7=145 · 1x137.5', 'single retiré · 3@7=97.5 · 1x92.5']);
  eq('C20 forme 2 (orange) : single retiré', zone(2), ['single retiré · 3@7.5=145 · 1x137.5', 'single retiré · 3@7.5=100 · 1x95']);
  eq('C20 forme 3 : séance prévue', zone(3), ['1@8=157.5 · 3@8=147.5 · 2x140', '1@8=107.5 · 3@8=100 · 2x95']);
  eq('C20 forme 5 (vert +) : le bonus va au single, le top set ne bouge pas', zone(5), ['1@8.5=162.5 · 3@8=147.5 · 2x140', '1@8.5=110 · 3@8=100 · 2x95']);
  // --- Manque de temps (§14) : le single part après les séries techniques, avant les back-offs
  const trim = function (m) {
    const d = C.clone(base);
    C.act(d, 'Sam', { t: 'minutes', minutes: m }, D, T0);
    const t = C.sessionCalc(d, 'Sam').view;
    return [t.trim.before, t.trim.fits, t.items.map(function (x) { return x.exId + (x.lead ? '+single' : '') + (x.stopped ? ' coupé' : '') + ' ' + (x.bo ? x.bo.line.n : x.groups[0].line.n); }).join(' · ')];
  };
  eq('C20 75 min : séance entière', trim(75), [69, true, 'squat+single 2 · bench+single 2 · dl_paused 3']);
  eq('C20 60 min : les séries techniques d\'abord, puis le single du dernier lift', trim(60), [69, true, 'squat+single 2 · bench 2 · dl_paused 1']);
  eq('C20 45 min : les deux singles, puis des back-offs', trim(45), [69, true, 'squat 1 · bench 1 · dl_paused 1']);

  // --- La semaine jouée en entier, avec des écarts : plan valide, et le rejeu du journal redonne les mêmes e1RM
  doc = C.clone(base);
  const res = playWeek(doc, function (s) {
    return { lead: function (x) { return x.lift === 'squat' ? { status: 'easier', gap: 1 } : x.lift === 'bench' ? { status: 'harder', gap: 1 } : { status: 'as_planned' }; },
      top: function () { return { status: 'as_planned' }; } };
  });
  eq('C20 semaine du single jouée : 5 séances complètes', res.map(function (x) { return x.view.complete; }), [true, true, true, true, true]);
  const recs = doc.log.filter(function (x) { return x.w === 7; }).reduce(function (a, x) { return a.concat(x.sets); }, []);
  eq('C20 journal : 3 singles, 3 top sets « après single »', [recs.filter(function (x) { return x.lead; }).map(function (x) { return x.exId + ':' + x.status; }), recs.filter(function (x) { return x.afterSingle; }).length],
    [['deadlift:as_planned', 'squat:easier', 'bench:harder'], 3]);
  C.advance(doc, nextMonday(doc));
  eq('C20 semaine suivante : plan valide', C.validate(doc).errors, []);
  const j = C.exportJournal(doc), rep = calibrate.calibrate(j);
  P.LIFTS.forEach(function (l) { near('C20 rejeu du journal : ' + l, rep.endE[l], doc.st.E[l], 1e-9); });
  ok('C20 l\'e1RM a bougé sur le single seul', doc.st.E.squat > E0 + 2 && doc.st.E.bench < base.st.E.bench - 1, [doc.st.E, base.st.E]);
  // --- En surplus : le single prend la place d'un back-off (toujours 4 séries)
  const sur = C.create(profile({ phase: 'surplus' }));
  const wS = sur.plan.map(function (x, i) { return x.single ? i : -1; }).filter(function (i) { return i >= 0; })[0];
  const sSam = P.weekSessions(C.params(sur, wS))[4];
  eq('C20 surplus : single, top set, 2 back-offs', [C.weekShort(sur.plan[wS]), sSam.items[0].lines.map(function (l) { return l.n + 'x' + l.reps + '@' + l.rpe; })], ['INT', ['1x1@8', '1x3@8', '2x3@7']]);
});

// ---------- C18. Version installable : le cache hors ligne contient tous les fichiers de l'app, sous une version à jour
section('C18', function () {
  const pack = require('./pack.js');
  const src = pack.swSource(), files = pack.swFiles(src);
  eq('C18 le cache hors ligne contient tous les fichiers de l\'app', files.filter(function (f) { return f !== './'; }).sort(), pack.appFiles());
  eq('C18 version du cache à jour (sinon : node app/test/pack.js --write)', pack.swVersion(src), pack.fingerprint(files));
  // Les deux pages (installable, artefact) chargent les mêmes fichiers, qui existent
  const refs = function (name) {
    const out = [];
    fs.readFileSync(path.join(pack.APP, name), 'utf8').replace(/(?:src|href)="([^"]+)"/g, function (m, u) { if (!/^https?:/.test(u)) out.push(u); return m; });
    return out;
  };
  const idx = refs('index.html');
  eq('C18 fichiers de index.html présents', idx.filter(function (u) { return !fs.existsSync(path.join(pack.APP, u)); }), []);
  eq('C18 l\'artefact charge les mêmes styles et scripts', refs('artifact.html'), idx.filter(function (u) { return /\.(js|css)$/.test(u); }));
  const man = JSON.parse(fs.readFileSync(path.join(pack.APP, 'manifest.webmanifest'), 'utf8'));
  eq('C18 icônes du manifeste présentes', man.icons.filter(function (i) { return !fs.existsSync(path.join(pack.APP, i.src)); }), []);
});

console.log((failed ? 'ÉCHECS : ' + failed + ' · ' : '') + passed + ' vérifications réussies');
process.exit(failed ? 1 : 0);
