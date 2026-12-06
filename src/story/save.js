// The story save: where the campaign stands, the Mercy/Dread balance, the name the Heart gave
// you, and the lore you have read. One slot for now (save slots come with Plan 4).

import { loadJSON, saveJSON } from '../settings.js';

const KEY = 'da.story';
const ACTS = ['Act I', 'Act II', 'Act III', 'Act IV', 'Finale'];

export function loadStory() {
  return loadJSON(KEY, null);
}

export function saveStory(patch) {
  const next = { prologueDone: false, level: 0, mercy: 0, dread: 0, name: '', codex: [], ...(loadStory() || {}), ...patch };
  saveJSON(KEY, next);
  return next;
}

export function clearStory() {
  saveJSON(KEY, null);
}

// For the menu's Continue button.
export function storySummary(save) {
  if (!save) return null;
  if (!save.prologueDone) return { chapter: 'Prologue', levelName: 'The Ashwood' };
  const act = ACTS[Math.min(ACTS.length - 1, Math.floor((save.level || 0) / 3))];
  return { chapter: act, levelName: save.levelName || `Level ${(save.level || 0) + 1}` };
}
