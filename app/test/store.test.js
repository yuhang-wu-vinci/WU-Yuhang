// Tests de la sauvegarde (store.js) : node app/test/store.test.js
// Chaque « appareil » est une copie du module avec son propre stockage local ; le compte est une base en mémoire qui
// suit le contrat de la capacité « db » des artefacts (collection().get(), doc().get()/set()/delete(), codes d'erreur,
// 256 Kio par document). On vérifie ce que l'athlète attend : rien ne se perd entre deux appareils, « tout effacer »
// efface partout, une panne de réseau ne casse rien.
'use strict';
const fs = require('fs');
const path = require('path');
const C = require('../js/coach.js');
const SRC = fs.readFileSync(path.join(__dirname, '../js/store.js'), 'utf8');
const KEY = 'coach-pl:v1';
const LIMIT = 256 * 1024;

let passed = 0, failed = 0;
function ok(label, cond, detail) {
  if (cond) { passed++; return; }
  failed++;
  console.log('ÉCHEC  ' + label + (detail !== undefined ? '\n       ' + (typeof detail === 'string' ? detail : JSON.stringify(detail)) : ''));
}
function eq(label, got, exp) { ok(label, JSON.stringify(got) === JSON.stringify(exp), 'obtenu ' + JSON.stringify(got) + ' · attendu ' + JSON.stringify(exp)); }

// ---------- Le compte : une base en mémoire. fail : [codes] à renvoyer aux prochaines écritures ; down : tout échoue.
// Chaque appareil y accède par sa liaison (link.down : cet appareil-là n'a plus de réseau).
function account() {
  const docs = {}, acc = { docs: docs, sets: [], dels: [], reads: 0, fail: [], down: false, max: 0 };
  function snap(p) { const has = p in docs; return { id: p.split('/').pop(), exists: has, data: function () { return has ? JSON.parse(docs[p]) : undefined; } }; }
  acc.db = function (link) {
    function check(write) {
      if (acc.down || link.down) throw { code: 'unavailable', message: 'hors ligne' };
      if (write && acc.fail.length) throw { code: acc.fail.shift(), message: 'refus' };
    }
    return {
      collection: function (col) {
        return {
          path: col,
          get: async function () {
            check(false); acc.reads++;
            const out = Object.keys(docs).filter(function (k) { return k.indexOf(col + '/') === 0 && k.slice(col.length + 1).indexOf('/') < 0; }).sort().map(snap);
            return { docs: out, size: out.length, empty: !out.length };
          },
          doc: function (id) {
            const p = col + '/' + id;
            return {
              id: id, path: p,
              get: async function () { check(false); acc.reads++; return snap(p); },
              set: async function (body) {
                check(true);
                const json = JSON.stringify(body), size = Buffer.byteLength(json);
                if (size > LIMIT) throw { code: 'invalid_argument', message: 'document trop gros' };
                acc.max = Math.max(acc.max, size);
                docs[p] = json; acc.sets.push(id);
              },
              delete: async function () { check(true); delete docs[p]; acc.dels.push(id); },
            };
          },
        };
      },
    };
  };
  return acc;
}
// ---------- Un appareil : store.js chargé avec son stockage local, et le compte de la personne (ou sans compte)
function device(acc, uid, storage, link) {
  const mem = storage || {};
  const root = {
    localStorage: { getItem: function (k) { return k in mem ? mem[k] : null; }, setItem: function (k, v) { mem[k] = String(v); }, removeItem: function (k) { delete mem[k]; } },
  };
  if (acc) {
    const l = link || {}, db = acc.db(l);     // l.absent : la plateforme ne donne pas (encore) accès au compte
    root.claude = { use: async function (name) { return l.absent ? null : name === 'db' ? db : name === 'user' ? { id: async function () { return uid; } } : null; } };
  }
  new Function('window', SRC)(root);
  root.PLStore.mem = mem;
  root.PLStore.seen = [];
  root.PLStore.onReplace(function (r) { root.PLStore.seen.push(r); });
  return root.PLStore;
}
function local(S) { return S.mem[KEY] ? JSON.parse(S.mem[KEY]) : null; }
function state(acc, uid) { const j = acc.docs['data/users/' + uid + '/state']; return j ? JSON.parse(j) : null; }
function logs(acc, uid) { return Object.keys(acc.docs).filter(function (k) { return k.indexOf('data/users/' + uid + '/log-') === 0; }).length; }
function copy(x) { return JSON.parse(JSON.stringify(x)); }

