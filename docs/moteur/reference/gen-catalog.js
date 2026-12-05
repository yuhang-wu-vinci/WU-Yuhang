// Génère docs/moteur/blocs-et-templates.md à partir du moteur de référence.
// Usage : node gen-catalog.js [fichier de sortie]
const fs = require('fs');
const path = require('path');
const P = require('./engine.js');
const OUT = process.argv[2] || path.join(__dirname, '..', 'blocs-et-templates.md');
const E = { squat: 170, bench: 115, deadlift: 175 };
const PH = 'maintenance';
const opt = { inc: 2.5, buffer: 0.02, delta: 1 };

const fr = (x) => (Math.round(x * 100) / 100).toString().replace('.', ',');
const fr1 = (x) => (Math.round(x * 10) / 10).toString().replace('.', ',');
const R = P.ROLE_LABEL;

// ---------- Description des lignes de prescription
function scheme(lines) {
  return lines.map((l) => {
    if (l.kind === 'deload') return `${l.n} × ${l.reps} à 90 % de la charge prévue`;
    if (l.kind === 'mock') return 'Ouverture (RPE ≈ 7), puis 2e essai (RPE ≤ 9)';
    if (l.kind === 'opener') return '1 × 1 à l\'ouverture (RPE ≤ 7)';
    if (l.kind === 'pct') return `${l.n} × ${l.reps} à ${Math.round(l.pct * 100)} % de l'ouverture`;
    if (l.pctLabel) return `${l.n} × ${l.reps} à ${l.pctLabel}`;
    return `${l.n} × ${l.reps} @ RPE ${fr(l.rpe)}`;
  }).join(' + ');
}
function loadsText(lines) {
  if (lines[0].kind === 'mock') return `${fr(lines[0].load)} kg → ${fr(lines[0].second)} kg`;
  return lines.map((l) => fr(l.load) + ' kg').join(' → ');
}
function cell(lines) {
  // Cellule compacte pour les tableaux « créneau × semaine »
  const t = lines[0];
  if (t.kind === 'straight') return `${t.reps} @ ${fr(t.rpe)} · ${fr(t.load)}`;
  if (t.kind === 'deload') return `${t.n} × ${t.reps} · ${fr(t.load)}`;
  const bo = lines[1];
  return `${t.reps} @ ${fr(t.rpe)} · **${fr(t.load)}** → ${fr(bo.load)}`;
}
function setsLabel(lines) {
  const t = lines[0];
  if (t.kind === 'straight' || t.kind === 'deload') return `${t.n} × ${t.reps}`;
  return `1 × ${t.reps} + ${lines[1].n} × ${lines[1].reps}`;
}

// ---------- Créneaux et jours par template
const SLOT_ORDER = [
  ['squat', 'heavy'], ['squat_hb', 'volume'], ['squat_paused', 'technique'],
  ['bench', 'heavy'], ['bench', 'volume'], ['bench_2ct', 'medium'], ['bench_2ct', 'technique'],
  ['deadlift', 'heavy'], ['dl_paused', 'technique'],
];
function dayOf(tplId, exId, role) {
  const d = P.TEMPLATES[tplId].days.find((x) => x.slots.some((s) => s[0] === exId && s[1] === role));
  return d ? d.day : '—';
}
function slotLines(wk, exId, role) {
  return wk.block === 'DELOAD' ? P.deloadSlot(exId, role, wk, PH, E, opt) : P.loadingSlot(exId, role, wk, PH, E, opt);
}
function weekly(wk) {
  return [5, 4, 3].map((t) => {
    const v = P.weeklySets(P.weekSessions({ plan: [wk], w: 0, tpl: t, phase: PH, E, opt }));
    return `${t} jours : ${v.squat} / ${v.bench} / ${v.deadlift}`;
  }).join(' · ');
}

