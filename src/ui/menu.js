// The main menu's entries. Continue leads only when there is a story save to resume.
// save: { chapter, levelName } or null

export function menuItems(save, best = {}) {
  const items = [];
  if (save) items.push({ go: 'continue', label: 'Continue', hint: `${save.chapter} · ${save.levelName}`, primary: true });
  items.push(
    { go: 'newgame', label: 'New Game', hint: 'The Ashwood, and the Monolith beyond it', primary: !save },
    { go: 'endless', label: 'Endless Siege', hint: best.endless ? `Waves that never stop · best ${best.endless.toLocaleString()}` : 'Waves that never stop' },
    { go: 'custom', label: 'Custom Dungeon', hint: 'Carve your own halls, choose the raiders' },
    { go: 'codex', label: 'Codex', hint: 'Traps, heroes, and what they remember' },
    { go: 'leaderboard', label: 'Leaderboard', hint: 'The dungeons no one escaped' },
    { go: 'settings', label: 'Settings', hint: 'Graphics, sound, name' }
  );
  return items;
}
