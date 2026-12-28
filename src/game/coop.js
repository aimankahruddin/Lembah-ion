// Playing together. The host's browser runs the enemies and the golem; every player runs their own hero, chemistry and learning record.
// Attackers work out their own reactions and send the result, so an aura from one player can react with a hit from another.
import { THREE, dist2 } from '../world/util3d.js';
import { PLACES } from '../world/layout.js';
import { Friend, COLORS } from '../entities/friend.js';
import { Link, canConnect } from '../net/link.js';
import { SITE, MAX_PLAYERS } from '../net/config.js';
import { read, readWelcome, context, packChem, packPlayer, newCode, okCode, cleanName, FLAG, ENEMY_STATE, BOSS_STATE, DEAD } from '../net/protocol.js';
import { bus } from '../core/bus.js';
import { sound } from '../core/audio.js';
import { T } from '../core/i18n.js';

const STEP = 0.08, ARENA = 58, KEEP = 'lembah-ion.room', now = () => performance.now(), sleep = (ms) => new Promise((r) => { setTimeout(r, ms); });
const store = (v) => { try { if (v) sessionStorage.setItem(KEEP, v); else sessionStorage.removeItem(KEEP); } catch { /* storage blocked */ } };
const v3 = (a) => new THREE.Vector3(...a);

export class Coop {
  constructor(game) {
    this.g = game; this.friends = new Map(); this.state = 'off'; this.error = null; this.code = null; this.raid = null; this.acc = 0; this.ctx = context(game.data, game.qa.salts.map((s) => s.formula), game.enemies.length); this.meTarget = { me: true, pos: game.player.pos };
    this.link = new Link({ hello: (id) => this.hello(id), peer: (id, name) => this.arrive(id, name), msg: (id, m) => this.receive(id, m), left: (id) => this.depart(id), lost: () => this.lost() });
    game.boss.onAct = (o, r) => { if (this.hosting && this.raid) { if (o === 'dead') this.raid.done = true; this.link.all({ t: 'b', o, r: r?.map((x) => x.map((n) => Math.round(n * 100) / 100)) }); } };
    let p = null; try { p = new URL(location.href).searchParams.get('room')?.toUpperCase(); } catch { /* no address */ } this.invite = okCode(p) ? p : null; try { const s = sessionStorage.getItem(KEEP); this.mine = okCode(s) ? s : null; } catch { this.mine = null; } if (this.mine && this.invite && this.mine !== this.invite) this.mine = null;
    document.addEventListener('visibilitychange', () => this.background()); addEventListener('pagehide', () => { if (this.on) { this.link.shut(); this.state = 'off'; } });
  }
  get on() { return this.state === 'on'; }
  get hosting() { return this.on && this.link.isHost; }
  /** True in somebody else's world. */
  get guest() { return this.on && !this.link.isHost; }
  get supported() { return canConnect(); }
  get nick() { return this.g.progress.s.settings.nick || ''; }
  set nick(v) { this.g.progress.s.settings.nick = v ? cleanName(v) : ''; this.g.progress.save(); }
  get name() { return this.nick || 'Player'; }
  get count() { return this.friends.size + 1; }
  get url() { const web = /^https?:$/.test(location.protocol) && !globalThis.claude ? location.origin + location.pathname : SITE; return web ? `${web}?room=${this.code}` : null; }
  set(state, error = null) { this.state = state; this.error = error; bus.emit('room', { state }); this.background(); }
  address(code) { try { const u = new URL(location.href); if (code) u.searchParams.set('room', code); else u.searchParams.delete('room'); history.replaceState(null, '', u); } catch { /* file or sandbox */ } }