// ---------- Un vrai document d'athlète, avec n séances au journal
function profile() {
  return { E: { squat: 170, bench: 115, deadlift: 175 }, sex: 'M', level: 'intermediate', phase: 'deficit', tpl: 5, inc: 2.5,
    equipment: [], pullupsWeighted: false, priority: 'auto', bodyweight: 82.3, classLimit: 83, start: '2026-12-07', certainty: 'known' };
}
function playSession(doc, day, date) {
  if (!C.startSession(doc, day, date, 0)) return;
  for (let guard = 0; guard < 400; guard++) {
    const v = C.sessionCalc(doc, day).view;
    if (v.special) break;
    let acted = false;
    for (const it of v.items) {
      if (it.stopped) continue;
      if (it.top && it.top.state === 'todo') { C.input(doc, day, { t: 'top', key: it.key, status: 'as_planned' }); acted = true; break; }
      if (it.bo && !it.bo.locked) { const r = it.bo.rows.filter(function (x) { return x.state === 'todo'; })[0]; if (r) { C.input(doc, day, { t: 'bo', key: it.key, k: r.k, s: 'ok' }); acted = true; break; } }
      let hit = null;
      it.groups.forEach(function (g) { const r = g.rows.filter(function (x) { return x.state === 'todo'; })[0]; if (r && !hit) hit = { g: g, r: r }; });
      if (hit) { C.input(doc, day, { t: 'set', key: it.key, li: hit.g.li, k: hit.r.k, s: 'ok' }); acted = true; break; }
      if (it.opener && it.opener.state === 'todo') { C.input(doc, day, { t: 'opener', key: it.key, made: true, rpe: 7.5 }); acted = true; break; }
    }
    if (!acted) { const a = (v.acc || []).filter(function (x) { return x.state === 'todo'; })[0]; if (!a) break; C.input(doc, day, { t: 'acc', accId: a.accId, res: 'done', load: 20 }); }
  }
  C.finishSession(doc, day, date, 3600e3);
}
function athlete(days) {
  const doc = C.create(profile());
  let d = '2026-12-07';
  for (let i = 0; i < days; i++) {
    C.advance(doc, d);
    C.logWeight(doc, d, 82 + Math.sin(i / 9) * 0.6);
    const s = C.overview(doc, d).sessions.filter(function (x) { return x.today && x.state === 'todo'; })[0];
    if (s) playSession(doc, s.day, d);
    d = C.addDays(d, 1);
  }
  return { doc: doc, next: d };
}
function oneMore(a) {
  for (let i = 0; i < 14; i++) {
    C.advance(a.doc, a.next);
    const s = C.overview(a.doc, a.next).sessions.filter(function (x) { return x.today && x.state === 'todo'; })[0];
    const d = a.next;
    a.next = C.addDays(a.next, 1);
    if (s) { playSession(a.doc, s.day, d); return; }
  }
}

