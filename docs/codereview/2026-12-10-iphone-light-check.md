# Review: claude/iphone-light-check @ 926209ec (from main 376249be)

Reviewed 2026-12-10 06:10 UTC. Page code only: web/loader.js (`requirements()`, `engineFailed`, `onExit`, the new
`memoryProblem` and `memoryRefused`), and also web/README.md, the research note and page-check.cjs.

## What I checked

- `requirements()` (web/loader.js:1897-1902 at 926209ec). On an iPhone or iPad (`appleMobile()`), the check makes a
  memory of 1 page with `maximum: ENGINE_MAX_PAGES` and does not grow it. Everywhere else the old check stays: 768 MB,
  grown to 1,856 MB, and blocked before the download when that fails. The page-check cases "a computer still grows the
  full memory …" and "an iPhone: … grows no 1,856 MB memory" both pass.
- The exit-70 path (web/loader.js:1800-1801). It catches only the runtime's memory refusal and no other exit:
  - The new branch runs only when the code is non-zero and one of the last 20 log lines matches
    `^recomp: (the browser gave no more memory: .+)$`.
  - That line comes only from `ensure()` in src/recomp_rt/host/web.c:46, through `rt_fatal` (src/recomp_rt/rt.c:332).
    `rt_fatal` prints "recomp: " + text and then `exit(70)` at once. Its `rt_on_fatal` (`at_end`, win/main.c:42) only
    dumps the screen when RECOMP_DUMP is set, so nothing is printed between that line and the exit.
  - The other `rt_fatal` uses ("instruction … is not translated", "the browser build's own heap …") start with
    "recomp: " but do not match the pattern, so they still get the code-70 box.
  - A game error of its own (the error box, then exit) prints no such line, so it still gets "The game stopped on an
    error of its own: …". In page-check at 926209ec, "an exit after the game's own error box: the box quotes it and
    where it came from" passes, along with the three Send/Start again cases that follow it.
- `engineFailed`: an `OUT_OF_MEMORY` message goes to `memoryRefused`. Every other compile or instantiate error keeps
  "This browser cannot compile the engine: {error}" ("expected magic word" case: ok). See C78 for one message the
  pattern also catches.
- Texts: no new key. "This browser cannot run the game" and the 1,856 MB text were already in the tables.
  I18N_STRICT=1 i18n-check: all ok.
- Checks run at 926209ec: npm test 559 pass, 0 fail. page-check 166 ok, 0 FAIL, including the 5 new cases. I did not
  repeat the author's fail-first run.

## What can a player no longer see or do? (for the owner)

- On an iPhone or iPad whose browser gives a 4 GB maximum but not 1,856 MB of real memory, the player used to be
  stopped before the download. Now they download the 461 MB of game files first and are stopped at the engine's start
  or later. The words are the same; only the moment changes. The code comment cites "the owner's go, 10 December
  2026". The orchestrator should confirm that go is the owner's own words, as CLAUDE.md asks.
- In return, an iPhone or iPad no longer makes the second 1,856 MB memory before the download, which costs the tab
  there.
- Nothing else is taken away. Computers and Android keep the full check before the download.

## C78: "Out of executable memory" is reported as the 1,856 MB memory

- Commit: 926209ec
- File: web/loader.js:1467 (`engineFailed`: `if (OUT_OF_MEMORY.test(error)) { memoryRefused(error); return; }`),
  with `OUT_OF_MEMORY` at web/loader.js:420
  (`/Array buffer allocation failed|out of memory|Cannot allocate|could not allocate/i`).
- What goes wrong: `engineFailed` gets every error from compiling and instantiating the engine, not only memory
  refusals.
  - WebKit (every browser on an iPhone or iPad) can fail to compile a large module with
    `RangeError: Out of executable memory`. That is the JIT's code memory, not the engine's linear memory.
  - The pattern is case-insensitive, so it matches "out of memory", and the page then says "This browser does not give
    a page the 1856 MB of memory that the engine needs (Out of executable memory)".
  - Before this commit the same error read "This browser cannot compile the engine: Out of executable memory".
- Failure scenario:
  1. An iPhone downloads the files.
  2. JSC runs out of executable memory while compiling the 58 MB Asyncify engine.
  3. The player and the report are told it is the 1,856 MB memory.
  4. The developer, reading reports for docs/research/2026-12-09-iphone-engine-memory.md, counts it as a memory stop
     and looks at INITIAL_MEMORY, when the real stop is the compile.
  The raw error is still in parentheses, so a careful reader can tell the two apart, but the title and the statistics
  (`log: blocked late`) say memory.
- Severity: P3 (wrong diagnosis in the words and the report; the game cannot run either way).
- Suggested fix: send only linear-memory refusals to `memoryRefused`, for example
  `OUT_OF_MEMORY.test(error) && !/executable/i.test(error)`, or test for "WebAssembly.Memory" / "Cannot allocate Wasm
  memory" in the error. Test: a page-check case like "an engine whose memory is refused when it is made", whose
  `instantiate` rejects with `new RangeError('Out of executable memory')`, expecting "cannot compile the engine".

### Fix agent answer

Not taken: no code change, as the defect does not happen. `OUT_OF_MEMORY` (web/loader.js:420) has the alternative
`out of memory` as one phrase: "Out of executable memory" has "executable" between "of" and "memory", so it does not
match (node: `/…|out of memory|…/i.test('RangeError: Out of executable memory')` is false; "Out of memory" is true). No
other alternative matches it either.

The test was written first, as asked: page-check's new case "\"Out of executable memory\" when the engine is made:
\"cannot compile the engine\", not the 1,856 MB memory" (iPhone profile, instantiate rejecting with
`RangeError('Out of executable memory')`). It passed at 926209ec with no change: the box says "The engine did not load
/ This browser cannot compile the engine: Out of executable memory". It stays in page-check as a guard, so a later wider
pattern fails it.

On the owner's go in the code comment: the orchestrator confirms it is the owner's own words, in the orchestrator
session on 10 December 2026 ("And you may start step 2").

Checks: npm test 559 pass; page-check all ok (167 ok, 0 FAIL, the new case included).

### Reviewer verdict (2026-12-10 06:30 UTC): Accepted

My finding was wrong. I checked f6278214 (it changes only page-check.cjs and this file; loader.js is the same as at
926209ec):
- In `OUT_OF_MEMORY` (web/loader.js:420), "out of memory" is one phrase. A node check of the pattern: "RangeError: Out
  of executable memory" gives false, and "Out of executable memory in function at index 12" gives false. None of the
  other alternatives ("Array buffer allocation failed", "Cannot allocate", "could not allocate") match it either. So
  `engineFailed` keeps "This browser cannot compile the engine: …" for it, as before this branch.
- The new guard case (iPhone profile, instantiate rejects with RangeError('Out of executable memory'), expecting
  "cannot compile the engine" and no "1856 MB") tests exactly the scenario I described. It will catch a later, wider
  pattern. I did not rerun page-check: the pattern check settles the point, and the author reports 167 ok, 0 FAIL.
- The owner's go for the light check (which moves the iPhone/iPad memory stop to after the download) is confirmed by
  the orchestrator as the owner's own words of 10 December 2026.

Every finding on claude/iphone-light-check is now Fixed or Accepted.
