// Compress Blender exports for the browser: meshopt geometry, WebP textures capped in size.
// Usage: node scripts/optimize-glb.mjs public/world/firs.glb [--size 1024]
// Writes the result over the input (the raw export can be re-made from Blender at any time).

import { execFileSync } from 'node:child_process';
import { renameSync, statSync } from 'node:fs';

const args = process.argv.slice(2);
const files = args.filter((a) => a.endsWith('.glb'));
const sizeAt = args.indexOf('--size');
const size = sizeAt >= 0 ? args[sizeAt + 1] : '1024';
const bin = process.platform === 'win32' ? 'npx.cmd' : 'npx';

for (const file of files) {
  const tmp = file.replace(/\.glb$/, '.opt.glb');
  const before = statSync(file).size;
  execFileSync(
    bin,
    [
      'gltf-transform', 'optimize', file, tmp,
      '--compress', 'meshopt',
      '--texture-compress', 'webp',
      '--texture-size', size,
      '--simplify', 'false',
      '--join', 'false',
      '--instance', 'false',
      '--flatten', 'false',
      '--palette', 'false',
    ],
    { stdio: 'inherit', shell: process.platform === 'win32' }
  );
  renameSync(tmp, file);
  const after = statSync(file).size;
  console.log(`${file}: ${(before / 1048576).toFixed(1)} MB -> ${(after / 1048576).toFixed(1)} MB`);
}
