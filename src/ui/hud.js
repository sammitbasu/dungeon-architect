// DOM HUD: top bar, trap palette, gates button, banners, floating labels.

import { TRAPS } from '../core/defs.js';

const TRAP_ORDER = ['spike', 'slime', 'arrow', 'pit'];
const ICONS = { spike: '▲', slime: '●', arrow: '➶', pit: '▦' };

export function createHud(root, handlers) {
  root.innerHTML = `
    <div class="topbar">
      <div class="level"><span class="lvl-num"></span><span class="lvl-name"></span></div>
      <div class="wave"></div>
      <div class="gold"><span class="coin"></span><span class="gold-val"></span></div>
    </div>
    <div class="phase-hint"></div>
    <div class="bottombar">
      <div class="palette"></div>
      <div class="trap-info"></div>
      <button class="gates btn-primary">Open the gates <kbd>Space</kbd></button>
    </div>
    <div class="floaters"></div>
    <div class="overlay hidden"><div class="card"></div></div>
  `;
  const $ = (s) => root.querySelector(s);
  const palette = $('.palette');
  const info = $('.trap-info');
  const gates = $('.gates');
  const hint = $('.phase-hint');
  const overlay = $('.overlay');
  const card = $('.card');
  const floaters = $('.floaters');
  const labels = [];

  const buttons = TRAP_ORDER.map((type, i) => {
    const def = TRAPS[type];
    const b = document.createElement('button');
    b.className = 'trap-btn';
    b.dataset.type = type;
    b.innerHTML = `
      <span class="key">${i + 1}</span>
      <span class="icon icon-${type}">${ICONS[type]}</span>
      <span class="name">${def.name}</span>
      <span class="meta"><span class="cost">${def.cost}g</span><span class="mode mode-${def.mode}">${def.mode === 'active' ? 'Click' : 'Auto'}</span></span>`;
    b.addEventListener('click', () => handlers.select(type));
    b.addEventListener('mouseenter', () => showInfo(type));
    b.addEventListener('mouseleave', () => showInfo(handlers.selected()));
    palette.appendChild(b);
    return b;
  });
  gates.addEventListener('click', () => handlers.openGates());

  function showInfo(type) {
    if (!type) {
      info.innerHTML = `<span class="muted">Pick a trap, then click a tile. Right-click sells for a full refund.</span>`;
      return;
    }
    const d = TRAPS[type];
    info.innerHTML = `<strong>${d.name}</strong> · ${d.mount === 'wall' ? 'wall' : 'floor'} · ${d.desc}`;
  }
  showInfo(null);

  function update(sim, levelIndex, levelCount, selected) {
    $('.lvl-num').textContent = `Level ${levelIndex + 1}/${levelCount}`;
    $('.lvl-name').textContent = sim.level.name;
    if (sim.phase === 'raid' && !info.dataset.raid) {
      info.dataset.raid = '1';
      info.innerHTML = `<span><strong>Raid!</strong> Spikes and slime work on their own. Click a glowing <strong>Arrow Wall</strong> or <strong>Trapdoor</strong> as a hero passes.</span>`;
    } else if (sim.phase !== 'raid' && info.dataset.raid) {
      delete info.dataset.raid;
      showInfo(selected);
    }
    const waves = sim.level.waves.length;
    const shown = Math.min(sim.waveIndex + 1, waves);
    $('.wave').innerHTML = `Wave <strong>${shown}</strong>/${waves} · ${sim.level.waves[Math.min(sim.waveIndex, waves - 1)]
      .map(cap)
      .join(' + ')}`;
    $('.gold-val').textContent = sim.gold;
    const building = sim.phase === 'build';
    root.classList.toggle('is-raid', sim.phase === 'raid');
    for (const b of buttons) {
      const type = b.dataset.type;
      const locked = !sim.level.traps.includes(type);
      b.hidden = locked;
      b.disabled = !building || sim.gold < TRAPS[type].cost;
      b.classList.toggle('selected', selected === type && building);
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

  function showCard(html, actions) {
    card.innerHTML = html;
    const row = document.createElement('div');
    row.className = 'actions';
    for (const a of actions) {
      const b = document.createElement('button');
      b.className = a.primary ? 'btn-primary' : 'btn-ghost';
      b.innerHTML = a.label;
      b.addEventListener('click', () => {
        hideCard();
        a.onClick();
      });
      row.appendChild(b);
    }
    card.appendChild(row);
    overlay.classList.remove('hidden');
    row.querySelector('button')?.focus();
  }

  function hideCard() {
    overlay.classList.add('hidden');
  }

  function toast(text) {
    const el = document.createElement('div');
    el.className = 'toast';
    el.textContent = text;
    root.appendChild(el);
    setTimeout(() => el.remove(), 2600);
  }

  return { update, float, showCard, hideCard, toast, showInfo, cardOpen: () => !overlay.classList.contains('hidden') };
}

const cap = (s) => s[0].toUpperCase() + s.slice(1);
