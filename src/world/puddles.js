// Planar reflections: the town is drawn a second time from below the street, and the puddles show that picture.
import { THREE } from './util3d.js';
import { air, MIRRORED } from './air.js';

const N = new THREE.Vector3(0, 1, 0);
export class Mirror {
  constructor(y) { this.y = y; this.cam = new THREE.PerspectiveCamera(); this.cam.layers.set(MIRRORED); this.matrix = new THREE.Matrix4(); this.size = 0; this.on = { value: 0 }; this.tex = { value: null }; this.tick = 0; this.box = new THREE.Vector4(); this.plane = new THREE.Plane(); this.clip = new THREE.Vector4(); this.q = new THREE.Vector4(); this.a = new THREE.Vector3(); this.b = new THREE.Vector3(); this.rot = new THREE.Matrix4(); }
  setQuality(q, half) { const size = [0, 384, 768][q]; this.every = q >= 2 ? 1 : 2; if (size === this.size) return; this.size = size; this.rt?.dispose(); this.rt = size ? new THREE.WebGLRenderTarget(size, size, { type: half ? THREE.HalfFloatType : THREE.UnsignedByteType, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter }) : null; this.tex.value = this.rt?.texture || null; this.on.value = 0; }
  /** Draws only the layer the puddles need: sky, town, lamps, beams and heroes. */
  render(r, scene, camera, seen) {
    if (!this.rt || !seen || camera.position.y < this.y + 0.05) { this.on.value = 0; return; } if (this.on.value && this.tick++ % this.every) return;
    const { cam, a, b, rot, plane, clip, q } = this; rot.extractRotation(camera.matrixWorld);
    cam.position.copy(camera.position); cam.position.y = 2 * this.y - camera.position.y; a.set(0, 0, -1).applyMatrix4(rot).add(camera.position); a.y = 2 * this.y - a.y; cam.up.set(0, 1, 0).applyMatrix4(rot).reflect(N); cam.lookAt(a); cam.near = camera.near; cam.far = camera.far; cam.updateMatrixWorld(); cam.projectionMatrix.copy(camera.projectionMatrix);
    this.matrix.set(0.5, 0, 0, 0.5, 0, 0.5, 0, 0.5, 0, 0, 0.5, 0.5, 0, 0, 0, 1).multiply(cam.projectionMatrix).multiply(cam.matrixWorldInverse);
    // tilt the near plane onto the street, so nothing below it gets in the way
    plane.setFromNormalAndCoplanarPoint(N, b.set(0, this.y, 0)).applyMatrix4(cam.matrixWorldInverse); clip.set(plane.normal.x, plane.normal.y, plane.normal.z, plane.constant); const e = cam.projectionMatrix.elements; q.set((Math.sign(clip.x) + e[8]) / e[0], (Math.sign(clip.y) + e[9]) / e[5], -1, (1 + e[10]) / e[14]); clip.multiplyScalar(2 / clip.dot(q)); e[2] = clip.x; e[6] = clip.y; e[10] = clip.z + 1 - 0.003; e[14] = clip.w; cam.projectionMatrixInverse.copy(cam.projectionMatrix).invert();
    const was = r.getRenderTarget(), auto = r.shadowMap.autoUpdate; r.shadowMap.autoUpdate = false; this.on.value = 0; r.setRenderTarget(this.rt); r.clear(); r.render(scene, cam); r.setRenderTarget(was); r.shadowMap.autoUpdate = auto; this.on.value = 1;
  }
}

/* the lamps' pools of light, worked out once: brightness over the whole disc */
function pools(lamps, r, n = 160) { const d = new Uint8Array(n * n); for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) { const x = ((i + 0.5) / n - 0.5) * 2 * r, z = ((j + 0.5) / n - 0.5) * 2 * r; let s = 0; for (const [lx, lz, h] of lamps) { const q = (x - lx) ** 2 + (z - lz) ** 2 + h * h; s += (15 * h) / (Math.sqrt(q) * (q + 3)); } d[j * n + i] = Math.min(255, s * 170); } const t = new THREE.DataTexture(d, n, n, THREE.RedFormat); t.minFilter = t.magFilter = THREE.LinearFilter; t.needsUpdate = true; return t; }

