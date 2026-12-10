# iPhone, Asyncify engine: a big save's load, and an engine fetch that failed (10 December 2026)

The evidence (orchestrator, the owner's iPhone, the preview e1f70350 with `?engine=asyncify`):
1. The start no longer loops. The last loop's report confirms the old killer: "phase vault restore … the vault's
   restore: 92 files, …" (report 1796917615654-9bswfq).
2. The game starts. A load of the owner's big save (468 MB) reloads the tab. The same phone and browser load saves of
   that size on the JSPI engine.
3. Report 1796917945312-eke1st: after the owner came back to the tab 318 s later, "The engine did not load: This
   browser cannot compile the engine: FetchEvent.respondWith received an error: Load failed".

Findings only; nothing is changed on this branch.

## 2. A big save's load on the Asyncify engine

### What is the same on both engines (read in the code)

- **The game opens the save to read it, not to write it.** The save's reads go through `host_open(…, O_RDONLY)`
  (src/recomp_rt/win/season.c:392, save_parts.c:188/373/422, save_part.c:109), and CreateFileA (files.c) opens the
  save read-only for a load. The two O_RDWR opens of the runtime are not a load:
  - history_trim.c:125 opens a club records history list, not a save;
  - save_part.c:68 adds a part while the game saves.

  So the vault never brings the whole save into the page's memory during a load (`openForGame` loads whole only for
  an open to write). It reads it in pieces of 4 MB and keeps the last 12 (48 MB). A single large read of the game
  briefly keeps every piece that read covers.
- **The vault's code is the same on both engines.** The page side of a load does the same work on both: the same
  hooks (open and read), the same pieces, the same Blob.
- **The game builds the same data in its heap.** The guest heap grows with what the save holds (the same C code, the
  same addresses), and the engine's memory grows with it: 1,792 MB below the heap, plus the heap, plus 64 MB of slack
  (host/web.c `ensure`). Most of the 1,792 MB below the heap is never written.

### What differs on the Asyncify engine

- **Larger code.** The Asyncify engine is 58 MB of WebAssembly against 53 MB for JSPI, and every function is larger:
  Asyncify adds the code that saves and restores its locals. WebKit's compiled code for it is larger too. A load runs
  a lot of the game's code for the first time, so WebKit's optimising tier compiles more of it then, and larger
  functions, while the heap grows. That is the most likely difference in memory, but it cannot be measured from here.
- **The unwinds.** Each wait (the save's Blob, a piece) unwinds the game's stack into Asyncify's 8 MB buffer and then
  rewinds it. That takes time, not memory: no file data is copied.
- **The engine's memory grows the same way** (`emscripten_resize_heap`). If WebKit grows a memory by copying it
  (where it could not reserve the address space up front), every grow during the load holds the old and the new
  memory for a moment. JSPI would do the same, unless WebKit gives the two engines' memories a different mode; nothing
  in the page decides that.

### Estimated peak during the load (what iOS counts, not the address space)

| | JSPI | Asyncify |
|---|---|---|
| The guest heap with the save's data (about its size) | ~450–550 MB | the same |
| The host's data, stack and malloc heap | tens of MB | the same, plus Asyncify's 8 MB buffer |
| The compiled engine (module bytes kept, machine code) | ~150–300 MB | more (larger code; more optimised during the load) |
| The vault's pieces, the page's JavaScript | ~50–150 MB | the same |
| **Total** | **~0.7–1.0 GB** | **~0.8–1.2 GB** |

The engine's memory at the end (the address space) is about 1,792 + 550 + 64, roughly 2.4 GB on both. If WebKit copies
on grow, each grow during the load briefly needs up to twice that on either engine.

So the Asyncify load is probably just over what the phone gives the tab, and JSPI just under it. The numbers above
cannot say which part tips it.

### The breadcrumb for "loading a save" already exists

breadcrumb.js has the phase **loading save**. While the game says "Loading game data" or "Processing", and the page saw
a save opened to be read, every 5 s and at each change of phase the mark keeps:
- the size of the save (no name);
- the engine's memory;
- the guest heap's high-water.

The page's log says "loading a save of N MB". The report of a stop then has "page: memory at the last breadcrumb
(loading save, …): engine memory …, guest heap high-water …, save loaded …". Report 1796917945312-eke1st or the one of
the reload should already hold that line for this load, and it gives the guest heap reached before the stop.

### What would bring it under (for the owner's go)

1. **Measure first (page code, small).** At the end of a load ("Loading game data took …"), one log line with the
   engine's memory and the guest heap's high-water. Then the owner loads the same 468 MB save on JSPI, and the two
   numbers compare with the Asyncify stop's breadcrumb.
2. **If the grows are the problem (engine flag, rebuild, same-save check):**
   - `-sINITIAL_MEMORY` near the memory a big game needs (about 2.4 GB) on the Asyncify build only, so the memory never
     grows during a load;
   - or a larger `WEB_SLACK`, for fewer grows.
   Neither changes a guest address.
3. **If it is the compiled code:** nothing small. The Asyncify engine is the larger one by its nature. iOS 27 has JSPI
   in every browser, so an iPhone on iOS 27 is better on the JSPI engine, and `?engine=asyncify` stays a test switch
   there.

## 3. "FetchEvent.respondWith received an error: Load failed"

- The service worker (web/sw.js) answers an engine file (`/engine/…?v=`) from its kept copy first, else from the network
  (`keptFirst`). It already falls back to the network. The error is the network fetch itself failing: iOS right after
  the tab came back, with no kept copy to answer.
- Why there was no kept copy: `primeOffline` (web/loader.js) keeps only the engine of the visit that ran last, and
  removes the other engine's files from the kept copy. A JSPI visit then an Asyncify one (or the other way round) finds
  its engine gone and fetches 58 MB again.
- The page then said "cannot compile", which is wrong. `engineFailed` (loader.js) takes every failure of the instantiate
  for a compile failure, apart from a refused memory. A failed fetch is a TypeError ("Load failed", "Failed to fetch",
  "NetworkError …"); a compile failure is a `WebAssembly.CompileError` or `LinkError`.

Smallest fixes (page code, for the owner's go):
1. **The right words.** In `engineFailed`, a failure that is not a CompileError, LinkError or refused memory gets "The
   engine did not load" / "The server did not give {file}." Both texts are already in the ten tables.
2. **One more try.** On such a failure, the page asks for the engine again after 2 s, once, before the box. The engine's
   script already loads this way (`load(2)`). Emscripten waits for `receive`, so a later instantiate is fine.
3. Optional: `primeOffline` keeps both engines' files once each has run. That costs up to 111 MB of the kept copy on a
   device that runs both.

Built on this branch (the owner's go, 10 December 2026): fixes 1 and 2 of part 3, and the memory line of part 2 (point 1).
