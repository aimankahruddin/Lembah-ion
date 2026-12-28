// Set pieces: oversized, half-buried laboratory glassware and stone.
import { THREE, Geo, outlineMaterial, glass, glow, toon, rng } from './util3d.js';

const ink = outlineMaterial(0.03);
const thin = outlineMaterial(0.014);
const STONE = '#d6cfbd', STONE2 = '#b9b19c', DARK = '#4c4a4f', BRASS = '#c79a45';
/** One plain colour that is an observation: litmus, indicators, residues, crystals. It stays readable at night. */
export const flat = (color, o = {}) => { const m = new THREE.MeshToonMaterial({ color, gradientMap: toon().gradientMap, ...o }); m.userData.keep = 1; return m; };

export function waypoint() {
  const g = new THREE.Group();
  g.add(new Geo().cyl(1.2, 1.4, 0.25, STONE2, { p: [0, 0.12, 0] }, 8).cyl(0.8, 0.95, 0.25, STONE, { p: [0, 0.36, 0] }, 8).cyl(0.13, 0.2, 1.7, STONE, { p: [0, 1.3, 0] }, 6).mesh({ outline: ink }));
  const c = new Geo().ico(0.36, '#6fe0d2', { s: [0.8, 1.5, 0.8] }).mesh({ outline: thin }); c.position.y = 2.75; g.add(c);
  const s = glow('#7ff0e0', 2.6, 0.55); s.position.y = 2.75; g.add(s);
  return { root: g, update: (dt, t) => { c.rotation.y = t; c.position.y = 2.75 + Math.sin(t * 1.6) * 0.09; } };
}

/** Pillar with a big strip of litmus paper: the 6.1 target. */
export function litmusTotem() {
  const g = new THREE.Group();
  g.add(new Geo().cyl(1.1, 1.3, 0.35, STONE2, { p: [0, 0.17, 0] }, 8).box(1.5, 0.3, 0.6, STONE, { p: [0, 3.25, 0] }).box(0.22, 2.9, 0.5, STONE, { p: [-0.64, 1.75, 0] }).box(0.22, 2.9, 0.5, STONE, { p: [0.64, 1.75, 0] }).ball(0.16, BRASS, { p: [0, 3.5, 0] }).mesh({ outline: ink }));
  const mat = flat('#8f4fb5'), paper = new THREE.Mesh(new THREE.BoxGeometry(0.95, 2.5, 0.08), mat); paper.position.y = 1.75; paper.castShadow = true; g.add(paper);
  const target = new THREE.Color('#8f4fb5');
  return { root: g, setColor: (h) => target.set(h), update: (dt) => mat.color.lerp(target, 1 - Math.exp(-4 * dt)) };
}

/** Four vials whose liquid shows the pH of the ground they stand on. */
export function indicatorRack(indicators) {
  const g = new THREE.Group();
  g.add(new Geo().box(3, 0.16, 0.7, '#a9764a', { p: [0, 1, 0] }).box(3, 0.12, 0.7, '#8b5d38', { p: [0, 0.45, 0] }).box(0.16, 1.05, 0.7, '#8b5d38', { p: [-1.42, 0.52, 0] }).box(0.16, 1.05, 0.7, '#8b5d38', { p: [1.42, 0.52, 0] }).mesh({ outline: ink }));
  const mats = indicators.map((_, i) => {
    const m = flat('#ffffff', { transparent: true, opacity: 0.94 }), x = -1.05 + i * 0.7;
    const l = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.2, 0.85, 12), m); l.position.set(x, 1.1, 0); g.add(l);
    const v = new THREE.Mesh(new THREE.CylinderGeometry(0.235, 0.235, 1.35, 14, 1, true), glass(0xffffff, 0.28)); v.position.set(x, 1.32, 0); g.add(v);
    const b = new THREE.Mesh(new THREE.SphereGeometry(0.2, 12, 8), m); b.position.set(x, 0.68, 0); g.add(b);
    return m;
  });
  return { root: g, setColors: (cols) => cols.forEach((c, i) => mats[i].color.set(c)) };
}

