# What the page was doing, in Chrome's crash report, the page's side: claude/crash-report-word @ bcf4c3b8, claude/crash-report-word-live @ 828f1be3

26 December 2026 (UTC). Bases: main 2ff2b223, and the live code 2ded988b. `web/crashword.js` and its hooks in `web/loader.js` and
`web/breadcrumb.js` are the same line for line in both. The server's side is reviewer 3's.

**Verdict, both: ready at ab004939 and 276c0aad** (C580 fixed), once CI's workflow Web is green on each head (queued as this was written).
The live form is right to go live by itself: nothing is stored in the browser, and
a page or a server of the version before ignores the words.

The author's four questions:

- **No hook can stop a start, a read or a sync:** right. `during()` gives back the very promise it got, and hears a failure on a branch of its own; `api.set` is in a `try`; a refused `initialize` ends in nothing. An own function that throws at once does so as before.
- **Two reads that overlap:** right, the end of one leaves the other's word (unit test, and my run below).
- **No step's text reaches `window.crashReport`:** right. `say` and `phase` take only the keys of `CRASH_WORDS`; the only other values are `first` and `again`.
- **A browser without it:** nothing happens (unit test; `initialize` and `set` are both asked for first).

- Read: the diff of both heads for the page; `lastvisit.js`, `breadcrumb.js`, the start in `loader.js`, `cloud.run`'s callers, `blob` and `bytes` in `vault.js` (one argument each, as the wrap passes).
- Run, on both heads: `crashreport-check.mjs` with a real Chromium 159 (all ok, the word is in the report); the unit tests of crashword, breadcrumb, lastvisit and server (71 of 71, live 59 of 59). `createCrashWord` with an upload beside the game (C580).
- Not run: editor-check, early-check, the whole unit suite (the author's), the real page with the engine.

## C580: While an upload runs, the word is "cloud saves" whatever the game does

**Where:** `web/crashword.js` `tell()`: a job beside goes before the phase and the step; `web/loader.js:1087` makes the whole of `cloud.run` such a job.

**What goes wrong:** the sync starts after each save of the game and lasts as long as the upload, minutes for a large save on a slow line. If the
tab ends in that time as the player opens a save, saves, or makes a new game, the report says "sending or getting cloud saves". Those
are the moments the word is for, and it then points to the wrong one. After an error box too.

**Run:** the branch's `createCrashWord` with the page's own calls: upload running, then "Loading game data" with the phase "loading save", then "saving",
then "Initialising Leagues", then the error box: `cloud` each time; `box` only when the upload is done.

**Severity:** P3, nothing for a player; wrong evidence in Admin. **How sure:** certain for the word; how often a stop falls in that time is not known.

**Fix:** let `cloud` win only over `open` and `game`; a stored save being read (`read`) can stay before all.

### Fix agent answer

Fixed as suggested, in both: ab004939 (main) and 276c0aad (live), the same lines. `cloud` is told only when no phase runs and the step's word is `open` or `game`; a stored
save being read stays before all, also when a sync begins after it. Test first (`crashword.test.js`, "an upload beside the game gives way to what the game does"): it
failed with `cloud` instead of `load`, and passes now. Whole `npm test`: main form 2085 pass, 0 fail, 7 skipped; live form 1173, 0, 7; `crashreport-check.mjs` ran on both.
`crashWordsIn`, `CRASH_WORDS` and `stats.mjs` did not change.

### Reviewer verdict (26 December 2026, ab004939 and 276c0aad): **Fixed.**

The two commits are the same lines, in `tell()` and its test only. My run again: with an upload beside, the words are now `load`, `save`, `new` and `box` as the game does each, `cloud`
only while it does nothing else, and `read` before all, also with a later sync. The unit test: 5 of 5.
Small point: `tell()` now uses `Array.findLast` (Chrome 97, Firefox 104, Safari 15.4), the first use of it in the page, and it runs in the read of a stored save. The oldest
browsers the site holds to, Chrome 109 and Firefox 115, have it. `filter(…).at(-1)` would do the same in older ones too.

## Small points (no answer needed)

- `load: again` counts the tab's own storage, which a duplicated tab takes with it: its first load says `again`.
- The year's story read before the game (`savesInStorage`) goes past `vault.blob`: the word stays "the page was open, no game yet".
- The report comes also from players who said no to the statistics. `docs/live-readiness.md` and the README say the owner approved that and the new sentence in `privacy.html`; The orchestrator confirmed it (26 December 2026, 10:06 UTC): the owner said yes to the word and its privacy sentence, for the preview first and then the main site.

## What can a player no longer see or do after it?

Nothing is taken away. The privacy page says one thing more.
