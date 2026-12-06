# The Monolith, Plan 1: Foundation and Prologue Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Boot into a realistic "Enter the World" title over a live 3D Monolith scene, restyle every
screen as a dark RPG, and make the prologue playable: a third-person walk from the night forest to the
Monolith gate, ending in the binding scene that hands over to the raid game.

**Architecture:** One shared engine (WebGL renderer + pmndrs `postprocessing` composer + quality
presets) renders either the exterior world (`src/world/`) or the existing dungeon view
(`src/render/scene.js`). The exterior is built from Poly Haven CC0 assets slimmed in Blender and a
Monolith modelled in Blender, exported as compressed GLB. Story logic is pure and tested
(`src/story/`). Later plans cover the interior reskin and Mixamo heroes (Plan 2), possession combat
(Plan 3), RPG systems (Plan 4), acts/bosses/endings (Plan 5), the storyline sheet and release (Plan 6).

**Tech Stack:** three.js 0.170, Vite 6, Vitest 2; `postprocessing` (MIT), `n8ao` (MIT),
`@dimforge/rapier3d-compat` (Apache-2.0), `@gltf-transform/cli` (MIT, dev); Blender 5.3 via MCP.

**Spec:** `docs/superpowers/specs/2026-12-06-rpg-revamp-design.md`

## Global Constraints

- Realistic only: no low-poly or pixel art; human-made assets (Poly Haven CC0, Mixamo); no AI generators.
- 60 fps at the Medium preset on a mid-range laptop; first load under about 40 MB.
- `src/core` stays pure and its 40 tests keep passing; new rules live in pure, tested modules.
- Fonts: Cinzel (display) and Cormorant Garamond (body), both SIL OFL; Press Start 2P is removed.
- Accent colour about `#c9a25a` on near-black glass; VAEL's dialogue is red.
- Commits as sammitbasu only, no co-author lines. Raw downloads live in gitignored `assets-src/`.
- Every new asset is credited in README, CREDITS.md and THIRD_PARTY_LICENSES.md.

## Review Focus

1. WebGL2 missing or a context loss: show a readable "your browser can't run the 3D world" card, not a black screen.
2. Pointer lock refused or released (Esc, alt-tab): the prologue pauses cleanly and resumes on click.
3. Slow network: the title appears at once with a loading bar; "Enter the World" waits for the essential assets.
4. Window resize and fullscreen changes: the composer, camera aspect and render scale follow.
5. Returning player: the title offers Continue and lets them skip the prologue once it has been completed.

---

### Task 1: Engine (renderer, post-processing, quality presets)

**Files:**
- Create: `src/engine/quality.js`, `src/engine/engine.js`
- Modify: `src/render/scene.js:24-35,440-442` (take the shared engine), `src/main.js:15-16`, `src/settings.js` (key `quality`)
- Test: `tests/quality.test.js`

**Interfaces:**
- Produces: `QUALITY_PRESETS` (`low|medium|high|ultra` → `{ renderScale, shadowMap, ao, bloom, godRays, smaa, treeDensity, grassDensity }`), `pickPreset({ cores, memory, mobile }) → name`, `createEngine(canvas) → { renderer, setStage(scene, camera, opts), render(dt), resize(), setQuality(name), quality }`.
- `createView(engine)` replaces `createView(canvas)`; its `render()` calls `engine.render`.

- [ ] Write `tests/quality.test.js`: `pickPreset({ mobile: true })` is `'low'`; `pickPreset({ cores: 8, memory: 8 })` is `'high'`; `pickPreset({ cores: 4, memory: 4 })` is `'medium'`; `treeDensity` and `renderScale` never decrease from low to ultra.
- [ ] Run `npm test -- quality`: fails (module missing).
- [ ] Implement `quality.js`. Install `postprocessing n8ao @dimforge/rapier3d-compat` and dev `@gltf-transform/cli`.
- [ ] Implement `engine.js`: renderer (`NoToneMapping`, sRGB, PCF soft shadows), `EffectComposer` with RenderPass, N8AO when `ao`, and an EffectPass of Bloom (mipmap blur), SMAA, Vignette, Noise (film grain, low opacity), ToneMapping (ACES). `setStage` swaps the scene and camera; god rays attach when the stage provides a light source mesh.
- [ ] Switch the dungeon view to the engine; `npm test` passes; the dungeon renders with bloom in the browser.
- [ ] Commit `feat: shared engine with post-processing and quality presets`.