function blockTable(block, L, extra) {
  const weeks = Array.from({ length: L }, (_, i) => Object.assign({ block, k: i + 1, L }, extra || {}));
  let s = `| Créneau | Jour (5 j · 4 j · 3 j) | Séries | ${weeks.map((w) => 'S' + w.k).join(' | ')} |\n`;
  s += `|---|---|---|${weeks.map(() => '---').join('|')}|\n`;
  SLOT_ORDER.forEach(([exId, role]) => {
    const days = [5, 4, 3].map((t) => dayOf(t, exId, role)).join(' · ');
    const cells = weeks.map((w) => cell(slotLines(w, exId, role)));
    s += `| ${P.EXERCISES[exId].name} · ${R[role]} | ${days} | ${setsLabel(slotLines(weeks[0], exId, role))} | ${cells.join(' | ')} |\n`;
  });
  return s;
}
function rpeLine(block, L) {
  const ks = Array.from({ length: L }, (_, i) => i + 1);
  const f = (role) => ks.map((k) => fr(P.rpeFor(role, block, k, L, PH))).join(' / ');
  return `RPE du top set : Lourd ${f('heavy')} · Volume et Modéré ${f('volume')} · Technique ${f('technique')}`;
}

// ---------- Semaines de pic (template 5 jours, compétition un samedi)
const peakPlan = [
  { block: 'REAL', k: 1, L: 3, peak: 'R1' }, { block: 'REAL', k: 2, L: 3, peak: 'R2' }, { block: 'REAL', k: 3, L: 3, peak: 'R3' },
  { block: 'TAPER', k: 1, L: 1, peak: 'TAPER' }, { block: 'COMP', k: 1, L: 1, peak: 'COMP' },
];
function peakTable(w) {
  const ses = P.weekSessions({ plan: peakPlan, w, tpl: 5, phase: PH, E, opt });
  let s = '| Jour | Exercice | Prescription | Charges |\n|---|---|---|---|\n';
  ses.forEach((d) => {
    const label = `${d.day} (J-${d.j})`;
    if (d.special === 'rest') { s += `| ${label} | **Repos** | | |\n`; return; }
    if (d.special === 'meet') { s += `| Sam (J) | **Compétition** | | |\n`; return; }
    d.items.forEach((it, i) => {
      const role = it.role === 'mock' ? 'mock meet' : it.role === 'opener' ? 'ouverture' : R[it.role].toLowerCase();
      const note = it.note ? ` (${it.note})` : '';
      s += `| ${i === 0 ? label : ''} | ${it.name} · ${role} | ${scheme(it.lines)}${note} | ${loadsText(it.lines)} |\n`;
    });
  });
  return s;
}
function anchorTable() {
  const find = (tpl, w, pred) => {
    const ses = P.weekSessions({ plan: peakPlan, w, tpl, phase: PH, E, opt });
    const d = ses.find((x) => !x.special && x.items.some(pred));
    return d ? `${d.day} J-${d.j}` : '—';
  };
  const rows = [
    ['Mock meet', 1, (it) => it.role === 'mock'],
    ['Derniers singles squat et bench', 2, (it) => it.lines[0].kind === 'single'],
    ['Ouverture du deadlift', 3, (it) => it.role === 'opener' && it.lift === 'deadlift'],
    ['Ouvertures squat et bench', 3, (it) => it.role === 'opener' && it.lift === 'squat'],
  ];
  let s = '| Ancre | 5 jours | 4 jours | 3 jours |\n|---|---|---|---|\n';
  rows.forEach(([lab, w, pred]) => { s += `| ${lab} | ${[5, 4, 3].map((t) => find(t, w, pred)).join(' | ')} |\n`; });
  const last = [5, 4, 3].map((t) => {
    const ses = P.weekSessions({ plan: peakPlan, w: 4, tpl: t, phase: PH, E, opt }).filter((x) => !x.special);
    const d = ses[ses.length - 1];
    return `${d.day} J-${d.j}`;
  });
  s += `| Dernière séance | ${last.join(' | ')} |\n`;
  return s;
}

// ---------- Templates
function templateTable(t) {
  let s = '| Jour | Mouvements principaux (rôle) | Renforcement |\n|---|---|---|\n';
  P.TEMPLATES[t].days.forEach((d) => {
    const main = d.slots.map(([ex, role]) => `${P.EXERCISES[ex].name} (${R[role]})`).join(' · ');
    const acc = d.acc.length ? d.acc.map((a) => P.ACCESSORIES[a].name).join(', ') : '—';
    s += `| ${d.day} | ${main} | ${acc} |\n`;
  });
  return s;
}
function freq(t) {
  const f = { squat: 0, bench: 0, deadlift: 0 };
  P.TEMPLATES[t].days.forEach((d) => d.slots.forEach(([ex]) => { f[P.EXERCISES[ex].lift]++; }));
  return `squat ${f.squat}×, bench ${f.bench}×, deadlift ${f.deadlift}× par semaine`;
}

