// Génère docs/moteur/cycles.md : tous les cycles du moteur selon la phase nutritionnelle (sèche, maintien, surplus),
// semaine par semaine, avec les charges de l'athlète, puis les préparations de compétition et le planificateur.
// Usage : node gen-cycles.js [fichier de sortie]
const fs = require('fs');
const path = require('path');
const P = require('./engine.js');
const OUT = process.argv[2] || path.join(__dirname, '..', 'cycles.md');

// ---------- Athlète
const E0 = { squat: 170, bench: 115, deadlift: 175 };
const LEVEL = 'intermediate', TPL = 5;
const MODS = { priorityLift: 'deadlift' };
const OPT = { inc: 2.5, buffer: 0.02, delta: 1, pullups: { weighted: false } };   // tractions sans lest (profil, v0.6)
const START = new Date(Date.UTC(2026, 11, 7));   // lundi 7 décembre 2026 (programme en cours)
const PHASES = ['deficit', 'maintenance', 'surplus'];
const PH = { deficit: 'Sèche (déficit)', maintenance: 'Maintien', surplus: 'Surplus' };
const PH_SHORT = { deficit: 'sèche', maintenance: 'maintien', surplus: 'surplus' };
const BLOCK = { CALIB: 'Calibration', ACC: 'Accumulation', TRANS: 'Transmutation', INT: 'Intensification', DELOAD: 'Deload', REAL: 'Réalisation', TAPER: 'Affûtage', COMP: 'Compétition' };
const SHORT = { CALIB: 'CALIB', ACC: 'ACC', TRANS: 'TRANS', INT: 'INT', DELOAD: 'D', REAL: 'RÉAL', TAPER: 'AFF', COMP: 'COMP' };
const LIFT = { squat: 'Squat', bench: 'Bench', deadlift: 'Deadlift' };

// ---------- Formats
const MINUS = '−';
function num(x, d) {
  const s = d == null ? String(+x.toFixed(2)) : Math.abs(x).toFixed(d);
  return (d != null && x < 0 && +s !== 0 ? MINUS : '') + s.replace('.', ',');
}
const pc = (x, d = 1) => (x > 0 ? '+' : '') + num(100 * x, d) + ' %';
const date = (d) => `${String(d.getUTCDate()).padStart(2, '0')}/${String(d.getUTCMonth() + 1).padStart(2, '0')}/${String(d.getUTCFullYear()).slice(2)}`;
const addWeeks = (d, n) => new Date(d.getTime() + n * 7 * 86400000);

function cell(it) {
  const t = it.lines[0];
  let s;
  if (t.kind === 'top') s = `${t.reps} @ ${num(t.rpe)} · **${num(t.load)}**`;
  else if (t.kind === 'single') s = `1 @ ${num(t.rpe)} · **${num(t.load)}**${t.control ? ' (contrôle)' : ''}`;
  else if (t.kind === 'straight') s = `${t.n}×${t.reps} @ ${num(t.rpe)} · ${num(t.load)}`;
  else if (t.kind === 'deload') s = `${t.n}×${t.reps} · ${num(t.load)}`;
  else if (t.kind === 'mock') s = `essais blancs ${num(t.load)} puis ${num(t.second)}`;
  else if (t.kind === 'opener') s = `ouverture **${num(t.load)}**`;
  else if (t.kind === 'pct') s = `${t.n}×${t.reps} · ${num(t.load)}`;
  else s = JSON.stringify(t);
  const bo = it.lines[1];
  if (bo && bo.kind === 'backoff') s += ` + ${bo.n}×${bo.reps} · ${num(bo.load)}`;
  return s;
}
// Séries de travail d'un créneau (top set compris)
const workSets = (it) => it.lines.reduce((a, l) => a + (l.kind === 'mock' ? 2 : l.n || 1), 0);

