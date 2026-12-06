// The gorge around the Monolith: walls of scanned cliff rock, a flooded floor that mirrors the
// Monolith's light, and banks of mist drifting low over the water.

import * as THREE from 'three';
import { Reflector } from 'three/addons/objects/Reflector.js';
import { partsOf } from './assets.js';
import { createLodLayer } from './instancing.js';
import { terrainHeight, pathX, gorgeHalfWidth, ZONES, WATER_LEVEL, rng } from './terrain.js';
import { HFOG_GLSL, worldUniforms } from './shaders.js';

// ---- Cliff walls ----
function cliffItems() {
  const r = rng(91);
  const items = [];
  for (const side of [-1, 1]) {
    for (let z = -305; z > -760; z -= 20 + r() * 10) {
      const w = gorgeHalfWidth(z);
      const x = pathX(z) + side * (w + 10 + r() * 10);
      const scale = 1.8 + r() * 1.3;
      const y = terrainHeight(x, z) - 7 - r() * 6;
      items.push({ x, y, z, rot: (side > 0 ? -Math.PI / 2 : Math.PI / 2) + (r() - 0.5) * 0.9, scale, variant: 0, tilt: [(r() - 0.5) * 0.3, (r() - 0.5) * 0.3] });
      // a second, higher course here and there
      if (r() > 0.6) {
        const x2 = x + side * (14 + r() * 10);
        items.push({ x: x2, y: terrainHeight(x2, z) - 5 - r() * 5, z: z + (r() - 0.5) * 10, rot: r() * Math.PI * 2, scale: scale * (0.8 + r() * 0.4), variant: 0 });
      }
    }
  }
  // close the far end of the gorge
  for (let x = -150; x <= 150; x += 14 + r() * 8) {
    const z = -735 + (r() - 0.5) * 20;
    items.push({ x, y: terrainHeight(x, z) - 6, z, rot: r() * Math.PI * 2, scale: 3.5 + r() * 2, variant: 0 });
  }
  return items;
}

// ---- Water ----
function makeWaterNormals(size = 256) {
  // Tileable ripple normals from summed sine waves (no download needed).
  const data = new Uint8Array(size * size * 4);
  const waves = [];
  const r = rng(5);
  for (let i = 0; i < 14; i++) {
    const a = r() * Math.PI * 2;
    const f = 1 + Math.floor(r() * 9);
    waves.push({ kx: Math.round(Math.cos(a) * f), ky: Math.round(Math.sin(a) * f), amp: 1 / (f + 1), ph: r() * 6.28 });
  }
  const h = (x, y) => waves.reduce((s, w) => s + w.amp * Math.sin(((w.kx * x + w.ky * y) / size) * Math.PI * 2 + w.ph), 0);
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const dx = h(x + 1, y) - h(x - 1, y);
      const dy = h(x, y + 1) - h(x, y - 1);
      const n = new THREE.Vector3(-dx * 2.2, -dy * 2.2, 1).normalize();
      const i = (y * size + x) * 4;
      data[i] = (n.x * 0.5 + 0.5) * 255;
      data[i + 1] = (n.y * 0.5 + 0.5) * 255;
      data[i + 2] = (n.z * 0.5 + 0.5) * 255;
      data[i + 3] = 255;
    }
  }
  const t = new THREE.DataTexture(data, size, size, THREE.RGBAFormat);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.magFilter = THREE.LinearFilter;
  t.minFilter = THREE.LinearMipmapLinearFilter;
  t.generateMipmaps = true;
  t.needsUpdate = true;
  return t;
}

const WATER_VERT = /* glsl */ `
uniform mat4 textureMatrix;
varying vec4 vMirror;
varying vec3 vWorld;
varying vec3 vHFogWorld;
varying float vFogDepth;
void main() {
  vec4 wp = modelMatrix * vec4(position, 1.0);
  vWorld = wp.xyz;
  vHFogWorld = wp.xyz;
  vMirror = textureMatrix * vec4(position, 1.0);
  vec4 mv = viewMatrix * wp;
  vFogDepth = -mv.z;
  gl_Position = projectionMatrix * mv;
}
`;

