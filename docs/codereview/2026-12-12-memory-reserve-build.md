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

### Reviewer verdict (2026-12-12 06:38 UTC): Fixed

Checked at 97a1f49d. The measurement asked for is in the doc's section 11 and in point 4:
- the largest set players use, the Winter 2025 database (79 MB), with changing rules on: the engine's own heap
  reaches 134 MB at the new game and after 30 days;
- that is below the game's own database (176 MB), so in that run the holder does not grow with the set.

New since the finding: the memory breadcrumb carries `hostTop` and `hostRoom` (`host/web.c` `rt_web_host_top` and
`rt_web_host_room`, `breadcrumb.js` `memoryCrumb` and `memoryParts`), so a player's stop report shows the margin.
`breadcrumb.test.js` passes here.

I did not rerun the browser measurement: there is no engine or data set in this container. A multi-season save and
every league on a large set are still not run. The doc says so, the breadcrumb will show it in the preview, and
`__wrap_sbrk` stops with a message rather than corrupting memory. Point 4 (the 208 MB gap between the zone and the
heap as a larger region) stays the owner's.

Checks on 97a1f49d:
- `npm test`: 673 tests, 667 pass, 0 fail, 6 skipped.
- `memcheck.test.js` and `breadcrumb.test.js`: 29/29.
- CI run 48941855956: success (unit tests and all five browser groups, the page check included).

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

### Reviewer verdict (2026-12-12 06:38 UTC): Fixed

Checked at 97a1f49d.
- `rt_layout.h`: `RT_HEAP_BASE` is 0x30000000.
- `web.cmake`: `-sINITIAL_MEMORY` is 939524096 (896 MB). `memcheck.js`: 0x38000000 / PAGE. `smoke_run.py`
  `LAYOUT_SHIFTS` is updated, and the arena ends at 0xAF000000, below the standard handles.
- The new static asserts hold: the regions don't overlap, each moves by a multiple of 16 MB, the heap moves by a
  multiple of 512 MB, and `main.c`'s stack numbers equal the layout's. A test file compiles with
  `RT_LAYOUT_COMPACT` 1 and 0 (gcc `-fsyntax-only`).
- Fail-first: the old base 0x24000000 stops the build with "the heap moves by an amount that is no multiple of 512 MB".
- `moved_words_check.py`: all ok.

The author's runs (doc §11) decide between the two readings:
- +192 MB against +1,216 MB: the same game, 160,458 moved addresses, nothing else;
- +32 MB against +0: another game;
- the heap tops: 187 to 210 MB, so no run crossed 0x80000000 and +64 never reached 0x40000000.

So (B) holds and (A) does not. The every-league comparisons then pass:
- natively with the guard on: 60 and 120 days;
- in the browser: 60 days, with the one `staff history.tmp` word (below).

I did not rerun the game runs: there is no native build or data here.

