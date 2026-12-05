// Test de bout en bout : l'app dans un navigateur au format téléphone (Chromium piloté par Playwright).
//   node app/test/e2e.js [dossier où enregistrer des captures d'écran]
// L'athlète de référence s'inscrit, ouvre l'app (elle s'ouvre sur sa séance), coche ses séries (le chrono de repos part) ;
// les semaines passent (l'horloge du navigateur est pilotée par le test). On vérifie ce que l'app affiche et enregistre,
// qu'aucune page ne déborde de l'écran, et qu'aucune erreur n'apparaît dans la console. Les vues rares (mock meet, ouvertures, jour J) sont ouvertes sur un document préparé
// par le coach, hors navigateur.
'use strict';
const http = require('http');
const fs = require('fs');
const os = require('os');
const path = require('path');
const P = require('../js/engine.js');
const C = require('../js/coach.js');
let chromium;
try { chromium = require('playwright').chromium; } catch (e) { console.log('Ce test a besoin de Playwright : npm install playwright'); process.exit(1); }

const ROOT = path.join(__dirname, '..');
const SHOTS = process.argv[2] || null;
const TYPES = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.webmanifest': 'application/manifest+json', '.png': 'image/png', '.svg': 'image/svg+xml', '.json': 'application/json' };
const KEY = 'coach-pl:v1';

let passed = 0, failed = 0;
function ok(label, cond, detail) {
  if (cond) { passed++; return true; }
  failed++;
  console.log('ÉCHEC  ' + label + (detail !== undefined ? '\n       ' + (typeof detail === 'string' ? detail : JSON.stringify(detail)) : ''));
  return false;
}
function has(label, text, part) { return ok(label, String(text).toLowerCase().indexOf(String(part).toLowerCase()) >= 0, 'attendu « ' + part + ' » dans : ' + String(text).replace(/\s+/g, ' ').slice(0, 400)); }
function fr(x) { return String(Math.round(x * 100) / 100).replace('.', ','); }

function serve() {
  return new Promise(function (resolve) {
    const srv = http.createServer(function (req, res) {
      let p = decodeURIComponent(req.url.split('?')[0]);
      if (p === '/artefact') {
        // La page de l'artefact, enveloppée dans un document comme à la publication
        res.writeHead(200, { 'Content-Type': TYPES['.html'], 'Cache-Control': 'no-store' });
        res.end('<!doctype html><html><head><meta charset=utf8><meta name=viewport content="width=device-width,initial-scale=1,viewport-fit=cover"></head><body>' + fs.readFileSync(path.join(ROOT, 'artifact.html'), 'utf8') + '</body></html>');
        return;
      }
      if (p.charAt(p.length - 1) === '/') p += 'index.html';
      const file = path.join(ROOT, path.normalize(p));
      if (file.indexOf(ROOT) !== 0 || !fs.existsSync(file) || fs.statSync(file).isDirectory()) { res.writeHead(404); res.end('absent'); return; }
      res.writeHead(200, { 'Content-Type': TYPES[path.extname(file)] || 'application/octet-stream', 'Cache-Control': 'no-store' });
      fs.createReadStream(file).pipe(res);
    });
    srv.listen(0, '127.0.0.1', function () { resolve({ srv: srv, url: 'http://127.0.0.1:' + srv.address().port + '/' }); });
  });
}

// ---------- Le coach, hors navigateur : pour préparer un document à une date donnée (séances « comme prévu »)
function profile(over) {
  return Object.assign({ E: { squat: 170, bench: 115, deadlift: 175 }, sex: 'M', level: 'intermediate', phase: 'deficit', tpl: 5, inc: 2.5,
    equipment: [], pullupsWeighted: false, priority: 'auto', bodyweight: 82.3, classLimit: 83, start: '2026-12-07', certainty: 'known' }, over || {});
}
function playSession(doc, day, date) {
  if (!C.startSession(doc, day, date, 0)) return;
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
      if (it.top && it.top.state === 'todo') { C.input(doc, day, { t: 'top', key: it.key, status: 'as_planned' }); acted = true; break; }
      if (it.bo && !it.bo.locked) {
        const r = it.bo.rows.filter(function (x) { return x.state === 'todo'; })[0];
        if (r) { C.input(doc, day, { t: 'bo', key: it.key, k: r.k, s: 'ok' }); acted = true; break; }
      }
      let hit = null;
      it.groups.forEach(function (g) { const r = g.rows.filter(function (x) { return x.state === 'todo'; })[0]; if (r && !hit) hit = { g: g, r: r }; });
      if (hit) { C.input(doc, day, { t: 'set', key: it.key, li: hit.g.li, k: hit.r.k, s: 'ok' }); acted = true; break; }
      if (it.opener && it.opener.state === 'todo') { C.input(doc, day, { t: 'opener', key: it.key, made: true, rpe: 7.5 }); acted = true; break; }
      if (it.mock && it.mock.next && !(doc.week.sessions[day].items[it.key] || {}).mockEnd) {
        C.input(doc, day, { t: 'mock', key: it.key, attempts: it.mock.done.concat([{ load: it.mock.next.load, made: true, rpe: it.mock.done.length ? 9 : 8 }]) }); acted = true; break;
      }
    }
    if (acted) continue;
    const a = v.acc.filter(function (x) { return x.state === 'todo'; })[0];
    if (!a) break;
    C.input(doc, day, { t: 'acc', accId: a.accId, res: 'done' });
  }
  C.finishSession(doc, day, 0);
}
// Joue toutes les séances, jour après jour, jusqu'à la veille de `until` ; s'arrête avant si `stop(séance du jour)` dit oui
function playUntil(doc, from, until, stop) {
  for (let d = from; d < until; d = C.addDays(d, 1)) {
    C.advance(doc, d);
    const s = C.overview(doc, d).sessions.filter(function (x) { return x.today && x.state === 'todo'; })[0];
    if (!s) continue;
    if (stop && stop(s, d)) return d;
    playSession(doc, s.day, d);
  }
  return until;
}

