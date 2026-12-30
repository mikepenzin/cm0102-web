# Review: claude/stage-no-deps @ 86dd2b32 (base main 550b8ce7), 2026-12-10 20:54 UTC

Light review (deploy script and its docs; no player-facing change).

## Checked, no finding

- `web/deploy/stage.mjs:183`: `--no-deps` now does `rmSync(out/deps, {recursive, force})` before creating
  `deps/node_modules/.keep`, so an earlier stage's `node_modules` and `.lock-sha256` stamp (`stage.mjs:40`) are gone.
  `out` is the stage folder (default `web/deploy/stage`), so the removal reaches nothing else. A later normal stage
  finds no stamp and installs again (`stage.mjs:43`).
- `web/deploy/stage.mjs:48`: `npm ci` carries `--ignore-scripts`. The server's one dependency (@napi-rs/canvas) ships
  prebuilt binaries as optional packages and needs no install script, so nothing is lost.
- `web/deploy/README.md`: the new lines match the code (ignore-scripts, what `--no-deps` removes, npm skipping an
  optional package with bad integrity silently and the `canvas-linux-x64-gnu` check catching it, `stage.mjs:51`).
- What can a player no longer see or do: nothing; the deployed image's contents are unchanged for a normal stage.

Tests run:
- `node --test test/stage.test.js` at 86dd2b32: 12 pass. Fail-first with main's `stage.mjs`: 3 fail (tests 9, 10, 11),
  9 pass.
- `npm test` after `npm ci` in a clean worktree: 613 tests, 607 pass, 0 fail (the yearlink PNG test passes with the
  native module installed).
