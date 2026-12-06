// The first screen: the live world behind a wordmark and one prompt, "Enter the World".
// Entering is the first user gesture, so it is where fullscreen and audio get unlocked.

export function createTitle(root, { onEnter }) {
  root.innerHTML = `
    <div class="title" role="dialog" aria-label="Dungeon Architect: The Monolith">
      <h1 class="wordmark"><span class="w1">Dungeon Architect</span><span class="w2">The Monolith</span></h1>
      <div class="seam" aria-hidden="true"></div>
      <div class="enter">
        <button class="prompt" type="button" disabled>Enter the World</button>
        <div class="load" role="progressbar" aria-label="Loading the world" aria-valuemin="0" aria-valuemax="100" aria-valuenow="0"><i></i></div>
        <p class="hint">Waking the Monolith…</p>
      </div>
      <p class="foot">Music by 21st dragon · Environments from Poly Haven</p>
    </div>`;
  const el = root.querySelector('.title');
  const prompt = el.querySelector('.prompt');
  const bar = el.querySelector('.load');
  const hint = el.querySelector('.hint');
  let isReady = false;
  let entered = false;

  function setProgress(p) {
    const v = Math.max(0, Math.min(1, p));
    bar.style.setProperty('--p', v);
    bar.setAttribute('aria-valuenow', String(Math.round(v * 100)));
  }

  function ready() {
    if (isReady) return;
    isReady = true;
    setProgress(1);
    bar.classList.add('done');
    prompt.disabled = false;
    hint.textContent = 'Press any key · F toggles fullscreen';
    prompt.focus({ preventScroll: true });
  }

  function enter(e) {
    if (!isReady || entered) return;
    if (e?.type === 'keydown') {
      if (['Shift', 'Control', 'Alt', 'Meta', 'Tab', 'f', 'F'].includes(e.key)) return;
      // Stop Enter/Space from also activating the menu button that takes focus next.
      e.preventDefault();
    }
    entered = true;
    window.removeEventListener('keydown', enter);
    el.classList.add('leaving');
    setTimeout(() => (root.innerHTML = ''), 1300);
    onEnter();
  }

  el.addEventListener('click', enter);
  window.addEventListener('keydown', enter);

  return { setProgress, ready, get open() {
    return !entered;
  } };
}
