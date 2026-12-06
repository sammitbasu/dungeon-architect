// The shape of the land, as pure functions (no three.js), so the world, the player and the tests
// all agree on it. The player walks a winding path from the Ashwood (z = 0) north to the
// Monolith's gate (z = -420): forest, a low ridge where the gorge comes into view, a long
// descent, then a causeway across the flooded gorge floor to the gate.

export const START = { x: 0, z: 0 };
export const GATE = { x: 0, z: -420 };

// Landmarks along the path, as z values.
export const ZONES = {
  forestEnd: -205, // last trees beside the path
  ridge: -222, // the overlook: first full view of the Monolith
  descentStart: -240,
  descentEnd: -335,
  gorgeFloor: -380,
};

export const WATER_LEVEL = -21.6;

// Story places beside the path (dx: metres to the side). Trees and undergrowth keep clear.
export const LANDMARKS = {
  camp: { z: -122, dx: 6.5, clear: 7 },
  stones: [
    { id: 'architects', z: -46, dx: 6, clear: 3 },
    { id: 'maren', z: -168, dx: -6, clear: 3 },
    { id: 'heart', z: -296, dx: 5, clear: 3 },
  ],
};

export function landmarkClear(x, z) {
  const all = [LANDMARKS.camp, ...LANDMARKS.stones];
  return all.every((l) => Math.hypot(x - (pathX(l.z) + l.dx), z - l.z) > l.clear);
}
const FLOOR = -21;

// Path height keys (z, h), interpolated with a cosine ease so slopes stay walkable.
const KEYS = [
  [80, 1.5],
  [0, 0],
  [-70, 1.8],
  [-140, 0.4],
  [-195, 3.2],
  [ZONES.ridge, 4],
  [ZONES.descentStart, 3.4],
  [ZONES.descentEnd, FLOOR],
  [-700, FLOOR],
];

export function pathHeight(z) {
  if (z >= KEYS[0][0]) return KEYS[0][1];
  for (let i = 0; i < KEYS.length - 1; i++) {
    const [z0, h0] = KEYS[i];
    const [z1, h1] = KEYS[i + 1];
    if (z <= z0 && z >= z1) {
      const t = (z0 - z) / (z0 - z1);
      return h0 + (h1 - h0) * (0.5 - 0.5 * Math.cos(Math.PI * t));
    }
  }
  return KEYS[KEYS.length - 1][1];
}

// The path winds gently and is straight where it meets the spawn and the gate.
export function pathX(z) {
  const t = Math.min(1, Math.max(0, (START.z - z) / (START.z - GATE.z)));
  const env = Math.sin(Math.PI * t);
  return START.x + (GATE.x - START.x) * t + env * (16 * Math.sin(2.6 * Math.PI * t + 0.5) + 5 * Math.sin(7.1 * Math.PI * t));
}

// Horizontal distance from (x, z) to the walkable path (start and gate ends are rounded).
export function distToPath(x, z) {
  if (z > START.z) return Math.hypot(x - START.x, z - START.z);
  if (z < GATE.z) return Math.hypot(x - GATE.x, z - GATE.z);
  return Math.abs(x - pathX(z));
}

// ---- deterministic value noise ----
function hash2(ix, iz) {
  let h = Math.imul(ix | 0, 374761393) ^ Math.imul(iz | 0, 668265263);
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}

function vnoise(x, z) {
  const ix = Math.floor(x);
  const iz = Math.floor(z);
  const fx = x - ix;
  const fz = z - iz;
  const ux = fx * fx * (3 - 2 * fx);
  const uz = fz * fz * (3 - 2 * fz);
  const a = hash2(ix, iz);
  const b = hash2(ix + 1, iz);
  const c = hash2(ix, iz + 1);
  const d = hash2(ix + 1, iz + 1);
  return a + (b - a) * ux + (c - a) * uz + (a - b - c + d) * ux * uz;
}

