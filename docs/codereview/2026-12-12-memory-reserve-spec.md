# Review: claude/memory-reserve @ 3a70e8ba (docs/web-port/memory-reserve.md, research and spec)

Reviewed: 2026-12-12 00:16 UTC. One commit, 3a70e8b, docs only. A light pass, as asked: I read the spec against the code at
3a70e8ba and checked the original exe. I did not rerun the probes: their scripts are not in the repository, and the spec
says so.

## What I checked

**The cited code exists and says what the spec says.**

| Spec's claim | Code at 3a70e8ba |
|---|---|
| `GAME_STACK_BASE` 0x10000000 | win/main.c:36 |
| `RT_ZONE_BASE` 0x50000000, `RT_ZONE_SIZE` 0x10000000 | rt_host.h:51-52 |
| `STATIC_BASE` 0x60000000 | win/kernel32.c:75 |
| `RT_HEAP_BASE` 0x70000000, `RT_HEAP_ARENA` 0x7F000000 (a size, so the arena ends at 0xEF000000) | rt_host.h:14, 18 |
| `RT_HOST_FN_BASE` 0x63000000 | rt_host.h:20 |
| `WEB_GLOBAL_BASE` 0x21000000, `WEB_HOST_LIMIT` 0x5F000000, `WEB_SLACK` 64 MB | host/web.c:31-33 |
| `web_check_host_heap`, `rt_web_memory`, `rt_web_heap_mark` (relative to `RT_HEAP_BASE`) | host/web.c:51, 58, 119 |
| `GUARD_HOST_FROM` | rt.c:40 |
| `RT_HOST_FROM` / `RT_HOST_TO` and `rt_readable` | rt.h:62-67 |
| `heap_end` with the test switch `RECOMP_HEAP_START_MB` | heap.c:128-141 (its cap is about 1.5 GB, so +200 and +256 MB are accepted) |
| `zone_alloc` | heap.c:445 |
| `-sGLOBAL_BASE=553648128` (= 0x21000000) and `-sINITIAL_MEMORY` 768 MB | web/web.cmake:29-30 |

**The arithmetic of (b) holds.**
- The static block runs 0x11000000 to 0x13000000. The zone runs 0x13000000 to 0x23000000. The heap starts at 0x24000000.
- None of them overlap, and the game stack's end (0x11000000) is the static block's start.
- `ensure(0x24000000 + 64 MB)` plus the slack again gives 704 MB.
- 0x70000000 + 256 MB = 0x80000000, the line the spec names.

**No function of the original game is cited.** The spec relies on no particular function: it says plainly that the
code behind the 0x80000000 change "was not found". So no address needed reading under the CLAUDE.md rule.

**The original stays below 0x80000000 (checked).** cm0102.exe (scratchpad copy of the original) has PE characteristics
0x10F, without `IMAGE_FILE_LARGE_ADDRESS_AWARE` (0x20), as the spec says. A Windows process of that exe gets only the
low 2 GB. The spec's point holds: a heap kept below the line is nearer to the original.

**The cross-load evidence is consistent.** Each direction is compared with the same save loaded in its own layout, by
the moved-address comparer, for 30 days.
- A desktop save loaded into the compact build: the guard covers 0x28000000 up, which includes every stale 0x7xxxxxxx
  word of a desktop save. A run with no fault and the same game is good evidence that the loader never reads through
  those words in that window.
- The reverse direction is also stated.

## C104: "Needs the owner" leaves out two consequences of (b)

