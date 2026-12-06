import { describe, it, expect } from 'vitest';
import { terrainHeight, pathX, pathHeight, distToPath, scatter, GATE, START, ZONES } from '../src/world/terrain.js';

describe('terrain', () => {
  it('is deterministic', () => {
    expect(terrainHeight(13.2, -57.9)).toBe(terrainHeight(13.2, -57.9));
    expect(terrainHeight(-80, -300)).toBe(terrainHeight(-80, -300));
  });

  it('keeps the path walkable: the centreline follows the path profile', () => {
    for (let z = START.z; z >= GATE.z + 10; z -= 7) {
      const x = pathX(z);
      expect(Math.abs(terrainHeight(x, z) - pathHeight(z))).toBeLessThan(0.5);
    }
  });

  it('the path ends at the gate and starts at the spawn', () => {
    expect(Math.abs(pathX(GATE.z) - GATE.x)).toBeLessThan(0.5);
    expect(Math.abs(pathX(START.z) - START.x)).toBeLessThan(0.5);
  });

  it('never climbs too steeply along the path (walkable slope)', () => {
    for (let z = START.z; z > GATE.z; z -= 2) {
      const dh = Math.abs(pathHeight(z - 2) - pathHeight(z));
      expect(dh / 2).toBeLessThan(0.45);
    }
  });

  it('the gorge floor sits well below the forest', () => {
    expect(pathHeight(ZONES.gorgeFloor)).toBeLessThan(pathHeight(-60) - 5);
  });
});

describe('scatter', () => {
  const area = { x0: -100, x1: 100, z0: -200, z1: 0 };

  it('never places anything on the path', () => {
    const items = scatter(5, area, 0.02, 3);
    expect(items.length).toBeGreaterThan(50);
    for (const it of items) expect(distToPath(it.x, it.z)).toBeGreaterThanOrEqual(3);
  });

  it('gives the same layout for the same seed and a different one for another', () => {
    const a = scatter(5, area, 0.02, 3);
    const b = scatter(5, area, 0.02, 3);
    const c = scatter(6, area, 0.02, 3);
    expect(a).toEqual(b);
    expect(a).not.toEqual(c);
  });

  it('density scales the count', () => {
    const lo = scatter(9, area, 0.01, 3).length;
    const hi = scatter(9, area, 0.04, 3).length;
    expect(hi).toBeGreaterThan(lo * 2.5);
  });
});
