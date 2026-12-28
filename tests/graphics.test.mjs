import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { Cloth } from '../src/entities/cloth.js';
import { SkyClock, sunAt, rainAt, DAY } from '../src/world/sky.js';
import { Shape, ngon, star, rect, offset } from '../src/world/shapes.js';
import { CITY, ZONES, ENEMY_SPAWNS, CRYSTALS, SPAWN, rainShadow } from '../src/world/layout.js';
import { parseFormula } from '../src/chem/calc.js';

const area = (p) => p.reduce((s, [x, z], i) => { const [a, b] = p[(i + 1) % p.length]; return s + x * b - a * z; }, 0) / 2;
const cape = () => { const c = new Cloth(9, 12, (i, j) => [(i - 4) * 0.045, 1.1 - j * 0.08, -0.12]); c.lay((x, y, z, o) => { o[0] = x; o[1] = y; o[2] = z; }); return c; };
const pin = (c, x, y = 1.1, z = -0.12) => { for (let i = 0; i < c.cols; i++) c.pins.set([x + (i - 4) * 0.045, y, z], i * 3); };

test('cloth  hangs from its pins and never stretches past its length', () => {
  const c = cape(); for (let k = 0; k < 240; k++) { pin(c, k * 0.15); c.update(1 / 60, { wind: (x, y, z, o) => { o[0] = 3; }, ground: () => 0 }); }
  for (let k = 0; k < c.n; k++) { const t = (k % c.cols) * 3, a = k * 3, d = Math.hypot(c.p[a] - c.p[t], c.p[a + 1] - c.p[t + 1], c.p[a + 2] - c.p[t + 2]); assert.ok(d <= c.reach[k] * 1.12 + 1e-4, `point ${k}: ${d} > ${c.reach[k]}`); }
  for (let i = 0; i < c.cols; i++) assert.ok(Math.abs(c.p[i * 3] - c.pins[i * 3]) < 1e-5);
});
test('cloth  trails behind a runner and lifts in the wind', () => {
  const c = cape(), hem = (c.rows - 1) * c.cols * 3 + 12; pin(c, 0); for (let k = 0; k < 120; k++) c.update(1 / 60, { ground: () => -9 }); const rest = c.p[hem + 2], low = c.p[hem + 1];
  let z = -0.12; for (let k = 0; k < 90; k++) { z += 7 / 60; pin(c, 0, 1.1, z); c.update(1 / 60, { ground: () => -9 }); }
  assert.ok(z - c.p[hem + 2] > 0.35, 'trails behind'); assert.ok(c.p[hem + 1] > low + 0.08, 'lifts'); assert.ok(Math.abs(rest + 0.12) < 0.1, 'hangs straight at rest');
});
test('cloth  stays out of bodies, posts and the ground', () => {
  const c = cape(); pin(c, 0, 0.7); for (let k = 0; k < 200; k++) { pin(c, 0, 0.7); c.update(1 / 60, { wind: (x, y, z, o) => { o[2] = 6; }, balls: [0, 0.45, 0.1, 0.2], posts: [0.9, 0, 0.3, 5], ground: () => 0 }); }
  for (let k = c.cols; k < c.n; k++) { const a = k * 3; assert.ok(Math.hypot(c.p[a], c.p[a + 1] - 0.45, c.p[a + 2] - 0.1) > 0.18); assert.ok(c.p[a + 1] >= 0.02); }
});
test('cloth  survives a teleport and wet cloth lifts less', () => {
  const c = cape(); pin(c, 0); c.update(0.05, {}); pin(c, 400); c.update(0.05, {}); assert.ok(c.p.every(Number.isFinite)); assert.ok(Math.abs(c.p[(c.n - 5) * 3] - 400) < 1.2);
  const lift = (weight) => { const d = cape(); for (let k = 0; k < 150; k++) { pin(d, 0); d.update(1 / 60, { wind: (x, y, z, o) => { o[2] = -5; }, weight, ground: () => -9 }); } return -d.p[(d.n - 5) * 3 + 2]; }; assert.ok(lift(1) > lift(2) + 0.05);
});

test('sky  sun and moon stay above the ground when they give light', () => {
  let light = 0; for (let k = 0; k < 480; k++) { const s = sunAt(k / 480); light += s.day > 0.5; if (s.day > 0.3) assert.ok(s.sun[1] > 0); assert.ok(s.moon[1] > 0.3); assert.ok(Math.abs(Math.hypot(...s.sun) - 1) < 1e-9); } assert.ok(light / 480 > 0.52 && light / 480 < 0.62);
});
test('sky  a new game starts dry in daylight and gets a shower within ten minutes', () => {
  assert.equal(rainAt(0), 0); assert.equal(rainAt(149), 0); assert.ok([1, 2, 3].some((k) => rainAt(k * 150 + 60) === 1));
  const c = new SkyClock(); c.update(0.03); assert.ok(sunAt(c.t).day > 0.95); for (let k = 0; k < 400; k++) assert.ok(rainAt(k * 7.7) >= 0 && rainAt(k * 7.7) <= 1);
});
test('sky  settings fix the time and weather, and dry places stay dry', () => {
  const c = new SkyClock(); c.time = 'night'; c.weather = 'rain'; for (let k = 0; k < 200; k++) c.update(0.05); assert.ok(sunAt(c.t).day < 0.01); assert.equal(c.rain, 1); assert.ok(c.wet > 0.5);
  for (let k = 0; k < 200; k++) c.update(0.05, 1); assert.equal(c.rain, 0); c.weather = 'clear'; c.time = 'day'; for (let k = 0; k < 4000; k++) c.update(0.05); assert.equal(c.rain, 0); assert.equal(c.wet, 0); assert.ok(sunAt(c.t).day > 0.95);
});
test('sky  everyone in a room reads the same sky', () => { const a = new SkyClock(), b = new SkyClock(); a.sec = 5000; a.shared = b.shared = true; a.update(0.03); b.update(0.03); assert.ok(Math.abs(a.t - b.t) < 1 / DAY); });

