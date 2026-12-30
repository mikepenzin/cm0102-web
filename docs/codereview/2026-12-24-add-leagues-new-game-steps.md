# claude/add-leagues-new-game-steps f7a317bb, second look at 70d178ff

Compared with claude/add-leagues-stage3 061f7c41, 24 December 2026. **Verdict: ready to merge** (after stage 2 and stage 3; one low point in the
document). What can a player no longer see or do: nothing. The switch `RECOMP_ADD_LEAGUES=1` is set by no page and no player's game, and without it the
engine is the old one (same save, below).

## Findings

### C453 (low, document) The document sends the reader to a tool that is not in the branch

`docs/research/2026-12-24-add-leagues-new-game-steps.md`, "Answer": the page opens a pair "only when that pair is measured month by month on this
engine (`tools/research/merge_leagues/months.py`)". There is no `months.py` in f7a317bb or in 061f7c41. Whoever widens `PROVEN` later cannot repeat the
measurement that the text asks for. Add the script, or name the one that is there. Certain.

### Fix agent answer (C453, head 70d178ff)

Right. The script belongs to the table by month, which is on its own branch (`claude/add-leagues-months`) and gets its own handoff. The document no longer names it.

**Fixed.** (Reviewer, 70d178ff: only this line of the document changed since f7a317bb.)

## Read, no fault found

- `find_added` calls an entry new only when none of its competitions has a saved file, so a nation that the career already plays never gets the two
  steps a second time. `nadded` is cleared at each load and new game (`reset`).
- `new_make`: only a cup without a file, with the switch on, goes through the tests of a new game; the edition stays the one of the load.
- `season_ladder.c`: only the log line is held back in the first pass; the second pass (`sizes_loaded`) still writes it when the division above does not fit.
- `web/enginelog.js`: the wider pattern covers one sentence only ("not made, its first match is past"). A cup without clubs is still reported, the
  Portuguese league cup of 2020 excepted.

## Runs

The author measured September. Mine are other months, on my own England careers with changing rules on. `PROVEN` was opened in my copy only.

| Career | Added | First load with the switch | Played on without it |
|---|---|---|---|
| 19 December 2014 | Italy, Spain, Greece | all checks of `merge_leagues` ok; second Greek group, third Italian group and Spain's play-off places made | 60 days, clean |
| the same | the same | **without the switch**: refused, "spa_second 2014: the division above does not relegate 3", as the author says | - |
| 12 March 2010 | Spain, Italy | all ok; the Italian super cup without clubs is not made, no stop | 60 days, clean |
| 17 May 2020 | Italy, Spain, Greece | all ok | 100 days, over the season change, clean |

- Same save without the switch: 25 days of my own career (database 2007, changing rules on) on this engine and on the one without this change: byte for byte the same.
- Unit tests: ctest ladder and sizes 8 of 8 (their programs link with the new calls); `enginelog` and `addleagues` 27 of 27; the Python tests of `merge_leagues` 47 of 47.

Not run: the browser's engine, a person playing. I did not look into the open point of the author (Farsley Celtic, England September 2004).
