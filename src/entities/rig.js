// The skeleton every hero shares, the skin weights, and the movement. Armour is weighted to bones, so it follows the body.
import { THREE, damp, lerp, clamp } from '../world/util3d.js';

/* name, parent, resting place in metres. +x is the hero's left, +z is forward. */
const BONES = [
  ['hips', null, 0, 0.66, 0], ['spine', 'hips', 0, 0.8, 0], ['chest', 'spine', 0, 0.94, 0], ['neck', 'chest', 0, 1.16, 0], ['head', 'neck', 0, 1.24, 0],
  ['armL', 'chest', 0.185, 1.09, 0], ['foreL', 'armL', 0.195, 0.92, 0], ['handL', 'foreL', 0.195, 0.75, 0], ['armR', 'chest', -0.185, 1.09, 0], ['foreR', 'armR', -0.195, 0.92, 0], ['handR', 'foreR', -0.195, 0.75, 0],
  ['thighL', 'hips', 0.09, 0.64, 0], ['shinL', 'thighL', 0.09, 0.37, 0], ['footL', 'shinL', 0.09, 0.08, 0], ['thighR', 'hips', -0.09, 0.64, 0], ['shinR', 'thighR', -0.09, 0.37, 0], ['footR', 'shinR', -0.09, 0.08, 0],
  ['padL', 'chest', 0.2, 1.12, 0], ['padR', 'chest', -0.2, 1.12, 0], // shoulder armour, on springs
  ['flapFL', 'hips', 0.1, 0.72, 0.08], ['flapFR', 'hips', -0.1, 0.72, 0.08], ['flapBL', 'hips', 0.1, 0.72, -0.08], ['flapBR', 'hips', -0.1, 0.72, -0.08], // coat tails and hip plates
];
export const B = Object.fromEntries(BONES.map(([n], i) => [n, i]));
const ease = (a, b, x) => { const t = clamp((x - a) / (b - a)); return t * t * (3 - 2 * t); };

/* ---------- skin weights: how much each bone moves a point ---------- */
export const trunk = (x, y) => (y < 0.87 ? [[B.hips, 1 - ease(0.7, 0.86, y)], [B.spine, ease(0.7, 0.86, y)]] : [[B.spine, 1 - ease(0.87, 1, y)], [B.chest, ease(0.87, 1, y)]]);
export const limb = (a, b, at, w = 0.055, root = null, top = 9) => (x, y) => { const k = ease(at - w, at + w, y), r = root === null ? 0 : ease(top - 0.06, top + 0.03, y); return [[a, k * (1 - r)], [b, 1 - k], [root ?? a, k * r]]; };
/** Coat tails share their weight between four hanging bones, more so towards the hem. */
export const skirt = (x, y, z) => { const v = ease(0, 1, (0.73 - y) / 0.24), l = ease(-0.12, 0.12, x), f = ease(-0.12, 0.12, z); return [[B.hips, 1 - v], [B.flapFL, v * l * f], [B.flapFR, v * (1 - l) * f], [B.flapBL, v * l * (1 - f)], [B.flapBR, v * (1 - l) * (1 - f)]]; };

/** Skins one geometry to a fresh skeleton. Returns the meshes and the bones by name. */
export function skin(geo, mat, ink) {
  const bones = BONES.map(([name]) => { const b = new THREE.Bone(); b.name = name; return b; }), at = Object.fromEntries(BONES.map(([n, , x, y, z]) => [n, [x, y, z]]));
  BONES.forEach(([, parent, x, y, z], i) => { const p = parent ? at[parent] : [0, 0, 0]; bones[i].position.set(x - p[0], y - p[1], z - p[2]); if (parent) bones[B[parent]].add(bones[i]); });
  const group = new THREE.Group(); group.add(bones[0]); group.updateMatrixWorld(true); const skeleton = new THREE.Skeleton(bones), make = (m) => { const s = new THREE.SkinnedMesh(geo, m); s.bind(skeleton, new THREE.Matrix4()); s.frustumCulled = false; group.add(s); return s; };
  const body = make(mat); body.castShadow = true; const line = make(ink); line.raycast = () => {}; return { group, body, skeleton, bones: Object.fromEntries(BONES.map(([n], i) => [n, bones[i]])) };
}

/** A damped spring: parts that hang or sit loose arrive late and overshoot a little. */
class Spring { constructor(k = 130, c = 13) { this.k = k; this.c = c; this.x = 0; this.v = 0; } to(want, dt) { const h = Math.min(dt, 0.033); this.v += ((want - this.x) * this.k - this.v * this.c) * h; this.x += this.v * h; return this.x; } }

export class Motion {
  constructor(bones) { this.b = bones; this.phase = 0; this.t = Math.random() * 6; this.w = this.gl = this.air = this.squash = 0; this.atk = 0; this.kind = 0; this.s = Object.fromEntries(['padL', 'padR', 'flapFL', 'flapFR', 'flapBL', 'flapBR'].map((n) => [n, new Spring(n.startsWith('pad') ? 170 : 90, n.startsWith('pad') ? 11 : 9)])); this.lift = new Spring(150, 10); }
  attack(kind) { this.atk = 1; this.kind = kind; }

