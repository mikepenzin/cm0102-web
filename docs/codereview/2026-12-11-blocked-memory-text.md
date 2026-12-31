# Review: claude/blocked-memory-text @ 80f68be1 (a memory-only block without the browser-version line)

Reviewed: 2026-12-11 15:01 UTC. One commit, 80f68be, branched from main 41aa90ac. A light-to-normal review, as the orchestrator asked for an owner-requested small fix.

## Checks run on 80f68be1

- **`npm test`: 659 pass, 0 fail.** The three failures the author saw (yearcard "an old record", and yearlink PNG ×2) pass here. They come from the native canvas missing in the author's session, not from the change.
- **`I18N_STRICT=1 node test/i18n-check.mjs`:** all ok.
- **`page-check.cjs`:** 176 ok, no FAIL.
- **Fail-first:** with main's loader.js, page-check FAILs "a memory-only block says nothing of the browser's version". The box still ends "It runs in Chrome 137…". With the branch's loader.js, it passes.

## What I checked

- **blockedNote's three cases, in order:**
  1. An iPhone or iPad (`appleMobile()`) keeps today's words and variables, unchanged.
  2. A memory-only block gets the new words.
  3. Everything else keeps the version line: no WebAssembly, a JSPI block, JSPI with memory, and the compile-error block (loader.js `blocked([...compile...])`).
- **Matching the memory problem:** `memoryOnly` matches on `MEMORY_KEY`. `memoryProblem` now builds its problem from that same constant, so the two can't drift apart. The English text is unchanged, so the nine languages' existing translations of the problem line still apply.
- **The engine's own refusal after the download:** `memoryRefused` goes through `fail()`, not `blocked()`. It never had the version line, and it is unchanged.
- **PAGE_FILES:** `blockedtext.js` is added. stage.mjs stages from PAGE_FILES, and page-check served it.
- **What can a player no longer see or do?** Only the misleading version line, and only on a memory-only block that isn't on an iPhone or iPad. The new words replace it. Nothing else changes.

No findings.