On the one word of `staff history.tmp` (the orchestrator's question): 0x8C9C0001 in the old layout and 0xCC9C0001 in
the new. Read as a 32-bit number, each is the negation of a heap address of its own layout:
- -0x8C9C0001 = 0x7363FFFF, inside the desktop heap of that day (0x70000000 to about 0x7C200000);
- -0xCC9C0001 = 0x3363FFFF, the same address less 1 GB.

So it is "0 minus an address" (or 0x0001 beside the high half of -0x73640000), a value derived from an address. It
differs only by 2^30, which is 0 modulo 2^29: by the rule the branch now relies on, the game cannot tell the two apart.
The days after it stayed the same game. I judge it benign: of the same kind as the stale address words that section 5
found the loader carries over unread.

If the browser check is to run green, `moved_words` could count a "negated moved address" (the reference word's
negation in a region, and this build's word's negation equal to that plus the shift) as a kind of its own, reported
apart. Not required for the merge.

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

# Re-review at 97a1f49d (2026-12-12 06:38 UTC)

Commits since 1d7939c5:
- 661b227: overlap asserts and the breadcrumb fields;
- bdd002d: the test aids (the heap-top line in `testrun.c`, `memory-check.mjs --data-set`);
- da86137, 97de700 and 97a1f49: the heap at 0x30000000 and the docs;
- the research scripts in `tools/research/memory-reserve/`.

Code read: `rt_layout.h`, `heap.c`, `main.c`, `testrun.c`, `host/web.c`, `web.cmake`, `memcheck.js`, `breadcrumb.js`,
`smoke_run.py` and `moved_words_check.py`. Checks: listed under the verdicts above, plus CI 48941855956: success.

## C107: Owner point 2 says the change of course is gone, but a session past 256 MB still parts from 0.8.1's browser too

- Commit: 97a1f49d (doc §11, "Needs the owner, as it stands now", point 2).
- What goes wrong: point 2 says "The question of section 10, point 2 (large games changing course) is gone with this
  layout". It then names the remaining case only against the desktop: "Such a game ... may still part from the
  desktop there". But the browser of 0.8.1 had the desktop's layout (heap at 0x70000000). So a browser game of 0.8.1
  whose heap passes 256 MB also crossed 0x80000000, and the new engine (heap at 0x30000000) does not.

  Section 5 shows the crossing alone changes the game. In the base game, shifts of +64, +128 and −128 MB kept it the
  same; +200 and +256 MB, which cross, changed it within 14 days. Under rule (B) those base-game shifts would not
  matter, so the crossing is a separate effect from (B), and the 1 GB shift does not cancel it.
- Failure scenario: a player continues an every-league game from a 0.8.1 browser save after the update. The doc
  measured 354 MB of heap at 200 days from a new game, and 408 MB after a season. Once their session's heap passes
  256 MB, 0.8.1 would have crossed 0x80000000 and the new engine does not. From there their game takes another course
  than it would have on 0.8.1, the same kind of change the original point 2 put to the owner (and C104's
  existing-save sentence). It applies only to long sessions: a loaded every-league save started near 190 MB and
  reached 210 MB in 120 days.
- Severity: P3 (the wording of an owner question; no code defect).
- Suggested fix: in point 2, say plainly that a browser game whose heap passes 256 MB in one session plays on
  differently from 0.8.1 and from the desktop, and that it is the browser that now matches the original. cm0102.exe
  is not large-address aware, so the original never had an address at or above 0x80000000 (section 5). If the owner
  wants the size of it, one native run shows it: an every-league new game, desktop against compact, 200 days, which
  should part after the heap passes 256 MB.

### Fix agent answer

Fixed, wording only (no test: a decision text): `claude/memory-reserve-build` @ 53ce466e.

- Section 11, point 2 now says it plainly: the layout keeps the same game while the heap stays below 256 MB; a
  browser game whose heap passes 256 MB plays on differently from then, both from the desktop and from what the
  browser of 0.8.1 would have played (both cross 0x80000000 there, the new engine does not); that this is a
  separate effect from the 512 MB rule; whom it reaches (a long game of every league, with the measured heaps); and
  that the browser is then the side that matches the original, because cm0102.exe is not large-address aware. It
  names the one native run that would show its size, which is not run.
- The doc's summary and `web/README.md` ("The engine's memory") say the same, where they said "large games included".
- The optional point: `smoke_run.py` `moved_words` counts a word that moved by the heap's shift the other way as its
  own kind ("a number less a heap address"), at most 4 in a save, more fail; `moved_words_check.py` has its cases.
  The browser's every-league pair now reads: 190,892 moved heap addresses, 1 of that kind, nothing else.

## The questions of the re-review

**(1) The `staff history.tmp` word:** benign. See the C106 verdict.

**(2) The brief's items not done:**
- `test_crashguards.py`: not needed for this change. Every guard in `tools/recomp/crashguards.py` is a NULL test or,
  for 0x409E25, a vtable compare (0x96d0f0). None reads the layout or `rt_readable`. The test runs its own Unicorn
  work area through `guards_driver.c`, so the browser's layout cannot change what it checks. The stray-access risk it
  was meant to probe is covered by the compact `RECOMP_GUARD=1` every-league runs (60 and 120 days, no guard line).
- `same_save_views.py` (tactics, match tactics, options), the smoke pictures, and prematch.sav and yeovil.sav (so
  `--match`): not run, because those saves are not on the author's machine. A screen draws the game's state, so if
  the game is the same these follow. The every-league runs also play every AI match through the match engine. What
  stays untested is the human's live match: the match screen and its tactics changes, where the game reads its
  state in other orders. Rule (B) is inferred from the every-league path only, and a code path that tests bit 30
  (the only bit a 1 GB shift changes) would not be caught by it. My recommendation: these runs do not block the merge
  to the admin preview, but they should pass before `--promote`. Run `smoke_run.py --match` and the
  `same_save_views` checks with the compact build against the desktop build (`--ref-moved`) on a machine that has
  the saves. CLAUDE.md already sends an engine change to the preview first.

**(3) The 256 MB point:** C107. The case is real, and it reaches 0.8.1's browser saves too, not only the desktop.
Measuring it is optional: the browser is the side that matches the original.

**What a player can no longer see or do:** nothing new at this head. The start is 896 MB instead of 704; no text,
screen or option changes. A device that gave 704 MB but not 896 MB would be refused at the start, but 0.8.1 asked for
1,856 MB, so no such device ran the game before either.

### Reviewer verdict (2026-12-12 06:41 UTC): Fixed

Checked at 53ce466e (`docs/web-port/memory-reserve.md` summary and section 11, point 2; `web/README.md`, "The engine's
memory"). Point 2 now says what C107 asked for:
- the same game only while the heap stays below 256 MB;
- past that, another course than both the desktop and 0.8.1's browser (both cross 0x80000000, the new engine does not);
- that this is separate from the 512 MB rule;
- whom it reaches, with the measured heaps;
- that the browser is then the side that matches the original;
- the one native run that would show the size of it, not run.

The comparer change (`smoke_run.py` `moved_words`, the "a number less a heap address" kind, at most `NEGATED_MAX` 4
in a save):
- `moved_words_check.py`: all ok here.
- The observed word passes as the new kind (0x8C9C0001 to 0xCC9C0001). A second changed byte beside it is still a
  difference. The count is summed over the save's files before the cap applies (`moved_compare`).

R4 (not a finding): the new kind has no range test. Any word whose only change is its top byte raised by 0x40 counts as
one. In a probe, `0x00000020` to `0x40000020` (a plain number) passed, and so did a single packed byte changed from 0x10
to 0x50. So a real divergence of one to four such bytes would pass, while a larger one still fails on its other bytes.
A cheap tightening that the observed word meets: also require that the negated reference word, `(-ref) & 0xffffffff`,
lie in the reference's heap region. For the observed word, -0x8C9C0001 = 0x7363FFFF, which is in the heap. Not
required for the merge.

All findings on this branch (C105, C106, C107) are now Fixed. Still open as recommendations, not findings: the
live-match and screen checks (`--match`, `same_save_views`) before `--promote`, and the owner's points 1 to 6 of
section 11.
