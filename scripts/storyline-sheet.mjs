// Writes docs/storyline.excalidraw: the whole story of Dungeon Architect: The Monolith on one
// hand-drawn sheet (Excalidraw, Virgil handwriting font). Open it at excalidraw.com.
// Usage: node scripts/storyline-sheet.mjs

import { writeFileSync } from 'node:fs';

const OUT = 'docs/storyline.excalidraw';
const FONT = 1; // Virgil, Excalidraw's handwriting font
const INK = '#1e1e1e';
const C = {
  red: { stroke: '#e03131', fill: '#ffc9c9' },
  orange: { stroke: '#e8590c', fill: '#ffd8a8' },
  blue: { stroke: '#1971c2', fill: '#a5d8ff' },
  violet: { stroke: '#6741d9', fill: '#d0bfff' },
  gold: { stroke: '#f08c00', fill: '#ffec99' },
  green: { stroke: '#2f9e44', fill: '#b2f2bb' },
  grey: { stroke: '#495057', fill: '#e9ecef' },
  cyan: { stroke: '#0c8599', fill: '#99e9f2' },
};

const elements = [];
let n = 0;
const nextId = (type) => `${type}-${++n}`;

function base(type, x, y, width, height, o = {}) {
  const id = nextId(type);
  const seed = (n * 7919) % 2147483647;
  const el = {
    id,
    type,
    x: Math.round(x),
    y: Math.round(y),
    width: Math.round(width),
    height: Math.round(height),
    angle: o.angle || 0,
    strokeColor: o.stroke || INK,
    backgroundColor: o.fill || 'transparent',
    fillStyle: o.fillStyle || 'hachure',
    strokeWidth: o.strokeWidth || 2,
    strokeStyle: o.strokeStyle || 'solid',
    roughness: o.roughness ?? 1,
    opacity: o.opacity || 100,
    groupIds: o.groupIds || [],
    frameId: null,
    roundness: o.roundness ?? null,
    seed,
    version: 1,
    versionNonce: (n * 104729) % 2147483647,
    isDeleted: false,
    boundElements: null,
    updated: 1765000000000,
    link: null,
    locked: false,
  };
  elements.push(el);
  return el;
}

// Virgil runs about 0.56em per character; wrap by characters, keep explicit line breaks.
function wrap(text, chars) {
  const out = [];
  for (const para of text.split('\n')) {
    let line = '';
    for (const word of para.split(' ')) {
      if (line && (line + ' ' + word).length > chars) {
        out.push(line);
        line = word;
      } else line = line ? line + ' ' + word : word;
    }
    out.push(line);
  }
  return out.join('\n');
}

function text(x, y, str, { size = 20, color = INK, align = 'left', width, wrapAt } = {}) {
  const t = wrapAt ? wrap(str, wrapAt) : str;
  const lines = t.split('\n');
  const w = width || Math.max(...lines.map((l) => l.length)) * size * 0.56;
  const h = lines.length * size * 1.25;
  const el = base('text', align === 'center' ? x - w / 2 : x, y, w, h, { stroke: color });
  Object.assign(el, {
    text: t,
    originalText: t,
    fontSize: size,
    fontFamily: FONT,
    textAlign: align,
    verticalAlign: 'top',
    containerId: null,
    autoResize: true,
    lineHeight: 1.25,
    baseline: Math.round(h - size * 0.3),
  });
  return { el, height: h, width: w };
}

const rect = (x, y, w, h, o = {}) => base('rectangle', x, y, w, h, { roundness: { type: 3 }, ...o });
const ellipse = (x, y, w, h, o = {}) => base('ellipse', x, y, w, h, o);
const diamond = (x, y, w, h, o = {}) => base('diamond', x, y, w, h, o);

function arrow(x1, y1, x2, y2, o = {}) {
  const points = o.points || [
    [0, 0],
    [x2 - x1, y2 - y1],
  ];
  const xs = points.map((p) => p[0]);
  const ys = points.map((p) => p[1]);
  const el = base(o.line ? 'line' : 'arrow', x1, y1, Math.max(...xs) - Math.min(...xs), Math.max(...ys) - Math.min(...ys), {
    roundness: o.points ? null : { type: 2 },
    ...o,
  });
  Object.assign(el, {
    points,
    lastCommittedPoint: null,
    startBinding: null,
    endBinding: null,
    startArrowhead: o.both ? 'arrow' : null,
    endArrowhead: o.line ? null : 'arrow',
    elbowed: false,
  });
  return el;
}

