// Four lab heroes: one skinned body each, a matte coat, polished armour in the shape of their element, and a cloth cape.
import { THREE, Geo, outlineMaterial, damp, glow } from '../world/util3d.js';
import { pbrMat, FAB, COAT, LEA, SKIN, HAIR as GLOSS, MET, SAT, GEM } from '../world/pbr.js';
import { B, skin, trunk, limb, skirt, Motion } from './rig.js';
import { Cape } from './cape.js';
import { MIRRORED } from '../world/air.js';

export const HEROES = [
  { id: 'tirta', role: 'hydro', name: 'Tirta', main: '#2f8fd6', dark: '#1d5f9e', light: '#c9ecfb', accent: '#7fd8f2', skin: '#e9b98f', eye: '#2a7fb8', metal: '#d4e6f0', trim: '#4fa9dc' },
  { id: 'vitra', role: 'acid', name: 'Vitra', main: '#e2483f', dark: '#9c2433', light: '#ffe3d3', accent: '#ffb14a', skin: '#b97a50', eye: '#c2402e', metal: '#a52a34', trim: '#e9b04e' },
  { id: 'meilye', role: 'alkali', name: 'Mei Lye', main: '#7657d6', dark: '#46318f', light: '#ece6ff', accent: '#b8a3ff', skin: '#f7d3b2', eye: '#6b4bd0', metal: '#d5caf5', trim: '#7a5ae0' },
  { id: 'bara', role: 'heat', name: 'Bara', main: '#ef8a24', dark: '#7b3a1c', light: '#fff0cf', accent: '#ffd257', skin: '#cf9464', eye: '#b8610f', metal: '#c98046', trim: '#5a4a46' },
];

const ink = outlineMaterial(0.009);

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
  tirta: (g, h) => g.ball(0.35, h.main, { p: [0, 0.03, -0.1], s: [1.03, 1.06, 0.93] }, 20).cone(0.35, 0.42, h.main, { p: [0, -0.31, -0.02], s: [1, 1, 0.84] }, 28).tor(0.283, 0.05, h.light, { p: [0, 0.015, 0.075], r: [-0.1, 0, 0], s: [1, 1.08, 1.5] }).ball(0.24, h.main, { p: [0, -0.27, 0.08], s: [1, 0.45, 0.8] }, 12).ball(0.05, h.accent, { p: [0.22, -0.24, 0.2] }, 8),
  // short swept spikes
  vitra: (g) => { const c = '#3a1a1c', c2 = '#8f2a2a'; g.ball(0.325, c, { p: [0, 0.07, -0.05] }, 20).ball(0.3, c, { p: [0, -0.05, -0.055], s: [1.03, 0.9, 0.95] }, 20); for (let i = 0; i < 9; i++) { const a = -1.3 + i * 0.32; g.cone(0.11, 0.34, i % 3 ? c : c2, { p: [Math.sin(a) * 0.24, 0.27 + Math.cos(a) * 0.07, -0.02], r: [-0.5, 0, -a * 0.75] }, 6); } for (let i = 0; i < 5; i++) g.cone(0.085, 0.24, i === 1 ? c2 : c, { p: [-0.2 + i * 0.1, 0.2 - Math.abs(i - 2) * 0.02, 0.245], r: [2.75, 0, (i - 2) * 0.18] }, 6); for (let i = 0; i < 6; i++) g.cone(0.1, 0.3, c, { p: [-0.22 + i * 0.09, -0.08, -0.27], r: [-2.5, 0, 0] }, 6); return g; },
  // two buns with ribbons
  meilye: (g, h) => { const c = '#2a2140'; g.ball(0.33, c, { p: [0, 0.055, -0.045] }, 18); for (const s of [-1, 1]) g.ball(0.145, c, { p: [s * 0.25, 0.32, -0.06] }, 12).tor(0.12, 0.028, h.accent, { p: [s * 0.21, 0.26, -0.05], r: [1.2, s * 0.6, 0] }).cap(0.05, 0.3, c, { p: [s * 0.29, -0.1, 0.05], r: [0, 0, s * 0.1] }); for (let i = 0; i < 6; i++) g.cone(0.08, 0.22, c, { p: [-0.2 + i * 0.08, 0.17, 0.25], r: [2.9, 0, 0] }, 6); return g; },
  // bob with goggles
  bara: (g, h) => { const c = '#5b2d17'; g.ball(0.335, c, { p: [0, 0.055, -0.045] }, 18).ball(0.35, c, { p: [0, -0.09, -0.13], s: [1.04, 0.78, 0.82] }, 18); for (let i = 0; i < 5; i++) g.cone(0.095, 0.24, i % 2 ? '#7d4322' : c, { p: [-0.2 + i * 0.1, 0.165, 0.245], r: [2.85, 0, (2 - i) * 0.12] }, 6); g.tor(0.335, 0.03, '#33261f', { p: [0, 0.17, -0.03], r: [1.35, 0, 0] }); for (const s of [-1, 1]) g.cyl(0.095, 0.095, 0.06, '#33261f', { p: [s * 0.11, 0.24, 0.27], r: [1.2, 0, 0] }, 14).cyl(0.072, 0.072, 0.07, h.accent, { p: [s * 0.11, 0.243, 0.277], r: [1.2, 0, 0] }, 14); return g; },
};

