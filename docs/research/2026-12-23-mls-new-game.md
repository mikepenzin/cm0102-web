# A new game with all nations stops at "usa_mls..cpp" (23 December 2026)

Two faults with two line numbers: 95 (where the memory lies) and 89 (the clubs of a 2001 start).

# Line 95

## What a player saw

A new game with all nations on the data of October 2021: an error box "v3.9.68 usa_mls..cpp 95" while the game is made,
with changing rules on and off.

## Why

Line 95 is `UsaMls::UsaMls` 0x906f80, where `create_season_fixtures` 0x9086e0 (called at 0x9070bd) returns 0 (the push of
0x5f at 0x9070ed, the box at 0x9071b1). In a season from 2002 that function is ours (season_mls.c). It gives the class's
32 dates to `season_sizes_build_template` (season_sizes.c), which must make 38 of them.

That function first asked whether the dates can be read, and tested the byte **after** the last one
(`old + have * 0x41`). `rt_readable` takes an address below the top of the heap. When the dates are the last block of the
heap, that byte is the top itself, and the answer was no:

| New game, all nations | End of the 32 dates | Top of the heap | |
|---|---|---|---|
| data of October 2021, rules on | 0x76567a00 | 0x76567a00 | the box |
| data of October 2026, rules on | 0x705e0090 | 0x774b4240 | made |
| data of October 2026, rules off | 0x705e0090 | 0x7736c570 | made |

So it is a matter of where the memory lies: the nations and the data decide it, not the MLS.

## Which data sets had it

Each data set of the library started in its own season, all nations, on the engine of the live site of 23 December 2026
(the native program, a new game each, changing rules on and off):

| Data | Before | With the change |
|---|---|---|
| October 2014, October 2021, October 2025 | the box, rules on and off | made, rules on and off |
| the other 23 of 2001 to 2026 | made, rules on and off | made with rules on (2026 also off) |

The 23 ran with the first commit; the second changes only 2001, run again with both. Another choice of nations moves the memory, so other data sets can have met it too, and these three can have been made.

## The change

The last byte of the block is tested, as turbo.c and season_intl.c do. The same mistake was in seven places:

- season_sizes.c, `season_sizes_build_template` and the date step of the grown leagues: the league kept the class's dates;
- season_por_third.c: the third level of Portugal kept its dates;
- season_cup_engine.c, `build_table`, and season_kind_cups.c, `apply_row`: a cup kept the original's rounds;
- season_report.c, twice: a line of the report was missing.

Only the MLS stopped with a box. A saved game is not changed: the dates and rounds are made once, for a new season.

`test_season_dates_at_top.c` puts the dates at the end of the heap and calls the real function.

# Line 89

## When

A 2001/02 start with changing rules on, on a data set of a later season. The page and the season screen start a known data
set in its own season (`season_screen_year`), so a player meets this only with an edited copy (a custom database): the
data of October 2021 with one changed name, started in 2001/02, stops every time. With changing rules off it is made. A test program that
sets RECOMP_START_SEASON, or forgets it, meets it with the data as it is.

## Why

Line 89 is the push of 0x59 at 0x9070b3: `create_table` 0x908560 returned 0. For 2001 the original's own function runs. It
needs 12 clubs, 3 groups of 4, and tests the count at 0x908648.

The club moves of a new game ask the table of closed leagues (season_closed.c) which clubs play. The update databases give
the records of Miami Fusion and Tampa Bay Mutiny to clubs that join later, with the short name of the new club ("Inter
Miami" and "Seattle" in October 2021). In 2001 those have not joined yet, so both clubs folded and 10 stayed.

## The change

The table decides from 2002, the first season of our own form (`season_closed_active`), as it does from 2005 for the
A-League. The 2001 edition keeps the 12 clubs of its data. With the 3.9.68 data nothing folded in 2001, so nothing changes.
The step to 2002 is as before. `test_season_closed.c` has the case.