// A box with a title and bullet lines inside; returns its bottom edge.
function card(x, y, w, title, bullets, o = {}) {
  const pad = 22;
  const chars = Math.floor((w - pad * 2 - 18) / (20 * 0.56));
  const parts = [];
  let cy = y + pad;
  const head = text(x + pad, cy, title, { size: o.titleSize || 30, color: o.titleColor || INK, wrapAt: Math.floor((w - pad * 2) / ((o.titleSize || 30) * 0.56)) });
  parts.push(head.el);
  cy += head.height + 6;
  if (o.sub) {
    const s = text(x + pad, cy, o.sub, { size: 18, color: '#868e96', wrapAt: Math.floor((w - pad * 2) / (18 * 0.56)) });
    parts.push(s.el);
    cy += s.height + 10;
  }
  for (const b of bullets) {
    const t = text(x + pad, cy, '• ' + b, { size: 20, wrapAt: chars });
    parts.push(t.el);
    cy += t.height + 8;
  }
  const h = Math.max(o.minHeight || 0, cy - y + pad - 8);
  const box = rect(x, y, w, h, { stroke: o.stroke, fill: o.fill, strokeStyle: o.strokeStyle, fillStyle: o.fillStyle || 'hachure', opacity: o.opacity });
  // draw the box under its words
  elements.splice(elements.indexOf(box), 1);
  elements.splice(elements.indexOf(parts[0]), 0, box);
  return { box, bottom: y + h, height: h };
}

// ---------------------------------------------------------------------------------------------
// Title
text(60, 40, 'Dungeon Architect: The Monolith', { size: 64 });
text(64, 126, 'the whole storyline · "You came to conquer the dungeon. The dungeon conquered you."', { size: 28, color: '#495057' });
text(64, 170, 'The roles reverse inside the story: it opens like a classic RPG, a hero walking to a dungeon. Then the dungeon takes the hero, and you play the rest AS the dungeon.', { size: 22, color: '#495057', wrapAt: 120 });

// Legend
const lx = 3330;
rect(lx, 60, 380, 150, { stroke: C.grey.stroke });
rect(lx + 24, 86, 70, 36, { stroke: C.green.stroke, fill: C.green.fill });
text(lx + 110, 90, 'playable now', { size: 22 });
rect(lx + 24, 144, 70, 36, { strokeStyle: 'dashed', stroke: C.grey.stroke });
text(lx + 110, 148, 'planned (Plans 2–5)', { size: 22 });

// ---------------------------------------------------------------------------------------------
// Cast
const castY = 270;
text(60, castY, 'THE CAST', { size: 30, color: '#495057' });
const cast = [
  ['Wren (you)', 'A treasure-seeker of the Gilded Company. You pick the name at the binding.', C.blue],
  ['Rook', 'Wren\'s partner. Leaves you at the gate with the Lodestone in his hands.', C.orange],
  ['VAEL', 'The Heart of the Monolith. Guide, flatterer, liar. Speaks in red.', C.red],
  ['Maren', 'The Architect before you. A ghost in the walls who tells the truth VAEL hides.', C.violet],
  ['Ser Halden the Unbroken', 'Champion of the Gilded Company. Act II boss.', C.gold],
  ['Commander Seraphine Vale', 'Of the Order of the Dawn. Means to unmake the Monolith. Final boss.', C.cyan],
];
cast.forEach(([name, line, col], i) => {
  card(60 + i * 560, castY + 50, 520, name, [line], { stroke: col.stroke, fill: col.fill, titleSize: 28, titleColor: col.stroke, minHeight: 170 });
});

// ---------------------------------------------------------------------------------------------
// The timeline
const tlY = 600;
text(60, tlY, 'THE STORY, ACT BY ACT', { size: 30, color: '#495057' });
const colW = 470;
const gap = 90;
const colX = (i) => 60 + i * (colW + gap);
const top = tlY + 56;

