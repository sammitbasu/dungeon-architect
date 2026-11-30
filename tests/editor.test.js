import { describe, it, expect } from 'vitest';
import { encode, decode, validate, draftToLevel } from '../src/ui/editor.js';
import { createSim } from '../src/core/sim.js';

const draft = () => ({
  name: 'Test',
  cells: ['#######', '#S...T#', '#######'].map((r) => r.split('')),
  gold: 300,
  traps: ['spike', 'blade'],
  waves: [['knight', 'mage']],
});

describe('custom dungeons', () => {
  it('a valid draft plays as a level', () => {
    expect(validate(draft())).toBeNull();
    const sim = createSim(draftToLevel(draft()));
    expect(sim.place('blade', 3, 1)).toBe(true);
    expect(sim.place('pit', 2, 1)).toBe(false); // not allowed in this dungeon
  });

  it('flags missing or unreachable treasure and empty waves', () => {
    const d = draft();
    d.cells[1][5] = '.';
    expect(validate(d)).toMatch(/Treasure/);
    const blocked = draft();
    blocked.cells[1][3] = '#';
    expect(validate(blocked)).toMatch(/reach/);
    const empty = draft();
    empty.waves = [[]];
    expect(validate(empty)).toMatch(/wave/);
  });

  it('share codes round-trip', () => {
    expect(decode(encode(draft()))).toEqual(draft());
  });

  it('rejects malformed codes and strips unknown heroes and traps', () => {
    expect(() => decode('not base64 !!')).toThrow();
    const sneaky = btoa(JSON.stringify({ v: 1, n: 'x', m: ['#####', '#S.T#', '#####'], g: 99999, t: ['spike', 'nuke'], w: [['knight', 'dragon']] }));
    const d = decode(sneaky);
    expect(d.traps).toEqual(['spike']);
    expect(d.waves).toEqual([['knight']]);
    expect(d.gold).toBe(2000);
    const badMap = btoa(JSON.stringify({ v: 1, m: ['#####', '#S<T#', '#####'] }));
    expect(() => decode(badMap)).toThrow();
  });
});
