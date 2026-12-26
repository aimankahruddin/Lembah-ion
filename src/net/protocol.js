// Messages between players. Pure functions: nothing here touches the network, the page or the 3D world.
// Every incoming message is rebuilt field by field, because it comes from another person's browser.
const ABC = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'; // no I, O, 0 or 1
export const newCode = (n = 6) => [...crypto.getRandomValues(new Uint8Array(n))].map((b) => ABC[b % ABC.length]).join('');
export const okCode = (s) => /^[A-HJ-NP-Z2-9]{6}$/.test(s);
/** Accepts a typed code or a whole pasted invite link. */
export function codeFrom(text) { const s = String(text || '').trim(), m = /[?&]room=([A-Za-z0-9]{6})\b/.exec(s), c = (m ? m[1] : s.replace(/[\s-]/g, '')).toUpperCase(); return okCode(c) ? c : null; }
/** Nicknames are put into HTML, so anything that could be markup is dropped. */
export const cleanName = (s) => String(s ?? '').normalize('NFC').replace(/[\p{C}<>&"'`{}]/gu, '').replace(/\s+/g, ' ').trim().slice(0, 14).trim() || 'Player';

const num = (v, lo, hi) => (typeof v === 'number' && Number.isFinite(v) ? Math.min(hi, Math.max(lo, v)) : null);
const int = (v, lo, hi) => (Number.isInteger(v) && v >= lo && v <= hi ? v : null);
const hex = (v) => (/^#[0-9a-f]{6}$/i.test(v) ? v : null);
const all = (a) => (a.includes(null) ? null : a);
const vec = (v, r = 400) => (Array.isArray(v) && v.length === 3 ? all(v.map((x) => num(x, -r, r))) : null);
const r2 = (v) => Math.round(v * 100) / 100;

export const QUICK = 8; // number of quick messages
export const FLAG = { ground: 1, glide: 2, busy: 4, down: 8, fight: 16 };
export const ENEMY_STATE = ['idle', 'chase', 'windup', 'return'], DEAD = 9;
export const BOSS_STATE = ['idle', 'wind_slam', 'wind_rain', 'rec', 'stun'];

/** The changing part of an enemy's chemical state. */
export function packChem(c) {
  const sol = (a) => (a ? [a.reagent, r2(a.mol * 1000) / 1000, a.V, r2(a.ttl)] : 0);
  return { w: r2(c.wet), h: r2(c.hot), a: sol(c.acid), l: sol(c.alkali), d: c.dry ? [c.dry.reagent, c.dry.M, r2(c.dry.ttl ?? 1)] : 0, s: c.solid || 0, c: c.dryCore || 0, p: c.shield };
}
export function readChem(m, ctx) {
  if (!m || typeof m !== 'object') return null; const R = ctx.reagents, known = (id) => typeof id === 'string' && Object.hasOwn(R, id);
  const sol = (a, cls) => { if (!Array.isArray(a) || !known(a[0]) || R[a[0]].class !== cls) return null; const mol = num(a[1], 1e-6, 5), V = num(a[2], 1, 1e5), ttl = num(a[3], 0, 60); return mol && V && ttl !== null ? { reagent: a[0], mol, V, ttl } : null; };
  return {
    wet: num(m.w, 0, 60) ?? 0, hot: num(m.h, 0, 60) ?? 0, acid: sol(m.a, 'acid'), alkali: sol(m.l, 'alkali'), shield: num(m.p, 0, 100) ?? 0,
    dry: Array.isArray(m.d) && known(m.d[0]) ? { reagent: m.d[0], M: num(m.d[1], 0.001, 20) ?? 1, ttl: num(m.d[2], 0, 60) ?? 1 } : null,
    solid: ctx.solids.has(m.s) ? m.s : null, dryCore: known(m.c) ? m.c : null,
  };
}

/** Player state: [x, y, z, yaw, speed, flags, hero, hp 0..1] */
export const packPlayer = (p) => [r2(p.x), r2(p.y), r2(p.z), r2(p.yaw), r2(p.speed), p.flags, p.hero, r2(p.hp)];
const player = (s) => (Array.isArray(s) && s.length === 8 ? all([num(s[0], -400, 400), num(s[1], -60, 400), num(s[2], -400, 400), num(s[3], -1e4, 1e4), num(s[4], 0, 40), int(s[5], 0, 31), int(s[6], 0, 3), num(s[7], 0, 1)]) : null);
const enemyRow = (s, n) => (Array.isArray(s) && s.length === 6 ? all([int(s[0], 0, n - 1), num(s[1], -400, 400), num(s[2], -400, 400), num(s[3], -1e4, 1e4), num(s[4], -999, 5000), int(s[5], 0, 9)]) : null);
const bossRow = (s) => (Array.isArray(s) && s.length === 6 ? all([num(s[0], -400, 400), num(s[1], -400, 400), num(s[2], -1e4, 1e4), num(s[3], 0, 1e5), int(s[4], 0, BOSS_STATE.length - 1), int(s[5], 0, 1)]) : null);
const list = (a, max, fn) => (Array.isArray(a) ? a.slice(0, max).map(fn).filter(Boolean) : []);
const pair = (x) => { const id = int(x?.[0], 0, 3); return id === null ? null : [id, cleanName(x[1])]; };

const READ = {
  p: (m) => { const s = player(m.s); return s && { s }; },
  w: (m, c) => ({ p: list(m.p, 4, (x) => { const id = int(x?.[0], 0, 3), s = player(x?.[1]); return id !== null && s ? [id, s] : null; }), e: list(m.e, c.enemies, (x) => enemyRow(x, c.enemies)), b: bossRow(m.b) }),
  join: (m) => { const x = pair([m.id, m.n]); return x && { id: x[0], n: x[1] }; },
  left: (m) => { const id = int(m.id, 0, 3); return id === null ? null : { id }; },
  bye: () => ({}),
  // the look of an attack: no damage in it
  a: (m) => { const o = vec(m.o), d = vec(m.d), c = hex(m.c); return o && d && c && ['n', 'e', 'q'].includes(m.k) ? { k: m.k, o, d, c, r: num(m.r, 0, 15) ?? 3, q: m.q ? 1 : 0, w: ['water', 'heat', 'ions'].includes(m.w) ? m.w : 'ions' } : null; },
  // a hit on an enemy, already worked out by the attacker's own Reaction Engine
  h: (m, c) => {
    const i = int(m.i, 0, c.enemies - 1), d = num(m.d, 0, 600), chem = readChem(m.c, c); if (i === null || d === null || !chem) return null;
    return { i, d, c: chem, raw: m.c, s: Array.isArray(m.s) && hex(m.s[1]) ? [num(m.s[0], 0, 12) ?? 0, m.s[1]] : null, o: m.o && c.reagents[m.o.src] ? { dps: num(m.o.dps, 0, 20) ?? 0, time: num(m.o.time, 0, 20) ?? 0, src: m.o.src } : null, r: c.reactions.has(m.r) ? m.r : null };
  },
  k: (m, c) => { const i = int(m.i, 0, c.enemies - 1); return i === null ? null : { i }; },
  u: (m) => { const d = num(m.d, 0, 60), x = num(m.x, -400, 400), z = num(m.z, -400, 400); return d === null || x === null || z === null ? null : { d, x, z }; },
  g: (m) => { const x = num(m.x, -400, 400), z = num(m.z, -400, 400); return x === null || z === null ? null : { x, z, h: num(m.h, 0, 40) ?? 0, w: num(m.w, 0, 40) ?? 0 }; },
  c: (m) => { const n = int(m.n, 1, QUICK); return n && { n }; },
  // golem fight
  b: (m, c) => {
    switch (m.o) {
      case 'ask': return { o: 'ask', salt: c.salts.has(m.salt) ? m.salt : null }; // f is always the sender
      case 'start': return c.salts.has(m.salt) ? { o: 'start', salt: m.salt, m: m.m ? 1 : 0, hp: num(m.hp, 100, 1e4) ?? 900, ev: list(m.ev, 20, (x) => (c.tests.has(x?.[0]) ? [x[0], x[1] ? 1 : 0] : null)), sh: m.sh === 0 ? 0 : 1 } : null;
      case 'ev': return c.tests.has(m.k) ? { o: 'ev', k: m.k, h: m.h ? 1 : 0 } : null;
      case 'hit': { const d = num(m.d, 0, 600); return d === null ? null : { o: 'hit', d }; }
      case 'rock': return { o: 'rock', r: list(m.r, 24, (x) => (Array.isArray(x) && x.length === 3 ? all([num(x[0], -400, 400), num(x[1], -400, 400), num(x[2], 0, 6)]) : null)) };
      case 'ok': case 'no': case 'slam': case 'dead': case 'end': return { o: m.o };
      default: return null;
    }
  },
};
/** Returns a clean copy of a message, or null when it makes no sense. */
export function read(m, ctx) { if (!m || typeof m !== 'object' || !Object.hasOwn(READ, m.t)) return null; const out = READ[m.t](m, ctx); if (!out) return null; out.t = m.t; const f = int(m.f, 0, 3); if (f !== null) out.f = f; return out; }
export const readWelcome = (m, ctx) => {
  const id = int(m.id, 1, 3); if (id === null) return null; const w = m.w || {};
  return { id, players: list(m.players, 4, pair), e: list(w.e, ctx.enemies, (x) => { const r = enemyRow(x?.[0], ctx.enemies), c = readChem(x?.[1], ctx); return r && c ? [r, c] : null; }), raid: w.raid ? read({ ...w.raid, t: 'b', o: 'start' }, ctx) : null, at: player(w.at) };
};
/** What a message may refer to, taken from the game data. */
export const context = (data, salts, enemies) => ({
  reagents: data.reagents, enemies, salts: new Set(salts), reactions: new Set(data.reactions.reactions.map((r) => r.id)),
  solids: new Set(data.reactions.reactions.flatMap((r) => [...(r.trigger?.needs || []).filter((n) => n.startsWith('solid:')).map((n) => n.slice(6)), r.effect?.becomes]).filter(Boolean)),
  tests: new Set([...['NaOH', 'NH3'].flatMap((r) => [`${r}:few`, `${r}:excess`]), ...Object.keys(data.qa.confirmatory), ...Object.values(data.qa.anions).map((a) => a.pillar)]),
});
