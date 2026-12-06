// The Ashwood: firs (full mesh near, lighter mesh further, impostor cards far), the undergrowth
// along the path, and rocks, roots and fallen trunks. All placement comes from the seeded scatter,
// so the forest is the same for every player.

import * as THREE from 'three';
import { partsOf } from './assets.js';
import { createLodLayer } from './instancing.js';
import { scatter, terrainHeight, distToPath, gorgeAmount, gorgeHalfWidth, pathX, ZONES, START, rng, landmarkClear } from './terrain.js';
import { withWind } from './shaders.js';

const TREE_KINDS = ['a', 'b', 'c'];

function prepFoliage(material) {
  material.transparent = false;
  material.alphaTest = 0.5;
  material.depthWrite = true;
  material.side = THREE.DoubleSide;
  return material;
}

// Where trees may stand: the forest before the ridge, and the plateau above the gorge walls.
export function treeAllowed(x, z) {
  if (Math.hypot(x - START.x, z - START.z) < 9) return false; // the waking clearing
  if (!landmarkClear(x, z)) return false;
  if (z > ZONES.ridge + 10) return true;
  const off = Math.abs(x - pathX(z));
  if (gorgeAmount(z) < 0.08 && z > ZONES.descentStart) return off > 14; // the overlook stays open ahead
  return off > gorgeHalfWidth(z) + 34;
}

function onSlope(x, z, limit) {
  const e = 1.5;
  const hx = terrainHeight(x + e, z) - terrainHeight(x - e, z);
  const hz = terrainHeight(x, z + e) - terrainHeight(x, z - e);
  return Math.hypot(hx, hz) / (2 * e) > limit;
}

