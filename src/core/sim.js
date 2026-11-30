// The game simulation. Pure logic: the renderer and HUD read its state each frame,
// and send player intent through place / sell / fire / startRaid.
// Retrying a level = calling createSim(level) again; nothing is shared between sims.

import { parseMap, isFloor, isWall, DIRS, key } from './grid.js';
import { findPath } from './pathfind.js';
import {
  TRAPS,
  HEROES,
  LEARN_COST,
  LEARN_LINE_COST,
  DISARM_TIME,
  SPAWN_GAP,
} from './defs.js';

export function createSim(level) {
  const grid = parseMap(level.map);
  let nextId = 1;

  const sim = {
    level,
    grid,
    phase: 'build',
    gold: level.gold,
    traps: [],
    heroes: [],
    memory: new Set(), // ids of traps the heroes have learned about
    waveIndex: 0,
    events: [],
    time: 0,
    spawnQueue: [],

    trapAt(x, y) {
      return sim.traps.find((t) => t.x === x && t.y === y) || null;
    },

    canPlace(type, x, y) {
      const def = TRAPS[type];
      if (!def || sim.phase !== 'build') return false;
      if (!level.traps.includes(type)) return false;
      if (sim.gold < def.cost) return false;
      if (sim.trapAt(x, y)) return false;
      if (def.mount === 'floor') {
        if (!isFloor(grid, x, y)) return false;
        if (x === grid.start.x && y === grid.start.y) return false;
        if (x === grid.treasure.x && y === grid.treasure.y) return false;
        return true;
      }
      return isWall(grid, x, y) && arrowLine(grid, x, y, def.range).length > 0;
    },

    place(type, x, y) {
      if (!sim.canPlace(type, x, y)) return false;
      const def = TRAPS[type];
      const trap = { id: nextId++, type, x, y, cd: 0, openT: 0 };
      if (type === 'arrow') trap.line = arrowLine(grid, x, y, def.range);
      sim.traps.push(trap);
      sim.gold -= def.cost;
      return true;
    },

    sell(x, y) {
      if (sim.phase !== 'build') return false;
      const trap = sim.trapAt(x, y);
      if (!trap) return false;
      sim.traps.splice(sim.traps.indexOf(trap), 1);
      sim.memory.delete(trap.id);
      sim.gold += TRAPS[trap.type].cost;
      return true;
    },

    fire(x, y) {
      if (sim.phase !== 'raid') return false;
      const trap = sim.trapAt(x, y);
      if (!trap) return false;
      const def = TRAPS[trap.type];
      if (def.mode !== 'active' || trap.cd > 0) return false;
      trap.cd = def.cooldown;
      sim.events.push({ type: 'fire', trap });
      if (trap.type === 'arrow') {
        for (const h of livingHeroes()) {
          const tx = Math.round(h.x);
          const ty = Math.round(h.y);
          if (trap.line.some((t) => t.x === tx && t.y === ty)) hurt(h, def.dmg, trap);
        }
      } else if (trap.type === 'pit') {
        trap.openT = def.open;
      }
      return true;
    },

    startRaid() {
      if (sim.phase !== 'build') return false;
      sim.phase = 'raid';
      sim.heroes = [];
      sim.spawnQueue = level.waves[sim.waveIndex].map((type, i) => ({ type, at: i * SPAWN_GAP }));
      sim.raidTime = 0;
      for (const t of sim.traps) {
        t.cd = 0;
        t.openT = 0;
      }
      return true;
    },

    update(dt) {
      sim.time += dt;
      if (sim.phase !== 'raid') return;
      sim.raidTime += dt;

      while (sim.spawnQueue.length && sim.spawnQueue[0].at <= sim.raidTime) {
        spawn(sim.spawnQueue.shift().type);
      }

      for (const t of sim.traps) {
        t.cd = Math.max(0, t.cd - dt);
        if (t.openT > 0) {
          t.openT = Math.max(0, t.openT - dt);
          for (const h of livingHeroes()) {
            if (Math.round(h.x) === t.x && Math.round(h.y) === t.y) kill(h, t);
          }
        }
      }

      for (const h of livingHeroes()) moveHero(h, dt);

      if (sim.heroes.some((h) => h.state === 'escaped')) {
        sim.phase = 'lost';
        sim.events.push({ type: 'lose' });
        return;
      }
      if (!sim.spawnQueue.length && sim.heroes.every((h) => h.state === 'dead')) {
        sim.waveIndex++;
        if (sim.waveIndex >= level.waves.length) {
          sim.phase = 'won';
          sim.events.push({ type: 'win' });
        } else {
          sim.phase = 'build';
          sim.events.push({ type: 'waveClear', wave: sim.waveIndex });
        }
      }
    },

    pathCost(x, y) {
      let c = 0;
      for (const t of sim.traps) {
        if (!sim.memory.has(t.id)) continue;
        if (t.x === x && t.y === y) c += LEARN_COST;
        else if (t.line && t.line.some((l) => l.x === x && l.y === y)) c += LEARN_LINE_COST;
      }
      return c;
    },
  };

  function livingHeroes() {
    return sim.heroes.filter((h) => h.state === 'walk');
  }

  function spawn(type) {
    const def = HEROES[type];
    sim.heroes.push({
      id: nextId++,
      type,
      hp: def.hp,
      maxHp: def.hp,
      x: grid.start.x,
      y: grid.start.y,
      next: null,
      slowT: 0,
      pauseT: 0,
      disarmTarget: null,
      disarms: def.disarms,
      state: 'walk',
      hitFlash: 0,
    });
    sim.events.push({ type: 'spawn', heroType: type });
  }

  function learn(trap, hero) {
    if (sim.memory.has(trap.id)) return;
    sim.memory.add(trap.id);
    sim.events.push({ type: 'learn', trap, hero });
  }

  function hurt(h, dmg, trap) {
    if (h.state !== 'walk') return;
    h.hp -= dmg;
    h.hitFlash = 0.25;
    sim.events.push({ type: 'hit', hero: h, dmg, trap });
    learn(trap, h);
    if (h.hp <= 0) kill(h, trap);
  }

  function kill(h, trap) {
    if (h.state !== 'walk') return;
    h.hp = 0;
    h.state = 'dead';
    sim.gold += HEROES[h.type].loot;
    learn(trap, h);
    sim.events.push({ type: 'death', hero: h, loot: HEROES[h.type].loot });
  }

  function chooseNext(h) {
    const from = { x: Math.round(h.x), y: Math.round(h.y) };
    const path = findPath(grid, from, grid.treasure, sim.pathCost);
    h.next = path && path.length ? path[0] : null;
    if (!h.next) return;
    const trap = sim.trapAt(h.next.x, h.next.y);
    if (
      trap &&
      h.disarms > 0 &&
      TRAPS[trap.type].mode === 'passive' &&
      sim.memory.has(trap.id)
    ) {
      h.disarms--;
      h.pauseT = DISARM_TIME;
      h.disarmTarget = trap.id;
    }
  }

  function enterTile(h) {
    const x = Math.round(h.x);
    const y = Math.round(h.y);
    if (x === grid.treasure.x && y === grid.treasure.y) {
      h.state = 'escaped';
      sim.events.push({ type: 'escape', hero: h });
      return;
    }
    const trap = sim.trapAt(x, y);
    if (!trap) return;
    const def = TRAPS[trap.type];
    if (trap.type === 'spike' && trap.cd <= 0) {
      trap.cd = def.rearm;
      sim.events.push({ type: 'fire', trap });
      hurt(h, def.dmg, trap);
    } else if (trap.type === 'slime') {
      h.slowT = def.slowTime;
      learn(trap, h);
    }
  }

  function moveHero(h, dt) {
    h.hitFlash = Math.max(0, h.hitFlash - dt);
    h.slowT = Math.max(0, h.slowT - dt);
    if (h.pauseT > 0) {
      h.pauseT -= dt;
      if (h.pauseT <= 0 && h.disarmTarget != null) {
        const trap = sim.traps.find((t) => t.id === h.disarmTarget);
        if (trap) {
          sim.traps.splice(sim.traps.indexOf(trap), 1);
          sim.memory.delete(trap.id);
          sim.events.push({ type: 'disarm', hero: h, trap });
        }
        h.disarmTarget = null;
      }
      return;
    }
    if (!h.next) chooseNext(h);
    if (!h.next || h.pauseT > 0) return;
    const speed = HEROES[h.type].speed * (h.slowT > 0 ? TRAPS.slime.slow : 1);
    let step = speed * dt;
    const dx = h.next.x - h.x;
    const dy = h.next.y - h.y;
    const dist = Math.hypot(dx, dy);
    if (dist <= step) {
      h.x = h.next.x;
      h.y = h.next.y;
      h.next = null;
      enterTile(h);
    } else {
      h.x += (dx / dist) * step;
      h.y += (dy / dist) * step;
    }
  }

  return sim;
}

// Floor tiles an arrow wall at (x, y) covers: the longest straight floor run from one side.
export function arrowLine(grid, x, y, range) {
  let best = [];
  for (const d of DIRS) {
    const line = [];
    for (let i = 1; i <= range; i++) {
      const tx = x + d.x * i;
      const ty = y + d.y * i;
      if (!isFloor(grid, tx, ty)) break;
      line.push({ x: tx, y: ty });
    }
    if (line.length > best.length) best = line;
  }
  return best;
}

export { key };