// Plan avec e1RM prévu semaine par semaine (validation « comme prévu » : +g par semaine de charge)
function withE(plan, phase, E) {
  let Ew = Object.assign({}, E);
  return plan.map((wk, w) => {
    if (w > 0) Ew = P.predictNextWeek(Ew, wk, LEVEL, phase);
    return { wk, E: Ew, ses: P.weekSessions({ plan, w, tpl: TPL, phase, E: Ew, mods: MODS, opt: OPT }) };
  });
}
// Lignes « jour · exercice (rôle) » du template
const ROWS = [];
P.TEMPLATES[TPL].days.forEach((d) => d.slots.forEach((sl) => ROWS.push({ day: d.day, exId: sl[0], role: sl[1] })));
const rowLabel = (r) => `${r.day} · ${P.EXERCISES[r.exId].name} (${P.ROLE_LABEL[r.role]})`;
function itemOf(ses, r) {
  const d = ses.find((s) => s.day === r.day);
  return d && d.items.find((it) => it.exId === r.exId && it.role === r.role);
}
const tag = (wk) => (wk.block === 'DELOAD' ? 'Deload' : `${SHORT[wk.block]} ${wk.k}/${wk.L}`) + (wk.control ? ' · contrôle' : '') + (wk.cycleReview ? ' · bilan' : '') + (wk.pushed ? ' · repoussée' : '');
// Structure compacte d'un plan : ACC3 · D · INT3 · D
function shape(plan) {
  const out = [];
  let i = 0;
  const cyc = plan.filter((w) => w.cycle).length;
  if (cyc) {
    const n = new Set(plan.filter((w) => w.cycle).map((w) => w.cycle)).size;
    out.push(`${n} cycle${n > 1 ? 's' : ''} off-season (${cyc} sem.)`);
    i = cyc;
  }
  while (i < plan.length) {
    const b = plan[i].block;
    if (b === 'DELOAD' || b === 'TAPER' || b === 'COMP' || b === 'CALIB') { out.push(SHORT[b]); i++; continue; }
    let j = i; while (j < plan.length && plan[j].block === b) j++;
    out.push(`${SHORT[b]}${j - i}`); i = j;
  }
  return out.join(' · ');
}

const L = [];
const w = (s = '') => L.push(s);

// ---------- En-tête
w('# Tous les cycles, selon ta phase nutritionnelle');
w();
w('> Généré par [`reference/gen-cycles.js`](./reference/gen-cycles.js) avec le [moteur de référence](./reference/README.md) (spécification v0.7). Pour le mettre à jour : `node gen-cycles.js`.');
w('>');
w(`> **Hypothèses** : e1RM de départ S ${E0.squat} · B ${E0.bench} · D ${E0.deadlift} kg, niveau intermédiaire, template 5 jours (ta semaine), **deadlift prioritaire**, sauts de 2,5 kg. Chaque top set est supposé validé « comme prévu » : le moteur ajoute alors seulement la progression prévue à chaque semaine de charge (+${num(100 * P.DRIFT[LEVEL].deficit, 1)} % en sèche, +${num(100 * P.DRIFT[LEVEL].maintenance, 1)} % au maintien, +${num(100 * P.DRIFT[LEVEL].surplus, 2)} % en surplus). En vrai, les charges suivent tes validations, séance après séance (§10, §11).`);
w();
w('**Lecture des cases** : `5 @ 7,5 · 140 + 3×5 · 132,5` = top set de 5 reps à RPE 7,5 avec 140 kg, puis 3 séries de 5 à 132,5 kg (les back-offs sont prévues 1 RPE sous le top set). `2×4 @ 6 · 115` = 2 séries de 4 à RPE 6. En deload, `2×3 · 125` = 2 séries de 3, sans RPE (90 % de la charge de la dernière semaine de charge). Toutes les charges sont en kg.');
w();
w('---');
w();

