// Handcrafted levels. Legend: '#' wall, '.' floor, 'S' entrance, 'T' your treasure.
// waves: each entry is the list of heroes that enter in that wave.

export const LEVELS = [
  {
    name: 'The Front Door',
    intro: 'A knight wants your gold. Line the hall with spikes, then fire the arrow walls as they pass.',
    gold: 200,
    traps: ['spike', 'arrow', 'slime'],
    waves: [['knight'], ['knight']],
    map: [
      '###############',
      '#S............#',
      '#############.#',
      '#.............#',
      '#.#############',
      '#............T#',
      '###############',
    ],
  },
  {
    name: 'Two Roads',
    intro: 'Heroes remember what hurt them and take the other road. A rogue can disarm traps it remembers. Trapdoors kill anything — time them.',
    gold: 220,
    traps: ['spike', 'arrow', 'slime', 'pit'],
    waves: [['knight'], ['rogue'], ['knight', 'rogue']],
    map: [
      '###############',
      '#S............#',
      '#.#####.#####.#',
      '#.#####.#####.#',
      '#.............#',
      '#######.#######',
      '#######T#######',
      '###############',
    ],
  },
  {
    name: 'The Vault',
    intro: 'The whole guild is coming. Keep moving your traps — anything they remember, they avoid.',
    gold: 260,
    traps: ['spike', 'arrow', 'slime', 'pit'],
    waves: [['rogue', 'rogue'], ['knight', 'knight'], ['knight', 'rogue', 'rogue']],
    map: [
      '#################',
      '#S..............#',
      '#.######.######.#',
      '#.######.######.#',
      '#...............#',
      '#.######.######.#',
      '#.######.######.#',
      '#.......T.......#',
      '#################',
    ],
  },
];
