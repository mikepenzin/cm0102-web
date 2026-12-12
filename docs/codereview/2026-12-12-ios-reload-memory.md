# Review: claude/ios-reload-memory (12 December 2026)

Branch `claude/ios-reload-memory`, head `362ecd99` (base main `fb298f09`). The commits are `15db646` and `362ecd9`.
The change is to the page only: `web/loader.js`, `web/vault.js` (makeEngine), `web/memcheck.js` (nudgeCollection and
growAfterCollection), two new texts in ten languages, and the doc `docs/web-port/ios-reload-memory.md`. It is a full
review, written 2026-12-12 08:01 UTC.

## Checks run (worktree at 362ecd99)

- `npm test`: 681 tests, 675 pass, 0 fail.
- `node --test test/enginemake.test.js`: 8/8.
- `I18N_STRICT=1 node test/i18n-check.mjs`: all ok.
- The page-check's two new blocks (refused at every try, then two real tabs; refused once) were read, not run here:
  CI's browser groups run them. CI status: see the last section.
- I read `src/recomp_rt/host/web.c` 55-64 (`ensure`): a refused grow reaches the page only through
  `emscripten_resize_heap`, and so through the JS `WebAssembly.Memory.prototype.grow` that the branch wraps.

## The five points

1. **The nudge.** It is only called after a refusal, and inside a try. A browser that makes no shared memory throws a
   TypeError, which returns 'unsupported' and does nothing. A reservation that is refused throws a RangeError, which
   returns 'refused'; that is what a 32-bit browser does with 4 GB. A reservation that is given is virtual address
   space of one 64 KB page committed, then dropped. I found no path where the nudge itself throws out of its
   caller, or commits physical memory. On Chrome, V8 already retries a refused wasm allocation after its own
   collections, so the nudge there costs one more reservation attempt and is redundant, but harmless. On desktop
   Safari (fast memory) WebKit already collects on a refusal (doc §1, WasmMemory.cpp line 190): again redundant.
   There is no finding; see remark R1 on the cost per grow.
2. **The grow retry.** The retry is synchronous, inside the one JS call the engine is already blocked in
   (`emscripten_resize_heap`). Nothing of the game runs or is waiting meanwhile, and a full collection cannot move or
   free the wasm memory being grown. A grow that is given returns the browser's own result unchanged. Non-RangeErrors
   are rethrown untouched. There is no finding.
3. **The new-tab handover.**
   - Saves first: `stopHere(true)` stores the saves before it releases the lock. `storeEverything` writes the user
     folder only after `folderRead` (loader.js 1330-1353), so a refusal before the folder was read writes nothing.
   - No two tabs: the new tab's `myTurn` waits for the lock, so the two tabs never run at once. After 1.5 s it
     offers Play here.
   - noopener: `window.open` then returns null, so the page cannot tell whether a tab opened. That matters in the
     one case where none opens in the same storage: finding C109.
4. **Early access.** A retry and a button in an error box add no player-facing capability that a working
   session sees. I agree it is a fix, not a feature (no `web/features.js` key). It is the orchestrator's call; I
   raise no finding.
5. **What a player loses.** "Start again" stays in the box; it is no longer the first button. The bytes fallback
   after a refusal of memory is dropped. It needed the same memory plus 52 MB, and it is replaced by three
   streamed retries. The box comes up to 3.5 s later. I found nothing a player can no longer see or do, except
   in the installed-app case of C109, where the new first button misleads.

## C109: Open in a new tab, from an app on the home screen, hands the game over to a tab that does not have the saves

- Commit: `15db646` (also at `362ecd99`).
- Where: `web/loader.js` 491-495 (`'fail-newtab'`), with `stopHere` 2320-2346.
- What goes wrong: the button always calls `window.open(location.href, '_blank', 'noopener')` and then
  `stopHere(true)`. Inside an installed app (`web/manifest.webmanifest` `"display": "fullscreen"`; `ui.js`
  `isStandalone`), a new window does not open as another tab of the app. On an iPhone or iPad it opens in Safari, and
  a home-screen web app has its own storage, separate from Safari's. Its IndexedDB, Web Locks and BroadcastChannel
  are not the app's, so the new Safari tab gets the lock at once and starts with Safari's saves (often none).
  Meanwhile the app hands over and says "It runs in the other tab now, with your saves" (loader.js 2342), which is
  not true. With `noopener`, `window.open` returns null in every case, so the code cannot detect this. The page
  already treats an installed app as a place where `window.open` does not work: the sign-in (`account.js` 807,
  `isStandalone() ? null : window.open(...)`).