// ---------- 1. Vue d'ensemble
const plans = {}, rows = {};
PHASES.forEach((ph) => { plans[ph] = P.buildPlan({ goal: 'offseason', phase: ph, level: LEVEL }); rows[ph] = withE(plans[ph], ph, E0); });
const waveOf = (ph, block) => {
  const wks = plans[ph].filter((x) => x.block === block);
  const a = P.rpeFor('heavy', block, 1, wks[0].L, ph), b = P.rpeFor('heavy', block, wks[0].L, wks[0].L, ph);
  return `${num(a)} → ${num(b)}`;
};
const setsLine = (ph, block) => {
  const r = rows[ph].find((x) => x.wk.block === block);
  const v = P.weeklySets(r.ses);
  return `${v.squat} / ${v.bench} / ${v.deadlift}`;
};
const accLine = (ph, block) => {
  const r = rows[ph].find((x) => x.wk.block === block);
  const sets = r.ses.flatMap((s) => s.acc.map((a) => a.sets));
  return `${Math.min(...sets)} à ${Math.max(...sets)}`;
};
w('## 1. Les trois cycles en un coup d\'œil');
w();
w('Sans compétition, le moteur enchaîne des cycles off-season (§7.6). Leur forme dépend de ta phase nutritionnelle : en sèche, la récupération est plus limitée, donc les blocs sont plus courts et les RPE plus bas.');
w();
w(`| | ${PHASES.map((ph) => PH[ph]).join(' | ')} |`);
w('|---|---|---|---|');
w(`| Durée du cycle | ${PHASES.map((ph) => `**${plans[ph].length} semaines**`).join(' | ')} |`);
w(`| Structure | ${PHASES.map((ph) => shape(plans[ph])).join(' | ')} |`);
w(`| Semaines de charge | ${PHASES.map((ph) => plans[ph].filter(P.isLoadingWeek).length).join(' | ')} |`);
w(`| Deload au plus tard après (INV-08) | ${PHASES.map((ph) => `${P.MAX_LOADING_STREAK[ph]} semaines de charge`).join(' | ')} |`);
w(`| RPE du top set Lourd, accumulation | ${PHASES.map((ph) => waveOf(ph, 'ACC')).join(' | ')} |`);
w(`| RPE du top set Lourd, intensification | ${PHASES.map((ph) => waveOf(ph, 'INT') + ', puis single de contrôle @ 8').join(' | ')} |`);
w(`| Reps du Lourd (ACC / INT) | ${PHASES.map(() => `${P.BLOCKS.ACC.reps.heavy} / ${P.BLOCKS.INT.reps.heavy}`).join(' | ')} |`);
w(`| Séries de travail par semaine, S / B / D, en accumulation | ${PHASES.map((ph) => setsLine(ph, 'ACC')).join(' | ')} |`);
w(`| Idem en intensification | ${PHASES.map((ph) => setsLine(ph, 'INT')).join(' | ')} |`);
w(`| Renforcement : séries par exercice (ACC / INT / deload) | ${PHASES.map((ph) => `${accLine(ph, 'ACC')} / ${accLine(ph, 'INT')} / ${accLine(ph, 'DELOAD')}`).join(' | ')} |`);
w(`| Progression prévue par cycle | ${PHASES.map((ph) => pc(P.expectedGain(LEVEL, ph, plans[ph].filter(P.isLoadingWeek).length), 1)).join(' | ')} |`);
w(`| Progression prévue par an | ${PHASES.map((ph) => pc(P.expectedPerYear(LEVEL, ph), 1)).join(' | ')} |`);
w(`| e1RM prévu en fin de cycle | ${PHASES.map((ph) => { const e = rows[ph][rows[ph].length - 1].E; return `S ${num(e.squat, 1)} · B ${num(e.bench, 1)} · D ${num(e.deadlift, 1)}`; }).join(' | ')} |`);
w();
w('La progression prévue n\'est qu\'un point de départ : chaque validation recale l\'e1RM sur ta force réelle, et chaque bilan de cycle corrige la vitesse prévue pour toi (facteur m, §11.3). Le [document de progression](./progression.md) détaille d\'où viennent ces vitesses.');
w();
w('---');
w();

