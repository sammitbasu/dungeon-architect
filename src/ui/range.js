// Range inputs draw their filled part from --v (see `.field input[type=range]` in style.css),
// because Chromium has no pseudo-element for the filled side of the track.

export function syncRange(el) {
  const min = Number(el.min) || 0;
  const max = Number(el.max) || 100;
  el.style.setProperty('--v', `${((Number(el.value) - min) / (max - min)) * 100}%`);
}

// Fill now and follow every change.
export function wireRange(el) {
  syncRange(el);
  el.addEventListener('input', () => syncRange(el));
}
