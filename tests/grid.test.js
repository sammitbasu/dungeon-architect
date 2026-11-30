import { describe, it, expect } from 'vitest';
import { parseMap, isFloor } from '../src/core/grid.js';
import { findPath } from '../src/core/pathfind.js';

const MAP = [
  '#######',
  '#S...T#',
  '#.###.#',
  '#.....#',
  '#######',
];

describe('grid', () => {
  it('parses start, treasure and walls', () => {
    const g = parseMap(MAP);
    expect(g.start).toEqual({ x: 1, y: 1 });
    expect(g.treasure).toEqual({ x: 5, y: 1 });
    expect(isFloor(g, 0, 0)).toBe(false);
    expect(isFloor(g, 2, 1)).toBe(true);
  });

  it('finds the shortest path', () => {
    const g = parseMap(MAP);
    const p = findPath(g, g.start, g.treasure);
    expect(p).toHaveLength(4);
    expect(p.at(-1)).toEqual({ x: 5, y: 1 });
  });

  it('detours around an expensive tile', () => {
    const g = parseMap(MAP);
    const p = findPath(g, g.start, g.treasure, (x, y) => (x === 3 && y === 1 ? 25 : 0));
    expect(p.some((t) => t.x === 3 && t.y === 1)).toBe(false);
    expect(p).toHaveLength(8);
  });

  it('returns null when unreachable', () => {
    const g = parseMap(['#####', '#S#T#', '#####']);
    expect(findPath(g, g.start, g.treasure)).toBeNull();
  });
});
