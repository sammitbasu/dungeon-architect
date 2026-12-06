// Downloads the Poly Haven (CC0) source assets for the exterior world into assets-src/polyhaven/.
// These are big raw files; Blender slims them into public/world/. Usage: node scripts/fetch-polyhaven.mjs [ids...]

import { mkdir, writeFile, stat } from 'node:fs/promises';
import { dirname, join } from 'node:path';

const OUT = 'assets-src/polyhaven';
const UA = { 'User-Agent': 'dungeon-architect-asset-fetch' };

export const MODELS = [
  'fir_tree_01', 'fir_sapling', 'fir_sapling_medium', 'pine_sapling_small', 'fern_02', 'moss_01',
  'rock_moss_set_01', 'rock_moss_set_02', 'boulder_01', 'rock_face_01', 'rock_face_02',
  'namaqualand_cliff_02', 'dead_tree_trunk', 'tree_stump_01', 'pine_roots', 'root_cluster_01', 'grass_medium_01',
];
export const TEXTURES = [
  'forest_floor', 'forest_leaves_02', 'mossy_rock', 'rock_wall_08', 'cliff_side',
  'concrete_wall_008', 'rough_concrete', 'precast_concrete_wall', 'pine_bark',
];
export const HDRIS = ['qwantani_night_puresky', 'kloppenheim_07_puresky'];

const TEX_MAPS = ['Diffuse', 'nor_gl', 'Rough', 'AO', 'arm', 'Displacement'];

async function exists(p) {
  try {
    return (await stat(p)).size > 0;
  } catch {
    return false;
  }
}

async function download(url, dest) {
  if (await exists(dest)) return 0;
  await mkdir(dirname(dest), { recursive: true });
  for (let attempt = 1; attempt <= 3; attempt++) {
    try {
      const res = await fetch(url, { headers: UA });
      if (!res.ok) throw new Error(`${res.status} ${url}`);
      const buf = Buffer.from(await res.arrayBuffer());
      await writeFile(dest, buf);
      return buf.length;
    } catch (e) {
      if (attempt === 3) throw e;
    }
  }
}

async function files(id) {
  const res = await fetch(`https://api.polyhaven.com/files/${id}`, { headers: UA });
  if (!res.ok) throw new Error(`files ${id}: ${res.status}`);
  return res.json();
}

async function fetchModel(id) {
  const f = await files(id);
  const g = f.gltf['2k'] ? f.gltf['2k'].gltf : f.gltf['1k'].gltf;
  let n = await download(g.url, join(OUT, id, `${id}.gltf`));
  for (const [rel, inc] of Object.entries(g.include || {})) n += await download(inc.url, join(OUT, id, rel));
  return n;
}

async function fetchTexture(id) {
  const f = await files(id);
  let n = 0;
  for (const m of TEX_MAPS) {
    const jpg = f[m]?.['2k']?.jpg;
    if (jpg) n += await download(jpg.url, join(OUT, id, `${id}_${m}_2k.jpg`));
  }
  return n;
}

async function fetchHdri(id) {
  const f = await files(id);
  return download(f.hdri['2k'].hdr.url, join(OUT, id, `${id}_2k.hdr`));
}

const only = new Set(process.argv.slice(2));
const want = (id) => !only.size || only.has(id);
let total = 0;
for (const [list, fn] of [[HDRIS, fetchHdri], [TEXTURES, fetchTexture], [MODELS, fetchModel]]) {
  for (const id of list.filter(want)) {
    const n = await fn(id);
    total += n;
    console.log(`${id.padEnd(26)} ${(n / 1048576).toFixed(1)} MB`);
  }
}
console.log(`done, ${(total / 1048576).toFixed(1)} MB downloaded`);
