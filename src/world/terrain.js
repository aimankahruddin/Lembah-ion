import { THREE, noise, fbm, clamp, lerp, smooth, dist2 } from './util3d.js';
import { SIZE, WATER_Y, EDGE, ZONES, LAKE, POND, PATCHES, PLACES, PATHS, CITY } from './layout.js';
import { air } from './air.js';

const N = 200, STEP = SIZE / N, HALF = SIZE / 2;

function pathDistance(x, z) {
  let d = 1e9;
  for (const line of PATHS) for (let i = 1; i < line.length; i++) {
    const [ax, az] = line[i - 1], [bx, bz] = line[i];
    const vx = bx - ax, vz = bz - az, t = clamp(((x - ax) * vx + (z - az) * vz) / (vx * vx + vz * vz));
    d = Math.min(d, Math.hypot(x - ax - vx * t, z - az - vz * t));
  }
  return d;
}

function rawHeight(x, z) {
  let h = 2.2 + (fbm(x * 0.016 + 9, z * 0.016 + 4) - 0.47) * 13;
  const w = (id, inner, outer) => { const c = ZONES.find((o) => o.id === id); return 1 - smooth(inner, outer, dist2(x, z, c.x, c.z)); };
  // zone 1: a shallow basin
  h = lerp(h, 2 + (fbm(x * 0.03, z * 0.03) - 0.47) * 4, w('z1', 40, 80));
  // zone 2: terraces climbing west, like highland farms
  const t2 = w('z2', 34, 62);
  if (t2 > 0) { const s = (-78 - x) / 14 + (fbm(x * 0.02, z * 0.02) - 0.5) * 1.6, k = Math.floor(s), f = smooth(0.62, 1, s - k); h = lerp(h, 3 + clamp(k + f, 0, 5) * 2.1, t2); }
  // zone 3: soft mounds
  h = lerp(h, 3.4 + (fbm(x * 0.045 + 3, z * 0.045) - 0.47) * 7, w('z3', 30, 60));
  // zone 4: raised burnt plateau
  h = lerp(h, 13 + (fbm(x * 0.05, z * 0.05 + 8) - 0.47) * 6, w('z4', 34, 66));
  // zone 5: ringed crater
  const d5 = dist2(x, z, PLACES.arena[0], PLACES.arena[1]);
  h = lerp(h, 9 + smooth(27, 38, d5) * 5 * (1 - smooth(0.1, 0.5, clamp(1 - Math.abs(x - 72) / 14) * (z > -100 ? 1 : 0))), w('z5', 32, 60));
  // the town stands on a low, level shelf
  h = lerp(h, 8, 1 - smooth(CITY.r, CITY.r + 24, dist2(x, z, CITY.x, CITY.z)));
  // lakes
  const dl = dist2(x, z, LAKE.x, LAKE.z), dp = dist2(x, z, POND.x, POND.z);
  h = lerp(-3.4, h, smooth(LAKE.r * 0.45, LAKE.r + 6, dl));
  h = lerp(-2.2, h, smooth(POND.r * 0.35, POND.r + 5, dp));
  // paths are worn flat
  const pd = pathDistance(x, z);
  if (pd < 7) h -= (1 - smooth(1, 7, pd)) * 0.25;
  // mountains close the valley
  const e = Math.hypot(x, z);
  h += smooth(EDGE - 14, EDGE + 26, e) * (34 + noise(x * 0.04, z * 0.04) * 26);
  return h;
}

/* flat pads under buildings */
const PADS = [[...PLACES.totem, 6], [...PLACES.shrine, 5], [...PLACES.lanterns, 6], [...PLACES.obelisk, 5], [...PLACES.bench, 6], [...PLACES.gate, 6], [...PLACES.spill, 13], [...PLACES.bog, 13], [...PLACES.burette, 6], [...PLACES.forge, 13], [...PLACES.ores, 22], [...PLACES.arena, 26], [CITY.x, CITY.z, CITY.r + 3], ...PATCHES.map((p) => [p.x, p.z, p.r]), ...ZONES.map((z) => [...z.waypoint, 3])];

