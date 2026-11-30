# Dungeon Architect — design

Jam: Pixel Forge MEGA Jam (10 days). Theme: **Roles Reversed**.
Judged on: Gameplay, Theme usage, Visual design, Music. Browser build strongly preferred.

## Intent

In most dungeon games you're the hero. Here you're the **dungeon**. A computer-controlled hero
walks into your lair to steal your treasure. You lay traps and set them off at the right moment
to stop them. Theme pitch for the submission page: *"You're not the hero clearing the dungeon,
you're the dungeon clearing the hero."*

## Core loop (one level = one raid)

1. **Build phase** (untimed, "Open the gates" button to start). You see the level's fixed room
   layout on a grid. With a gold budget, you place traps on floor/wall tiles. You can move or sell them back for a full refund.
2. **Raid phase.** The hero enters and walks toward the treasure room using pathfinding.
   - **Passive traps** go off on their own when the hero steps on them.
   - **Active traps** are clicked to fire and have cooldowns, so the skill is in timing them.
3. **Result.**
   - The hero dies: you win and get their loot (gold) to spend on the next level.
   - The hero reaches the chest: you lose and retry the level.

## Traps (starter set: 6)

| Trap | Type | Effect |
|---|---|---|
| Spike floor | passive | Damage when stepped on, then a short re-arm time |
| Slime puddle | passive | Slows the hero for a few seconds |
| Arrow wall | active (click) | Shoots down a corridor line |
| Swinging blade | active | Large hit along an arc; long cooldown |
| Trapdoor pit | active | Instant kill if timed exactly; very long cooldown |
| Decoy chest | passive | Pulls the hero's path toward it for a while (a lure) |

## Heroes (the "learning" twist)

Each level sends one hero (two later on). Heroes learn: any trap that hurt a hero gets
**remembered for the rest of the run**. Later heroes route around it when they can, or
jump/disarm it, so you have to keep changing your layout.

- **Knight**: lots of HP, slow, no tricks.
- **Rogue**: fast; spots and disarms passive traps next to their path.
- **Mage**: blinks over pits and slime; low HP.
- **Cleric**: heals a partner; shows up in duo levels.
- **Final level: "The Chosen One"**: has every ability.

## Content scope

- 8 handcrafted levels that introduce traps and heroes one at a time, ending in the Chosen One.
- After that, an **Endless** mode that's procedural, with a score.
- The title screen tells the theme in one line, plus a short tutorial on level 1.

## Look and sound

- Low-poly 3D, angled top-down fixed camera (slight pan/zoom). Dark stone, warm torchlight,
  blue accents that echo the jam branding.
- Assets: start with code-built primitives as placeholders. Then swap in glTF models made in
  Blender (`blender/` → `exports/`), the pipeline this repo is already set up for.
- **Music and SFX must be made by people** (the jam bans AI-generated content). The code leaves
  hooks for a build-phase track, a raid track and SFX slots.

## Tech

- Vite + Three.js, plain JavaScript (ES modules), no backend. Builds to static files for itch.io.
- Grid-based level data in JSON. A* pathfinding on the grid. Heroes' learned memory lives in run state.
- Mouse controls: left-click places or fires, right-click sells, wheel zooms.

## Non-goals

- No multiplayer, accounts or saved games beyond the current run (localStorage best score only).
- No free-form dungeon digging: the layouts are fixed per level, and the traps are the expression.

## Anti-goals

- A tower-defense clone where you never touch anything during the raid. Active traps and
  timing have to matter.
- Heroes that feel random. Their learning must be readable: a "!" over the head and a
  short note like *"Rogue remembers the spikes"*.

## First milestone (this session)

A playable slice: build and raid phases, 4 traps (spike, slime, arrow, pit), Knight + Rogue,
learning memory, 3 levels, win/lose/retry, HUD. Placeholder art. Content comes next.

## Left to the builder

Exact numbers (HP, damage, cooldowns, prices), level layouts, UI styling, camera tuning.