const PROP = {
  tirta: (g, h) => g.as(MET).cyl(0.026, 0.026, 1.5, '#e8eef0', {}, 10).tor(0.2, 0.022, h.metal, { p: [0, 0.86, 0], r: [1.57, 0, 0] }).tor(0.2, 0.018, h.trim, { p: [0, 0.86, 0], r: [0, 0.8, 0] }).as(GEM).ball(0.15, h.accent, { p: [0, 0.87, 0] }, 16).cone(0.085, 0.2, h.accent, { p: [0, 1.05, 0] }, 14),
  vitra: (g, h) => g.as(SAT).cyl(0.028, 0.028, 1.2, '#5a3a34', {}, 10).as(MET).cyl(0.06, 0.05, 0.12, h.trim, { p: [0, 0.56, 0] }, 12).cone(0.05, 0.16, h.metal, { p: [0, -0.66, 0], r: [Math.PI, 0, 0] }, 6).cone(0.05, 0.3, h.metal, { p: [0.09, 0.72, 0], r: [0, 0, -0.5] }, 4).cone(0.05, 0.3, h.metal, { p: [-0.09, 0.72, 0], r: [0, 0, 0.5] }, 4).as(GEM).cone(0.11, 0.42, h.main, { p: [0, 0.84, 0] }, 6),
  meilye: (g, h) => { g.as(MET).cyl(0.022, 0.022, 1.3, '#efeaff', {}, 10); g.as(FAB).cone(0.15, 0.78, h.main, { p: [0, 0.38, 0], r: [Math.PI, 0, 0] }, 8).cone(0.17, 0.12, h.light, { p: [0, 0.83, 0] }, 8).as(MET).tor(0.07, 0.022, h.trim, { p: [0, -0.68, 0.07], r: [0, 1.57, 0] }).as(GEM).ball(0.055, h.accent, { p: [0, 0.93, 0] }, 12); return g; },
  bara: (g, h) => g.as(MET).cyl(0.05, 0.05, 0.72, '#b9b4b0', {}, 14).cyl(0.075, 0.075, 0.1, '#d9a94e', { p: [0, -0.2, 0] }, 14).as(SAT).cyl(0.13, 0.16, 0.08, '#4b4543', { p: [0, -0.38, 0] }, 16).as([0.6, 0, 0.75]).cone(0.12, 0.42, '#ffb12e', { p: [0, 0.55, 0] }, 12).cone(0.065, 0.24, '#5fc4ff', { p: [0, 0.47, 0] }, 12),
};