  /* ---------- opening and closing a room ---------- */
  async create(code = null) {
    if (!this.supported) return this.set('off', 'unsupported'); this.quiet(); this.set('wait');
    for (let i = 0; ; i++) {
      const c = code || newCode();
      try { await this.link.host(c); this.code = c; break; } catch (e) { if (e === 'cancel') return; if (e === 'taken' && i < 5) { if (code) await sleep(1500); if (this.state !== 'wait') return; continue; } return this.set('off', e === 'taken' ? 'net' : e); }
    }
    this.mine = this.code; store(this.code); this.address(this.code); this.set('on'); if (!this.g.playing) this.g.start();
  }
  async join(code) {
    if (!this.supported) return this.set('off', 'unsupported'); this.quiet(); this.set('wait');
    try { const w = await this.link.join(code, this.name); this.code = code; this.mine = null; store(null); this.address(code); this.settle(w); } catch (e) { if (e !== 'cancel') this.set('off', ['gone', 'path', 'net', 'full', 'ver'].includes(e) ? e : 'net'); }
  }
  /** Leaves whatever is running before a room starts. */
  quiet() { const g = this.g; if (this.on) this.leave(); if (g.fight) g.qaFight.leave(); this.link.shut(); this.invite = null; }
  cancel() { this.link.shut(); this.set('off'); }
  leave() {
    if (this.state === 'off') return; const host = this.hosting; if (host) this.link.all({ t: 'bye' }); const L = this.link; if (host) { const P = L.P; L.P = null; L.shut(); setTimeout(() => P?.destroy(), 400); } else L.shut(); // let the goodbye out first
    store(null); this.mine = null; this.address(null); this.alone(host); this.set('off');
  }
  /** Back to a private world. */
  alone(wasHost) {
    const g = this.g; g.quick?.toggle(false); for (const f of this.friends.values()) { g.labels.drop(f); f.remove(); } this.friends.clear(); this.raid = null;
    if (!wasHost) for (const e of g.enemies) { e.net = null; if (e.state === 'windup') e.state = 'idle'; if (e.dead) e.back = 6; }
    g.boss.net = null; if (g.boss.active) { g.boss.timer = 2; if (!wasHost) g.boss.state = 'idle'; if (!g.fight) g.boss.stop(); }
  }
  async lost() {
    this.alone(false); this.set('retry'); this.g.hud.note(T('co.lost'), 'bad');
    for (let i = 0; i < 9 && this.state === 'retry'; i++) { await sleep(i ? 3000 : 800); if (this.state !== 'retry') return; try { const w = await this.link.join(this.code, this.name); this.settle(w, true); this.g.hud.note(T('co.back'), 'good'); return; } catch (e) { if (e === 'cancel') return; } }
    if (this.state === 'retry') this.closed();
  }
  closed() { this.link.shut(); this.alone(false); this.address(null); this.set('off'); this.g.hud.note(T('co.hostLeft'), 'bad'); }

  /** Host: what a newcomer needs to see the same world. */
  hello() {
    const g = this.g, R = this.raid;
    return { players: [[0, this.name], ...[...this.friends.values()].map((f) => [f.id, f.name])], w: { at: this.self(), e: g.enemies.map((e, i) => [this.row(e, i), packChem(e.chem)]), raid: R && !R.done ? { salt: R.s.formula, m: R.m, hp: g.boss.maxHp, ev: [...R.ev], sh: g.boss.shielded ? 1 : 0 } : null } };
  }
  /** Guest: step into the host's world. */
  settle(raw, again) {
    const g = this.g, w = readWelcome(raw, this.ctx); if (!w) { this.link.shut(); return this.set('off', 'ver'); }
    this.set('on'); for (const [id, n] of w.players) if (id !== w.id) this.add(id, n);
    for (const [r, c] of w.e) { const e = g.enemies[r[0]]; this.enemyRow(r, true); Object.assign(e.chem, c); if (c.solid === 'CuO') e.recolor('#2b2b30'); if (e.net) e.pos.set(r[1], 0, r[2]); }
    if (!g.playing) g.start(); if (w.at) { this.friends.get(0)?.set(w.at); if (!again) this.beside(w.at[0], w.at[2]); } if (w.raid) this.raidStart(w.raid, null);
    if (g.ui.name === 'friends') g.ui.close(); if (!again) g.hud.banner(T('co.title'), T('co.inRoom', { n: this.friends.get(0)?.name || '' }));
  }
  add(id, name) { this.friends.get(id)?.remove(); const f = new Friend(id, name, this.g.scene); this.friends.set(id, f); return f; }
  arrive(id, name) { this.add(id, name); this.link.all({ t: 'join', id, n: name }, id); this.news('co.joined', name); }
  depart(id) { const f = this.friends.get(id); if (!f) return; this.g.labels.drop(f); f.remove(); this.friends.delete(id); if (this.link.isHost) this.link.all({ t: 'left', id }); this.news('co.left', f.name); }
  news(key, n) { this.g.hud.note(T(key, { n })); sound.play('ui'); bus.emit('room', {}); }
  beside(x, z) { const g = this.g, a = Math.random() * 6.28; g.player.teleport(x + Math.cos(a) * 2, z + Math.sin(a) * 2); g.camera.first = true; g.vfx.play('ions', { x: g.player.pos.x, y: g.player.pos.y + 1, z: g.player.pos.z }, COLORS[this.link.me]); }
  visit(id) { const f = this.friends.get(id), g = this.g; if (!f?.seen || g.dead) return; if (g.fight && dist2(f.to.x, f.to.z, ...PLACES.arena) > ARENA) g.qaFight.leave(); this.beside(f.to.x, f.to.z); sound.play('unlock'); }

