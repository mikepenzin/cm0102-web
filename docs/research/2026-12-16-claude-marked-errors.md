# The 185 error reports marked for Claude (11 to 16 December 2026)

Investigation only: nothing is changed on this branch but this file. Report states are not changed here; the last
section lists the reports that can be marked, for the orchestrator. Privacy: no email, account id or save name below;
reports are named by their key (`reports/<date>/<name>.json`, written `<date>/<name>`).

## How it was read

- `GET /api/admin/errors?state=claude&limit=200`: 185 reports, 10 to 16 December.
- `GET /api/admin/report?key=…&tail=120` for each (400 to 2000 for the ones read closely). No save was fetched.
- Engine builds: the build id is the build time in base 36 milliseconds (`mxoph7qg` = 15 December 12:56 UTC). The live
  engine now is `mxoph7qg`, release `b7cda9bad07f` (`/files.json`). The engine's memory went from 1,920 MB to 896 MB
  with build `mxk32x9s` (12 December 07:18); the idle-timer fix (`docs/research/idle-memory-growth.md`) merged at 07:10
  the same day, so it is in that build too. The reload of the tab when the engine's memory is refused at the start
  (`0826134`) merged 14 December 21:49.
- The original's code was read from the matched `cm0102.exe` (SHA-256 `0c78e7da…bff86`, the same file
  `tools/recomp/pe.py` checks), with Capstone, at each address this doc relies on.

## Summary

| # | Group | Reports (players) | Cause | Still live | Fix and size |
|---|---|---|---|---|---|
| 0 | `game_config..cpp 131` (new today) | 1 (1) | Firefox's profile disk was full (`NS_ERROR_FILE_NO_DEVICE_SPACE`); the browser's cache and then the server fetch of `Data/language.ldb` both ended "The operation was aborted"; the game's open of `language.ldb` failed, `langlib_setup` returned 0 and `Config::Config` showed its own error and ended. The page knew why ("load the page again") but the box showed the game's code. | Yes | Small, page only: when the log has a game file the page could not give, the end box says that (and "the disk of this computer is full" when the browser said so) instead of "an error of its own". Optional: the refetch with `cache: 'no-store'`. |
| 1 | Sudden stops | 134 (40) | The tab died in the foreground with no pagehide; mostly idle in the game (no stage running), players back within 2 minutes in 79 of 130. Not one bug: the OS or browser closing a ~900 MB tab (Android, iOS), plus stops the page cannot tell apart. 22 and 18 of them are two players. | Yes, at the same rate on 896 MB builds (83 reports, 19 on the live build from 10 players, mostly Android and iPhone) | Medium, diagnostics first: Chrome's crash reports (Reporting API, `Reporting-Endpoints` with reason `oom` or `unresponsive`) to a server endpoint, joined to the next visit's report. That says which of the 98 Chromium stops were out of memory. No game change. |
| 2 | Memory not given | 26 (9) | 1,856 MB refused (Android, Linux, Safari 16, an iPad): the old engine size. Chrome on an iPhone refused 896 MB at the start (one player, 10 reports). Firefox on Windows refused a grow past 896 MB to 989 to 991 MB for a 120 MB save with `load_all_players` (3 reports, 3 accounts, same save, same 2 minutes). | 1,856 MB: no (896 MB engine). iPhone: no (the reload-once; the player reached the game on 15 December). Firefox grow: yes, for big saves on that machine. | None for the first two. Firefox: no engine fix (the heap needs it); at most a line in the box for Firefox (try Chrome or Edge, close other tabs): small, text in 10 languages. |
| 3 | `memory access out of bounds` | 11 (6) | Three different places, all in the game's code: (a) the league table tab `0x491380`, 4 reports, 4 players, builds of 8, 12 and 14 December; (b) the runtime's allocator (`list_alloc` under `HeapAlloc`), 2 reports, one player, save attached; (c) the Coaches panel `0x8ba940`, 1 report; (d) after the game's own errors `comp_stats..CPP 3297`, `staff_records..cpp 1795`, `news..cpp 8238` in a Gold Cup update, 4 reports, one player, old build. | (a) yes; (b) yes (build of 15 December); (c) yes (15 December); (d) unknown, the code has not changed since | (a) Large: no save; needs a save that shows a broken table (the fork wraps this build: `table_gd.c`, `season_round_names_game.c`). (b) Medium to large: the save is there; reproduce with the engine, then find the write that broke the heap. (c), (d) Not without a save. Game code: same-save check for any fix. |
| 4 | Engine ended without an error message | 6 (6) | All six are Firefox (155 to 162) on the JSPI engine; no other browser has one. The run's promise rejects with `undefined`, no stack. Three came right after the tab went hidden and back; one logged `InternalError: too much recursion` in the vault just before. Probably Firefox's JSPI (its suspendable stack), not the game. | Yes (live build, 15 December, Linux) | Small to medium: Firefox to the Asyncify engine (`web/engine.js` `pickEngine`), after a check that Asyncify runs there; slower on Firefox, so the owner's call and the preview first. |
| 5a | iPhone/iPad stops while making a new game | 6 of group 1 (3) | iOS closing the tab: 1,920 MB builds (4), and one iPhone at 896 MB with 105 MB of guest heap (2, live build of 15 December). | Yes for that iPhone | None now: the start box's iPhone line already says it after two stops (`lastvisit.js`). |
| 5b | `QuotaExceededError` storing a save | 3 (2) | The browser gave the site no more room (Chrome, Windows): the upload, the user folder and the kept copy all refused. The player reads "it was not stored: QuotaExceededError". | Yes | Small, page only: say it plainly with the room left (`navigator.storage.estimate()`), and that a private window has little room. Text in 10 languages. |
| 5c | A game file did not load | 1 (1) | WebKit "Internal error" on the first download (an iPad in desktop mode). The log keeps 8 lines and does not name the file or the step. | One report | Small: log the file and the error before the box. Else nothing: Start again goes on. |
| 5d | Code 70 | 1 (1) | iPad, Asyncify, "the game needs 1856 MB": the old engine size, before the end box knew it as memory. | No (896 MB engine; the box now says memory) | None |
| 5e | Sent from Help | 2 (2) | One: a save of a renamed database with no season part ("This save is incomplete"): fixed on main by `859a3bd` (16 December 08:24), not in the live release `b7cda9bad07f` yet. Two: "I lost a game, the second time", Windows, old 1,920 MB build, log ends at Choose Season: nothing to go on. | First: until the deploy. Second: unknown | None more |

