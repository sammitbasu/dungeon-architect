// Custom Dungeon editor: paint a map, choose gold, allowed traps and each wave's raiders,
// then play it, save it in the browser or share it as a code.

import { TRAPS, TRAP_ORDER, HEROES, HERO_ORDER } from '../core/defs.js';
import { parseMap } from '../core/grid.js';
import { findPath } from '../core/pathfind.js';
import { LEVELS } from '../data/levels.js';
import { loadJSON, saveJSON } from '../settings.js';
import { wireRange } from './range.js';

const SIZES = { small: [15, 9], medium: [19, 11], large: [23, 13] };
const TOOLS = [
  { id: '#', label: 'Wall', key: 'W' },
  { id: '.', label: 'Floor', key: 'E' },
  { id: 'S', label: 'Entrance', key: 'S' },
  { id: 'T', label: 'Treasure', key: 'T' },
];
const STORE = 'da.customMaps';
const MAX_WAVES = 10;
const MAX_PER_WAVE = 6;

const esc = (s) =>
  String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);

function defaultDraft() {
  const base = LEVELS[1];
  return {
    name: 'My Dungeon',
    cells: base.map.map((r) => r.split('')),
    gold: 300,
    traps: [...TRAP_ORDER],
    waves: [['knight'], ['rogue', 'knight'], ['mage', 'cleric', 'knight']],
  };
}

function blank(w, h) {
  const cells = [];
  for (let y = 0; y < h; y++) {
    const row = [];
    for (let x = 0; x < w; x++) row.push(x === 0 || y === 0 || x === w - 1 || y === h - 1 ? '#' : '.');
    cells.push(row);
  }
  cells[1][1] = 'S';
  cells[h - 2][w - 2] = 'T';
  return cells;
}

// Draft -> level object the sim understands
export function draftToLevel(d) {
  return {
    name: d.name || 'Custom Dungeon',
    intro: 'Your dungeon, your rules.',
    gold: d.gold,
    traps: d.traps,
    waves: d.waves,
    map: d.cells.map((r) => r.join('')),
    custom: true,
  };
}

export function validate(d) {
  const flat = d.cells.flat();
  const s = flat.filter((c) => c === 'S').length;
  const t = flat.filter((c) => c === 'T').length;
  if (s !== 1) return 'Place exactly one Entrance.';
  if (t !== 1) return 'Place exactly one Treasure.';
  const grid = parseMap(d.cells.map((r) => r.join('')));
  if (!findPath(grid, grid.start, grid.treasure)) return 'Heroes cannot reach the Treasure from the Entrance.';
  if (!d.traps.length) return 'Allow at least one trap.';
  if (!d.waves.length || d.waves.some((w) => !w.length)) return 'Every wave needs at least one hero.';
  return null;
}

// Share codes: base64 JSON. Imported data is checked field by field.
export function encode(d) {
  const json = JSON.stringify({ v: 1, n: d.name, m: d.cells.map((r) => r.join('')), g: d.gold, t: d.traps, w: d.waves });
  return btoa(unescape(encodeURIComponent(json)));
}