export function shrine() {
  const g = new THREE.Group();
  g.add(new Geo().cyl(1.5, 1.8, 0.4, STONE2, { p: [0, 0.2, 0] }, 6).box(1.7, 2.3, 0.5, STONE, { p: [0, 1.5, 0], r: [-0.12, 0, 0] }).box(1.35, 1.75, 0.1, '#2f6b66', { p: [0, 1.52, 0.27], r: [-0.12, 0, 0] }).cone(0.95, 0.6, STONE2, { p: [0, 2.95, -0.14], r: [0, 0.78, 0] }, 4).mesh({ outline: ink }));
  const c = document.createElement('canvas'); c.width = 256; c.height = 320; const x = c.getContext('2d');
  x.fillStyle = '#d9fff3'; x.textAlign = 'center'; x.font = '700 78px Lexend, sans-serif'; x.fillText('pH', 128, 110); x.font = '600 38px Lexend, sans-serif'; x.fillText('\u2212log [H\u207a]', 128, 190); x.font = '500 30px Lexend, sans-serif'; x.fillText('pH + pOH = 14', 128, 262);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace;
  const p = new THREE.Mesh(new THREE.PlaneGeometry(1.3, 1.6), new THREE.MeshBasicMaterial({ map: t, transparent: true })); p.position.set(0, 1.55, 0.335); p.rotation.x = -0.12; g.add(p);
  return { root: g };
}

export function lantern() {
  const g = new THREE.Group();
  g.add(new Geo().cyl(0.55, 0.7, 0.3, STONE2, { p: [0, 0.15, 0] }, 6).cyl(0.13, 0.18, 1.5, STONE, { p: [0, 1, 0] }, 6).cyl(0.42, 0.28, 0.2, BRASS, { p: [0, 1.8, 0] }, 8).cone(0.55, 0.4, BRASS, { p: [0, 2.85, 0] }, 8).mesh({ outline: ink }));
  const m = new THREE.MeshBasicMaterial({ color: '#5d6462' }), b = new THREE.Mesh(new THREE.SphereGeometry(0.33, 14, 10), m); b.position.y = 2.25; g.add(b);
  const h = glow('#ffd27a', 0.1, 0); h.position.y = 2.25; g.add(h);
  let lv = 0, cur = 0; const off = new THREE.Color('#5d6462'), on = new THREE.Color('#fff0b8');
  return { root: g, set: (v) => { lv = v; }, update: (dt, t) => { cur += (lv - cur) * Math.min(1, dt * 4); m.color.copy(off).lerp(on, Math.min(1, cur)); h.material.opacity = Math.min(0.9, cur * 0.8) * (0.93 + Math.sin(t * 9) * 0.07); h.scale.setScalar(0.6 + cur * 3.6); } };
}

export function obelisk() {
  const g = new THREE.Group();
  g.add(new Geo().cyl(1.4, 1.6, 0.3, STONE2, { p: [0, 0.15, 0] }, 4).cyl(0.5, 0.85, 3.6, STONE, { p: [0, 2.1, 0] }, 4).cone(0.52, 0.7, '#e7b84b', { p: [0, 4.25, 0] }, 4).mesh({ outline: ink }));
  const o = new Geo().tor(0.75, 0.05, '#e7b84b').mesh(); o.position.y = 3.1; g.add(o);
  return { root: g, update: (dt, t) => { o.rotation.set(1.57 + Math.sin(t) * 0.18, 0, 0); o.position.y = 3 + Math.sin(t * 1.3) * 0.2; } };
}

