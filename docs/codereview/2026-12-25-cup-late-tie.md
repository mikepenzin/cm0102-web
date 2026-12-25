# F172: a cup tie with no free day is played next to another match, not after its next round

`claude/cup-late-tie` `b7147681` on `d310bf56`. CI green, native and web.

**Verdict: READY.** No findings. One sentence of the handoff is wrong, and one effect is for the owner to know; both below.

## What was run

Starts of 2014 with England, Italy, Spain, Japan, Brazil and Scotland, quick results:

| Game | Without the fix | With the fix |
|---|---|---|
| Rules on, 560 days: cup ties played after their next round | 6, all Copa do Brasil | 0 |
| The same: every cup starts its next edition, no message box | yes | yes |
| Rules on, 560 days, every moved cup tie forced next to another match (`RECOMP_TEST_FIXTURE_HOLD=cup`) | | 1 tie on the day of its next round (League Cup, 28 March 2015, call-ups); every cup starts its next edition; no message box |
| Start of 2001, rules off, 200 days, five countries | | the same save, byte for byte |
| Start of 2014, rules off, 120 days, three runs of each | the same save each time | another save, the same each time |

The fault itself (the Emperor's Cup standing still) did not come up in my games without the fix; that case rests on the author's run. The tie of a cup's last round placed by `near_day` did not come up either; I read it only. No undeclared calls.

**By reading, the points I looked at:**
- Christmas Day stays closed. `near_day` tests the severity 0x13; a match on the day before or after replaces it only with a priority above 0x13 (0x5ae16e), or when that match has been played already. No tie was moved to 25 December in any run.
- The call-up window is asked separately, as it must be: the original asks it only when no match clashes (0x5adb40 to 0x5adb64).
- A second leg cannot land on the day of its first leg: `day_unused` counts the first leg as a match.
- A tie whose days all lie in a call-up window still goes past its next round. Left on purpose, and now only when that is before the season change. I agree.

## A correction to the handoff: rules off

"With rules off the wrap returns to the original" is true only for a start of 2001. `season_game_changes()` (season_names.c 218) is also true for every later start, rules on or off. So a career from 2014 with rules off gets the new days too. That is right, because it had the fault too: in my game with rules off, two Copa do Brasil ties went to day 119, past their next round on day 112. Only the sentence needs changing, not the code.

## For the owner to know

- A club, the player's own too, can now have a cup tie on the day after or before another match, when there is no other day before the next round. Until now that tie came after the next round. It is rare: once in two seasons of six countries.
- Some other moved cup ties come a day earlier than before, because the day just before the next round is now tried last.
- Nothing that a player can see or do is taken away.
