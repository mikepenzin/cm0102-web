# Review: claude/memory-reserve-build (the browser's compact layout of guest memory)

Reviewed: 1d7939c5 (base: claude/memory-reserve 3a70e8ba with main c5d5fd41 merged, 89ec362). Code: `rt_layout.h`, `rt.h`,
`rt_host.h`, `rt.c`, `kernel32.c`, `host/web.c` (`__wrap_sbrk`, `WEB_START`), `CMakeLists.txt`, `web/web.cmake`,
`web/memcheck.js`, `loader.js` `requirements`, `breadcrumb.js`, `smoke_run.py --ref-moved`. Doc: `docs/web-port/memory-reserve.md` §10.
Reviewed 2026-12-12 04:24 UTC.

Checks run here (no engine build, no game data and no saves in this container, so none of the game runs):
- `npm test`: 672 tests, 666 pass, 0 fail, 6 skipped. `memcheck.test.js` and `breadcrumb.test.js`: 28 tests, all pass.
- Fail-first of the agreement test: `RT_ZONE_SIZE` 64 MB in `rt_layout.h` alone, with `web.cmake` and `memcheck.js`
  unchanged, fails 2 tests in `memcheck.test.js`. So the three places really are tied together.
- `page-check.cjs`: 179 ok, exit 0. `I18N_STRICT=1 i18n-check.mjs`: all ok. CI run 48929255910 on 1d7939c5: success.

## C105: Owner point 4 is weighed on the base data set only; a large data set may not fit the engine's 240 MB

- Commit: 1d7939c5.
- Where: `src/recomp_rt/rt_layout.h:44-45` (`RT_HOST_FROM` 0x01000000, `RT_HOST_TO` 0x10000000).
  `src/recomp_rt/host/web.c:72-87` (`__wrap_sbrk` stops the game at `WEB_HOST_LIMIT`). Doc §10, "The engine's own
  region", and point 4.
- What goes wrong: the region where the browser engine keeps its own data and heap shrinks from 992 MB to 240 MB.
  The doc measures 176 MB in use, from the new game on, with changing rules. It says those pages hold "copies of the
  data set's tables (club and staff names)" and that "which code holds it is not found". Every measurement uses the
  game's own data set (about 74,000 players), whose mark stays the same across every league and a season. But the data
  sets players actually use are up to twice that size: 152,479 players for the 2025/26 set (`web/bigset.js:7-11`; its
  editor open was measured at 106 MB against 66 MB, and "the real files weigh more (their name tables)"). If the holder
  grows with the data set's tables, as the doc's own description suggests, a game on such a set needs about 300 MB or
  more there.
- Failure scenario: a player with the 2025/26 data set and changing rules (the season change) starts a new game, or
  loads their save, on the new engine. The engine's own heap passes 0x10000000, and the game stops with "the browser
  build's own heap is full". On 0.8.1 the same game ran, with 992 MB of room. That is something a player can no
  longer do (CLAUDE.md, the 7 December rule). It is not shown either way: no run with a large data set, and none with
  a save several seasons long.
- Severity: P2. The decision is open (point 4), but it is being asked on a measurement that leaves out the case most
  likely to break it.
- Suggested fix or test: before the owner chooses, run `web/test/memory-check.mjs`:
  - with the largest data set players use (or `test/fakes.mjs` `fakeDataSet` with 152,479 players and real-sized
    name tables), changing rules on: a new game, and 30 days;
  - with a save of three or more seasons.

  Report the engine's mark (`sbrk(0)`) in point 4 next to the 176 MB. If it passes about 200 MB, point 4's answer is
  the 512 MB region. Finding the holder (a heap profile of the engine's own malloc after a new game: `emmalloc`
  stats, or `--memoryprofiler`) would settle it for good.

### Fix agent answer

Measured, on `claude/memory-reserve-build` @ 97a1f49d (docs/web-port/memory-reserve.md, section 11). No code defect to
fix first, so no failing test: the numbers asked for, and one addition.

- The largest set players use: the Winter 2025 database of the site's public library (79 MB of files), played as a
  custom data set (`memory-check.mjs --data-set`, new), England, changing rules on, in Chromium with the real engine:
  the engine's own heap reaches 0x095C0000, **134 MB of the 240 MB**, at the new game and after 30 days. That is less
  than the game's own database with changing rules (176 MB, the same after 365 days and in a game of every league for
  60 and 200 days; Asyncify 177 MB). So the holder does not grow with the set's size in this run.
- Not run: a save of three or more seasons on that database (there is none on this machine, and no multi-season
  browser run fits a session), and every league on it. The holder is still not found: a native build's own heap
  peaks near 20 MB in the same new game, so it is the browser build's.
- Added so that the open part is seen in production: the memory breadcrumb carries the engine's own heap and its
  room (`host/web.c` `rt_web_host_top`, `rt_web_host_room`; `breadcrumb.js`; a unit test and `breadcrumb-check.mjs`
  with the real engine), so every stop report shows the margin. `__wrap_sbrk` stops the game with a message at the
  limit (`memory-check.mjs --host-full`).
