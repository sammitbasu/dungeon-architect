// Grid parsing and tile queries. Pure — no DOM, no Three.js.
// Map legend: '#' wall, '.' floor, 'S' hero entrance (floor), 'T' treasure (floor).

export function parseMap(rows) {
  const h = rows.length;
  const w = Math.max(...rows.map((r) => r.length));
  const tiles = [];
  let start = null;
  let treasure = null;
  for (let y = 0; y < h; y++) {
    const row = [];
    for (let x = 0; x < w; x++) {
      const c = rows[y][x] ?? '#';
      if (c === 'S') start = { x, y };
      if (c === 'T') treasure = { x, y };
      row.push(c === '#' ? 'wall' : 'floor');
    }
    tiles.push(row);
  }
  if (!start || !treasure) throw new Error('Map needs an S and a T');
  return { w, h, tiles, start, treasure };
}

export function inBounds(grid, x, y) {
  return x >= 0 && y >= 0 && x < grid.w && y < grid.h;
}

export function isFloor(grid, x, y) {
  return inBounds(grid, x, y) && grid.tiles[y][x] === 'floor';
}

export function isWall(grid, x, y) {
  return inBounds(grid, x, y) && grid.tiles[y][x] === 'wall';
}

export const DIRS = [
  { x: 1, y: 0 },
  { x: -1, y: 0 },
  { x: 0, y: 1 },
  { x: 0, y: -1 },
];

export const key = (x, y) => `${x},${y}`;
