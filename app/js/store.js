// Sauvegarde du document de l'athlète.
// - Toujours : une copie sur l'appareil (localStorage), écrite à chaque changement.
// - Quand l'app est ouverte comme artefact claude.ai : une copie privée dans le compte de la personne
//   (capacités « db » et « user », sous data/users/<id>/), pour retrouver ses données sur un autre appareil.
//   Le journal des séances grossit sans fin : il est découpé en morceaux de 60 séances, et seul le morceau qui a changé
//   est réécrit. Chaque document reste très en dessous de la limite de 256 Kio.
//
// Entre l'appareil et le compte :
// - Chaque version porte une étiquette unique (tag). L'appareil retient l'étiquette de la version du compte dont sa
//   copie descend (base). Le compte n'a pas bougé depuis : l'appareil envoie ce qu'il a de nouveau. Le compte a bougé
//   et l'appareil n'a rien de nouveau : il prend la version du compte.
// - Les deux ont changé chacun de leur côté (séance faite sans réseau, puis autre appareil) : on garde la copie d'après
//   le dernier « tout effacer » (era), sinon celle qui contient le plus de séances, sinon celle où l'athlète a le plus
//   saisi (rev), sinon la plus récente. Une séance faite n'est donc jamais perdue au profit d'un simple réglage.
// - Le compte n'est jamais écrit sans avoir été relu : une copie neuve n'écrase pas un historique qu'elle n'a pas vu.
// - « Tout effacer » est une version comme une autre (vide) : un appareil qui a encore l'ancienne copie ne la fait
//   pas revenir.
(function (root) {
  'use strict';
  const KEY = 'coach-pl:v1';
  const FORMAT = 1;                 // format des documents du compte
  const CHUNK = 60;
  const READ_MS = 10000, WRITE_MS = 15000;
  const FRESH_MS = 20000;           // compte vu depuis moins longtemps : pas de relecture avant d'écrire
  const WAKE_MS = 30000;            // retour au premier plan : relecture si le compte n'a pas été vu depuis ce délai
  // Erreurs sans appel : inutile de réessayer pendant cette visite (droits insuffisants, accès retiré, base pleine,
  // copie écrite par une version plus récente de l'app)
  const FATAL = { invalid_argument: 1, not_granted: 1, revoked: 1, capability_disabled: 1, capability_removed: 1, transform_error: 1, quota_exceeded: 1, newer_format: 1 };
  let cloud = null;                 // { col } une fois connecté
  let dead = false;                 // erreur sans appel : plus de compte pendant cette visite
  // La version de l'appareil : { rev, tag, era, savedAt, doc, base }. doc null : tout a été effacé.
  let cur = null;
  let stored = true;                // la dernière écriture sur l'appareil a réussi
  let timer = null, busy = false, again = false;
  // Ce que le compte contient, tel que cet appareil l'a lu ou écrit pendant cette visite
  const sent = { known: false, at: 0, tag: null, chunks: {} };
  const info = { mode: 'local', state: 'idle', error: null, at: null };   // mode : 'local' | 'cloud'
  let onInfo = function () {}, onReplace = function () {};

  function setInfo(patch) { Object.assign(info, patch); try { onInfo(info); } catch (e) { /* affichage seulement */ } }
  function replaced(r) { try { onReplace(r); } catch (e) { /* affichage seulement */ } }
  function wait(ms) { return new Promise(function (res) { setTimeout(res, ms); }); }
  function limit(promise, ms) {
    return Promise.race([promise, new Promise(function (res, rej) { setTimeout(function () { rej({ code: 'timeout' }); }, ms); })]);
  }
  function newTag(rev) { return rev + '-' + Date.now().toString(36) + Math.random().toString(36).slice(2, 8); }
  // Une version, à partir de ce qui est enregistré (les copies d'avant les étiquettes en reçoivent une, stable)
  function version(x, doc) {
    const rev = x.rev || 0, savedAt = x.savedAt || 0;
    return { rev: rev, tag: x.tag || rev + '-' + savedAt, era: x.era || 0, savedAt: savedAt, doc: doc, base: null };
  }

  // ---------- Appareil
  function loadLocal() {
    try {
      const raw = root.localStorage.getItem(KEY);
      if (!raw) return null;
      const x = JSON.parse(raw);
      if (!x || typeof x !== 'object') return null;
      if (!x.doc && typeof x.rev !== 'number') return null;
      const v = version(x, x.doc || null);
      v.base = x.base || null;
      return v;
    } catch (e) { return null; }
  }
  function saveLocal(x) {
    try {
      root.localStorage.setItem(KEY, JSON.stringify(x));
      root.localStorage.setItem(KEY + ':tag', x.tag);        // pour les autres onglets : savoir sans tout relire
      stored = true;
    } catch (e) { stored = false; }
    return stored;
  }
  // Un autre onglet du même appareil a enregistré : sa copie est la plus récente de l'appareil
  function otherTab() {
    if (!stored) return null;                                 // la copie de cet onglet n'est que dans sa mémoire
    let tag = null;
    try { tag = root.localStorage.getItem(KEY + ':tag'); } catch (e) { return null; }
    if (!tag || (cur && tag === cur.tag)) return null;
    const x = loadLocal();
    if (!x || (cur && x.tag === cur.tag)) return null;
    cur = x;
    sent.known = false;                                       // ce que l'autre onglet a envoyé, celui-ci ne le sait pas
    clearTimeout(timer);
    return { from: 'tab', doc: x.doc, erased: !x.doc };
  }

  // ---------- Compte (artefact claude.ai)
  async function connect() {
    if (cloud) return true;
    if (dead || !(root.claude && root.claude.use)) return false;
    try {
      const got = await Promise.all([root.claude.use('db'), root.claude.use('user')]);
      if (!got[0] || !got[1]) return false;
      const uid = await limit(got[1].id(), READ_MS);
      if (!uid) return false;
      cloud = { col: got[0].collection('data/users/' + uid) };
      setInfo({ mode: 'cloud' });
      return true;
    } catch (e) { return false; }
  }
  // Une erreur du compte : passagère (on réessaiera au prochain enregistrement) ou sans appel (appareil seul)
  function failed(e) {
    const code = (e && e.code) || 'unavailable';
    sent.at = 0;                                              // au prochain essai, on relit d'abord
    if (FATAL[code]) { cloud = null; dead = true; clearTimeout(timer); setInfo({ mode: 'local', state: 'error', error: code }); }
    else setInfo({ state: 'error', error: code });
    return code;
  }
  function usable(st) {
    if (!st || typeof st.json !== 'string') return null;
    if (st.v > FORMAT) throw { code: 'newer_format' };
    return st;
  }
  // L'étiquette de la version du compte, sans relire le journal
  async function head() {
    const snap = await limit(cloud.col.doc('state').get(), READ_MS);
    const st = usable(snap && snap.exists ? snap.data() : null);
    return st ? version(st, null).tag : null;
  }
  // Toute la copie du compte : la version qu'elle contient, ou null si le compte est vide
  async function loadCloud() {
    const snap = await limit(cloud.col.get(), READ_MS);
    const docs = {};
    snap.docs.forEach(function (d) { docs[d.id] = d.data(); });
    const st = usable(docs.state);
    const chunks = {};
    Object.keys(docs).forEach(function (id) {
      const m = /^log-(\d+)$/.exec(id);
      if (m && docs[id]) chunks[+m[1]] = typeof docs[id].json === 'string' ? docs[id].json : '';
    });
    let v = null;
    if (st) {
      v = version(st, null);
      if (st.json) {
        try {
          const doc = JSON.parse(st.json);
          let log = [];
          for (let i = 0; i < (st.chunks || 0); i++) if (chunks[i]) log = log.concat(JSON.parse(chunks[i]));
          // Les morceaux sont écrits avant l'état : un morceau en avance est ramené à la longueur que l'état connaît
          doc.log = typeof st.n === 'number' ? log.slice(0, st.n) : log;
          v.doc = doc;
        } catch (e) { v = null; }                             // copie illisible : comme un compte vide, l'appareil la réécrira
      }
    }
    sent.known = true; sent.at = Date.now(); sent.tag = v ? v.tag : null; sent.chunks = chunks;
    return v;
  }
  // Séances au journal (une copie effacée passe après un programme neuf)
  function sessions(x) { return x.doc ? (x.doc.log || []).length : -1; }
  // Deux copies, celle de l'appareil et celle du compte : laquelle garder ?
  // Renvoie la version du compte s'il faut l'adopter, 'push' si l'appareil doit envoyer la sienne, sinon rien.
  function reconcile(remote) {
    if (!remote) return cur ? 'push' : null;                  // compte vide
    if (!cur) return remote;                                  // appareil vide
    if (remote.tag === cur.tag) { if (cur.base !== cur.tag) { cur.base = cur.tag; saveLocal(cur); } return null; }
    if (remote.tag === cur.base) return 'push';               // le compte n'a pas bougé, l'appareil a du nouveau
    if (cur.base === cur.tag) return remote;                  // l'appareil n'a rien de nouveau, le compte a bougé
    // Chacun a changé de son côté
    const a = sessions(cur), b = sessions(remote);
    const mine = cur.era !== remote.era ? cur.era > remote.era : a !== b ? a > b : cur.rev !== remote.rev ? cur.rev > remote.rev : cur.savedAt >= remote.savedAt;
    if (!mine) return remote;
    const rev = Math.max(cur.rev, remote.rev) + 1;
    cur = { rev: rev, tag: newTag(rev), era: Math.max(cur.era, remote.era), savedAt: cur.savedAt, doc: cur.doc, base: remote.tag };
    saveLocal(cur);
    return 'push';
  }
  // Lit le compte (l'état seul si on sait déjà ce qu'il contient, et tout s'il a changé), puis tranche
  async function check(full) {
    if (!full && sent.known) {
      const tag = await head();
      if (tag === sent.tag) { sent.at = Date.now(); return cur && cur.tag !== sent.tag ? 'push' : null; }
    }
    return reconcile(await loadCloud());
  }
  // La copie du compte remplace celle de l'appareil
  function adopt(remote) {
    cur = { rev: remote.rev, tag: remote.tag, era: remote.era, savedAt: remote.savedAt, doc: remote.doc, base: remote.tag };
    saveLocal(cur);
    clearTimeout(timer);
    setInfo({ state: 'saved', error: null, at: remote.savedAt || Date.now() });
    return { cloud: true, from: 'account', doc: remote.doc, erased: !remote.doc };
  }
  async function attempt(fn) {
    try { await limit(fn(), WRITE_MS); }
    catch (e) {
      if (!e || e.code !== 'unavailable') throw e;
      await wait(600 + Math.random() * 900);                  // condition passagère : un seul nouvel essai
      await limit(fn(), WRITE_MS);
    }
  }
  function write(id, body) { const ref = cloud.col.doc(id); return attempt(function () { return ref.set(body); }); }
  function chunksOf(x) { return x && x.doc ? Math.ceil((x.doc.log || []).length / CHUNK) : 0; }
  // Morceaux de journal présents dans le compte et dont la version n'a pas besoin (journal plus court : effacement,
  // sauvegarde importée)
  function extra(x) { return Object.keys(sent.chunks).map(Number).filter(function (i) { return i >= chunksOf(x); }).sort(function (a, b) { return a - b; }); }
  async function send(x) {
    const log = x.doc ? x.doc.log || [] : [], n = chunksOf(x);
    if (x.tag !== sent.tag) {
      const st = { v: FORMAT, rev: x.rev, tag: x.tag, era: x.era, savedAt: x.savedAt, chunks: n, n: log.length, json: '' };
      if (x.doc) {
        // Les morceaux du journal d'abord : l'état ne pointe jamais vers un morceau absent
        for (let i = 0; i < n; i++) {
          const json = JSON.stringify(log.slice(i * CHUNK, (i + 1) * CHUNK));
          if (sent.chunks[i] !== json) { await write('log-' + i, { v: FORMAT, i: i, json: json }); sent.chunks[i] = json; }
        }
        st.json = JSON.stringify(Object.assign({}, x.doc, { log: [] }));
      }
      await write('state', st);
      sent.tag = x.tag; sent.at = Date.now();
      // L'appareil descend maintenant de cette version du compte
      if (cur === x) { x.base = x.tag; saveLocal(x); }
      else if (cur) { cur.base = x.tag; saveLocal(cur); }
    }
    const rest = extra(x);
    for (let k = 0; k < rest.length; k++) {
      const ref = cloud.col.doc('log-' + rest[k]);
      await attempt(function () { return ref.delete(); });
      delete sent.chunks[rest[k]];
    }
  }
  // Envoie la version de l'appareil dans le compte. Le compte est relu d'abord s'il n'a pas été vu récemment.
  async function push() {
    if (!cloud || !cur) return;
    if (busy) { again = true; return; }
    busy = true; again = false;
    let taken = null;
    setInfo({ state: 'saving' });
    try {
      let go = true;
      if (!sent.known || Date.now() - sent.at > FRESH_MS) {
        const d = await check(false);
        if (d && d !== 'push') { taken = adopt(d); go = false; }
      }
      if (go && cur && (cur.tag !== sent.tag || extra(cur).length)) await send(cur);
      if (!taken) setInfo({ state: 'saved', error: null, at: Date.now() });
    } catch (e) { failed(e); }
    busy = false;
    if (again) schedule(1500);
    if (taken) replaced(taken);
  }
  function schedule(ms) {
    if (!cloud) return;
    clearTimeout(timer);
    timer = setTimeout(push, ms == null ? 1200 : ms);
  }
  // Un échange avec le compte : lecture, décision, et envoi (un instant plus tard) si l'appareil a du nouveau
  async function exchange(full) {
    if (!cloud) return { cloud: false, doc: null };
    if (busy) return { cloud: true, doc: null };
    busy = true;
    let out = { cloud: true, doc: null };
    try {
      const d = await check(full);
      if (d && d !== 'push') out = adopt(d);
      else if (d === 'push' || (cur && extra(cur).length)) schedule(200);
      else if (info.state === 'error') setInfo({ state: 'saved', error: null, at: Date.now() });    // tout est à jour
    } catch (e) { failed(e); out = { cloud: !!cloud, doc: null, failed: true }; }
    busy = false;
    if (again) schedule(200);
    if (out.from) replaced(out);
    return out;
  }

  // ---------- Interface pour l'app
  // Enregistre : tout de suite sur l'appareil, puis dans le compte après une courte pause (les saisies rapprochées
  // ne font qu'une écriture). auto : enregistrement que l'app fait d'elle-même (changement de semaine) ; il ne compte
  // pas comme une saisie de l'athlète.
  function save(doc, auto) {
    const rev = (cur ? cur.rev : 0) + (auto && cur ? 0 : 1);
    cur = { rev: rev, tag: newTag(rev), era: cur ? cur.era : 0, savedAt: Date.now(), doc: doc, base: cur ? cur.base : null };
    const ok = saveLocal(cur);
    if (!ok && !cloud) setInfo({ state: 'error', error: 'local' });
    schedule();
    return ok;
  }
  // Au démarrage : la copie de l'appareil, tout de suite
  function start() { cur = loadLocal(); return cur ? cur.doc : null; }
  // Puis la copie du compte. Si elle remplace celle de l'appareil, l'app l'apprend par onReplace : { doc }, ou
  // { erased } si tout a été effacé depuis un autre appareil. Le résultat est aussi renvoyé.
  async function sync() {
    if (!(await connect())) return { cloud: false, doc: null };
    return exchange(true);
  }
  // Un autre appareil a-t-il enregistré ? Lecture légère : le journal n'est relu que si le compte a changé.
  function refresh() { return exchange(false); }
  // Retour au premier plan : un autre onglet, ou un autre appareil, a peut-être enregistré entre-temps
  async function wake() {
    const t = otherTab();
    if (t) replaced(t);
    if (!cloud) await sync();                                 // le compte n'avait pas répondu au démarrage : nouvel essai
    else if (Date.now() - sent.at > WAKE_MS) await exchange(false);
  }
  // Tout effacer : sur l'appareil tout de suite, dans le compte dès que possible
  async function reset() {
    clearTimeout(timer);
    const rev = (cur ? cur.rev : 0) + 1;
    cur = { rev: rev, tag: newTag(rev), era: (cur ? cur.era : 0) + 1, savedAt: Date.now(), doc: null, base: cur ? cur.base : null };
    saveLocal(cur);
    await push();
  }
  // Fichier à garder (journal, sauvegarde) : capacité « downloads » dans un artefact, téléchargement classique ailleurs
  async function download(filename, text) {
    if (root.claude && root.claude.use) {
      const dl = await root.claude.use('downloads');
      if (dl) {
        try { await dl.save({ filename: filename, data: text }); return { ok: true }; }
        catch (e) { return { ok: false, code: (e && e.code) || 'unavailable' }; }
      }
    }
    try {
      const url = URL.createObjectURL(new Blob([text], { type: 'application/json' }));
      const a = document.createElement('a');
      a.href = url; a.download = filename;
      document.body.appendChild(a); a.click(); a.remove();
      setTimeout(function () { URL.revokeObjectURL(url); }, 2000);
      return { ok: true };
    } catch (e) { return { ok: false, code: 'unavailable' }; }
  }

  root.PLStore = {
    start: start, save: save, sync: sync, refresh: refresh, wake: wake, reset: reset, download: download,
    info: function () { return info; }, onInfo: function (fn) { onInfo = fn; }, onReplace: function (fn) { onReplace = fn; },
    hosted: function () { return !!(root.claude && root.claude.use); },
    flush: function () { clearTimeout(timer); return push(); },
  };
  if (root.addEventListener) {
    // Le réseau revient : ce qui attendait part dans le compte
    root.addEventListener('online', function () { if (cloud && cur && cur.tag !== sent.tag) schedule(500); });
    // Un autre onglet vient d'enregistrer
    root.addEventListener('storage', function (e) { if (e.key === KEY + ':tag') { const t = otherTab(); if (t) replaced(t); } });
  }
})(typeof window !== 'undefined' ? window : this);
