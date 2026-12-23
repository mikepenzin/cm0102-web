# Coppa Italia, places with no club of last season: claude/ita-cup-start 62423279

Reviewed 23 December 2026, 62423279 against its base, main 0912b5d2.

**Verdict: ready to merge. No finding.** The author's sweep of all data sets and start years was not in when this was written.

## Read

`season_cup_sizes_ita_cup_short` runs in every game, also with changing rules off, so what matters is that it counts as
ItaCup::select_entrants 0x63faf0 does. It does:

- the clubs of Italy (+0x53) in the same range of the club table;
- last season in Serie B with a place below 3 (0x63fdf0, signed), or in Serie A with 9 to 14 (0x63fe28 to 0x63fe30), then Serie A
  below 9 (0x63feb0): together Serie A below 15, as written;
- the first 32 places are always filled (the loop from 0x63fcb9 goes on until it has 32).

With 16 such clubs or more it writes nothing. With fewer, the places after the real ones hold whatever the memory held
(the block of 0x63fb1b is not cleared), and each gets a club that is not in the list yet, so none comes in twice.
It stands before `season_cup_sizes_ita_cup`, which then finds a full list.

## What was run

New games with all nations on the native engine, stopped at the first error box:

| Data and start | main 0912b5d2 | Branch |
| --- | --- | --- |
| September 2010 in 2005, changing rules on | comp_stats 1664 | made, 1 place filled; then played to day 238 of 2005 |
| December 2025 in 2018, changing rules on | comp_stats 1664 | made, 1 place filled; then played to day 236 of 2018 |
| both with changing rules off | not run | made, 1 place filled |
| 2026 in 2018, 2012 in 2005, 2023 in 2017, 2020 in 2005, 2017 in 2010 | not run | made, no place was empty |
| each in its own season: base 2001, 2005, 2010, 2014, 2017, 2020, 2021, 2023, 2025, 2026 | not run | made, no place was empty |

So in a career on data of its own season the new code only reads. `season_cup_west_test` passes. What can a player no longer
see or do? Nothing found.

## Not tested

A season change after a repaired start; the browser build. No CI checks showed on this head.
