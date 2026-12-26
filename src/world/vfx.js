// Pooled particles, rings and projectiles. One draw call per blend mode.
import { THREE, glowTexture } from './util3d.js';

const MAX = 900;
const vs = `attribute float size, alpha; attribute vec3 col; varying float a; varying vec3 c; uniform float scale;
void main(){ a = alpha; c = col; vec4 p = modelViewMatrix * vec4(position, 1.); gl_PointSize = min(size * scale / -p.z, 260.); gl_Position = projectionMatrix * p; }`;
const FS = {
  glow: `varying float a; varying vec3 c; uniform sampler2D map; void main(){ gl_FragColor = vec4(c, a * texture2D(map, gl_PointCoord).a); 
  #include <colorspace_fragment>
  }`,
  soft: `varying float a; varying vec3 c; void main(){ vec2 q = gl_PointCoord * 2. - 1.; float r = dot(q, q); if (r > 1.) discard; float e = smoothstep(1., .55, r); vec3 k = c * mix(.8, 1.12, smoothstep(.6, -.6, q.y + q.x * .4)); gl_FragColor = vec4(k, a * e); 
  #include <colorspace_fragment>
  }`,
  bubble: `varying float a; varying vec3 c; void main(){ vec2 q = gl_PointCoord * 2. - 1.; float r = length(q); if (r > 1.) discard; float rim = smoothstep(.62, .95, r) * smoothstep(1., .93, r); float hi = smoothstep(.28, .1, length(q - vec2(-.35, -.4))); gl_FragColor = vec4(mix(c, vec3(1.), hi), a * (.16 + rim * .85 + hi)); 
  #include <colorspace_fragment>
  }`,
};

class Pool {
  constructor(scene, kind) {
    const g = this.g = new THREE.BufferGeometry();
    this.pos = new Float32Array(MAX * 3); this.col = new Float32Array(MAX * 3); this.size = new Float32Array(MAX); this.alpha = new Float32Array(MAX);
    for (const [n, a, k] of [['position', this.pos, 3], ['col', this.col, 3], ['size', this.size, 1], ['alpha', this.alpha, 1]]) g.setAttribute(n, new THREE.BufferAttribute(a, k).setUsage(THREE.DynamicDrawUsage));
    this.m = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: kind === 'glow' ? THREE.AdditiveBlending : THREE.NormalBlending, uniforms: { map: { value: glowTexture() }, scale: { value: 900 } }, vertexShader: vs, fragmentShader: FS[kind] });
    this.points = new THREE.Points(g, this.m); this.points.frustumCulled = false; this.points.renderOrder = 5;
    scene.add(this.points);
    this.live = [];
  }
  add(p) { if (this.live.length < MAX) this.live.push(p); }
  update(dt) {
    const L = this.live;
    for (let i = L.length - 1; i >= 0; i--) { const p = L[i]; p.age += dt; if (p.age >= p.life) { L[i] = L[L.length - 1]; L.pop(); } }
    for (let i = 0; i < L.length; i++) {
      const p = L[i], k = p.age / p.life;
      p.vy += p.g * dt; const d = Math.exp(-p.drag * dt); p.vx *= d; p.vy *= d; p.vz *= d;
      p.x += p.vx * dt; p.y += p.vy * dt; p.z += p.vz * dt;
      if (p.floor !== undefined && p.y < p.floor) { p.y = p.floor; p.vy *= -0.3; p.vx *= 0.6; p.vz *= 0.6; }
      this.pos[i * 3] = p.x; this.pos[i * 3 + 1] = p.y; this.pos[i * 3 + 2] = p.z;
      this.col[i * 3] = p.c.r; this.col[i * 3 + 1] = p.c.g; this.col[i * 3 + 2] = p.c.b;
      this.size[i] = p.s0 + (p.s1 - p.s0) * k; this.alpha[i] = p.a * Math.min(1, k * 8) * (1 - k * k);
    }
    this.g.setDrawRange(0, L.length);
    for (const n of ['position', 'col', 'size', 'alpha']) { const a = this.g.attributes[n]; a.clearUpdateRanges(); a.addUpdateRange(0, L.length * a.itemSize); a.needsUpdate = true; }
  }
}