- The room of reading (A) does not exist under (B) (C106). What (B) leaves: the gap between the zone and the heap,
  0x23000000 to 0x30000000 (208 MB; 400 MB with a 64 MB zone), which could hold the engine's own region instead of
  the 240 MB below the stack. Not built: it is the owner's point 4 (section 11).

## C106: Owner point 2 lacks the option the author's own shift table points to, and the run that would show it

- Commit: 1d7939c5 (doc §10, "Q152, the result", and point 2).
- What goes wrong: point 2 asks the owner to accept that a game of every league "takes another course" in the browser.
  It says "nothing says which is closer" and "the code that does it was not found". The doc's own table of heap
  positions, all in the compact build from allleagues.sav over 120 days, fits a simple rule:

  | Heap from | Result |
  |---|---|
  | +0 (0x24000000) | its own game |
  | +64 MB (0x28000000) | another game |
  | +320 MB (0x38000000) | another game |
  | +448 MB (0x40000000) | the same game as +960 |
  | +960 MB (0x60000000) | the same game as +448 |
  | +1,216 MB (0x70000000) | the desktop's game, byte for byte |

  The shifts that kept the game the same differ by 0x20000000 (2^29). Two readings fit every row, and they predict
  different fixes:
  - (A) **The game depends on which band of the top address bits its blocks lie in.** The bands are
    [2^29, 2^30), [2^30, 2^31) and from 2^31: for example a heap address doubled or added to another as a signed
    number, or the section-5 line at 0x80000000. +448 and +960 lie wholly in [2^30, 2^31). +1,216 crosses 0x80000000
    by day 120 (the desktop's heap passes 256 MB). Reading (A) needs the +64 run's heap to have passed 0x40000000 (a
    top of 384 MB) by day 120: the doc does not give that top.
  - (B) **The game depends on the address modulo 2^29** (its low 29 bits: a hash or table index taken from an
    address). +448 and +960 are 2^29 apart; every other pair is not.
- Failure scenario (for the decision): the owner is told the change of course cannot be avoided short of moving the
  desktop too. Under (A), a compact heap at 0x40000000 plays the desktop's game for every game whose desktop heap stays
  under 256 MB (the every-league divergence at day 60, heap 194 MB, included). It starts at about 1,152 MB, still far
  below 1,920 MB. The 0x23000000-0x40000000 gap could then also hold an engine region of about 450 MB (0x24000000 to 0x40000000, past the host function names), which answers C105 and
  point 4 together. Under (B), a heap at 0x30000000 (congruent to 0x70000000 mod 2^29) plays the desktop's game, at
  about 896 MB. Neither option is in point 2.
- Severity: P2. It is a decision document, but this is the decision the merge waits on.
- Suggested fix or test: two native runs from allleagues.sav in the compact build, with the desktop build as the
  reference (`--ref-moved`, regions given by hand for the shifted heap):
  1. `RECOMP_HEAP_START_MB=192` (heap at 0x30000000), 60 days. (A) predicts the same game as +0; (B) predicts the
     desktop's game.
  2. `RECOMP_HEAP_START_MB=32`, 60 days, against +0. (A) predicts the same game; (B) predicts another.

  Also give the heap tops at day 120 of the +0 and +64 runs. If either reading holds, add its layout to point 2 with
  its start size. If neither does, say so in point 2: then the "cannot be helped" wording is earned.

### Fix agent answer

Run, and the layout is rebuilt on it: `claude/memory-reserve-build` @ 97a1f49d, section 11 of the doc.

- The two runs (native, compact build, allleagues.sav, 60 days): `RECOMP_HEAP_START_MB=32` against +0: **another game**
  (153 files). `=192` (the heap at 0x30000000) against +0: another game; against +1,216 (0x70000000, which equals the
  desktop build byte for byte): **the same game**, 160,458 moved addresses and nothing else. So reading **(B)** holds
  and (A) does not: the game depends on the heap's addresses modulo 2^29.
- The heap tops (a new log line at the test save, `testrun.c`): 187 to 194 MB at day 60 in every run, and at day 120
  210 MB in both the +0 and the +64 run. So +64 never reached 0x40000000, and no run crossed 0x80000000: that line
  plays no part in these runs.
- Built as the branch's layout: `RT_HEAP_BASE` 0x30000000 (the desktop's less 1 GB), **896 MB at the start**.
  `rt_layout.h` asserts the multiple of 512 MB. The test that failed first: the every-league comparison itself, which
  failed on the 0x24000000 layout (162 files in the browser, 147 to 178 natively) and passes now: natively against the
  desktop build with the guard on, 60 days (160,458 moved addresses) and 120 days (186,906), nothing else; in the
  browser, the old-layout engine against the new one, 60 days: 190,892 moved addresses and one word of
  `staff history.tmp` that moved up by 1 GB where an address moves down (a number minus a heap address; the comparer
  was not widened and reports it; see section 11). The full same-save set, `--search`, the 120-day new game and the
  browser's England runs pass on this layout too.
