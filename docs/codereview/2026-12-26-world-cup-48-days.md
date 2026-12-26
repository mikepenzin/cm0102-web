# F192, claude/world-cup-48-days: the groups of a World Cup of 48 play on their real days

## Head `6e3de5d5`

**READY, no finding.** Two commits on main `2ff2b223`; it merges without a conflict. Native CI is green.

What can a player no longer see or do? Nothing. Dates change, no match is lost.

### What I read

- `move_fixtures_for_tv` `0x685640` takes a match to the weekday of its slot (`0x68589d`, `0x54a2d0`), so a round needs both its day and the weekdays of its slots. The first program moved only the day.
- The round's byte +4 is the kick-off slot of its matches (`0x683a15` to the fixture's +0x3f), so the old code's weekday there was wrong, and leaving it alone is right.
- The template's days 12, 19 and 24 June go through the weekday date `0x549f70`, Friday for the first. `real_days` counts from that Friday. The knockout's first day is 28 June on a Sunday: 16 days
  later in the month and two weekdays later, so groups and knockout move together in every year.
- `wc_draw` changes group A's rounds only when the first slot is not a Thursday, so a second call cannot move them twice.

### What I ran (season databases, `RECOMP_GUARD=1`)

| Career | Result |
|---|---|
| start 2025, database 2025, rules on and rules off | ok: groups on the real days to 27 June, knockout 4 to 18 July |
| start 2022, database 2022, rules on, to 2026 | ok, the same |
| start 2026, database 2026, rules on, to 2030 | ok: groups to 22 June, knockout 29 June to 13 July |
| old program, saved on day 200 (before the draw) | ok, the new days |
| old program, saved on day 295 (after the draw) | the old days, as the author says; all 104 matches played |
| old program, saved on day 341 (in the group stage) | played on, all 32 matches of the knockout, final on 18 July |
| old program, saved on day 350 (after the last program drew the round of 32) | the same |

- No nation has two knockout matches less than two days apart in the four careers that I looked at.
- The same save after 300 days (2022, rules on) and after 720 days (2010, rules off): equal to main's.
- No box, no fault.

Not run: `season_wc48_run.py` (it asks for the databases under fixed names of another machine), and no look at the screens.
