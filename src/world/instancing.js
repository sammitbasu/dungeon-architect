// Instanced placement with distance LOD: every item is drawn with the detail its distance from
// the camera calls for (full mesh, lighter mesh, impostor card, or nothing). Buckets are rebuilt
// only when the camera has moved a little, so the per-frame cost is nothing.

import * as THREE from 'three';
import { HFOG_GLSL, worldUniforms } from './shaders.js';

const _m = new THREE.Matrix4();
const _q = new THREE.Quaternion();
const _p = new THREE.Vector3();
const _s = new THREE.Vector3();
const _up = new THREE.Vector3(0, 1, 0);

// items: [{ x, y, z, rot, scale, variant, tilt? }]
// variants: [{ lods: [parts, parts?], impostorRow? }] where parts = [{ geometry, material }]
// lodDist: max distance for each mesh LOD, e.g. [20, 60]; maxDist: impostors (or nothing) out to here.
export function createLodLayer({ items, variants, lodDist, maxDist, impostor = null, castShadow = 0, receiveShadow = true, group = new THREE.Group() }) {
  const n = items.length;
  const mats = new Float32Array(n * 16);
  items.forEach((it, i) => {
    _q.setFromAxisAngle(_up, it.rot);
    if (it.tilt) _q.multiply(new THREE.Quaternion().setFromEuler(new THREE.Euler(it.tilt[0], 0, it.tilt[1])));
    _m.compose(_p.set(it.x, it.y, it.z), _q, _s.setScalar(it.scale));
    _m.toArray(mats, i * 16);
  });

  // buckets[variant][lod] = [InstancedMesh per part]
  const counts = variants.map(() => 0);
  items.forEach((it) => counts[it.variant]++);
  const buckets = variants.map((v, vi) =>
    v.lods.map((parts, li) =>
      parts.map(({ geometry, material }) => {
        const m = new THREE.InstancedMesh(geometry, material, Math.max(1, counts[vi]));
        m.count = 0;
        m.frustumCulled = false;
        m.castShadow = li < castShadow;
        m.receiveShadow = receiveShadow;
        m.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
        group.add(m);
        return m;
      })
    )
  );

  // Impostors: one instanced card mesh per atlas row.
  let cards = null;
  if (impostor) {
    const rows = new Map();
    variants.forEach((v, vi) => {
      if (v.impostorRow == null) return;
      if (!rows.has(v.impostorRow)) rows.set(v.impostorRow, 0);
      rows.set(v.impostorRow, rows.get(v.impostorRow) + counts[vi]);
    });
    cards = new Map();
    for (const [row, count] of rows) {
      const mesh = new THREE.InstancedMesh(cardGeometry(), impostorMaterial(impostor, row), Math.max(1, count));
      mesh.count = 0;
      mesh.frustumCulled = false;
      mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
      group.add(mesh);
      cards.set(row, mesh);
    }
  }

  const last = new THREE.Vector3(1e9, 0, 0);
  const lod2 = lodDist.map((d) => d * d);
  const max2 = maxDist * maxDist;

  function rebuild(cam) {
    for (const v of buckets) for (const l of v) for (const m of l) m.count = 0;
    if (cards) for (const m of cards.values()) m.count = 0;
    for (let i = 0; i < n; i++) {
      const it = items[i];
      const dx = it.x - cam.x;
      const dz = it.z - cam.z;
      const d2 = dx * dx + dz * dz;
      if (d2 > max2) continue;
      let lod = 0;
      while (lod < lod2.length && d2 > lod2[lod]) lod++;
      const variant = variants[it.variant];
      if (lod < variant.lods.length) {
        for (const m of buckets[it.variant][lod]) {
          m.instanceMatrix.array.set(mats.subarray(i * 16, i * 16 + 16), m.count * 16);
          m.count++;
        }
      } else if (cards && variant.impostorRow != null) {
        const m = cards.get(variant.impostorRow);
        m.instanceMatrix.array.set(mats.subarray(i * 16, i * 16 + 16), m.count * 16);
        m.count++;
      }
    }
    for (const v of buckets) for (const l of v) for (const m of l) m.instanceMatrix.needsUpdate = true;
    if (cards) for (const m of cards.values()) m.instanceMatrix.needsUpdate = true;
  }

  return {
    group,
    items,
    update(camPos, force = false) {
      if (!force && last.distanceToSquared(camPos) < 2.25) return;
      last.copy(camPos);
      rebuild(camPos);
    },
  };
}

