// Question generator, language files, quests and curriculum coverage.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { STATIONS, makeQuestion, markQuestion, parseNumber } from '../src/learn/questions.js';
import { SUBTOPICS, buildCodex } from '../src/learn/codex.js';
import { mixPH } from '../src/chem/calc.js';

const json = (p) => JSON.parse(readFileSync(new URL(`../data/${p}`, import.meta.url)));
const en = json('locale/en.json'), ms = json('locale/ms.json');
const files = (dir) => readdirSync(new URL(`../${dir}`, import.meta.url), { withFileTypes: true }).flatMap((f) => (f.isDirectory() ? files(`${dir}/${f.name}`) : f.name.endsWith('.js') ? [readFileSync(new URL(`../${dir}/${f.name}`, import.meta.url), 'utf8')] : []));
const src = files('src').join('\n') + readFileSync(new URL('../index.html', import.meta.url), 'utf8');

test('numbers can be typed the way students write them', () => {
  for (const [s, v] of [['0.01', 0.01], ['1e-2', 0.01], ['10^-2', 0.01], ['1 x 10^-2', 0.01], ['1.5×10^−3', 0.0015], ['0,05', 0.05]]) assert.ok(Math.abs(parseNumber(s) - v) < 1e-12, s);
  assert.ok(!(parseNumber('abc') > 0));
});

for (const [name, list] of Object.entries(STATIONS)) test(`${name}: the stated answer is always marked right and a wrong one never is`, () => {
  for (const kind of new Set(list)) for (let i = 0; i < 200; i++) {
    const q = makeQuestion(kind), ok = markQuestion(q, q.options ? q.answer : String(+q.answer.toPrecision(6)));
    assert.ok(ok.ok, `${kind} ${JSON.stringify(q)}`);
    const bad = markQuestion(q, q.options ? q.options.find((o) => (o.id ?? o) !== q.answer)?.id ?? q.options.find((o) => o !== q.answer) : String(q.answer * 1.7 + 3)); assert.ok(!bad.ok, kind);
  }
});

test('both languages have the same keys and the same placeholders', () => {
  assert.deepEqual(Object.keys(en), Object.keys(ms));
  for (const k in en) assert.deepEqual([...new Set(en[k].match(/\{\w+\}/g) || [])].sort(), [...new Set(ms[k].match(/\{\w+\}/g) || [])].sort(), k);
});

test('every text key used in the code exists', () => {
  const groups = new Set(Object.keys(en).map((k) => k.split('.')[0])), used = [...src.matchAll(/'([a-z]+\.[A-Za-z0-9_.]+)'|data-ta?="([^"$]+)"/g)].map((m) => m[1] || m[2]).filter((k) => groups.has(k.split('.')[0]));
  assert.ok(used.length > 200); assert.deepEqual([...new Set(used)].filter((k) => !(k in en)), []);
});

test('all bilingual data has both languages', () => {
  const walk = (o, at) => { if (!o || typeof o !== 'object') return; if ('en' in o || 'ms' in o) assert.ok(o.en && o.ms, at); for (const k in o) walk(o[k], `${at}.${k}`); };
  for (const f of ['reagents', 'indicators', 'solubility_rules', 'reactions_matrix', 'qualitative_analysis', 'salts', 'misconceptions', 'concepts', 'quests']) walk(json(`${f}.json`), f);
});

test('every subtopic 6.1 to 6.11 has a quest and Codex entries', () => {
  const quests = json('quests.json').quests, codex = buildCodex({ reagents: json('reagents.json'), indicators: json('indicators.json'), solubility: json('solubility_rules.json'), reactions: json('reactions_matrix.json'), qa: json('qualitative_analysis.json'), salts: json('salts.json'), misconceptions: json('misconceptions.json'), concepts: json('concepts.json'), quests: { quests } });
  assert.equal(SUBTOPICS.length, 11);
  for (const s of SUBTOPICS) { assert.ok(quests.some((q) => q.subtopic === s), `quest ${s}`); assert.ok(codex.entries.some((e) => e.subs.includes(s)), `codex ${s}`); }
  for (const e of codex.entries) assert.ok(e.observation?.en || e.takeaway?.en, e.id);
});

test('neutralisation hazard: exact amount gives pH 7, H2SO4 needs twice the NaOH', () => {
  assert.equal(mixPH({ basicity: 2, M: 0.1, V: 20 }, { basicity: 1, M: 0.2, V: 20 }).excess, 'none');
  assert.equal(mixPH({ basicity: 2, M: 0.1, V: 20 }, { basicity: 1, M: 0.2, V: 10 }).excess, 'acid');
  assert.equal(mixPH({ basicity: 2, M: 0.1, V: 20 }, { basicity: 1, M: 0.2, V: 30 }).excess, 'alkali');
});
