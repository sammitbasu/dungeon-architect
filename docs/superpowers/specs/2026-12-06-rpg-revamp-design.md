# Dungeon Architect: The Monolith — RPG revamp design

Supersedes the look and scope of `2026-11-30-dungeon-architect-design.md`. The jam no longer
constrains anything (no deadline, no jam rules); the user asked to "go full out".

## Intent

Turn the browser trap game into a **realistic, cinematic dark-fantasy RPG** that still keeps its
hook: *you are the dungeon*. It should feel like a premium RPG (Elden Ring / Baldur's Gate 3 mood),
not a low-quality browser game: realistic photo-scanned environments, bloom, fog, real lighting,
realistic animated characters, a serious RPG interface, deep mechanics and a full storyline.

Mood references from the user (reference only, never shipped or traced):
- Image 1: a colossal brutalist fortress in a misty cliff gorge at night, cyan light slits, a row
  of light beams along its top, wet rocks and water in front. **This is the Monolith, the exterior.**
- Image 2: a looming brutalist tower interior/exterior in grey haze, red light strips, scaffolding,
  cables, pipes. **This is the inside of the Monolith (the dungeon levels).**

## Goals

1. Opening: an **"Enter the World"** screen replaces the current start screen.
2. A **playable prologue**: a character starts in a dark forest and runs toward the huge building:
   the dungeon. Realistic, with bloom, fog and a beautiful environment.
3. **Realistic graphics everywhere**, never low-poly: Poly Haven photo-scanned models and textures,
   HDRI lighting, PBR, post-processing.
4. **Complete visual revamp** of every screen and the HUD into a dark RPG style.
5. **Real gameplay mechanics**, including systems borrowed from top RPGs (below).
6. **A whole storyline** (prologue, five acts, bosses, choices, three endings).
7. Afterwards: the **whole storyline as an Excalidraw-style sheet** in a handwriting font.

## Non-goals

Multiplayer, voice acting (text dialogue only), touch/mobile controls (desktop first; menus still
work on mobile), console builds.

## Anti-goals (failure even if it works)

- Anything that reads as low-poly, pixel-art or "browser toy".
- Losing the hook. If the player just becomes a hero clearing a dungeon, it's a generic RPG.
- A slideshow: it must hold 60 fps on a mid-range laptop at the "Medium" preset.
- AI-generated art. My call, kept even with the jam gone: all models/textures are human-made
  (Poly Haven CC0, Mixamo); Blender's AI generators are not used.

## The story: "You came to conquer the dungeon. The dungeon conquered you."

The roles reverse inside the story itself: the game opens like a classic RPG (a hero heading to a
dungeon), then the dungeon takes the hero, and you play the rest *as the dungeon*.

**Cast**
- **Wren** (you; the name is editable). A treasure-seeker of the Gilded Company.
- **Rook**, Wren's partner. Abandons Wren at the Monolith's gate to escape with a relic.
- **VAEL**, the Heart of the Monolith. An ancient voice that binds Wren as its new Architect.
  Guide, flatterer, liar. Speaks in red.
- **Maren**, the previous Architect, now a ghost in the walls. Tells the truth VAEL hides.
- **Ser Halden the Unbroken**, Gilded Company champion (Act II boss).
- **Commander Seraphine Vale** of the Order of the Dawn, who means to destroy the Monolith
  (final boss).

**Structure** (each act = levels + a boss raid; story told in dialogue scenes between raids)
- **Prologue: The Ashwood.** Playable third-person. Wren and Rook cross a night forest, find lore
  stones and an abandoned camp, reach the gorge and see the Monolith. At the gate Rook takes the
  relic and runs. Wren falls into the dark, reaches the Heart, and VAEL binds Wren. Roles reversed.
- **Act I: The Waking Stone.** Scavengers raid; VAEL teaches traps. Ends by teaching Possession.
- **Act II: The Gilded Company.** Organised raids. Boss: Ser Halden (shield phase, then charge phase).
- **Act III: Old Debts.** Rook returns leading raiders. Boss: Rook (disarms traps, smoke escapes).
  **Choice:** spare Rook (Mercy) or consume Rook (Dread).
- **Act IV: The Tithe.** Maren reveals VAEL devours each Architect after the hundredth soul. The
  Order of the Dawn's mages and clerics arrive.
- **Finale: The Dawn Siege.** Boss: Seraphine Vale (heals all, then a sun-beam phase that burns traps).
- **Endings**, from the Mercy/Dread balance and the Rook choice:
  1. *The Monolith Eternal* (Dread): you devour VAEL and become the Heart. Last shot: a new hero
     running through the forest toward you. The opening shot, repeated.
  2. *The Broken Heart* (Mercy): with Maren, you shatter the Heart. The Monolith falls and you walk
     out into the Ashwood at dawn: mortal, a hero again.
  3. *The Heir* (spared Rook): Rook stays as the new Architect and you go free. Ambiguous.

## Gameplay

### Prologue exploration (third-person)
WASD + mouse camera, Shift sprint (stamina), E interact, camera collision. About 5–8 minutes: lore
stones, the camp, Rook's dialogue, the Monolith reveal, the gate, the descent, the binding scene.

### Raids (the existing core, upgraded)
The build/raid loop, grid A* pathing and **heroes learning traps** all stay (the pure simulation
in `src/core` stays and stays tested). Added:
- **Possession** (the big new mechanic; trap + action hybrid, like the Orcs Must Die! genre).
  During a raid, press **Q** to possess the **Warden**, the dungeon's stone guardian, and fight in
  third person:
  - light combo (LMB), heavy (RMB), dodge roll with i-frames (Space), stamina;
  - **Essence** drains while possessed;
  - heroes stop to fight the Warden; knights block, rogues dodge, mages cast from range, clerics heal;
  - when the Warden falls, you return to the Architect view and possession goes on cooldown.
- **Perfect Spring** (from Clair Obscur's timing combat): fire an active trap while a hero is at the
  centre of its tile for a critical hit (×1.5, flash, brief slow-motion).
- **Veterans** (our own take, not the patented Nemesis hierarchy): a hero who escapes with loot
  comes back later in the act with a title ("Brann, Twice-Returned"), +30% HP, and the trap memory
  they left with.
- **Bosses** with phases, one per act.

### RPG systems (borrowed from the research, see below)
- **Souls → Architect level (1–30) → Codex skill tree.** Three branches of about 8 nodes each:
  - **Stone:** trap damage, rearm, Warden armour.
  - **Shadow:** decoys, **Dread** (heroes who witness a kill slow down), **Forget** (wipe one
    hero's memory of a trap).
  - **Blood:** gold per kill, soul harvest, Warden lifesteal.
- **Trap tiers I–III**, unlocked through the Codex.
- **Relics:** loot from slain heroes in four rarities (common, rare, epic, legendary), four altar
  slots, each with a modifier and a line of lore. Bosses drop named legendaries (e.g. Rook's Lockpick).
- **Dialogue with choices** that move the Mercy/Dread balance and decide the ending.
- **Journal:** the main quest plus optional objectives per level (e.g. "Win without possessing"),
  rewarding relics.
- **Codex/Bestiary:** lore entries unlocked by heroes met and lore stones found.
- **Heart Shrines:** autosave between levels; three save slots; Continue on the title screen.
- Modes kept: **Story**, **Endless Siege**, **Custom Dungeon** (editor), **Leaderboard**.

### What we take from which top RPGs (research 2026-12-06)
Top of the all-time charts: Elden Ring, Baldur's Gate 3, Mass Effect 2; 2025's best: Clair Obscur:
Expedition 33 (Game of the Year), Hades II (best action RPG).

| Game | What it does well | Our version |
|---|---|---|
| Elden Ring | environmental storytelling, item-text lore, stamina combat, Sites of Grace | lore stones, relic lore, Warden stamina, Heart Shrines |
| Baldur's Gate 3 / Mass Effect 2 | choices with consequences, multiple endings, companions | Mercy/Dread choices, three endings, VAEL and Maren |
| Clair Obscur | timing as a skill | Perfect Spring |
| Hades II | story advances on every attempt; meta-progression | VAEL and Maren react to failures; Codex and relics persist |
| Diablo / Path of Exile | loot rarity, skill trees | relics, Codex tree |
| Shadow of Mordor | enemies remember you (patented system) | Veterans: our own lighter take built on hero memory |

## Look

- **Exterior (title + prologue):** night, moonlight through cloud, cold blue-cyan palette; the
  Monolith with cyan light slits and the row of sky beams; wet rocks and shallow water before it;
  forest of photo-scanned firs and pines, ferns, moss, roots; drifting fog and fireflies.
- **Interior (raid levels):** brutalist concrete, red light strips, haze, dust motes, cables and
  scaffolding, as in image 2. Walls become tall concrete slabs, not cubes.
- **Rendering:** physical lighting, HDRI environment light, ACES tone mapping, soft shadows; post:
  bloom, height fog, light shafts, ambient occlusion, anti-aliasing, vignette, film grain, colour
  grade. Trees sway in the wind.
- **Quality presets** Low/Medium/High/Ultra, auto-picked: shadows, AO, render scale, tree density.
- **Interface:** dark RPG with thin ornamental frames, ember/gold accents (around #c9a25a) on
  near-black glass. Fonts: Cinzel for display, a readable serif for body (both SIL OFL). The
  Press Start 2P pixel font goes.
- **Enter the World screen:** the live 3D Monolith scene with a slow camera drift, the title, and
  one prompt "Enter the World" (click/any key → fullscreen → menu: Continue, New Game, Endless
  Siege, Custom Dungeon, Codex, Leaderboard, Settings).

## Approaches considered

1. **Stay on three.js + Vite and add best-in-class libraries (chosen).** Keeps the browser build,
   Vercel deploy, simulation, editor, leaderboard and 40 tests. The pmndrs `postprocessing`
   library for bloom/AO/god rays/SMAA, Rapier physics (`@dimforge/rapier3d-compat`) for the
   character controller, Blender-built GLBs compressed with gltf-transform (meshopt + KTX2).
   Realism comes from the assets and lighting.
2. **Babylon.js:** strong built-in effects, but a full rewrite for little visual gain over (1).
3. **Unreal or Godot:** the most realistic tools (Unreal), but loses the browser build and Vercel,
   and means a rewrite. Ruled out to keep the game playable from a link.

The user handed over the how ("go full out"), so (1) is my call.

## Assets

- **Poly Haven (CC0)**, about 900 MB of source files, slimmed in Blender (decimated, LODs,
  billboards for far trees, texture atlases) to about 40–60 MB for the game:
  - models: fir_tree_01, fir_sapling(_medium), pine_sapling_small, fern_02, moss_01,
    rock_moss_set_01/02, boulder_01, rock_face_01/02, namaqualand_cliff_02, dead_tree_trunk,
    tree_stump_01, pine_roots, root_cluster_01, grass_medium_01;
  - textures: forest_floor, forest_leaves_02, mossy_rock, rock_wall_08, cliff_side,
    concrete_wall_008, rough_concrete, precast_concrete_wall, pine_bark;
  - HDRIs: qwantani_night_puresky, kloppenheim_07_puresky.
- **The Monolith:** modelled in Blender from scratch (slab towers, buttresses, light slits, beams,
  scaffolding, cables) with Poly Haven concrete; ambient occlusion baked.
- **Characters: Mixamo** (Adobe; free for games, credited, not redistributed as loose files).
  Realistic, rigged, with locomotion and combat animations. Needs the user to sign in to
  mixamo.com in the browser pane (Claude never enters passwords). Roles: Wren (a hooded ranger),
  Rook, knight, rogue, mage, cleric, the Warden (a stone brute), three bosses.
- Music still from 21st dragon. Sound effects: CC0 sources, credited.

## Build order (milestones, each shippable)

1. Rendering pipeline + RPG interface theme + Enter the World screen + quality presets.
2. Prologue world: Blender assets, terrain and gorge, the Monolith, the third-person controller,
   prologue story beats through to the binding.
3. Realistic interior reskin of raid levels + Mixamo heroes.
4. Possession combat.
5. RPG systems: souls/levels/Codex, relics, save slots, dialogue and choices, journal, bestiary.
6. Story content: five acts, new levels, three bosses, three endings.
7. Storyline Excalidraw sheet, README/credits/licences/progress log, deploy to Vercel.

## Constraints

- Desktop browsers with WebGL2; first load under about 40 MB, the rest streamed per area.
- The `src/core` simulation stays pure and tested; new rules (possession damage, veterans, relic
  modifiers, progression, saves) are pure modules with Vitest tests.
- Commits and pushes as sammitbasu only (no co-author lines); public repo, so no secrets.
- Credits and licences in README, CREDITS.md and THIRD_PARTY_LICENSES.md for every new asset.

## Left to the builder

Exact level layouts for the new levels, numbers (damage, HP, costs, XP curve) tuned by playtest,
the Codex node list, relic names and lore, dialogue wording, exact Mixamo characters and clips.
UI work follows the user's playbook with **impeccable** as the lead (existing app being redesigned).
