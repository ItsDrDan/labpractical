#!/usr/bin/env node
/* OpenStax-style math check. Generates every question kind (default 25 each) with the page's own makeQ (jsdom, tools/check/load.js),
   runs the page's MATHFMT block (mts / mdisp, index.html) with the shared games/brand/mathfmt.v1.js on everything a student sees
   (prompt, equation chip, data table, hint, Hint 2 setup, worked answer, wrong-choice notes), and fails if
   the wording changed (ddMath.verify), a centered line is empty or holds block content, a choice option holds a centered line,
   or a phase label, unit or element symbol is italic. Usage: ~/.local/node/bin/node tools/check-mathfmt.js [perKind] */
const fs = require('fs'), path = require('path'), vm = require('vm');
const ROOT = path.join(__dirname, '..'), N = +process.argv[2] || 25;
const ddMath = require('../../games/brand/mathfmt.v1.js');
const html = fs.readFileSync(path.join(ROOT, 'index.html'), 'utf8');
if (/\(\?<[=!]/.test(html)) { console.log('FAIL index.html has a regex lookbehind: iOS Safari before 16.4 cannot parse it and the whole script fails'); process.exit(1); }
const a = html.indexOf('/*MATHFMT-START*/'), b = html.indexOf('/*MATHFMT-END*/');
if (a < 0 || b < 0) { console.error('MATHFMT markers not found in index.html'); process.exit(1); }
const sb = { window: { ddMath }, ddMath, String, Math };
vm.runInNewContext(html.slice(a, b).replace(/^const (\w+) =/gm, 'var $1 =') + '\n;this.mts=mts;this.mdisp=mdisp;', sb);
const X = require('./check/load.js')(ROOT);
let checks = 0, fails = 0, eqs = 0, its = 0; const seen = new Set();
const ok = (c, m) => { checks++; if (!c) { fails++; if (!seen.has(m) && seen.size < 40) { seen.add(m); console.log('FAIL  ' + m); } } };
/* italic is fine only for these variable letters, and never for a unit after a number, a phase label or an element in a formula */
const VARS = new Set(['q', 'm', 'c', 'V', 'd', 'n', 'P', 'T', 'R', 'M', 'λ', 'ν', 'E', 'h', 'r', 'l', 'w', 'x', 'y', 'H']);
const PAIRS = new Set(['PV', 'nR', 'RT', 'nT', 'hc', 'λν']);
function test(before, after, where, block) {
  if (!before) return;
  const v = ddMath.verify(before, after); ok(!v.length, `${where}: ${v.join('; ')} :: ${String(before).slice(0, 90)}`);
  for (const m of after.matchAll(/<i class="dd-v">([^<]*)<\/i>/g)) {
    its++;
    const pre = after.slice(Math.max(0, m.index - 40), m.index), post = after.slice(m.index + m[0].length, m.index + m[0].length + 40);
    ok(VARS.has(m[1]), `${where}: italic "${m[1]}" is not a variable`);
    ok(!(/\($/.test(pre) && /^\)/.test(post) && /^(s|l|g|aq)$/.test(m[1])), `${where}: phase label (${m[1]}) in italic`);
    ok(!/(?:\d|<\/sup>|[⁰-⁹]) ?$/.test(pre.replace(/<i class="dd-v">[^<]*<\/i>/g, 'x')) || /^(?:[₀-₉]|<sub>| ?=)/.test(post) || m[1] === 'x', `${where}: unit after a number in italic: …${pre.slice(-20)}[${m[1]}]${post}`);
    const nx = post.match(/^<i class="dd-v">([^<]*)<\/i>/);   /* products of variables (PV, nRT, hc, λν) are fine; Mn or a unit like nm is not */
    ok(!(nx && !PAIRS.has(m[1] + nx[1])) && !/^[a-z]/.test(post) && !/[A-Za-z]$/.test(pre), `${where}: italic letter inside a word or unit: …${pre.slice(-15)}[${m[1]}]${post}`);
    ok(!/^<sub>\d/.test(post), `${where}: italic element symbol in a formula: [${m[1]}]${post}`);
    ok(!/^(?:[₀-₉]*[A-Z]|[⁺⁻])/.test(post), `${where}: italic inside a formula: …${pre.slice(-15)}[${m[1]}]${post}`);
  }
  for (const seg of after.split('<span class="dd-eq">').slice(1)) {
    eqs++;
    ok(!block, `${where}: centered line where only inline math belongs`);
    ok(seg.replace(/<[^>]+>/g, '').trim().length > 0, `${where}: empty centered line`);
    ok(!/<(?:div|table|br|p)\b/.test(seg.split('</span></span>')[0]), `${where}: block content inside a centered line`);
  }
}
let n = 0;
for (const L of X.LABS) for (const k of Object.keys(L.K)) for (let i = 0; i < N; i++) {
  const q = X.makeQ(L.id, k), w = `${L.id}.${k}`; n++;
  test(q.prompt, sb.mts(q.prompt), w + ' prompt', true);
  test(q.eq, sb.mts(q.eq), w + ' eq', true);
  test(q.ref, sb.mts(q.ref), w + ' ref', true);
  test(q.hint, sb.mts(q.hint), w + ' hint', true);
  test(q.solution, sb.mdisp(q.solution), w + ' solution', false);
  const s2 = X.setupHint(q); if (s2) test(s2, sb.mdisp(s2), w + ' hint 2', false);
  for (const p of q.parts) for (const t of Object.values(p.why || {})) test(t, sb.mts(t), w + ' note', true);
}
/* a few hand-picked strings that once went wrong */
const fixed = [['2.998 × 10<sup>8</sup> m/s', 'm/s'], ['5 × 10<sup>−12</sup> M', ' M'], ['Type the length in mm.', 'mm'], ['within a few nm is fair', 'nm'], ['N/P = 5', 'N/P'], ['It starts with “T”.', '“T”'], ['type it in E notation', 'E notation'], ['What is the m/v %?', 'm/v'], ['Mn<sub>3</sub>(PO<sub>4</sub>)<sub>2</sub>', 'Mn<sub>3</sub>'], ['P<sub>4</sub>', 'P<sub>4</sub>'], ['A dry flask. Why or why not?', 'A dry flask. Why or why not?'], ['Group E', 'Group E']];
for (const [t, want] of fixed) ok(sb.mts(t).includes(want), `fixed case "${t}" came out ${sb.mts(t)}`);
const semi = sb.mdisp('mol Cu = 1.0588 ÷ 63.55 = 0.01666 mol; mol S = 0.2700 ÷ 32.06 = 0.00842 mol.');
ok(!ddMath.verify('mol Cu = 1.0588 ÷ 63.55 = 0.01666 mol; mol S = 0.2700 ÷ 32.06 = 0.00842 mol.', semi).length, 'semicolon kept');
console.log(`check-mathfmt: ${n} questions, ${eqs} centered lines, ${its} italic variables, ${checks} checks, ${fails} failed`);
process.exit(fails ? 1 : 0);
