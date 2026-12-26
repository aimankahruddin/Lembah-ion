// Party combat: normal attack, E (tap or hold), Q. Every action sends one structured payload to the Reaction Engine.
import { THREE, dist2 } from '../world/util3d.js';
import { bus } from '../core/bus.js';
import { sound } from '../core/audio.js';
import { T, L } from '../core/i18n.js';
import { chem } from '../ui/format.js';
import { solutionPH } from '../chem/calc.js';

export const HOLD = 0.45;
const ACID = ['HCl', 'H2SO4', 'HNO3', 'CH3COOH'], ALKALI = ['NaOH', 'KOH', 'NH3'];
const E_CD = [5, 4, 3, 4], Q_CD = 12, COST = { normal: 1, skill: 3, burst: 5 };
const v = new THREE.Vector3(), w = new THREE.Vector3();

export class Combat {
  constructor(game) {
    this.g = game; this.stance = { acid: 0, alkali: 0 }; this.energy = 0; this.atk = 0; this.target = null; this.storms = [];
    this.cd = E_CD.map((e) => ({ e: 0, eMax: e, q: 0 })); this.dryHits = 0; this.wispHits = 0;
  }
  role() { return this.g.player.hero.role; }
  reagent(role = this.role()) { return role === 'acid' ? ACID[this.stance.acid] : role === 'alkali' ? ALKALI[this.stance.alkali] : null; }
  color(role = this.role()) { const r = this.reagent(role); return r ? this.g.data.reagents[r].color : role === 'hydro' ? '#58c9f5' : '#ff8a2a'; }
  cycle() {
    const role = this.role(); if (role !== 'acid' && role !== 'alkali') return this.g.hud.note(T('stance.none'));
    const list = role === 'acid' ? ACID : ALKALI; this.stance[role] = (this.stance[role] + 1) % list.length; sound.play('swap'); this.g.hud.stance(); this.g.player.model.tint?.(this.color());
    bus.emit('stance', { role, reagent: this.reagent() });
  }
  stanceInfo() {
    const role = this.role(), wet = this.g.player.hydration >= 1, r = this.reagent();
    if (!r) return { kind: T(`role.${role}`), formula: role === 'hydro' ? chem('H2O(l)') : T('stance.heat'), desc: T(`stance.${role}How`) };
    const g = this.g.data.reagents[r];
    return { kind: L(g.name), formula: chem(wet ? `${r}(aq)` : g.dry.formula), dry: !wet, desc: wet ? T('stance.sol', { s: T(g.strength === 'weak' ? 'stance.weak' : g.basicity > 1 ? 'stance.diprotic' : 'stance.strong'), p: solutionPH(g, 1).toFixed(1) }) : T('stance.dry') };
  }
  slotText(i) { return ['H₂O', chem(this.reagent('acid')), chem(this.reagent('alkali')), T('stance.heat')][i]; }

  /** Everything that can be hit right now. */
  *targets() { const g = this.g; for (const e of g.enemies) if (!e.dead) yield e; if (g.boss.active && !g.boss.dying) yield g.boss; for (const t of g.world.targets) yield t; }
  /** Soft lock-on: best score of angle to the camera and distance. */
  aim() {
    const g = this.g, p = g.player.pos, sin = -Math.sin(g.camera.yaw), cos = -Math.cos(g.camera.yaw); let best = null, bs = 1e9;
    for (const t of this.targets()) {
      const dx = t.pos.x - p.x, dz = t.pos.z - p.z, d = Math.hypot(dx, dz) - (t.radius || 1); if (d > 21 || Math.abs(t.pos.y - p.y) > 11) continue;
      const a = Math.abs(Math.atan2(dx * cos - dz * sin, dx * sin + dz * cos)); if (a > 0.62 && d > 3.4) continue;
      const s = d * 0.55 + a * 15 + (t.kind === 'totem' || t.kind === 'lantern' || t.kind === 'ore' ? 3.5 : 0); if (s < bs) { bs = s; best = t; }
    }
    return best;
  }
  center(t, out) { return out.set(t.pos.x, t.pos.y + (t.h || 1.4) * (t.kind === 'boss' ? 0.55 : 0.5), t.pos.z); }
  /** Where a skill lands: on the target, else ahead of the player. */
  landing(range = 7) { const g = this.g; if (this.target) return new THREE.Vector3(this.target.pos.x, this.target.pos.y, this.target.pos.z); const x = g.player.pos.x - Math.sin(g.camera.yaw) * range, z = g.player.pos.z - Math.cos(g.camera.yaw) * range; return new THREE.Vector3(x, Math.max(0, g.world.heightAt(x, z)), z); }

