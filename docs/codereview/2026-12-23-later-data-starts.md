# Later data in an earlier season: claude/later-data-starts 158bda84

Reviewed 23 December 2026 against main 40264134 (the branch's base).

**Verdict: ready to merge at 7d784279.** No fault for a player found. The one finding, C439 (a missing test), is fixed.

## Findings

### C439 (low): fill group 8 has no test, and one is possible

`docs/faults/faults.tsv` F146 says "no unit test (the fill needs a game)". `tests/seasons/test_season_clubs_short.c` already runs the real
`move_clubs` on a small club table without a game. I put a Russian case into a copy of it: a Premier Division of rank 1 with 14 clubs, one
zone of rank 3 with 12, class count 16, start 2008. On this branch the Premier Division ends with 16, the zone's best club is
one of them and a club with "II" in its name, second by reputation, stays. With `season_clubs.c` of 40264134 the same test fails (14, not 16). So a later change
of the fill order can bring the error box back and no check would say so. Sure: run both ways.

What is needed: the nation, the two competitions, the count of `rus_prm` in the test's class count, and the case.

### Fix agent answer

Taken. `test_nothing_below` in `tests/seasons/test_season_clubs_short.c`: a Premier Division of rank 1 with 14 clubs, one zone of rank 3 with 12, count 16,
start 2008. It ends with 16, the zone's two best first teams go up and "West II" stays. With `season_clubs.c` of 40264134 it fails (14, not 16). The F146 line of the
faults file names it. No game code changed.

**Fixed.** 7d784279: the test passes there and fails with `season_clubs.c` of 40264134 in four of its five lines (run by me both ways). Only the test, the faults line and this
file changed since 158bda84.

## Fill group 8, looked at hardest

- **When it can act.** Only for a whole division of a fixed count, with no lower division by the data's ranks, still short after the other groups. I read the
  ranks of all 17 data sets: that is only the 2022 data and only Russia (Premier and First Division rank 1, the zones 1 to 4).
  An edited copy of a data set with other ranks could differ; not looked at.
- **What it does with the 2022 data** (starts 2001 to 2014, 2016, 2018, 2020, 2021; the club moves only, and whole new games for 2003, 2004, 2007, 2008 and 2010):
  2003, 2007, 2008 and 2010 fill the Premier Division (Dynamo Moscow; 2007 with Zenit; 2008 with Fakel), 2004 and 2005 the First Division (2004 Dynamo Moscow;
  2005 Zenit, Chertanovo, Dinamo Vladivostok, Dinamo Bryansk). No division above the zones stays short.
- **The start that worked before and changes (2004/05).** Right as the author says: the First Division gets its 22nd club. A saved career is not touched: the fill
  runs at the making of a new game only.
- **Note, no fix asked.** Zenit and Dynamo Moscow stand in a zone because the lists' names ("Zenith St. Petersburg", "Dinamo Moscow") do not match this data's names.
  So in the 2004 and 2005 starts they play in the First Division, though the list has them in the Premier Division. That was so, or worse, before this branch.
  Matching those two names would probably put them right (not tried).

## A data set in its own season

Never touched. A new game of each data set in its own season, all nations, changing rules on: 2001, 2003, 2005, 2006, 2007, 2010, 2012, 2014, 2017 and 2019 to
2026, 17 in all. All made, no fault, and no log has a line of group 8 or of the new Turkish fill. The 2022 data also with changing rules off: the same.

## The other parts

- **Turkish groups:** only when a group has less than half of its real clubs, and only in a new game's first season.
- **Série C 2003 with 32 to 55 clubs:** with the 2022 data 32 clubs in 16 groups of two, both go through, so nobody drops out in the first phase. Before the branch
  it was one table of 32. The forms of older saves are still read right; I found no career that changes its form at a load.

What can a player no longer see or do? Nothing found.

## What was run

- New games that used to stop, all nations, all made, no fault: 2022 from 2003, 2007, 2008 and 2010; 2025 from 2009; 2019, 2020, 2021 and 2023 from 2003. Also 2022 from 2004.
- Played 320 days and saved, no fault, with England, Brazil, Russia and Turkey: 2022 from 2003, 2005 and 2008, 2025 from 2009. In each the
  Série C of the start ends with a champion and the next edition is made.
- The unit tests of the club moves, the Turkish second division and the Brazilian leagues that build here pass (`season_bra_lists` is skipped without the data).

## Not run

Two plays of 330 days with all nations (2022 from 2003 and 2004) did not end in the 28 minutes I gave them, so they count for nothing. 2024 and 2026 from 2003 and
2022 from 2009 as whole new games (the last only its club moves). The same-save check, the author's. CI shows no run on this head.
