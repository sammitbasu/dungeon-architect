// Shared shader pieces for the exterior world, injected into three.js materials with
// onBeforeCompile: height fog (thick in the gorge, thin on the heights, glowing toward the moon)
// and wind sway for foliage. One set of uniforms drives every material.

import * as THREE from 'three';

export const worldUniforms = {
  uTime: { value: 0 },
  // x: fog base height, y: falloff per metre, z: density at the base, w: moon in-scatter strength
  uHFog: { value: new THREE.Vector4(-22, 0.07, 0.0065, 0.45) },
  uMoonDir: { value: new THREE.Vector3(-0.32, 0.42, -0.85).normalize() },
  uMoonGlow: { value: new THREE.Color(0.16, 0.2, 0.26) },
  // x: strength, y: stiffness (per metre of height)
  uWind: { value: new THREE.Vector2(1, 0.05) },
};

// Height fog with moon in-scattering. Needs vHFogWorld from the vertex shader.
export const HFOG_PARS = /* glsl */ `
uniform vec4 uHFog;
uniform vec3 uMoonDir;
uniform vec3 uMoonGlow;
varying vec3 vHFogWorld;
vec3 hfogColor(vec3 baseColor, vec3 rayDir) {
  float m = max(dot(rayDir, uMoonDir), 0.0);
  return baseColor + uMoonGlow * (pow(m, 6.0) * 0.6 + pow(m, 48.0) * 1.4) * uHFog.w;
}
float hfogAmount(vec3 worldPos) {
  vec3 ray = worldPos - cameraPosition;
  float dist = length(ray);
  float k = uHFog.y;
  float start = min(exp(-k * (cameraPosition.y - uHFog.x)), 40.0);
  float dy = ray.y;
  float integral = abs(dy) > 0.05 ? start * (1.0 - exp(-k * dy)) / (k * dy) : start;
  return 1.0 - exp(-uHFog.z * dist * max(integral, 0.0));
}
`;

const FOG_FRAGMENT = /* glsl */ `
#ifdef USE_FOG
  {
    #ifdef FOG_EXP2
      float fogF = 1.0 - exp(-fogDensity * fogDensity * vFogDepth * vFogDepth);
    #else
      float fogF = smoothstep(fogNear, fogFar, vFogDepth);
    #endif
    float hf = hfogAmount(vHFogWorld);
    fogF = 1.0 - (1.0 - fogF) * (1.0 - hf);
    vec3 fc = hfogColor(fogColor, normalize(vHFogWorld - cameraPosition));
    gl_FragColor.rgb = mix(gl_FragColor.rgb, fc, fogF);
  }
#endif
`;

const HFOG_VERTEX = /* glsl */ `
#include <fog_vertex>
vHFogWorld = cameraPosition + transpose(mat3(viewMatrix)) * mvPosition.xyz;
`;

const WIND_PARS = /* glsl */ `
uniform float uTime;
uniform vec2 uWind;
`;

// Sways geometry above its base; the tree's world position decorrelates neighbours.
const WIND_VERTEX = /* glsl */ `
#include <begin_vertex>
{
  #ifdef USE_INSTANCING
    vec3 wBase = vec3(instanceMatrix[3][0], instanceMatrix[3][1], instanceMatrix[3][2]);
  #else
    vec3 wBase = vec3(modelMatrix[3][0], modelMatrix[3][1], modelMatrix[3][2]);
  #endif
  float wPhase = dot(wBase.xz, vec2(0.071, 0.113));
  float wH = max(position.y, 0.0) * uWind.y;
  float wS = sin(uTime * 0.9 + wPhase) * 0.6 + sin(uTime * 2.3 + wPhase * 1.7) * 0.25;
  float flutter = sin(uTime * 7.0 + dot(position, vec3(3.1, 1.7, 2.3))) * 0.015;
  transformed.x += (wS * wH * wH + flutter * wH) * uWind.x;
  transformed.z += (wS * 0.55 * wH * wH + flutter * wH) * uWind.x;
}
`;

// Adds named hooks to a material. Hooks compose; the cache key keeps programs apart.
export function patchMaterial(material, name, fn) {
  const hooks = material.userData.hooks || (material.userData.hooks = []);
  if (hooks.some((h) => h.name === name)) return material;
  hooks.push({ name, fn });
  material.onBeforeCompile = (shader, renderer) => {
    for (const h of hooks) h.fn(shader, renderer);
  };
  const base = material.userData.cacheBase || material.type;
  material.customProgramCacheKey = () => base + '|' + hooks.map((h) => h.name).join(',');
  material.needsUpdate = true;
  return material;
}

export function withHeightFog(material) {
  return patchMaterial(material, 'hfog', (shader) => {
    shader.uniforms.uHFog = worldUniforms.uHFog;
    shader.uniforms.uMoonDir = worldUniforms.uMoonDir;
    shader.uniforms.uMoonGlow = worldUniforms.uMoonGlow;
    shader.vertexShader = shader.vertexShader
      .replace('#include <fog_pars_vertex>', '#include <fog_pars_vertex>\nvarying vec3 vHFogWorld;')
      .replace('#include <fog_vertex>', HFOG_VERTEX);
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <fog_pars_fragment>', '#include <fog_pars_fragment>\n' + HFOG_PARS)
      .replace('#include <fog_fragment>', FOG_FRAGMENT);
  });
}

// strength: metres of sway where height * stiffness = 1 (trees: 1 and 0.05; plants: 0.3 and 1).
export function withWind(material, strength = 1, stiffness = 0.05) {
  const uWind = { value: new THREE.Vector2(strength, stiffness) };
  return patchMaterial(material, `wind${strength}_${stiffness}`, (shader) => {
    shader.uniforms.uTime = worldUniforms.uTime;
    shader.uniforms.uWind = uWind;
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\n' + WIND_PARS)
      .replace('#include <begin_vertex>', WIND_VERTEX);
  });
}

// For ShaderMaterials written by hand: the same fog, as include-able strings.
export const HFOG_GLSL = { pars: HFOG_PARS, fragment: FOG_FRAGMENT, vertex: HFOG_VERTEX };
