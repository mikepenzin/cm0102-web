# Can an iPhone's engine take less memory? (9 December 2026)

The question (orchestrator, branch `claude/iphone-download`): iPhones on the Asyncify engine stop while a new game is
made ("Creating Shortlists", "Initialising Leagues") with the engine's memory at 1,920 MB and only about 105 MB of guest
heap used: iOS closes the tab (jetsam). Can the engine's first memory, or its reserve, be smaller on iOS without changing
the game? Findings only: nothing of the engine is changed on this branch.

## Why the engine's memory is 1,856 MB and more

- A guest address is a memory address in the browser (`src/recomp_rt/host/web.c`, header comment and `rt_web_memory`:
  `g_mem` is 0). WebAssembly (wasm32) has one memory with no holes, so the memory reaches as high as the highest guest
  address the game uses.
- The fixed regions of the guest (`src/recomp_rt/rt_host.h`, `host/web.c`): the PE image from 0x400000, the game stack at
  0x10000000 (`win/main.c` `GAME_STACK_BASE`), the browser build's own data from 0x21000000 (`-sGLOBAL_BASE`,
  `web/web.cmake`), the player search's zone at 0x50000000 (`RT_ZONE_BASE`, 256 MB, `heap.c`), the static block at
  0x60000000 (`win/kernel32.c`) and the heap from 0x70000000 (`RT_HEAP_BASE`).
- `rt_web_memory` grows the memory to `RT_HEAP_BASE + WEB_SLACK` (0x70000000 + 64 MB = 1,856 MB) before the game
  starts, and `rt_web_heap_top` (`ensure`) grows it again to the heap's top + 64 MB each time the heap passes it. So
  1,920 MB is the floor of 1,792 MB plus the heap plus the slack. `-sINITIAL_MEMORY=768 MB` only says where the memory
  starts before that first grow.

So no setting of the page or of the build can bring the memory under 1,792 MB + heap while the guest's addresses stay
where they are on the desktop.

## What would make it smaller, and what it costs

1. **Move the heap (and the static block, the zone) lower, or put an offset between guest and memory addresses.** Every
   block of the game would sit at another address than on the desktop. `host/web.c` says rule Q152 (same save, same
   game) depends on blocks sitting where they sit; anything that orders or hashes by pointer could choose differently.
   That is a change to the game's engine, needs the full same-save check and the owner's yes. Not proposed now.
2. **A smaller `WEB_SLACK` (64 MB).** At most 48 MB less address space, and more grows. Not worth a rebuild.
3. **`-sINITIAL_MEMORY` of 1,856 MB on the Asyncify build** (the opposite direction). The guest's addresses stay the same;
   the memory then never grows from 768 MB to 1,856 MB at the start. If WebKit grows a memory by copying it into a new
   one (where it cannot reserve the 4 GB of address space in advance), the grow at the start holds both, 768 MB and
   1,856 MB, for a moment. Unverified: it needs a measurement on a real iPhone, and it is an engine rebuild (a build flag
   only, no game code), so the same-save check would still run.

## What the 1,920 MB probably is not

The engine's memory is mostly address space nobody wrote: the gaps between the regions above stay zero pages. iOS counts
the memory a process has written (its footprint), not what it reserved, unless WebKit writes or copies the whole memory
when it grows it (point 3). With ~105 MB of guest heap, the written part of the engine's memory is the heap, the PE
image, the stack, the zone (the player search) and the host's own data: a few hundred MB, not 1,920. The rest of the
tab's memory that iOS counts is elsewhere:

- the compiled engine: the 58 MB Asyncify engine compiled by WebKit (and, before this branch, compiled twice: the trial
  compile while the files came, `engineCompiles`, then the engine itself);
- the page's JavaScript heap: the Asyncify engine has no saves vault, so the user folder's saves and data sets are in
  memory (web/README.md, Other browsers), and the small game files (1.8 MB);
- the start's `requirements()` check makes a WebAssembly memory of 768 MB and grows it to 1,856 MB, then drops it; the
  browser frees it when its collector runs, which may be after the engine has made its own. On an iPhone that is a
  second 1,856 MB memory for a while. A cheaper check on iPhones (a smaller grow, or none, with the engine's own error
  when the memory is refused) would be a change of what the start checks, so it is listed here, not made.

## What this branch adds to find out

The download breadcrumb (web/README.md, "The page around the game") now says where the start was when a tab stopped
before the game ran: the phase (download, engine load, files install, user folder, engine main), the bytes, the files in
flight, the connections and the trial compile. With the WebKit cuts (two connections, language.ldb alone, no trial
compile on an iPhone or iPad) the next reports from iPhones say whether the stops move or stay.

## Proposed next steps (for the orchestrator and the owner)

1. Ship this branch to the preview and read the owner's next stop report: the phase of the stop.
2. If stops stay at "engine load" or later on the Asyncify engine: try point 3 (INITIAL_MEMORY 1,856 MB on the Asyncify
   build only) on the preview, with the same-save check, and/or the cheaper `requirements()` check on iPhones.
3. Moving the guest's regions (point 1) only with the owner's yes and the full same-save check.

Done 10 December 2026 (branch `claude/iphone-light-check`): step 2's lighter check on iPhones and iPads.
