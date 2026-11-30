import './style.css';
import { createSim } from './core/sim.js';
import { TRAPS, HEROES } from './core/defs.js';
import { LEVELS } from './data/levels.js';
import { createView } from './render/scene.js';
import { createHud } from './ui/hud.js';
import { sfx, playMusic, unlockAudio } from './audio.js';
import { arrowLine } from './core/sim.js';

const canvas = document.querySelector('#game');
const view = createView(canvas);

let levelIndex = 0;
let sim = null;
let selected = null;
let hoverTile = null;
let paused = true; // true while a card is up

const hud = createHud(document.querySelector('#hud'), {
  select(type) {
    if (!sim || sim.phase !== 'build') return;
    selected = selected === type ? null : type;
    hud.showInfo(selected);
    refreshHover();
  },
  selected: () => selected,
  openGates,
  toScreen: (x, y, h) => view.toScreen(x, y, h),
});

function startLevel(i) {
  levelIndex = i;
  sim = createSim(LEVELS[i]);
  selected = sim.level.traps[0];
  view.loadLevel(sim);
  hud.showInfo(selected);
  playMusic('music-build');
  const lvl = LEVELS[i];
  paused = true;
  hud.showCard(
    `<p class="eyebrow">Level ${i + 1} of ${LEVELS.length}</p>
     <h2>${lvl.name}</h2>
     <p>${lvl.intro}</p>
     <p class="muted">${lvl.waves.length} waves · starting gold ${lvl.gold}</p>`,
    [{ label: 'Start building', primary: true, onClick: () => (paused = false) }]
  );
}

function openGates() {
  if (!sim || paused || !sim.startRaid()) return;
  selected = null;
  hud.showInfo(null);
  refreshHover();
  sfx('gates');
  playMusic('music-raid');
}

// ---- Input ----
canvas.addEventListener('pointermove', (e) => {
  hoverTile = view.pickTile(e.clientX, e.clientY);
  refreshHover();
});
canvas.addEventListener('pointerleave', () => {
  hoverTile = null;
  refreshHover();
});
canvas.addEventListener('contextmenu', (e) => e.preventDefault());
canvas.addEventListener('pointerdown', (e) => {
  unlockAudio();
  if (!sim || paused) return;
  const t = view.pickTile(e.clientX, e.clientY);
  if (!t) return;
  if (e.button === 2) {
    if (sim.sell(t.x, t.y)) sfx('sell');
  } else if (e.button === 0) {
    if (sim.phase === 'build') {
      if (selected && sim.place(selected, t.x, t.y)) sfx('place');
      else sfx('deny', 0.4);
    } else if (sim.phase === 'raid') {
      sim.fire(t.x, t.y);
    }
  }
  refreshHover();
});
canvas.addEventListener('wheel', (e) => {
  e.preventDefault();
  view.setZoom(e.deltaY);
}, { passive: false });

window.addEventListener('keydown', (e) => {
  unlockAudio();
  if (hud.cardOpen()) return;
  if (e.code === 'Space') {
    e.preventDefault();
    openGates();
  } else if (e.key >= '1' && e.key <= '4') {
    const type = ['spike', 'slime', 'arrow', 'pit'][Number(e.key) - 1];
    if (sim.level.traps.includes(type)) {
      selected = type;
      hud.showInfo(selected);
      refreshHover();
    }
  } else if (e.key === 'Escape') {
    selected = null;
    hud.showInfo(null);
    refreshHover();
  }
});

function refreshHover() {
  if (!sim || !hoverTile) return view.setHover(null);
  const { x, y } = hoverTile;
  const trap = sim.trapAt(x, y);
  if (sim.phase === 'build') {
    if (selected) {
      const ok = sim.canPlace(selected, x, y);
      const line = selected === 'arrow' && ok ? arrowLine(sim.grid, x, y, TRAPS.arrow.range) : null;
      view.setHover(hoverTile, ok, line);
    } else {
      view.setHover(hoverTile, !!trap, trap?.line);
    }
    canvas.style.cursor = selected ? 'crosshair' : 'default';
  } else if (sim.phase === 'raid') {
    const ready = trap && TRAPS[trap.type].mode === 'active' && trap.cd <= 0;
    view.setHover(trap && TRAPS[trap.type].mode === 'active' ? hoverTile : null, ready, ready ? trap.line : null);
    canvas.style.cursor = ready ? 'pointer' : 'default';
  } else {
    view.setHover(null);
  }
}