const C = (h) => new THREE.Color(h);
const COL = {
  dry: C('#dcc48c'), dry2: C('#cbb074'), grass: C('#79b24a'), grass2: C('#9cc65a'), deep: C('#4f9446'), terrace: C('#86b94f'), moss: C('#4aa37b'), moss2: C('#6cbf94'),
  burnt: C('#5a4a48'), burnt2: C('#7d5a4c'), stone: C('#b9b1c4'), stone2: C('#9f97b2'), rock: C('#c9c4b2'), rock2: C('#a6a08f'), path: C('#d9bd86'), sand: C('#eddcab'), acid: C('#c9553d'), acid2: C('#e6a23b'), alkali: C('#d8d3f0'), alkali2: C('#8f86d6'), bed: C('#5d9c9a'),
};

/** Tileable cell pattern: value is the distance to the nearest cell border. */
function crackTexture() {
  const n = 256, k = 7, pts = [];
  for (let j = 0; j < k; j++) for (let i = 0; i < k; i++) pts.push([(i + 0.15 + noise(i * 3.7, j * 5.1) * 0.8) / k, (j + 0.15 + noise(j * 4.3 + 9, i * 2.9) * 0.8) / k]);
  const c = document.createElement('canvas'); c.width = c.height = n; const x = c.getContext('2d'), im = x.createImageData(n, n);
  for (let py = 0; py < n; py++) for (let px = 0; px < n; px++) {
    let a = 9, b = 9; const u = px / n, v = py / n;
    for (const [qx, qy] of pts) { let dx = Math.abs(u - qx), dy = Math.abs(v - qy); if (dx > 0.5) dx = 1 - dx; if (dy > 0.5) dy = 1 - dy; const d = Math.hypot(dx, dy); if (d < a) { b = a; a = d; } else if (d < b) b = d; }
    const w = clamp((b - a) * k * 1.6) * 255, o = (py * n + px) * 4; im.data[o] = im.data[o + 1] = im.data[o + 2] = w; im.data[o + 3] = 255;
  }
  x.putImageData(im, 0, 0);
  const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 4; return t;
}

export class Terrain {
  constructor() {
    this.h = new Float32Array((N + 1) * (N + 1));
    const padH = PADS.map(([x, z]) => rawHeight(x, z));
    for (let j = 0; j <= N; j++) for (let i = 0; i <= N; i++) {
      const x = i * STEP - HALF, z = j * STEP - HALF;
      let h = rawHeight(x, z);
      PADS.forEach(([px, pz, r], k) => { const w = 1 - smooth(r * 0.92, r + 6, dist2(x, z, px, pz)); if (w > 0) h = lerp(h, padH[k], w); });
      this.h[j * (N + 1) + i] = h;
    }
    this._build();
  }

  /** Height on the drawn triangles, so feet never float. */
  heightAt(x, z) {
    const fx = clamp((x + HALF) / STEP, 0, N - 0.001), fz = clamp((z + HALF) / STEP, 0, N - 0.001);
    const i = Math.floor(fx), j = Math.floor(fz), u = fx - i, v = fz - j, W = N + 1, h = this.h;
    const a = h[j * W + i], b = h[j * W + i + 1], c = h[(j + 1) * W + i], d = h[(j + 1) * W + i + 1];
    return u + v <= 1 ? a + (b - a) * u + (c - a) * v : d + (c - d) * (1 - u) + (b - d) * (1 - v);
  }

  slopeAt(x, z) { return Math.hypot(this.heightAt(x + 1, z) - this.heightAt(x - 1, z), this.heightAt(x, z + 1) - this.heightAt(x, z - 1)) / 2; }

