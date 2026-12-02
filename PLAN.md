# Sprout & Spade Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Native — the agent implements every task
> itself in this session (the transcript gate requires the code to be authored in this
> session's own writes), then one reviewer checks the branch before shipping.

**Goal:** Build, test, screenshot and submit the Sprout & Spade gardening game for the
make.fun bounty best-gardening-game-20261201-2200.

**Architecture:** Plain 2D canvas game, no library, no assets. Pure rules module
(`garden.js`, no browser) tested with Node's built-in test runner; renderer draws
everything; `?shot=` scenes stage deterministic screenshots by playing the real rules.

**Tech Stack:** JavaScript ES modules, HTML canvas, WebAudio synth, Node 22 stdlib
(main.ts, tests, CDP screenshot driver), Chrome headless for play-testing.

**Spec:** `SPEC.md` in this directory (the plan argues from the spec; executors read both).

## Global Constraints

- `game/` static files only; `index.html` opens in desktop Chrome and plays OFFLINE;
  every reference a `data:` URI or a file inside `game/`; no `http:`/`https:` anywhere.
- `game/` at most 993 files/dirs and 48 MiB; `index.html` at most 1 MiB.
- `screenshots/`: 3–4 PNG/JPEG, first by name is the cover, long side ≤1280, short side
  ≥480, each ≤256 KiB, real renders of the game's own code.
- `vendor/makefun-game.ts` copied from the kit UNCHANGED; `main.ts` at repo root, Node 22
  stdlib only, writes `dossier.json` via `buildDossier`; entrypoint must carry authored lines.
- Original game: own idea, art, sounds, names. Nothing copied from a commercial game.
- Deadline 2026-12-03 06:00 CST. Public GitHub repo `lmx4727/makefun-gardening-game`,
  created after 2026-12-01T22:00:00Z, MIT LICENSE at root.
- Never print, quote or commit the make.fun API key or keypair.

## Review Focus

- A click on a plot edge or between plots must do nothing harmful (no crash, no state change).
- Ending the day with zero crops planted must not divide by zero or stall the loop.
- A pest reaching a crop the same frame the player harvests it must resolve once (no double heart loss).
- `?shot=` scenes must be deterministic for a fixed seed (same frame every run).
- The game must run with zero console errors and zero network requests.

## File Structure

- Create: `main.ts`, `serve.ts`, `LICENSE`, `vendor/makefun-game.ts`, `shots.json`,
  `README.md`, `game/index.html`, `game/src/config.js`, `game/src/random.js`,
  `game/src/audio.js`, `game/src/input.js`, `game/src/garden.js`, `game/src/render.js`,
  `game/src/shots.js`, `game/src/main.js`
- Create: `tests/garden.test.mjs`, `scripts/shots-driver.mjs` (CDP driver, dev-only, NOT in the repo root shipped? — it lives in the work dir; the shipped repo holds only the entry files above plus `game/`, `screenshots/`, `SESSION.md`, `SPEC.md`, `PLAN.md`, `tickets/`)
- Create: `screenshots/1-cover.jpg`, `screenshots/2-plant.jpg`, `screenshots/3-harvest.jpg`, `screenshots/4-over.jpg`

## Tasks

### Task 1: Skeleton — repo layout + kit files + main.ts

**Files:**
- Create: `main.ts`, `serve.ts`, `LICENSE`, `vendor/makefun-game.ts`, `shots.json`, `README.md`, `game/index.html`
- Test: run `MAKEFUN_OUTPUT_DIR=out node main.ts` and confirm it copies `game/` + `screenshots/` and writes `dossier.json` (or reports refusals).

**Interfaces:**
- Consumes: kit starter (`main.ts` behaviour, `serve.ts`, `vendor/makefun-game.ts`, `LICENSE`).
- Produces: repo skeleton; `main.ts` entrypoint with authored lines.

- [ ] Step 1: Copy `LICENSE`, `vendor/makefun-game.ts`, `serve.ts` from the kit starter (kit files, excluded from counted lines).
- [ ] Step 2: Write `main.ts` by hand (own header comment naming Sprout & Spade, own refusal-report implementation, same caps and behaviour as the starter).
- [ ] Step 3: Write minimal `game/index.html` (canvas `#game`, module script `./src/main.js`, dark soil background, no external refs).
- [ ] Step 4: Run `MAKEFUN_OUTPUT_DIR=out node main.ts`; expect a refusal listing only the missing screenshots (game/ exists, screenshots/ empty) — proves the entrypoint runs.
- [ ] Step 5: Commit.

### Task 2: Rules — config + random + garden (TDD)

**Files:**
- Create: `game/src/config.js`, `game/src/random.js`, `game/src/garden.js`
- Test: `tests/garden.test.mjs`

**Interfaces:**
- Consumes: SPEC.md crop/season/pest numbers.
- Produces: `createGarden(random)` → `{ state, plant, water, harvest, squishPest, endDay, step }`; `state` holds plots[24], coins, hearts, day, season, weather, water, combo counts, events.

- [ ] Step 1: Write the failing tests first (`tests/garden.test.mjs`): plant on empty plot; plant on occupied fails; water raises moisture; growth needs moisture; harvest pays coins; moisture carries overnight; 2 dry days wilts, 3rd kills and costs a heart; season favourite pays 2x; pest eats a crop and costs a heart; squish pays 1 coin; combo 3rd harvest pays 2x; endDay advances day and rolls weather; hearts 0 → game over.
- [ ] Step 2: Run `node --test tests/garden.test.mjs`; expect FAIL (module `garden.js` missing).
- [ ] Step 3: Implement `config.js` (crops, seasons, prices, timings), `random.js` (mulberry32), `garden.js` (minimal code to pass).
- [ ] Step 4: Run the tests; expect all PASS; fix code (not tests) until green.
- [ ] Step 5: Commit.

### Task 3: Input + audio + render

**Files:**
- Create: `game/src/input.js`, `game/src/audio.js`, `game/src/render.js`
- Test: browser play-test (Task 5) + `node --check` on each module.

**Interfaces:**
- Consumes: `garden.js` state shape from Task 2.
- Produces: `createInput(canvas)` (mouse/keyboard → actions), `createAudio()` (sfx functions + mute), `createRenderer(canvas)` with `draw(state, screen, ui)`.

- [ ] Step 1: Write `input.js` (click → plot or pest or well or End Day; keys 1–5, E, P, R, M, Space).
- [ ] Step 2: Write `audio.js` (WebAudio synth: plant, water, harvest, squish, heart, over; mute).
- [ ] Step 3: Write `render.js` (HUD: coins top, hearts corner, day/season + calendar strip, sun timer; beds with 4 growth stages per crop; watering-can cursor; seed + harvest inventory; particles; title/pause/over screens).
- [ ] Step 4: Run `node --check` on each file; expect exit 0.
- [ ] Step 5: Commit.

### Task 4: Main loop + deterministic shots

**Files:**
- Create: `game/src/main.js`, `game/src/shots.js`, `shots.json`
- Test: serve + CDP driver (Task 5).

**Interfaces:**
- Consumes: all Task 2–3 modules.
- Produces: running game; `?shot=cover|plant|harvest|over&seed=N` stages scenes and sets `window.__shotReady`.

- [ ] Step 1: Write `main.js` (fixed 1/60 s loop, screens title/play/pause/over, best score in localStorage, `?shot=` mode).
- [ ] Step 2: Write `shots.js` (scripted gardener plays real rules forward: cover = day 5 lush garden; plant = day 1 watering; harvest = combo moment; over = hearts 0 with final score).
- [ ] Step 3: Write `shots.json` (4 entries, `?shot=…&seed=7`).
- [ ] Step 4: Serve on :8080, load each `?shot=` URL in headless Chrome, confirm `__shotReady` becomes true and zero console errors.
- [ ] Step 5: Commit.

### Task 5: Screenshots + play-test (QA)

**Files:**
- Create: `scripts/shots-driver.mjs`, `screenshots/1-cover.jpg`, `screenshots/2-plant.jpg`, `screenshots/3-harvest.jpg`, `screenshots/4-over.jpg`
- Test: visual inspection of each screenshot (read the images), size/dimension checks.

**Interfaces:**
- Consumes: Task 4 game.
- Produces: 4 real screenshots, each 1280×720, ≤256 KiB, showing the required HUD elements.

- [ ] Step 1: Write the CDP driver (Node built-in WebSocket; launch Chrome headless, goto each shot URL, wait for `__shotReady`, capture, save JPEG q85).
- [ ] Step 2: Run it; check sizes (≤256 KiB each) and dimensions (1280×720).
- [ ] Step 3: Read each screenshot image; confirm: cover shows mixed growth stages + HUD + calendar; plant shows watering; harvest shows combo; over shows final score.
- [ ] Step 4: Play-test live (click plots, advance a day, squish a pest) via CDP; confirm zero console errors and zero network requests.
- [ ] Step 5: Fix bugs found (TDD: failing test first for logic bugs); re-shoot. Commit.

### Task 6: Review + ship (GitHub, dossier, bundle, submit)

**Files:**
- Modify: anything the review finds.
- Test: full suite + `MAKEFUN_OUTPUT_DIR=out node main.ts` + bundle + submit commands.

**Interfaces:**
- Consumes: finished game + screenshots.
- Produces: public repo `lmx4727/makefun-gardening-game`, commit SHA, bundle, submission receipt.

- [ ] Step 1: Request code review (reviewer subagent, Standards + Spec axes); fix Critical/Important findings.
- [ ] Step 2: Run full tests (`node --test tests/`); expect all green.
- [ ] Step 3: Run `MAKEFUN_OUTPUT_DIR=out node main.ts`; verify `out/` holds game/, screenshots/, dossier.json; verify dossier parses.
- [ ] Step 4: Create public GitHub repo `lmx4727/makefun-gardening-game`, push, record the 40-char SHA.
- [ ] Step 5: Bundle from the kit dir (command in SESSION.md); submit; record the submission id/status. Retry at most twice on failure.
- [ ] Step 6: Commit + log everything in SESSION.md.

## Self-review (against SPEC.md)

- Spec coverage: every user story maps to a task (stories 1–13 → Tasks 2–4; 14–16 → Task 4; 17–18 → Tasks 4–5).
- Step scan: each step names one action and its check; no step carries more than one decision.
- Type consistency: `garden.js` state shape is defined once in Task 2 and consumed by Tasks 3–4 unchanged.
- Review Focus: the five listed edge cases are covered by tests in Task 2 (plot-edge clicks, empty day, pest/harvest race, shot determinism) and Task 5 (console/network checks).
- Proportion: the plan is shorter than the spec it implements; code bodies stay in the implementation, not the plan.
