# Game progress log

Pixel Forge MEGA Jam · theme **Roles Reversed** · game: **Dungeon Architect**

The jam asks every team to record daily progress (in Discord `#jam-progress` or a document).
This is that document: one entry per day, newest last. Copy each day's entry into `#jam-progress` too.

---

## Day 1 · 2026-11-30

**Idea.** Three pitches against the theme: *I Am The Boss*, *Dungeon Architect*, *Respawn Quota*.
Picked **Dungeon Architect**: you're the dungeon, computer-controlled heroes raid it, and they
*learn* the traps that hurt them so you have to keep changing your layout. Engine: three.js in
the browser (the jam recommends browser builds).

**Built**
- Game simulation: grid maps, A* pathfinding, traps, heroes, wave flow, and the learning rule
  (a remembered trap makes that tile expensive to path through, so heroes reroute).
- First playable slice: build phase / raid phase, Spikes, Slime, Arrow Wall, Trapdoor, Knight and
  Rogue (who disarms traps it remembers), 3 levels, win/lose/retry, HUD.
- Playtest fixes: level 3 had no path to the treasure and level 2 had no real second route.
  Both were redesigned, and a test now checks every level is winnable and has another road.
- Second pass: main menu, fullscreen, pause and settings; **Mage** (ignores slime, floats over
  trapdoors) and **Cleric** (heals nearby heroes); **Blade** and **Decoy Chest** traps; 2 more
  campaign levels; **Endless** mode; **Custom Dungeon** editor with save and share codes.
- **Global leaderboard** (Campaign and Endless) on Supabase, with server-side checks on names and scores.
- Animated character models for all four heroes (Quaternius, via Poly Pizza), recolored and
  trimmed in Blender, exported as GLB.

**Decisions**
- Hero memory is per level, not per run (memory is tied to tile positions).
- Music will come from **21st dragon**; the game ships with audio slots, not placeholder sounds.
- No AI-generated art or music in the game (jam rule). Models are human-made and credited.

**Next:** camera views, README and credits, push to GitHub, music drop-in, balance pass.

---

## Day 2 · 2026-12-01

**Built**
- **Camera views:** Top-down, Angled and **Side**. Switch with **V** or the frosted-glass switcher
  in the top bar; the choice is remembered.
- **Side view through glass:** the dungeon is seen from the front through a glass pane, and the
  walls turn to glass with glowing edges so heroes and traps are never hidden. Clicks reach floor
  tiles behind glass walls.
- README with controls, modes, full credits and licences; `THIRD_PARTY_LICENSES.md`; this log.
- Repository on GitHub: [sammitbasu/dungeon-architect](https://github.com/sammitbasu/dungeon-architect).
- **Map makeover:** stone floor and brick walls (Poly Haven CC0 photo textures), dark ground around
  the dungeon, more torchlight, drifting dust, a vignette, and bubbling acid slime.
- **Clear starting point:** a stone gate with a glowing portal and pulsing rings marked
  **HEROES ENTER**, and **YOUR TREASURE** over the chest. During the build phase the map draws the
  road the next hero will take as glowing chevrons, updating as heroes learn and decoys are placed.
- **Traps hit harder:** Spikes 30 to 50, Arrow Wall 40 to 65, Blade 45 to 80, Slime now burns for 10.
  Endless hero HP growth raised from 12% to 16% per wave to keep pressure on.
- **Trap & Hero Guide** (G or ?): damage, reload, area and trigger for every trap, a hits-to-kill
  chart per hero, and a counter tip for each hero. Damage is also on every trap button.
- **Planning image:** the whole game plan sketched Excalidraw-style (`docs/planning.png`).

**Next:** drop in 21st dragon's tracks and sound effects, balance pass with real players (the
trapdoor at a choke point is strong), itch.io page and build upload.

---

## Day 3 · 2026-12-06 · The Monolith

The jam framing is dropped: the game becomes a full dark-fantasy RPG, **Dungeon Architect: The
Monolith**. Spec: `docs/superpowers/specs/2026-12-06-rpg-revamp-design.md`; plan 1:
`docs/superpowers/plans/2026-12-06-monolith-foundation-and-prologue.md`.

**Built**
- **Engine:** one renderer and post chain for every stage: bloom, N8AO ambient occlusion, god rays
  from the moon, ACES tone mapping, a colour grade, vignette, grain, SMAA. Quality presets
  (Low to Ultra, Auto picks from the device).
- **Interface:** a dark RPG look (Cinzel and Cormorant Garamond, gold hairlines on near-black
  glass, VAEL's red). The game opens on **Enter the World** over the live 3D scene.
- **Assets:** Poly Haven CC0 photo scans (firs, ferns, grass, rocks, a cliff, forest and concrete
  textures, a night sky), slimmed in Blender into browser-sized GLBs and WebP textures.
- **The Monolith:** modelled in Blender from the reference picture: stacked concrete slabs, a
  tower crown with VAEL's two red eyes, light slits, a glowing gate, beams into the fog.
- **The world:** the Ashwood (instanced fir forest with LODs and impostor cards, wind, plants,
  rocks), a ravine down into a flooded gorge with a mirrored river and mist, height fog that
  glows toward the moon, and the Monolith at the end of the causeway. 55–70 fps on High on an
  RTX 3050 laptop.
- **Playing it:** a third-person wanderer with a lantern: walk, sprint on stamina, mouse look,
  collisions with trees and rocks, and a camera that pulls in against the ground.
- **The Prologue:** Rook leads you north and waits at each stop; three lore stones add Codex
  entries; a walking conversation; the abandoned camp and the purse (Mercy or Dread); the reveal
  at the ridge; the gate, where Rook takes the Lodestone and runs and the floor opens; the
  binding on black, where VAEL asks your name and you get one question; the Act I card; then
  the first level inside the Monolith. The story is saved and **Continue** resumes it.

**Fixed while playtesting**
- White pixels on near-black surfaces (Rook's face, plant edges): the grade's contrast pushed
  them below zero, which turned into NaN. The grade is now one clamped pass.
- The opening scene could start twice; a beat you walked around could never fire (Rook would
  wait forever and the gate would never open). Walked-past beats now still play.
- Scenes turn the camera to what they are about; the reveal looks over the ravine lip; the gate
  is framed from just inside the doors, with the floodlight dimmed and the Lodestone moved in
  front of the block it was buried in.

**Next:** realistic rigged characters from Mixamo (needs a sign-in), then possession combat,
the Codex and relics, and Acts I–III with their bosses and endings.
