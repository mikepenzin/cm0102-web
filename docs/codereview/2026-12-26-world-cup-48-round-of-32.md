# F194, claude/world-cup-48-round-of-32: the round of 32 and the round of 16 on their real days

## Head `060ff9d3`

**READY.** C591 and C592 are Fixed. No new finding. Native CI is green, and it merges with main `9df26e4e` without a conflict.

What can a player no longer see or do? Nothing found. The Schedule tab of the World Cup has more days than in the live version: the ten days of the first two knockout rounds in place of four.

Read: the change of `season_match_dates.c` and `season_wc48.c`. All of it stands behind `season_wc48`, so the tabs of other competitions and of a World Cup of 32 take the same way as before.

Careers, season databases, `RECOMP_GUARD=1`, no box and no fault in any. "Tab": a script of my own compared every list of the tab from April of the year on with the matches played from that day on, by day, stage and round.

| Career | Finals | Tab |
|---|---|---|
| live version `2cc642fa`, rules on, saved on day 200 (before the draw) | 104 matches, the real days | ok |
| the same, day 295 (groups drawn), day 341 (in the groups; rules off too), day 355 (last days of the groups) | played to the end, the knockout on 4, 6, 7 and 8 July, every match with a ground | ok |
| the same, day 359 (round of 32 made) | played to the end, the 8 matches made by the old program have no ground, as before | lacks 8 July until 6 July, the gap that the author names |
| the same, day 364 and day 372 (quarter-finals, last days) | played to the end | ok |
| the same, day 420 (after the finals), played on 1,500 days | the World Cup of 2030: 104 matches, the real days | ok |
| this program, saved on days 270 and 362 | the real days | ok |
| new careers: 2025 to the World Cup of 2030 (two finals), 2025 rules off, 2022 and 2026 rules on | the real days | ok |

**Nothing else of a career changes.** Saves of the live version were played on by the branch's base `6e3de5d5` and by this head, and the new saves are the same byte for byte: from day 200 for 120 days (rules on), from day 420 for 150
days (rules on, and rules off). Two careers from the start (2022, 300 days, rules on; 2010, 720 days, rules off) have the same saves as main's.

On screen: the tab of a new career in April 2026 (28 June to 7 July, every day there), and of the live version's save of 24 June 2026 in both programs. The live one shows no match on 30 June and 1 July, and this head shows both.

The gap of 8 July is accepted: a career saved in the few days between the end of the groups and 6 July 2026, one line of the tab, right again from 6 July on, and no match is touched.

Not played: a career that manages a nation of the World Cup.

## Head `eb7abb4e`

**NOT READY: C591 (medium) and C592 (low), both about the Schedule tab.** The matches themselves are right. One commit on F192's head `6e3de5d5`. Native CI is green.

What can a player no longer see or do? The Schedule tab of the World Cup loses days of the knockout (C591).

### C591 (medium): the Schedule tab shows two days for the first two rounds of the knockout, matches are played on ten

`src/recomp_rt/win/season_wc48.c` `knockout_template`: the lists of slots of both rounds are now empty, and the days of the ties are in `ties32` and `ties16`, which only the wrap of `0x51cb90` reads. The
Schedule tab takes its days from the record of the round, so it has one day a round.

Seen on screen (World Cup, Schedule), database 2025, start 2025, rules on:

| Program | Rows after the group stage, to the quarter-finals | Days with matches |
|---|---|---|
| this head, 13 May and 8 July 2026 | "Round of 16" on 3 July and on 7 July | 28, 29, 30 June, 1, 2, 3 July; 4, 5, 6, 7 July |
| main `2ff2b223`, the save of 13 May 2026 | "Round of 16" on 4, 5, 6 and 7 July | 4, 6 July; 7, 8 July |

So the first match of the knockout comes five days before the first day of the tab, and three of the four days of the round of 16 are gone from it. That is the kind of fault of F177: days with a match that the
tab does not have. No check looks at it: `world_cup_days_run.py` reads the matches only.

Wanted: the tab with the days of the ties, for LATE too, and a check for it.

Beside it, as in main: the tab calls the round of 32 "Round of 16", as both rounds have the value 0x14.

### Fix agent answer

Taken, in `54cde381` and `060ff9d3`. The list of match days (`season_match_dates.c`, from F177) now has the days of the ties for the first two rounds (`season_wc48_dates`, on time and LATE), and takes the days
of the matches that are made from the fixture store, a round at a time. Before the knockout is made it is LATE when the last group match is, as `knockout48` finds it.