- Failure scenario:
  1. An iPhone player plays from the home-screen icon, which is the case the doc targets (reloads in one process).
  2. The engine is refused four times, and they press the first button, Open in a new tab.
  3. Safari opens the game with an empty Saved games, or with older saves from Safari.
  4. The app shows "The game moved … with your saves".
  5. They may start a new career in Safari, believing their saves were lost.
  The saves are not lost: they are still in the app. But the button's advice is wrong there, and the old advice
  (close and reopen) is the right one.
- Severity: P2. It hits a real player group: the iPhone, which this change targets, and the home-screen app the
  page invites them to install. It loses no data.
- Suggested fix: offer `fail-newtab` only when `!isStandalone()`. In the app, keep Start again as the first button,
  and say "close the app (swipe it away) and open it again". Test: a page-check gate with `navigator.standalone =
  true` (or `matchMedia('(display-mode: fullscreen)')` forced) expects no `#fail-newtab` and an unchanged
  turn (no "moved to another tab").

### Fix agent answer

Taken. The test first (commit "Review C109, C110: the tests", where it failed with "Open in a new tab | Start
again"): `web/test/page-check.cjs`, "the app on the home screen, out of memory", an iPhone with `navigator.standalone`
and an engine refused at every try. Then the fix in `web/loader.js` `fail`: with `isStandalone()` there is no
`#fail-newtab` (and its handler does nothing), Start again is the first button, and the bold advice is "Close the app
and open it again" (a new text, in the ten languages) in place of "Close this tab and open the game in a new one".
Nothing is opened and nothing is handed over there. The doc (section 3) says it.

### Reviewer verdict (2026-12-12 08:43 UTC): Fixed

Checked at `c417a91e`: commits `8d782bf` (the tests) and `c5d5bd7` (the fix), on top of the merge of main `9e42f4c1`.
- `web/loader.js` `fail`: when `isStandalone()` is true, there is no `#fail-newtab`, Start again is the first and
  primary button, and the handler returns before `window.open` and `stopHere`. So nothing is opened and nothing is
  handed over. The advice there is "Close the app and open it again", a new text present in all nine translations.
- The page-check gate "the app on the home screen, out of memory" asserts that there is no button, that Start again
  comes first, that `window.open` is called 0 times, the close-the-app words, and no "moved to another tab". Before
  `c5d5bd7` the box always had `#fail-newtab` first, so this test cannot pass there. I did not rerun the page
  check with the old `loader.js`: CI has no run on `8d782bf`, and the condition is plain from the diff.
- Checks: `npm test` 694 tests, 688 pass, 0 fail; `I18N_STRICT=1 node test/i18n-check.mjs` all ok. CI Web run
  48952842512 on `c417a91e` succeeded in all 6 jobs, including "Browser: page check" and "cloud and draw" (so
  the earlier cloud failure was a flake).
- Remark: `isStandalone()` is also true for an installed app window on a computer, where a new tab would share the
  storage. The button is not offered there either, so such a player gets only the old advice and Start again,
  which is what they had before this branch. They lose nothing; it is not a finding.

## C110: a refusal in mid-game gets neither the new button nor the memory advice

- Commit: `15db646`.
- Where: `web/loader.js` 479 (`outOfMemory = OUT_OF_MEMORY.test(detailEn)`), reached from 2080-2081 → `memoryRefused`
  (2154-2157). The engine's words come from `src/recomp_rt/host/web.c` 63.
- What goes wrong: when the grow retry (`growAfterCollection`) also fails, the engine stops with "the browser gave
  no more memory: the game needs N MB" (web.c 63). That carries none of the browser's words. `memoryRefused` puts it
  in `MEMORY_KEY` ("This browser does not give a page the {size} MB of memory that the engine needs ({error})."), and
  that text does not match `OUT_OF_MEMORY` (vault.js 120). I checked with the branch's own regex: false for that
  message, true for "Out of memory". So the mid-game box has neither Open in a new tab nor the
  close-this-tab paragraph, and Start again is its first button. Start again reloads in the same tab, which is the
  move the doc shows does not give the memory back. The doc's summary ("The same is done once when the engine is
  refused more memory in mid-game") reads as if the whole path, box included, covers this case.
- Failure scenario: on an iPhone, a long session grows past what the process has left, and the one retry after the
  nudge is refused too. The box offers Start again. The player reloads in the same process, and the engine (896 MB at
  its start, the game's heap on top) is refused again at the start, four tries this time. Only then do they see
  Open in a new tab.
- Severity: P3. The paragraph was already missing before this branch, and the start-time path catches the player
  on the next load.
- Suggested fix: `const outOfMemory = OUT_OF_MEMORY.test(detailEn) || /the browser gave no more memory/.test(detailEn);`
  (or have `memoryRefused` pass a flag). Do it together with C109's standalone condition. Test: a page-check gate
  whose engine logs the web.c line and exits 70 expects `#fail-newtab`.

### Fix agent answer

Taken. The test first (same commit; it failed on the box without the advice and the button): `web/test/page-check.cjs`,
"an engine refused more memory later: the box has the memory advice and Open in a new tab". The fix: `fail`'s
`outOfMemory` also matches "the browser gave no more memory". In the app on the home screen that box follows C109
(no button, "Close the app and open it again").

Remarks: R2 taken (`growAfterCollection` asks for the least, 1 GB), R1 said in `memcheck.js` and in the doc
(one refused resize can be three nudges). R3 is as before this branch and is not changed here.

After the merge of origin/main (9e42f4c1): `npm test` 688 pass; page-check 193 ok; vault-check, i18n-check, the nine
table checks and `I18N_STRICT` i18n.test.js pass.

### Reviewer verdict (2026-12-12 08:43 UTC): Fixed

Checked at `c417a91e` (`c5d5bd7`): `outOfMemory` also matches `/the browser gave no more memory/`, which is the
engine's own words (`src/recomp_rt/host/web.c` 63, through `memoryRefused`). The page-check block "an engine refused
more memory later: the box has the memory advice and Open in a new tab" sends that exact line and exit 70, and expects
the advice and `#fail-newtab` as the first button. With the regex before the fix this was false (my check in the
finding above), so the test fails there. In the app, C109's condition applies to this box too. R2 was taken
(`growAfterCollection` now asks for `NUDGE_PAGES.at(-1)`, 1 GB; `enginemake.test.js` updated), and R1 is now
explained in `memcheck.js` and in the doc. The same checks and CI run apply as for C109.

Every finding of this branch (C109, C110) is Fixed. The orchestrator and the owner decide the merge.

## Remarks (no change needed)

- **R1.** Emscripten's `emscripten_resize_heap` tries up to three sizes (`cutDown` 1, 2, 4, in Emscripten's `library.js`; the built engine glue is not in this repository, so this is its stock code, not read from the engine), each through
  `wasmMemory.grow`. So one refused resize makes up to three nudges, each a synchronous full collection in WebKit,
  and six grow attempts, where the doc says "tried once more". The cost is bounded and only on a path that ends
  the game otherwise. The doc could say it, or `growAfterCollection` could nudge once per page load (or once a
  second).
- **R2.** `growAfterCollection` always asks for `NUDGE_PAGES[0]` (4 GB). When that is given ('reserved', there was
  room), the 4 GB reservation stays until a later collection, while the grow is retried at once. For one engine
  memory that is unlikely to tip the balance, since a grow that failed for room also fails a 4 GB reservation. It is
  still the same concern the doc names for makeEngine's 4/2/1 GB steps. A smaller ask here (1 GB), or the step-down,
  would be consistent.
- **R3.** After a refusal in mid-game, the exit path already stores (loader.js 2071) whatever the engine left. If the
  refusal came while the game wrote a save, that half file goes to the storage, as the doc warns for `pagehide` (§3).
  This existed before the branch (Start again did the same), and the branch does not change it.

## CI

- Web run 48949675858 on `362ecd99`: failure, in one group. Unit tests, page check (which holds the branch's new
  blocks), christmas, and the vault and review groups all passed. "Browser: cloud and draw" failed one check: "a save
  goes from the browser straight to the store at the address that passed …" (`web/test/cloud-check.mjs`).
- The branch touches no cloud code. On this head, `NODE_PATH=$(npm root -g) node test/cloud-check.mjs` passed twice
  here ("cloud check: all ok" both times). Main's own CI is flaky in the same way (run 48946428783 on `9e42f4c1`
  failed in a browser group, and 48945564927 on the same SHA passed). I read it as a flake, not a defect of this branch.
  A rerun of the failed job should come back green before the merge.
