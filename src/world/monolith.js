// The Monolith, placed so its gate meets the end of the path. Concrete is box-mapped in world
// space (the faces are axis-aligned) with rain streaks and grime at the waterline; the light slits
// glow hot enough to bloom; beams climb from the crown into the fog; the red eyes are VAEL.

import * as THREE from 'three';
import { GATE, pathHeight } from './terrain.js';
import { patchMaterial, worldUniforms } from './shaders.js';

const NOISE = /* glsl */ `
float mh(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
float mn(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
  return mix(mix(mh(i), mh(i + vec2(1, 0)), f.x), mix(mh(i + vec2(0, 1)), mh(i + vec2(1, 1)), f.x), f.y); }
float mfbm(vec2 p) { float s = 0.0, a = 0.5; for (int i = 0; i < 4; i++) { s += mn(p) * a; p *= 2.03; a *= 0.5; } return s; }
`;

// How lit the Monolith is (1 awake, 0 dark): windows, slits, beams and the gate light follow it.
const POWER = { value: 1 };

function concreteMaterial(t, { dark = false, tile = 12 } = {}) {
  const mat = new THREE.MeshStandardMaterial({
    map: dark ? t.concrete_wall_008_diff : t.precast_concrete_wall_diff,
    normalMap: dark ? t.concrete_wall_008_nor : t.precast_concrete_wall_nor,
    roughnessMap: dark ? null : t.precast_concrete_wall_arm,
    color: dark ? new THREE.Color(0.17, 0.18, 0.2) : new THREE.Color(0.24, 0.25, 0.27),
    roughness: 0.92,
    metalness: 0,
    envMapIntensity: 0.5,
  });
  mat.userData.cacheBase = dark ? 'concreteDark' : 'concrete';
  patchMaterial(mat, 'boxmap', (shader) => {
    shader.uniforms.uTile = { value: tile };
    shader.uniforms.uWindows = { value: dark ? 0 : 1 };
    shader.uniforms.uTimeM = worldUniforms.uTime;
    shader.uniforms.uPowerM = POWER;
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vWPos;\nvarying vec3 vWNor;')
      .replace('#include <worldpos_vertex>', '#include <worldpos_vertex>\nvWPos = (modelMatrix * vec4(transformed, 1.0)).xyz;\nvWNor = normalize(mat3(modelMatrix) * objectNormal);');
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', `#include <common>\nuniform float uTile;\nuniform float uWindows;\nuniform float uTimeM;\nuniform float uPowerM;\nvarying vec3 vWPos;\nvarying vec3 vWNor;\n${NOISE}`)
      .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\ntotalEmissiveRadiance += vec3(0.25, 0.7, 1.0) * bLit * 2.2 * uPowerM;')
      .replace(
        '#include <map_fragment>',
        `vec3 bn = abs(vWNor);
int axis = bn.x > bn.y && bn.x > bn.z ? 0 : (bn.y > bn.z ? 1 : 2);
vec2 bUv = axis == 0 ? vWPos.zy : (axis == 1 ? vWPos.xz : vWPos.xy);
bUv /= uTile;
vec3 bCol = texture2D(map, bUv).rgb;
// rain streaks run down the walls, grime and wet rise from the water
float streak = mfbm(vec2((axis == 0 ? vWPos.z : vWPos.x) * 0.35, vWPos.y * 0.012));
float stain = smoothstep(0.35, 0.75, streak);
float grime = 1.0 - smoothstep(-22.0, -8.0, vWPos.y + mn(bUv * 2.0) * 4.0);
float macro = mfbm(bUv * 0.11);
bCol *= mix(1.0, 0.5, stain * 0.85) * mix(1.0, 0.35, grime) * (0.75 + macro * 0.5);
// Window slots on the walls, a storey every 4.4 m: they give the mass its scale. A few are lit.
float bWin = 0.0;
float bLit = 0.0;
if (axis != 1 && uWindows > 0.5) {
  vec2 wc = vec2(axis == 0 ? vWPos.z : vWPos.x, vWPos.y);
  vec2 wg = wc / vec2(3.6, 4.4);
  vec2 wf = fract(wg);
  float wr = mh(floor(wg) + (axis == 0 ? 17.0 : 3.0));
  bWin = step(0.3, wf.x) * step(wf.x, 0.7) * step(0.5, wf.y) * step(wf.y, 0.64) * step(-14.0, vWPos.y);
  bLit = bWin * step(0.94, wr) * (0.6 + 0.4 * sin(uTimeM * 0.3 + wr * 60.0));
  bCol *= 1.0 - bWin * 0.85;
}
diffuseColor.rgb *= bCol;
float bWet = max(grime, stain * 0.5);`
      )
      .replace(
        '#include <roughnessmap_fragment>',
        `float roughnessFactor = roughness;
#ifdef USE_ROUGHNESSMAP
  roughnessFactor *= texture2D(roughnessMap, bUv).g;
#endif
roughnessFactor = mix(roughnessFactor, 0.32, bWet);`
      )
      .replace(
        '#include <normal_fragment_maps>',
        `{
  vec3 tn = texture2D(normalMap, bUv).xyz * 2.0 - 1.0;
  tn.xy *= normalScale;
  vec3 T = axis == 0 ? vec3(0.0, 0.0, sign(vWNor.x)) : vec3(1.0, 0.0, 0.0);
  vec3 B = axis == 1 ? vec3(0.0, 0.0, sign(vWNor.y)) : vec3(0.0, 1.0, 0.0);
  vec3 N = normalize(vWNor);
  vec3 wn = normalize(T * tn.x + B * tn.y + N * tn.z);
  normal = normalize((viewMatrix * vec4(wn, 0.0)).xyz);
}`
      );
  });
  return mat;
}