const flaskPts = (s) => [[0, 0], [1.5, 0], [1.62, 0.12], [1.5, 0.4], [0.5, 2.6], [0.42, 2.9], [0.42, 3.7], [0.5, 3.78], [0.5, 3.86]].map(([x, y]) => [x * s, y * s]);
export function flask(s = 1, liquid = '#59c9e6', level = 0.4) {
  const g = new THREE.Group();
  const L = 2.6 * level, r0 = 1.42, r1 = 1.42 - level * 0.98;
  const l = new Geo().cyl(r1 * s, r0 * s, L * s, liquid, { p: [0, (0.12 + L / 2) * s, 0] }, 24).mesh({ mat: toon({ transparent: true, opacity: 0.9 }) }); g.add(l);
  const m = new THREE.Mesh(new THREE.LatheGeometry(flaskPts(s).map(([x, y]) => new THREE.Vector2(x, y)), 28), glass(0xe6fbff, 0.3)); g.add(m);
  g.add(new Geo().tor(0.47 * s, 0.05 * s, '#f2fdff', { p: [0, 3.82 * s, 0], r: [1.57, 0, 0] }).tor(1.55 * s, 0.05 * s, '#d9f4f6', { p: [0, 0.1 * s, 0], r: [1.57, 0, 0] }).mesh());
  return { root: g, liquid: l };
}

/** The spring: a colossal tilted flask that pours into the lake. */
export function springFlask() {
  const g = new THREE.Group();
  const f = flask(4.1, '#58cbe4', 0.62); f.root.rotation.x = 1.12; f.root.position.set(0, 4.6, -12.4); g.add(f.root);
  g.add(new Geo().ico(4.4, STONE2, { p: [0, 0.4, -9.2], s: [1.5, 0.95, 1] }, 1).ico(2.6, STONE, { p: [5.2, 0.6, -6.8] }, 1).ico(2.3, STONE, { p: [-5.4, 0.4, -7.2] }, 1).ico(3.4, STONE2, { p: [0.6, 0.8, -13.4], s: [1.6, 0.9, 1] }, 1).mesh());
  const u = { t: { value: 0 } };
  const m = new THREE.ShaderMaterial({ transparent: true, side: THREE.DoubleSide, depthWrite: false, uniforms: u, vertexShader: 'varying vec2 v; void main(){ v = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.); }', fragmentShader: `varying vec2 v; uniform float t; uniform vec3 uLight; float n(vec2 p){ return fract(sin(dot(floor(p), vec2(12.9,78.2))) * 43758.5); } void main(){ float s = n(vec2(v.x * 26., v.y * 7. + t * 5.)) * .5 + n(vec2(v.x * 11. + 3., v.y * 4. + t * 3.4)) * .5; float e = smoothstep(0., .1, v.x) * smoothstep(1., .9, v.x); vec3 c = mix(vec3(.42,.84,.9), vec3(1.), step(.56, s) * .85) * uLight; gl_FragColor = vec4(c, e * .9); 
    #include <colorspace_fragment>
    }` });
  const curve = (w) => { const pl = new THREE.PlaneGeometry(w, 1, 8, 16), p = pl.attributes.position; for (let i = 0; i < p.count; i++) { const k = 0.5 - p.getY(i), x = p.getX(i); p.setXYZ(i, x * (1 + k * 0.35), 11.2 - k * k * 10 - k * 1.4 - Math.abs(x) * 0.25, 1.4 + k * 3.4 - x * x * 0.12); } pl.computeVertexNormals(); return pl; };
  const fall = new THREE.Mesh(curve(3), m); g.add(fall);
  return { root: g, foam: [0, 0.2, 5], update: (dt, t) => { u.t.value = t; } };
}

