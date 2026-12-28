// Ion City: a small town made from floor plans. Windows and signs light up after dark, searchlights sweep the mist, and wet streets mirror it all.
import { THREE, Geo, glowTexture, smooth } from './util3d.js';
import { Shape, ngon, star, rect, scale, offset } from './shapes.js';
import { AIR, air, MIRRORED } from './air.js';
import { pbrMat, bake } from './pbr.js';
import { beam, BEAM } from './beam.js';
import { Mirror, streetMat } from './puddles.js';
import { CITY } from './layout.js';
import { indicatorBand } from '../chem/calc.js';
import { L } from '../core/i18n.js';
import { formulaText } from '../ui/format.js';

const FLOOR = 2.5, STREET = 0.04, rad = (d) => (d * Math.PI) / 180, lin = (hex) => { const c = new THREE.Color(hex); return [c.r, c.g, c.b]; };
const STONE = [0.62, 0, 0], STEEL = [0.2, 1, 0], BRASS = [0.26, 1, 0], CLOTH = [0.74, 0, 0], LIT = [0.35, 0, 1];
const CORNICE = [[0, -0.1], [0.14, 0.02], [0.3, 0.2], [0.3, 0.32], [0.1, 0.42], [0, 0.42]], BELT = [[0, -0.06], [0.1, 0], [0.1, 0.12], [0, 0.18]], PLINTH = [[0.34, 0], [0.34, 0.36], [0.14, 0.52], [0, 0.52]], AWNING = [[0, 0.08], [0.85, -0.26], [0.85, -0.38], [0, -0.04]], TUBE = [[0.02, 0], [0.07, 0.04], [0.07, 0.1], [0.02, 0.14]];
/* where the houses stand: [angle from the south gate, distance, plan, radius, storeys per tier, roof, wall, metal, sign] */
const HOUSES = [
  [40, 17.5, 'rect', 3, [3, 1], 'dome', '#f0dcc0', '#5fae9f', 'salt'], [-40, 17.5, 'hex', 3.2, [3, 2], 'spire', '#cfe0e6', '#c98a4a', 'soap'],
  [78, 17.5, 'oct', 3.1, [4, 2], 'dome', '#e8c9b4', '#6f8fc0', 'vinegar'], [-78, 17.5, 'rect', 3, [4, 1], 'spire', '#d9d2ea', '#b9a25a', 'antacid'],
  [118, 17.5, 'hex', 3.2, [3, 2], 'crown', '#f3e4c4', '#8f7bd0', 'fertiliser'], [-118, 17.5, 'oct', 3.1, [3, 2], 'dome', '#c8e0d2', '#c9743e', 'plaster'],
  [150, 17.5, 'rect', 2.8, [2, 1], 'spire', '#ecd6d6', '#5a9fb8', 'baking'], [-150, 17.5, 'hex', 3, [2, 1], 'crown', '#e6e2cc', '#7aa36a', 'lime'],
  [25, 27, 'oct', 3.3, [4, 2, 1], 'spire', '#d4dcec', '#d0a04e', 'fungicide'], [-25, 27, 'oct', 3.3, [4, 2, 1], 'spire', '#eedcc6', '#5f9fc4', 'battery'],
  [58, 27, 'hex', 3.4, [5, 3, 1], 'crown', '#c9d6d8', '#b8683c'], [-58, 27, 'rect', 3.2, [5, 2, 1], 'dome', '#e4cfe0', '#59a58f'],
  [97, 27, 'rect', 3.2, [6, 3, 1], 'spire', '#dfe3ea', '#8a78c8', 'glass'], [-97, 27, 'hex', 3.4, [6, 2, 1], 'spire', '#efdfc4', '#c7873f', 'fizzy'],
  [133, 27, 'oct', 3.4, [5, 2, 1], 'crown', '#d6e4da', '#bd5f4e'], [-133, 27, 'oct', 3.4, [5, 3, 1], 'dome', '#e9d3c0', '#5f86c0'],
];
const TWINS = [[5.8, -25.8], [-5.8, -25.8]], BEAMS = [[58, 0.9], [-58, 2.6], [133, 4.1], [-133, 5.5]], STEPS = 11, STEP = { r: 1.35, at: 5.6, rise: 1.1 }, BALCONY = { y: STEPS * 1.1, r: 5 };
const LAMPS = [...Array.from({ length: 8 }, (_, i) => [Math.sin(rad(22.5 + i * 45)) * 11, Math.cos(rad(22.5 + i * 45)) * 11]), [5, 19.5], [-5, 19.5], [5.4, 28], [-5.4, 28]];

