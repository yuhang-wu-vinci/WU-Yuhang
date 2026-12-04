// Percentiles des lifts en compétition (spécification v0.6, §6.4) : table embarquée dans engine.js (bloc PERCENTILES).
//
// Source : OpenPowerlifting (https://www.openpowerlifting.org), données du dossier meet-data/, versées au domaine
// public. Copie des données : https://gitlab.com/openpowerlifting/opl-data.
//
// Utilisation (le script ne touche pas au réseau : on lui donne un dossier déjà téléchargé) :
//   curl -L -o ffforce.tar.gz "https://gitlab.com/openpowerlifting/opl-data/-/archive/main/opl-data-main.tar.gz?path=meet-data/ffforce"
//   mkdir opl && tar -xzf ffforce.tar.gz -C opl
//   node gen-percentiles.js opl            (écrit la table dans engine.js)
//   node gen-percentiles.js opl --dry      (affiche la table sans rien écrire)
//
// Règles : fédération FFForce, épreuve SBD, raw (Equipment = Raw), résultats valides (total > 0, pas de DQ), compétitions
// des 5 années qui précèdent la plus récente du dossier. Catégorie IPF calculée depuis le poids de corps (catégories
// actuelles ; les −53 kg et −43 kg des jeunes sont comptés en −59 et −47). Un athlète compte une fois par catégorie :
// son meilleur total sur la période, avec les trois lifts de ce jour-là. La table ne garde que des percentiles : aucun
// nom ni aucune ligne des données n'en sort.
'use strict';
const fs = require('fs');
const path = require('path');

const FEDERATION = 'FFForce';
const YEARS = 5;
const P = [5, 10, 25, 50, 75, 90, 95, 99];
const CLASSES = { M: [59, 66, 74, 83, 93, 105, 120], F: [47, 52, 57, 63, 69, 76, 84] };
const MIN_N = 30;
const ENGINE = path.join(__dirname, 'engine.js');

const args = process.argv.slice(2);
const dir = args.find((a) => !a.startsWith('--'));
const dry = args.indexOf('--dry') >= 0;
if (!dir || !fs.existsSync(dir)) {
  console.error('Usage : node gen-percentiles.js <dossier contenant meet-data/ffforce> [--dry] (voir l\'en-tête du fichier)');
  process.exit(1);
}

// CSV simple : virgules, guillemets doublés à l'intérieur d'un champ entre guillemets
function parseCsv(text) {
  const rows = [];
  let row = [], field = '', q = false;
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (q) {
      if (c === '"') { if (text[i + 1] === '"') { field += '"'; i++; } else q = false; }
      else field += c;
    } else if (c === '"') q = true;
    else if (c === ',') { row.push(field); field = ''; }
    else if (c === '\n') { row.push(field); rows.push(row); row = []; field = ''; }
    else if (c !== '\r') field += c;
  }
  if (field !== '' || row.length) { row.push(field); rows.push(row); }
  const head = rows.shift() || [];
  return rows.filter((r) => r.length > 1).map((r) => { const o = {}; head.forEach((h, i) => { o[h] = r[i] == null ? '' : r[i]; }); return o; });
}
function findMeets(d, out) {
  fs.readdirSync(d, { withFileTypes: true }).forEach((e) => {
    const p = path.join(d, e.name);
    if (e.isDirectory() && !e.isSymbolicLink()) findMeets(p, out);
    else if (e.isFile() && e.name === 'meet.csv' && fs.existsSync(path.join(d, 'entries.csv'))) out.push(d);
  });
  return out;
}
function classOf(sex, bw) {
  const cl = CLASSES[sex];
  for (let i = 0; i < cl.length; i++) if (bw <= cl[i] + 1e-9) return String(cl[i]);
  return cl[cl.length - 1] + '+';
}
function quantile(sorted, p) {
  const x = (sorted.length - 1) * p / 100, lo = Math.floor(x), hi = Math.ceil(x);
  return sorted[lo] + (sorted[hi] - sorted[lo]) * (x - lo);
}

const meets = findMeets(dir, []).map((d) => {
  const m = parseCsv(fs.readFileSync(path.join(d, 'meet.csv'), 'utf8'))[0] || {};
  return { dir: d, fed: m.Federation, date: m.Date };
}).filter((m) => m.fed === FEDERATION && /^\d{4}-\d{2}-\d{2}$/.test(m.date || ''));
if (!meets.length) { console.error('Aucune compétition ' + FEDERATION + ' dans ' + dir); process.exit(1); }
const last = meets.map((m) => m.date).sort().pop();
const from = (+last.slice(0, 4) - YEARS) + last.slice(4);
const inWindow = meets.filter((m) => m.date > from && m.date <= last);

