# 01: Repo skeleton that hands in

**What to build:** A public-ready repo layout whose `main.ts` copies `game/` and
`screenshots/` to the output dir and writes `dossier.json` via the kit library — the
hand-in path works before any game exists.

**Blocked by:** None (can start immediately).

**Status:** ready-for-agent

- [ ] LICENSE (MIT), `vendor/makefun-game.ts` and `serve.ts` copied from the kit starter unchanged
- [ ] `main.ts` written by hand (own header, own refusal report, same caps/behaviour as the starter)
- [ ] `game/index.html` exists with a canvas and a module script, no external references
- [ ] `MAKEFUN_OUTPUT_DIR=out node main.ts` runs and reports only the missing screenshots