// ---------- Renforcement
function accTable() {
  const types = [['compound', 'Composé (rowing)'], ['isolation', 'Isolation (curl, triceps, leg curl)'], ['light', 'Isolation légère (élévations latérales, oiseau)'], ['bodyweight', 'Poids du corps (tractions)']];
  const cols = ['ACC', 'TRANS', 'INT', 'REAL'];
  let s = '| Type | Accumulation | Transmutation | Intensification | Réalisation | Deload |\n|---|---|---|---|---|---|\n';
  types.forEach(([ty, lab]) => {
    const c = cols.map((b) => `${P.ACC_SETS[PH][b]} × ${P.ACC_REPS[ty][b].join('–')} @ RIR ${b === 'REAL' ? '2–3' : '1–2'}`);
    const dr = ty === 'bodyweight' ? 5 : P.ACC_REPS[ty].ACC[0];
    s += `| ${lab} | ${c.join(' | ')} | ${P.ACC_SETS[PH].DELOAD} × ${dr} @ RIR 3–4 |\n`;
  });
  return s;
}

// ---------- Phases
function phaseTable() {
  const rows = [];
  ['deficit', 'maintenance', 'surplus'].forEach((ph) => {
    const L = { deficit: 3, maintenance: 4, surplus: 5 }[ph];
    const wk = { block: 'ACC', k: 1, L };
    const sq = P.loadingSlot('squat', 'heavy', wk, ph, E, opt);
    const v = P.weeklySets(P.weekSessions({ plan: [wk], w: 0, tpl: 5, phase: ph, E, opt }));
    const maxs = ['ACC', 'TRANS', 'INT'].map((b) => fr(P.BLOCKS[b].rpeMax[{ deficit: 0, maintenance: 1, surplus: 2 }[ph]])).join(' / ');
    rows.push(`| ${P.PHASE_LABEL[ph]} | ${maxs} | ACC${L} | ${scheme(sq)} · ${loadsText(sq)} | ${v.squat} / ${v.bench} / ${v.deadlift} | ${P.ACC_SETS[ph].ACC} séries |`);
  });
  return '| Phase | RPE max ACC / TRANS / INT | Accumulation | Squat compét. Lourd en S1 | Séries par semaine S / B / D (5 j, ACC) | Renforcement en ACC |\n|---|---|---|---|---|---|\n' + rows.join('\n') + '\n';
}
function planTable() {
  let s = '| Objectif | Déficit | Maintien | Surplus |\n|---|---|---|---|\n';
  const fmt = (pl) => {
    const parts = []; let i = 0;
    while (i < pl.length) {
      const w = pl[i];
      if (w.peak) { parts.push({ R1: 'RÉAL3', TAPER: 'Affûtage', COMP: 'Compét' }[w.peak] || null); i++; continue; }
      let j = i; while (j < pl.length && pl[j].block === w.block && !pl[j].peak && w.block !== 'DELOAD') j++;
      if (w.block === 'DELOAD') { parts.push('Deload'); i++; continue; }
      parts.push(({ ACC: 'ACC', TRANS: 'TRANS', INT: 'INT', CALIB: 'CALIB' }[w.block]) + (j - i));
      i = j;
    }
    return parts.filter(Boolean).join(' → ') + ` (${pl.length} sem.)`;
  };
  [['offseason', 'Cycle off-season (intermédiaire)'], ['comp16', 'Prépa compétition, 16 semaines']].forEach(([g, lab]) => {
    s += `| ${lab} | ${['deficit', 'maintenance', 'surplus'].map((ph) => fmt(P.buildPlan({ goal: g, phase: ph, level: 'intermediate' }))).join(' | ')} |\n`;
  });
  return s;
}

