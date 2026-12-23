# The Polish Cup by the rules table (22 December 2026)

From the patch list (docs/features/patcher/rules-competitions), as a change of our own; nothing of the patcher is
copied. Part of the owner's "Implement all patches features" of 22
December 2026; not a decision of its own. The Polish Cup follows our rules table, with changing rules on. It then has fewer
ties over two legs: the owner is asked about that before the main site gets it.

`PolCup` (vtable 0x96e2c0) makes its seven rounds in `create_round_table` 0x7c8040: three single matches, then four
rounds of two legs, in every season. The rows are in tools/seasons/cup_formats/pol.tsv; the wrap is in
season_kind_cups.c, and `season_cup_engine_lookup` gives no row to pol_cup while changing rules is off.

| From | Rounds (1 to 7) |
|---|---|
| 2001/02 | the class's: single to the round of 32, then two legs |
| 2002/03 | the round of 16 is a single match too |
| 2004/05 | a group stage: eight groups of four, home and away, two go through; two legs from the round of 16 to the final |
| 2005/06 | no groups; two legs from the round of 32 to the final |
| 2006/07 | only quarter-finals and semi-finals over two legs, a single final |
| 2012/13 | the final over two legs |
| 2013/14 | a single final again |
| 2018/19 | single matches from the first round to the final |

The entrants stay the class's 52 in every season; most real counts are not in the rules table.

## The end of 2004/05

The real final was played on 18 and 21 June 2005. The game changes the Polish season on day 170 (20 June) and passes
over a competition that is not complete (the test at 0x5d5ccb): in a played game with the real dates the cup then had no
edition in 2005/06. So the last three rounds are played three weeks early (27 April, 11 May, 25 May, each with its
second leg a week later), and the final ends on 1 June. test_season_cups.c holds the last leg two weeks before day 170.

Sources of 2004/05: https://en.wikipedia.org/wiki/2004%E2%80%9305_Polish_Cup and https://www.rsssf.org/tablesp/pol05.html
