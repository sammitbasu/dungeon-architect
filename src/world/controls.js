// Movement rules for the player in the exterior, as pure functions: which way the keys point,
// how stamina drains and recovers, collision with trunks and rocks, and where the ground is.

import { terrainHeight, pathX, pathHeight, GATE, WATER_LEVEL } from './terrain.js';

export const SPEED = { walk: 3.2, sprint: 6 };
export const STAMINA = { max: 100, drain: 18, regen: 25, delay: 0.8, recover: 25 };

// Camera-relative movement. yaw 0 looks down -z; the result is unit length or zero.
export function moveVector(keys, yaw) {
  const f = (keys.forward ? 1 : 0) - (keys.back ? 1 : 0);
  const s = (keys.right ? 1 : 0) - (keys.left ? 1 : 0);
  if (!f && !s) return { x: 0, z: 0 };
  const sin = Math.sin(yaw);
  const cos = Math.cos(yaw);
  const x = -sin * f + cos * s;
  const z = -cos * f - sin * s;
  const len = Math.hypot(x, z);
  return { x: x / len, z: z / len };
}

export function newStamina() {
  return { value: STAMINA.max, rest: 0, exhausted: false };
}

// Sprinting drains; after a short pause it comes back. Running dry leaves you winded until it
// has recovered a quarter.
export function staminaStep(state, { sprint, moving }, dt) {
  let { value, rest, exhausted } = state;
  if (sprint && moving && !exhausted) {
    value -= STAMINA.drain * dt;
    rest = 0;
  } else {
    const before = rest;
    rest += dt;
    const regenFor = Math.max(0, rest - Math.max(before, STAMINA.delay));
    value += STAMINA.regen * Math.min(dt, regenFor);
  }
  value = Math.min(STAMINA.max, Math.max(0, value));
  if (value <= 0) exhausted = true;
  else if (exhausted && value >= STAMINA.recover) exhausted = false;
  return { value, rest, exhausted };
}

// Pushes a body of radius r out of every circle it overlaps.
export function pushOut(x, z, r, circles) {
  for (const c of circles) {
    const dx = x - c.x;
    const dz = z - c.z;
    const min = r + c.r;
    const d2 = dx * dx + dz * dz;
    if (d2 >= min * min) continue;
    const d = Math.sqrt(d2);
    if (d < 1e-6) {
      x = c.x + min;
      continue;
    }
    x = c.x + (dx / d) * min;
    z = c.z + (dz / d) * min;
  }
  return { x, z };
}

// The Monolith from the outside: a landing at the waterline, a corridor through the notched plinth
// to the door, and the rest of the plinth as a wall.
const FLOOR = pathHeight(GATE.z);
const LANDING = { x0: GATE.x - 15, x1: GATE.x + 15, z0: GATE.z - 2, z1: GATE.z + 14 };
// the floor between the gate pillars, up to the foot of the plinth block inside the recess
const CORRIDOR = { x0: GATE.x - 6.5, x1: GATE.x + 6.5, z0: GATE.z - 10, z1: GATE.z - 2 };
const BLOCK = { x0: GATE.x - 75, x1: GATE.x + 81, z0: GATE.z - 80, z1: GATE.z - 2 };
const inRect = (r, x, z) => x >= r.x0 && x <= r.x1 && z >= r.z0 && z <= r.z1;

export function groundAt(x, z) {
  if (inRect(LANDING, x, z) || inRect(CORRIDOR, x, z)) return Math.max(FLOOR, terrainHeight(x, z));
  return terrainHeight(x, z);
}

export function walkable(x, z) {
  if (inRect(CORRIDOR, x, z) || inRect(LANDING, x, z)) return true;
  if (inRect(BLOCK, x, z)) return false;
  if (z > 95 || z < GATE.z - 10) return false;
  if (Math.abs(x - pathX(z)) > 115) return false;
  return terrainHeight(x, z) >= WATER_LEVEL - 0.35;
}