export function buretteTower() {
  const g = new THREE.Group(), b = new Geo();
  b.box(4.6, 0.5, 3, DARK, { p: [0, 0.25, 0] }).cyl(0.16, 0.16, 16, '#9aa1a6', { p: [-1.5, 8, 0] }, 8).box(2, 0.26, 0.4, '#7c8388', { p: [-0.6, 11.4, 0] }).box(2, 0.26, 0.4, '#7c8388', { p: [-0.6, 6.4, 0] }).cyl(0.3, 0.3, 0.7, BRASS, { p: [0.3, 3.35, 0], r: [1.57, 0, 0] }, 10).cone(0.22, 1, '#e8f8fa', { p: [0.3, 2.5, 0], r: [Math.PI, 0, 0] });
  for (let i = 0; i < 22; i++) b.box(i % 5 ? 0.3 : 0.6, 0.05, 0.05, '#33403f', { p: [0.3, 4.2 + i * 0.5, 0.69] });
  g.add(b.mesh({ outline: ink }));
  g.add(new Geo().cyl(0.56, 0.56, 7.4, '#8f6cf0', { p: [0.3, 7.4, 0] }, 16).mesh({ mat: toon({ transparent: true, opacity: 0.9 }) }));
  const t = new THREE.Mesh(new THREE.CylinderGeometry(0.66, 0.66, 11.6, 18, 1, true), glass(0xffffff, 0.24)); t.position.set(0.3, 9.4, 0); g.add(t);
  return { root: g };
}

export function bench() {
  const g = new THREE.Group();
  g.add(new Geo().box(4.4, 0.22, 1.7, '#efe9dc', { p: [0, 1.05, 0] }).box(4, 0.9, 1.3, '#6a8f8a', { p: [0, 0.5, 0] }).box(4.4, 0.1, 1.72, '#3f5f5b', { p: [0, 0.9, 0] }).box(0.9, 0.16, 0.7, '#f7f7f4', { p: [-1.5, 1.24, 0.1] }).cyl(0.3, 0.3, 0.05, '#b8bfc2', { p: [-1.5, 1.35, 0.1] }, 16).cyl(0.05, 0.05, 1.7, '#8c9498', { p: [1.8, 1.95, -0.4] }, 6).box(0.6, 0.08, 0.08, '#8c9498', { p: [1.55, 2.4, -0.4] }).mesh({ outline: ink }));
  const f = flask(0.32, '#ff9d6b', 0.34); f.root.position.set(-0.3, 1.16, 0.1); g.add(f.root);
  const v = new THREE.Mesh(new THREE.LatheGeometry([[0, 0], [0.3, 0.02], [0.36, 0.25], [0.26, 0.52], [0.07, 0.68], [0.07, 1.4], [0.1, 1.42]].map(([x, y]) => new THREE.Vector2(x, y)), 20), glass(0xe9ffff, 0.42)); v.position.set(0.65, 1.16, 0.1); g.add(v);
  g.add(new Geo().ball(0.3, '#7fd8f2', { p: [0.65, 1.42, 0.1], s: [1, 0.72, 1] }).mesh());
  return { root: g };
}

export function gate() {
  const g = new THREE.Group();
  g.add(new Geo().box(1.3, 5.2, 1.5, STONE, { p: [-2.7, 2.6, 0] }).box(1.3, 5.2, 1.5, STONE, { p: [2.7, 2.6, 0] }).box(7.4, 1.1, 1.7, STONE2, { p: [0, 5.6, 0] }).cone(0.7, 1, BRASS, { p: [-2.7, 6.6, 0] }, 4).cone(0.7, 1, BRASS, { p: [2.7, 6.6, 0] }, 4).ico(2.4, STONE2, { p: [0, 1, -3.6], s: [2, 1.5, 0.8] }, 1).mesh({ outline: ink }));
  const d = new Geo().box(4.1, 5, 0.5, '#4f7f79', { p: [0, 2.5, 0] }).box(3.4, 0.16, 0.6, BRASS, { p: [0, 3.9, 0] }).box(3.4, 0.16, 0.6, BRASS, { p: [0, 1.1, 0] }).cyl(0.75, 0.75, 0.62, BRASS, { p: [0, 2.5, 0], r: [1.57, 0, 0] }, 20).cyl(0.55, 0.55, 0.66, '#d8f5ef', { p: [0, 2.5, 0], r: [1.57, 0, 0] }, 20).mesh({ outline: ink }); g.add(d);
  let open = 0;
  return { root: g, setOpen: (v) => { open = v; }, update: (dt) => { d.position.y += ((open ? -5.2 : 0) - d.position.y) * Math.min(1, dt * 1.6); d.visible = d.position.y > -5; } };
}

