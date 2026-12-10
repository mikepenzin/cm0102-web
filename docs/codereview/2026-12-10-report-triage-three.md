# Review: three branches from the report triage of 10 December 2026, 2026-12-10 21:04 UTC

Base main 550b8ce7. Author session_011yNyNp39t6DWXFAXDJ1WX4. Source: docs/research/2026-12-10-report-triage.md
(owner-approved).

## Checked, no finding

### (A) claude/firefox-memory-log @ d230eb48

- `web/loader.js:1904-1907`: when the engine's run ends with `undefined`/`null` (Firefox), one more log line gives
  `memoryNowLine`. It only adds a log line; the error box and its text are unchanged.
- `web/breadcrumb.js`: `memoryParts` is moved out of `crumbLines` unchanged, so the sudden-stop line keeps its order and
  words. `memoryNowLine` takes its numbers from `memoryCrumb`. The test confirms that an engine whose `HEAPU8` getter
  throws gives "no numbers" and does not throw. The line has numbers only, no player data.
- What can a player no longer see or do: nothing.

### (B) claude/android-background-stop @ 9494caec

- `web/loader.js:2372`: the visit mark gets `android: true` from the user agent. `lastvisit.js:56/58` keep it through
  every `step()` (it sits in `base`).
- `web/loader.js:2302-2305`: `closedInBackground(lastStop)` (the mark says android and away) puts one line first in the
  start box's warnings and logs it. `warnings` is declared at 2286, before this. A function entry is shown with `shown()`,
  the same way the cloud-file line is (2324). Because `warnings.length` is then non-zero, the box opens (2353).
- The report path is unchanged: an away stop with no cloud save is still logged as "not a sudden stop" and sends no
  report, as before.
- The author's point holds: an Android player whose tab was closed in the background used to see nothing, and now sees
  the line once, at the next start. It adds a notice and takes nothing away. The orchestrator may want the owner to know
  about it, since a player will see a new line.
- Known limit (no finding): a player who swipes the browser away from the recent apps while the game is in the background
  may also get the line, because Android may not send pagehide. The wording ("to free memory") is then a guess, but it is
  harmless.
- Ten languages: `I18N_STRICT=1 node test/i18n-check.mjs` all ok.
- What can a player no longer see or do: nothing.

### (C) claude/low-memory-warning @ aa3becbe

- `web/breadcrumb.js` `lowMemoryDevice`: true only when `deviceMemory` is a number above 0 and at most 2. Safari and
  Firefox, which give no number, never get the warning.
- `web/loader.js:2287-2294, 2369`: the line is added to the warnings, and the key `cm0102-low-memory-told` is stored only
  when the player presses Start. If the box is never seen, the player is told again next time, which is the right way
  round. Nothing is blocked; the button stays.
- `.github/workflows/web.yml`: lowmemory-check runs in CI.
- What can a player no longer see or do: nothing. A device of 2 GB or less now gets the start box once, even when it would
  otherwise have started without one: one extra click, once.

### Tests run (each branch in a clean worktree, `npm ci`)

- `npm test`: (A) 612 tests, 606 pass, 0 fail; (B) 613, 607 pass, 0 fail; (C) 612, 606 pass, 0 fail.
- `I18N_STRICT=1 node test/i18n-check.mjs`: all ok on each.
- (C) `lowmemory-check.mjs`: 5 ok.
  - Fail-first with main's `loader.js`: "2 GB: the start box warns" FAIL.
  - With the key never stored: "the next visit: told once" FAIL. So the told-once case is a real test, not one that passes
    because no box appears.

### Note for the merges

All three change the same lines: the breadcrumb.js import in `loader.js:35`, the end of `test/breadcrumb.test.js`, and
(B and C) the end of each `i18n-*.js` file. Whichever merges second and third will have small add/add conflicts there.
They are additions on both sides, so keep both. Run `npm test` and the i18n check again after each merge.
