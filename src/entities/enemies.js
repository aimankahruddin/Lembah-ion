import { THREE, Geo, outlineMaterial, toon, chemMat, damp, glow, dist2 } from '../world/util3d.js';
import { pbrMat, MET, SAT } from '../world/pbr.js';
import { makeTarget } from '../chem/engine.js';
import { formulaText } from '../ui/format.js';

const ink = outlineMaterial(0.022), jelly = (opacity) => { const m = toon({ transparent: true, opacity }); m.userData.keep = 1; return m; };
const SOLID = { Mg: ['#d9dee3', '#aab3bd'], Zn: ['#a9b4c2', '#76828f'], Fe: ['#7d7f86', '#54565e'], Cu: ['#d07a45', '#9c4f27'], CuO: ['#2b2b30', '#17171b'], CaCO3: ['#f1ede2', '#d5cdb8'], CuCO3: ['#4ba877', '#2f7f59'], ZnCO3: ['#eef1f3', '#cfd6db'] };
const ION = { Cu: '#2f86e0', Fe2: '#a7d99a', Fe3: '#b9752c', Zn: '#dfeaf0' };

const eyes = (g, y, z, s = 1, gap = 0.2, c = '#1c2026') => { for (const k of [-1, 1]) g.ball(0.085 * s, c, { p: [k * gap, y, z], s: [0.8, 1.25, 0.5] }, 10).ball(0.028 * s, '#ffffff', { p: [k * gap - 0.02, y + 0.045 * s, z + 0.045 * s] }, 6); return g; };

const BUILD = {
  drySlime() { // a cracked salt-crust shell over a gummy body
    const g = new Geo().ball(0.62, '#e9d7a4', { p: [0, 0.48, 0], s: [1, 0.82, 1] }, 18);
    for (let i = 0; i < 9; i++) { const a = i * 0.7; g.ico(0.2, i % 2 ? '#cdb67c' : '#f3e6bf', { p: [Math.cos(a) * 0.46, 0.72 + (i % 3) * 0.1, Math.sin(a) * 0.46 - 0.06], r: [a, a, 0] }); }
    eyes(g, 0.5, 0.585);
    return { body: g.mesh({ outline: ink, mat: chemMat }), h: 1.25 };
  },
  ionSlime(core) {
    const c = ION[core], m = new Geo().ball(0.6, c, { p: [0, 0.48, 0], s: [1, 0.84, 1] }, 20).mesh({ outline: ink, mat: jelly(0.86) });
    m.add(eyes(new Geo(), 0.52, 0.565).ball(0.16, '#ffffff', { p: [0, 0.4, 0] }, 10).cone(0.16, 0.3, c, { p: [0, 1.05, 0] }).mesh());
    return { body: m, h: 1.3 };
  },
  beetle(core) { // real metal: polished wing cases, brushed legs
    const [a, b] = SOLID[core], g = new Geo();
    g.as(MET).ball(0.62, a, { p: [0, 0.52, -0.08], s: [1, 0.72, 1.15] }, 24).as(SAT).box(0.05, 0.1, 1.2, b, { p: [0, 0.93, -0.12] }).ball(0.32, b, { p: [0, 0.42, 0.66] }, 12);
    for (let i = 0; i < 3; i++) for (const s of [-1, 1]) g.cap(0.06, 0.4, b, { p: [s * 0.68, 0.22, -0.4 + i * 0.42], r: [0, 0, s * 0.95] });
    for (const s of [-1, 1]) g.cone(0.08, 0.42, a, { p: [s * 0.16, 0.42, 1.02], r: [1.5, 0, s * 0.35] }, 6).cyl(0.13, 0.13, 0.05, b, { p: [s * 0.3, 0.86, 0.1], r: [0.2, 0, -s * 0.4] }, 6);
    eyes(g.as([0.3, 0, 0]), 0.55, 0.93, 0.85, 0.14, '#ffdc5a');
    return { body: g.mesh({ outline: ink, mat: pbrMat({ keep: 0.6 }) }), h: 1.35, own: true };
  },
  carbonate(core) {
    const [a, b] = SOLID[core], g = new Geo();
    g.ico(0.78, a, { p: [0, 1.35, 0], s: [1.1, 0.95, 0.85] }, 1).ico(0.42, b, { p: [0, 2.2, 0.08] }, 1).ico(0.5, b, { p: [0, 0.68, 0] }, 0);
    for (const s of [-1, 1]) g.ico(0.42, b, { p: [s * 1.02, 1.62, 0] }).ico(0.5, a, { p: [s * 1.2, 0.86, 0.12], s: [0.85, 1.1, 0.85] }, 1).ico(0.34, a, { p: [s * 0.4, 0.28, 0.04], s: [1, 0.9, 1.2] });
    eyes(g, 2.24, 0.42, 0.95, 0.15, '#ffb84a');
    return { body: g.mesh({ outline: ink, mat: chemMat }), h: 2.9 };
  },
  wisp() {
    const m = new Geo().ball(0.42, '#efeaff', { p: [0, 1.05, 0] }, 16).cone(0.38, 0.75, '#d6cdf6', { p: [0, 0.62, 0], r: [Math.PI, 0, 0] }).cone(0.12, 0.4, '#efeaff', { p: [0, 1.55, 0] }).mesh({ outline: ink, mat: toon({ transparent: true, opacity: 0.9 }) });
    m.add(eyes(new Geo(), 1.08, 0.39, 0.9, 0.15).mesh());
    const gl = glow('#cfc2ff', 2.4, 0.5); gl.position.y = 1; m.add(gl);
    return { body: m, h: 1.9 };
  },
};
const STATS = { drySlime: { hp: 90, speed: 2.4, dmg: 6 }, ionSlime: { hp: 110, speed: 2.6, dmg: 7 }, beetle: { hp: 130, speed: 3.2, dmg: 9 }, carbonate: { hp: 170, speed: 1.7, dmg: 12 }, wisp: { hp: 80, speed: 2.8, dmg: 6 } };

