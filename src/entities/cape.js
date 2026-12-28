// The cape: a cloth sheet pinned to the shoulders. It feels wind, speed, rain, the hero's own body, the ground and anything solid nearby.
import { THREE } from '../world/util3d.js';
import { air } from '../world/air.js';
import { bake } from '../world/pbr.js';
import { Cloth } from './cloth.js';

const COLS = 11, ROWS = 13, TOP = 0.185, HEM = 0.47, LEN = 0.93;
/* the body as balls, [height, radius] on the way down: chest, waist, then the coat skirt */
const TRUNK = [['chest', 0.1, 0.212], ['chest', -0.02, 0.214], ['spine', 0.02, 0.19], ['hips', 0.06, 0.18], ['hips', -0.03, 0.215], ['hips', -0.12, 0.262], ['hips', -0.21, 0.3], ['head', 0.25, 0.29], ['thighL', -0.2, 0.12], ['thighR', -0.2, 0.12], ['shinL', -0.1, 0.105], ['shinR', -0.1, 0.105], ['shinL', -0.24, 0.1], ['shinR', -0.24, 0.1]];
/** What the world tells every cape. world.js fills this in. */
export const AROUND = { wind: (x, y, z, o) => { o[0] = 0.6; o[1] = 0; o[2] = 0.3; }, ground: null, posts: () => [], wet: 0 };

let weave;
const weaveMap = () => (weave ||= (() => { const t = bake(64, (u, v) => { const a = Math.sin(u * Math.PI * 16), b = Math.sin(v * Math.PI * 16); return { c: [1, 1, 1], h: (Math.sin(u * Math.PI * 8) * Math.sin(v * Math.PI * 8) > 0 ? Math.abs(a) : Math.abs(b)) * 0.5 }; }, 1.6).normalMap; t.repeat.set(11, 15); return t; })());

/* each element cuts its own hem: waves, spikes, petals, plates. Returns how far up the cloth is cut at u. */
const HEMS = { hydro: (u) => 0.03 + 0.03 * Math.sin(u * Math.PI * 6), acid: (u) => 0.11 * Math.abs(((u * 5) % 1) * 2 - 1), alkali: (u) => 0.075 * (1 - Math.sqrt(Math.max(0, 1 - (((u * 4) % 1) * 2 - 1) ** 2))), heat: (u) => (Math.abs(((u * 3 + 0.5) % 1) - 0.5) < 0.035 ? 0.24 : 0) };
const SIGN = {
  hydro: (g) => { g.moveTo(0, -46); g.bezierCurveTo(34, 0, 34, 42, 0, 42); g.bezierCurveTo(-34, 42, -34, 0, 0, -46); },
  acid: (g) => { g.moveTo(0, -46); g.lineTo(42, 34); g.lineTo(-42, 34); g.closePath(); },
  alkali: (g) => { for (let i = 0; i < 6; i++) { const a = (i / 6) * 6.2832; g[i ? 'lineTo' : 'moveTo'](Math.sin(a) * 44, Math.cos(a) * 44); } g.closePath(); },
  heat: (g) => { g.moveTo(4, -52); g.bezierCurveTo(8, -18, 40, -8, 30, 26); g.bezierCurveTo(24, 46, -24, 46, -30, 26); g.bezierCurveTo(-36, 4, -14, 2, -12, -18); g.bezierCurveTo(-4, -10, 4, -30, 4, -52); },
};
function paint(h) {
  const W = 256, H = 384, make = () => { const c = document.createElement('canvas'); c.width = W; c.height = H; return [c, c.getContext('2d')]; }, [c, g] = make(), [ec, e] = make(), cut = HEMS[h.role], edge = (x) => H - cut(x / W) * H;
  const outline = (x, inset) => { x.beginPath(); x.moveTo(inset, -9); x.lineTo(W - inset, -9); for (let k = W - inset; k >= inset; k -= 2) x.lineTo(k, edge(k) - inset); x.closePath(); };
  outline(g, 0); g.clip(); const s = g.createLinearGradient(0, 0, 0, H); s.addColorStop(0, h.dark); s.addColorStop(0.45, h.main); s.addColorStop(1, h.dark); g.fillStyle = s; g.fillRect(0, 0, W, H);
  g.globalAlpha = 0.1; g.fillStyle = '#000'; for (let i = 0; i < 9; i++) g.fillRect(i * 32 - 3, 0, 9, H); g.globalAlpha = 1;
  e.fillStyle = '#000'; e.fillRect(0, 0, W, H); for (const [x, col, wide] of [[g, h.light, 13], [e, '#fff', 5]]) { x.strokeStyle = col; x.lineWidth = wide; x.lineJoin = 'round'; outline(x, x === g ? 6 : 15); x.stroke(); x.save(); x.translate(W / 2, H * 0.46); x.scale(1.15, 1.15); x.lineWidth = x === g ? 12 : 6; x.beginPath(); SIGN[h.role](x); x.stroke(); x.restore(); }
  const tex = (k) => { const t = new THREE.CanvasTexture(k); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t; }; return { map: tex(c), emissiveMap: tex(ec) };
}

