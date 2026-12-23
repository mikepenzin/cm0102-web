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

## One with another cause (not fixed)

**comp_stats..CPP 1664**, the data of September 2010 started in 2005/06. 0x4a2540 gets no club (the test at 0x4a2551, push
0x680 at 0x4a257c). The addresses on the stack are those of the Coppa Italia: `ItaCup::ItaCup` 0x63e900 calls
`select_entrants` 0x63faf0 (0x63e996) for 48 places (0x63fb0c) and then gives each entrant to the statistics (0x640389,
0x6403c7, 0x64041e). It chooses them by the division and the place of the **last** season (club +0x5b and +0x5f), which the
data gives for 2009/10 and not for 2004/05. An empty place seems to come from there (not proved: the list was not read). The review met the same
box with the data of December 2025 started in 2018, so it is no single case. Open.
