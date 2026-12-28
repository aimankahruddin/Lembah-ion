// Bloom: whatever is brighter than white spreads a soft halo. Only on High.
import { THREE } from './util3d.js';

const VS = 'varying vec2 v; void main(){ v = uv; gl_Position = vec4(position.xy, 0., 1.); }', LEVELS = 5;
export class Post {
  constructor(renderer) {
    this.r = renderer; this.ok = renderer.extensions.has('EXT_color_buffer_float') || renderer.extensions.has('EXT_color_buffer_half_float'); this.on = false; this.w = this.h = 0; this.cam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1); this.scene = new THREE.Scene(); this.quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2)); this.quad.frustumCulled = false; this.scene.add(this.quad);
    const mat = (u, f, o = {}) => new THREE.ShaderMaterial({ uniforms: { t: { value: null }, px: { value: new THREE.Vector2() }, ...u }, vertexShader: VS, fragmentShader: `varying vec2 v; uniform sampler2D t; uniform vec2 px; ${f}`, depthTest: false, depthWrite: false, toneMapped: false, fog: false, ...o });
    this.bright = mat({ cut: { value: 1 } }, 'uniform float cut; vec3 s(vec2 o){ vec3 c = min(texture2D(t, v + o * px).rgb, vec3(12.)); return c * smoothstep(cut, cut + .5, max(c.r, max(c.g, c.b))); } void main(){ gl_FragColor = vec4((s(vec2(-1.)) + s(vec2(1.)) + s(vec2(1., -1.)) + s(vec2(-1., 1.))) * .25, 1.); }');
    this.down = mat({}, 'void main(){ vec3 c = texture2D(t, v).rgb * 4.; c += texture2D(t, v - px).rgb + texture2D(t, v + px).rgb + texture2D(t, v + vec2(px.x, -px.y)).rgb + texture2D(t, v + vec2(-px.x, px.y)).rgb; gl_FragColor = vec4(c / 8., 1.); }');
    this.up = mat({}, 'void main(){ vec3 c = texture2D(t, v + vec2(-px.x * 2., 0.)).rgb + texture2D(t, v + vec2(px.x * 2., 0.)).rgb + texture2D(t, v + vec2(0., px.y * 2.)).rgb + texture2D(t, v + vec2(0., -px.y * 2.)).rgb; c += (texture2D(t, v + vec2(-px.x, px.y)).rgb + texture2D(t, v + px).rgb + texture2D(t, v + vec2(px.x, -px.y)).rgb + texture2D(t, v - px).rgb) * 2.; gl_FragColor = vec4(c / 12., 1.); }', { blending: THREE.AdditiveBlending, transparent: true });
    this.mix = mat({ b: { value: null }, k: { value: 0.5 } }, 'uniform sampler2D b; uniform float k; void main(){ vec3 c = texture2D(t, v).rgb + texture2D(b, v).rgb * k; float n = fract(52.98 * fract(dot(gl_FragCoord.xy, vec2(.0671, .00584)))) - .5; gl_FragColor = vec4(c, 1.);\n#include <colorspace_fragment>\n gl_FragColor.rgb += n / 255.; }');
  }
  setQuality(q) { this.on = this.ok && q >= 2; if (!this.on) this.free(); }
  free() { this.main?.dispose(); this.chain?.forEach((x) => x.dispose()); this.main = this.chain = null; this.w = 0; }
  size() {
    const s = this.r.getDrawingBufferSize(this.v2 ||= new THREE.Vector2()); if (s.x === this.w && s.y === this.h) return; this.free(); this.w = s.x; this.h = s.y; const o = { type: THREE.HalfFloatType, depthBuffer: false };
    this.main = new THREE.WebGLRenderTarget(s.x, s.y, { type: THREE.HalfFloatType, samples: 4 }); this.chain = Array.from({ length: LEVELS }, (_, i) => new THREE.WebGLRenderTarget(Math.max(2, s.x >> (i + 1)), Math.max(2, s.y >> (i + 1)), o));
  }
  pass(m, from, to) { m.uniforms.t.value = from.texture; m.uniforms.px.value.set(1 / from.width, 1 / from.height); this.quad.material = m; this.r.setRenderTarget(to); this.r.render(this.scene, this.cam); }
  render(scene, cam, night) {
    const r = this.r; if (!this.on) { r.setRenderTarget(null); r.render(scene, cam); return; } this.size(); const c = this.chain, auto = r.autoClear; r.setRenderTarget(this.main); r.render(scene, cam);
    this.bright.uniforms.cut.value = 1.45 - night * 0.3; this.pass(this.bright, this.main, c[0]); for (let i = 1; i < LEVELS; i++) this.pass(this.down, c[i - 1], c[i]);
    r.autoClear = false; for (let i = LEVELS - 1; i > 0; i--) this.pass(this.up, c[i], c[i - 1]); r.autoClear = auto;
    this.mix.uniforms.b.value = c[0].texture; this.mix.uniforms.k.value = 0.2 + night * 0.08; this.pass(this.mix, this.main, null);
  }
}
