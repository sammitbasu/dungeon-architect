// Tunable numbers for traps and heroes. Second balance pass: traps hit much harder.

export const TRAPS = {
  spike: {
    name: 'Spikes',
    cost: 30,
    mount: 'floor',
    mode: 'passive',
    dmg: 50,
    rearm: 1.5,
    area: '1 tile',
    desc: 'Stabs anyone who steps on it. Re-arms after a moment.',
  },
  slime: {
    name: 'Slime',
    cost: 20,
    mount: 'floor',
    mode: 'passive',
    dmg: 10,
    slow: 0.45,
    slowTime: 3,
    area: '1 tile',
    desc: 'Acid slime. Burns a little and slows heroes to half speed for 3 seconds.',
  },
  arrow: {
    name: 'Arrow Wall',
    cost: 50,
    mount: 'wall',
    mode: 'active',
    dmg: 65,
    cooldown: 3,
    range: 8,
    area: 'corridor, 8 tiles',
    desc: 'Mount on a wall. Click during a raid to shoot down the corridor.',
  },
  pit: {
    name: 'Trapdoor',
    cost: 80,
    mount: 'floor',
    mode: 'active',
    cooldown: 12,
    open: 0.8,
    kills: true,
    area: '1 tile',
    desc: 'Click to drop the floor. Instant kill — if your timing is right. Mages float over it.',
  },
  blade: {
    name: 'Blade',
    cost: 70,
    mount: 'floor',
    mode: 'active',
    dmg: 80,
    cooldown: 6,
    area: '5 tiles (+ shape)',
    desc: 'Click to spin. Hits its tile and the four around it.',
  },
  decoy: {
    name: 'Decoy Chest',
    cost: 40,
    mount: 'floor',
    mode: 'passive',
    lootTime: 1.5,
    area: 'lures heroes',
    desc: 'Heroes who fall for it detour to loot it and stand still. Once they learn it, they ignore it.',
  },
};

export const TRAP_ORDER = ['spike', 'slime', 'arrow', 'pit', 'blade', 'decoy'];

// Short damage label for buttons and the guide: "50 dmg", "KILL", "lure".
export function dmgLabel(type) {
  const t = TRAPS[type];
  if (t.kills) return 'KILL';
  if (t.dmg) return `${t.dmg} dmg`;
  return 'lure';
}

// Seconds before the trap can hurt again (re-arm for passive traps, cooldown for active ones).
export const reloadOf = (type) => TRAPS[type].cooldown ?? TRAPS[type].rearm ?? 0;

export const HEROES = {
  knight: {
    name: 'Knight',
    hp: 150,
    speed: 1.6,
    loot: 120,
    disarms: 0,
    color: 0x9fb4c8,
    ability: 'Heavy armour. Slow but takes a beating.',
    tip: 'Trapdoors kill outright. Slime keeps it in your arrow lines longer.',
  },
  rogue: {
    name: 'Rogue',
    hp: 90,
    speed: 2.6,
    loot: 100,
    disarms: 2,
    color: 0x6bbf59,
    ability: 'Fast. Disarms up to 2 floor traps it remembers.',
    tip: "Active traps can't be disarmed. Move remembered floor traps.",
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
    ability: 'Ignores slime and floats over trapdoors.',
    tip: 'Fragile: one Blade or two Spikes finish it.',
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
    ability: 'Heals heroes within 3 tiles, 10 HP per second.',
    tip: 'Kill it first, or every other hero keeps healing.',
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
export const endlessHpScale = (n) => 1 + n * 0.16;
export const ENDLESS_WAVE_BONUS = 60; // gold after each survived endless wave