// ---------- 2. Enchaînement
w('## 2. Comment les cycles s\'enchaînent');
w();
w('1. **Un cycle finit toujours par la même séquence** : dernière semaine d\'intensification avec un **single de contrôle** @ 8 sur chaque lift (même séance, mêmes séries), puis un **deload** qui porte le **bilan du cycle**. Le bilan compare ce single à celui du cycle précédent : même moment du cycle, même fatigue, donc une comparaison juste (§12.3).');
w('2. **Le bilan décide du cycle suivant**, lift par lift : garder, +1 série, −1 série, ou RPE +0,5 en sèche (§6). Il corrige aussi ta vitesse prévue (facteur m). **Le premier bilan n\'apprend rien** (v0.5) : le premier cycle sert à recaler l\'e1RM de départ, sa progression apparente n\'est pas ta vitesse.');
w('3. **Le cycle suivant repart de ton e1RM du moment**, avec au plus une variante changée (rotation ciblée, §5.6).');
w('4. **Un changement de phase prend effet au cycle suivant.** La vague RPE d\'un bloc suit la phase figée à son début (§7.3) : passer de la sèche au maintien au milieu d\'un cycle ne change pas le cycle en cours.');
w('5. **Quand tout va bien, un deload peut être repoussé** d\'une semaine, une fois par cycle (v0.5, §7). Détail au §7 de ce document.');
w('6. **Avec une date de compétition**, le planificateur construit la préparation à rebours (§8 et §9 de ce document).');
w();
// Calendrier probable
const yearSteps = [['deficit', 2], ['maintenance', 3]];
w('### Ta première année probable');
w();
w('Deux cycles de sèche à partir du lundi 7 décembre 2026, comme dans ton [programme en cours](./programme-actuel.md), puis le maintien. e1RM prévus en validant tout « comme prévu » ; ta vraie progression peut être plus rapide ou plus lente, le moteur la suit.');
w();
w('| Cycle | Phase | Semaines | Du … au … | Structure | e1RM prévu en fin de cycle |');
w('|---|---|---|---|---|---|');
{
  // Une seule passe sur l'année : +g à chaque semaine de charge (sauf la toute première), dans la phase de son cycle
  let E = Object.assign({}, E0), wk = 0, c = 0;
  yearSteps.forEach(([ph, n]) => {
    for (let i = 0; i < n; i++) {
      c++;
      const pl = plans[ph];
      pl.forEach((x) => { if (wk > 0 || x !== pl[0]) E = P.predictNextWeek(E, x, LEVEL, ph); });
      const from = addWeeks(START, wk), to = new Date(addWeeks(START, wk + pl.length).getTime() - 86400000);
      w(`| ${c} | ${PH[ph]} | S${wk + 1}–S${wk + pl.length} | ${date(from)} → ${date(to)} | ${shape(pl)} | S ${num(E.squat, 1)} · B ${num(E.bench, 1)} · D ${num(E.deadlift, 1)} |`);
      wk += pl.length;
    }
  });
  w();
  w(`Soit ${wk} semaines. Si tu passes au maintien plus tôt (au bilan de S8, par exemple), le cycle suivant prend directement la forme de 11 semaines.`);
}
w();
w('---');
w();

// ---------- 3 à 5. Détail des cycles
function blockTable(ph, block, title) {
  const rs = rows[ph].map((r, i) => Object.assign({ i }, r)).filter((r) => r.wk.block === block);
  w(`#### ${title}`);
  w();
  w(`| Jour · exercice (rôle) | ${rs.map((r) => `S${r.i + 1} · ${tag(r.wk)}`).join(' | ')} |`);
  w(`|---|${rs.map(() => '---').join('|')}|`);
  ROWS.forEach((row) => {
    const cells = rs.map((r) => { const it = itemOf(r.ses, row); return it ? cell(it) : '—'; });
    w(`| ${rowLabel(row)} | ${cells.join(' | ')} |`);
  });
  const v = rs.map((r) => P.weeklySets(r.ses));
  w(`| *Séries de travail S / B / D* | ${v.map((x) => `*${x.squat} / ${x.bench} / ${x.deadlift}*`).join(' | ')} |`);
  w();
}
function accTable(ph) {
  const pick = (block) => rows[ph].find((x) => x.wk.block === block);
  const acc = pick('ACC'), int = pick('INT'), del = pick('DELOAD');
  w('#### Renforcement');
  w();
  w('| Jour · exercice | Accumulation | Intensification | Deload |');
  w('|---|---|---|---|');
  acc.ses.forEach((s) => s.acc.forEach((a) => {
    const find = (r) => { const d = r.ses.find((x) => x.day === s.day); const b = d && d.acc.find((x) => x.accId === a.accId); return b ? `${b.sets} × ${b.reps[0] === b.reps[1] ? b.reps[0] : b.reps[0] + '–' + b.reps[1]} @ RIR ${b.rir}` : '—'; };
    w(`| ${s.day} · ${a.name} | ${find(acc)} | ${find(int)} | ${find(del)} |`);
  }));
  w();
}
let sec = 3;
PHASES.forEach((ph) => {
  const pl = plans[ph];
  const accL = pl.filter((x) => x.block === 'ACC').length, intL = pl.filter((x) => x.block === 'INT').length;
  w(`## ${sec}. ${PH[ph]} : cycle de ${pl.length} semaines`);
  w();
  w(`Structure : **${shape(pl)}** (${accL} semaines d'accumulation, deload, ${intL} semaines d'intensification avec le single de contrôle en dernière semaine, deload et bilan).`);
  w();
  blockTable(ph, 'ACC', `Accumulation (S1–S${accL})`);
  blockTable(ph, 'INT', `Intensification (S${accL + 2}–S${accL + 1 + intL})`);
  blockTable(ph, 'DELOAD', `Deloads (S${accL + 1} et S${pl.length})`);
  accTable(ph);
  sec++;
});
w('**Lift prioritaire (deadlift)** : la série en plus va sur le premier créneau du deadlift qui n\'est pas déjà à 4 séries, dans l\'ordre Lourd, Volume, Modéré, Technique (v0.5). En sèche, c\'est le deadlift du mercredi (4 séries) ; au maintien et en surplus, où le Lourd est déjà à 4 en accumulation, c\'est le deadlift pausé du samedi. En v0.4, la série n\'allait que sur le Lourd : au maintien et en surplus, la priorité n\'avait alors aucun effet sur les principaux en accumulation. Le leg curl, associé au deadlift, passe aussi à 3 séries.');
w();
w('---');
w();