(async function () {
  try {
    const U = 'u_athlete';

    // ---- S01. Sans compte : tout reste sur l'appareil
    {
      const A = device(null);
      eq('S01 premier lancement : rien', A.start(), null);
      eq('S01 pas de compte', [A.hosted(), (await A.sync()).cloud, A.info().mode], [false, false, 'local']);
      const doc = C.create(profile());
      ok('S01 enregistré sur l\'appareil', A.save(doc) === true && local(A).rev === 1);
      const A2 = device(null, null, A.mem);
      eq('S01 retrouvé au lancement suivant', A2.start(), JSON.parse(JSON.stringify(doc)));
      A2.save(doc);
      eq('S01 le numéro de version monte', local(A2).rev, 2);
      A.mem[KEY] = '{pas du json';
      eq('S01 stockage illisible : comme un premier lancement', device(null, null, A.mem).start(), null);
    }

    // ---- S02. Premier appareil : la copie part dans le compte, journal découpé en morceaux
    const acc = account();
    const ath = athlete(200);                       // 143 séances : 3 morceaux
    const A = device(acc, U);
    A.start();
    A.save(ath.doc);
    let r = await A.sync();
    eq('S02 compte vide : rien à adopter', [r.cloud, r.doc, A.info().mode], [true, null, 'cloud']);
    await A.flush();
    const st = state(acc, U);
    eq('S02 état écrit avec sa version', [st.rev, st.chunks, st.n, A.info().state], [1, Math.ceil(ath.doc.log.length / 60), ath.doc.log.length, 'saved']);
    ok('S02 au moins 3 morceaux de journal', st.chunks >= 3, st.chunks);
    eq('S02 les morceaux d\'abord, l\'état en dernier', acc.sets, Array.apply(null, Array(st.chunks)).map(function (x, i) { return 'log-' + i; }).concat(['state']));
    ok('S02 le journal n\'est pas dans l\'état', JSON.parse(st.json).log.length === 0);
    ok('S02 chaque document sous 256 Kio', acc.max < LIMIT, acc.max);

    // ---- S03. Deuxième appareil : il retrouve tout, à l'identique
    const B = device(acc, U);
    eq('S03 nouvel appareil : rien en local', B.start(), null);
    r = await B.sync();
    eq('S03 document du compte adopté, journal compris', r.doc, JSON.parse(JSON.stringify(ath.doc)));
    eq('S03 copie gardée sur l\'appareil', [local(B).rev, local(B).doc.log.length], [1, ath.doc.log.length]);
    acc.sets.length = 0;
    await B.flush();
    eq('S03 rien à renvoyer', acc.sets, []);
    // Le compte d'une autre personne est un autre espace
    const other = device(acc, 'u_autre');
    other.start();
    eq('S03 une autre personne ne voit rien', (await other.sync()).doc, null);

    // ---- S04. Une séance de plus : seul le dernier morceau et l'état sont réécrits
    oneMore(ath);
    A.save(ath.doc);
    acc.sets.length = 0;
    await A.flush();
    eq('S04 écritures minimales', acc.sets, ['log-' + (Math.ceil(ath.doc.log.length / 60) - 1), 'state']);
    acc.sets.length = 0;
    await A.flush();
    eq('S04 rien n\'a changé : aucune écriture', acc.sets, []);

    // ---- S05. Retour au premier plan : l'appareil en retard prend la version du compte, l'appareil à jour ne lit que l'état
    acc.reads = 0;
    r = await A.refresh();
    eq('S05 appareil à jour : rien à adopter, une seule lecture', [r.doc, acc.reads], [null, 1]);
    r = await B.refresh();
    eq('S05 appareil en retard : version du compte adoptée', [r.doc.log.length, local(B).rev], [ath.doc.log.length, 2]);
    // Un morceau en avance sur l'état (écriture interrompue entre les deux) : le journal est ramené à ce que l'état connaît
    const lastChunk = 'data/users/' + U + '/log-' + (state(acc, U).chunks - 1);
    const saved = acc.docs[lastChunk], body = JSON.parse(saved), rows = JSON.parse(body.json);
    body.json = JSON.stringify(rows.concat([rows[rows.length - 1]]));
    acc.docs[lastChunk] = JSON.stringify(body);
    const B2 = device(acc, U);
    B2.start();
    eq('S05 journal cohérent avec l\'état', (await B2.sync()).doc.log.length, ath.doc.log.length);
    acc.docs[lastChunk] = saved;

    // ---- S06. Panne de réseau : l'app continue, la copie part au retour du réseau
    acc.down = true;
    oneMore(ath);
    ok('S06 enregistré sur l\'appareil sans réseau', A.save(ath.doc) === true);
    await A.flush();
    eq('S06 le compte n\'a pas pu être mis à jour', [A.info().state, A.info().mode, state(acc, U).rev], ['error', 'cloud', 2]);
    acc.down = false;
    r = await A.refresh();
    await A.flush();
    eq('S06 réseau revenu : copie à jour', [state(acc, U).rev, state(acc, U).n, A.info().state], [3, ath.doc.log.length, 'saved']);
    // Condition passagère sur une écriture : un nouvel essai suffit
    oneMore(ath);
    A.save(ath.doc);
    acc.fail = ['unavailable'];
    await A.flush();
    eq('S06 un refus passager est réessayé', [state(acc, U).rev, A.info().state], [4, 'saved']);

    // ---- S07. Tout effacer : effacé partout, et l'ancienne copie d'un autre appareil ne revient pas
    eq('S07 l\'autre appareil a encore l\'ancienne copie', local(B).rev, 2);
    const chunksBefore = state(acc, U).chunks;
    acc.dels.length = 0;
    await A.reset();
    eq('S07 appareil vidé', [A.start(), local(A).doc, local(A).rev], [null, null, 5]);
    eq('S07 compte vidé : état vide, journal supprimé', [state(acc, U).json, state(acc, U).rev, acc.dels.length, Object.keys(acc.docs).filter(function (k) { return k.indexOf('/log-') > 0 && k.indexOf(U) > 0; })], ['', 5, chunksBefore, []]);
    r = await B.refresh();
    eq('S07 l\'autre appareil apprend l\'effacement', [r.erased, r.doc, local(B).doc], [true, null, null]);
    eq('S07 l\'ancienne copie n\'est pas renvoyée', state(acc, U).json, '');
    // Nouveau programme sur A : il l'emporte partout
    const fresh = athlete(10);
    A.save(fresh.doc);
    await A.flush();
    eq('S07 le nouveau programme prend la suite des versions', [state(acc, U).rev, state(acc, U).n], [6, fresh.doc.log.length]);
    r = await B.refresh();
    eq('S07 l\'autre appareil prend le nouveau programme', [r.doc.log.length, r.erased], [fresh.doc.log.length, false]);
    // Effacement sans réseau, puis nouveau programme : au retour du réseau, plus aucun vieux morceau dans le compte
    const acc2 = account(), D = device(acc2, U);
    D.start(); D.save(ath.doc); await D.sync(); await D.flush();
    ok('S07 (bis) journal en place', Object.keys(acc2.docs).length >= 4, Object.keys(acc2.docs));
    acc2.down = true;
    await D.reset();
    D.save(fresh.doc);
    acc2.down = false;
    await D.flush();
    eq('S07 (bis) seuls les morceaux du nouveau programme restent', Object.keys(acc2.docs).sort(), ['log-0', 'state'].map(function (k) { return 'data/users/' + U + '/' + k; }));
    const D2 = device(acc2, U);
    D2.start();
    eq('S07 (bis) un appareil neuf retrouve le nouveau programme', (await D2.sync()).doc.log.length, fresh.doc.log.length);

    // ---- S08. Pas le droit d'écrire dans le compte (accès en lecture seule) : appareil seul, sans insister
    const acc3 = account(), V = device(acc3, U);
    V.start(); V.save(fresh.doc);
    await V.sync();
    acc3.fail = ['invalid_argument'];
    await V.flush();
    eq('S08 refus sans appel : retour à l\'appareil seul', [V.info().mode, V.info().error], ['local', 'invalid_argument']);
    acc3.sets.length = 0;
    V.save(fresh.doc);
    await V.flush();
    await V.wake();
    eq('S08 plus aucune écriture tentée, même au retour au premier plan', [acc3.sets, V.info().mode], [[], 'local']);
    ok('S08 la copie sur l\'appareil reste à jour', local(V).rev === 2 && !!local(V).doc);

    // ---- S10. Le compte ne répond pas au démarrage, l'athlète recrée un programme : l'historique n'est pas écrasé
    {
      const ac = account(), old = device(ac, U);
      old.start(); old.save(ath.doc); await old.sync(); await old.flush();
      const before = JSON.stringify(ac.docs), link = { down: true };
      const N = device(ac, U, null, link);
      N.start();
      r = await N.sync();
      eq('S10 compte injoignable : on continue sur l\'appareil', [r.failed, r.doc, N.info().mode], [true, null, 'cloud']);
      N.save(athlete(3).doc);
      await N.flush();
      link.down = false;
      ok('S10 rien n\'est écrit sans avoir lu le compte', JSON.stringify(ac.docs) === before);
      await N.flush();
      eq('S10 l\'historique du compte remplace le programme neuf', [N.seen.length, N.seen[0] && N.seen[0].doc.log.length, local(N).doc.log.length], [1, ath.doc.log.length, ath.doc.log.length]);
      ok('S10 le compte n\'a pas été touché', JSON.stringify(ac.docs) === before);
    }

    // ---- S11. Séance faite sans réseau sur le téléphone, réglage sur l'ordinateur entre-temps : la séance est gardée
    {
      const ac = account(), link = { down: false }, p = athlete(40);
      const phone = device(ac, U, null, link), laptop = device(ac, U);
      phone.start(); phone.save(p.doc); await phone.sync(); await phone.flush();
      laptop.start(); r = await laptop.sync();
      const onLaptop = copy(r.doc), n0 = p.doc.log.length;
      link.down = true;
      oneMore(p);
      phone.save(p.doc);
      await phone.flush();
      eq('S11 séance faite sans réseau : sur le téléphone seulement', [p.doc.log.length, state(ac, U).n], [n0 + 1, n0]);
      C.logWeight(onLaptop, p.next, 81.2);
      laptop.save(onLaptop); laptop.save(onLaptop); laptop.save(onLaptop);       // trois réglages : plus de saisies, moins de séances
      await laptop.flush();
      link.down = false;
      await phone.flush();
      eq('S11 la séance est gardée, dans le compte aussi', [phone.seen.length, state(ac, U).n, local(phone).doc.log.length], [0, n0 + 1, n0 + 1]);
      r = await laptop.refresh();
      eq('S11 l\'ordinateur prend la copie du téléphone', [r.doc.log.length, laptop.seen.length], [n0 + 1, 2]);
      ok('S11 le numéro de version ne recule jamais', state(ac, U).rev > 4, state(ac, U).rev);

      // ---- S12. L'inverse : la séance est sur l'ordinateur, le téléphone n'a qu'une pesée non envoyée
      link.down = true;
      const onPhone = copy(p.doc), l = { doc: copy(p.doc), next: p.next };
      C.logWeight(onPhone, p.next, 81.4);
      phone.save(onPhone);
      await phone.flush();
      oneMore(l);
      laptop.save(l.doc);
      await laptop.flush();
      link.down = false;
      await phone.flush();
      eq('S12 le téléphone prend la copie qui a la séance', [phone.seen.length, phone.seen[0].doc.log.length, state(ac, U).n], [1, n0 + 2, n0 + 2]);

      // ---- S13. Effacement sur un appareil, séance non envoyée sur l'autre : l'effacement l'emporte
      link.down = true;
      const q = { doc: copy(l.doc), next: l.next };
      oneMore(q);
      phone.save(q.doc);
      await phone.flush();
      await laptop.reset();
      link.down = false;
      await phone.flush();
      eq('S13 l\'effacement s\'applique aussi au téléphone', [phone.seen[1].erased, local(phone).doc, state(ac, U).json, logs(ac, U)], [true, null, '', 0]);
      // Et dans l'autre sens : effacement demandé sans réseau, l'autre appareil enregistre entre-temps
      const f = athlete(10);
      laptop.save(f.doc); await laptop.flush();
      await phone.refresh();
      eq('S13 (bis) nouveau programme sur les deux appareils', local(phone).doc.log.length, f.doc.log.length);
      link.down = true;
      await phone.reset();
      oneMore(f);
      laptop.save(f.doc); await laptop.flush();
      link.down = false;
      await phone.flush();
      eq('S13 (bis) l\'effacement fait sans réseau s\'applique au retour', [state(ac, U).json, logs(ac, U), local(phone).doc], ['', 0, null]);
      r = await laptop.refresh();
      eq('S13 (bis) l\'autre appareil l\'apprend', [r.erased, local(laptop).doc], [true, null]);
    }

    // ---- S14. Le changement de semaine fait par l'app n'est pas une saisie : il ne l'emporte pas sur une pesée
    {
      const ac = account(), link = { down: false }, p = athlete(20);
      const phone = device(ac, U, null, link), laptop = device(ac, U);
      phone.start(); phone.save(p.doc); await phone.sync(); await phone.flush();
      laptop.start(); r = await laptop.sync();
      const rev0 = local(laptop).rev;
      link.down = true;
      const onPhone = copy(p.doc);
      C.logWeight(onPhone, p.next, 80.9);
      phone.save(onPhone);
      await phone.flush();
      const onLaptop = copy(r.doc);
      laptop.save(onLaptop, true); laptop.save(onLaptop, true); laptop.save(onLaptop, true);
      await laptop.flush();
      eq('S14 enregistrements automatiques : envoyés, sans compter comme des saisies', [local(laptop).rev, state(ac, U).rev, state(ac, U).tag === local(laptop).tag], [rev0, rev0, true]);
      link.down = false;
      await phone.flush();
      eq('S14 la pesée du téléphone est gardée', [phone.seen.length, JSON.parse(state(ac, U).json).weighIns.length], [0, onPhone.weighIns.length]);
    }

    // ---- S15. Au-delà de quelques secondes, le compte est relu avant d'être écrit
    {
      const ac = account(), p = athlete(20);
      const one = device(ac, U), two = device(ac, U);
      one.start(); one.save(p.doc); await one.sync(); await one.flush();
      two.start(); await two.sync();
      const now = Date.now;
      try {
        Date.now = function () { return now() + 60000; };
        oneMore(p);
        one.save(p.doc);
        ac.reads = 0; ac.sets.length = 0;
        await one.flush();
        eq('S15 une lecture légère, puis l\'écriture', [ac.reads, ac.sets.length], [1, 2]);
        Date.now = function () { return now() + 120000; };
        // L'autre appareil, resté sur l'ancienne copie, enregistre un réglage : il découvre la séance avant d'écrire
        const stale = copy(local(two).doc);
        C.logWeight(stale, p.next, 81);
        two.save(stale);
        ac.sets.length = 0;
        await two.flush();
        eq('S15 l\'appareil en retard n\'écrase pas la séance', [ac.sets, two.seen.length, two.seen[1].doc.log.length], [[], 2, p.doc.log.length]);
      } finally { Date.now = now; }
    }

    // ---- S16. Deux onglets sur le même appareil
    {
      const mem = {}, a = athlete(12);
      const T1 = device(null, null, mem);
      T1.start(); T1.save(a.doc);
      const T2 = device(null, null, mem);
      eq('S16 le deuxième onglet part de la même copie', T2.start().log.length, a.doc.log.length);
      oneMore(a);
      T2.save(a.doc);
      await T1.wake();
      eq('S16 l\'onglet resté ouvert prend la copie de l\'autre', [T1.seen.length, T1.seen[0].from, T1.seen[0].doc.log.length], [1, 'tab', a.doc.log.length]);
      await T1.wake();
      eq('S16 rien de neuf : rien ne change', T1.seen.length, 1);
      oneMore(a);
      T1.save(a.doc);
      eq('S16 la suite repart de la bonne version', local(T1).rev, 3);
      await T2.wake();
      eq('S16 et l\'autre onglet suit', [T2.seen.length, T2.seen[0].doc.log.length], [1, a.doc.log.length]);
      await T2.reset();
      await T1.wake();
      eq('S16 tout effacer dans un onglet : l\'autre l\'apprend', [T1.seen[1].erased, T1.seen[1].from], [true, 'tab']);
    }

    // ---- S17. Copie du compte écrite par une version plus récente de l'app, ou illisible
    {
      const ac = account(), f = athlete(8);
      ac.docs['data/users/' + U + '/state'] = JSON.stringify({ v: 2, rev: 9, tag: 'x', json: '{}' });
      const F = device(ac, U);
      F.start(); F.save(f.doc);
      r = await F.sync();
      await F.flush();
      eq('S17 format plus récent : appareil seul, rien n\'est écrit', [F.info().mode, F.info().error, ac.sets], ['local', 'newer_format', []]);
      const ac2 = account();
      ac2.docs['data/users/' + U + '/state'] = JSON.stringify({ v: 1, rev: 3, savedAt: 5, chunks: 1, n: 4, json: '{cassé' });
      const E = device(ac2, U);
      eq('S17 copie illisible, appareil neuf : rien à adopter', [E.start(), (await E.sync()).doc], [null, null]);
      const G = device(ac2, U);
      G.start(); G.save(f.doc); await G.sync(); await G.flush();
      eq('S17 copie illisible : celle de l\'appareil la remplace', [state(ac2, U).n, G.info().state], [f.doc.log.length, 'saved']);
    }

    // ---- S18. Copies enregistrées avant les étiquettes de version
    {
      const ac = account(), f = athlete(8), mem = {}, base = 'data/users/' + U + '/';
      mem[KEY] = JSON.stringify({ rev: 7, savedAt: 1000, doc: f.doc });
      ac.docs[base + 'state'] = JSON.stringify({ v: 1, rev: 7, savedAt: 1000, chunks: 1, json: JSON.stringify(Object.assign({}, f.doc, { log: [] })) });
      ac.docs[base + 'log-0'] = JSON.stringify({ v: 1, i: 0, json: JSON.stringify(f.doc.log) });
      const O = device(ac, U, mem);
      eq('S18 ancienne copie de l\'appareil relue', O.start().log.length, f.doc.log.length);
      r = await O.sync();
      await O.flush();
      eq('S18 mêmes copies des deux côtés : rien à faire', [r.doc, ac.sets, O.seen.length], [null, [], 0]);
      oneMore(f);
      O.save(f.doc);
      await O.flush();
      eq('S18 la suite s\'enregistre normalement', [state(ac, U).rev, state(ac, U).n, typeof state(ac, U).tag], [8, f.doc.log.length, 'string']);
      const O2 = device(ac, U);
      O2.start();
      eq('S18 et se retrouve sur un autre appareil', (await O2.sync()).doc.log.length, f.doc.log.length);
    }

    // ---- S19. Le compte ne répond pas à l'ouverture, puis répond quand l'app revient au premier plan
    {
      const ac = account(), link = { absent: true }, f = athlete(8);
      const first = device(ac, U);
      first.start(); first.save(f.doc); await first.sync(); await first.flush();
      const W = device(ac, U, null, link);
      W.start();
      r = await W.sync();
      eq('S19 pas de compte à l\'ouverture : appareil seul', [r.cloud, W.info().mode, W.info().error], [false, 'local', null]);
      link.absent = false;
      await W.wake();
      eq('S19 au retour au premier plan, la copie du compte arrive', [W.info().mode, W.seen.length, local(W).doc.log.length], ['cloud', 1, f.doc.log.length]);
    }

    // ---- S09. Trois ans de données : chaque document reste sous la limite
    const long = athlete(365 * 3), acc4 = account(), L = device(acc4, U);
    L.start(); L.save(long.doc); await L.sync(); await L.flush();
    ok('S09 trois ans : état et morceaux sous 256 Kio', acc4.max < LIMIT * 0.75, acc4.max);
    ok('S09 trois ans : copie locale sous 2 Mo', L.mem[KEY].length < 2e6, L.mem[KEY].length);
    const L2 = device(acc4, U);
    L2.start();
    eq('S09 trois ans : retrouvés à l\'identique', (await L2.sync()).doc, JSON.parse(JSON.stringify(long.doc)));
  } catch (e) {
    failed++;
    console.log('ÉCHEC  exception\n       ' + (e && e.stack ? e.stack.split('\n').slice(0, 5).join('\n       ') : JSON.stringify(e)));
  }
  console.log((failed ? 'ÉCHECS : ' + failed + ' · ' : '') + passed + ' vérifications réussies');
  process.exit(failed ? 1 : 0);
})();
