import { describe, it, expect } from 'vitest';
import { moveVector, staminaStep, newStamina, pushOut, groundAt, walkable, STAMINA } from '../src/world/controls.js';
import { pathX, pathHeight, GATE, WATER_LEVEL } from '../src/world/terrain.js';

const keys = (o = {}) => ({ forward: false, back: false, left: false, right: false, ...o });

describe('moveVector', () => {
  it('is zero with no keys and when opposite keys cancel', () => {
    expect(moveVector(keys(), 0)).toEqual({ x: 0, z: 0 });
    const v = moveVector(keys({ forward: true, back: true }), 0);
    expect(Math.hypot(v.x, v.z)).toBe(0);
  });

  it('forward at yaw 0 is -z (into the screen)', () => {
    const v = moveVector(keys({ forward: true }), 0);
    expect(v.x).toBeCloseTo(0);
    expect(v.z).toBeCloseTo(-1);
  });

  it('right at yaw 0 is +x, and diagonals are unit length', () => {
    expect(moveVector(keys({ right: true }), 0).x).toBeCloseTo(1);
    const d = moveVector(keys({ forward: true, right: true }), 0.7);
    expect(Math.hypot(d.x, d.z)).toBeCloseTo(1);
  });

  it('turns with the camera', () => {
    const v = moveVector(keys({ forward: true }), Math.PI / 2);
    expect(v.x).toBeCloseTo(-1);
    expect(v.z).toBeCloseTo(0);
  });
});

describe('staminaStep', () => {
  it('drains while sprinting and moving', () => {
    const s = staminaStep(newStamina(), { sprint: true, moving: true }, 1);
    expect(s.value).toBeCloseTo(100 - STAMINA.drain);
  });

  it('does not drain when sprint is held standing still', () => {
    const s = staminaStep(newStamina(), { sprint: true, moving: false }, 1);
    expect(s.value).toBe(100);
  });

  it('waits before regenerating, then regenerates', () => {
    let s = { ...newStamina(), value: 50 };
    s = staminaStep(s, { sprint: true, moving: true }, 0.1);
    const after = s.value;
    s = staminaStep(s, { sprint: false, moving: true }, 0.5);
    expect(s.value).toBeCloseTo(after); // still inside the 0.8 s pause
    s = staminaStep(s, { sprint: false, moving: true }, 0.5);
    expect(s.value).toBeGreaterThan(after);
  });

  it('clamps to 0..100 and is exhausted at 0 until it recovers', () => {
    let s = staminaStep(newStamina(), { sprint: true, moving: true }, 60);
    expect(s.value).toBe(0);
    expect(s.exhausted).toBe(true);
    s = staminaStep(s, { sprint: false, moving: false }, 60);
    expect(s.value).toBe(100);
    expect(s.exhausted).toBe(false);
  });
});

describe('pushOut', () => {
  it('moves a point out of an overlapping circle', () => {
    const p = pushOut(0.2, 0, 0.4, [{ x: 0, z: 0, r: 0.5 }]);
    expect(Math.hypot(p.x, p.z)).toBeCloseTo(0.9);
  });
  it('leaves a clear point alone', () => {
    expect(pushOut(3, 3, 0.4, [{ x: 0, z: 0, r: 0.5 }])).toEqual({ x: 3, z: 3 });
  });
});

describe('where the player can walk', () => {
  it('the path is walkable all the way to the gate', () => {
    for (let z = 0; z >= GATE.z; z -= 5) expect(walkable(pathX(z), z)).toBe(true);
  });

  it('stands on the path height', () => {
    expect(groundAt(pathX(-100), -100)).toBeCloseTo(pathHeight(-100), 1);
  });

  it('deep water in the gorge is not walkable', () => {
    let found = false;
    for (let x = 30; x < 120; x += 3) {
      if (groundAt(x, -380) < WATER_LEVEL - 0.6) {
        expect(walkable(x, -380)).toBe(false);
        found = true;
      }
    }
    expect(found).toBe(true);
  });

  it('the Monolith wall blocks, except through the gate', () => {
    expect(walkable(40, -440)).toBe(false);
    expect(walkable(GATE.x, GATE.z - 8)).toBe(true);
  });
});