// ---------- 6. Ce que le bilan peut changer
w(`## ${sec}. Ce que le bilan peut changer au cycle suivant`);
w();
w('Le bilan juge chaque lift sur le cycle (single de contrôle contre single de contrôle) et décide pour le cycle suivant (§12.3). Effet concret sur tes cycles :');
w();
w('| Phase | Décision | Quand | Effet sur ton cycle suivant |');
w('|---|---|---|---|');
{
  const deltaSets1 = (ph, block, mods) => {
    const pl = plans[ph], i = pl.findIndex((x) => x.block === block);
    const a = P.weeklySets(P.weekSessions({ plan: pl, w: i, tpl: TPL, phase: ph, E: E0, mods: MODS, opt: OPT }));
    const b = P.weeklySets(P.weekSessions({ plan: pl, w: i, tpl: TPL, phase: ph, E: E0, mods: Object.assign({}, MODS, mods), opt: OPT }));
    const d = (l) => (a[l] === b[l] ? `${LIFT[l][0]} ${a[l]} (inchangé)` : `${LIFT[l][0]} ${a[l]} → ${b[l]}`);
    return P.LIFTS.map(d).join(' · ');
  };
  const deltaSets = (ph, mods) => `séries par semaine en ACC : ${deltaSets1(ph, 'ACC', mods)} ; en INT : ${deltaSets1(ph, 'INT', mods)}`;
  const bonusWave = (block) => {
    const L2 = plans.deficit.filter((x) => x.block === block).length;
    const base = [], bon = [];
    for (let k = 1; k <= L2; k++) { base.push(num(P.rpeFor('heavy', block, k, L2, 'deficit'))); bon.push(num(P.rpeFor('heavy', block, k, L2, 'deficit', { rpeBonus: 0.5 }))); }
    return `${base.join(' → ')} devient ${bon.join(' → ')}`;
  };
  const all = (x) => ({ squat: x, bench: x, deadlift: x });
  w(`| Sèche | **RPE +0,5** | Sous le seuil, fatigue basse | Top set Lourd en ACC : ${bonusWave('ACC')} ; en INT : ${bonusWave('INT')}. Le plafond reste 9 (INV-04) |`);
  w(`| Sèche | −1 série | Sous le seuil, fatigue haute | ${deltaSets('deficit', { volumeOffset: all(-1) })} ; le bonus de RPE est retiré |`);
  w(`| Maintien | +1 série | Sous le seuil, fatigue basse | ${deltaSets('maintenance', { volumeOffset: all(1) })} |`);
  w(`| Maintien | −1 série | Sous le seuil, fatigue haute | ${deltaSets('maintenance', { volumeOffset: all(-1) })} |`);
  w(`| Surplus | +1 série | Sous le seuil, fatigue basse, **ou au-dessus du seuil avec une fatigue basse** | ${deltaSets('surplus', { volumeOffset: all(1) })} |`);
  w(`| Surplus | −1 série | Sous le seuil, fatigue haute | ${deltaSets('surplus', { volumeOffset: all(-1) })} |`);
  w(`| Toutes | Garder | Au-dessus du seuil (sauf surplus ci-dessus) | Rien ne change, sauf l'e1RM et la vitesse prévue |`);
  w(`| Toutes | Vitesse prévue | À partir du 2e bilan, s'il y a eu au moins 2 « plus facile » ou « plus dur » sur le lift | Facteur m corrigé à 50 % vers la vitesse mesurée, entre 0 et 2 : au maintien, m = 1,5 fait passer la progression prévue de ${pc(P.expectedPerYear(LEVEL, 'maintenance'), 1)} à ${pc(P.expectedPerYear(LEVEL, 'maintenance', { multiplier: 1.5 }), 1)} par an |`);
  w();
  w('Les séries ajoutées ou retirées vont sur les créneaux Volume et Modéré du lift (Technique pour le deadlift, qui n\'en a pas) ; le Lourd n\'est jamais modifié. Elles restent entre −1 et +1 par rapport au template, toujours dans la limite de 4 séries top set compris.');
  w();
  w('**Limite à connaître** : avec ta règle de 4 séries au plus par mouvement principal, l\'accumulation du surplus est déjà au plafond sur tous les créneaux concernés, et celle du maintien l\'est pour le deadlift (sa série prioritaire est déjà sur le deadlift pausé). « +1 série » n\'agit alors que sur l\'intensification. Ce n\'est pas un bug : c\'est ta limite de 4 séries qui borne le volume. Quand c\'est trop simple dans ces blocs, c\'est la charge qui monte (par tes validations), pas le nombre de séries.');
}
w();
w('---');
w();
sec++;