- Point 2 is rewritten (section 11): the layout no longer changes the course of large games; 0x24000000 (704 MB,
  another course) stays as the other choice. What is still open there: a game whose heap passes 256 MB, where the
  desktop crosses 0x80000000 and the browser does not (section 5's line; no run here reaches it).
- The code in the original that makes the low 29 bits matter: not found. A first-difference trace between +0 and
  +32 (they part between day 14 and day 60) would find it; it is not needed for the layout any more.
- R1 (a one-byte divergence could pass the comparer): with a 1 GB shift only the top byte 0x70..0xEE less 0x40
  passes; the counts per run are in the doc, and the `again` runs are byte-equal. R2: agreed; the compact guard runs
  (120 days of every league) had no fault. R3: agreed, said in the README.

## The questions asked

**(1) The address dependence.** It is not found here: there is no build or data in this container to trace it. What is
ruled out, read in the code:
- the free-list heap (`heap.c`) keeps only relative order: its lists are sorted by address, joins go by neighbours, and
  the open hash at heap.c:69 is for bump mode only;
- the runtime's own sorts (`season_*` comparators: `by_key`, `rank_cmp`, `by_rank`, `by_rep`, `by_staff_year`) compare
  ids, ranks and reputations, not addresses across regions;
- `rt_readable`'s range is ruled out by the author's own +1,216 MB run, which matched the desktop byte for byte while
  every region but the heap stayed compact.

So the dependence is in the original's code, or in a runtime path that only runs in leagues outside England.
C106 gives the runs that narrow it to a rule. A first-difference trace between +0 and +448 (a state hash per day, then
per function on the first differing day) would then find the code.

**(2) The desktop is untouched.** Checked in the source:
- `rt_layout.h`'s desktop branch gives exactly main's numbers: `RT_HOST_FROM` 0x21000000, `RT_HOST_TO` 0x60000000,
  static block 0x60000000 (32 MB), zone 0x50000000 (256 MB), host functions 0x63000000, heap 0x70000000.
- `RT_HEAP_ARENA` and `RT_HEAP_SIZE` are unchanged, and the guard (`rt.c`) uses the same numbers.
- `CM0102_COMPACT_LAYOUT` is empty by default, so a native build gets no define and `RT_LAYOUT_COMPACT` 0.
- The runtime sources are compiled into `cm0102_recomp` itself (CMakeLists.txt:1047), so the define reaches them.
- No hard-coded copy of an old address is left in `src/` (`tools/recomp`, `web/*.js` and `web/*.mjs` grepped too). The
  only hits are `GlobalMemoryStatus`'s constant values (kernel32.c:240-243), which are not layout.

The author's byte-equal desktop save is consistent with all of this. I did not rerun it (no native build here).

**(3) Point 4:** C105.

**(4) Point 5, refusal mid-game.** For any game, the compact layout needs 1,216 MB less memory than 0.8.1 at the same
heap (0x24000000 against 0x70000000 for the same heap and slack). So no device that ran a game on 0.8.1 is refused
that game now. Only a device that was refused at the start before can now start, and be stopped later when its game
grows. That is a gain for those players, not a loss. The work since the last save is lost at that stop, as it was
for any stop. A possible later step: the Worker could also probe the largest memory the browser gives, so a game of
every league could be warned about at its start.

**(5) What a player can no longer see or do:**
- a game that needs more than 240 MB in the engine's own region (C105);
- a large game's later course, which changes for saves made before the update (point 2, already put to the owner).

Nothing else: no screen, option or text is removed, and the memory texts keep their keys.

## Remarks (not findings)

- R1: `moved_words` (`smoke_run.py`) accepts a differing byte when some word over it is a region address in the
  reference and that address plus the shift in this build. A genuine one-byte difference on the top byte of a word
  passes when the reference byte is in the region's range and the other byte is lower by exactly the shift's top byte
  (0x4C for the heap): about 1 in 500 per differing byte. A real divergence has hundreds of differing bytes, so it
  cannot hide, but a one- or two-byte divergence could. The count of moved words per file against the `again` run's
  count would catch it.
- R2: the engine's own heap now ends at 0x10000000, right below the game stack (0x10000000 to 0x11000000). A game stack
  that ran past its bottom would now write the engine's heap, where before it wrote unused memory. The original had a
  1 MB stack on Windows, so 16 MB is not reached. A compact `RECOMP_GUARD` run faults there.
- R3: `breadcrumb.js` `memoryStopLines` now flags every foreground stop on an iPhone or iPad once the engine exists:
  its memory is at least 704 MB from the start. Before, only a game that had grown past 1 GB was flagged. It only
  affects report text ("probably").
