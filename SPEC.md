# Sprout & Spade — Spec

## Problem Statement

The make.fun bounty "Make the best gardening game" asks for a complete, original
gardening game that plays offline in a desktop browser from static files, is shown in
its screenshots (beds with crops at several stages of growth, a watering can in hand,
a seed and harvest inventory, the season's calendar on screen), and is judged pairwise
by an AI judge on screenshots + a source outline. The entry must pass a file gate
(no network references, size caps, dossier byte-identical to the kit library's output)
and a transcript gate (the code must be authored in the building session).

## Solution

**Sprout & Spade**: a garden-defence planting game on a 6×4 bed grid, drawn entirely
on one canvas with no assets and no network. Click a plot to plant the selected seed,
click to water, harvest when ripe. Each day lasts 90 seconds; ending the day (button or
E key) grows crops overnight from stored moisture. Three seasons of 10 days
(Spring → Summer → Autumn) change crop values. Snails and aphids crawl in from day 2
and eat crops; clicking squishes them. Three hearts; losing a crop to a pest or to
wilting costs a heart and says why. Coins from harvest buy seeds; combos pay for risk.

## User Stories

1. As a player, I want to plant a seed by clicking an empty plot, so that I can start growing something in one click.
2. As a player, I want to water a plot by clicking it, so that its crop grows.
3. As a player, I want to harvest a ripe crop by clicking it, so that I earn coins.
4. As a player, I want to see each crop's growth stage at a glance, so that I know what needs water and what is ready.
5. As a player, I want five crops with different grow times and values, so that I choose between fast cash and slow profit.
6. As a player, I want a season calendar on screen, so that I can plan around season favourites.
7. As a player, I want soil moisture to carry between days, so that watering today still helps tomorrow.
8. As a player, I want pests to crawl toward my crops and to squish them by clicking, so that the game has arcade action.
9. As a player, I want a clear reason on screen whenever I lose a heart, so that every death is understandable.
10. As a player, I want a day timer and an End Day button, so that days end cleanly and I control the pace.
11. As a player, I want combo bonuses for harvesting three of the same crop in one day, so that planning a bed pays off.
12. As a player, I want weather each day (sun, rain, cloud, heat), so that days feel different and rain is a gift.
13. As a player, I want sound effects I can mute, so that actions feel answered.
14. As a player, I want a title screen, a pause screen and a game-over screen with my final score, so that the game feels complete.
15. As a player, I want to restart instantly with R, so that a lost game costs no waiting.
16. As a player, I want keyboard shortcuts (1–5 seeds, B buy seed, E end day, P pause, M mute), so that I can play without the mouse alone.
17. As the judge, I want the score at the top, hearts in a corner, the day/season number and the calendar visible in every screenshot, so that completeness is obvious.
18. As the entrant, I want deterministic screenshot scenes (`?shot=`), so that the four submitted screenshots are real renders of the game's own code.

## Implementation Decisions

- Plain 2D canvas, no library, no assets: all art is drawn in code (bold readable
  sprites, high-contrast palette: soil browns, leaf greens, sky cream). No network.
- File split, one job each (judge criterion 5):
  - `game/src/config.js` — constants: field geometry, crops, seasons, prices, timings.
  - `game/src/random.js` — seeded RNG (mulberry32), so `?seed=` reproduces a game.
  - `game/src/audio.js` — WebAudio synth SFX (plant pop, water splash, harvest chime,
    squish, heart loss, game over), mute toggle, no audio files.
  - `game/src/input.js` — mouse + keyboard, tool/seed selection, click-to-plot mapping.
  - `game/src/garden.js` — the rules and state only (plots, crops, moisture, pests,
    seasons, days, score, hearts, combos). No drawing, no browser. Pure and testable.
  - `game/src/render.js` — all canvas drawing: beds, crops per stage, pests, HUD,
    calendar strip, particles, screens.
  - `game/src/shots.js` — deterministic scenes: plays the real rules forward from a
    fresh world with a scripted gardener (plant/water/advance days), seeded.
  - `game/src/main.js` — boot, fixed 1/60 s loop, screens, `?shot=` mode, `__shotReady`.
- Crops: Crimson Quick radish (1 day, seed 2, sell 6), Moonleaf lettuce (2 days, 4→14),
  Sunruby tomato (3 days, 6→24), Ember Gourd pumpkin (4 days, 8→40), Aurora Carrot
  (3 days, 15→60, rare). Season favourite pays 2x; out-of-season grows at half speed.
- Water: can holds 8 waters; refill free at the well (click it). Rain waters all plots.
- Pests: snail (slow, eats ripe crops) and aphid (fast, eats sprouts); spawn from day 2,
  count (1, then 2 from day 6, then 3 from day 11) and speed (+3% per day, capped
  at 2x) rise with the day number. Click to squish (+1 coin).
- Hearts: 3. Lost when a pest eats a crop or a crop withers (unwatered 2 days, dies the
  3rd). Each loss shows a floating reason ("Snail ate your Sunruby! −1 ♥"); if two
  crops are lost in one night the reasons join into one toast, and the game-over
  panel repeats the last loss reason.
- Weather: rain waters all plots, heat dries soil twice as fast; sun and cloud are
  cosmetic — they change the HUD label and the day's feel, not the rules.
- Day: 90 s timer, sun-dial arc in the HUD; End Day button or E. Overnight: crops grow
  by moisture, compost (+1 growth) applies, weather rolls, pests advance.
- Seasons: Spring days 1–10, Summer 11–20, Autumn 21–30; calendar strip shows all 30
  days with season colours and the current day highlighted; after day 30 the garden
  keeps going in Autumn (endless) so a long game is possible.
- Combo: 3+ harvests of the same crop in one day (cumulative — another crop in
  between does not break the count) → 2x coins from the 3rd harvest on,
  "COMBO x2!" popup. Stacks with the season-favourite 2x, so a favourite-season
  3rd harvest pays 4x: the reward for the risky play of bedding one crop.
- Sounds: synth only; M mutes; no sound files.
- `main.ts` (repo root): written by the agent, Node 22 stdlib only; copies `game/` and
  `screenshots/` to the output dir and writes `dossier.json` via the kit's
  `vendor/makefun-game.ts` (copied unchanged); prints every dossier refusal on stderr.
- `serve.ts`: kit starter's static server (dev convenience, copied from the kit).
- Screenshots: 4 JPEGs, 1280×720, via Chrome DevTools Protocol driving the real game
  (`?shot=cover|plant|harvest|over&seed=7`), each under 256 KiB.

## Testing Decisions

- TDD for the rules: `tests/garden.test.mjs` (Node's built-in `node:test`, no deps)
  written BEFORE `garden.js`; each test watches itself fail, then the minimal rule
  makes it pass. Covers: plant/water/grow/harvest, moisture carry-over, wilting,
  seasons and favourites, pests eating and squishing, hearts and game over, combos,
  day rollover and weather.
- Browser play-test: serve `game/` locally, drive it through Chrome DevTools Protocol
  (Node built-in WebSocket), click plots, advance days, capture the four screenshots,
  read console errors (must be zero), verify offline (no network requests).
- Gate check: run `MAKEFUN_OUTPUT_DIR=out node main.ts`, inspect `out/` (game/,
  screenshots/, dossier.json), confirm dossier builds and sizes are inside the caps.
- Review: a reviewer subagent reads the diff against this spec (Standards + Spec axes)
  before shipping; findings marked Critical/Important are fixed.

## Out of Scope

- No multiplayer, no accounts, no persistence beyond a best score in localStorage.
- No external assets, fonts, libraries or sounds; no build step; no service worker,
  no cookies, no `eval`.
- No mobile/touch-first design (desktop Chrome, keyboard + mouse) — touch works via
  click mapping but is not tuned.

## Further Notes

- The starter's `main.ts` refusal-report block is re-implemented by the agent in its own
  words (same behaviour: list every dossier refusal, exit 1) so the entrypoint carries
  authored lines.
- Screenshot scenes are real gameplay: the `?shot=` scenes play the real rules forward
  with a scripted gardener, never a hand-drawn mock.
