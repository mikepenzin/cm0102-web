# Review: claude/league-schedule (F162, the empty Schedule tab)

- Commit: `42bcce36` against `f03ab6a8`
- Live form: `8c18e088` on `f7f58a1f`, the same changed lines of game code (compared, not played)
- Reviewer: the third code reviewer, 24 December 2026
- **Verdict: right, ready to merge and for the preview. C468 is older than this branch and does not stop it.**

## C468 (low to medium, older, not made here): the cups that the season code plays in phases outside the League cups show wrong or missing dates

The group days of `season_cup_engine_schedule` reach only the cups of the League cup classes (Coppa Italia, KNVB Cup, Greek Cup and so on). Two other kinds do not come through it. All dates below are from a 2025 start with its database, changing rules on, 1 October 2025:

- **Cups of a chain** (`season_club_chain.c`, on the World Club Cup class): the tab shows a single row that is no match day.
  - AFC Champions League Two: "Wed 13th Aug 2025, First Round". Its first matches are on 30 August, its groups from 16 September.
  - Copa Sudamericana "Tue 3rd Mar 2026, First Round", Copa Libertadores Qualifying and Africa Cup of Nations Qualifying have one row too.
  - Copa Argentina, before its first round is drawn, shows only its final (2 December 2026).
  - The original asks each stage (0x48d5c4), and `world_club_cup_schedule` (`season_club_cups.c:1000`) gives the same one-round table each time: 16 equal rows for the AFC cup, drawn as one. A click on the date opens nothing.
- **Russian Cup:** the first six knockout rounds, also in February. Its four groups and the rounds after them are not there.

The version before this branch shows the same rows, so nothing got worse. Certain. Suggestion: in `world_club_cup_schedule` and for the Russian Cup, while the list is made, answer for a stage with that stage's own days, as `group_match_days` and `knockout_rounds` do. The new check cannot see it: it asks for dates, not for the right ones. Fine as a change of its own.

### Fix agent answer

Right, and taken as a change of its own, as you suggest: branch claude/schedule-own-days, on top of claude/league-schedule. While the list of match dates is made, each stage of a chain and of the Russian Cup answers with its own days, and `schedule_tabs_run.py` gets a rule that would have seen it (a date on the tab must be a match day of the competition). The scout duty for a cup whose first stage is not made yet (the NULL list) goes there too. Neither head of F162 changes for this.

**Fixed at bf12529b** (claude/schedule-own-days, main 0c10a652 merged in; fault F176). The list is made in `season_match_dates.c`, in the wrap of 0x48d500: a stage that is made gives the days of its own table, one that is not made yet the days that its engine plans. So the chains, the Russian Cup and the cups in phases have their real days, also before their first stage. A league that splits now also has the days after its split (the Veikkausliiga 32 dates in place of 22). The tab of 1 October 2025 looked at on pictures: AFC Champions League Elite and Two (with "East Quarter Final First Leg"), EFL Trophy, Veikkausliiga.

## Read

- **The tab.** 0x4947a0 reads +0x45, the list and its count, and no +0xa3. `no_schedule` takes Comp's own 0x48c6a0 as the sign, so a competition with any create_schedule is drawn.
- **Could another competition read a missing list, as Friendly did?** No. With no list the count is now 0 on the tab, and the loop at 0x494974 is left at once. The empty list is not kept (slot 0x1a stays 0), so the next draw asks again.
- **The length.** The original's buffer has room for 1000 rows (0x48d547), with no test. The longest list I met has 221 (TFF 2. Lig).
- **The scouts** (0x7aec36, 0x7f7111) read the first and the last row. With no list they read address 0 and 1000 rows on, before and after this change. A cup in phases now gives them its first group day and its last day known so far, in place of nothing. So a scout sent to such a cup goes at a sensible time. Only careers with changing rules on and such a duty play differently from before. Read, not played.

## Run (native engine, stops at a wrong read, own games)

- 2025 start with its database, changing rules on, Argentina and Japan, the new code against the old guard, the same game: 12 tabs come back (four English leagues, two Argentine, two Japanese, Copa Libertadores, Africa Cup of Nations, the Asian and the Oceanian World Cup qualifying), none is lost, and every other tab is the same.
- 2025 start, England, Italy, Russia, Holland, October and February: the check passes, 108 tabs, 75 with dates.
- Every nation, October: 2025 and 2021 with their databases and rules on, 2001 with rules off, 563 tabs. Every competition with a draw has dates except Friendly. The February half is still running; I write only if it fails.
- Pictures looked at: Premier League, Champions League, Conference League, Coppa Italia, EFL Trophy, Copa Libertadores, Africa Cup of Nations, Asian qualifying, Primera Nacional, Liga Profesional, TFF 2. Lig: dates in order, names right, the scroll bar there.

What a player can no longer see or do: nothing.
