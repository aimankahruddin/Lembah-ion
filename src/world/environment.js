// Sky, sun, water, grass and planted things.
import { THREE, Geo, rng, fbm, noise, clamp, damp, toon, dist2, smooth } from './util3d.js';
import { SIZE, WATER_Y, LAKE, POND, PATCHES, PLACES, ZONES, EDGE, CITY, rainShadow } from './layout.js';
import { AIR, MIRRORED } from './air.js';
import { SkyClock, sunAt } from './sky.js';
import { BEAM } from './beam.js';
import { pathDistance } from './terrain.js';

const noiseTex = () => {
  const n = 128, d = new Uint8Array(n * n * 4);
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
    const u = x / n, v = y / n, f = (a, b) => fbm(a * 6 + 20, b * 6 + 20, 5);
    const s = (f(u, v) * (1 - u) + f(u - 1, v) * u) * (1 - v) + (f(u, v - 1) * (1 - u) + f(u - 1, v - 1) * u) * v;
    const k = (y * n + x) * 4; d[k] = d[k + 1] = d[k + 2] = clamp(s) * 255; d[k + 3] = 255;
  }
  const t = new THREE.DataTexture(d, n, n); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.generateMipmaps = true; t.needsUpdate = true;
  return t;
};

const MOODS = {
  z1: { top: '#2f86c9', mid: '#8fd0e8', low: '#f7ecc9', fog: '#cfe6dc', sun: '#fff0cc', sunI: 2.5, hemi: 1.25 },
  z2: { top: '#2b7cc4', mid: '#93d3e6', low: '#f3f0cf', fog: '#d3e9da', sun: '#fff2d2', sunI: 2.6, hemi: 1.25 },
  z3: { top: '#1f7f9e', mid: '#86d6cd', low: '#e2f5dc', fog: '#bfe6db', sun: '#f3ffe0', sunI: 2.3, hemi: 1.3 },
  z4: { top: '#7a4a5e', mid: '#e08a5f', low: '#ffd58a', fog: '#e5a883', sun: '#ffcf96', sunI: 2.5, hemi: 1.05 },
  z5: { top: '#4b4a94', mid: '#a58fd0', low: '#ffd9cf', fog: '#c9b7dc', sun: '#ffe1cf', sunI: 2.3, hemi: 1.2 },
  z6: { top: '#2d73b8', mid: '#9cc3dc', low: '#ffe9c9', fog: '#cdd9dd', sun: '#fff0d4', sunI: 2.5, hemi: 1.15 },
};
const NIGHT = { top: '#0a1230', mid: '#1a2b58', low: '#3a4a7c', fog: '#1d2b50', sun: '#a9c2ff' }, DUSK = { mid: '#e59a86', low: '#ffab62', fog: '#e0a48c', sun: '#ff9d55' }, STORM = new THREE.Color('#7f8d9a'), WHITE = new THREE.Color('#ffffff'), HEMI = ['#e6f6ff', '#7f98dc', '#8d8a62', '#2e3654'].map((c) => new THREE.Color(c));
for (const m of [...Object.values(MOODS), NIGHT, DUSK]) for (const k of ['top', 'mid', 'low', 'fog', 'sun']) if (m[k]) m[k] = new THREE.Color(m[k]);

