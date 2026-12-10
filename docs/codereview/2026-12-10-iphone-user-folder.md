# Review: claude/iphone-user-folder @ ba37b11a (ac25b01 research, ba37b11 breadcrumb; from main 7e354d3)

Reviewed 2026-12-10 10:37 UTC. Light review by risk: page code (report lines only) and a research doc.

## What I checked

- **The mark holds numbers only.** breadcrumb.js `cleanDownload` takes:
  - a phase from `DL_PHASES` (the new ones are fixed words);
  - `hooked` only as a boolean;
  - the new fields (`intoMemory`, `vaultFiles`, `vaultBytes`, `stored`, `readFiles`, `readBytes`) through `DL_NUMS`
    and `num()`.
  No name or path of a player's file is added: `folderBytes` and `vault.records()` give counts and sizes, never keys.
- **A page with no breadcrumb is unaffected.** `dlNote` returns at once without `dlState` (loader.js:130).
  `downloadLines` adds each new part only when its field is there, so a breadcrumb written by an older page reads as
  before. `DL_PHASES` is only checked with `includes`, so its order changes nothing.
- **The extra work at the start:**
  - `folderBytes` walks `/user` in memory (stat only).
  - `vault.records()` in restore mode is one more cursor pass over the vault's records. `materialize` makes the same
    pass itself, and the values are not kept.
  - `dlNote({ intoMemory: 0 })` runs before `removeRunDependency`, so before the engine's main and before `dlEnd`.
- **Checks at ba37b11a:** npm test 562 pass (breadcrumb.test.js included). I did not rerun page-check; the author
  reports 170 ok, with the new case at the engine's main.

## The research doc's claim about mxehdqhs

I can support it, but not confirm it from the file itself: I did not fetch the live server's engine. What supports it:
- The version is the build time in base 36: `mxehdqhs` is 2026-12-08T09:12:28Z.
- The `,Asyncify` entry of `EXPORTED_RUNTIME_METHODS` came with 906f24c, committed 2026-12-08T19:21Z (web/web.cmake),
  ten hours later. Before it the list was `callMain,ccall,FS,ENV,IDBFS,addRunDependency,removeRunDependency`.
- Emscripten puts a runtime object on `Module` only when it is in that list.
- So an engine built from main at 09:12 has no `Module["Asyncify"]`, unless it was built from uncommitted code. In that
  case `vault.instantiate` does not hook it, and every game file comes into memory.
- `mxhaetog` is 2026-12-10T08:20:40Z, after 906f24c, so it should export it, as the doc says.

The production script itself can show it directly: search it for `Module["Asyncify"]`. Someone allowed to fetch from
the live server can do that.

## What can a player no longer see or do?

Nothing. The change adds report lines and one wait of the start, which is C83.

## C83: the start now waits on `navigator.storage.estimate()` with no time limit

- Commit: ba37b11
- File: web/loader.js:1343 (`noteStored`: `await Promise.resolve(navigator.storage?.estimate?.()).catch(() => null)`)
  and :1606 (`prepareVault(…).then(noteStored).then(() => FS.syncfs(true, …))`).
- What goes wrong: the reading of the user folder, and so the whole start, now waits for the storage estimate. A
  rejection is caught, but an estimate that never settles holds the start at "user folder read" for good. The run
  dependency `user-folder` is never removed, and the game never starts.
- This is a breadcrumb number, put on the critical path of the very start it is meant to diagnose (the iPhone's).
  Before this commit, the start never waited on the estimate.
- Failure scenario: a WebKit tab whose storage is busy or being evicted (the state this research suspects) does not
  answer `estimate()`. The page shows the start's spinner forever. The breadcrumb's last phase reads "user folder
  read", which looks like IDBFS's read, not the estimate.
- Severity: P3. I know of no browser where estimate() never settles, but a diagnostic should not be able to stop the
  start.
- Suggested fix: do not wait for it. For example:
  `Promise.race([navigator.storage?.estimate?.(), new Promise((r) => setTimeout(r, 2000))])`, or note `stored`
  whenever it comes without awaiting it.
- Test: a page-check case with `navigator.storage.estimate = () => new Promise(() => {})` in an init script. Expect the
  game to start (`window.__fake`).

### Fix agent answer

Fixed. Test first: page-check's new case "a storage estimate that never answers does not hold the start" (an init script
makes `navigator.storage.estimate` a promise that never settles) failed at ba37b11a with the box on "Starting the engine".
`noteStored` (web/loader.js) now races the estimate with a 2 s timer: with no answer, the breadcrumb goes without
`stored`, and the user folder is read as before. The case passes.

Checks after the fix: npm test pass; page-check all ok (the new case included); vault-check ok.

### Reviewer verdict (2026-12-10 11:20 UTC): Fixed

Checked at d4e33770:
- loader.js:1343-1345: `noteStored` races the estimate (a rejection caught) against a 2 s timer that gives null, so the
  user folder read starts within 2 s whatever the estimate does.
- npm test: 562 pass.
- page-check: the new case "a storage estimate that never answers does not hold the start" is ok at d4e33770. With
  ba37b11a's loader.js it FAILs, stuck at "Starting the engine". I stopped both runs once the case had answered.
- On the author's note, the older unbounded `estimate()` await in the download's cache-refusal path (loader.js:1090,
  b85525f4 of 4 December): it is not this branch's change, so I do not file it here. It has the same shape. If an
  estimate never answered after the cache refused a file, that file's download would wait for good. That needs the
  cache's refusal and a stuck estimate together. The same 2 s race would close it, and the orchestrator can take it as
  a small fix.
