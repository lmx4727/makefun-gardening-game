# 05: Real screenshots and live play-test

**What to build:** Four real 1280×720 screenshots taken from the running game, visually
verified to show every required element, plus a live play-test proving zero console
errors and zero network requests.

**Blocked by:** 04: Game loop and deterministic screenshot scenes.

**Status:** ready-for-agent

- [ ] CDP driver captures all four shots as JPEG q85, each ≤256 KiB, 1280×720
- [ ] Cover shows mixed growth stages + full HUD + calendar; plant shows watering; harvest shows a combo; over shows the final score
- [ ] Live play-test: plant, water, harvest, squish a pest, end a day — no errors, no network
- [ ] Bugs found get a failing test first, then a fix, then a re-shoot