## 0. `v3.9.68 game_config..cpp 131` at 0x5d736c (Firefox 162, Windows, 16 December 08:03)

The log, in order (build `mxoph7qg`, release `b7cda9bad07f`):

1. `page: not kept for a start without a connection: … NS_ERROR_FILE_NO_DEVICE_SPACE`: the disk Firefox's profile is on
   is full. 455 MB of the game files were in the browser already, 12 MB downloaded.
2. `the browser's cache did not give the game file Data/language.ldb (The operation was aborted. )`, then again after
   the reopen, then `did not come from the server (The operation was aborted. )`, then `the browser's cache no longer
   has the game file Data/language.ldb: load the page again` (`web/retry.js` `gameFileBlob`).
3. The vault's open hook (`web/vault.js` `instantiate`, `__syscall_openat`) gives the game `-ENOENT`.
4. `message box from 0x66eccc: Error: v3.9.68 Langlib..cpp 479`, then `message box from 0x5d736c: Error: v3.9.68
   game_config..cpp 131`, and the game ends with code -1.

The original's code (read, not the map's names):

- `0x5d72c0` (map: `Config::Config`): `0x5d72f1..0x5d7304` pushes `language.ldb` (string at `0x9cd3d0`) and `CM3_DATA`
  (`0x9b5348`) to `0x90bde0` and calls `0x66e790` with the path; `0x5d730c test eax, eax; jne 0x5d738a`. On 0 it formats
  `v%s %s.%s %d` (`0x9870e8`) with the file `…\game_config.cpp` (`0x9cd3a0`) and line `0x83` = 131 (`0x5d733f`), shows
  it with `0x5e8290` ("Error", `0x9870e0`), and `0x5d736c` is the return address of that call: the box of the report.
