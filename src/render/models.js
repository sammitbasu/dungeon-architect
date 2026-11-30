// Character models: public/models/<hero>.glb (Quaternius via Poly Pizza, credited in CREDITS.md). Each is optional;
// a missing file means the hero falls back to the primitive model in scene.js.

import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import * as SkeletonUtils from 'three/examples/jsm/utils/SkeletonUtils.js';

const loaded = {};
const HERO_HEIGHT = 1.4; // world units (a tile is 1)

export async function loadModels(types) {
  const loader = new GLTFLoader();
  await Promise.all(
    types.map(async (type) => {
      try {
        const head = await fetch(`./models/${type}.glb`, { method: 'HEAD' });
        if (!head.ok || (head.headers.get('content-type') || '').includes('html')) return;
        const gltf = await loader.loadAsync(`./models/${type}.glb`);
        const box = new THREE.Box3().setFromObject(gltf.scene);
        const h = box.max.y - box.min.y || 1;
        loaded[type] = { scene: gltf.scene, animations: gltf.animations, scale: HERO_HEIGHT / h, minY: box.min.y };
      } catch (err) {
        console.warn(`Model for ${type} could not be loaded`, err);
      }
    })
  );
  return Object.keys(loaded);
}

// A fresh, independently animatable copy of a hero model, or null.
export function cloneHero(type) {
  const m = loaded[type];
  if (!m) return null;
  const obj = SkeletonUtils.clone(m.scene);
  const materials = [];
  obj.traverse((o) => {
    if (o.isMesh) {
      o.castShadow = true;
      o.material = o.material.clone();
      if (o.material.emissive) materials.push(o.material);
    }
  });
  const root = new THREE.Group();
  obj.scale.setScalar(m.scale);
  obj.position.y = -m.minY * m.scale;
  root.add(obj);
  const mixer = new THREE.AnimationMixer(obj);
  const clip = (...names) =>
    m.animations.find((a) => names.some((n) => a.name.toLowerCase().includes(n))) || null;
  return { root, mixer, materials, clips: { walk: clip('walk', 'run'), idle: clip('idle'), death: clip('death', 'die') } };
}
