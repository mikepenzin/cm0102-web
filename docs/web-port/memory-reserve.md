# The engine's memory reserve (research and spec, 11 December 2026)

The owner's question (11 December 2026): from the moment a game starts, the browser engine holds about 1.9 GB of
WebAssembly memory. Players see Chrome's memory warnings for our tab and ask about it, and some 32-bit Android TV
boxes cannot start the game at all (the "blocked … 1856 MB" text of `web/loader.js` `requirements()`). Can the reserve
be smaller?

This is phase 1: measurements, sources and options. No engine code changes on this branch. The probes below used
scratch builds outside the repository; their diff is quoted in full so that it can be checked.

## Summary

**Update, 12 December 2026 (section 10):** (b) and (a) are built on `claude/memory-reserve-build`, the browser's
memory starts at 704 MB, and the checks found one thing this summary did not know: in a game of every league the
later days depend on where the heap sits, so such a game takes another course in the compact layout. Games of
England alone stayed the same. Read section 10 before deciding.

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
  that differs.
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
   nothing else (`ptrmulti.py` of this research, to go into `smoke_run.py`).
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
| engine data, C stack, malloc | 0x21000000 to 0x5F000000 | **0x01000000 to 0x10000000** (`-sGLOBAL_BASE`, `WEB_HOST_LIMIT`) |
| game stack | 0x10000000 | same |
| static block, 32 MB | 0x60000000 | **0x11000000** |
| zone, 256 MB (or less, c3) | 0x50000000 | **0x13000000** |
| guest heap | 0x70000000 | **0x24000000** (memory at start: `ensure(0x24000000 + 64 MB)` = 704 MB) |
| host function names | 0x63000000 | must move out of the arena (e.g. 0xF1000000, between `RT_HEAP_ARENA`'s end 0xEF000000 and the standard handles' 0xF0000000 range, checked in phase 2) |

What else must change with it (read in the code): `rt.h` `RT_HOST_FROM`/`RT_HOST_TO` (`rt_readable` refuses that
range), `rt.c` `GUARD_HOST_FROM`/`GUARD_HOST_TO`, `host/web.c` `WEB_GLOBAL_BASE`, `WEB_HOST_LIMIT` and its header,
`web/web.cmake` `-sGLOBAL_BASE` and `-sINITIAL_MEMORY`, `loader.js` `ENGINE_NEED_PAGES` and its text, `web/README.md`
(the 1,856 MB lines), the breadcrumb (`rt_web_heap_mark` stays relative to `RT_HEAP_BASE`). Web only: every native
constant stays behind `#ifdef __EMSCRIPTEN__`, so the desktop downloads do not change.

