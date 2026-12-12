# The engine's memory reserve (research and spec, 11 December 2026)

The owner's question (11 December 2026): from the moment a game starts, the browser engine holds about 1.9 GB of
WebAssembly memory. Players see Chrome's memory warnings for our tab and ask about it, and some 32-bit Android TV
boxes cannot start the game at all (the "blocked … 1856 MB" text of `web/loader.js` `requirements()`). Can the reserve
be smaller?

This is phase 1: measurements, sources and options. No engine code changes on this branch. The probes below used
scratch builds outside the repository; their diff is quoted in full so that it can be checked.

## Summary

- **What is used.** A new game (England, base game) writes about **270 MB** of the engine's 1,920 MB:
  107 MB of guest heap, 150 MB of the engine's own C heap, 8 MB of PE image, 4 MB of static block. After a whole
  season the guest heap is **106 MB** (native, same layout). A game of every league: 160 MB of heap in its new game, 408 MB after its first season. Everything
  else (1.6 GB in a new game) is address space that nobody writes.
- **What Chrome counts** (sources below). On **Windows**, every page of wasm memory up to its current size is
  *committed* (`VirtualAlloc(MEM_COMMIT)`), and Chrome's memory footprint there **is** the commit charge
  (`PrivateUsage`). So a Windows tab shows the full ~1.9 GB, and more while the loader's check memory is alive. On
  **Mac, Linux, ChromeOS and Android** the footprint counts touched pages only, so the untouched 1.6 GB costs nothing.
  The tab hover card marks a tab as using a lot of memory above **800 MiB** of footprint. A Windows tab with this
  engine is always above it. With the compact layout the engine's part would be near 500 to 700 MB.
- **Q152.** It was tested on a native build: the same new game was played with the guest heap moved by a fixed
  amount, up by 16, 64 and 128 MB, down by 128 MB, and to the compact layout of option (b). In each case the save is
  **the same game**. The only differences are about 20,000 (14 days) or 31,000 (120 days) words that hold heap
  addresses, each moved by exactly the shift. A save made in one layout and loaded in the other plays on to the same
  game. **One boundary matters**: when the heap passes 0x80000000 (a shift of 200 or 256 MB), the game changes. The
  likely cause is a signed comparison of addresses in the original. Today a desktop or browser game crosses that line
  when its heap passes 256 MB.
- **Recommendation: (b), after the owner's yes.** A web-only compact layout: the static block, the player-search zone
  and the guest heap move down to just above the game stack, and the engine's own data goes below the stack. Windows
  commit falls from 1,920 MB to **704 MB** in a new game, or 512 MB with a 64 MB zone (the full player search uses
  7.5 MB of it in a game of every league). 32-bit devices need 704 (or 512) MB of contiguous memory instead of
  1,856 MB. The game stays the same, as the probes showed. The costs and the decisions are in "Needs the owner".
  (a), the loader's check memory, is worth less than the brief thought: in the measured run it was collected about
  1 s after it was made, before the engine started. A Worker that is ended at once makes that certain. It goes
  with (b), because the check's size changes there anyway.

## 1. The layout today (read in the code, `main` at 798fcb5)

| Guest address | What | Where it is set |
|---|---|---|
| 0x00000000 | the low page (fs:[0]) | `src/recomp_rt/host/web.c` header |
| 0x00400000 to 0x00DF0000 | the PE image (the measured end of its non-zero pages) | `rt.c` `rt_init` |
| 0x10000000 to 0x11000000 | **the game stack**, 16 MB | `win/main.c` `GAME_STACK_BASE`, `GAME_STACK_SIZE` |
| 0x21000000 up | the engine's own data, C stack (8 MB) and malloc heap | `web/web.cmake` `-sGLOBAL_BASE=553648128` |
| up to 0x5F000000 | the limit of the engine's heap (`web_check_host_heap`) | `host/web.c` `WEB_HOST_LIMIT` |
| 0x50000000 to 0x60000000 | the player-search zone, 256 MB | `rt_host.h` `RT_ZONE_BASE`, `RT_ZONE_SIZE`; `heap.c` `zone_alloc` |
| 0x60000000 to 0x62000000 | the static block, 32 MB | `win/kernel32.c` `STATIC_BASE`, `STATIC_SIZE` |
| 0x63000000 up | host function names (never memory) | `rt_host.h` `RT_HOST_FN_BASE`, `rt.c` `rt_host_fn` |
| 0x70000000 to 0xEF000000 | the guest heap (its arena) | `rt_host.h` `RT_HEAP_BASE`, `RT_HEAP_ARENA` |

Corrections to the brief:

- The game stack is at **0x10000000** (`win/main.c`). `RT_STACK_BASE` 0x20000000 in `rt_host.h` is the stack of the
  Unicorn reference runs of the tests (`tests/recomp/load_driver.c`, `guards_driver.c`, `tests/recomp/reference.py`),
  not the game's.
- The brief leaves out the player-search zone at 0x50000000. It lies **inside** the range that the engine's own heap
  may use (0x21000000 to 0x5F000000), and inside `RT_HOST_FROM` to `RT_HOST_TO` of `rt.h`. This is a finding of its
  own, made by reading the code and not tested (section 7).