/* Armour. side() runs once per side: s = 1 is the hero's left. Pads sit on springs, plates hang from the hips. */
const side = (fn) => { fn(1, 'L'); fn(-1, 'R'); };
const ARMOUR = {
  // water: smooth shells that overlap like ripples
  hydro: (g, h) => side((s, k) => {
    g.on(B[`pad${k}`], [s * 0.215, 1.115, 0]).as(MET).ball(0.105, h.metal, { s: [1.05, 0.72, 1.1] }, 20).ball(0.092, h.trim, { p: [s * 0.03, -0.052, 0], s: [1, 0.62, 1.1] }, 20).ball(0.076, h.metal, { p: [s * 0.045, -0.1, 0], s: [0.95, 0.55, 1.1] }, 18).cone(0.026, 0.15, h.metal, { p: [s * 0.075, 0.07, -0.02], r: [-0.35, 0, -s * 0.9] }, 10).as(GEM).ball(0.026, h.accent, { p: [s * 0.075, 0.02, 0.07] }, 10);
    g.on(B[`flapF${k}`], [s * 0.165, 0.62, 0.05]).as(MET).ball(0.082, h.metal, { s: [0.5, 1.2, 0.95], r: [0, 0, s * 0.2] }, 18).ball(0.056, h.trim, { p: [s * 0.022, -0.04, 0.012], s: [0.5, 1.1, 0.9], r: [0, 0, s * 0.2] }, 16);
  }),
  // acid: sharp crystals
  acid: (g, h) => side((s, k) => {
    g.on(B[`pad${k}`], [s * 0.215, 1.12, 0]).as(MET).ico(0.105, h.metal, { s: [1.05, 0.72, 1.05] }).cone(0.05, 0.22, h.metal, { p: [s * 0.085, 0.07, 0], r: [0, 0, -s * 0.95] }, 5).cone(0.04, 0.17, h.trim, { p: [s * 0.05, 0.09, 0.045], r: [0.35, 0, -s * 0.55] }, 5).cone(0.04, 0.17, h.trim, { p: [s * 0.05, 0.09, -0.045], r: [-0.35, 0, -s * 0.55] }, 5).cone(0.085, 0.13, h.metal, { p: [s * 0.045, -0.075, 0], r: [Math.PI, 0, s * 0.25], s: [0.8, 1, 1.1] }, 6).as(GEM).ico(0.03, h.accent, { p: [s * 0.05, 0.01, 0.092] });
    g.on(B[`flapF${k}`], [s * 0.165, 0.62, 0.05]).as(MET).cone(0.085, 0.25, h.metal, { r: [Math.PI, 0.78, s * 0.14], s: [0.85, 1, 0.6] }, 4).cone(0.05, 0.14, h.trim, { p: [s * 0.022, 0.03, 0.02], r: [Math.PI, 0.78, s * 0.14], s: [0.85, 1, 0.7] }, 4);
  }),
  // alkali: hexagon plates stacked like petals
  alkali: (g, h) => side((s, k) => {
    g.on(B[`pad${k}`], [s * 0.21, 1.12, 0]).as(MET); for (let i = 0; i < 3; i++) g.cyl(0.088 - i * 0.012, 0.1 - i * 0.01, 0.024, i % 2 ? h.trim : h.metal, { p: [s * (0.012 + i * 0.03), 0.035 - i * 0.048, 0], r: [0, 0.52, -s * (0.35 + i * 0.32)] }, 6); g.cyl(0.05, 0.058, 0.02, h.metal, { p: [s * 0.0, 0.066, 0], r: [0, 0.52, -s * 0.2] }, 6).as(GEM).cyl(0.024, 0.03, 0.02, h.accent, { p: [s * 0.004, 0.083, 0], r: [0, 0.52, -s * 0.2] }, 6);
    g.on(B[`flapF${k}`], [s * 0.168, 0.64, 0.05]).as(MET); for (let i = 0; i < 2; i++) g.cyl(0.078 - i * 0.012, 0.078 - i * 0.012, 0.02, i ? h.trim : h.metal, { p: [s * i * 0.014, -i * 0.09, i * 0.006], r: [0, 0, s * 1.42] }, 6);
  }),
  // heat: riveted boiler plate with glowing vents
  heat: (g, h) => side((s, k) => {
    g.on(B[`pad${k}`], [s * 0.22, 1.12, 0]).as(MET).ball(0.118, h.metal, { s: [1, 0.86, 1.06] }, 20).as(SAT).tor(0.115, 0.016, h.trim, { p: [0, -0.028, 0], r: [1.57, 0, 0] }).cyl(0.034, 0.04, 0.09, h.trim, { p: [s * 0.03, 0.11, -0.05], r: [-0.3, 0, -s * 0.3] }, 12).as(MET); for (let i = 0; i < 6; i++) { const a = i * 1.047; g.ball(0.012, '#ffd98a', { p: [Math.cos(a) * 0.112, 0.012, Math.sin(a) * 0.118] }, 6); }
    g.as(GEM).cyl(0.026, 0.026, 0.02, h.accent, { p: [s * 0.044, 0.155, -0.063], r: [-0.3, 0, -s * 0.3] }, 12).box(0.012, 0.012, 0.08, h.accent, { p: [s * 0.108, 0.02, 0] });
    g.on(B[`flapF${k}`], [s * 0.168, 0.62, 0.05]).as(MET).box(0.034, 0.2, 0.13, h.metal, { r: [0, 0, s * 0.16] }).as(SAT).box(0.04, 0.03, 0.135, h.trim, { p: [s * 0.012, 0.075, 0], r: [0, 0, s * 0.16] }).box(0.04, 0.03, 0.135, h.trim, { p: [-s * 0.012, -0.075, 0], r: [0, 0, s * 0.16] });
  }),
};