// ---------- Outils de page
function watch(page, errors) {
  page.on('pageerror', function (e) { errors.push('exception : ' + e.message); });
  page.on('console', function (m) { if (m.type() === 'error' && !/fonts\.(googleapis|gstatic)/.test(m.text() + ' ' + (m.location().url || ''))) errors.push('console : ' + m.text()); });
}
async function setDate(page, iso, hhmm) { await page.clock.setFixedTime(new Date(iso + 'T' + (hhmm || '18:00') + ':00+01:00')); }
// Les gestes du test s'enchaînent plus vite qu'un pouce : l'anti-double-toucher est coupé, sauf là où on le vérifie
async function calm(page) { await page.evaluate(function () { window.PLApp.ui.bounce = 0; }); }
async function reopen(page, iso) { await setDate(page, iso); await page.reload(); await page.waitForSelector('#app > *'); await calm(page); }
async function stored(page) { return page.evaluate(function (k) { const x = JSON.parse(localStorage.getItem(k) || 'null'); return x ? x.doc : null; }, KEY); }
async function inject(page, doc) { await page.evaluate(function (a) { localStorage.setItem(a[0], JSON.stringify({ rev: 1, savedAt: 0, doc: a[1] })); }, [KEY, doc]); }
async function tab(page, name) { await page.click('#tab-' + name); await page.waitForSelector('#page-' + name); }
async function text(page, sel) { return (await page.innerText(sel)).replace(/ /g, ' '); }
async function flat(page, sel) { return (await page.innerText(sel)).replace(/\s+/g, ' ').trim(); }
function clock(sec) { return Math.floor(sec / 60) + ':' + (sec % 60 < 10 ? '0' : '') + (sec % 60); }
// Depuis la séance, retour au tableau de bord (là où sont les onglets)
async function home(page) { if (await page.$('#page-seance')) await page.click('#session-back'); await page.waitForSelector('#page-aujourdhui'); }
let shot = 0;
async function snap(page, name) {
  if (!SHOTS) return;
  fs.mkdirSync(SHOTS, { recursive: true });
  shot++;
  await page.screenshot({ path: path.join(SHOTS, (shot < 10 ? '0' : '') + shot + '-' + name + '.png'), fullPage: false });
}
// Mise en page : rien ne dépasse de l'écran, pas de texte technique à l'affichage, cibles tactiles assez grandes
async function layout(page, name) {
  const r = await page.evaluate(function () {
    const de = document.documentElement, vw = de.clientWidth, wide = [], small = [];
    document.querySelectorAll('#app *, .sheet *').forEach(function (el) {
      const b = el.getBoundingClientRect();
      if (!b.width || !b.height || el.closest('svg')) return;
      if (b.right > vw + 0.5 || b.left < -0.5) wide.push((el.id || el.className || el.tagName) + ' [' + Math.round(b.left) + ' ; ' + Math.round(b.right) + ']');
      if (/^(BUTTON|A|SELECT)$/.test(el.tagName) || (el.tagName === 'INPUT' && el.type !== 'checkbox')) { if (b.height < 36 || b.width < 36) small.push((el.id || el.className) + ' ' + Math.round(b.width) + '×' + Math.round(b.height)); }
    });
    const ids = {}, dup = [];
    document.querySelectorAll('[id]').forEach(function (el) { if (ids[el.id]) dup.push(el.id); ids[el.id] = true; });
    return { sw: de.scrollWidth, vw: vw, wide: wide.slice(0, 6), small: small.slice(0, 6), dup: dup.slice(0, 6), text: document.body.innerText };
  });
  ok(name + ' : pas de défilement horizontal', r.sw <= r.vw, r.sw + ' > ' + r.vw);
  ok(name + ' : rien ne dépasse de l\'écran', !r.wide.length, r.wide);
  ok(name + ' : cibles tactiles d\'au moins 36 px', !r.small.length, r.small);
  ok(name + ' : identifiants uniques', !r.dup.length, r.dup);
  const bad = /undefined|NaN|\[object|\bnull\b|Infinity/.exec(r.text);
  ok(name + ' : aucun texte technique affiché', !bad, bad && r.text.slice(Math.max(0, bad.index - 80), bad.index + 40));
  await snap(page, name.replace(/[^a-z0-9]+/gi, '-').toLowerCase());
  return r.text;
}
// Fait la séance ouverte : une coche par série, depuis la barre du bas (« faite, au RPE prévu »)
async function doSession(page) {
  await calm(page);
  let last = null, same = 0;
  for (let guard = 0; guard < 400; guard++) {
    if (!(await page.$('#dock-ok'))) break;
    const cur = (await flat(page, '#dock-next')) + ' | ' + (await flat(page, '#session-count'));
    same = cur === last ? same + 1 : 0;
    if (same > 2) break;
    last = cur;
    await page.click('#dock-ok');
  }
}
async function openCard(page, i) { if (await page.$('#card-' + i + '.closed')) await page.click('#ex-' + i); }
async function finishSession(page) {
  await page.click('#finish-session');
  if (await page.$('#sheet-yes')) await page.click('#sheet-yes');
  await page.waitForSelector('#summary-ok');
  const t = await text(page, '.sheet');
  await page.click('#summary-ok');
  return t;
}

(async function main() {
  const web = await serve();
  const browser = await chromium.launch();
  const errors = [];
  const phone = { viewport: { width: 390, height: 844 }, deviceScaleFactor: 1, isMobile: true, hasTouch: true, locale: 'fr-FR', timezoneId: 'Europe/Paris', acceptDownloads: true };
  const fonts = function (ctx) { return ctx.route(/fonts\.(googleapis|gstatic)\.com/, function (route) { route.fulfill({ status: 200, contentType: 'text/css', body: '' }); }); };
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'coach-pl-'));
  try {
    // =================================================================================================
    // A. Un athlète s'inscrit et s'entraîne
    // =================================================================================================
    const ctx = await browser.newContext(phone);
    await fonts(ctx);
    await ctx.addInitScript(function () {
      window.__vib = []; window.__ac = []; window.__osc = 0;
      try { Object.defineProperty(navigator, 'vibrate', { configurable: true, value: function (p) { window.__vib.push(p); return true; } }); } catch (e) { /* pas de vibreur à observer */ }
      const AC = window.AudioContext;
      if (AC) window.AudioContext = class extends AC { constructor() { super(); window.__ac.push(this); } createOscillator() { window.__osc++; return super.createOscillator(); } };
    });
    const page = await ctx.newPage();
    watch(page, errors);
    await setDate(page, '2026-12-07');
    await page.goto(web.url);
    await page.waitForSelector('#onboarding');

    // ---- A1. Inscription en 4 étapes
    ok('A1 Continuer est inactif sans les trois max', await page.isDisabled('#onb-next'));
    await page.fill('#onb-squat', '170');
    await page.fill('#onb-bench', '115');
    ok('A1 toujours inactif avec deux max', await page.isDisabled('#onb-next'));
    await page.click('#onb-est-deadlift');
    await page.fill('#est-load', '150');
    await page.click('#est-reps-5');
    await page.click('#est-rpe-8');
    has('A1 estimation depuis une série', await text(page, '#est-out'), 'Max estimé : ' + fr(Math.round(C.estimate(150, 5, 8) * 10) / 10));
    await layout(page, 'A1 feuille estimation');
    await page.click('#est-use');
    ok('A1 l\'estimation remplit le champ', (await page.inputValue('#onb-deadlift')) === fr(Math.round(C.estimate(150, 5, 8) * 2) / 2), await page.inputValue('#onb-deadlift'));
    await page.fill('#onb-deadlift', '175');
    ok('A1 Continuer devient actif', !(await page.isDisabled('#onb-next')));
    await page.evaluate(function () { window.scrollTo(0, 0); });
    ok('A1 Continuer reste à l\'écran sans faire défiler', await page.evaluate(function () { const r = document.getElementById('onb-next').getBoundingClientRect(); return r.top >= 0 && r.bottom <= window.innerHeight && document.documentElement.scrollHeight > window.innerHeight; }));
    await layout(page, 'A1 inscription max');
    await page.click('#onb-next');
    await page.click('#onb-sex-M');
    ok('A1 étape 2 : poids obligatoire', await page.isDisabled('#onb-next'));
    await page.fill('#onb-bw', '82,3');
    await page.click('#onb-level-intermediate');
    await layout(page, 'A1 inscription athlete');
    await page.click('#onb-next');
    await page.click('#onb-tpl-5');
    await page.click('#onb-phase-deficit');
    await page.click('#onb-inc-2_5');
    await layout(page, 'A1 inscription entrainement');
    await page.click('#onb-next');
    await page.click('#onb-start-this');
    await layout(page, 'A1 inscription depart');
    await page.click('#onb-next');
    await page.waitForSelector('#page-aujourdhui');
    let doc = await stored(page);
    ok('A1 document créé et enregistré', !!doc && doc.start === '2026-12-07' && doc.profile.tpl === 5 && doc.profile.classLimit === 83 && doc.E0.squat === 170, doc && [doc.start, doc.profile]);
    ok('A1 pesée du jour enregistrée', doc.weighIns.length === 1 && doc.weighIns[0].kg === 82.3);

    // Référence : le même athlète créé par le coach hors navigateur
    const ref = C.create(profile());
    C.logWeight(ref, '2026-12-07', 82.3);
    C.advance(ref, '2026-12-07');
    C.startSession(ref, 'Lun', '2026-12-07', 0);
    const refV = C.sessionCalc(ref, 'Lun').view;

    // ---- A2. Aujourd'hui : la séance du jour
    let t = await layout(page, 'A2 aujourdhui');
    has('A2 séance du jour affichée', await text(page, '#focus-session'), 'SÉANCE DU JOUR');
    has('A2 premier exercice et sa charge', await text(page, '#focus-session'), refV.items[0].name);
    has('A2 charge du premier top set', await text(page, '#focus-session'), fr(refV.items[0].top.line.load) + ' kg');
    has('A2 bloc affiché', await text(page, '#today-head'), 'accumulation');
    has('A2 semaine affichée', await text(page, '#today-head'), 'semaine 1 sur 3');
    has('A2 max estimés', await text(page, '#e1rm-card'), '170,0');

    // ---- A3. Séance du lundi : une coche par série, et le chrono de repos part tout seul
    await page.click('#start-session');
    await page.waitForSelector('#page-seance');
    const it0 = refV.items[0], nW = it0.warmup.length;
    has('A3 charge du top set', await text(page, '#x0-topset'), fr(it0.top.line.load));
    ok('A3 aucune réponse présélectionnée', (await page.$$('#x0-topset .valid button[aria-pressed="true"]')).length === 0);
    ok('A3 back-offs verrouillées avant le top set', (await page.$$('#card-0 .set.locked')).length === it0.bo.rows.length);
    has('A3 échauffement affiché', await text(page, '#card-0 .warm'), 'barre × 8');
    has('A3 barre du bas : la première série à faire', await flat(page, '#dock-what'), it0.name + ' · Échauffement 1/' + nW);
    has('A3 barre du bas : ce qu\'il y a à faire', await flat(page, '#dock-load'), 'Barre × 8');
    ok('A3 pas de chrono avant la première coche', await page.$('#rest') === null);
    ok('A3 ouvrir la séance ne la commence pas', ((await stored(page)).week.sessions.Lun || { state: 'todo' }).state === 'todo');
    await layout(page, 'A3 seance debut');
    await page.click('#checkin-3');
    // Première coche : la série est faite, la séance commence, le chrono part pour le repos prescrit après elle
    const T0 = new Date('2026-12-07T18:00:00+01:00').getTime();
    const at = async function (sec) { await page.clock.setFixedTime(new Date(T0 + sec * 1000)); await page.waitForTimeout(350); };
    await page.click('#dock-ok');
    doc = await stored(page);
    ok('A3 la première coche commence la séance', doc.week.sessions.Lun.state === 'active' && doc.week.sessions.Lun.startedAt === T0, doc.week.sessions.Lun);
    ok('A3 palier d\'échauffement coché', (await page.getAttribute('#x0-warm-0', 'aria-pressed')) === 'true');
    has('A3 chrono lancé, au repos prescrit', await flat(page, '#rest'), 'Repos ' + clock(it0.warmup[0].rest));
    has('A3 barre du bas : la série suivante', await flat(page, '#dock-what'), 'Échauffement 2/' + nW);
    has('A3 barre du bas : sa charge', await flat(page, '#dock-load'), fr(it0.warmup[1].load) + ' kg × ' + it0.warmup[1].reps);
    const snd = await page.evaluate(function () { return { n: window.__ac.length, state: window.__ac[0] ? window.__ac[0].state : null, osc: window.__osc }; });
    ok('A3 fin de repos : deux bips programmés dès la coche', snd.n === 1 && (snd.state !== 'running' || snd.osc >= 2), snd);
    ok('A3 la coche fait vibrer le téléphone', (await page.evaluate(function () { return window.__vib.length; })) === 1);
    await layout(page, 'A3 chrono de repos');
    await at(20);
    ok('A3 le chrono décompte', (await flat(page, '#rest-time')) === clock(it0.warmup[0].rest - 20), await flat(page, '#rest-time'));
    await page.click('#rest-plus');
    ok('A3 quinze secondes de plus', (await flat(page, '#rest-time')) === clock(it0.warmup[0].rest - 5), await flat(page, '#rest-time'));
    await page.click('#rest-minus');
    ok('A3 quinze secondes de moins', (await flat(page, '#rest-time')) === clock(it0.warmup[0].rest - 20), await flat(page, '#rest-time'));
    await at(it0.warmup[0].rest + 1);
    has('A3 repos terminé : le chrono le dit et compte le dépassement', await flat(page, '#rest'), 'Repos terminé +0:01');
    ok('A3 repos terminé : la barre change de couleur', await page.$('#rest.over') !== null);
    ok('A3 repos terminé : vibration', JSON.stringify(await page.evaluate(function () { return window.__vib[window.__vib.length - 1]; })) === '[220,120,220]');
    await layout(page, 'A3 repos termine');
    // Deuxième palier, puis la page est rechargée en plein repos : le chrono et la séance reprennent où ils en étaient
    await page.click('#dock-ok');
    await at(it0.warmup[0].rest + 26);
    await page.reload();
    await page.waitForSelector('#page-seance');
    ok('A3 chrono gardé après rechargement', (await flat(page, '#rest-time')) === clock(it0.warmup[1].rest - 25), await flat(page, '#rest-time'));
    has('A3 la barre du bas reprend à la bonne série', await flat(page, '#dock-what'), 'Échauffement 3/' + nW);
    // Deux touchers coup sur coup ne cochent qu'une série
    await page.evaluate(function () { document.getElementById('dock-ok').click(); document.getElementById('dock-ok').click(); });
    ok('A3 deux touchers coup sur coup : une seule série cochée', (await page.$$('#card-0 .warm button[aria-pressed="true"]')).length === 3);
    await calm(page);
    for (let k = 3; k < nW; k++) await page.click('#dock-ok');
    has('A3 après l\'échauffement : le top set, sa charge, son RPE', await flat(page, '#dock-next'), 'Top set ' + fr(it0.top.line.load) + ' kg × ' + it0.top.line.reps + ' RPE ' + fr(it0.top.line.rpe));
    has('A3 disques à charger, par côté', await flat(page, '#dock-plates'), 'Par côté : 25');
    has('A3 repos avant le top set', await flat(page, '#rest'), 'Repos ' + clock(it0.warmup[nW - 1].rest));
    await layout(page, 'A3 avant le top set');
    // La coche du top set : fait, au RPE prévu
    await page.click('#dock-ok');
    has('A3 e1RM confirmé', await text(page, '#x0-result'), 'confirmé : 170,0 kg');
    ok('A3 top set coché « comme prévu »', (await page.getAttribute('#x0-top-as_planned', 'aria-pressed')) === 'true');
    ok('A3 back-offs débloquées', (await page.$$('#card-0 .set.todo')).length === it0.bo.rows.length);
    has('A3 repos après le top set', await flat(page, '#rest'), 'Repos ' + clock(it0.top.rest));
    has('A3 barre du bas : première back-off', await flat(page, '#dock-what'), 'Back-off 1/' + it0.bo.rows.length);
    await layout(page, 'A3 top set valide');
    // Annuler arrête le chrono ; la coche de la carte fait la même chose que celle de la barre du bas
    await page.click('#x0-top-undo');
    ok('A3 validation annulée : plus de chrono', await page.$('#rest') === null && (await page.$$('#x0-topset .valid button[aria-pressed="true"]')).length === 0);
    await page.click('#x0-top-as_planned');
    has('A3 coche dans la carte : le chrono repart', await flat(page, '#rest'), 'Repos ' + clock(it0.top.rest));
    await page.click('#rest-skip');
    ok('A3 chrono arrêté à la main', await page.$('#rest') === null);
    await page.click('#x0-bo-0-ok');
    ok('A3 back-off cochée dans la liste', await page.$('#x0-bo-0.done') !== null);
    has('A3 son repos', await flat(page, '#rest'), 'Repos ' + clock(it0.bo.rows[0].rest));
    await doSession(page);
    const total = refV.total;
    has('A3 toutes les séries cochées', await text(page, '#session-count'), total + ' / ' + total);
    ok('A3 plus rien à cocher : la barre du bas propose de terminer', await page.$('#dock-ok') === null && await page.$('#dock #finish-session') !== null);
    ok('A3 pas de repos après la dernière série', await page.$('#rest') === null);
    // Renforcement : une pastille par série ; la dernière cochée se décoche
    const aL = refV.acc[refV.acc.length - 1], aLast = 'acc-' + aL.accId + '-s' + (aL.sets - 1);
    ok('A3 pastilles du renforcement cochées', (await page.$$('#acc-card .acc-sets .n[aria-pressed="true"]')).length === refV.acc.reduce(function (n, a) { return n + a.sets; }, 0));
    await page.click('[id="' + aLast + '"]');
    has('A3 dernière pastille décochée', await text(page, '#session-count'), (total - 1) + ' / ' + total);
    has('A3 la barre du bas la repropose', await flat(page, '#dock-what'), aL.name + ' · Série ' + aL.sets + '/' + aL.sets);
    await at(52 * 60);
    await page.click('[id="' + aLast + '"]');
    has('A3 pastille recochée', await text(page, '#session-count'), total + ' / ' + total);
    await layout(page, 'A3 seance complete');
    let sum = await finishSession(page);
    has('A3 résumé de fin de séance', sum, 'BIEN JOUÉ');
    has('A3 durée réelle de la séance', sum, '52 min · ' + total + ' séries');
    doc = await stored(page);
    ok('A3 séance au journal', doc.log.length === 1 && doc.log[0].day === 'Lun' && doc.log[0].work > 0, doc.log.length);
    ok('A3 le journal a toutes les séries', doc.log[0].sets.length >= refV.items.length);
    ok('A3 durée au journal, et rythme de l\'athlète appris', doc.log[0].minutes === 52 && doc.pace < 1 && doc.pace > 0.95, [doc.log[0].minutes, doc.pace]);

    // ---- A4. Après la séance
    await page.waitForSelector('#done-today');
    t = await layout(page, 'A4 aujourdhui apres seance');
    has('A4 séance du jour faite', t, 'Séance du jour faite');
    ok('A4 lundi coché dans la semaine', await page.$('#strip-Lun.done') !== null);
    has('A4 prochaine séance proposée', await text(page, '#focus-session'), 'PROCHAINE SÉANCE · MARDI');
    await page.click('#start-session');
    await page.waitForSelector('#page-seance');
    has('A4 séance d\'un autre jour : la page le dit', await text(page, '#session-when'), 'Séance prévue mardi');
    await layout(page, 'A4 seance du lendemain');
    await home(page);
    ok('A4 l\'ouvrir ne l\'a pas commencée', ((await stored(page)).week.sessions.Mar || { state: 'todo' }).state === 'todo');
    await page.click('#strip-Lun');
    has('A4 détail de la séance faite', await text(page, '.sheet'), 'comme prévu');
    await layout(page, 'A4 feuille seance faite');
    await page.click('#sheet-close');

    // ---- A5. Les autres pages
    await tab(page, 'programme');
    t = await layout(page, 'A5 programme');
    has('A5 semaine en cours ouverte', await text(page, '#wk-0'), 'cette semaine');
    has('A5 la séance faite y figure', await text(page, '#wk-0'), 'Lundi · faite');
    ok('A5 une séance à faire s\'ouvre depuis le programme, pas une séance faite', await page.$('#plan-open-Mar') !== null && await page.$('#plan-open-Lun') === null);
    await page.click('#plan-open-Mar');
    await page.waitForSelector('#page-seance');
    has('A5 la séance de mardi s\'ouvre', await text(page, '.top h1'), 'Mardi');
    await home(page);
    await tab(page, 'programme');
    await page.click('#wk-btn-1');
    has('A5 semaine suivante : charges indicatives', await text(page, '#wk-1'), 'Charges indicatives');
    await layout(page, 'A5 programme semaine suivante');
    await page.click('#wk-btn-2');
    await page.click('#cal-busy-2');
    doc = await stored(page);
    ok('A5 semaine chargée notée au calendrier', doc.calendar.length === 1 && doc.calendar[0].kind === 'busy', doc.calendar);
    ok('A5 plan toujours valide après le calendrier', C.validate(doc).errors.length === 0, C.validate(doc).errors);
    await tab(page, 'progression');
    t = await layout(page, 'A5 progression');
    has('A5 total estimé', t, '460,0');
    has('A5 catégorie visée', t, '−83 kg');
    await tab(page, 'historique');
    await layout(page, 'A5 historique');
    has('A5 durée de la séance sur sa ligne', await text(page, '#hist-btn-0'), '52 min');
    await page.click('#hist-btn-0');
    has('A5 détail d\'une séance', await text(page, '#hist-0'), 'back-offs');
    await page.click('#hist-tab-events');
    await layout(page, 'A5 historique bilans');
    await tab(page, 'profil');
    t = await layout(page, 'A5 profil');
    has('A5 plan vérifié', t, 'plan vérifié');
    const hint0 = await text(page, '#rest-hint');
    await page.click('#restlen-long');
    doc = await stored(page);
    ok('A5 repos longs enregistrés, et expliqués', doc.profile.rest === 'long' && (await page.getAttribute('#restlen-long', 'aria-pressed')) === 'true' && (await text(page, '#rest-hint')) !== hint0, [doc.profile.rest, await text(page, '#rest-hint')]);
    await page.locator('#rest-vibrate').uncheck();
    await page.locator('#rest-sound').uncheck();
    doc = await stored(page);
    ok('A5 son et vibration coupés', doc.profile.vibrate === false && doc.profile.sound === false, doc.profile);
    await layout(page, 'A5 profil repos');
    await page.locator('#rest-vibrate').check();
    await page.locator('#rest-sound').check();
    await page.click('#restlen-normal');
    doc = await stored(page);
    ok('A5 réglages des repos remis', doc.profile.rest === 'normal' && doc.profile.vibrate === true && doc.profile.sound === true, doc.profile);

    // ---- A6. Rechargement : tout est gardé
    await reopen(page, '2026-12-07');
    ok('A6 la page ouverte est gardée', await page.$('#page-profil') !== null);
    await tab(page, 'aujourdhui');
    await page.waitForSelector('#done-today');
    ok('A6 état gardé après rechargement', (await stored(page)).log.length === 1);

    // ---- A7. Mardi : l'app s'ouvre sur la séance du jour ; une séance avec des écarts
    await reopen(page, '2026-12-08');
    ok('A7 l\'app s\'ouvre directement sur la séance du jour', await page.$('#page-seance') !== null);
    has('A7 celle de mardi', await text(page, '.top h1'), 'Mardi');
    ok('A7 séance du jour : pas de mention d\'un autre jour', await page.$('#session-when') === null);
    await layout(page, 'A7 ouverture sur la seance');
    // La pesée du matin se saisit là, sans commencer la séance
    await page.locator('#weigh-input').fill('82,1');
    await page.locator('#weigh-input').blur();
    doc = await stored(page);
    ok('A7 pesée saisie depuis la séance', doc.weighIns.some(function (w) { return w.date === '2026-12-08' && w.kg === 82.1; }) && (doc.week.sessions.Mar || { state: 'todo' }).state === 'todo', doc.weighIns);
    // Le tableau de bord reste à un geste, et ramène à la séance
    await home(page);
    has('A7 tableau de bord : séance du jour', await text(page, '#focus-session'), 'SÉANCE DU JOUR');
    await layout(page, 'A7 tableau de bord avant la seance');
    await page.click('#start-session');
    await page.waitForSelector('#page-seance');
    await page.click('#checkin-2');
    await layout(page, 'A7 forme basse');
    await page.click('#checkin-2');                                   // retire la note
    await page.click('#trim-open');
    await layout(page, 'A7 feuille manque de temps');
    await page.click('.sheet .chip');
    await page.waitForSelector('#trim-banner');
    await layout(page, 'A7 seance raccourcie');
    await page.click('#trim-off');
    await page.click('#x0-load-edit');
    await page.click('#x0-load-minus');
    has('A7 charge changée à la main', await text(page, '#x0-topset'), 'Charge choisie par toi');
    await page.click('#x0-load-reset');
    await page.click('#x0-top-easier');
    await page.click('#x0-gap-2');
    has('A7 top set plus facile : e1RM en hausse', await text(page, '#x0-result'), '→');
    ok('A7 hausse affichée en vert', await page.$('#x0-result .delta.up') !== null);
    has('A7 back-offs recalculées', await text(page, '#card-0'), 'recalculées plus lourdes');
    await layout(page, 'A7 top set plus facile');
    await page.click('#x0-bo-0-more');
    await layout(page, 'A7 feuille autre reponse');
    await page.click('#more-harder');
    has('A7 back-off notée plus dure', await text(page, '#x0-bo-0'), 'dure');
    await page.click('#x0-bo-0-undo');
    ok('A7 back-off annulée', await page.$('#x0-bo-0.todo') !== null);
    await page.click('#x0-top-undo');
    ok('A7 validation annulée', (await page.$$('#x0-topset .valid button[aria-pressed="true"]')).length === 0);
    await page.click('#x0-top-failed');
    await page.click('#x0-reps-3');
    const tueLift = C.sessionCalc(await stored(page), 'Mar').view.items[0].lift;
    await page.click('#x0-stick-' + Object.keys(P.WEAK_POINTS[tueLift])[0]);
    has('A7 top set raté : back-off facultative', await text(page, '#card-0'), 'facultative');
    await page.click('#x0-bo-stop');
    await layout(page, 'A7 top set rate');
    // Douleur pendant l'exercice
    await page.click('#x0-pain');
    await page.click('#pain-score-5');
    await layout(page, 'A7 feuille douleur');
    await page.click('#pain-ok');
    has('A7 exercice arrêté pour douleur', await text(page, '#card-0'), 'Douleur 5/10');
    // Renforcement : d'autres reps que prévu, derrière « ··· »
    const accId = await page.evaluate(function () { const b = document.querySelector('#acc-card button[id$="-more"]'); return b ? b.id.replace(/-more$/, '') : null; });
    if (ok('A7 renforcement présent', !!accId)) {
      await page.click('[id="' + accId + '-more"]');
      await layout(page, 'A7 feuille renforcement');
      await page.click('#more-reps');
      await page.click('[id="' + accId + '-r0-minus"]');
      await layout(page, 'A7 renforcement reps');
      await page.click('[id="' + accId + '-detail-ok"]');
      has('A7 renforcement validé avec ses reps', await text(page, '[id="' + accId + '"]'), 'Fait :');
    }
    // Depuis la barre du bas : une série pas faite, derrière « ··· »
    if (await page.$('#dock-more')) {
      const before = await flat(page, '#dock-what');
      await page.click('#dock-more');
      await layout(page, 'A7 feuille autre reponse depuis la barre');
      await page.click((await page.$('#more-skip')) ? '#more-skip' : '#more-cancel');
      ok('A7 série passée depuis la barre du bas : la suivante est proposée', !(await page.$('#dock-what')) || (await flat(page, '#dock-what')) !== before, before);
    }
    await doSession(page);
    sum = await finishSession(page);
    has('A7 résumé : douleur signalée', sum, 'le coach allège');
    doc = await stored(page);
    ok('A7 e1RM corrigé à la baisse après l\'échec', doc.log[1].dE[P.LIFTS.indexOf(tueLift)] < 0, doc.log[1].dE);
    ok('A7 douleur suivie', Object.keys(doc.pain).some(function (z) { return doc.pain[z].active; }), doc.pain);

    // ---- A8. Lundi suivant : la semaine s'est fermée toute seule, le bilan attend en tête de la séance du jour
    await reopen(page, '2026-12-14');
    ok('A8 l\'app s\'ouvre sur la séance du lundi', await page.$('#page-seance') !== null);
    t = await layout(page, 'A8 seance et bilan de semaine');
    has('A8 bilan à lire annoncé sur une ligne', await text(page, '#notice-events'), 'Bilan');
    has('A8 semaine 2 en cours', t, 'semaine 2 sur');
    doc = await stored(page);
    ok('A8 la semaine a avancé', doc.w === 1 && doc.eHist.length >= 1, doc.w);
    await page.click('#notice-events');
    has('A8 le bilan de la semaine 1 s\'ouvre en feuille', await text(page, '.sheet'), 'Bilan de la semaine 1');
    has('A8 avec son détail', await text(page, '.sheet'), 'e1RM sur la semaine');
    await layout(page, 'A8 feuille bilan de semaine');
    await page.click('#event-ok');
    ok('A8 bilan lu : sa ligne disparaît', await page.$('#notice-events') === null && (await stored(page)).events.every(function (e) { return e.seen === true; }));

    // ---- A9. Mercredi : deux séances en retard, l'athlète passe à celle du jour
    await reopen(page, '2026-12-16');
    ok('A9 l\'app s\'ouvre sur la séance du jour', await page.$('#page-seance') !== null);
    has('A9 celle de mercredi', await text(page, '.top h1'), 'Mercredi');
    has('A9 séances en retard signalées en tête', await text(page, '#notice-late'), 'lundi et mardi');
    await page.click('#notice-late');
    await page.waitForSelector('#late-do');
    has('A9 le choix : rattraper ou passer', await text(page, '.sheet'), 'lundi et mardi');
    await layout(page, 'A9 feuille seances en retard');
    await page.click('#late-do');
    await page.waitForSelector('#session-when');
    has('A9 rattraper : la séance de lundi s\'ouvre, et le dit', await text(page, '#session-when'), 'Séance de lundi, pas encore faite');
    await layout(page, 'A9 seance en retard');
    await home(page);
    await page.click('#start-session');                               // la séance du jour
    await page.waitForSelector('#page-seance');
    has('A9 retour à la séance du jour', await text(page, '.top h1'), 'Mercredi');
    // Sans avoir tranché, la première coche redemande
    await page.click('#dock-ok');
    await page.waitForSelector('#late-skip');
    await page.click('#late-skip');
    await page.waitForSelector('#page-seance');
    doc = await stored(page);
    ok('A9 lundi et mardi passés, rien de coché', doc.week.sessions.Lun.state === 'skipped' && doc.week.sessions.Mar.state === 'skipped' && (doc.week.sessions.Mer || { state: 'todo' }).state === 'todo', doc.week.sessions);
    ok('A9 plus de séance en retard à trancher', await page.$('#notice-late') === null);
    await layout(page, 'A9 seance avec douleur suivie');
    ok('A9 douleur suivie redemandée', await page.$('#pain-card') !== null);
    await page.click('#pain-card .chip');                              // 0 sur 10
    doc = await stored(page);
    ok('A9 la réponse commence la séance', doc.week.sessions.Mer.state === 'active');
    // Une back-off à la limite : on arrête les back-offs, ou on continue plus léger
    const wi = C.sessionCalc(doc, 'Mer').view.items.filter(function (it) { return it.bo && it.bo.rows.length >= 2 && !it.stopped; })[0].i;
    await openCard(page, wi);
    await page.click('#x' + wi + '-top-as_planned');
    await page.click('#x' + wi + '-bo-0-more');
    await page.click('#more-limit');
    await page.waitForSelector('#x' + wi + '-bo-stopped');
    has('A9 back-offs arrêtées après une série à la limite', await text(page, '#x' + wi + '-bo-stopped'), 'On arrête les back-offs ici');
    await layout(page, 'A9 back-offs arretees');
    await page.click('#x' + wi + '-bo-lighter');
    ok('A9 on peut continuer à −5 %', await page.$('#x' + wi + '-bo-1.todo') !== null && await page.$('#x' + wi + '-bo-stopped') === null);
    await doSession(page);
    await finishSession(page);
    await page.click('#strip-Lun');
    has('A9 une séance passée peut être remise', await text(page, '.sheet'), 'Remettre la séance');
    await page.click('#sheet-close');

    // ---- A10. Trois semaines plus tard : semaine close, puis absence
    await reopen(page, '2027-01-04');
    await page.waitForSelector('#page-seance');
    t = await layout(page, 'A10 retour apres absence');
    has('A10 bilans à lire annoncés en tête de séance, sur une seule ligne', await text(page, '#notice-events'), 'à lire');
    ok('A10 une seule ligne', (await page.$$('#notices .notice')).length === 1);
    doc = await stored(page);
    ok('A10 plan valide au retour', C.validate(doc).errors.length === 0, C.validate(doc).errors);
    ok('A10 e1RM de reprise abaissés', doc.st.E.squat < 170 * 0.96, doc.st.E);
    // Passer la séance sans la commencer, puis la remettre
    await page.click('#skip-session');
    await page.waitForSelector('#page-aujourdhui');
    ok('A10 séance passée d\'un geste', (await stored(page)).week.sessions.Lun.state === 'skipped');
    t = await layout(page, 'A10 tableau de bord au retour');
    has('A10 absence signalée (tableau de bord : les bilans en entier)', t, 'Absence de 2 semaines');
    await page.click('#strip-Lun');
    await page.click('#sheet-unskip');
    ok('A10 séance remise', (await stored(page)).week.sessions.Lun.state === 'todo');
    await tab(page, 'historique');
    await page.click('#hist-tab-events');
    await layout(page, 'A10 bilans');

    // ---- A11. Profil : phase, compétition, max corrigé
    await tab(page, 'profil');
    await page.click('#phase-maintenance');
    doc = await stored(page);
    ok('A11 changement de phase enregistré pour lundi', C.nextPhase(doc) === 'maintenance', doc.timeline);
    has('A11 changement annoncé', await text(page, '#phase-card'), 'Maintien à partir de lundi');
    await page.fill('#comp-date', '2027-04-10');
    await page.dispatchEvent('#comp-date', 'change');
    doc = await stored(page);
    ok('A11 compétition enregistrée', !!doc.comp && doc.comp.date === '2027-04-10', doc.comp);
    ok('A11 plan refait jusqu\'au jour J', doc.plan[doc.plan.length - 1].block === 'COMP' && C.weekIndex(doc, '2027-04-10') === doc.plan.length - 1, doc.plan.map(C.weekShort).join(' '));
    ok('A11 plan valide', C.validate(doc).errors.length === 0, C.validate(doc).errors);
    await layout(page, 'A11 profil competition');
    await tab(page, 'programme');
    t = await layout(page, 'A11 programme preparation');
    has('A11 préparation affichée', t, 'Compétition le samedi 10 avril');
    await tab(page, 'profil');
    await page.fill('#e1rm-squat', '172,5');
    await page.dispatchEvent('#e1rm-squat', 'change');
    doc = await stored(page);
    ok('A11 max corrigé à la main', Math.abs(doc.st.E.squat - 172.5) < 1e-9, doc.st.E);
    await page.click('#comp-cancel');
    await layout(page, 'A11 feuille annuler competition');
    await page.click('#sheet-yes');
    doc = await stored(page);
    ok('A11 compétition annulée', doc.comp === null && C.validate(doc).errors.length === 0);

    // ---- A12. Fichiers : journal, sauvegarde, tout effacer, importer
    let dl = (await Promise.all([page.waitForEvent('download'), page.click('#export-journal')]))[0];
    const jFile = path.join(tmp, 'journal.json');
    await dl.saveAs(jFile);
    const journal = JSON.parse(fs.readFileSync(jFile, 'utf8'));
    ok('A12 journal exporté', dl.suggestedFilename() === 'journal-entrainement.json' && journal.format === 'journal-moteur' && journal.sets.length >= 6 && !!journal.sets[0].date && journal.sets[0].week === 1,
      [dl.suggestedFilename(), journal.format, journal.sets.length, journal.sets[0]]);
    dl = (await Promise.all([page.waitForEvent('download'), page.click('#export-backup')]))[0];
    const bFile = path.join(tmp, 'sauvegarde.json');
    await dl.saveAs(bFile);
    const before = await stored(page);
    await page.click('#reset-all');
    await layout(page, 'A12 feuille tout effacer');
    await page.click('#sheet-yes');
    await page.waitForSelector('#onboarding');
    ok('A12 tout est effacé', (await stored(page)) === null);
    await page.click('#onb-import');
    await page.setInputFiles('#import-file', bFile);
    await page.waitForSelector('#page-aujourdhui');
    doc = await stored(page);
    ok('A12 sauvegarde importée à l\'identique', JSON.stringify(doc) === JSON.stringify(before));

    // ---- A13. Thème sombre
    await page.emulateMedia({ colorScheme: 'dark' });
    ok('A13 thème sombre', (await page.evaluate(function () { return getComputedStyle(document.body).backgroundColor; })) === 'rgb(17, 19, 21)');
    await layout(page, 'A13 aujourdhui sombre');
    if (await page.$('#start-session')) { await page.click('#start-session'); await page.waitForSelector('#page-seance'); await layout(page, 'A13 seance sombre'); await home(page); }
    await tab(page, 'progression');
    await layout(page, 'A13 progression sombre');
    await page.emulateMedia({ colorScheme: 'light' });
    await ctx.close();

    // =================================================================================================
    // B. Préparation d'une compétition : mock meet, ouvertures, jour J (document préparé par le coach)
    // =================================================================================================
    const ctxB = await browser.newContext(phone);
    await fonts(ctxB);
    const pb = await ctxB.newPage();
    watch(pb, errors);
    const comp = '2027-02-27';                                        // samedi de la 12e semaine
    const d2 = C.create(profile({ comp: comp }));
    const isMock = function (s) { return s.items.some(function (it) { return it.lines[0].kind === 'mock'; }); };
    const isOpener = function (s) { return s.items.some(function (it) { return it.lines[0].kind === 'opener'; }); };
    let day = playUntil(d2, '2026-12-07', comp, function (s) { return isMock(s); });
    ok('B0 le coach arrive au mock meet', day < comp, day);
    await setDate(pb, day);
    await pb.goto(web.url);
    await inject(pb, d2);
    await reopen(pb, day);

    // ---- B1. Mock meet
    await pb.waitForSelector('#page-seance');
    has('B1 l\'app s\'ouvre sur le mock meet', await text(pb, '#page-seance'), 'Mock meet');
    await layout(pb, 'B1 mock meet');
    const mv = C.sessionCalc(await stored(pb), C.dayName(d2, day)).view;
    const mi = mv.items.filter(function (it) { return it.mock; })[0];
    await openCard(pb, mi.i);
    has('B1 ouverture prévue', await text(pb, '#mock-' + mi.i + '-next'), fr(mi.mock.next.load));
    // Depuis la barre du bas : l'échauffement se passe d'un geste, puis l'essai réussi demande son RPE
    if (mv.steps[0].kind === 'warmup' && mv.steps[0].i === mi.i) {
      await pb.click('#dock-more');
      await pb.click('#more-step');
      has('B1 un palier passé : le suivant', await flat(pb, '#dock-what'), 'Échauffement 2/');
      ok('B1 passer un palier ne lance pas le chrono', await pb.$('#rest') === null);
      await pb.click('#dock-more');
      await layout(pb, 'B1 feuille passer l echauffement');
      await pb.click('#more-all');
    }
    has('B1 barre du bas : premier essai', await flat(pb, '#dock-next'), 'Essai 1 ' + fr(mi.mock.next.load) + ' kg');
    has('B1 barre du bas : réussi ou raté', await flat(pb, '#dock-next'), 'Raté');
    await pb.click('#dock-ok');
    await layout(pb, 'B1 mock rpe');
    await pb.click('[id="mock-' + mi.i + '-rpe-8"]');
    let after = C.sessionCalc(await stored(pb), C.dayName(d2, day)).view.items[mi.i].mock;
    ok('B1 premier essai enregistré', after.done.length === 1 && !!after.next, after);
    has('B1 repos entre deux essais : long, comme en compétition', await flat(pb, '#rest'), 'Repos ' + clock(after.rest));
    ok('B1 dix minutes aux réglages de départ', after.rest === 600, after.rest);
    has('B1 deuxième essai calculé', await text(pb, '#mock-' + mi.i + '-next'), fr(after.next.load));
    await pb.click('#mock-' + mi.i + '-made');
    await pb.click('[id="mock-' + mi.i + '-rpe-9"]');
    await layout(pb, 'B1 mock deux essais');
    await pb.click('#mock-' + mi.i + '-undo');
    ok('B1 dernier essai annulé', C.sessionCalc(await stored(pb), C.dayName(d2, day)).view.items[mi.i].mock.done.length === 1);
    await pb.click('#mock-' + mi.i + '-end');
    has('B1 lift arrêté', await text(pb, '#card-' + mi.i), 'Lift arrêté ici');

    // ---- B2. Ouvertures (semaine d'affûtage)
    playSession(d2, C.dayName(d2, day), day);
    day = playUntil(d2, C.addDays(day, 1), comp, function (s) { return isOpener(s); });
    ok('B2 le coach arrive aux ouvertures', day < comp, day);
    await inject(pb, d2);
    await reopen(pb, day);
    await pb.waitForSelector('#page-seance');
    ok('B2 le chrono du mock meet ne suit pas dans une autre séance', await pb.$('#rest') === null);
    const ov = C.sessionCalc(await stored(pb), C.dayName(d2, day)).view;
    const oi = ov.items.filter(function (it) { return it.opener; })[0];
    await openCard(pb, oi.i);
    await layout(pb, 'B2 ouverture');
    await pb.click('#x' + oi.i + '-opener-made');
    await pb.click('[id="x' + oi.i + '-opener-rpe-7_5"]');
    has('B2 ouverture confirmée', await text(pb, '#x' + oi.i + '-opener'), 'Ouverture confirmée');
    await pb.click('[id="x' + oi.i + '-opener-rpe-9"]');
    has('B2 ouverture abaissée si trop dure', await text(pb, '#x' + oi.i + '-opener'), 'Ouverture abaissée');
    await layout(pb, 'B2 ouverture abaissee');
    await pb.click('[id="x' + oi.i + '-opener-rpe-7_5"]');

    // ---- B3. Jour J
    playSession(d2, C.dayName(d2, day), day);
    playUntil(d2, C.addDays(day, 1), comp);
    C.advance(d2, comp);
    await inject(pb, d2);
    await reopen(pb, comp);
    ok('B3 le jour J, l\'app s\'ouvre sur la compétition', (await pb.waitForSelector('#meet-card-squat', { timeout: 5000 }).catch(function () { return null; })) !== null);
    await home(pb);
    t = await layout(pb, 'B3 aujourdhui jour J');
    has('B3 jour de compétition annoncé', t, 'Jour de compétition');
    await pb.click('#start-session');
    await pb.waitForSelector('#meet-card-squat');
    await pb.fill('#meet-time-squat', '10:00');
    await pb.dispatchEvent('#meet-time-squat', 'change');
    has('B3 échauffement minuté', await text(pb, '#meet-card-squat'), 'min');
    await layout(pb, 'B3 jour J echauffement');
    for (const l of P.LIFTS) {
      for (let k = 0; k < 3; k++) {
        if (!(await pb.$('#meet-' + l + '-made'))) break;
        await pb.click('#meet-' + l + '-made');
        await pb.click('[id="meet-' + l + '-rpe-' + ['8', '9', '9_5'][k] + '"]');
      }
    }
    t = await layout(pb, 'B3 jour J total');
    const md = C.sessionCalc(await stored(pb), 'Sam').view;
    ok('B3 neuf essais enregistrés', md.resolved === 9 && md.meetTotal > 0, md.resolved);
    has('B3 total affiché', await text(pb, '#meet-total'), fr(md.meetTotal));
    await pb.click('#finish-session');
    await pb.waitForSelector('#summary-ok');
    await pb.click('#summary-ok');
    const d3 = await stored(pb);
    ok('B3 résultat au journal', d3.log[d3.log.length - 1].special === 'meet' && d3.log[d3.log.length - 1].meetTotal === md.meetTotal);
    // Le lundi suivant : retour aux cycles
    await reopen(pb, C.addDays(comp, 2));
    t = await layout(pb, 'B3 apres la competition');
    await home(pb);
    await layout(pb, 'B3 tableau de bord apres la competition');
    const d4 = await stored(pb);
    ok('B3 après la compétition : nouveau cycle, plan valide', d4.comp === null && C.validate(d4).errors.length === 0 && d4.plan[d4.w].block !== 'COMP', d4.plan.slice(d4.w, d4.w + 4).map(C.weekShort));
    await ctxB.close();

    // =================================================================================================
    // C. Une année d'entraînement préparée par le coach : les pages tiennent la longueur
    // =================================================================================================
    const ctxC = await browser.newContext(phone);
    await fonts(ctxC);
    const pc = await ctxC.newPage();
    watch(pc, errors);
    const d5 = C.create(profile({ phase: 'maintenance' }));
    for (let i = 0; i < 300; i += 2) C.logWeight(d5, C.addDays('2026-12-07', i), 82.3 - i * 0.004);
    playUntil(d5, '2026-12-07', '2027-10-04');
    C.advance(d5, '2027-10-04');
    await setDate(pc, '2027-10-04');
    await pc.goto(web.url);
    await inject(pc, d5);
    await reopen(pc, '2027-10-04');
    if (ok('C l\'app s\'ouvre sur la séance du jour', await pc.$('#page-seance') !== null)) await layout(pc, 'C seance apres 10 mois');
    await home(pc);
    t = await layout(pc, 'C aujourdhui apres 10 mois');
    // Tableau de bord : ce qui se fait d'abord (séance, pesée), puis un seul bilan en entier, les autres derrière une ligne
    ok('C un seul bilan en entier, les autres derrière une ligne', (await pc.$$('#page-aujourdhui .card.event')).length === 1 && await pc.$('#events-more') !== null);
    ok('C la pesée et les max passent avant les bilans', await pc.evaluate(function () {
      const ev = document.querySelector('#page-aujourdhui .card.event'), after = function (id) { return !!(document.getElementById(id).compareDocumentPosition(ev) & Node.DOCUMENT_POSITION_FOLLOWING); };
      return after('weigh-card') && after('e1rm-card') && after('week-strip');
    }));
    await pc.click('#events-more');
    ok('C la feuille montre les trois bilans suivants', (await pc.$$('.sheet .event')).length === 3);
    await layout(pc, 'C feuille bilans a lire');
    await pc.click('#event-ok');
    ok('C bilans lus : il ne reste que le plus récent', await pc.$('#events-more') === null && (await stored(pc)).events.filter(function (e) { return !e.seen; }).length === 1);
    await tab(pc, 'programme');
    await layout(pc, 'C programme');
    await pc.click('#plan-past');
    await layout(pc, 'C programme semaines passees');
    await tab(pc, 'progression');
    t = await layout(pc, 'C progression');
    has('C le coach a appris quelque chose', t, 'Ce que le coach a appris');
    ok('C courbe de progression tracée', (await pc.$$('#page-progression .chart polyline')).length >= 4);
    await tab(pc, 'historique');
    await layout(pc, 'C historique');
    await pc.click('#hist-more');
    await pc.click('#hist-tab-events');
    t = await layout(pc, 'C bilans');
    has('C bilans de cycle', t, 'Bilan du cycle');
    await tab(pc, 'profil');
    await layout(pc, 'C profil');
    // Écran étroit (320 px) et écran large (tablette)
    await pc.setViewportSize({ width: 320, height: 640 });
    await tab(pc, 'aujourdhui');
    await layout(pc, 'C aujourdhui 320');
    await pc.click('#start-session');
    if (ok('C séance ouverte sur écran étroit', (await pc.waitForSelector('#page-seance', { timeout: 5000 }).catch(function () { return null; })) !== null)) {
      await layout(pc, 'C seance 320');
      await pc.click('#dock-ok');                                      // la barre du bas avec le chrono, sur l'écran le plus étroit
      if (await pc.$('#push-no')) await pc.click('#push-no');
      if (ok('C chrono lancé sur écran étroit', (await pc.waitForSelector('#rest', { timeout: 5000 }).catch(function () { return null; })) !== null)) await layout(pc, 'C seance 320 chrono');
      await pc.click('#dock-more');
      if (await pc.$('.sheet')) { await layout(pc, 'C feuille 320'); await pc.click('#more-cancel'); }
      await home(pc);
    }
    await tab(pc, 'programme');
    await layout(pc, 'C programme 320');
    await tab(pc, 'progression');
    await layout(pc, 'C progression 320');
    await tab(pc, 'profil');
    await layout(pc, 'C profil 320');
    await pc.setViewportSize({ width: 820, height: 1180 });
    await tab(pc, 'aujourdhui');
    await layout(pc, 'C aujourdhui tablette');
    await pc.click('#start-session');
    await pc.waitForSelector('#page-seance');
    await layout(pc, 'C seance tablette');
    await ctxC.close();

    // =================================================================================================
    // D. Version installable : manifeste, et ouverture sans réseau grâce au service worker
    // =================================================================================================
    const ctxD = await browser.newContext(phone);
    await fonts(ctxD);
    const pd = await ctxD.newPage();
    const errD = [];
    watch(pd, errD);
    await pd.goto(web.url);
    const man = await pd.evaluate(function () { return fetch(document.querySelector('link[rel="manifest"]').href).then(function (r) { return r.json(); }); });
    ok('D manifeste lisible', man.name === 'Coach Powerlifting' && man.display === 'standalone' && man.icons.length >= 3, man.name);
    for (const ic of man.icons) ok('D icône ' + ic.src, fs.existsSync(path.join(ROOT, ic.src)));
    await pd.evaluate(function () { return navigator.serviceWorker.register('sw.js').then(function () { return navigator.serviceWorker.ready; }); });
    await pd.waitForFunction(function () { return !!navigator.serviceWorker.controller; });
    await ctxD.setOffline(true);
    await pd.reload();
    await pd.waitForSelector('#onboarding');
    ok('D l\'app s\'ouvre sans réseau', (await pd.$('#onb-squat')) !== null);
    ok('D aucune erreur hors ligne', errD.length === 0, errD);
    await ctxD.close();

    // =================================================================================================
    // E. Version artefact : la copie dans le compte, sur deux téléphones
    // =================================================================================================
    // Le compte est tenu par le test ; chaque téléphone y accède par la même interface que dans un artefact
    // (claude.use('db') et claude.use('user')), et son réseau peut être coupé.
    const account = {}, net = { a: true, b: true };
    const acc = function (k) { const j = account['data/users/u1/' + k]; return j ? JSON.parse(j) : null; };
    const accLogs = function () { return Object.keys(account).filter(function (k) { return k.indexOf('/log-') > 0; }).length; };
    const until = async function (label, fn) {
      for (let i = 0; i < 100; i++) { if (fn()) return ok(label, true); await new Promise(function (r) { setTimeout(r, 100); }); }
      return ok(label, false, 'toujours pas au bout de 10 s');
    };
    const hosted = async function (name) {
      const c = await browser.newContext(phone);
      await fonts(c);
      await c.exposeFunction('__acc', function (op, p, body) {
        if (!net[name]) return { error: 'unavailable' };
        if (op === 'get') return { body: p in account ? account[p] : null };
        if (op === 'list') return { docs: Object.keys(account).filter(function (k) { return k.indexOf(p + '/') === 0 && k.slice(p.length + 1).indexOf('/') < 0; }).sort().map(function (k) { return { id: k.split('/').pop(), body: account[k] }; }) };
        if (op === 'set') account[p] = body; else delete account[p];
        return {};
      });
      await c.addInitScript(function () {
        const call = async function (op, p, body) { const r = await window.__acc(op, p, body == null ? null : JSON.stringify(body)); if (r.error) throw { code: r.error }; return r; };
        const snap = function (id, body) { return { id: id, exists: body != null, data: function () { return body == null ? undefined : JSON.parse(body); } }; };
        const db = { collection: function (col) {
          return {
            get: async function () { return { docs: (await call('list', col)).docs.map(function (d) { return snap(d.id, d.body); }) }; },
            doc: function (id) {
              const p = col + '/' + id;
              return { get: async function () { return snap(id, (await call('get', p)).body); }, set: function (body) { return call('set', p, body); }, delete: function () { return call('delete', p); } };
            },
          };
        } };
        window.claude = { use: async function (n) { return n === 'db' ? db : n === 'user' ? { id: async function () { return 'u1'; } } : null; } };
      });
      const pg = await c.newPage();
      watch(pg, errors);
      return { ctx: c, page: pg };
    };
    // Le téléphone revient au premier plan, plus tard
    const wake = async function (pg, iso, hhmm) { await setDate(pg, iso, hhmm); await pg.evaluate(function () { document.dispatchEvent(new Event('visibilitychange')); }); };
    const toastOf = async function (pg, part) { await pg.waitForFunction(function (x) { const el = document.querySelector('.toast'); return !!el && el.textContent.indexOf(x) >= 0; }, part, { timeout: 8000 }).catch(function () {}); const el = await pg.$('.toast'); return el ? el.innerText() : ''; };
    const d6 = C.create(profile());
    playUntil(d6, '2026-12-07', '2026-12-16');
    C.advance(d6, '2026-12-16');
    const n6 = d6.log.length;

    // ---- E1. Premier téléphone : sa copie part dans le compte
    const A = await hosted('a');
    await setDate(A.page, '2026-12-16');
    await A.page.goto(web.url + 'artefact');
    await A.page.waitForSelector('#onboarding');
    ok('E1 compte vide, téléphone vide : inscription proposée', Object.keys(account).length === 0);
    await inject(A.page, d6);
    await reopen(A.page, '2026-12-16');
    await until('E1 la copie du téléphone est dans le compte', function () { return !!acc('state') && acc('state').n === n6 && !!acc('log-0'); });
    ok('E1 le téléphone s\'ouvre sur la séance du jour', await A.page.$('#page-seance') !== null);
    await home(A.page);
    await tab(A.page, 'profil');
    t = await layout(A.page, 'E profil version artefact');
    has('E1 Profil : enregistré dans le compte', t, 'dans ton compte Claude');
    ok('E1 pas de carte Installation dans un artefact', (await A.page.$('#install-card')) === null);

    // ---- E2. Deuxième téléphone : il retrouve tout
    const B = await hosted('b');
    await setDate(B.page, '2026-12-16');
    await B.page.goto(web.url + 'artefact');
    await B.page.waitForSelector('#page-seance');
    has('E2 message', await toastOf(B.page, 'retrouvées'), 'Données retrouvées dans ton compte');
    ok('E2 le deuxième téléphone a tout le journal, et s\'ouvre lui aussi sur la séance du jour', (await stored(B.page)).log.length === n6);
    await layout(B.page, 'E seance deuxieme telephone');

    // ---- E3. Séance faite sur le deuxième téléphone : elle arrive dans le compte, puis sur le premier
    await doSession(B.page);
    await finishSession(B.page);
    await until('E3 la séance est dans le compte', function () { return acc('state').n === n6 + 1; });
    await wake(A.page, '2026-12-16', '18:05');
    has('E3 message sur le premier téléphone', await toastOf(A.page, 'autre appareil'), 'Mis à jour depuis ton autre appareil');
    ok('E3 le premier téléphone a la séance', (await stored(A.page)).log.length === n6 + 1);
    await tab(A.page, 'aujourdhui');
    ok('E3 séance du jour affichée comme faite', (await A.page.waitForSelector('#done-today', { timeout: 5000 }).catch(function () { return null; })) !== null);

    // ---- E4. Le lendemain, sans réseau : séance sur le premier téléphone, pesée sur le second entre-temps
    await wake(A.page, '2026-12-17');
    await wake(B.page, '2026-12-17');
    ok('E4 un autre jour : au retour sur l\'app, la séance du jour', (await A.page.waitForSelector('#page-seance', { timeout: 5000 }).catch(function () { return null; })) !== null && (await B.page.waitForSelector('#page-seance', { timeout: 5000 }).catch(function () { return null; })) !== null);
    net.a = false;
    await doSession(A.page);
    await finishSession(A.page);
    ok('E4 séance enregistrée sur le téléphone sans réseau', (await stored(A.page)).log.length === n6 + 2 && acc('state').n === n6 + 1);
    await tab(A.page, 'profil');
    await A.page.waitForFunction(function () { return document.getElementById('data-card').textContent.indexOf('pas pu être mise à jour') >= 0; }, null, { timeout: 8000 }).catch(function () {});
    has('E4 Profil : la copie du compte attend', await text(A.page, '#data-card'), 'n\'a pas pu être mise à jour');
    await layout(A.page, 'E profil sans reseau');
    await B.page.locator('#weigh-input').fill('81,9');                 // pesée du matin, depuis la séance
    await B.page.locator('#weigh-input').blur();
    await until('E4 la pesée du second téléphone est dans le compte', function () { return JSON.parse(acc('state').json).weighIns.some(function (w) { return w.kg === 81.9; }); });
    net.a = true;
    await wake(A.page, '2026-12-17', '18:10');
    await until('E4 réseau revenu : la séance faite sans réseau est dans le compte', function () { return acc('state').n === n6 + 2; });
    ok('E4 le premier téléphone a gardé sa séance', (await stored(A.page)).log.length === n6 + 2);
    await A.page.waitForFunction(function () { return document.getElementById('data-card').textContent.indexOf('dans ton compte Claude :') >= 0; }, null, { timeout: 8000 }).catch(function () {});
    has('E4 Profil : de nouveau à jour', await text(A.page, '#data-card'), 'et dans ton compte Claude');
    await wake(B.page, '2026-12-17', '18:10');
    has('E4 message sur le second téléphone', await toastOf(B.page, 'autre appareil'), 'Mis à jour depuis ton autre appareil');
    ok('E4 le second téléphone a la séance', (await stored(B.page)).log.length === n6 + 2);
    await B.page.waitForSelector('#done-today');
    await layout(B.page, 'E aujourdhui apres synchronisation');

    // ---- E5. Tout effacer sur un téléphone : effacé dans le compte et sur l'autre
    await tab(B.page, 'profil');
    await B.page.click('#reset-all');
    has('E5 la feuille prévient pour le compte', await text(B.page, '.sheet'), 'et de ton compte');
    await B.page.click('#sheet-yes');
    await B.page.waitForSelector('#onboarding');
    await until('E5 compte vidé', function () { return acc('state').json === '' && accLogs() === 0; });
    await wake(A.page, '2026-12-17', '18:20');
    has('E5 message sur l\'autre téléphone', await toastOf(A.page, 'effacées'), 'Données effacées depuis un autre appareil');
    ok('E5 l\'autre téléphone revient à l\'inscription', (await A.page.waitForSelector('#onboarding', { timeout: 5000 }).catch(function () { return null; })) !== null && (await stored(A.page)) === null);
    await A.ctx.close();
    await B.ctx.close();

    // =================================================================================================
    // F. Deux onglets sur le même téléphone
    // =================================================================================================
    const ctxF = await browser.newContext(phone);
    await fonts(ctxF);
    const f1 = await ctxF.newPage();
    watch(f1, errors);
    await setDate(f1, '2026-12-16');
    await f1.goto(web.url);
    await inject(f1, d6);
    await reopen(f1, '2026-12-16');
    const f2 = await ctxF.newPage();
    watch(f2, errors);
    await setDate(f2, '2026-12-16');
    await f2.goto(web.url);
    await f2.waitForSelector('#page-seance');
    await home(f2);
    await f2.locator('#weigh-input').fill('81,7');
    await f2.locator('#weigh-input').blur();
    has('F message dans l\'onglet resté ouvert', await toastOf(f1, 'onglet'), 'Mis à jour depuis un autre onglet');
    ok('F l\'onglet resté ouvert a la pesée', await f1.evaluate(function () { return window.PLApp.app.doc.weighIns.some(function (w) { return w.kg === 81.7; }); }));
    ok('F l\'onglet resté ouvert est toujours sur la séance', await f1.$('#page-seance') !== null);
    await doSession(f1);
    await finishSession(f1);
    doc = await stored(f1);
    ok('F la séance faite ensuite garde la pesée de l\'autre onglet', doc.log.length === n6 + 1 && doc.weighIns.some(function (w) { return w.kg === 81.7; }));
    await f2.waitForSelector('#done-today', { timeout: 5000 }).catch(function () {});
    ok('F et l\'autre onglet voit la séance faite', (await f2.$('#done-today')) !== null);
    await ctxF.close();

    ok('aucune erreur dans la console', errors.length === 0, errors.slice(0, 8));
  } catch (e) {
    failed++;
    console.log('ÉCHEC  exception pendant le test\n       ' + (e && e.stack ? e.stack.split('\n').slice(0, 6).join('\n       ') : e));
    if (errors.length) console.log('       console : ' + errors.slice(0, 5).join(' | '));
  }
  await browser.close();
  web.srv.close();
  fs.rmSync(tmp, { recursive: true, force: true });
  console.log(failed ? failed + ' ÉCHEC(S), ' + passed + ' vérifications réussies' : passed + ' vérifications réussies');
  process.exit(failed ? 1 : 0);
})();
