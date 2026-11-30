// Tunable numbers for traps and heroes. First balance pass — tweak freely.

export const TRAPS = {
  spike: {
    name: 'Spikes',
    cost: 30,
    mount: 'floor',
    mode: 'passive',
    dmg: 30,
    rearm: 1.5,
    desc: 'Stabs anyone who steps on it. Re-arms after a moment.',
  },
  slime: {
    name: 'Slime',
    cost: 20,
    mount: 'floor',
    mode: 'passive',
    slow: 0.45,
    slowTime: 3,
    desc: 'Sticky floor. Heroes crawl at half speed for a few seconds.',
  },
  arrow: {
    name: 'Arrow Wall',
    cost: 50,
    mount: 'wall',
    mode: 'active',
    dmg: 40,
    cooldown: 3,
    range: 8,
    desc: 'Mount on a wall. Click during a raid to shoot down the corridor.',
  },
  pit: {
    name: 'Trapdoor',
    cost: 80,
    mount: 'floor',
    mode: 'active',
    cooldown: 12,
    open: 0.8,
    desc: 'Click to drop the floor. Instant kill — if your timing is right. Mages float over it.',
  },
  blade: {
    name: 'Blade',
    cost: 70,
    mount: 'floor',
    mode: 'active',
    dmg: 45,
    cooldown: 6,
    desc: 'Click to spin. Hits its tile and the four around it.',
  },
  decoy: {
    name: 'Decoy Chest',
    cost: 40,
    mount: 'floor',
    mode: 'passive',
    lootTime: 1.5,
    desc: 'Heroes who fall for it detour to loot it and stand still. Once they learn it, they ignore it.',
  },
};

export const TRAP_ORDER = ['spike', 'slime', 'arrow', 'pit', 'blade', 'decoy'];

export const HEROES = {
  knight: {
    name: 'Knight',
    hp: 150,
    speed: 1.6,
    loot: 120,
    disarms: 0,
    color: 0x9fb4c8,
  },
  rogue: {
    name: 'Rogue',
    hp: 90,
    speed: 2.6,
    loot: 100,
    disarms: 2,
    color: 0x6bbf59,
  },
  mage: {
    name: 'Mage',
    hp: 70,
    speed: 2.2,
    loot: 110,
    disarms: 0,
    slimeImmune: true,
    floats: true,
    color: 0x7a5cff,
  },
  cleric: {
    name: 'Cleric',
    hp: 120,
    speed: 1.5,
    loot: 130,
    disarms: 0,
    heal: 10, // hp per second to other heroes nearby
    healRange: 3,
    color: 0xf2e6c8,
  },
};

export const HERO_ORDER = ['knight', 'rogue', 'mage', 'cleric'];

export const LEARN_COST = 25; // extra path cost of a remembered trap tile
export const LEARN_LINE_COST = 8; // extra path cost of a tile in a remembered arrow's line
export const DISARM_TIME = 1; // seconds a rogue spends disarming
export const SPAWN_GAP = 1.1; // seconds between heroes of the same wave

// Endless mode: wave n (0-based) composition and hero HP scale.
export function endlessWave(n) {
  const pool = ['knight', 'rogue'];
  if (n >= 2) pool.push('mage');
  if (n >= 4) pool.push('cleric');
  const count = Math.min(6, 1 + Math.floor(n / 2));
  const wave = [];
  for (let i = 0; i < count; i++) wave.push(pool[(n * 3 + i * 5) % pool.length]);
  return wave;
}
export const endlessHpScale = (n) => 1 + n * 0.12;
export const ENDLESS_WAVE_BONUS = 60; // gold after each survived endless wave
