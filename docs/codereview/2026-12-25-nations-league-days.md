# F185: the days of the Nations League semi-finals (claude/nations-league-days)

## Head `bad6a8ea`

Against main `351b5587`. **READY, no finding.**

I read the original at the cited addresses: 0x51ec3d to 0x51ec47 tests the flag 0x100 of the round, 0x51ee8a takes the weekday of the slot
(+0x27) and 0x51ee95 makes the date of that weekday, 0x51f0b3 marks the slot as taken. An empty slot is a Monday. The same path also writes the
slot's hour and kind into the match, so I compared the whole match records, not only the day.

### What I ran

| Run | Main | This branch |
|---|---|---|
| New game of 2022, CONCACAF finals of 2024 | semi-finals Monday 18 March | Thursday 21 March, final Sunday 24 March |
| A save of January 2025 (start 2024, made by main), UEFA finals not drawn yet | Monday 2 June 2025 | Wednesday 4 June, final Sunday 8 June |
| The same career saved in April 2025, UEFA finals drawn, 70 days on | md5 f4d93d0fa9 | the same save: finals that are drawn keep their days |
| The same career, CONCACAF finals of March 2025, drawn before the save | Monday 17 March | Monday 17 March, as above |

The stadium of a semi-final comes out the same way as before (the first side's own, as in the final's round). Hour and kind are now those
of the final's round, where the empty slot gave 0 before. No fault, no access out of a block, no message box. CI is green on this head.

`season_nl_run.py` on my databases (October 2018 I do not have, so 2018, off, save and repair are not run):

| Run | Main | This branch |
|---|---|---|
| 2020 | not run | ok (UEFA semi-finals 2 June 2021) |
| 2022 | FAIL: flag; "not all of League A" | FAIL: "not all of League A" |
| 2024 | FAIL: flag, twice; "not all of League A" | FAIL: "not all of League A" |
| 2010 | FAIL: Gold Cup 2011 of 12 teams | the same FAIL |

The new test of the flag is red on main and green here. The other FAILs are on main too and have nothing to do with this branch: the
CONCACAF finals hold nations with byes, which no group of the draw names, and my 2010 database cannot field Guadeloupe (11 teams).

### Notes, no finding

- The table has one day for both semi-finals. In life those of 2025 were on 4 and 5 June. A filled list of match weekdays is how the original
  spreads them (the Euro); nothing asks for it here.
- `docs/faults/faults.tsv` and `season_nl_run.py` name `tests/seasons/qualifier_tabs_run.py`, which is not on this branch or on main
  (it comes with F177). Until then those two lines point at nothing.

### What can a player no longer see or do?

Nothing. The semi-finals are played two or three days later, and the players called up are away from their clubs on those days instead.