export class Environment {
  constructor(scene, terrain) {
    this.scene = scene; this.terrain = terrain;
    this.clock = new SkyClock(); this.sunDir = new THREE.Vector3(0.55, 0.62, 0.42).normalize(); this.sunAt = new THREE.Vector3(); this.moonAt = new THREE.Vector3(); this.night = 0; this.tmp = new THREE.Color();
    this.sun = new THREE.DirectionalLight(0xffffff, 2.5);
    this.sun.castShadow = true;
    this.sun.shadow.mapSize.set(2048, 2048);
    const s = this.sun.shadow.camera; s.left = s.bottom = -34; s.right = s.top = 34; s.near = 1; s.far = 160;
    this.sun.shadow.bias = -0.0004; this.sun.shadow.normalBias = 0.05;
    this.hemi = new THREE.HemisphereLight(0xe6f6ff, 0x8d8a62, 1.25);
    // a warm lantern light round the hero after dark, so nobody works in the gloom
    this.lamp = new THREE.PointLight('#ffe2bd', 0, 17, 0.7);
    scene.add(this.sun, this.sun.target, this.hemi, this.lamp);
    for (const l of [this.sun, this.hemi, this.lamp]) l.layers.enable(MIRRORED);
    scene.fog = new THREE.Fog(0xcfe6dc, 60, 260);
    this.noise = noiseTex();
    this._sky(); this._water(); this._grass(); this._plants();
    this.cur = { ...Object.fromEntries(['top', 'mid', 'low', 'fog', 'sun'].map((k) => [k, MOODS.z1[k].clone()])), sunI: 2.5, hemi: 1.25 };
  }

  _sky() {
    this.skyU = { top: { value: new THREE.Color() }, mid: { value: new THREE.Color() }, low: { value: new THREE.Color() }, sunDir: { value: this.sunAt }, moonDir: { value: this.moonAt }, glare: { value: new THREE.Color() }, cloud: { value: new THREE.Color(1, 1, 1) }, cover: { value: 0 }, uNight: AIR.uNight, tn: { value: this.noise }, t: { value: 0 } };
    const m = new THREE.ShaderMaterial({
      side: THREE.BackSide, depthWrite: false, fog: false, uniforms: this.skyU,
      vertexShader: 'varying vec3 d; void main(){ d = position; vec4 p = projectionMatrix * modelViewMatrix * vec4(position,1.); gl_Position = p.xyww; }',
      fragmentShader: `varying vec3 d; uniform vec3 top, mid, low, sunDir, moonDir, glare, cloud; uniform sampler2D tn; uniform float t, cover, uNight;
        void main(){ vec3 n = normalize(d); float h = max(n.y, 0.);
          vec3 c = mix(low, mid, smoothstep(0., .22, h)); c = mix(c, top, smoothstep(.12, .75, h));
          float s = max(dot(n, sunDir), 0.); c += glare * (pow(s, 900.) * 1.5 + pow(s, 14.) * .16 + pow(s, 4.) * .1);
          if (uNight > .01) { vec3 g = n * 130.; float r = fract(sin(dot(floor(g), vec3(12.99, 78.23, 37.72))) * 43758.55); c += step(.9955, r) * smoothstep(.5, .08, length(fract(g) - .5)) * (.65 + .35 * sin(t * 2.6 + r * 9e3)) * uNight * smoothstep(.02, .3, h) * vec3(.9, .95, 1.2);
            float m = dot(n, moonDir); c += uNight * (vec3(.95, .97, 1.) * smoothstep(.99905, .9992, m) * (.72 + .5 * texture2D(tn, n.xy * 9.).r) * 1.25 + vec3(.3, .42, .8) * (pow(max(m, 0.), 60.) * .3 + pow(max(m, 0.), 700.) * .5)); }
          if (n.y > 0.015) { vec2 u = n.xz / (n.y + .22); 
            float a = texture2D(tn, u * .13 + t * .0012).r * .68 + texture2D(tn, u * .37 - t * .002).r * .32;
            float b = texture2D(tn, (u + sunDir.xz * .12) * .13 + t * .0012).r;
            float k = smoothstep(.5 - cover * .26, .6 - cover * .14, a) * smoothstep(.02, .16, n.y) * (.92 - uNight * .2 * (1. - cover));
            c = mix(c, cloud * mix(vec3(1.), mix(mid, vec3(.86,.89,.95), .6 * (1. - uNight)), smoothstep(-.02, .1, b - a + .06)) * (1. - cover * .25), k); }
          gl_FragColor = vec4(c, 1.); 
          #include <colorspace_fragment>
        }`,
    });
    this.sky = new THREE.Mesh(new THREE.SphereGeometry(500, 24, 16), m);
    this.sky.frustumCulled = false; this.sky.renderOrder = -10; this.sky.layers.enable(MIRRORED);
    this.scene.add(this.sky);
  }