  /** s = { speed, grounded, gliding, vy } */
  update(dt, s) {
    this.t += dt; const b = this.b, run = Math.min(1, s.speed / 7), fast = clamp((s.speed - 6) / 4);
    if (s.grounded && this.wasUp) this.squash = Math.min(1, 0.45 + this.fell * 0.08); this.wasUp = !s.grounded; this.fell = Math.max(0, -(s.vy || 0)); this.squash = damp(this.squash, 0, 8, dt);
    this.w = damp(this.w, s.grounded ? run : 0, 12, dt); this.gl = damp(this.gl, s.gliding ? 1 : 0, 9, dt); this.air = damp(this.air, s.grounded || s.gliding ? 0 : 1, 10, dt); this.phase += dt * (5 + s.speed * 1.15);
    const { w, gl, air, phase: p, squash: q } = this, S = Math.sin(p), C = Math.cos(p), idle = Math.sin(this.t * 2.1), sway = Math.sin(this.t * 0.8) * (1 - w), free = (1 - gl) * (1 - air);
    // legs: a knee folds while its leg swings forward
    const leg = (th, sh, ft, k, jump, glide, bend) => { const sn = S * k, up = Math.max(0, C * k); th.rotation.x = (-(sn * 0.9 + 0.16) * w * (1 + fast * 0.15) - q * 0.5) * free + jump * air + glide * gl; sh.rotation.x = (w * (0.22 + up * up * (1.15 + fast * 0.5)) + q * 1) * free + bend * air + 0.35 * gl; ft.rotation.x = (w * (sn * 0.35 - 0.05) - q * 0.45) * free + 0.35 * air + 0.7 * gl; };
    leg(b.thighL, b.shinL, b.footL, 1, -0.95, 0.42, 1.25); leg(b.thighR, b.shinR, b.footR, -1, 0.12, 0.62, 0.7);
    b.thighL.rotation.z = 0.05 * (1 - w); b.thighR.rotation.z = -0.05 * (1 - w);
    b.hips.position.y = 0.66 + (Math.abs(C) * 0.05 - 0.025) * w + idle * 0.005 * (1 - w) - q * 0.11; b.hips.rotation.set(lerp(w * 0.06, 0.55, gl), -S * 0.13 * w, sway * 0.025);
    b.spine.rotation.set(w * (0.1 + fast * 0.08) + gl * 0.12 + q * 0.18, S * 0.1 * w, -sway * 0.03); b.chest.rotation.set(w * 0.08 + idle * 0.018 * (1 - w) + gl * 0.1 + q * 0.1, S * 0.17 * w, -sway * 0.02);
    b.neck.rotation.x = -w * 0.08 - gl * 0.35; b.head.rotation.set(-w * 0.1 - gl * 0.4 - q * 0.15 + idle * 0.012, -S * 0.12 * w + Math.sin(this.t * 0.55) * 0.12 * (1 - w) * free, sway * 0.03);
    // arms
    const az = 0.13 + air * 0.75 + w * 0.05; let lx = lerp(S * 0.8 * w - air * 1.1, -2.7, gl), rx = lerp(-S * 0.65 * w - air * 0.6, -2.7, gl), lz = lerp(az, 0.5, gl), rz = -lz, le = -(0.2 + w * (0.75 + fast * 0.35) + air * 0.3) * (1 - gl), re = le * 0.8, body = 0;
    if (this.atk > 0) {
      this.atk = Math.max(0, this.atk - dt / (this.kind >= 3 ? 0.62 : 0.32)); const k = 1 - this.atk, e = Math.sin(Math.min(1, k * 1.25) * Math.PI);
      if (this.kind >= 3) { rx = lerp(rx, -2.8, e); lx = lerp(lx, -2.4, e); re = lerp(re, -0.15, e); le = lerp(le, -0.35, e); b.hips.position.y += e * 0.1; b.chest.rotation.x -= e * 0.22; body = e; } else { const d = this.kind === 1 ? -1 : 1; rx = lerp(rx, -1.6, e); rz += e * d * 0.75; re = lerp(re, -0.1, e); lx = lerp(lx, 0.55, e); b.chest.rotation.y += e * d * -0.6; b.spine.rotation.y += e * d * -0.25; b.head.rotation.y += e * d * 0.6; b.spine.rotation.x += e * 0.14; body = e * 0.6; }
    }
    b.armL.rotation.set(lx, 0, lz); b.armR.rotation.set(rx, 0, rz); b.foreL.rotation.set(le, 0, -0.06); b.foreR.rotation.set(re, 0, 0.06); b.handL.rotation.set(-0.1, 0, 0);
    // loose armour: shoulder plates ride up with the arm, coat tails and hip plates answer the thighs and the air
    const bounce = this.lift.to(-Math.abs(C) * w * 0.5 + (s.grounded ? 0 : clamp(-(s.vy || 0) * 0.06, -0.4, 0.7)), dt), P = this.s;
    b.padL.rotation.set(P.padL.to(lx * 0.3 + body * -0.2, dt), 0, lz * 0.42 + bounce * 0.3); b.padR.rotation.set(P.padR.to(rx * 0.3 + body * -0.2, dt), 0, rz * 0.42 - bounce * 0.3);
    const wind = Math.min(1.1, s.speed * 0.085) + gl * 0.5, fl = Math.min(0, b.thighL.rotation.x), fr = Math.min(0, b.thighR.rotation.x), bl = Math.max(0, b.thighL.rotation.x), br = Math.max(0, b.thighR.rotation.x), puff = Math.max(0, bounce) * 0.9;
    b.flapFL.rotation.set(P.flapFL.to(fl * 0.95 + wind * 0.12 - puff, dt), 0, 0.05 + puff * 0.3); b.flapFR.rotation.set(P.flapFR.to(fr * 0.95 + wind * 0.12 - puff, dt), 0, -0.05 - puff * 0.3);
    b.flapBL.rotation.set(P.flapBL.to(bl * 0.6 + wind * 0.75 + puff, dt), 0, 0.05); b.flapBR.rotation.set(P.flapBR.to(br * 0.6 + wind * 0.75 + puff, dt), 0, -0.05);
  }
}
