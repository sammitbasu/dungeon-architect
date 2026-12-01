# Dungeon Architect

> You're not the hero clearing the dungeon. You're the dungeon clearing the hero.

Our entry for the **Pixel Forge MEGA Jam** (theme: **Roles Reversed**). Heroes raid your dungeon
for its treasure; you lay the traps, spring them at the right moment, and adapt, because every hero
remembers what hurt them and the next one takes another road.

**Play it now: [dungeonarchitect.vercel.app](https://dungeonarchitect.vercel.app)**

Browser game, built with three.js. Repo: [sammitbasu/dungeon-architect](https://github.com/sammitbasu/dungeon-architect).

![Hand-drawn game plan](docs/planning.png)

*The game plan, sketched Excalidraw-style ([source](docs/planning/planning.html)).*

## Play

```
npm install
npm run dev      # http://localhost:5173
```

The game goes fullscreen on your first click (browsers require a click first). **F** toggles fullscreen.

### Controls

| Action | Input |
|---|---|
| Pick a trap | Click it in the bar, or keys **1–6** |
| Place a trap | Left-click a tile (build phase) |
| Sell a trap (full refund) | Right-click it (build phase) |
| Start the raid | **Space** or "Open the gates" |
| Fire an active trap | Left-click a glowing trap (raid phase) |
| Change camera: Top-down / Angled / Side | **V** or the view switcher in the top bar |
| Trap & hero guide (damage, reload, hits to kill) | **G** or the **?** button |
| Zoom | Mouse wheel |
| Pause menu | **Esc** or ☰ |

In **Side** view the dungeon is seen from the front through a glass pane, and its walls turn to
glass so heroes and traps are never hidden. You can click floor tiles straight through glass walls.

### Modes

- **Campaign**: 5 levels that introduce every trap and hero. Score goes on the global leaderboard.
- **Endless**: waves that never stop, on the Arena map. Score goes on the global leaderboard.
- **Custom Dungeon**: paint your own map, set the gold, allowed traps and the raiders in each wave.
  Save it in the browser or share it as a code.

### Traps and heroes

During the build phase the map shows the road the next hero will take, from the glowing
**HEROES ENTER** gate to **YOUR TREASURE**. Damage numbers are on every trap button.


| Trap | Type | | Hero | Ability |
|---|---|---|---|---|
| Spikes | 50 dmg, auto | | Knight | 150 HP, tough and slow |
| Slime | 10 dmg + slow, auto | | Rogue | 90 HP, fast; disarms traps it remembers |
| Arrow Wall | 65 dmg down a corridor, click | | Mage | 70 HP, ignores slime, floats over trapdoors |
| Trapdoor | instant kill, click | | Cleric | 120 HP, heals heroes nearby |
| Blade | 80 dmg on 5 tiles, click | | | |
| Decoy Chest | lures and holds heroes | | | |

## Build for itch.io

```
npm test         # simulation, level and editor tests (Vitest)
npm run build    # static build in dist/: zip it and upload as an HTML5 game
```

On itch.io, enable "Fullscreen button" (or "Click to launch in fullscreen") in the embed options.

## Project layout

- `src/core/`: game simulation (grid, A* pathfinding, traps, heroes, learning). No DOM, fully tested.
- `src/data/levels.js`: campaign levels and the Endless arena as ASCII maps
- `src/render/scene.js`: three.js view, camera views, glass walls · `src/render/models.js`: character models
- `src/ui/`: HUD, menus/leaderboard/settings, custom dungeon editor
- `src/net/leaderboard.js`: global leaderboard (Supabase). The key in it is a publishable key, safe to ship.
- `public/models/`: hero GLB files · `public/textures/`: stone textures · `public/audio/`: music and sound slots (see its README)
- `blender/heroes.blend`: source for the hero models
- `docs/PROGRESS.md`: **game progress log** (jam rule: daily progress)
- `docs/planning.png` + `docs/planning/planning.html`: the hand-drawn game plan
- `docs/superpowers/`: design spec and implementation plans
- `tests/`: Vitest

## Credits

| What | Who | Licence |
|---|---|---|
| Music | **21st dragon** | Used with permission |
| Knight model: "King" | Quaternius, [poly.pizza/m/I1gTjmuK2m](https://poly.pizza/m/I1gTjmuK2m) | [CC0 1.0](https://creativecommons.org/publicdomain/zero/1.0/) |
| Rogue model: "Hooded Adventurer" | Quaternius, [poly.pizza/m/y9KWOVG21R](https://poly.pizza/m/y9KWOVG21R) | [CC0 1.0](https://creativecommons.org/publicdomain/zero/1.0/) |
| Mage model: "Animated Wizard" | Quaternius, [poly.pizza/m/kttbFvCl2C](https://poly.pizza/m/kttbFvCl2C) | [CC BY 3.0](https://creativecommons.org/licenses/by/3.0/) |
| Cleric model: "Adventurer" (recolored) | Quaternius, [poly.pizza/m/ZwF0K7WBmu](https://poly.pizza/m/ZwF0K7WBmu) | [CC0 1.0](https://creativecommons.org/publicdomain/zero/1.0/) |
| Floor texture: "Medieval Blocks 03" | Poly Haven, [polyhaven.com/a/medieval_blocks_03](https://polyhaven.com/a/medieval_blocks_03) | [CC0 1.0](https://creativecommons.org/publicdomain/zero/1.0/) |
| Wall texture: "Stone Brick Wall 001" | Poly Haven, [polyhaven.com/a/stone_brick_wall_001](https://polyhaven.com/a/stone_brick_wall_001) | [CC0 1.0](https://creativecommons.org/publicdomain/zero/1.0/) |
| Font: Press Start 2P | CodeMan38, via Google Fonts | [SIL OFL 1.1](https://openfontlicense.org) |
| Font: Lato | Łukasz Dziedzic, via Google Fonts | [SIL OFL 1.1](https://openfontlicense.org) |
| 3D engine: three.js | three.js authors | MIT |
| Build tool: Vite | Vite contributors | MIT |
| Test runner: Vitest | Vitest contributors | MIT |
| Leaderboard hosting | Supabase | Service |
| Planning image only: rough.js | Preet Shihn | MIT |
| Planning image only: Virgil font | Excalidraw | [SIL OFL 1.1](https://openfontlicense.org) |

**CC BY 3.0 notice:** "Animated Wizard" by Quaternius (https://poly.pizza/m/kttbFvCl2C) is licensed
under CC BY 3.0 (https://creativecommons.org/licenses/by/3.0/). Changes: rescaled, animations trimmed
to Walk/Idle/Death, re-exported as GLB.

Code written with the help of Claude Code (Anthropic's AI coding assistant). All art, models,
textures and music are human-made and credited above.

Full licence texts for bundled software are in [THIRD_PARTY_LICENSES.md](THIRD_PARTY_LICENSES.md).
The same credits, ready to paste onto the itch.io page, are in [CREDITS.md](CREDITS.md).