// Fractal noise in [0, 1).
export function fbm(x, z, octaves = 4) {
  let sum = 0;
  let amp = 0.5;
  let norm = 0;
  for (let i = 0; i < octaves; i++) {
    sum += vnoise(x, z) * amp;
    norm += amp;
    x = x * 2.03 + 17.1;
    z = z * 2.03 - 9.7;
    amp *= 0.5;
  }
  return sum / norm;
}

function smooth(e0, e1, v) {
  const t = Math.min(1, Math.max(0, (v - e0) / (e1 - e0)));
  return t * t * (3 - 2 * t);
}

// How far (0..1) a point is into the gorge, along z.
export function gorgeAmount(z) {
  return 1 - smooth(ZONES.descentEnd - 10, ZONES.descentStart + 15, z);
}
const gorgeRaw = gorgeAmount;

// Half-width of the gorge floor at z: narrow where the path drops in, wide around the Monolith,
// closing again far behind it.
export function gorgeHalfWidth(z) {
  const open = 18 + 112 * (1 - smooth(-370, ZONES.descentStart, z));
  return open * (1 - 0.8 * smooth(-560, -690, z));
}

// The forested plateau: rolling ground that rises away from the path.
function plateau(x, z, d) {
  const hills = fbm(x * 0.012, z * 0.012) * 16 - 4;
  const bumps = fbm(x * 0.08 + 31, z * 0.08 - 7, 3) * 1.6;
  const rise = smooth(3, 45, d) * (hills + d * 0.06);
  return pathHeight(Math.max(z, ZONES.descentStart)) + rise + smooth(2.5, 8, d) * bumps;
}

export function terrainHeight(x, z) {
  const d = distToPath(x, z);
  const g = gorgeRaw(z);
  const top = plateau(x, z, d);
  if (g <= 0) return blendPath(top, z, d);

  // Gorge: the cut floor between rock walls. The walls climb back to the plateau and beyond.
  const w = gorgeHalfWidth(z);
  const pz = pathHeight(z);
  const off = Math.abs(x - pathX(z));
  const floorNoise = (fbm(x * 0.05 + 3, z * 0.05 + 11, 3) - 0.5) * 2.4;
  const floor = pz - 1.1 + floorNoise;
  const wall = smooth(w, w + 26, off);
  const cliffTop = Math.max(top, pathHeight(ZONES.descentStart)) + 6 + fbm(x * 0.02, z * 0.02) * 30 * wall;
  let h = floor + (cliffTop - floor) * wall;
  // Mix back into the plateau where the gorge begins.
  h = top + (h - top) * g;
  return blendPath(h, z, d);
}

// The path itself is flat across (a causeway above the water in the gorge).
function blendPath(h, z, d) {
  const k = smooth(2.2, 6.5, d);
  return pathHeight(z) + (h - pathHeight(z)) * k;
}

// Simple seeded RNG (mulberry32).
export function rng(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// Places things on a jittered grid, clumped by noise, never within `avoid` metres of the path.
// area: { x0, x1, z0, z1 }; density: items per square metre.
export function scatter(seed, area, density, avoid = 3) {
  const r = rng(seed);
  const cell = 1 / Math.sqrt(density);
  const out = [];
  for (let z = area.z0; z < area.z1; z += cell) {
    for (let x = area.x0; x < area.x1; x += cell) {
      const px = x + r() * cell;
      const pz = z + r() * cell;
      const rot = r() * Math.PI * 2;
      const scale = 0.75 + r() * 0.5;
      const kind = r();
      const keep = r();
      if (px >= area.x1 || pz >= area.z1) continue;
      if (distToPath(px, pz) < avoid) continue;
      // Clumping: thin out where the noise is low, so stands and clearings form.
      if (keep > 0.35 + fbm(px * 0.03 + seed, pz * 0.03) * 0.9) continue;
      out.push({ x: px, z: pz, rot, scale, kind });
    }
  }
  return out;
}
