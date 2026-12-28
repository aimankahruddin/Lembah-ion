import * as THREE from '../../vendor/three.module.min.js';
import { air } from './air.js';
export { THREE };

/* seeded random so the world is the same on every machine */
export function rng(seed) {
  let a = seed >>> 0;
  return () => { a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}
const P = (() => { const r = rng(7), p = [...Array(256).keys()]; for (let i = 255; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [p[i], p[j]] = [p[j], p[i]]; } return [...p, ...p]; })();
const V = (() => { const r = rng(11); return Float32Array.from({ length: 256 }, () => r()); })();
export function noise(x, y) {
  const xi = Math.floor(x), yi = Math.floor(y), xf = x - xi, yf = y - yi;
  const u = xf * xf * (3 - 2 * xf), v = yf * yf * (3 - 2 * yf);
  const h = (i, j) => V[P[P[(xi + i) & 255] + ((yi + j) & 255)]];
  return (h(0, 0) * (1 - u) + h(1, 0) * u) * (1 - v) + (h(0, 1) * (1 - u) + h(1, 1) * u) * v;
}
export const fbm = (x, y, o = 4) => { let s = 0, a = 0.5, f = 1; for (let i = 0; i < o; i++) { s += a * noise(x * f, y * f); f *= 2.03; a *= 0.5; } return s; };
export const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
export const lerp = (a, b, t) => a + (b - a) * t;
export const smooth = (a, b, x) => { const t = clamp((x - a) / (b - a)); return t * t * (3 - 2 * t); };
export const damp = (a, b, k, dt) => lerp(a, b, 1 - Math.exp(-k * dt));
export const dist2 = (x1, z1, x2, z2) => Math.hypot(x1 - x2, z1 - z2);

const ramp = new THREE.DataTexture(new Uint8Array([118, 176, 232, 255]), 4, 1, THREE.RedFormat);
ramp.minFilter = ramp.magFilter = THREE.NearestFilter;
ramp.needsUpdate = true;

export const toon = (o = {}) => new THREE.MeshToonMaterial({ gradientMap: ramp, vertexColors: true, ...o });
export const toonMat = toon();
/** For anything whose colour is an observation: metals, precipitates, ions, residues. */
export const chemMat = toon(); chemMat.userData.keep = 1;
export const glowMat = new THREE.MeshBasicMaterial({ vertexColors: true });

/** Back faces pushed along normals: a cheap ink outline. */
export function outlineMaterial(width = 0.018, color = 0x1c2b2a) {
  const m = new THREE.MeshBasicMaterial({ color, side: THREE.BackSide });
  m.onBeforeCompile = (s) => { air(s); s.vertexShader = s.vertexShader.replace('#include <begin_vertex>', `vec3 transformed = position + normalize(normal) * ${width.toFixed(4)};`); };
  m.customProgramCacheKey = () => `ol${width}`;
  return m;
}

/** Merges coloured primitives into one geometry, so a whole body part is a single draw call. */
export class Geo {
  constructor() { this.parts = []; this.bone = null; this.pbr = null; this.base = null; }
  add(g, color, { p = [0, 0, 0], r = [0, 0, 0], s = 1 } = {}) {
    const m = new THREE.Matrix4().compose(new THREE.Vector3(...p), new THREE.Quaternion().setFromEuler(new THREE.Euler(...r)), Array.isArray(s) ? new THREE.Vector3(...s) : new THREE.Vector3(s, s, s)); if (this.base) m.premultiply(this.base);
    this.parts.push({ g: g.index ? g.toNonIndexed() : g.clone(), color: new THREE.Color(color), m, bone: this.bone, pbr: this.pbr });
    return this;
  }
  /** What follows belongs to this bone (an index, or (x, y, z) => [[index, weight], ...]) and is placed from `at`. */
  on(bone, at = [0, 0, 0], s = 1) { this.bone = bone; this.base = new THREE.Matrix4().makeScale(s, s, s).setPosition(...at); return this; }
  /** Surface of what follows: [roughness, metalness, glow]. */
  as(pbr) { this.pbr = pbr; return this; }
  box(w, h, d, c, o) { return this.add(new THREE.BoxGeometry(w, h, d), c, o); }
  ball(r, c, o, seg = 14) { return this.add(new THREE.SphereGeometry(r, seg, Math.max(6, Math.round(seg * 0.7))), c, o); }
  cyl(r1, r2, h, c, o, seg = 14, open = false) { return this.add(new THREE.CylinderGeometry(r1, r2, h, seg, 1, open), c, o); }
  cone(r, h, c, o, seg = 10) { return this.add(new THREE.ConeGeometry(r, h, seg), c, o); }
  cap(r, h, c, o) { return this.add(new THREE.CapsuleGeometry(r, h, 4, 10), c, o); }
  tor(r, t, c, o, arc = Math.PI * 2) { return this.add(new THREE.TorusGeometry(r, t, 8, 28, arc), c, o); }
  ico(r, c, o, d = 0) { return this.add(new THREE.IcosahedronGeometry(r, d), c, o); }
  lathe(pts, c, o, seg = 18) { if (pts[0][1] > pts.at(-1)[1]) pts = [...pts].reverse(); return this.add(new THREE.LatheGeometry(pts.map(([x, y]) => new THREE.Vector2(x, y)), seg), c, o); }
  build() {
    let n = 0;
    for (const p of this.parts) n += p.g.attributes.position.count;
    const pos = new Float32Array(n * 3), nor = new Float32Array(n * 3), col = new Float32Array(n * 3), rig = this.parts.some((p) => p.bone !== null), phys = this.parts.some((p) => p.pbr);
    const si = rig && new Uint16Array(n * 4), sw = rig && new Float32Array(n * 4), pb = phys && new Float32Array(n * 3);
    let o = 0;
    for (const { g, color, m, bone, pbr } of this.parts) {
      g.applyMatrix4(m);
      if (m.determinant() < 0) { const a = g.attributes.position.array, b = g.attributes.normal.array; for (let i = 0; i < a.length; i += 9) for (let k = 0; k < 3; k++) { [a[i + k], a[i + 3 + k]] = [a[i + 3 + k], a[i + k]]; [b[i + k], b[i + 3 + k]] = [b[i + 3 + k], b[i + k]]; } }
      pos.set(g.attributes.position.array, o); nor.set(g.attributes.normal.array, o);
      for (let i = 0; i < g.attributes.position.count; i++) { col[o + i * 3] = color.r; col[o + i * 3 + 1] = color.g; col[o + i * 3 + 2] = color.b; }
      if (phys) for (let i = 0; i < g.attributes.position.count; i++) pb.set(pbr || [0.9, 0, 0], o + i * 3);
      if (rig) for (let i = 0; i < g.attributes.position.count; i++) { const k = o + i * 3, w = typeof bone === 'function' ? bone(pos[k], pos[k + 1], pos[k + 2]).sort((a, b) => b[1] - a[1]).slice(0, 4) : [[bone || 0, 1]], t = w.reduce((q, x) => q + x[1], 0) || 1; w.forEach(([b, v], j) => { si[(o / 3 + i) * 4 + j] = b; sw[(o / 3 + i) * 4 + j] = v / t; }); }
      o += g.attributes.position.count * 3;
    }
    const out = new THREE.BufferGeometry();
    out.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    out.setAttribute('normal', new THREE.BufferAttribute(nor, 3));
    out.setAttribute('color', new THREE.BufferAttribute(col, 3));
    if (phys) out.setAttribute('pbr', new THREE.BufferAttribute(pb, 3));
    if (rig) { out.setAttribute('skinIndex', new THREE.BufferAttribute(si, 4)); out.setAttribute('skinWeight', new THREE.BufferAttribute(sw, 4)); }
    this.parts = null;
    return out;
  }
  mesh({ outline, mat = toonMat, shadow = true } = {}) {
    const m = new THREE.Mesh(this.build(), mat);
    m.castShadow = shadow; m.receiveShadow = false;
    if (outline) { const o = new THREE.Mesh(m.geometry, outline); o.raycast = () => {}; m.add(o); }
    return m;
  }
}

let glowTex;
export function glowTexture() {
  if (glowTex) return glowTex;
  const c = document.createElement('canvas'); c.width = c.height = 64;
  const g = c.getContext('2d'), r = g.createRadialGradient(32, 32, 0, 32, 32, 32);
  r.addColorStop(0, 'rgba(255,255,255,1)'); r.addColorStop(0.35, 'rgba(255,255,255,.45)'); r.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = r; g.fillRect(0, 0, 64, 64);
  glowTex = new THREE.CanvasTexture(c);
  return glowTex;
}
export function glow(color, size, opacity = 0.8) {
  const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTexture(), color, transparent: true, opacity, blending: THREE.AdditiveBlending, depthWrite: false }));
  s.scale.setScalar(size);
  return s;
}
export const glass = (color = 0xcfeff0, opacity = 0.3) => new THREE.MeshPhongMaterial({ color, transparent: true, opacity, shininess: 120, specular: 0xffffff, side: THREE.DoubleSide, depthWrite: false });
