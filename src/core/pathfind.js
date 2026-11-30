import { DIRS, isFloor } from './grid.js';

// A* on a 4-connected grid. costFn(x, y) returns the extra cost of entering a tile
// (base cost is 1). Returns the list of tiles from `from` (exclusive) to `to` (inclusive),
// or null when unreachable.
export function findPath(grid, from, to, costFn = () => 0) {
  const idx = (x, y) => y * grid.w + x;
  const g = new Map();
  const came = new Map();
  const open = [{ x: from.x, y: from.y, f: 0 }];
  g.set(idx(from.x, from.y), 0);
  const h = (x, y) => Math.abs(x - to.x) + Math.abs(y - to.y);

  while (open.length) {
    let best = 0;
    for (let i = 1; i < open.length; i++) if (open[i].f < open[best].f) best = i;
    const cur = open.splice(best, 1)[0];
    if (cur.x === to.x && cur.y === to.y) {
      const path = [];
      let k = idx(cur.x, cur.y);
      while (k !== idx(from.x, from.y)) {
        path.push({ x: k % grid.w, y: Math.floor(k / grid.w) });
        k = came.get(k);
      }
      return path.reverse();
    }
    const cg = g.get(idx(cur.x, cur.y));
    for (const d of DIRS) {
      const nx = cur.x + d.x;
      const ny = cur.y + d.y;
      if (!isFloor(grid, nx, ny)) continue;
      const ng = cg + 1 + costFn(nx, ny);
      const ni = idx(nx, ny);
      if (g.has(ni) && g.get(ni) <= ng) continue;
      g.set(ni, ng);
      came.set(ni, idx(cur.x, cur.y));
      open.push({ x: nx, y: ny, f: ng + h(nx, ny) });
    }
  }
  return null;
}
