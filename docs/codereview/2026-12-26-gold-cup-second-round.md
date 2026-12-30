# claude/gold-cup-second-round (F189): a nation out in the first round of the Gold Cup's qualifying no longer plays in the second

Reviewed: `2b2f0617` against main `6420a293`. Merges into main `157eeea0` without a conflict. Native CI is green.

## Head `2b2f0617`

**READY.** No finding.

What I read: the whole difference. League C of 2024-25 and 2026-27 has its own days in September and October (`season_nl_day`), used by the draw and by the
days shown before it. A career whose League C is drawn already takes the table when each nation has played half its matches (`league_rows`). The list of round two
skips every nation that entered round one (`no_team_twice`).

What I ran, season databases (`gold_cup_qualifying_run.py` of this head, `RECOMP_GUARD=1`, and my own count of the logs):

- New careers of 2020 to 2026, rules on, all ok. In no edition of the qualifying do both sides of a first round tie play in the second. Every Gold Cup from 2021
  to 2031 has 16 different teams. My case, a start in 2022: the first round now has British Virgin Islands v Bermuda, Cayman Islands v Cuba, Dominica v Puerto
  Rico and Anguilla v Grenada, the nations of that career's own Nations League; Bermuda, Cayman Islands, Dominica and Grenada go on, the other four do not.
- Begun in main `351b5587`, played on in this head, all ok, the Gold Cup of 2025 with 16 teams and seven from the qualifying:
  2022 saved after 830 days and 2024 after 100 days (League C drawn, round one not yet): round one has the career's own nations;
  2022 after 860 days and 2023 after 480 days (round one drawn): that round stays, and one side of each of its four ties is in round two. The check cannot see this
  case, because the log has no first round; I compared the ties by hand.
- `qualifier_tabs_run.py`: 2022, 2024 and 2026 with rules on, 2024 with rules off, no edition with a fault.
- The same save: 300 days (2022, rules on) and 720 days (2010, rules off) equal to main's before the branch.
- No fault, no box, no "real nations beside the game's own Nations League".

Not run: the 3.9.68 data (the author ran it), so the change for a League A without fifth and sixth places I only read.

Note, no finding, and the same before this branch: the two legs of round two in 2025 are shown before the draw 5 and 8 days earlier than they are then played. They are
still over before the draw of the Gold Cup.

What can a player no longer see or do? Nothing. League C's match days are earlier, as in 2024 in real life.
