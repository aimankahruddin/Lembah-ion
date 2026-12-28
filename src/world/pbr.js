// Physically based surfaces: polished metal, matte fabric, baked tiles, and the light around them.
import { THREE } from './util3d.js';
import { AIR, air } from './air.js';

/* [roughness, metalness, glow]. Glow parts take the colour of the hero's element. */
export const FAB = [0.95, 0, 0], COAT = [0.86, 0, 0], LEA = [0.55, 0, 0], SKIN = [0.68, 0, 0], HAIR = [0.46, 0, 0], MET = [0.16, 1, 0], SAT = [0.36, 1, 0], GEM = [0.1, 0, 1];

/** One material for a whole character: every vertex says how rough, how metallic and how element-coloured it is. */
export function pbrMat({ keep = 0, ...o } = {}) {
  const m = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 1, metalness: 1, ...o }), u = m.userData.u = { uElem: { value: new THREE.Color('#7fd8f2') }, uGlow: { value: 1 }, uFlash: { value: 0 }, uTrue: { value: keep } }; // keep = how much of its own colour shows whatever the light
  m.onBeforeCompile = (s) => {
    air(s); Object.assign(s.uniforms, u);
    s.vertexShader = `attribute vec3 pbr; varying vec3 vPbr, vRest;\n${s.vertexShader}`.replace('#include <begin_vertex>', '#include <begin_vertex>\n vPbr = pbr; vRest = position;');
    s.fragmentShader = `varying vec3 vPbr, vRest; uniform vec3 uElem; uniform float uGlow, uFlash, uTrue, uKeep, uWet, uNight;\n${s.fragmentShader}`
      .replace('#include <color_fragment>', '#include <color_fragment>\n float cloth = (1. - step(.5, vPbr.y)) * smoothstep(.75, .9, vPbr.x); diffuseColor.rgb = mix(diffuseColor.rgb, uElem, vPbr.z * .9) * (1. - uWet * cloth * .28);')
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = vPbr.x * (1. - uWet * .3);')
      .replace('#include <metalnessmap_fragment>', 'float metalnessFactor = vPbr.y;')
      // a woven grain on fabric, faded out before it can shimmer
      .replace('#include <normal_fragment_maps>', '#include <normal_fragment_maps>\n { vec3 q = vRest * 330.; float k = cloth * .16 * (1. - smoothstep(.5, 1.6, length(fwidth(q)))); normal = normalize(normal + (sin(q.x + q.z) * vec3(1., 0., 0.) + sin(q.y) * vec3(0., 1., 0.)) * k); }')
      .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\n totalEmissiveRadiance += uElem * vPbr.z * uGlow * (.35 + uNight * .8) + vec3(uFlash);')
      // fabric fuzz catches light at the rim, metal does not
      .replace('#include <opaque_fragment>', 'outgoingLight += diffuseColor.rgb * cloth * pow(1. - clamp(dot(normal, normalize(vViewPosition)), 0., 1.), 3.) * .3 * (1. - uNight * .6); outgoingLight = mix(outgoingLight, diffuseColor.rgb, uKeep * uTrue);\n#include <opaque_fragment>');
  };
  m.customProgramCacheKey = () => 'pbrMat'; return m;
}