/** Hazard pool with a valve console. */
export function hazardPool(r) {
  const g = new THREE.Group(), b = new Geo();
  for (let i = 0; i < 20; i++) { const a = (i / 20) * 6.283; b.ico(0.85 + (i % 3) * 0.22, i % 2 ? STONE2 : '#9c937f', { p: [Math.cos(a) * (r + 0.4), 0.12, Math.sin(a) * (r + 0.4)], r: [a, i, 0] }); }
  g.add(b.mesh());
  const u = { t: { value: 0 }, a: { value: new THREE.Color('#b33a24') }, b: { value: new THREE.Color('#ef9a2c') } };
  const m = new THREE.ShaderMaterial({ transparent: true, uniforms: u, vertexShader: 'varying vec2 v; void main(){ v = position.xz; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.); }', fragmentShader: `varying vec2 v; uniform float t; uniform vec3 a, b, uLight; void main(){ vec2 p = v * .55; for (int i = 0; i < 3; i++) p += vec2(sin(p.y * 1.4 + t * .5), cos(p.x * 1.3 - t * .4)) * .55; float k = sin(p.x * 1.2) * cos(p.y * 1.1) * .5 + .5; vec3 c = mix(a, b, smoothstep(.35, .7, k)); c += step(.86, k) * .18; c *= mix(vec3(1.), uLight, .45); gl_FragColor = vec4(c, .95); 
    #include <colorspace_fragment>
    }` });
  const pool = new THREE.Mesh(new THREE.CircleGeometry(r, 40).rotateX(-Math.PI / 2), m); pool.position.y = 0.32; g.add(pool);
  const c = new Geo().box(1.7, 1.1, 0.8, '#59666a', { p: [0, 0.55, 0] }).box(1.8, 0.14, 1, '#2f3b3d', { p: [0, 1.15, 0.05], r: [0.35, 0, 0] }).cyl(0.13, 0.13, 3, '#9aa1a6', { p: [0.6, 1.5, -0.6] }, 8).cyl(0.13, 0.13, 2.6, '#9aa1a6', { p: [0.6, 3, -1.85], r: [1.57, 0, 0] }, 8).tor(0.34, 0.06, '#d64535', { p: [0.6, 1.75, -0.36] }).mesh({ outline: ink }); c.position.set(0, 0, r + 2.6); g.add(c);
  return { root: g, console: [0, r + 2.6], setColors: (x, y) => { u.a.value.set(x); u.b.value.set(y); }, update: (dt, t) => { u.t.value = t; } };
}

