import './style.css';
import { createSim, arrowLine } from './core/sim.js';
import { TRAPS, HEROES, HERO_ORDER } from './core/defs.js';
import { DIRS, isFloor } from './core/grid.js';
import { LEVELS, ENDLESS_LEVEL } from './data/levels.js';
import { createView } from './render/scene.js';
import { loadModels } from './render/models.js';
import { createHud } from './ui/hud.js';
import { createScreens } from './ui/screens.js';
import { createEditor } from './ui/editor.js';
import { createTitle } from './ui/title.js';
import { sfx, playMusic, unlockAudio, setMusicVolume } from './audio.js';
import { saveLocalBest } from './net/leaderboard.js';
import { getSettings, setSetting } from './settings.js';
import { createEngine } from './engine/engine.js';
import { detectPreset } from './engine/quality.js';
import { createWorld, loadWorldAssets } from './world/world.js';
import { createInput } from './world/input.js';
import { createPlayer } from './world/player.js';
import { createPrologue } from './story/prologue.js';
import { loadStory, saveStory, clearStory, storySummary } from './story/save.js';
import { createStoryUI } from './ui/story-ui.js';

const canvas = document.querySelector('#game');
const engine = createEngine(canvas, getSettings().quality || detectPreset());
const view = createView(engine);
let world = null; // the exterior (title backdrop and prologue), once its assets are in
let player = null; // the wanderer, created the first time the world is walked
let prologue = null; // the running Prologue, if any
const input = createInput(canvas);
const storyUI = createStoryUI(document.querySelector('#story'));

// Walk the exterior: the player takes the camera from the title drift.
function walkWorld() {
  if (!world) return null;
  screens.close();
  hud.show(false);
  game.sim = null;
  world.activate();
  world.setMode('play');
  if (!player) player = createPlayer(world, input);
  player.object.visible = true;
  player.place(world.spawn, { x: world.spawn.x, z: world.spawn.z - 30 });
  input.setEnabled(true);
  player.setControl(true);
  return player;
}

// ---- The Prologue: the Ashwood, the gate, the binding ----
function startPrologue() {
  if (!world) {
    // no 3D world on this device: straight to Act I
    saveStory({ prologueDone: true, level: 0 });
    startLevel('campaign', 0);
    return;
  }
  clearStory();
  saveStory({ prologueDone: false });
  walkWorld();
  game.mode = 'prologue';
  player.setControl(false);
  input.requestLock();
  playMusic('music-menu');
  prologue = createPrologue({
    world,
    player,
    input,
    ui: storyUI,
    name: getSettings().name,
    onPause: pausePrologue,
    onDone({ flags, name, codex }) {
      prologue = null;
      input.setEnabled(false);
      player.object.visible = false;
      setSetting('name', name);
      setSetting('seenPrologue', true);
      saveStory({ prologueDone: true, level: 0, levelName: LEVELS[0].name, mercy: flags.mercy, dread: flags.dread, name, codex });
      game.campaignScore = 0;
      startLevel('campaign', 0);
    },
  });
}

function pausePrologue() {
  const actions = [{ label: 'Resume', primary: true, onClick: () => prologue?.resume() }];
  if (getSettings().seenPrologue) actions.push({ label: 'Skip the prologue', onClick: () => prologue?.skip() });
  actions.push({ label: 'Quit to menu', onClick: quitPrologue });
  screens.showCard(`<h2>Paused</h2><p class="sub">Prologue · The Ashwood</p><p class="muted">Click Resume to take the mouse back. WASD to move, Shift to run, E to read and talk.</p>`, actions);
}

function quitPrologue() {
  prologue?.abort();
  prologue = null;
  input.setEnabled(false);
  toMenu();
}

// ---- Game state ----
const game = {
  mode: null, // 'campaign' | 'endless' | 'custom'
  levelIndex: 0,
  level: null,
  sim: null,
  selected: null,
  hoverTile: null,
  paused: true,
  campaignScore: 0,
};