function build(h) {
  const g = new Geo(), hex = h.role === 'acid' || h.role === 'alkali' ? 1.17 : 1, open = (pts, seg = 26, gap = 0.5) => new THREE.LatheGeometry([...pts].reverse().map(([x, y]) => new THREE.Vector2(x, y)), seg, gap, Math.PI * 2 - gap * 2);
  // coat: body, open skirt with a coloured hem, sash and lapels
  g.on(trunk).as(COAT).lathe([[0, 1.155], [0.07, 1.15], [0.14, 1.12], [0.168, 1.05], [0.166, 0.98], [0.15, 0.88], [0.134, 0.8], [0.136, 0.76], [0.16, 0.7], [0.168, 0.66], [0.15, 0.62], [0, 0.6]], '#f3f0e8', {}, 24);
  g.on(skirt).as(COAT).add(open([[0.143, 0.77], [0.17, 0.7], [0.205, 0.62], [0.245, 0.53], [0.285, 0.45]]), '#f3f0e8').as(FAB).add(open([[0.262, 0.515], [0.294, 0.45], [0.298, 0.425]]), h.main);
  g.on(B.spine).as(FAB).box(0.1, 0.13, 0.03, h.main, { p: [0, 0.835, 0.133], r: [0.06, 0, 0] }).on(B.chest).tor(0.098, 0.036, h.main, { p: [0, 1.145, 0.004], r: [1.57 - 0.12, 0, 0], s: [1, 1, 1.15] });
  g.on(B.neck).as(SKIN).cyl(0.052, 0.058, 0.14, h.skin, { p: [0, 1.19, 0] }, 14);
  // head
  g.on(B.head, [0, 1.5, 0], 0.9).as(SKIN).ball(0.3, h.skin, { s: [1, 0.96, 0.96] }, 26).as(h.id === 'tirta' ? FAB : GLOSS); HAIR[h.id](g, h);
  side((s, k) => {
    // sleeve and trouser tubes bend at one joint each
    const arm = B[`arm${k}`], fore = B[`fore${k}`], th = B[`thigh${k}`], sh = B[`shin${k}`], tube = (r1, r2, y1, y2, seg = 14) => new THREE.CylinderGeometry(r1, r2, y1 - y2, seg, 9, true).translate(0, (y1 + y2) / 2, 0);
    g.on(limb(arm, fore, 0.92, 0.05, B.chest, 1.12), [s * 0.193, 0, 0]).as(COAT).add(tube(0.06, 0.056, 1.09, 0.79), '#f3f0e8').ball(0.06, '#f3f0e8', { p: [0, 1.088, 0] }, 14);
    g.on(fore, [s * 0.195, 0.78, 0]).as(FAB).cyl(0.066, 0.07, 0.05, h.main, { p: [0, 0.012, 0] }, 16).as(MET).cyl(0.07 * hex, 0.056 * hex, 0.12, h.metal, { p: [0, 0.075, 0] }, hex > 1 ? 6 : 18).tor(0.066, 0.01, h.trim, { p: [0, 0.134, 0], r: [1.57, 0, 0] }).as(GEM).ball(0.02, h.accent, { p: [s * 0.062, 0.08, 0.012], s: [0.6, 1.4, 1] }, 10);
    g.on(B[`hand${k}`], [s * 0.195, 0.72, 0]).as(LEA).ball(0.052, h.dark, { s: [0.92, 1.1, 1] }, 14).ball(0.021, h.dark, { p: [-s * 0.036, 0.004, 0.034] }, 8);
    g.on(limb(th, sh, 0.37, 0.055, B.hips, 0.64), [s * 0.09, 0, 0]).as(FAB).add(tube(0.082, 0.056, 0.68, 0.13, 16), h.dark);
    g.on(sh, [s * 0.09, 0, 0]).as(LEA).lathe([[0.066, 0.24], [0.07, 0.2], [0.058, 0.12], [0.062, 0.05], [0.06, 0.02]], h.main, {}, 18).as(MET).cyl(0.071 * hex, 0.061 * hex, 0.15, h.metal, { p: [0, 0.255, 0.008] }, hex > 1 ? 6 : 18).ball(0.058, h.metal, { p: [0, 0.362, 0.038], s: [0.95, 0.95, 0.72] }, 14).tor(0.068, 0.01, h.trim, { p: [0, 0.182, 0.006], r: [1.57, 0, 0] });
    g.on(B[`foot${k}`], [s * 0.09, 0.05, 0.03]).as(LEA).ball(0.066, h.main, { s: [0.95, 0.68, 1.55] }, 16).box(0.115, 0.022, 0.19, h.dark, { p: [0, -0.038, 0.006] }).as(MET).ball(0.05, h.metal, { p: [0, 0.002, 0.056], s: [1.05, 0.72, 1] }, 14);
  });
  // chest plate, gorget and belt
  g.on(B.chest).as(MET).lathe([[0.128, 1.128], [0.152, 1.112], [0.184, 1.052], [0.188, 1.0], [0.176, 0.93], [0.166, 0.895], [0.158, 0.888]], h.metal, { s: [1, 1, 1.03] }, 36).tor(0.171, 0.01, h.trim, { p: [0, 0.898, 0], r: [1.57, 0, 0], s: [1, 1.03, 1] }).tor(0.14, 0.008, h.trim, { p: [0, 1.122, 0], r: [1.57, 0, 0], s: [1, 1.03, 1] }).add(new THREE.OctahedronGeometry(0.05), h.metal, { p: [0, 0.94, 0.178], s: [0.55, 1.5, 0.45] }).tor(0.044, 0.011, h.trim, { p: [0, 1.03, 0.189], r: [-0.1, 0, 0] }).as(GEM).ball(0.037, h.accent, { p: [0, 1.03, 0.188], s: [1, 1, 0.6] }, 16);
  g.on(B.hips).as(LEA).cyl(0.153, 0.161, 0.075, h.dark, { p: [0, 0.757, 0] }, 28).as(MET).box(0.07, 0.06, 0.025, h.trim, { p: [0, 0.757, 0.16] }).as(GEM).box(0.034, 0.026, 0.02, h.accent, { p: [0, 0.757, 0.168] });
  for (const s of [-1, 1]) g.on(B.chest).as(MET).cyl(0.03, 0.034, 0.02, h.trim, { p: [s * 0.142, 1.115, 0.052], r: [1.2, 0, s * 0.3] }, 14); // cape clasps
  ARMOUR[h.role](g, h); return g.build();
}
const BODY = {}, HELD = {}; // friends can wear the same hero, so the shapes are built once

