// Sauvegarde du document de l'athlète.
// - Toujours : une copie sur l'appareil (localStorage), écrite à chaque changement.
// - Quand l'app est ouverte comme artefact claude.ai : une copie privée dans le compte de la personne
//   (capacités « db » et « user », sous data/users/<id>/), pour retrouver ses données sur un autre appareil.
//   Le journal des séances grossit sans fin : il est découpé en morceaux de 60 séances, et seul le morceau qui a changé
//   est réécrit. Chaque document reste très en dessous de la limite de 256 Kio.
// La copie la plus récente (compteur rev) l'emporte au chargement.
(function (root) {
  'use strict';
  const KEY = 'coach-pl:v1';
  const CHUNK = 60;
  let cloud = null;                 // { col } une fois connecté
  let cur = null;                   // { rev, savedAt, doc } : dernière version demandée
  let timer = null, busy = false, again = false;
  const sent = { state: null, chunks: {} };
  const info = { mode: 'local', state: 'idle', error: null, at: null };   // mode : 'local' | 'cloud'
  let onInfo = function () {};

  function setInfo(patch) { Object.assign(info, patch); try { onInfo(info); } catch (e) { /* affichage seulement */ } }
  function wait(ms) { return new Promise(function (res) { setTimeout(res, ms); }); }
  function limit(promise, ms) {
    return Promise.race([promise, new Promise(function (res, rej) { setTimeout(function () { rej({ code: 'timeout' }); }, ms); })]);
  }

  // ---------- Appareil
  function loadLocal() {
    try {
      const raw = root.localStorage.getItem(KEY);
      if (!raw) return null;
      const x = JSON.parse(raw);
      return x && x.doc ? x : null;
    } catch (e) { return null; }
  }
  function saveLocal(x) {
    try { root.localStorage.setItem(KEY, JSON.stringify(x)); return true; } catch (e) { return false; }
  }
  function clearLocal() { try { root.localStorage.removeItem(KEY); } catch (e) { /* rien à effacer */ } }

  // ---------- Compte (artefact claude.ai)
  async function connect() {
    if (cloud) return true;
    if (!(root.claude && root.claude.use)) return false;
    try {
      const got = await Promise.all([root.claude.use('db'), root.claude.use('user')]);
      if (!got[0] || !got[1]) return false;
      const uid = await got[1].id();
      if (!uid) return false;
      cloud = { col: got[0].collection('data/users/' + uid) };
      setInfo({ mode: 'cloud' });
      return true;
    } catch (e) { return false; }
  }
  async function loadCloud() {
    if (!cloud) return null;
    const snap = await limit(cloud.col.get(), 10000);
    const docs = {};
    snap.docs.forEach(function (d) { docs[d.id] = d.data(); });
    const st = docs.state;
    if (!st || typeof st.json !== 'string') return null;
    const doc = JSON.parse(st.json);
    let log = [];
    for (let i = 0; i < (st.chunks || 0); i++) {
      const c = docs['log-' + i];
      if (c && typeof c.json === 'string') { log = log.concat(JSON.parse(c.json)); sent.chunks[i] = c.json; }
    }
    doc.log = log;
    sent.state = st.json;
    return { rev: st.rev || 0, savedAt: st.savedAt || 0, doc: doc };
  }
  async function write(ref, body) {
    try { await ref.set(body); }
    catch (e) {
      if (!e || e.code !== 'unavailable') throw e;
      await wait(600 + Math.random() * 900);       // condition passagère : un seul nouvel essai
      await ref.set(body);
    }
  }
  async function push() {
    if (!cloud || !cur) return;
    if (busy) { again = true; return; }
    busy = true; again = false;
    setInfo({ state: 'saving' });
    try {
      const x = cur, log = x.doc.log || [];
      const n = Math.ceil(log.length / CHUNK);
      // Les morceaux du journal d'abord : l'état ne pointe jamais vers un morceau absent
      for (let i = 0; i < n; i++) {
        const json = JSON.stringify(log.slice(i * CHUNK, (i + 1) * CHUNK));
        if (sent.chunks[i] !== json) { await write(cloud.col.doc('log-' + i), { v: 1, i: i, json: json }); sent.chunks[i] = json; }
      }
      const json = JSON.stringify(Object.assign({}, x.doc, { log: [] }));
      if (sent.state !== json || sent.rev !== x.rev) {
        await write(cloud.col.doc('state'), { v: 1, rev: x.rev, savedAt: x.savedAt, chunks: n, json: json });
        sent.state = json; sent.rev = x.rev;
      }
      setInfo({ state: 'saved', error: null, at: Date.now() });
    } catch (e) {
      setInfo({ state: 'error', error: (e && e.code) || 'unavailable' });
    }
    busy = false;
    if (again) schedule(1500);
  }
  function schedule(ms) {
    if (!cloud) return;
    clearTimeout(timer);
    timer = setTimeout(push, ms == null ? 1200 : ms);
  }

  // ---------- Interface pour l'app
  // Enregistre : tout de suite sur l'appareil, puis dans le compte après une courte pause (les saisies rapprochées
  // ne font qu'une écriture).
  function save(doc) {
    cur = { rev: (cur ? cur.rev : 0) + 1, savedAt: Date.now(), doc: doc };
    const ok = saveLocal(cur);
    if (!ok && !cloud) setInfo({ state: 'error', error: 'local' });
    schedule();
    return ok;
  }
  // Au démarrage : la copie de l'appareil, tout de suite
  function start() { cur = loadLocal(); return cur ? cur.doc : null; }
  // Puis la copie du compte : renvoie le document à adopter s'il est plus récent, sinon envoie celui de l'appareil
  async function sync() {
    if (!(await connect())) return { cloud: false, doc: null };
    let remote = null;
    try { remote = await loadCloud(); }
    catch (e) { setInfo({ state: 'error', error: (e && e.code) || 'unavailable' }); return { cloud: true, doc: null, failed: true }; }
    if (remote && (!cur || remote.rev > cur.rev)) {
      cur = remote;
      saveLocal(cur);
      setInfo({ state: 'saved', error: null, at: remote.savedAt || Date.now() });
      return { cloud: true, doc: remote.doc };
    }
    if (cur) schedule(200);
    return { cloud: true, doc: null };
  }
  async function reset() {
    clearTimeout(timer);
    cur = null;
    clearLocal();
    if (cloud) {
      try { await write(cloud.col.doc('state'), { v: 1, rev: 0, savedAt: Date.now(), chunks: 0, json: '' }); } catch (e) { /* la copie locale est déjà effacée */ }
      sent.state = null; sent.chunks = {};
    }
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
    start: start, save: save, sync: sync, reset: reset, download: download,
    info: function () { return info; }, onInfo: function (fn) { onInfo = fn; },
    hosted: function () { return !!(root.claude && root.claude.use); },
    flush: function () { clearTimeout(timer); return push(); },
  };
})(typeof window !== 'undefined' ? window : this);
