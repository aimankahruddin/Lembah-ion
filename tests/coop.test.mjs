// Online play: everything that arrives from another browser must be checked before the game uses it.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { read, readWelcome, context, codeFrom, cleanName, newCode, okCode, packChem, readChem, packPlayer, FLAG } from '../src/net/protocol.js';
import { ReactionEngine, makeTarget } from '../src/chem/engine.js';
import { QA } from '../src/chem/qa.js';

const json = (f) => JSON.parse(readFileSync(new URL(`../data/${f}`, import.meta.url)));
const data = { reagents: json('reagents.json'), reactions: json('reactions_matrix.json'), qa: json('qualitative_analysis.json'), solubility: json('solubility_rules.json') };
const qa = new QA(data.qa, data.solubility), ctx = context(data, qa.salts.map((s) => s.formula), 21), wire = (m) => JSON.parse(JSON.stringify(m));
const engine = () => new ReactionEngine({ reagents: data.reagents, reactions: data.reactions.reactions });

test('room codes: made, typed, spaced and pasted as a link', () => {
  for (let i = 0; i < 200; i++) assert.ok(okCode(newCode()));
  assert.equal(codeFrom(' k7m 2qx '), 'K7M2QX'); assert.equal(codeFrom('https://x.io/lembah-ion/?room=K7M2QX'), 'K7M2QX'); assert.equal(codeFrom('https://x.io/?a=1&room=k7m2qx#z'), 'K7M2QX');
  for (const bad of ['', null, 'K7M2Q', 'K7M2QXX', 'O0I1AB', '<b>K7M']) assert.equal(codeFrom(bad), null);
});
test('nicknames cannot carry markup, placeholders or control characters', () => {
  assert.equal(cleanName('<img src=x onerror=1>'), 'img src=x oner'); assert.equal(cleanName('  Siti   Aminah  '), 'Siti Aminah'); assert.equal(cleanName('{n}\u202e\u0000"\'&`'), 'n');
  for (const empty of ['', '   ', null, undefined, '<>']) assert.equal(cleanName(empty), 'Player'); assert.ok(cleanName('x'.repeat(99)).length <= 14); assert.ok(!/[<>&"']/.test(cleanName({ toString: () => '<script>' })));
});
test('one player adds the acid, another the alkali: the shared aura still neutralises', () => {
  const E = engine(), mine = makeTarget({ ions: ['Zn'] }), theirs = makeTarget({ ions: ['Zn'] }); E.apply(mine, { kind: 'acid', reagent: 'HCl', M: 1, aqueous: true });
  Object.assign(theirs, readChem(wire(packChem(mine)), ctx)); assert.deepEqual(theirs.acid.reagent, 'HCl'); assert.ok(Math.abs(E.pH(theirs) - E.pH(mine)) < 0.01);
  const out = E.apply(theirs, { kind: 'alkali', reagent: 'NaOH', M: 1, aqueous: true }); assert.equal(out.events.at(-1).family, 'neutralisation'); assert.equal(theirs.acid, null);
});
test('dry and wet states survive the trip', () => {
  const E = engine(), a = makeTarget({ dryCore: 'HCl' }), b = makeTarget({ dryCore: 'HCl' }); assert.equal(readChem(wire(packChem(a)), ctx).dryCore, 'HCl'); E.apply(a, { kind: 'water' }); Object.assign(b, readChem(wire(packChem(a)), ctx)); assert.equal(b.dryCore, null); assert.ok(b.wet > 0 && b.acid.reagent === 'HCl');
  const s = readChem(wire(packChem(makeTarget({ solid: 'CaCO3', shield: 40 }))), ctx); assert.equal(s.solid, 'CaCO3'); assert.equal(s.shield, 40);
});
test('good messages pass unchanged', () => {
  const s = packPlayer({ x: 1.234, y: 2, z: -3, yaw: 1, speed: 5, flags: FLAG.ground | FLAG.fight, hero: 2, hp: 0.5 }); assert.deepEqual(read({ t: 'p', s }, ctx), { t: 'p', s });
  assert.deepEqual(read({ t: 'b', o: 'ev', k: 'NaOH:excess', h: 1, f: 2 }, ctx), { t: 'b', o: 'ev', k: 'NaOH:excess', h: 1, f: 2 }); assert.equal(read({ t: 'h', i: 3, d: 38, c: packChem(makeTarget({ solid: 'Mg' })), s: 0, o: 0, r: 'metal_Mg_HCl' }, ctx).r, 'metal_Mg_HCl');
});
test('the golem start keeps the salt and never confuses it with the sender', () => {
  const m = read({ t: 'b', o: 'start', salt: 'ZnSO4', m: 0, hp: 900, ev: [], sh: 1 }, ctx); assert.equal(m.salt, 'ZnSO4'); assert.equal(m.f, undefined); assert.equal(read({ t: 'b', o: 'ask', salt: 0, f: 2 }, ctx).f, 2);
});
test('broken or hostile messages are dropped or trimmed', () => {
  const chem = packChem(makeTarget()); for (const m of [null, 5, 'x', [], {}, { t: 'constructor' }, { t: '__proto__' }, { t: 'zz' }, { t: 'p' }, { t: 'p', s: [1, 2, 3] }, { t: 'p', s: [NaN, 0, 0, 0, 0, 0, 0, 1] }, { t: 'p', s: ['1', 0, 0, 0, 0, 0, 0, 1] }, { t: 'p', s: [0, 0, 0, 0, 0, 0, 4, 1] }, { t: 'h', i: 21, d: 1, c: chem }, { t: 'h', i: -1, d: 1, c: chem }, { t: 'h', i: 1.5, d: 1, c: chem }, { t: 'c', n: 9 }, { t: 'a', k: 'n', o: [0, 0, 0], d: [0, 0, 1], c: 'red;x' }, { t: 'b', o: 'ev', k: '<b>' }, { t: 'b', o: 'start', salt: 'H2O' }]) assert.equal(read(m, ctx), null, JSON.stringify(m));
  assert.equal(read({ t: 'h', i: 1, d: 1e9, c: chem }, ctx).d, 600); assert.equal(read({ t: 'h', i: 1, d: 1, c: chem, r: 'nope' }, ctx).r, null); assert.deepEqual(readChem({ a: ['toString', 1, 1, 1], l: ['HCl', 1, 1, 1], s: 'gold' }, ctx), { wet: 0, hot: 0, acid: null, alkali: null, shield: 0, dry: null, solid: null, dryCore: null });
});
test('a newcomer gets players, enemies and a running golem fight', () => {
  const w = readWelcome(wire({ id: 2, players: [[0, 'Ana'], [1, '<i>Ben']], w: { at: [1, 2, 3, 0, 0, 1, 0, 1], e: [[[0, 1, 2, 0, 90, 0], packChem(makeTarget({ dryCore: 'HCl' }))], [[99, 0, 0, 0, 0, 0], {}]], raid: { salt: 'ZnSO4', m: 0, hp: 1440, ev: [['NaOH:few', 0], ['bad', 0]], sh: 1 } } }), ctx);
  assert.deepEqual(w.players, [[0, 'Ana'], [1, 'iBen']]); assert.equal(w.e.length, 1); assert.deepEqual(w.raid.ev, [['NaOH:few', 0]]); assert.equal(w.raid.hp, 1440); assert.equal(readWelcome({ id: 0 }, ctx), null);
});