// ---------- Validation : exemple chiffré
function validationExample() {
  const wk = { block: 'ACC', k: 1, L: 4 };
  const lines = P.loadingSlot('squat', 'heavy', wk, PH, E, opt);
  const top = lines[0], bo = lines[1];
  const cases = [
    ['as_planned', null, '✓ Comme prévu'],
    ['easier', 1, '↑ Plus facile · 1 rep de plus en réserve (par défaut)'],
    ['easier', 2, '↑ Plus facile · 2 reps de plus'],
    ['easier', 3, '↑ Plus facile · 3 ou plus'],
    ['harder', 1, '↓ Plus dur · 1 rep de moins en réserve (par défaut)'],
    ['harder', 2, '↓ Plus dur · à la limite'],
    ['failed', null, '✗ Raté (4 reps)'],
  ];
  const rows = cases.map(([st, gap, lab]) => {
    const o = P.observeTopSet(top, st, 4, gap);
    const b = P.backoffAfter(top, bo, o, opt);
    const u = P.updateE1rm(E.squat, o.e1rm, st, 'standard', null, { explicit: o.gap >= 2 });
    const boTxt = b.rule === 5 ? `arrêt, ou ${b.n} × ${b.reps} à −10 % (${fr(b.load)} kg)`
      : b.rule === 3 ? `${b.n} × ${b.reps} à −10 % (${fr(b.load)} kg)`
      : `${b.n} × ${b.reps} à ${fr(b.load)} kg` + (b.rule === 2 ? ' (une back-off de moins)' : b.rule === 4 ? ' (plus lourdes, jamais de série en plus)' : '');
    const eTxt = st === 'as_planned' ? '170 (prédiction confirmée)'
      : `${fr1(u.value)} (α = ${fr(u.alpha)}${Math.abs(u.deviation) > P.OUTLIER ? (o.gap >= 2 ? ', écart > 8 % confirmé par ta réponse' : ', écart > 8 % : confirmation demandée') : ''})`;
    return `| ${lab} | ${fr(o.rpe)} | ${fr1(o.e1rm)} | ${boTxt} | ${eTxt} |`;
  });
  return { top, bo, table: '| Validation du top set | RPE retenu | e1RM du jour | Back-offs | e1RM après la séance |\n|---|---|---|---|---|\n' + rows.join('\n') + '\n' };
}

// ---------- Assemblage
const ex = (id) => fr1(P.e1rmOf(id, E));
const att = P.attempts(E, PH, opt);
const val = validationExample();
const ctrl = ['squat', 'bench', 'deadlift'].map((exId) => {
  const l = P.loadingSlot(exId, 'heavy', { block: 'INT', k: 3, L: 3, control: true }, PH, E, opt);
  const n = P.loadingSlot(exId, 'heavy', { block: 'INT', k: 3, L: 3 }, PH, E, opt);
  return `| ${P.EXERCISES[exId].name} | ${scheme(n)} · ${loadsText(n)} | ${scheme(l)} · ${loadsText(l)} |`;
}).join('\n');
const dlTable = (() => {
  const prevs = [['ACC', 4], ['TRANS', 3], ['INT', 3]];
  let s = '| Créneau | Après ACC (4 sem.) | Après TRANS (3 sem.) | Après INT (3 sem.) |\n|---|---|---|---|\n';
  SLOT_ORDER.forEach(([exId, role]) => {
    s += `| ${P.EXERCISES[exId].name} · ${R[role]} | ${prevs.map(([b, L]) => cell(P.deloadSlot(exId, role, { block: 'DELOAD', prevBlock: b, prevL: L }, PH, E, opt))).join(' | ')} |\n`;
  });
  return s;
})();
// Baisse de volume du deload (séries × reps des principaux), template 5 jours
const dropOf = (b, L) => {
  const plan = [{ block: b, k: L, L }, { block: 'DELOAD', k: 1, L: 1, prevBlock: b, prevL: L }];
  const v = (w) => P.volumeOf(P.weekSessions({ plan, w, tpl: 5, phase: PH, E, opt }));
  return Math.round(100 * (1 - v(1) / v(0)));
};
const drops = { ACC: dropOf('ACC', 4), TRANS: dropOf('TRANS', 3), INT: dropOf('INT', 3) };
const pctTxt = (x) => fr(Math.round(x * 10000) / 100).replace(/,?0+$/, '') + ' %';
const calibWk = { block: 'CALIB', k: 1, L: 1 };
const calibTable = (() => {
  let s = '| Créneau | Prescription | Charges |\n|---|---|---|\n';
  SLOT_ORDER.forEach(([exId, role]) => {
    const l = P.loadingSlot(exId, role, calibWk, PH, E, opt);
    s += `| ${P.EXERCISES[exId].name} · ${R[role]} | ${scheme(l)} | ${loadsText(l)} |\n`;
  });
  return s;
})();