  _color(x, z, h, slope, out) {
    const n = fbm(x * 0.08, z * 0.08), n2 = noise(x * 0.35, z * 0.35);
    out.copy(COL.grass).lerp(COL.grass2, smooth(0.35, 0.65, n)).lerp(COL.deep, smooth(0.6, 0.85, n2) * 0.4);
    const w = (id, a, b) => { const c = ZONES.find((o) => o.id === id); return 1 - smooth(a, b, dist2(x, z, c.x, c.z) + (n - 0.47) * 22); };
    const tmp = this._tmp;
    // the Anhydrous Valley: bone-dry ground south of the spring
    const dry = smooth(94, 110, z + (n - 0.47) * 22) * (1 - smooth(60, 85, Math.abs(x)));
    out.lerp(tmp.copy(COL.dry).lerp(COL.dry2, n2), dry);
    out.lerp(tmp.copy(COL.terrace).lerp(COL.grass2, n2), w('z2', 40, 60) * 0.8);
    out.lerp(tmp.copy(COL.moss).lerp(COL.moss2, n2), w('z3', 38, 58));
    out.lerp(tmp.copy(COL.burnt).lerp(COL.burnt2, n2), w('z4', 40, 56));
    out.lerp(tmp.copy(COL.stone).lerp(COL.stone2, n2), w('z5', 34, 50));
    for (const p of PATCHES) {
      const k = 1 - smooth(p.r - 3, p.r + 1.5, dist2(x, z, p.x, p.z) + (n2 - 0.5) * 4);
      if (k <= 0) continue;
      if (p.id === 'acid') tmp.copy(COL.acid).lerp(COL.acid2, smooth(0.5, 0.75, n2));
      else if (p.id === 'alkali') tmp.copy(COL.alkali).lerp(COL.alkali2, smooth(0.5, 0.8, n2));
      else tmp.copy(COL.deep).lerp(COL.grass, n2);
      out.lerp(tmp, k);
    }
    const pd = pathDistance(x, z);
    if (pd < 4) out.lerp(COL.path, (1 - smooth(1.2, 2.8, pd + (n2 - 0.5) * 1.4)) * 0.85);
    out.lerp(tmp.copy(COL.rock).lerp(COL.rock2, n2), smooth(0.62, 1.05, slope));
    if (h < 1.1) out.lerp(COL.sand, 1 - smooth(0.35, 1.1, h));
    if (h < WATER_Y) out.lerp(COL.bed, clamp(-h * 0.6));
    return out;
  }

