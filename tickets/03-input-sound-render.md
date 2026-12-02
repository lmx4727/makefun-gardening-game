# 03: Input, sound and rendering

**What to build:** The game becomes visible and playable: mouse/keyboard input, synth
sound effects, and a canvas renderer that draws beds, crops at every growth stage,
pests, and the full HUD (coins, hearts, day/season, calendar, inventories, timer).

**Blocked by:** 02: Garden rules, test-first (needs the state shape).

**Status:** ready-for-agent

- [ ] `game/src/input.js` maps clicks to plots/pests/well/End Day and keys 1–5/E/P/R/M/Space
- [ ] `game/src/audio.js` synthesises all SFX in WebAudio, no audio files, M mutes
- [ ] `game/src/render.js` draws every HUD element the screenshots must show
- [ ] `node --check` passes on each new module
