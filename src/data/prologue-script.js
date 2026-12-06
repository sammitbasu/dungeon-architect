// The Prologue: The Ashwood. Wren and Rook cross the night forest to the Monolith; at the gate,
// Rook takes the Lodestone and runs; the floor opens; the Heart binds Wren as its Architect.
//
// kind: 'scene' stops the player and waits for each line; 'bark' plays while you walk.
// A walk-in beat you go around still plays once you're past it, unless it is optional.
// A line with who 'VAEL' is the Heart (shown in red); no who is the narrator.
// cue: a staged moment played after the line; before: one played before the line shows.

import { pathX, ZONES, GATE, LANDMARKS } from '../world/terrain.js';

const onPath = (z, r, dx = 0) => ({ x: pathX(z) + dx, z, r });
const stone = (id) => {
  const s = LANDMARKS.stones.find((l) => l.id === id);
  return onPath(s.z, 3.4, s.dx * 0.75); // stand a step in front of the stone
};

export const LORE = {
  architects: {
    title: 'The First Stone',
    text: 'Here the Architects walked in. Here none walked out. Cut by an older hand than any in the Ashwood, and filled with moss.',
  },
  maren: {
    title: 'The Name Beneath',
    text: 'Under the old letters, a name scratched with a knife: MAREN. Below it, fresher: SHE IS STILL INSIDE.',
  },
  heart: {
    title: 'The Split Stone',
    text: 'One half reads THE HEART IS HUNGRY. The other, in a careful hand: IT WILL CALL YOU ARCHITECT. DO NOT ANSWER.',
  },
};

export const PROLOGUE_BEATS = [
  {
    id: 'wake',
    kind: 'scene',
    at: onPath(0, 8),
    objective: 'Follow the path north, to the Monolith',
    lines: [
      { text: 'The Ashwood. Three nights’ walk from the last lit window in the world.' },
      { who: 'Rook', text: '{name}. Up. The moon won’t hold for us.' },
      { who: 'Rook', text: 'The Gilded Company pays by the ounce, and every ounce is in that tower.' },
      { who: 'Rook', text: 'Keep to the path. This wood eats the careless.' },
    ],
  },
  {
    id: 'stone-architects',
    kind: 'scene',
    trigger: 'interact',
    prompt: 'Read the stone',
    at: stone('architects'),
    lore: 'architects',
    lines: [
      { text: 'Old letters, cut deep and filled with moss.' },
      { text: 'HERE THE ARCHITECTS WALKED IN. HERE NONE WALKED OUT.' },
      { who: 'Rook', text: 'Cheerful. Keep moving.' },
    ],
  },
  {
    id: 'rumours',
    kind: 'bark',
    at: onPath(-78, 7),
    lines: [
      { who: 'Rook', text: 'They say it went up in a single night. No quarry for a hundred miles.' },
      { who: 'Rook', text: 'Three crews went in last spring. One man came out.' },
      { who: 'Rook', text: 'He wouldn’t say what he saw. Only that the walls were warm.' },
    ],
  },
  {
    id: 'camp',
    kind: 'scene',
    optional: true, // walk around it and it's simply missed
    at: onPath(LANDMARKS.camp.z, 5.5, LANDMARKS.camp.dx * 0.5),
    lines: [
      { who: 'Rook', text: 'Someone’s camp. The ashes are still warm.' },
      { who: 'Rook', text: 'No bodies. No packs. Just… left.' },
      {
        text: 'A purse lies by the bedroll, heavy with coin.',
        choices: [
          { text: 'Take it. The dead don’t spend.', set: { dread: 1 }, then: [{ who: 'Rook', text: 'That’s my partner.' }] },
          { text: 'Leave it. It isn’t ours.', set: { mercy: 1 }, then: [{ who: 'Rook', text: 'Suit yourself. More for whoever comes looking.' }] },
        ],
      },
    ],
  },
  {
    id: 'stone-maren',
    kind: 'scene',
    trigger: 'interact',
    prompt: 'Read the stone',
    at: stone('maren'),
    lore: 'maren',
    lines: [
      { text: 'A second stone. Someone has scratched a name beneath the old letters: MAREN.' },
      { text: 'Below it, fresher: SHE IS STILL INSIDE.' },
    ],
  },
  {
    id: 'reveal',
    kind: 'scene',
    cinematic: 'reveal',
    at: onPath(ZONES.ridge, 9),
    objective: 'Go down into the gorge',
    lines: [
      { text: 'The trees fall away. The gorge opens, and the Monolith stands in it.' },
      { who: 'Rook', text: '…Gods.' },
      { who: 'VAEL', text: 'Closer.' },
      { who: 'Rook', text: 'You heard that?' },
      { who: 'Rook', text: 'Wind in the stone. Come on. Down the ravine.' },
    ],
  },
  {
    id: 'stone-heart',
    kind: 'scene',
    trigger: 'interact',
    prompt: 'Read the stone',
    at: stone('heart'),
    lore: 'heart',
    lines: [
      { text: 'The last stone is split in two. On one half: THE HEART IS HUNGRY.' },
      { text: 'On the other, in a careful hand: IT WILL CALL YOU ARCHITECT. DO NOT ANSWER.' },
    ],
  },
  {
    id: 'causeway',
    kind: 'bark',
    at: onPath(-360, 7),
    requires: ['reveal'],
    objective: 'Reach the gate',
    lines: [
      { who: 'VAEL', text: 'You walk like someone who has been here before.' },
      { who: 'Rook', text: 'Don’t listen to it. Eyes on the door.' },
    ],
  },
  {
    id: 'gate',
    kind: 'scene',
    cinematic: 'gate',
    at: { x: GATE.x, z: GATE.z + 8, r: 7 },
    requires: ['reveal'],
    lines: [
      { text: 'The doors stand open. Inside, on a plinth of black glass, a stone the size of a heart beats with cold light.' },
      { who: 'Rook', text: 'There. The Lodestone. Enough to buy a city.' },
      { who: 'Rook', text: 'Hold the door, {name}. I’ll fetch it.', cue: 'rook-takes' },
      { text: 'The light goes out. Then every light goes out.', before: 'dark' },
      { who: 'Rook', text: 'I’m sorry. The Company only pays for one.', cue: 'rook-runs' },
      { text: 'The stone under your feet opens like a mouth.', cue: 'fall' },
    ],
  },
];

// On black, after the fall. The name line asks the player for a name.
export const BINDING = [
  { who: 'VAEL', text: 'There you are.' },
  { who: 'VAEL', text: 'Your friend took a pebble and left you the mountain. Generous.' },
  { who: 'VAEL', text: 'I have been alone so long the walls forgot their purpose. You will remind them.' },
  { who: 'VAEL', text: 'Tell me your name, little thief.', input: 'name' },
  { who: 'VAEL', text: '{name}. Architect {name}.' },
  {
    who: 'VAEL',
    text: 'You may ask me one thing.',
    choices: [
      { text: 'Let me go.', set: { mercy: 1 }, then: [{ who: 'VAEL', text: 'Everyone says that, at first.' }] },
      { text: 'What do I get?', set: { dread: 1 }, then: [{ who: 'VAEL', text: 'Everything that walks through my doors.' }] },
    ],
  },
  { who: 'VAEL', text: 'They are coming, Architect. They always come. Show me what you can build.' },
];
