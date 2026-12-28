// The Unknown Salt Golem. Movement and attacks only: what the salt is and how it is judged lives in chem/qa.js.
import { THREE, Geo, outlineMaterial, toon, glow, damp, dist2, clamp } from '../world/util3d.js';
import { PLACES } from '../world/layout.js';
import { makeTarget } from '../chem/engine.js';
import { sound } from '../core/audio.js';

const ink = outlineMaterial(0.05), A = '#8d86a0', B = '#6d6681', C = '#a9a2bb';

export class Boss {
  constructor(scene, world, vfx) {
    this.scene = scene; this.world = world; this.vfx = vfx; this.root = new THREE.Group(); this.kind = 'boss'; this.radius = 2.4; this.h = 6;
    const part = (p, x, y, z, fn) => { const g = new THREE.Group(); g.position.set(x, y, z); const b = new Geo(); fn(b); g.add(b.mesh({ outline: ink })); p.add(g); return g; };
    this.torso = part(this.root, 0, 3.1, 0, (g) => g.ico(1.75, A, { p: [0, 0.7, 0], s: [1.25, 1, 0.9] }, 1).ico(1.1, B, { p: [0, -0.75, 0], s: [1.1, 0.9, 0.9] }, 1).ico(0.95, C, { p: [1.75, 1.45, 0] }).ico(0.95, C, { p: [-1.75, 1.45, 0] }));
    this.head = part(this.torso, 0, 2.55, 0.35, (g) => { g.ico(0.85, C, { s: [1.05, 0.95, 1] }, 1).box(1.2, 0.26, 0.5, B, { p: [0, 0.3, 0.55] }); for (const s of [-1, 1]) g.cone(0.22, 0.8, B, { p: [s * 0.62, 0.72, 0], r: [0, 0, -s * 0.45] }, 5); });
    this.eyeMat = new THREE.MeshBasicMaterial({ color: '#ffe27a' });
    for (const s of [-1, 1]) { const e = new THREE.Mesh(new THREE.SphereGeometry(0.15, 10, 8), this.eyeMat); e.position.set(s * 0.3, 0.02, 0.8); this.head.add(e); }
    const arm = (s) => { const a = part(this.torso, s * 2.1, 1.35, 0, (g) => g.ico(0.62, B, { p: [s * 0.15, -0.75, 0], s: [0.9, 1.3, 0.9] }, 1).ico(0.98, A, { p: [s * 0.3, -2.2, 0.15], s: [1, 1.15, 1] }, 1)); return a; };
    this.armL = arm(1); this.armR = arm(-1);
    const leg = (s) => part(this.root, s * 0.95, 1.9, 0, (g) => g.ico(0.7, B, { p: [0, -0.55, 0], s: [0.95, 1.2, 0.95] }, 1).ico(0.82, A, { p: [0, -1.45, 0.15], s: [1.1, 0.75, 1.3] }, 1));
    this.legL = leg(1); this.legR = leg(-1);
    // crystals of the hidden salt grow out of its back and chest
    this.saltMat = toon({ color: '#ffffff', transparent: true, opacity: 0.95 }); this.saltMat.userData.keep = 1;
    const k = new Geo(); for (let i = 0; i < 9; i++) { const a = -1.2 + i * 0.3; k.cyl(0.05, 0.3, 1.5 + (i % 3) * 0.5, '#ffffff', { p: [Math.sin(a) * 1.7, 1.1 + Math.cos(a) * 0.9, -1], r: [-0.7, 0, -a * 0.9] }, 6); } k.cyl(0.1, 0.34, 0.8, '#ffffff', { p: [0, 0.7, 1.65], r: [1.4, 0, 0] }, 6).cyl(0.08, 0.24, 0.6, '#ffffff', { p: [0.42, 0.35, 1.5], r: [1.3, 0, -0.4] }, 6).cyl(0.08, 0.24, 0.6, '#ffffff', { p: [-0.42, 0.95, 1.5], r: [1.3, 0, 0.4] }, 6);
    this.salt3d = new THREE.Mesh(k.build(), this.saltMat); this.salt3d.castShadow = true; this.salt3d.add(new THREE.Mesh(this.salt3d.geometry, outlineMaterial(0.03))); this.torso.add(this.salt3d);
    this.core = glow('#ffffff', 3, 0.4); this.core.position.set(0, 0.7, 2); this.torso.add(this.core);
    this.shU = { t: { value: 0 }, c: { value: new THREE.Color('#d8c8ff') }, hit: { value: 0 }, a: { value: 1 } };
    this.shield = new THREE.Mesh(new THREE.IcosahedronGeometry(4.3, 4), new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, uniforms: this.shU, vertexShader: 'varying vec3 n, v, p; void main(){ n = normalize(normalMatrix * normal); p = position; vec4 m = modelViewMatrix * vec4(position,1.); v = normalize(-m.xyz); gl_Position = projectionMatrix * m; }', fragmentShader: `varying vec3 n, v, p; uniform float t, hit, a; uniform vec3 c; void main(){ float f = pow(1. - abs(dot(normalize(n), v)), 2.2); vec3 q = abs(fract(p * .55 + .5) - .5); float g = smoothstep(.06, .0, min(min(q.x + q.y, q.y + q.z), q.x + q.z) - .02); float s = sin(p.y * 2.4 - t * 2.) * .5 + .5; gl_FragColor = vec4(mix(c, vec3(1.), hit * .7 + g * .5), a * (f * .85 + g * .22 + s * .05 + hit * .3)); 
      #include <colorspace_fragment>
      }` }));
    this.shield.position.y = 3; this.root.add(this.shield);
    this.pos = this.root.position; this.active = false; this.root.visible = false; scene.add(this.root); this.chem = makeTarget(); this.waves = []; this.rocks = [];
    this.waveGeo = new THREE.TorusGeometry(1, 0.22, 8, 60).rotateX(Math.PI / 2);
  }

  start(salt, hex, hp = 900) {
    this.salt = salt; this.saltMat.color.set(hex); this.core.material.color.set(hex);
    const [x, z] = PLACES.arena; this.home = [x, z]; this.pos.set(x, this.world.heightAt(x, z) + 0.35, z);
    this.maxHp = this.hp = hp; this.net = null; this.shielded = true; this.active = true; this.dying = 0; this.root.visible = true; this.root.scale.setScalar(1); this.shield.visible = true; this.shU.a.value = 1;
    this.state = 'idle'; this.timer = 4; this.yaw = 0; this.t = 0; this.rage = 0; this.stun = 0; this.chem = makeTarget(); this.rise = 1;
  }
  stop() { this.active = false; this.root.visible = false; for (const w of this.waves) this.scene.remove(w.m); for (const r of this.rocks) this.scene.remove(r.m, r.mark); this.waves = []; this.rocks = []; }
  tint(hex) { this.shU.c.value.set(hex); }
  bump() { this.shU.hit.value = 1; }
  breakShield() { this.shielded = false; this.shield.visible = false; this.state = 'stun'; this.stun = 9; const p = { x: this.pos.x, y: this.pos.y + 3, z: this.pos.z }; this.vfx.emit('glow', p, 70, { color: ['#d8c8ff', '#ffffff', '#ffe27a'], speed: 13, up: 7, g: -7, s0: 0.8, life: 1.3, spread: 2 }); this.vfx.ring(this.pos, 16, '#e4d8ff', 0.9); this.play('shatter'); }
  /** Silent for players who are far from the arena. */
  play(s) { if (!this.mute) sound.play(s); }
  counter() { this.rage = 1; this.state = 'wind_slam'; this.timer = 0.7; this.combo = 3; }
  hurt(d) { if (this.shielded) { this.bump(); return 0; } this.hp = Math.max(0, this.hp - d); if (this.hp <= 0 && !this.dying && !this.net) this.die(); return d; }
  die() { if (!this.dying) { this.hp = 0; this.dying = 0.001; this.onAct?.('dead'); } }

  slam() {
    const m = new THREE.Mesh(this.waveGeo, new THREE.MeshBasicMaterial({ color: '#cdb8ff', transparent: true })); m.position.set(this.pos.x, this.pos.y + 0.25, this.pos.z); this.scene.add(m); this.waves.push({ m, r: 2, hit: false });
    this.play('slam'); this.onAct?.('slam'); this.vfx.emit('soft', { x: this.pos.x, y: this.pos.y + 0.3, z: this.pos.z }, 26, { color: '#cfc6dd', speed: 9, up: 2, g: -2, s0: 0.7, s1: 2, a: 0.6, life: 0.9, spread: 1.5 }); this.onShake?.(1);
  }
  /** Aims rocks at every player in the arena. */
  throwRocks(targets, n) {
    const spots = []; targets.forEach((q, k) => { for (let i = 0; i < (k ? Math.min(3, n) : n); i++) { const a = Math.random() * 6.28, d = i ? 2 + Math.random() * 6 : 0; spots.push([q.pos.x + Math.cos(a) * d, q.pos.z + Math.sin(a) * d, 0.75 + i * 0.2]); } });
    this.onAct?.('rock', spots); this.dropRocks(spots);
  }
  dropRocks(spots) {
    for (const [x, z, wait] of spots) {
      const y = this.world.heightAt(x, z) + 0.36;
      const mark = new THREE.Mesh(new THREE.RingGeometry(1.35, 1.6, 32).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: '#ff5a4a', transparent: true, opacity: 0.85, depthWrite: false })); mark.position.set(x, y + 0.05, z);
      const m = new Geo().cone(0.6, 2.2, '#ffffff', { r: [Math.PI, 0, 0] }, 6).mesh({ mat: this.saltMat }); m.position.set(x, y + 7.75 + wait * 11, z); this.scene.add(mark, m); this.rocks.push({ m, mark, y, vy: 0, wait });
    }
  }

  /** player = the one at this screen, who can be hit here. targets = everyone it may aim at. In a friend's world, net holds the host's version. */
  update(dt, player, onHit, targets = [player]) {
    if (!this.active) return; const net = this.net;
    this.t += dt; this.shU.t.value = this.t; this.shU.hit.value = Math.max(0, this.shU.hit.value - dt * 3);
    this.rise = Math.max(0, this.rise - dt * 0.7);
    const [hx, hz] = this.home, here = targets.filter((q) => dist2(q.pos.x, q.pos.z, hx, hz) < 27), inside = here.length > 0; let aim = null, d = 1e9; for (const q of inside ? here : targets) { const k = dist2(this.pos.x, this.pos.z, q.pos.x, q.pos.z); if (k < d) { d = k; aim = q; } }
    const want = aim ? Math.atan2(aim.pos.x - this.pos.x, aim.pos.z - this.pos.z) : this.yaw, turn = (k) => { this.yaw += Math.atan2(Math.sin(want - this.yaw), Math.cos(want - this.yaw)) * Math.min(1, dt * k); };
    let walk = 0, aL = Math.sin(this.t * 1.3) * 0.08, aR = -aL, lean = 0, drop = 0;
    if (this.dying) { this.dying += dt; const k = clamp(this.dying / 2.4); this.root.scale.set(1, 1 - k * 0.92, 1); if (Math.random() < 0.5) this.vfx.emit('soft', { x: this.pos.x, y: this.pos.y + 3 * (1 - k), z: this.pos.z }, 4, { color: ['#a9a2bb', '#ffffff'], speed: 5, up: 3, g: -6, s0: 0.5, life: 1, spread: 1.6 }); if (k >= 1) { this.stop(); this.onDead?.(); } } else if (net) {
      const dx = net.x - this.pos.x, dz = net.z - this.pos.z, k = Math.hypot(dx, dz) > 9 ? 1 : 1 - Math.exp(-dt * 8); walk = Math.hypot(dx, dz) > 0.15 ? 1 : 0; this.pos.x += dx * k; this.pos.z += dz * k; this.yaw += Math.atan2(Math.sin(net.yaw - this.yaw), Math.cos(net.yaw - this.yaw)) * Math.min(1, dt * 8); this.state = net.state;
      if (net.state === 'stun') { lean = 0.42; drop = 0.5; aL = aR = 0.35; } else if (net.state === 'wind_slam') { aL = aR = -2.9; lean = -0.2; } else if (net.state === 'wind_rain') aL = aR = -2.4; else if (net.state === 'rec') { aL = aR = 0.5; lean = 0.35; }
    } else if (this.state === 'stun') { this.stun -= dt; lean = 0.42; drop = 0.5; aL = aR = 0.35; if (this.stun <= 0) { this.state = 'idle'; this.timer = 1.2; } } else {
      this.timer -= dt * (this.shielded ? 0.75 : 1);
      if (this.state === 'idle') {
        turn(2.4);
        if (inside && d > 6.5 && dist2(this.pos.x, this.pos.z, hx, hz) < 11) { walk = 1; this.pos.x += Math.sin(this.yaw) * 1.5 * dt; this.pos.z += Math.cos(this.yaw) * 1.5 * dt; }
        if (this.timer <= 0) { if (!inside) this.timer = 2; else if (d < 8 || Math.random() < 0.45) { this.state = 'wind_slam'; this.timer = 1.15; } else { this.state = 'wind_rain'; this.timer = 0.9; } }
      } else if (this.state === 'wind_slam') { turn(1.4); aL = aR = damp(this.aL || 0, -2.9, 6, dt); lean = -0.2; if (this.timer <= 0) { this.slam(); this.state = 'rec'; this.timer = 0.5; } } else if (this.state === 'wind_rain') { aL = aR = damp(this.aL || 0, -2.4, 6, dt); if (this.timer <= 0) { this.throwRocks(here, this.rage ? 7 : 4); this.state = 'rec'; this.timer = 0.8; } } else if (this.state === 'rec') { aL = aR = 0.5; lean = 0.35; if (this.timer <= 0) { if (this.combo > 1) { this.combo--; this.state = 'wind_slam'; this.timer = 0.6; } else { this.combo = 0; this.rage = 0; this.state = 'idle'; this.timer = this.shielded ? 4.6 : 2.6; } } }
    }
    this.aL = damp(this.aL || 0, aL, 13, dt); this.aR = damp(this.aR || 0, aR, 13, dt); this.lean = damp(this.lean || 0, lean, 7, dt); this.drop = damp(this.drop || 0, drop, 6, dt);
    const s = Math.sin(this.t * 3.4) * walk;
    this.legL.rotation.x = s * 0.5; this.legR.rotation.x = -s * 0.5; this.torso.rotation.x = this.lean; this.torso.position.y = 3.1 - this.drop + Math.sin(this.t * 1.6) * 0.05 + Math.abs(s) * 0.1;
    this.armL.rotation.x = this.aL - s * 0.3; this.armR.rotation.x = this.aR + s * 0.3; this.head.rotation.x = this.state === 'stun' ? 0.5 : 0;
    this.eyeMat.color.set(this.state === 'stun' ? '#5a5568' : this.rage ? '#ff5040' : '#ffe27a');
    this.root.rotation.y = this.yaw; this.root.position.y = this.world.heightAt(this.pos.x, this.pos.z) + 0.35 - this.rise * 7;
    this.core.material.opacity = 0.35 + Math.sin(this.t * 3) * 0.15;

    for (let i = this.waves.length - 1; i >= 0; i--) { const w = this.waves[i]; w.r += dt * 13; w.m.scale.set(w.r, 1.6, w.r); w.m.material.opacity = 1 - w.r / 24; const pd = dist2(w.m.position.x, w.m.position.z, player.pos.x, player.pos.z); if (!w.hit && Math.abs(pd - w.r) < 0.7 && player.pos.y < w.m.position.y + 0.75) { w.hit = true; onHit(this, 14); } if (w.r > 24) { this.scene.remove(w.m); w.m.material.dispose(); this.waves.splice(i, 1); } }
    for (let i = this.rocks.length - 1; i >= 0; i--) { const r = this.rocks[i]; r.wait -= dt; if (r.wait < 0) { r.vy -= 42 * dt; r.m.position.y += r.vy * dt; } r.mark.scale.setScalar(1 + Math.sin(this.t * 12) * 0.05); if (r.m.position.y < r.y + 0.8) { this.vfx.emit('soft', r.mark.position, 10, { color: '#ffffff', speed: 5, up: 3, g: -9, s0: 0.35, life: 0.6 }); if (dist2(r.mark.position.x, r.mark.position.z, player.pos.x, player.pos.z) < 1.8 && player.pos.y < r.y + 2) onHit(this, 11); this.play('dry'); this.scene.remove(r.m, r.mark); r.m.geometry.dispose(); r.mark.geometry.dispose(); this.rocks.splice(i, 1); } }
  }
}