const acts = [
  {
    title: 'Prologue: The Ashwood',
    sub: 'third person · about 8 minutes · PLAYABLE NOW',
    col: C.green,
    playable: true,
    bullets: [
      'Wake on the forest floor, three nights from the last lit window. Rook: "The moon won\'t hold for us."',
      'The First Stone: HERE THE ARCHITECTS WALKED IN. HERE NONE WALKED OUT.',
      'Rumours on the road: the tower rose in one night; the walls are warm.',
      'An abandoned camp, ashes still warm. Take the purse (Dread) or leave it (Mercy).',
      'The Name Beneath: MAREN · SHE IS STILL INSIDE.',
      'The ridge: the gorge opens, the Monolith stands in it. VAEL: "Closer."',
      'The Split Stone: IT WILL CALL YOU ARCHITECT. DO NOT ANSWER.',
      'The gate: Rook takes the Lodestone. Every light dies. Rook runs.',
      'The floor opens like a mouth.',
      'The binding, on black: VAEL asks your name, you get one question. "Show me what you can build."',
    ],
  },
  {
    title: 'Act I: The Waking Stone',
    sub: 'levels: The Front Door · Two Roads · The Vault',
    col: C.grey,
    bullets: [
      'Scavengers come for the Monolith\'s gold. You are the dungeon now.',
      'VAEL teaches the traps: spikes, slime, arrow walls, trapdoors, blades, decoy chests.',
      'Heroes remember what hurt them, and take another road next time.',
      'A cold draft moves through sealed halls. Someone else is in the walls.',
      'Last raid: VAEL wakes the Warden, the stone guardian, and teaches Possession.',
    ],
  },
  {
    title: 'Act II: The Gilded Company',
    sub: 'levels: The Library · Last Rites · more to build',
    col: C.gold,
    bullets: [
      'Rook sold the Lodestone to the Company. Now the Company wants the rest.',
      'Organised raids: shields in front, healers behind, scouts who read your traps.',
      'Veterans: a hero who escapes comes back named ("Brann, Twice-Returned"), tougher, remembering.',
      'Maren speaks for the first time: "Don\'t let it count them."',
      'A squire flees the field. Let him go (Mercy) or seal the doors (Dread).',
      'BOSS: Ser Halden the Unbroken. Shield phase, then the charge.',
    ],
  },
  {
    title: 'Act III: Old Debts',
    col: C.orange,
    bullets: [
      'Rook comes back, leading raiders, the Lodestone on a chain at his throat.',
      'He knows these halls: he disarms traps and escapes in smoke.',
      'VAEL: "He left you to me. Return the favour."',
      'BOSS: Rook.',
      'CHOICE: spare Rook (Mercy) or consume Rook (Dread).',
      'Spared, Rook stays in the walls: prisoner, witness, maybe heir.',
    ],
  },
  {
    title: 'Act IV: The Tithe',
    col: C.violet,
    bullets: [
      'Maren shows you the truth: VAEL devours its Architect after the hundredth soul. She was the last one.',
      'The count stands at ninety-one.',
      'The Order of the Dawn arrives: mages who ignore your slime, clerics who heal through anything.',
      'VAEL: "They will burn us both. Feed me, and live."',
      'Every choice so far tips the scale between Mercy and Dread.',
    ],
  },
  {
    title: 'Finale: The Dawn Siege',
    col: C.cyan,
    bullets: [
      'The Order lays siege at sunrise.',
      'BOSS: Commander Seraphine Vale.',
      'Phase 1: she heals every raider on the field.',
      'Phase 2: a sun-beam that burns your traps to ash, hall by hall.',
      'At the Heart, with the hundredth soul in reach, you decide what the Monolith becomes.',
    ],
  },
];

const actCards = acts.map((a, i) =>
  card(colX(i), top, colW, a.title, a.bullets, {
    sub: a.sub,
    stroke: a.col.stroke,
    fill: a.playable ? a.col.fill : 'transparent',
    titleColor: a.col.stroke,
    strokeStyle: a.playable ? 'solid' : 'dashed',
    minHeight: 900,
  })
);
const actBottom = Math.max(...actCards.map((c) => c.bottom));
// arrows between acts
for (let i = 0; i < acts.length - 1; i++) arrow(colX(i) + colW + 10, top + 60, colX(i + 1) - 10, top + 60, { strokeWidth: 3 });

// ---------------------------------------------------------------------------------------------
// The endings
const ex = colX(6) + 40;
const dY = top - 10;
diamond(ex, dY, 420, 260, { stroke: C.red.stroke, fill: C.red.fill });
text(ex + 210, dY + 82, 'Mercy or Dread?\nDid you spare Rook?', { size: 26, align: 'center', width: 300 });
arrow(colX(5) + colW + 10, top + 60, ex - 6, dY + 130, { strokeWidth: 3 });
text(ex, dY - 54, 'THE ENDINGS', { size: 30, color: '#495057' });