  _water() {
    this.waterU = { t: { value: 0 }, tn: { value: this.noise }, th: { value: this.terrain.heightTex }, fogColor: { value: this.scene.fog.color }, sunDir: { value: this.sunDir }, sky: { value: new THREE.Color('#bfe6ef') }, uLight: AIR.uLight, glint: { value: new THREE.Color(1, 0.95, 0.8) } };
    const m = new THREE.ShaderMaterial({
      transparent: true, uniforms: this.waterU,
      vertexShader: 'varying vec3 w; void main(){ vec4 p = modelMatrix * vec4(position,1.); w = p.xyz; gl_Position = projectionMatrix * viewMatrix * p; }',
      fragmentShader: `varying vec3 w; uniform sampler2D tn, th; uniform float t; uniform vec3 fogColor, sunDir, sky, uLight, glint;
        void main(){ vec2 huv = (w.xz + ${(SIZE / 2).toFixed(1)}) / ${SIZE.toFixed(1)}; huv = huv * ${(200 / 201).toFixed(5)} + ${(0.5 / 201).toFixed(5)};
          float depth = ${WATER_Y.toFixed(1)} - texture2D(th, huv).r;
          if (depth < -.05) discard;
          float a = texture2D(tn, w.xz * .06 + t * .012).r, b = texture2D(tn, w.xz * .1 - t * .015 + a * .15).r;
          vec3 n = normalize(vec3((a - .5) * .5, 1., (b - .5) * .5)); vec3 v = normalize(cameraPosition - w);
          float fr = pow(1. - max(dot(n, v), 0.), 3.);
          vec3 c = mix(vec3(.36,.82,.78), vec3(.05,.36,.48), smoothstep(.1, 3., depth)) * uLight;
          c = mix(c, sky, fr * .7);
          c += pow(max(dot(reflect(-sunDir, n), v), 0.), 160.) * glint;
          float line = smoothstep(.5, .0, depth + (b - .5) * .9) ; float cau = smoothstep(.52,.56, b) * smoothstep(.5,.54,a);
          c = mix(c, uLight, line * .8 + cau * .18);
          float f = smoothstep(60., 260., length(cameraPosition - w));
          gl_FragColor = vec4(mix(c, fogColor, f), mix(.72, .93, smoothstep(0., 2., depth)));
          #include <colorspace_fragment>
        }`,
    });
    for (const L of [LAKE, POND]) {
      const w = new THREE.Mesh(new THREE.CircleGeometry(L.r + 9, 40).rotateX(-Math.PI / 2), m);
      w.position.set(L.x, WATER_Y, L.z); this.scene.add(w);
    }
  }

