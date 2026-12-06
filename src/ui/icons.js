// Authored interface icons: 24×24, 1.5px stroke, round joins, drawn in currentColor.

const PATHS = {
  spike: '<path d="M3 19.5h18"/><path d="M5 19.5 8 9l3 10.5"/><path d="M9.5 19.5 12 5.5l2.5 14"/><path d="M13 19.5 16 9l3 10.5"/>',
  slime:
    '<path d="M4 17c0-2.4 2.3-3.1 3.9-3.6 1.6-.5 2.2-2.4 4.1-2.4s2.6 1.9 4.2 2.5c1.6.6 3.8 1.2 3.8 3.5 0 1.3-1.3 2-2.8 2H6.8C5.3 19 4 18.3 4 17Z"/><circle cx="9" cy="7.5" r="1.4"/><circle cx="14.5" cy="5" r="0.9"/><path d="M15 16.5h1.5"/>',
  arrow: '<path d="M4.5 19.5 18.5 5.5"/><path d="M12.5 5h6.5v6.5"/><path d="M4.5 19.5 5 15.5"/><path d="M4.5 19.5l4-.5"/><path d="M7.5 16.5 8 13"/><path d="M7.5 16.5l3.5-.5"/>',
  pit: '<path d="M4 6.5h16v11H4z"/><path d="M12 6.5v11"/><path d="M9 12h1"/><path d="M14 12h1"/><path d="M2.5 20.5h19"/>',
  blade: '<circle cx="12" cy="3.6" r="1.1"/><path d="M12 4.7V12"/><path d="M4.5 12.5c2.4 4.6 12.6 4.6 15 0-3.4 1.7-11.6 1.7-15 0Z"/>',
  decoy: '<path d="M4 10.5h16V19H4z"/><path d="M4 10.5C4 7.3 6.4 5 12 5s8 2.3 8 5.5"/><path d="M4 13.5h16"/><path d="M11 13.5v2.2h2v-2.2"/>',
  coin: '<circle cx="12" cy="12" r="8"/><circle cx="12" cy="12" r="5"/><path d="M12 9.5v5"/>',
  soul: '<path d="M12 21c-3.5 0-6-2.4-6-5.6 0-3.8 3.6-5.2 4.2-9.4 2.6 1.8 3 4 2.6 6 1.1-.6 1.9-1.7 2.2-3 1.9 1.6 3 3.9 3 6.2 0 3.4-2.5 5.8-6 5.8Z"/>',
  essence: '<path d="M12 3 18 12l-6 9-6-9Z"/><path d="M12 3v18"/><path d="M6 12h12"/>',
  codex: '<path d="M5 5.5A2.5 2.5 0 0 1 7.5 3H18v15H7.5A2.5 2.5 0 0 0 5 20.5Z"/><path d="M5 20.5A2.5 2.5 0 0 1 7.5 18H18v3H7.5"/><path d="M9 7.5h5.5"/><path d="M9 10.5h3.5"/>',
  fullscreen: '<path d="M4 9V4h5"/><path d="M20 9V4h-5"/><path d="M4 15v5h5"/><path d="M20 15v5h-5"/>',
  menu: '<path d="M5 7h14"/><path d="M5 12h14"/><path d="M5 17h14"/>',
  gate: '<path d="M5 21V10a7 7 0 0 1 14 0v11"/><path d="M9 21v-7a3 3 0 0 1 6 0v7"/><path d="M3 21h18"/>',
  wave: '<path d="M5 20V9l3-4 3 4v11"/><path d="M13 20v-8l3-4 3 4v8"/><path d="M3 20h18"/>',
  close: '<path d="M6 6l12 12"/><path d="M18 6 6 18"/>',
  back: '<path d="M14.5 5.5 8 12l6.5 6.5"/>',
  next: '<path d="M9.5 5.5 16 12l-6.5 6.5"/>',
  key: '<rect x="3.5" y="6.5" width="17" height="11" rx="1.5"/><path d="M7 10h1M10.5 10h1M14 10h1M17 10h0M8 14h8"/>',
};

export const TRAP_ICON = { spike: 'spike', slime: 'slime', arrow: 'arrow', pit: 'pit', blade: 'blade', decoy: 'decoy' };

// icon('coin') → inline SVG markup; decorative unless a label is given.
export function icon(name, { cls = '', label = '' } = {}) {
  const body = PATHS[name] || PATHS.close;
  const a11y = label ? `role="img" aria-label="${label}"` : 'aria-hidden="true"';
  return `<svg class="ico ${cls}" viewBox="0 0 24 24" width="24" height="24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" ${a11y}>${body}</svg>`;
}