export class HeroModel {
  constructor(h) {
    this.h = h; const root = this.root = new THREE.Group(), mat = this.mat = pbrMat({ side: THREE.DoubleSide }); mat.userData.u.uElem.value.set(h.accent);
    const rig = this.rig = skin(BODY[h.id] ||= build(h), mat, ink), b = this.bones = rig.bones; root.add(rig.group);
    const fg = new THREE.SphereGeometry(0.306, 20, 16, Math.PI * 0.5 - 0.95, 1.9, Math.PI * 0.5 - 0.72, 1.44).scale(0.9, 0.864, 0.882), tex = faceTexture(h);
    const face = this.face = new THREE.Mesh(fg, new THREE.MeshStandardMaterial({ map: tex, transparent: true, depthWrite: false, roughness: 0.55, emissive: '#ffffff', emissiveMap: tex, emissiveIntensity: 0.22 })); face.position.set(0, 0.242, 0); b.head.add(face); // SphereGeometry opens towards +z here
    const prop = this.prop = new THREE.Group(); prop.position.set(0, -0.035, 0.03); const pg = HELD[h.id] ||= (() => { const g = new Geo(); PROP[h.id](g, h); return g.build(); })(), pm = new THREE.Mesh(pg, mat); pm.castShadow = true; pm.add(new THREE.Mesh(pg, ink)); prop.add(pm); b.handR.add(prop);
    this.rest = { tirta: 0.06, vitra: -0.12, meilye: -0.1, bara: 0.3 }[h.id]; this.tilt = { tirta: 0.14, vitra: 0.4, meilye: 0.42, bara: 0.35 }[h.id]; prop.rotation.set(this.rest, 0, this.tilt);
    this.tip = glow(h.accent, 0.7, 0.55); this.tip.position.set(0, h.id === 'bara' ? 0.6 : 0.9, 0); prop.add(this.tip);
    // filter-paper glider
    const gl = new Geo();
    for (let i = 0; i < 12; i++) { const a = -1.32 + (i / 11) * 2.64; gl.add(new THREE.PlaneGeometry(0.3, 1.25), i % 2 ? '#ffffff' : h.light, { p: [Math.sin(a) * 0.86, Math.cos(a) * 0.5 + 0.25, i % 2 ? 0.05 : -0.05], r: [0, i % 2 ? 0.5 : -0.5, -a] }); }
    gl.tor(1.44, 0.03, h.main, { p: [0, 0.25, 0], r: [0, 0, 0.26], s: [1, 0.68, 1] }, 2.62);
    this.glider = new THREE.Mesh(gl.build(), new THREE.MeshToonMaterial({ vertexColors: true, side: THREE.DoubleSide })); this.glider.castShadow = true; this.glider.position.set(0, 0.25, -0.24); this.glider.rotation.x = -1.25; this.glider.visible = false; b.chest.add(this.glider);
    root.scale.setScalar(1.08); this.move = new Motion(b); this.cape = new Cape(h, b); root.add(this.cape.mesh); this.t = 0; this.on = 1; this.glowing = 1; root.traverse((o) => o.layers.enable(MIRRORED)); this.pose();
  }
  /** A still pose for portraits and first frames. */
  pose() { this.move.update(0.016, { speed: 0, grounded: true, gliding: false, vy: 0 }); this.root.updateMatrixWorld(true); this.cape.update(0, this.root, false); }
  attack(kind) { this.move.attack(kind); }
  get gl() { return this.move.gl; }
  set gl(v) { this.move.gl = v; }
  /** The armour follows the element: its gems, weapon and cape trim take the colour in use. on = 0 when an acid or alkali has no water, so it has no ions to show. */
  tint(c, on = 1) { if (this.tinted === c && this.on === on) return; this.tinted = c; this.on = on; const col = this.want ||= new THREE.Color(); col.set(c); this.mat.userData.u.uElem.value.copy(col); this.tip.material.color.copy(col); this.cape.tint(col, on); }