const best = new Map();
let entries = 0;
inWindow.forEach((m) => {
  parseCsv(fs.readFileSync(path.join(m.dir, 'entries.csv'), 'utf8')).forEach((e) => {
    if (e.Event !== 'SBD' || e.Equipment !== 'Raw' || (e.Sex !== 'M' && e.Sex !== 'F')) return;
    if (['DQ', 'DD', 'NS'].indexOf(e.Place) >= 0) return;
    const s = +e.Best3SquatKg, b = +e.Best3BenchKg, dl = +e.Best3DeadliftKg, t = +e.TotalKg, bw = +e.BodyweightKg;
    if (!(s > 0 && b > 0 && dl > 0 && t > 0 && bw > 0)) return;
    entries++;
    const cls = classOf(e.Sex, bw);
    const key = e.Sex + '|' + cls + '|' + e.Name;
    const cur = best.get(key);
    if (!cur || t > cur.total) best.set(key, { sex: e.Sex, cls: cls, squat: s, bench: b, deadlift: dl, total: t });
  });
});

const table = { M: {}, F: {} };
const groups = {};
best.forEach((v) => { const k = v.sex + '|' + v.cls; (groups[k] = groups[k] || []).push(v); });
Object.keys(groups).forEach((k) => {
  const [sex, cls] = k.split('|'), g = groups[k];
  if (g.length < MIN_N) return;
  const row = { n: g.length };
  ['squat', 'bench', 'deadlift', 'total'].forEach((l) => {
    const xs = g.map((v) => v[l]).sort((a, b) => a - b);
    row[l] = P.map((p) => Math.round(quantile(xs, p) * 2) / 2);
  });
  table[sex][cls] = row;
});
const order = (sex) => Object.keys(table[sex]).sort((a, b) => parseFloat(a) - parseFloat(b) || a.length - b.length);

const fmt = (sex) => order(sex).map((c) => {
  const r = table[sex][c];
  return `      '${c}': { n: ${r.n}, squat: [${r.squat.join(', ')}], bench: [${r.bench.join(', ')}], deadlift: [${r.deadlift.join(', ')}], total: [${r.total.join(', ')}] },`;
}).join('\n');
const block = [
  '  // <percentiles> Généré par gen-percentiles.js : ne pas modifier à la main.',
  `  // OpenPowerlifting (domaine public), ${FEDERATION}, SBD raw, compétitions du ${from} au ${last} : ${inWindow.length} compétitions,`,
  `  // ${entries} résultats valides, ${best.size} athlètes par catégorie (meilleur total de chacun). Catégories d'au moins ${MIN_N} athlètes.`,
  '  const PERCENTILES = {',
  `    source: 'OpenPowerlifting (openpowerlifting.org), ${FEDERATION}, SBD raw, ${from.slice(0, 4)}-${last.slice(0, 4)}', from: '${from}', to: '${last}',`,
  `    p: [${P.join(', ')}],`,
  '    M: {',
  fmt('M'),
  '    },',
  '    F: {',
  fmt('F'),
  '    },',
  '  };',
  '  // </percentiles>',
].join('\n');

console.log(`${FEDERATION} : ${inWindow.length} compétitions du ${from} au ${last}, ${entries} résultats SBD raw valides, ${best.size} athlètes × catégories`);
['M', 'F'].forEach((sex) => order(sex).forEach((c) => {
  const r = table[sex][c];
  console.log(`  ${sex} ${c.padStart(4)} : n ${String(r.n).padStart(4)} · médianes S ${r.squat[3]} / B ${r.bench[3]} / D ${r.deadlift[3]} / total ${r.total[3]}`);
}));
if (dry) { console.log(block); process.exit(0); }
const src = fs.readFileSync(ENGINE, 'utf8');
const a = src.indexOf('  // <percentiles>'), b = src.indexOf('  // </percentiles>');
if (a < 0 || b < 0) { console.error('Bloc <percentiles> introuvable dans engine.js'); process.exit(1); }
fs.writeFileSync(ENGINE, src.slice(0, a) + block + src.slice(b + '  // </percentiles>'.length));
console.log('engine.js : table PERCENTILES écrite');