  /** The payload every system reads. */
  payload(action, o = {}) {
    const g = this.g, role = this.role(), r = this.reagent(), water = g.player.hydration, cost = COST[action];
    const kind = { hydro: 'water', acid: 'acid', alkali: 'alkali', heat: 'heat' }[role], aqueous = !r || water >= 1; if (r && aqueous) g.player.hydration = Math.max(0, water - cost);
    const p = { kind, reagent: r, M: r ? 1 : undefined, aqueous, stance: r, actor: g.player.hero.id, action, power: 1, ...o, time: g.time };
    bus.emit('attack', p); return p;
  }

  normal() {
    const g = this.g, p = g.player; if (this.atk > 0) return; const role = this.role(); this.atk = role === 'heat' ? 0.3 : 0.38; this.combo = ((this.combo || 0) + 1) % 3;
    this.target = this.aim(); this.turn(); p.model.attack(1 + this.combo % 2); const pay = this.payload('normal', { power: role === 'hydro' ? 1.6 : 1 }), col = pay.aqueous ? this.color() : '#d8c9a8';
    sound.play(pay.aqueous ? { hydro: 'water', acid: 'acid', alkali: 'alkali', heat: 'heat' }[role] : 'dry');
    v.set(p.pos.x + Math.sin(p.yaw) * 0.6, p.pos.y + 1.25, p.pos.z + Math.cos(p.yaw) * 0.6);
    const dir = this.target ? this.center(this.target, w).sub(v) : w.set(-Math.sin(g.camera.yaw), 0.02, -Math.cos(g.camera.yaw)).clone();
    g.coop.act({ k: 'n', o: [v.x, v.y, v.z], d: [dir.x, dir.y, dir.z], c: col, q: pay.aqueous || role === 'heat' ? 1 : 0 });
    g.vfx.shoot(v, dir, { color: col, speed: 30, range: 24, size: pay.aqueous ? 1 : 0.7, trail: pay.aqueous || role === 'heat' ? 'glow' : 'soft', onStep: (q) => this.step(q, pay, col) });
  }
  step(q, pay, col) {
    const t = this.touching(q); if (t) { this.g.vfx.play(pay.aqueous ? (pay.kind === 'heat' ? 'heat' : 'water') : 'dry', q, col); this.hit(t, pay); return true; }
    if (q.y < this.g.world.heightAt(q.x, q.z) || this.g.world.solidAt(q.x, q.y, q.z)) { this.g.vfx.play('dry', q, col); return true; }
    return false;
  }
  touching(q) { for (const t of this.targets()) { const y = q.y - t.pos.y; if (y > -0.4 && y < (t.h || 2) + 0.5 && dist2(q.x, q.z, t.pos.x, t.pos.z) < (t.radius || 1) + 0.35) return t; } return null; }
  turn() { const p = this.g.player, t = this.target; if (t) p.yaw = Math.atan2(t.pos.x - p.pos.x, t.pos.z - p.pos.z); else p.yaw = Math.atan2(-Math.sin(this.g.camera.yaw), -Math.cos(this.g.camera.yaw)); }
  area(at, r, pay) { let n = 0; for (const t of [...this.targets()]) if (dist2(at.x, at.z, t.pos.x, t.pos.z) < r + (t.radius || 1) * 0.7 && Math.abs(t.pos.y - at.y) < 9) { this.hit(t, pay); n++; } return n; }