/** Bakes a tile from fn(u, v) => { c: [r, g, b] 0..1, h: height, r: roughness, m: metalness, e: glow }. */
export function bake(n, fn, bump = 2) {
  const canvas = () => { const c = document.createElement('canvas'); c.width = c.height = n; const x = c.getContext('2d'); return [c, x, x.createImageData(n, n)]; }, H = new Float32Array(n * n), [cc, cx, ci] = canvas(), [oc, ox, oi] = canvas(), [nc, nx, ni] = canvas(), [ec, ex, ei] = canvas(); let glow = false;
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) { const o = fn((x + 0.5) / n, 1 - (y + 0.5) / n), k = (y * n + x) * 4; H[y * n + x] = o.h || 0; for (let i = 0; i < 3; i++) { ci.data[k + i] = o.c[i] * 255; ei.data[k + i] = (o.e?.[i] || 0) * 255; } glow ||= !!o.e; oi.data[k] = 255; oi.data[k + 1] = (o.r ?? 0.9) * 255; oi.data[k + 2] = (o.m || 0) * 255; ci.data[k + 3] = oi.data[k + 3] = ei.data[k + 3] = 255; }
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) { const h = (a, b) => H[((b + n) % n) * n + ((a + n) % n)], dx = (h(x - 1, y) - h(x + 1, y)) * bump, dy = (h(x, y + 1) - h(x, y - 1)) * bump, l = Math.hypot(dx, dy, 1), k = (y * n + x) * 4; ni.data[k] = (dx / l * 0.5 + 0.5) * 255; ni.data[k + 1] = (dy / l * 0.5 + 0.5) * 255; ni.data[k + 2] = (1 / l * 0.5 + 0.5) * 255; ni.data[k + 3] = 255; }
  const tex = (c, x, d, srgb) => { x.putImageData(d, 0, 0); const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = srgb ? 4 : 1; if (srgb) t.colorSpace = THREE.SRGBColorSpace; return t; };
  return { map: tex(cc, cx, ci, true), orm: tex(oc, ox, oi), normalMap: tex(nc, nx, ni), emissiveMap: glow ? tex(ec, ex, ei, true) : null };
}

/** The light that polished things reflect: a studio for portraits, or the live sky with the ground and the town's lamps. */
export class EnvLight {
  constructor(renderer, sky = new THREE.MeshBasicMaterial()) {
    this.r = renderer; this.pm = new THREE.PMREMGenerator(renderer); this.scene = new THREE.Scene(); this.key = null; this.wait = 0; const box = (w, h, c, k, x, y, z) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ color: new THREE.Color(c).multiplyScalar(k), side: THREE.DoubleSide, fog: false })); m.position.set(x, y, z); m.lookAt(0, 0, 0); return m; };
    this.studio = new THREE.Group(); this.studio.add(new THREE.Mesh(new THREE.SphereGeometry(40, 16, 12), new THREE.MeshBasicMaterial({ color: '#a8b8c6', side: THREE.BackSide })), box(16, 8, '#fff4de', 6, 9, 12, 14), box(9, 16, '#dcebff', 5, -15, 5, 8), box(16, 3, '#ffffff', 4, 0, 2, 16), box(30, 30, '#6d6456', 1, 0, -10, 0)); this.scene.add(this.studio);
    this.out = new THREE.Group(); this.sky = new THREE.Mesh(new THREE.SphereGeometry(60, 24, 16), sky); this.ground = new THREE.MeshBasicMaterial({ color: '#5a6644', fog: false }); const g = new THREE.Mesh(new THREE.CircleGeometry(59, 32).rotateX(-Math.PI / 2), this.ground); g.position.y = -4;
    this.town = new THREE.Group(); [['#ffb45e', 0], ['#58d6ff', 1.1], ['#ff6a9a', 2.3], ['#ffd98a', 3.4], ['#8a7bff', 4.5], ['#7dffb0', 5.5]].forEach(([c, a], i) => this.town.add(box(5, 9 + (i % 3) * 4, c, 5, Math.sin(a) * 26, 6 + (i % 2) * 7, Math.cos(a) * 26))); this.out.add(this.sky, g, this.town); this.scene.add(this.out); this.out.visible = false;
  }
  make(studio) { this.studio.visible = !!studio; this.out.visible = !studio; const old = this.rt; this.rt = this.pm.fromScene(this.scene, studio ? 0.03 : 0, 0.1, 200, { size: 128 }); if (old) old.dispose(); return this.rt.texture; }
  /** Rebuilds the reflections only when the sky has really changed. */
  update(dt, target, key, night, every = 2.5) { this.wait -= dt; if (key === this.key || this.wait > 0) return; this.key = key; this.wait = every; this.ground.color.set('#5a6644').multiplyScalar(1 - night * 0.8); target.environment = this.make(false); }
}
export { AIR };