// A unit card: x in [-0.5, 0.5], y in [0, 1].
let _card = null;
function cardGeometry() {
  if (!_card) {
    _card = new THREE.PlaneGeometry(1, 1);
    _card.translate(0, 0.5, 0);
  }
  return _card;
}

// impostor: { texture, cols, rows, cellW, cellH, tint }
// The atlas holds each tree turned in 8 steps of 45 degrees, seen from +Z. A card always faces the
// camera and shows the cell that matches the tree's own turn relative to the view.
function impostorMaterial(imp, row) {
  const mat = new THREE.ShaderMaterial({
    fog: true,
    uniforms: THREE.UniformsUtils.merge([
      THREE.UniformsLib.fog,
      {
        tAtlas: { value: null },
        uRow: { value: row },
        uGrid: { value: new THREE.Vector2(imp.cols, imp.rows) },
        uCell: { value: new THREE.Vector2(imp.cellW, imp.cellH) },
        uTint: { value: imp.tint },
      },
    ]),
    vertexShader: /* glsl */ `
      uniform vec2 uGrid;
      uniform vec2 uCell;
      uniform float uRow;
      varying vec2 vUv;
      varying float vFogDepth;
      varying vec3 vHFogWorld;
      varying float vHeight;
      void main() {
        vec3 base = vec3(instanceMatrix[3][0], instanceMatrix[3][1], instanceMatrix[3][2]);
        float s = length(vec3(instanceMatrix[0][0], instanceMatrix[0][1], instanceMatrix[0][2]));
        float yaw = atan(-instanceMatrix[0][2], instanceMatrix[0][0]);
        vec3 toCam = cameraPosition - base;
        float phi = atan(toCam.x, toCam.z);
        float k = mod(floor((yaw - phi) / 0.7853982 + 0.5), uGrid.x);
        vec3 right = vec3(cos(phi), 0.0, -sin(phi));
        vec3 wp = base + right * position.x * uCell.x * s + vec3(0.0, position.y * uCell.y * s, 0.0);
        vUv = vec2((k + position.x + 0.5) / uGrid.x, (uGrid.y - 1.0 - uRow + position.y) / uGrid.y);
        vHeight = position.y;
        vec4 mv = viewMatrix * vec4(wp, 1.0);
        vFogDepth = -mv.z;
        vHFogWorld = wp;
        gl_Position = projectionMatrix * mv;
      }
    `,
    fragmentShader: /* glsl */ `
      #include <common>
      #include <fog_pars_fragment>
      ${HFOG_GLSL.pars.replace('varying vec3 vHFogWorld;', '')}
      uniform sampler2D tAtlas;
      uniform vec3 uTint;
      varying vec2 vUv;
      varying vec3 vHFogWorld;
      varying float vHeight;
      void main() {
        vec4 c = texture2D(tAtlas, vUv);
        if (c.a < 0.5) discard;
        // the atlas was lit by daylight; bring it down to the night and darken the lower crown
        gl_FragColor = vec4(c.rgb * uTint * mix(0.55, 1.0, smoothstep(0.0, 0.7, vHeight)), 1.0);
        ${HFOG_GLSL.fragment}
        #include <colorspace_fragment>
      }
    `,
  });
  // merge() clones textures and colours; share the real ones instead.
  mat.uniforms.tAtlas.value = imp.texture;
  mat.uniforms.uTint.value = imp.tint;
  return mat;
}
