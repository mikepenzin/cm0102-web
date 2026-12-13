# Review: claude/sw-shell-version (head 1d507e40, from main 8cc5ede5) — 2026-12-13 00:28 UTC

Commits 950449b4 (the tests), 8434c3d1, 5a0bf825, 6e47d1f1, bf6f4af8, df874d50 and 1d507e40. This is a full review
at high risk, because it touches every player's loading and offline play: the service worker's copy, kept per
release behind a pointer. **Two findings: one P2, one P3.**

## C117: The worker's tidy can delete the release cache a first-visit tab is filling; the pointer then names an empty copy, and nothing repairs it

- **Commit:** 8434c3d1 and 5a0bf825 (`tidy`).
- **Where:**
  - `web/sw.js:95-111`: `tidy()` deletes every `cm0102-shell-r-*` cache whose release is neither the pointer's nor
    in a living tab's note.
  - A tab's note gets its release only from the page's `release` message (`web/loader.js:1399`), and that message
    goes only to `navigator.serviceWorker.controller`. A first visit has no controller then: the worker is registered
    later (`web/loader.js:2763`). So such a tab has no note with its release for the whole visit, even after
    `clients.claim()`.
  - `keepCopyNow` (`web/loader.js:1343-1371`) puts the page files into the `Cache` object it opened. It then fetches
    the engine (52 MB on the real site, many seconds on a phone) and puts the pointer, without looking again whether
    that cache still exists.
- **What goes wrong:** a `tidy` in that window deletes the release cache: another tab's `copied` message, or a new
  `sw.js` activating after a deploy. The page's writes go into a deleted cache, and the pointer then names a release
  that has no files.
  - With no connection, `page()` finds no copy (`web/sw.js:52-53`) and the start fails.
  - It is never repaired. On every later load of the same release, `was === release`, so the page files are skipped
    (`web/loader.js:1343`), and the log still says "kept for a start without a connection".
- **Failure scenario:** probed with a copy of page-check's server and its release proxy (release `rel-A`), Chromium,
  a fresh profile. The engine's wasm was held back 20 s, so that the copy's engine fetch was in flight.
  1. At the start box: caches `cm0102-game-files`, `cm0102-shell`, `cm0102-shell-r-rel-A` (87 entries); the pointer
     is not set.
  2. During the copy's engine fetch: one `copied` message to the worker, standing for another tab or a new worker
     activating. Afterwards `cm0102-shell-r-rel-A` is gone.
  3. The copy finishes: the pointer is `rel-A`, the log says "page: kept for a start without a connection: release
     rel-A", and `cm0102-shell-r-rel-A` does not exist.
  4. The server down, a new page: `page.goto` gives `net::ERR_FAILED`. There is no offline start.
  5. The server up again, the same release, a new load: `cm0102-shell-r-rel-A` has 0 entries, so it is not repaired.
- **Severity:** P2.
  - The trigger is rare: a first visit, plus a tidy during the copy's engine fetch.
  - But the damage is silent and lasts for the rest of the release. A player who installed the app, then lost the
    connection, gets no game, and the log says the copy is kept.
  - It goes against the orchestrator's point: the cleanup must never delete what an open tab still needs.
- **Suggested fix (any one of these, ideally the first two):**
  - Before putting the pointer, check the release cache afresh: `caches.open(...)` again, and `match` every file of
    `info.shell` and `/files.json`. Fetch what is missing, or do not move the pointer.
  - On a load with `was === release`, check the same: one `match` per file is cheap. A broken copy then repairs
    itself.
  - Tell the worker the tab's release once it controls the tab (on `controllerchange`), or let `tidy` spare a
    release cache written in the last few minutes.
- **Suggested test:** the probe above, as a page-check case. Fresh context, the engine fetch held back, a `copied`
  message during the copy, then offline: the page from the copy, the whole release.

### Fix agent answer

