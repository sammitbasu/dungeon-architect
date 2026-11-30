import { describe, it, expect } from 'vitest';
import { LEVELS, ENDLESS_LEVEL } from '../src/data/levels.js';
import { parseMap } from '../src/core/grid.js';
import { findPath } from '../src/core/pathfind.js';

describe('levels', () => {
  for (const [i, L] of [...LEVELS, ENDLESS_LEVEL].entries()) {
    it(`${L.name}: treasure is reachable`, () => {
      const g = parseMap(L.map);
      expect(findPath(g, g.start, g.treasure)).not.toBeNull();
    });
    if (i > 0) {
      it(`${L.name}: heroes have another road when they learn a trap`, () => {
        const g = parseMap(L.map);
        const p = findPath(g, g.start, g.treasure);
        const reroutes = p.slice(0, -1).some((t) => {
          const q = findPath(g, g.start, g.treasure, (x, y) => (x === t.x && y === t.y ? 25 : 0));
          return !q.some((s) => s.x === t.x && s.y === t.y);
        });
        expect(reroutes).toBe(true);
      });
    }
  }
});
