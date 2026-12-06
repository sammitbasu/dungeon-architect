// Convert Poly Haven (CC0) texture maps to WebP for the game: diffuse, normal (GL) and ARM
// (AO, roughness, metalness packed). Usage: node scripts/textures.mjs [size=1024]
import sharp from 'sharp';
import { mkdirSync } from 'node:fs';

const SRC = 'assets-src/polyhaven';
const OUT = 'public/world/textures';
const size = Number(process.argv[2] || 1024);
const SETS = ['forest_floor', 'forest_leaves_02', 'mossy_rock', 'rock_wall_08', 'cliff_side', 'concrete_wall_008', 'rough_concrete', 'precast_concrete_wall'];
const MAPS = { Diffuse: 'diff', nor_gl: 'nor', arm: 'arm' };

mkdirSync(OUT, { recursive: true });
for (const set of SETS) {
  for (const [src, short] of Object.entries(MAPS)) {
    const info = await sharp(`${SRC}/${set}/${set}_${src}_2k.jpg`)
      .resize(size, size)
      .webp({ quality: short === 'nor' ? 90 : 82 })
      .toFile(`${OUT}/${set}_${short}.webp`);
    console.log(`${set}_${short}.webp ${(info.size / 1024).toFixed(0)} KB`);
  }
}
