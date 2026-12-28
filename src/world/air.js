// What every material in the scene shares: night, wetness, height fog, and a floor of true colour for chemistry samples.
import * as THREE from '../../vendor/three.module.min.js';

/** Things in this layer also appear in the town's puddles. */
export const MIRRORED = 1;
export const AIR = {
  uNight: { value: 0 }, uWet: { value: 0 }, uTime: { value: 0 },
  uMist: { value: new THREE.Vector4(0, 0, 0.09, 0) }, // density, ground level, how fast it thins with height, unused
  uSunD: { value: new THREE.Vector3(0, 1, 0) }, uSunC: { value: new THREE.Color(0, 0, 0) },
  uKeep: { value: 0.3 },
  uLight: { value: new THREE.Color(1, 1, 1) }, // for hand-written shaders that are not lit: 1 by day, dim blue by night
};
/** Adds the shared values to a shader. Materials with their own onBeforeCompile call it too. */
export const air = (s) => Object.assign(s.uniforms, AIR);

const C = THREE.ShaderChunk;
C.fog_pars_vertex = '#ifdef USE_FOG\n varying float vFogDepth; varying vec3 vFogW;\n#endif';
C.fog_vertex = '#ifdef USE_FOG\n vFogDepth = -mvPosition.z; vFogW = cameraPosition + transpose(mat3(viewMatrix)) * mvPosition.xyz;\n#endif';
C.fog_pars_fragment = '#ifdef USE_FOG\n uniform vec3 fogColor; varying float vFogDepth; varying vec3 vFogW; uniform float fogNear, fogFar; uniform vec4 uMist; uniform vec3 uSunD, uSunC;\n#endif';
// The mist term is the exact integral of a density that falls off with height, along the line of sight.
C.fog_fragment = `#ifdef USE_FOG
  { vec3 fD = vFogW - cameraPosition; float fL = max(length(fD), .001); fD /= fL; float fB = uMist.z * fD.y * fL;
  float fI = uMist.x * exp(-uMist.z * max(cameraPosition.y - uMist.y, 0.)) * fL * (abs(fB) > .001 ? (1. - exp(-clamp(fB, -5., 40.))) / fB : 1.);
  float fF = 1. - (1. - smoothstep(fogNear, fogFar, vFogDepth)) * exp(-max(fI, 0.));
  gl_FragColor.rgb = mix(gl_FragColor.rgb, fogColor * (1. + uSunC * pow(max(dot(fD, uSunD), 0.), 6.)), clamp(fF, 0., 1.)); }
#endif`;

/** Part of a sample's own colour shows whatever the light is, so ZnO still looks yellow when hot at midnight. */
const keep = (s, k) => { s.fragmentShader = `uniform float uKeep;\n${s.fragmentShader}`.replace('#include <opaque_fragment>', `outgoingLight = mix(outgoingLight, diffuseColor.rgb, uKeep * ${k.toFixed(2)});\n#include <opaque_fragment>`); };
THREE.Material.prototype.onBeforeCompile = function patch(s) { air(s); if (this.userData.keep) keep(s, this.userData.keep); };
THREE.Material.prototype.customProgramCacheKey = function key() { return `${this.userData.keep || ''}${this.onBeforeCompile.toString()}`; };
