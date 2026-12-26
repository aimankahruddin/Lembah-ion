// Four chibi lab heroes built from primitives, with procedural animation.
import { THREE, Geo, outlineMaterial, damp, lerp, glow } from '../world/util3d.js';

export const HEROES = [
  { id: 'tirta', role: 'hydro', name: 'Tirta', main: '#2f8fd6', dark: '#1d5f9e', light: '#c9ecfb', accent: '#7fd8f2', skin: '#e9b98f', eye: '#2a7fb8' },
  { id: 'vitra', role: 'acid', name: 'Vitra', main: '#e2483f', dark: '#9c2433', light: '#ffe3d3', accent: '#ffb14a', skin: '#b97a50', eye: '#c2402e' },
  { id: 'meilye', role: 'alkali', name: 'Mei Lye', main: '#7657d6', dark: '#46318f', light: '#ece6ff', accent: '#b8a3ff', skin: '#f7d3b2', eye: '#6b4bd0' },
  { id: 'bara', role: 'heat', name: 'Bara', main: '#ef8a24', dark: '#7b3a1c', light: '#fff0cf', accent: '#ffd257', skin: '#cf9464', eye: '#b8610f' },
];

const ink = outlineMaterial(0.016);

function faceTexture(h) {
  const c = document.createElement('canvas'); c.width = 256; c.height = 256;
  const g = c.getContext('2d');
  for (const s of [-1, 1]) {
    const x = 128 + s * 52, y = 128;
    g.fillStyle = '#fff'; g.beginPath(); g.ellipse(x, y, 24, 31, 0, 0, 7); g.fill();
    const gr = g.createLinearGradient(0, y - 30, 0, y + 30); gr.addColorStop(0, '#1b1a22'); gr.addColorStop(0.45, h.eye); gr.addColorStop(1, h.accent);
    g.fillStyle = gr; g.beginPath(); g.ellipse(x - s * 2, y + 2, 18, 27, 0, 0, 7); g.fill();
    g.fillStyle = '#17151c'; g.beginPath(); g.ellipse(x - s * 2, y + 2, 8, 13, 0, 0, 7); g.fill();
    g.fillStyle = '#fff'; g.beginPath(); g.ellipse(x - 8, y - 11, 7, 9, 0, 0, 7); g.fill(); g.beginPath(); g.arc(x + 7, y + 13, 4, 0, 7); g.fill();
    g.strokeStyle = '#2a1c1c'; g.lineWidth = 7; g.lineCap = 'round'; g.beginPath(); g.ellipse(x, y, 26, 32, 0, Math.PI * 1.12, Math.PI * 1.88); g.stroke();
    g.beginPath(); g.moveTo(x + s * 24, y - 14); g.lineTo(x + s * 33, y - 20); g.stroke();
    g.lineWidth = 6; g.strokeStyle = '#4a2f28'; g.beginPath(); g.moveTo(x - s * 16, y - 48); g.quadraticCurveTo(x + s * 4, y - 56, x + s * 24, y - 46); g.stroke();
    g.fillStyle = 'rgba(240,110,100,.32)'; g.beginPath(); g.ellipse(x + s * 14, y + 42, 17, 9, 0, 0, 7); g.fill();
  }
  g.strokeStyle = '#7a3430'; g.lineWidth = 5; g.lineCap = 'round'; g.beginPath(); g.arc(128, 172, 13, 0.25, Math.PI - 0.25); g.stroke();
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4;
  return t;
}