- `0x66eb40` (map: `langlib_change_language`, called from `0x66e790`): `0x66ec63 call 0x945b00` (the C runtime's open
  of the path at `0xb6586c`); `0x66ec6d cmp ebx, ebp; jne 0x66ed01`; on a null file it builds the same message with line
  `0x1df` = 479 (`0x66eca0`): the `Langlib..cpp 479` box.

So the game did exactly what the original does when `language.ldb` cannot be opened. The cause is the file, not the game.

Why the server fetch was aborted too: not proven. Firefox aborted the cache read and the plain `fetch` in the same
second with the profile's disk full; Firefox's HTTP cache writes the response to the same disk. A `fetch(url, { cache:
'no-store' })` for this one refetch would rule the HTTP cache out; that needs a Firefox run with a full disk to show.

What the player can no longer do: nothing changes for the player with the fix below; today they read a code that
means nothing to them.

**Fix (small, page only):** in `onExit` (`web/loader.js`, the branch after `refusedLoad`), when the log's last lines
have "the browser's cache no longer has the game file …" (or the vault's ENOENT for a `/game/` file), the end box says
that a game file could not be read and to load the page again, and, when the log has `NS_ERROR_FILE_NO_DEVICE_SPACE`
or `QuotaExceededError`, that the computer's disk (or the browser's room for the site) is full. Two texts in ten
languages (`web-languages`). Test: a lazy game file whose cache and server both fail ends with that box, not "an error
of its own". The report: `2026-12-16/1797408197215-xkgm3g`.

## 1. Sudden stops (134 reports, 40 players)

What a sudden stop is (`web/lastvisit.js`, `web/README.md` "The page around the game"): the page kept a mark while the
game loaded or ran, and the next visit found it: no pagehide, no error box. A mark with `away` (the tab hidden) is not
reported. So each of these died while visible, or a cloud save was still coming.

What the 134 show:

- **Few players.** 40 players; the two largest have 22 and 18 reports, the top ten 91.
- **By system:** Android 63 (13 players), Windows 31 (10), Mac 17 (5), iPhone 17 (8), iPad 3 (1), ChromeOS 3 (3).
- **By engine size:** 51 on the 1,920 MB engine (builds of 8 to 11 December), 83 on 896 MB (12 December on). Windows
  fell from 23 (6 players) to 8 (7 players); Android rose from 11 to 52 (12 players). 8 of the 19 players with stops at
  1,920 MB also stopped at 896 MB. On the live build `mxoph7qg`: 19 reports from 10 players (Android 11, iPhone 6, Mac 1,
  Windows 1), in about a day.
- **What the game did.** The memory breadcrumb's phase: in the game 113, initialising 8, editor writing 7, editor open 2,
  saving 1, none 3. The last line of the log: a stage done and the game waiting (50), or ordinary in-game lines; only 3
  died in the middle of a stage (Initialising Leagues 2, Player Initialisation 1).
- **When.** The visit had run a median of 4 minutes (quartiles 1 and 21). The next visit came within 2 minutes in 79 of
  130 with a header, within 15 minutes in 7 more: players saw the tab go and came back.
- **Memory.** Engine 896 MB (or 1,920), guest heap high-water 70 to 130 MB, JavaScript heap 10 to 220 MB (Chrome tells
  it) except one: Squad Hub open on Android with a 171 MB save of 42,143 players, JavaScript heap 1,401 MB of 2,872 MB.

