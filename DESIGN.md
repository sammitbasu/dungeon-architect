# DESIGN.md: Dungeon Architect: The Monolith

Source of truth for the interface and the world's look. Tokens live in `src/style.css` (`:root`)
and the world's grade in `src/engine/engine.js`, `src/engine/grade.js`, `src/world/world.js`.
Recorded from what shipped on 2026-12-06 (Plan 1: foundation and Prologue).

## Direction

The interface is cut from the Monolith itself: **basalt slabs, gold hairlines, seams of light**.
Dark-fantasy RPG, not browser-game. Modes: *experience* for the title, menus and story scenes;
*operate* for the dungeon HUD and editor. The 3D world carries the colour; the UI stays near-black
and quiet so the moonlit forest and the cyan gate read first.

## Colour

| Token | Value | Use |
|---|---|---|
| `--basalt-0` | `#060709` | page, deepest background |
| `--basalt-1` / `--panel-solid` | `#0c0e12` | solid panels |
| `--basalt-2` | `#14171d` | raised surfaces |
| `--panel` | `rgba(10,11,15,.84)` | glass slabs over the 3D scene |
| `--hair` / `--hair-hi` | gold at 30% / 75% | hairline frames, hover |
| `--gold` / `--gold-hi` | `#c9a25a` / `#e9cf94` | labels, primary actions, focus |
| `--gold-ink` | `#1a1408` | text on gold |
| `--text` / `--muted` / `--faint` | `#ece6d8` / `#a8a191` / `#847e70` | prose, secondary, hints (faint is 4.7:1 on basalt, AA) |
| `--cyan` | `#8fdcea` | the Monolith's light: Codex notices, gate, slits |
| `--blood` / `--blood-deep` | `#e0545c` / `#a3262f` | VAEL's voice, danger, the name field |
| `--acid` | `#9ccf6e` | slime and poison in the dungeon |

Narration is `--text` mixed 80% with `--muted`, italic. VAEL's lines and name are `--blood`.

## Type

- **Display:** Cinzel 400/600/700 (`--display`): names, labels, buttons, act cards. Small labels
  are uppercase with 0.2–0.3em tracking.
- **Body:** Cormorant Garamond 500/600/700 + italics (`--body`): prose, dialogue, choices. Base
  18px/1.5, lining numerals.
- Dialogue lines: `clamp(21px, 1.7vw, 27px)`, `text-wrap: balance`. Act card title is the largest
  type in the game; its "ACT I" kicker is small gold Cinzel.

## Surfaces and components

- **Framed slab** (`.framed`, cards, plates, trap buttons, primary buttons): `--panel` fill, 1px
  `--hair` border, four 12px gold corner ticks (`--tick-*` SVGs). No rounded corners, no drop shadows.
- **Light slit** (`.slit`): selected and focused things open a thin seam of light.
- **Dialogue:** centred near the bottom, no box; a soft radial pool of near-black behind the
  words (`.dialogue::before`) so a line reads over lantern-lit ground or sky. Speaker name in
  small gold Cinzel caps; "E · continue" hint in `--faint` italic.
- **Choices:** stacked slab buttons, gold border and `--gold-hi` text on hover/focus; VAEL's
  choices take the blood border instead.
- **Name field:** Cinzel 22px, centred, blood-deep border.
- **Objective** (top left): gold "OBJECTIVE" kicker over italic prose. **Notice** (top right):
  cyan Cinzel caps, fades after ~3.6s. **Interact prompt**: gold `kbd` chip + Cinzel caps label.
- **Stamina:** a thin bar that appears only while recovering; turns warning-red under 25%.
- **Crosshair:** while pointer lock hides the cursor and you are walking, four 7px gold hairlines
  around a 3px diamond at screen centre (the over-the-shoulder aim point), with a dark edge.
  Hidden in scenes, menus and pauses.
- **Card actions:** one or two sit in a row; three or more (pause, results) stack as a list with
  the primary first, all labels on one edge.
- **Sliders:** a 2px hairline filled gold to the value (`--v`, set by `src/ui/range.js`) and a
  12px diamond thumb.
- **Segmented choices** (`.seg`, editor tools): Cinzel caps chips, gold border when on.
- **Raider chips** (editor): dark slabs marked with the class's diamond, as in the Codex; a
  blood border on hover means "remove".
- **Prices** use the body face ("30g"), since Cinzel has no lowercase.
- **Fades** to black for cuts (`.fade-black`), act cards on black.

## Motion

`--ease-out: cubic-bezier(0.16, 1, 0.3, 1)`. UI fades 0.3–0.6s; scene fades 0.5–2.6s. Dialogue
types out at 48 chars/s (VAEL slower, 26). `prefers-reduced-motion` shows lines whole.
Camera moves in scenes use cubic ease-in-out.

## The world's look

- Night, moonlit, wet. Fog colour `(0.02, 0.03, 0.04)` linear, FogExp2 0.0024, plus a height fog
  that thickens toward the gorge floor and glows toward the moon.
- Post chain: bloom (threshold ~0.75), N8AO on High/Ultra, god rays from the moon on High/Ultra,
  ACES filmic, grade (contrast +0.1, saturation −0.06, clamped at zero), vignette 0.58, grain 0.06, SMAA.
- Light language: warm lanterns and firelight (`0xffb066`, `0xff6a2a`) against the Monolith's
  cold cyan (`0x73e0ff`) and VAEL's red eyes (`0xff4a2e`).
- Realistic, never low-poly: Poly Haven photo scans and PBR textures; the Monolith is modelled
  geometry with box-mapped concrete, grime, rain streaks and a lit-window grid.
