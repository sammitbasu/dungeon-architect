# Dungeon Architect: The Monolith

> You're not the hero clearing the dungeon. You're the dungeon clearing the hero.

A dark-fantasy RPG in the browser. You wake in the Ashwood, a night forest three days from the
last lit window in the world, and walk with Rook toward a brutalist tower standing in a flooded
gorge: the Monolith. Rook takes the stone at its heart and runs; the floor opens; the Heart,
VAEL, binds you as its Architect. From then on the heroes who raid the Monolith are your problem:
you lay the traps, spring them at the right moment, and adapt, because every hero remembers what
hurt them and the next one takes another road.

**Play it now: [dungeonarchitect.vercel.app](https://dungeonarchitect.vercel.app)**

Built with three.js. Repo: [sammitbasu/dungeon-architect](https://github.com/sammitbasu/dungeon-architect).
It started as a Pixel Forge MEGA Jam entry (theme: Roles Reversed) and grew past it.

The whole story, from the Prologue to the three endings, is drawn out in
[`docs/storyline.excalidraw`](docs/storyline.excalidraw) (open it at [excalidraw.com](https://excalidraw.com)),
with a picture of it at [`docs/storyline.png`](docs/storyline.png).

## Play

```
npm install
npm run dev      # http://localhost:5173
```

Press any key on **Enter the World**, then **New Game**. The game goes fullscreen on your first
click or key press (browsers need a gesture first). **F** toggles fullscreen.

### Controls: the Ashwood (third person)

| Action | Input |
|---|---|
| Move | **W A S D** or the arrow keys |
| Sprint (uses stamina) | **Shift** |
| Look | Mouse (the game captures the cursor; **Esc** releases it) |
| Camera distance | Mouse wheel |
| Read a stone, continue a line | **E**, **Enter**, **Space** or click |
| Pause (Resume, Skip prologue, Quit) | **Esc** |

The path runs north to the Monolith. Three standing stones along the way add entries to your
Codex; the camp, the reveal at the ridge and the gate are scenes. Choices you make (the purse at
the camp, your one question to VAEL) move your **Mercy** and **Dread**, which later acts read.

### Controls: the dungeon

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

### Modes

- **Campaign**: the Prologue in the Ashwood, then the levels inside the Monolith. Progress is
  saved in the browser; **Continue** picks up where you left off.
- **Endless**: waves that never stop, on the Arena map. Score goes on the global leaderboard.
- **Custom Dungeon**: paint your own map, set the gold, allowed traps and the raiders in each wave.
  Save it in the browser or share it as a code.

### Graphics

Settings → **Graphics quality**: Auto, Low, Medium, High or Ultra. High and Ultra add ambient
occlusion, god rays from the moon, a mirrored river and denser forest; Low and Medium keep the
bloom, fog and grade but draw less. Auto picks from your device.

### Traps and heroes

| Trap | Type | | Hero | Ability |
|---|---|---|---|---|
| Spikes | 50 dmg, auto | | Knight | 150 HP, tough and slow |
| Slime | 10 dmg + slow, auto | | Rogue | 90 HP, fast; disarms traps it remembers |
| Arrow Wall | 65 dmg down a corridor, click | | Mage | 70 HP, ignores slime, floats over trapdoors |
| Trapdoor | instant kill, click | | Cleric | 120 HP, heals heroes nearby |
| Blade | 80 dmg on 5 tiles, click | | | |
| Decoy Chest | lures and holds heroes | | | |

## Build

```
npm test         # simulation, levels, editor, terrain, controls and story tests (Vitest)
npm run build    # static build in dist/
```

Deployed with the Vercel CLI (`vercel deploy --prod`).

## Project layout

- `src/engine/`: renderer and post-processing chain (bloom, n8ao ambient occlusion, god rays,
  ACES tone mapping, a clamped colour grade, SMAA), quality presets
- `src/world/`: the exterior. `terrain.js` (the path, the gorge, height), `ground.js`, `forest.js`
  (instanced trees with LODs and impostors, plants, rocks), `gorge.js` (cliffs, the river,
  mist), `monolith.js`, `sky.js`, `shaders.js` (height fog, wind), `player.js`, `controls.js`
  (movement rules, stamina), `input.js`, `props.js` (stones, camp, the Lodestone, Rook)
- `src/story/`: dialogue, story beats, the Prologue runner, the save · `src/data/prologue-script.js`: every line
- `src/core/`: dungeon simulation (grid, A* pathfinding, traps, heroes, learning). No DOM, fully tested.
- `src/data/levels.js`: dungeon levels and the Endless arena as ASCII maps
- `src/render/`: the dungeon view · `src/ui/`: title, menus, HUD, editor, story overlay
- `src/net/leaderboard.js`: global leaderboard (Supabase). The key in it is a publishable key, safe to ship.
- `blender/`: `monolith.blend` and the scripts that build the Monolith and slim the nature scans
- `scripts/`: Poly Haven fetch, texture conversion (WebP), GLB compression
- `public/world/`: the exterior's models, textures, sky · `public/models/`, `public/textures/`: the dungeon's
- `docs/storyline.excalidraw`: the whole story · `docs/PROGRESS.md`: progress log ·
  `docs/superpowers/`: design specs and implementation plans
- `tests/`: Vitest

## Credits

| What | Who | Licence |
|---|---|---|
| Music | **21st dragon** | Used with permission |
| Forest, rocks, plants, cliff (photo scans): Fir Tree 01, Fir Sapling, Pine Sapling Small, Fern 02, Grass Medium 01, Rock Moss Set 01 & 02, Boulder 01, Rock Face 01 & 02, Namaqualand Cliff 02, Dead Tree Trunk, Tree Stump 01, Pine Roots, Root Cluster 01 | Poly Haven, [polyhaven.com/models](https://polyhaven.com/models) | [CC0 1.0](https://creativecommons.org/publicdomain/zero/1.0/) |
| Ground and Monolith textures: Forest Floor, Forest Leaves 02, Mossy Rock, Rock Wall 08, Cliff Side, Concrete Wall 008, Precast Concrete Wall | Poly Haven, [polyhaven.com/textures](https://polyhaven.com/textures) | [CC0 1.0](https://creativecommons.org/publicdomain/zero/1.0/) |
| Night sky: Qwantani Night (Pure Sky) | Poly Haven, [polyhaven.com/a/qwantani_night_puresky](https://polyhaven.com/a/qwantani_night_puresky) | [CC0 1.0](https://creativecommons.org/publicdomain/zero/1.0/) |
| The Monolith | Modelled in Blender for this game | Part of this project |
| Knight model: "King" | Quaternius, [poly.pizza/m/I1gTjmuK2m](https://poly.pizza/m/I1gTjmuK2m) | [CC0 1.0](https://creativecommons.org/publicdomain/zero/1.0/) |
| Rogue model: "Hooded Adventurer" | Quaternius, [poly.pizza/m/y9KWOVG21R](https://poly.pizza/m/y9KWOVG21R) | [CC0 1.0](https://creativecommons.org/publicdomain/zero/1.0/) |
| Mage model: "Animated Wizard" | Quaternius, [poly.pizza/m/kttbFvCl2C](https://poly.pizza/m/kttbFvCl2C) | [CC BY 3.0](https://creativecommons.org/licenses/by/3.0/) |
| Cleric model: "Adventurer" (recolored) | Quaternius, [poly.pizza/m/ZwF0K7WBmu](https://poly.pizza/m/ZwF0K7WBmu) | [CC0 1.0](https://creativecommons.org/publicdomain/zero/1.0/) |
| Dungeon floor: "Medieval Blocks 03" | Poly Haven, [polyhaven.com/a/medieval_blocks_03](https://polyhaven.com/a/medieval_blocks_03) | [CC0 1.0](https://creativecommons.org/publicdomain/zero/1.0/) |
| Dungeon walls: "Stone Brick Wall 001" | Poly Haven, [polyhaven.com/a/stone_brick_wall_001](https://polyhaven.com/a/stone_brick_wall_001) | [CC0 1.0](https://creativecommons.org/publicdomain/zero/1.0/) |
| Font: Cinzel | Natanael Gama, via Google Fonts | [SIL OFL 1.1](https://openfontlicense.org) |
| Font: Cormorant Garamond | Christian Thalmann, via Google Fonts | [SIL OFL 1.1](https://openfontlicense.org) |
| 3D engine: three.js | three.js authors | MIT |
| Post-processing: postprocessing | Raoul van Rüschen | Zlib |
| Ambient occlusion: N8AO | N8python | ISC (package) / CC0 1.0 (licence file) |
| Build tools: Vite, gltf-transform, sharp | Vite contributors; Don McCurdy; Lovell Fuller | MIT; MIT; Apache 2.0 |
| Test runner: Vitest | Vitest contributors | MIT |
| Leaderboard hosting | Supabase | Service |
| Story sheet and planning image only: Excalidraw's Virgil font, rough.js | Excalidraw; Preet Shihn | SIL OFL 1.1; MIT |

**CC BY 3.0 notice:** "Animated Wizard" by Quaternius (https://poly.pizza/m/kttbFvCl2C) is licensed
under CC BY 3.0 (https://creativecommons.org/licenses/by/3.0/). Changes: rescaled, animations trimmed
to Walk/Idle/Death, re-exported as GLB.

Code written with the help of Claude Code (Anthropic's AI coding assistant). All art, models,
textures and music are human-made and credited above; no AI image, model or music generators
were used.

Full licence texts for bundled software are in [THIRD_PARTY_LICENSES.md](THIRD_PARTY_LICENSES.md).
The same credits, ready to paste onto a store page, are in [CREDITS.md](CREDITS.md).