  /* ---------- sending ---------- */
  self() { const g = this.g, p = g.player; return packPlayer({ x: p.pos.x, y: p.pos.y, z: p.pos.z, yaw: p.yaw % 6.2832, speed: p.speed || 0, hero: p.active, hp: Math.max(0, p.hp / p.maxHp), flags: (p.grounded || p.swimming ? FLAG.ground : 0) | (p.gliding ? FLAG.glide : 0) | (g.ui.open ? FLAG.busy : 0) | (g.dead ? FLAG.down : 0) | (g.fight ? FLAG.fight : 0) }); }
  row(e, i) { const r = (v) => Math.round(v * 100) / 100; return [i, r(e.pos.x), r(e.pos.z), r(e.yaw % 6.2832), Math.round(e.hp * 10) / 10, e.dead ? DEAD : Math.max(0, ENEMY_STATE.indexOf(e.state))]; }
  world() {
    const g = this.g, b = g.boss, F = [...this.friends.values()].filter((f) => f.seen), r = (v) => Math.round(v * 100) / 100, e = [];
    g.enemies.forEach((x, i) => { if (F.some((f) => dist2(x.pos.x, x.pos.z, f.to.x, f.to.z) < 85)) e.push(this.row(x, i)); });
    return { t: 'w', p: [[0, this.self()], ...F.map((f) => [f.id, packPlayer({ x: f.to.x, y: f.to.y, z: f.to.z, yaw: f.toYaw, speed: f.speed, flags: f.flags, hero: f.hero, hp: f.hp })])], e, b: this.raid && b.active && !b.dying ? [r(b.pos.x), r(b.pos.z), r(b.yaw % 6.2832), Math.round(b.hp), Math.max(0, BOSS_STATE.indexOf(b.state)), b.shielded ? 1 : 0] : 0 };
  }
  act(m) { if (this.on && this.friends.size) { const r = (a) => a.map((v) => Math.round(v * 100) / 100); this.link.all({ t: 'a', ...m, o: r(m.o), d: r(m.d) }); } }
  gift(at, h, w) { if (this.on) this.link.all({ t: 'g', x: at.x, z: at.z, h, w }); }
  /** Shares what one of my hits did to an enemy. */
  hit(e, d, { ev, out, src } = {}) { if (this.on) { e.hitAt = now(); this.link.all({ t: 'h', i: e.index, d, c: packChem(e.chem), s: out?.snare ? [out.snare, ev?.effect.color || '#ffffff'] : 0, o: out?.dot ? { ...out.dot, src } : 0, r: ev?.id || 0 }); } }
  killed(e) { if (this.hosting) this.link.all({ t: 'k', i: e.index }); }
  /** An enemy bit somebody: me, or a friend on another screen. */
  bite(e, who) { if (who.me) this.g.hurtPlayer(e.dmg, e.pos); else this.link.send(who.id, { t: 'u', d: e.dmg, x: e.pos.x, z: e.pos.z }); }
  op(m) { if (!this.on || !this.raid) return; if (m.o === 'ev') this.raid.ev.set(m.k, m.h); if (m.o === 'hit' && this.hosting) return; this.link.all({ t: 'b', ...m }); }
  chat(n) { if (!this.on) return; this.link.all({ t: 'c', n }); this.g.hud.note(`<b>${this.name}</b> ${T(`co.q${n}`)}`); }

