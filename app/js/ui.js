// Interface mobile de Coach Powerlifting. Aucune règle d'entraînement ici : l'écran affiche ce que calcule le coach
// (coach.js, au-dessus du moteur) et lui transmet les gestes de l'athlète. L'app s'ouvre sur la séance à faire : une coche
// par série, qui lance le chrono du repos prescrit. Autour, cinq pages (Aujourd'hui, Programme, Progression, Historique,
// Profil), et l'inscription au premier lancement.
(function () {
  'use strict';
  const P = window.PLEngine, C = window.PLCoach, Store = window.PLStore;
  const LIFTS = P.LIFTS, LIFT = C.LIFT_NAME;

  // =====================================================================================================
  // Outils : DOM, formats, dates
  // =====================================================================================================
  function h(tag, attrs) {
    const el = document.createElement(tag);
    if (attrs) Object.keys(attrs).forEach(function (k) {
      const v = attrs[k];
      if (v == null || v === false) return;
      if (k === 'class') el.className = v;
      else if (k.slice(0, 2) === 'on') el.addEventListener(k.slice(2), v);
      else if (v === true) el.setAttribute(k, '');
      else el.setAttribute(k, v);
    });
    for (let i = 2; i < arguments.length; i++) add(el, arguments[i]);
    return el;
  }
  function add(el, kid) {
    if (kid == null || kid === false || kid === '') return;
    if (Array.isArray(kid)) { kid.forEach(function (k) { add(el, k); }); return; }
    el.appendChild(kid.nodeType ? kid : document.createTextNode(String(kid)));
  }
  // Icônes : tracés fixes écrits ici (aucune donnée de l'athlète ne passe par innerHTML)
  const ICONS = {
    today: '<path d="M3 9v6M6.5 6.5v11M17.5 6.5v11M21 9v6M6.5 12h11"/>',
    plan: '<rect x="3.5" y="5" width="17" height="15" rx="2.5"/><path d="M3.5 10h17M8 3v4M16 3v4"/>',
    chart: '<path d="M4 19h16M5.5 15.5l4.2-4.6 3.4 3 5.4-7"/><path d="M14.8 6.9h3.7v3.7"/>',
    list: '<path d="M8.5 7h11M8.5 12h11M8.5 17h11"/><circle cx="4.7" cy="7" r="1"/><circle cx="4.7" cy="12" r="1"/><circle cx="4.7" cy="17" r="1"/>',
    user: '<circle cx="12" cy="8.5" r="3.6"/><path d="M5 20c.8-3.6 3.5-5.4 7-5.4s6.2 1.8 7 5.4"/>',
    back: '<path d="M14.5 5.5L8 12l6.5 6.5"/>',
  };
  function icon(name) {
    const s = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
    s.setAttribute('viewBox', '0 0 24 24'); s.setAttribute('fill', 'none'); s.setAttribute('stroke', 'currentColor');
    s.setAttribute('stroke-width', '1.9'); s.setAttribute('stroke-linecap', 'round'); s.setAttribute('stroke-linejoin', 'round'); s.setAttribute('aria-hidden', 'true');
    s.innerHTML = ICONS[name];
    return s;
  }
  function sv(tag, attrs) {
    const el = document.createElementNS('http://www.w3.org/2000/svg', tag);
    Object.keys(attrs || {}).forEach(function (k) { if (attrs[k] != null) el.setAttribute(k, attrs[k]); });
    for (let i = 2; i < arguments.length; i++) { const kid = arguments[i]; if (kid != null) el.appendChild(kid.nodeType ? kid : document.createTextNode(String(kid))); }
    return el;
  }
  function nf(x, d) { return (+x).toFixed(d == null ? 1 : d).replace('.', ','); }
  function kg(x) { return x == null ? '—' : String(Math.round(x * 100) / 100).replace('.', ','); }
  function rp(x) { return String(x).replace('.', ','); }
  function signed(x, d) { const v = +(+x).toFixed(d == null ? 1 : d); return (v > 0 ? '+' : v < 0 ? '−' : '±') + nf(Math.abs(v), d); }
  function parseNum(s) { const v = parseFloat(String(s == null ? '' : s).replace(',', '.').replace(/[^0-9.\-]/g, '')); return isFinite(v) ? v : null; }
  function pad(n) { return (n < 10 ? '0' : '') + n; }
  function todayISO() { const d = new Date(); return d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate()); }
  const MONTHS = ['janvier', 'février', 'mars', 'avril', 'mai', 'juin', 'juillet', 'août', 'septembre', 'octobre', 'novembre', 'décembre'];
  const MONTH_S = ['janv.', 'févr.', 'mars', 'avr.', 'mai', 'juin', 'juil.', 'août', 'sept.', 'oct.', 'nov.', 'déc.'];
  const DOW = ['dimanche', 'lundi', 'mardi', 'mercredi', 'jeudi', 'vendredi', 'samedi'];
  function dparts(iso) { const d = new Date(iso + 'T00:00:00Z'); return { dow: DOW[d.getUTCDay()], day: d.getUTCDate(), m: d.getUTCMonth(), y: d.getUTCFullYear() }; }
  function dLong(iso) { const p = dparts(iso); return p.dow + ' ' + (p.day === 1 ? '1er' : p.day) + ' ' + MONTHS[p.m]; }
  function dShort(iso) { const p = dparts(iso); return (p.day === 1 ? '1er' : p.day) + ' ' + MONTH_S[p.m]; }
  function cap(s) { return s.charAt(0).toUpperCase() + s.slice(1); }
  const PHASE = { deficit: 'Sèche', maintenance: 'Maintien', surplus: 'Prise de masse' };
  const LEVEL = { intermediate: 'Intermédiaire', advanced: 'Avancé', elite: 'Élite' };
  const TPL_DAYS = { 3: 'Lun · Mer · Ven', 4: 'Lun · Mar · Jeu · Sam', 5: 'Lun · Mar · Mer · Jeu · Sam' };

  // Disques par côté (barre de 20 kg)
  const PLATES = [25, 20, 15, 10, 5, 2.5, 1.25, 1, 0.5, 0.25];
  function platesPerSide(load) {
    let rest = Math.round((load - 20) / 2 * 100) / 100;
    if (rest < 0) return null;
    const out = [];
    PLATES.forEach(function (p) { while (rest >= p - 1e-9) { out.push(p); rest = Math.round((rest - p) * 100) / 100; } });
    return rest > 1e-9 ? null : out;
  }
  function barView(load) {
    const ps = platesPerSide(load);
    if (!ps) return null;
    if (!ps.length) return h('div', { class: 'bar-txt' }, 'Barre à vide (20 kg)');
    return h('div', null,
      h('div', { class: 'bar', role: 'img', 'aria-label': 'Disques par côté : ' + ps.map(kg).join(', ') },
        h('span', { class: 'sleeve' }), h('span', { class: 'collar' }),
        ps.map(function (p) { return h('span', { class: 'p p' + String(p).replace('.', '-') }); }), h('span', { class: 'end' })),
      h('div', { class: 'bar-txt' }, 'Par côté : ' + ps.map(kg).join(' · ')));
  }
  function lineTxt(l) {
    if (l.kind === 'mock') return l.second != null ? 'Mock : ouverture ' + kg(l.load) + ' kg, 2e essai ' + kg(l.second) + ' kg' : 'Essais en direct, ouverture ' + kg(l.load) + ' kg';
    if (l.kind === 'opener') return 'Ouverture · 1 × 1';
    return l.n + ' × ' + l.reps + (l.rpe != null ? ' @ ' + rp(l.rpe) : l.pctLabel ? ' · ' + l.pctLabel : '');
  }

  // =====================================================================================================
  // État de l'app, enregistrement, navigation
  // =====================================================================================================
  const ROUTES = ['aujourdhui', 'seance', 'programme', 'progression', 'historique', 'profil'];
  const app = { doc: null, today: todayISO(), route: 'aujourdhui', day: null, open: {}, tmp: {}, waiting: false, last: null, onb: null, sync: null };
  // Réglages d'interface. bounce : délai (ms) pendant lequel un second toucher au même endroit est ignoré ;
  // landMs : absence (ms) au bout de laquelle l'app, de retour au premier plan, se rouvre sur la séance à faire.
  const UI = { bounce: 350, landMs: 20 * 60000 };

  // auto : enregistrement que l'app fait d'elle-même (changement de semaine), pas une saisie de l'athlète
  function save(auto) { if (app.doc) Store.save(app.doc, auto === true); }
  // Toute action de l'athlète : on modifie le document, on enregistre, on redessine
  function commit(fn) { const r = fn(); save(); render(); return r; }
  function tick() {
    app.today = todayISO();
    if (!app.doc) return;
    const r = C.advance(app.doc, app.today);
    if (r.closed || r.shifted) { save(true); app.open = {}; }
  }
  // Navigation : la page change tout de suite ; l'adresse (#page) suit, pour le bouton Retour du téléphone
  let skipHash = false;
  function go(route, day) {
    if (day !== undefined) app.day = day;
    app.route = route;
    if (location.hash !== '#' + route) { skipHash = true; location.hash = route; }
    render();
  }
  function activeDay() {
    const ss = app.doc ? app.doc.week.sessions : {};
    return Object.keys(ss).filter(function (d) { return ss[d].state === 'active'; })[0] || null;
  }
  function fromHash() {
    const r = location.hash.replace('#', '');
    app.route = ROUTES.indexOf(r) >= 0 ? r : 'aujourdhui';
    if (app.route === 'seance' && !app.day) app.day = activeDay() || (app.doc ? C.overview(app.doc, app.today).landing : null);     // page rechargée sur la séance
    if (app.route === 'seance' && !app.day) app.route = 'aujourdhui';
  }
  // L'app s'ouvre sur la séance à faire (coach : landing) : celle en cours, sinon celle du jour, sinon la plus ancienne en
  // retard. Pas de bouton « Commencer » : la première série cochée commence la séance. Le bouton Retour du téléphone
  // ramène au tableau de bord. Un jour de repos, ou la séance du jour faite, l'app s'ouvre sur le tableau de bord.
  function land() {
    if (!app.doc) return false;
    const day = C.overview(app.doc, app.today).landing;
    if (!day || (app.route === 'seance' && app.day === day)) return false;
    try { if (location.hash !== '#aujourdhui') history.replaceState(null, '', '#aujourdhui'); } catch (e) { /* adresse figée : sans effet sur l'app */ }
    app.day = day; app.route = 'seance'; app.open = {}; app.tmp = {};
    if (location.hash !== '#seance') { skipHash = true; location.hash = 'seance'; }
    return true;
  }
  function openDay(day) {
    closeSheet();
    if (app.day !== day) { app.open = {}; app.tmp = {}; }
    go('seance', day);
  }
  // Après un geste, la page est redessinée : l'élément touché doit rester sous le doigt, même si ce qui est au-dessus
  // change de hauteur (un exercice terminé se replie). On note où il était, render() l'y remet.
  let anchor = null;
  function mark(e) {
    // Un chrono repris après un rechargement n'a pas encore de son : le premier geste l'ouvre
    if (e.type === 'click' && rest && !rest.fired && (!audio || audio.state === 'suspended')) audioOn();
    const chain = [];
    let el = e.target;
    if (el && el.closest && el.closest('#dock')) { anchor = null; return; }      // la barre du bas est fixe : rien à garder en place
    while (el && el.nodeType === 1 && el !== document.body && chain.length < 8) { if (el.id) chain.push({ id: el.id, top: el.getBoundingClientRect().top }); el = el.parentElement; }
    anchor = chain.length ? chain : null;
    setTimeout(function () { anchor = null; }, 0);
  }

  // ---------- Feuille (bas d'écran) et message bref
  let sheetEl = null, sheetAfter = null, toastTimer = null;
  function closeSheet() {
    if (!sheetEl) return;
    sheetEl.remove(); sheetEl = null;
    const after = sheetAfter;
    sheetAfter = null;
    if (after) after();
  }
  // after : appelée quand la feuille se ferme, quelle que soit la façon
  function openSheet(build, after) {
    closeSheet();
    sheetAfter = after || null;
    const old = document.querySelector('.toast');
    if (old) old.remove();
    const box = h('div', { class: 'sheet', role: 'dialog', 'aria-modal': 'true', tabindex: '-1' });
    add(box, build());
    sheetEl = h('div', { class: 'sheet-back', onclick: function (e) { if (e.target === sheetEl) closeSheet(); } }, box);
    document.body.appendChild(sheetEl);
    box.focus({ preventScroll: true });
  }
  function confirmSheet(o) {
    openSheet(function () {
      return [h('h2', null, o.title), o.text ? h('p', { class: 'note' }, o.text) : null,
        h('div', { class: 'actions' },
          h('button', { class: 'btn block' + (o.danger ? ' danger' : ''), id: 'sheet-yes', onclick: function () { closeSheet(); o.yes(); } }, o.yesLabel || 'Confirmer'),
          h('button', { class: 'btn block ghost', id: 'sheet-no', onclick: closeSheet }, o.noLabel || 'Annuler'))];
    });
  }
  function toast(msg) {
    const old = document.querySelector('.toast');
    if (old) old.remove();
    clearTimeout(toastTimer);
    const t = h('div', { class: 'toast', role: 'status' }, msg);
    const dock = document.getElementById('dock');
    if (dock) t.style.bottom = (dock.offsetHeight + 12) + 'px';                   // au-dessus de la barre de séance
    document.body.appendChild(t);
    toastTimer = setTimeout(function () { t.remove(); }, 3200);
  }
  function chip(label, on, fn, id, extra) {
    return h('button', { class: 'chip' + (extra ? ' ' + extra : ''), type: 'button', id: id, 'aria-pressed': String(!!on), onclick: fn }, label);
  }
  function seg(id, options, value, fn) {
    return h('div', { class: 'seg', id: id, role: 'group' }, options.map(function (o) {
      return h('button', { type: 'button', id: id + '-' + String(o[0]).replace('.', '_'), 'aria-pressed': String(o[0] === value), onclick: function () { fn(o[0]); } }, o[1]);
    }));
  }

  // =====================================================================================================
  // Rendu
  // =====================================================================================================
  const TABS = [['aujourdhui', 'Aujourd\'hui', 'today'], ['programme', 'Programme', 'plan'], ['progression', 'Progression', 'chart'], ['historique', 'Historique', 'list'], ['profil', 'Profil', 'user']];
  function render() {
    const root = document.getElementById('app');
    const y = window.scrollY, was = anchor, focused = document.activeElement && root.contains(document.activeElement) ? document.activeElement.id : '';
    anchor = null;
    root.textContent = '';
    stopClock();
    restCheck();
    // Même page qu'avant : on garde la position (et l'élément touché reste à sa place) ; autre page : retour en haut
    const settle = function (key) {
      if (app.last === key) {
        window.scrollTo(0, y);
        for (let i = 0; was && i < was.length; i++) {
          const el = document.getElementById(was[i].id);
          if (el) { const d = el.getBoundingClientRect().top - was[i].top; if (Math.abs(d) > 1) window.scrollBy(0, d); break; }
        }
        const f = focused && document.getElementById(focused);
        if (f && f.tagName !== 'INPUT') f.focus({ preventScroll: true });
      } else window.scrollTo(0, 0);
      app.last = key;
    };
    if (app.waiting) { add(root, h('main', null, h('div', { class: 'card center' }, h('p', { class: 'eyebrow' }, 'Coach Powerlifting'), h('p', null, 'Chargement de tes données…')))); return; }
    if (!app.doc) { add(root, onboarding()); settle('onb|' + app.onb.step); return; }
    const doc = app.doc;
    if (app.route === 'seance') {
      // La séance s'affiche dès qu'elle est à faire : elle commence à la première série cochée
      const S = app.day ? doc.week.sessions[app.day] : null;
      const calc = app.day && (!S || S.state === 'todo' || S.state === 'active') ? C.sessionCalc(doc, app.day) : null;
      if (!calc || (calc.view.special && calc.view.special !== 'meet')) { app.route = 'aujourdhui'; app.day = null; }
      else add(root, sessionPage(calc.view, S || { state: 'todo', checkin: null, items: {}, acc: {}, painNow: {}, painNew: [] }));
    }
    if (app.route !== 'seance') {
      keepAwake(false);
      const wk = doc.plan[doc.w], unseen = doc.events.some(function (e) { return !e.seen; }) || !!(doc.pending && doc.pending.push);
      const title = { aujourdhui: 'Aujourd\'hui', programme: 'Programme', progression: 'Progression', historique: 'Historique', profil: 'Profil' }[app.route];
      add(root, h('header', { class: 'top' }, h('h1', null, title), h('span', { class: 'tag ' + C.blockClass(wk) }, C.weekShort(wk) + (wk.k && !wk.peak && !wk.off && wk.block !== 'DELOAD' && wk.block !== 'CALIB' ? ' ' + wk.k + '/' + wk.L : ''))));
      const page = { aujourdhui: todayPage, programme: planPage, progression: progressPage, historique: historyPage, profil: profilePage }[app.route]();
      add(root, h('main', { id: 'page-' + app.route }, page));
      add(root, h('nav', { class: 'tabs', 'aria-label': 'Pages' }, h('div', null, TABS.map(function (t) {
        return h('button', { type: 'button', id: 'tab-' + t[0], 'aria-current': app.route === t[0] ? 'page' : null, onclick: function () { go(t[0]); } },
          icon(t[2]), t[0] === 'aujourdhui' && unseen && app.route !== 'aujourdhui' ? h('span', { class: 'dot' }) : null, h('span', null, t[1]));
      }))));
    }
    const key = app.route + '|' + (app.route === 'seance' ? app.day : ''), fresh = app.last !== key;
    settle(key);
    if (app.route === 'seance') {
      // La prochaine série à l'écran : après un geste dans la barre du bas, ou en rouvrant une séance déjà entamée
      const want = app.tmp.reveal;
      app.tmp.reveal = null;
      reveal(typeof want === 'string' ? want : want || (fresh && pageResumed) ? pageStep : null);
    }
    if (rest) startClock();
  }

  // =====================================================================================================
  // Inscription
  // =====================================================================================================
  function onboarding() {
    const o = app.onb || (app.onb = { step: 0, E: { squat: '', bench: '', deadlift: '' }, certainty: 'known', sex: 'M', bodyweight: '', level: 'intermediate',
      tpl: 5, phase: 'maintenance', inc: 2.5, equipment: [], pullupsWeighted: false, start: 'next', comp: false, compDate: '', est: null });
    const set = function (k, v) { o[k] = v; render(); };
    const nextMon = C.addDays(C.mondayOf(app.today), 7), thisMon = C.mondayOf(app.today);
    const steps = h('div', { class: 'steps', 'aria-hidden': 'true' }, [0, 1, 2, 3].map(function (i) { return h('i', { class: i <= o.step ? 'on' : '' }); }));
    const body = [];
    const E = {}; LIFTS.forEach(function (l) { E[l] = parseNum(o.E[l]); });
    let ok = true;

    if (o.step === 0) {
      ok = LIFTS.every(function (l) { return E[l] >= 20 && E[l] <= 600; });
      body.push(h('h2', null, 'Tes max'), h('p', { class: 'note' }, 'Ton meilleur 1 rep actuel sur chaque mouvement. Le programme entier en découle, puis il se corrige tout seul à chaque séance.'));
      LIFTS.forEach(function (l) {
        body.push(h('label', { class: 'field' }, h('span', null, LIFT[l] + ' (kg)'),
          h('input', { id: 'onb-' + l, class: 'num', type: 'text', inputmode: 'decimal', autocomplete: 'off', value: o.E[l], placeholder: '0',
            oninput: function (e) { o.E[l] = e.target.value; const b = document.getElementById('onb-next'); if (b) b.disabled = !LIFTS.every(function (x) { const v = parseNum(o.E[x]); return v >= 20 && v <= 600; }); } })),
          h('button', { class: 'link accent', type: 'button', id: 'onb-est-' + l, onclick: function () { estimateSheet(l, function (v) { o.E[l] = kg(Math.round(v * 2) / 2); render(); }); } }, 'Je ne connais pas mon max : l\'estimer depuis une série'));
      });
      body.push(h('p', { class: 'ask' }, 'Ces max sont…'),
        h('div', { class: 'choice' }, [['known', 'Récents et fiables', 'Testés ou estimés ces dernières semaines.'], ['approx', 'Approximatifs', 'Les premières semaines servent à les recaler plus vite.'], ['unsure', 'Très incertains', 'Vieux max ou reprise : une semaine d\'introduction prudente d\'abord.']].map(function (c) {
          return h('button', { type: 'button', id: 'onb-cert-' + c[0], 'aria-pressed': String(o.certainty === c[0]), onclick: function () { set('certainty', c[0]); } }, h('b', null, c[1]), h('small', null, c[2]));
        })),
        h('button', { class: 'link', type: 'button', id: 'onb-import', onclick: importSheet }, 'J\'ai déjà une sauvegarde de l\'app : l\'importer'));
    } else if (o.step === 1) {
      const bw = parseNum(o.bodyweight);
      ok = bw >= 30 && bw <= 250;
      body.push(h('h2', null, 'Toi'),
        h('p', { class: 'ask' }, 'Catégorie'),
        seg('onb-sex', [['M', 'Homme'], ['F', 'Femme']], o.sex, function (v) { set('sex', v); }),
        h('label', { class: 'field' }, h('span', null, 'Poids de corps (kg)'),
          h('input', { id: 'onb-bw', class: 'num', type: 'text', inputmode: 'decimal', autocomplete: 'off', value: o.bodyweight, placeholder: '0',
            oninput: function (e) { o.bodyweight = e.target.value; const v = parseNum(o.bodyweight), b = document.getElementById('onb-next'); if (b) b.disabled = !(v >= 30 && v <= 250); } })),
        h('p', { class: 'ask' }, 'Ton niveau (il règle la vitesse de progression attendue)'),
        h('div', { class: 'choice' }, [['intermediate', 'Intermédiaire', 'Tu progresses encore d\'un mois sur l\'autre.'], ['advanced', 'Avancé', 'Tes records se comptent en mois d\'entraînement.'], ['elite', 'Élite', 'Niveau national : chaque kilo se gagne sur une saison.']].map(function (c) {
          return h('button', { type: 'button', id: 'onb-level-' + c[0], 'aria-pressed': String(o.level === c[0]), onclick: function () { set('level', c[0]); } }, h('b', null, c[1]), h('small', null, c[2]));
        })));
    } else if (o.step === 2) {
      body.push(h('h2', null, 'Ton entraînement'),
        h('p', { class: 'ask' }, 'Séances par semaine'),
        seg('onb-tpl', [[3, '3'], [4, '4'], [5, '5']], o.tpl, function (v) { set('tpl', v); }),
        h('p', { class: 'note' }, TPL_DAYS[o.tpl] + '. Les jours sont indicatifs : tu fais les séances dans l\'ordre, quand tu peux.'),
        h('p', { class: 'ask' }, 'Nutrition en ce moment'),
        seg('onb-phase', [['deficit', 'Sèche'], ['maintenance', 'Maintien'], ['surplus', 'Prise de masse']], o.phase, function (v) { set('phase', v); }),
        h('p', { class: 'note' }, { deficit: 'Blocs plus courts, un peu moins de volume, RPE plafonné à 8,5.', maintenance: 'Le réglage de base.', surplus: 'Blocs plus longs et un peu plus de volume : tu récupères mieux.' }[o.phase] + ' Tu pourras changer de phase quand tu veux.'),
        h('p', { class: 'ask' }, 'Plus petit saut de charge possible (disques)'),
        seg('onb-inc', [[1, '1 kg'], [2, '2 kg'], [2.5, '2,5 kg'], [5, '5 kg']], o.inc, function (v) { set('inc', v); }),
        h('p', { class: 'ask' }, 'Matériel en plus de la barre et du rack (facultatif)'),
        h('div', { class: 'chips' }, [['ssb', 'Safety bar'], ['blocks', 'Blocs'], ['pins', 'Sécurités réglables (pins)']].map(function (m) {
          const on = o.equipment.indexOf(m[0]) >= 0;
          return chip(m[1], on, function () { o.equipment = on ? o.equipment.filter(function (x) { return x !== m[0]; }) : o.equipment.concat([m[0]]); render(); }, 'onb-eq-' + m[0]);
        })),
        h('label', { class: 'switch' }, h('input', { type: 'checkbox', id: 'onb-pullups', checked: o.pullupsWeighted, onchange: function (e) { set('pullupsWeighted', e.target.checked); } }), h('span', null, 'Je fais mes tractions lestées')));
    } else {
      ok = !o.comp || (!!o.compDate && C.weekIndex({ start: o.start === 'next' ? nextMon : thisMon }, o.compDate) >= 2);
      body.push(h('h2', null, 'Départ'),
        h('p', { class: 'ask' }, 'Première semaine'),
        h('div', { class: 'choice' },
          h('button', { type: 'button', id: 'onb-start-this', 'aria-pressed': String(o.start === 'this'), onclick: function () { set('start', 'this'); } }, h('b', null, 'Cette semaine'), h('small', null, 'Semaine du ' + dLong(thisMon) + '. Tu commences dès ta prochaine séance.')),
          h('button', { type: 'button', id: 'onb-start-next', 'aria-pressed': String(o.start === 'next'), onclick: function () { set('start', 'next'); } }, h('b', null, 'Lundi prochain'), h('small', null, cap(dLong(nextMon)) + '.'))),
        h('label', { class: 'switch' }, h('input', { type: 'checkbox', id: 'onb-comp', checked: o.comp, onchange: function (e) { set('comp', e.target.checked); } }), h('span', null, 'J\'ai une compétition prévue')),
        o.comp ? h('label', { class: 'field' }, h('span', null, 'Date de la compétition'),
          h('input', { id: 'onb-compdate', type: 'date', value: o.compDate, min: C.addDays(app.today, 14), onchange: function (e) { set('compDate', e.target.value); } })) : null,
        o.comp ? h('p', { class: 'note' }, 'Le plan se termine par la réalisation, l\'affûtage et le jour J. Sans compétition, les cycles de 8 à 12 semaines s\'enchaînent.') : null,
        h('div', { class: 'banner' }, h('p', null, h('b', null, 'Ensuite, tout est automatique. '), 'Tu ouvres l\'app : ta séance est là. Tu coches chaque série faite au RPE prévu, le chrono de repos part tout seul. Si c\'était plus facile ou plus dur, tu le dis en un geste : les charges, les deloads et les cycles suivent.')));
    }
    const next = function () {
      if (o.step < 3) { o.step++; render(); return; }
      const doc = C.create({ E: E, sex: o.sex, level: o.level, phase: o.phase, tpl: o.tpl, inc: o.inc, equipment: o.equipment, pullupsWeighted: o.pullupsWeighted, priority: 'auto',
        bodyweight: parseNum(o.bodyweight), start: o.start === 'next' ? nextMon : thisMon, certainty: o.certainty, comp: o.comp && o.compDate ? o.compDate : null });
      const bw = parseNum(o.bodyweight);
      if (bw) { C.logWeight(doc, app.today, bw); const cl = P.IPF_CLASSES[o.sex].filter(function (c) { return c >= bw; })[0]; if (cl) C.updateProfile(doc, { classLimit: cl }); C.refreshPriority(doc); }
      app.doc = doc; app.onb = null; app.route = 'aujourdhui';
      tick(); save();
      if (location.hash !== '#aujourdhui') location.hash = 'aujourdhui'; else render();
    };
    return h('main', { class: 'onb', id: 'onboarding' },
      h('p', { class: 'eyebrow' }, 'Coach Powerlifting · ' + (o.step + 1) + ' / 4'), steps, body,
      h('div', { class: 'row foot' },
        o.step > 0 ? h('button', { class: 'btn ghost', type: 'button', id: 'onb-back', onclick: function () { o.step--; render(); } }, 'Retour') : null,
        h('button', { class: 'btn grow', type: 'button', id: 'onb-next', disabled: !ok, onclick: next }, o.step < 3 ? 'Continuer' : 'Créer mon programme')));
  }
  // e1RM estimé depuis une série : charge × reps à un RPE donné (§11.1)
  function estimateSheet(lift, use) {
    const st = { load: '', reps: 5, rpe: 8 };
    const value = function () { const load = parseNum(st.load); return load > 0 ? C.estimate(load, st.reps, st.rpe) : null; };
    const text = function (e) { return e ? 'Max estimé : ' + nf(e, 1) + ' kg' : 'Entre la charge de ta série.'; };
    const draw = function () {
      const e = value();
      openSheet(function () {
        return [h('h2', null, 'Estimer mon ' + LIFT[lift].toLowerCase()),
          h('p', { class: 'note' }, 'Une série récente, propre, pas trop loin de l\'échec.'),
          // La charge met à jour le résultat sans redessiner la feuille : le clavier reste ouvert, le clic suivant n'est pas perdu
          h('label', { class: 'field' }, h('span', null, 'Charge (kg)'), h('input', { id: 'est-load', class: 'num', type: 'text', inputmode: 'decimal', autocomplete: 'off', value: st.load,
            oninput: function (ev) { st.load = ev.target.value; const v = value(); document.getElementById('est-out').textContent = text(v); document.getElementById('est-use').disabled = !v; } })),
          h('p', { class: 'ask' }, 'Répétitions'),
          h('div', { class: 'chips' }, [1, 2, 3, 4, 5, 6, 8, 10].map(function (r) { return chip(String(r), st.reps === r, function () { st.reps = r; draw(); }, 'est-reps-' + r, 'sq'); })),
          h('p', { class: 'ask' }, 'Combien de reps te restait-il ?'),
          h('div', { class: 'chips' }, [[10, '0 (à fond)'], [9, '1'], [8, '2'], [7, '3'], [6, '4']].map(function (r) { return chip(r[1], st.rpe === r[0], function () { st.rpe = r[0]; draw(); }, 'est-rpe-' + r[0]); })),
          h('div', { class: 'banner', id: 'est-out' }, text(e)),
          h('div', { class: 'actions' },
            h('button', { class: 'btn block', id: 'est-use', disabled: !e, onclick: function () { const v = value(); closeSheet(); if (v) use(v); } }, 'Utiliser cette valeur'),
            h('button', { class: 'btn block ghost', id: 'est-cancel', onclick: closeSheet }, 'Annuler'))];
      });
    };
    draw();
  }

  // =====================================================================================================
  // Aujourd'hui
  // =====================================================================================================
  function planList(s, withAcc) {
    const li = s.items.map(function (it) {
      const first = it.lines[0], rest = it.lines.slice(1);
      return h('li', null,
        h('span', { class: 'ex-name' }, it.name, ' ', it.roleLabel ? h('span', { class: 'role ' + it.role }, it.roleLabel) : null),
        h('span', { class: 'ex-load' }, first.kind === 'mock' ? 'mock' : kg(first.load) + ' kg'),
        h('span', { class: 'ex-sub' }, lineTxt(first) + rest.map(function (l) { return ' · puis ' + lineTxt(l) + ' à ' + kg(l.load) + ' kg'; }).join('') +
          (it.movedFrom ? ' · reporté de ' + C.DAY_LONG[it.movedFrom].toLowerCase() : '') + (it.pain ? ' · adapté (douleur)' : '')));
    });
    if (withAcc && s.acc.length) li.push(h('li', null, h('span', { class: 'ex-name' }, 'Renforcement'), h('span', { class: 'ex-load' }, s.acc.length + ' ex.'),
      h('span', { class: 'ex-sub' }, s.acc.map(function (a) { return a.name + ' ' + a.sets + ' × ' + (a.reps[0] === a.reps[1] ? a.reps[0] : a.reps[0] + '–' + a.reps[1]); }).join(' · '))));
    return h('ul', { class: 'plan-list' }, li);
  }
  function sessionSheet(s) {
    const doc = app.doc, S = doc.week.sessions[s.day];
    openSheet(function () {
      const out = [h('p', { class: 'eyebrow' }, s.dayLong + ' · ' + dShort(s.date)), h('h2', null, s.special === 'meet' ? 'Compétition' : s.special === 'rest' ? 'Repos' : 'Séance')];
      if (s.state === 'done') {
        const rec = doc.log.filter(function (r) { return r.w === doc.w && r.day === s.day; }).slice(-1)[0];
        if (rec) out.push(recordBody(rec));
        out.push(h('div', { class: 'actions' },
          doc.undo && doc.undo.w === doc.w && doc.undo.day === s.day ? h('button', { class: 'btn block ghost', id: 'sheet-reopen', onclick: function () { closeSheet(); const d = C.reopenSession(app.doc); save(); app.open = {}; if (d) go('seance', d); else render(); } }, 'Rouvrir la séance') : null,
          h('button', { class: 'btn block', id: 'sheet-close', onclick: closeSheet }, 'Fermer')));
        return out;
      }
      if (s.special === 'rest' || s.special === 'off') { out.push(h('p', { class: 'note' }, 'Rien de prévu ce jour-là.'), h('div', { class: 'actions' }, h('button', { class: 'btn block', id: 'sheet-close', onclick: closeSheet }, 'Fermer'))); return out; }
      if (s.state === 'skipped') {
        out.push(h('p', { class: 'note' }, 'Séance passée. Si un mouvement Lourd y était prévu, il a été reporté sur une séance qui reste quand c\'était possible.'),
          h('div', { class: 'actions' },
            h('button', { class: 'btn block', id: 'sheet-unskip', onclick: function () { closeSheet(); commit(function () { C.unskipSession(app.doc, s.day); }); } }, 'Remettre la séance'),
            h('button', { class: 'btn block ghost', id: 'sheet-close', onclick: closeSheet }, 'Fermer')));
        return out;
      }
      if (s.special !== 'meet') out.push(planList(s, true), h('p', { class: 'note' }, 'Environ ' + s.minutes + ' min.'));
      else out.push(h('p', { class: 'note' }, 'Jour J : tes essais, calculés en direct d\'après le précédent.'));
      out.push(h('div', { class: 'actions' },
        h('button', { class: 'btn block', id: 'sheet-start', onclick: function () { openDay(s.day); } }, s.state === 'active' ? 'Reprendre la séance' : 'Ouvrir cette séance'),
        s.state === 'todo' && s.special !== 'meet' ? h('button', { class: 'btn block ghost', id: 'sheet-skip', onclick: function () { closeSheet(); commit(function () { C.skipSession(app.doc, s.day); }); toast('Séance passée.'); } }, 'Passer cette séance') : null,
        h('button', { class: 'btn block quiet', id: 'sheet-close', onclick: closeSheet }, 'Fermer')));
      return out;
    });
  }
  function weekStrip(ov) {
    const by = {};
    ov.sessions.forEach(function (s) { by[s.day] = s; });
    return h('div', { class: 'strip', id: 'week-strip' }, C.DAYS.map(function (d) {
      const s = by[d], isToday = ov.calW === ov.w && d === ov.dayName;
      if (!s || s.special === 'off' || s.special === 'rest') return h('span', { class: 'rest' + (isToday ? ' is-today' : '') }, d, h('i'));
      return h('button', { type: 'button', id: 'strip-' + d, class: s.state + (isToday ? ' is-today' : ''), 'aria-label': C.DAY_LONG[d] + ' : ' + ({ done: 'faite', active: 'en cours', skipped: 'passée', todo: 'à faire' }[s.state] || ''),
        onclick: function () { sessionSheet(s); } }, d, h('i'));
    }));
  }
  const SIGNAL_TEXT = { F1: 'e1RM en baisse sur 14 jours', F2: 'top sets plus durs que prévu', F3: 'forme basse sur 7 jours', F4: 'perte de poids rapide', F5: '2 échecs ou plus', F6: 'douleur' };
  function liftList(x) { return Array.isArray(x) && x.length ? ' (' + x.map(function (l) { return LIFT[l].toLowerCase(); }).join(', ') + ')' : ''; }
  function decisionText(ev) {
    const lift = ev.lift ? ' sur le ' + LIFT[ev.lift].toLowerCase() : '';
    const t = {
      none: 'Rien à changer : la semaine prochaine suit le plan.',
      rpe: 'RPE −0,5 la semaine prochaine' + lift + '.',
      rpe_sets: 'RPE −0,5 et une série de moins en Volume et Modéré la semaine prochaine' + lift + '.',
      reactive_deload: 'La fatigue s\'accumule : un deload est ajouté la semaine prochaine.',
      deload_advanced: 'La fatigue s\'accumule : ton deload est avancé à la semaine prochaine.',
      deload_replaces: 'La fatigue s\'accumule : la semaine prochaine devient un deload.',
      partial_deload: 'Deload' + lift + ' seulement la semaine prochaine ; le reste suit le plan.',
      already_deload: 'Le deload prévu arrive : il suffit.',
      peak_unchanged: 'Semaine de pic : le plan ne bouge pas.',
      after_rest: 'Semaine légère : pas de décision à prendre.',
    }[ev.action] || '';
    const b = ev.blocked === 'deload_too_soon' ? ' Un deload serait trop tôt dans le bloc.' : ev.blocked === 'deload_impossible' ? ' Pas de place pour un deload avant la compétition.' : '';
    return t + b;
  }
  function eDelta(dE) {
    return h('div', { class: 'lifts3' }, LIFTS.map(function (l) {
      const d = Array.isArray(dE) ? dE[LIFTS.indexOf(l)] : dE[l];
      return h('div', null, h('span', { class: 'eyebrow' }, LIFT[l]), h('b', { class: Math.abs(d) < 0.05 ? '' : d > 0 ? 'delta up' : 'delta down' }, signed(d, 1)));
    }));
  }
  const DECISION = { keep: 'volume gardé', add_set: '+1 série par semaine', remove_set: '−1 série par semaine', rpe_bonus: 'plafond de RPE +0,5' };
  const LOST = {
    planned_off: 'Semaine sans salle, comme prévu au calendrier.',
    off_inserted: 'Le bloc reprend là où il s\'était arrêté, avec un RPE abaissé de 1 pour la reprise.',
    deload_advanced: 'Ton deload a été avancé sur cette semaine : le bloc suivant commence maintenant.',
    week_lost: 'La semaine est perdue : la préparation continue sans la rejouer, la date de compétition ne bouge pas.',
    already_deload: 'C\'était ton deload : il devient un deload passif, rien d\'autre ne change.',
    peak_lost: 'Semaine de pic perdue : la suite ne bouge pas.',
    block_restarted: 'Le bloc repart de sa première semaine, à RPE −1 pour la reprise. Le prochain bilan ne jugera pas ta progression.',
    replanned: 'La préparation est re-planifiée jusqu\'à la compétition.',
    peak_express: 'Trop peu de temps avant la compétition : pic express (réalisation, affûtage).',
    comp_missed: 'La compétition est passée pendant ton absence : retour aux cycles habituels.',
    none: '',
  };
  function eventBody(ev) {
    const doc = app.doc;
    if (ev.type === 'week') {
      const sig = Object.keys(ev.sig || {});
      return [h('h3', null, 'Bilan de la semaine ' + (ev.w + 1)),
        h('p', { class: 'note' }, ev.name + ' · ' + ev.done + ' séance' + (ev.done > 1 ? 's' : '') + ' faite' + (ev.done > 1 ? 's' : '')),
        h('p', { class: 'eyebrow' }, 'e1RM sur la semaine (kg)'), eDelta(ev.dE),
        sig.length ? h('p', { class: 'small' }, 'Signaux de fatigue : ' + sig.map(function (k) { return SIGNAL_TEXT[k] + liftList(ev.sig[k]); }).join(' ; ') + '.') : h('p', { class: 'small muted' }, 'Aucun signal de fatigue.'),
        h('p', null, decisionText(ev)),
        ev.weight ? h('p', { class: 'small muted' }, 'Poids : ' + nf(ev.weight.avg7, 1) + ' kg en moyenne sur 7 jours' + (ev.weight.rate != null ? ', ' + signed(ev.weight.rate * 100, 2) + ' % par semaine' : '') + '.') : null,
        ev.push === 'accepted' ? h('p', { class: 'small' }, 'Deload repoussé d\'une semaine, à ta demande.') : null];
    }
    if (ev.type === 'cycle') {
      return [h('h3', null, 'Bilan du cycle ' + ev.cycle),
        h('p', { class: 'note' }, ev.first ? 'Premier bilan : il sert de point de départ, sans juger ta vitesse de progression.' : ev.loadingWeeks + ' semaines de charge, en ' + PHASE[ev.phase].toLowerCase() + '.'),
        h('div', { class: 'cy' }, LIFTS.map(function (l) {
          const x = ev.lifts[l];
          return h('div', null,
            h('div', { class: 'row' }, h('b', { class: 'grow' }, LIFT[l]), h('span', { class: 'num' }, nf(x.E0, 1) + ' → ' + nf(x.E1, 1)),
              h('span', { class: 'delta ' + (x.dE > 0.0005 ? 'up' : x.dE < -0.0005 ? 'down' : '') }, signed(x.dE * 100, 1) + ' %')),
            h('p', { class: 'small muted' }, cap(DECISION[x.decision]) + (x.m1 !== x.m0 ? ' · vitesse de progression ×' + nf(x.m1, 2) : '')));
        })),
        ev.changes.length ? h('p', null, 'Nouvelle variante : ' + ev.changes.map(function (c) { return P.EXERCISES[c.from].name + ' → ' + P.EXERCISES[c.to].name; }).join(' ; ') + '.') : h('p', { class: 'small muted' }, 'Pas de changement de variante ce cycle.'),
        ev.priority && ev.priority.lift ? h('p', { class: 'small' }, 'Lift prioritaire : ' + LIFT[ev.priority.lift].toLowerCase() + (ev.priority.why && ev.priority.why.length ? ' (' + whyText(ev.priority.why) + ')' : '') + '.') : null,
        ev.weight ? h('p', { class: 'small muted' }, 'Poids : ' + nf(ev.weight.avg7, 1) + ' kg' + (ev.weight.rate2 != null ? ', ' + signed(ev.weight.rate2 * 100, 2) + ' % par semaine sur 2 semaines' : '') + '.') : null,
        h('p', null, ev.prep ? 'La suite : ta préparation jusqu\'à la compétition.' : 'Le cycle suivant commence lundi prochain, après ce deload.')];
    }
    if (ev.type === 'lost') {
      const n = ev.total || ev.n;
      return [h('h3', null, ev.action === 'planned_off' ? 'Semaine sans salle' : n >= 2 ? 'Absence de ' + n + ' semaines' : ev.action === 'already_deload' ? 'Deload sauté' : 'Semaine sans entraînement'),
        h('p', null, LOST[ev.action] || ''),
        ev.factor < 1 ? h('p', { class: 'small' }, 'Tes e1RM repartent à ' + Math.round(ev.factor * 100) + ' % : les charges de reprise sont un peu plus légères, et remontent dès tes premières séries validées.') : null];
    }
    if (ev.type === 'phase') return [h('h3', null, 'Changement de phase'), h('p', null, PHASE[ev.from] + ' → ' + PHASE[ev.to] + ' à partir du ' + dLong(ev.date) + '. Le bloc en cours garde ses RPE ; le volume s\'adapte, et le cycle suivant prend la forme de la nouvelle phase.')];
    if (ev.type === 'comp') {
      return [h('h3', null, ev.date ? 'Compétition le ' + dLong(ev.date) : 'Compétition annulée'),
        h('p', null, ev.date ? 'La suite du plan est re-planifiée : ' + ev.weeks + ' semaines jusqu\'au jour J' + (ev.peakExpress ? ', en pic express' : '') + (ev.deloadFirst ? ', avec un deload d\'abord' : '') + '.' : 'Retour aux cycles habituels.')];
    }
    return [h('h3', null, 'Information')];
  }
  function todayPage() {
    const doc = app.doc, ov = C.overview(doc, app.today), out = [];
    const nm = ov.started ? ov.weekName.split(' · ') : ['Bientôt'];
    out.push(h('div', { id: 'today-head' }, h('p', { class: 'eyebrow' }, cap(dLong(app.today))), h('h2', null, nm[0]), nm.length > 1 ? h('p', { class: 'h-sub' }, nm.slice(1).join(' · ')) : null));

    // Question du deload : à trancher avant la première séance de la semaine
    if (doc.pending && doc.pending.push) {
      out.push(h('div', { class: 'card event hero', id: 'push-card' }, h('h3', null, 'Tout est au vert'), h('p', null, PUSH_TEXT),
        h('div', { class: 'row' },
          h('button', { class: 'btn grow soft', id: 'push-yes', onclick: function () { pushAnswer(true); } }, 'Une semaine de plus'),
          h('button', { class: 'btn grow ghost', id: 'push-no', onclick: function () { pushAnswer(false); } }, 'Deload prévu'))));
    }

    // Avant le début du programme
    if (!ov.started) {
      const first = ov.sessions.filter(function (s) { return !s.special; })[0];
      out.push(h('div', { class: 'card hero', id: 'before-start' },
        h('p', { class: 'eyebrow' }, 'Début du programme'), h('h3', null, cap(dLong(doc.start))),
        h('p', { class: 'note' }, 'Ta première séance :'), first ? planList(first, true) : null,
        h('button', { class: 'btn block ghost', id: 'start-now', onclick: function () { commit(function () { C.restart(app.doc, C.mondayOf(app.today)); }); toast('Le programme commence cette semaine.'); } }, 'Commencer dès cette semaine')));
    } else {
      const open = ov.sessions.filter(function (s) { return s.state === 'todo' || s.state === 'active'; });
      const active = open.filter(function (s) { return s.state === 'active'; })[0];
      const todays = open.filter(function (s) { return s.today; })[0];
      const late = open.filter(function (s) { return s.late; });
      const focus = active || todays || late[0] || open[0] || null;
      const off = ov.sessions.every(function (s) { return s.special === 'off'; });
      if (ov.doneToday && !active) {
        const rec = doc.log[doc.log.length - 1];
        out.push(h('div', { class: 'banner good', id: 'done-today' }, h('p', null, h('b', null, 'Séance du jour faite. '), 'Récupère bien.'), rec && rec.date === app.today ? eDelta(rec.dE) : null));
      }
      if (off) out.push(h('div', { class: 'card', id: 'off-week' }, h('h3', null, 'Semaine sans salle'), h('p', { class: 'note' }, 'Rien à faire cette semaine. Le programme reprend lundi.')));
      else if (!focus) out.push(h('div', { class: 'card', id: 'week-done' }, h('h3', null, 'Semaine terminée'), h('p', { class: 'note' }, 'Toutes les séances sont faites ou passées. La suite arrive lundi : ' + (doc.plan[doc.w + 1] ? C.weekName(doc.plan[doc.w + 1]).toLowerCase() : 'nouveau cycle') + '.')));
      else {
        const label = active ? 'Séance en cours' : focus.today ? 'Séance du jour' : focus.late ? 'Séance de ' + focus.dayLong.toLowerCase() + ' · pas encore faite' : 'Prochaine séance · ' + focus.dayLong.toLowerCase();
        const main = !ov.doneToday || !!active;
        out.push(h('div', { class: 'card hero', id: 'focus-session' },
          h('p', { class: 'eyebrow' }, label),
          focus.special === 'meet' ? [h('h3', null, 'Jour de compétition'), h('p', { class: 'note' }, 'Tes essais sont calculés en direct, d\'après le précédent.')] : [planList(focus, true), h('p', { class: 'note' }, 'Environ ' + focus.minutes + ' min, échauffements et repos compris.')],
          !focus.today && !active && !focus.late && !ov.doneToday ? h('p', { class: 'note' }, 'Repos aujourd\'hui. Tu peux aussi la faire maintenant.') : null,
          h('button', { class: 'btn block big' + (main ? '' : ' ghost'), id: 'start-session', onclick: function () { openDay(focus.day); } }, active ? 'Reprendre la séance' : main ? 'Ouvrir la séance' : 'Faire aussi celle-ci aujourd\'hui'),
          focus.late && !active ? h('button', { class: 'btn block quiet', id: 'skip-late', onclick: function () { commit(function () { C.skipSession(app.doc, focus.day); }); toast('Séance passée.'); } }, 'Passer cette séance') : null));
      }
      out.push(h('div', null, h('p', { class: 'eyebrow', style: 'margin-bottom:8px' }, 'Semaine ' + (ov.w + 1) + ' · ' + ov.done + ' / ' + ov.count + ' séances'), weekStrip(ov)));
    }

    // Poids du matin
    const sum = C.summary(doc, app.today);
    out.push(h('div', { class: 'card', id: 'weigh-card' },
      h('div', { class: 'row' },
        h('div', { class: 'grow' }, h('p', { class: 'eyebrow' }, 'Poids du matin'), h('p', { class: 'small muted', id: 'weigh-line' }, weighLine(sum.weight))),
        weighInput(104)),
      sum.weight.notes && sum.weight.notes.length ? h('p', { class: 'small' }, sum.weight.notes.map(nutText).join(' ')) : null));

    // e1RM
    out.push(h('a', { class: 'card', id: 'e1rm-card', href: '#progression' },
      h('p', { class: 'eyebrow' }, 'Tes max estimés (e1RM)'),
      h('div', { class: 'lifts3' }, LIFTS.map(function (l) { return h('div', null, h('span', { class: 'eyebrow' }, LIFT[l]), h('b', null, nf(sum.lifts[l].E, 1)), h('span', { class: 'small muted num' }, '± ' + nf(sum.lifts[l].sd, 1))); }))));

    // Bilans non lus, après ce qui se fait : le plus récent en entier, les autres derrière une ligne
    const unseen = doc.events.filter(function (e) { return !e.seen; }).reverse();
    if (unseen.length) {
      const ev = unseen[0];
      out.push(h('div', { class: 'card event', id: 'event-' + ev.id },
        h('div', { class: 'row' }, h('span', { class: 'eyebrow grow' }, 'Automatique'), h('button', { class: 'x', type: 'button', 'aria-label': 'Fermer ce message', id: 'event-close-' + ev.id, onclick: function () { commit(function () { C.seen(app.doc, ev.id); }); } }, '×')),
        eventBody(ev)));
      if (unseen.length > 1) out.push(noticeRow('events-more', (unseen.length - 1) + (unseen.length > 2 ? ' autres bilans à lire' : ' autre bilan à lire'), 'Voir', function () { eventsSheet(unseen.slice(1)); }));
    }
    return out;
  }
  function weighLine(w) {
    if (w.avg7 != null) return 'Moyenne 7 jours : ' + nf(w.avg7, 1) + ' kg' + (w.rate != null ? ' · ' + signed(w.rate * 100, 2) + ' %/sem.' : '');
    return w.last7 ? w.last7 + ' pesée' + (w.last7 > 1 ? 's' : '') + ' cette semaine : à partir de ' + w.need + ', le coach suit ta tendance.' : 'Pèse-toi au moins ' + w.need + ' fois par semaine : le coach suit ta tendance.';
  }
  // Ce que le coach remarque sur le poids, dit à l'athlète (le moteur ne change jamais la phase de lui-même)
  const NUT_TEXT = {
    'deficit-aggressive': 'Tu perds plus de 0,75 % par semaine depuis 2 semaines : le coach allège un peu (une série de moins en Volume et Modéré, RPE max −0,5).',
    'deficit-stable': 'Sèche déclarée, mais ton poids est stable ou monte depuis 2 semaines.',
    'maintenance-losing': 'Maintien déclaré, mais ton poids baisse de plus de 0,5 % par semaine.',
    'maintenance-gaining': 'Maintien déclaré, mais ton poids monte de plus de 0,5 % par semaine.',
    'surplus-stable': 'Prise de masse déclarée, mais ton poids est stable ou baisse depuis 2 semaines.',
    'surplus-fast': 'Tu prends du poids plus de 2 fois plus vite que la cible : prise de gras probable. L\'entraînement ne change pas.',
    F4: 'Perte de poids rapide : le coach la compte comme un signal de fatigue.',
  };
  function nutText(n) { return NUT_TEXT[n] || ''; }
  function whyText(why) { return why.map(function (t) { return t.replace('D/S', 'ratio deadlift/squat').replace('B/S', 'ratio bench/squat'); }).join(' ; '); }

  // =====================================================================================================
  // Séance
  // =====================================================================================================
  // ---------- Chrono de repos. Chaque série cochée le lance pour la durée que le moteur prescrit après elle (§9.8).
  // Ce n'est pas une donnée d'entraînement : il vit sur cet appareil, hors du document ({ w, day, id : la série qui l'a
  // lancé, from, sec, adj : secondes ajoutées ou retirées, fired : fin signalée }), et survit au rechargement de la page.
  const REST_KEY = 'coach-pl:v1:rest', REST_STALE = 3 * 3600 * 1000, REST_HIDE = 1800;
  let rest = null, clock = null, wake = null, audio = null, beeps = null;
  function restSave() {
    try { if (rest) localStorage.setItem(REST_KEY, JSON.stringify(rest)); else localStorage.removeItem(REST_KEY); } catch (e) { /* sans stockage, le chrono vit le temps de la page */ }
  }
  function restLoad() {
    try {
      const r = JSON.parse(localStorage.getItem(REST_KEY) || 'null');
      rest = r && r.id && r.day && r.from > 0 && r.sec > 0 ? { w: r.w, day: r.day, id: String(r.id), from: +r.from, sec: +r.sec, adj: +r.adj || 0, fired: !!r.fired } : null;
    } catch (e) { rest = null; }
  }
  function restLeft() { return rest ? rest.sec + rest.adj - (Date.now() - rest.from) / 1000 : 0; }
  function restStop() { if (!rest) return; rest = null; restSave(); arm(); }
  function restStart(id, sec) {
    if (!(sec > 0)) { restStop(); return; }
    rest = { w: app.doc.w, day: app.day, id: id, from: Date.now(), sec: sec, adj: 0, fired: false };
    restSave(); arm();
  }
  // Le chrono ne vaut que pour la séance en cours de la semaine en cours
  function restCheck() {
    if (!rest) return;
    const S = app.doc && app.doc.week.sessions[rest.day], age = Date.now() - rest.from;
    if (!app.doc || rest.w !== app.doc.w || !S || S.state !== 'active' || age > REST_STALE || age < -60000) restStop();
  }
  // Fin du repos : deux bips et une vibration (réglables dans le Profil). Les bips sont programmés sur l'horloge audio dès
  // que le chrono part : un minuteur de page peut être ralenti quand l'écran s'éteint. La sortie son ne s'ouvre que dans
  // un geste de l'athlète (la coche).
  function audioOn() {
    if (!app.doc || app.doc.profile.sound === false) return;
    try {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return;
      if (!audio) audio = new AC();
      if (audio.state === 'suspended') audio.resume().then(arm, function () {});
    } catch (e) { audio = null; }
  }
  function arm() {
    if (beeps) { beeps.forEach(function (o) { try { o.stop(); o.disconnect(); } catch (e) { /* déjà arrêté */ } }); beeps = null; }
    if (!rest || rest.fired || !audio || audio.state !== 'running' || !app.doc || app.doc.profile.sound === false) return;
    const left = restLeft();
    if (left <= 0) return;
    try {
      const t0 = audio.currentTime + left;
      beeps = [0, 0.3].map(function (dt) {
        const o = audio.createOscillator(), g = audio.createGain(), t = t0 + dt;
        o.type = 'sine'; o.frequency.value = 880;
        g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(0.35, t + 0.02); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.22);
        o.connect(g); g.connect(audio.destination);
        o.start(t); o.stop(t + 0.25);
        return o;
      });
    } catch (e) { beeps = null; }
  }
  function buzz(pattern) {
    try { if (app.doc && app.doc.profile.vibrate !== false && navigator.vibrate) navigator.vibrate(pattern); } catch (e) { /* pas de vibreur */ }
  }
  function fmtClock(s) { s = Math.max(0, Math.floor(s)); return Math.floor(s / 60) + ':' + pad(s % 60); }
  function paintRest() {
    if (!rest) return;
    const left = restLeft(), el = document.getElementById('rest');
    if (left <= 0 && !rest.fired) {
      rest.fired = true; restSave();
      if (left > -5 && document.visibilityState === 'visible') buzz([220, 120, 220]);   // remarqué bien après : plus la peine
    }
    if (left < -REST_HIDE) { restStop(); if (el) el.remove(); return; }
    if (!el) return;
    const over = left <= 0, total = rest.sec + rest.adj;
    el.className = 'rest' + (over ? ' over' : '');
    document.getElementById('rest-lbl').textContent = over ? 'Repos terminé' : 'Repos';
    document.getElementById('rest-time').textContent = over ? '+' + fmtClock(-left) : fmtClock(Math.ceil(left));
    document.getElementById('rest-bar').style.width = (over || !(total > 0) ? 100 : Math.max(0, Math.min(100, 100 * (1 - left / total)))) + '%';
  }
  function stopClock() { if (clock) { clearInterval(clock); clock = null; } }
  function startClock() {
    stopClock();
    if (!rest) return;
    paintRest();
    clock = setInterval(function () { if (rest) paintRest(); else stopClock(); }, 250);
  }
  function restRow() {
    const shift = function (d) { return function () { if (!rest) return; rest.adj += d; if (restLeft() > 0) rest.fired = false; restSave(); arm(); paintRest(); }; };
    return h('div', { class: 'rest', id: 'rest', role: 'timer' },
      h('div', { class: 'rest-track', 'aria-hidden': 'true' }, h('i', { id: 'rest-bar' })),
      h('div', { class: 'rest-clock' }, h('span', { class: 'eyebrow', id: 'rest-lbl' }, 'Repos'), h('output', { id: 'rest-time' }, fmtClock(Math.ceil(Math.max(0, restLeft()))))),
      h('button', { type: 'button', id: 'rest-minus', 'aria-label': '15 secondes de repos en moins', onclick: shift(-15) }, '−15'),
      h('button', { type: 'button', id: 'rest-plus', 'aria-label': '15 secondes de repos en plus', onclick: shift(15) }, '+15'),
      h('button', { type: 'button', id: 'rest-skip', 'aria-label': 'Arrêter le chrono', onclick: function () { restStop(); render(); } }, '✕'));
  }
  // Séries de la séance, par identifiant : le repos prescrit après chacune, et si elle est cochée
  function rowsOf(v) {
    const m = {};
    (v.items || []).forEach(function (V) {
      const px = 'x' + V.i + '-';
      (V.warmup || []).forEach(function (w, k) { m[px + 'warm-' + k] = { rest: w.rest, done: !!V.warmDone[k] }; });
      if (V.top) m[px + 'top'] = { rest: V.top.rest, done: V.top.state === 'done' };
      if (V.bo) V.bo.rows.forEach(function (r) { m[px + 'bo-' + r.k] = { rest: r.rest, done: r.state === 'done' }; });
      V.groups.forEach(function (g) { g.rows.forEach(function (r) { m[px + 'set-' + g.li + '-' + r.k] = { rest: r.rest, done: r.state === 'done' }; }); });
      if (V.opener) m[px + 'opener'] = { rest: V.opener.rest, done: V.opener.state === 'done' };
      if (V.mock) m[px + 'mock'] = { rest: V.mock.rest, done: V.mock.done.length > 0 };
    });
    (v.acc || []).forEach(function (a) { a.rows.forEach(function (r) { m['acc-' + a.accId + '-s' + r.k] = { rest: r.rest, done: r.state === 'done' }; }); });
    return m;
  }
  // À chaque affichage de la séance : la série qui vient d'être cochée lance le chrono ; sinon le chrono en cours suit sa
  // série (annulée : il s'arrête ; notée plus dure : le repos s'allonge sans repartir de zéro)
  function syncRest(v, S) {
    const rows = rowsOf(v), t = app.tmp.tick;
    app.tmp.tick = null;
    if (t) { const r = rows[t]; if (r && r.done && S.state === 'active') restStart(t, r.rest); return; }
    if (!rest || rest.day !== v.day || rest.w !== v.w) return;
    const r = rows[rest.id];
    if (!r || !r.done || !(r.rest > 0)) { restStop(); return; }
    if (r.rest !== rest.sec) { rest.sec = r.rest; if (restLeft() > 0) rest.fired = false; restSave(); arm(); }
  }

  // Écran allumé pendant la séance. Là où ce n'est pas permis (dans un artefact), on ne le demande pas, ou une seule fois.
  let wakeAsked = false, wakeOff = false;
  function keepAwake(on) {
    try {
      if (on && !wake && !wakeAsked && !wakeOff && navigator.wakeLock) {
        const fp = document.featurePolicy;
        if (fp && fp.allowsFeature && !fp.allowsFeature('screen-wake-lock')) { wakeOff = true; return; }
        wakeAsked = true;
        navigator.wakeLock.request('screen').then(function (w) { wakeAsked = false; wake = w; w.addEventListener('release', function () { wake = null; }); })
          .catch(function () { wakeAsked = false; if (document.visibilityState === 'visible') wakeOff = true; });
      }
      if (!on && wake) { wake.release().catch(function () {}); wake = null; }
    } catch (e) { /* écran allumé : confort seulement */ }
  }

  // ---------- Saisies
  // Il n'y a pas de bouton « Commencer » : la première saisie commence la séance (C.act). Avant elle, ce qui change le
  // contenu de la séance doit être tranché (question du deload, séances en retard), et une seule séance est en cours.
  const PUSH_TEXT = 'Aucun signal de fatigue sur le bloc. Tu peux refaire la semaine la plus dure une fois de plus avant ton deload, ou prendre le deload prévu.';
  function pushAnswer(yes, after) {
    const r = commit(function () { return C.answerPush(app.doc, yes); });
    if (yes) toast(r.applied ? 'Deload repoussé d\'une semaine.' : 'La semaine a déjà commencé : deload gardé.');
    else if (after) after();
  }
  function pushSheet(after) {
    openSheet(function () {
      return [h('h2', null, 'Tout est au vert'), h('p', { class: 'note' }, PUSH_TEXT),
        h('div', { class: 'actions' },
          h('button', { class: 'btn block soft', id: 'push-yes', onclick: function () { closeSheet(); pushAnswer(true); } }, 'Une semaine de plus'),
          h('button', { class: 'btn block ghost', id: 'push-no', onclick: function () { closeSheet(); pushAnswer(false, after); } }, 'Deload prévu'))];
    });
  }
  function dayList(days) {
    const names = days.map(function (d) { return C.DAY_LONG[d].toLowerCase(); });
    return names.length > 1 ? names.slice(0, -1).join(', ') + ' et ' + names[names.length - 1] : names[0];
  }
  // Séances prévues plus tôt dans la semaine et pas encore faites : les rattraper dans l'ordre, ou les passer (le mouvement
  // Lourd d'une séance passée est alors reporté par le moteur sur une séance qui reste, peut-être celle-ci).
  function lateSheet(day, late) {
    const list = dayList(late), first = C.DAY_LONG[late[0]].toLowerCase(), target = C.DAY_LONG[day].toLowerCase(), many = late.length > 1;
    openSheet(function () {
      return [h('h2', null, many ? 'Séances pas encore faites' : 'Séance de ' + first + ' pas faite'),
        h('p', { class: 'note' }, (many ? 'Celles de ' + list + '. Tu peux les rattraper dans l\'ordre' : 'Tu peux la faire maintenant') + ', ou passer directement à celle de ' + target +
          ' : dans ce cas le mouvement Lourd d\'une séance passée est reporté sur une séance qui reste quand c\'est possible, et le reste est abandonné.'),
        h('div', { class: 'actions' },
          h('button', { class: 'btn block', id: 'late-do', onclick: function () { openDay(late[0]); } }, 'Faire la séance de ' + first),
          h('button', { class: 'btn block ghost', id: 'late-skip', onclick: function () { closeSheet(); commit(function () { late.forEach(function (d) { C.skipSession(app.doc, d); }); }); toast((many ? 'Séances passées' : 'Séance passée') + ' : celle de ' + target + ' est à jour.'); } }, 'Passer ' + list + ', faire ' + target),
          h('button', { class: 'btn block quiet', id: 'late-cancel', onclick: closeSheet }, 'Annuler'))];
    });
  }
  function ready(retry) {
    const doc = app.doc, S = doc.week.sessions[app.day];
    if (S && S.state === 'active') return true;
    if (doc.pending && doc.pending.push) { pushSheet(retry); return false; }
    const late = C.before(doc, app.day);
    if (late.length) { lateSheet(app.day, late); return false; }
    const other = activeDay();
    if (other && other !== app.day) {
      confirmSheet({ title: 'Séance de ' + C.DAY_LONG[other].toLowerCase() + ' en cours', text: 'Elle sera terminée avec ce qui est déjà coché, puis celle-ci commence.', yesLabel: 'Terminer l\'autre séance', noLabel: 'Annuler',
        yes: function () { C.finishSession(app.doc, other, Date.now()); restStop(); save(); retry(); } });
      return false;
    }
    return true;
  }
  // Deux touchers coup sur coup au même endroit ne cochent pas deux séries, et ne décochent pas celle qu'on vient de cocher
  let lastTick = -1e9;
  function bounced(peek) {
    const t = performance.now(), b = t - lastTick < UI.bounce;
    if (!b && !peek) lastTick = t;
    return b;
  }
  // Une saisie de séance. o.tick : identifiant de la série cochée (elle lance le chrono de repos). o.dock : geste fait
  // depuis la barre du bas (les exercices reprennent leur état automatique : celui de la prochaine série est ouvert) ;
  // sinon l'exercice touché reste ouvert.
  function act(a, o) {
    o = o || {};
    if (!ready(function () { act(a, o); })) return;
    if (o.tick) { audioOn(); buzz(12); app.tmp.tick = o.tick; app.tmp.focus = a.t === 'acc' ? 'acc:' + a.accId : a.key ? 'x:' + a.key : null; }
    if (o.dock) app.open = {};
    else if (a.key) { Object.keys(app.open).forEach(function (k) { if (k !== a.key) delete app.open[k]; }); app.open[a.key] = true; }
    commit(function () { C.act(app.doc, app.day, a, app.today, Date.now()); });
  }
  function tickAct(a, id, dock) { if (!bounced()) act(a, { tick: id, dock: !!dock }); }
  const ZONE_TEXT = {
    red: 'Journée rouge : RPE −0,5 et 7 au plus, séries au minimum, une série de renforcement en moins.',
    orange: 'Journée orange : RPE −0,5 et une série de moins par mouvement principal.',
    normal: 'La séance prévue.',
    green_plus: 'Grande forme : +0,5 RPE sur les top sets, sans dépasser le plafond du bloc.',
  };
  const RULE_TEXT = { 2: 'Top set plus dur que prévu : une back-off de moins.', 3: 'Top set à la limite : une seule back-off, à −10 %.', 4: 'Top set plus facile : back-offs recalculées plus lourdes.', 5: 'Top set raté : la back-off est facultative.' };
  const PASS_TEXT = { opener_hard: 'Ouverture déjà dure : on s\'arrête là pour ce lift.', second_hard: '2e essai au-dessus de RPE 8 : pas de 3e essai.', missed: 'Essai raté : on s\'arrête là pour ce lift.', too_close: 'L\'essai suivant serait trop proche du précédent.', no_rpe: 'Sans RPE, pas d\'essai de plus.', done: 'Les trois essais sont faits.' };
  function itemDone(V, S) {
    if (V.stopped) return true;
    if (V.top && V.top.state === 'todo') return false;
    if (V.bo && (V.bo.locked || (V.bo.optional && !V.bo.choice) || V.bo.rows.some(function (r) { return r.state === 'todo'; }))) return false;
    if (V.groups.some(function (g) { return g.rows.some(function (r) { return r.state === 'todo'; }); })) return false;
    if (V.opener && V.opener.state === 'todo') return false;
    if (V.mock && V.mock.next && !((S.items[V.key] || {}).mockEnd)) return false;
    return true;
  }
  function setMoreSheet(title, opts, fn) {
    openSheet(function () {
      return [h('h2', null, title), h('div', { class: 'actions' }, opts.map(function (o) { return h('button', { class: 'btn block ghost', id: 'more-' + o[0], onclick: function () { closeSheet(); fn(o[0]); } }, o[1]); }),
        h('button', { class: 'btn block quiet', id: 'more-cancel', onclick: closeSheet }, 'Annuler'))];
    });
  }
  // Autres réponses qu'une coche, depuis la ligne de la série ou depuis la barre du bas
  function topMore(V, id) {
    setMoreSheet(V.top.line.kind === 'single' ? 'Ce single était…' : 'Ce top set était…', [['easier', 'Plus facile que prévu'], ['harder', 'Plus dur que prévu'], ['failed', 'Raté']],
      function (x) { app.tmp.loadEdit = null; app.tmp.reveal = 'x' + V.i + '-topset'; act({ t: 'top', key: V.key, status: x, gap: null, repsDone: null }, { tick: id }); });
  }
  function boMore(key, k, id, dock) {
    setMoreSheet('Cette back-off…', [['easier', 'Plus facile que prévu'], ['harder', 'Plus dure (1 RPE au-dessus)'], ['limit', 'À la limite (2 RPE au-dessus)'], ['failed', 'Ratée'], ['skip', 'Pas faite']],
      function (x) { if (dock) app.tmp.reveal = true; act({ t: 'bo', key: key, k: k, s: x }, { tick: x === 'skip' ? null : id, dock: dock }); });
  }
  function lineMore(key, li, k, id, dock) {
    setMoreSheet('Cette série…', [['failed', 'Ratée'], ['skip', 'Pas faite']],
      function (x) { if (dock) app.tmp.reveal = true; act({ t: 'set', key: key, li: li, k: k, s: x }, { tick: x === 'failed' ? id : null, dock: dock }); });
  }
  function accMore(a, dock) {
    setMoreSheet(a.name, [['reps', 'Autres reps que prévu'], ['skip', 'Pas fait aujourd\'hui']], function (x) {
      if (x === 'reps') { app.tmp.accDetail = a.accId; app.tmp.reveal = 'acc-' + a.accId; render(); return; }
      if (dock) app.tmp.reveal = true;
      act({ t: 'acc', accId: a.accId, res: 'skip' }, { dock: dock });
    });
  }
  function painSheet(V) {
    const st = { zone: P.PAIN_ZONES.shoulder.lifts.indexOf(V.lift) >= 0 ? 'shoulder' : V.lift === 'squat' ? 'knee' : 'low_back', score: null };
    const draw = function () {
      openSheet(function () {
        return [h('h2', null, 'Douleur'), h('p', { class: 'note' }, 'Une vraie douleur, pas la fatigue ni la brûlure de l\'effort. À 4 sur 10 ou plus, on arrête cet exercice pour aujourd\'hui.'),
          h('p', { class: 'ask' }, 'Où ?'),
          h('div', { class: 'chips' }, Object.keys(P.PAIN_ZONES).map(function (z) { return chip(P.PAIN_ZONES[z].label, st.zone === z, function () { st.zone = z; draw(); }, 'pain-zone-' + z); })),
          h('p', { class: 'ask' }, 'Intensité, de 1 à 10'),
          h('div', { class: 'chips' }, [1, 2, 3, 4, 5, 6, 7, 8, 9, 10].map(function (n) { return chip(String(n), st.score === n, function () { st.score = n; draw(); }, 'pain-score-' + n, 'sq'); })),
          h('div', { class: 'actions' },
            h('button', { class: 'btn block', id: 'pain-ok', disabled: st.score == null, onclick: function () { closeSheet(); act({ t: 'pain', zone: st.zone, score: st.score, key: V.key, exId: V.exId }); } }, 'Enregistrer'),
            h('button', { class: 'btn block ghost', id: 'pain-cancel', onclick: closeSheet }, 'Annuler'))];
      });
    };
    draw();
  }

  // ---------- Exercices
  // Une série à cocher : o = { id, label, sub, state, mark, bad, onOk, onMore, onUndo }. La coche vaut « faite, au RPE prévu ».
  function setRow(o) {
    const kids = [h('div', { class: 'lbl' }, o.label, o.sub ? h('small', null, o.sub) : null)];
    if (o.state === 'todo') {
      if (o.onMore) kids.push(h('button', { class: 'more', type: 'button', id: o.id + '-more', 'aria-label': 'Autre réponse', onclick: o.onMore }, '···'));
      kids.push(h('button', { class: 'ok', type: 'button', id: o.id + '-ok', 'aria-label': 'Série faite', onclick: o.onOk }, '✓'));
    } else if (o.state === 'done' || o.state === 'skipped') {
      if (o.onUndo) kids.push(h('button', { class: 'undo', type: 'button', id: o.id + '-undo', onclick: function () { if (!bounced(true)) o.onUndo(); } }, 'annuler'));
      kids.push(h('span', { class: 'mark' + (o.bad ? ' bad' : '') }, o.mark || (o.state === 'done' ? '✓' : 'pas faite')));
    } else kids.push(h('span', { class: 'mark' }, o.state === 'locked' ? 'après le top set' : 'arrêtée'));
    return h('div', { class: 'set ' + o.state, id: o.id }, kids);
  }
  const BO_MARK = { ok: '✓', easier: '✓ facile', harder: '✓ dure', limit: '✓ à la limite', failed: 'ratée', skip: 'pas faite' };
  // Le top set : la charge, les disques, et la validation. Une coche s'il était au RPE prévu ; sinon l'écart, en un geste aussi.
  function topBlock(V) {
    const T = V.top, line = T.line, inp = T.inp, key = V.key, px = 'x' + V.i + '-', lift = LIFT[V.lift].toLowerCase();
    const setTop = function (patch) {
      const cur = inp || {};
      act(Object.assign({ t: 'top', key: key, status: cur.status, gap: cur.gap, repsDone: cur.repsDone, technique: cur.technique, sticking: cur.sticking }, patch), { tick: inp ? null : px + 'top' });
    };
    const out = [h('div', { class: 'presc' }, h('div', { class: 'big-num' }, kg(line.load), h('small', null, 'kg')),
      h('div', { class: 'what' }, h('b', null, '1 × ' + line.reps + (line.reps > 1 ? ' reps' : ' rep')), ' · RPE ' + rp(line.rpe), T.control ? ' · single de contrôle' : T.kind === 'calib' ? ' · calibration' : '')),
      barView(line.load)];
    if (Math.abs(line.load - T.base) > 1e-9) out.push(h('p', { class: 'small muted' }, (Math.abs(line.load - T.prescribed) > 1e-9 ? 'Charge choisie par toi' : 'Charge ajustée d\'après la série témoin') + ' (prévu : ' + kg(T.base) + ' kg). À cette charge, ta réponse sert de vraie mesure de ta force.'));
    if (T.state === 'stopped') { out.push(h('p', { class: 'note' }, 'Non fait.')); return h('div', { class: 'topset', id: px + 'topset' }, out); }
    if (!inp) {
      out.push(app.tmp.loadEdit === key
        ? h('div', { class: 'row wrap' }, h('div', { class: 'stepper' },
            h('button', { type: 'button', id: px + 'load-minus', 'aria-label': 'Moins lourd', onclick: function () { act({ t: 'load', key: key, load: Math.max(20, line.load - V.inc) }); } }, '−'),
            h('output', null, kg(line.load) + ' kg'),
            h('button', { type: 'button', id: px + 'load-plus', 'aria-label': 'Plus lourd', onclick: function () { act({ t: 'load', key: key, load: line.load + V.inc }); } }, '+')),
            h('button', { class: 'link', type: 'button', id: px + 'load-reset', onclick: function () { app.tmp.loadEdit = null; act({ t: 'load', key: key, load: null }); } }, 'revenir à la charge prévue'))
        : h('button', { class: 'link', type: 'button', id: px + 'load-edit', onclick: function () { app.tmp.loadEdit = key; render(); } }, 'Changer la charge'));
    }
    const pick = function (st) {
      return function () {
        if (inp ? inp.status === st : bounced()) return;
        app.tmp.loadEdit = null; setTop({ status: st, gap: null, repsDone: null });
      };
    };
    const pressed = function (st) { return String(!!inp && inp.status === st); };
    out.push(h('div', { class: 'valid' + (inp ? ' answered' : ''), role: 'group', 'aria-label': 'Comment était le top set ?' },
      h('button', { type: 'button', class: 'v-as_planned', id: px + 'top-as_planned', 'aria-pressed': pressed('as_planned'), onclick: pick('as_planned') }, '✓ Fait', h('small', null, 'à RPE ' + rp(line.rpe) + ', comme prévu')),
      [['easier', 'Plus facile', 'plus de marge'], ['harder', 'Plus dur', 'moins de marge'], ['failed', 'Raté', 'reps manquées']].map(function (b) {
        return h('button', { type: 'button', class: 'v-' + b[0], id: px + 'top-' + b[0], 'aria-pressed': pressed(b[0]), onclick: pick(b[0]) }, b[1], h('small', null, b[2]));
      })));
    if (!inp) return h('div', { class: 'topset', id: px + 'topset' }, out);
    if (inp.status === 'easier') out.push(h('div', null, h('p', { class: 'ask' }, 'De combien ? (facultatif)'),
      h('div', { class: 'chips' }, [[1, '1 rep de plus possible'], [2, '2 reps'], [3, '3 ou plus']].map(function (g) { return chip(g[1], inp.gap === g[0], function () { setTop({ gap: inp.gap === g[0] ? null : g[0] }); }, px + 'gap-' + g[0]); }))));
    if (inp.status === 'harder') out.push(h('div', null, h('p', { class: 'ask' }, 'De combien ? (facultatif)'),
      h('div', { class: 'chips' }, [[1, '1 rep de moins en réserve'], [2, 'À la limite']].map(function (g) { return chip(g[1], inp.gap === g[0], function () { setTop({ gap: inp.gap === g[0] ? null : g[0] }); }, px + 'gap-' + g[0]); }))));
    if (inp.status === 'failed' && line.reps > 1) {
      const done = inp.repsDone == null ? Math.max(0, line.reps - 1) : inp.repsDone, opts = [];
      for (let r = 0; r < line.reps; r++) opts.push(r);
      out.push(h('div', null, h('p', { class: 'ask' }, 'Reps réussies'),
        h('div', { class: 'chips' }, opts.map(function (r) { return chip(String(r), done === r, function () { setTop({ repsDone: r }); }, px + 'reps-' + r, 'sq'); }))));
    }
    if (inp.status === 'harder' || inp.status === 'failed') out.push(h('div', null, h('p', { class: 'ask' }, 'Où ça a coincé ? (facultatif)'),
      h('div', { class: 'chips' }, Object.keys(T.sticking).map(function (p) { return chip(T.sticking[p].ask, inp.sticking === p, function () { act({ t: 'topmore', key: key, sticking: inp.sticking === p ? null : p }); }, px + 'stick-' + p); }))));
    out.push(h('label', { class: 'switch small' }, h('input', { type: 'checkbox', id: px + 'technique', checked: !!inp.technique, onchange: function (e) { act({ t: 'topmore', key: key, technique: e.target.checked }); } }), h('span', null, 'Technique dégradée sur cette série')));
    const d = T.after - T.before;
    out.push(h('p', { class: 'result', id: px + 'result' }, Math.abs(d) < 0.005
      ? 'e1RM ' + lift + ' confirmé : ' + nf(T.after, 1) + ' kg.'
      : ['e1RM ' + lift + ' : ', h('b', null, nf(T.before, 1) + ' → ' + nf(T.after, 1) + ' kg'), ' (', h('span', { class: 'delta ' + (d > 0 ? 'up' : 'down') }, signed(d, 1)), ')', T.outlier ? ' · écart inhabituel, pris en compte prudemment' : '']));
    if (T.repeatedFail) out.push(h('p', { class: 'small' }, 'Deuxième échec en deux semaines sur ce créneau : le coach le note comme un signal technique.'));
    out.push(h('button', { class: 'link', type: 'button', id: px + 'top-undo', onclick: function () { if (!bounced(true)) act({ t: 'top', key: key, status: null }); } }, 'Annuler la validation'));
    return h('div', { class: 'topset', id: px + 'topset' }, out);
  }
  function boBlock(V) {
    const B = V.bo, key = V.key, line = B.line, px = 'x' + V.i + '-', out = [];
    out.push(h('p', { class: 'sub-h' }, 'Back-offs'));
    if (!B.locked && B.rule > 1 && RULE_TEXT[B.rule]) out.push(h('p', { class: 'small' }, RULE_TEXT[B.rule]));
    if (!B.locked && B.optional && !V.stopped) {
      out.push(h('div', { class: 'chips' },
        chip('J\'arrête là', B.choice === 'stop', function () { act({ t: 'bochoice', key: key, choice: 'stop' }); }, px + 'bo-stop'),
        chip('Une série à ' + kg(line.load) + ' kg', B.choice === 'one', function () { act({ t: 'bochoice', key: key, choice: 'one' }); }, px + 'bo-one')));
    }
    out.push(h('div', { class: 'sets' }, B.rows.map(function (r) {
      const id = px + 'bo-' + r.k;
      return setRow({ id: id, state: B.locked && r.state === 'todo' ? 'locked' : r.state, label: h('b', null, line.reps + ' reps · ' + kg(r.load) + ' kg'), sub: 'Série ' + (r.k + 1) + ' sur ' + B.rows.length + ' · RPE ' + rp(line.rpe),
        mark: BO_MARK[r.s], bad: r.s === 'failed', onOk: function () { tickAct({ t: 'bo', key: key, k: r.k, s: 'ok' }, id); },
        onMore: function () { boMore(key, r.k, id, false); },
        onUndo: function () { act({ t: 'bo', key: key, k: r.k, s: null }); } });
    })));
    if (B.stop && B.stop.reason === 'rpe') out.push(h('div', { class: 'banner warn', id: px + 'bo-stopped' }, h('p', null, h('b', null, 'On arrête les back-offs ici. '), 'Cette série était bien au-dessus du RPE prévu : en ajouter coûterait plus qu\'elles ne rapportent.'),
      B.stop.lighter ? h('button', { class: 'btn sm ghost', id: px + 'bo-lighter', onclick: function () { act({ t: 'bolighter', key: key, on: true }); } }, 'Continuer à ' + kg(B.stop.lighter) + ' kg (−5 %)') : null));
    if (B.stop && B.stop.reason === 'failed') out.push(h('div', { class: 'banner warn' }, 'Série ratée : l\'exercice s\'arrête là pour aujourd\'hui.'));
    return out;
  }
  function groupBlock(V, g) {
    const l = g.line, key = V.key, px = 'x' + V.i + '-', out = [];
    const title = l.kind === 'deload' ? 'Deload' : l.kind === 'backoff' || l.kind === 'pct' ? 'Séries légères' : 'Séries';
    if (V.top || V.opener || V.groups.length > 1) out.push(h('p', { class: 'sub-h' }, title));
    out.push(h('div', { class: 'sets' }, g.rows.map(function (r) {
      const id = px + 'set-' + g.li + '-' + r.k;
      return setRow({ id: id, state: r.state,
        label: h('b', null, l.reps + (l.reps > 1 ? ' reps' : ' rep') + ' · ' + kg(l.load) + ' kg'), sub: 'Série ' + (r.k + 1) + ' sur ' + g.rows.length + (l.rpe != null ? ' · RPE ' + rp(l.rpe) : l.pctLabel ? ' · ' + l.pctLabel : ''),
        mark: r.s === 'failed' ? 'ratée' : r.s === 'skip' ? 'pas faite' : '✓', bad: r.s === 'failed',
        onOk: function () { tickAct({ t: 'set', key: key, li: g.li, k: r.k, s: 'ok' }, id); },
        onMore: function () { lineMore(key, g.li, r.k, id, false); },
        onUndo: function () { act({ t: 'set', key: key, li: g.li, k: r.k, s: null }); } });
    })));
    if (g.canFeel && g.done > 0 && !V.stopped) {
      const f = g.feel && g.feel.status;
      out.push(h('div', null, h('p', { class: 'ask' }, 'Ressenti (facultatif)'), h('div', { class: 'chips' },
        [['easier', 'Plus facile que prévu'], ['harder', 'Plus dur que prévu']].map(function (x) { return chip(x[1], f === x[0], function () { act({ t: 'feel', key: key, status: f === x[0] ? null : x[0] }); }, px + 'feel-' + x[0]); }))));
    }
    return out;
  }
  function rpeChips(id, value, fn, list) {
    return h('div', { class: 'chips' }, list.map(function (r) { return chip(rp(r), value === r, function () { fn(r); }, id + '-' + String(r).replace('.', '_'), 'sq'); }));
  }
  // Essais (mock meet, compétition d'entraînement, jour J) : réussi ou raté, puis le RPE ; le coach calcule l'essai suivant.
  // o = { id, planned, done, next, pass, end, onAdd(essai), onUndo, onEnd }
  function attemptsBlock(o) {
    const out = [];
    out.push(h('p', { class: 'small muted' }, 'Prévu : ouverture ' + kg(o.planned.opener) + ' · 2e ' + kg(o.planned.second) + ' · 3e ' + kg(o.planned.third) + ' kg'));
    if (o.done.length) out.push(h('div', null, o.done.map(function (a, i) {
      return h('div', { class: 'attempt' }, h('span', { class: 'n' }, 'Essai ' + (i + 1)), h('b', null, kg(a.load) + ' kg'),
        h('span', { class: a.made ? 'delta up' : 'delta down' }, a.made ? 'réussi' + (a.rpe != null ? ' @ ' + rp(a.rpe) : '') : 'raté'));
    })));
    if (o.done.length) out.push(h('button', { class: 'link', type: 'button', id: o.id + '-undo', onclick: o.onUndo }, 'Annuler le dernier essai'));
    if (o.next && !o.end) {
      const pend = app.tmp.attempt === o.id;
      out.push(h('div', { class: 'topset', id: o.id + '-next' },
        h('div', { class: 'presc' }, h('div', { class: 'big-num' }, kg(o.next.load), h('small', null, 'kg')), h('div', { class: 'what' }, h('b', null, 'Essai ' + (o.done.length + 1)), o.next.rule === 'retake' ? ' · même charge' : '')),
        barView(o.next.load),
        pend ? [h('p', { class: 'ask' }, 'Réussi. À quel RPE ?'), rpeChips(o.id + '-rpe', null, function (r) { app.tmp.attempt = null; o.onAdd({ load: o.next.load, made: true, rpe: r }); }, [7, 7.5, 8, 8.5, 9, 9.5, 10])]
          : h('div', { class: 'row' },
            h('button', { class: 'btn grow', id: o.id + '-made', onclick: function () { app.tmp.attempt = o.id; render(); } }, 'Réussi'),
            h('button', { class: 'btn grow ghost', id: o.id + '-missed', onclick: function () { o.onAdd({ load: o.next.load, made: false, rpe: 10 }); } }, 'Raté')),
        o.onEnd && o.done.length ? h('button', { class: 'link', type: 'button', id: o.id + '-end', onclick: o.onEnd }, 'Arrêter ce lift ici') : null));
    } else if (o.pass && PASS_TEXT[o.pass]) out.push(h('p', { class: 'small' }, PASS_TEXT[o.pass]));
    return out;
  }
  function exerciseCard(V, S, cur) {
    const done = itemDone(V, S), key = V.key, px = 'x' + V.i + '-';
    const isOpen = app.open[key] != null ? app.open[key] : (cur === key);
    const first = V.top ? V.top.line : V.opener ? V.opener.line : V.mock ? null : V.groups[0] && V.groups[0].line;
    const head = h('button', { class: 'ex-head', type: 'button', id: 'ex-' + V.i, 'aria-expanded': String(isOpen), onclick: function () { app.open[key] = !isOpen; render(); } },
      h('div', { class: 'grow' }, h('h3', null, V.name, ' ', V.roleLabel ? h('span', { class: 'role ' + V.role }, V.roleLabel) : null),
        h('p', { class: 'sub' }, V.mock ? (V.mock.mode === 'training' ? 'Essais en direct' : 'Mock meet : essais en direct') : first ? lineTxt(first) + ' · ' + kg(first.load) + ' kg' : '')),
      h('span', { class: 'state', 'aria-hidden': 'true' }, V.stopped ? '–' : '✓'));
    const body = [];
    if (V.replaces) body.push(h('p', { class: 'small' }, 'Remplace ' + (P.EXERCISES[V.replaces] ? P.EXERCISES[V.replaces].name.toLowerCase() : V.replaces) + ' aujourd\'hui.'));
    if (V.movedFrom) body.push(h('p', { class: 'small' }, 'Reporté de la séance de ' + C.DAY_LONG[V.movedFrom].toLowerCase() + '.'));
    if (V.pain) body.push(h('p', { class: 'small' }, 'Adapté à cause de la douleur : RPE plafonné à 7.'));
    if (V.partialDeload) body.push(h('p', { class: 'small' }, 'Deload sur ce lift cette semaine.'));
    if (V.note) body.push(h('p', { class: 'small muted' }, cap(V.note) + '.'));
    const painRec = (S.painNew || []).filter(function (r) { return r.key === key; }).sort(function (a, b) { return b.score - a.score; })[0];
    if (V.stopped) {
      body.push(h('div', { class: 'banner ' + (V.stopped === 'pain' ? 'bad' : 'warn') },
        h('p', null, V.stopped === 'pain' ? 'Douleur ' + painRec.score + '/10 : exercice arrêté pour aujourd\'hui. Le coach adaptera les prochaines séances.' : V.stopped === 'cut' ? 'Coupé aujourd\'hui, faute de temps.' : 'Exercice arrêté.'),
        V.stopped === 'athlete' ? h('button', { class: 'btn sm ghost', id: px + 'unstop', onclick: function () { act({ t: 'stop', key: key, on: false }); } }, 'Reprendre l\'exercice') : null,
        V.stopped === 'pain' ? h('button', { class: 'btn sm ghost', id: px + 'unpain', onclick: function () { act({ t: 'pain', zone: painRec.zone, key: key, score: null }); } }, 'Annuler la douleur') : null));
    } else if (painRec) body.push(h('p', { class: 'small' }, 'Douleur notée : ' + painRec.score + '/10 (' + (C.ZONES[painRec.zone] || '').toLowerCase() + ').'));
    // Échauffement (chaque palier se coche, et lance son repos) et série témoin
    if (V.warmup && V.warmup.length && !V.stopped) {
      body.push(h('p', { class: 'sub-h' }, 'Échauffement'),
        h('div', { class: 'warm' }, V.warmup.map(function (w, k) {
          const id = px + 'warm-' + k, on = !!V.warmDone[k];
          return h('button', { type: 'button', id: id, class: w.witness ? 'wit' : '', 'aria-pressed': String(on),
            onclick: function () { if (!on) tickAct({ t: 'warm', key: key, k: k, on: true }, id); else if (!bounced(true)) act({ t: 'warm', key: key, k: k, on: false }); } },
            (w.bar ? 'barre' : kg(w.load)) + ' × ' + w.reps + (w.repsTo ? '–' + w.repsTo : '') + (w.witness ? ' · témoin' : ''));
        })));
      const wit = V.warmup.filter(function (w) { return w.witness; })[0];
      if (wit && V.top && !V.top.inp) {
        const f = (S.items[key] || {}).witness || null;
        body.push(h('div', null, h('p', { class: 'ask' }, 'La série témoin (' + kg(wit.load) + ' kg) était… (facultatif)'),
          h('div', { class: 'chips' }, [['easier', 'Plus facile'], ['normal', 'Normale'], ['harder', 'Plus dure']].map(function (x) { return chip(x[1], f === x[0], function () { act({ t: 'witness', key: key, feel: f === x[0] ? null : x[0] }); }, px + 'witness-' + x[0]); }))));
      }
    }
    if (V.top) { if (V.warmup && V.warmup.length && !V.stopped) body.push(h('p', { class: 'sub-h' }, V.top.line.kind === 'single' ? 'Single' : 'Top set')); body.push(topBlock(V)); }
    if (V.bo) body.push(boBlock(V));
    if (V.opener) {
      const O = V.opener, oin = O.inp, made = !!oin && oin.made !== false, oid = px + 'opener';
      body.push(h('div', { class: 'topset', id: oid },
        h('div', { class: 'presc' }, h('div', { class: 'big-num' }, kg(O.line.load), h('small', null, 'kg')), h('div', { class: 'what' }, h('b', null, 'Ouverture · 1 rep'), ' · comme en compétition')),
        barView(O.line.load),
        V.stopped ? h('p', { class: 'note' }, 'Non fait.') : h('div', { class: 'row' },
          h('button', { class: 'btn grow' + (oin && !made ? ' ghost' : ''), id: px + 'opener-made', 'aria-pressed': String(made), onclick: function () { act({ t: 'opener', key: key, made: true, rpe: made ? oin.rpe : null }, { tick: oin ? null : oid }); } }, made ? '✓ Réussie' : 'Réussie'),
          h('button', { class: 'btn grow ghost', id: px + 'opener-missed', 'aria-pressed': String(!!oin && !made), onclick: function () { act({ t: 'opener', key: key, made: false, rpe: 10 }, { tick: oin ? null : oid }); } }, oin && !made ? '✗ Ratée' : 'Ratée')),
        made && !V.stopped ? [h('p', { class: 'ask' }, 'À quel RPE ?'), rpeChips(px + 'opener-rpe', oin.rpe, function (r) { act({ t: 'opener', key: key, made: true, rpe: r }); }, [6, 6.5, 7, 7.5, 8, 8.5, 9, 9.5])] : null,
        O.check && (!made || oin.rpe != null) ? h('p', { class: 'result' }, O.check.changed ? ['Ouverture abaissée à ', h('b', null, kg(O.check.opener) + ' kg'), O.check.reason === 'missed' ? ' (ratée aujourd\'hui).' : O.check.reason === 'hard' ? ' (trop dure aujourd\'hui : −5 %).' : ' (un peu trop dure : −2,5 kg).'] : ['Ouverture confirmée : ', h('b', null, kg(O.check.opener) + ' kg'), '.']) : null,
        oin && !V.stopped ? h('button', { class: 'link', type: 'button', id: px + 'opener-undo', onclick: function () { act({ t: 'opener', key: key, made: null, rpe: null }); } }, 'Annuler la validation') : null));
    }
    if (V.mock && !V.stopped) {
      const M = V.mock, sIt = S.items[key] || {};
      body.push(attemptsBlock({ id: 'mock-' + V.i, planned: M.planned, done: M.done, next: M.next, pass: M.pass, end: !!sIt.mockEnd,
        onAdd: function (a) { act({ t: 'mock', key: key, attempts: M.done.concat([a]) }, { tick: px + 'mock' }); },
        onUndo: function () { act({ t: 'mock', key: key, attempts: M.done.slice(0, -1) }); },
        onEnd: function () { act({ t: 'mock', key: key, attempts: M.done, end: true }); } }));
      if (sIt.mockEnd && M.next) body.push(h('p', { class: 'small' }, 'Lift arrêté ici.'));
      if (M.after != null && Math.abs(M.after - M.before) > 0.005) body.push(h('p', { class: 'result' }, 'e1RM ' + LIFT[V.lift].toLowerCase() + ' : ', h('b', null, nf(M.before, 1) + ' → ' + nf(M.after, 1) + ' kg')));
    }
    V.groups.forEach(function (g) { body.push(groupBlock(V, g)); });
    if (!V.stopped) body.push(h('div', { class: 'links' },
      h('button', { class: 'link', type: 'button', id: px + 'pain', onclick: function () { painSheet(V); } }, 'Douleur ?'),
      h('button', { class: 'link', type: 'button', id: px + 'stop', onclick: function () { act({ t: 'stop', key: key, on: true }); } }, 'Arrêter cet exercice')));
    return h('section', { class: 'card ex' + (done ? (V.stopped ? ' stopped' : ' done') : '') + (isOpen ? '' : ' closed'), id: 'card-' + V.i }, head, h('div', { class: 'ex-body' }, body));
  }
  const ACC_CHANGE = { reps_up: 'Prochaine fois : une rep de plus par série.', load_up: 'Toutes les séries en haut de plage : charge en hausse la prochaine fois.', load_down: 'Sous la plage : charge un peu plus légère la prochaine fois.',
    range_up: 'Bravo : le haut de plage monte d\'une rep.', level_up: 'Niveau suivant débloqué pour les tractions.', level_down: 'Retour au niveau précédent pour les tractions.', below_range: 'Sous la plage : on remonte d\'une rep par séance.', assist: 'Sous la plage : aide-toi d\'un élastique.', max: 'Au maximum prévu : on garde.' };
  // Renforcement : une pastille par série, aux reps visées. Toutes cochées, l'exercice progresse (double progression).
  function accCard(v) {
    if (!v.acc || !v.acc.length) return null;
    const rows = v.acc.map(function (a) {
      const inp = a.inp || {}, id = 'acc-' + a.accId;
      const range = a.reps[0] === a.reps[1] ? String(a.reps[0]) : a.reps[0] + '–' + a.reps[1];
      const kids = [h('div', { class: 'row' },
        h('div', { class: 'grow' }, h('h3', null, a.name), h('p', { class: 'small muted' }, a.sets + ' × ' + range + ' reps · ' + reserve(a.rir) + (a.frozen || a.reps[0] === a.reps[1] ? '' : ' · vise ' + a.target) + (a.pain ? ' · adapté (douleur)' : ''))),
        a.noLoad ? null : h('label', { class: 'row', style: 'gap:6px' },
          // La charge s'enregistre sans redessiner la page (le clic qui suit la saisie n'est pas perdu), et sans commencer la séance
          h('input', { id: id + '-load', class: 'inp num', style: 'width:84px;min-height:44px', type: 'text', inputmode: 'decimal', autocomplete: 'off', placeholder: '—', 'aria-label': 'Charge pour ' + a.name, disabled: a.state === 'stopped' || a.state === 'skipped', value: a.load == null ? '' : kg(a.load),
            onchange: function (e) { C.input(app.doc, app.day, { t: 'acc', accId: a.accId, load: parseNum(e.target.value) }); save(); } }),
          h('span', { class: 'small muted' }, a.unit || 'kg')))];
      if (a.state === 'stopped') kids.push(h('p', { class: 'small' }, 'Coupé, faute de temps.'));
      else if (inp.res === 'reps' || inp.res === 'skip') {
        kids.push(h('div', { class: 'row' },
          h('p', { class: 'small grow' }, inp.res === 'skip' ? 'Pas fait. ' : [h('b', null, '✓ Fait' + (inp.reps ? ' : ' + inp.reps.join(', ') + ' reps' : '') + '. '), a.change && ACC_CHANGE[a.change] ? ACC_CHANGE[a.change] : '']),
          h('button', { class: 'link', type: 'button', id: id + '-undo', onclick: function () { act({ t: 'acc', accId: a.accId, res: null }); } }, 'annuler')));
      } else if (app.tmp.accDetail === a.accId) {
        const reps = (inp.reps && inp.reps.length === a.sets ? inp.reps : Array.apply(null, Array(a.sets)).map(function () { return a.target; })).slice();
        kids.push(h('div', { class: 'row wrap' }, reps.map(function (r, k) {
          return h('div', { class: 'stepper' },
            h('button', { type: 'button', id: id + '-r' + k + '-minus', 'aria-label': 'Série ' + (k + 1) + ' : une rep de moins', onclick: function () { reps[k] = Math.max(0, r - 1); act({ t: 'acc', accId: a.accId, reps: reps }); } }, '−'),
            h('output', null, r + ' reps'),
            h('button', { type: 'button', id: id + '-r' + k + '-plus', 'aria-label': 'Série ' + (k + 1) + ' : une rep de plus', onclick: function () { reps[k] = r + 1; act({ t: 'acc', accId: a.accId, reps: reps }); } }, '+'));
        })), h('div', { class: 'row' },
          h('button', { class: 'btn sm grow', id: id + '-detail-ok', onclick: function () { app.tmp.accDetail = null; tickAct({ t: 'acc', accId: a.accId, res: 'reps', reps: reps }, id + '-s' + (a.sets - 1)); } }, 'Valider ces reps'),
          h('button', { class: 'btn sm ghost', id: id + '-detail-cancel', onclick: function () { app.tmp.accDetail = null; render(); } }, 'Annuler')));
      } else {
        kids.push(h('div', { class: 'acc-sets', role: 'group', 'aria-label': 'Séries de ' + a.name }, a.rows.map(function (r) {
          const on = r.state === 'done', sid = id + '-s' + r.k;
          return h('button', { class: 'n', type: 'button', id: sid, 'aria-pressed': String(on), 'aria-label': 'Série ' + (r.k + 1) + (on ? ' : faite' : ''),
            onclick: function () {
              if (!on) tickAct({ t: 'acc', accId: a.accId, sets: r.k + 1 }, sid);
              else if (r.k === a.done - 1 && !bounced(true)) act({ t: 'acc', accId: a.accId, sets: r.k });        // la dernière cochée se décoche
            } }, on ? '✓' : String(r.k + 1));
        }), h('button', { class: 'more', type: 'button', id: id + '-more', 'aria-label': a.name + ' : autre réponse', onclick: function () { accMore(a, false); } }, '···')));
        if (a.state === 'done' && a.change && ACC_CHANGE[a.change]) kids.push(h('p', { class: 'small' }, ACC_CHANGE[a.change]));
      }
      return h('div', { class: 'acc-item', id: id }, kids);
    });
    return h('section', { class: 'card', id: 'acc-card' }, h('p', { class: 'eyebrow' }, 'Renforcement'), h('div', null, rows));
  }

  // ---------- Barre du bas : le repos en cours, la prochaine série et sa coche
  // La prochaine série est la première à faire dans l'ordre de la séance (coach : steps) ; si l'athlète a coché ailleurs
  // (un autre exercice d'abord), elle suit l'exercice qu'il vient de toucher tant qu'il lui reste des séries.
  function stepGroup(s) { return s.kind === 'accessory' ? 'acc:' + s.accId : 'x:' + s.key; }
  function dockStep(v) {
    const f = app.tmp.focus, steps = v.steps || [];
    return (f && steps.filter(function (s) { return stepGroup(s) === f; })[0]) || steps[0] || null;
  }
  // L'élément de la page qui porte cette série
  function stepEl(s) {
    if (s.kind === 'top' || s.kind === 'single') return 'x' + s.i + '-topset';
    if (s.kind === 'mock') return 'mock-' + s.i + '-next';
    return s.id;
  }
  function reserve(rir) { return rir + (String(rir) === '1' ? ' rep' : ' reps') + ' en réserve'; }
  function stepLabel(s) {
    const n = s.of > 1 ? ' ' + s.pos + '/' + s.of : '';
    switch (s.kind) {
      case 'warmup': return 'Échauffement' + n + (s.witness ? ' · témoin' : '');
      case 'top': return 'Top set';
      case 'single': return s.control ? 'Single de contrôle' : 'Single';
      case 'backoff': return 'Back-off' + n;
      case 'opener': return 'Ouverture';
      case 'mock': return 'Essai ' + s.pos;
      default: return 'Série' + n;
    }
  }
  function stepLoad(s) {
    const reps = '× ' + s.reps + (s.repsTo ? '–' + s.repsTo : '');
    if (s.kind === 'warmup' && s.bar) return ['Barre', reps];
    if (s.kind === 'accessory') return s.noLoad || s.load == null ? [s.reps + ' reps'] : [s.unit === 'cran' ? 'Cran ' + kg(s.load) : kg(s.load) + ' ' + (s.unit || 'kg'), reps];
    return [kg(s.load) + ' kg', reps];
  }
  // La série telle que prévue : une coche
  function stepAct(s) {
    switch (s.kind) {
      case 'warmup': return { t: 'warm', key: s.key, k: s.k, on: true };
      case 'top': case 'single': return { t: 'top', key: s.key, status: 'as_planned' };
      case 'backoff': return { t: 'bo', key: s.key, k: s.k, s: 'ok' };
      case 'opener': return { t: 'opener', key: s.key, made: true, rpe: null };
      case 'accessory': return { t: 'acc', accId: s.accId, sets: s.k + 1 };
      default: return { t: 'set', key: s.key, li: s.li, k: s.k, s: 'ok' };
    }
  }
  function stepTick(s) {
    if (bounced()) return;
    if (s.locked) { toast('Valide d\'abord le top set.'); return; }
    if (s.kind === 'mock') {      // un essai réussi : son RPE est demandé dans la carte de l'exercice
      app.tmp.attempt = 'mock-' + s.i; app.open = {}; app.open[s.key] = true; app.tmp.reveal = 'mock-' + s.i + '-next';
      render();
      return;
    }
    if (s.kind === 'top' || s.kind === 'single') app.tmp.loadEdit = null;
    app.tmp.reveal = s.kind === 'opener' ? s.id : true;
    act(stepAct(s), { tick: s.id, dock: s.kind !== 'opener' });
  }
  function stepMore(s, v) {
    const V = s.kind === 'accessory' ? null : v.items[s.i];
    if (s.kind === 'warmup') return setMoreSheet('Échauffement', [['step', 'Passer ce palier'], ['all', 'Passer tout l\'échauffement']], function (x) {
      app.tmp.reveal = true;
      act(x === 'all' ? { t: 'warm', key: s.key, skip: true } : { t: 'warm', key: s.key, k: s.k, on: true }, { dock: true });
    });
    if (s.kind === 'top' || s.kind === 'single') return topMore(V, s.id);
    if (s.kind === 'backoff') return boMore(s.key, s.k, s.id, true);
    if (s.kind === 'accessory') return accMore(s, true);
    if (s.kind === 'opener') return setMoreSheet('Cette ouverture…', [['missed', 'Ratée']], function () { app.tmp.reveal = s.id; act({ t: 'opener', key: s.key, made: false, rpe: 10 }, { tick: s.id }); });
    if (s.kind === 'mock') return setMoreSheet('Cet essai…', [['missed', 'Raté']], function () { app.tmp.reveal = 'card-' + s.i; act({ t: 'mock', key: s.key, attempts: V.mock.done.concat([{ load: s.load, made: false, rpe: 10 }]) }, { tick: s.id }); });
    return lineMore(s.key, s.li, s.k, s.id, true);
  }
  function finishBtn(v, cls) { return h('button', { class: cls, type: 'button', id: 'finish-session', onclick: function () { finish(v); } }, 'Terminer la séance'); }
  function dockBar(v, S, s) {
    const started = S.state === 'active';
    if (v.special === 'meet') return started ? h('div', { class: 'dock', id: 'dock' }, h('div', { class: 'dock-row' }, finishBtn(v, 'btn big' + (v.complete ? '' : ' ghost')))) : null;
    const kids = [];
    if (rest && rest.day === v.day && rest.w === v.w) kids.push(restRow());
    if (s) {
      const acc = s.kind === 'accessory', rpeSet = s.rpe != null && (s.kind === 'top' || s.kind === 'single' || s.kind === 'backoff');
      const tail = s.rpe != null ? 'RPE ' + rp(s.rpe) : s.pctLabel ? s.pctLabel : acc ? reserve(s.rir) : s.kind === 'mock' || s.kind === 'opener' ? 'comme en compétition' : '';
      const ps = acc || (s.kind === 'warmup' && s.bar) ? null : platesPerSide(s.load);
      const more = s.kind === 'warmup' ? ['Passer', 'Passer ce palier ou tout l\'échauffement'] : rpeSet ? ['Autre RPE', 'Série plus facile, plus dure ou ratée'] : s.kind === 'mock' || s.kind === 'opener' ? ['Raté', 'Essai raté'] : ['···', 'Autre réponse'];
      kids.push(h('div', { class: 'next', id: 'dock-next' },
        h('p', { class: 'eyebrow', id: 'dock-what' }, h('span', { class: 'what-name' }, s.name), h('span', { class: 'what-step' }, '· ' + stepLabel(s))),
        h('div', { class: 'dock-row' },
          h('div', { class: 'next-info' },
            h('p', { class: 'next-load', id: 'dock-load' }, stepLoad(s).map(function (x) { return h('span', null, x); }), tail ? h('small', null, tail) : null),
            ps ? h('p', { class: 'bar-txt', id: 'dock-plates' }, ps.length ? [h('span', { class: 'pre' }, 'Par '), 'côté : ' + ps.map(kg).join(' · ')] : 'Barre à vide (20 kg)') : null),
          h('button', { class: 'more', type: 'button', id: 'dock-more', 'aria-label': more[1], onclick: function () { stepMore(s, v); } }, more[0]),
          h('button', { class: 'tick', type: 'button', id: 'dock-ok', 'aria-label': (s.kind === 'mock' ? 'Essai réussi' : 'Série faite') + (s.rpe != null ? ' à RPE ' + rp(s.rpe) : ''), onclick: function () { stepTick(s); } },
            h('span', { 'aria-hidden': 'true' }, '✓'), h('small', null, s.kind === 'mock' || s.kind === 'opener' ? 'Réussi' : 'Fait')))));
    } else if (started) kids.push(h('div', { class: 'dock-row' }, finishBtn(v, 'btn big' + (v.complete ? '' : ' ghost'))));
    return kids.length ? h('div', { class: 'dock', id: 'dock', role: 'region', 'aria-label': 'Repos et série suivante' }, kids) : null;
  }
  // Après un geste dans la barre du bas, ce qu'il concerne doit être à l'écran, entre l'en-tête et la barre
  function reveal(id) {
    const el = id && document.getElementById(id);
    if (!el || !el.getClientRects().length) return;
    const head = document.querySelector('.top'), dock = document.getElementById('dock');
    const top = (head ? head.getBoundingClientRect().bottom : 0) + 10, bottom = (dock ? dock.getBoundingClientRect().top : window.innerHeight) - 10;
    const b = el.getBoundingClientRect();
    if (b.top >= top && b.bottom <= bottom) return;
    window.scrollBy(0, b.height >= bottom - top ? b.top - top : b.top - top - (bottom - top - b.height) / 2);
  }

  function finish(view) {
    const doIt = function () {
      const out = C.finishSession(app.doc, app.day, Date.now());
      restStop();
      save(); keepAwake(false);
      app.day = null; app.tmp = {}; app.open = {};
      go('aujourdhui');
      if (!out) return;
      openSheet(function () {
        const r = out.rec, kids = [h('p', { class: 'eyebrow' }, 'Séance terminée'), h('h2', null, r.work > 0 ? 'Bien joué' : 'Séance fermée')];
        if (r.work > 0 && r.minutes >= 10) kids.push(h('p', { class: 'note', id: 'summary-time' }, r.minutes + ' min · ' + r.work + ' série' + (r.work > 1 ? 's' : '')));
        if (r.work > 0) kids.push(h('p', { class: 'eyebrow' }, 'Tes max estimés après cette séance (kg)'), eDelta(r.dE));
        if (out.acc.length) kids.push(h('ul', { class: 'small', style: 'margin:0;padding-left:18px' }, out.acc.map(function (a) { return h('li', null, a.name + ' : ' + (ACC_CHANGE[a.change] || '').replace(/^Prochaine fois : /, '').toLowerCase()); })));
        if (out.nudge.length) kids.push(h('div', { class: 'banner' }, 'Ça fait 6 top sets « comme prévu » de suite au ' + out.nudge.map(function (l) { return LIFT[l].toLowerCase(); }).join(' et au ') + '. Si c\'était un peu plus facile ou plus dur, dis-le (« Autre RPE ») : c\'est ce retour qui fait bouger tes charges.'));
        out.pain.forEach(function (p) {
          if (p.consult) kids.push(h('div', { class: 'banner bad' }, p.label + ' : douleur forte ou qui dure. Fais-toi examiner par un professionnel de santé avant de recharger.'));
          else if (p.stop) kids.push(h('div', { class: 'banner warn' }, p.label + ' : le coach allège les mouvements concernés tant que la douleur reste à 4 ou plus.'));
          else if (p.resolved) kids.push(h('div', { class: 'banner good' }, p.label + ' : deux séances à 3 ou moins, la zone n\'est plus suivie.'));
        });
        kids.push(h('div', { class: 'actions' }, h('button', { class: 'btn block', id: 'summary-ok', onclick: closeSheet }, 'OK'),
          h('button', { class: 'btn block quiet', id: 'summary-reopen', onclick: function () { closeSheet(); const d = C.reopenSession(app.doc); save(); if (d) { app.open = {}; go('seance', d); } else render(); } }, 'Rouvrir la séance (erreur de saisie)')));
        return kids;
      });
    };
    const left = view.total - view.resolved;
    if (left > 0 && view.special !== 'meet') confirmSheet({ title: 'Terminer maintenant ?', text: 'Il reste ' + left + ' série' + (left > 1 ? 's' : '') + ' à cocher. Ce qui n\'est pas coché compte comme non fait.', yesLabel: 'Terminer la séance', noLabel: 'Continuer la séance', yes: doIt });
    else doIt();
  }
  // En tête de séance : ce qu'il y a à lire ou à trancher, une ligne chacun (le détail s'ouvre en feuille)
  function noticeRow(id, text, go, fn, warn) {
    return h('button', { class: 'notice' + (warn ? ' warn' : ''), type: 'button', id: id, onclick: fn }, h('span', { class: 'grow' }, text), h('span', { class: 'go' }, go + ' ›'));
  }
  // Bilans non lus : la feuille montre les trois plus récents ; fermée, ils sont lus (ils restent dans l'Historique)
  function eventsSheet(list) {
    openSheet(function () {
      return [h('p', { class: 'eyebrow' }, 'Automatique'),
        list.slice(0, 3).map(function (ev) { return h('div', { class: 'event stack' }, eventBody(ev)); }),
        list.length > 3 ? h('p', { class: 'small muted' }, 'Les plus anciens sont dans l\'Historique, onglet Bilans.') : null,
        h('div', { class: 'actions' }, h('button', { class: 'btn block', id: 'event-ok', onclick: closeSheet }, 'OK'))];
    }, function () { if (app.doc) { list.forEach(function (ev) { C.seen(app.doc, ev.id); }); save(); } render(); });
  }
  function notices(S) {
    const doc = app.doc, out = [];
    if (S.state !== 'active') {
      if (doc.pending && doc.pending.push) out.push(noticeRow('notice-push', 'Tout est au vert : une semaine de plus avant ton deload ?', 'Choisir', function () { pushSheet(null); }));
      const late = C.before(doc, app.day);
      if (late.length) out.push(noticeRow('notice-late', (late.length > 1 ? 'Séances de ' + dayList(late) + ' pas encore faites' : 'Séance de ' + dayList(late) + ' pas encore faite'), 'Choisir', function () { lateSheet(app.day, late); }, true));
    }
    const unseen = doc.events.filter(function (e) { return !e.seen; }).reverse();
    if (unseen.length) out.push(noticeRow('notice-events', eventBody(unseen[0])[0].textContent + (unseen.length > 1 ? ' · et ' + (unseen.length - 1) + ' autre' + (unseen.length > 2 ? 's' : '') + ' à lire' : ''), 'Voir', function () { eventsSheet(unseen); }));
    return out.length ? h('div', { class: 'notices', id: 'notices' }, out) : null;
  }
  // Pesée du jour : enregistrée sans redessiner la page (le clic qui suit la saisie n'est pas perdu)
  function weighChange(e) {
    const v = parseNum(e.target.value), okv = v != null && v > 20 && v < 400;
    C.logWeight(app.doc, app.today, okv ? v : null); save();
    if (!okv) e.target.value = '';
    const line = document.getElementById('weigh-line');
    if (line) line.textContent = weighLine(C.summary(app.doc, app.today).weight);
    toast(okv ? 'Pesée enregistrée.' : 'Pesée du jour effacée.');
  }
  function weighInput(width) {
    const w = app.doc.weighIns.filter(function (x) { return x.date === app.today; })[0];
    return h('input', { id: 'weigh-input', class: 'inp num', style: 'width:' + width + 'px', type: 'text', inputmode: 'decimal', autocomplete: 'off', placeholder: 'kg', 'aria-label': 'Poids du matin en kilos', value: w ? kg(w.kg) : '', onchange: weighChange });
  }
  let pageStep = null, pageResumed = false;
  function sessionPage(v, S) {
    const doc = app.doc, day = app.day, started = S.state === 'active', meet = v.special === 'meet';
    keepAwake(started);
    if (!meet) syncRest(v, S);
    const step = meet ? null : dockStep(v);
    pageStep = step ? stepEl(step) : null;
    pageResumed = started && C.hasWork(S);
    const head = h('header', { class: 'top' },
      h('button', { class: 'back', type: 'button', id: 'session-back', 'aria-label': 'Retour au tableau de bord', onclick: function () { go('aujourdhui'); } }, icon('back')),
      h('h1', null, v.dayLong),
      h('span', { class: 'tag', id: 'session-count', 'aria-label': v.resolved + ' séries faites sur ' + v.total }, v.resolved + ' / ' + v.total));
    const out = [];
    out.push(h('div', null, h('p', { class: 'eyebrow' }, v.weekName),
      h('div', { class: 'progress', style: 'margin-top:6px' }, h('i', { style: 'width:' + (v.total ? Math.round(100 * v.resolved / v.total) : 0) + '%' }))));
    // Séance d'un autre jour que celui-ci (en retard, ou faite en avance) : le dire, pour qu'on ne la prenne pas pour celle du jour
    const ov = C.overview(doc, app.today);
    if (!meet && !started && ov.calW === ov.w && ov.dayName !== day) {
      out.push(h('p', { class: 'small', id: 'session-when' }, P.DAY_INDEX[day] < P.DAY_INDEX[ov.dayName]
        ? 'Séance de ' + C.DAY_LONG[day].toLowerCase() + ', pas encore faite : fais-la aujourd\'hui, ou passe-la en bas de page.'
        : 'Séance prévue ' + C.DAY_LONG[day].toLowerCase() + ' : tu peux la faire en avance.'));
    }
    out.push(notices(S));

    if (meet) {
      out.push(h('div', { class: 'banner' }, h('p', null, h('b', null, 'Jour J. '), 'Annonce ton ouverture, puis entre chaque essai : le coach calcule le suivant d\'après le RPE du précédent.')));
      v.meet.forEach(function (m) {
        const body = attemptsBlock({ id: 'meet-' + m.lift, planned: m.planned, done: m.done, next: m.next, pass: m.pass, end: false,
          onAdd: function (a) { act({ t: 'meet', lift: m.lift, attempts: m.done.concat([a]) }); },
          onUndo: function () { act({ t: 'meet', lift: m.lift, attempts: m.done.slice(0, -1) }); } });
        if (!m.done.length) {
          body.push(h('label', { class: 'field' }, h('span', null, 'Heure de ton premier passage (facultatif)'),
            h('input', { id: 'meet-time-' + m.lift, type: 'time', value: m.time || '', onchange: function (e) { const t = {}; t[m.lift] = e.target.value || null; act({ t: 'meet', times: t }); } })));
          if (m.warm) body.push(h('div', { class: 'lines' }, m.warm.sets.map(function (w) { return h('div', null, h('span', null, w.time + ' · ' + (w.bar ? 'barre' : kg(w.load) + ' kg') + ' × ' + w.reps + (w.repsTo ? '–' + w.repsTo : '')), h('span', { class: 'num muted' }, '−' + w.before + ' min')); })));
        }
        out.push(h('section', { class: 'card', id: 'meet-card-' + m.lift }, h('div', { class: 'row' }, h('h3', { class: 'grow' }, m.name), m.best ? h('span', { class: 'num' }, kg(m.best) + ' kg') : null), body));
      });
      if (v.meetTotal) out.push(h('div', { class: 'card center hero', id: 'meet-total' }, h('p', { class: 'eyebrow' }, 'Total'), h('div', { class: 'big-num' }, kg(v.meetTotal), h('small', null, 'kg'))));
    } else {
      // Avant la première série : forme du jour, et la pesée si elle manque (l'app s'ouvre ici, plus sur le tableau de bord)
      if (!C.hasWork(S)) {
        const weighed = doc.weighIns.some(function (x) { return x.date === app.today; });
        out.push(h('section', { class: 'card', id: 'checkin-card' }, h('p', { class: 'eyebrow' }, 'Forme du jour (facultatif)'),
          h('div', { class: 'seg', id: 'checkin', role: 'group', 'aria-label': 'Note de forme de 1 à 5' }, [1, 2, 3, 4, 5].map(function (n) {
            return h('button', { type: 'button', id: 'checkin-' + n, 'aria-pressed': String(S.checkin === n), onclick: function () { act({ t: 'checkin', note: S.checkin === n ? null : n }); } }, String(n));
          })),
          h('p', { class: 'small muted' }, S.checkin ? ZONE_TEXT[v.zone] : '1 : épuisé · 3 : normal · 5 : en pleine forme. La séance s\'adapte.'),
          v.swap ? h('div', { class: 'banner warn' }, h('p', null, 'La séance de ' + C.DAY_LONG[v.swap.day].toLowerCase() + ' est plus légère : tu peux la faire aujourd\'hui à la place.'),
            h('button', { class: 'btn sm ghost', id: 'swap-session', onclick: function () { const to = v.swap.day; if (!C.swapSession(app.doc, day, to, app.today, Date.now())) return; save(); app.open = {}; app.day = to; render(); toast('Séances échangées.'); } }, 'Échanger les deux séances')) : null,
          !weighed || app.tmp.weighed === app.today ? h('label', { class: 'row', id: 'weigh-row' }, h('span', { class: 'grow small' }, 'Poids du matin (facultatif)'), weighInput(96)) : null));
        if (!weighed) app.tmp.weighed = app.today;
      } else if (S.checkin) out.push(h('p', { class: 'small muted' }, 'Forme ' + S.checkin + '/5 · ' + ZONE_TEXT[v.zone]));
      // Douleurs suivies
      if (v.painAsk.length) {
        out.push(h('section', { class: 'card', id: 'pain-card' }, h('p', { class: 'eyebrow' }, 'Douleur suivie'), v.painAsk.map(function (z) {
          return h('div', null, h('p', { class: 'ask' }, z.label + ' : aujourd\'hui, sur 10 ?'),
            h('div', { class: 'chips' }, [0, 1, 2, 3, 4, 5, 6, 7, 8].map(function (n) { return chip(n === 8 ? '8+' : String(n), z.score === n, function () { act({ t: 'painnow', zone: z.zone, score: z.score === n ? null : n }); }, 'painnow-' + z.zone + '-' + n, 'sq'); })));
        }), h('p', { class: 'small muted' }, 'Deux séances de suite à 3 ou moins et la zone n\'est plus suivie.')));
      }
      // Manque de temps
      if (v.trim) out.push(h('div', { class: 'banner', id: 'trim-banner' }, h('p', null, h('b', null, 'Séance raccourcie : ' + v.trim.after + ' min'), ' au lieu de ' + v.trim.before + '. ' + (v.trim.fits ? 'Les top sets sont gardés, le reste est allégé.' : 'Impossible de faire plus court sans toucher aux top sets.')),
        h('button', { class: 'btn sm ghost', id: 'trim-off', onclick: function () { act({ t: 'minutes', minutes: null }); } }, 'Revenir à la séance complète')));
      else out.push(h('div', { class: 'row' }, h('p', { class: 'small muted grow', id: 'session-time' }, 'Environ ' + v.minutes + ' min, échauffements et repos compris.'),
        h('button', { class: 'link accent', type: 'button', id: 'trim-open', onclick: function () {
          openSheet(function () { return [h('h2', null, 'Peu de temps ?'), h('p', { class: 'note' }, 'Dis combien de temps tu as. Le coach coupe dans l\'ordre : technique, back-offs, renforcement. Jamais les top sets.'),
            h('div', { class: 'chips' }, [20, 30, 40, 50, 60, 75].filter(function (m) { return m < v.minutesFull; }).map(function (m) { return chip(m + ' min', false, function () { closeSheet(); act({ t: 'minutes', minutes: m }); }, 'trim-' + m); })),
            h('div', { class: 'actions' }, h('button', { class: 'btn block ghost', id: 'trim-cancel', onclick: closeSheet }, 'Annuler'))]; });
        } }, 'Peu de temps ?')));
      const cur = step && step.key ? step.key : (v.items.filter(function (V) { return !itemDone(V, S); })[0] || {}).key;
      v.items.forEach(function (V) { out.push(exerciseCard(V, S, cur)); });
      out.push(accCard(v));
      // Fin de page : terminer avant d'avoir tout coché, ou passer une séance pas encore commencée
      if (started && step) out.push(finishBtn(v, 'btn block ghost'));
      else if (!started) out.push(h('button', { class: 'btn block quiet', type: 'button', id: 'skip-session', onclick: function () { C.skipSession(app.doc, day); save(); go('aujourdhui'); toast('Séance passée.'); } }, 'Passer cette séance'));
    }
    return [head, h('main', { class: 'focus', id: 'page-seance' }, out), dockBar(v, S, step)];
  }

  // =====================================================================================================
  // Programme
  // =====================================================================================================
  function recordBody(rec) {
    const kids = [];
    rec.sets.forEach(function (x) {
      const name = P.EXERCISES[x.exId] ? P.EXERCISES[x.exId].name : LIFT[x.exId] || x.exId;
      let right = '', left = name, sub = '';
      if (x.kind === 'top' || x.kind === 'single') { right = '1 × ' + x.reps + ' · ' + kg(x.load) + ' kg'; sub = { as_planned: 'comme prévu', easier: 'plus facile que prévu', harder: 'plus dur que prévu', failed: 'raté' }[x.status] || ''; }
      else if (x.kind === 'backoff') { left = '↳ back-offs'; right = (x.sets ? x.sets.length : x.done != null ? x.done : x.n) + ' × ' + x.reps + ' · ' + kg(x.load) + ' kg'; }
      else if (x.kind === 'mock' || x.kind === 'meet') { right = x.attempts.map(function (a) { return kg(a.load) + (a.made ? '' : ' ✗'); }).join(' · ') + ' kg'; }
      else if (x.kind === 'opener') { right = 'ouverture ' + kg(x.load) + ' kg' + (x.made ? '' : ' ✗'); }
      else if (x.kind === 'skipped') { right = 'non fait'; }
      else { right = (x.done != null ? x.done : x.n) + ' × ' + x.reps + ' · ' + kg(x.load) + ' kg'; }
      kids.push(h('div', null, h('span', null, left, sub ? h('small', null, sub) : null), h('span', { class: 'num' }, right)));
    });
    (rec.acc || []).forEach(function (a) { kids.push(h('div', null, h('span', { class: 'muted' }, P.ACCESSORIES[a.accId].name), h('span', { class: 'num muted' }, a.sets + ' × ' + (a.reps ? a.reps.join(', ') : a.target) + (a.load != null ? ' · ' + kg(a.load) : '')))); });
    if (!kids.length) kids.push(h('div', null, h('span', { class: 'muted' }, 'Aucune série validée.')));
    return h('div', { class: 'lines' }, kids);
  }
  function weekBody(row) {
    const doc = app.doc, out = [];
    if (row.past) {
      const recs = C.weekRecords(doc, row.w);
      if (!recs.length) out.push(h('p', { class: 'note' }, row.off ? 'Semaine sans entraînement.' : 'Aucune séance enregistrée.'));
      recs.forEach(function (r) { out.push(h('div', null, h('p', { class: 'day-h' }, C.DAY_LONG[r.day] + ' · ' + dShort(r.date)), recordBody(r))); });
      return out;
    }
    if (row.off) out.push(h('p', { class: 'note' }, 'Semaine sans salle : aucune séance.'));
    else {
      const ses = row.current ? C.overview(doc, app.today).sessions : (C.weekPreview(doc, row.w) || []);
      if (!row.current) out.push(h('p', { class: 'small muted' }, 'Charges indicatives, calculées avec tes max d\'aujourd\'hui : elles suivront ta progression.'));
      ses.forEach(function (s) {
        if (s.special === 'off') return;
        const mark = s.special === 'meet' ? ' · compétition' : s.special === 'rest' ? ' · repos' : s.special === 'missed' ? ' · passée' : row.current ? ({ done: ' · faite', skipped: ' · passée', active: ' · en cours' }[s.state] || '') : '';
        const rec = row.current && s.state === 'done' ? doc.log.filter(function (r) { return r.w === row.w && r.day === s.day; }).slice(-1)[0] : null;
        const canOpen = row.current && (s.state === 'todo' || s.state === 'active') && (!s.special || s.special === 'meet');
        out.push(h('div', null,
          canOpen ? h('div', { class: 'row day-row' }, h('p', { class: 'day-h grow' }, s.dayLong + mark + (s.today && s.state === 'todo' ? ' · aujourd\'hui' : '')),
            h('button', { class: 'link accent', type: 'button', id: 'plan-open-' + s.day, onclick: function () { openDay(s.day); } }, s.state === 'active' ? 'Reprendre ›' : 'Ouvrir ›')) : h('p', { class: 'day-h' }, s.dayLong + mark),
          rec ? recordBody(rec) : s.special ? null : planList(s, true)));
      });
    }
    if (row.control) out.push(h('p', { class: 'small' }, 'Single de contrôle : 1 rep à RPE 8 sur chaque mouvement, pour mesurer ta force sans test de max.'));
    if (row.review) out.push(h('p', { class: 'small' }, 'Fin de cycle : le coach fait le bilan et prépare le cycle suivant.'));
    if (row.newVariants && row.newVariants.length) out.push(h('p', { class: 'small' }, 'Nouvelle variante : ' + row.newVariants.map(function (x) { return P.EXERCISES[x].name; }).join(', ') + '.'));
    if (row.reprise) out.push(h('p', { class: 'small' }, 'Semaine de reprise : RPE −1 et séries au minimum.'));
    if (!row.current && !row.past && !doc.plan[row.w].peak) {
      const mark = doc.calendar.filter(function (m) { return C.weekIndex(doc, m.date) === row.w; })[0];
      const setMark = function (kind) { commit(function () { C.setCalendar(app.doc, row.monday, mark && mark.kind === kind ? null : kind); }); app.tmp.planOpen = null; toast('Plan ajusté.'); };
      out.push(h('div', null, h('p', { class: 'ask' }, 'Cette semaine-là, tu seras…'),
        h('div', { class: 'chips' }, chip('Très occupé (examens, déplacement)', mark && mark.kind === 'busy', function () { setMark('busy'); }, 'cal-busy-' + row.w),
          chip('Sans salle (vacances)', mark && mark.kind === 'off', function () { setMark('off'); }, 'cal-off-' + row.w)),
        h('p', { class: 'small muted' }, 'Le coach glisse un deload dessus quand c\'est possible, sinon il allège ou décale.')));
    }
    return out;
  }
  function planPage() {
    const doc = app.doc, rows = C.planOverview(doc), out = [];
    const showPast = !!app.tmp.planPast;
    const comp = doc.comp && doc.comp.date;
    const toDeload = (function () { for (let i = doc.w; i < rows.length; i++) if (rows[i].block === 'DELOAD' || rows[i].off) return i - doc.w; return null; })();
    out.push(h('div', { class: 'card' },
      h('p', { class: 'eyebrow' }, comp ? 'Préparation' : 'Cycle ' + doc.cycle.n + ' · ' + PHASE[C.phaseOf(doc, doc.w)]),
      h('h3', null, comp ? 'Compétition le ' + dLong(doc.comp.date) : 'Cycles de force enchaînés'),
      h('p', { class: 'note' }, comp ? 'Jour J dans ' + Math.max(0, C.dayNum(doc, doc.comp.date) - C.dayNum(doc, app.today)) + ' jours. Le plan se termine par la réalisation et l\'affûtage.'
        : 'Accumulation, deload, intensification, deload et bilan. ' + (toDeload === 0 ? 'Tu es en semaine légère.' : toDeload != null ? 'Prochain deload dans ' + toDeload + ' semaine' + (toDeload > 1 ? 's' : '') + '.' : '')),
      C.nextPhase(doc) ? h('p', { class: 'small' }, 'À partir de lundi : ' + PHASE[C.nextPhase(doc)].toLowerCase() + '.') : null));
    const first = Math.max(0, doc.w - (showPast ? 9999 : 1));
    if (first > 0 || showPast) out.push(h('button', { class: 'btn quiet', id: 'plan-past', onclick: function () { app.tmp.planPast = !showPast; render(); } }, showPast ? 'Masquer les semaines passées' : 'Voir les semaines passées'));
    const open = app.tmp.planOpen === undefined ? doc.w : app.tmp.planOpen;
    const phaseNow = C.phaseOf(doc, doc.w);
    out.push(h('div', { class: 'weeks' }, rows.slice(first).map(function (r) {
      const isOpen = open === r.w, nm = r.name.split(' · ');
      const sub = nm.slice(1).concat(r.current ? ['cette semaine'] : [], r.phase !== phaseNow ? [PHASE[r.phase].toLowerCase()] : [], r.cal ? ['calendrier'] : []).join(' · ');
      return h('div', { class: 'wk' + (r.past ? ' past' : '') + (r.current ? ' current' : ''), id: 'wk-' + r.w },
        h('button', { type: 'button', id: 'wk-btn-' + r.w, 'aria-expanded': String(isOpen), onclick: function () { app.tmp.planOpen = isOpen ? null : r.w; render(); } },
          h('span', { class: 'color ' + r.cls }), h('span', { class: 'n' }, 'S' + (r.w + 1), h('small', null, dShort(r.monday))),
          h('span', { class: 'name' }, nm[0], sub ? h('small', null, sub) : null),
          h('span', { class: 'tag ' + r.cls }, r.short)),
        isOpen ? h('div', { class: 'body' }, weekBody(r)) : null);
    })));
    out.push(h('p', { class: 'small muted center' }, 'Le plan se prolonge tout seul : à chaque bilan, le cycle suivant est ajouté.'));
    return out;
  }

  // =====================================================================================================
  // Progression
  // =====================================================================================================
  const SERIES = [['squat', 'var(--accent)'], ['bench', 'var(--good)'], ['deadlift', 'var(--warn)']];
  function lineChart(series, o) {   // series : [{ color, pts: [[x, y]] }] ; o : { fmt, zero }
    const W = 340, H = 150, L = 46, R = 8, T = 8, B = 20;
    let x0 = Infinity, x1 = -Infinity, y0 = Infinity, y1 = -Infinity;
    series.forEach(function (s) { s.pts.forEach(function (p) { x0 = Math.min(x0, p[0]); x1 = Math.max(x1, p[0]); y0 = Math.min(y0, p[1]); y1 = Math.max(y1, p[1]); }); });
    if (!isFinite(x0)) return null;
    if (x1 - x0 < 1) x1 = x0 + 1;
    if (o.zero != null) { y0 = Math.min(y0, o.zero); y1 = Math.max(y1, o.zero); }
    const padY = Math.max((y1 - y0) * 0.12, o.minSpan || 0.5);
    y0 -= padY; y1 += padY;
    const X = function (x) { return L + (x - x0) / (x1 - x0) * (W - L - R); }, Y = function (y) { return T + (1 - (y - y0) / (y1 - y0)) * (H - T - B); };
    const g = sv('svg', { class: 'chart', viewBox: '0 0 ' + W + ' ' + H, role: 'img', 'aria-label': o.label });
    [0, 0.5, 1].forEach(function (t) {
      const y = y0 + t * (y1 - y0);
      g.appendChild(sv('line', { x1: L, x2: W - R, y1: Y(y), y2: Y(y), stroke: 'var(--line)', 'stroke-width': 1 }));
      g.appendChild(sv('text', { x: L - 5, y: Y(y) + 3, 'text-anchor': 'end' }, o.fmt(y)));
    });
    if (o.zero != null) g.appendChild(sv('line', { x1: L, x2: W - R, y1: Y(o.zero), y2: Y(o.zero), stroke: 'var(--muted)', 'stroke-width': 1, 'stroke-dasharray': '3 3' }));
    g.appendChild(sv('text', { x: L, y: H - 5 }, o.x0)); g.appendChild(sv('text', { x: W - R, y: H - 5, 'text-anchor': 'end' }, o.x1));
    series.forEach(function (s) {
      if (s.pts.length === 1) { g.appendChild(sv('circle', { cx: X(s.pts[0][0]), cy: Y(s.pts[0][1]), r: 3, fill: s.color })); return; }
      g.appendChild(sv('polyline', { fill: 'none', stroke: s.color, 'stroke-width': 2, 'stroke-linejoin': 'round', 'stroke-linecap': 'round', points: s.pts.map(function (p) { return X(p[0]).toFixed(1) + ',' + Y(p[1]).toFixed(1); }).join(' ') }));
      const last = s.pts[s.pts.length - 1];
      g.appendChild(sv('circle', { cx: X(last[0]), cy: Y(last[1]), r: 3, fill: s.color }));
    });
    return g;
  }
  function progressPage() {
    const doc = app.doc, s = C.summary(doc, app.today), out = [];
    out.push(h('div', { class: 'card hero center' }, h('p', { class: 'eyebrow' }, 'Total estimé'), h('div', { class: 'big-num' }, nf(s.total, 1), h('small', null, 'kg')),
      h('p', { class: 'small muted' }, signed(s.total - s.totalStart, 1) + ' kg depuis le départ' + (s.gl ? ' · ' + nf(s.gl, 1) + ' points IPF GL' : ''))));
    LIFTS.forEach(function (l) {
      const x = s.lifts[l], d = x.E - x.start;
      out.push(h('div', { class: 'card lift-card', id: 'lift-' + l },
        h('p', { class: 'eyebrow' }, x.name + (s.priority.lift === l ? ' · lift prioritaire' : '')),
        h('div', { class: 'head' }, h('div', { class: 'big-num' }, nf(x.E, 1), h('small', null, 'kg')), h('span', { class: 'num muted' }, '± ' + nf(x.sd, 1)),
          h('span', { class: 'delta ' + (d > 0.05 ? 'up' : d < -0.05 ? 'down' : ''), style: 'margin-left:auto' }, signed(d, 1) + ' kg')),
        h('p', { class: 'small muted' }, 'Départ ' + nf(x.start, 1) + ' kg · dans 12 semaines : ' + nf(s.projection[l].low, 1) + ' à ' + nf(s.projection[l].high, 1) + ' kg si tu tiens le rythme' + (s.techCap[l] ? ' · plafond de RPE abaissé (technique)' : ''))));
    });
    // Courbe : progression depuis le départ, en %
    if (s.hist.length > 1) {
      const series = SERIES.map(function (x, i) { return { color: x[1], pts: s.hist.map(function (p) { return [p.d, (p.E[i] / doc.E0[x[0]] - 1) * 100]; }) }; });
      out.push(h('div', { class: 'card' }, h('p', { class: 'eyebrow' }, 'Progression depuis le départ'),
        lineChart(series, { label: 'Progression des trois e1RM depuis le départ, en pourcentage', fmt: function (y) { return signed(y, 1) + ' %'; }, zero: 0, x0: dShort(C.dateOfDay(doc, s.hist[0].d)), x1: dShort(C.dateOfDay(doc, s.hist[s.hist.length - 1].d)), minSpan: 0.4 }),
        h('div', { class: 'legend' }, SERIES.map(function (x) { return h('span', null, h('i', { style: 'background:' + x[1] }), LIFT[x[0]]); }))));
    } else out.push(h('div', { class: 'card flat' }, h('p', { class: 'note' }, 'Ta courbe apparaît après ta première séance.')));
    // Poids de corps
    const w = s.weight, wl = doc.weighIns.slice(-60);
    out.push(h('div', { class: 'card', id: 'weight-card' }, h('p', { class: 'eyebrow' }, 'Poids de corps · ' + PHASE[s.phase].toLowerCase()),
      h('dl', { class: 'kv' },
        h('dt', null, 'Moyenne sur 7 jours'), h('dd', null, w.avg7 != null ? nf(w.avg7, 1) + ' kg' : w.last7 + ' pesée' + (w.last7 > 1 ? 's' : '') + ' sur ' + w.need + ' nécessaires'),
        h('dt', null, 'Tendance'), h('dd', null, w.rate != null ? signed(w.rate * 100, 2) + ' % / sem.' : '—'),
        h('dt', null, 'Cible'), h('dd', null, signed(w.targetRate * 100, 2) + ' % / sem.'),
        w.classLimit ? [h('dt', null, 'Catégorie visée'), h('dd', null, '−' + w.classLimit + ' kg')] : null),
      wl.length > 1 ? lineChart([{ color: 'var(--accent)', pts: wl.map(function (x) { return [C.dayNum(doc, x.date), x.kg]; }) }], { label: 'Pesées des dernières semaines', fmt: function (y) { return nf(y, 1); }, x0: dShort(wl[0].date), x1: dShort(wl[wl.length - 1].date), minSpan: 0.3 }) : null,
      s.aggressive ? h('div', { class: 'banner warn' }, 'Perte rapide : le coach traite ce bloc en déficit agressif (un peu moins de volume, RPE max −0,5).') : null,
      w.notes.length ? h('p', { class: 'small' }, w.notes.map(nutText).join(' ')) : null,
      w.weighIn ? h('p', { class: 'small' }, 'Pesée de compétition : ' + (w.weighIn.ok ? 'tu es dans les clous pour les −' + w.classLimit + ' kg.' : 'à ce rythme tu seras au-dessus de la limite : ajuste, ou change de catégorie.')) : null,
      h('p', { class: 'small muted' }, 'Le coach mesure et affiche. Changer de phase, c\'est toujours toi qui décides (Profil).')));
    // Classement
    if (s.percentiles && s.percentiles.squat != null) {
      out.push(h('div', { class: 'card' }, h('p', { class: 'eyebrow' }, 'Face aux −' + s.percentiles.cls + ' kg en compétition (FFForce)'),
        LIFTS.map(function (l) { const p = Math.round(s.percentiles[l]); return h('div', null, h('div', { class: 'row small' }, h('span', { class: 'grow' }, LIFT[l]), h('span', { class: 'num' }, p + 'e percentile')), h('div', { class: 'pbar' }, h('i', { style: 'width:' + Math.max(2, Math.min(100, p)) + '%' }))); }),
        h('p', { class: 'small muted' }, 'Indicatif : tes max d\'entraînement comparés à des résultats de compétition. L\'écart entre tes lifts sert à choisir le lift prioritaire.')));
    }
    // Ce que le coach a appris
    const learnt = [];
    LIFTS.forEach(function (l) { if (Math.abs(s.learn.multiplier[l] - 1) > 0.005) learnt.push('Vitesse de progression au ' + LIFT[l].toLowerCase() + ' : ×' + nf(s.learn.multiplier[l], 2) + ' par rapport à la moyenne de ton niveau.'); });
    LIFTS.forEach(function (l) { if (s.learn.volumeOffset[l]) learnt.push(LIFT[l] + ' : ' + signed(s.learn.volumeOffset[l], 0) + ' série par semaine.'); });
    Object.keys(s.ratios || {}).forEach(function (ex) { if (P.EXERCISES[ex]) learnt.push(P.EXERCISES[ex].name + ' : ' + Math.round(s.ratios[ex] * 100) + ' % de ton ' + LIFT[P.EXERCISES[ex].lift].toLowerCase() + ' (ratio appris sur tes séries).'); });
    if (s.priority.info && s.priority.info.why && s.priority.info.why.length && s.priority.lift) learnt.push('Lift prioritaire : ' + LIFT[s.priority.lift].toLowerCase() + ' (' + whyText(s.priority.info.why) + ').');
    out.push(h('div', { class: 'card' }, h('p', { class: 'eyebrow' }, 'Ce que le coach a appris de toi'),
      learnt.length ? h('ul', { class: 'small', style: 'margin:0;padding-left:18px' }, learnt.map(function (t) { return h('li', null, t); })) : h('p', { class: 'note' }, 'Encore rien de particulier : il apprend au fil de tes séries et fait le point à chaque fin de cycle.')));
    return out;
  }

  // =====================================================================================================
  // Historique
  // =====================================================================================================
  function historyPage() {
    const doc = app.doc, out = [], tab = app.tmp.hist || 'sessions';
    out.push(seg('hist-tab', [['sessions', 'Séances'], ['events', 'Bilans']], tab, function (v) { app.tmp.hist = v; render(); }));
    if (tab === 'sessions') {
      const recs = doc.log.slice().reverse(), n = app.tmp.histN || 20;
      if (!recs.length) out.push(h('div', { class: 'card flat' }, h('p', { class: 'note' }, 'Tes séances apparaîtront ici, avec chaque série et l\'effet sur tes max.')));
      recs.slice(0, n).forEach(function (r, i) {
        const isOpen = app.tmp.histOpen === i;
        const tops = r.sets.filter(function (x) { return x.kind === 'top' || x.kind === 'single'; });
        out.push(h('div', { class: 'wk', id: 'hist-' + i },
          h('button', { type: 'button', id: 'hist-btn-' + i, 'aria-expanded': String(isOpen), onclick: function () { app.tmp.histOpen = isOpen ? null : i; render(); } },
            h('span', { class: 'color ' + C.blockClass({ block: r.block, peak: r.peak }) }), h('span', { class: 'n' }, 'S' + (r.w + 1), h('small', null, dShort(r.date))),
            h('span', { class: 'name' }, C.DAY_LONG[r.day], h('small', null, (tops.length ? tops.map(function (x) { return (LIFT[P.EXERCISES[x.exId].lift] || '').charAt(0) + ' ' + kg(x.load); }).join(' · ') : r.special === 'meet' ? 'compétition' : r.work + ' séries') + (r.minutes >= 10 ? ' · ' + r.minutes + ' min' : ''))),
            h('span', { class: 'delta num' }, r.dE.some(function (d) { return Math.abs(d) >= 0.05; }) ? signed(r.dE.reduce(function (a, b) { return a + b; }, 0), 1) : '')),
          isOpen ? h('div', { class: 'body' }, recordBody(r), eDelta(r.dE),
            r.checkin || r.minutes >= 10 ? h('p', { class: 'small muted' }, [r.checkin ? 'Forme ' + r.checkin + '/5' : null, r.minutes >= 10 ? 'durée ' + r.minutes + ' min' : null].filter(Boolean).join(' · ') + '.') : null) : null));
      });
      if (recs.length > n) out.push(h('button', { class: 'btn ghost', id: 'hist-more', onclick: function () { app.tmp.histN = n + 30; render(); } }, 'Voir plus'));
    } else {
      const evs = doc.events.slice().reverse();
      if (!evs.length) out.push(h('div', { class: 'card flat' }, h('p', { class: 'note' }, 'Chaque fin de semaine et chaque fin de cycle, le coach fait un bilan et ajuste la suite. Tu les retrouveras ici.')));
      evs.forEach(function (ev) { out.push(h('div', { class: 'card event' }, eventBody(ev))); });
    }
    return out;
  }

  // =====================================================================================================
  // Profil
  // =====================================================================================================
  function exportFile(name, obj) {
    Store.download(name, JSON.stringify(obj, null, 1)).then(function (r) {
      toast(r.ok ? 'Fichier prêt.' : r.code === 'declined' ? 'Export annulé.' : 'Export impossible ici.');
    });
  }
  function importSheet() {
    openSheet(function () {
      return [h('h2', null, 'Importer une sauvegarde'), h('p', { class: 'note' }, 'Le fichier « sauvegarde » exporté depuis cette app. Il remplace tes données actuelles.'),
        h('input', { type: 'file', id: 'import-file', accept: '.json,application/json', class: 'inp', onchange: function (e) {
          const f = e.target.files && e.target.files[0];
          if (!f) return;
          const rd = new FileReader();
          rd.onload = function () {
            let d = null;
            try { const raw = JSON.parse(String(rd.result)); d = C.load(raw && raw.format === 'coach-powerlifting-sauvegarde' ? raw.doc : raw); } catch (err) { d = null; }
            closeSheet();
            if (!d) { toast('Ce fichier n\'est pas une sauvegarde de l\'app.'); return; }
            app.doc = d; app.onb = null; app.day = null; app.open = {}; app.tmp = {};
            tick(); save(); go('aujourdhui'); toast('Sauvegarde importée.');
          };
          rd.readAsText(f);
        } }),
        h('div', { class: 'actions' }, h('button', { class: 'btn block ghost', id: 'import-cancel', onclick: closeSheet }, 'Annuler'))];
    });
  }
  function profilePage() {
    const doc = app.doc, p = doc.profile, out = [], s = C.summary(doc, app.today);
    const up = function (patch, msg) { commit(function () { C.updateProfile(app.doc, patch); }); if (msg) toast(msg); };
    const phase = C.phaseOf(doc, doc.w), nextP = C.nextPhase(doc), phaseShown = nextP || phase;

    // Nutrition
    out.push(h('p', { class: 'sec' }, 'Nutrition'));
    out.push(h('div', { class: 'card', id: 'phase-card' },
      seg('phase', [['deficit', 'Sèche'], ['maintenance', 'Maintien'], ['surplus', 'Prise de masse']], phaseShown, function (v) {
        if (v === phaseShown) return;
        const r = commit(function () { return C.changePhase(app.doc, v, app.today); });
        if (r) toast(r.week === 0 ? 'Phase : ' + PHASE[v].toLowerCase() + '.' : PHASE[v] + ' à partir du ' + dLong(r.date) + '.');
      }),
      h('p', { class: 'small muted' }, nextP ? 'En ce moment : ' + PHASE[phase].toLowerCase() + '. ' + PHASE[nextP] + ' à partir de lundi.' : 'Un changement prend effet le lundi suivant. Le coach ne te le proposera jamais : c\'est ta décision.')));

    // Compétition
    out.push(h('p', { class: 'sec' }, 'Compétition'));
    out.push(h('div', { class: 'card', id: 'comp-card' },
      h('label', { class: 'field' }, h('span', null, doc.comp ? 'Date de ta compétition' : 'Ajouter une compétition'),
        h('input', { type: 'date', id: 'comp-date', value: doc.comp ? doc.comp.date : '', min: C.addDays(app.today, 7), onchange: function (e) {
          const v = e.target.value;
          if (!v) return;
          const r = commit(function () { return C.setCompetition(app.doc, v, app.today); });
          toast(r.ok ? 'Plan refait jusqu\'au ' + dLong(v) + '.' : 'Trop proche : choisis une date à partir de la semaine prochaine.');
        } })),
      doc.comp ? h('button', { class: 'btn sm danger', id: 'comp-cancel', onclick: function () { confirmSheet({ title: 'Annuler la compétition ?', text: 'Le plan revient aux cycles habituels à partir de la semaine prochaine.', yesLabel: 'Annuler la compétition', noLabel: 'Garder', danger: true, yes: function () { commit(function () { C.setCompetition(app.doc, null, app.today); }); toast('Compétition annulée.'); } }); } }, 'Annuler la compétition') : h('p', { class: 'small muted' }, 'Le plan est refait à rebours depuis la date : réalisation, mock meet, affûtage, essais du jour J.'),
      h('p', { class: 'ask' }, 'Catégorie visée'),
      h('select', { id: 'class-limit', class: 'inp', onchange: function (e) { up({ classLimit: parseNum(e.target.value) }); commit(function () { C.refreshPriority(app.doc); }); } },
        h('option', { value: '', selected: !p.classLimit }, 'Aucune'),
        P.IPF_CLASSES[p.sex].map(function (c) { return h('option', { value: c, selected: p.classLimit === c }, '−' + c + ' kg'); }))));

    // Entraînement
    out.push(h('p', { class: 'sec' }, 'Entraînement'));
    out.push(h('div', { class: 'card', id: 'training-card' },
      h('p', { class: 'ask' }, 'Séances par semaine'),
      seg('tpl', [[3, '3'], [4, '4'], [5, '5']], doc.tplNext || p.tpl, function (v) { up({ tpl: v }, app.doc.tplNext ? 'Appliqué à partir de lundi.' : 'Semaine refaite sur ' + v + ' séances.'); }),
      h('p', { class: 'small muted' }, TPL_DAYS[doc.tplNext || p.tpl] + (doc.tplNext ? ' · à partir de lundi' : '')),
      h('p', { class: 'ask' }, 'Plus petit saut de charge'),
      LIFTS.map(function (l) {
        return h('div', { class: 'row' }, h('span', { class: 'small', style: 'width:72px' }, LIFT[l]),
          h('div', { class: 'grow' }, seg('inc-' + l, [[1, '1'], [2, '2'], [2.5, '2,5'], [5, '5 kg']], p.inc[l], function (v) { const inc = Object.assign({}, p.inc); inc[l] = v; up({ inc: inc }); })));
      }),
      h('p', { class: 'ask' }, 'Matériel en plus de la barre'),
      h('div', { class: 'chips' }, [['ssb', 'Safety bar'], ['blocks', 'Blocs'], ['pins', 'Sécurités réglables']].map(function (m) {
        const on = p.equipment.indexOf(m[0]) >= 0;
        return chip(m[1], on, function () { up({ equipment: on ? p.equipment.filter(function (x) { return x !== m[0]; }) : p.equipment.concat([m[0]]) }); }, 'eq-' + m[0]);
      })),
      h('label', { class: 'switch' }, h('input', { type: 'checkbox', id: 'pullups', checked: p.pullupsWeighted, onchange: function (e) { up({ pullupsWeighted: e.target.checked }); } }), h('span', null, 'Tractions lestées')),
      h('p', { class: 'ask' }, 'Lift prioritaire'),
      seg('priority', [['auto', 'Auto'], ['none', 'Aucun'], ['squat', 'Squat'], ['bench', 'Bench'], ['deadlift', 'Dead.']], p.priority || 'auto', function (v) { up({ priority: v }); }),
      h('p', { class: 'small muted' }, s.priority.lift ? 'En ce moment : ' + LIFT[s.priority.lift].toLowerCase() + (s.priority.info && s.priority.info.why && s.priority.info.why.length && (p.priority || 'auto') === 'auto' ? ' (' + whyText(s.priority.info.why) + ')' : '') + '. Il reçoit un peu plus de travail.' : 'Aucun lift ne ressort : volume égal partout.')));

    // Chrono de repos : la longueur des repos prescrits (§9.8), et le signal de fin
    const accOf = function (type) { return Object.keys(P.ACCESSORIES).filter(function (k) { return P.ACCESSORIES[k].type === type; })[0]; };
    const restKey = p.rest || 'normal', restMin = function (line, ctx) { return rp(Math.round(P.restFor(line, Object.assign({ opt: { rest: restKey } }, ctx)) / 30) / 2); };
    out.push(h('div', { class: 'card', id: 'rest-card' },
      h('p', { class: 'ask' }, 'Repos entre les séries'),
      seg('restlen', [['short', 'Courts'], ['normal', 'Normaux'], ['long', 'Longs']], restKey, function (v) { up({ rest: v }); }),
      h('p', { class: 'small muted', id: 'rest-hint' }, 'Le chrono part à chaque série cochée : ' + restMin({ kind: 'top', rpe: 8 }, { lift: 'squat' }) + ' min après un top set à RPE 8, ' +
        restMin({ kind: 'backoff', rpe: 7 }, { lift: 'squat' }) + ' min après une back-off, ' + restMin({ kind: 'accessory' }, { accId: accOf('isolation') }) + ' à ' + restMin({ kind: 'accessory' }, { accId: accOf('compound') }) + ' min au renforcement. Série plus dure que prévu : il s\'allonge tout seul.'),
      h('label', { class: 'switch' }, h('input', { type: 'checkbox', id: 'rest-sound', checked: p.sound !== false, onchange: function (e) { const on = e.target.checked; up({ sound: on }); if (on) audioOn(); arm(); } }), h('span', null, 'Son à la fin du repos')),
      h('label', { class: 'switch' }, h('input', { type: 'checkbox', id: 'rest-vibrate', checked: p.vibrate !== false, onchange: function (e) { up({ vibrate: e.target.checked }); } }), h('span', null, 'Vibration à la fin du repos (si le téléphone le permet)'))));

    // Points faibles
    out.push(h('p', { class: 'sec' }, 'Points faibles'));
    out.push(h('div', { class: 'card', id: 'weak-card' }, h('p', { class: 'small muted' }, 'Facultatif. Ils orientent le choix des variantes à chaque fin de cycle, avec ce que tu notes après un top set dur.'),
      LIFTS.map(function (l) {
        const cur = (p.weak || {})[l] || null;
        return h('div', null, h('p', { class: 'ask' }, LIFT[l]), h('div', { class: 'chips' }, Object.keys(P.WEAK_POINTS[l]).map(function (k) {
          return chip(P.WEAK_POINTS[l][k].label, cur === k, function () { const weak = Object.assign({}, p.weak || {}); if (cur === k) delete weak[l]; else weak[l] = k; up({ weak: weak }); }, 'weak-' + l + '-' + k);
        })));
      })));

    // Athlète et max
    out.push(h('p', { class: 'sec' }, 'Toi'));
    out.push(h('div', { class: 'card', id: 'athlete-card' },
      h('div', { class: 'grid2' },
        h('div', null, h('p', { class: 'ask' }, 'Catégorie'), seg('sex', [['M', 'Homme'], ['F', 'Femme']], p.sex, function (v) { up({ sex: v, classLimit: null }); commit(function () { C.refreshPriority(app.doc); }); })),
        h('div', null, h('p', { class: 'ask' }, 'Niveau'), h('select', { id: 'level', class: 'inp', onchange: function (e) { up({ level: e.target.value }, 'Niveau mis à jour.'); } },
          Object.keys(LEVEL).map(function (k) { return h('option', { value: k, selected: p.level === k }, LEVEL[k]); })))),
      h('p', { class: 'ask' }, 'Corriger mes max estimés (kg)'),
      h('div', { class: 'grid3' }, LIFTS.map(function (l) {
        return h('label', { class: 'field' }, h('span', null, LIFT[l]), h('input', { id: 'e1rm-' + l, class: 'num', type: 'text', inputmode: 'decimal', autocomplete: 'off', value: nf(doc.st.E[l], 1),
          onchange: function (e) {
            const v = parseNum(e.target.value), okv = v >= 20 && v <= 600 && Math.abs(v - app.doc.st.E[l]) >= 0.05;
            if (okv) { const E = {}; E[l] = v; C.setE1rm(app.doc, E); save(); toast('Max corrigé : les charges sont recalculées.'); }
            e.target.value = nf(app.doc.st.E[l], 1);
          } }));
      })),
      h('p', { class: 'small muted' }, 'À n\'utiliser qu\'après un vrai test ou une erreur de départ : le coach les ajuste déjà à chaque top set.')));

    // Données
    const info = Store.info();
    const installed = (window.matchMedia && window.matchMedia('(display-mode: standalone)').matches) || window.navigator.standalone === true;
    if (!Store.hosted() && !installed) {
      out.push(h('p', { class: 'sec' }, 'Installation'));
      out.push(h('div', { class: 'card', id: 'install-card' }, h('p', { class: 'small' }, 'Pour l\'ouvrir comme une app : dans le menu de ton navigateur, choisis « Ajouter à l\'écran d\'accueil » (sur iPhone : le bouton Partager de Safari). Elle s\'ouvre ensuite en plein écran, même sans réseau.')));
    }
    out.push(h('p', { class: 'sec' }, 'Données'));
    out.push(h('div', { class: 'card', id: 'data-card' },
      h('p', { class: 'small' }, info.mode === 'cloud' ? (info.state === 'error' ? 'Enregistré sur cet appareil. La copie dans ton compte Claude n\'a pas pu être mise à jour pour l\'instant : elle le sera au prochain enregistrement.' : 'Enregistré sur cet appareil et dans ton compte Claude : tu retrouves tout sur tes autres appareils.')
        : (Store.hosted() && info.error ? 'Enregistré sur cet appareil seulement : la copie dans ton compte n\'est pas disponible ici. ' : 'Enregistré sur cet appareil. ') + 'Fais une sauvegarde de temps en temps.'),
      h('div', { class: 'stack' },
        h('button', { class: 'btn block ghost', id: 'export-backup', onclick: function () { exportFile('coach-powerlifting-sauvegarde.json', { format: 'coach-powerlifting-sauvegarde', version: 1, savedAt: app.today, doc: doc }); } }, 'Exporter une sauvegarde'),
        h('button', { class: 'btn block ghost', id: 'export-journal', onclick: function () { exportFile('journal-entrainement.json', C.exportJournal(doc)); } }, 'Exporter le journal d\'entraînement'),
        h('button', { class: 'btn block ghost', id: 'import-backup', onclick: importSheet }, 'Importer une sauvegarde'),
        h('button', { class: 'btn block danger', id: 'reset-all', onclick: function () {
          confirmSheet({ title: 'Tout effacer ?', text: 'Ton programme, tes séances et tes max seront supprimés de cet appareil' + (info.mode === 'cloud' ? ' et de ton compte' : '') + '. Exporte une sauvegarde avant si tu veux les garder.', yesLabel: 'Tout effacer', noLabel: 'Annuler', danger: true,
            yes: function () { Store.reset().catch(function () {}); app.doc = null; app.onb = null; app.day = null; app.tmp = {}; app.open = {}; render(); } });
        } }, 'Tout effacer et recommencer'))));
    const errs = C.validate(doc).errors.length;
    out.push(h('p', { class: 'small muted center' }, 'Moteur de programmation v' + P.CONFIG_VERSION + ' · ' + (errs ? errs + ' règle(s) du plan à vérifier' : 'plan vérifié : les 12 règles de sécurité sont respectées')));
    return out;
  }

  // =====================================================================================================
  // Démarrage
  // =====================================================================================================
  function boot() {
    const raw = Store.start();
    app.doc = raw ? C.load(raw) : null;
    restLoad();
    tick();
    fromHash();
    if (app.route === 'aujourdhui') land();
    // Dans un artefact, sans copie locale : on attend la copie du compte avant de proposer une inscription
    app.waiting = !app.doc && Store.hosted();
    render();
    Store.onInfo(function () { if (app.route === 'profil' && !sheetEl) render(); });
    // Le document a été remplacé par une copie plus récente : celle du compte (autre appareil) ou celle d'un autre onglet
    Store.onReplace(function (r) {
      const had = !!app.doc, tab = r.from === 'tab';
      if (r.doc) {
        const d = C.load(r.doc);
        if (!d) return;
        app.doc = d; app.onb = null; app.tmp = {}; app.open = {};
        closeSheet(); tick();
        if (!had && app.route === 'aujourdhui') land();                 // premier affichage sur cet appareil : comme à l'ouverture
        toast(tab ? 'Mis à jour depuis un autre onglet.' : had ? 'Mis à jour depuis ton autre appareil.' : 'Données retrouvées dans ton compte.');
      } else if (had) {
        app.doc = null; app.onb = null; app.day = null; app.tmp = {}; app.open = {};
        closeSheet();
        toast(tab ? 'Données effacées depuis un autre onglet.' : 'Données effacées depuis un autre appareil.');
      } else return;
      app.waiting = false;
      render();
    });
    const shown = function () { if (app.waiting) { app.waiting = false; render(); } };
    Store.sync().then(shown, shown);
    // Le compte ne répond pas : on n'attend pas plus de quelques secondes pour afficher l'app
    setTimeout(shown, 5000);
    window.addEventListener('hashchange', function () { if (skipHash) { skipHash = false; return; } closeSheet(); fromHash(); render(); });
    document.addEventListener('click', mark, true);
    document.addEventListener('change', mark, true);
    document.addEventListener('keydown', function (e) { if (e.key === 'Escape' && sheetEl) closeSheet(); });
    let hiddenAt = 0;
    document.addEventListener('visibilitychange', function () {
      if (document.visibilityState !== 'visible') { hiddenAt = Date.now(); Store.flush(); return; }
      const before = app.today, w = app.doc ? app.doc.w : null, away = hiddenAt ? Date.now() - hiddenAt : 0;
      hiddenAt = 0;
      tick();
      // De retour après une vraie absence (un autre jour, ou plus de 20 min) : comme à l'ouverture, l'app montre la séance à faire
      const back = !!app.doc && !sheetEl && (app.today !== before || away >= UI.landMs) && land();
      if (back || app.today !== before || (app.doc && app.doc.w !== w)) render();
      else if (rest) { paintRest(); arm(); }                           // le chrono a tourné pendant l'absence
      // Un autre appareil, ou un autre onglet, a peut-être enregistré entre-temps
      Store.wake().catch(function () {});
    });
    setInterval(function () { const before = app.today; if (todayISO() !== before) { tick(); if (!sheetEl) render(); } }, 60000);
    if ('serviceWorker' in navigator && !Store.hosted() && location.protocol === 'https:') {
      try { navigator.serviceWorker.register('sw.js').catch(function () {}); } catch (e) { /* hors ligne indisponible : l'app marche quand même */ }
    }
  }
  window.PLApp = { app: app, render: render, tick: tick, ui: UI };
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot); else boot();
})();