export function forge() {
  const g = new THREE.Group(), b = new Geo();
  b.cyl(6.4, 6.8, 0.4, STONE2, { p: [0, 0.2, 0] }, 12).cyl(5.4, 5.6, 0.2, STONE, { p: [0, 0.48, 0] }, 12);
  for (let i = 0; i < 6; i++) { const a = i * 1.047 + 0.52; b.cyl(0.36, 0.44, 5.4, STONE, { p: [Math.cos(a) * 5.7, 3, Math.sin(a) * 5.7] }, 8).cyl(0.6, 0.42, 0.4, STONE2, { p: [Math.cos(a) * 5.7, 5.8, Math.sin(a) * 5.7] }, 8); }
  b.tor(5.7, 0.36, STONE2, { p: [0, 6.15, 0], r: [1.57, 0, 0] });
  for (let i = 0; i < 3; i++) { const a = i * 2.094 + 0.5; b.cyl(0.1, 0.1, 2.2, DARK, { p: [Math.cos(a) * 1.3, 1.6, Math.sin(a) * 1.3], r: [Math.sin(a) * 0.16, 0, -Math.cos(a) * 0.16] }, 6); }
  b.tor(1.35, 0.09, DARK, { p: [0, 2.65, 0], r: [1.57, 0, 0] }).cyl(0.42, 0.55, 0.6, BRASS, { p: [0, 0.85, 0] }, 12);
  b.lathe([[0, 2.62], [0.9, 2.7], [1.7, 3.2], [1.85, 3.5], [1.72, 3.5], [0.9, 2.86], [0, 2.78]], '#fbfaf4', {}, 26);
  g.add(b.mesh({ outline: ink }));
  g.add(new Geo().cyl(1.5, 1.2, 0.3, '#2f86e8', { p: [0, 3.18, 0] }, 24).mesh({ mat: toon({ transparent: true, opacity: 0.92 }) }));
  const fl = [glow('#ff8a2a', 2.6, 0.9), glow('#ffe08a', 1.4, 0.9), glow('#58b8ff', 0.9, 0.9)]; fl.forEach((s, i) => { s.position.y = 1.9 - i * 0.28; g.add(s); });
  const cr = new Geo(); for (let i = 0; i < 7; i++) cr.box(0.22, 0.34 + (i % 3) * 0.16, 0.2, '#4fa6ff', { p: [Math.cos(i * 0.9) * (0.35 + (i % 2) * 0.55), 3.42, Math.sin(i * 0.9) * (0.35 + (i % 2) * 0.55)], r: [0.2, i, 0.25] }); g.add(cr.mesh({ outline: thin }));
  return { root: g, update: (dt, t) => { fl[0].scale.set(2 + Math.sin(t * 11) * 0.16, 2.9 + Math.sin(t * 13) * 0.35, 1); fl[1].scale.setScalar(1.3 + Math.sin(t * 17) * 0.14); } };
}

export function orePillar(hex) {
  const g = new THREE.Group();
  g.add(new Geo().cyl(0.75, 1, 1.5, '#5b4c4b', { p: [0, 0.7, 0] }, 7).cyl(0.95, 0.8, 0.22, '#7a6660', { p: [0, 1.5, 0] }, 7).mesh({ outline: ink }));
  const m = flat(hex), o = new THREE.Group(); const ge = new Geo().ico(0.6, '#ffffff', { p: [0, 0.42, 0], s: [1, 0.9, 1] }).ico(0.36, '#e9e9e9', { p: [0.46, 0.24, 0.18] }).ico(0.32, '#dedede', { p: [-0.42, 0.24, -0.14] }).build();
  m.vertexColors = true; const me = new THREE.Mesh(ge, m); me.castShadow = true; me.add(new THREE.Mesh(ge, thin)); o.add(me); o.position.y = 1.6; g.add(o);
  const h = glow('#ff7a2a', 3, 0); h.position.y = 2; g.add(h);
  const want = new THREE.Color(hex); let heat = 0;
  return { root: g, ore: o, setColor: (c) => want.set(c), setHeat: (v) => { heat = v; }, update: (dt) => { m.color.lerp(want, 1 - Math.exp(-2.6 * dt)); h.material.opacity += (heat * 0.75 - h.material.opacity) * Math.min(1, dt * 3); } };
}

export function vent() {
  const g = new THREE.Group();
  g.add(new Geo().lathe([[0.55, 1.2], [0.8, 1.15], [1.15, 0.6], [1.9, 0], [1.9, -0.4]], '#4d4145', {}, 9).cyl(0.6, 0.6, 0.1, '#ff9447', { p: [0, 0.95, 0] }, 9).mesh({ outline: ink }));
  return { root: g };
}