// ---- Fullscreen ----
function enterFullscreen() {
  const el = document.documentElement;
  if (!document.fullscreenElement && el.requestFullscreen) el.requestFullscreen({ navigationUI: 'hide' }).catch(() => {});
}
function toggleFullscreen() {
  if (document.fullscreenElement) document.exitFullscreen().catch(() => {});
  else enterFullscreen();
}
// Ask for fullscreen on the first real click or key press. If the browser refuses
// (e.g. the event wasn't a user gesture), try again on the next one.
let fullscreenAsked = false;
function onInteract() {
  unlockAudio();
  if (fullscreenAsked || document.fullscreenElement || !document.documentElement.requestFullscreen) return;
  fullscreenAsked = true;
  document.documentElement.requestFullscreen({ navigationUI: 'hide' }).catch(() => (fullscreenAsked = false));
}
document.addEventListener('fullscreenchange', () => setTimeout(() => view.resize(), 50));

// ---- UI ----
const hud = createHud(document.querySelector('#hud'), {
  select(type) {
    if (!game.sim || game.sim.phase !== 'build') return;
    game.selected = game.selected === type ? null : type;
    hud.showInfo(game.selected);
    refreshHover();
  },
  selected: () => game.selected,
  openGates,
  toScreen: (x, y, h) => view.toScreen(x, y, h),
  toggleFullscreen,
  pause,
  setView,
  guide: openGuide,
});

// Trap & hero guide during play: pauses, then returns to where you were.
function openGuide() {
  if (!game.mode || screens.isOpen()) return;
  const wasPaused = game.paused;
  game.paused = true;
  screens.guide(() => (game.paused = wasPaused));
}

// ---- Camera view (top / angled / side-through-glass), remembered between sessions ----
function setView(mode) {
  view.setView(mode);
  setSetting('view', mode);
  game.hoverTile = null;
  refreshHover();
}
view.setView(getSettings().view || 'angled', true);

const screens = createScreens(document.querySelector('#screens'), {
  onInteract,
  toMenu,
  toggleFullscreen,
  onMusicVolume: setMusicVolume,
  onQuality: (q) => engine.setQuality(q || detectPreset()),
});

const editor = createEditor(document.querySelector('#editor'), {
  onPlay: (level) => startLevel('custom', level),
  onBack: toMenu,
  onInteract,
});

// ---- Flow ----
function showBackdrop() {
  game.mode = null;
  hud.show(false);
  if (world) {
    game.sim = null;
    if (player) player.object.visible = false;
    storyUI.clear();
    world.setMode('title');
    world.activate();
    return;
  }
  // Fallback when the world could not load: the dungeon itself.
  game.sim = createSim(ENDLESS_LEVEL);
  view.activate();
  view.loadLevel(game.sim);
}

function toMenu() {
  game.paused = true;
  editor.close();
  if (game.mode) showBackdrop();
  hud.show(false);
  hud.clearFloaters();
  playMusic('music-menu');
  const save = loadStory();
  screens.mainMenu((where) => {
    if (where === 'newgame') startPrologue();
    else if (where === 'continue') {
      if (!save?.prologueDone) startPrologue();
      else {
        game.campaignScore = 0;
        startLevel('campaign', Math.min(LEVELS.length - 1, save.level || 0));
      }
    } else if (where === 'endless') startLevel('endless', ENDLESS_LEVEL);
    else if (where === 'custom') {
      screens.close();
      editor.open();
    } else if (where === 'leaderboard') screens.leaderboard('endless');
    else if (where === 'codex') screens.guide(toMenu);
    else if (where === 'settings') screens.settings(toMenu);
  }, storySummary(save));
}

// startLevel('campaign', index) | ('endless', level) | ('custom', level)
function startLevel(mode, arg) {
  game.mode = mode;
  if (mode === 'campaign') {
    game.levelIndex = arg;
    game.level = LEVELS[arg];
  } else {
    game.level = arg;
  }
  game.sim = createSim(game.level);
  game.selected = game.level.traps[0];
  view.activate();
  view.loadLevel(game.sim);
  hud.clearFloaters();
  hud.showInfo(game.selected);
  hud.show(true);
  playMusic('music-build');
  game.paused = true;
  const lvl = game.level;
  const where =
    mode === 'campaign' ? `Level ${arg + 1} of ${LEVELS.length}` : mode === 'endless' ? 'Endless' : 'Custom Dungeon';
  const meta =
    mode === 'endless'
      ? `Endless waves · starting gold ${lvl.gold}`
      : `${lvl.waves.length} waves · starting gold ${lvl.gold} · raiders: ${[...new Set(lvl.waves.flat())].map((h) => HEROES[h].name).join(', ')}`;
  screens.showCard(
    `<h2>${escapeHtml(lvl.name)}</h2>
     <p class="sub">${where}</p>
     <p>${escapeHtml(lvl.intro)}</p>
     <p class="muted">${meta}</p>`,
    [{ label: 'Start building', primary: true, onClick: () => (game.paused = false) }]
  );
}