**The open size: the engine's own malloc.** It held 133 MB in a new game, and the same in a new game of every league
(the region ends at 0x2BFD0000 in both): it does not grow with the leagues. 240 MB less 43 MB of data and stack
leaves 197 MB, so 64 MB to spare. Its growth over seasons in the browser was not measured (the browser runs here reach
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
- **The check asks for 1,856 MB, the engine takes 1,920 MB** (section 4). A device that can give 1,900 MB but not 1,920 passes
  the check and then stops in the engine with "the browser gave no more memory".

## 8. Needs the owner

(As asked on 11 December. Section 10 has what the build found: point 2's cost is larger than stated here.)

1. **(a)** (the check memory in a Worker, and its size the engine's real need): a change of the page only. Players
   see no change. Go, together with (b) or alone?
2. **(b)**, the compact layout in the browser only. It changes the engine's memory, so it goes to the preview first
   (admins, then Club Legends), then to everyone. The cost: for a game whose heap passes 256 MB (in the probes, only
   a game of every league, from about January of its first season), the browser and the desktop play on differently from the day the desktop crosses that line. Is that
   acceptable? Or must the desktop move in step (b′)? Nothing a player can see or do is removed.
3. If (b): may the player-search zone be 64 MB instead of 256 (c3)? The full player search used 2.0 MB in the base
   game and 7.5 MB in a game of every league. A search that ever needed more than 64 MB would stop the game with "the
   memory of the player search is full", where today it has 256 MB.

## 9. Phase 2 plan (after the owner's choice)

1. (a): `loader.js` `requirements()` grows its memory inside a Worker made from a Blob and ends the Worker. Its
   answer (ok, or the error's text) comes back by message. Checks: `page-check` (the blocked box cases),
   `i18n-check` if a text changes.
2. (b): the constants above behind `__EMSCRIPTEN__`, the host function names out of the arena, `INITIAL_MEMORY` at the
   new floor. Then the checks:
   - a native scratch probe of exactly the browser's layout. The new comparer (`smoke_run.py`: "moved addresses only",
     per region) against `main` for start.sav, prematch.sav, a new game and yeovil.sav, 14 days and 120 days. Cross
     loads both ways with `RECOMP_GUARD=1`;
   - the same in the browser (the page-driven run of this research: the engine's save against the native save of the
     same clicks);
   - `same-save-check` as usual (option on/off pairs inside the new layout), `web-checks` for the page, the breadcrumb
     check (`breadcrumb-check.mjs`) and a large game in the browser (every league, a season);
   - the memory again: this page's table, and Chrome's task manager on a Windows PC.
3. With (c3): the search's runs (`smoke_run.py --search`, both layouts) through the new comparer, and a search in a
   game of every league in the browser.

## 10. Phase 2: what was built, and what the checks showed (12 December 2026)

Branch `claude/memory-reserve-build`. Built: (b), the compact layout, in the browser build only, with (a). The
owner's three decisions of section 8 are still open: each is one switch (below).

**The code.**

- `src/recomp_rt/rt_layout.h` holds both layouts. `RT_LAYOUT_COMPACT` is 1 in the browser build and 0 in every other
  build; the CMake option `CM0102_COMPACT_LAYOUT` (ON or OFF) says otherwise. The desktop's numbers are unchanged,
  and the unit tests keep them. The zone's size is one constant (`RT_ZONE_SIZE`, 256 MB): the host function names
  and the heap follow it, so 64 MB there gives a start of 512 MB.
- The host function names moved to the 16 MB between the zone and the heap (0x23000000), below 0x80000000 as on the
  desktop, instead of the 0xF1000000 of section 6.
- `host/web.c`: the memory starts at `WEB_START` (the heap's base and 128 MB = 704 MB), which is also
  `-sINITIAL_MEMORY` (no grow at the start, option c2). The engine's own heap is checked at every growth
  (`__wrap_sbrk`, the link option `-Wl,--wrap=sbrk`): past its region lie the game's stack, static block, zone and
  heap, so the game stops with a message before a block of malloc could be the game's memory too. The check at each
  yield stays.
- The page: `web/memcheck.js` asks for the engine's start size (704 MB with a 4 GB maximum) in a Worker that is ended
  at once, and in the page where no Worker can be made. An iPhone or iPad keeps its light check. A refusal later (a
  large game that grows past what the browser gives) says what the game needed then. The iOS memory-stop line of the
  report follows the start size (`breadcrumb.js` `MEMORY_STOP`).
- Tests: `tests/smoke/smoke_run.py --ref-moved` (the comparer of section 5, point 3) with
  `tests/smoke/moved_words_check.py`; `web/test/memcheck.test.js` (the Worker, and the three places that hold the
  start size agree); `web/test/memory-check.mjs` (the real engine in Chromium: memory and regions at each moment, the
  heap's limit, a save to compare); `web/test/page-check.cjs` (the blocked cases with the Worker).

**The pre-existing finding (section 7).** In the compact layout the zone is outside the engine's range, so
`rt_readable` answers for its addresses and the guard of a compact build does not cover it. In the desktop layout
it stays as it is (`rt_layout.h` says so): the desktop's answers must not change. A game that the engine's own heap
could overwrite no longer exists in the browser: every growth is checked.

**Memory (Chromium on Linux, the real engines of this branch, `web/test/memory-check.mjs`).**

| Moment | layout of 0.8.1 | compact |
|---|---|---|
| the engine is made | 768 MB | 704 MB |
| first-start settings screen | 1,920 MB | 704 MB |
| new game, England, first news | 1,920 MB | 704 MB |
| the same after 14 game days | 1,920 MB | 704 MB |
| England, changing rules on, after 365 game days | | 704 MB (heap 106 MB) |
| every league, new game | 2,080 MB (section 2) | 845 MB (heap 169 MB) |
| every league after 200 game days | | 1,010 MB (heap 354 MB, past 256 MB; no fault) |

The page's check: 704 MB in a Worker instead of 1,856 MB in the page, and the page itself makes no memory.

**The engine's own region.** What section 2 called "133 MB of malloc" comes with changing rules: without them the
engine's own data and heap hold 35 MB and reach 61 MB above their start; with them 150 MB, reaching 0x0BFD0000,
176 MB of the region's 240 MB, in both layouts and from the new game on. Those pages hold copies of the data set's
tables (club and staff names). The mark is the same in a game of every league and after a season with a season
change (365 days). A native build's own heap peaks near 20 MB in the same new game, so the rest is the browser
build's; which code holds it is not found. 64 MB are free above the mark. If a game ever needs more, it stops with
"the browser build's own heap is full" (tested: `memory-check.mjs --host-full`), where the layout of 0.8.1 had
992 MB. This is the layout's weakest point: see "Needs the owner", point 4.

**Q152, the result. Read this before the merge.**

The game was compared across layouts with `--ref-moved` (only words that are an address of a region in one save and
that address plus the region's shift in the other may differ), natively (a build with `-DCM0102_COMPACT_LAYOUT=ON`
against a desktop build of the same commit) and in the browser (the engine of this branch against the same commit
built with `-DCM0102_COMPACT_LAYOUT=OFF`, both through the page with the same clicks).

| Game | Where | Days | Result |
|---|---|---|---|
| England, base game (changing rules off), new game | native | 14 | same game: 19,553 moved heap addresses, nothing else |
| the same | native | 120 | same game: 29,911 moved heap addresses |
| the same | browser, both layouts | 14 | same game: 20,213 moved heap addresses (two runs of the new engine: equal byte for byte) |
| start.sav (a desktop save), the 55 option runs of the same-save set | native compact | 14 | each run equals its reference; the desktop build from the same save: 11,899 moved heap addresses |
| start.sav with the player search opened (the zone), full player search off, on, on again | native | 14 | equal; the desktop build: moved addresses only |
| a save made by the compact build, loaded in the desktop build | native | 14 | same game: moved addresses only |
| England, changing rules on, new game | browser, both layouts | 120 | same game: 30,759 moved heap addresses |
| every league (changing rules on), from allleagues.sav | native | 14 | same game (heap moved by 448 MB inside the compact build: moved addresses only) |
| every league, new game | **browser, both layouts** | **60** | **another game**: 162 files differ in more than addresses (heap 194 MB, below 256 MB) |
| every league, from allleagues.sav | **native** | **60, 120** | **another game** (147 to 178 files) |

Each run was repeatable: the same build and clicks gave the same save byte for byte (native every league 120 days,
both layouts, also with the guard on; the browser's base game).

What this means:

- For the base game the layouts play the same game, as section 5 found, also in the browser itself.
- **A constant shift is not always harmless.** In a game of every league the later days depend on where the heap sits, also
  when every address stays below 0x80000000 and the heap below 256 MB. Tested natively in the compact build with the
  test switch `RECOMP_HEAP_START_MB` (the heap moved up by a constant, everything else in place), 120 days from
  allleagues.sav: the heap at 0x24000000, at +64 MB and at +320 MB gave three different games; at +448 MB and at
  +960 MB the same game as each other; at +1,216 MB (0x70000000, the desktop's place) a save equal **byte for byte**
  to the desktop build's. So the static block, the zone, the host function names and `rt_readable`'s range change
  nothing here: the heap's place alone does. After 14 days all of them were still the same game; after 60 days not.
  Section 5 tested the base game only, where a shift is harmless as far as it was played. The 0x80000000 line of
  section 5 is then most likely one case of this, not a rule of its own.
- So the compact layout plays **a large game** (every league seen; how many leagues it takes is not known)
  **another way** than the engine of 0.8.1 and than the desktop from some day of its first two months on: the same
  clicks give other results. It is a valid game each way, and nothing says which is closer to the original (its heap
  on Windows sat low, below 0x10000000 for small games, so no layout here equals it). A player with such a save sees
  nothing at the update; the save goes on, on another course than it would have taken. Games of England alone, with
  or without changing rules, stayed the same in every check.
- No stray access: the compact build under `RECOMP_GUARD=1` (its own data's range 0x01000000 to 0x10000000 and the
  memory past the heap protected) played 120 days of every league with no fault and gave the same save as without
  the guard. The desktop build under its guard (0x21000000 to 0x60000000) had none either, and a probe build that
  logs every value of that range which the runtime asks `rt_readable` about logged none in 120 days: no number was
  taken for a pointer there. So the dependence is not a pointer test of the runtime; it is the game's own code using
  address values as numbers (as `docs/research/2026-12-05-team-selection-speed.md` found for bytes left on the
  stack). The code that does it was not found.
- Cross-loads: start.sav, made by a desktop build, loaded in the compact build and played 14 days under all 55
  option runs of the same-save set: each equals its reference, and the desktop build from the same save differs only
  in 11,899 moved heap addresses. In the browser the new engine loads that desktop save and plays
  (`breadcrumb-check.mjs`).

**Checks run on this branch** (head of 12 December 2026; none of the game runs is in CI):

- the desktop is unchanged: a desktop build of this branch against a desktop build of main's code, start.sav, 14
  days: the saves are equal byte for byte (`--ref-build`, no `--ref-moved`).
- native: the same-save set from start.sav on the compact build (57 runs, PASS, with the desktop build as
  `--ref-build --ref-moved desktop-compact`); the new game for 14 and 120 days with `again` and the desktop build;
  `--search`; the cross-load the other way; `ctest -R "heap|moved_words"`. prematch.sav and yeovil.sav (and so
  `--match`) are not on this machine: not run.
- browser (Chromium, the real engines built from this branch in the deploy's Docker image, JSPI and Asyncify):
  `web/test/memory-check.mjs` (England 14 days; England with changing rules 120 and 365 days; every league 60 and
  200 days; the Asyncify engine 14 days; `--host-full`; the old-layout engine for the pairs),
  `web/test/breadcrumb-check.mjs` with the desktop-made start.sav.
- the page: `npm test` (672 tests), `page-check.cjs` (179 checks), `i18n-check.mjs`.

**Needs the owner (replaces section 8 where they differ).**

1. (a), the check in a Worker: built. Off: `web/memcheck.js` `CHECK_IN_WORKER = false` (the check then runs in the
   page, with the new size).
2. (b), the browser's compact layout: built, the desktop untouched. **The question has changed.** Section 8 said the
   browser and the desktop part ways only for a game whose heap passes 256 MB. The checks show: a game of every
   league takes another course in the compact layout within its first two months (above), and a save of such a game
   made before the update goes on differently after it. England games did not change. Is that acceptable for the
   browser? Off: build the engines with `-DCM0102_COMPACT_LAYOUT=OFF` and set `memcheck.js` `ENGINE_NEED_PAGES` to
   `0x78000000 / PAGE` (the tests then want the old numbers back: `memcheck.test.js`, the 704 MB lines of
   `page-check.cjs` and `breadcrumb.test.js`).
   (b′), the desktop in step, would add: `RT_LAYOUT_COMPACT` 1 for every build (one line of `rt_layout.h`); the
   Unicorn reference runs moved with it (`tests/recomp/reference.py` and the bump heap of `load_driver.c` at
   0x70000000, `guards_driver.c`); every same-save comparison against an older build through `--ref-moved`; and for
   desktop players the same change of course in large games, from 0.8.1 to the next release. It would make the
   browser and the desktop equal again and let a desktop `RECOMP_GUARD` run play the browser's layout.
3. The zone: 256 MB kept (the 704 MB figure is with 256 MB). 64 MB: `rt_layout.h` `RT_ZONE_SIZE 0x04000000u`,
   `web.cmake` `CM0102_WEB_INITIAL_MEMORY 536870912`, `memcheck.js` `0x20000000 / PAGE`: 512 MB at the start. It moves
   the heap by 192 MB, so for large games it is one more change of course: decide it with point 2, not later.
4. New: the engine's own region is 240 MB and a game with changing rules holds 176 MB of it (above). Nothing grew it
   in a season, but what holds it is not found, and beyond 240 MB the game stops with a message. The other layout of
   section 6 (the engine's region above the game stack, 512 MB) removes the doubt and costs the start size: about
   1,216 MB instead of 704 (1,024 MB with a 64 MB zone). Which one?
5. New: the memory now grows with the game. A device that gives the 704 MB but not what a large game needs later is
   told in mid-game ("This browser does not give a page the 912 MB of memory that the engine needs"), where 0.8.1
   refused it at the start. The work since the last save is lost then.
6. For the desktop's tests: a desktop build's `RECOMP_GUARD` now guards the old browser range. The guard runs of
   `docs/TESTING.md` (the data sweep with all nations) say what the browser does only on a build with
   `-DCM0102_COMPACT_LAYOUT=ON`.

Not measured: Windows (Chrome's task manager for the tab, expected about 700 MB plus what the page holds) and a
32-bit device.

## How this was measured (for a rerun)

- The engine and the clean files: `files.json` of the main site lists them; `web/server.mjs` with `CM_GAME_DIR` and
  `CM_WEB_BUILD` serves them. The page driver (Playwright) wraps `WebAssembly.instantiate*` to keep the engine's
  memory and `WebAssembly.Memory` to see the loader's check memory. It sets `RECOMP_SCRIPT` through `Module.preRun`, as
  `web/test/breadcrumb-check.mjs` does, and counts non-zero 64 KB pages.
- Native: `cmake -DCM0102_EXE=… -DRECOMP_PYTHON=python3` on Linux (SDL2 from the system), the runs through
  `smoke_run.compare_runs` with `_env` and `_program`. The touched pages come from `/proc/<pid>/pagemap` over the 4 GB
  reservation.
- The scripts are not in the repository. They belong in phase 2 as tests, if the owner chooses (b).