export class Cape {
  constructor(h, bones) {
    this.bones = bones; this.cloth = new Cloth(COLS, ROWS, (i, j) => this.shape(i, j)); const n = COLS * ROWS, g = this.geo = new THREE.BufferGeometry(), uv = new Float32Array(n * 2), idx = [];
    for (let j = 0; j < ROWS; j++) for (let i = 0; i < COLS; i++) { uv.set([1 - i / (COLS - 1), 1 - j / (ROWS - 1)], (j * COLS + i) * 2); if (i + 1 < COLS && j + 1 < ROWS) { const a = j * COLS + i; idx.push(a, a + 1, a + COLS, a + 1, a + COLS + 1, a + COLS); } }
    g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(n * 3), 3).setUsage(THREE.DynamicDrawUsage)); g.setAttribute('normal', new THREE.BufferAttribute(new Float32Array(n * 3), 3).setUsage(THREE.DynamicDrawUsage)); g.setAttribute('uv', new THREE.BufferAttribute(uv, 2)); g.setIndex(idx);
    const tex = paint(h), m = this.mat = new THREE.MeshStandardMaterial({ ...tex, normalMap: weaveMap(), roughness: 0.96, metalness: 0, side: THREE.DoubleSide, alphaTest: 0.5, emissive: h.accent, emissiveIntensity: 1 }); m.normalScale.set(0.55, 0.55);
    this.u = { uLining: { value: new THREE.Color(h.accent).lerp(new THREE.Color(h.main), 0.35).multiplyScalar(0.62) }, uGlow: { value: 1 } };
    m.onBeforeCompile = (s) => {
      air(s); Object.assign(s.uniforms, this.u);
      s.fragmentShader = `uniform vec3 uLining; uniform float uWet, uGlow, uNight;\n${s.fragmentShader}`
        .replace('#include <map_fragment>', '#include <map_fragment>\n if (!gl_FrontFacing) diffuseColor.rgb = uLining; diffuseColor.rgb *= 1. - uWet * .34;')
        .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\n totalEmissiveRadiance *= (gl_FrontFacing ? 1. : 0.) * uGlow * (.18 + uNight * 1.1);')
        .replace('#include <opaque_fragment>', 'outgoingLight += diffuseColor.rgb * pow(1. - clamp(dot(normal, normalize(vViewPosition)), 0., 1.), 3.) * .35 * (1. - uNight * .6);\n#include <opaque_fragment>');
    };
    m.customProgramCacheKey = () => 'cape'; this.mesh = new THREE.Mesh(g, m); this.mesh.castShadow = true; this.mesh.frustumCulled = false; this.m = new THREE.Matrix4(); this.inv = new THREE.Matrix4(); this.v = new THREE.Vector3(); this.rested = false;
  }
  /** Resting shape in the hero's own space: wrapped round the shoulders, flaring to the hem. */
  shape(i, j) { const a = (i / (COLS - 1) - 0.5) * 2, k = j / (ROWS - 1), wide = TOP + (HEM - TOP) * k ** 0.85; return [a * wide * (1 - Math.abs(a) * 0.05), 1.155 - LEN * k - Math.abs(a) ** 3 * 0.028 * (1 - k), -0.165 - 0.165 * Math.sin(k * 2) + a * a * (0.12 - k * 0.02)]; }
  tint(c, on) { this.mat.emissive.set(c); this.u.uGlow.value = on; }

  /** root holds the hero in the world. Call after the bones have moved. */
  update(dt, root, live = true) {
    const { cloth: c, bones: b, v } = this; if (!live && this.rested) return; const w = b.chest.matrixWorld, rest = this.rest ||= Array.from({ length: COLS }, (_, i) => { const [x, y, z] = this.shape(i, 0); return new THREE.Vector3(x, y - 0.94, z); });
    const frame = (x, y, z, o) => { v.set(x, y, z).applyMatrix4(root.matrixWorld); o[0] = v.x; o[1] = v.y; o[2] = v.z; }, turn = Math.abs(Math.sin((root.rotation.y - (this.yaw ?? root.rotation.y)) / 2)); this.yaw = root.rotation.y; if (!c.ready || turn > 0.42) c.lay(frame); else if (live) c.aim(frame); // a jump round, as in fast travel, starts afresh
    rest.forEach((r, i) => { v.copy(r).applyMatrix4(w); c.pins[i * 3] = v.x; c.pins[i * 3 + 1] = v.y; c.pins[i * 3 + 2] = v.z; });
    if (live) {
      const k = root.scale.x, balls = this.balls ||= [], h = b.hips.matrixWorld.elements, f = Math.hypot(h[8], h[10]) || 1, nx = h[8] / f, nz = h[10] / f; balls.length = 0; for (const [n, y, r] of TRUNK) { v.set(0, y, 0).applyMatrix4(b[n].matrixWorld); balls.push(v.x, v.y, v.z, r * k); }
      const p = root.position; c.update(dt, { wind: AROUND.wind, ground: AROUND.ground, posts: AROUND.posts(p.x, p.y, p.z), balls, front: [nx, nz, h[12] * nx + h[14] * nz + 0.03], weight: 1 + AROUND.wet * 0.9, drag: 0.985 - AROUND.wet * 0.02, memory: 0.004 });
    }
    // back into the hero's space, so hiding, fading and removing the hero takes the cape too
    const inv = this.inv.copy(root.matrixWorld).invert(), P = this.geo.attributes.position, N = this.geo.attributes.normal, e = inv.elements, s = root.scale.x; for (let q = 0; q < c.n; q++) { v.set(c.p[q * 3], c.p[q * 3 + 1], c.p[q * 3 + 2]).applyMatrix4(inv); P.setXYZ(q, v.x, v.y, v.z); const x = c.nrm[q * 3], y = c.nrm[q * 3 + 1], z = c.nrm[q * 3 + 2]; N.setXYZ(q, (e[0] * x + e[4] * y + e[8] * z) * s, (e[1] * x + e[5] * y + e[9] * z) * s, (e[2] * x + e[6] * y + e[10] * z) * s); } P.needsUpdate = N.needsUpdate = true; this.rested = true;
  }
  dispose() { this.geo.dispose(); this.mat.map.dispose(); this.mat.emissiveMap.dispose(); this.mat.dispose(); }
}