/* one window bay by one storey, repeated over every wall */
const bay = () => bake(128, (u, v) => {
  const n = (Math.sin(u * 91 + v * 47) * Math.sin(u * 37 - v * 83)) * 0.02, side = Math.min(u, 1 - u), win = u > 0.2 && u < 0.8 && v > 0.24 && v < 0.84, pane = win && Math.abs(u - 0.5) > 0.022 && Math.abs(v - 0.62) > 0.018 && u > 0.235 && u < 0.765 && v > 0.27 && v < 0.81;
  if (pane) { const drape = Math.min(u - 0.235, 0.765 - u) < 0.075 + 0.02 * Math.sin(v * 40), g = 0.55 + 0.45 * smooth(0.27, 0.8, v); return { c: [0.15, 0.22, 0.3], h: 0, r: 0.07, m: 0, e: drape ? [0.42 * g, 0.3 * g, 0.22 * g] : [g, g * 0.94, g * 0.84] }; }
  if (win) return { c: [0.32, 0.3, 0.3], h: 0.55, r: 0.4, m: 0.6 };
  if (v > 0.18 && v < 0.24 && u > 0.15 && u < 0.85) return { c: [0.93, 0.92, 0.9], h: 1.5, r: 0.6 }; if (v > 0.84 && v < 0.9 && u > 0.17 && u < 0.83) return { c: [0.93, 0.92, 0.9], h: 1.3, r: 0.6 };
  if (side < 0.07) return { c: [0.95 + n, 0.94 + n, 0.92 + n], h: 1.4, r: 0.64 };
  const row = Math.floor(v * 16), brick = ((u * 8 + (row % 2) * 0.5) % 1) < 0.05 || ((v * 16) % 1) < 0.1; return { c: brick ? [0.72, 0.7, 0.68] : [0.88 + n, 0.87 + n, 0.85 + n], h: brick ? 0.75 : 1, r: 0.72 };
}, 1.5);
/* street stones */
const paving = () => { const cell = new Map(), h = (i, j) => { const k = `${i},${j}`; if (!cell.has(k)) cell.set(k, Math.abs(Math.sin(i * 12.9 + j * 78.2) * 43758.5) % 1); return cell.get(k); }; return bake(256, (u, v) => { const row = Math.floor(v * 8), x = u * 4 + (row % 2) * 0.5, i = Math.floor(x) % 4, a = x % 1, b = (v * 8) % 1, e = Math.min(Math.min(a, 1 - a) * 2, Math.min(b, 1 - b)), k = smooth(0.02, 0.12, e), q = 0.42 + h(i, row) * 0.14 + Math.sin(u * 190) * Math.sin(v * 170) * 0.015; return { c: [q * (0.55 + 0.45 * k), q * (0.56 + 0.44 * k), q * (0.6 + 0.42 * k)], h: k * 1.6 + h(row, i) * 0.4, r: 0.86 - k * 0.12 }; }, 1.3); };

