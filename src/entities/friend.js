// Another player in the same room: a hero that follows the positions sent by their browser.
import { THREE, dist2 } from '../world/util3d.js';
import { HEROES, HeroModel } from './heroes.js';
import { FLAG } from '../net/protocol.js';

export const COLORS = ['#ffc93c', '#7fe39a', '#ff9fd6', '#8fcaff']; // by player number

export class Friend {
  constructor(id, name, scene) { this.id = id; this.name = name; this.color = COLORS[id]; this.scene = scene; this.kind = 'friend'; this.pos = new THREE.Vector3(); this.to = new THREE.Vector3(); this.v = new THREE.Vector3(); this.models = []; this.hero = 0; this.hp = 1; this.yaw = this.toYaw = 0; this.speed = 0; this.flags = 0; this.seen = false; this.age = 0; }
  /** Hero models are built the first time that hero is used. */
  get model() { return (this.models[this.hero] ||= (() => { const m = new HeroModel(HEROES[this.hero]); m.root.visible = false; this.scene.add(m.root); return m; })()); }
  has(f) { return (this.flags & FLAG[f]) !== 0; }
  /** Enemies leave players alone while they read a panel or are knocked out. */
  get target() { return this.seen && !this.has('busy') && !this.has('down'); }

  set([x, y, z, yaw, speed, flags, hero, hp]) {
    const jump = !this.seen || dist2(x, z, this.to.x, this.to.z) > 12, t = Math.max(0.05, this.age); if (jump) this.v.set(0, 0, 0); else this.v.set((x - this.to.x) / t, 0, (z - this.to.z) / t).clampLength(0, 20);
    this.to.set(x, y, z); this.toYaw = yaw; this.speed = speed; this.flags = flags; this.hp = hp; this.age = 0; if (jump) this.pos.copy(this.to);
    this.swapped = this.seen && hero !== this.hero; if (hero !== this.hero) { if (this.models[this.hero]) this.models[this.hero].root.visible = false; this.hero = hero; } this.seen = true;
  }
  /** near = drawn, close = near enough for its cape to move. */
  update(dt, near, close = near) {
    if (!this.seen) return; this.close = close; this.age += dt; const lead = Math.min(this.age, 0.16), k = 1 - Math.exp(-dt * 13);
    this.pos.x += (this.to.x + this.v.x * lead - this.pos.x) * k; this.pos.z += (this.to.z + this.v.z * lead - this.pos.z) * k; this.pos.y += (this.to.y - this.pos.y) * (1 - Math.exp(-dt * 16));
    this.yaw += Math.atan2(Math.sin(this.toYaw - this.yaw), Math.cos(this.toYaw - this.yaw)) * k;
    const m = this.model; m.root.visible = near && !this.has('down'); if (!m.root.visible) return; m.root.position.copy(this.pos); m.root.rotation.y = this.yaw; m.animate(dt, { speed: this.speed, grounded: this.has('ground'), gliding: this.has('glide'), vy: 0 }, this.close);
  }
  remove() { for (const m of this.models) if (m) { this.scene.remove(m.root); m.dispose(); } this.models = []; }
}
