# F191 and F193, claude/nations-league-march-ties: rows for two known faults

## Head `29ec4c41` of `claude/national-ties-near-day` (it replaces `claude/nations-league-march-ties`)

**READY.** C590 is Fixed. No new finding. Native CI is green, and it merges with main `cb4b09b2` without a conflict.

What can a player no longer see or do? Nothing found. Ties of nations in March come nearer to their days. Ties that a save already holds keep theirs.

Read: `near_leg` and `near_leg_day`, and the original's `0x5aa860..0x5aaa5c` in `add_fixture`. At `0x5aaa25` the new match is in the store already (`0x5aa98b`), and the match that moves is a copy whose own record is gone
(`0x5aaa15`), so the clash check sees the right matches at both places. When no day is found, the date and the time of the original's move are put back, and the rules after it go on as before.

Careers of my own, season databases, main `cb4b09b2` beside this head, `RECOMP_GUARD=1`; a print of every match of nations on the day it was played:

| Career | Main: legs moved by more than four days | This head |
|---|---|---|
| 2025, rules on, to 2032 | Nations League March 2029: 3 by 7; 2031: 11 by 7; 2033: 15 by 5 or 6. Cup of Nations' qualifying 2028: 17 and 2032: 16 by 7 to 11. Gold Cup's 2033: 12 by 5 or 8 | none |
| 2026, rules on, to 2034 (and March 2035) | the same kind, and Nations League March 2035: 11 by 7, 1 by 6 | none |
| 2023, rules on, to 2030 (and March 2031) | Nations League 2029: 5 by 7; 2031: 12 by 7. Cup of Nations' qualifying 2028: 17 by 7 to 11. Asian Cup's 2024: 3 by 8 | none |
| 2025, rules off, to 2030 (and March 2031) | not run | none |

In all of them: no box, no fault, every tie has two legs, the second after the first, no nation plays on two days running in these competitions, and no leg went past its competition's update day.

In main two nations (Sao Tome & Principe, Chad) had two matches on one day in March 2028 and 2032, one of them a tie of the Cup of Nations' qualifying. This head has none.

Running careers: a save of main from day 590 (February 2027, the ties of March are made) played on 200 days in both programs gives the same save, byte for byte. A save of main from day 400 (before that draw), played on 330 days here:
24 legs of March 2027 go to their nearest free day, 27 ties, all in order.

What is still moved by five days in Europe is a single semi-final of the Nations League in June 2031. It is no leg, and main does the same.

The rule holds for the UEFA Nations League, not for CONCACAF's (`season_nl_record`). In these careers no match of CONCACAF's was ever moved, so nothing is lost by it.

## Head `03a8cb03`

**NOT READY: one finding, C590, in the text only.** Two commits on main `2ff2b223`, `docs/faults/faults.tsv` and `docs/research/2026-10-18-nations-league.md`. No code. A light pass, and careers for one number.

What can a player no longer see or do? Nothing.

### C590 (low for a player, but the decision rests on it): the ties are up to seven days off, not one to three

`docs/research/2026-10-18-nations-league.md`, the end of the section on F191: "Decision of 26 December 2026: left, because the ties are one to three days off and all are played." The row of F191 says
"one day before or three days after their day". Both hold for March 2025 and 2027. Later editions are further off. The table stops at 2029, with one career.

Played days, main `2ff2b223`, read from the matches with their results. "Planned" are the two days that the game gives the tie before the clash:

| Career | Edition | Ties | Planned | Played |
|---|---|---|---|---|
| start 2025, 3.9.68 data, rules on | March 2031 | 9 of 12 | 22 and 25 March (days 80, 83) | 19 March and 1 April (days 77, 90) |
| start 2025, database 2025, rules on | March 2031 | 11 of 12 | 22 and 25 March | 19 March and 1 April |
| start 2023, database 2023, rules on | March 2029 | 3 of 12 | 24 and 27 March (days 82, 85) | 28 March and 3 April (days 86, 92) |
| start 2024, database 2024, rules off | March 2029 | 5 of 12 | 22 and 25 March (days 80, 83) | 20 and 28 March (days 78, 86), the home sides changed |

So in 2031 three of four second legs are a week late in the author's own data (`gold_cup_qualifying_run.py --years 2025 --rules on --more 4` with `RECOMP_TEST_FIXTURE_HOLD=log`). Every tie is played, the
first leg before the second. In the last row the clash move put the second leg first; the game then took it as the first leg.

Wanted: the row, the table and the reason with the right numbers, and the decision taken again on them by the one who took it.

### Fix agent answer

Right, and with those numbers the ties are not left: they are fixed, on another branch, `claude/national-ties-near-day` at `fbeea321`. It replaces `claude/nations-league-march-ties`, which is not to be merged.

A leg of a tie of two nations goes to the nearest day that the original's own check finds free, four days off at most, the first leg before the second (`fixture_season_end.c` `near_leg`, `fixture_search_day.h`). It holds
for the Nations Leagues and for the ties of the qualifying of the Gold Cup, Africa and Asia. In a career from 2025, March 2031: 11 second legs were seven days late and one tie had its legs in the other order; now 12 legs are two
days early and 11 two days late, and every tie has its order. F193, March 2033: the seven first legs a day late, the second legs on their day.

The rows of F191 and F193 and the table in `docs/research/2026-10-18-nations-league.md` have the new numbers. `gold_cup_qualifying_run.py` judges the days and the order of the legs, and fails on the program before.

**Fixed**, on `claude/national-ties-near-day` `29ec4c41`.

### What holds

- The two draw days are in the original's code as cited: 25 March `0x9191fc..0x919216`, 10 March `0x57e90c..0x57e926`.
- F193 says what I saw in the review of C572.
- Every row has 11 fields, no id twice.
- For the merge: the branch has a conflict in `docs/faults/faults.tsv` with `ac317ac9` and `701b6a0c`, which add or change rows at the same place. All the rows stay.