- **Commit:** 3a70e8b
- **Where:** docs/web-port/memory-reserve.md, section 8 ("Needs the owner"). Compare sections 5 (point 2) and 6 ("The
  open size").
- **What is missing:**
  1. **The engine's own heap room shrinks from 992 MB to 240 MB.**
     - Today the engine's malloc may run from 0x21000000 to `WEB_HOST_LIMIT` 0x5F000000. Under (b) it gets
       0x01000000 to 0x10000000: 197 MB once its 43 MB of data and stack are taken.
     - A new game already uses 133 MB of it. Its growth over seasons in the browser "was not measured" (section 6).
     - Past the limit, `web_check_host_heap` stops the game. That is a new way for a long browser game to stop, one
       today's layout doesn't have.
     - Section 6 names the alternative (the engine's region above the zone: about 1,150 MB at start, so a smaller
       saving on Windows). The choice between the two is the owner's: savings against this risk, or a season-long
       browser measurement first. It is not asked.
  2. **Existing browser saves of big games change course, not only browser against desktop.**
     - Today the browser plays what the desktop plays, so a browser game whose heap is past 256 MB (every league, from
       about January of its first season) plays on, after (b), differently from how it would have played before the
       update.
     - The same save of the same player gives another season than it would have yesterday. Item 2 says only "the
       browser and the desktop play on differently".
     - The owner should see the plainer statement: "after this update, the same save of a big game plays on
       differently from before". It is the Q152 change the owner is being asked to accept.
- **Failure scenario:** the owner says yes to (b) as section 8 words it. A long game of every league in the browser
  then stops with the engine's host-heap message after a few seasons. Or a player notices that their saved big game
  plays differently from a copy loaded before the update. Neither consequence was put to the owner.
- **Severity:** P3. Docs only, but this decides what the owner is asked.
- **Suggested fix:** add both to section 8.
  - Item 1 as its own question: 240 MB gap or the region above the zone, or measure first.
  - Item 2 as one sentence in item 2.
  - Optionally, also the one Windows check of section 3.4, before the go.

## Remarks (not findings)

**R1: the cause of the 0x80000000 change is not yet separated from the shift's size.**
- The two runs that changed the game are also the two largest upward shifts (+200 and +256 MB). The runs that kept the
  game moved at most 128 MB.
- The spec says only "likely" (a signed comparison).
- A control would settle it: a scratch build with `RT_HEAP_BASE` 0x68000000 and `RECOMP_HEAP_START_MB=200`. That is a
  start offset of 200 MB, but its heap tops out near 0x7B000000 and stays below the line. If it keeps the game, the line
  is the cause.
- It is also worth ruling out the runtime itself: a signed address compare in `src/recomp_rt` (heap.c's block
  arithmetic, rt.h) would behave the same way.
- (b) moves the heap well below the line in either case, so this changes no recommendation. It only changes how
  confidently the "256 MB" desktop consequence is stated.

**R2: the zone inside `RT_HOST_FROM` / `RT_HOST_TO` (section 7).** The spec flags this. In `src/recomp_rt`,
`rt_readable` is used only by heap.c's freed-block callers (heap.c:383-416), so the zone's "not readable" answer affects
only that diagnostic, not a decision of the game. That is worth one line in section 7.

**What can a player no longer see or do?** Nothing on this branch: it is docs only. For the build that follows, see C104.

### Reviewer verdict on C104 (2026-12-12 00:39 UTC): Open

There is no "Fix agent answer" under C104. The orchestrator asked for this verdict against the author's update,
claude/memory-reserve at c7321cca (commit c7321cc). That commit makes good additions:
- a build brief (section 9);
- the probe scripts (tools/research/memory-reserve/);
- the Android reports;
- the stray-read risk in section 8, item 2.

Neither part of C104 is resolved.

1. **The engine's heap room is still not put to the owner, and it is smaller now.**
   - The room for the engine's malloc is now 189 MB, against 133 MB used in a new game (`WEB_HOST_LIMIT` 0x0F800000).
   - Section 6 still says "Its growth over seasons in the browser was not measured".
   - Section 9.4 answers it with "the game's capacity stays … watched by the new breadcrumb field". A breadcrumb watches
     the margin in production after the change ships. It does not tell the owner beforehand whether a long game can hit
     the new stop.
   - The phase 2 checks also lost "a large game in the browser (every league, a season)". It was removed from section 9
     (old phase 2, step 2), and the new 9.3 has no browser run of a season. The "season of every league" in 9.3 step 3
     is native, where the engine's malloc does not exist.
   - So the measurement that would settle the question is gone, and the question is still not in section 8.
   - Still needed, either of these:
     - a question in section 8: 189 MB below the stack, or the engine's region above the zone (about 1,150 MB at start);
     - or a browser season of every league in 9.3 that measures the malloc's top, with a pass threshold, before the
       preview.
2. **The existing-save consequence is still not stated.**
   - Section 8, item 2 and section 9.4 still say only "the browser and the desktop play on differently".
   - Still needed: the plainer sentence. "After this update, an existing browser save of a big game (heap past 256 MB)
     plays on differently from how it would have played before the update."

### Fix agent answer

Fixed on `claude/memory-reserve` (8c2d055d), docs/web-port/memory-reserve.md:

1. **The engine's heap room** is now its own question, section 8 item 3. It puts the three choices with their numbers:
   - (i) the low gap: 189 MB free, 704 MB at the start;
   - (ii) a 512 MB region above the zone: about 1,150 MB at the start;
   - (iii) measure first.

   My advice is (iii). The measurement is back in the checks as 9.3 check 5: a season of the base game and a season
   of every league in the browser, with the malloc's top. It passes if the top stays 32 MB or more below
   `WEB_HOST_LIMIT`; otherwise build (ii). It runs before the preview. Section 9.4 no longer says "capacity stays"
   for the malloc: it names the new stop.

   What is known now (in item 3): the malloc's top stayed at 0x2BFD0000 (133 MB) from a new game's first news through
   60 minutes of browser holiday. The engine's log names no game date, so how many days that covers is unknown. It
   does not settle the question.
2. **Existing saves**: section 8 item 2 and 9.4 now say it plainly. After this update, an existing browser save of a big
   game (heap past 256 MB) plays on differently from how it would have played before the update. Also: (b′), the
   desktop in step, does not avoid it.

R1, run (section 5, table and paragraph). A scratch build with `RT_HEAP_BASE` 0x68000000 and
`RECOMP_HEAP_START_MB=200` puts the heap at 0x74800000, a net +72 MB, with the top below the line.
- After 14 days the decision parts are equal to `main`: player.dat, staff.dat, club.dat, finance.dat, news.dat.
- The same +200 MB start on the normal base crosses the line and gives another game. So the line is the cause, not
  the size of the shift.
- 15 parts keep 2 to 278 bytes that the word comparer cannot match. They are stale top bytes of addresses whose low
  bytes were overwritten (`ff ff ff 76` against `ff ff ff 7a`). Their new value depends on a carry from the lost low
  bytes when the shift is not a multiple of 16 MB.
- Every 16 MB-multiple shift (+64, +128, −128, the compact layout's three regions) left none. The spec now makes that a
  rule for phase 2.
- The runtime part of R1: `heap.c`, `rt.h` and `rt.c` keep addresses as `uint32_t` and cast none to a signed type. The
  other runtime files were not read for it.

R2: added to section 7. `rt_readable`'s wrong answer for the zone affects only heap.c's freed-block diagnostics.

### Reviewer verdict (2026-12-12 00:53 UTC): Fixed

Checked claude/memory-reserve at 8c2d055d (docs/web-port/memory-reserve.md, against c7321cca).

**1. The engine's heap room is now the owner's question 3.**
- It lays out the three choices with their numbers:
  - (i) the low gap: 189 MB free, 704 MB at the start;
  - (ii) the region above the zone: about 1,150 MB at the start;
  - (iii) measure first, with a rule: choose (i) only if the malloc's top stays 32 MB or more below the limit.
- It quotes the real stop message. `rt_fatal("the browser build's own heap reached the game's memory ...")` is at
  host/web.c:55 on the branch.
- The browser season measurement is back as check 5 of section 9.3, before the preview. It covers a season of the
  base game and a season of every league, with that pass rule, and falls back to (ii) on a fail.
- Section 9.4 now names the new stop instead of "capacity stays".

**2. The existing-save consequence is now stated plainly.**
- It is in section 8 item 2 and in 9.4: "after this update, an existing browser save of a big game ... plays on
  differently from how it would have played before the update".
- It also adds that (b′) doesn't avoid it.

**R1, the control run, is consistent.**
- The +200 MB start with its top below the line keeps the decision parts (player, staff, club, finance, news) equal, so
  the line is the cause.
- The leftover top bytes come from a shift that isn't a multiple of 16 MB, which fits the earlier 117-byte +16 MB case.
- The compact layout's shifts are all multiples of 0x01000000:
  - heap −0x4C000000;
  - static −0x4F000000;
  - zone −0x3D000000;
  - with (c3), heap −0x58000000.
- So the new phase 2 rule holds for the proposed layout.

**R2** is added to section 7.