  _grass() {
    // A square of blades that wraps around the player, so the cost is the same everywhere.
    const COUNT = 26000, R = 34;
    const blade = new THREE.BufferGeometry();
    blade.setAttribute('position', new THREE.Float32BufferAttribute([-0.05, 0, 0, 0.05, 0, 0, -0.032, 0.5, 0, 0.032, 0.5, 0, 0, 1, 0], 3));
    blade.setIndex([0, 1, 2, 2, 1, 3, 2, 3, 4]);
    const g = new THREE.InstancedBufferGeometry(); g.index = blade.index; g.attributes.position = blade.attributes.position;
    const r = rng(3), o = new Float32Array(COUNT * 4);
    for (let i = 0; i < COUNT; i++) { o[i * 4] = r() * R * 2; o[i * 4 + 1] = r() * R * 2; o[i * 4 + 2] = r() * 6.28; o[i * 4 + 3] = 0.6 + r() * 0.8; }
    g.setAttribute('o', new THREE.InstancedBufferAttribute(o, 4));
    this.grassU = { t: { value: 0 }, c: { value: new THREE.Vector3() }, th: { value: this.terrain.heightTex }, tc: { value: this.terrain.colorTex }, tn: { value: this.noise }, sunC: { value: new THREE.Color(1, 1, 1) } };
    const m = new THREE.ShaderMaterial({
      side: THREE.DoubleSide, uniforms: this.grassU,
      vertexShader: `attribute vec4 o; uniform float t; uniform vec3 c; uniform sampler2D th, tc, tn; varying vec3 col;
        void main(){ const float R = ${R.toFixed(1)}; vec2 p = mod(o.xy - c.xz, 2. * R) - R; vec2 w = p + c.xz;
          vec2 uv = ((w + ${(SIZE / 2).toFixed(1)}) / ${SIZE.toFixed(1)}) * ${(200 / 201).toFixed(5)} + ${(0.5 / 201).toFixed(5)};
          vec4 h = texture2D(th, uv); float d = length(p);
          float k = step(.35, h.g + (o.w - 1.) * .3) * (1. - smoothstep(R * .62, R * .98, d));
          float H = (.34 + texture2D(tn, w * .02).r * .5) * o.w * k;
          float cs = cos(o.z), sn = sin(o.z); float y = position.y;
          float wind = (texture2D(tn, w * .012 + t * .035).r - .45) * 1.5;
          vec2 bend = vec2(wind, wind * .5) * y * y * H; float near = 1. - smoothstep(.2, 1.1, d); bend += normalize(p + .001) * near * y * .5 * step(abs(h.r - c.y), 1.2);
          vec3 wp = vec3(w.x + position.x * cs * (1.2 + d * .03) + bend.x, h.r + y * H - .02, w.y + position.x * sn * (1.2 + d * .03) + bend.y);
          vec3 g = texture2D(tc, uv).rgb; col = g * mix(.78, 1.42, y) + vec3(.05,.05,0.) * wind * y;
          gl_Position = k < .01 ? vec4(2.,2.,2.,1.) : projectionMatrix * viewMatrix * vec4(wp, 1.); }`,
      fragmentShader: `varying vec3 col; uniform vec3 sunC; void main(){ gl_FragColor = vec4(col * sunC, 1.); 
        #include <colorspace_fragment>
        }`,
    });
    this.grass = new THREE.Mesh(g, m); this.grass.frustumCulled = false; this.grassMax = COUNT;
    this.scene.add(this.grass);
  }

