# 02: Garden rules, test-first

**What to build:** The complete game rules as a pure module — planting, watering,
growth, harvest, moisture carry-over, wilting, seasons, pests, hearts, combos, day
rollover — proven by a Node test suite written before the implementation.

**Blocked by:** 01: Repo skeleton that hands in (needs the repo layout and `main.ts`).

**Status:** ready-for-agent

- [ ] `tests/garden.test.mjs` written first; run shows it failing (module missing)
- [ ] `game/src/config.js`, `game/src/random.js`, `game/src/garden.js` implemented to make the tests pass
- [ ] `node --test tests/garden.test.mjs` all green
- [ ] Every SPEC crop/season/pest/heart/combo number is covered by a test