export function decode(code) {
  const o = JSON.parse(decodeURIComponent(escape(atob(code.trim()))));
  if (o.v !== 1 || !Array.isArray(o.m) || o.m.length < 3 || o.m.length > 31) throw new Error('bad map');
  const w = o.m[0].length;
  if (w < 3 || w > 31 || o.m.some((r) => typeof r !== 'string' || r.length !== w || /[^#.ST]/.test(r))) throw new Error('bad map');
  return {
    name: String(o.n || 'Shared Dungeon').slice(0, 24),
    cells: o.m.map((r) => r.split('')),
    gold: Math.max(50, Math.min(2000, Number(o.g) || 300)),
    traps: (o.t || []).filter((x) => TRAP_ORDER.includes(x)),
    waves: (o.w || [])
      .slice(0, MAX_WAVES)
      .map((wave) => (wave || []).filter((x) => HERO_ORDER.includes(x)).slice(0, MAX_PER_WAVE)),
  };
}

export function createEditor(root, { onPlay, onBack, onInteract }) {
  let draft = loadJSON('da.editorDraft', null) || defaultDraft();
  let tool = '#';
  let painting = false;

  function persist() {
    saveJSON('da.editorDraft', draft);
  }

  function open() {
    root.classList.remove('hidden');
    render();
  }

  function close() {
    root.classList.add('hidden');
  }

  function render() {
    const saved = loadJSON(STORE, []);
    const h = draft.cells.length;
    const w = draft.cells[0].length;
    root.innerHTML = `
      <div class="ed">
        <header class="ed-head">
          <div>
            <label class="ed-title" for="ed-name">Custom Dungeon · name</label>
            <input class="ed-name" id="ed-name" maxlength="24" value="${esc(draft.name)}">
          </div>
          <div class="ed-head-actions">
            <select class="ed-load" aria-label="Load a saved dungeon">
              <option value="">Load saved…</option>
              ${saved.map((m, i) => `<option value="${i}">${esc(m.name)}</option>`).join('')}
            </select>
            <button class="btn-ghost ed-back">Back</button>
          </div>
        </header>
        <div class="ed-body">
          <section class="ed-map-wrap">
            <div class="ed-tools" role="toolbar" aria-label="Paint tools">
              ${TOOLS.map((t) => `<button class="tool${t.id === tool ? ' on' : ''}" data-tool="${t.id}" aria-pressed="${t.id === tool}"><i class="sw sw-${t.label.toLowerCase()}"></i>${t.label}</button>`).join('')}
              <span class="sep"></span>
              ${Object.keys(SIZES).map((k) => `<button class="tool size" data-size="${k}">${k[0].toUpperCase() + k.slice(1)}</button>`).join('')}
            </div>
            <div class="ed-grid" style="grid-template-columns: repeat(${w}, 1fr); aspect-ratio: ${w} / ${h};">
              ${draft.cells
                .map((row, y) =>
                  row
                    .map((c, x) => {
                      const edge = x === 0 || y === 0 || x === w - 1 || y === h - 1;
                      return `<div class="cell c-${c === '#' ? 'wall' : c === '.' ? 'floor' : c === 'S' ? 'start' : 'treasure'}${edge ? ' edge' : ''}" data-x="${x}" data-y="${y}"></div>`;
                    })
                    .join('')
                )
                .join('')}
            </div>
            <p class="muted small">Drag to paint. The outer wall stays solid. Heroes walk from the Entrance to the Treasure.</p>
          </section>
          <aside class="ed-side">
            <label class="field"><span>Starting gold: <strong class="gold-out">${draft.gold}</strong></span>
              <input type="range" min="100" max="1000" step="20" value="${draft.gold}" class="ed-gold"></label>
            <div class="field"><span>Traps allowed</span>
              <div class="chips">${TRAP_ORDER.map((t) => `<button class="chip${draft.traps.includes(t) ? ' on' : ''}" data-trap="${t}" aria-pressed="${draft.traps.includes(t)}">${TRAPS[t].name}</button>`).join('')}</div>
            </div>
            <div class="field"><span>Raiders by wave</span>
              <ol class="waves">
                ${draft.waves
                  .map(
                    (wave, i) => `<li>
                    <div class="wave-heroes">${wave.map((hh, j) => `<button class="hero-chip h-${hh}" data-wave="${i}" data-idx="${j}" title="Remove">${HEROES[hh].name} ×</button>`).join('') || '<span class="muted small">Empty</span>'}</div>
                    <div class="wave-add">${HERO_ORDER.map((hh) => `<button class="add h-${hh}" data-wave="${i}" data-hero="${hh}" ${wave.length >= MAX_PER_WAVE ? 'disabled' : ''} aria-label="Add ${HEROES[hh].name} to wave ${i + 1}">+${HEROES[hh].name[0]}</button>`).join('')}
                    <button class="del" data-delwave="${i}" aria-label="Remove wave ${i + 1}">✕</button></div>
                  </li>`
                  )
                  .join('')}
              </ol>
              <button class="btn-ghost small-btn ed-addwave" ${draft.waves.length >= MAX_WAVES ? 'disabled' : ''}>+ Add wave</button>
            </div>
            <div class="field"><span>Share</span>
              <div class="share-row">
                <button class="btn-ghost small-btn ed-copy">Copy share code</button>
                <button class="btn-ghost small-btn ed-import">Paste a code</button>
              </div>
            </div>
          </aside>
        </div>
        <footer class="ed-foot">
          <p class="ed-msg" aria-live="polite"></p>
          <button class="btn-ghost ed-save">Save</button>
          <button class="btn-primary ed-play">Play this dungeon</button>
        </footer>
      </div>`;
    wire();
    check();
  }

  function check() {
    const err = validate(draft);
    const msg = root.querySelector('.ed-msg');
    msg.textContent = err || 'Ready to play.';
    msg.classList.toggle('bad', !!err);
    root.querySelector('.ed-play').disabled = !!err;
    return err;
  }

  function paintCell(el) {
    const x = Number(el.dataset.x);
    const y = Number(el.dataset.y);
    if (el.classList.contains('edge')) return;
    if (tool === 'S' || tool === 'T') {
      for (const row of draft.cells) for (let i = 0; i < row.length; i++) if (row[i] === tool) row[i] = '.';
    }
    if (draft.cells[y][x] === tool) return;
    draft.cells[y][x] = tool;
    // re-render cells only
    root.querySelectorAll('.cell').forEach((c) => {
      const v = draft.cells[c.dataset.y][c.dataset.x];
      c.className = `cell c-${v === '#' ? 'wall' : v === '.' ? 'floor' : v === 'S' ? 'start' : 'treasure'}${c.classList.contains('edge') ? ' edge' : ''}`;
    });
    persist();
    check();
  }

  function wire() {
    const $ = (s) => root.querySelector(s);
    $('.ed-back').addEventListener('click', () => {
      close();
      onBack();
    });
    $('.ed-name').addEventListener('input', (e) => {
      draft.name = e.target.value.slice(0, 24);
      persist();
    });
    root.querySelectorAll('[data-tool]').forEach((b) =>
      b.addEventListener('click', () => {
        tool = b.dataset.tool;
        render();
      })
    );
    root.querySelectorAll('[data-size]').forEach((b) =>
      b.addEventListener('click', () => {
        if (!confirm('Start a blank map at this size? The current map will be cleared.')) return;
        const [w, h] = SIZES[b.dataset.size];
        draft.cells = blank(w, h);
        persist();
        render();
      })
    );
    const grid = $('.ed-grid');
    grid.addEventListener('pointerdown', (e) => {
      onInteract?.();
      const cell = e.target.closest('.cell');
      if (!cell) return;
      painting = true;
      grid.setPointerCapture(e.pointerId);
      paintCell(cell);
    });
    grid.addEventListener('pointermove', (e) => {
      if (!painting) return;
      const el = document.elementFromPoint(e.clientX, e.clientY)?.closest('.cell');
      if (el) paintCell(el);
    });
    grid.addEventListener('pointerup', () => (painting = false));
    grid.addEventListener('pointercancel', () => (painting = false));

    wireRange($('.ed-gold'));
    $('.ed-gold').addEventListener('input', (e) => {
      draft.gold = Number(e.target.value);
      $('.gold-out').textContent = draft.gold;
      persist();
    });
    root.querySelectorAll('[data-trap]').forEach((b) =>
      b.addEventListener('click', () => {
        const t = b.dataset.trap;
        draft.traps = draft.traps.includes(t) ? draft.traps.filter((x) => x !== t) : TRAP_ORDER.filter((x) => x === t || draft.traps.includes(x));
        persist();
        render();
      })
    );
    root.querySelectorAll('[data-hero]').forEach((b) =>
      b.addEventListener('click', () => {
        draft.waves[b.dataset.wave].push(b.dataset.hero);
        persist();
        render();
      })
    );
    root.querySelectorAll('.hero-chip').forEach((b) =>
      b.addEventListener('click', () => {
        draft.waves[b.dataset.wave].splice(Number(b.dataset.idx), 1);
        persist();
        render();
      })
    );
    root.querySelectorAll('[data-delwave]').forEach((b) =>
      b.addEventListener('click', () => {
        draft.waves.splice(Number(b.dataset.delwave), 1);
        persist();
        render();
      })
    );
    $('.ed-addwave').addEventListener('click', () => {
      draft.waves.push(['knight']);
      persist();
      render();
    });
    $('.ed-copy').addEventListener('click', async () => {
      const code = encode(draft);
      try {
        await navigator.clipboard.writeText(code);
        flash('Share code copied. Anyone can paste it into their editor.');
      } catch {
        prompt('Copy this share code:', code);
      }
    });
    $('.ed-import').addEventListener('click', () => {
      const code = prompt('Paste a dungeon share code:');
      if (!code) return;
      try {
        draft = decode(code);
        persist();
        render();
        flash(`Loaded "${draft.name}".`);
      } catch {
        flash('That code is not a valid dungeon.', true);
      }
    });
    $('.ed-load').addEventListener('change', (e) => {
      const m = loadJSON(STORE, [])[e.target.value];
      if (!m) return;
      draft = structuredClone(m);
      persist();
      render();
    });
    $('.ed-save').addEventListener('click', () => {
      const saved = loadJSON(STORE, []).filter((m) => m.name !== draft.name);
      saved.unshift(structuredClone(draft));
      saveJSON(STORE, saved.slice(0, 20));
      render();
      flash(`Saved "${draft.name}" in this browser.`);
    });
    $('.ed-play').addEventListener('click', () => {
      if (check()) return;
      close();
      onPlay(draftToLevel(draft));
    });
  }

  function flash(text, bad = false) {
    const msg = root.querySelector('.ed-msg');
    msg.textContent = text;
    msg.classList.toggle('bad', bad);
  }

  return { open, close };
}