export function arena() {
  const g = new THREE.Group(), b = new Geo();
  b.cyl(22, 22.6, 0.5, '#a79fb8', { p: [0, 0.02, 0] }, 40).cyl(18, 18, 0.06, '#c5bed3', { p: [0, 0.29, 0] }, 40).cyl(9, 9, 0.06, '#8f86a6', { p: [0, 0.32, 0] }, 40).cyl(8.3, 8.3, 0.06, '#c5bed3', { p: [0, 0.34, 0] }, 40);
  for (let i = 0; i < 12; i++) { const a = i * 0.5236; b.box(0.35, 0.05, 8, '#8f86a6', { p: [Math.sin(a) * 13.4, 0.33, Math.cos(a) * 13.4], r: [0, a, 0] }); }
  const m = b.mesh({ shadow: false }); m.receiveShadow = true; g.add(m);
  return { root: g };
}

export function anionPillar(hex) {
  const g = new THREE.Group();
  g.add(new Geo().cyl(1, 1.25, 0.4, STONE2, { p: [0, 0.2, 0] }, 8).cyl(0.62, 0.72, 2.2, STONE, { p: [0, 1.5, 0] }, 8).cyl(0.95, 0.7, 0.35, STONE2, { p: [0, 2.75, 0] }, 8).mesh({ outline: ink }));
  const m = flat(hex, { transparent: true, opacity: 0.92 });
  const l = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.42, 1, 16), m); l.position.y = 3.5; g.add(l);
  const t = new THREE.Mesh(new THREE.CylinderGeometry(0.5, 0.5, 1.9, 18, 1, true), glass(0xffffff, 0.3)); t.position.y = 3.88; g.add(t);
  const gl = glow(hex, 2.6, 0.35); gl.position.y = 3.5; g.add(gl);
  return { root: g, setColor: (c) => { m.color.set(c); gl.material.color.set(c); }, reset: () => { m.color.set(hex); gl.material.color.set(hex); } };
}

export function bottle(hex) {
  const g = new THREE.Group();
  g.add(new Geo().cyl(0.55, 0.7, 1.05, STONE, { p: [0, 0.5, 0] }, 6).cyl(0.7, 0.6, 0.14, STONE2, { p: [0, 1.08, 0] }, 6).cyl(0.3, 0.3, 0.55, hex, { p: [0, 1.45, 0] }, 14).cyl(0.13, 0.3, 0.2, hex, { p: [0, 1.82, 0] }, 14).cyl(0.13, 0.13, 0.12, '#3b332f', { p: [0, 1.96, 0] }, 10).cyl(0.308, 0.308, 0.26, '#fffdf5', { p: [0, 1.42, 0] }, 14).mesh({ outline: thin }));
  return { root: g };
}

