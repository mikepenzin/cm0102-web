# F175: the level of a recurring injury in a new game (`claude/injury-levels`)

## Head `dfa86a26` (25 December 2026), against main `0c10a652`: READY, no finding

**Read.** While `Injury::init_records` 0x62cf70 runs in a season game, each new block is filled with 0, so the level +0x13 that the loop never writes is 0. The one shared switch (`rt_heap_new_blocks`) has one other user, `season_comps_making`: with a fill of its own only while a load adds leagues, or in a test. `init_records` belongs to the new game, so the two do not meet, and setting it back to -1 is right. The base game keeps the original's code.

**Run** (the author's test, with starts the author did not make):

| Start, rules on | Main | This branch |
|---|---|---|
| 2001 | 77 of 176 levels wrong, from -42 to 108 | all right |
| 2010 | 92 of 189 wrong, from -91 to 108 | all right (0 or 1) |
| 2025 | not run | all right (0 or 1) |

So on main about half of the recurring injuries of a new game have a level from old memory, and by the author's reading of 0x62b97c (not checked here) twice the level goes on the chance in a hundred of the next injury. Existing careers keep the levels they have; the fault's row can say so.

CI (Native) is green on this head. No undeclared call. **What a player can no longer see or do:** nothing.

Not run: a new game in the browser, every league at once, the same-save set (the author's: rules off and an existing career the same to the byte).