export class Enemy {
  constructor(kind, core, x, z, world) {
    this.kind = kind; this.core = core; this.world = world; this.home = [x, z];
    this.root = new THREE.Group();
    const b = BUILD[kind](core); this.body = b.body; this.h = b.h; this.root.add(this.body); if (b.own) this._own = this.body.material;
    this.pos = this.root.position; this.pos.set(x, world.heightAt(x, z), z);
    Object.assign(this, STATS[kind]); this.maxHp = this.hp; this.radius = kind === 'carbonate' ? 1.1 : 0.7;
    this.t = Math.random() * 9; this.state = 'idle'; this.cool = 0; this.snare = 0; this.flash = 0; this.dots = []; this.dead = false; this.yaw = Math.random() * 6; this.seen = false;
    this.reset();
    if (this.chem.shield) { this.shieldMesh = new THREE.Mesh(new THREE.IcosahedronGeometry(1.75, 1), new THREE.MeshPhongMaterial({ color: SOLID[core][0], transparent: true, opacity: 0.32, flatShading: true, shininess: 90, depthWrite: false })); this.shieldMesh.position.y = 1.35; this.root.add(this.shieldMesh); }
    this.name = { drySlime: 'enemy.drySlime', ionSlime: 'enemy.ionSlime', beetle: 'enemy.beetle', carbonate: 'enemy.carbonate', wisp: 'enemy.wisp' }[kind];
  }
  reset() {
    this.hp = this.maxHp;
    const c = this.core;
    this.chem = makeTarget({ drySlime: { dryCore: c }, ionSlime: { ions: [c] }, beetle: { solid: c }, carbonate: { solid: c, shield: 100 }, wisp: { ions: ['NH4'] } }[this.kind]);
  }
  /** What the name plate says it is made of. */
  get label() {
    const c = this.chem;
    if (this.kind === 'drySlime') return c.dryCore ? formulaText(c.dryCore === 'HCl' ? 'HCl(g)' : 'CH3COOH(l)') : formulaText(`${this.core}(aq)`);
    if (this.kind === 'wisp') return formulaText('NH4^+');
    if (this.kind === 'ionSlime') return formulaText({ Cu: 'Cu^2+', Fe2: 'Fe^2+', Fe3: 'Fe^3+', Zn: 'Zn^2+' }[this.core]);
    return formulaText(`${c.solid}(s)`);
  }
  recolor(hex) {
    const c = new THREE.Color(hex), a = this.body.geometry.attributes.color;
    for (let i = 0; i < a.count; i++) { const l = (a.getX(i) + a.getY(i) + a.getZ(i)) / 3; a.setXYZ(i, c.r * (0.6 + l), c.g * (0.6 + l), c.b * (0.6 + l)); }
    a.needsUpdate = true;
  }
  hurt(d) { this.hp -= d; this.flash = 1; this.seen = true; if (this.hp <= 0) this.dead = true; }