/** The paved street. Water collects in the low spots; the rest turns dark and shows a blurred reflection. */
export function streetMat(tile, mirror, noise, lamps, at) {
  const m = new THREE.MeshStandardMaterial({ map: tile.map, normalMap: tile.normalMap, roughnessMap: tile.orm, metalness: 0, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 });
  const u = m.userData.u = { tMir: mirror.tex, uMirM: { value: mirror.matrix }, uMirOn: mirror.on, tn: { value: noise }, uPud: { value: 0 }, uRain: { value: 0 }, uSkyC: { value: new THREE.Color() }, tLamp: { value: pools(lamps, at.r) }, uTown: { value: new THREE.Vector3(at.x, at.z, 0.5 / at.r) }, uLampC: { value: new THREE.Color('#ffc27a').multiplyScalar(1.5) } };
  m.onBeforeCompile = (s) => {
    air(s); Object.assign(s.uniforms, u);
    s.vertexShader = `varying vec3 vWp; varying vec4 vMir; uniform mat4 uMirM;\n${s.vertexShader}`.replace('#include <begin_vertex>', '#include <begin_vertex>\n vWp = (modelMatrix * vec4(position, 1.)).xyz; vMir = uMirM * vec4(vWp, 1.);');
    s.fragmentShader = `varying vec3 vWp; varying vec4 vMir; uniform sampler2D tMir, tn, tLamp; uniform float uMirOn, uPud, uRain, uWet, uNight, uTime; uniform vec3 uSkyC, uLampC, uTown;
      vec2 ring(vec2 p, float t){ vec2 c = floor(p), h = fract(sin(vec2(dot(c, vec2(127.1, 311.7)), dot(c, vec2(269.5, 183.3)))) * 43758.55); float k = fract(t + h.x); vec2 d = fract(p) - .5 - (h - .5) * .5; float r = length(d), e = r - k * .42; return d / max(r, .001) * sin(e * 60.) * smoothstep(.08, 0., abs(e)) * (1. - k); }\n${s.fragmentShader}`
      .replace('#include <color_fragment>', `#include <color_fragment>
        float low = texture2D(tn, vWp.xz * .041 + .13).r * .6 + texture2D(tn, vWp.zx * .113).r * .4, pud = smoothstep(0., .035, low - mix(.6, .455, uPud)), soak = clamp(uWet + smoothstep(-.05, .02, low - mix(.6, .455, uPud)) * .8, 0., 1.);
        diffuseColor.rgb *= 1. - soak * .4 - pud * .25; vec2 rip = vec2(0.); if (uRain > .02) rip = (ring(vWp.xz * 1.7, uTime * 1.3) + ring(vWp.zx * 2.3 + 4.7, uTime * 1.7 + .4)) * uRain; rip += (vec2(texture2D(tn, vWp.xz * .09 + uTime * .02).r, texture2D(tn, vWp.zx * .09 - uTime * .017).r) - .47) * .12;`)
      .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\n roughnessFactor = mix(mix(roughnessFactor, .36, soak * .7), .05, pud);')
      .replace('#include <normal_fragment_maps>', '#include <normal_fragment_maps>\n normal = normalize(mix(normal, mat3(viewMatrix) * normalize(vec3(rip.x * .3, 1., rip.y * .3)), pud));')
      .replace('#include <opaque_fragment>', `outgoingLight += diffuseColor.rgb * uLampC * uNight * texture2D(tLamp, (vWp.xz - uTown.xy) * uTown.z + .5).r;
        { float fr = .04 + .96 * pow(1. - clamp(dot(normal, normalize(vViewPosition)), 0., 1.), 5.); vec2 q = vMir.xy / vMir.w + rip * .035 * pud; vec3 sharp = mix(uSkyC, texture2D(tMir, q).rgb, uMirOn), soft = mix(uSkyC, texture2D(tMir, q + (texture2D(tn, vWp.xz * .7).r - .5) * .03, 3.6).rgb, uMirOn);
          outgoingLight = mix(outgoingLight, soft, (1. - pud) * soak * clamp(.07 + fr * .9, 0., .55)); outgoingLight = mix(outgoingLight, sharp, pud * clamp(.42 + fr * 1.2, 0., .94)); }
        #include <opaque_fragment>`);
  };
  m.customProgramCacheKey = () => 'street'; return m;
}