export class VFX {
  constructor(scene) {
    this.scene = scene;
    this.pools = { glow: new Pool(scene, 'glow'), soft: new Pool(scene, 'soft'), bubble: new Pool(scene, 'bubble') };
    this.rings = []; this.shots = [];
    this.ringGeo = new THREE.RingGeometry(0.86, 1, 48).rotateX(-Math.PI / 2);
    this.shotGeo = new THREE.SphereGeometry(0.16, 10, 8);
  }
  setHeight(px) { for (const p of Object.values(this.pools)) p.m.uniforms.scale.value = px * 0.95; }

  emit(kind, pos, n, o = {}) {
    const { color = '#ffffff', speed = 3, up = 2, g = -4, life = 0.8, s0 = 0.3, s1 = 0, a = 1, spread = 0.2, drag = 1, floor } = o;
    const cs = (Array.isArray(color) ? color : [color]).map((x) => new THREE.Color(x));
    for (let i = 0; i < n; i++) {
      const th = Math.random() * 6.283, v = speed * (0.3 + Math.random() * 0.7);
      this.pools[kind].add({ x: pos.x + (Math.random() - 0.5) * spread * 2, y: pos.y + (Math.random() - 0.5) * spread, z: pos.z + (Math.random() - 0.5) * spread * 2, vx: Math.cos(th) * v, vy: up * (0.4 + Math.random() * 0.8), vz: Math.sin(th) * v, g, drag, life: life * (0.6 + Math.random() * 0.6), age: 0, s0: s0 * (0.6 + Math.random() * 0.8), s1, a, c: cs[i % cs.length], floor });
    }
  }
  ring(pos, r, color, life = 0.5) {
    const m = new THREE.Mesh(this.ringGeo, new THREE.MeshBasicMaterial({ color, transparent: true, depthWrite: false, side: THREE.DoubleSide }));
    m.position.copy(pos); this.scene.add(m); this.rings.push({ m, r, life, age: 0 });
  }
  /** Straight projectile. onStep(pos) returns true when it hit something. */
  shoot(from, dir, { color, speed = 26, range = 24, size = 1, onStep, trail = 'glow' }) {
    const m = new THREE.Mesh(this.shotGeo, new THREE.MeshBasicMaterial({ color }));
    m.scale.setScalar(size); m.position.copy(from); this.scene.add(m);
    this.shots.push({ m, dir: dir.clone().normalize(), speed, left: range, onStep, color, trail, size });
  }

