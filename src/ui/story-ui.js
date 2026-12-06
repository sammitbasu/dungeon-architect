// The story layer over the 3D world: dialogue lines (typed out), choices, the name prompt,
// the current objective, the interact prompt, the stamina bar, fades and act cards.

import { fillName } from '../story/dialogue.js';

const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);

export function createStoryUI(root) {
  root.innerHTML = `
    <div class="objective hidden" aria-live="polite"><b>Objective</b><span></span></div>
    <div class="notice hidden" aria-live="polite"></div>
    <div class="interact hidden"></div>
    <div class="stamina hidden" aria-hidden="true"><i></i></div>
    <div class="crosshair hidden" aria-hidden="true"></div>
    <div class="dialogue hidden" role="dialog" aria-live="polite">
      <div class="who"></div>
      <div class="line"></div>
      <div class="choices"></div>
      <div class="cont"></div>
    </div>
    <div class="act-card hidden"><span class="act"></span><span class="act-title"></span></div>
    <div class="fade-black"></div>
  `;
  const $ = (s) => root.querySelector(s);
  const objective = $('.objective');
  const interact = $('.interact');
  const stamina = $('.stamina');
  const dialogue = $('.dialogue');
  const who = $('.who');
  const lineEl = $('.line');
  const choicesEl = $('.choices');
  const cont = $('.cont');
  const fadeEl = $('.fade-black');
  const card = $('.act-card');
  const crosshair = $('.crosshair');
  let aiming = false;

  let typing = null; // { full, shown, speed }
  let name = '';
  const reduced = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;

  function tick(dt) {
    if (!typing) return;
    typing.shown = Math.min(typing.full.length, typing.shown + dt * typing.speed);
    lineEl.textContent = typing.full.slice(0, Math.floor(typing.shown));
    if (typing.shown >= typing.full.length) {
      typing = null;
      choicesEl.hidden = false;
    }
  }

  return {
    setName(n) {
      name = n;
    },
    tick,
    // Show a line. hint: the "continue" text (scenes) or '' (barks).
    say(line, hint = '') {
      const vael = line.who === 'VAEL';
      dialogue.classList.toggle('vael', vael);
      dialogue.classList.toggle('narrator', !line.who);
      dialogue.classList.remove('hidden');
      who.textContent = line.who || '';
      who.hidden = !line.who;
      const text = fillName(line.text, name);
      typing = reduced ? null : { full: text, shown: 0, speed: vael ? 26 : 48 };
      lineEl.textContent = reduced ? text : '';
      choicesEl.innerHTML = '';
      choicesEl.hidden = !!typing;
      cont.textContent = hint;
    },
    get typing() {
      return !!typing;
    },
    finishTyping() {
      if (!typing) return;
      typing.shown = typing.full.length;
      tick(0);
    },
    choices(list, onPick) {
      choicesEl.innerHTML = list.map((c, i) => `<button type="button" data-i="${i}">${esc(c.text)}</button>`).join('');
      cont.textContent = '';
      choicesEl.querySelectorAll('button').forEach((b) =>
        b.addEventListener('click', (e) => {
          e.stopPropagation();
          onPick(Number(b.dataset.i));
        })
      );
      if (!typing) choicesEl.querySelector('button')?.focus();
    },
    // Ask for a name; resolves with it.
    askName(defaultName) {
      return new Promise((resolve) => {
        choicesEl.hidden = false;
        choicesEl.innerHTML = `<form class="name-form"><label class="sr-only" for="story-name">Your name</label><input id="story-name" maxlength="16" autocomplete="off" spellcheck="false" value="${esc(defaultName)}"><button type="submit">Answer</button></form>`;
        cont.textContent = '';
        const form = choicesEl.querySelector('form');
        const inputEl = form.querySelector('input');
        setTimeout(() => {
          inputEl.focus();
          inputEl.select();
        }, 50);
        inputEl.addEventListener('keydown', (e) => e.stopPropagation());
        form.addEventListener('submit', (e) => {
          e.preventDefault();
          resolve(inputEl.value.trim().slice(0, 16) || defaultName);
        });
      });
    },
    hideLine() {
      dialogue.classList.add('hidden');
      typing = null;
    },
    objective(text) {
      objective.classList.toggle('hidden', !text);
      if (text) objective.querySelector('span').textContent = text;
    },
    // A brief line in the corner (a Codex entry gained).
    notice(text, ms = 3600) {
      const el = root.querySelector('.notice');
      el.textContent = text;
      el.classList.remove('hidden');
      clearTimeout(el._t);
      el._t = setTimeout(() => el.classList.add('hidden'), ms);
    },
    prompt(text) {
      interact.classList.toggle('hidden', !text);
      if (text) interact.innerHTML = `<kbd>E</kbd> ${esc(text)}`;
    },
    stamina(value, show) {
      stamina.classList.toggle('hidden', !show);
      stamina.style.setProperty('--s', (value / 100).toFixed(3));
      stamina.classList.toggle('low', value < 25);
    },
    // The aim point while the mouse is captured: pointer lock hides the cursor.
    crosshair(on) {
      if (on === aiming) return;
      aiming = on;
      crosshair.classList.toggle('hidden', !on);
    },
    fade(on, ms = 1400) {
      fadeEl.style.transitionDuration = `${ms}ms`;
      fadeEl.classList.toggle('on', on);
      return new Promise((r) => setTimeout(r, ms));
    },
    async actCard(act, title, ms = 3800) {
      card.querySelector('.act').textContent = act;
      card.querySelector('.act-title').textContent = title;
      card.classList.remove('hidden');
      await new Promise((r) => setTimeout(r, ms));
      card.classList.add('hidden');
      await new Promise((r) => setTimeout(r, 900));
    },
    clear() {
      this.hideLine();
      this.objective(null);
      this.prompt(null);
      this.stamina(100, false);
      this.crosshair(false);
      card.classList.add('hidden');
    },
  };
}
