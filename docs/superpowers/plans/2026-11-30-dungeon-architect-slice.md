# Dungeon Architect — First Playable Slice Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** A browser-playable slice with build + raid phases, 4 traps, Knight + Rogue, hero learning, 3 levels, win/lose/retry, HUD.

**Architecture:** The game logic is a pure, DOM-free simulation (`src/core/`) that's unit-tested with Vitest. A Three.js renderer (`src/render/`) and a DOM HUD (`src/ui/`) read the sim state every frame and send player input back to the sim. Levels are ASCII maps in `src/data/levels.js`.

**Tech Stack:** Vite 6, Three.js r170+, Vitest, plain JS ES modules.

**Spec:** `docs/superpowers/specs/2026-11-30-dungeon-architect-design.md`

## Global Constraints

- No AI-generated art/music shipped. Placeholders are code primitives, and audio is file hooks only (`public/audio/*.ogg`; missing files are ignored silently).
- Static build (`npm run build` → `dist/`) must run from a relative base (`base: './'`) for itch.io.
- Controls: left-click places or fires, right-click sells (full refund in build), wheel zooms.

## Decisions taken while planning (refining the spec)

- **One level has several waves.** Between waves there's a short build phase where you spend the dead hero's loot. Hero memory lasts **across waves of the same level** and resets on retry. It's stored by tile position, so moving a trap is how you counter what heroes have learned. (The spec said "rest of the run". Position memory can't carry over between different layouts, so it's per level.)
- **Rogue disarm:** a Rogue has 2 disarm charges. When the next tile on its path holds a passive trap it **remembers**, it stops for 1 s and destroys that trap.
- **Numbers (first pass):** spike 30g / 25 dmg / re-arms in 1.5 s; slime 20g / speed ×0.5 for 3 s; arrow 50g / 35 dmg / 3 s cooldown / goes 8 tiles; pit 80g / instant kill while open (0.8 s) / 12 s cooldown. Knight 200 hp, 1.6 tiles/s, 120 loot. Rogue 110 hp, 2.6 tiles/s, 100 loot.
- **Pathfinding cost:** each floor tile costs 1. A remembered trap tile adds +25, and a tile in a remembered arrow's line adds +8.

## Review Focus

1. Placing a trap on an invalid tile (a wall for a floor trap, the start/treasure tile, an occupied tile, or not enough gold) → refused, no gold spent.
2. Firing an active trap that's still on cooldown, or clicking during the build phase → nothing happens.
3. A hero stands on a tile when a trap there is sold or moved → no crash, and the hero keeps walking.
4. Several heroes die on the same frame / the last hero dies while another reaches the chest → the loss wins (that's the defined result).
5. Retrying a level → gold, traps, memory and heroes are all fully reset.

---

### Task 1: Scaffold + grid + pathfinding
**Files:** `package.json`, `vite.config.js`, `index.html`, `src/core/grid.js`, `src/core/pathfind.js`, `tests/grid.test.js`
**Produces:** `parseMap(rows: string[]) → {w,h,tiles,start,treasure}` (tiles: `'wall'|'floor'`); `isFloor(grid,x,y)`; `findPath(grid, from, to, costFn) → [{x,y}]` (A*, 4-way).
- [ ] Tests: parses `S`/`T`; a path exists through the corridor; it avoids a +25 tile when there's a detour no more than 25 longer.
- [ ] Implement, run `npx vitest run`, commit.

### Task 2: Traps, heroes, memory, sim
**Files:** `src/core/defs.js`, `src/core/sim.js`, `src/data/levels.js`, `tests/sim.test.js`
**Produces:** `createSim(level) → sim`; `sim.place(type,x,y) → bool`; `sim.sell(x,y) → bool`; `sim.fire(x,y) → bool`; `sim.startRaid()`; `sim.update(dt)`; `sim.retry()`; `sim.events` (cleared by consumer: `{type:'hit'|'learn'|'death'|'disarm'|'fire'|'win'|'lose'|'waveClear', ...}`); state fields `phase ('build'|'raid'|'won'|'lost'), gold, traps[], heroes[], memory:Set<'x,y'>, waveIndex`.
- [ ] Tests cover: the Review Focus items 1, 2, 4, 5; a spike damages the hero and adds it to memory; a pit kills; a Rogue disarms a remembered spike; a dead hero gives loot and moves to the next wave's build phase; the hero reaching the chest gives a loss.
- [ ] Implement, run tests, commit.

### Task 3: Renderer + input + HUD + audio hooks
**Files:** `src/render/scene.js`, `src/ui/hud.js`, `src/audio.js`, `src/main.js`, `src/style.css`
- [ ] The scene builds the tile meshes from the grid and keeps the trap/hero meshes in sync with the sim. A raycast to the ground picks the tile. The hover highlight shows the arrow line preview.
- [ ] The HUD has the trap palette with costs, gold, wave counter, "Open the gates" button, banners for win/lose, floating "!" and learn notes, plus the title/tutorial overlay.
- [ ] Verify in the browser at 1440 and 1024 widths with no console errors. Play level 1 to a win and to a loss. Commit.
