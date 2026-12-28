import { THREE, clamp, damp, lerp, dist2 } from '../world/util3d.js';
import { WATER_Y, EDGE, SPAWN } from '../world/layout.js';
import { HEROES, HeroModel } from './heroes.js';
import { bus } from '../core/bus.js';
import { sound } from '../core/audio.js';

const WALK = 5.2, SPRINT = 9.4, JUMP = 7.6, GRAV = 20;

export class Player {
  constructor(scene, world) {
    this.world = world;
    this.pos = new THREE.Vector3(SPAWN[0], world.heightAt(...SPAWN), SPAWN[1]);
    this.vel = new THREE.Vector3(); this.yaw = Math.PI; this.grounded = true; this.gliding = false; this.swimming = false;
    this.maxHp = 100; this.hp = 100; this.stamina = 100; this.hydration = 0; this.maxHydration = 24; this.coyote = 0; this.buffer = 0; this.dash = 0; this.inv = 0; this.lockStam = 0;
    this.models = HEROES.map((h) => { const m = new HeroModel(h); m.root.visible = false; scene.add(m.root); return m; });
    this.active = 0; this.models[0].root.visible = true;
  }
  get hero() { return HEROES[this.active]; }
  get model() { return this.models[this.active]; }
  swap(i) {
    if (i === this.active) return false;
    this.model.root.visible = false; this.active = i; this.model.root.visible = true; this.model.gl = 0;
    sound.play('swap'); bus.emit('swap', { i }); return true;
  }
  teleport(x, z) { this.pos.set(x, this.world.heightAt(x, z) + 0.1, z); this.vel.set(0, 0, 0); }

  update(dt, input, camYaw, busy) {
    const [ax, ay] = busy ? [0, 0] : input.axis();
    const mag = Math.hypot(ax, ay);
    const sin = Math.sin(camYaw), cos = Math.cos(camYaw);
    const dx = ax * cos - ay * sin, dz = -ax * sin - ay * cos;
    const moving = mag > 0.05;
    this.lockStam -= dt; this.inv -= dt; this.dash -= dt; this.coyote -= dt; this.buffer -= dt;
    // dash on tap, sprint on hold
    if (!busy && input.hit('ShiftLeft', 'ShiftRight') && this.stamina >= 15 && !this.gliding && !this.swimming) { this.stamina -= 15; this.dash = 0.2; this.inv = 0.3; this.lockStam = 0.4; sound.play('dash'); this.world.vfx?.emit('soft', this.pos, 5, { color: '#ffffff', speed: 1.5, up: 0.6, g: 0, s0: 0.4, s1: 1, a: 0.4, life: 0.5 }); }
    const sprint = moving && input.down('ShiftLeft', 'ShiftRight') && this.stamina > 0 && this.dash <= 0;
    let sp = this.swimming ? 3.4 : this.gliding ? 8 : sprint ? SPRINT : WALK * Math.min(1, mag);
    if (this.dash > 0) sp = 19;
    // slopes slow the climb
    if (this.grounded && moving) { const a = this.world.heightAt(this.pos.x + dx * 0.6, this.pos.z + dz * 0.6) - this.pos.y; if (a > 0.35) sp *= clamp(1.35 - a * 0.9, 0.12, 1); }
    const fx = this.dash > 0 && !moving ? Math.sin(this.yaw) : dx, fz = this.dash > 0 && !moving ? Math.cos(this.yaw) : dz;
    const go = moving || this.dash > 0 ? sp : 0, k = this.grounded ? 13 : 4.5;
    this.vel.x = damp(this.vel.x, fx * go, k, dt); this.vel.z = damp(this.vel.z, fz * go, k, dt);
    if (moving) { const want = Math.atan2(dx, dz); this.yaw += Math.atan2(Math.sin(want - this.yaw), Math.cos(want - this.yaw)) * (1 - Math.exp(-(this.gliding ? 4 : 13) * dt)); }

    if (!busy && input.hit('Space')) this.buffer = 0.14;
    if (this.grounded) this.coyote = 0.12;
    if (this.buffer > 0 && (this.coyote > 0 || this.swimming)) { this.vel.y = JUMP; this.buffer = 0; this.coyote = 0; this.grounded = false; this.swimming = false; sound.play('jump'); } else if (!busy && input.hit('Space') && !this.grounded) { if (this.gliding) this.gliding = false; else if (this.vel.y < 4 && this.stamina > 5) { this.gliding = true; this.buffer = 0; } }
    this.vel.y -= GRAV * dt;
    if (this.gliding) { this.vel.y = Math.max(this.vel.y, damp(this.vel.y, -1.9, 9, dt)); if (this.vel.y < -1.9) this.vel.y = damp(this.vel.y, -1.9, 14, dt); this.stamina -= 6 * dt; if (this.stamina <= 0) this.gliding = false; }

    this.pos.x += this.vel.x * dt; this.pos.z += this.vel.z * dt; this.pos.y += this.vel.y * dt;
    const r = Math.hypot(this.pos.x, this.pos.z); if (r > EDGE) { this.pos.x *= EDGE / r; this.pos.z *= EDGE / r; }
    this.world.pushOut(this.pos, 0.38, this.pos.y);
    const ground = this.world.groundAt(this.pos.x, this.pos.z, this.pos.y);
    const deep = this.world.waterAt(this.pos.x, this.pos.z) && this.world.heightAt(this.pos.x, this.pos.z) < WATER_Y - 1.05;
    const was = this.grounded;
    if (deep && this.pos.y <= WATER_Y - 0.95) {
      if (!this.swimming) { sound.play('water'); this.world.vfx?.play('water', this.pos); }
      this.swimming = true; this.gliding = false; this.grounded = false; this.pos.y = damp(this.pos.y, WATER_Y - 0.95, 10, dt); this.vel.y = 0;
    } else {
      this.swimming = false;
      if (this.pos.y <= ground + 0.02 || (was && this.vel.y <= 0 && this.pos.y - ground < 0.55)) {
        if (!was && this.vel.y < -6) { this.world.rain?.hit(this.pos, 0.2); this.world.vfx?.emit('soft', this.pos, 7, { color: '#e8dcc0', speed: 2.4, up: 0.8, g: 0, s0: 0.3, s1: 0.9, a: 0.5, life: 0.5 }); }
        this.pos.y = this.pos.y < ground ? ground : damp(this.pos.y, ground, 30, dt); this.vel.y = 0; this.grounded = true; this.gliding = false;
      } else this.grounded = false;
    }
    // standing in water fills the bottles
    this.inWater = this.swimming || (this.world.waterAt(this.pos.x, this.pos.z) && this.pos.y < WATER_Y + 0.02);
    if (this.inWater && this.hydration < this.maxHydration) { this.hydration = Math.min(this.maxHydration, this.hydration + 14 * dt); if (!this._wetMsg) { this._wetMsg = true; bus.emit('hydrated', { by: 'spring' }); } }
    if (!this.inWater) this._wetMsg = false;
    // so does rain, slowly
    const rain = this.world.env.clock.rain; this.rained = rain > 0.4 && !this.inWater && this.hydration < this.maxHydration; if (this.rained) this.hydration = Math.min(this.maxHydration, this.hydration + 2 * rain * dt);
    if (sprint) { this.stamina = Math.max(0, this.stamina - 11 * dt); this.lockStam = 0.5; }
    if (!this.gliding && this.lockStam <= 0) this.stamina = Math.min(100, this.stamina + 30 * dt);
    this.speed = Math.hypot(this.vel.x, this.vel.z); this.sprinting = sprint;

    const m = this.model; m.root.position.copy(this.pos); m.root.rotation.y = this.yaw;
    m.animate(dt, { speed: this.speed, grounded: this.grounded || this.swimming, gliding: this.gliding, vy: this.vel.y });
  }
  face(dir) { this.yaw = Math.atan2(dir.x, dir.z); }
}

