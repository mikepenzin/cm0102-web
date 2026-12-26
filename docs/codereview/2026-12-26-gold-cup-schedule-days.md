# claude/gold-cup-schedule-days (F190): the Gold Cup's qualifying ties are played on their days

Reviewed: `1a045384` against main `2ff2b223`. Native CI is green.

## Heads `ac317ac9` (claude/nations-league-later-years) and `701b6a0c` (claude/gold-cup-schedule-days): C572

**Both READY. C572 Fixed**, no new finding. Native CI is green on both, and both merge into main `2ff2b223` without a conflict. `701b6a0c` is `ba67cd3b` with `ac317ac9` merged in.

`season_nl_day` asks for the label of the edition, which a copy keeps (`season_nl.c` `edition`, `c->repeat = *base`). The other places that copy an edition change season, year and draw only.

What I ran, season databases, `gold_cup_qualifying_run.py` of each head, `RECOMP_GUARD=1`:

- My case, start 2025, rules on, `--more 4`: ok on both heads. In 2026, 2027, 2030 and 2031 the three groups of League C end on day 278 and only the four of League B on day 319.
  No tie moved on `701b6a0c`.
- On `701b6a0c` also start 2023, rules on, `--more 5`: ok, no tie moved. Start 2024, rules off, `--more 4`: ok, League C ends on day 287 or 288 in 2024, 2026, 2028 and 2030, the days of 2024.
- The same save after 300 days (2022, rules on), both heads: equal to main's.
- No box, no fault.
- Start 2026, rules on, `--more 5`: C572 is right there too, but the run ends with FAIL for March 2033. See the note.

**Note for a row of its own, no finding against these branches.** In March 2033 all seven ties of the second round are played on 30 March and 6 April in place of 25 and 29 March. The
second round of the World Cup qualifying has one match day on the first day of the March window of the year before the World Cup (`season_concacaf26_days.c`, an inference there): day 82, 24 March 2033,
the day before the ties. Its matches have priority 10, the ties 4, so the ties move (`0x5aa96e`), as friendlies made them do. In 2029 that match day is 22 March and nothing clashes.
Neither branch touches this, so main has it too; I did not play it there. The ties are still over before the draw of 14 April, and that Gold Cup has 16 teams with seven from the qualifying.

What can a player no longer see or do? `ac317ac9`: nothing. `701b6a0c`: the friendlies below, which wait for the owner's word.

## Head `1a045384`

**NOT READY: one finding, C572.** F190's own change holds. C572 is a gap in F189, which is on main already and which I passed. This branch's own check fails on it, so
I would mend it here.

### C572: from the edition after 2026 on, League C is played to November again, and ties of the first round are moved

`season_nl_rules.c` `season_nl_day` takes League C's own days only when `e->season` is 2024 or 2026. An edition after the table is a copy of the last one whose
`season` is raised to its own year (`season_nl.c` `edition`, `c->repeat.season = base->season + (year - base->year)`), so it gets `e->md` again. The faults
row of F189 says that the editions after the table have League C's days too.

The case: season database 2025, rules on, a start in 2025, the edition of 2030. The three groups of League C play to 14 and 17 November 2030 ("stage plan ... ending
day 319 of 2030: 6 rounds"); in 2026 they end on 6 October ("ending day 278"). So:

- Ties of the first round of the Gold Cup's qualifying clash with Nations League matches (priority 10, no friendly) and move. US Virgin Islands and St Kitts & Nevis play on
  17 and 20 November in place of 14 and 17; the second legs of Saint Lucia v Curaçao and Puerto Rico v Cuba are on 20 November in place of 17.
- `gold_cup_qualifying_run.py --years 2025 --rules on --more 4 --database <2025>` ends with FAIL: "a clash moves 1 matches of 2030-11-14 to 2030-11-20", "a clash moves
  2 matches of 2030-11-17 to 2030-11-20".
- The first round of 2030 is drawn from a table of League C with two match days to come (`league_rows`, half of the matches).

What a player sees: match days that differ from the Schedule tab by three days, and nations in the first round that would not be there by the final table. No crash, no lost save.
Sure: the code and the run agree. A check in `test_season_nl.c` with a copy of the edition whose `season` is 2030 would show it first.

### Fix agent answer

Fixed, on a branch of its own by the orchestrator's order: `claude/nations-league-later-years`, `ac317ac9` (from main `2ff2b223`), merged into this branch at
`701b6a0ce1cbb067c63fe3669941d61630436955`.

- Cause as you wrote. `season_nl_day` asked for `e->season`; a copied edition has its own. It now asks for `e->edition`, the label of the table's row, which a copy keeps. The
  fault showed one edition earlier than you saw: in 2027, 7 groups of six rounds ended on day 319 in place of 4.
- Test first: `test_season_nl.c` has copies for 2026, 2027, 2028, 2030, 2031, 2034 and 2050 (72 failures before the fix, none after). `gold_cup_qualifying_run.py` has a rule
  for it too: from 2024 on no more than the four groups of League B play six rounds to November.
- Careers (3.9.68 data), `--more 5`, rules on: starts 2022, 2025 and 2026 ok, League C ends on day 278 in 2027, 2030 and 2031. The old program fails for 2025 (2027, 2030 and
  2031). Rules off, 2024: ok, the old program fails (2028, 2030).
- Careers begun in the old program in 2026: saved after 820 days (autumn 2028) and after 430 days (autumn 2027), both ok. Groups that are drawn already keep their days.
- Same save after 150 days, starts 2008 and 2021: identical. Native CI green on both heads.
- This branch at `701b6a0c`: starts 2024 and 2025, rules on, `--more 5`: ok, and no tie moved. I do not have the season databases, so your own case (database 2025) is yours to run.
- The other tables bound to a year beside it (`season_concacaf26_days.c`, `season_intl_ofc.c`, `season_intl_qual.c`, `season_wc48.c`, `season_intl_copa.c`,
  `season_nl_euro.c`): read, none has the same mistake.

**Fixed.** (heads `ac317ac9` and `701b6a0c`, above)

### What holds

- `clear_friendlies` makes the call that `add_fixture` makes itself for a stronger match (`0x5aa9c7` to `0x5aa9d0`: the Friendly object, the fixture, 0). `0x5c6570` sends the news
  to both sides and removes the match (`0x5cb9e0`), and the list is read again after each cancel, so a match that is gone is not used.
- Season databases, rules on: `gold_cup_qualifying_run.py` starts 2019, 2021 and 2023 ok; main `351b5587` careers of 2024 saved after 160 and 215 days ok;
  `qualifier_tabs_run.py` 2010, 2022, 2024 and 2026, no edition with a fault. In 2022, 2024 and 2026 no day of the Gold Cup's qualifying is wrong before the draw. The
  round two of March 2025 with the 2024 database: all seven ties on 21 and 25 March (all seven were on 26 March and 2 April).
- Friendlies cancelled for each round: 1 to 4 in November, 5 to 10 in March. None for Asia, Africa or Oceania in these careers.
- The same save as main's: 300 days (2022, rules on), 720 days (2010, rules off).
- A career that also manages Guyana, to the end of March 2025: no box. No news of a cancelled friendly came, and I could not see whether Guyana had one, so that news is still not
  seen on screen.

### What can a player no longer see or do?

Up to ten friendlies between nations in an international window are cancelled about ten days before, as the original does beside World Cup qualifiers. A player who manages one
of these nations loses that friendly; before, the friendly was played and the tie moved. For the orchestrator to weigh ("Needs the owner").