  _build() {
    const W = N + 1, pos = new Float32Array(W * W * 3), col = new Float32Array(W * W * 3), idx = new Uint32Array(N * N * 6);
    this._tmp = new THREE.Color();
    const c = new THREE.Color();
    const crk = new Float32Array(W * W), tex = new Uint8Array(W * W * 4), hf = new Uint16Array(W * W * 4);
    for (let j = 0; j < W; j++) for (let i = 0; i < W; i++) {
      const k = j * W + i, x = i * STEP - HALF, z = j * STEP - HALF, h = this.h[k];
      pos[k * 3] = x; pos[k * 3 + 1] = h; pos[k * 3 + 2] = z;
      const s = this.slopeAt(x, z);
      this._color(x, z, h, s, c);
      col[k * 3] = c.r; col[k * 3 + 1] = c.g; col[k * 3 + 2] = c.b;
      tex[k * 4] = c.r * 255; tex[k * 4 + 1] = c.g * 255; tex[k * 4 + 2] = c.b * 255;
      { // cracks: dark in the Anhydrous Valley, glowing in the Ember Highlands
        const z4 = ZONES[3], dry = smooth(97, 112, z) * (1 - smooth(55, 80, Math.abs(x))), hot = 1 - smooth(34, 50, dist2(x, z, z4.x, z4.z)), pd = pathDistance(x, z);
        crk[k] = (dry - hot * 1.0) * smooth(1.5, 3.5, pd) * (1 - smooth(0.45, 0.8, s));
      }
      // grass density: only where the ground is green, gentle and above water
      const green = clamp((c.g - Math.max(c.r, c.b) * 0.92) * 6);
      hf[k * 4] = THREE.DataUtils.toHalfFloat(h);
      hf[k * 4 + 1] = THREE.DataUtils.toHalfFloat(green * (1 - smooth(0.5, 0.8, s)) * smooth(0.9, 1.5, h) * smooth(CITY.r - 0.5, CITY.r + 3, dist2(x, z, CITY.x, CITY.z)));
      hf[k * 4 + 3] = THREE.DataUtils.toHalfFloat(1);
      tex[k * 4 + 3] = 255;
    }
    let o = 0;
    for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) { const a = j * W + i, b = a + 1, d = a + W, e = d + 1; idx.set([a, d, b, b, d, e], o); o += 6; }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    g.setAttribute('color', new THREE.BufferAttribute(col, 3));
    g.setIndex(new THREE.BufferAttribute(idx, 1));
    g.computeVertexNormals();
    const cv = document.createElement('canvas'); cv.width = cv.height = 256;
    const cx = cv.getContext('2d'), im = cx.createImageData(256, 256);
    for (let y = 0; y < 256; y++) for (let x = 0; x < 256; x++) {
      const wrap = (s) => { const u = x / 256, v = y / 256, f = (a, b) => fbm(a * s, b * s, 3); return (f(u, v) * (1 - u) + f(u - 1 + 256, v) * u) * (1 - v) + (f(u, v - 1 + 256) * (1 - u) + f(u - 1 + 256, v - 1 + 256) * u) * v; };
      const v = 214 + wrap(16) * 46; const k = (y * 256 + x) * 4; im.data[k] = im.data[k + 1] = im.data[k + 2] = v; im.data[k + 3] = 255;
    }
    cx.putImageData(im, 0, 0);
    const map = new THREE.CanvasTexture(cv); map.wrapS = map.wrapT = THREE.RepeatWrapping; map.anisotropy = 4; map.colorSpace = THREE.SRGBColorSpace;
    const uv = new Float32Array(W * W * 2);
    for (let k = 0; k < W * W; k++) { uv[k * 2] = pos[k * 3] / 9; uv[k * 2 + 1] = pos[k * 3 + 2] / 9; }
    g.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
    g.setAttribute('crk', new THREE.BufferAttribute(crk, 1));
    const mat = new THREE.MeshLambertMaterial({ vertexColors: true, map }), ck = crackTexture();
    this.crackU = { value: ck };
    mat.onBeforeCompile = (sh) => {
      air(sh); sh.uniforms.ck = this.crackU;
      sh.vertexShader = `attribute float crk; varying float vK; varying vec2 vW;\n${sh.vertexShader}`.replace('#include <begin_vertex>', '#include <begin_vertex>\n vK = crk; vW = position.xz;');
      sh.fragmentShader = `varying float vK; varying vec2 vW; uniform sampler2D ck; uniform float uWet;\n${sh.fragmentShader}`
        .replace('#include <color_fragment>', '#include <color_fragment>\n float cr = texture2D(ck, vW * .105).r; float edge = 1. - smoothstep(.05, .17, cr); if (vK > 0.) diffuseColor.rgb *= 1. - edge * .5 * vK - (1. - texture2D(ck, vW * .031).r) * .22 * vK; diffuseColor.rgb *= 1. - uWet * .16;')
        .replace('#include <opaque_fragment>', '#include <opaque_fragment>\n if (vK < 0.) { float e2 = 1. - smoothstep(.02, .15, texture2D(ck, vW * .062).r); gl_FragColor.rgb = mix(gl_FragColor.rgb, vec3(1.3, .36, .05), e2 * -vK * smoothstep(.25, .6, texture2D(ck, vW * .011 + .3).r)); }');
    };
    this.mesh = new THREE.Mesh(g, mat);
    this.mesh.receiveShadow = true;
    this.colorTex = new THREE.DataTexture(tex, W, W); this.colorTex.magFilter = this.colorTex.minFilter = THREE.LinearFilter; this.colorTex.needsUpdate = true;
    this.heightTex = new THREE.DataTexture(hf, W, W, THREE.RGBAFormat, THREE.HalfFloatType); this.heightTex.magFilter = this.heightTex.minFilter = THREE.LinearFilter; this.heightTex.needsUpdate = true;
  }

  /** Tint a disc of ground, used when a hazard changes. */
  paint(x, z, r, hex, amount = 0.85) {
    const a = this.mesh.geometry.attributes.color, W = N + 1, c = new THREE.Color(hex);
    this._base ??= a.array.slice();
    const i0 = Math.floor((x - r + HALF) / STEP), i1 = Math.ceil((x + r + HALF) / STEP), j0 = Math.floor((z - r + HALF) / STEP), j1 = Math.ceil((z + r + HALF) / STEP);
    for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) {
      const px = i * STEP - HALF, pz = j * STEP - HALF, k = (j * W + i) * 3, n = noise(px * 0.35, pz * 0.35);
      const w = (1 - smooth(r * 0.6, r, dist2(px, pz, x, z) + (n - 0.5) * 3)) * amount;
      a.array[k] = lerp(this._base[k], c.r, w); a.array[k + 1] = lerp(this._base[k + 1], c.g, w); a.array[k + 2] = lerp(this._base[k + 2], c.b, w);
    }
    a.needsUpdate = true;
  }
}
export { pathDistance };
