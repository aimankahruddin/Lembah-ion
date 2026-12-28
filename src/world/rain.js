// Rain drawn on the graphics card: one streak per drop, wrapped round the camera. A streak follows the drop's speed relative to you,
// so standing still it falls, and at a sprint or a dash it rushes past. A blow knocks the drops outwards.
import { THREE } from './util3d.js';
import { AIR } from './air.js';
import { SIZE } from './layout.js';

const MAX = 5200, SPLASH = 520, BOX = [30, 20, 30];
const GROUND = `uniform sampler2D th; float groundAt(vec2 p){ vec2 q = ((p + ${(SIZE / 2).toFixed(1)}) / ${SIZE.toFixed(1)}) * ${(200 / 201).toFixed(5)} + ${(0.5 / 201).toFixed(5)}; return max(texture2D(th, q).r, 0.); }`;

export class Rain {
  constructor(scene, heightTex) {
    this.vel = new THREE.Vector3(); this.prev = null; this.off = new THREE.Vector3(); this.cap = 1;
    const quad = (n) => { const g = new THREE.InstancedBufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute([-1, 0, 0, 1, 0, 0, 1, 1, 0, -1, 1, 0], 3)); g.setIndex([0, 1, 2, 0, 2, 3]); const o = new Float32Array(n * 4); for (let i = 0; i < o.length; i++) o[i] = Math.random(); g.setAttribute('o', new THREE.InstancedBufferAttribute(o, 4)); g.instanceCount = 0; return g; };
    const u = this.u = { th: { value: heightTex }, uCam: { value: new THREE.Vector3() }, uOff: { value: this.off }, uRel: { value: new THREE.Vector3(0, -15, 0) }, uAmt: { value: 0 }, uHit: { value: new THREE.Vector4(0, -99, 0, 1) }, uCol: { value: new THREE.Color('#dcecf6') }, uNight: AIR.uNight, uTime: AIR.uTime };
    const mat = (vertexShader, fragmentShader) => new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, uniforms: u, vertexShader, fragmentShader });
    this.streaks = new THREE.Mesh(quad(MAX), mat(`attribute vec4 o; uniform vec3 uCam, uOff, uRel; uniform vec4 uHit; uniform float uAmt; varying vec2 q; varying float a; ${GROUND}
      void main(){ const vec3 B = vec3(${BOX.map((v) => v.toFixed(1)).join()}); vec3 p = mod(o.xyz * B + uOff - uCam + B * .5, B) - B * .5; float far = length(p.xz) / (B.x * .5); p += uCam;
        vec3 ax = uRel * (.03 + .02 * o.w); vec3 d = p - uHit.xyz; float r = max(length(d), .1), wave = exp(-pow((r - uHit.w * 9.) * .8, 2.)) * (1. - uHit.w); // the ring that a blow sends out
        p += d / r * wave * 1.5; ax = mix(ax, d / r * .8, clamp(wave * 1.6, 0., 1.));
        vec3 w = p - ax * position.y; vec3 s = cross(ax, w - uCam); w += s / max(length(s), 1e-4) * position.x * (.007 + .0016 * length(p - uCam));
        q = vec2(position.x, position.y); a = step(o.w, uAmt) * (1. - smoothstep(.7, 1., far)) * smoothstep(.6, 1.6, length(p - uCam)) * (1. + wave * 2.) * step(groundAt(w.xz), w.y);
        gl_Position = a < .01 ? vec4(2., 2., 2., 1.) : projectionMatrix * viewMatrix * vec4(w, 1.); }`,
    `uniform vec3 uCol; uniform float uNight; varying vec2 q; varying float a; void main(){ gl_FragColor = vec4(uCol * mix(1., .62, uNight), a * (1. - q.x * q.x) * smoothstep(0., .25, q.y) * (1. - q.y * .8) * .46);
      #include <colorspace_fragment>
      }`));
    // rings where drops land. Each instance picks a new spot every cycle
    this.splash = new THREE.Mesh(quad(SPLASH), mat(`attribute vec4 o; uniform vec3 uCam; uniform float uTime, uAmt; varying vec2 q; varying float k; ${GROUND}
      void main(){ float c = uTime * 2.1 + o.w * 9., n = floor(c); k = fract(c); vec2 h = fract(sin(vec2(dot(o.xy + n, vec2(12.99, 78.23)), dot(o.zy + n, vec2(39.35, 11.13)))) * 43758.55); vec2 p = mod(h * 22. - uCam.xz + 11., 22.) - 11. + uCam.xz;
        q = vec2(position.x, position.y * 2. - 1.); float r = .05 + k * .17; vec3 w = vec3(p.x + q.x * r, groundAt(p) + .1, p.y + q.y * r);
        gl_Position = o.x > uAmt ? vec4(2., 2., 2., 1.) : projectionMatrix * viewMatrix * vec4(w, 1.); }`,
    `uniform vec3 uCol; uniform float uNight; varying vec2 q; varying float k; void main(){ float r = length(q); float a = smoothstep(.62, .85, r) * smoothstep(1., .88, r) * (1. - k); gl_FragColor = vec4(uCol * mix(1., .6, uNight), a * .6);
      #include <colorspace_fragment>
      }`));
    for (const m of [this.streaks, this.splash]) { m.frustumCulled = false; m.renderOrder = 6; m.visible = false; scene.add(m); }
  }
  setQuality(q) { this.cap = [0.22, 0.5, 1][q]; this.rings = q > 0; }
  /** A burst, a slam or a hard landing pushes the drops away. */
  hit(p, y = 1) { if (this.streaks.visible) { this.u.uHit.value.set(p.x, p.y + y, p.z, 0); } }
  update(dt, amount, cam, gust) {
    const c = cam.position, on = amount > 0.01; this.prev ||= c.clone(); const jump = this.prev.distanceTo(c) > 4; if (dt > 0) this.vel.lerp(jump ? this.vel.set(0, 0, 0) : this.t1.copy(c).sub(this.prev).divideScalar(dt).clampLength(0, 26), 1 - Math.exp(-dt * 9)); this.prev.copy(c);
    this.streaks.visible = on; this.splash.visible = on && this.rings; const h = this.u.uHit.value; h.w = Math.min(1, h.w + dt / 0.55); if (!on) return;
    const fall = this.fall.set(1.6 + gust * 4, -15, 0.8 + gust * 2); this.off.addScaledVector(fall, dt); ['x', 'y', 'z'].forEach((k, i) => { this.off[k] %= BOX[i]; }); this.u.uRel.value.copy(fall).addScaledVector(this.vel, -1.35);
    this.u.uCam.value.copy(c); this.u.uAmt.value = 1; this.streaks.geometry.instanceCount = Math.floor(MAX * this.cap * amount); this.splash.geometry.instanceCount = Math.floor(SPLASH * amount);
  }
  t1 = new THREE.Vector3(); fall = new THREE.Vector3();
}