  /* ---------- receiving ---------- */
  receive(from, raw) {
    const m = read(raw, this.ctx); if (!m) return; const host = this.hosting, id = host ? from : m.f ?? 0, f = this.friends.get(id), g = this.g;
    if (host && 'ahgcb'.includes(m.t) && !(m.t === 'b' && (m.o === 'ask' || m.o === 'hit'))) { if (m.t !== 'b' || ['ev', 'ok', 'no'].includes(m.o)) this.link.all({ ...(raw.t === 'h' ? { ...m, c: m.raw, raw: undefined } : m), f: from }, from); }
    if (!f && m.t !== 'join' && m.t !== 'bye') return;
    switch (m.t) {
      case 'p': if (host) this.place(f, m.s); break;
      case 'w': if (!host) { for (const [k, s] of m.p) if (k !== this.link.me) { const q = this.friends.get(k); if (q) this.place(q, s); } for (const r of m.e) this.enemyRow(r); if (m.b) this.bossRow(m.b); } break;
      case 'join': if (!host && m.id !== this.link.me) { this.add(m.id, m.n); this.news('co.joined', m.n); } break;
      case 'left': if (!host) this.depart(m.id); break;
      case 'bye': if (!host) this.closed(); break;
      case 'a': this.show(f, m); break;
      case 'h': this.struck(m); break;
      case 'k': if (!host) { const e = g.enemies[m.i]; if (!e.dead) g.kill(e); } break;
      case 'u': if (!host) g.hurtPlayer(m.d, m); break;
      case 'g': if (dist2(m.x, m.z, g.player.pos.x, g.player.pos.z) < 7 && !g.dead) { const p = g.player; g.heal(m.h); p.hydration = Math.min(p.maxHydration, p.hydration + m.w); if (g.time - (this.gifted || -9) > 5) g.hud.note(T('co.water', { n: f.name }), 'good'); this.gifted = g.time; } break;
      case 'c': g.hud.note(`<b style="color:${f.color};-webkit-text-stroke:.6px #1f2a29">&#9679;</b> <b>${f.name}</b> ${T(`co.q${m.n}`)}`); if (f.seen) g.labels.float({ x: f.pos.x, y: f.pos.y + 2.5, z: f.pos.z }, T(`co.q${m.n}`), { cls: 'dmg eq', life: 3.4, up: 0.4 }); sound.play('ui'); break;
      case 'b': this.raidOp(m, f, host, from); break;
      default: break;
    }
  }
  place(f, s) { f.set(s); if (f.swapped && this.near(f, 60)) this.g.vfx.play('ions', { x: f.pos.x, y: f.pos.y + 1, z: f.pos.z }, f.color); }
  near(o, r) { const p = this.g.player.pos; return dist2(o.pos.x, o.pos.z, p.x, p.z) < r; }
  enemyRow([i, x, z, yaw, hp, st], first) {
    const g = this.g, e = g.enemies[i]; if (st === DEAD) { if (first) { e.dead = e.gone = true; e.root.visible = false; g.labels.drop(e); } else if (!e.dead) g.kill(e); e.deadAt = first ? -9999 : e.deadAt; return; }
    if (first) e.revive(); else if (e.dead) { if (now() - e.deadAt < 1500) return; e.revive(); } // the host may not have heard about my last hit yet
    const fresh = !e.net; e.net = { x, z, yaw, state: ENEMY_STATE[st] || 'idle' }; if (fresh) e.pos.set(x, 0, z); if (first || now() - (e.hitAt || -9999) > 600 || hp < e.hp) e.hp = hp;
  }
  /** A friend's hit. The host's copy of the health bar is the real one. */
  struck(m) {
    const g = this.g, e = g.enemies[m.i]; if (e.dead) return; Object.assign(e.chem, m.c); e.hurt(m.d); const at = { x: e.pos.x, y: e.pos.y + e.h * 0.8, z: e.pos.z }, close = this.near(e, 45); if (close) g.labels.float(at, String(Math.round(m.d)), { color: '#d5e4e2', size: 17 });
    if (m.o && this.hosting) { e.dots = e.dots.filter((x) => x.src !== m.o.src); e.dots.push({ ...m.o }); }
    const rx = m.r && g.engine.byId[m.r]; if (rx) { if (rx.effect.type === 'transform') e.recolor('#2b2b30'); if (close) { g.vfx.play(rx.effect.vfx, { x: e.pos.x, y: e.pos.y + e.h * 0.5, z: e.pos.z }, rx.effect.color); if (rx.balanced_equation) g.labels.equation({ ...at, y: at.y + 0.4 }, rx.balanced_equation); } }
    if (m.s) e.freeze(m.s[0], m.s[1]); if (e.dead && this.hosting) g.kill(e);
  }
  /** Draws a friend's attack. Damage arrives separately. */
  show(f, m) {
    const g = this.g, C = g.combat, at = v3(m.o); if (!f.seen || !this.near(f, 70)) return; f.model.attack(m.k === 'n' ? 1 + (this.alt = !this.alt) : 3); if (m.k === 'n' && /acid|alkali/.test(f.model.h.role)) f.model.tint(m.q ? m.c : f.model.tinted || f.model.h.accent, m.q ? 1 : 0.12); g.world.rain.hit(at, 0);
    if (m.k === 'n') g.vfx.shoot(at, v3(m.d), { color: m.c, speed: 30, range: 24, size: m.q ? 1 : 0.7, trail: m.q ? 'glow' : 'soft', onStep: (q) => { if (!C.touching(q) && q.y > g.world.heightAt(q.x, q.z) && !g.world.solidAt(q.x, q.y, q.z)) return false; g.vfx.play('dry', q, m.c); return true; } });
    else if (m.k === 'q') { g.vfx.ring(at, 11, m.c, 0.8); C.storms.push({ at, r: m.r, n: 3, t: 0.05, col: m.c, look: m.w, show: true }); } else if (m.w === 'water') C.pour(at, m.r, m.c); else {
      const to = v3(m.d), dir = to.clone().sub(at); dir.y += 0.6; const len = dir.length(), from = at.clone();
      g.vfx.shoot(at, dir, { color: m.c, speed: 24, range: len, size: 1.6, onStep: (q) => { if (q.distanceTo(from) < len - 1) return false; g.vfx.ring(to, m.r * 1.1, m.c, 0.5); g.vfx.play(m.q ? m.w : 'dry', { x: to.x, y: to.y + 0.7, z: to.z }, m.w === 'ions' ? m.c : undefined); return true; } });
    }
  }