### Task 2: Dark RPG interface theme

**Files:**
- Modify: `index.html` (fonts), `src/style.css` (tokens and components), `src/ui/hud.js`, `src/ui/screens.js` (markup classes only)
- Create: `DESIGN.md` (tokens), project `CLAUDE.md` "Design workflow" section (gitignored)

**Interfaces:**
- CSS tokens on `:root`: `--ink`, `--panel`, `--line`, `--gold` (#c9a25a), `--ember`, `--blood` (VAEL red), `--text`, `--muted`, `--font-display` (Cinzel), `--font-body` (Cormorant Garamond).

- [ ] Run the impeccable lead's context step, then restyle: framed glass panels, gold hairline borders, Cinzel headings, serif body, quiet hover/focus states; the HUD becomes an RPG bar (gold, wave, score on framed plates).
- [ ] Verify at 1440, 1024 and 768 wide in the browser: no overflow, AA contrast, visible keyboard focus.
- [ ] Commit `feat: dark RPG interface theme`.

### Task 3: Enter the World title and new menu

**Files:**
- Create: `src/ui/title.js`
- Modify: `src/main.js` (boot flow), `src/ui/screens.js` (`mainMenu` items, `settings` gains Graphics)
- Test: `tests/menu.test.js`

**Interfaces:**
- `createTitle(root, { onEnter, progress })`: logo, loading bar driven by `progress(0..1)`, then the prompt "Enter the World"; any key or click calls `onEnter` once.
- `menuItems(save) → [{ go, label, hint }]`: `continue` first only when a save exists; then `newgame`, `endless`, `custom`, `codex`, `leaderboard`, `settings`.

- [ ] Write `tests/menu.test.js`: no save → first item `newgame` and no `continue`; save present → first item `continue`.
- [ ] Implement; boot shows the title over the exterior world (Task 4) with a slow camera drift; Enter requests fullscreen and unlocks audio, then the menu fades in.
- [ ] Commit `feat: Enter the World title and RPG main menu`.

### Task 4: Asset pipeline (Poly Haven, Blender, compression)

**Files:**
- Create: `scripts/fetch-polyhaven.mjs`, `scripts/optimize-glb.mjs`, `blender/scripts/prepare_nature.py`, `blender/scripts/impostors.py`
- Modify: `.gitignore` (`assets-src/`)
- Output: `public/world/*.glb`, `public/world/impostors/*.webp`, `public/world/textures/*`, `public/world/sky.hdr`

**Interfaces:**
- `node scripts/fetch-polyhaven.mjs` downloads the spec's asset list (2k) into `assets-src/polyhaven/<id>/`.
- `prepare_nature.py` imports each model, decimates to a per-asset triangle budget (trees about 12k, rocks about 4k, ferns about 1.5k), keeps alpha-card foliage intact, and exports `public/world/<id>.glb`.
- `impostors.py` renders each tree from 8 angles into a WebP atlas for distant billboards.
- `optimize-glb.mjs` runs gltf-transform (meshopt geometry, WebP textures, max 1024 px except hero assets).

- [ ] Fetch, prepare, render impostors, optimise; check each GLB in Blender with `look` and its size (whole set under about 25 MB).
- [ ] Commit `feat: realistic nature assets (Poly Haven CC0)` with credits added.

### Task 5: The Monolith and the gorge (Blender)

**Files:**
- Create: `blender/monolith.blend`, `blender/scripts/build_monolith.py`
- Output: `public/world/monolith.glb`, `public/world/gorge.glb`

**Interfaces:**
- `monolith.glb` contains nodes `Monolith` (concrete, baked AO), `Slits` (cyan emissive material named `Glow_Cyan`), `Beams` (the row of sky-beam emitters), `Gate` (an empty marking the gate position) and `Heart` (an empty for the binding scene).
- `gorge.glb` contains cliff walls (Poly Haven cliffs and rock faces scaled up) and a `Water` plane.

- [ ] Model slab towers, buttresses, the gate, light slits, scaffolding and cables; Poly Haven concrete textures; bake AO; check against image 1 with `look`.
- [ ] Export, optimise, check size (under about 8 MB), commit `feat: the Monolith and the gorge`.

### Task 6: Exterior world scene

**Files:**
- Create: `src/world/world.js`, `src/world/terrain.js`, `src/world/forest.js`, `src/world/sky.js`
- Test: `tests/terrain.test.js`

**Interfaces:**
- `terrainHeight(x, z) → number` (pure, deterministic): a valley path from the forest start `(0, 0)` to the gate at `GATE = { x: 0, z: -420 }` (flat along the path, rising away from it).
- `scatter(seed, area, density, avoid) → [{ x, z, rot, scale, kind }]` (pure).
- `createWorld(engine, assets) → { scene, camera, update(dt), spawn, gate, colliders }`.

- [ ] Write `tests/terrain.test.js`: `terrainHeight` is deterministic; the path centreline stays within ±0.5 m of its profile; `scatter` never places an item within 3 m of the path; same seed gives the same layout.
- [ ] Implement: HDRI sky and environment light, moonlight with shadows, height fog plus `FogExp2`, PBR terrain blending forest floor and mossy rock by slope, instanced trees (meshes near, impostors far), ferns, rocks, roots, grass, wind sway, fireflies, the Monolith and gorge at the end of the path, god rays from the beams.
- [ ] Check in the browser at each preset for fps and look; commit `feat: realistic exterior world`.

### Task 7: Third-person player

**Files:**
- Create: `src/world/player.js`, `src/world/controls.js`
- Test: `tests/controls.test.js`

**Interfaces:**
- `moveVector(keys, yaw) → { x, z }` (unit length or zero); `staminaStep(stamina, sprinting, moving, dt) → stamina` (drain 18/s sprinting, regen 25/s after 0.8 s, clamped 0..100).
- `createPlayer(world, physics) → { object, update(dt, input), position, setControl(bool) }` with a Rapier kinematic capsule on a heightfield collider, walk 3.2 m/s, sprint 6 m/s, orbit camera with collision. A placeholder hooded figure until Plan 2 brings the Mixamo Wren.

- [ ] Write `tests/controls.test.js` for both functions (diagonals are normalised, opposite keys cancel, stamina clamps and waits before regen).
- [ ] Implement; pointer lock on click, released by Esc into the pause card.
- [ ] Commit `feat: third-person player in the Ashwood`.

### Task 8: Prologue story

**Files:**
- Create: `src/story/dialogue.js`, `src/story/prologue.js`, `src/data/prologue-script.js`, `src/ui/dialogue-box.js`
- Test: `tests/dialogue.test.js`, `tests/prologue.test.js`

**Interfaces:**
- `createDialogue(lines) → { current, next(), choose(i), done, flags }`; a line is `{ who, text, choices?: [{ text, set?: { [flag]: n } }] }`.
- `prologueBeats` (data): `[{ id, at: { x, z, r }, lines, once: true }]` plus `lore` stones and the `gate` beat.
- `createPrologue(world, player, ui) → { update(dt), onDone(cb) }`.

- [ ] Write tests: dialogue advances and ends; a choice sets its flag; a beat fires once when the player enters its radius; the gate beat fires only after the Monolith reveal beat.
- [ ] Implement the script: forest start with Rook, three lore stones (codex unlocks), the camp, the gorge reveal, the gate betrayal, the fall, VAEL's binding (red text), then hand off to Act I level 1.
- [ ] Commit `feat: playable prologue`.

### Task 9: Verify and ship Plan 1

- [ ] `npm test` and `npm run build` pass; the browser shows no console errors; the title, menu, prologue and level 1 work at 1440 and 1024; fps checked at Medium.
- [ ] Update README, CREDITS.md, THIRD_PARTY_LICENSES.md and docs/PROGRESS.md; deploy with `vercel deploy --prod`; push as sammitbasu.
