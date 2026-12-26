# F187: the qualifying of the Gold Cup (claude/gold-cup-qualifying)

## Head `d48b9ca1`

Built on F177 (`446129af`); I read the ten files of the difference from it. **NOT READY: one finding, C557.**

### C557: the Gold Cup from 2025 on is often made with 15 teams

`season_gold_cup.c`, `from_nations_league`; `season_club_chain_game.c`, `step_club`, `collect` and `draw_knockout` (not changed here, but their results
count only now).

The last round of this qualifying has 14 places, seven ties. It often gets fewer clubs: its first round takes the real teams of the table (Cayman Islands v
Guadeloupe and three more), the second one the places of the game's own Nations League, and a nation that is in both counts once. Then:

- **12 clubs:** six ties are drawn. For the seventh place `step_club` takes the seventh seed. That club is in a tie that was counted already, so
  its winner comes twice, and `from_nations_league` drops the second. One place stays empty.
- **13 clubs:** `draw_knockout` takes the last club away (`n--`) before it sorts them by rank. So the last one of the sources goes, not the weakest, and it
  gets no bye. When it is among the first seven seeds it qualifies without a match; when not, a winner comes twice as above.

Seen in new careers with changing rules on, each with the season database of its start:

| Start | Gold Cup | Clubs in the last round | Teams in the Gold Cup | Twice in the places |
|---|---|---|---|---|
| 2021 | 2025 | 12 | 15 | Puerto Rico |
| 2022 | 2025 | 12 | 15 | Curaçao |
| 2023 | 2025 | 13 | 15 | Belize |
| 2023 | 2027 | 13 | 15 | Guyana |
| 2024 | 2025 | 13 | 16 | none: Puerto Rico qualifies without a match |
| 2024 | 2027 | 12 | 15 | Panama |
| 2025 | 2027, 2029 | 14 | 16 | none |
| 2025 | 2031 | 12 | 15 | Belize |
| 2026 | 2027 | 12 | 15 | Curaçao |
| 2026 | 2029 | 14 | 16 | none |
| 2026 | 2031 | 13 | 15 | Belize |

One group then has three teams. Without this branch the five of these eight that I also have (2022, 2023 twice, 2024, 2026 with the Gold Cup of 2027) had
16 teams: a tie ended after the draw, no winner counted, and the ranking filled the field. So the branch brings the winners in and
leaves one place empty in return. The game plays on, no error box. Sure: the runs, and a log of my own in the two functions for the start of 2024.

`gold_cup_qualifying_run.py` says ok in all of these. It counts the names of the places, the double one too, and does not count the field.

Wanted: 16 teams whenever the data has them; each place of the qualifying for one team that won it, or that has a bye by a rule; and a check that
counts the teams and fails on a name that comes twice.

### Running careers

What is drawn stays, nothing stored is rewritten.

- Saved before a round is made, the Gold Cup gets its winners: 2022 begun in main `351b5587`, saved after 600 days (March 2024), played on: the seven of 2025 are in.
- Saved between the making of a round and the draw (5 to 15 days), the ties already have main's wrong days, so that one Gold Cup is made without its
  winners, as on main today: 2019 saved after 712 days, 2022 after 330 and 338, 2023 after 612. No new harm, so no finding. For 2025 and 2027 it would be enough to
  move the draw day behind the stored ties at load. If that is not done, the row F187 should say it.
- The check says ok for the career of 2023 saved after 612 days, with "0 places from the qualifying" in its log: the round was drawn before the save, so
  the check does not know its ties. An edition with 0 places after its qualifying was played should fail.

### What I ran

- `gold_cup_qualifying_run.py`, rules on, new careers: 2005, 2012, 2014, 2017 and 2019 to 2026 with my season databases, two to four seasons more. Every
  round of ties begins at most four days from its day. The rounds of 2021 and 2023 are played before the Gold Cup and all three winners are in it (starts 2019 to 2022).
- Five careers begun in main (above).
- The same save: 300 days, 2022 database, as main's file; 720 days, 2010 database, rules off, the same file as F177's program (`a02a9a14`).
- `RECOMP_GUARD=1` in all: no fault, no box.
- Read: the new day for a match at one ground, the bound from the chain, the draw day 16 days after ties at home and away. No fault found. Two ties
  at one ground on one day go through `add_fixture` 0x5aa680 with its clash search switched off, as F172 does it.

### What can a player no longer see or do?

The 16th team of the Gold Cup (C557). Nothing else: the draw of the Gold Cup comes two weeks later in years with ties at home and away, as it did in 2025.
