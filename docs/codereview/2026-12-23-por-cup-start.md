# Later data started in an earlier season: claude/por-cup-start 8b232f7c

Reviewed 23 December 2026, 8b232f7c against its base fa0940c9. It merges with today's main without a conflict, and
main has not changed `season_clubs.c` since.

**Verdict: ready to merge. No finding.**

## Who meets it

Only a player with a custom database: a known data set starts in its own season (`season_screen_year`, season_screen.c:302),
as the author says.

## The original's code, read

- The Portuguese Cup, 0x7ce220: 164 places (0x7ce234), the four divisions of the first group (0x7ce2d6 to 0x7ce2f0), the Third
  Division and the Portuguese clubs of A Lower Division (0x7ce381 to 0x7ce3a4), then the two leagues; no club without a division
  (0x7ce37d); 0x540a50 for second teams with the out value as `por_cup_second_team` reads it. The count in `por_cup_moves` is
  the same.
- The Irish Premier Division, 0x63a740: 10 or 12 clubs, else 0. Belgium's group B, 0x422970: stops below its count at 0x422add.

## What was run

New games with all nations on the native engine, both builds, stopped at the first error box:

| Data and start | Base | Branch |
| --- | --- | --- |
| October 2021 in 2010 | por_cup 74 | made; the cup had 157, 7 clubs sent; then 40 days played |
| October 2026 in 2016 | ire_prm 82 | made |
| October 2026 in 2010 | bel_third 758 | made; then 40 days played |
| these three with changing rules off | not run | made |

**Nothing changes where nothing was wrong.** Each data set in its own season (2001, 2005, 2010, 2012, 2014, 2017, 2020, 2021, 2023,
2025, 2026), both builds: the same end on each. For 2010, 2017, 2020 and 2021 the logs and season reports were compared too:
no other club move, only four memory addresses shifted by 16 bytes in 2010 and 2017 (the new function takes 4 bytes of the
runtime's memory). To be sure that this changes no career: the September 2010 data in 2010, all nations, changing rules on,
10 days, saved with both builds: the two files are byte for byte the same.

**Starts that the author did not try**, on the branch: 2026 data in 2008, 2012, 2013, 2020 and 2023; 2024 in 2011; 2021 in 2007 (the
cup had 162, 2 sent) and 2012; 2019 in 2009; 2017 in 2006; 2014 in 2010; 2012 in 2004: all made.

`season_clubs_short_test` passes here.

## Boxes that are not this branch's

- **usa_mls 95**, on both builds: the data of 2014, 2021 and 2025 in their own season (all nations). The fix is on main already
  (006800c2, after this branch's base). With it, all three are made, and so are 2023 data in 2015 and 2020 data in 2014. So the
  merge with main cures them; the author's sweep did not show them.
- **comp_stats 1664**, on both builds: the data of December 2025 started in 2018, with Coppa Italia addresses on the stack
  (0x63e9c0, 0x63fd47, 0x640335). It is the box that the note leaves open for the 2010 data in 2005, so that one is no single case.
  Also a custom database only. For a later branch.

## Not tested

The browser build; a season change after such a start (the author played to June 2012 and June 2017); the 2016 start beyond
the first day.
