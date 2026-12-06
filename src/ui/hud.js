// In-game DOM HUD: top bar, trap palette, gates button, floating labels, toasts.

import { TRAPS, TRAP_ORDER, dmgLabel } from '../core/defs.js';
import { icon, TRAP_ICON } from './icons.js';

export function createHud(root, handlers) {
  root.innerHTML = `
    <div class="topbar">
      <div class="level plate"><span class="lvl-num"></span><span class="lvl-name"></span></div>
      <div class="wave plate"></div>
      <div class="right">
        <div class="views" role="group" aria-label="Camera view (V)">
          <button data-view="top" title="Top-down view (V)">Top</button>
          <button data-view="angled" title="Angled view (V)">Angled</button>
          <button data-view="side" title="Side view through glass (V)">Side</button>
        </div>
        <div class="score plate" hidden><span class="score-label">Score</span><span class="score-val"></span></div>
        <div class="resource plate" title="Gold">${icon('coin', { label: 'Gold' })}<span class="gold-val"></span></div>
        <button class="icon-btn guide-btn" title="Codex: traps and heroes (G)" aria-label="Open the codex">${icon('codex')}</button>
        <button class="icon-btn fs-btn" title="Fullscreen (F)" aria-label="Toggle fullscreen">${icon('fullscreen')}</button>
        <button class="icon-btn pause-btn" title="Menu (Esc)" aria-label="Pause menu">${icon('menu')}</button>
      </div>
    </div>
    <div class="phase-hint"></div>
    <div class="bottombar">
      <div class="palette" role="toolbar" aria-label="Traps"></div>
      <div class="trap-info plate"></div>
      <button class="gates btn-primary slit">${icon('gate')}Open the gates <kbd>Space</kbd></button>
    </div>
    <div class="floaters"></div>
  `;
  const $ = (s) => root.querySelector(s);
  const palette = $('.palette');
  const info = $('.trap-info');
  const gates = $('.gates');
  const hint = $('.phase-hint');
  const floaters = $('.floaters');
  const labels = [];

  const buttons = TRAP_ORDER.map((type, i) => {
    const def = TRAPS[type];
    const b = document.createElement('button');
    b.className = 'trap-btn slit';
    b.dataset.type = type;
    b.innerHTML = `
      <span class="key">${i + 1}</span>
      <span class="icon">${icon(TRAP_ICON[type])}</span>
      <span class="name">${def.name}</span>
      <span class="meta"><span class="cost">${def.cost}g</span><span class="mode mode-${def.mode}">${def.mode === 'active' ? 'click' : 'auto'}</span></span>
      <span class="dmg${def.kills ? ' kill' : ''}">${dmgLabel(type)}</span>`;
    b.addEventListener('click', () => handlers.select(type));
    b.addEventListener('mouseenter', () => showInfo(type));
    b.addEventListener('mouseleave', () => showInfo(handlers.selected()));
    palette.appendChild(b);
    return b;
  });
  gates.addEventListener('click', () => handlers.openGates());
  $('.fs-btn').addEventListener('click', () => handlers.toggleFullscreen());
  $('.guide-btn').addEventListener('click', () => handlers.guide());
  const viewButtons = [...root.querySelectorAll('[data-view]')];
  viewButtons.forEach((b) => b.addEventListener('click', () => handlers.setView(b.dataset.view)));
  $('.pause-btn').addEventListener('click', () => handlers.pause());

  function showInfo(type) {
    if (info.dataset.raid) return;
    if (!type) {
      info.innerHTML = `<span class="muted">Pick a trap, then click a tile. Right-click sells for a full refund.</span>`;
      return;
    }
    const d = TRAPS[type];
    info.innerHTML = `<span><strong>${d.name}</strong> · <span class="info-dmg">${dmgLabel(type)}</span> · ${d.area} · ${d.desc}</span>`;
  }
  showInfo(null);

  function update(sim, ctx) {
    $('.lvl-num').textContent = ctx.label;
    $('.lvl-name').textContent = sim.level.name;
    if (sim.phase === 'raid' && !info.dataset.raid) {
      info.dataset.raid = '1';
      info.innerHTML = `<span><strong>Raid!</strong> Passive traps work on their own. Click a glowing <strong>Arrow Wall</strong>, <strong>Trapdoor</strong> or <strong>Blade</strong> as a hero passes.</span>`;
    } else if (sim.phase !== 'raid' && info.dataset.raid) {
      delete info.dataset.raid;
      showInfo(ctx.selected);
    }
    const total = sim.waveCount;
    const idx = Number.isFinite(total) ? Math.min(sim.waveIndex, total - 1) : sim.waveIndex;
    $('.wave').innerHTML = `${icon('wave')}<span>Wave <strong>${idx + 1}</strong>${Number.isFinite(total) ? ` of ${total}` : ''}</span><span class="muted">${sim
      .waveAt(idx)
      .map(cap)
      .join(', ')}</span>`;
    $('.gold-val').textContent = sim.gold;
    for (const b of viewButtons) {
      const on = b.dataset.view === ctx.view;
      b.classList.toggle('on', on);
      b.setAttribute('aria-pressed', String(on));
    }
    const scoreBox = $('.score');
    scoreBox.hidden = ctx.score == null;
    if (ctx.score != null) $('.score-val').textContent = ctx.score.toLocaleString();

    const building = sim.phase === 'build';
    root.classList.toggle('is-raid', sim.phase === 'raid');
    let key = 0;
    for (const b of buttons) {
      const type = b.dataset.type;
      const locked = !sim.level.traps.includes(type);
      b.hidden = locked;
      if (!locked) b.querySelector('.key').textContent = ++key;
      b.disabled = !building || sim.gold < TRAPS[type].cost;
      b.classList.toggle('selected', ctx.selected === type && building);
    }
    gates.hidden = !building;
    hint.textContent =
      sim.phase === 'raid'
        ? 'Heroes inside! Click glowing traps to fire them.'
        : sim.phase === 'build'
          ? sim.memory.size
            ? `The heroes remember ${sim.memory.size} of your trap${sim.memory.size > 1 ? 's' : ''}. Move them (right-click to sell) to fool the next wave.`
            : 'Build phase. Place traps, then open the gates.'
          : '';

    // floating labels follow world positions
    const now = performance.now();
    for (let i = labels.length - 1; i >= 0; i--) {
      const l = labels[i];
      const age = (now - l.born) / 1000;
      if (age > l.life) {
        l.el.remove();
        labels.splice(i, 1);
        continue;
      }
      const p = handlers.toScreen(l.x, l.y, l.h + age * 0.6);
      l.el.style.transform = `translate(${p.x}px, ${p.y}px) translate(-50%, -100%)`;
      l.el.style.opacity = String(Math.min(1, (l.life - age) * 2));
    }
  }

  function float(text, x, y, kind = '', life = 1.6, h = 1.4) {
    const el = document.createElement('div');
    el.className = `floater ${kind}`;
    el.textContent = text;
    floaters.appendChild(el);
    labels.push({ el, x, y, h, life, born: performance.now() });
  }

  function clearFloaters() {
    for (const l of labels) l.el.remove();
    labels.length = 0;
  }

  function toast(text) {
    const el = document.createElement('div');
    el.className = 'toast';
    el.textContent = text;
    root.appendChild(el);
    setTimeout(() => el.remove(), 2600);
  }

  // Visible trap keys map to the visible buttons, in order.
  function trapForKey(n) {
    const visible = buttons.filter((b) => !b.hidden);
    return visible[n - 1]?.dataset.type || null;
  }

  return { update, float, toast, showInfo, clearFloaters, trapForKey, show: (on) => root.classList.toggle('off', !on) };
}

const cap = (s) => s[0].toUpperCase() + s.slice(1);