  // ready-made looks, named in reactions_matrix.json
  play(name, p, color) {
    const at = { x: p.x, y: p.y, z: p.z };
    switch (name) {
      case 'water': this.emit('bubble', at, 14, { color: ['#7fd8f2', '#c9f3ff'], speed: 4, up: 4, g: -9, s0: 0.34, s1: 0.1, life: 0.9 }); this.emit('glow', at, 10, { color: '#58c9f5', speed: 3, up: 2, s0: 0.5 }); break;
      case 'ions': this.emit('glow', at, 26, { color: color || ['#ff6a5a', '#ffd0a0'], speed: 4, up: 2.5, g: 0, drag: 2.4, s0: 0.45, s1: 0.1, life: 1.1 }); this.ring(p, 2.4, color || '#ff8a70'); break;
      case 'neutral': this.emit('glow', at, 22, { color: ['#a8f0c0', '#ffffff'], speed: 3, up: 3, g: 0, drag: 2, s0: 0.5, life: 1 }); this.emit('soft', at, 9, { color: '#eef8f4', speed: 1.4, up: 2, g: 0.6, s0: 0.7, s1: 2, a: 0.4, life: 1.4 }); this.ring(p, 3, '#8fe8b0'); break;
      case 'hydrogen': this.emit('bubble', at, 26, { color: '#eafcff', speed: 2.5, up: 4, g: 2, s0: 0.24, s1: 0.34, life: 1 }); this.emit('glow', at, 24, { color: ['#ffd25a', '#ff8a3a', '#fff4c0'], speed: 8, up: 4, g: -3, drag: 2.5, s0: 0.8, life: 0.55 }); this.ring(p, 4, '#ffd98a', 0.4); break;
      case 'fizz': this.emit('bubble', at, 44, { color: ['#ffffff', '#dff6ee'], speed: 2.6, up: 4.5, g: 1.2, drag: 1.2, s0: 0.3, s1: 0.5, life: 1.5, spread: 0.7 }); this.emit('soft', at, 10, { color: '#ffffff', speed: 1.8, up: 1.2, g: 0.4, s0: 0.6, s1: 2.2, a: 0.35, life: 1.4 }); break;
      case 'ammonia': this.emit('soft', at, 26, { color: ['#efeaff', '#d9d2f5'], speed: 2.2, up: 1.6, g: 0.5, s0: 0.9, s1: 3.2, a: 0.5, life: 2.4, spread: 0.6 }); break;
      case 'brown_gas': this.emit('soft', at, 34, { color: ['#a4521d', '#c06a28', '#7f3c16'], speed: 1.6, up: 2.4, g: 0.7, s0: 0.8, s1: 3, a: 0.62, life: 2.8, spread: 0.6 }); break;
      case 'gas': this.emit('bubble', at, 20, { color: '#ffffff', speed: 1.4, up: 3, g: 1, s0: 0.3, s1: 0.7, life: 1.8, spread: 0.6 }); this.emit('soft', at, 8, { color: '#ffffff', speed: 1, up: 1.8, g: 0.5, s0: 0.6, s1: 2, a: 0.25, life: 2 }); break;
      case 'precipitate': this.emit('soft', at, 40, { color: color || '#ffffff', speed: 3, up: 3.2, g: -6, s0: 0.2, s1: 0.16, life: 2, spread: 0.7, floor: p.y - 0.7, a: 1 }); this.emit('soft', at, 8, { color: color || '#ffffff', speed: 1, up: 0.8, g: -0.3, s0: 1, s1: 2.2, a: 0.5, life: 1.3 }); break;
      case 'heat': this.emit('glow', at, 24, { color: ['#ff7a1f', '#ffd04a', '#ff4a1a'], speed: 2, up: 4, g: 2, drag: 1.4, s0: 0.8, s1: 0.1, life: 0.7, spread: 0.4 }); break;
      case 'dry': this.emit('soft', at, 9, { color: color || '#d8c9a8', speed: 1.4, up: 1, g: -2, s0: 0.24, s1: 0.4, a: 0.55, life: 0.7 }); break;
      default: break;
    }
  }

  update(dt) {
    for (const p of Object.values(this.pools)) p.update(dt);
    for (let i = this.rings.length - 1; i >= 0; i--) { const r = this.rings[i]; r.age += dt; const k = r.age / r.life; if (k >= 1) { this.scene.remove(r.m); r.m.material.dispose(); this.rings.splice(i, 1); continue; } const s = r.r * (1 - (1 - k) ** 3); r.m.scale.set(s, 1, s); r.m.material.opacity = 1 - k; }
    for (let i = this.shots.length - 1; i >= 0; i--) {
      const s = this.shots[i]; const step = s.speed * dt; let done = false;
      for (let k = 0; k < 2 && !done; k++) { s.m.position.addScaledVector(s.dir, step / 2); done = !!s.onStep?.(s.m.position); }
      s.left -= step;
      this.emit(s.trail, s.m.position, 1, { color: s.color, speed: 0.4, up: 0.2, g: 0, s0: 0.42 * s.size, life: 0.35, spread: 0.05 });
      if (done || s.left <= 0) { this.scene.remove(s.m); s.m.material.dispose(); this.shots.splice(i, 1); }
    }
  }
}