  /** targets = everyone it may chase. onHit(enemy, target) runs when a bite lands. */
  update(dt, targets, onHit) {
    this.t += dt; this.cool -= dt;
    let player = null, d = 1e9; for (const q of targets) { const k = dist2(this.pos.x, this.pos.z, q.pos.x, q.pos.z); if (k < d) { d = k; player = q; } }
    const frozen = this.snare > 0; this.snare = Math.max(0, this.snare - dt);
    const homeD = dist2(this.pos.x, this.pos.z, ...this.home);
    if (this.state === 'idle' && d < (this.seen ? 20 : 10) && homeD < 24) this.state = 'chase';
    if (this.state === 'chase' && (d > 24 || homeD > 28)) { this.state = 'return'; this.seen = false; }
    if (this.state === 'return' && homeD < 2) { this.state = 'idle'; }
    let vx = 0, vz = 0;
    if (!frozen) {
      if (this.state === 'windup') { this.wind -= dt; if (this.wind <= 0) { this.state = 'chase'; this.cool = 1.7; this.lunge = 0.28; if (d < this.radius + 1.9 && Math.abs(player.pos.y - this.pos.y) < 2) onHit(this, player); } } else {
        const [tx, tz] = this.state === 'chase' ? [player.pos.x, player.pos.z] : this.state === 'return' ? this.home : [this.home[0] + Math.sin(this.t * 0.3) * 3, this.home[1] + Math.cos(this.t * 0.23) * 3];
        const dx = tx - this.pos.x, dz = tz - this.pos.z, l = Math.hypot(dx, dz);
        const sp = this.state === 'chase' ? this.speed : this.speed * 0.45;
        if (l > (this.state === 'chase' ? this.radius + 1.1 : 0.6)) { vx = (dx / l) * sp; vz = (dz / l) * sp; }
        if (l > 0.3) { const want = Math.atan2(dx, dz); this.yaw += Math.atan2(Math.sin(want - this.yaw), Math.cos(want - this.yaw)) * Math.min(1, dt * 6); }
        if (this.state === 'chase' && l < this.radius + 1.6 && this.cool <= 0) { this.state = 'windup'; this.wind = 0.55; }
      }
    }
    this.pos.x += vx * dt; this.pos.z += vz * dt;
    this.world.pushOut(this.pos, this.radius);
    this.pose(dt, Math.hypot(vx, vz) > 0.1, frozen);
    for (const o of this.dots) { o.time -= dt; this.hp -= o.dps * dt; }
    this.dots = this.dots.filter((o) => o.time > 0);
    if (this.hp <= 0) this.dead = true;
  }
  /** In a friend's world the host decides where it is. net = { x, z, yaw, state }. */
  follow(dt) {
    this.t += dt; const frozen = this.snare > 0, n = this.net; this.snare = Math.max(0, this.snare - dt); let moving = false;
    if (n) {
      const dx = n.x - this.pos.x, dz = n.z - this.pos.z, far = Math.hypot(dx, dz), k = far > 9 ? 1 : 1 - Math.exp(-dt * 9); this.pos.x += dx * k; this.pos.z += dz * k; moving = far > 0.12;
      this.yaw += Math.atan2(Math.sin(n.yaw - this.yaw), Math.cos(n.yaw - this.yaw)) * Math.min(1, dt * 10); if (this.state === 'windup' && n.state !== 'windup') this.lunge = 0.28; this.state = n.state;
    }
    this.pose(dt, moving, frozen);
  }
  revive() { this.dead = this.gone = false; this.reset(); this.pos.set(this.home[0], 0, this.home[1]); this.root.visible = true; this.state = 'idle'; this.dots = []; this.snare = 0; this.mine = false; this.net = null; if (this.core === 'Cu' && this.kind === 'beetle') this.recolor('#c07043'); }

  pose(dt, moving, frozen) {
    this.pos.y = this.world.heightAt(this.pos.x, this.pos.z);
    this.lunge = Math.max(0, (this.lunge || 0) - dt);
    const b = this.body, mv = moving ? 1 : 0.35, soft = this.kind === 'drySlime' || this.kind === 'ionSlime';
    const wind = this.state === 'windup' ? 1 : 0;
    this.sq = damp(this.sq || 0, wind, 10, dt);
    if (frozen) { b.position.y = 0; } else if (soft) { const j = Math.abs(Math.sin(this.t * 4.5)) * mv; b.position.y = j * 0.45; b.scale.set(1 - j * 0.08 + this.sq * 0.18, 1 + j * 0.14 - this.sq * 0.25, 1 - j * 0.08 + this.sq * 0.18); } else if (this.kind === 'wisp') { b.position.y = Math.sin(this.t * 2) * 0.16 + 0.1; b.rotation.z = Math.sin(this.t * 1.4) * 0.08; } else { b.position.y = Math.abs(Math.sin(this.t * 6)) * 0.06 * mv; b.rotation.z = Math.sin(this.t * 6) * 0.05 * mv; b.rotation.x = this.sq * -0.22 + this.lunge * 1.4; }
    this.root.rotation.y = this.yaw;
    this.flash = Math.max(0, this.flash - dt * 5);
    b.material.emissive?.setScalar?.(0);
    if (b.material === this._own || this.flash > 0) { if (!this._own) { this._own = b.material = b.material.clone(); } this._own.emissive.setScalar(this.flash * 0.6); }
    if (this.shieldMesh) { const s = this.chem.shield / 100; this.shieldMesh.visible = s > 0; this.shieldMesh.material.opacity = 0.14 + s * 0.24; this.shieldMesh.rotation.y += dt * 0.4; }
    if (this.crust) this.crust.visible = frozen;
  }
  freeze(sec, hex) {
    this.snare = sec;
    if (!this.crust) { const g = new Geo(); for (let i = 0; i < 12; i++) { const a = i * 0.55; g.ico(0.22 + (i % 3) * 0.08, '#ffffff', { p: [Math.cos(a) * (this.radius + 0.05), 0.12 + (i % 2) * 0.22, Math.sin(a) * (this.radius + 0.05)] }); } this.crust = g.mesh({ mat: jelly(1) }); this.root.add(this.crust); }
    this.crust.material.color.set(hex);
  }
}
export { SOLID, ION };