  /* ---------- the golem, shared by the room ---------- */
  askRaid(salt) { if (this.raid) return; if (this.hosting) this.openRaid(salt); else this.link.all({ t: 'b', o: 'ask', salt: salt || 0 }); }
  openRaid(salt, by = null) { if (this.raid) return; const g = this.g, s = g.qaFight.choose(salt), m = { t: 'b', o: 'start', salt: s.formula, m: salt ? 1 : 0, hp: Math.round(900 * (1 + 0.6 * (this.count - 1))), ev: [], sh: 1 }; this.link.all(m); this.raidStart(m, by); }
  raidStart(m, by) {
    const g = this.g, s = g.qa.find(m.salt); this.raid = { m: m.m, ev: new Map(m.ev), s, done: false, empty: 0 }; g.qaFight.wake(s, m.hp); if (this.guest) g.boss.net = { x: g.boss.pos.x, z: g.boss.pos.z, yaw: 0, state: 'idle' }; if (!m.sh) { g.boss.shielded = false; g.boss.shield.visible = false; }
    if (this.inArena()) this.raidEnter(); else { g.boss.mute = true; if (by || this.guest) g.hud.note(T('co.golem')); }
  }
  inArena() { return this.g.playing && dist2(this.g.player.pos.x, this.g.player.pos.z, ...PLACES.arena) < ARENA; }
  raidEnter() { const g = this.g, R = this.raid; g.qaFight.enter(R.s, !!R.m); for (const [k, h] of R.ev) g.qaFight.test(k, !!h, null, true); if (!g.boss.shielded) g.qaFight.late(); }
  raidOp(m, f, host, from) {
    const g = this.g, R = this.raid, Q = g.qaFight;
    if (m.o === 'ask') { if (host) this.openRaid(m.salt, f); return; } if (m.o === 'start') { if (!host && !R) this.raidStart(m, this.friends.get(0)); return; } if (!R) return;
    switch (m.o) {
      case 'ev': R.ev.set(m.k, m.h); Q.mateTest(m.k, !!m.h, f); break;
      case 'ok': if (g.fight) Q.solved(f); else g.boss.breakShield(); break;
      case 'no': if (host) g.boss.counter(); Q.mateWrong(); break;
      case 'hit': if (host && !g.boss.shielded) g.boss.hurt(m.d); break;
      case 'slam': if (!host) g.boss.slam(); break;
      case 'rock': if (!host) g.boss.dropRocks(m.r); break;
      case 'dead': if (!host) { R.done = true; g.boss.die(); } break;
      case 'end': if (!host) this.raidEnd(); break;
      default: break;
    }
  }
  bossRow([x, z, yaw, hp, st, sh]) { const b = this.g.boss; if (!this.raid || !b.active || b.dying) return; b.net = { x, z, yaw, state: BOSS_STATE[st] }; b.hp = hp; if (!sh && b.shielded) { b.shielded = false; b.shield.visible = false; } }
  raidEnd() { this.raid = null; const g = this.g; if (g.fight) g.qaFight.leave(); else g.boss.stop(); }
  raidOver() { this.raid = null; }

