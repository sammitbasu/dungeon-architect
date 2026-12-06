// Full-screen overlays: main menu, cards, leaderboard, settings, name entry, pause.

import { fetchTop, submitScore, cleanName, localBest, MODES } from '../net/leaderboard.js';
import { getSettings, setSetting } from '../settings.js';
import { TRAPS, TRAP_ORDER, HEROES, HERO_ORDER, dmgLabel, reloadOf } from '../core/defs.js';
import { icon, TRAP_ICON } from './icons.js';
import { menuItems } from './menu.js';
import { QUALITY_ORDER, QUALITY_PRESETS } from '../engine/quality.js';
import { wireRange } from './range.js';

// How many hits of a trap a hero takes to die, as shown in the guide.
function hitsToKill(trap, hero) {
  const t = TRAPS[trap];
  const h = HEROES[hero];
  if (trap === 'decoy') return '–';
  if (trap === 'slime' && h.slimeImmune) return 'immune';
  if (t.kills) return h.floats ? 'floats' : '1';
  return String(Math.ceil(h.hp / t.dmg));
}

const esc = (s) =>
  String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);

export function createScreens(root, hooks) {
  root.innerHTML = `<div class="overlay hidden"><div class="card"></div></div>`;
  const overlay = root.querySelector('.overlay');
  const card = root.querySelector('.card');

  function open(html, { wide = false, menu = false } = {}) {
    card.className = `card${wide ? ' wide' : ''}${menu ? ' menu' : ''}`;
    card.innerHTML = html;
    overlay.classList.remove('hidden');
    overlay.classList.toggle('menu-bg', menu);
    return card;
  }

  function close() {
    overlay.classList.add('hidden');
  }

  function actionsRow(actions) {
    const row = document.createElement('div');
    row.className = 'actions';
    for (const a of actions) {
      const b = document.createElement('button');
      b.className = a.primary ? 'btn-primary slit' : 'btn-ghost';
      b.innerHTML = a.label;
      b.addEventListener('click', () => {
        if (!a.keepOpen) close();
        a.onClick();
      });
      row.appendChild(b);
    }
    return row;
  }

  function showCard(html, actions) {
    open(html).appendChild(actionsRow(actions));
    card.querySelector('.actions button')?.focus();
  }

  // save: { chapter, levelName } or null
  function mainMenu(go, save = null) {
    const items = menuItems(save, { endless: localBest('endless') });
    open(
      `<h1 class="wordmark"><span class="w1">Dungeon Architect</span><span class="w2">The Monolith</span></h1>
       <p class="lede">You came to conquer the dungeon. The dungeon conquered you.</p>
       <nav class="menu-list" aria-label="Main menu">
         ${items
           .map((i) => `<button class="menu-item slit${i.primary ? ' primary' : ''}" data-go="${i.go}"><span>${i.label}</span><small>${esc(i.hint)}</small></button>`)
           .join('')}
       </nav>
       <p class="credits">Music by 21st dragon</p>`,
      { menu: true }
    );
    card.querySelectorAll('[data-go]').forEach((b) =>
      b.addEventListener('click', () => {
        hooks.onInteract();
        go(b.dataset.go);
      })
    );
    card.querySelector('[data-go]').focus();
  }

  async function leaderboard(mode = 'endless', { highlight, onBack } = {}) {
    const render = (body) =>
      open(
        `<h2>Leaderboard</h2>
         <p class="sub">The dungeons no one escaped</p>
         <div class="tabs" role="tablist">
           ${Object.entries(MODES)
             .map(([m, label]) => `<button role="tab" class="tab${m === mode ? ' on' : ''}" aria-selected="${m === mode}" data-mode="${m}">${label}</button>`)
             .join('')}
         </div>
         <div class="board">${body}</div>
         <p class="muted small">${localBest(mode) ? `Your best here: ${localBest(mode).toLocaleString()}` : 'No score of yours here yet.'}</p>`,
        { wide: true }
      );
    render(`<p class="muted">Loading…</p>`);
    wire();
    try {
      const rows = await fetchTop(mode);
      render(
        rows.length
          ? `<table><thead><tr><th>#</th><th>Name</th><th>Score</th><th>Waves</th></tr></thead><tbody>
            ${rows
              .map(
                (r, i) =>
                  `<tr class="${highlight && r.name === highlight.name && r.score === highlight.score ? 'me' : ''}"><td>${i + 1}</td><td>${esc(r.name)}</td><td>${r.score.toLocaleString()}</td><td>${r.waves}</td></tr>`
              )
              .join('')}</tbody></table>`
          : `<p class="muted">No scores yet. Be the first dungeon on the board.</p>`
      );
    } catch {
      render(`<p class="muted">The leaderboard is offline right now. Your best score is still saved on this device.</p>`);
    }
    wire();

    function wire() {
      card.querySelectorAll('[data-mode]').forEach((b) =>
        b.addEventListener('click', () => leaderboard(b.dataset.mode, { highlight, onBack }))
      );
      card.appendChild(actionsRow([{ label: 'Back', primary: true, onClick: onBack || (() => hooks.toMenu()) }]));
    }
  }

  function settings(onBack) {
    const s = getSettings();
    open(
      `<h2>Settings</h2>
       <div class="field" role="group" aria-labelledby="q-label"><span id="q-label">Graphics quality</span>
         <div class="seg">
           <button data-q="" class="${s.quality ? '' : 'on'}" aria-pressed="${!s.quality}">Auto</button>
           ${QUALITY_ORDER.map((q) => `<button data-q="${q}" class="${s.quality === q ? 'on' : ''}" aria-pressed="${s.quality === q}">${QUALITY_PRESETS[q].label}</button>`).join('')}
         </div>
       </div>
       <label class="field"><span>Music volume</span><input type="range" min="0" max="1" step="0.05" value="${s.music}" data-k="music"></label>
       <label class="field"><span>Effects volume</span><input type="range" min="0" max="1" step="0.05" value="${s.sfx}" data-k="sfx"></label>
       <label class="field"><span>Leaderboard name</span><input type="text" maxlength="16" value="${esc(s.name)}" data-k="name" placeholder="Your dungeon's name"></label>
       <div class="field" role="group" aria-labelledby="d-label"><span id="d-label">Display</span>
         <div class="seg"><button class="fs-toggle">Fullscreen <kbd>F</kbd></button></div>
       </div>`
    );
    card.querySelectorAll('input[type=range]').forEach((el) => {
      wireRange(el);
      el.addEventListener('input', () => {
        setSetting(el.dataset.k, Number(el.value));
        if (el.dataset.k === 'music') hooks.onMusicVolume(Number(el.value));
      });
    });
    const name = card.querySelector('input[type=text]');
    name.addEventListener('input', () => setSetting('name', cleanName(name.value)));
    card.querySelector('.fs-toggle').addEventListener('click', hooks.toggleFullscreen);
    card.querySelectorAll('[data-q]').forEach((b) =>
      b.addEventListener('click', () => {
        setSetting('quality', b.dataset.q || null);
        hooks.onQuality?.(b.dataset.q || null);
        card.querySelectorAll('[data-q]').forEach((o) => {
          o.classList.toggle('on', o === b);
          o.setAttribute('aria-pressed', String(o === b));
        });
      })
    );
    card.appendChild(actionsRow([{ label: 'Back', primary: true, onClick: onBack }]));
  }

  function guide(onBack) {
    const trapRows = TRAP_ORDER.map((k) => {
      const t = TRAPS[k];
      return `<tr>
        <td><span class="g-icon">${icon(TRAP_ICON[k])}</span> <strong>${t.name}</strong></td>
        <td class="num">${t.cost}g</td>
        <td class="num ${t.kills ? 'kill' : ''}"><strong>${dmgLabel(k)}</strong></td>
        <td class="num">${k === 'decoy' ? '–' : reloadOf(k) ? reloadOf(k) + 's' : '–'}</td>
        <td>${t.area}</td>
        <td>${t.mode === 'active' ? 'Click to fire' : 'Steps on it'}</td>
      </tr>
      <tr class="g-desc"><td colspan="6">${t.desc}</td></tr>`;
    }).join('');
    const heroHead = HERO_ORDER.map((h) => `<th class="num">${HEROES[h].name}<br><small>${HEROES[h].hp} HP</small></th>`).join('');
    const killRows = TRAP_ORDER.filter((k) => k !== 'decoy')
      .map((k) => `<tr><td>${TRAPS[k].name}</td>${HERO_ORDER.map((h) => {
        const v = hitsToKill(k, h);
        return `<td class="num ${v === '1' ? 'kill' : isNaN(v) ? 'muted' : ''}">${v}</td>`;
      }).join('')}</tr>`)
      .join('');
    const heroCards = HERO_ORDER.map((h) => {
      const d = HEROES[h];
      return `<li><span class="g-dot" style="background:#${d.color.toString(16).padStart(6, '0')}"></span>
        <div><strong>${d.name}</strong> · ${d.hp} HP · speed ${d.speed} · loot ${d.loot}g<br>
        <span>${d.ability}</span><br><span class="muted">Tip: ${d.tip}</span></div></li>`;
    }).join('');
    open(
      `<h2>Codex</h2>
       <p class="sub">Know your dungeon, and those who come for it</p>
       <div class="guide">
         <h3>Traps</h3>
         <table class="g-table"><thead><tr><th>Trap</th><th class="num">Cost</th><th class="num">Damage</th><th class="num">Reload</th><th>Hits</th><th>Trigger</th></tr></thead>
           <tbody>${trapRows}</tbody></table>
         <h3>Hits to kill</h3>
         <table class="g-table g-kill"><thead><tr><th></th>${heroHead}</tr></thead><tbody>${killRows}</tbody></table>
         <p class="muted small">Endless mode: hero HP grows 16% every wave. Clerics heal 10 HP per second to heroes within 3 tiles.</p>
         <h3>Heroes</h3>
         <ul class="g-heroes">${heroCards}</ul>
       </div>`,
      { wide: true }
    );
    card.appendChild(actionsRow([{ label: 'Back', primary: true, onClick: onBack }]));
    card.querySelector('.actions button').focus();
  }

  // Asks for a name and posts the score. Resolves when the player is done.
  function submitFlow({ mode, score, waves, title, text }) {
    return new Promise((resolve) => {
      const s = getSettings();
      open(
        `<h2>${score.toLocaleString()} points</h2>
         <p class="sub">${esc(title)}</p>
         <p>${text}</p>
         <label class="field"><span>Name for the leaderboard</span><input type="text" maxlength="16" value="${esc(s.name)}" placeholder="Your dungeon's name" class="name-in"></label>
         <p class="status muted small" aria-live="polite"></p>`
      );
      const input = card.querySelector('.name-in');
      const status = card.querySelector('.status');
      input.focus();
      input.select();
      const row = actionsRow([
        {
          label: 'Submit score',
          primary: true,
          keepOpen: true,
          onClick: async () => {
            const name = cleanName(input.value);
            if (!name) {
              status.textContent = 'Enter a name (letters, numbers, spaces).';
              input.focus();
              return;
            }
            setSetting('name', name);
            status.textContent = 'Sending…';
            try {
              const sent = await submitScore({ name, mode, score, waves });
              leaderboard(mode, { highlight: sent, onBack: () => resolve() });
            } catch {
              status.textContent = 'Could not reach the leaderboard. Your best is saved on this device.';
            }
          },
        },
        { label: 'Skip', onClick: () => resolve() },
      ]);
      card.appendChild(row);
      input.addEventListener('keydown', (e) => {
        if (e.key === 'Enter') row.querySelector('button').click();
      });
    });
  }

  return {
    showCard,
    mainMenu,
    leaderboard,
    settings,
    guide,
    submitFlow,
    close,
    isOpen: () => !overlay.classList.contains('hidden'),
  };
}
