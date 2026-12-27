# World Cup of 48 teams, the last rounds and the awards (F196, F197)

Branch `claude/world-cup-48-last-rounds`, reviewed against main `6430bdcbe`.

## Head `57a37138`

**READY.** Only the text of row F195 in `faults.tsv` differs from `7864b65b`; the code is the same.

## Head `7864b65b`

**READY.** No finding. Native CI is green, and it merges with main without a conflict.

What can a player no longer see or do? Nothing found. The Golden Boot and the team of the tournament come a week later in 2026 and 2034 (20 and 17 July), after the final and no longer before the semi-finals.

Read: the whole change; the original's final and third place (`0x92cb74..0x92cc63`), the awards (`0x92fdf0`, `0x7690c0`: of the date it is given it takes the year only, `0x76926b`), and the caller in the evening (`0x5cd9e2`).

Runs of my own, `RECOMP_GUARD=1`, English, no box and no fault in any:

| Run | Result |
|---|---|
| New careers: 2023 rules on to 2030, 2027 rules on with the 2026 database to 2034 | the World Cups of 2026, 2030 (twice) and 2034: every match on its day and with a ground, third place the day before the final, Schedule tab right, awards once: 20 July 2026, 15 July 2030, 17 July 2034 |
| 2025, rules on, saves of main played on here: April 2026, about 20 June (half of the groups played), and five a week apart from the end of June to the last week of July | before the knockout is made: the new days, awards on 20 July. After that: the days and the awards (13 July) that main gives. Awards never twice, never none |
| 2025, rules on, saves of this program at eight days, from before the knockout to after the awards, among them the evening of the final and the days next to it | the cup goes on as in one piece, awards once |
| 2025, rules off: main's saves before the knockout and within it, the second one over a year more | the same two results |
| The Awards menu of the World Cup after the cup moved on to 2030 | the Golden Boot of 2026 is there, three players with their goals |
| Same save against main: 2022 database, 300 days, rules on; 2010 database, 720 days, rules off | equal, byte for byte |

One career fails the check, and it is not this change: 2029 with rules off, the World Cup of 2034. It ends on 2 August, five knockout matches have no ground, and the awards come before the last rounds. Main plays the same career to
2 August too, with five matches without a ground, and its awards have the original's day in July. That is F195 (a Copa America in the same summer), and it confirms by play what its row says of starts from 2019 on: "only the starts of 2023 and 2025 were played" can now have 2029.