  /* ---------- every frame ---------- */
  /** Everyone the enemies may chase. */
  targets() { const g = this.g; if (!this.on) return [this.meTarget]; const t = []; if (g.playing && !g.ui.open && !g.dead) t.push(this.meTarget); for (const f of this.friends.values()) if (f.target) t.push(f); return t; }
  /** Host: is this enemy near any friend? */
  watched(e, r) { if (this.hosting) for (const f of this.friends.values()) if (f.seen && dist2(e.pos.x, e.pos.z, f.to.x, f.to.z) < r) return true; return false; }
  clear(x, z, r) { for (const f of this.friends.values()) if (f.seen && dist2(x, z, f.to.x, f.to.z) < r) return false; return true; }
  update(dt) {
    if (!this.on) return; const g = this.g;
    for (const f of this.friends.values()) { const near = this.near(f, 90); f.update(dt, near, this.near(f, 26)); g.labels.plate(f, { show: f.seen && near && !f.has('down'), name: `<span class="mate" style="--c:${f.color}">${f.name}</span>`, hp: f.hp < 1 ? f.hp : null, shield: 0, auras: f.has('busy') ? `<span style="--c:#5d6a67">${T('co.reading')}</span>` : '', y: 2.15 }); }
    const R = this.raid; if (R && !R.done) {
      if (!g.fight && this.inArena()) this.raidEnter(); g.boss.mute = !g.fight;
      if (this.hosting) { const any = g.fight || !this.clear(...PLACES.arena, 62); R.empty = any ? 0 : R.empty + dt; if (R.empty > 8) { this.link.all({ t: 'b', o: 'end' }); this.raidEnd(); } }
    }
    this.acc += dt; if (this.acc >= STEP) { this.acc = 0; this.link.all(this.hosting ? this.world() : { t: 'p', s: this.self() }); }
  }
  /** Browsers stop drawing hidden tabs. A small worker keeps the shared world moving for the others. */
  background() {
    const want = this.on && document.hidden; if (want === !!this.tick) return; if (!want) { this.tick.terminate?.(); clearInterval(this.tick.id); this.tick = null; return; }
    const step = () => { if (this.g.playing && document.hidden) { this.g.play(0.05); this.g.play(0.05); this.g.input.endFrame(); } };
    try { this.tick = new Worker(URL.createObjectURL(new Blob(['setInterval(() => postMessage(0), 100)'], { type: 'text/javascript' }))); this.tick.onmessage = step; } catch { this.tick = { id: setInterval(step, 100) }; }
  }
}
export { COLORS, MAX_PLAYERS };