export class OrbitCamera {
  constructor(cam, world) { this.cam = cam; this.world = world; this.yaw = 0; this.pitch = 0.2; this.dist = 6; this.cur = 6; this.focus = new THREE.Vector3(); this.shake = 0; this.fov = 55; this.first = true; }
  update(dt, input, p, busy) {
    if (!busy) { const s = 0.0024 * input.sens; this.yaw -= input.look.x * s; this.pitch = clamp(this.pitch + input.look.y * s * (input.invert ? -1 : 1), -0.55, 1.25); this.dist = clamp(this.dist + input.zoom * 0.7, 3, 11); }
    const t = this.tmp ||= new THREE.Vector3(); t.set(p.pos.x, p.pos.y + 1.45, p.pos.z);
    if (this.first) { this.focus.copy(t); this.first = false; }
    this.focus.x = damp(this.focus.x, t.x, 18, dt); this.focus.z = damp(this.focus.z, t.z, 18, dt); this.focus.y = damp(this.focus.y, t.y, 11, dt);
    const cp = Math.cos(this.pitch), dir = this.dir ||= new THREE.Vector3(); dir.set(Math.sin(this.yaw) * cp, Math.sin(this.pitch), Math.cos(this.yaw) * cp);
    // march outwards until the ground or a solid prop is in the way
    let free = this.dist; const n = 14;
    for (let i = 1; i <= n; i++) {
      const d = (i / n) * this.dist, x = this.focus.x + dir.x * d, y = this.focus.y + dir.y * d, z = this.focus.z + dir.z * d;
      if (y < this.world.heightAt(x, z) + 0.28 || this.world.solidAt(x, y, z, 0.22)) { free = Math.max(0.9, d - this.dist / n); break; }
    }
    this.cur = free < this.cur ? damp(this.cur, free, 26, dt) : damp(this.cur, free, 5, dt);
    this.cam.position.copy(this.focus).addScaledVector(dir, this.cur);
    const floor = this.world.heightAt(this.cam.position.x, this.cam.position.z) + 0.25; if (this.cam.position.y < floor) this.cam.position.y = floor;
    if (this.shake > 0) { this.shake = Math.max(0, this.shake - dt * 2.2); const s = this.shake * 0.22; this.cam.position.x += (Math.random() - 0.5) * s; this.cam.position.y += (Math.random() - 0.5) * s; }
    this.cam.lookAt(this.focus);
    const f = p.sprinting || p.dash > 0 ? 62 : 55; this.fov = damp(this.fov, f, 5, dt);
    if (Math.abs(this.cam.fov - this.fov) > 0.02) { this.cam.fov = this.fov; this.cam.updateProjectionMatrix(); }
  }
}