- `requirements()` (`web/loader.js`) runs on every device, the iPhone and iPad included. Only the trial compile is
  skipped there.

`host/web.c` `rt_web_memory` grows the memory to `RT_HEAP_BASE + WEB_SLACK` + `WEB_SLACK` (`ensure` adds the slack
again) = **1,920 MB** before the game's first instruction, and `rt_web_heap_top` grows it to the heap's top + 64 MB
from then on. `-sINITIAL_MEMORY` (768 MB) only sets where it starts.

## 2. What is touched (measured)

**Browser.** The production engine of 0.8.1 (`files.json` release 776076c3922a, engine `mxi83tw0`, JSPI) with the
clean files, served by `web/server.mjs` on this machine. Headless Chromium (Playwright's) ran the game by the
runtime's test script (`RECOMP_SCRIPT`: the smoke run's new game, England, Arsenal, widescreen, then Go on Holiday).
A page script took the engine's `WebAssembly.Memory` and counted each 64 KB page with a non-zero byte. "Non-zero" is
a lower bound of "touched": a page written with zeros counts as untouched. Linux's own count is in the last column
(`RssAnon` of the renderer: the whole process, not only the wasm memory).

| Moment | wasm memory | non-zero | PE image | game stack | engine's own (0x21000000+) | zone | static | guest heap | renderer RssAnon |
|---|---|---|---|---|---|---|---|---|---|
| engine instantiated | 768 MB | 4.9 MB | 0 | 0 | 4.9 | 0 | 0 | 0 | 309 MB |
| first-start settings screen | 1,920 MB | 42.6 MB | 7.7 | 0.1 | 28.4 | 0 | 0.2 | 6.3 | 374 MB |
| new game, first news | 1,920 MB | 269.3 MB | 7.9 | 0.3 | 150.1 | 0 | 3.9 | 107.0 | 818 MB |
| holiday, +60 min | 1,920 MB | 272.0 MB | 8.1 | 0.3 | 150.8 | 0 | 3.9 | 108.9 | (see below) |
| every league: new game, first news | 2,080 MB | 323.1 MB | 8.1 | 0.3 | 150.7 | 0 | 3.9 | 160.0 | |

The engine's own part runs from 0x21000000 to **0x2BFD0000** (176 MB) in a new game: 43 MB of data and C stack, then
133 MB of malloc. What this malloc holds is not yet known. It matters for the size of the engine's region in option (b).

**Native, a season.** The game's addresses are the same in the native build (`g_mem` + guest address), so the
native build measures the guest regions too. The engine's own region is the browser's only. Linux build of `main`, a new game, holiday,
`faster_days = on`, saved after N game days; touched 4 KB pages from `/proc/<pid>/pagemap`:

| Game | days | guest heap touched | heap top | PE image | static | zone |
|---|---|---|---|---|---|---|
| base game (England) | 365 | 105.6 MB | 0x769DD000 | 7.8 MB | 3.9 MB | 0 |
| base game (England) | 1,095 | 106.1 MB | 0x76A64000 | 7.8 MB | 3.9 MB | 0 |
| every league, changing rules on | 365 | 408.5 MB | 0x898C3000 (past 0x80000000 from about January 2002) | 8.0 MB | 3.9 MB | 0 |
| Player & Staff Search, `full_player_search = on`, base game | 3 | zone: **2.0 MB** of 256 | | | | |
| the same, every league | 3 | zone: **7.5 MB** of 256 | | | | |

The guest heap is filled during the new game and grows slowly afterwards: the original frees and reuses its blocks.

## 3. What Chrome counts for grown but untouched wasm memory

Sources: V8 `main` 250ff120 and Chromium `main` e9912791 (11 December 2026).

1. **Growth commits on Windows (confirmed in the source).** V8 reserves a wasm memory as inaccessible pages and gives
   each grown page read-write access: `BackingStore::TryAllocateAndPartiallyCommitMemory` ("Commit the initial pages")
   and `BackingStore::GrowWasmMemoryInPlace` (`SetPermissions(..., kReadWrite)`), `src/objects/backing-store.cc`.
   On Windows, `OS::SetPermissions` turns any access other than none into
   `VirtualAllocWrapper(address, size, MEM_COMMIT, protect)` (`src/base/platform/platform-win32.cc`). The sandbox's
   address space follows the same path: `VirtualAddressSubspace::SetPagePermissions` (`src/base/virtual-address-space.cc`)
   → `AddressSpaceReservation::SetPermissions` → `OS::SetPermissions` (platform-win32.cc). On Linux, Mac and Android
   the same call is an `mprotect` (`platform-posix.cc`): no page becomes resident until it is written.
2. **What "memory footprint" is (confirmed in the source).** `CalculatePrivateFootprintKb`
   (`services/resource_coordinator/memory_instrumentation/queued_request_dispatcher.cc`): on Windows it is
   `private_bytes`, which `base/process/process_metrics_win.cc` fills from `PROCESS_MEMORY_COUNTERS_EX.PrivateUsage`,
   the process's commit charge. On Linux, ChromeOS and Android it is `rss_anon + vm_swap`. On Mac it is
   `phys_footprint` less shared resident memory. So committed but untouched pages count on Windows only.
