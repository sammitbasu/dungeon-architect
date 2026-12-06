import { describe, it, expect } from 'vitest';
import { QUALITY_PRESETS, QUALITY_ORDER, pickPreset } from '../src/engine/quality.js';

describe('quality presets', () => {
  it('picks low on phones and tablets', () => {
    expect(pickPreset({ mobile: true, cores: 8, memory: 8 })).toBe('low');
  });

  it('picks high on a strong desktop', () => {
    expect(pickPreset({ cores: 8, memory: 8 })).toBe('high');
  });

  it('picks medium on a mid-range laptop', () => {
    expect(pickPreset({ cores: 4, memory: 4 })).toBe('medium');
  });

  it('picks medium when the browser reports nothing', () => {
    expect(pickPreset({})).toBe('medium');
  });

  it('never gets cheaper from low to ultra', () => {
    for (const key of ['renderScale', 'shadowMap', 'treeDensity', 'grassDensity']) {
      const values = QUALITY_ORDER.map((q) => QUALITY_PRESETS[q][key]);
      for (let i = 1; i < values.length; i++) expect(values[i]).toBeGreaterThanOrEqual(values[i - 1]);
    }
  });
});