const md = `# Blocs et templates prêts à l'emploi (exemple : S 170 / B 115 / D 175)

> Ce document montre **tous les blocs du moteur**, avec leurs templates de séance et les charges calculées à partir des e1RM. Les chiffres sont générés par le [moteur de référence](./reference/engine.js) à partir des règles de la [spécification](./specification.md) (v0.7), sans retouche à la main. Les mêmes blocs, assemblés en cycles complets avec ton lift prioritaire, sont dans [cycles.md](./cycles.md).
>
> **Hypothèses** : e1RM squat 170, bench 115, deadlift 175 · phase **maintien** (les différences en déficit et en surplus sont au §6) · niveau intermédiaire · disques de 1,25 kg, donc sauts de 2,5 kg · e1RM supposés constants pour la lisibilité (en vrai, ils bougent à chaque validation, §8).

---

## 1. Le principe : template + bloc + e1RM = charges

| Brique | Ce qu'elle décide | Exemple |
|---|---|---|
| **Template** | Les jours, les exercices et le rôle de chaque créneau | Samedi : squat compétition, rôle Lourd |
| **Bloc** | Les reps par rôle, la vague de RPE semaine après semaine, le nombre de séries selon la phase | Accumulation, semaine 1 : 5 reps, top set à RPE 7, 3 back-offs |
| **e1RM** | La charge | 170 × %(5 reps ; RPE 7) = 170 × 78,6 % = 133,6 → **132,5 kg** |

La charge n'est **jamais figée à l'avance** : le moteur la recalcule à chaque séance avec l'e1RM à jour. L'athlète n'a rien à saisir : il valide ses séries, et l'app s'occupe du reste (§8).

**Ta technique est la bonne base.** Des templates prêts dont les charges sortent de l'e1RM, c'est le principe de l'autorégulation par RPE popularisée par Mike Tuchscherer (Reactive Training Systems), que reprennent la plupart des apps de powerlifting. Trois ajouts la rendent meilleure que des pourcentages fixes :

1. **e1RM vivant** : recalculé à chaque top set, au lieu d'un 1RM testé une fois et vite périmé ;
2. **RPE cible** : la charge du jour suit la forme du jour (back-offs recalculées après le top set) ;
3. **progression prévue, corrigée et apprise** : l'app fait progresser toute seule, les boutons « plus facile », « plus dur » et « raté » corrigent chaque semaine, et le moteur apprend ta vitesse réelle à chaque fin de cycle (voir [progression.md](./progression.md)).

## 2. Les e1RM de départ (variantes comprises)

| Exercice | Ratio | e1RM |
|---|---|---|
| Squat compétition (low-bar) | 1 | **170** |
| Squat high-bar | 0,92 | ${ex('squat_hb')} |
| Squat pausé 2 s | 0,87 | ${ex('squat_paused')} |
| Bench compétition | 1 | **115** |
| Bench 2ct (pause 2 s) | 0,95 | ${ex('bench_2ct')} |
| Deadlift compétition (conventionnel) | 1 | **175** |
| Deadlift pausé (sous les genoux) | 0,83 | ${ex('dl_paused')} |
| Deadlift en déficit (variante de rotation) | 0,92 | ${ex('dl_deficit')} |

- Les ratios sont des points de départ. Chaque top set de variante validé « plus facile », « plus dur » ou « raté » corrige l'e1RM du lift (50 % de l'écart) et, si le mouvement de compétition a une donnée de moins de 14 jours, le ratio lui-même (un quart de l'écart), sans sortir de sa plage (§11.4 de la spec, v0.5).
- **Lift prioritaire proposé : le deadlift.** D/S = 175 / 170 = 1,03, sous la plage de référence (1,05–1,25) ; B/S = 115 / 170 = 0,68 est dans la sienne (0,60–0,75). La priorité ajoute 1 série par semaine sur le premier créneau du deadlift qui n'est pas déjà à 4 séries (Lourd, puis Volume, Modéré, Technique), et 1 série sur le leg curl. Pour rester génériques, les tableaux de ce document sont **sans** lift prioritaire ; tes cycles avec la priorité sont dans [cycles.md](./cycles.md).

## 3. Les templates prêts à l'emploi

L'app choisit le template d'après les jours disponibles déclarés à l'inscription. Les trois templates utilisent les **mêmes créneaux** (exercice + rôle) : les tableaux de charges du §4 valent donc pour les trois.

### 5 jours (ta structure)

${templateTable(5)}
Fréquence : ${freq(5)}.

### 4 jours (le jeudi technique disparaît, la séance du mercredi passe au jeudi)

${templateTable(4)}
Fréquence : ${freq(4)}.

### 3 jours

${templateTable(3)}
Fréquence : ${freq(3)}. Les séances sont plus longues : 7 à 10 séries de principaux.

Les trois templates respectent les règles du moteur :

- pas deux créneaux Lourd sur le même lift dans une séance ;
- jamais squat Lourd et deadlift Lourd le même jour (INV-07) ;
- au moins 48 h entre deux séances lourdes d'un même lift.

---

## 4. Les blocs, semaine par semaine

**Lecture des cellules** : \`5 @ 7 · **132,5** → 125\` signifie :

- un **top set** de 5 reps à RPE 7, à 132,5 kg ;
- puis les **back-offs** (nombre de séries dans la colonne « Séries ») avec les mêmes reps, à RPE 6 et 125 kg.

Les back-offs sont recalculées d'après le top set réellement validé. Comme elles partent du top set arrondi à 2,5 kg, elles peuvent stagner, voire reculer d'un cran, d'une semaine à l'autre : c'est normal. Une cellule sans flèche (\`4 @ 6 · 115\`) correspond à des séries droites, toutes à la même charge.

### 4.1 Calibration : pas de semaine perdue

**Par défaut, aucune semaine n'est ajoutée.** Pour un nouvel athlète, les **2 premières semaines du premier bloc** servent de calibration :

- chaque top set validé pèse plus dans l'e1RM (α = 0,6 au lieu de 0,4), qui se recale donc plus vite ;
- la vague RPE commence bas (top sets à RPE 7 en maintien), donc ces semaines sont prudentes par construction.

**Semaine d'introduction (CALIB), en option** : seulement si l'e1RM est incertain (vieux max, reprise après plusieurs semaines d'arrêt). Elle **remplace** la 1re semaine du premier bloc : le plan ne s'allonge pas, et le bloc reprend à sa semaine 2. Les top sets sont à RPE 7 au plus, avec moins de séries. La prudence vient du RPE cible, pas d'une charge minorée en cachette : le RPE affiché correspond toujours à la charge, sinon « plus facile » ferait baisser l'e1RM.

${calibTable}
### 4.2 Accumulation (ACC, 3 à 6 semaines selon le plan, ici 4)

**But** : hypertrophie, capacité de travail, technique. Reps hautes, RPE modéré, volume maximal.

${rpeLine('ACC', 4)}. Le bloc finit toujours à son plafond : s'il dure 3 ou 5 semaines selon le plan, la vague est recalculée.

${blockTable('ACC', 4)}
Séries par semaine (squat / bench / deadlift) : ${weekly({ block: 'ACC', k: 1, L: 4 })}.

### 4.3 Transmutation (TRANS, ici 3 semaines)

**But** : convertir le volume en force. Reps intermédiaires, RPE plus haut. Ce bloc sert surtout en prépa de compétition, entre l'accumulation et l'intensification.

${rpeLine('TRANS', 3)}.

${blockTable('TRANS', 3)}
Séries par semaine : ${weekly({ block: 'TRANS', k: 1, L: 3 })}.

### 4.4 Intensification (INT, 2 à 4 semaines selon le plan, ici 3)

**But** : force maximale. Reps basses, charges lourdes, volume réduit.

${rpeLine('INT', 3)}.

${blockTable('INT', 3)}
Séries par semaine : ${weekly({ block: 'INT', k: 1, L: 3 })}.

**Hors préparation de compétition**, la dernière semaine d'INT remplace le top set Lourd par un **single de contrôle** : il mesure l'e1RM sans semaine de test (§7.6 de la spec).

| Lift | S3 en prépa de compétition | S3 hors prépa (single de contrôle) |
|---|---|---|
${ctrl}

### 4.5 Deload (1 semaine, après chaque bloc de charge)

\`2 × max(2 ; reps du bloc − 2)\` à **90 % de la charge prévue la dernière semaine du bloc**, sans top set.

- Le volume (séries × reps) baisse de ${drops.ACC} % après l'accumulation, ${drops.TRANS} % après la transmutation et ${drops.INT} % après l'intensification, car les reps baissent aussi. L'intensité baisse de 10 %.
- Toutes les séances restent : elles sont juste plus courtes.
- Le renforcement passe à ${P.ACC_SETS[PH].DELOAD} séries à RIR 3–4.

${dlTable}
Le deload est **flexible** : le moteur le repousse d'une semaine si tout le bloc s'est passé sans signal de fatigue, ou l'avance si la fatigue monte (§7.7 et §12 de la spec).

### 4.6 Réalisation (RÉAL, 3 semaines, uniquement en prépa de compétition)

**But** : exprimer le max. Singles, mock meet, spécificité maximale.

- Le lundi passe au squat de compétition et le jeudi au bench de compétition avec commandes.
- Les semaines suivent le calendrier en J-x (compétition un samedi).
- Les tableaux sont ceux du template 5 jours ; pour 3 et 4 jours, les ancres sont à la fin du §4.8.

**Tentatives prévues**, avec un PM = e1RM × 1,01 :

| | Squat | Bench | Deadlift |
|---|---|---|---|
| Ouverture | ${fr(att.squat.opener)} | ${fr(att.bench.opener)} | ${fr(att.deadlift.opener)} |
| 2e essai | ${fr(att.squat.second)} | ${fr(att.bench.second)} | ${fr(att.deadlift.second)} |
| 3e prévu | ${fr(att.squat.third)} | ${fr(att.bench.third)} | ${fr(att.deadlift.third)} |

#### RÉAL 1 (J-33 → J-28) : singles @ 8

${peakTable(0)}
#### RÉAL 2 (J-26 → J-21) : mock meet

${peakTable(1)}
> Au mock meet, le 2e essai est plafonné à un single @ 9 (l'athlète n'est pas encore affûté). Le mercredi, le deadlift reste modéré, car le mock du samedi contient le deadlift lourd.

#### RÉAL 3 (J-19 → J-14) : derniers singles

${peakTable(2)}
### 4.7 Affûtage (J-12 → J-7) : validation des ouvertures

${peakTable(3)}
> Un RPE réalisé supérieur à 7,5 sur une ouverture la fait baisser de 2,5 kg. Renforcement : haut du corps seulement, 1 série, rien à partir de J-7.

### 4.8 Semaine de compétition

${peakTable(4)}
> Les charges en % de l'ouverture sont **arrondies vers le bas** : à partir de J-6, rien ne doit dépasser 85 % de l'ouverture (INV-10).

**Avec 3 ou 4 jours d'entraînement**, les mêmes ancres sont placées sur le jour disponible le plus proche, de préférence la veille :

${anchorTable()}
---

## 5. Renforcement (maintien)

${accTable()}
- **Double progression** : quand toutes les séries atteignent le haut de la plage au RIR visé, la charge monte d'un cran et les reps repartent du bas de la plage.
- **Tractions** : on ajoute d'abord des reps, puis 1,25 kg de lest. Sans lest (option du profil, v0.6) : 6 à 10 reps dans tous les blocs ; le haut de plage monte jusqu'à 12, puis viennent les tractions tempo (descente en 3 s), puis tempo et pause.
- **Plafond** : 3 séries par exercice, jamais plus (INV-02).

## 6. Selon la phase : déficit, maintien, surplus

La phase **module** le programme, elle ne le restructure pas : mêmes templates, mêmes exercices, mêmes reps. Ce qui change :

${phaseTable()}
- **Déficit** : intensité gardée, volume réduit, plafond de RPE à 8,5. Le but est de conserver la force.
- **Surplus** : plus de séries, RPE jusqu'à 9, accumulation plus longue. Le but est de construire.

## 7. Comment les blocs s'enchaînent

${planTable()}
- **Nouvel athlète** : aucune semaine en plus, les 2 premières semaines servent de calibration (§4.1). La semaine d'introduction n'est ajoutée que si l'e1RM est incertain.
- **Hors prépa** : chaque cycle se termine par un deload et un bilan (vitesse de progression, volume, rotation des variantes, poids). Le cycle suivant repart sur les e1RM à jour.
- **Compétition planifiée** : le moteur construit le plan à rebours depuis la date (§7.5 de la spec). Les prépas de 4 à 24 semaines sont gérées.

---

## 8. Automatisation : l'athlète valide, l'app fait le reste

### Ce que fait l'athlète

L'app s'ouvre sur la séance du jour. Chaque série s'affiche avec sa charge, ses reps et son RPE prévu. L'athlète coche **✓** quand elle est faite : la coche vaut « faite au RPE prévu » et lance le chrono du repos prescrit (v0.7). Sur le top set, la coche veut dire **comme prévu** ; trois autres boutons, à un geste eux aussi, disent **plus facile**, **plus dur** ou **raté**. C'est ce retour qui permet au moteur de suivre et d'apprendre ta progression : la coche n'est juste que si la série était vraiment au RPE prévu. Après « plus facile » ou « plus dur », l'app propose **« de combien ? »** (facultatif, v0.5) : 1, 2, 3 reps ou plus en réserve de plus, ou 1 de moins / à la limite. Sans réponse, l'écart compte pour 1. Plus l'écart est grand, plus l'e1RM se recale vite : c'est le levier principal quand c'est trop simple. On ne demande pas de RPE chiffré : estimer ses répétitions en réserve est plus fiable près de l'échec et sur les charges lourdes, donc sur le top set, pas sur les back-offs. Après ${P.NUDGE_STREAK} top sets de suite « comme prévu » sur un lift, l'app rappelle à quoi servent les autres boutons.

**Exemple** : squat du samedi, accumulation S1, top set ${val.top.reps} @ ${fr(val.top.rpe)} à **${fr(val.top.load)} kg**, puis ${val.bo.n} back-offs prévues à ${fr(val.bo.load)} kg.

${val.table}
### Ce que fait l'app, sans rien demander

| Moment | Action automatique |
|---|---|
| Inscription | e1RM déduits de séries récentes (charge × reps @ RPE) ; template choisi selon les jours disponibles ; 2 semaines en mode calibration |
| Chaque dimanche | e1RM prédit pour la semaine, puis génération : bloc, RPE, séries, charges |
| Avant la séance | Échauffements générés, dont la série témoin (le palier à 90 %) ; durée de la séance annoncée (v0.7) ; check-in facultatif, une note de forme de 1 à 5 (« normal » par défaut) |
| Après chaque série | Chrono du repos prescrit : 5 min après un top set à RPE 8,5 au squat, 2 min en deload, 1 à 2 min en renforcement (v0.7) |
| Après le top set | Back-offs recalculées depuis le top set validé |
| Fin de séance | e1RM mis à jour, avec sa fourchette (v0.6) ; double progression du renforcement ; rythme de l'athlète appris sur la durée réelle (v0.7) |
| Fin de semaine | Signaux de fatigue analysés : RPE allégé, séries retirées ou deload réactif ; poids moyen et statut de la sèche (normale ou agressive) |
| Fin de bloc | Deload repoussé d'une semaine si tout va bien (une fois par cycle, v0.5), ou avancé si la fatigue monte |
| Fin de cycle | Bilan d'un single de contrôle au suivant : vitesse de progression apprise (pas au premier bilan), volume adaptatif (±1 série), rotation des variantes, point sur le poids. La phase (sèche, maintien, surplus) reste la décision de l'athlète : le moteur ne propose ni diet break ni changement de phase (v0.6) |
| Compétition | Plan à rebours, mock meet, ouvertures vérifiées, 2e et 3e essais recalculés en direct, échauffement du jour J ; semaine de transition au format deload avant le cycle suivant (v0.7) |

**Progression prévue.** Chaque semaine de charge, l'app prévoit une petite progression : **+${pctTxt(P.DRIFT.intermediate.maintenance)} au maintien** pour un intermédiaire (+${pctTxt(P.DRIFT.intermediate.surplus)} en surplus, +${pctTxt(P.DRIFT.intermediate.deficit)} en sèche, 0 en déficit agressif). Les boutons « plus facile », « plus dur » et « raté » corrigent cette prévision chaque semaine, et le bilan de cycle apprend ta vraie vitesse, lift par lift (facteur de 0 à 2) : si tu progresses vite, tes charges montent plus vite. Vitesses réalistes, projections et simulations : [progression.md](./progression.md).
`;

fs.writeFileSync(OUT, md);
console.log('ok', md.length);