function openGates() {
  const sim = game.sim;
  if (!sim || game.paused || !sim.startRaid()) return;
  game.selected = null;
  hud.showInfo(null);
  refreshHover();
  sfx('gates');
  playMusic('music-raid');
}

function pause() {
  if (!game.mode || screens.isOpen()) return;
  game.paused = true;
  const resume = () => (game.paused = false);
  screens.showCard(`<h2>Paused</h2><p class="sub">${escapeHtml(game.level.name)}</p>`, [
    { label: 'Resume', primary: true, onClick: resume },
    { label: 'Restart level', onClick: () => restart() },
    { label: 'Settings', onClick: () => screens.settings(pause) },
    { label: 'Quit to menu', onClick: toMenu },
  ]);
}

function restart() {
  if (game.mode === 'campaign') {
    game.campaignScore = Math.max(0, game.campaignScore - 150);
    startLevel('campaign', game.levelIndex);
  } else startLevel(game.mode, game.level);
}

function currentScore() {
  const sim = game.sim;
  if (game.mode === 'campaign') return game.campaignScore;
  if (game.mode === 'endless') return sim.kills * 100 + sim.waveIndex * 250;
  return null;
}

// ---- Input ----
// Which tiles count as "usable" right now: lets clicks reach floor tiles behind glass walls.
function pickAccept(button = 0) {
  const sim = game.sim;
  if (!sim || !game.mode) return null;
  if (sim.phase === 'build') {
    if (button === 2 || !game.selected) return (t) => !!sim.trapAt(t.x, t.y);
    return (t) => sim.canPlace(game.selected, t.x, t.y);
  }
  if (sim.phase === 'raid') {
    return (t) => {
      const tr = sim.trapAt(t.x, t.y);
      return !!tr && TRAPS[tr.type].mode === 'active';
    };
  }
  return null;
}

canvas.addEventListener('pointermove', (e) => {
  game.hoverTile = view.pickTile(e.clientX, e.clientY, pickAccept());
  refreshHover();
});
canvas.addEventListener('pointerleave', () => {
  game.hoverTile = null;
  refreshHover();
});
canvas.addEventListener('contextmenu', (e) => e.preventDefault());
canvas.addEventListener('pointerdown', (e) => {
  onInteract();
  const sim = game.sim;
  if (!sim || game.paused || !game.mode) return;
  const t = view.pickTile(e.clientX, e.clientY, pickAccept(e.button));
  if (!t) return;
  if (e.button === 2) {
    if (sim.sell(t.x, t.y)) sfx('sell');
  } else if (e.button === 0) {
    if (sim.phase === 'build') {
      if (game.selected && sim.place(game.selected, t.x, t.y)) sfx('place');
      else sfx('deny', 0.4);
    } else if (sim.phase === 'raid') {
      sim.fire(t.x, t.y);
    }
  }
  refreshHover();
});
canvas.addEventListener(
  'wheel',
  (e) => {
    e.preventDefault();
    view.setZoom(e.deltaY);
  },
  { passive: false }
);

window.addEventListener('keydown', (e) => {
  onInteract();
  if (e.target.matches?.('input, textarea, select')) return;
  if (e.key === 'f' || e.key === 'F') {
    toggleFullscreen();
    return;
  }
  if ((e.key === 'g' || e.key === 'G') && game.mode && !screens.isOpen()) {
    openGuide();
    return;
  }
  if ((e.key === 'v' || e.key === 'V') && game.mode && !screens.isOpen()) {
    setView(view.cycleView());
    return;
  }
  if (!game.mode || !document.querySelector('#editor').classList.contains('hidden')) return;
  if (e.key === 'Escape') {
    if (screens.isOpen()) return;
    if (game.selected) {
      game.selected = null;
      hud.showInfo(null);
      refreshHover();
    } else pause();
    return;
  }
  if (screens.isOpen() || game.paused) return;
  if (e.code === 'Space') {
    e.preventDefault();
    openGates();
  } else if (e.key >= '1' && e.key <= '6') {
    const type = hud.trapForKey(Number(e.key));
    if (type) {
      game.selected = type;
      hud.showInfo(type);
      refreshHover();
    }
  }
});

