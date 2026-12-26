import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { runSelfTests } from '../src/chem/selftest.js';
import { FILES } from '../src/core/data.js';

const data = Object.fromEntries(Object.entries(FILES).map(([k, f]) => [k, JSON.parse(readFileSync(new URL(`../data/${f}`, import.meta.url)))]));
for (const r of runSelfTests(data)) test(`${r.subtopic}  ${r.name}`, () => assert.ok(r.ok, r.detail));

test('locale  en.json and ms.json have the same keys', () => {
  const k = (o) => Object.keys(o).sort();
  assert.deepEqual(k(data.en), k(data.ms));
});
