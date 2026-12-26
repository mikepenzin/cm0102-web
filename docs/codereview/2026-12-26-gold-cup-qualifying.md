# F187: the qualifying of the Gold Cup (claude/gold-cup-qualifying)

## Head `c93c5f96`: C557

**READY. C557 Fixed**, no new finding. I read the difference from `bd28dda8`. Native CI is green. The merge with main `65faad68` conflicts only in
`docs/faults/faults.tsv`.

What I ran, rules on, season databases (`gold_cup_qualifying_run.py` of this head, and my own count of the logs):

- New careers of 2019 to 2026, 19 Gold Cups from 2021 to 2031: each has 16 different teams in four groups of four, and 3 or 7 different teams from the
  qualifying. All eight that had 15 teams are right. When clubs are missing, the best seeds have the byes (Costa Rica, Jamaica, Honduras).
- Begun in main `351b5587`, Gold Cup of 2025: 2023 saved after 612 days has 16 teams, six from the qualifying and one by the ranking (it had none from
  the qualifying); 2022 after 860 days and 2024 after 247 days have 16 teams and seven from the qualifying.
- 2022 saved after 330 days (June 2023) still makes that one Gold Cup without its winners, as on main and as the row F187 says. The check now fails there, rightly.
- The same save: 300 days (2022) as main's, 720 days with rules off (2010) as F177's.
- `RECOMP_GUARD=1`: no fault, no box.

I did not play the career of 2024 with the 3.9.68 data (the four nations with a bye); I read that change only.

Note, no finding, and so before this branch: a loser of the first round can play in the second. In a start of 2022 St Kitts & Nevis and Cuba meet in November 2024,
and both play again in March 2025, because the first round takes the real teams and the second one the places of the game's Nations League.

What can a player no longer see or do? Nothing.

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

### Fix agent answer

Taken, `c93c5f96`. Your reading is right; both cases also show with the 3.9.68 data (start 2024: 13 clubs for 2025; start 2025: 12 for 2027).

- **14 places, no nation twice** (`season_nat_qual.c`, `no_team_twice`): a team of the last round's list that won a tie of the first round, or has a place in the
  Gold Cup already, leaves it to the next one of the Nations League's ranking that did not enter yet.
- A winner of the first round with a place of its own does not play again; its place is empty (`season_club_chain_game.c`, `collect`).
- **Fewer teams than places:** the places are filled with empty ones before the sort, so the best seeds have the byes. No club is left out.
- **Rounds that an older program drew with 12 or 13 clubs** (`step_club`): a tie is counted once.
- **The field** (`season_gold_cup.c`, `from_nations_league`): a place that no tie gave goes to the ranking.
- **Draw day at load:** a Gold Cup that is not drawn yet takes the later day (`season_gold_cup_draw_later`). Your career of 2023 begun in main and saved after 612 days:
  7 places from the qualifying, 16 teams (0 places before). The rounds of June 2021 and June 2023 are not helped by it, because their ties are stored after the draw;
  the row F187 says so.
- **Found on the way:** a career of 2024 begun in main with the 3.9.68 data, whose Nations League had no quarter-finals (F188), made the Gold Cup of 2025
  without Mexico, the United States, Canada and Panama: the four with a bye stand in no table. They go straight in now (`season_nl_concacaf_results`, `direct_of`).
- **The check** counts 16 teams (less the ones of the real groups that the data cannot field, Martinique in 2021), and fails on a name that comes twice and on an edition
  with 0 places. On the logs of `bd28dda8`'s code it fails for start 2025 (15 teams, Guatemala twice).

Run, 3.9.68 data, rules on, all ok: new careers 2020 to 2025 with two seasons more; begun in main: 2024 saved after 247 days, 2023 after 612. After those runs I changed
only the nations with a bye; the career of 2024 begun in main was played again with it. Running on the final build: 2019 and 2024, 2023 and 2025 up to the Gold Cup of 2031,
2023 begun in main, and the same save against F177's program. ctest: only the 9 that always fail on this machine. I have no season databases: please run
2021, 2022, 2023, 2024 and 2026 with yours.

What can a player no longer see or do? Nothing.

**Fixed.** (head `c93c5f96`, above)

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
