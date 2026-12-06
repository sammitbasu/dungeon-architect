// Graphics quality presets. Each preset trades look for speed; the game picks one from the
// hardware the browser reports and the player can override it in Settings.

export const QUALITY_ORDER = ['low', 'medium', 'high', 'ultra'];

export const QUALITY_PRESETS = {
  low: { label: 'Low', renderScale: 0.75, shadowMap: 1024, ao: false, bloom: true, godRays: false, smaa: false, treeDensity: 0.35, grassDensity: 0.25 },
  medium: { label: 'Medium', renderScale: 0.9, shadowMap: 2048, ao: false, bloom: true, godRays: true, smaa: true, treeDensity: 0.6, grassDensity: 0.5 },
  high: { label: 'High', renderScale: 1, shadowMap: 2048, ao: true, bloom: true, godRays: true, smaa: true, treeDensity: 0.85, grassDensity: 0.8 },
  ultra: { label: 'Ultra', renderScale: 1, shadowMap: 4096, ao: true, bloom: true, godRays: true, smaa: true, treeDensity: 1, grassDensity: 1 },
};

// cores: navigator.hardwareConcurrency, memory: navigator.deviceMemory (GB), mobile: touch-first device.
export function pickPreset({ cores, memory, mobile } = {}) {
  if (mobile) return 'low';
  if (cores >= 8 && memory >= 8) return 'high';
  if ((cores && cores <= 2) || (memory && memory <= 2)) return 'low';
  return 'medium';
}

export function detectPreset() {
  const nav = typeof navigator === 'undefined' ? {} : navigator;
  const mobile = /Android|iPhone|iPad|Mobile/i.test(nav.userAgent || '') || (nav.maxTouchPoints > 1 && !/Windows|Macintosh|Linux x86/i.test(nav.userAgent || ''));
  return pickPreset({ cores: nav.hardwareConcurrency, memory: nav.deviceMemory, mobile });
}