/** One geometry per salt, so shape alone can identify it. */
export function crystal(shape, hex) {
  const g = new THREE.Group(), b = new Geo(), r = rng(shape.length * 7), l = new THREE.Color(hex).lerp(new THREE.Color('#ffffff'), 0.45).getStyle();
  const o = (x, y, z, rx, ry, rz, s) => ({ p: [x, y, z], r: [rx, ry, rz], s });
  if (shape === 'cube') { b.box(0.7, 0.7, 0.7, hex, o(0, 0.38, 0, 0, 0.4, 0)).box(0.42, 0.42, 0.42, l, o(0.5, 0.24, 0.26, 0, 0.9, 0)).box(0.3, 0.3, 0.3, l, o(-0.42, 0.17, 0.34, 0, 0.2, 0)).box(0.34, 0.34, 0.34, hex, o(0.1, 0.88, -0.05, 0, 0.7, 0)); }
  if (shape === 'rhomb') { const sh = (w, h, d) => { const q = new THREE.BoxGeometry(w, h, d); q.applyMatrix4(new THREE.Matrix4().set(1, 0.42, 0, 0, 0, 1, 0, 0, 0, 0.22, 1, 0, 0, 0, 0, 1)); q.computeVertexNormals(); return q; }; b.add(sh(0.75, 0.95, 0.45), hex, o(0, 0.5, 0, 0, 0.3, 0)).add(sh(0.42, 0.55, 0.28), l, o(0.52, 0.28, 0.2, 0, 1.2, 0)).add(sh(0.36, 0.45, 0.26), hex, o(-0.46, 0.24, 0.2, 0, -0.6, 0)); }
  if (shape === 'prism') { for (const [x, z, s, t] of [[0, 0, 1, 0], [0.4, 0.1, 0.65, -0.4], [-0.36, 0.14, 0.6, 0.45]]) b.cyl(0.24 * s, 0.24 * s, 0.9 * s, hex, o(x, 0.5 * s, z, 0, 0, t), 4).add(new THREE.ConeGeometry(0.24 * s, 0.4 * s, 4), l, o(x - Math.sin(t) * 0.65 * s, 0.5 * s + Math.cos(t) * 0.65 * s, z, 0, 0, t)); }
  if (shape === 'needles') { for (let i = 0; i < 17; i++) { const a = i * 2.4, t = 0.12 + (i / 17) * 0.75, h = 1.35 - t * 0.6; b.cyl(0.012, 0.05, h, i % 3 ? hex : l, o(Math.sin(a) * Math.sin(t) * h * 0.5, Math.cos(t) * h * 0.5, Math.cos(a) * Math.sin(t) * h * 0.5, 0, 0, 0), 5); const p = b.parts.at(-1); p.m.compose(new THREE.Vector3(Math.sin(a) * Math.sin(t) * h * 0.5, Math.cos(t) * h * 0.5, Math.cos(a) * Math.sin(t) * h * 0.5), new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), new THREE.Vector3(Math.sin(a) * Math.sin(t), Math.cos(t), Math.cos(a) * Math.sin(t))), new THREE.Vector3(1, 1, 1)); } }
  if (shape === 'blades') { for (let i = 0; i < 6; i++) b.box(0.5, 1.15 - i * 0.1, 0.09, i % 2 ? l : hex, o((i - 2.5) * 0.16, 0.5 - i * 0.03, (i % 3 - 1) * 0.13, 0, i * 0.55, (i - 2.5) * -0.24)); }
  if (shape === 'clusters') { for (let i = 0; i < 16; i++) b.cyl(0.15 + r() * 0.08, 0.15 + r() * 0.08, 0.1, i % 3 ? hex : l, o((r() - 0.5) * 0.85, 0.1 + r() * 0.45, (r() - 0.5) * 0.85, r() * 2, r() * 2, r() * 2), 6); }
  const m = b.mesh({ outline: thin }); m.scale.setScalar(1.15); g.add(m);
  g.add(new Geo().ico(0.6, '#a79f8c', { p: [0, -0.12, 0], s: [1.3, 0.42, 1.2] }).mesh());
  const s = glow(hex, 2, 0.4); s.position.y = 0.6; g.add(s);
  return { root: g, update: (dt, t) => { s.material.opacity = 0.3 + Math.sin(t * 2.2) * 0.13; } };
}

/** Text that always faces the camera, used for pillar and bottle labels. */
export function label(text, { size = 1, bg = '#fffdf4', fg = '#1f2a29' } = {}) {
  const c = document.createElement('canvas'), x = c.getContext('2d'), font = '600 44px Lexend, sans-serif'; x.font = font;
  const w = Math.ceil(x.measureText(text).width) + 44; c.width = w; c.height = 76; x.font = font;
  x.fillStyle = bg; x.beginPath(); x.roundRect(3, 3, w - 6, 70, 16); x.fill(); x.lineWidth = 4; x.strokeStyle = fg; x.stroke();
  x.fillStyle = fg; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText(text, w / 2, 41);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace;
  const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: t, depthWrite: false })); s.scale.set((w / 76) * 0.62 * size, 0.62 * size, 1);
  return s;
}
