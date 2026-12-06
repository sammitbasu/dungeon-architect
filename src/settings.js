// Player settings stored in the browser. Every access is guarded: storage can be blocked.

const KEY = 'da.settings';
// quality: null = pick from the hardware (src/engine/quality.js)
const DEFAULTS = { music: 0.6, sfx: 0.8, name: '', quality: null };
let cache = null;

export function getSettings() {
  if (cache) return cache;
  try {
    cache = { ...DEFAULTS, ...JSON.parse(localStorage.getItem(KEY) || '{}') };
  } catch {
    cache = { ...DEFAULTS };
  }
  return cache;
}

export function setSetting(k, v) {
  getSettings()[k] = v;
  try {
    localStorage.setItem(KEY, JSON.stringify(cache));
  } catch {
    /* storage blocked */
  }
}

export function loadJSON(key, fallback) {
  try {
    return JSON.parse(localStorage.getItem(key)) ?? fallback;
  } catch {
    return fallback;
  }
}

export function saveJSON(key, value) {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch {
    /* storage blocked */
  }
}