const endings = [
  ['1 · The Monolith Eternal', 'more Dread', 'You devour VAEL and become the Heart. Last shot: a new hero running through the forest toward you. The opening shot, repeated.', C.red],
  ['2 · The Broken Heart', 'more Mercy', 'With Maren, you shatter the Heart. The Monolith falls, and you walk out into the Ashwood at dawn: mortal, a hero again.', C.violet],
  ['3 · The Heir', 'you spared Rook', 'Rook stays as the new Architect and you go free. Was it mercy, or revenge? The game doesn\'t say.', C.orange],
];
// The endings are alternatives: each one branches from the decision, none follows another.
let ey = dY + 330;
endings.forEach(([title, when, body, col], k) => {
  const c = card(ex - 20, ey, 520, title, [body], { sub: when, stroke: col.stroke, fill: 'transparent', titleColor: col.stroke, strokeStyle: 'dashed', titleSize: 28 });
  if (k === 0) arrow(ex + 210, dY + 262, ex + 210, ey - 6, { stroke: col.stroke });
  else {
    const dy = ey + 40 - (dY + 130);
    arrow(ex + 424, dY + 130, 0, 0, { stroke: col.stroke, points: [[0, 0], [130, 0], [130, dy], [82, dy]] });
  }
  ey = c.bottom + 60;
});

// ---------------------------------------------------------------------------------------------
// Threads that run through the acts
const thY = actBottom + 90;
text(60, thY, 'THREADS', { size: 30, color: '#495057' });
const threads = [
  {
    name: "VAEL's lie",
    col: C.red,
    notes: ['"Closer." Then: "Architect {name}."', 'Teaches traps, gives you the Warden.', 'Flatters: "They never built like you."', '"He left you to me."', 'The tithe: it eats its Architects.', 'Feed me, and live.'],
    end: 'ending 1',
  },
  {
    name: "Maren's truth",
    col: C.violet,
    notes: ['Her name on a stone: SHE IS STILL INSIDE.', 'A cold draft in sealed halls.', 'First words: "Don\'t let it count them."', 'Pleads for Rook: "Not like me."', 'The truth about the hundredth soul.', 'Stands with you at the Heart.'],
    end: 'ending 2',
  },
  {
    name: "Rook's debt",
    col: C.orange,
    notes: ['Partner, then thief: takes the Lodestone and runs.', '(gone)', 'Sold the stone to the Company.', 'Returns with raiders. Spare or consume.', 'If spared: whispers through the bars.', 'If spared: the heir.'],
    end: 'ending 3',
  },
];
threads.forEach((th, ti) => {
  const y = thY + 70 + ti * 170;
  text(60, y + 18, th.name, { size: 28, color: th.col.stroke });
  const x0 = colX(0) + 250;
  const x1 = colX(6) + 20;
  arrow(x0, y + 120, x1, y + 120, { stroke: th.col.stroke, strokeStyle: 'dashed', strokeWidth: 2 });
  th.notes.forEach((note, i) => {
    const nx = i === 0 ? colX(0) + 250 : colX(i) + 20;
    const w = i === 0 ? colW - 250 + gap - 20 : colW + gap - 40;
    text(nx, y + 18, note, { size: 19, color: th.col.stroke, wrapAt: Math.floor(w / (19 * 0.56)) });
    ellipse(nx + 4, y + 112, 16, 16, { stroke: th.col.stroke, fill: th.col.stroke, fillStyle: 'solid' });
  });
  text(x1 + 24, y + 104, '→ ' + th.end, { size: 22, color: th.col.stroke });
});

// ---------------------------------------------------------------------------------------------
// What carries the story
const sY = thY + 70 + threads.length * 170 + 40;
text(60, sY, 'WHAT CARRIES THE STORY IN PLAY', { size: 30, color: '#495057' });
const systems = [
  ['Mercy ⟷ Dread', 'Every choice tips the scale: the purse, your one question, the fleeing squire, Rook, Maren\'s plea. The endings read it.'],
  ['Hero memory', 'Heroes remember the traps that hurt them and reroute. Veterans come back named.'],
  ['Possession', 'Press Q to fight as the Warden: light/heavy, dodge, stamina. Essence drains while you\'re inside.'],
  ['Codex', 'Lore stones, heroes met, VAEL\'s lies and Maren\'s truths. Spend souls on Stone, Shadow and Blood skills.'],
  ['Relics', 'Loot with a line of lore each, four rarities. Bosses drop named ones: Rook\'s Lockpick, Halden\'s Oath-shield.'],
  ['Heart Shrines', 'Saves between levels; Continue picks up the story where you left it.'],
];
systems.forEach(([title, body], i) => {
  card(colX(i), sY + 50, colW, title, [body], { stroke: C.grey.stroke, titleSize: 26, minHeight: 220 });
});

// ---------------------------------------------------------------------------------------------
const doc = {
  type: 'excalidraw',
  version: 2,
  source: 'https://excalidraw.com',
  elements,
  appState: { gridSize: null, viewBackgroundColor: '#ffffff' },
  files: {},
};
writeFileSync(OUT, JSON.stringify(doc, null, 2));
console.log(`${OUT}: ${elements.length} elements`);