  /** E. hold = true means "in excess" (alkali), concentrated (acid), dilute (water) or sustained heat. */
  skill(hold) {
    const g = this.g, i = g.player.active, c = this.cd[i]; if (c.e > 0) return; const role = this.role(); this.target = this.aim(); this.turn(); g.player.model.attack(3); c.eMax = E_CD[i]; c.e = c.eMax;
    const at = this.landing(role === 'hydro' ? 4 : 7), col = this.color();
    if (role === 'hydro') {
      const pay = this.payload('skill', { amount: hold ? 'dilute' : 'wet' }); sound.play('water'); this.pour(at, hold ? 5.5 : 4, col); g.player.hydration = Math.min(g.player.maxHydration, g.player.hydration + 10); g.heal(12); g.coop.gift(at, 12, 10); g.coop.act({ k: 'e', w: 'water', o: [at.x, at.y, at.z], d: [0, 0, 0], c: col, r: hold ? 5.5 : 4, q: 1 }); bus.emit('hydrated', { by: 'tirta' });
      this.area(at, hold ? 5.5 : 4, pay); if (hold) this.area(at, 5.5, { ...pay, power: 0.3 }); return;
    }
    const pay = this.payload('skill', { M: role === 'heat' ? undefined : hold ? 2 : 1, amount: hold ? 'excess' : 'few', power: hold ? 1.7 : 1.4 }), r = role === 'heat' ? (hold ? 4.2 : 2.8) : hold ? 3.6 : 2.4;
    const from = v.copy(g.player.pos); from.y += 1.4; const dir = w.copy(at).sub(from); dir.y += 0.6; const len = dir.length();
    g.coop.act({ k: 'e', w: role === 'heat' ? 'heat' : 'ions', o: [from.x, from.y, from.z], d: [at.x, at.y, at.z], c: pay.aqueous ? col : '#d8c9a8', r, q: pay.aqueous || role === 'heat' ? 1 : 0 });
    const land = () => { const c2 = pay.aqueous ? col : '#d8c9a8'; sound.play(!pay.aqueous ? 'dry' : role === 'heat' ? 'heat' : role); g.vfx.ring(at, r * 1.1, c2, 0.5); g.vfx.play(role === 'heat' ? 'heat' : pay.aqueous ? 'ions' : 'dry', { x: at.x, y: at.y + 0.7, z: at.z }, c2); if (role === 'heat' && hold) this.storms.push({ at, r, pay: { ...pay, power: 0.7 }, n: 3, t: 0.55, col, look: 'heat' }); this.area(at, r, pay); };
    g.vfx.shoot(from, dir, { color: pay.aqueous ? col : '#d8c9a8', speed: 24, range: len, size: hold ? 2 : 1.4, onStep: (q) => { if (q.distanceTo(from0) >= len - 1) { land(); return true; } return false; } });
    const from0 = from.clone();
  }
  pour(at, r, col) { const p = { x: at.x, y: at.y + 3.4, z: at.z }; this.g.vfx.emit('bubble', p, 40, { color: ['#8fdcf5', '#d6f6ff'], speed: 2.4, up: -4, g: -14, s0: 0.42, s1: 0.2, life: 0.9, spread: r * 0.45, drag: 0.4 }); this.g.vfx.ring(at, r, col, 0.6); this.g.vfx.emit('soft', at, 16, { color: '#e4f8ff', speed: r, up: 1.6, g: -2, s0: 0.5, s1: 1.4, a: 0.5, life: 0.7 }); }

  burst() {
    const g = this.g, i = g.player.active, c = this.cd[i]; if (this.energy < 100 || c.q > 0) { if (c.q <= 0) g.hud.note(T('hud.energy', { n: Math.floor(this.energy) })); return; }
    const role = this.role(); this.energy = 0; c.q = Q_CD; g.player.model.attack(3); g.camera.shake = 0.7; g.player.inv = Math.max(g.player.inv, 0.9);
    const at = g.player.pos.clone(), col = this.color(); if (role === 'hydro') { g.player.hydration = g.player.maxHydration; g.heal(35); g.coop.gift(at, 35, 30); bus.emit('hydrated', { by: 'tirta' }); }
    const pay = this.payload('burst', { M: this.reagent() ? 2 : undefined, amount: 'excess', power: 2.4 }); sound.play('slam'); g.coop.act({ k: 'q', w: role === 'hydro' ? 'water' : role === 'heat' ? 'heat' : 'ions', o: [at.x, at.y, at.z], d: [0, 0, 0], c: col, r: 10, q: 1 }); g.vfx.ring(at, 11, col, 0.8); g.vfx.ring(at, 7, '#ffffff', 0.6);
    this.storms.push({ at, r: 10, pay, n: 3, t: 0.05, col, look: role === 'hydro' ? 'water' : role === 'heat' ? 'heat' : 'ions', follow: true });
  }

