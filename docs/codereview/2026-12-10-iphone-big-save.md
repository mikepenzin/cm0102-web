# Review: claude/iphone-big-save @ 42b6c744 (2026-12-10 17:37 UTC)

Commits: 1697046 (research doc), 42b6c74 (web/loader.js, web/vault.js, i18n tables, test/page-check.cjs). Base origin/main e1f70350.

No findings.

What I checked:
- **Retry, double instantiate:** engineBytes (vault.js:103-114) only fetches bytes. It retries the fetch once after 2 s and never instantiates. Each catch path still instantiates once: plainInstantiate (loader.js:1583-1585) and vault.instantiate (vault.js:645-649).
  - A second instantiate can only happen when `receive`/`go` itself throws. That was there before this branch (noted in the C77 verdict) and is not new.
- **Leaked first response:**
  - The streamed `fetch` is consumed by instantiateStreaming.
  - A response that is not ok is thrown away unread, so its body is left to the garbage collector.
  - Nothing holds a reference, so nothing leaks.
- **Error routing:**
  - engineFailed checks OUT_OF_MEMORY before `notLoaded`. So an "Array buffer allocation failed" during the retry's `arrayBuffer()` still gets the memory message, not "did not load".
  - A real CompileError after a good fetch has no `notLoaded`, so it still says "cannot compile".
- **JSPI and Asyncify:** both instantiateWasm hooks (loader.js:1592-1603) reach engineBytes through vault.instantiate or plainInstantiate.
  - Not covered (outside this change, not filed): the Asyncify engine with the vault off has no instantiateWasm, so Emscripten's own instantiate runs. It gets no retry and no new wording.
- **The log line cannot throw:**
  - memoryCrumb (breadcrumb.js:25-43) wraps each engine call in try. `performance.memory` may be missing, and that is handled.
  - logLoadMemory calls `log()` again, but its line starts "page: after", which does not match the `recomp: progress:` pattern (loader.js:175). So it cannot recurse.
  - `info.chosen.base` is set by pickEngine before runEngine (loader.js:2230-2231).
- **Translations:** "The server did not give {file}." is in all 9 tables; `I18N_STRICT=1 node test/i18n-check.mjs`: all ok.
- **What a player can no longer see or do:** nothing. A failed fetch only changes its wording, and CompileError and refused-memory messages are unchanged.

Runs at 42b6c744:
- npm test: 577 pass, 0 fail.
- page-check: 174 ok, 0 FAIL, exit 0. It includes:
  - "does not come once: asked for again after 2 s, and the game starts" (its loadLine shows the new memory line);
  - "does not come twice: The engine did not load / The server did not give /engine/cm0102_recomp.wasm".