// ---------- 7. Deload repoussé
w(`## ${sec}. Deload repoussé : quand tout va bien (v0.5)`);
w();
w('Si un bloc se passe sans aucun signal de fatigue, avec des top sets comme prévu ou plus faciles en moyenne, une readiness positive ou neutre et aucun e1RM en baisse, l\'app propose de **refaire la semaine au plafond du bloc** avant le deload (au même RPE). Une seule fois par cycle, jamais en préparation de compétition (la date ne bouge pas) ni en déficit agressif, et jamais au-delà de la limite d\'INV-08. En intensification, la semaine refaite passe **avant** celle du single de contrôle, qui reste la dernière du cycle.');
w();
w('| Phase | Fin de bloc | Si tout va bien | Nouveau cycle |');
w('|---|---|---|---|');
{
  const good = { scores: [0, 0, 0], drift: 0, readiness: 0, e1rmDrop: false };
  PHASES.forEach((ph) => {
    const pl = plans[ph];
    for (let i = 0; i < pl.length; i++) {
      const t = P.pushTarget(pl, i);
      if (!t) continue;
      const r = P.canPushDeload(Object.assign({ plan: pl, w: i, phase: ph }, good));
      const blockName = `${SHORT[pl[i].block]}${pl[i].L}`;
      if (r.ok) {
        const np = P.pushDeload(pl, i);
        const rpe = P.rpeFor('heavy', t.copy.block, t.copy.k, t.copy.L, ph);
        const v = P.validatePlan({ plan: np, tpl: TPL, phase: ph, E: E0, mods: MODS, opt: OPT });
        w(`| ${PH[ph]} | ${blockName} | Semaine ${t.copy.block === 'INT' ? 'avant le contrôle' : 'au plafond'} refaite (Lourd @ ${num(rpe)}) | ${shape(np)}, ${np.length} semaines${v.errors.length ? ' (**erreur du validateur**)' : ''} |`);
      } else {
        w(`| ${PH[ph]} | ${blockName} | Refusé : ${r.reason} | — |`);
      }
    }
  });
}
w();
w('Repousser un deload ne rend pas plus fort à lui seul : cela donne une semaine de charge de plus au moment où tu la supportes bien. C\'est un des leviers du « c\'est trop simple » (voir l\'[audit v0.5](./audit-v05.md)).');
w();
w('---');
w();
sec++;