  update(dt) {
    this.atk -= dt; for (const c of this.cd) { c.e = Math.max(0, c.e - dt); c.q = Math.max(0, c.q - dt); }
    this.scan = (this.scan || 0) - dt; if (this.scan <= 0) { this.scan = 0.12; this.g.aimTarget = this.aim(); }
    for (let i = this.storms.length - 1; i >= 0; i--) {
      const s = this.storms[i]; s.t -= dt; if (s.t > 0) continue; s.t = 0.5; s.n--; if (s.follow) s.at.copy(this.g.player.pos);
      for (let k = 0; k < 7; k++) { const a = Math.random() * 6.28, d = Math.random() * s.r; this.g.vfx.play(s.look, { x: s.at.x + Math.cos(a) * d, y: s.at.y + 0.8, z: s.at.z + Math.sin(a) * d }, s.look === 'ions' ? s.col : undefined); }
      if (!s.show) this.area(s.at, s.r, { ...s.pay, action: `${s.pay.action}` }); if (s.n <= 0) this.storms.splice(i, 1);
    }
  }
  gain(n) { this.energy = Math.min(100, this.energy + n); }

  /* ---------- one payload meets one target ---------- */
  hit(t, pay) {
    const g = this.g;
    if (t.kind === 'boss') return g.qaFight.hit(pay);
    if (t.kind === 'totem') return g.stations.totem(t, pay);
    if (t.kind === 'lantern') return g.stations.lantern(t, pay);
    if (t.kind === 'ore') return g.stations.ore(t, pay);
    if (t.dead) return; t.mine = true; g.hitTarget = t; const out = g.engine.apply(t.chem, pay); g.hitTarget = null;
    const at = { x: t.pos.x, y: t.pos.y + t.h * 0.8, z: t.pos.z };
    if (out.inactive) { g.labels.float(at, T('fx.dry'), { color: '#e6d9bd', size: 18 }); this.dryHits++; if (this.dryHits === 1 || this.dryHits % 6 === 0) g.dryLesson(this.dryHits > 1); t.hurt(out.damage); g.coop.hit(t, out.damage); return; }
    if (out.noReaction) { g.labels.float(at, T('fx.none'), { color: '#e6d9bd', size: 18 }); t.hurt(1); g.coop.hit(t, 1); return; }
    if (pay.aqueous && pay.reagent) this.dryHits = 0;
    if (t.kind === 'wisp' && pay.kind === 'alkali' && !out.events.length) { this.wispHits++; if (this.wispHits % 3 === 0) { if (pay.reagent === 'NH3') g.hud.note(chem(T('fx.wispNH3'))); else g.progress.slip('ammonium_no_heat', chem(`${pay.reagent}(aq)`)); } }
    let d = out.damage; const ev = out.events.find((e) => e.type === 'reaction' && !e.no_reaction), sh = t.chem.shield > 0; if (sh && !ev) d *= 0.12; d = Math.max(1, Math.round(d)); t.hurt(d);
    g.labels.float(at, sh && !ev ? T('fx.shield') : String(d), { color: ev ? '#ffd257' : '#ffffff', size: ev ? 32 : 21 });
    if (out.diluted) g.labels.float({ ...at, y: at.y + 0.4 }, T('fx.diluted'), { color: '#c9f3ff', size: 17 });
    if (out.dot) { t.dots = t.dots.filter((x) => x.src !== pay.reagent); t.dots.push({ ...out.dot, src: pay.reagent }); }
    if (ev) this.react(t, ev, out); g.coop.hit(t, d, { ev, out, src: pay.reagent });
    this.gain(pay.action === 'normal' ? 2 : 4); if (t.dead) g.kill(t);
  }
  react(t, ev, out) {
    const g = this.g, fx = ev.effect, at = { x: t.pos.x, y: t.pos.y + t.h * 0.5, z: t.pos.z }; g.vfx.play(fx.vfx, at, fx.color); sound.play({ hydrogen: 'pop', fizz: 'fizz', ammonia: 'fizz', gas: 'fizz', brown_gas: 'fizz', heat: 'heat', precipitate: 'dry' }[fx.vfx] || 'water'); this.gain(16);
    if (out.snare) t.freeze(out.snare, fx.color);
    if (fx.type === 'transform') t.recolor('#2b2b30');
    if (fx.type === 'explosion' || fx.type === 'gas_cloud') { g.camera.shake = Math.max(g.camera.shake, 0.5); for (const e of g.enemies) if (e !== t && !e.dead && dist2(e.pos.x, e.pos.z, t.pos.x, t.pos.z) < 4.5) { e.hurt(18); e.mine = true; g.coop.hit(e, 18); g.labels.float({ x: e.pos.x, y: e.pos.y + 1.4, z: e.pos.z }, '18', { color: '#ffd257', size: 24 }); if (e.dead) g.kill(e); } }
  }
}
export { ACID, ALKALI };
