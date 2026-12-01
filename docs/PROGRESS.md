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
