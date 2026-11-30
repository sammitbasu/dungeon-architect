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
    desc: 'Click to drop the floor. Instant kill — if your timing is right.',
  },
};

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
};

export const LEARN_COST = 25; // extra path cost of a remembered trap tile
export const LEARN_LINE_COST = 8; // extra path cost of a tile in a remembered arrow's line
export const DISARM_TIME = 1; // seconds a rogue spends disarming
export const SPAWN_GAP = 1.6; // seconds between heroes of the same wave