// ---------- 8. Préparations de compétition de 16 semaines
w(`## ${sec}. Préparation de compétition de 16 semaines, selon la phase`);
w();
w('Avec une date de compétition, la préparation remplace les cycles off-season. Chaque tableau donne, semaine par semaine, la séance la plus lourde de chaque lift (Lourd, single, essais blancs ou ouvertures). Le [détail jour par jour en sèche](./exemple-competition.md) est dans l\'exemple de compétition.');
w();
PHASES.forEach((ph) => {
  const pl = P.buildPlan({ goal: 'comp16', phase: ph, level: LEVEL });
  const rs = withE(pl, ph, E0);
  w(`### ${PH[ph]} : ${shape(pl)}`);
  w();
  w('| Sem. | Bloc | Squat | Bench | Deadlift |');
  w('|---|---|---|---|---|');
  rs.forEach((r, i) => {
    const best = (lift) => {
      let top = null;
      r.ses.forEach((s) => s.items.forEach((it) => {
        if (it.exId !== lift) return;
        const ld = it.lines[0].kind === 'mock' ? it.lines[0].second : it.lines[0].load;
        if (!top || ld > top.ld) top = { it, ld, day: s.day };
      }));
      return top ? `${top.day} : ${cell(top.it)}` : '—';
    };
    const b = r.wk.peak ? { R1: 'Réalisation 1', R2: 'Réalisation 2 (essais blancs)', R3: 'Réalisation 3', TAPER: 'Affûtage', COMP: 'Compétition' }[r.wk.peak] : tag(r.wk);
    w(`| S${i + 1} | ${b} | ${best('squat')} | ${best('bench')} | ${best('deadlift')} |`);
  });
  const Ec = rs[rs.length - 1].E, att = P.attempts(Ec, ph, OPT);
  w();
  w(`**Tentatives prévues** (calculées en direct le jour J, §13.3) : ${P.LIFTS.map((l) => `${LIFT[l]} ${num(att[l].opener)} / ${num(att[l].second)} / ${num(att[l].third)}`).join(' · ')} · total visé ${num(P.LIFTS.reduce((a, l) => a + att[l].third, 0))} kg.${ph === 'deficit' ? ' En sèche, pas de bonus d\'affûtage : ouverture à 90 % de l\'e1RM.' : ' Hors sèche, le moteur compte +1 % d\'affûtage : ouverture à 91 %.'}`);
  w();
});
// Après la compétition (§13.6, v0.7) : semaine de transition, puis le cycle off-season
{
  w('### Après la compétition');
  w();
  w('Le cycle off-season qui suit une compétition, ou un test de max, commence par une **semaine de transition** au format deload (§13.6 de la spécification, v0.7) : 2 séries par créneau, sans top set, à 80 % de l\'e1RM au plus, avec le renforcement d\'un deload. L\'accumulation reprend la semaine d\'après.');
  w();
  w('| Phase | Cycle après la compétition | Samedi de la transition |');
  w('|---|---|---|');
  PHASES.forEach((ph) => {
    const next = P.buildPlan({ goal: 'offseason', phase: ph, level: LEVEL, afterMeet: true });
    const sam = P.weekSessions({ plan: next, w: 0, tpl: TPL, phase: ph, E: E0, mods: MODS, opt: OPT }).find((s) => s.day === 'Sam');
    w(`| ${PH[ph]} | T · ${shape(next.slice(1))} (${next.length} sem.) | ${sam.items.map((it) => `${P.EXERCISES[it.exId].name} ${cell(it)}`).join(' ; ')} |`);
  });
  w();
  w('T : semaine de transition. Les charges sont calculées ici sur les e1RM de départ ; dans l\'app, elles partent des e1RM recalés par le résultat de la compétition.');
  w();
}
w('---');
w();
sec++;

// ---------- 9. Planificateur
w(`## ${sec}. La forme de la préparation selon le temps restant`);
w();
w('Le planificateur (§7.5) construit la préparation à rebours depuis la date : compétition, affûtage, réalisation, puis les blocs du milieu répartis selon la phase, avec un deload au plus tard toutes les 4 (sèche), 5 (maintien) ou 6 (surplus) semaines de charge. Au-delà de 20 semaines, il place d\'abord des cycles off-season complets.');
w();
w('| Semaines avant la compétition | Sèche | Maintien | Surplus |');
w('|---|---|---|---|');
for (let W = 4; W <= 24; W++) {
  const cells = PHASES.map((ph) => {
    const pl = P.buildPlan({ goal: 'comp', weeks: W, phase: ph, level: LEVEL });
    const v = P.validatePlan({ plan: pl, tpl: TPL, phase: ph, E: E0, mods: MODS, opt: OPT });
    return shape(pl) + (pl.length !== W ? ` (**${pl.length} sem.**)` : '') + (v.errors.length ? ' (**erreur**)' : '');
  });
  w(`| ${W} | ${cells.join(' | ')} |`);
}
w();
w('Abréviations : ACC accumulation, TRANS transmutation, INT intensification, D deload, RÉAL réalisation, AFF affûtage, COMP semaine de compétition. Chaque ligne passe le validateur d\'invariants (§2) ; l\'[audit](./reference/audit.js) le vérifie de 2 à 60 semaines, pour les 3 phases, les 3 niveaux et les 3 templates.');
w();

fs.writeFileSync(OUT, L.join('\n'));
console.log(`${OUT} : ${L.length} lignes`);
