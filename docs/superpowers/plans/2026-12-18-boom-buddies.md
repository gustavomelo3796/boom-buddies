# Boom Buddies Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** A static web game (GitHub Pages) where 1–4 people play a grid-and-bombs match online via room codes, with bots, 8 characters × 8 outfits and 6 arenas with mechanics.

**Architecture:** Pure, Node-testable simulation (`js/game/*`) advanced at 60 ticks/s by the room host only; clients send inputs and render host snapshots (~20/s) over PeerJS data channels. Rendering is Canvas 2D drawn in code (no image assets). Menus are DOM.

**Tech Stack:** Vanilla JS ES modules, no build step; PeerJS 1.5.4 from unpkg; `node --test` for simulation tests; tiny Node static server for local preview.

**Spec:** `docs/superpowers/specs/2026-12-18-boom-buddies-design.md`

## Global Constraints
- Grid 15×13; pillars at even/even interior; spawns (1,1),(13,1),(1,11),(13,11) with 2 safe tiles each.
- 60 ticks/s. Fuse 2.5 s (150 ticks). Flame 0.5 s (30 ticks). Round 3:00 (10800), overtime 0:30 (1800), then spiral closing ~20 s.
- Start: 1 bomb, range 2, speed level 0. Bomb Up / Fire Up unlimited; Speed max 3; Kick max 1; Shield and Gun don't stack (pickup wasted).
- Hidden items: ~1/3 of bricks; weights Bomb 20, Fire 20, Speed 20, Kick 20, Shield 10, Gun 10.
- Shield: absorbs one blast/shot, then 1 s (60 ticks) invulnerable. Gun: 2 shots, action button fires while shots > 0.
- Dead players never act again in that round. Last alive wins (1.5 s grace for simultaneous = draw).
- No copied names/art from existing games or films.

## Review Focus
- Player standing on own freshly placed bomb must be able to walk off it (but not back on). → test in Task 2.
- Chain reactions in the same tick and two flames on one brick must not duplicate items. → test in Task 2.
- Everyone dying in the same tick = draw, not a crash or wrong winner. → test in Task 3.
- Client that disconnects mid-match: its player keeps standing (counts as idle), host match continues; host leaving returns clients to home with a message. → manual check Task 7.
- Phone in portrait during a match shows a rotate prompt instead of an unplayable layout. → manual check Task 7.

---

### Task 1: Project setup
**Files:** `.gitignore` (ignore `example/`), `package.json` (`"type":"module"`, `test` script), `tools/serve.mjs`, `.claude/launch.json`, `index.html`, `manifest.json`, `icon.svg`.
- [ ] git init; ignore `example/` (400 MB videos must never be pushed).
- [ ] `npm test` runs `node --test tests/`.

### Task 2: Map + core rules (`js/game/constants.js`, `rng.js`, `arenas.js`, `map.js`, `sim.js`)
**Interfaces (produced):**
- `createRng(seed:number) -> () => number` (mulberry32).
- `ARENAS: Array<{id,name,density,palette, mechanic, special:(w,h)=>Array<{x,y,kind,dir?}>}>`.
- `generateMap(arenaId, seed) -> {w,h,grid:number[], hidden:(string|null)[], special:object[]}`; tiles `FLOOR=0, WALL=1, BRICK=2, BLOCK=3`.
- `createRound({arenaId, seed, players:[{slot,char,outfit,name,isBot}]}) -> state`.
- `step(state, inputs:{[slot]:{dx,dy,act:boolean}}) -> void` (mutates; pushes `state.events`).
- Tests (`tests/sim.test.mjs`): map borders/pillars/spawn-safety; bomb explodes after 150 ticks in a cross limited by range; brick destroyed reveals hidden item after flame; player hit dies; walking off own bomb; chain reaction; pickups apply with caps (Speed ≤3, Kick 1, Shield/Gun no stack).

### Task 3: Weapons, timer, arena mechanics
- Gun shots (speed 0.4 tiles/tick) kill/pop shield, break brick, detonate bomb, stop at walls.
- Shield absorb + 60 tick invulnerability.
- Phases `play → overtime → closing → over`; spiral blocks every 8 ticks; draw detection.
- Mechanics: park bushes (render-only hiding), beach wave (every 1200 ticks, 120 warn, push 1 inward), candy jelly (bounce 2 tiles if landing free), snow ice (slide until blocked), toy conveyors (drift 0.03 tiles/tick players & bombs), lava vents (90 warn + 30 flame, cross radius 1, staggered every 360).
- Tests for each.

### Task 4: Bots (`js/game/bot.js`)
- `botInput(state, slot) -> {dx,dy,act}`; danger map from bombs/flames/vents; escape BFS before placing bomb; fire gun when enemy in clear line.
- Test: bot standing in a blast line moves out; bot never places a bomb with no escape; 4-bot match ends within closing time without exceptions.

### Task 5: Art (`js/render/characters.js`, `js/render/draw.js`)
- `CHARACTERS` (8: 4 women, 4 men; signature color, skin, hair) each with 8 `outfits`.
- `drawCharacter(ctx, charId, outfit, x, y, size, dir, t)`; `drawWorld(ctx, view, state, opts)`.

### Task 6: Screens, input, audio, networking (`js/main.js`, `js/ui.js`, `js/input.js`, `js/audio.js`, `js/net.js`, `css/style.css`)
- Home (name, Create, Join) → Lobby (code + share link `?room=CODE`, seats, settings for host, character picker, Ready, Start) → Match (top bar HUD, joystick + action button on touch) → Results (Play Again).
- Host: Peer id `boombuddies-v1-<CODE>`; messages `hello, welcome, lobby, pick, start, in, snap, end`.

### Task 7: Play-test
- Local server, two tabs, bots match, phone viewport; fix issues.
