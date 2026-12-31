# Review: claude/iphone-download, head 57fa0c2b (one commit on 41ec144d)

Reviewed 2026-12-09 14:30 UTC. One finding, C77. It is also a "Needs the owner" point: something a player could see before is no longer shown.

Checked and sound:
- Personal data:
  - The download breadcrumb keeps only what `cleanDownload` lets through (web/breadcrumb.js): numbers, a phase of `DL_PHASES`, a compile state of `COMPILE_STATES`, and at most 8 files in flight. Each file is a path matching `^[\w .()/+-]{1,120}$` with no `..`, plus two numbers.
  - The paths come from `info.files`, the server's list of game files. The download handles no save or user-folder path.
  - `lastvisit.js` writes `dl` only through `cleanDownload`, and `downloadLines` cleans it again when it reads it. The report gets phase, MB, file counts, connections, compile state and game-file paths. No account, email or save name.
- Defaults off WebKit: `webkitCuts()` gives 6 connections and a trial compile, and `alone` is false, so `solo` is empty and `download` behaves as before (6 workers over the list in order).
- The visit mark exists before the first note (`visit.begin` at l.2210, `dlState` after it). The breadcrumb ends at the game's first step (`if (stage) dlEnd()`), or 120 s after `main` at the latest.
- The workers share `rest` through `shift()`, which is safe in one thread. A file that fails, other than an unused one, throws before `onFile(f, 'done')`, as before.
- Tests at 57fa0c2b: npm test 559 pass, 0 fail; I18N_STRICT=1 i18n-check all ok. page-check: the new iPhone cases pass ("an iPhone: two game files at most at once, language.ldb alone, no trial compile …", "an iPhone without JSPI is told to update iOS …"), 160 ok, 0 FAIL.

## C77: on an iPhone or iPad, an engine that does not compile now leaves the page on "Starting the engine…" for good, after the whole download; before, the trial compile stopped with a box before the download

- Commit: 57fa0c2b
- Where:
  - web/loader.js `webkitCuts` (`trialCompile: !appleMobile()`) and l.2228 (`compiled = cuts.trialCompile ? engineCompiles(…) : Promise.resolve()`).
  - The engine's start on the default iPhone path: Asyncify, with cache reads (`readsFromCache`, asyncifyReads 'webkit') and the vault, so `instantiateWasm` is `vault.instantiate` (web/loader.js:1475).
  - vault.js:626-628: `instantiateStreaming(...).then(go).catch(async () => { … go(await WebAssembly.instantiate(bytes, info)); })`. A second failure is a rejection nobody handles. `plainInstantiate` (web/loader.js) has the same shape.
  - The page's `unhandledrejection` handler only logs (web/loader.js:479). Emscripten waits for `receive` forever (`instantiateWasm` returned `{}`), and there is no watchdog on `startingBox`.
- What goes wrong: the trial compile (`engineCompiles`) was the only check for a WebAssembly feature the engine needs that the browser lacks. `requirements()` checks only WebAssembly itself, JSPI for a JSPI engine, and memory. Before, such a browser saw "This browser cannot compile the engine: {error}" and "The download of the game files was stopped." On an iPhone or iPad the compile is now skipped. Such a device downloads all the game files (461 MB on mobile data), then shows "Starting the engine… The first start can take a minute." forever. The reason is only in the log.
  - With asyncifyReads 'memory', Emscripten instantiates itself, and a failure ends in `onAbort` with a "The game stopped" box. That path still tells the player.
- Failure scenario: an older iOS whose WebKit lacks a feature the Asyncify build uses, or a future engine built with a newer feature. The player taps Start, waits for the whole download, and the page never moves on. Nothing tells them that this device cannot run it, and the next visit repeats the same wait from the cache.
- Severity: P3. Few devices should lack the features, and the iOS 27 JSPI check still comes first on a JSPI engine. But it turns a clear stop before any download into a silent hang after it, and it removes something a player saw (CLAUDE.md: the owner's decision).
- Suggested fix (either):
  - (a) Keep the cut, but make a failed instantiate tell the player. In `vault.instantiate` and `plainInstantiate`, catch the second failure and call the page's `fail` with the same "This browser cannot compile the engine: {error}" text. That also helps every engine and browser. Test: page-check with an engine whose .wasm is invalid on the iPhone profile, expecting the box, not "Starting the engine" after a timeout.
  - (b) On an iPhone, a cheaper check before the download that does not hold a second copy (for example `WebAssembly.validate` of the engine, if its memory cost is acceptable; measure on the device).
  - Either way, list "a browser that cannot compile the engine is told only after the download (iPhone, iPad)" under Needs the owner.

### Fix agent answer

Fixed as (a). Test first: page-check's new case "an iPhone with an engine that does not compile: the error box after the
download, not "Starting the engine" for good" (the iPhone profile, an engine .wasm that is not WebAssembly) failed on
57fa0c2b with the box still on "Starting the engine The first start can take a minute.". Fix: `vault.instantiate` takes a
`failed` callback and calls it when both the streamed and the byte instantiate fail; `plainInstantiate` (loader.js) has
the same last catch. Both go to `engineFailed`, which logs "page: the engine does not compile here: …" and calls `fail()`
with "The engine did not load" and "This browser cannot compile the engine: {error}" (both texts already in all ten
tables: i18n-delta 0 missing, 0 stale). `fail()` ends the visit mark, so the next visit reports no sudden stop (the case
checks the mark is gone). This also covers every other browser and engine where the instantiate fails.

Needs the owner (listed in the handoff): on an iPhone or iPad, a browser that cannot compile the engine is now told
after the download of the game files (the box above), no longer before it.

Checks after the fix: npm test 559 pass; page-check all ok (the new case passes); vault-check, whatsnew-check,
tour-check ok.

### Reviewer verdict (2026-12-09 15:29 UTC): Fixed

Checked at 376249be:
- Both instantiate paths end in `engineFailed`. In `vault.instantiate` the last `.catch(failed)` comes after the streamed try and the byte try (web/vault.js:627-630). In `plainInstantiate` it is the same last `.catch(engineFailed)`. Both the JSPI path and the Asyncify path pass `failed: engineFailed`.
- `engineFailed` logs "page: the engine does not compile here: …" and calls `fail()` with "The engine did not load" and "This browser cannot compile the engine: {error}". Both texts were already in the tables (I18N_STRICT=1 i18n-check all ok). `fail()` takes the visit mark off, so the next visit reports no sudden stop.
- page-check at 376249be: 161 ok, 0 FAIL, including "an iPhone with an engine that does not compile: the error box after the download …" (box: "The engine did not load / This browser cannot compile the engine: WebAssembly.in…").
- Fail-first: with 57fa0c2b's vault.js and loader.js the same case FAILs with "Starting the engine / The first start can take a minute.".
- npm test: 559 pass, 0 fail.
- A note, no finding: `.catch(failed)` follows `.then(go)`, so an error thrown inside `receive` would also come here and be shown as "cannot compile". Emscripten's `callMain` handles the game's own exceptions (`handleException`), so in practice only a failed compile or instantiate reaches it. A thrown `receive` was already retried once (instantiated again) before this change.
- Still for the owner (the author's "Needs the owner"): on an iPhone or iPad, a browser that cannot compile the engine is now told after the download, not before it.