  _plants() {
    const r = rng(42), T = this.terrain, sets = {};
    const kinds = {
      rain: () => new Geo().cyl(0.22, 0.42, 5, '#7a5a3f', { p: [0, 2.5, 0] }, 7).ico(2.3, '#3f8f47', { p: [0, 5.9, 0], s: [1.15, 0.72, 1.15] }, 1).ico(1.6, '#58a94e', { p: [1.5, 5.2, 0.6], s: [1, 0.7, 1] }, 1).ico(1.5, '#4c9d49', { p: [-1.3, 5.3, -0.7], s: [1, 0.7, 1] }, 1).ico(1.3, '#74bf57', { p: [0.2, 7, 0.1], s: [1.2, 0.6, 1.2] }, 1),
      palm: () => { const g = new Geo(); for (let i = 0; i < 6; i++) g.cyl(0.16 - i * 0.01, 0.18 - i * 0.01, 1.05, i % 2 ? '#a58a64' : '#96794f', { p: [Math.sin(i * 0.22) * 0.8, 0.5 + i, 0], r: [0, 0, -0.18] }, 7); for (let i = 0; i < 9; i++) { const a = (i / 9) * 6.28; for (let k = 0; k < 3; k++) g.add(new THREE.ConeGeometry(0.34 - k * 0.08, 1.15, 4), k === 2 ? '#8ccb52' : '#4fa24a', { p: [0.75 + Math.cos(a) * (0.55 + k * 0.85), 6.3 + 0.18 * k - k * k * 0.28, Math.sin(a) * (0.55 + k * 0.85)], r: [Math.sin(a) * (1.35 + k * 0.25), 0, -Math.cos(a) * (1.35 + k * 0.25)], s: [1, 1, 0.35] }); } g.ball(0.17, '#7a5a30', { p: [0.95, 5.95, 0.15] }, 7).ball(0.17, '#7a5a30', { p: [0.6, 5.95, -0.15] }, 7); return g; },
      fern: () => { const g = new Geo(); for (let i = 0; i < 7; i++) { const a = (i / 7) * 6.28; g.cone(0.2, 1.2, i % 2 ? '#5fb554' : '#3f9450', { p: [Math.cos(a) * 0.42, 0.42, Math.sin(a) * 0.42], r: [Math.sin(a) * 0.95, 0, -Math.cos(a) * 0.95], s: [1, 1, 0.3] }, 4); } return g; },
      dead: () => new Geo().cyl(0.08, 0.24, 3.4, '#8f7b63', { p: [0, 1.7, 0] }, 6).cyl(0.04, 0.1, 1.6, '#9c886f', { p: [0.55, 2.7, 0], r: [0, 0, -0.9] }, 5).cyl(0.04, 0.09, 1.3, '#9c886f', { p: [-0.4, 2.3, 0.2], r: [0.3, 0, 0.9] }, 5),
      rock: () => new Geo().ico(1, '#bdb6a2', { s: [1.2, 0.8, 1] }).ico(0.6, '#a89f8b', { p: [0.9, -0.1, 0.4], s: [1, 0.8, 1.1] }),
      shard: () => new Geo().cyl(0, 0.34, 2.2, '#8fe0cf', { p: [0, 1, 0], r: [0, 0, 0.1] }, 6).cyl(0, 0.24, 1.5, '#b7f2dc', { p: [0.4, 0.65, 0.1], r: [0, 0, -0.45] }, 6).cyl(0, 0.2, 1.2, '#6ccfc4', { p: [-0.35, 0.5, -0.1], r: [0.2, 0, 0.5] }, 6),
      basalt: () => { const g = new Geo(); for (let i = 0; i < 6; i++) g.cyl(0.42, 0.44, 1.4 + ((i * 7) % 5) * 0.55, i % 2 ? '#4a4044' : '#5d4e4f', { p: [Math.cos(i * 1.05) * 0.7 * (i ? 1 : 0), 0.7, Math.sin(i * 1.05) * 0.7 * (i ? 1 : 0)] }, 6); return g; },
      karst: () => { // limestone towers like the ones around Ipoh
        const g = new Geo(), L = [[0, 0, 9, 27], [7.5, 3, 6.4, 18], [-6.5, 4, 5.6, 14], [2, -7, 6.6, 21]], jit = (q, a) => { const p = q.attributes.position; for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i), z = p.getZ(i), n = noise(x * 0.45 + z * 0.6 + 50, y * 0.22 + 50) - 0.5; p.setXYZ(i, x * (1 + n * a), y + n * a, z * (1 + n * a)); } q.computeVertexNormals(); return q; };
        L.forEach(([x, z, w, h], i) => {
          const pts = [[w * 1.15, -30]]; for (let k = 0; k <= 12; k++) { const t = k / 12; pts.push([w * Math.sqrt(Math.max(0.02, 1 - t ** 3.2)) * (1 - t * 0.18), t * h]); }
          g.add(jit(new THREE.LatheGeometry(pts.map(([a, b]) => new THREE.Vector2(a, b)), 14), 0.42), i % 2 ? '#ddd7c5' : '#cbc4b0', { p: [x, -1, z] });
          for (let k = 0; k < 5; k++) { const a = k * 1.9 + i, t = 0.98 - k * 0.13, r = w * Math.sqrt(1 - Math.min(0.97, t) ** 3.2) * (k ? 0.88 : 0); g.add(jit(new THREE.IcosahedronGeometry(w * (k ? 0.34 : 0.56), 1), 0.3), k % 2 ? '#6bb04f' : '#4f9446', { p: [x + Math.cos(a) * r, h * t - 1.4, z + Math.sin(a) * r], s: [1, 0.55, 1] }); }
        }); return g; },
    };
    const mat = toon();
    const blocked = (x, z, pad) => pathDistance(x, z) < 2.6 + pad || PATCHES.some((p) => dist2(x, z, p.x, p.z) < p.r + pad) || Object.values(PLACES).some(([a, b]) => dist2(x, z, a, b) < 9 + pad) || dist2(x, z, CITY.x, CITY.z) < CITY.r + 6 + pad || dist2(x, z, ...PLACES.arena) < 27 + pad || dist2(x, z, ...PLACES.ores) < 21 + pad || dist2(x, z, ...PLACES.spill) < 14 + pad || dist2(x, z, ...PLACES.bog) < 14 + pad || dist2(x, z, ...PLACES.forge) < 13 + pad || dist2(x, z, LAKE.x, LAKE.z) < LAKE.r + 3 + pad || dist2(x, z, POND.x, POND.z) < POND.r + 2 + pad || ZONES.some((q) => dist2(x, z, ...q.waypoint) < 4 + pad);
    this.colliders = [];
    const place = (k, x, z, s, col = 0, top = 99, sink = 0.1) => {
      (sets[k] ||= []).push([x, T.heightAt(x, z) - sink * s, z, r() * 6.28, s]);
      if (col) this.colliders.push({ x, z, r: col * s, y0: T.heightAt(x, z) - 1, top: T.heightAt(x, z) + top * s });
    };
    const near = (x, z, id) => { const q = ZONES.find((o) => o.id === id); return dist2(x, z, q.x, q.z) < q.r; };
    for (let i = 0; i < 2600; i++) {
      const x = (r() - 0.5) * 340, z = (r() - 0.5) * 340;
      if (Math.hypot(x, z) > EDGE - 4 || T.slopeAt(x, z) > 0.7) continue;
      const n = noise(x * 0.05 + 40, z * 0.05), dry = z > 100 && Math.abs(x) < 70, roll = r();
      if (near(x, z, 'z4')) { if (!blocked(x, z, 1)) { if (roll < 0.1) place('basalt', x, z, 0.7 + r() * 0.9, 1.1, 2); else if (roll < 0.17) place('dead', x, z, 0.8 + r() * 0.5, 0.3); else if (roll < 0.22) place('rock', x, z, 0.5 + r() * 0.9, 1, 0.7); } } else if (near(x, z, 'z5')) { if (!blocked(x, z, 1) && roll < 0.1) place('rock', x, z, 0.6 + r(), 1, 0.7); } else if (dry) { if (!blocked(x, z, 0.5)) { if (roll < 0.05) place('dead', x, z, 0.8 + r() * 0.5, 0.3); else if (roll < 0.12) place('rock', x, z, 0.4 + r() * 0.7, 1, 0.7); } } else if (near(x, z, 'z3')) { if (!blocked(x, z, 1)) { if (roll < 0.14) place('shard', x, z, 0.7 + r() * 1.5, 0.5, 1.4); else if (roll < 0.26) place('rain', x, z, 0.8 + r() * 0.5, 0.5); else if (roll < 0.5) place('fern', x, z, 0.7 + r() * 0.6); } } else {
        if (blocked(x, z, 1)) continue;
        if (n > 0.52 && roll < 0.42) place('rain', x, z, 0.8 + r() * 0.65, 0.5);
        else if (roll < 0.06) place('rock', x, z, 0.4 + r() * 0.9, 1, 0.7);
        else if (roll < 0.3) place('fern', x, z, 0.6 + r() * 0.7);
      }
    }
    for (const L of [LAKE, POND]) for (let i = 0; i < 14; i++) { const a = r() * 6.28, d = L.r + 4 + r() * 5, x = L.x + Math.cos(a) * d, z = L.z + Math.sin(a) * d; if (pathDistance(x, z) > 2.5 && T.heightAt(x, z) > 0.6 && !Object.values(PLACES).some(([p, q]) => dist2(x, z, p, q) < 7) && !(L === LAKE && z < 45 && Math.abs(x) < 12)) place('palm', x, z, 0.85 + r() * 0.4, 0.3); }
    for (let i = 0; i < 26; i++) { const a = (i / 26) * 6.28 + r() * 0.12, d = EDGE + 6 + r() * 14, x = Math.cos(a) * d, z = Math.sin(a) * d; (sets.karst ||= []).push([x, T.heightAt(x, z) - 9, z, r() * 6.28, 0.9 + r() * 0.9]); }
    for (const [x, z, s] of [[-34, -52, 0.62], [10, -44, 0.7], [44, -4, 0.42], [-60, -14, 0.45]]) { place('karst', x, z, s, 11.5, 14, 2); }
    const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), up = new THREE.Vector3(0, 1, 0);
    for (const k in sets) {
      const geo = kinds[k]().build(), list = sets[k];
      // split by quadrant so off-screen plants are culled
      const cells = {};
      for (const it of list) (cells[`${Math.floor(it[0] / 90)},${Math.floor(it[2] / 90)}`] ||= []).push(it);
      for (const c of Object.values(cells)) {
        const im = new THREE.InstancedMesh(geo, mat, c.length);
        c.forEach(([x, y, z, a, s], i) => im.setMatrixAt(i, m4.compose(new THREE.Vector3(x, y, z), q.setFromAxisAngle(up, a), new THREE.Vector3(s, s, s))));
        im.castShadow = k !== 'karst' && k !== 'fern'; im.computeBoundingSphere();
        this.scene.add(im);
      }
    }
  }

  setQuality(q) {
    this.grass.visible = q > 0;
    this.grass.geometry.instanceCount = q >= 2 ? this.grassMax : Math.floor(this.grassMax * 0.4);
    this.sun.castShadow = this.lamp.visible = q > 0; this.low = q === 0;
    const size = q >= 2 ? 2048 : 1024;
    if (this.sun.shadow.mapSize.x !== size) { this.sun.shadow.mapSize.set(size, size); this.sun.shadow.map?.dispose(); this.sun.shadow.map = null; }
  }

  update(dt, t, focus, camera, zone) {
    this.cam = camera; const clock = this.clock, m = MOODS[zone] || MOODS.z1, c = this.cur, tmp = this.tmp, first = !this.begun; this.begun = true; clock.update(dt, rainShadow(focus.x, focus.z));
    const S = sunAt(clock.t), rain = clock.rain, k = first ? 1 : 1 - Math.exp(-1.1 * dt); this.night += (1 - S.day - this.night) * (first ? 1 : 1 - Math.exp(-2.2 * dt)); const n = this.night, day = 1 - n, dusk = S.dusk * (1 - rain * 0.7);
    for (const q of ['top', 'mid', 'low', 'fog', 'sun']) { tmp.copy(m[q]).lerp(NIGHT[q], n * 0.96); if (DUSK[q]) tmp.lerp(DUSK[q], dusk * (q === 'fog' ? 0.45 : 0.72)); if (q !== 'sun') tmp.lerp(this.t2.copy(STORM).multiplyScalar(0.16 + day * 0.84), rain * 0.62); c[q].lerp(tmp, k); }
    // one lamp in the sky: the sun, then the moon once the sun is under the hills
    const up = S.up > 0.01, power = up ? m.sunI * smooth(0.01, 0.24, S.up) : 0.9 * smooth(0.01, -0.13, S.up); this.sunAt.set(...S.sun); this.moonAt.set(...S.moon); this.sunDir.copy(up ? this.sunAt : this.moonAt);
    c.sunI = damp(first ? power : c.sunI, power * (1 - rain * 0.62), 2.2, dt); c.hemi = damp(c.hemi, (m.hemi * day + (this.low ? 1.1 : 0.82) * n) * (1 - rain * 0.12), 1.4, dt);
    this.skyU.top.value.copy(c.top); this.skyU.mid.value.copy(c.mid); this.skyU.low.value.copy(c.low); this.skyU.t.value = t; this.skyU.cover.value = rain; this.skyU.glare.value.setRGB(1, 0.9 - dusk * 0.35, 0.7 - dusk * 0.5).multiplyScalar((1 - rain * 0.9) * smooth(-0.1, 0.05, S.up)); this.skyU.cloud.value.copy(WHITE).lerp(DUSK.low, dusk * 0.5).multiplyScalar(day * (1 - rain * 0.42) + n * 0.2);
    const fog = this.scene.fog; fog.color.copy(c.fog); fog.near = 60 - rain * 26 - n * 8; fog.far = 260 - rain * 60 - n * 10;
    this.sun.color.copy(c.sun); this.sun.intensity = c.sunI; this.hemi.intensity = c.hemi; this.hemi.color.copy(HEMI[0]).lerp(HEMI[1], n); this.hemi.groundColor.copy(HEMI[2]).lerp(HEMI[3], n);
    this.lamp.position.set(focus.x, focus.y + 2.6, focus.z); this.lamp.intensity = n * 2.7 + rain * day * 0.35; this.scene.environmentIntensity = 0.95 - n * 0.15;
    // the values every material shares
    AIR.uNight.value = n; AIR.uWet.value = clock.wet; AIR.uTime.value = t; AIR.uKeep.value = 0.3 + n * 0.5 + rain * day * 0.12; AIR.uLight.value.copy(WHITE).lerp(this.t2.setRGB(0.3, 0.39, 0.62), n).lerp(this.t2.setRGB(1, 0.74, 0.55), dusk * 0.4 * day).multiplyScalar(1 - rain * 0.28);
    const M = AIR.uMist.value, thick = 0.0005 + n * 0.0016 + dusk * 0.0016 + rain * 0.0046 + (zone === 'z6' ? n * 0.0022 : 0); M.x = damp(M.x, thick, 1.2, dt); M.y = first ? focus.y : damp(M.y, focus.y - 1, 1.5, dt); AIR.uSunD.value.copy(this.sunDir); AIR.uSunC.value.setRGB(0.5, 0.3, 0.1).multiplyScalar((0.35 * day + dusk) * (1 - rain * 0.8)).lerp(this.t2.setRGB(0.25, 0.35, 0.7), n * 0.6);
    BEAM.uFog.value = damp(BEAM.uFog.value, n * 0.95 + dusk * 0.3 + rain * (0.25 + n * 0.55), 1.6, dt);
    this.waterU.t.value = t; this.waterU.sky.value.copy(c.mid); this.waterU.glint.value.copy(c.sun).multiplyScalar(Math.min(1, c.sunI));
    this.grassU.t.value = t; this.grassU.c.value.copy(focus); this.grassU.sunC.value.copy(c.sun).lerp(WHITE, n).multiply(AIR.uLight.value).multiplyScalar(0.74 + 0.38 * Math.min(1, c.sunI / 2.2));
    this.sky.position.copy(camera.position);
    // snap the shadow box to texels so edges do not crawl
    const g = 68 / this.sun.shadow.mapSize.x * 8, x = Math.round(focus.x / g) * g, z = Math.round(focus.z / g) * g;
    this.sun.target.position.set(x, focus.y, z);
    this.sun.position.set(x, focus.y, z).addScaledVector(this.sunDir, 80);
  }
  t2 = new THREE.Color();

  /** The gust that bends the grass here, read from the same moving map, so grass and capes sway together. */
  gust(x, z, t) { const n = 128, d = this.noise.image.data, u = (((x * 0.012 + t * 0.035) % 1) + 1) % 1, v = (((z * 0.012 + t * 0.035) % 1) + 1) % 1; return (d[(Math.floor(v * n) * n + Math.floor(u * n)) * 4] / 255 - 0.45) * 1.5; }
}
