// The ground: a mesh built from terrainHeight, dense around the path and sparse far out, with a
// material that blends four Poly Haven surfaces (forest floor, leaf litter on the path, moss rock
// on slopes, wet black rock in the gorge) by weights stored on the vertices.

import * as THREE from 'three';
import { terrainHeight, distToPath, gorgeAmount, fbm, WATER_LEVEL, pathX } from './terrain.js';
import { patchMaterial, withHeightFog } from './shaders.js';

export const GROUND_BOUNDS = { x0: -460, x1: 460, z0: -780, z1: 280 };

// Column positions: 1.5 m steps near the middle, growing to ~12 m at the edges.
function columns(x0, x1) {
  const xs = [0];
  let x = 0;
  let step = 1.5;
  while (x < x1) {
    x += step;
    xs.push(x);
    if (x > 70) step = Math.min(12, step * 1.06);
  }
  const left = xs.slice(1).map((v) => -v).filter((v) => v > x0 - 12).reverse();
  return [...left, ...xs];
}

function smooth(e0, e1, v) {
  const t = Math.min(1, Math.max(0, (v - e0) / (e1 - e0)));
  return t * t * (3 - 2 * t);
}

export function createGround(textures, { detail = 1 } = {}) {
  const b = GROUND_BOUNDS;
  const xs = columns(b.x0, b.x1);
  const dz = 2 / detail;
  const rows = Math.ceil((b.z1 - b.z0) / dz) + 1;
  const cols = xs.length;
  const count = rows * cols;
  const pos = new Float32Array(count * 3);
  const nor = new Float32Array(count * 3);
  const uv = new Float32Array(count * 2);
  const blend = new Float32Array(count * 4);
  const tint = new Float32Array(count * 3);

  const e = 0.75;
  let i = 0;
  for (let r = 0; r < rows; r++) {
    const z = b.z1 - r * dz;
    const px = pathX(z);
    for (let c = 0; c < cols; c++, i++) {
      // the dense columns follow the winding path
      const x = xs[c] + px * Math.max(0, 1 - Math.abs(xs[c]) / 120);
      const y = terrainHeight(x, z);
      pos.set([x, y, z], i * 3);
      const hx = terrainHeight(x + e, z) - terrainHeight(x - e, z);
      const hz = terrainHeight(x, z + e) - terrainHeight(x, z - e);
      const n = new THREE.Vector3(-hx, 2 * e, -hz).normalize();
      nor.set([n.x, n.y, n.z], i * 3);
      uv.set([x / 3, -z / 3], i * 2);

      const slope = 1 - n.y; // 0 flat .. 1 vertical
      const g = gorgeAmount(z);
      const d = distToPath(x, z);
      const patch = fbm(x * 0.045 + 7, z * 0.045 - 3, 3);
      let rock = smooth(0.12, 0.32, slope);
      const wet = g * smooth(WATER_LEVEL + 9, WATER_LEVEL + 0.5, y);
      let leaves = (1 - smooth(1.6, 4.2, d)) * 0.85 + smooth(0.62, 0.8, patch) * 0.45;
      leaves = Math.min(1, leaves) * (1 - rock);
      let floor = Math.max(0, 1 - leaves - rock);
      // In the gorge, bare wet rock takes over everything that is not the causeway.
      const gorgeRock = Math.max(wet, g * smooth(0.06, 0.2, slope));
      const moss = rock * (1 - gorgeRock);
      const wetRock = Math.max(gorgeRock, rock * gorgeRock);
      const keep = 1 - gorgeRock;
      floor *= keep;
      leaves *= keep;
      const sum = floor + leaves + moss + wetRock || 1;
      blend.set([floor / sum, leaves / sum, moss / sum, wetRock / sum], i * 4);

      // Large-scale colour variation so tiling never reads.
      const v = fbm(x * 0.008 - 13, z * 0.008 + 5, 3);
      const k = 0.78 + v * 0.42;
      tint.set([k * (0.96 + patch * 0.08), k, k * (0.97 + (1 - patch) * 0.05)], i * 3);
    }
  }

  const index = [];
  for (let r = 0; r < rows - 1; r++) {
    for (let c = 0; c < cols - 1; c++) {
      const a = r * cols + c;
      const b2 = a + 1;
      const c2 = a + cols;
      const d2 = c2 + 1;
      index.push(a, b2, c2, b2, d2, c2); // counter-clockwise from above: faces up
    }
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  geo.setAttribute('normal', new THREE.BufferAttribute(nor, 3));
  geo.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
  geo.setAttribute('aBlend', new THREE.BufferAttribute(blend, 4));
  geo.setAttribute('color', new THREE.BufferAttribute(tint, 3));
  geo.setIndex(count > 65535 ? new THREE.Uint32BufferAttribute(index, 1) : new THREE.Uint16BufferAttribute(index, 1));
  geo.computeBoundingSphere();

  const mat = groundMaterial(textures);
  const mesh = new THREE.Mesh(geo, mat);
  mesh.receiveShadow = true;
  mesh.name = 'ground';
  return mesh;
}

function groundMaterial(t) {
  const mat = new THREE.MeshStandardMaterial({
    map: t.forest_floor_diff,
    normalMap: t.forest_floor_nor,
    normalScale: new THREE.Vector2(1.1, 1.1),
    vertexColors: true,
    roughness: 1,
    metalness: 0,
    envMapIntensity: 0.6,
  });
  mat.userData.cacheBase = 'ground';
  const uniforms = {
    tLeavesD: { value: t.forest_leaves_02_diff },
    tLeavesN: { value: t.forest_leaves_02_nor },
    tMossD: { value: t.mossy_rock_diff },
    tMossN: { value: t.mossy_rock_nor },
    tRockD: { value: t.rock_wall_08_diff },
    tRockN: { value: t.rock_wall_08_nor },
  };
  patchMaterial(mat, 'ground', (shader) => {
    Object.assign(shader.uniforms, uniforms);
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nattribute vec4 aBlend;\nvarying vec4 vBlend;\nvarying vec3 vGPos;\nvarying vec3 vGNor;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvBlend = aBlend;\nvGPos = position;\nvGNor = normal;');
    shader.fragmentShader = shader.fragmentShader
      .replace(
        '#include <common>',
        `#include <common>
uniform sampler2D tLeavesD, tLeavesN, tMossD, tMossN, tRockD, tRockN;
varying vec4 vBlend;
varying vec3 vGPos;
varying vec3 vGNor;
float gLum(vec3 c) { return dot(c, vec3(0.299, 0.587, 0.114)); }`
      )
      .replace(
        '#include <map_fragment>',
        `vec2 gUv = vMapUv;
vec2 gUvL = gUv * 0.8 + vec2(0.37, 0.11);
vec2 gUvM = gUv * 0.55;
vec2 gUvR = gUv * 0.42 + vec2(0.71, 0.29);
vec3 cF = texture2D(map, gUv).rgb;
// a second, larger and turned sample of the floor breaks up repetition
vec3 cF2 = texture2D(map, mat2(0.8, -0.6, 0.6, 0.8) * gUv * 0.23).rgb;
cF = mix(cF, cF2, 0.35);
vec3 cL = texture2D(tLeavesD, gUvL).rgb;
vec3 cM = texture2D(tMossD, gUvM).rgb;
vec3 cR = texture2D(tRockD, gUvR).rgb;
// Steep walls: project the rock from the side so it doesn't smear downhill.
vec3 gN = normalize(vGNor);
float gSteep = smoothstep(0.3, 0.65, 1.0 - gN.y);
vec2 gSide = (abs(gN.x) > abs(gN.z) ? vGPos.zy : vGPos.xy) / 3.0;
cR = mix(cR, texture2D(tRockD, gSide * 0.42).rgb, gSteep);
cM = mix(cM, texture2D(tMossD, gSide * 0.55).rgb, gSteep);
// height-aware blend: brighter (higher) texels win at the transitions
vec4 gW = vBlend * (vec4(gLum(cF), gLum(cL), gLum(cM), gLum(cR)) * 1.6 + 0.2);
gW = pow(gW, vec4(3.0));
gW /= max(gW.x + gW.y + gW.z + gW.w, 1e-4);
// night grading: the scans are daylight albedo; cool and darken them a little
cF *= vec3(0.66, 0.68, 0.66);
cL *= vec3(0.5, 0.49, 0.47); // trodden path reads darker
cM *= vec3(0.75, 0.8, 0.78);
cR *= 0.42; // wet rock
vec3 gCol = cF * gW.x + cL * gW.y + cM * gW.z + cR * gW.w;
diffuseColor.rgb *= gCol;
float gRough = mix(0.97 * gW.x + 0.9 * gW.y + 0.88 * gW.z + 0.5 * gW.w, 0.9, gSteep);`
      )
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = gRough;')
      .replace(
        '#include <normal_fragment_maps>',
        `vec3 nF = texture2D(normalMap, gUv).xyz * 2.0 - 1.0;
vec3 nL = texture2D(tLeavesN, gUvL).xyz * 2.0 - 1.0;
vec3 nM = texture2D(tMossN, gUvM).xyz * 2.0 - 1.0;
vec3 nR = texture2D(tRockN, gUvR).xyz * 2.0 - 1.0;
vec3 mapN = normalize(nF * gW.x + nL * gW.y + nM * gW.z + nR * gW.w);
mapN.xy *= normalScale * (1.0 - gSteep * 0.85);
normal = normalize(tbn * mapN);`
      );
  });
  withHeightFog(mat);
  return mat;
}
