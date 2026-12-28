// A searchlight you can see because the air is full of mist: each pixel steps through the cone and adds up what the fog scatters back.
import { THREE } from './util3d.js';
import { AIR } from './air.js';

export const BEAM = { uFog: { value: 0 }, uSteps: { value: 12 } }; // how thick the air is, and how finely it is sampled

/** A cone of light along +y. r0 is the lamp's radius, r1 the radius at the far end. */
export function beam({ length = 70, r0 = 0.45, r1 = 7, color = '#cfe4ff', power = 1, noise }) {
  const u = { ...BEAM, tn: { value: noise }, uTime: AIR.uTime, uNight: AIR.uNight, uCol: { value: new THREE.Color(color) }, uEye: { value: new THREE.Vector3() }, uPow: { value: power } }, g = new THREE.CylinderGeometry(r1 * 1.02, r0 * 1.02, length, 28, 1, true).translate(0, length / 2, 0);
  const m = new THREE.Mesh(g, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: u,
    vertexShader: 'varying vec3 p, w; void main(){ p = position; vec4 q = modelMatrix * vec4(position, 1.); w = q.xyz; gl_Position = projectionMatrix * viewMatrix * q; }',
    fragmentShader: `varying vec3 p, w; uniform vec3 uEye, uCol; uniform float uFog, uTime, uNight, uPow, uSteps; uniform sampler2D tn;
      const float L = ${length.toFixed(2)}, R0 = ${r0.toFixed(3)}, K = ${((r1 - r0) / length).toFixed(5)};
      void main(){ vec3 o = uEye, d = normalize(p - uEye); // everything in the lamp's own space
        float a = d.x * d.x + d.z * d.z - K * K * d.y * d.y, R = R0 + K * o.y, b = o.x * d.x + o.z * d.z - K * R * d.y, c = o.x * o.x + o.z * o.z - R * R, q = b * b - a * c; if (q < 0.) discard;
        float s = sqrt(q), t0 = length(p - uEye), t1 = a > 1e-5 ? (-b + s) / a : 1e4; if (abs(d.y) > 1e-4) t1 = min(t1, (((d.y > 0.) ? L : 0.) - o.y) / d.y); float len = max(t1 - t0, 0.);
        float dith = fract(52.98 * fract(dot(gl_FragCoord.xy, vec2(.0671, .00584)))), sum = 0.;
        for (float i = 0.; i < 16.; i++) { if (i >= uSteps) break; vec3 x = o + d * (t0 + len * (i + dith) / uSteps); float rad = R0 + K * x.y, e = clamp(1. - dot(x.xz, x.xz) / (rad * rad), 0., 1.);
          vec2 n = w.xz * .021 + x.xy * .03; float fog = texture2D(tn, n + uTime * vec2(.011, .004)).r * .65 + texture2D(tn, x.zy * .055 - uTime * .016).r * .5; // drifting mist
          sum += e * sqrt(e) * smoothstep(.2, .8, fog) / (R0 + K * x.y * .55 + .35) * (1. - smoothstep(L * .3, L, x.y)); }
        float k = sum / uSteps * len * .3 * uFog * uPow; gl_FragColor = vec4(uCol * k, k);
        #include <colorspace_fragment>
      }` }));
  m.renderOrder = 4; const inv = new THREE.Matrix4(); m.onBeforeRender = (r, s, cam) => { inv.copy(m.matrixWorld).invert(); u.uEye.value.setFromMatrixPosition(cam.matrixWorld).applyMatrix4(inv); m.material.uniformsNeedUpdate = true; }; return m;
}