// ---- Events from the sim ----
function handleEvents() {
  for (const e of sim.events) {
    switch (e.type) {
      case 'fire':
        sfx(e.trap.type);
        if (e.trap.type === 'arrow') view.arrowVolley(e.trap);
        break;
      case 'hit':
        sfx('hit', 0.5);
        hud.float(`-${e.dmg}`, e.hero.x, e.hero.y, 'dmg', 0.9);
        view.burst(e.hero.x, e.hero.y, 0xff4d4d, 8);
        break;
      case 'learn':
        sfx('learn');
        hud.float('!', e.hero.x, e.hero.y, 'learn', 1.4, 1.5);
        hud.float(`${HEROES[e.hero.type].name} remembers the ${TRAPS[e.trap.type].name.toLowerCase()}`, e.trap.x, e.trap.y, 'note', 2.4, 1.1);
        break;
      case 'disarm':
        sfx('disarm');
        hud.float('Disarmed!', e.trap.x, e.trap.y, 'note', 2);
        view.burst(e.trap.x, e.trap.y, 0xc8d0da, 12);
        break;
      case 'death':
        sfx('death');
        hud.float(`+${e.loot}g`, e.hero.x, e.hero.y, 'gold', 1.6);
        view.burst(e.hero.x, e.hero.y, 0xffc247, 16);
        break;
      case 'waveClear':
        playMusic('music-build');
        hud.toast(`Wave cleared. Spend your loot — the next heroes remember what hurt them.`);
        selected = sim.level.traps.find((t) => sim.gold >= TRAPS[t].cost) || null;
        hud.showInfo(selected);
        break;
      case 'lose':
        sfx('lose');
        setTimeout(() => {
          paused = true;
          hud.showCard(
            `<p class="eyebrow">The treasure is gone</p>
             <h2>A hero got through.</h2>
             <p>They walked out with your gold. Rebuild and try again.</p>`,
            [{ label: 'Retry level', primary: true, onClick: () => startLevel(levelIndex) }]
          );
        }, 700);
        break;
      case 'win':
        sfx('win');
        setTimeout(() => {
          paused = true;
          const last = levelIndex === LEVELS.length - 1;
          hud.showCard(
            last
              ? `<p class="eyebrow">Every hero has fallen</p>
                 <h2>You are the dungeon.</h2>
                 <p>That's the end of this build. More levels, the Mage, the Cleric and the Chosen One are on the way.</p>`
              : `<p class="eyebrow">Level cleared</p>
                 <h2>No one gets the gold.</h2>
                 <p>The guild is sending more.</p>`,
            last
              ? [{ label: 'Play again', primary: true, onClick: () => startLevel(0) }]
              : [{ label: 'Next level', primary: true, onClick: () => startLevel(levelIndex + 1) }]
          );
        }, 900);
        break;
    }
  }
  sim.events.length = 0;
}

// ---- Loop ----
let last = performance.now();
function frame(now) {
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now;
  if (sim) {
    if (!paused) sim.update(dt);
    handleEvents();
    view.sync(sim, dt);
    hud.update(sim, levelIndex, LEVELS.length, selected);
    if (sim.phase === 'raid') refreshHover();
  }
  view.render();
  requestAnimationFrame(frame);
}

// Title card
sim = createSim(LEVELS[0]);
view.loadLevel(sim);
hud.showCard(
  `<p class="eyebrow">Pixel Forge MEGA Jam · Roles Reversed</p>
   <h1>Dungeon<br/>Architect</h1>
   <p class="lede">You're not the hero clearing the dungeon.<br/>You're the dungeon clearing the hero.</p>
   <ul class="howto">
     <li><strong>Build:</strong> pick a trap, click a tile. Right-click sells.</li>
     <li><strong>Raid:</strong> click glowing traps to fire them at the right moment.</li>
     <li><strong>Learn:</strong> heroes remember what hurt them. Keep moving your traps.</li>
   </ul>`,
  [{ label: 'Defend the treasure', primary: true, onClick: () => { unlockAudio(); startLevel(0); } }]
);
requestAnimationFrame(frame);

// Dev-only handle for playtesting from the console.
if (import.meta.env.DEV) {
  window.__game = {
    get sim() { return sim; },
    view,
    startLevel,
    tileToScreen: (x, y, h = 0) => view.toScreen(x, y, h),
  };
}