What it is not: one bug of the game. A stage of the game in progress is rare at the stop; the logs end on ordinary
lines; the same saves played on. What it most likely is: the system closing a tab of about 1 GB (an Android's
low-memory killer, iOS's jetsam; the iPhone and iPad reports already say "probably closed by iOS for memory"), and on a
computer stops the page cannot tell from a crash (a browser quit that skipped pagehide). The logs cannot settle which.

**Still live:** yes, 19 on the live build in a day.

**Fix (medium, diagnostics only):** Chromium sends a crash report of a tab to the site's `default` reporting endpoint
(`Reporting-Endpoints: default="/api/crash"` on the page), with `reason` `oom` or `unresponsive` when it knows. The
server keeps it with the page's id and time, and the next visit's sudden-stop report says "Chrome: out of memory" or
"unresponsive" or nothing. 98 of the 134 are Chromium (Chrome and Edge on Android, Windows, ChromeOS and a Mac; not Chrome on an iPhone, which is WebKit). That decides
whether a memory change is worth it. No game change, nothing a player sees. Needs: the header in `web/server.mjs`, an
endpoint with a size limit and no personal data, the join, a test. The reload-the-tab and memory work already on main
stay as they are.

Two narrower notes for later, not fixes now: the Squad Hub editor on a phone with a big save took 1.4 GB of JavaScript
heap (one report); the Android share grew after 12 December while the engine shrank, which a crash reason would explain
or not.

## 2. Memory not given (26 reports, 9 players)

- **1,856 MB refused** (13: Android 6, Linux 1, Safari 16 on a Mac 7, of builds of 8 to 11 December). The engine then
  asked 1,856 MB at the start. Build `mxk32x9s` asks 896 MB. Fixed. Not confirmed for the Safari 16 player (no later
  report); Safari 16 may refuse 896 MB too, but no report says so.
- **Chrome on an iPhone, 896 MB refused** (10, one player, 11 to 14 December): `0826134` (the tab reloads itself once
  when the engine's memory is refused at the start) merged 14 December 21:49; the same player's next reports (15
  December, live build) are from inside the game. Fixed.
- **Firefox on Windows, a grow refused** (3, three accounts, the same 120 MB save with `load_all_players` on, within
  two minutes on 14 December: probably one person): the engine started at 896 MB; after the load the game needed 989 to
  991 MB, and the browser refused each grow of 160 MB and less; the out-of-memory probe then found 256 MB the largest
  the browser still gave. Live for such a save on such a machine. The engine cannot need less without moving the heap
  (`docs/research/2026-12-09-iphone-engine-memory.md`). The box already says what happened. Optional: a line for Firefox
  (try Chrome or Edge, close other tabs), small.

## 3. `RuntimeError: memory access out of bounds` (11 reports, 6 players)

The wasm stacks name the game's functions (`f_<address>`). Four groups:

- **(a) The league table tab, 4 reports, 4 players** (Android 2 on `mxeha108`, Windows on `mxk32x9s`, Linux on
  `mxnuztk8`, 11 to 15 December): `f_00491380` ← `f_0048fcd0` ← `rt_call` ← `f_007fc7e0` ← (`0x6b42a0`, `0x5cde40` or
  `0x81b890`) ← `0x5cccd0` ← `0x5cc6b0`. `0x491380` builds the table tab of the competition screen: `0x491c0f push 0xb;
  0x491c27 call 0x55fba0` makes its area of 11 columns (read here; the same as `src/recomp_rt/win/table_gd.c`'s notes).
  `0x48fcd0` draws the competition screen and calls the tab; `0x7fc7e0` is the screen loop. So the out-of-bounds read or
  write happens while a competition's table is built, from the match day screen, a human turn or the front end. This
  build is wrapped by the fork: `season_round_names_game.c` (`RT_WRAP(00491380, table_tab_round_name)`, the round
  names) and `table_gd.c` (the GD column, `goal_difference`). Neither has changed since 8 December, and these reports
  span builds, so nothing on main has fixed it. Which competition: the logs do not say. Live. Fix: large; first a save
  that shows it (ask the next reporter for the save; the error box asks already), then the engine under the debug build.
- **(b) The allocator, 2 reports, 1 player** (Windows, `mxoafc0o`, 15 December, after 3.5 hours of play): `list_alloc`
  ← `rt_alloc` ← `imp_HeapAlloc` ← the C runtime's `0x944e84` ← `0x5b1ba0`. A read out of the memory inside the
  runtime's own allocator: the heap's lists were broken by an earlier write. Live. The report has the save attached
  (`2026-12-15`, the `list_alloc` one): a fix branch can load it and play on (same-save tools) with the heap checks of
  the debug build. Medium to large.
- **(c) The Coaches panel, 1 report** (Mac, `mxojsea0`, 15 December): `f_008ba940` ← `rt_call` ← `0x7fc7e0` ← `0x6b42a0`
  ← `0x5cccd0`. `0x8ba940` begins with a once-only static init (`0x8ba940 mov al, [0xde1f48]; test al, 1`, then
  `0x5e4800`), as the map's `training_screens_draw_coaches_panel` would; not read further. Live; one report, no save.
- **(d) After the game's own errors, 4 reports, 1 player** (Android, `mxeha108`, 10 and 11 December): the log has
  `season gold cup 2005: no bracket, the class draws the quarter-finals` (`src/recomp_rt/win/season_intl_copa.c`), then
  the game's boxes `comp_stats..CPP 3297` (`0x4a496c`), `staff_records..cpp 1795` (`0x86be51`) and `news..cpp 8238`
  (`0x78627d`), then out of bounds in `f_0086c1d0` ← `f_005e13b0` (the map: a staff record for a Gold Cup result). The
  game's data went wrong first; the crash is its end. Not seen since 11 December; that code has not changed since, so
  "fixed" cannot be said. Needs the save.

Any fix to (a) to (d) is game code: `same-save-check` and the strongest model.

## 4. The engine ended without an error message (6 reports, 6 players)

All six: Firefox 155, 157, 161, 162 (twice), 162, on Windows (3), Linux (2), Mac (1); all on the JSPI engine
(`mx56ljmw`, `mxi83tw0` 3, `mxk32x9s`, `mxoph7qg`). No Chrome, Edge or Safari report has this message. The page logs
`the engine's run ended with undefined and no error (no stack: the browser gave none)` (`web/loader.js`, the
`callMain` promise's `catch`): Firefox rejected the run's promise with `undefined`.

What came before: at the start screen twice (guest heap 6 to 7 MB: not memory), once at Choose Season, once just after
a new game was made, once in the game while the vault logged `InternalError: too much recursion` (Firefox's stack
overflow error), once during international caps (heap 120 MB of 896 MB). Three came within seconds of a
`visibilitychange`. Memory is not it (two at 7 MB of heap). The common thread is Firefox's JSPI: a stack overflow or a
fault on its suspendable stack that reaches the page as a rejection with no value. Probable, not shown.

**Fix (small code, owner's call):** `pickEngine` (`web/engine.js`) gives Firefox the Asyncify build, as it gives a
browser without JSPI. First a check that the Asyncify engine runs a new game and a day in Firefox, and a note of its
speed there (Asyncify is slower). It changes the engine players get, so the preview first (CLAUDE.md). Nothing a
player loses: the game is the same. Alternative, smaller: keep JSPI and log the Firefox version and the step with each
such end, to show it to Mozilla; that fixes nothing for players.

## 5. Smaller groups

- **(a) iPhone and iPad stops while a new game is made** (in group 1: Initialising Leagues 3 on an iPad, Creating
  Shortlists 3 on two iPhones, 11 and 15 December). Four on the 1,920 MB engine. Two on the live build from one iPhone
  (Chrome 159, Asyncify, 896 MB, guest heap 105 MB, "probably closed by iOS for memory"). The start box's line ("An
  iPhone may not have the memory to make a new game…") shows after two such stops in a row: it is there. Nothing more
  now.
- **(b) `QuotaExceededError`** (3, two players, Chrome on Windows, 14 December): the upload, the user folder and the kept
  copy were all refused at once: the browser gave the site no room. The player reads `… it was not stored:
  QuotaExceededError` (`web/saves.js`, `errText`). Fix: small, page only: a `QuotaExceededError` (by name) becomes "the
  browser has no room left for this site ({room} left): free space on the disk, or leave a private window", with the
  room from `navigator.storage.estimate()`, and the log gets usage and quota. Text in ten languages. Live.
- **(c) A game file did not load: Internal error** (1, Safari 17 "Mac" with touch and 704x908, so an iPad in desktop
  mode, first visit): WebKit refused a cache write during the download. The box already says that Start again goes on.
  The log has 8 lines and no line on which file failed: a one-line log is the only change worth making, small.
- **(d) Code 70** (1, iPad, Asyncify, 11 December): "the game needs 1856 MB". The old engine size; the end box now says
  memory for that line (`MEMORY_FATAL`). Fixed.
- **(e) Sent from Help** (2): a save of a renamed database without a season part (iPhone, live build): `859a3bd` on main
  loads such saves; it is not in the live release `b7cda9bad07f`, so fixed once deployed. The other (Windows, 12
  December, 1,920 MB build): "I lost a game, the second time"; the log ends at Choose Season and says nothing of a save.

## Which reports can be marked

Recommendation only; the states are not changed here. Keys are `reports/<date>/<name>.json`.

- **fixed**: G2 1,856 MB (13), G2 Chrome on iPhone (10), G5 code 70 (1), G5 Help renamed-database save (1, after the
  deploy of `859a3bd`).
- **notneeded**: G1 sudden stops on the 1,920 MB engine (51); G1 sudden stops on 896 MB (83: no single report can be
  acted on; the group stays open as the crash-reason item above); G2 Firefox grow (3); G5 game file Internal error (1);
  G5 Help "lost a game" (1).
- **keep for Claude** (the fixes above): G0 (1), G3a to G3d (11), G4 (6), G5 QuotaExceededError (3).


### The keys, by group

- G0 game_config 131 (1, keep): `2026-12-16/1797408197215-xkgm3g`
- G1 sudden stop, 1920 MB engine (51, notneeded): `2026-12-11/1796948919023-byyhk0`, `2026-12-11/1796962626226-n3a78u`, `2026-12-11/1796978564783-iwvn0z`, `2026-12-11/1796981718865-mrh6bl`, `2026-12-11/1796981919321-vosfha`, `2026-12-11/1796982058885-wnrrzn`, `2026-12-11/1796982219339-wz1ubo`, `2026-12-11/1796982274808-xphhkl`, `2026-12-11/1796985968841-vuynyi`, `2026-12-11/1796986476370-lk7ewb`, `2026-12-11/1796986625381-87pfak`, `2026-12-11/1796986836133-aag3h4`, `2026-12-11/1796987242456-js5gz0`, `2026-12-11/1796987246648-d3cwbe`, `2026-12-11/1796987297405-gx0z5x`, `2026-12-11/1796987400982-hsxyk1`, `2026-12-11/1796996398623-da1yv5`, `2026-12-11/1796996869528-8l3znz`, `2026-12-11/1796997721445-s34mn7`, `2026-12-11/1796997752371-djbo99`, `2026-12-11/1796997885073-v4rmr4`, `2026-12-11/1797002226804-thwlrq`, `2026-12-11/1797004957350-jrcw4k`, `2026-12-11/1797005967828-q3uo6q`, `2026-12-11/1797014461698-i818zw`, `2026-12-11/1797014493149-8tg5md`, `2026-12-11/1797016288043-dlw72f`, `2026-12-11/1797019894827-o4mj67`, `2026-12-11/1797021393047-y38txb`, `2026-12-11/1797026739104-o3t93g`, `2026-12-11/1797026859641-sc9m2d`, `2026-12-11/1797030261599-5gimdp`, `2026-12-12/1797063890878-cdrw67`, `2026-12-12/1797073666432-wjug7r`, `2026-12-12/1797081658554-yi46hs`, `2026-12-12/1797082631508-4wr6lt`, `2026-12-12/1797088967633-fbee88`, `2026-12-12/1797092143905-3ti9b0`, `2026-12-12/1797098784741-v79dqu`, `2026-12-12/1797104922761-yo2qsa`, `2026-12-12/1797105162313-btib2s`, `2026-12-12/1797105385227-rx21lj`, `2026-12-12/1797105504879-jv1305`, `2026-12-12/1797105684442-yennj2`, `2026-12-12/1797107612653-4ttoyf`, `2026-12-12/1797107808434-rb54wj`, `2026-12-13/1797144427126-v16zfh`, `2026-12-13/1797150431398-teinem`, `2026-12-13/1797151173532-ih0wgc`, `2026-12-14/1797264663654-3wwgrp`, `2026-12-14/1797283135850-janqxz`
- G1 sudden stop, 896 MB engine (83, notneeded (group stays open)): `2026-12-13/1797126129156-ecggki`, `2026-12-13/1797126163214-xrbgtn`, `2026-12-13/1797143990336-u4hthj`, `2026-12-13/1797153937187-02jusl`, `2026-12-13/1797154525592-d36wbt`, `2026-12-13/1797170947735-e8sz0u`, `2026-12-13/1797178859378-dujo27`, `2026-12-13/1797178946966-oa7y7g`, `2026-12-13/1797179036044-m82hjo`, `2026-12-13/1797179575246-7xoczn`, `2026-12-13/1797179738549-xv59q8`, `2026-12-13/1797179888717-tn9a27`, `2026-12-13/1797179978683-eh639f`, `2026-12-13/1797181662840-dfost0`, `2026-12-13/1797182808536-9byqsa`, `2026-12-13/1797183857919-d1obl7`, `2026-12-13/1797188353709-df14wu`, `2026-12-13/1797188694256-w2zngo`, `2026-12-13/1797188701809-jxuec3`, `2026-12-13/1797190063047-f04sbw`, `2026-12-13/1797190772834-60iefv`, `2026-12-13/1797195379427-k3r8ao`, `2026-12-13/1797196422079-eqib7w`, `2026-12-13/1797196447179-xaf5rv`, `2026-12-13/1797197956678-l2fv8x`, `2026-12-13/1797198829013-ndw06q`, `2026-12-13/1797198907509-z51ril`, `2026-12-13/1797201821602-9euobz`, `2026-12-13/1797206373171-254ja0`, `2026-12-14/1797233482542-9pf5kc`, `2026-12-14/1797245958137-c2hdzd`, `2026-12-14/1797247639252-oohjtb`, `2026-12-14/1797251253312-9nnqqd`, `2026-12-14/1797252042901-oxtw96`, `2026-12-14/1797253019422-s0k9m6`, `2026-12-14/1797254051054-hxnd24`, `2026-12-14/1797258296838-e7k3ax`, `2026-12-14/1797258932395-4rr9uc`, `2026-12-14/1797259097903-8b6101`, `2026-12-14/1797261051314-6815be`, `2026-12-14/1797265654622-n2lxfu`, `2026-12-14/1797270488234-wodo3g`, `2026-12-14/1797270745300-4t293x`, `2026-12-14/1797270788656-5ip00t`, `2026-12-14/1797270945488-k3o8x8`, `2026-12-14/1797271215084-81rsa4`, `2026-12-14/1797272586522-ujc8mf`, `2026-12-14/1797273624324-siesb7`, `2026-12-14/1797274430564-lqegyc`, `2026-12-14/1797274526141-rczbhm`, `2026-12-14/1797274988286-m8k5k0`, `2026-12-14/1797276888677-pjv59m`, `2026-12-14/1797281450197-nanj06`, `2026-12-14/1797282575380-lggxdq`, `2026-12-14/1797287539707-ocj6y1`, `2026-12-15/1797293497736-6c1f64`, `2026-12-15/1797294171967-34pyvp`, `2026-12-15/1797317728810-435aam`, `2026-12-15/1797318303370-ngo6l9`, `2026-12-15/1797319801080-a7afv9`, `2026-12-15/1797328568519-tt4sh6`, `2026-12-15/1797330243825-37r6y0`, `2026-12-15/1797334004672-imx4lo`, `2026-12-15/1797334053962-o1jbsc`, `2026-12-15/1797341459811-99xax5`, `2026-12-15/1797341574953-uj3z76`, `2026-12-15/1797341624051-ied2ey`, `2026-12-15/1797341694379-aw5j8n`, `2026-12-15/1797342832911-wyn6dp`, `2026-12-15/1797342933826-hl43t7`, `2026-12-15/1797343909774-7po1ln`, `2026-12-15/1797344098980-2fdezh`, `2026-12-15/1797344319881-m5tsr3`, `2026-12-15/1797346549591-s1vy1g`, `2026-12-15/1797347185689-8zb1b3`, `2026-12-15/1797351579163-b9q6b0`, `2026-12-15/1797353840107-e07vpq`, `2026-12-15/1797355259431-zmcx7z`, `2026-12-15/1797356059951-f83nyr`, `2026-12-15/1797356158748-1877bt`, `2026-12-15/1797356241427-xpbsgp`, `2026-12-16/1797386451281-0ugghy`, `2026-12-16/1797389332775-o7zrcj`
- G2 1856 MB refused (13, fixed): `2026-12-10/1796945460517-1027a4`, `2026-12-10/1796945495155-d6dd41`, `2026-12-11/1796996016825-9qdj7g`, `2026-12-11/1796997366767-rowdq6`, `2026-12-11/1796997381885-8htekp`, `2026-12-11/1796998365895-t61xze`, `2026-12-12/1797111442778-q9c6p6`, `2026-12-12/1797111524214-228s7t`, `2026-12-12/1797111622853-413tfq`, `2026-12-12/1797111703095-x55ya1`, `2026-12-12/1797111822779-z1khok`, `2026-12-12/1797111826514-10zzp8`, `2026-12-12/1797111832570-qf8t46`
- G2 Chrome on iPhone 896 MB refused (10, fixed): `2026-12-11/1796998535011-0w9fzx`, `2026-12-12/1797067165042-n1bgds`, `2026-12-12/1797067184085-xw3eh2`, `2026-12-12/1797067194292-5caoz9`, `2026-12-12/1797067202412-vu9byn`, `2026-12-12/1797090187928-y4g9xp`, `2026-12-12/1797090306559-spfu9d`, `2026-12-12/1797090452421-ufwzpn`, `2026-12-12/1797090459269-vl85wo`, `2026-12-14/1797278250668-5wrtks`
- G2 Firefox growth past 896 MB (3, notneeded): `2026-12-14/1797280975946-v1rm7b`, `2026-12-14/1797281051637-shpf9l`, `2026-12-14/1797281083090-6s2csc`
- G3a league table tab 0x491380 (4, keep): `2026-12-11/1796976911443-hv7wmw`, `2026-12-11/1797032169444-1vzzmm`, `2026-12-14/1797235298167-a65k7x`, `2026-12-15/1797292874928-o3onbf`
- G3b allocator list_alloc (2, keep): `2026-12-15/1797334813469-h3m5xj`, `2026-12-15/1797334830914-d7qbi1`
- G3c coaches panel 0x8ba940 (1, keep): `2026-12-15/1797336678643-b6zwr9`
- G3d Gold Cup cascade 0x86c1d0 (4, keep): `2026-12-10/1796938573923-1epdga`, `2026-12-10/1796938581659-ucom06`, `2026-12-10/1796938586149-bpsyjp`, `2026-12-11/1796983288327-08yrpi`
- G4 Firefox JSPI silent end (6, keep): `2026-12-12/1797034328912-a19zdh`, `2026-12-12/1797034695856-rrdnxl`, `2026-12-12/1797087862704-eip1rz`, `2026-12-14/1797235860836-la6cgm`, `2026-12-14/1797256720543-msw7jn`, `2026-12-15/1797366251208-1vbne3`
- G5 Help: lost game, old build (1, notneeded): `2026-12-12/1797091779753-zr5zog`
- G5 Help: renamed-database save (1, fixed): `2026-12-15/1797350133691-cg3z8o`
- G5 QuotaExceededError (3, keep): `2026-12-14/1797240550671-om5t9e`, `2026-12-14/1797240792653-l2pzio`, `2026-12-14/1797278464572-rvqr1t`
- G5 code 70 (1856 MB) (1, fixed): `2026-12-11/1796976762665-6m7rre`
- G5 game file Internal error (1, notneeded): `2026-12-14/1797281408519-22j8jf`