const WATER_FRAG = /* glsl */ `
#include <common>
#include <fog_pars_fragment>
${HFOG_GLSL.pars.replace('varying vec3 vHFogWorld;', '')}
uniform sampler2D tDiffuse;
uniform sampler2D tNormal;
uniform sampler2D tEnv; // equirectangular night sky
uniform float uTime;
uniform float uMirror;
uniform vec3 uDeep;
varying vec4 vMirror;
varying vec3 vWorld;
varying vec3 vHFogWorld;
void main() {
  vec2 p = vWorld.xz;
  vec3 n1 = texture2D(tNormal, p * 0.045 + vec2(uTime * 0.006, uTime * 0.004)).xyz * 2.0 - 1.0;
  vec3 n2 = texture2D(tNormal, p * 0.11 - vec2(uTime * 0.009, -uTime * 0.007)).xyz * 2.0 - 1.0;
  vec3 n = normalize(vec3(n1.xy + n2.xy, 2.6)).xzy; // to world, y up
  vec3 V = normalize(cameraPosition - vWorld);
  float fres = 0.02 + 0.98 * pow(1.0 - max(dot(V, vec3(0.0, 1.0, 0.0)), 0.0), 5.0);
  vec3 refl;
  if (uMirror > 0.5) {
    vec2 uv = vMirror.xy / vMirror.w + n.xz * 0.035;
    refl = texture2D(tDiffuse, uv).rgb;
  } else {
    vec3 rd = reflect(-V, n);
    vec2 euv = vec2(atan(rd.z, rd.x) / 6.2831853 + 0.5, asin(clamp(rd.y, -1.0, 1.0)) / 3.1415927 + 0.5);
    refl = texture2D(tEnv, euv).rgb * 0.35;
  }
  vec3 col = mix(uDeep, refl, clamp(fres * 1.4, 0.0, 1.0));
  gl_FragColor = vec4(col, 1.0);
  ${HFOG_GLSL.fragment}
  #include <colorspace_fragment>
}
`;

function createWater({ mirror, pixelRatio, envMap }) {
  const geo = new THREE.PlaneGeometry(420, 520);
  const uniforms = {
    ...THREE.UniformsUtils.clone(THREE.UniformsLib.fog),
    color: { value: null }, // Reflector writes this
    textureMatrix: { value: new THREE.Matrix4() },
    tDiffuse: { value: null },
    tNormal: { value: makeWaterNormals() },
    tEnv: { value: envMap },
    uTime: worldUniforms.uTime,
    uMirror: { value: mirror ? 1 : 0 },
    uDeep: { value: new THREE.Color(0.004, 0.009, 0.012) },
    uHFog: worldUniforms.uHFog,
    uMoonDir: worldUniforms.uMoonDir,
    uMoonGlow: worldUniforms.uMoonGlow,
  };
  const shader = { uniforms, vertexShader: WATER_VERT, fragmentShader: WATER_FRAG };
  let water;
  if (mirror) {
    const w = Math.round(window.innerWidth * pixelRatio * 0.5);
    const h = Math.round(window.innerHeight * pixelRatio * 0.5);
    water = new Reflector(geo, { textureWidth: w, textureHeight: h, clipBias: 0.003, shader });
    water.material.fog = true;
  } else {
    water = new THREE.Mesh(geo, new THREE.ShaderMaterial({ ...shader, fog: true }));
  }
  // Reflector clones uniforms; point the shared ones back at the world's.
  const u = water.material.uniforms;
  u.tNormal.value = uniforms.tNormal.value;
  u.tEnv.value = envMap;
  for (const k of ['uTime', 'uHFog', 'uMoonDir', 'uMoonGlow']) u[k] = worldUniforms[k];
  water.rotation.x = -Math.PI / 2;
  water.position.set(0, WATER_LEVEL, -520);
  water.name = 'water';
  return water;
}