test('shapes  every face looks outwards', () => {
  for (const poly of [ngon(4, 3), ngon(6, 2), ngon(8, 2.5, 0.2), star(8, 3, 2.4), rect(2, 3, 0.4)]) {
    assert.ok(area(poly) > 0); const s = new Shape().wall(poly, 0, 5, { floors: 2 }).ledge(poly, 5, [[0, 0], [0.3, 0.2], [0.3, 0.4], [0, 0.5]]).cap(poly, 5.5).spire(poly, 5.5, 4, { twist: 0.8 }).spire(poly, 5.5, 4, { bulge: 0.5 }).block(poly, 20, 21); assert.equal(s.nor.length, s.pos.length); assert.equal(s.uv.length / 2, s.count); assert.equal(s.pbr.length, s.pos.length);
    for (let t = 0; t < s.pos.length; t += 9) {
      const [a, b, c] = [0, 3, 6].map((k) => s.pos.slice(t + k, t + k + 3)), u = b.map((v, i) => v - a[i]), v = c.map((w, i) => w - a[i]), n = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]], l = Math.hypot(...n); if (l < 1e-5) continue;
      const g = s.nor.slice(t, t + 3); assert.ok((n[0] * g[0] + n[1] * g[1] + n[2] * g[2]) / l > 0.8, `triangle ${t / 9} is inside out`); assert.ok(Math.abs(Math.hypot(...g) - 1) < 1e-6);
    }
    // a spire's faces point away from its middle
    const m = new Shape().spire(poly, 0, 6, { twist: 0.8, steps: 10 }); for (let t = 0; t < m.pos.length; t += 9) { const x = (m.pos[t] + m.pos[t + 3] + m.pos[t + 6]) / 3, z = (m.pos[t + 2] + m.pos[t + 5] + m.pos[t + 8]) / 3; if (Math.hypot(x, z) > 0.1 && poly.length < 10) assert.ok(m.nor[t] * x + m.nor[t + 2] * z > -1e-6, 'spire face looks inwards'); }
  }
});
test('shapes  ledges stick out by the profile', () => { const p = rect(2, 2), q = offset(p, 0.5); assert.deepEqual(q.map((c) => c.map((v) => +Math.abs(v).toFixed(6))), [[2.5, 2.5], [2.5, 2.5], [2.5, 2.5], [2.5, 2.5]]); });

const town = JSON.parse(readFileSync(new URL('../data/city.json', import.meta.url), 'utf8'));
test('town  signs have a real formula, both languages and a colour', () => {
  assert.equal(new Set(town.signs.map((s) => s.id)).size, town.signs.length);
  for (const s of town.signs) { assert.ok(Object.keys(parseFormula(s.formula).atoms).length > 1, s.id); assert.ok(s.name.en && s.name.ms, s.id); assert.match(s.hex, /^#[0-9a-f]{6}$/i); }
});
test('town  element tiles have the right proton numbers, in order', () => {
  const Z = { H: 1, He: 2, Li: 3, C: 6, N: 7, O: 8, F: 9, Ne: 10, Na: 11, Mg: 12, Al: 13, Si: 14, P: 15, S: 16, Cl: 17, Ar: 18, K: 19, Ca: 20, Mn: 25, Fe: 26, Cu: 29, Zn: 30, Br: 35, Ag: 47, Sn: 50, I: 53, Ba: 56, Pb: 82 };
  assert.equal(town.elements.length, 16); town.elements.forEach((e, i, a) => { assert.equal(e.number, Z[e.symbol], e.symbol); if (i) assert.ok(e.number > a[i - 1].number); assert.match(e.hex, /^#[0-9a-f]{6}$/i); });
});
test('town  rain never falls where the lesson needs a dry place, and enemies stay out of town', () => {
  assert.equal(rainShadow(...SPAWN), 1); assert.equal(rainShadow(ZONES[3].x, ZONES[3].z), 1); assert.equal(rainShadow(CITY.x, CITY.z), 0); assert.equal(rainShadow(0, 58), 0);
  for (const e of [...ENEMY_SPAWNS, ...CRYSTALS]) { const [x, z] = Array.isArray(e) ? e.filter((v) => typeof v === 'number') : [e.x, e.z]; assert.ok(Math.hypot(x - CITY.x, z - CITY.z) > CITY.r, JSON.stringify(e)); }
});
