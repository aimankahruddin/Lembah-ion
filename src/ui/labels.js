// Name plates, damage numbers and floating equations, projected from 3D to DOM.
import { THREE } from '../world/util3d.js';
import { chem } from './format.js';

const V = new THREE.Vector3();
export class Labels {
  constructor(root, camera) { this.root = root; this.cam = camera; this.plates = new Map(); this.floats = []; this.w = innerWidth; this.h = innerHeight; }
  project(x, y, z) { V.set(x, y, z).project(this.cam); return V.z > 1 ? null : [(V.x * 0.5 + 0.5) * this.w, (-V.y * 0.5 + 0.5) * this.h]; }
  plate(obj, { name, hp, shield, auras, y, show }) {
    let p = this.plates.get(obj);
    if (!show) { if (p) p.el.style.display = 'none'; return; }
    if (!p) { const el = document.createElement('div'); el.className = 'plate'; el.innerHTML = '<div class="aura"></div><div class="nm"></div><div class="bar sh"><i></i></div><div class="bar hp"><i></i></div>'; this.root.append(el); p = { el, a: el.children[0], n: el.children[1], s: el.children[2], h: el.children[3], ka: '', kn: '' }; this.plates.set(obj, p); }
    const q = this.project(obj.pos.x, obj.pos.y + y, obj.pos.z);
    if (!q) { p.el.style.display = 'none'; return; }
    p.el.style.display = ''; p.el.style.transform = `translate(${q[0].toFixed(1)}px,${q[1].toFixed(1)}px) translateY(-100%)`;
    if (p.kn !== name) { p.kn = name; p.n.innerHTML = name; }
    if (p.ka !== auras) { p.ka = auras; p.a.innerHTML = auras; }
    p.s.style.display = shield > 0 ? '' : 'none'; if (shield > 0) p.s.firstChild.style.transform = `scaleX(${shield})`;
    p.h.style.display = hp == null ? 'none' : ''; if (hp != null) p.h.firstChild.style.transform = `scaleX(${Math.max(0, hp)})`;
  }
  drop(obj) { this.plates.get(obj)?.el.remove(); this.plates.delete(obj); }
  float(pos, text, { cls = 'dmg', color, life = 0.9, up = 1.4, size } = {}) {
    if (this.floats.length > 26) { const o = this.floats.shift(); o.el.remove(); }
    const el = document.createElement('div'); el.className = cls; el.innerHTML = text; if (color) el.style.color = color; if (size) el.style.fontSize = `${size}px`; this.root.append(el);
    this.floats.push({ el, x: pos.x + (Math.random() - 0.5) * 0.7, y: pos.y, z: pos.z + (Math.random() - 0.5) * 0.7, t: 0, life, up });
  }
  equation(pos, eq) { this.float({ x: pos.x, y: pos.y + 0.5, z: pos.z }, chem(eq), { cls: 'dmg eq', life: 2.8, up: 0.55 }); }
  update(dt) {
    for (let i = this.floats.length - 1; i >= 0; i--) {
      const f = this.floats[i]; f.t += dt; const k = f.t / f.life;
      if (k >= 1) { f.el.remove(); this.floats.splice(i, 1); continue; }
      const q = this.project(f.x, f.y + f.up * (1 - (1 - k) ** 2), f.z);
      f.el.style.display = q ? '' : 'none';
      if (q) { f.el.style.transform = `translate(${q[0].toFixed(1)}px,${q[1].toFixed(1)}px) translate(-50%,-50%) scale(${k < 0.12 ? 0.6 + k * 3.4 : 1})`; f.el.style.opacity = k > 0.7 ? (1 - k) / 0.3 : 1; }
    }
  }
  clear() { for (const f of this.floats) f.el.remove(); this.floats = []; }
}
