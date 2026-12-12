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

# Second review: claude/ios-reload-memory at 96dd9978 (2026-12-12 09:48 UTC)

The commits after `c417a91e` are `1f2aeae` (the tests, which fail on the code before) and `96dd997` (the fix). This
round, written up in the doc's section 7, changes four things:
- the tries stop after a refused nudge;
- the log line "out of memory: the largest memory the browser still gives …";
- a pagehide clean-up (`letPageGo`);
- the box at 375 px.

## Checks run (worktree at 96dd9978)

- `npm test`: 696 tests, 690 pass, 0 fail.
- `enginemake.test.js`: 10/10. Fail-first: with `1f2aeae`'s `vault.js` and `memcheck.js` swapped back in, the two new
  tests fail ("the nudge refused … no more tries" and "largestMemory").
- `I18N_STRICT=1 node test/i18n-check.mjs`: all ok.
- I wrote a probe of my own (Chromium, the page-check's server and engine stand-in, not pushed). It dispatches
  `pagehide` and then `pageshow`, both with `persisted: true`. Two cases: a running game, and the start box before
  any engine. In both the page loads again (a navigation, and the old page's marker is gone) with no page error.
  After the `pagehide` the user folder in memory (`Module.FS`) was still readable. The stand-in has no
  `wasmExports`, so `letPageGo`'s nulling loop was not exercised by it; I read that part.
- CI: see the end of this section.

## The pagehide clean-up (the orchestrator's question)

`letPageGo` (`web/loader.js` 1643-1661) runs after `letEngineGo()` settles (1662).
- **The back/forward cache.** `letEngineGo` sets `engine.letGo = true` at every pagehide (1617-1618), and the
  `pageshow` handler loads the page again whenever `persisted && engine.letGo` (1663). So a page that comes back
  from that cache never runs with the closed channel, the closed `AudioContext` or the nulled engine names: it
  reloads first. My probe confirms this for both cases.
- **A save in flight.** Nothing is stored and nothing of `Module.FS` or the vault is touched. One effect to know:
  Emscripten's `MEMFS.write` compares `buffer.buffer === HEAP8.buffer`, so with the global `HEAP8` set to null, any
  `FS.write` after the clean-up throws. That can only be a write that lands after the pagehide, in a page that is
  being destroyed or will reload, so it loses nothing the reload would not lose anyway. The doc could name it (R5).
- **The turn lock.** The lock is not released here. It goes with the document, or with `stopHere`, as before. Closing
  the channel only stops this page hearing "take", and after a pagehide it is gone or frozen anyway.
- **More than one tab.** Each tab closes its own `BroadcastChannel` object. Other tabs' channels and locks are
  untouched.
- I found no way for it to break any of these. It is a precaution (the doc says so).

## C112: the automatic error report is sent before the new "out of memory" line is logged

- Commit: `96dd997`.
- Where: `web/loader.js` 476 (`stats?.report(…, lines.slice(-60), 'fail')`) and 489 (the new `log('page: out of
  memory: the largest memory …')`).
- What goes wrong: `fail` sends the report with a copy of the last 60 log lines first, and only then logs the line
  this round adds "for the next report" (doc §7). So the automatic report of the box never carries it.
  The admin's error reports are where a box from a player's phone is read. Only the Engine log in Help, or a
  later Send to the developer, has it.
- Failure scenario: the next iPhone refusal arrives in the error reports with the four refusal lines but no
  "largest memory … MB; load n" line. The question section 7 wants answered (address space gone, or one piece
  missing) stays open, unless the player also opens Help and sends the log.
- Severity: P3.
- Suggested fix: compute `outOfMemory` (and the probe line) before the `stats?.report` call. Test: a page-check gate
  that reads the report the server received (`/api/admin/errors`, as other gates do) and expects "the largest
  memory the browser still gives".

### Fix agent answer

Taken. The test first (commit "Review C112, C113: the tests", failing): `web/test/page-check.cjs`, "the box's
automatic report has the "out of memory" line" (the gate now keeps the bodies of `/api/report`). The fix in `fail`
(`web/loader.js`): for an out-of-memory box the report is sent after the line is logged (it waits for the probe's
Worker, 2 s at most); every other box reports at once, as before.

### Reviewer verdict (2026-12-12 11:06 UTC): Fixed

Checked at `4010f814` (`c65641e`; the tests are in `203f91c`):
- `fail` now logs the "out of memory: the largest memory …" line and only then calls `tell()`, which sends the
  report with `lines.slice(-60)`. Every other box reports at once, as before.
- Fail-first: I ran `page-check.cjs` with `e620e55f`'s `loader.js` and `memcheck.js`. It fails "the box's automatic
  report has the "out of memory" line" (and the two C113 checks below). At `4010f814` CI's page check passes.
- The checks: `npm test` 698 tests, 692 pass, 0 fail; `I18N_STRICT=1 node test/i18n-check.mjs` all ok; CI Web run 48965709537 on `4010f814` success, all 6 jobs.
- Note (no change asked): the report of an out-of-memory box now waits for the Worker, 2 s at most. A player who
  presses Start again within that time reloads (or hops) before the report goes. The Worker answers in
  milliseconds, so the window is small.

## C113: the probe makes up to 512 MB in the page, which the memory check keeps out of the page on purpose

- Commit: `96dd997`.
- Where: `web/memcheck.js` 109-117 (`PROBE_MB`, `largestMemory`), called from `web/loader.js` 489. The design it departs from is
  `web/memcheck.js` 14-18 (`CHECK_IN_WORKER`).
- What goes wrong: `largestMemory` makes `new WebAssembly.Memory({ initial: mb * 16, maximum: mb * 16 })` in the
  page, 512 MB first, and drops it. The memory check runs in a Worker that is ended at once for two reasons
  (memcheck.js 14-17): a memory made in the page lives until the collector takes it, and Chrome on Windows counts
  every page of it against the tab from the moment it is made. On the iPhone this branch is about, a memory that is
  not shared is not collected before the next one is made (doc §1). So when the probe *is* given its 512 MB (the
  case "the engine's one large piece is what lacks"), that 512 MB stays in the process. The box's Start again then
  reloads in the same process with 512 MB less, the very state the box is about. In the app on the home screen,
  Start again is the first button (C109). On Chrome for Windows, 512 MB is committed against a tab that just ran out
  of memory.
- Failure scenario: an iPhone player in the home-screen app, with fragmented address space, sees the box. The probe
  gets 512 MB and logs "512 MB", and they press Start again, the first button. Every try of the next start is
  refused with 512 MB more of garbage in the way. The nudge collects only when its own shared reservation is refused.
- Severity: P3. It happens only after a refusal, and the nudge often collects it.
- Suggested fix: run the probe in a Worker that is terminated after it answers, as `memoryCheck` does (the
  `probeMemory` source pattern). Its memories then go with the Worker. Or, in the page, ask only sizes the log
  needs and say in the doc that the answer costs that much until a collection. Test: the unit test with a
  `makeWorker` stand-in, as `memcheck.test.js` does for `memoryCheck`.

### Fix agent answer

Taken, the Worker. The test first (same commit, failing): `web/test/enginemake.test.js` "largestMemoryNow" with a
`makeWorker` stand-in, and in `page-check.cjs` "the probe of the largest memory makes nothing in the page". The fix:
`memcheck.js` `largestMemoryNow` runs `largestMemory` in a Worker that is ended when it has answered; with no Worker or
no answer in time the probe is not made at all (the line then says "not known"), never in the page.

Remarks: R4 taken (page-check: "pagehide and pageshow of a page kept for the back button … loads again"); R5 said in
the comment of `letPageGo`; R6 noted, nothing changed.

On top of this head: the hop (doc section 8, commits "The hop …"), which the second review has not seen: a new server
route `/hop`, `files.json` `hop`, and the page's own hop on a refusal at the start.

### Reviewer verdict (2026-12-12 11:06 UTC): Fixed

Checked at `4010f814` (`c65641e`):
- `memcheck.js` `largestMemoryNow` runs `largestMemory`'s source in a blob Worker and terminates it on its answer, on
  an error or after 2 s. With no Worker it answers `mb: null` and makes nothing in the page.
- Fail-first:
  - `enginemake.test.js` fails "largestMemoryNow …" with `203f91c`'s `memcheck.js` and passes at `4010f814`
    (11/11 in `npm test`).
  - The page-check fails "the probe of the largest memory makes nothing in the page (a Worker that is ended): 8192
    pages in the page" with `e620e55f`'s code, and passes in CI at `4010f814`.
- R4 was taken: a page-check gate for the back/forward-cache reload. R5 is said in `letPageGo`'s comment.
- The checks: `npm test` 698 tests, 692 pass, 0 fail; `I18N_STRICT=1 node test/i18n-check.mjs` all ok; CI Web run 48965709537 on `4010f814` success, all 6 jobs.

## Remarks

- **R4.** No check exercises `letPageGo` itself. The page-check stand-in has no `wasmExports`, and
  `reload-memory-check.mjs` is WebKit-only and in no CI. A page-check gate that dispatches `pagehide` and `pageshow`
  with `persisted` and expects a reload would hold the back/forward cache behaviour (my probe above, in a few lines).
- **R5.** After `letPageGo`, `FS.write` throws (the `HEAP8` comparison in `MEMFS.write`). That is harmless as
  explained above, but worth one line in the comment, since the comment says the file system "stays".
- **R6.** The box at 375 px (`web/index.html`: `grid-template-columns: minmax(0, 1fr)`, `min-width: 0`,
  `overflow-wrap: anywhere`, `flex-wrap: wrap`) touches every `.box`. The page-check passes at 375 px and at
  the desktop sizes (CI). The author's run covered the tour and What's new boxes.

## CI (second review)

- Web run 48958726018 on `96dd9978`: success, all jobs.

# Third review: claude/ios-reload-memory at e620e55f, the hop (2026-12-12 10:20 UTC)

The commits after `96dd9978` are `bd3cafe` (the tests, which fail on the code before) and `e620e55` (the hop). C112 and
C113 (above) are not answered yet; this section reviews only the hop.

## Checks run (worktree at e620e55f)

- `npm test`: 697 tests, 691 pass, 0 fail.
- Fail-first: with `bd3cafe`'s `server.mjs`, `server.test.js` fails on "/hop: a redirect to the site's own address only,
  with the query; files.json names the other address".
- `I18N_STRICT=1 node test/i18n-check.mjs`: all ok.
- I ran a probe of my own (Chromium, the page-check's server, the page-check's iPhone context and `withHop` route).
  It is not pushed; it is under C114.
- CI Web run 48961139737 on `e620e55f`: success.

## What was checked

- **Open redirect** (`server.mjs` 565-570). The 302's `Location` is always `${canonical}/` plus `url.search`.
  - `canonical` comes from `CM_PUBLIC_URL` (550), and neither the `Host` header nor the path is used.
  - A request target such as `//evil.example/hop` parses to the path `/hop`, and still goes to `canonical`.
  - `url.search` is the WHATWG parser's: it starts with `?`, is percent-encoded, and has no CR or LF, so it can
    neither change the host nor split the header.
  - The query is passed along as it came. A crafted `…fly.dev/hop?x` therefore lands on `canonical/?x`, which is no
    more than a direct link to `canonical/?x`.
  - With no `canonical` the route answers 404.
  - There is no open redirect.
- **`files.json` `hop`** (715, `hopFromEnv` 538-545):
  - It is null without a site address of its own, and `off` turns it off.
  - `CM_HOP_URL` is the owner's setting.
  - Otherwise it is `https://$FLY_APP_NAME.fly.dev/hop`, only when that is not the site's own address. On the
    preview it is `cm0102-web-preview.fly.dev`, which bounces to the preview's own address.
  - The page takes it only when it matches `^https?://`.
- **The preview's admin gate.** `/hop` is answered before every other route (the www and move redirects, and the
  preview's gate), and it only redirects: it serves nothing and reads no cookie. The gate stays where it was, on the
  preview's own address, where the page lands. The hop opens nothing past the gate.
- **The service worker** (`web/sw.js` 47-58). A worker registered on the `fly.dev` origin (from before the move, when
  that was the site's address) sees the `/hop` navigation and answers it `serverFirst`. The server's 302 passes
  through as the navigation's redirect. A `fly.dev` machine that is slow to wake has no kept `/hop` copy to fall
  back to, so the navigation waits for the server. Nothing stale is served.
- **The move.** `/hop` comes before the move's "send visitors on" for the old hosts (576), so it works on the
  `fly.dev` address during and after the move.
- **A running game or a save in flight.**
  - `hopOnce` is called only from `engineFailed` (1813), that is, when the engine was not made. No game ever ran, and
    the user folder was not read, so nothing of this visit is written (`folderRead`).
  - In the box, Start again hops only after `storeEverything()` and `letEngineGo()`, as its reload did, and Open in a
    new tab after `stopHere(true)`, which stores first.
  - The turn lock goes with the page.
  - The app on the home screen never hops (`hopAddress` checks `isStandalone`).
- **Loops.** Once the note is written, the tab hops once in 10 minutes, then shows the box. I saw this in my probe:
  1 hop, then the box. Open in a new tab gives a tab with no note: one more hop at most, then its own box, and every
  further step is the player's click. One automatic loop remains: C114.

## C114: when the tab's note cannot be written, the page hops again at every return

- Commit: `e620e55`.
- Where: `web/loader.js` 1780-1789 (`hopNow`: `try { tabStorage?.setItem(HOP_KEY, …) } catch { /* no note: the box's
  buttons still hop */ }`) with 1791-1798 (`hopOnce`). Its guard `if (!tabStorage) return false` checks only that
  the storage object exists.
- What goes wrong: `hopOnce` counts on the note to stop a second automatic hop, but `hopNow` hops even when writing
  the note threw. Then the load that comes back reads `hopTime()` as 0, is refused again, and hops again, with no
  end. Each round is a page load, a `files.json`, the engine's download (or cache), four tries, and a redirect, until
  the player closes the tab. They never see the box that tells them what to do.
- Proof (my probe; the page-check's iPhone context and `withHop`; the engine is refused at every load; one variant
  makes `sessionStorage.setItem('cm0102-hop', …)` throw `QuotaExceededError`):
  - the note written: 1 hop, then the box. Correct.
  - the note not written: **6 hops and no box**, when my probe stopped it at its cap of 6.
- When it can happen: the tab's storage refuses a write. It can be full (the page also keeps the editor-alone note
  and the load count there, and other scripts of the origin share it), or a browser can throw on any write, as some
  private modes have done. These are rare, and an endless redirect loop is a bad way to fail.
- Severity: P3.
- Suggested fix: in `hopOnce`, write the note and read it back before hopping; if `hopTime()` is not the value just
  written, do not hop (`memoryRefused` shows the box). The box's buttons may still hop without the note: they are
  the player's clicks. Test: a page-check case with `setItem` throwing for `cm0102-hop` that expects no hop, or at
  most one, and the box.

### Fix agent answer

Taken. The test first (commit "Review C114: the test", where it failed with 8 hops in a row and no box):
`web/test/page-check.cjs`, "the tab's storage keeps no note of the hop", a tab whose `sessionStorage.setItem` throws
for the note. The fix in `hopOnce` (`web/loader.js`): the note is written and read back before the hop; when it is
not there the page logs "this browser keeps no note for the tab: no hop by itself" and shows the box. The box's Start
again and Open in a new tab still hop there: each is one click of the player, not a loop.

R9 taken: `hopAddress` builds the address with `URL` and `searchParams` (the same test gives the other address a
query of its own and expects one "?").

### Reviewer verdict (2026-12-12 11:06 UTC): Fixed

Checked at `4010f814` (`4010f81`; the test is in `2295559`):
- `hopOnce` now writes the note and reads it back, `getItem(HOP_KEY) === String(now)`. If the note is not there it
  logs "no hop by itself" and returns false, so `memoryRefused` shows the box. The box's buttons still hop, which is
  one click each.
- R9 was taken: `hopAddress` builds the address with `new URL(hopBase)` and `searchParams`, inside a try.
- Fail-first: with `e620e55f`'s `loader.js`, the page-check fails "the tab's storage keeps no note of the hop: …
  false 9 []", the same loop my probe saw (9 hops here). At `4010f814` CI's page check passes.
- The checks: `npm test` 698 tests, 692 pass, 0 fail; `I18N_STRICT=1 node test/i18n-check.mjs` all ok; CI Web run 48965709537 on `4010f814` success, all 6 jobs.

## Remarks

- **R9.** `hopAddress` appends `?${q}` to `hopBase`. A `CM_HOP_URL` that carries a query of its own would become
  `…?a=b?fresh=1`. The deploy README says to set `…/hop`, so it is fine as documented. A `new URL(hopBase)` with
  `searchParams.set` would be safe either way.
- **R10.** On a computer, a refusal at the start now costs one round trip to the `fly.dev` address before the box
  (the same app, so the machine is awake). The status line says "Starting again with fresh memory…" meanwhile.
  That is acceptable, and it is the same path, so the iPhone's evidence will tell whether it is worth it there.