3. **The high-memory notice (confirmed in the source).** The tab hover card's memory line and its high-usage mark come from
   `TabResourceUsageTabHelper` (`chrome/browser/ui/performance_controls/tab_resource_usage_tab_helper.h`:
   `kHighMemoryUsageThreshold = base::MiB(800)`, "the 99th percentile of tab memory usage"). The collector sets it
   from `resource_attribution`'s `MemorySummaryResult::private_footprint` (`tab_resource_usage_collector.cc`). The
   notice is shown even when the memory line itself is switched off (press reports, e.g.
   [Windows Report](https://windowsreport.com/chrome-disable-tab-memory-usage/)).
4. **Not confirmed:**
   - **Not measured on Windows**: this machine runs Linux. The Windows numbers in this page follow from points 1 and
     2. One check on a Windows PC would confirm them: Chrome's task manager, "Memory footprint" column, for our tab
     at Setup Game. Expected: about 1.9 GB, plus 1.8 GB for the moment the check memory lives (section 4).
   - Whether other Chrome surfaces (Memory Saver's discards, the "Performance issue" alerts) use the same footprint.
     Read: the hover card only.
   - 32-bit Android: without the trap handler V8 reserves no guard regions, and it retries with smaller maximums
     (`AllocateWasmMemory`, backing-store.cc). A grow beyond the reservation copies the memory into a new one
     (`CopyWasmMemory`, `src/wasm/wasm-objects.cc`), which holds both for a moment. A 32-bit process seldom has 1,856 MB
     of contiguous free address space. Whether 600 to 700 MB would be enough on the boxes that fail is not tested:
     no such device here.

**In Linux Chromium (measured above)** the untouched 1.6 GB adds nothing to `RssAnon`. The renderer's `RssAnon`
later swung between 1.2 and 2.8 GB from one snapshot to the next while the wasm memory's non-zero pages stayed flat.
That is this measurement's own JavaScript (the first run read the memory as 64-bit BigInts), so those later values are
left out of the table.

## 4. The loader's check memory (`requirements()`)

`web/loader.js` `requirements()` makes `new WebAssembly.Memory({ initial: 12288, maximum: 65536 })` and grows it to
`0x74000000 / 65536` pages (1,856 MB). Then it drops the memory. On Windows that is 1,856 MB of commit until V8's
collector frees it. Measured in run 2 (Linux, headless Chromium, a first visit): the memory was made at 132 ms
after the page's start and collected at 1,168 ms, about 1 s later. The engine's own memory was made at about 4.4 s,
after the click on Start. So in this run the two did not overlap. They can overlap where the engine starts sooner: the
second visit starts by itself once the game files are in the browser (web/README.md, "The second start needs no
click"). The collector's timing on Windows was not measured. The check also asks for less than the engine takes:
1,856 MB (`0x74000000`), while `rt_web_memory` grows to 1,920 MB (`ensure` adds `WEB_SLACK` a second time).

## 5. Q152: does the game depend on where its blocks sit?

The rule: the same save and the same clicks give the same game (the skill `same-save-check`; spec of 0.4.0: "the
original's results depend on where its memory blocks sit"). `docs/research/2026-10-15-attribute-groups.md` found
that a *different arrangement* of blocks changes later days, even with every heap block zero-filled, and "Which code
reads it: unknown". A *constant shift* of every block had not been tested. It is tested here.

**Method.** Native Linux build of `main` (`tests/smoke/smoke_run.py` `compare_runs`: new game, base game, widescreen,
`-seed 1`, the test clock, `RECOMP_SAVE_AFTER_DAYS`). The heap moves up through the test switch
`RECOMP_HEAP_START_MB` (`src/recomp_rt/heap.c` `heap_end`), which starts the heap's top that many MB above
`RT_HEAP_BASE`. The heap moves down through a scratch build with `RT_HEAP_BASE` 0x68000000 (a one-line change of `rt_host.h`). The compact layout is a
scratch build with the diff below. The saves are compared part by part (`smoke_run.save_files`). A byte that differs
counts as a moved address only when the 4-byte word over it (at any byte offset: many records are packed) holds a
guest address in the old run and that address plus the shift in the other.

| Run | days | parts that differ | words that are a moved address | other differences |
|---|---|---|---|---|
| `again` (same build, same clicks) | 14, 120 | none | | |
| heap +16 MB | 14 | 31 | 20,096 | 117 bytes of `general.dat` (below) |
| heap +64 MB | 14 | 31 | 20,213 | **none** |
| heap +128 MB | 14 | 31 | 20,213 | **none** |
| heap −128 MB (base 0x68000000) | 14 | 31 | 20,213 | **none** |
| heap +64 MB | 120 | many | 31,150 | **none** |
| heap −128 MB | 120 | many | 31,150 | **none** |
| heap +200 MB (top passes 0x80000000) | 14 | 63 | 3,841 | **60 parts**: player.dat, staff.dat, finance.dat, news.dat, … |
| heap +256 MB (from 0x80000000) | 14 | 72 | 4,056 | **57 parts**, other sizes |
| control (review R1): base 0x68000000 and +200 MB start = heap at 0x74800000, net +72 MB, top stays below 0x80000000 | 14 | 31 | 19,816 | 15 parts, 2 to 278 bytes each; **player.dat, staff.dat, club.dat, finance.dat, news.dat equal** (below) |
| +200 MB start on the normal base (top past 0x80000000), the same run | 14 | many | | as the +200 row: another game |
| compact layout (diff below) | 120 | many | 31,150 (all heap; no static or zone address is in a save) | **none** |
| compact layout with `RECOMP_GUARD=1` | 120 | none against the compact run: the same save, no fault | | |

- The 117 bytes of `general.dat` at +16 MB are one byte each: 0x71 or 0x73 in one run, 0x74 in the other, between
  0xff fill bytes. They are the high byte of a stale address left in a record, not a decision of the game. The runs
  at +64 and +128 MB have none.
- **Saves hold heap addresses.** About 20,000 words after 14 days, 31,000 after 120: `fixtures_2001.tmp`,
  `transfer.dat`, `injury.dat`, `injury_history.tmp`, `staff history.tmp`, `club records.dat`, `contract.dat`, the
  competitions' parts and others. Many are stale: a save made with the heap 128 MB lower, loaded in the normal build
  and played 14 more days, gives a save that still holds 9,330 of the lowered addresses, and the game is the same as
  from the normal save (nothing else differs). So the loader carries these words over and does not use them for any
  decision seen in that window.
- **The 0x80000000 line.** Every shift that kept the heap below 0x80000000 gave the same game. Both runs that crossed
  it gave another game, already in 14 days. The likely cause: somewhere the original compares addresses as signed
  numbers (a sort, or a "valid pointer" test). The code was not found: that would need a trace of the first decision
  that differs. The runtime is not the cause as far as read: `heap.c`, `rt.h` and `rt.c` keep addresses as `uint32_t`
  and cast none to a signed type. The other runtime files were not read for this.
- **The control (review R1) separates the line from the size of the shift.** With the same 200 MB start offset but
  the heap's top below the line (base 0x68000000), the decision parts stay equal (player.dat, staff.dat, club.dat,
  finance.dat, news.dat). Only the line changes the game. The 15 parts with leftover bytes hold stale *top bytes* of
  addresses whose low bytes were overwritten later (`ff ff ff 76` against `ff ff ff 7a`; `general.dat` 0x71 against
  0x78). For those, the change of the top byte depends on the lost low bytes (a carry), so a shift that is not a
  multiple of 16 MB (+72 MB here) cannot be matched word by word. Every shift that is a multiple of 16 MB (+64, +128,
  −128, the compact layout's −0x4C000000, −0x4F000000 and −0x3D000000) left no such byte. **Rule for phase 2: every
  region moves by a multiple of 16 MB**, or the comparer cannot prove the same game. The +16 MB run's 117 bytes are the
  same kind (top bytes 0x71/0x73 against 0x74).
- **The original never had an address at or above 0x80000000.** cm0102.exe is not large-address aware (its PE
  characteristics are 0x10F, without `IMAGE_FILE_LARGE_ADDRESS_AWARE` 0x20). On Windows such a 32-bit program gets only
  the low 2 GB, so the original's heap always sat below 0x80000000. A recompiled heap above that line (`RT_HEAP_BASE`
  0x70000000 plus more than 256 MB) is a state the original never ran in. A layout that keeps the whole heap below the
  line is closer to the original, not further from it.

What this means for a compact layout:

1. Moving the heap, the static block and the zone **down** by a constant keeps the same game, as long as the desktop
   heap of the same game stays below 0x80000000 (a heap under 256 MB). The base game's heap is 106 MB after a season.
   The every-league game's heap passes 256 MB in its first season (about January 2002) and is 408 MB after it.
2. A game whose desktop heap passes 256 MB crosses the line on the desktop. With the heap lower in the browser, it
   would not cross it there. From that day the browser and the desktop would play that game differently. The
   browser game is still the same game from the same save *in the browser* (Q152 as the checks use it: one build,
   option on and off). Only "the browser plays exactly what the desktop plays" stops holding for such games. If the
   desktop moves in step (the same layout natively), the two stay equal. But then every native game that crosses
   256 MB plays on differently from 0.8.1. That is the same kind of change a moved screen makes, and Q152 already
   counts it as a memory-layout change.
3. The byte-for-byte same-save check cannot compare two layouts: the saves always differ in the stored addresses. A
   layout change needs a comparer that accepts exactly "this guest address moved by this region's shift" and
   nothing else (`tools/research/memory-reserve/compare_layouts.py`).
4. Cross-loading is part of the check: a desktop save opened in the browser and the other way round. The probe with
   `RECOMP_GUARD=1` faults if any stale 0x7xxxxxxx address of a desktop save is read through. Done for 30 days: a 120-day desktop save, loaded in the compact build with the guard on ("guard on: 0x1000000 to 0x10000000, and from 0x28000000"), played to the same game with no fault. A compact save loaded in the normal build: the same game too. Both only differ in moved heap addresses.

**The compact probe (scratch build, not committed):**

```diff
--- src/recomp_rt/rt.c (the native guard's range: as the browser's engine region would be)
-#define GUARD_HOST_FROM 0x21000000u
-#define GUARD_HOST_TO 0x60000000u
+#define GUARD_HOST_FROM 0x01000000u
+#define GUARD_HOST_TO 0x10000000u
--- src/recomp_rt/rt.h (rt_readable's refused range)
-#define RT_HOST_FROM 0x21000000u
-#define RT_HOST_TO 0x60000000u
+#define RT_HOST_FROM 0x01000000u
+#define RT_HOST_TO 0x10000000u
--- src/recomp_rt/rt_host.h
-#define RT_HEAP_BASE 0x70000000u
+#define RT_HEAP_BASE 0x24000000u
-#define RT_ZONE_BASE 0x50000000u
+#define RT_ZONE_BASE 0x13000000u
--- src/recomp_rt/win/kernel32.c
-#define STATIC_BASE 0x60000000u
+#define STATIC_BASE 0x11000000u
```

## 6. Options

| | What | Windows commit, new game | 32-bit need | Game | Risk | Work |
|---|---|---|---|---|---|---|
| today | | 1,920 MB (+1,856 while the check memory lives) | 1,856 MB contiguous at the check | | | |
| **(a)** | the check memory in a Worker, ended at once (or no grow) | 1,920 MB | same | unchanged (page only) | low | page only, `page-check` |
| (a′) | no check memory at all; the engine's own grow fails with its message | 1,920 MB | same | unchanged | low; the "blocked" box comes later, after the download | page only |
| **(b)** | compact web layout (below) | 704 MB (every league: 800 MB new, about 1,050 MB after a season) | 704 MB | same game, tested (section 5) | medium: engine and saves; Q152 comparer; the 256 MB line | engine + tests |
| (b′) | (b) and the desktop moves in step | same | same | browser = desktop again | higher: native tests and their Unicorn layout (`reference.py`, `load_driver.c` heap at 0x70000000) | more |
| (c1) | `WEB_SLACK` 64 → 16 MB | −48 MB | −48 MB | unchanged | low | one line; more grows |
| (c2) | `-sINITIAL_MEMORY` = the floor (no grow at the start) | no change | one reservation, no copy on a grow | unchanged | low | one line |
| (c3) | a 64 MB zone inside (b) (the search used 7.5 MB at most) | −192 MB (704 → 512) | −192 MB | the search's blocks move: to test (the compact probe moved the zone, but its runs opened no search) | low within (b); a search that needs more than 64 MB stops with "the memory of the player search is full" | (b) |
| (c4) | an offset between guest and wasm addresses (`g_mem` ≠ 0) | | | | the PE image and the stack are low and fixed, so no single offset folds the high regions down without wrapping them | rejected |

**(b) in detail.** One gap in the address space can hold the engine's own data and malloc: 0x01000000 to 0x10000000
(240 MB), between the PE image and the game stack. The static block, the zone and the heap then follow the stack:

| Guest address | today | (b) |
|---|---|---|
| PE image | 0x00400000 | same |
| engine data, C stack, malloc | 0x21000000 to 0x5F000000 | **0x01000000 to 0x0F800000** (`-sGLOBAL_BASE`, `WEB_HOST_LIMIT`) |
| game stack | 0x10000000 | same |
| static block, 32 MB | 0x60000000 | **0x11000000** |
| zone, 256 MB (or less, c3) | 0x50000000 | **0x13000000** |
| guest heap | 0x70000000 | **0x24000000** (memory at start: `ensure(0x24000000 + 64 MB)` = 704 MB) |
| host function names | 0x63000000 | **0xE0000000**, out of the new arena (9.1) |

What else must change with it (read in the code): `rt.h` `RT_HOST_FROM`/`RT_HOST_TO` (`rt_readable` refuses that
range), `rt.c` `GUARD_HOST_FROM`/`GUARD_HOST_TO`, `host/web.c` `WEB_GLOBAL_BASE`, `WEB_HOST_LIMIT` and its header,
`web/web.cmake` `-sGLOBAL_BASE` and `-sINITIAL_MEMORY`, `loader.js` `ENGINE_NEED_PAGES` and its text, `web/README.md`
(the 1,856 MB lines), the breadcrumb (`rt_web_heap_mark` stays relative to `RT_HEAP_BASE`). Web only: the new values
stand behind `#if defined(__EMSCRIPTEN__) || defined(RECOMP_WEB_LAYOUT)` (9.1), so the desktop downloads do not change.

**The open size: the engine's own malloc.** It held 133 MB in a new game, and the same in a new game of every league
(the region ends at 0x2BFD0000 in both): it does not grow with the leagues. With the limit 8 MB below the game stack
(0x0F800000), 232 MB less 43 MB of data and stack leaves 189 MB, so 56 MB to spare. Its growth over seasons in the browser was not measured (the browser runs here reach
weeks, not seasons). If that is not enough, the alternative puts the engine's region above the zone (e.g. 512 MB):
the memory at start is then about 1,150 MB instead of 704, and the saving on Windows is smaller (about 770 MB instead
of 1,216).

## 7. Other findings

- **The zone inside the engine's range (read in the code, untested).** `RT_ZONE_BASE` 0x50000000 to 0x60000000 lies
  below `WEB_HOST_LIMIT` 0x5F000000. If the engine's malloc ever passed 0x50000000, it would overwrite the
  player search's blocks, and `web_check_host_heap` would not stop it: it checks only 0x5F000000. Today the malloc is
  at 0x2C000000, so this has not happened. `rt_readable` (`rt.h`) also answers "not readable" for every zone address
  (the zone is in `RT_HOST_FROM` to `RT_HOST_TO`). And the native `RECOMP_GUARD=1` protects 0x21000000 to 0x60000000,
  so a guard run that opens the player search should fault at the zone's first block. Under (b) the zone leaves this range.
  `rt_readable` is called only by heap.c's diagnostics of freed blocks (heap.c 383 to 416, review R2), so its wrong
  answer for the zone changes no decision of the game, only what those log lines print.
- **The Android reports** (the orchestrator's question of 11 December). "The game stopped: RuntimeError: memory access
  out of bounds" is a wasm load or store past the memory's end. A grow that fails does not look like that: `ensure`
  (`host/web.c`) stops the game with "the browser gave no more memory: the game needs … MB" (`rt_fatal`, exit 70).
  The engine's own malloc never grows the memory either: its whole range lies below the 1,920 MB grown at the start. So
  these stops are stray accesses (a garbage or stale address read through), the class of
  `docs/research/2026-12-07-save-size.md` and `2026-12-06-ask-claude-reports.md`, not memory pressure. A smaller
  reserve will not remove them. It may **add** some: today a stray read between the heap's top + 64 MB and 0x78000000
  lands inside the memory and gives zeros. With the compact memory it stops the game. Phase 2 check 3 looks for
  exactly those.
  "Sudden stop … while in the game" (17 to 50 a day) can be tabs killed for memory. On 64-bit Android Chrome the
  system and Chrome count touched pages only (section 3), so the untouched reserve is not what gets the tab killed: the
  ~270 to 330 MB the game writes, the compiled engine and the page are. (b) does not change those. On 32-bit Chrome
  (32-bit-only devices, such as the TV boxes) the 1.9 GB of address space in one piece is a likely cause of failed
  allocations, and (b) should help there. Which Android players run 32-bit Chrome is not known from the reports.
  64-bit Chrome is the norm on 64-bit phones since 2021 (press: [Android Authority](https://androidauthority.com/64-bit-chrome-android-1134847)).
- **A real-engine tab sitting idle grows about 6 MB a minute (Linux, headless Chromium, measured twice).** New game
  (England), first news, then 10 minutes without a click and without this research's memory scans: the renderer's
  `RssAnon` 667 → 721 MB, PSS 744 → 797 MB, the same in both runs. Over the same 10 minutes the page's JS heap stayed
  at 10 MB and the engine log at 7 KB. In the 60-minute holiday of run 1 the wasm memory's non-zero pages grew by only
  2.5 MB. So the growth is neither the engine's memory nor the page's JavaScript. It may be compiled code (V8 tiering
  up the engine), the canvas and compositor, or something of headless Chromium alone. Not attributed. If it is real
  in Chrome on a phone, it is about 350 MB an hour, and a likely cause of the "sudden stop … while in the game" reports.
  (b) does not touch it. It is worth a session of its own, with Chrome's `chrome://tracing` memory-infra dump or
  `about:memory`-style breakdown on a real device.
- **The check asks for 1,856 MB, the engine takes 1,920 MB** (section 4). A device that can give 1,900 MB but not 1,920 passes
  the check and then stops in the engine with "the browser gave no more memory".

## 8. Needs the owner

1. **(a)** (the check memory in a Worker, and its size the engine's real need): a change of the page only. Players
   see no change. Go, together with (b) or alone?
2. **(b)**, the compact layout in the browser only. It changes the engine's memory, so it goes to the preview first
   (admins, then Club Legends), then to everyone. The cost: for a game whose heap passes 256 MB (in the probes, only
   a game of every league, from about January of its first season), the browser and the desktop play on differently from the day the desktop crosses that line. Is that
   acceptable? Or must the desktop move in step (b′)? Nothing a player can see or do is removed.
   Put plainly (review C104): **after this update, an existing browser save of a big game (heap past 256 MB: every
   league, from about January of its first season) plays on differently from how it would have played before the
   update.** The same save gives another season than it would have yesterday. (b′) does not avoid this: it moves the
   desktop's big games the same way.
   A second risk of (b): stray reads that today give zeros inside the big memory would stop the game in the small one
   (section 7, the Android reports). Phase 2 check 3 runs the browser's bounds natively to find them before players do.
3. If (b): **where does the engine's own memory go?** (review C104) Today its malloc may grow from 0x21000000 to
   0x5F000000 (992 MB). In the low gap of (b) it has 189 MB free above its 43 MB of data and stack. A new game uses
   133 MB of that, a new game of every league the same. Past the limit, `web_check_host_heap` stops the game with "the
   browser build's own heap reached the game's memory". That is a new way for a long browser game to stop. The choices:
   - (i) the low gap: 704 MB at the start, 1,216 MB less on Windows. The risk is a long game that outgrows 189 MB.
   - (ii) a 512 MB region above the zone: about 1,150 MB at the start, about 770 MB less on Windows. No such risk in
     sight.
   - (iii) measure first: a season, and a season of every league, in the browser, with the malloc's top (phase 2,
     check 5), then choose (i) if the top stays 32 MB or more below the limit, else (ii).
   My advice is (iii), and it is the order the build brief follows. What is known now: in the browser the malloc's top stayed at 0x2BFD0000 (133 MB of malloc) from the
   new game's first news through 60 minutes of holiday (run 1), and again in a later run towards 365 days. How many
   game days those minutes cover is not known: the engine's log names no game date. So it does not settle (iii).
4. If (b): may the player-search zone be 64 MB instead of 256 (c3)? The full player search used 2.0 MB in the base
   game and 7.5 MB in a game of every league. A search that ever needed more than 64 MB would stop the game with "the
   memory of the player search is full", where today it has 256 MB.

## 9. Build brief for phase 2 (for a fresh author)

Build (b) on its own branch, with (a) in it, unless the owner chose otherwise. Read sections 1, 5 and 6 first. Nothing
here changes the desktop downloads. Every new value is web-only, behind `#if defined(__EMSCRIPTEN__) ||
defined(RECOMP_WEB_LAYOUT)`. `RECOMP_WEB_LAYOUT` is a new CMake option (off by default) that builds the native game
with the browser's layout. Without it, the native guard cannot play the browser's bounds and the comparer has nothing
to compare (step 3).

### 9.1 The layout (all guest addresses; the zone's size is the owner's question 3)

| Region | Constant (file) | Today | Web layout, 256 MB zone | Web layout, 64 MB zone (c3) |
|---|---|---|---|---|
| engine data, C stack, malloc | `-sGLOBAL_BASE` (`web/web.cmake`), `WEB_GLOBAL_BASE` (`host/web.c`) | 0x21000000 | 0x01000000 | same |
| engine malloc's limit | `WEB_HOST_LIMIT` (`host/web.c`) | 0x5F000000 | 0x0F800000 (8 MB before the game stack) | same |
| refused by `rt_readable` | `RT_HOST_FROM`/`RT_HOST_TO` (`rt.h`) | 0x21000000/0x60000000 | 0x01000000/0x10000000 | same |
| native guard's engine range | `GUARD_HOST_FROM`/`GUARD_HOST_TO` (`rt.c`, native only) | 0x21000000/0x60000000 | 0x01000000/0x10000000 (with `RECOMP_WEB_LAYOUT`) | same |
| game stack | `GAME_STACK_BASE` (`win/main.c`) | 0x10000000 | unchanged | unchanged |
| static block, 32 MB | `STATIC_BASE` (`win/kernel32.c`) | 0x60000000 | 0x11000000 | 0x11000000 |
| zone | `RT_ZONE_BASE`, `RT_ZONE_SIZE` (`rt_host.h`) | 0x50000000, 256 MB | 0x13000000, 256 MB | 0x13000000, 64 MB (0x04000000) |
| guest heap | `RT_HEAP_BASE` (`rt_host.h`) | 0x70000000 | 0x24000000 | 0x18000000 |
| heap arena | `RT_HEAP_ARENA` (`rt_host.h`) | 0x7F000000 (to 0xEF000000) | unchanged (to 0xA3000000) | unchanged (to 0x97000000) |
| host function names | `RT_HOST_FN_BASE` (`rt_host.h`) | 0x63000000 | 0xE0000000 (inside the new arena they could meet a heap block after about 1 GB of heap; 0xE0000000 is past the arena and below the standard handles at 0xF0000000) | same |
| memory at start | `-sINITIAL_MEMORY` (`web/web.cmake`) = `RT_HEAP_BASE + 2 × WEB_SLACK` | 768 MB, grown to 1,920 | 738197504 (704 MB), no grow at the start | 536870912 (512 MB) |
| the loader's check | `ENGINE_START_PAGES`, `ENGINE_NEED_PAGES` (`web/loader.js`) | 12288, 0x74000000/64K | both = the memory at start / 65536 | same |

Checks to keep in the code: `rt_web_memory` (host/web.c) already fails if the engine's data is outside
`[WEB_GLOBAL_BASE, WEB_HOST_LIMIT)`. Add a compile-time check that the regions do not overlap: PE image end
(0x00E00000 measured) < `WEB_GLOBAL_BASE`, `WEB_HOST_LIMIT` ≤ `GAME_STACK_BASE`, stack end ≤ `STATIC_BASE`, static end ≤
`RT_ZONE_BASE`, zone end ≤ `RT_HEAP_BASE`, arena end ≤ `RT_HOST_FN_BASE`. Today's zone overlap (section 7) shows why.
`rt_web_heap_mark` and the breadcrumb stay relative to `RT_HEAP_BASE`. Add the engine malloc's top (`sbrk(0)`) to the
breadcrumb, so production shows the margin below `WEB_HOST_LIMIT`.

### 9.2 The page and the words

- `web/loader.js` `requirements()`: make and grow the check memory inside a Worker made from a Blob, end the Worker
  after its answer, and keep the same problem text (its `{size}` follows `ENGINE_NEED_PAGES`). No new text, so no
  i18n change, unless the wording is touched.
- `web/breadcrumb.js` (line 77 comment) and `web/README.md` line 1244 (`memoryStopLines`): "1,856 MB once the game runs" →
  the new size. The iOS line "probably closed by iOS for memory" fires on an engine memory over 1 GB, which a small
  game will no longer reach. That is a change of a diagnostic, not of anything a player sees. Say it in the handoff.
- `web/README.md` lines 1758, 1804 (the 1,856 MB requirement), 1810 ("starts at 0x21000000 … where it sits on the
  desktop": the browser's blocks now sit lower than the desktop's, by a constant per region), 1969 (the guard's range).
- `src/recomp_rt/host/web.c` header, `rt.c` and `rt.h` comments: the new layout and this page.

### 9.3 The checks (risk: engine and saves, the full review)

1. **Same game, two layouts** (the Q152 evidence): build `main` natively, and the branch natively with
   `-DRECOMP_WEB_LAYOUT=ON`. `tools/research/memory-reserve/layout_runs.py <main build> <game> 14 web=<web-layout build>`
   and the same for 120 days, then `compare_layouts.py` on `normal` and `web` with the three region specs (heap, static,
   zone). Pass = "same game, only moved addresses". Also with start.sav, prematch.sav and yeovil.sav loaded
   (`cross_load.py` with the same save into both builds). A difference that is not a moved address stops the work:
   report it.
2. **Cross loads with the browser's bounds**: `cross_load.py` with `GUARD=1`: a 120-day save of `main` into the
   web-layout build, and the other way, 30 days each. No `recomp: guard:` line, and `compare_layouts.py` passes.
3. **Stray accesses that the smaller memory would turn into stops** (the main new risk, section 8): with the compact
   memory, a stray read anywhere from the heap's top + 64 MB up to 0x78000000 stops the browser game. Today that
   range is inside the memory and gives zeros or stale bytes. Run the web-layout build with `RECOMP_GUARD=1` (it
   protects exactly that) through `tests/recomp/test_crashguards.py`, the screen checks of `same-save-check`
   (`same_save_views.py --check tactics`, `--check match-tactics`, `--options`, `--search`), `smoke_run.py` in both
   modes, a season jump (`docs/TESTING.md`, "Memory and big saves") and a season of every league. Any guard line is a
   finding for the review, with its stack.
4. **The same-save check inside the new layout** (skill `same-save-check`, the full set): option pairs on the
   web-layout build. Nothing new, but the runs must pass there too.
5. **The engine's malloc over seasons, before the preview** (owner's question 3): in the browser, with the low-gap
   layout, a season of the base game and a season of every league (`page_memory.mjs` with `RECOMP_SAVE_AFTER_DAYS`
   in the script's environment, or the breadcrumb's new malloc field). Pass: the malloc's top stays 32 MB or more
   below `WEB_HOST_LIMIT`. Fail: build (ii), the region above the zone, and say so in the handoff.
6. **The browser**: build the engine (web/README.md step 4), `web-checks` for the page files touched (page-check,
   i18n-check if a text changed, `breadcrumb-check.mjs` with the real engine). Then
   `tools/research/memory-reserve/page_memory.mjs` with the base game and with `ALL=1`: the memory must be 704 MB (or
   512) at the start and the regions where 9.1 puts them. Then one browser game against the native web-layout build
   (same clicks, `RECOMP_SAVE_AFTER_DAYS`): the saves must be equal byte for byte. Both use the same layout.
7. **Windows**: on a Windows PC, Chrome's task manager, "Memory footprint" of the tab at Setup Game and in a new game:
   before and after. This is the number players see. The owner or a tester can do it on the preview.
8. Handoff: the branch, the head, the checks above with their results, and "Needs the owner" carried over. It goes
   to the preview first (CLAUDE.md: the engine).

### 9.4 What a player could lose, and the answer

- Nothing a player sees or does is removed. The arena keeps its size. The zone stays 256 MB unless the owner says 64.
- The engine's malloc gets 189 MB of room against 133 MB used in a new game, unless the owner chose (ii) of question 3.
  A long game past that room would stop, a stop that today's layout does not have. Check 5 measures it before the
  preview. The breadcrumb field watches it after.
- A game whose desktop heap passes 256 MB (every league, first season) plays on differently in the browser than on the
  desktop from that day. An existing browser save of such a game also plays on differently than it would have before
  the update (section 5). It is the owner's question 2.

## How this was measured (for a rerun)

- The engine and the clean files: `files.json` of the main site lists them; `web/server.mjs` with `CM_GAME_DIR` and
  `CM_WEB_BUILD` serves them. The page driver (Playwright) wraps `WebAssembly.instantiate*` to keep the engine's
  memory and `WebAssembly.Memory` to see the loader's check memory. It sets `RECOMP_SCRIPT` through `Module.preRun`, as
  `web/test/breadcrumb-check.mjs` does, and counts non-zero 64 KB pages.
- Native: `cmake -DCM0102_EXE=… -DRECOMP_PYTHON=python3` on Linux (SDL2 from the system), the runs through
  `smoke_run.compare_runs` with `_env` and `_program`. The touched pages come from `/proc/<pid>/pagemap` over the 4 GB
  reservation.
- The scripts are in `tools/research/memory-reserve/`: `page_memory.mjs` (the browser), `guest_pages.py` (native touched
  pages, with a full player search), `layout_runs.py` (the same game in other layouts), `compare_layouts.py` (moved
  addresses only) and `cross_load.py` (a save into another build).