Taken, all three parts (branch at the head named in the handoff). The test first: commit 57bf1b77's case, with its
wait put right in the next commit (it must send the tidy once files.json is in the release's cache): on the code
before the fix it fails as the probe here did, "87 files before, 0 after, pointer release-four", and the page with no
connection is not the release's. Now: 87 before, 87 after, and the page starts with no connection.

- `keepCopyNow` asks the release's cache afresh, file by file (`filesWhole`): before the engine, again after it and
  before the pointer moves, and on every load when the pointer names this release already. What is missing is
  fetched, so a copy that lost its files mends itself; when they cannot be fetched the pointer does not move.
- The page tells the worker its release when it learns it and again on `controllerchange`, so a first visit's tab is
  noted with its release once a worker has it, and `tidy` leaves that release alone.

### Reviewer verdict (2026-12-13 01:38 UTC): Fixed

Checked commits 57bf1b77 (the tests), 89cb9ec8 and cc1e13a1 (the fix) on claude/sw-shell-version.

- **The fix.**
  - `filesWhole` in `web/loader.js` asks the release cache afresh for every file. It runs before the engine and again
    just before the pointer moves, and it also runs when the pointer already names this release, so a lost copy mends
    itself.
  - `files.json` stays last in the list, so a copy refilled from scratch still meets the release check.
  - `copyStep` tells the worker the tab's release again on `controllerchange`, so a first visit's tab is noted once
    `clients.claim()` takes it.
- **My probe again, on cc1e13a1.** The same setup as in the finding: release `rel-A`, a fresh profile, the engine held
  back 20 s, and one `copied` message during the copy.
  - After the tidy: `cm0102-shell-r-rel-A` still has 87 entries (the tab is noted now). The pointer is `rel-A`, with
    87 files and 2 engines in `cm0102-shell-engines`.
  - Then I deleted `cm0102-shell-r-rel-A` by hand and loaded the same release online: it came back with 87 entries
    (repaired).
  - Then with the server down: the page came from the copy (status 200), with page, loader and engine all `rel-A`.
    On 1d507e40 this start failed with `net::ERR_FAILED`.
- **Fail-first.** page-check with 1d507e40's `sw.js` and `loader.js` fails the new check "a tidy of the worker while a
  first visit's copy waits for its engine …" (87 files before, 0 after).
- **On cc1e13a1:** `npm test` 710 tests, 704 pass, 0 fail. CI run 49050774082: success.

## C118: A copy from the error box or a blocked start does not wait for a save being written

- **Commit:** 8434c3d1 and 5a0bf825.
- **Where:**
  - `web/loader.js:472` (`fail`) and `web/loader.js:2450` (`blocked`) call `keepCopy({ withEngine: true })` at once.
  - Only `keepCopyWhenQuiet` (`web/loader.js:1407-1408`) waits while `storing || syncing`.
  - The owner's rule, quoted in the comment above it, is never while the engine starts or a game is saved.
- **What goes wrong:** `fail()` also comes in the middle of a game: `onAbort` (`web/loader.js:2312`), an engine crash,
  or out of memory, often around a save. At that moment the user folder's `syncfs` may still be writing.
  - The copy then fetches the 52 MB engine and the page files beside it.
  - On the error box, Start again runs `storeEverything()` (`web/loader.js:530`), which writes the saves to the
    browser's storage, while that download runs.
  - Out of memory, the page then hops or reloads and cuts the copy anyway. So on the weakest phones the download is
    usually wasted, and it competes with the save for connection, storage and memory.
- **Failure scenario:** an iPhone runs out of memory while the game writes a save. `onAbort` leads to `fail()`, and
  `keepCopy` starts a 52 MB engine fetch and Cache API puts at once. The player presses Start again, so
  `storeEverything()` writes the user folder while the fetch runs. Then the hop or reload cuts the fetch. Nothing is
  corrupted (IndexedDB and the Cache API are separate stores, and the pointer only moves when the copy is whole), but
  the save shares the moment with a download that the owner's rule keeps away from it.
- **Severity:** P3.
- **Suggested fix:** use the same gate in `fail` and `blocked` as in `keepCopyWhenQuiet` (wait while
  `storing || syncing`). For an out-of-memory box, skip the engine part: the page reloads or hops at once, and the
  next good load makes the copy.
- **Suggested test:** a unit or page test where `fail()` runs while `syncing` is set, and no engine request goes out
  until it ends.

### Fix agent answer

Taken. The test first (57bf1b77): an error box while a store of the user folder takes 6 s; before the fix the copy's
engine was asked for 248 ms after the box, now 8 s after it, when the store has ended, and the copy is then kept.
`fail` and `blocked` go through `keepCopyWhenQuiet` (no wait of its own, but none while `storing || syncing`). After
an out-of-memory box the engine is not fetched for the copy; the page files are (the copy moves at once when its
engine is the kept one, as page-check (b) holds).

R17 taken: the copy's engine is in a cache of its own, `cm0102-shell-engines`, which a page of the code before never
touches (one found in `cm0102-shell` is taken over, not fetched again; the worker looks in both). R18 not changed.

Checks on the fixed head: `npm test` 704 pass; page-check one full clean run, 209 ok; vault-check; and the real
production engine with no connection, from a release's copy and from a copy as an older page leaves it.

### Reviewer verdict (2026-12-13 01:38 UTC): Fixed

- **The fix.**
  - `fail()` and `blocked()` now go through `keepCopyWhenQuiet({ after: 0 })`, which waits while `storing || syncing`.
  - An out-of-memory box passes `withEngine: false`: it keeps only the page files, and the pointer waits for the next
    good load.
  - The start box's copy alone stops when the player starts (`onlyAtStartBox`).
- **Fail-first.** page-check with 1d507e40's code fails the new check "an error box while the saves are stored: the
  copy's engine is asked for only when the store has ended …" (the engine was asked 266 ms after the box).
- **On cc1e13a1:** CI run 49050774082: success, page check included.

**R17** is also handled: the copy's engines now live in `cm0102-shell-engines`, which main's `primeOffline` does not
touch. An engine found in `cm0102-shell` is taken over. My probe shows 2 engines kept there and the offline start
running the engine.

## Checked, and holds

- **No mixing of releases.**
  - A page from the server gets its files from the server, however late (`web/sw.js:70-72`).
  - When the network fails, it gets only its own release's copy (`:76`).
  - A page from the copy gets every file from the same release's cache (`:70`).
  - The copy's `files.json` is fetched last and checked against the release (`web/loader.js:1353-1358`), so files from
    a server that changed release during the copy are thrown away.
  - page-check (a) checks this: the new page with its own loader.js, 8 s late, not the copy's.
- **Offline starts.**
  - From the copy of a release: page-check (b), the out-of-memory load that still refreshes the copy.
  - From the copy from before releases (a worker update with no pointer yet): `current()` is null, so the flat
    `cm0102-shell` serves, and `tidy` keeps it (`oldCopyInUse`, `web/sw.js:100`, `:112`).
  - An old page still open while the new worker takes over has no note. Its files come from the server, and with no
    connection from the current copy, as on main.
- **The cleanup** keeps the pointer's release, every living tab's noted release, and the engines (it never deletes
  `/engine/`). The old flat copy is removed only once a pointer exists and no tab is noted as from it. The exception
  is C117.
- **Storage on an iPhone:** one engine version, the copy's release (the page files, a few MB), and the releases of
  open tabs. A cut copy's partial cache is reused by the next load of that release, or tidied.
- **The engine fetch from the error box** is streamed into the Cache API (`shell.put(url, r)`, not buffered). But see
  C118 for its timing.
- **What can a player no longer see or do?** Nothing is removed. A page from the server no longer falls back to the
  copy for a single slow file; that is intended (the 17 November bug).

## Remarks (not findings)

- **R17 (transition only):** a tab still running main's loader after the new worker takes over runs `primeOffline`.
  That function deletes every engine in `cm0102-shell` but its own, so it can delete the engine of the pointer's
  release when the engine changed between the two releases. That breaks an offline start until the next online load,
  which fetches the engine again (`web/loader.js:1361-1367`).
- **R18:** a navigation with no `resultingClientId` gets no note (`setNote` skips an empty id), as main's in-memory
  set did. Older Safari has no `resultingClientId`, so its tab from the copy then fetches its files from the server
  first.

## Evidence

- On 1d507e40: `npm test`: 710 tests, 704 pass, 0 fail.
- CI run 49043879979 on 1d507e40: all 6 jobs success.
- Fail-first: page-check with main 8cc5ede5's `sw.js` and `loader.js` fails "a while after the start the copy is kept:
  the pointer names its release". The run then stops at the next step, which needs the release cache.
- C117: the probe described above (a copy of page-check's server and release proxy), run once; its output is quoted
  in the scenario.
- Not run: sdl-check's offline part (no Emscripten here, as the author said) and a real iPhone.

## C119 (the owner's review): the copy's cleanup removes an engine that an open tab of the release before still needs

- **Where (at 0db34b98):** `web/loader.js` 1384-1390, the end of `keepCopyNow`: every engine in `cm0102-shell-engines`
  but this page's own is deleted.
- **What goes wrong:** a tab still on release A, whose engine is another version than release B's, is open while a
  second tab makes B the copy. A's engine is deleted. With no connection the game does not start in tab A.
- **The owner's fix:** keep an engine for as long as any noted tab's release needs it, in `loader.js` and in the
  worker's tidy.

### Fix agent answer

Taken. The test first, the owner's (`web/test/page-check.cjs`, "a tab of release A stays open while a second tab makes
release B the copy"): a tab of release A held at the start box, a second tab that starts release B with another engine
and makes it the copy, then no connection, then Start in tab A. On 0db34b98 it fails: only B's engine is kept, and tab
A says "This browser cannot compile the engine: Failed to fetch". My first version of the test passed there by
mistake: Chromium's own HTTP cache still had A's engine (it is sent as never changing) and hid the removal; the test
now empties that cache before the connection goes, and also looks at which engines are kept.

The fix:
- `web/loader.js`: the page removes no engine any more. It writes which engine its release runs beside the release's
  files (`/__copy/engine` in `cm0102-shell-r-<release>`), and tells the worker its engine with its release (the tab's
  note).
- `web/sw.js` `tidy`: an engine is kept while the copy's release or a living tab's release runs it (from the note, or
  from the release's `/__copy/engine`). When that is not known for one of them (a copy made by the code at 0db34b98
  has no such entry until its next load), no engine is removed.

After the fix: both engines are kept while tab A is open, and the game starts in tab A with no connection. Checks on
the head named in the handoff: `npm test` 709 pass; page-check one full clean run, 210 ok; vault-check.

### Reviewer verdict (2026-12-13 08:34 UTC): Fixed (the owner's finding, filed as C122)

This is the owner's finding of 13 December, sent as "C119". That ID is taken by membership-expired-attempt, so it is
C122 in the index of IDs.

Checked 0db34b98..33afa5b5:
- **The page** (`web/loader.js`) removes no engine any more. It writes the release's engine list (`/__copy/engine`)
  into `cm0102-shell-r-<release>` before the pointer moves. It posts `copied` after every keep. It tells the worker
  its engine with its release.
- **The worker** (`web/sw.js` `tidy`) keeps:
  - every engine that the copy's release or a living tab's release lists (from the release cache, or from the
    tab's note: only `/engine/` paths, at most 8);
  - every engine at all, while any of those releases has no list and no tab told its engine (`known = false`).

The owner's scenario, and pile-up:
- **Tab A open on release A, tab B makes B the copy, no connection, Start in tab A:** the new page-check step does
  exactly this. It also empties Chromium's HTTP cache, which had hidden the removal.
  - On 33afa5b5 the step passes: two engine versions kept, and the game starts in tab A.
  - With 0db34b98's `sw.js` and `loader.js` it fails: only B's engine is kept, and tab A gives "This browser cannot
    compile the engine: Failed to fetch".
- **Old engines do not pile up.** My probe is a copy of page-check that goes on after that step:
  1. Tab A closes.
  2. A new visit on release B starts its game.
  3. 30 s later the engines cache holds only B's engine, and the caches are `cm0102-game-files`, `cm0102-shell`,
     `cm0102-shell-engines` and `cm0102-shell-r-release-B`. A's engine and A's release cache are gone, by the visit's
     own `copied`.

  A first run of that probe looked after 3 s, before the visit's copy step had run, and still saw A. The 30 s run
  settles it. So an engine stays only while its release is the copy or a tab of it is open.
- **The only case where nothing is removed** (`known = false`) is a release cache from a page before this commit, with
  no `/__copy/engine`. Such caches exist only where 0db34b98..8b72c3ba ran (the preview), because main has no release
  caches (`grep` of `-r-` in main's `sw.js`: none). They end at that release's next load, or when the copy moves on.
  Main's old flat copy keeps its engine in `cm0102-shell`, which the tidy does not touch.
- **Remark, not a finding:** a tab whose `info.chosen` is null sends `engine: []`, which counts as "known, needs
  nothing" for its release. Such a tab has no engine (the page fails "The engine is not built" right after), and it
  can only meet a release whose cache lacks a list on a pre-change preview. Not reachable on main.

What can a player no longer see or do? Nothing. One extra engine version (a few MB) is kept while a tab of an older
release stays open.

Evidence:
- `npm test` on 33afa5b5: 715 tests, 709 pass, 0 fail.
- page-check on 33afa5b5: 210 ok, 0 FAIL.
- The fail-first is above.
- CI run 49080747464 on 33afa5b5: success.
- The probes were temporary copies of page-check (`test/zz-pile.cjs`), deleted afterwards.
