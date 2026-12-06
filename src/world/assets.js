// Loads the exterior world's models, textures and sky light, and reports progress (0..1)
// weighted by download size so the title's loading bar moves evenly.

import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { RGBELoader } from 'three/addons/loaders/RGBELoader.js';
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js';

const BASE = import.meta.env.BASE_URL + 'world/';

// name -> approximate size in MB, for progress weighting.
const MODELS = { monolith: 0.2, cliff: 1.6, rocks: 6.1, plants: 3.1, firs: 6.6 };
const TEXTURES = {
  forest_floor: ['diff', 'nor'],
  forest_leaves_02: ['diff', 'nor'],
  mossy_rock: ['diff', 'nor'],
  rock_wall_08: ['diff', 'nor'],
  precast_concrete_wall: ['diff', 'nor', 'arm'],
  concrete_wall_008: ['diff', 'nor'],
};

export async function loadWorldAssets(onProgress = () => {}, maxAniso = 8) {
  const weights = new Map();
  const done = new Map();
  const report = () => {
    let total = 0;
    let got = 0;
    for (const [k, w] of weights) {
      total += w;
      got += w * (done.get(k) || 0);
    }
    onProgress(total ? got / total : 0);
  };
  const track = (key, weight) => {
    weights.set(key, weight);
    return (e) => {
      if (e && e.lengthComputable) done.set(key, e.loaded / e.total);
      report();
    };
  };
  const finish = (key) => {
    done.set(key, 1);
    report();
  };

  const gltf = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder);
  const texLoader = new THREE.TextureLoader();

  const models = {};
  const modelJobs = Object.entries(MODELS).map(([name, mb]) => {
    const progress = track('m:' + name, mb);
    return gltf.loadAsync(BASE + name + '.glb', progress).then((g) => {
      models[name] = g.scene;
      finish('m:' + name);
    });
  });

  const textures = {};
  const texJobs = [];
  for (const [set, maps] of Object.entries(TEXTURES)) {
    for (const m of maps) {
      const key = `${set}_${m}`;
      track('t:' + key, 0.3);
      texJobs.push(
        texLoader.loadAsync(BASE + 'textures/' + key + '.webp').then((t) => {
          t.wrapS = t.wrapT = THREE.RepeatWrapping;
          t.anisotropy = maxAniso;
          t.colorSpace = m === 'diff' ? THREE.SRGBColorSpace : THREE.NoColorSpace;
          textures[key] = t;
          finish('t:' + key);
        })
      );
    }
  }

  track('impostor', 0.3);
  const impostorJob = texLoader.loadAsync(BASE + 'firs_impostor.webp').then((t) => {
    t.colorSpace = THREE.SRGBColorSpace;
    t.anisotropy = 4;
    textures.impostor = t;
    finish('impostor');
  });

  const skyProgress = track('sky', 1.4);
  const skyJob = new RGBELoader().loadAsync(BASE + 'sky.hdr', skyProgress).then((t) => {
    t.mapping = THREE.EquirectangularReflectionMapping;
    textures.sky = t;
    finish('sky');
  });

  await Promise.all([...modelJobs, ...texJobs, impostorJob, skyJob]);
  return { models, textures };
}

// Meshopt/quantized geometry stores positions as normalized integers with the scale on the node.
// For instancing we need plain float geometry in the asset's own space: bake the node transform
// (relative to `root`) into a float copy.
export function bakeMesh(mesh, root) {
  root.updateMatrixWorld(true);
  const rel = new THREE.Matrix4().copy(root.matrixWorld).invert().multiply(mesh.matrixWorld);
  const g = mesh.geometry.clone();
  for (const name of ['position', 'normal', 'uv', 'tangent']) {
    const a = g.getAttribute(name);
    if (!a) continue;
    if (a.isInterleavedBufferAttribute || a.normalized || !(a.array instanceof Float32Array)) {
      const f = new Float32Array(a.count * a.itemSize);
      for (let i = 0; i < a.count; i++) {
        for (let c = 0; c < a.itemSize; c++) f[i * a.itemSize + c] = a.getComponent ? a.getComponent(i, c) : a.getX(i);
      }
      g.setAttribute(name, new THREE.BufferAttribute(f, a.itemSize));
    }
  }
  g.applyMatrix4(rel);
  g.computeBoundingBox();
  g.computeBoundingSphere();
  return g;
}

// All meshes under a named node, as [{ geometry, material }] in the file's space. Every asset was
// exported standing on the origin, so the geometry's base sits at y = 0. (The node translations in
// the file are only quantization offsets.)
export function partsOf(scene, nodeName) {
  const node = scene.getObjectByName(nodeName);
  if (!node) throw new Error(`world asset is missing node ${nodeName}`);
  const parts = [];
  node.traverse((o) => {
    if (o.isMesh) parts.push({ geometry: bakeMesh(o, scene), material: o.material });
  });
  return parts;
}
