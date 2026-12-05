// Version du cache hors ligne : node app/test/pack.js [--write]
// Le service worker (sw.js) garde les fichiers de l'app en cache sous un nom de version, et sert ce cache avant le
// réseau. Tant que ce nom ne change pas, les téléphones gardent l'ancien code : VERSION doit changer dès qu'un fichier
// change. Pour ne pas dépendre d'un oubli, VERSION est l'empreinte des fichiers : `--write` la recalcule dans sw.js, et
// les tests (coach.test.js, C18) échouent si elle n'est plus à jour.
'use strict';
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const APP = path.join(__dirname, '..');
const SW = path.join(APP, 'sw.js');

function swSource() { return fs.readFileSync(SW, 'utf8'); }
function swFiles(src) {
  const m = /const FILES = \[([\s\S]*?)\];/.exec(src);
  return m ? m[1].split(',').map(function (x) { return x.trim().replace(/^'|'$/g, ''); }).filter(Boolean) : [];
}
function swVersion(src) { const m = /const VERSION = '([^']*)';/.exec(src); return m ? m[1] : null; }
function fingerprint(files) {
  const h = crypto.createHash('sha256');
  files.filter(function (f) { return f !== './'; }).sort().forEach(function (f) {
    h.update(f + '\0'); h.update(fs.readFileSync(path.join(APP, f))); h.update('\0');
  });
  return h.digest('hex').slice(0, 12);
}
// Ce que l'app installée doit avoir en cache : tout le dossier, sauf les tests, le service worker lui-même, la page de
// l'artefact et les notes
function appFiles() {
  const out = [];
  (function walk(dir, rel) {
    fs.readdirSync(dir, { withFileTypes: true }).forEach(function (e) {
      const r = rel ? rel + '/' + e.name : e.name;
      if (e.isDirectory()) { if (r !== 'test') walk(path.join(dir, e.name), r); }
      else if (['sw.js', 'artifact.html', 'README.md'].indexOf(r) < 0) out.push(r);
    });
  })(APP, '');
  return out.sort();
}
module.exports = { APP: APP, swSource: swSource, swFiles: swFiles, swVersion: swVersion, fingerprint: fingerprint, appFiles: appFiles };

if (require.main === module) {
  const src = swSource(), want = fingerprint(swFiles(src)), have = swVersion(src);
  if (have === want) console.log('sw.js : version à jour (' + have + ')');
  else if (process.argv.indexOf('--write') >= 0) {
    fs.writeFileSync(SW, src.replace(/const VERSION = '[^']*';/, 'const VERSION = \'' + want + '\';'));
    console.log('sw.js : version ' + have + ' → ' + want);
  } else {
    console.log('sw.js : version périmée (' + have + ', attendu ' + want + '). Lancer : node app/test/pack.js --write');
    process.exit(1);
  }
}
