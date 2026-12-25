# F181: the Dutch Cup saved between its season change and its draw

Main form: `claude/dutch-cup-load` `067388b8` on main `37d8b317`. Live form: `claude/live-dutch-cup-load` `e0314aab` on
`ab6d7e43`. The change to `src/`, `tests/` and `CMakeLists.txt` is the same in both.

**Verdict: READY, both forms. No finding.**

## Read

- The original's load makes the stage array of the saved count (0x688e44 to 0x688e5b), HolCup's constructor makes its 20 slots
  only when nothing is loaded (0x5f34bc, 0x5f34d8), and the season change sets +0x30 to -1 and leaves +0x2c (0x5f3f95). The cause
  is as the author says.
- `slots_before_draw` runs in the constructor's wrap, for the six cups only, and does nothing when the array has the room or a
  stage is made. A new game is not touched.

## Run, on careers of my own (England and the Netherlands, 2004, changing rules on)

| Save | Engine | Result |
|---|---|---|
| day 171 of 2005, in the window | live before F179, `dfa70246` | stops: "bad call to 0 from 0x5cd322, day 173 of 2005", the player's line |
| the same save | live form `e0314aab`; main form with the red zone | "20 stage slots, not 4", the cup is drawn (87 clubs), plays on to day 269 |
| the same save, main form, the fix off, red zone on | throwaway copy | slot 19 is written behind the array of 16 bytes on day 173 |
| made by main without the fix (`37d8b317`), day 185, after the draw, so the Super Cup's count is overwritten | main form | loads, plays 420 days; the Super Cup closes and its 2006 edition is played |
| day 161, before the season change | main form | the same save hash after 60 days with the fix and without it |

The red zone is a test change of mine, not pushed: 64 known bytes behind each block of the heap, checked every day and at each free.
The year 2004/05 played without a load has no write behind a block. The new ctest passes on both branches.

## The other classes that change their count

By reading, the author is right for the national-team cups, the group and phase cups and the club chains: a new array when the size
changes, or a check of the room. **The sweep (added later the same day, `067388b8`).** All nations, starts of 2004 and 2014, 400 days each, with the red zone behind every
memory block and a save every 16 days: no write past a block. Of those saves I loaded all 25 of the 2014 game and 11 of the 25 of the
2004 game, and played each on for 26 days with the red zone: none stops, no write past a block. So days outside those 26 after each
load, and the other 14 saves, are not covered, nor are later seasons.

One note, not a finding: a cup of the engine whose first phase could not be built keeps a count of 0
(`season_cup_phases.c`, "the first phase was not built"). Its save has no array at all, and `slots_before_draw` returns for an
array that is not there, so the class's groups would write to address 0 the next season. I know no season in which it happens (the
clubs and the dates are checked before), and I have not run it. Treating "no array" as "too small" would cover it.

What can a player no longer see or do: nothing.