export function createForest(assets, preset) {
  const { models, textures } = assets;
  const group = new THREE.Group();
  group.name = 'forest';
  const layers = [];

  // ---- Trees ----
  const treeVariants = TREE_KINDS.map((k, row) => {
    const lods = [partsOf(models.firs, `fir_${k}_0`), partsOf(models.firs, `fir_${k}_1`)];
    for (const parts of lods) {
      for (const p of parts) {
        if (/twig/.test(p.material.name)) prepFoliage(p.material);
        withWind(p.material, 1, 0.05);
      }
    }
    return { lods, impostorRow: row };
  });

  const density = preset.treeDensity;
  const near = [
    ...scatter(11, { x0: -320, x1: 320, z0: ZONES.ridge - 10, z1: 230 }, density / 52, 5.5),
    // the walkable corridor is denser, so the path feels hemmed in by the wood
    ...scatter(13, { x0: -60, x1: 60, z0: ZONES.ridge, z1: 60 }, density / 70, 4.5).filter((s) => Math.abs(s.x - pathX(s.z)) < 45),
  ];
  const rim = scatter(12, { x0: -470, x1: 470, z0: -770, z1: ZONES.ridge }, density / 70, 6);
  const trees = [];
  for (const s of [...near, ...rim]) {
    if (!treeAllowed(s.x, s.z) || onSlope(s.x, s.z, 0.9)) continue;
    const variant = s.kind < 0.42 ? 0 : s.kind < 0.77 ? 1 : 2;
    trees.push({ x: s.x, y: terrainHeight(s.x, s.z) - 0.2, z: s.z, rot: s.rot, scale: 0.78 + (s.scale - 0.75) * 0.9, variant });
  }
  // [full mesh, lighter mesh] distances; impostor cards beyond. Ultra, High, Medium, Low.
  const lodDist = density >= 1 ? [24, 66] : density >= 0.85 ? [16, 44] : density >= 0.6 ? [13, 34] : [10, 24];
  const treeLayer = createLodLayer({
    items: trees,
    variants: treeVariants,
    lodDist,
    maxDist: 1100,
    castShadow: 2,
    impostor: {
      texture: textures.impostor,
      cols: 8,
      rows: 3,
      cellW: 8,
      cellH: 20,
      tint: new THREE.Color(0.13, 0.16, 0.19),
    },
  });
  group.add(treeLayer.group);
  layers.push(treeLayer);

  // ---- Undergrowth: ferns, grasses and saplings in the walkable corridor ----
  const plantDefs = [
    { nodes: ['fern_02_a', 'fern_02_b', 'fern_02_c', 'fern_02_d'], density: 0.085, scale: [0.8, 1.6], avoid: 2.6 },
    { nodes: ['grass_tall_a', 'grass_tall_b', 'grass_tall_c'], density: 0.16, scale: [0.8, 1.5], avoid: 2 },
    { nodes: ['grass_mid_a', 'grass_mid_b', 'grass_mid_c', 'grass_large_a'], density: 0.025, scale: [0.7, 1.3], avoid: 2.2 },
    { nodes: ['fir_sapling_a', 'pine_sapling_small_a', 'pine_sapling_small_b'], density: 0.006, scale: [0.7, 1.5], avoid: 4 },
  ];
  const plantVariants = [];
  const plantItems = [];
  plantDefs.forEach((def, di) => {
    const base = plantVariants.length;
    for (const node of def.nodes) {
      const parts = partsOf(models.plants, node);
      for (const p of parts) {
        if (p.material.alphaTest > 0 || p.material.transparent || /twig|grass|fern/.test(p.material.name)) prepFoliage(p.material);
        withWind(p.material, 0.22, 1);
      }
      plantVariants.push({ lods: [parts] });
    }
    const list = scatter(30 + di, { x0: -110, x1: 110, z0: ZONES.descentStart + 5, z1: 140 }, def.density * preset.grassDensity, def.avoid);
    for (const s of list) {
      if (Math.abs(s.x - pathX(s.z)) > 95 || onSlope(s.x, s.z, 0.6)) continue;
      if (Math.hypot(s.x - START.x, s.z - START.z) < 3.5 || !landmarkClear(s.x, s.z)) continue;
      const v = base + Math.floor(s.kind * def.nodes.length);
      const [a, b] = def.scale;
      plantItems.push({ x: s.x, y: terrainHeight(s.x, s.z) - 0.05, z: s.z, rot: s.rot, scale: a + (s.scale - 0.75) * 2 * (b - a), variant: v });
    }
  });
  const plantLayer = createLodLayer({ items: plantItems, variants: plantVariants, lodDist: [preset.grassDensity >= 0.8 ? 48 : 34], maxDist: 60, castShadow: 0 });
  group.add(plantLayer.group);
  layers.push(plantLayer);

  // ---- Rocks, roots, stumps and fallen trunks ----
  const rockNodes = [
    ...Array.from({ length: 6 }, (_, i) => `rock_moss_set_01_rock0${i + 1}`),
    ...['07', '08', '09', '10', '11', '12', '13'].map((n) => `rock_moss_set_02_rock${n}`),
  ];
  const debrisNodes = ['pine_roots_a', 'pine_roots_b', 'root_cluster_01', 'tree_stump_01', 'dead_tree_trunk', 'boulder_01'];
  const faceNodes = ['rock_face_01', 'rock_face_02'];
  const rockVariants = [...rockNodes, ...debrisNodes, ...faceNodes].map((n) => ({ lods: [partsOf(models.rocks, n)] }));
  const faceBase = rockNodes.length + debrisNodes.length;
  const rockItems = [];
  const r = rng(77);
  for (const s of scatter(41, { x0: -160, x1: 160, z0: ZONES.descentStart, z1: 160 }, 0.0045, 3.2)) {
    if ((!treeAllowed(s.x, s.z) && s.z < ZONES.ridge) || !landmarkClear(s.x, s.z)) continue;
    const debris = s.kind > 0.7;
    const v = debris ? rockNodes.length + Math.floor(r() * debrisNodes.length) : Math.floor(s.kind / 0.7 * rockNodes.length);
    const big = debris && debrisNodes[v - rockNodes.length] === 'boulder_01' ? 1.6 : 1;
    rockItems.push({ x: s.x, y: terrainHeight(s.x, s.z) - 0.15, z: s.z, rot: s.rot, scale: (debris ? 0.9 : 0.7 + r() * 1.6) * big * s.scale, variant: v });
  }
  // Rock faces line the ravine where the path drops into the gorge.
  for (let z = ZONES.descentStart + 6; z > ZONES.descentEnd - 10; z -= 6 + r() * 5) {
    for (const side of [-1, 1]) {
      const off = 7.5 + r() * 6 + (gorgeHalfWidth(z) - 18) * 0.55;
      const lip = z > ZONES.descentStart - 10 ? 6 : 0; // keep the overlook clear for the reveal
      const x = pathX(z) + side * (off + lip);
      rockItems.push({ x, y: terrainHeight(x, z) - 1.2, z, rot: r() * Math.PI * 2, scale: 1.8 + r() * 2.4, variant: faceBase + (r() > 0.5 ? 1 : 0), tilt: [(r() - 0.5) * 0.3, (r() - 0.5) * 0.3] });
    }
  }
  // Big rocks on the gorge floor, half drowned.
  for (const s of scatter(43, { x0: -170, x1: 170, z0: -700, z1: ZONES.descentEnd + 30 }, 0.0011, 7)) {
    const off = Math.abs(s.x - pathX(s.z));
    if (off > gorgeHalfWidth(s.z) + 10) continue;
    if (s.z < -400 && s.z > -520 && s.x > -90 && s.x < 100) continue; // the Monolith stands here
    const v = Math.floor(s.kind * rockNodes.length);
    rockItems.push({ x: s.x, y: terrainHeight(s.x, s.z) - 0.6, z: s.z, rot: s.rot, scale: 2.2 + r() * 4, variant: v, tilt: [(r() - 0.5) * 0.4, (r() - 0.5) * 0.4] });
  }
  const rockReach = density >= 1 ? 260 : density >= 0.85 ? 190 : 140;
  const rockLayer = createLodLayer({ items: rockItems, variants: rockVariants, lodDist: [rockReach], maxDist: rockReach, castShadow: 1 });
  group.add(rockLayer.group);
  layers.push(rockLayer);

  // Trunk colliders for the player (Plan 1 Task 7).
  const colliders = trees.filter((t) => distToPath(t.x, t.z) < 120 && t.z > ZONES.ridge - 20).map((t) => ({ x: t.x, z: t.z, r: 0.45 * t.scale }));
  for (const it of rockItems) colliders.push({ x: it.x, z: it.z, r: 0.5 * it.scale });

  return {
    group,
    colliders,
    counts: { trees: trees.length, plants: plantItems.length, rocks: rockItems.length },
    update(camPos, force) {
      for (const l of layers) l.update(camPos, force);
    },
  };
}
