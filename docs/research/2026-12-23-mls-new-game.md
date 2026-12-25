# A new game with all nations stops at "usa_mls..cpp" (23 December 2026)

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

## The change

The last byte of the block is tested, as turbo.c and season_intl.c do. The same mistake was in seven places:

- season_sizes.c, `season_sizes_build_template` and the date step of the grown leagues: the league kept the class's dates;
- season_por_third.c: the third level of Portugal kept its dates;
- season_cup_engine.c, `build_table`, and season_kind_cups.c, `apply_row`: a cup kept the original's rounds;
- season_report.c, twice: a line of the report was missing.

Only the MLS stopped with a box. A saved game is not changed: the dates and rounds are made once, for a new season.

`test_season_dates_at_top.c` puts the dates at the end of the heap and calls the real function.