const HAIR = {
  // a tudung in water blue
  tirta: (g, h) => g.ball(0.35, h.main, { p: [0, 0.03, -0.1], s: [1.03, 1.06, 0.93] }, 20).cone(0.4, 0.46, h.main, { p: [0, -0.33, -0.03], s: [1, 1, 0.8] }, 18).tor(0.283, 0.05, h.light, { p: [0, 0.015, 0.075], r: [-0.1, 0, 0], s: [1, 1.08, 1.5] }).ball(0.24, h.main, { p: [0, -0.27, 0.08], s: [1, 0.45, 0.8] }, 12).ball(0.05, h.accent, { p: [0.22, -0.24, 0.2] }, 8),
  // short swept spikes
  vitra: (g) => { const c = '#3a1a1c', c2 = '#8f2a2a'; g.ball(0.325, c, { p: [0, 0.07, -0.05] }, 16); for (let i = 0; i < 9; i++) { const a = -1.3 + i * 0.32; g.cone(0.11, 0.34, i % 3 ? c : c2, { p: [Math.sin(a) * 0.24, 0.27 + Math.cos(a) * 0.07, -0.02], r: [-0.5, 0, -a * 0.75] }, 6); } for (let i = 0; i < 5; i++) g.cone(0.085, 0.24, i === 1 ? c2 : c, { p: [-0.2 + i * 0.1, 0.2 - Math.abs(i - 2) * 0.02, 0.245], r: [2.75, 0, (i - 2) * 0.18] }, 6); for (let i = 0; i < 6; i++) g.cone(0.1, 0.3, c, { p: [-0.22 + i * 0.09, -0.08, -0.27], r: [-2.5, 0, 0] }, 6); return g; },
  // two buns with ribbons
  meilye: (g, h) => { const c = '#2a2140'; g.ball(0.33, c, { p: [0, 0.055, -0.045] }, 18); for (const s of [-1, 1]) g.ball(0.145, c, { p: [s * 0.25, 0.32, -0.06] }, 12).tor(0.12, 0.028, h.accent, { p: [s * 0.21, 0.26, -0.05], r: [1.2, s * 0.6, 0] }).cap(0.05, 0.3, c, { p: [s * 0.29, -0.1, 0.05], r: [0, 0, s * 0.1] }); for (let i = 0; i < 6; i++) g.cone(0.08, 0.22, c, { p: [-0.2 + i * 0.08, 0.17, 0.25], r: [2.9, 0, 0] }, 6); return g; },
  // bob with goggles
  bara: (g, h) => { const c = '#5b2d17'; g.ball(0.335, c, { p: [0, 0.055, -0.045] }, 18).ball(0.35, c, { p: [0, -0.09, -0.13], s: [1.04, 0.78, 0.82] }, 18); for (let i = 0; i < 5; i++) g.cone(0.095, 0.24, i % 2 ? '#7d4322' : c, { p: [-0.2 + i * 0.1, 0.165, 0.245], r: [2.85, 0, (2 - i) * 0.12] }, 6); g.tor(0.335, 0.03, '#33261f', { p: [0, 0.17, -0.03], r: [1.35, 0, 0] }); for (const s of [-1, 1]) g.cyl(0.095, 0.095, 0.06, '#33261f', { p: [s * 0.11, 0.24, 0.27], r: [1.2, 0, 0] }, 14).cyl(0.072, 0.072, 0.07, h.accent, { p: [s * 0.11, 0.243, 0.277], r: [1.2, 0, 0] }, 14); return g; },
};

const PROP = {
  tirta: (g, h) => g.cyl(0.028, 0.028, 1.5, '#e8eef0', {}, 8).ball(0.17, h.accent, { p: [0, 0.88, 0] }, 14).cone(0.1, 0.2, h.accent, { p: [0, 1.08, 0] }).tor(0.2, 0.025, '#ffffff', { p: [0, 0.86, 0], r: [1.57, 0, 0] }),
  vitra: (g, h) => g.cyl(0.03, 0.03, 1.2, '#f3dcc8', {}, 8).cone(0.13, 0.42, h.main, { p: [0, 0.8, 0] }, 6).cyl(0.06, 0.06, 0.12, h.accent, { p: [0, 0.56, 0] }, 8).cone(0.05, 0.16, h.dark, { p: [0, -0.66, 0], r: [Math.PI, 0, 0] }, 6),
  meilye: (g, h) => { g.cyl(0.024, 0.024, 1.3, '#efeaff', {}, 8); g.cone(0.15, 0.78, h.main, { p: [0, 0.38, 0], r: [Math.PI, 0, 0] }, 8).cone(0.17, 0.12, h.light, { p: [0, 0.83, 0] }, 8).ball(0.05, h.accent, { p: [0, 0.93, 0] }, 8).tor(0.07, 0.022, h.dark, { p: [0, -0.68, 0.07], r: [0, 1.57, 0] }); return g; },
  bara: (g, h) => g.cyl(0.05, 0.05, 0.72, '#8f8a86', {}, 10).cyl(0.13, 0.16, 0.08, '#4b4543', { p: [0, -0.38, 0] }, 12).cyl(0.075, 0.075, 0.1, '#c9a25a', { p: [0, -0.2, 0] }, 10).cone(0.12, 0.42, '#ffb12e', { p: [0, 0.55, 0] }, 10).cone(0.065, 0.24, '#5fc4ff', { p: [0, 0.47, 0] }, 10),
};