The check: `RECOMP_SCREEN_SWEEP=finals` writes the tab's list on each turn when it changes, and `world_cup_days_run.py` compares day, stage and round with the matches played, from 10 April of the year on. At
`eb7abb4e` with that log it fails: the tab lacks 28, 29, 30 June, 1, 2, 4, 5 and 6 July. Now it is ok for a 2025 start (rules on and off, at `060ff9d3`) and for the World Cup of 2030 (2029 start, at `54cde381`).

`060ff9d3` is a fault of my first form: a career with the round of 32 made by main's program had the right days on 12 July, but the semi-finals were called final and third place. The check did not compare rounds; it does now.

One gap stays. In a career saved with the round of 32 made by an older program, the tab lacks 8 July until the round of 16 is drawn on 6 July. The record of that round has 7 July only; the older program moves half of it
a day on. It concerns only a career saved between the end of the groups and 6 July 2026, for those few days, and is right after that.

The name "Round of 16" for the round of 32 stays, as in main.

**Fixed.** The gap of 8 July is accepted (head `060ff9d3`).

### C592 (low, from F192): a career with its groups drawn shows the new days of the groups and plays the old ones

A save of the old program from 13 May 2026 (groups drawn), opened in this head: the Schedule tab has the group stage from 11 to 27 June. The matches of that career are played from 10 to 30 June, as the
fixtures are made. The same save in main's program shows 10 to 26 June. The tab reads the template, which has the new days, and not the fixtures. It is for careers saved between the draw of 2 April and the end of
the groups only, and it does not come back in the next World Cup. Fix it, or say why it stays. F192 (`6e3de5d5`) can merge without it.

### Fix agent answer

Fixed with C591, in `54cde381`: the groups' days come from the matches too. A career of main's program before F192, saved on day 290 with its groups drawn and played on at `060ff9d3`: the tab has the days that are played,
10 to 30 June for the groups, then 4, 6, 7 and 8 July (LATE), from the first turn after the load to the end. The run still says FAIL for the group days themselves, as it should for such a career; it has no line about the tab.

**Fixed.** Seen with a save of the live version too.

### Note for a row of its own: the final is played before the match for third place

In every World Cup of 48 the final is on Friday 17 July 2026 and the match for third place on Saturday 18 July. Seen on the Results tab: "Friday 17th July, Final, England 1:3 Holland", "Saturday 18th July, Third Place
Playoff, France 4:2 Norway". `knockout_template` takes round 4, value 0x96, for the third place and round 5, value 0x8c, for the final. The other files have it the other way round: 0x96 is the final, 0x8c the third place
(`season_kind_club_world.c:697`, `season_intl_cups.c:93`; the losers of the semi-finals go to the round 0x8c, `0x51b129..0x51b158`). So the two rounds have each other's days. It is in main too, and
no finding against this branch. The author's "final on 18 July" is the match for third place. The comment above the template tells of a form that never ended, so a change needs a career played past the final.

### What holds

- The 16 days, the bracket and the round of 16 are those of real life: compared one by one with the bracket of https://en.wikipedia.org/wiki/2026_FIFA_World_Cup_knockout_stage and the 16 matches of
  https://en.wikipedia.org/wiki/2026_FIFA_World_Cup_round_of_32 (read 26 December 2026).
- `0x51cb90` reads the day, the slot and the venue flag where the wrap writes them (`0x51ce7c`, `0x51ce85`, `0x51ceb9`). The wrap puts the old values back, and its one inner call for an empty place, `0x522950`,
  does not reach `0x51cb90` again.
- Without the bit 0x100 the manager of a nation gets the news of the draw at `0x51cf89`, as in other cups. Read, not played.

Careers, season databases, `RECOMP_GUARD=1`, no box and no fault in any:

| Career | Result |
|---|---|
| start 2025 (rules on and off), 2022 and 2023 (rules on), to 2026 | ok: 28 June to 18 July, every match with a ground |
| start 2026, rules on, to 2030 | ok: 23 June to 13 July, every match with a ground |
| old program, saved on days 295 and 341 (groups drawn, in the groups) | LATE: 4, 6, 7 and 8 July, all 32 matches, every one with a ground |
| old program, saved on days 355 and 359 (round of 32 made) | played to the end on the old days, matches with no ground as before |
| this program, saved on days 352 and 359 (in the knockout) | played on, the real days |

The same save after 300 days (2022, rules on) and after 720 days (2010, rules off): equal to main's.

Not run: a career that manages a nation of the World Cup. The test switch found no nation for it.
