# aaravxjimothy

**Dungeon Architect**: our entry for the Pixel Forge MEGA Jam (theme: *Roles Reversed*).
You're not the hero clearing the dungeon. You're the dungeon clearing the hero.

Built with Three.js + Vite. 3D assets are built in Blender 5.3.

## Run it

```
npm install
npm run dev      # http://localhost:5173
npm test         # simulation + level tests
npm run build    # static build in dist/, ready to zip for itch.io (HTML5)
```

## Modes

- **Campaign**: 5 levels that introduce every trap and hero. Score goes on the global leaderboard.
- **Endless**: waves that never stop, on the Arena map. Score goes on the global leaderboard.
- **Custom Dungeon**: paint your own map, set the gold, allowed traps and the raiders of each wave.
  Save in the browser or share as a code.

The game enters fullscreen on the first menu click (browsers require a click first); **F** toggles it.
On itch.io, tick "Click to launch in fullscreen" / "Fullscreen button" in the embed options.

## How to play

- **Build phase:** pick a trap (keys 1–6), click a tile. Right-click sells for a full refund.
  Space opens the gates.
- **Raid phase:** spikes and slime trigger on their own. Click glowing Arrow Walls and
  Trapdoors to fire them as heroes pass.
- **Heroes learn:** a trap that hurts a hero is remembered for the rest of the level, and later
  waves route around it. Rogues disarm passive traps they remember. Move your traps to fool them.

## Layout

- `src/core/`: pure game simulation (grid, A* pathfinding, traps, heroes, learning). No DOM.
- `src/data/levels.js`: handcrafted levels as ASCII maps
- `src/render/scene.js`: Three.js view. Placeholder art built from primitives; swap in glTF from `exports/`
- `src/ui/hud.js`: in-game HUD · `src/ui/screens.js`: menu, leaderboard, settings · `src/ui/editor.js`: custom dungeons
- `src/net/leaderboard.js`: Supabase leaderboard (project `dungeon-architect`, table `scores`)
- `src/render/models.js` + `public/models/`: optional GLB character models
- `src/audio.js` + `public/audio/README.md`: audio slots (human-made audio only; jam rule)
- `tests/`: Vitest
- `blender/`: `.blend` source files
- `exports/`: exported models (FBX / glTF) ready for the game
- `scripts/`: Blender Python scripts used to generate or process assets
- `docs/superpowers/`: design spec and implementation plan