const facadeMat = () => {
  const t = bay(), m = new THREE.MeshStandardMaterial({ map: t.map, normalMap: t.normalMap, roughnessMap: t.orm, metalnessMap: t.orm, emissiveMap: t.emissiveMap, emissive: '#ffffff', vertexColors: true, roughness: 1, metalness: 1 }); m.color.setScalar(1.38);
  m.onBeforeCompile = (s) => {
    air(s); s.fragmentShader = `uniform float uNight, uWet; float h2(vec2 p){ return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453); }\n${s.fragmentShader}`
      .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\n roughnessFactor *= 1. - uWet * .35; diffuseColor.rgb *= 1. - uNight * .34;')
      // each window has its own hour for switching on, and its own lamp colour. Shops are always lit
      .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
        { vec2 c = floor(vMapUv); float a = h2(c), b = h2(c + 17.3), k = h2(c + 41.7), shop = step(c.y, .5); float lit = smoothstep(a * .7 + .12, a * .7 + .2, uNight + shop * .25) * step(b, mix(.6, 1., shop));
          vec3 tint = k < .5 ? vec3(1., .72, .4) : k < .78 ? vec3(1., .86, .66) : k < .9 ? vec3(.62, .85, 1.) : vec3(.72, 1., .85); totalEmissiveRadiance *= tint * lit * (1.15 + k * .8); }`);
  }; m.customProgramCacheKey = () => 'facade'; return m;
};

const geometry = (s, o = {}) => { const g = new THREE.BufferGeometry(), put = (n, a, k) => g.setAttribute(n, new THREE.Float32BufferAttribute(a, k)); put('position', s.pos, 3); put('normal', s.nor, 3); if (o.uv) put('uv', s.uv, 2); if (o.col !== false) put('color', s.col, 3); if (o.pbr) put('pbr', s.pbr, 3); return g; };
/* an upright board facing n, showing one cell [u0, v0, u1, v1] of a picture */
const board = (s, x, y, z, n, w, h, [a, b, c, d]) => { const rx = n[1] * w / 2, rz = -n[0] * w / 2, N = [n[0], 0, n[1]]; s.quad([x - rx, y - h / 2, z - rz], [x + rx, y - h / 2, z + rz], [x + rx, y + h / 2, z + rz], [x - rx, y + h / 2, z - rz], N, [a, b], [c, b], [c, d], [a, d]); };

export class City {
  constructor(world, data, env) {
    this.world = world; this.data = data; const y = this.y = world.heightAt(CITY.x, CITY.z), root = this.root = new THREE.Group(); root.position.set(CITY.x, y, CITY.z); world.scene.add(root); this.plots = []; this.seed = 1;
    const F = this.F = new Shape(), G = this.G = new Shape(), S = this.S = new Shape(), Q = this.Q = new Shape(); this.halo = [];
    HOUSES.forEach((h) => this.house(...h)); this.twins(); this.spire(); this.lamps();
    G.move(0, 0, 0).paint(lin('#c9c4b6'), STONE).ledge(ngon(48, CITY.r - 1), 0, [[0.5, -0.4], [0.5, 0.16], [0, 0.16], [0, 0]]);
    this.trim = pbrMat(); this.trim.color.setScalar(1.12); const mesh = (g, m, shadow = true) => { const o = new THREE.Mesh(g, m); o.castShadow = shadow; o.receiveShadow = shadow; root.add(o); return o; };
    mesh(geometry(F, { uv: true }), facadeMat()); mesh(geometry(G, { pbr: true }), this.trim);
    // signs and element tiles are pictures that glow
    const lit = (canvas) => { const t = new THREE.CanvasTexture(canvas); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return new THREE.MeshStandardMaterial({ map: t, emissiveMap: t, emissive: '#ffffff', roughness: 0.28, metalness: 0 }); }, canvas = () => { const c = document.createElement('canvas'); c.width = c.height = 1024; return c; };
    this.signs = lit(canvas()); this.tiles = lit(canvas()); this.relabel(); this.drawTiles(); mesh(geometry(S, { uv: true, col: false }), this.signs, false); mesh(geometry(Q, { uv: true, col: false }), this.tiles, false); this.ring();
    this.glows(); this.cones();
    // searchlights on four roofs
    this.beams = BEAMS.map(([a, phase], i) => { const top = this.roofs[a], b = beam({ length: 74, r0: 0.42, r1: 6.5, color: ['#cfe4ff', '#fff0cf', '#cfe4ff', '#ffe3f0'][i], noise: env.noise }), g = new THREE.Group(), can = new THREE.Mesh(this.canGeo ||= new Geo().as(STEEL).cyl(0.5, 0.36, 0.9, '#8c98a6', { p: [0, -0.3, 0] }, 16).as([0.2, 0, 0]).cyl(0.42, 0.42, 0.03, '#ffffff', { p: [0, 0.16, 0] }, 16).build(), this.trim); g.position.set(top[0], top[1], top[2]); g.add(can, b); root.add(g); return { g, b, phase, lean: 0.62 + (i % 2) * 0.16 }; });
    // the wet street and its mirror
    this.mirror = new Mirror(y + STREET); const st = this.street = new THREE.Mesh(new THREE.CircleGeometry(CITY.r - 1, 64).rotateX(-Math.PI / 2), streetMat(paving(), this.mirror, env.noise, LAMPS.map(([x, z]) => [x, z, 3.9]), CITY)), uv = st.geometry.attributes.uv, p = st.geometry.attributes.position; for (let i = 0; i < uv.count; i++) uv.setXY(i, p.getX(i) / 4.4, p.getZ(i) / 4.4); st.position.y = STREET; st.receiveShadow = true; root.add(st);
    root.traverse((o) => { if (o !== st) o.layers.enable(MIRRORED); }); this.box = new THREE.Sphere(new THREE.Vector3(CITY.x, y, CITY.z), CITY.r); this.fr = new THREE.Frustum(); this.m4 = new THREE.Matrix4(); this.uni = data.indicators.indicators.find((i) => i.id === 'universal'); this.want = new THREE.Color(); this.F = this.G = this.S = this.Q = null;
  }
  solid(x, z, r, top, o) { this.world.collide(CITY.x + x, CITY.z + z, r, top, o); }

  house(ang, dist, kind, r, tiers, roof, wall, metal, sign) {
    const { F, G, S } = this, x = Math.sin(rad(ang)) * dist, z = Math.cos(rad(ang)) * dist, face = Math.atan2(-z, -x), N = [Math.cos(face), Math.sin(face)], n = kind === 'hex' ? 6 : 8, plan = kind === 'rect' ? rect(r * 0.86, r, face) : ngon(n, r, face - Math.PI / n), flat = kind === 'rect' ? r * 0.86 : r * Math.cos(Math.PI / n), id = this.data.city.signs.findIndex((q) => q.id === sign), hue = id < 0 ? metal : this.data.city.signs[id].hex;
    this.plots.push({ x: CITY.x + x, z: CITY.z + z, plan, color: metal }); F.move(x, 0, z); G.move(x, 0, z); let y = 0, k = 1, from = 0; G.paint(lin('#a8a294'), STONE).ledge(plan, 0, PLINTH);
    tiers.forEach((fl, i) => {
      const p = scale(plan, k), h = fl * FLOOR; F.paint(lin(wall)).wall(p, y, y + h, { bay: 1.55, floors: fl, seed: this.seed++, from }); G.paint(lin(i % 2 ? '#e9e4d8' : '#d8d0c0'), STONE).ledge(p, y + h, CORNICE).cap(p, y + h + 0.42); if (!i) G.paint(lin(hue), CLOTH).ledge(p, FLOOR, AWNING); else G.paint(lin(metal), BRASS).ledge(p, y + FLOOR * 0.02, BELT);
      this.solid(x, z, (kind === 'rect' ? r * 0.98 : r) * k, y + h + 0.42); y += h + 0.42; if (i === tiers.length - 2) (this.roofs ||= {})[ang] = [x + N[0] * (flat * k - 0.42), y + 0.75, z + N[1] * (flat * k - 0.42)]; from += fl + 1; k *= 0.74;
    });
    const c = scale(plan, k * 0.95), w = r * k;;
    if (roof === 'dome') G.paint(lin(metal), BRASS).ledge(c, y, [[0.1, 0], [0.1, 0.5], [0, 0.62]]).spire(ngon(12, w * 0.92), y + 0.6, w * 2.3, { bulge: 0.38, power: 1.7, steps: 14 }).paint(lin('#e8c878'), STEEL).spire(ngon(6, 0.09), y + 0.4 + w * 2.2, 1.5, { steps: 2, power: 1 });
    else if (roof === 'spire') G.paint(lin(metal), STEEL).spire(star(kind === 'hex' ? 6 : 8, w * 0.95, w * 0.62, face), y, 4.6 + w * 1.6, { twist: 0.9, power: 0.8, steps: 12 }).paint(lin('#dfe8f0'), STEEL).spire(ngon(5, 0.07), y + 4.2 + w * 1.5, 1.8, { steps: 2, power: 1 });
    else { G.paint(lin(metal), BRASS); for (let i = 0; i < 6; i++) { const a = face + rad(30 + i * 60); G.move(x + Math.cos(a) * w * 0.72, 0, z + Math.sin(a) * w * 0.72).spire(ngon(5, 0.22), y, 2.1, { steps: 3, power: 1.1 }); } G.move(x, 0, z).paint(lin('#ffffff'), LIT).ledge(scale(c, 0.6), y + 0.06, TUBE); }
    if (id >= 0) {
      const big = dist > 20, sw = big ? 4.3 : 3.3, sh = sw / 3, at = flat + 0.16, sy = big ? tiers[0] * FLOOR - 1.7 : FLOOR + 1.05, col = id % 2, row = Math.floor(id / 2), cell = [col / 2, 1 - (row + 1) / 6, (col + 1) / 2, 1 - row / 6];
      board(S, x + N[0] * (at + 0.1), sy, z + N[1] * (at + 0.1), N, sw, sh, cell); G.move(x + N[0] * at, 0, z + N[1] * at).paint(lin('#2a3038'), STEEL).block(rect(0.08, sw / 2 + 0.1, face), sy - sh / 2 - 0.1, sy + sh / 2 + 0.1); this.halo.push([x + N[0] * (at + 0.6), sy, z + N[1] * (at + 0.6), big ? 8.5 : 6.5, hue, 0.24]);
      // a tall neon strip on each front corner, in the shop's own colour
      for (const s of [-1, 1]) G.move(x + N[0] * (flat + 0.04) + N[1] * s * flat * 0.52, 0, z + N[1] * (flat + 0.04) - N[0] * s * flat * 0.52).paint(lin('#ffffff'), LIT).block(rect(0.03, 0.035, face), FLOOR + 1.9, tiers[0] * FLOOR - (big ? 2.6 : 0.3));
    }
  }
  /** Two star-shaped towers joined by a bridge, at the far end of the main street. */
  twins() {
    const { F, G } = this, tiers = [[6, 1], [3, 0.86], [2, 0.68], [1, 0.48]], plan = star(8, 3.3, 2.75, rad(22.5));
    for (const [x, z] of TWINS) {
      let y = 0, from = 0; F.move(x, 0, z); G.move(x, 0, z).paint(lin('#9aa3ab'), STONE).ledge(plan, 0, PLINTH); this.plots.push({ x: CITY.x + x, z: CITY.z + z, plan, color: '#9fb4c8' });
      for (const [fl, k] of tiers) { const p = scale(plan, k), h = fl * FLOOR; F.paint(lin('#c4d4e2')).wall(p, y, y + h, { bay: 1.3, floors: fl, seed: this.seed++, from }); for (let i = 1; i <= fl; i++) G.paint(lin('#dfe8f0'), STEEL).ledge(p, y + i * FLOOR - (i === fl ? 0.1 : 0), BELT); G.paint(lin('#cdd8e2'), STEEL).cap(p, y + h); this.solid(x, z, 3.1 * k, y + h); y += h; from += fl; }
      G.paint(lin('#dfe8f0'), STEEL).spire(star(8, 1.45, 1.1, rad(22.5)), y, 3.4, { steps: 8, power: 1.4 }).spire(ngon(6, 0.3), y + 1.6, 6.5, { steps: 3, power: 1 }).paint(lin('#ffffff'), LIT).ledge(ngon(12, 0.34), y + 3.3, [[0, 0], [0.2, 0.12], [0.2, 0.2], [0, 0.32]]); this.halo.push([x, y + 3.5, z, 4, '#ff9a8a', 0.6]);
    }
    const [bx, bz] = [0, TWINS[0][1]]; F.move(bx, 0, bz).paint(lin('#c4d4e2')).wall(rect(3.1, 0.8), 11.2, 13.2, { bay: 1.3, floors: 1, seed: this.seed++, from: 3 }); G.move(bx, 0, bz).paint(lin('#dfe8f0'), STEEL).cap(rect(3.1, 0.8), 13.2).cap(rect(3.1, 0.8), 11.2, -1).ledge(rect(3.1, 0.8), 13.1, BELT).ledge(rect(3.1, 0.8), 11.1, BELT);
    for (const s of [-1, 1]) { const a = [s * 0.25, 11.2], b = [s * 2.9, 6.4]; G.facet([a[0], a[1], 0.12], [b[0], b[1], 0.12], [b[0] - s * 0.3, b[1], 0.12]); G.facet([a[0], a[1], 0.12], [b[0] - s * 0.3, b[1], 0.12], [b[0], b[1], 0.12]); G.facet([a[0] - s * 0.3, a[1], 0.12], [a[0], a[1], 0.12], [b[0] - s * 0.3, b[1], 0.12]); G.facet([a[0], a[1], 0.12], [a[0] - s * 0.3, a[1], 0.12], [b[0] - s * 0.3, b[1], 0.12]); }
  }
  /** The Ion Spire. Its hexagon ledges climb in order of proton number, and its lights run through the universal indicator colours. */
  spire() {
    const { G, Q } = this, B = BALCONY, shaft = star(8, 2.2, 1.85), E = this.data.city.elements; G.move(0, 0, 0);
    G.paint(lin('#cfc8b8'), STONE).ledge(ngon(16, 2.7), 0, [[0.5, 0], [0.5, 0.3], [0.25, 0.3], [0.25, 0.6], [0, 0.6], [-0.4, 0.75]]).paint(lin('#e4e8ee'), STEEL).wall(shaft, 0.5, B.y - 0.6); for (let i = 0; i < 4; i++) { const y = 2.4 + i * 2.5; G.paint(lin('#d9b06a'), BRASS).ledge(shaft, y, CORNICE.map(([a, b]) => [a * 0.6, b * 0.6])).paint(lin('#ffffff'), LIT).ledge(shaft, y + 0.32, TUBE); }
    const deck = ngon(16, B.r); G.paint(lin('#d9b06a'), BRASS).ledge(ngon(16, B.r), B.y - 0.62, [[-2.7, -1.5], [-0.3, -0.05], [0.02, 0.1], [0.12, 0.3], [0.12, 0.5], [0, 0.62]]).paint(lin('#cfd4da'), STONE).cap(deck, B.y).paint(lin('#ffffff'), LIT).ledge(deck, B.y - 0.34, [[0.1, 0], [0.16, 0.04], [0.16, 0.1], [0.1, 0.14]]);
    const core = star(8, 1.7, 1.35, 0.2), top = B.y + 6; G.paint(lin('#e4e8ee'), STEEL).wall(core, B.y, top).paint(lin('#d9b06a'), BRASS).ledge(core, top, CORNICE).cap(core, top + 0.42); for (let i = 0; i < 3; i++) G.paint(lin('#ffffff'), LIT).ledge(core, B.y + 0.8 + i * 1.9, TUBE);
    G.paint(lin('#eef2f6'), STEEL).spire(star(8, 1.75, 1.05, 0.2), top + 0.4, 15.5, { twist: 2.6, power: 0.72, steps: 22 }); this.tip = [0, top + 16.2, 0]; this.halo.push([...this.tip, 9, 'ph', 0.55]);
    this.solid(0, 0, 2.75, 99); this.world.collide(CITY.x, CITY.z, B.r, B.y, { y0: this.y + B.y, soft: true }); this.plots.push({ x: CITY.x, z: CITY.z, plan: ngon(8, 3), color: '#ffffff' });
    for (let i = 0; i < STEPS; i++) {
      const a = rad(24 + i * 32), x = Math.sin(a) * STEP.at, z = Math.cos(a) * STEP.at, h = (i + 1) * STEP.rise, turn = Math.atan2(z, x), hex = ngon(6, STEP.r, turn), out = [Math.cos(turn), Math.sin(turn)]; G.move(x, 0, z).paint(lin('#e4e8ee'), STEEL).ledge(hex, h - 0.34, [[-0.35, -0.16], [0, 0], [0, 0.34], [-0.14, 0.34]]).cap(scale(hex, 0.7), h - 0.5, -1).paint(lin('#ffffff'), LIT).ledge(hex, h - 0.24, [[0, 0], [0.04, 0.02], [0.04, 0.08], [0, 0.1]]);
      if (h < 3.4) G.paint(lin('#cfc8b8'), STONE).wall(ngon(6, 0.6, turn), 0, h - 0.4); else { G.paint(lin('#d9b06a'), BRASS); const inn = STEP.at - 2, p = rect(inn / 2, 0.09, turn), mid = STEP.at - inn / 2 - 0.3; G.move(out[0] * mid, 0, out[1] * mid).block(p, h - 0.62, h - 0.42); }
      // the tile on top reads the right way up for somebody climbing from outside
      const c = [(i % 4) / 4, 1 - (Math.floor(i / 4) + 1) / 4], in6 = scale(hex, 0.9), pic = ([px, pz]) => { const u = (px * out[1] - pz * out[0]) / STEP.r, v = (px * out[0] + pz * out[1]) / STEP.r; return [c[0] + (0.5 + u * 0.56) / 4, c[1] + (0.5 - v * 0.56) / 4]; }; Q.move(x, h + 0.004, z); in6.forEach((q, k) => { const w = in6[(k + 1) % 6]; Q.tri([0, 0, 0], [w[0], 0, w[1]], [q[0], 0, q[1]], [0, 1, 0], [0, 1, 0], [0, 1, 0], pic([0, 0]), pic(w), pic(q)); });
      this.world.collide(CITY.x + x, CITY.z + z, STEP.r * 0.96, h, { y0: this.y + h - (h < 3.4 ? h : 0.2), soft: true });
    }
    this.count = E.length;
  }
  /** Every element in the file rides a ring round the spire. */
  ring() {
    const g = this.orbit = new THREE.Group(), Q = new Shape(), G = new Shape(), R = 4.5, n = this.count, w = ((2 * Math.PI * R) / n) * 0.86; g.position.y = BALCONY.y + 3.6; for (let i = 0; i < n; i++) { const a = (i / n) * Math.PI * 2, N = [Math.sin(a), Math.cos(a)], c = [(i % 4) / 4, 1 - (Math.floor(i / 4) + 1) / 4]; board(Q, N[0] * R, 0, N[1] * R, N, w, w, [c[0], c[1], c[0] + 0.25, c[1] + 0.25]); G.move(N[0] * (R - 0.09), 0, N[1] * (R - 0.09)).paint(lin('#e4e8ee'), STEEL).block(rect(0.07, w / 2 + 0.06, Math.atan2(N[1], N[0])), -w / 2 - 0.06, w / 2 + 0.06); }
    G.move(0, 0, 0).paint(lin('#d9b06a'), BRASS); for (const y of [-1.02, 0.94]) G.ledge(ngon(48, R - 0.12), y, [[0, 0], [0.1, 0], [0.1, 0.09], [0, 0.09], [0, 0]]);
    const a = new THREE.Mesh(geometry(G, { pbr: true }), this.trim), b = new THREE.Mesh(geometry(Q, { uv: true, col: false }), this.tiles); a.castShadow = true; g.add(a, b); this.root.add(g);
  }
  lamps() { const { G } = this; for (const [x, z] of LAMPS) { G.move(x, 0, z).paint(lin('#3c4650'), [0.42, 1, 0]).ledge(ngon(8, 0.2), 0, [[0.12, 0], [0.12, 0.3], [0, 0.5], [-0.12, 0.6]]).wall(ngon(6, 0.07), 0.5, 3.5).ledge(ngon(6, 0.07), 3.45, [[0, 0], [0.2, 0.1], [0.2, 0.16], [0, 0.16]]).spire(ngon(6, 0.32), 4.12, 0.36, { steps: 3, power: 1 }).cap(ngon(6, 0.32), 4.12, -1); this.solid(x, z, 0.26, 4.2, { soft: true }); this.halo.push([x, 3.86, z, 3, '#ffb366', 0.4]); } }

  /** Soft halos: one draw call for every lamp, sign and beacon. */
  glows() {
    const n = this.halo.length, g = new THREE.BufferGeometry(), c = new Float32Array(n * 3), s = new Float32Array(n * 2), col = new THREE.Color(); this.ph = []; this.halo.forEach(([, , , size, hex, k], i) => { if (hex === 'ph') this.ph.push(i); else { col.set(hex); c.set([col.r, col.g, col.b], i * 3); } s.set([size, k], i * 2); }); g.setAttribute('position', new THREE.Float32BufferAttribute(this.halo.flatMap((h) => h.slice(0, 3)), 3)); g.setAttribute('color', new THREE.BufferAttribute(c, 3)); g.setAttribute('s', new THREE.BufferAttribute(s, 2));
    this.haloU = { map: { value: glowTexture() }, uH: { value: 700 }, uNight: AIR.uNight, uFog: BEAM.uFog }; this.halos = new THREE.Points(g, new THREE.ShaderMaterial({ uniforms: this.haloU, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, vertexShader: 'attribute vec3 color; attribute vec2 s; varying vec4 c; uniform float uH, uNight, uFog; void main(){ c = vec4(color, s.y * (.06 + uNight * .8) * (1. + uFog * .25)); vec4 p = modelViewMatrix * vec4(position, 1.); p.z += .5; gl_Position = projectionMatrix * p; gl_PointSize = min(s.x * (1. + uFog * .2) * uH / -p.z, 512.); }', fragmentShader: 'varying vec4 c; uniform sampler2D map; void main(){ gl_FragColor = vec4(c.rgb, c.a * texture2D(map, gl_PointCoord).a);\n#include <colorspace_fragment>\n}' })); this.halos.frustumCulled = false; this.halos.renderOrder = 5; this.root.add(this.halos);
    // the lamp glass itself
    const L6 = new Geo(); for (const [x, z] of LAMPS) L6.cyl(0.24, 0.17, 0.5, '#ffffff', { p: [x, 3.86, z] }, 6); this.bulbs = new THREE.Mesh(L6.build(), new THREE.MeshBasicMaterial({ color: '#ffffff' })); this.root.add(this.bulbs);
  }
  /** The cone of lit mist under each street lamp. */
  cones() { const g = new Geo(); for (const [x, z] of LAMPS) g.add(new THREE.CylinderGeometry(0.2, 2.1, 3.7, 20, 1, true), '#ffffff', { p: [x, 1.9, z] }); this.cone = new THREE.Mesh(g.build(), new THREE.ShaderMaterial({ uniforms: { uFog: BEAM.uFog, uNight: AIR.uNight }, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, vertexShader: 'varying vec3 n, v; varying float h; void main(){ h = position.y / 3.75; vec4 p = modelViewMatrix * vec4(position, 1.); n = normalMatrix * normal; v = -p.xyz; gl_Position = projectionMatrix * p; }', fragmentShader: 'varying vec3 n, v; varying float h; uniform float uFog, uNight; void main(){ float k = abs(dot(normalize(n), normalize(v))); gl_FragColor = vec4(vec3(1., .74, .42) * k * k * h * h * .3 * uNight * (.5 + uFog), 1.);\n#include <colorspace_fragment>\n}' })); this.cone.renderOrder = 4; this.root.add(this.cone); }

  /** Shop signs, drawn again whenever the language changes. */
  relabel() {
    const c = this.signs.map.image, x = c.getContext('2d'), W = 512, H = 1024 / 6; x.fillStyle = '#0c1016'; x.fillRect(0, 0, 1024, 1024); x.textAlign = 'center'; x.textBaseline = 'middle'; x.lineJoin = 'round';
    this.data.city.signs.forEach((s, i) => { const X = (i % 2) * W, Y = Math.floor(i / 2) * H, name = L(s.name), f = formulaText(s.formula); x.save(); x.translate(X, Y); x.strokeStyle = s.hex; x.lineWidth = 5; x.shadowColor = s.hex; x.shadowBlur = 16; x.beginPath(); x.roundRect(14, 13, W - 28, H - 26, 22); x.stroke(); x.fillStyle = '#ffffff'; x.font = '700 62px Lexend, sans-serif'; x.fillText(f, W / 2, 62); let z = 38; do { x.font = `600 ${z}px Lexend, sans-serif`; z -= 2; } while (x.measureText(name).width > W - 70); x.fillStyle = s.hex; x.fillText(name, W / 2, 122); x.restore(); }); this.signs.map.needsUpdate = true;
  }
  drawTiles() { const x = this.tiles.map.image.getContext('2d'); x.fillStyle = '#10151c'; x.fillRect(0, 0, 1024, 1024); x.textBaseline = 'middle'; this.data.city.elements.forEach((e, i) => { x.save(); x.translate((i % 4) * 256, Math.floor(i / 4) * 256); x.strokeStyle = e.hex; x.lineWidth = 9; x.beginPath(); x.roundRect(12, 12, 232, 232, 24); x.stroke(); x.fillStyle = e.hex; x.textAlign = 'center'; x.font = '700 118px Lexend, sans-serif'; x.fillText(e.symbol, 128, 150); x.fillStyle = '#ffffff'; x.textAlign = 'left'; x.font = '600 46px Lexend, sans-serif'; x.fillText(e.number, 36, 56); x.restore(); }); this.tiles.map.needsUpdate = true; }

  setQuality(q, half) { this.q = q; this.mirror.setQuality(q, half); BEAM.uSteps.value = [6, 9, 14][q]; }
  update(dt, t, cam, clock, sky) {
    const n = AIR.uNight.value, d = Math.hypot(cam.position.x - CITY.x, cam.position.z - CITY.z); this.root.visible = d < 262; if (!this.root.visible) return;
    this.orbit.rotation.y = t * 0.12; this.signs.emissiveIntensity = 0.3 + n * 1.5; this.tiles.emissiveIntensity = 0.35 + n * 0.95; this.bulbs.material.color.setRGB(1, 0.78, 0.5).multiplyScalar(0.85 + n * 0.95);
    // the beacon walks from pH 1 to pH 14 and back
    const pH = 7.5 - 6.4 * Math.cos(t * 0.16); this.want.set(indicatorBand(this.uni, pH).color); const u = this.trim.userData.u; u.uElem.value.lerp(this.want, 1 - Math.exp(-dt * 2.5)); u.uGlow.value = 0.5 + n * 1.3; const hc = this.halos.geometry.attributes.color; for (const i of this.ph) hc.setXYZ(i, u.uElem.value.r, u.uElem.value.g, u.uElem.value.b); hc.needsUpdate = true;
    for (const b of this.beams) { const a = b.phase + t * 0.11, l = b.lean + Math.sin(t * 0.17 + b.phase) * 0.3; b.g.rotation.set(Math.cos(a) * l, 0, Math.sin(a) * l); b.b.visible = BEAM.uFog.value > 0.03; } this.cone.visible = n > 0.05;
    this.fr.setFromProjectionMatrix(this.m4.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse)); this.seen = d < 78 && this.fr.intersectsSphere(this.box); const s = this.street.material.userData.u; s.uPud.value = 0.42 + clock.wet * 0.58; s.uRain.value = clock.rain; s.uSkyC.value.copy(sky);
  }
  /** Draws the mirror image just before the main picture. */
  reflect(r, scene, cam, h) { this.haloU.uH.value = h; this.mirror.render(r, scene, cam, this.root.visible && this.seen); }
}
