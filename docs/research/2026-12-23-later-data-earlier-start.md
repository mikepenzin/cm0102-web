# Later data started in an earlier season: the boxes of a new game (23 December 2026)

Who meets them: the page and the season screen start a known data set in its own season (`season_screen_year`), so only an
edited copy (a custom database) can start in an earlier one. The page makes such a copy itself: Saved games > Databases > New
data set.

## The sweep

A new game with all nations, the native program, changing rules on and off (the same box both times):

| Data | 2001 | 2005 | 2010 | 2016 |
|---|---|---|---|---|
| September 2010 | made | **comp_stats..CPP 1664** | | |
| October 2016 | made | made | made | |
| October 2021 | made | made | **por_cup..cpp 74** | made |
| October 2026 | made | made | **bel_third..cpp 758** | **ire_prm..cpp 82** |

## Three with one cause: the club moves leave too few clubs (fixed)

The club moves of a new game (`move_clubs`, season_clubs.c) put the clubs of the season's lists in their divisions. On data
of another time many listed clubs are missing or play elsewhere.

- **ire_prm..cpp 82.** `IrePrm::create_table` 0x63a740 takes 10 or 12 clubs (0x63a79f..0x63a7a9), else it returns 0 and the
  constructor stops (push 0x52 at 0x639ca7). The list of 2016 has 12; the data of 2026 has no Wexford Youths. The place of
  a missing club goes to a club of the nation with no division; there was none, and the place stayed open: 11.
- **bel_third..cpp 758.** `BelThird` 0x422970 makes group B from the clubs of the division and stops with fewer than its
  count of 16 (0x422add, push 0x2f6 at 0x422b0b). Two missing clubs, no club without a division: 14.
- **por_cup..cpp 74.** `PorCup::collect_entrants` 0x7ce220 needs 164 (0x7ce234, the test at 0x7ce52a). It passes a club with
  no division over (0x7ce37d). The leagues of 2010 have 16 and 16 clubs, the data 18 and 18, and the clubs that go have no
  division after the moves. The cup had 157.

The change, in season_clubs.c:

- `class_needs_all`: in the Irish Premier Division and Belgian Third Divisions A and B a place that no club without a
  division takes goes on to the next groups of the fill (clubs that left another division, the next division below by
  reputation, the lower divisions), as it does in the classes of `CLASS_SIZE`.
- `por_cup_moves`: when the cup would have fewer than 164, as many clubs that left a Portuguese division as it lacks go to
  the Third Division, the highest reputation first, no second team (0x540a50, as the cup asks it).

Both act only where the new game stopped before. `test_season_clubs_short.c` runs the real `move_clubs` on a small club
table.

## The Coppa Italia: too few clubs with a place of last season (fixed)

**comp_stats..CPP 1664**, the data of September 2010 started in 2005/06 and of December 2025 started in 2018/19. 0x4a2540 gets
no club (the test at 0x4a2551, push 0x680 at 0x4a257c). `ItaCup::ItaCup` 0x63e900 calls `select_entrants` 0x63faf0 (0x63e996)
for 48 places (0x63fb0c) and gives each entrant to the statistics (0x640389, 0x6403c7, 0x64041e). The last 16 places go to the
clubs whose last season (club +0x5b and +0x5f) was Serie B placed 1 or 2 or Serie A placed 9 to 14 (0x63fdca..0x63fe67), then
Serie A placed 1 to 8 (0x63fe8a..0x63feee); nothing fills a place that they leave. The last season in the data is that of the
data, not of the start. Both cases lacked one club.

The change: `season_cup_sizes_ita_cup_short` (season_cup_sizes_west.c) counts those clubs by the same rule and gives the places
left to Italian clubs that are not in the list, the highest division first, then the highest reputation. With 16 such clubs it
does nothing. `test_season_cup_west.c` has the case; both starts are made now.

## The Turkish third tier: few clubs of the season's list (fixed)

**tur_second_b..cpp 81**, the data of December 2025 started in 2009/10. A new game puts only the clubs of the season's real list in the
groups (`start_groups`, season_tur_groups.c), and this data has 6 of the 45: groups of 1, 1, 0 and 4. The form was not played, and
the original's own form (0x8ff4c0, five groups of 10) had no clubs. Other later data gave games with groups of 2 to 4 clubs.

The change: when a group has less than half of its real clubs, the clubs that the data itself has in the third tier fill the groups to
their real sizes, the highest reputation first. A data set in its own season has 7 of 10 or more, so it is not touched. Played with the
2025 data from 2009 and the 2023 data from 2002 into the next season: no box.

## The Russian Cup: a top division two clubs short (fixed)

**rus_cup..cpp 78** (0x7e93cf), the data of September 2022 started in 2008/09. This data ranks the Russian Premier and First Division below
the six zones of the Second Division, so the club moves found no lower division to fill from: the Premier Division had 14 of 16, and
RusCup::select_entrants 0x7e99a0 wants 48 clubs. The change (season_clubs.c, fill group 8): a division of a fixed count that has
nothing below it takes the best clubs of the nation's divisions with no list. It also gives the First Division its 22nd club in 2004/05
with this data, where the game was made before.

## The Brazilian Série C of 2003: 33 clubs (fixed)

**Database..cpp 13471** (0x53b964), the data of 2023 started in 2003/04. The 28 groups of 2003 need 56 clubs. With 33 the season took one
table, whose 33 rounds have no dates, and so the class's own groups of 7, with empty places. The change (season_bra_third_smaller): with
32 to 55 clubs this season plays the 16 groups of 2004. Played to the end of 2003 and into 2004: two clubs went up, no box.

## The whole sweep (23 December 2026)

A new game with all nations and changing rules on, made only, on the engine without the three changes above: 344 starts of the
data sets in each season from 2001 to their own. 332 were made. 11 stopped, all with the three causes above, and one (the data
of 2022 from 2009/10) ran out of time:

| Box | Data and start |
|---|---|
| tur_second_b..cpp 81 | 2025 from 2009 |
| rus_cup..cpp 78 | 2022 from 2003, 2007, 2008 and 2010 |
| Database..cpp 13471 | 2019, 2020, 2023 and 2026 from 2003 |
| fix_man..cpp 3272 (the Série C of 2003 too) | 2021 and 2024 from 2003 |

With the changes all 12 are made. The sweep makes the game only: a box in a later part of a first season would not show there.
Played through the first season with all nations: the data of 2024 and of 2026 from 2003, to the end of July 2004, no box.