// ---- Mist banks ----
function createMist(count = 36) {
  const size = 128;
  const c = document.createElement('canvas');
  c.width = c.height = size;
  const g = c.getContext('2d');
  const r = rng(3);
  for (let i = 0; i < 40; i++) {
    const x = size * (0.25 + r() * 0.5);
    const y = size * (0.3 + r() * 0.4);
    const rad = size * (0.12 + r() * 0.2);
    const grd = g.createRadialGradient(x, y, 0, x, y, rad);
    grd.addColorStop(0, 'rgba(255,255,255,0.10)');
    grd.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = grd;
    g.fillRect(0, 0, size, size);
  }
  const tex = new THREE.CanvasTexture(c);
  const mat = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    uniforms: { tMist: { value: tex }, uColor: { value: new THREE.Color(0.045, 0.065, 0.08) }, uTime: worldUniforms.uTime },
    vertexShader: /* glsl */ `
      varying vec2 vUv;
      varying float vFade;
      uniform float uTime;
      void main() {
        vec3 base = vec3(instanceMatrix[3][0], instanceMatrix[3][1], instanceMatrix[3][2]);
        float s = length(vec3(instanceMatrix[0][0], instanceMatrix[0][1], instanceMatrix[0][2]));
        base.x += sin(uTime * 0.03 + base.z * 0.01) * 12.0;
        vec3 toCam = cameraPosition - base;
        vec3 right = normalize(vec3(toCam.z, 0.0, -toCam.x));
        vec3 wp = base + right * position.x * s + vec3(0.0, position.y * s * 0.35, 0.0);
        vUv = uv;
        float d = length(toCam);
        vFade = smoothstep(8.0, 40.0, d) * (1.0 - smoothstep(500.0, 800.0, d));
        gl_Position = projectionMatrix * viewMatrix * vec4(wp, 1.0);
      }
    `,
    fragmentShader: /* glsl */ `
      uniform sampler2D tMist;
      uniform vec3 uColor;
      varying vec2 vUv;
      varying float vFade;
      void main() {
        float a = texture2D(tMist, vUv).a * vFade * 0.9;
        gl_FragColor = vec4(uColor, a);
      }
    `,
  });
  const mesh = new THREE.InstancedMesh(new THREE.PlaneGeometry(1, 1), mat, count);
  const r2 = rng(19);
  const m = new THREE.Matrix4();
  for (let i = 0; i < count; i++) {
    const z = -260 - r2() * 460;
    const x = pathX(z) + (r2() - 0.5) * gorgeHalfWidth(z) * 2.2;
    const s = 70 + r2() * 90;
    m.makeScale(s, s, s).setPosition(x, WATER_LEVEL + 4 + r2() * 14, z);
    mesh.setMatrixAt(i, m);
  }
  mesh.frustumCulled = false;
  mesh.renderOrder = 5;
  mesh.name = 'mist';
  return mesh;
}

export function createGorge(assets, preset, { pixelRatio = 1, envMap = null } = {}) {
  const group = new THREE.Group();
  group.name = 'gorge';
  const cliffParts = partsOf(assets.models.cliff, 'cliff');
  // The scan is warm sandstone; the gorge is wet basalt.
  for (const p of cliffParts) {
    p.material.color.setRGB(0.34, 0.37, 0.42);
    p.material.envMapIntensity = 0.8;
  }
  const cliffs = createLodLayer({ items: cliffItems(), variants: [{ lods: [cliffParts] }], lodDist: [2000], maxDist: 2000, castShadow: 1 });
  cliffs.update(new THREE.Vector3(), true);
  group.add(cliffs.group);

  const mirror = preset.ao; // high and ultra get a true mirror
  const water = createWater({ mirror, pixelRatio, envMap });
  group.add(water);
  group.add(createMist(preset.treeDensity >= 0.85 ? 44 : 28));

  return {
    group,
    water,
    update(camPos) {
      // the mirror pass only runs when the water can be seen
      if (water.isReflector) water.visible = camPos.z < ZONES.forestEnd + 30;
    },
  };
}