  /** s = { speed, grounded, gliding, vy }. live = false keeps the cape still, for friends far away. */
  animate(dt, s, live = true) {
    this.t += dt; this.move.update(dt, s); const a = this.move.atk, w = this.move.w, g = this.move.gl;
    this.prop.rotation.x = damp(this.prop.rotation.x, a > 0 ? 1.35 : this.rest + w * 0.75 + 0.1, 18, dt); this.prop.rotation.z = damp(this.prop.rotation.z, a > 0 ? 0 : this.tilt, 18, dt);
    this.glider.visible = g > 0.04; this.glider.scale.setScalar(Math.max(0.01, g));
    this.glowing = damp(this.glowing, (0.12 + this.on * 0.88) * (1 + a * 2.2), 9, dt); this.mat.userData.u.uGlow.value = this.glowing; this.tip.material.opacity = (0.35 + Math.sin(this.t * 4) * 0.12) * (0.25 + this.on * 0.75) + a * 0.5;
    this.root.updateMatrixWorld(true); this.cape.update(dt, this.root, live);
  }
  dispose() { this.rig.skeleton.dispose(); this.mat.dispose(); this.face.material.map.dispose(); this.face.material.dispose(); this.face.geometry.dispose(); this.glider.geometry.dispose(); this.glider.material.dispose(); this.cape.dispose(); }
}