function neighbours5(x, y) {
  return [{ x, y }, ...DIRS.map((d) => ({ x: x + d.x, y: y + d.y }))].filter((t) => isFloor(game.sim.grid, t.x, t.y));
}

function previewFor(type, x, y) {
  if (type === 'arrow') return arrowLine(game.sim.grid, x, y, TRAPS.arrow.range);
  if (type === 'blade') return neighbours5(x, y);
  return null;
}

function refreshHover() {
  const sim = game.sim;
  const tile = game.hoverTile;
  if (!sim || !tile || !game.mode) return view.setHover(null);
  const { x, y } = tile;
  const trap = sim.trapAt(x, y);
  if (sim.phase === 'build') {
    if (game.selected) {
      const ok = sim.canPlace(game.selected, x, y);
      view.setHover(tile, ok, ok ? previewFor(game.selected, x, y) : null);
    } else {
      view.setHover(tile, !!trap, trap ? previewFor(trap.type, x, y) : null);
    }
    canvas.style.cursor = game.selected ? 'crosshair' : 'default';
  } else if (sim.phase === 'raid') {
    const active = trap && TRAPS[trap.type].mode === 'active';
    const ready = active && trap.cd <= 0;
    view.setHover(active ? tile : null, ready, ready ? previewFor(trap.type, x, y) : null);
    canvas.style.cursor = ready ? 'pointer' : 'default';
  } else {
    view.setHover(null);
  }
}

// ---- Events from the sim ----
function handleEvents() {
  const sim = game.sim;
  for (const e of sim.events) {
    switch (e.type) {
      case 'fire':
        sfx(e.trap.type);
        if (e.trap.type === 'arrow') view.arrowVolley(e.trap);
        if (e.trap.type === 'blade') view.burst(e.trap.x, e.trap.y, 0xc8d0da, 10);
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
      case 'decoy':
        sfx('decoy');
        hud.float('Ooh, treasure!', e.trap.x, e.trap.y, 'note', 1.6, 1.2);
        break;
      case 'disarm':
        sfx('disarm');
        hud.float('Disarmed!', e.trap.x, e.trap.y, 'note', 2);
        view.burst(e.trap.x, e.trap.y, 0xc8d0da, 12);
        break;
      case 'death':
        sfx('death');
        if (game.mode === 'campaign') game.campaignScore += 100;
        hud.float(`+${e.loot}g`, e.hero.x, e.hero.y, 'gold', 1.6);
        view.burst(e.hero.x, e.hero.y, 0xffc247, 16);
        break;
      case 'waveClear':
        playMusic('music-build');
        hud.toast(
          game.mode === 'endless'
            ? `Wave ${e.wave} survived. Next wave is bigger.`
            : 'Wave cleared. Spend your loot. The next heroes remember what hurt them.'
        );
        game.selected = sim.level.traps.find((t) => sim.gold >= TRAPS[t].cost) || null;
        hud.showInfo(game.selected);
        break;
      case 'lose':
        sfx('lose');
        setTimeout(onLose, 700);
        break;
      case 'win':
        sfx('win');
        if (game.mode === 'campaign') game.campaignScore += sim.gold;
        setTimeout(onWin, 900);
        break;
    }
  }
  sim.events.length = 0;
}

async function onLose() {
  game.paused = true;
  const sim = game.sim;
  if (game.mode === 'endless') {
    const score = currentScore();
    saveLocalBest('endless', score);
    await screens.submitFlow({
      mode: 'endless',
      score,
      waves: sim.waveIndex,
      title: `Fell on wave ${sim.waveIndex + 1}`,
      text: `You held for ${sim.waveIndex} wave${sim.waveIndex === 1 ? '' : 's'} and stopped ${sim.kills} hero${sim.kills === 1 ? '' : 'es'}.`,
    });
    toMenu();
    return;
  }
  const actions =
    game.mode === 'campaign'
      ? [
          { label: 'Retry level (−150)', primary: true, onClick: restart },
          { label: 'Quit to menu', onClick: toMenu },
        ]
      : [
          { label: 'Retry', primary: true, onClick: restart },
          { label: 'Edit dungeon', onClick: () => editor.open() },
          { label: 'Menu', onClick: toMenu },
        ];
  screens.showCard(
    `<h2>A hero got through.</h2>
     <p class="sub">The treasure is gone</p>
     <p>They walked out with your gold. Rebuild and try again.</p>`,
    actions
  );
}

