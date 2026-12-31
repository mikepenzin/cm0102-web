# The bench of the EFL Trophy in 2020/21 (F212)

Branch `claude/bench-by-season`, one commit on `origin/main` b84ac7ec. One row of data, its generated table, tests.

## Head `67641982`

READY, no finding. Native and Web are green.

What can a player no longer see or do? Nothing. In a game that starts in 2020/21 the Trophy names 7 substitutes in place of 5, and 3 are used as before.

### What I checked

- **The row changes nothing else.** The joined counts of all 173 competition files in the rules and tie rules tables, 2001 to 2026, from this head and from main: one line differs, `eng_auto_cup` 2020, from no count to 3 used and 7 named. `make_tie_rules.py --check`: up to date.
- **The test.** `test_season_subs.c` passes; with main's table its 6 checks about the Trophy of 2020 fail.
- **The sources.** The BBC says that the change to five "does not include the Carabao Cup or Papa John's Trophy". The line-ups of the final of March 2021 on Wikipedia have 7 substitutes on each side.
- **A game, also with changing rules off,** which the author had not played: start 2020 on the base data, England, up to the end of 2021/22. Off: the Trophy has 3 and 7 in both seasons. On: 3 and 7, then 5 and 7. No error box, both end well.

### Older than this branch, not part of it

The same gap is there for other competitions in a game that starts in 2020 or later: the season has no count, an earlier season has more than 5 on the bench, and nothing from before 2020 is carried over, so the class's own number stays. The one league is Russia's Premier League in 2020/21 (`rus_prm`: 2019 has 9 named, 2020 has no count, 2021/22 has 12, which the game holds as 9). Among the cups are the Russian Cup (no bench from 2020 to 2024) and the Turkish and Northern Irish cups of 2020/21. Found by reading the tables, not played. Some others in that list were not held in those seasons. Whether to look for sources is the orchestrator's choice.

### Not checked

Same-save (the author ran it for 2008 and 2021), a match of the Trophy played by a person, a save from before.
