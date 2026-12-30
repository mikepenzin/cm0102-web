# Review: claude/mls-new-game @ 6f351271

23 December 2026 (UTC), by the fourth reviewer. The error boxes "usa_mls..cpp 95" (a new game with all nations on the October 2021 data) and "usa_mls..cpp 89" (a 2001/02 start on later data).
Against its merge base with origin/main (385e8f76); origin/main is 852e91fa and merges without a conflict.

**Verdict:** ready to merge. No finding.

**Second pass, 9c26079e:** ready to merge, no finding (it is in main since 68be15b9). The commit adds only the note's table of data sets. Two of its rows run here, all nations, rules on, each in its own season: October 2014 and October 2025 stop at
usa_mls..cpp 95 on 385e8f76 and are made and saved on 9c26079e. The other 23 data sets were not run again.

**Read:** the whole diff; `rt_readable` (rt.h:65); every other call of a `readable` test with a sum in it in src/recomp_rt (15 calls): each that asks for the end of a block now asks for its last byte. In the original
0x906f80 (the box at 0x9071b1), 0x9086e0, 0x908560 (12 clubs, 0x908648). `season_closed_active` and all its callers: only the MLS of 2001 changes; the A-League and every season from 2002 are as before.

**Run** (native builds, new games of my own):

| Game | Main (385e8f76) | Branch |
|---|---|---|
| October 2021 data, all nations, 2021/22, changing rules on | box, usa_mls..cpp 95 | made, 5 days, saved |
| the same, 60 days with `RECOMP_GUARD=1` | | no box, no write outside, saved |
| the same, changing rules off | not run | made, 5 days, saved |
| October 2021 data, England and the United States, a 2001/02 start, rules on | box, usa_mls..cpp 89 (10 clubs, 2 fold) | made (12 clubs, 0 fold); 330 days, saved |
| 3.9.68 data, England, rules on, 40 days | saved | the same save, byte for byte |

- The step to 2002 in the 330 days: Tampa Bay Mutiny and Miami Fusion FC fold, 10 clubs, 140 matches, as the note says.
- The all nations game in 2021/22: 27 clubs, 459 matches, the play-off ties drawn.
- ctest season_dates_at_top and season_closed: pass.

**What can a player no longer see or do after it?** Nothing. A 2001/02 start with later data, which stopped before, now plays the MLS of 2001 with the 12 clubs of its data.

**A career already started:** keeps its dates and rounds. From its next season change a league or cup whose block lies at the end of the heap gets the right dates or rounds, where it kept the class's by chance before.

**Not run:** the browser build, and a case of the other five places (Portugal's third level, the two cup functions, the report) with the block at the end of the heap: read only. GitHub has no CI run for this head.