async function onWin() {
  game.paused = true;
  if (game.mode === 'custom') {
    screens.showCard(`<h2>No one gets the gold.</h2><p class="sub">Custom Dungeon</p><p>Your dungeon held.</p>`, [
      { label: 'Play again', primary: true, onClick: restart },
      { label: 'Edit dungeon', onClick: () => editor.open() },
      { label: 'Menu', onClick: toMenu },
    ]);
    return;
  }
  const last = game.levelIndex === LEVELS.length - 1;
  if (!last) {
    screens.showCard(
      `<h2>No one gets the gold.</h2>
       <p class="sub">Level cleared · score ${game.campaignScore.toLocaleString()}</p>
       <p>Gold you didn't spend counts toward your score. The guild is sending more.</p>`,
      [
        {
          label: 'Next level',
          primary: true,
          onClick: () => {
            const next = game.levelIndex + 1;
            saveStory({ prologueDone: true, level: next, levelName: LEVELS[next].name });
            startLevel('campaign', next);
          },
        },
      ]
    );
    return;
  }
  saveLocalBest('campaign', game.campaignScore);
  await screens.submitFlow({
    mode: 'campaign',
    score: game.campaignScore,
    waves: LEVELS.reduce((n, l) => n + l.waves.length, 0),
    title: 'Campaign complete. You are the dungeon.',
    text: 'Every hero has fallen. Put your dungeon on the board.',
  });
  toMenu();
}

// ---- Loop ----
let last = performance.now();
function frame(now) {
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now;
  const sim = game.sim;
  if (sim) {
    if (!game.paused && game.mode) sim.update(dt);
    if (game.mode) handleEvents();
    else sim.events.length = 0;
    view.sync(sim, dt);
    if (game.mode) {
      const label = game.mode === 'campaign' ? `Level ${game.levelIndex + 1}/${LEVELS.length}` : game.mode === 'endless' ? 'Endless' : 'Custom';
      hud.update(sim, { label, selected: game.selected, score: currentScore(), view: view.getView() });
      if (sim.phase === 'raid') refreshHover();
    }
  }
  if (world && engine.stage?.scene === world.scene) {
    if (prologue) prologue.update(dt);
    else if (player && world.mode === 'play') player.update(dt);
    world.update(dt);
  }
  // A crosshair stands in for the cursor while it is captured and you are walking.
  storyUI.crosshair(Boolean(game.mode === 'prologue' && player?.control && input.locked && !prologue?.paused));
  engine.render(dt);
  requestAnimationFrame(frame);
}

function escapeHtml(s) {
  return String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
}

// ---- Boot: the world loads behind the title; entering it opens the menu ----
requestAnimationFrame(frame);
const title = createTitle(document.querySelector('#title'), {
  onEnter() {
    onInteract();
    toMenu();
  },
});
title.setProgress(0.02);
const aniso = Math.min(8, engine.renderer.capabilities.getMaxAnisotropy());
Promise.all([loadWorldAssets((p) => title.setProgress(0.02 + p * 0.88), aniso), loadModels(HERO_ORDER)])
  .then(async ([assets]) => {
    world = createWorld(engine, assets);
    showBackdrop();
    title.setProgress(0.95);
    // compile every shader now, so the first frames after Enter don't stutter
    await engine.renderer.compileAsync(world.scene, world.camera).catch(() => {});
    title.setProgress(1);
    title.ready();
  })
  .catch((err) => {
    console.error('The world could not load; showing the dungeon instead.', err);
    showBackdrop();
    title.ready();
  });

// Dev-only handle for playtesting from the console.
if (import.meta.env.DEV) {
  window.__game = {
    game,
    get sim() {
      return game.sim;
    },
    view,
    engine,
    get world() {
      return world;
    },
    get player() {
      return player;
    },
    walk: walkWorld,
    startLevel,
    toMenu,
    tileToScreen: (x, y, h = 0) => view.toScreen(x, y, h),
  };
}