function glow(color, intensity) {
  return new THREE.MeshBasicMaterial({ color: new THREE.Color(color).multiplyScalar(intensity), fog: true });
}

// A soft vertical shaft of light, brightest at the base, fading upward.
function beamMaterial(color) {
  return new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    side: THREE.DoubleSide,
    uniforms: { uColor: { value: new THREE.Color(color) }, uTime: worldUniforms.uTime },
    vertexShader: /* glsl */ `
      varying vec2 vUv;
      varying vec3 vN;
      varying vec3 vV;
      void main() {
        vUv = uv;
        vec4 wp = modelMatrix * vec4(position, 1.0);
        vN = normalize(mat3(modelMatrix) * normal);
        vV = normalize(cameraPosition - wp.xyz);
        gl_Position = projectionMatrix * viewMatrix * wp;
      }
    `,
    fragmentShader: /* glsl */ `
      uniform vec3 uColor;
      uniform float uTime;
      varying vec2 vUv;
      varying vec3 vN;
      varying vec3 vV;
      void main() {
        float core = abs(dot(normalize(vN), normalize(vV)));
        float fade = pow(1.0 - vUv.y, 3.0) * smoothstep(0.0, 0.02, vUv.y);
        float flick = 0.9 + 0.1 * sin(uTime * 1.7 + vUv.y * 20.0);
        gl_FragColor = vec4(uColor * pow(core, 3.0) * fade * flick, 1.0);
      }
    `,
  });
}

