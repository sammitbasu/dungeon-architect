import { describe, it, expect } from 'vitest';
import { createSim } from '../src/core/sim.js';
import { TRAPS, HEROES, endlessWave, ENDLESS_WAVE_BONUS } from '../src/core/defs.js';

const MAP = ['#########', '#S.....T#', '#.#####.#', '#.......#', '#########'];
const level = (over) => ({
  name: 't',
  gold: 1000,
  traps: ['spike', 'slime', 'arrow', 'pit', 'blade', 'decoy'],
  waves: [['knight']],
  map: MAP,
  ...over,
});
function run(sim, seconds, dt = 1 / 60) {
  for (let t = 0; t < seconds; t += dt) {
    sim.update(dt);
    if (sim.phase !== 'raid') break;
  }
}

describe('new heroes and traps', () => {
  it('mages ignore slime', () => {
    const sim = createSim(level({ waves: [['mage']] }));
    sim.place('slime', 2, 1);
    sim.startRaid();
    run(sim, 1);
    expect(sim.heroes[0].slowT).toBe(0);
    expect(sim.memory.size).toBe(0);
  });

  it('mages float over an open trapdoor', () => {
    const sim = createSim(level({ waves: [['mage']] }));
    sim.place('pit', 2, 1);
    sim.startRaid();
    run(sim, 0.35);
    sim.fire(2, 1);
    run(sim, 0.6);
    expect(sim.heroes[0].state).toBe('walk');
  });

  it('the blade hits its tile and its neighbours', () => {
    const sim = createSim(level());
    sim.place('blade', 3, 1);
    sim.startRaid();
    run(sim, 0.7); // knight around x=2, next to the blade
    expect(sim.fire(3, 1)).toBe(true);
    expect(sim.heroes[0].hp).toBe(HEROES.knight.hp - TRAPS.blade.dmg);
  });

  it('clerics heal other heroes nearby', () => {
    const sim = createSim(level({ waves: [['knight', 'cleric']] }));
    sim.startRaid();
    run(sim, 2);
    const knight = sim.heroes[0];
    knight.hp = 50;
    run(sim, 1);
    expect(knight.hp).toBeGreaterThan(50);
  });

  it('heroes detour to an unlearned decoy, then forget about it', () => {
    const sim = createSim(level());
    sim.place('decoy', 1, 3); // on the lower road
    sim.startRaid();
    const ys = [];
    for (let i = 0; i < 400 && sim.phase === 'raid'; i++) {
      sim.update(1 / 60);
      ys.push(sim.heroes[0]?.y ?? 0);
    }
    expect(Math.max(...ys)).toBeGreaterThanOrEqual(3);
    expect(sim.events.some((e) => e.type === 'decoy')).toBe(true);
    expect(sim.memory.has(sim.traps[0].id)).toBe(true);
  });

  it('endless never ends, scales waves and pays a bonus', () => {
    const sim = createSim(level({ endless: true, waves: undefined }));
    expect(sim.waveCount).toBe(Infinity);
    expect(endlessWave(0)).toEqual(['knight']);
    expect(endlessWave(10).length).toBe(6);
    sim.place('pit', 2, 1);
    const gold = sim.gold;
    sim.startRaid();
    run(sim, 0.5);
    sim.fire(2, 1);
    run(sim, 1);
    expect(sim.phase).toBe('build');
    expect(sim.kills).toBe(1);
    expect(sim.gold).toBe(gold + HEROES.knight.loot + ENDLESS_WAVE_BONUS);
  });
});

describe('damage pass and route preview', () => {
  it('slime burns as well as slowing', () => {
    const sim = createSim(level());
    sim.place('slime', 2, 1);
    sim.startRaid();
    run(sim, 1);
    expect(sim.heroes[0].hp).toBe(HEROES.knight.hp - TRAPS.slime.dmg);
    expect(sim.heroes[0].slowT).toBeGreaterThan(0);
  });

  it('previews the road from the entrance to the treasure', () => {
    const sim = createSim(level());
    const p = sim.previewPath();
    expect(p.at(-1)).toEqual({ x: 7, y: 1 });
    expect(p).toHaveLength(6);
  });

  it('the preview detours through an unlearned decoy', () => {
    const sim = createSim(level());
    sim.place('decoy', 1, 3);
    const p = sim.previewPath();
    expect(p.some((t) => t.x === 1 && t.y === 3)).toBe(true);
    expect(p.at(-1)).toEqual({ x: 7, y: 1 });
  });
});
