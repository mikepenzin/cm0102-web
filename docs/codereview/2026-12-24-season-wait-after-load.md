# F165: a country that waits for its last match still waits after a load

`claude/season-wait-after-load` `f8073657` (main) and `claude/live-season-wait` `0e83ae8f` (live line). `src` is the same in both. CI green on both.

**Verdict: READY, both. No findings.**

The marks of the waiting countries were in the program's memory only, so a career saved and loaded during the wait lost its season change. `season_playoffs_loaded` (called first in `season_change_loaded`) makes them again: update day passed by 1 to 60 days, a league of last season's year with at least three quarters of its matches played, and not complete or with a match today. The daily check looks at the leagues again, so a mark too many does no harm; a mark left from the game before does none either (the year is not behind).

## Run (native engine of `0e83ae8f`, my own careers)

| Case | Result |
|---|---|
| England and Germany, 2001, one Premier League match moved from day 118 to 180; loaded three times during the wait | waits from day 170, "still waits after the load" each time, the season changes on day 180; the leagues of 2002/03 are of 2002 |
| The same save in the live line without the fix (`7f903473`) | England stays in the season of 2001 all through 2002/03: the fault is real |
| 23 healthy saves, 2003 to 2026, days 1 to 264, rules on and off | no wrong wait |
| Start 2012 with the database, two careers (England with 9 countries each), saved and loaded every 5 days from 31 May to 7 August 2013 | no box; Spain's own play-off wait goes on over the loads and ends on day 177 |
| Start 2001, two careers (England with 8 and 9 countries), every 5 days from day 150 to 218 of 2002 | no box, no wait where none belongs |

A fifth career (2012: Belgium, Denmark, France, Germany, Greece, Holland, Italy, Sweden) was clean to 23 July 2013 and then stopped because my own disk was full; the last two weeks were not repeated. Germany and Holland went through the same days in the 2001 career.

Not healed, and not asked for: a career that an older engine loaded during the wait and that is past the late match.

What a player can no longer see or do: nothing.