export function createMonolith(assets) {
  const src = assets.models.monolith;
  const root = new THREE.Group();
  root.name = 'monolith';
  const gateNode = src.getObjectByName('Gate');
  const floorY = pathHeight(GATE.z);
  // Put the file's Gate empty on the world GATE.
  root.position.set(GATE.x - gateNode.position.x, floorY, GATE.z - gateNode.position.z);

  const concrete = concreteMaterial(assets.textures);
  const dark = concreteMaterial(assets.textures, { dark: true, tile: 5 });
  const metal = new THREE.MeshStandardMaterial({ color: 0x1b1d21, roughness: 0.55, metalness: 0.85, envMapIntensity: 0.8 });
  const glows = {
    Glow_Cyan: glow(0x73e0ff, 9),
    Glow_Blue: glow(0x4088ff, 7),
    Glow_Red: glow(0xff4a2e, 14),
  };

  const model = src.clone(true);
  model.traverse((o) => {
    if (!o.isMesh) return;
    const name = o.material.name;
    if (glows[name]) {
      o.material = glows[name];
      o.castShadow = false;
    } else {
      o.material = name === 'ConcreteDark' ? dark : name === 'Metal' ? metal : concrete;
      o.castShadow = true;
      o.receiveShadow = true;
    }
  });
  root.add(model);

  // Beams from the crown.
  const beams = new THREE.Group();
  const beamGeo = new THREE.CylinderGeometry(9, 1.4, 1, 24, 1, true);
  beamGeo.translate(0, 0.5, 0);
  const beamMat = beamMaterial(new THREE.Color(0.055, 0.11, 0.15));
  src.traverse((o) => {
    if (!/^Beam_\d+/.test(o.name)) return;
    const b = new THREE.Mesh(beamGeo, beamMat);
    b.position.copy(o.position);
    b.scale.set(1, 420, 1);
    b.frustumCulled = false;
    beams.add(b);
  });
  root.add(beams);

  // Light that spills from the gate onto the steps and the water.
  const gateLight = new THREE.PointLight(0x7fe3ff, 900, 90, 2);
  gateLight.position.set(gateNode.position.x, 6, gateNode.position.z + 6);
  root.add(gateLight);
  const crownLight = new THREE.PointLight(0xff5533, 600, 70, 2);
  crownLight.position.set(28, 150, -14);
  root.add(crownLight);

  root.updateMatrixWorld(true);
  const heart = src.getObjectByName('Heart').position.clone().add(root.position);

  const base = {
    cyan: glows.Glow_Cyan.color.clone(),
    blue: glows.Glow_Blue.color.clone(),
    beam: beamMat.uniforms.uColor.value.clone(),
  };
  let powerTarget = 1;
  let gateK = 1; // the gate floodlight, dimmed for scenes at the door

  return {
    group: root,
    gate: new THREE.Vector3(GATE.x, floorY, GATE.z),
    heart,
    // Fade every light but VAEL's eyes toward k.
    setPower(k) {
      powerTarget = k;
    },
    // The floodlight lights the steps and the water from afar; up close it bleaches anyone in
    // the doorway, so scenes there turn it down.
    setGateLight(k) {
      gateK = k;
      gateLight.intensity = 900 * POWER.value * gateK;
    },
    // VAEL's eyes breathe; the lights follow the power, guttering as they change.
    update(t, dt = 0.016) {
      const pulse = 0.75 + 0.25 * Math.sin(t * 0.8) * Math.sin(t * 0.31 + 1.3);
      const p0 = POWER.value;
      if (Math.abs(powerTarget - p0) > 0.001) {
        const flicker = Math.random() < 0.3 ? Math.random() * 0.4 : 1;
        POWER.value += (powerTarget - p0) * Math.min(1, dt * 2.2);
        const p = POWER.value * flicker;
        glows.Glow_Cyan.color.copy(base.cyan).multiplyScalar(p);
        glows.Glow_Blue.color.copy(base.blue).multiplyScalar(p);
        beamMat.uniforms.uColor.value.copy(base.beam).multiplyScalar(p);
        gateLight.intensity = 900 * p * gateK;
      }
      const eyes = 14 * pulse * (2 - POWER.value); // in the dark, the eyes burn brighter
      glows.Glow_Red.color.setRGB(1, 0.29, 0.18).multiplyScalar(eyes);
      crownLight.intensity = 600 * pulse;
    },
  };
}
