// Service worker de la version installable (PWA) : l'app s'ouvre sans réseau, en salle comme au sous-sol.
// Les fichiers de l'app sont mis en cache d'un bloc, sous un nom de version : une mise à jour remplace tout le lot d'un
// coup (jamais un mélange d'ancien et de nouveau code). VERSION est l'empreinte des fichiers : elle se recalcule avec
// `node app/test/pack.js --write`, et les tests échouent si elle n'est plus à jour.
// La version publiée comme artefact claude.ai n'utilise pas ce fichier.
const VERSION = 'c79f3ddff47c';
const SHELL = 'coach-pl-' + VERSION;
const FONTS = 'coach-pl-fonts';
const FILES = [
  './', 'index.html', 'manifest.webmanifest', 'css/app.css',
  'js/engine.js', 'js/coach.js', 'js/store.js', 'js/ui.js',
  'icons/icon.svg', 'icons/icon-180.png', 'icons/icon-192.png', 'icons/icon-512.png', 'icons/icon-maskable-512.png',
];

self.addEventListener('install', function (e) {
  e.waitUntil(caches.open(SHELL)
    .then(function (c) { return c.addAll(FILES.map(function (f) { return new Request(f, { cache: 'reload' }); })); })
    .then(function () { return self.skipWaiting(); }));
});

self.addEventListener('activate', function (e) {
  e.waitUntil(caches.keys()
    .then(function (keys) { return Promise.all(keys.filter(function (k) { return k.indexOf('coach-pl-') === 0 && k !== SHELL && k !== FONTS; }).map(function (k) { return caches.delete(k); })); })
    .then(function () { return self.clients.claim(); }));
});

self.addEventListener('fetch', function (e) {
  const req = e.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  // Polices : la copie en cache tout de suite, rafraîchie en arrière-plan
  if (url.hostname === 'fonts.googleapis.com' || url.hostname === 'fonts.gstatic.com') {
    e.respondWith(caches.open(FONTS).then(function (c) {
      return c.match(req).then(function (hit) {
        const net = fetch(req).then(function (res) { if (res && (res.ok || res.type === 'opaque')) c.put(req, res.clone()); return res; }).catch(function () { return hit; });
        return hit || net;
      });
    }));
    return;
  }
  if (url.origin !== self.location.origin) return;
  // Fichiers de l'app : le lot en cache d'abord, le réseau seulement pour ce qui n'y est pas
  e.respondWith(caches.open(SHELL).then(function (c) {
    return c.match(req, { ignoreSearch: true }).then(function (hit) {
      if (hit) return hit;
      if (req.mode === 'navigate') return c.match('index.html').then(function (page) { return page || fetch(req); });
      return fetch(req);
    });
  }));
});
