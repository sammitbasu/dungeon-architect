import { describe, it, expect } from 'vitest';
import { createSim } from '../src/core/sim.js';
import { TRAPS, HEROES } from '../src/core/defs.js';

// Straight corridor with a parallel detour underneath.
const LEVEL = {
  name: 'test',
  gold: 500,
  traps: ['spike', 'arrow', 'slime', 'pit'],
  waves: [['knight'], ['knight']],
  map: [
    '#########',
    '#S.....T#',
    '#.#####.#',
    '#.......#',
    '#########',
  ],
};

const level = (over) => ({ ...LEVEL, ...over });

function run(sim, seconds, dt = 1 / 60) {
  for (let t = 0; t < seconds; t += dt) {
    sim.update(dt);
    if (sim.phase !== 'raid') break;
  }
}

describe('placing and selling', () => {
  it('refuses invalid tiles and keeps the gold', () => {
    const sim = createSim(LEVEL);
    expect(sim.place('spike', 0, 0)).toBe(false); // wall
    expect(sim.place('spike', 1, 1)).toBe(false); // entrance
    expect(sim.place('spike', 7, 1)).toBe(false); // treasure
    expect(sim.place('arrow', 3, 1)).toBe(false); // floor for a wall trap
    expect(sim.place('spike', 3, 1)).toBe(true);
    expect(sim.place('slime', 3, 1)).toBe(false); // occupied
    expect(sim.gold).toBe(500 - TRAPS.spike.cost);
  });

  it('refuses when gold is short or the trap is locked', () => {
    const poor = createSim(level({ gold: 10 }));
    expect(poor.place('spike', 3, 1)).toBe(false);
    const locked = createSim(level({ traps: ['spike'] }));
    expect(locked.place('pit', 3, 1)).toBe(false);
  });

  it('sells for a full refund, only while building', () => {
    const sim = createSim(LEVEL);
    sim.place('spike', 3, 1);
    expect(sim.sell(3, 1)).toBe(true);
    expect(sim.gold).toBe(500);
    sim.place('spike', 3, 1);
    sim.startRaid();
    expect(sim.sell(3, 1)).toBe(false);
  });

  it('a fresh sim is a full reset', () => {
    const a = createSim(LEVEL);
    a.place('spike', 3, 1);
    a.startRaid();
    run(a, 3);
    const b = createSim(LEVEL);
    expect(b.gold).toBe(500);
    expect(b.traps).toHaveLength(0);
    expect(b.memory.size).toBe(0);
    expect(b.phase).toBe('build');
  });
});

describe('raid', () => {
  it('spikes hurt and the heroes learn them', () => {
    const sim = createSim(LEVEL);
    sim.place('spike', 3, 1);
    sim.startRaid();
    run(sim, 2);
    const knight = sim.heroes[0];
    expect(knight.hp).toBe(HEROES.knight.hp - TRAPS.spike.dmg);
    expect(sim.memory.has(sim.traps[0].id)).toBe(true);
    expect(sim.events.some((e) => e.type === 'learn')).toBe(true);
  });

  it('a hero that reaches the treasure means a loss', () => {
    const sim = createSim(LEVEL);
    sim.startRaid();
    run(sim, 20);
    expect(sim.phase).toBe('lost');
  });

  it('firing is refused while building or on cooldown', () => {
    const sim = createSim(LEVEL);
    sim.place('pit', 3, 1);
    expect(sim.fire(3, 1)).toBe(false);
    sim.startRaid();
    expect(sim.fire(3, 1)).toBe(true);
    expect(sim.fire(3, 1)).toBe(false);
    expect(sim.fire(4, 1)).toBe(false); // empty tile
  });

  it('an open trapdoor kills, pays loot and moves to the next wave', () => {
    const sim = createSim(LEVEL);
    sim.place('pit', 2, 1);
    const goldAfterBuild = sim.gold;
    sim.startRaid();
    // Knight walks from x=1 to x=2 in 1/1.6 s; open the pit as they arrive.
    run(sim, 0.5);
    sim.fire(2, 1);
    run(sim, 1);
    expect(sim.heroes[0].state).toBe('dead');
    expect(sim.phase).toBe('build');
    expect(sim.waveIndex).toBe(1);
    expect(sim.gold).toBe(goldAfterBuild + HEROES.knight.loot);
  });

  it('heroes route around a trap they remember', () => {
    const sim = createSim(LEVEL);
    sim.place('pit', 2, 1);
    sim.startRaid();
    run(sim, 0.5);
    sim.fire(2, 1);
    run(sim, 1);
    // Wave 2: the knight remembers the pit and takes the lower corridor.
    sim.startRaid();
    run(sim, 1);
    expect(sim.heroes[0].y).toBeGreaterThan(1);
  });

  it('a rogue disarms a passive trap it remembers', () => {
    const sim = createSim(level({ waves: [['rogue']] }));
    // Block the lower corridor so the rogue must cross the remembered spikes.
    sim.place('spike', 3, 1);
    sim.memory.add(sim.traps[0].id);
    sim.place('spike', 1, 3);
    sim.memory.add(sim.traps[1].id);
    sim.startRaid();
    run(sim, 3);
    expect(sim.events.some((e) => e.type === 'disarm')).toBe(true);
  });

  it('when one hero dies as another escapes, the loss wins', () => {
    const sim = createSim(level({ waves: [['rogue', 'knight']] }));
    sim.startRaid();
    run(sim, 30);
    expect(sim.phase).toBe('lost');
  });

  it('arrow walls hit every hero in their line', () => {
    const sim = createSim(LEVEL);
    expect(sim.place('arrow', 0, 1)).toBe(true); // shoots east along row 1
    sim.startRaid();
    run(sim, 0.8);
    sim.fire(0, 1);
    expect(sim.heroes[0].hp).toBe(HEROES.knight.hp - TRAPS.arrow.dmg);
  });
});
