# Review: claude/iphone-memory @ 93f122dc (from main 8eb1f592; report 7ksrt3)

Reviewed: 2026-12-08 21:00 UTC. Commits:
- 906f24c web.cmake: the Asyncify build exports Asyncify and lists `env.__syscall_openat` and `wasi_snapshot_preview1.fd_read` in ASYNCIFY_IMPORTS.
- 0aa0a22: vault.js asyncifyImport and instantiate({ asyncify }), canWait; loader.js lazyEngine, the Asyncify instantiateWasm, prepareVault(hooked && !asyncify); breadcrumb.js memoryStopLines.
- 93f122d: fake-emscripten.js, the stand-in plays an Asyncify engine of before.

No findings.

Checks on 93f122dc (worktree): `npm test` 513 pass, 0 fail. vault-check.cjs: all ok. page-check.cjs: exit 0, 158 ok, no FAIL (its stand-in engine is an Asyncify build with no hook, so the old-engine fallback ran). Fail-first: with 8eb1f592's vault.js and breadcrumb.js, asyncifyimport.test.js and breadcrumb.test.js fail (0 pass, 2 fail). Restored, tree clean. There is no emcc here: I built no engine and ran no same-save. Like the author, I ran no real Asyncify engine in a browser, and no iPhone or WebKit.

Read against Emscripten 7.0.0, the version of web/deploy/emsdk/Dockerfile (its sources at tag 7.0.0):
- When the hook can see Asyncify: jsifier.mjs writes postlibrary.js (whose line 59 `{{{ exportJSSymbols() }}}` sets the EXPORTED_RUNTIME_METHODS on Module, Asyncify among them) before postamble.js, which calls `createWasm()` (postamble.js:330/334). createWasm calls Module.instantiateWasm (preamble.js:870-879). So `window.Module.Asyncify` is there when the page's instantiateWasm runs, and the hook can take on a new Asyncify engine.
  - An engine built before has no Module.Asyncify. instantiate then returns false, the page instantiates as Emscripten does, and the large game files come into memory from the cache (loader.js:1476-1478, the path JSPI already had). The stand-in plays that engine in page-check.
- asyncifyImport matches Asyncify.handleSleep for ASYNCIFY=1 (libasync.js:326-433):
  - In Normal state with a pending promise, it unwinds. An answer given at once returns without a sleep.
  - On the rewind, the import is called again with the same arguments. handleSleep in Rewinding state stops the rewind, frees currData and returns handleSleepReturnValue, so fn does not run twice.
- ASYNCIFY_IMPORTS: since Emscripten added the defaults itself (settings: "in addition to the default ones … added automatically"), listing these two keeps emscripten_sleep async.
- canWait (`state === Normal && !currData`): while the game sleeps, it is unwound with currData set. A page call into the engine (ccall) then cannot open or read a game file that would have to wait: it gets -EIO/EIO with a log line, never a second unwind. Under JSPI canWait is always true.
- Saves stay JSPI-only: on Asyncify, prepareVault gets false, so vaultMode is 'restore'. The vault takes the game files (gameFiles) and never the saves (`active` stays off).
- JSPI unchanged: wrap is `new WebAssembly.Suspending(fn)` as before, the instantiate checks are the same, and canWait never refuses. cstr's `>>> 0` changes nothing for pointers below 2 GB.
- Report line: memoryStopLines gives the device (iPhone or iPad only), the foreground and the engine's memory in MB. No file or save names.
- What can a player no longer see or do: nothing. A player on the Asyncify engine keeps the game files in the cache instead of in memory. An engine or browser where the hook does not take loads them into memory as before.

Not a finding, for the orchestrator: an engine change of this kind is the kind CLAUDE.md sends to the preview first. Nothing here ran a real Asyncify engine through a new game with the hook taken. A run in Chromium with the Asyncify engine chosen (pickEngine takes it when there is no JSPI: engine.js:13, e.g. in a browser without WebAssembly.Suspending) and a new game to "Creating Shortlists", on the preview, would show the hook working before players get it.