export class HeroModel {
  constructor(h) {
    this.h = h;
    const root = this.root = new THREE.Group(), body = this.body = new THREE.Group();
    root.add(body);
    const part = (parent, x, y, z, fn) => { const p = new THREE.Group(); p.position.set(x, y, z); const g = new Geo(); fn(g); p.add(g.mesh({ outline: ink })); parent.add(p); return p; };
    // coat body with a flared hem
    this.torso = part(body, 0, 0.62, 0, (g) => {
      g.lathe([[0, 0.5], [0.1, 0.49], [0.17, 0.44], [0.17, 0.3], [0.15, 0.16], [0.21, 0], [0.3, -0.2], [0.26, -0.2], [0, -0.1]], '#f6f4ee');
      g.cyl(0.158, 0.172, 0.07, h.dark, { p: [0, 0.16, 0] }, 16).box(0.07, 0.07, 0.03, h.accent, { p: [0, 0.16, 0.165] });
      g.box(0.13, 0.3, 0.05, h.main, { p: [0, 0.33, 0.135], r: [-0.05, 0, 0] });
      for (const s of [-1, 1]) g.box(0.05, 0.26, 0.04, '#ffffff', { p: [s * 0.085, 0.36, 0.145], r: [0, 0, s * 0.18] });
      g.lathe([[0.215, 0.01], [0.305, -0.2], [0.31, -0.245], [0.27, -0.24]], h.main);
      g.cyl(0.06, 0.07, 0.1, h.skin, { p: [0, 0.52, 0] }, 10);
    });
    this.head = part(this.torso, 0, 0.8, 0, (g) => { g.ball(0.3, h.skin, { s: [1, 0.96, 0.96] }, 20); HAIR[h.id](g, h); });
    const fg = new THREE.SphereGeometry(0.306, 18, 14, Math.PI * 0.5 - 0.95, 1.9, Math.PI * 0.5 - 0.72, 1.44).scale(1, 0.96, 0.98);
    const face = new THREE.Mesh(fg, new THREE.MeshBasicMaterial({ map: faceTexture(h), transparent: true, depthWrite: false }));
    face.position.set(0, -0.02, 0); this.head.add(face); // SphereGeometry opens towards +z here
    const arm = (s) => part(this.torso, s * 0.19, 0.42, 0, (g) => { g.cap(0.062, 0.17, '#f6f4ee', { p: [0, -0.12, 0] }).cyl(0.075, 0.08, 0.07, h.main, { p: [0, -0.23, 0] }, 10).ball(0.062, h.skin, { p: [0, -0.31, 0] }, 10); });
    this.armL = arm(1); this.armR = arm(-1);
    const leg = (s) => part(body, s * 0.095, 0.52, 0, (g) => { g.cap(0.07, 0.22, h.dark, { p: [0, -0.17, 0] }).cyl(0.085, 0.09, 0.16, h.main, { p: [0, -0.38, 0] }, 10).ball(0.095, h.main, { p: [0, -0.45, 0.035], s: [0.95, 0.62, 1.4] }, 10); });
    this.legL = leg(1); this.legR = leg(-1);
    this.prop = part(this.armR, 0, -0.31, 0.03, (g) => PROP[h.id](g, h));
    this.rest = { tirta: 0.06, vitra: -0.12, meilye: -0.1, bara: 0.3 }[h.id]; this.tilt = { tirta: 0.14, vitra: 0.4, meilye: 0.42, bara: 0.35 }[h.id]; this.prop.rotation.set(this.rest, 0, this.tilt);
    this.tip = glow(h.accent, 0.7, 0.55); this.tip.position.set(0, h.id === 'bara' ? 0.6 : 0.9, 0); this.prop.add(this.tip);
    // filter-paper glider
    const gl = new Geo();
    for (let i = 0; i < 12; i++) { const a = -1.32 + (i / 11) * 2.64; gl.add(new THREE.PlaneGeometry(0.3, 1.25), i % 2 ? '#ffffff' : h.light, { p: [Math.sin(a) * 0.86, Math.cos(a) * 0.5 + 0.25, i % 2 ? 0.05 : -0.05], r: [0, i % 2 ? 0.5 : -0.5, -a] }); }
    gl.tor(1.44, 0.03, h.main, { p: [0, 0.25, 0], r: [0, 0, 0.26], s: [1, 0.68, 1] }, 2.62);
    this.glider = new THREE.Mesh(gl.build(), new THREE.MeshToonMaterial({ vertexColors: true, side: THREE.DoubleSide }));
    this.glider.castShadow = true;
    this.glider.position.set(0, 0.55, -0.16); this.glider.rotation.x = -1.05; this.glider.visible = false; this.torso.add(this.glider);
    root.scale.setScalar(1.12);
    this.phase = 0; this.t = 0; this.atk = 0; this.atkKind = 0; this.gl = 0; this.w = 0;
  }

