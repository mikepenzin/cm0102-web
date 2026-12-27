# No Copa America and no OFC Nations Cup in the summer of a World Cup, changing rules off (F195)

Branch `claude/copa-beside-world-cup`, reviewed against main `cb4b09b2`.

## Head `348c3725`

**NOT READY: C615 and C616.** For most starts the change does what it says. For the starts of 2019 to 2022 it makes a career worse than main. Native CI is green on `f6c06048` (the head adds text only), and it merges with main `6430bdcb` without a conflict.

What can a player no longer see or do? With changing rules off, the Copa America of a World Cup year comes a year later, so a long career has fewer of them. That is the decision that the branch waits for. In the starts of 2019 to 2022 it is lost for nothing (C615).

### C615. Starts of 2019 to 2022: the World Cup is in November, so the change makes clashes that main does not have

`season_intl_rules.c`, `step_year` and `season_intl_date_shift`. With changing rules off a career keeps the time of year of its first World Cup. For a start from 2019 to 2022 that is the one of 2022, so every World Cup is played from mid November to
mid December (the log: "world_cup 2022 moves by 161 days"). Both rules take a World Cup in June for granted.

Played: start 2022, its season database, rules off, to 2030, in both programs.

| | Main | This head |
|---|---|---|
| OFC Nations Cup 2026 | 12 to 21 June, no match moved | 13 to 25 November, beside the World Cup of 18 November to 20 December |
| New Zealand in November 2026 | the World Cup only | a semi-final on 20 November, a World Cup match on 22 November, the final on 25 November, a World Cup match on 29 November. The final was moved by three days |
| Copa America 2026 | 17 June to 5 July, no match moved | not played |
| Copa America 2027 and 2029 | not played (2028 and 2030 are), no Copa match moved | on the days of the Gold Cup, see C616 |

So in this career main has no clash from these cups at all, and this head has some in 2026, 2027 and 2029. For 2019, 2020 and 2021 I made new careers and read the World Cup's date, but did not play them on: the World Cup moves by the same 161 days and the first Copa America is of an
even year (2020, 2024, 2024), so both rules apply. Sure for 2022, by the code for the other three.

A way: both rules only when the career's World Cup is in the summer (the first edition of `world_cup` from the start season).

### C616. Starts of 2022 and 2024: the Copa America of the odd years meets the Gold Cup

`season_intl_rules.c`, `step_year`. With changing rules off a career has a Gold Cup when one was held in its start season. It is played in the odd years, in June and July. After 2024 the Copa America of 12 takes Mexico and Canada as guests, and both are in the Gold Cup too.

| Career, rules off | Main | This head |
|---|---|---|
| Start 2022 | no clash of the two cups | 2027: 8 matches of the Gold Cup and 4 of the Copa America moved, by up to a week. 2029: 9 and 2. In both years the match for third place of the Copa America is played three days after its final |
| Start 2024 | none of the two cups. But the World Cup of 2030 is moved by the Copa America of that summer and ends on 7 August | the World Cup of 2030 ends on its day. Mexico and Canada are in both cups of 2031: 3 matches of the Copa America and 1 of the Gold Cup moved |

It is smaller than the fault that it takes away: every match was played and both cups had a winner. Main has it as well where the first Copa America is of an odd year (start 2018: 2021 and 2023, 8 and 9 matches moved). `season_intl_copa.c:575` tells of
the same clash in 2019, where both cups once stalled, and of its answer: guests from outside CONCACAF. With C615 fixed as above, only the start of 2024 is left of the two. To fix it for the start of 2024, or to write it down as known and tell the owner with the question, is enough.

### What holds

| Run, rules off | Result |
|---|---|
| Start 2023 to 2030, main beside this head | main: World Cups to 5 and 7 August, 26 and 21 matches moved. This head: 18 July 2026 and 20 July 2030, nothing moved in any of the cups. Copa America 2024, 2027, 2029; OFC Nations Cup in November 2026 and 2030 |
| Start 2025 to 2032 | World Cups on their days, Copa America 2028 and 2031, nothing moved |
| Start 2002 to 2010, main beside this head | World Cup finals on 9 July 2006 and 11 July 2010, in main 15 and 14 July. Copa America 2004, 2007, 2009. In 2007 and 2009 one and two nations are in the Confederations Cup of June too, and no match is moved |
| Saves of main's 2023 career on days 370, 400, 430 and 460, played on here for 740 to 800 days | day 370, before the next editions are made: the new years, World Cup to 18 July 2026. From day 400 on: the Copa America and the OFC Nations Cup of June 2026 are played to the end, as in main. No box |
| Same save against main, 2010 database, 720 days | equal, byte for byte |

`ofc_june`: in no career begun in this program did a draw of 2026 or 2030 go to the year before. That line of the log is there in main's careers only. In a 2002 start it is there for 2002, 2006 and 2010, where the rule is not asked. The save between the end of a Copa America and the season change is the one of day 370: right.
