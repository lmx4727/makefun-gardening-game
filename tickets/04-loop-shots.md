# 04: Game loop and deterministic screenshot scenes

**What to build:** The playable game loop (title → play → pause → game over, instant
restart) plus `?shot=` scenes that play the real rules forward so the four screenshots
are deterministic renders of the game's own code.

**Blocked by:** 03: Input, sound and rendering.

**Status:** ready-for-agent

- [ ] `game/src/main.js` runs the fixed 1/60 s loop and the four screens
- [ ] `game/src/shots.js` stages cover/plant/harvest/over scenes from the real rules, seeded
- [ ] `shots.json` lists the four scenes with `?shot=…&seed=7`
- [ ] Each shot URL loads in headless Chrome, sets `window.__shotReady`, zero console errors