  attack(kind) { this.atk = 1; this.atkKind = kind; }

  /** s = { speed, grounded, gliding, vy, aiming } */
  animate(dt, s) {
    this.t += dt;
    const run = Math.min(1, s.speed / 7);
    this.w = damp(this.w, s.grounded ? run : 0, 12, dt);
    this.gl = damp(this.gl, s.gliding ? 1 : 0, 9, dt);
    this.phase += dt * (5 + s.speed * 1.15);
    const p = this.phase, w = this.w, sw = Math.sin(p) * w, air = s.grounded || s.gliding ? 0 : 1;
    this.air = damp(this.air || 0, air, 10, dt);
    this.legL.rotation.x = sw * 1.05 + this.air * -0.5 + this.gl * 0.5;
    this.legR.rotation.x = -sw * 1.05 + this.air * 0.45 + this.gl * 0.65;
    const idle = Math.sin(this.t * 2.2);
    this.body.position.y = Math.abs(Math.cos(p)) * 0.075 * w + idle * 0.008 * (1 - w);
    this.torso.rotation.x = lerp(w * 0.2, 0.75, this.gl);
    this.torso.rotation.y = sw * 0.14; this.torso.rotation.z = 0;
    this.head.rotation.x = -w * 0.12 - this.gl * 0.55 + idle * 0.015;
    let ax = -sw * 0.95 - this.air * 1.3, az = 0.16 + this.air * 0.7;
    this.armL.rotation.set(lerp(ax, -2.75, this.gl), 0, lerp(az, 0.55, this.gl));
    let rx = lerp(sw * 0.75 - this.air * 0.6, -2.75, this.gl), rz = -lerp(az, 0.55, this.gl);
    if (this.atk > 0) {
      this.atk = Math.max(0, this.atk - dt / (this.atkKind >= 3 ? 0.62 : 0.32));
      const k = 1 - this.atk, e = Math.sin(Math.min(1, k * 1.25) * Math.PI);
      if (this.atkKind >= 3) { rx = lerp(rx, -2.9, e); this.armL.rotation.x = lerp(this.armL.rotation.x, -2.6, e); this.body.position.y += e * 0.14; } else { const d = this.atkKind === 1 ? -1 : 1; rx = lerp(rx, -1.75, e); rz += e * d * 0.7; this.torso.rotation.y += e * d * -0.65; this.torso.rotation.x += e * 0.12; }
    }
    this.armR.rotation.set(rx, 0, rz);
    this.prop.rotation.x = damp(this.prop.rotation.x, this.atk > 0 ? 1.35 : this.rest + w * 0.5, 18, dt); this.prop.rotation.z = damp(this.prop.rotation.z, this.atk > 0 ? 0 : this.tilt, 18, dt);
    this.glider.visible = this.gl > 0.04; this.glider.scale.setScalar(Math.max(0.01, this.gl)); 
    this.tip.material.opacity = 0.35 + Math.sin(this.t * 4) * 0.12 + this.atk * 0.5;
  }
}
