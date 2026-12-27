# No Copa America and no OFC Nations Cup in the summer of a World Cup, changing rules off (F195)

Branch `claude/copa-beside-world-cup`, reviewed against main `cb4b09b2`.

## Head `2fa5f53e`

**READY.** New since `0fc070f5`: with changing rules off, and a first Copa America of an even year, the cup is played every four years. The author names it as the owner's choice of 27 December 2026; I have that from the author and from the row F195, not from the owner. Native CI is green.
For the merge: `docs/faults/faults.tsv` conflicts with main, and `docs/TESTING.md` too with `claude/gold-cup-winner`. In my own merge of both I kept all lines, and it builds and plays.

What can a player no longer see or do? In those careers (starts 2002 to 2004, 2015, 2023 on, changing rules off) about every second Copa America. Start 2002: main plays 2004, 2006, 2008 and 2010, this head 2004 and 2008. That is the choice itself.

Played, `RECOMP_GUARD=1`, no box:

| Start, rules off | Result |
|---|---|
| 2002 to 2012, here and in main | the World Cups end on 9 July 2006 and 11 July 2010, no match moved. In main on 15 and 14 July, five matches moved |
| 2003 to 2014 | Copa America in 2004, 2008 and 2012, each with a winner |
| 2024 to 2034 | 2028 and 2032 with 16 teams and a winner; the World Cups of 2026, 2030 and 2034 on their days; none of the Copa's teams has another match in its days |
| 2019, 2005 (800 days) and 2022 with rules on (1150 days), in a merge with main, beside main | equal, byte for byte: careers that the change must not touch |

Seen, no finding: start 2003, summer of 2014. A World Cup match of 6 June is moved to 8 June: Australia plays the group of the OFC Nations Cup from 29 May to 6 June, and that World Cup begins on 4 June. All are played and the final is on its day. It is the edition of 6 teams with its own days, left on purpose (row F195).

`step_year` by reading: a year of an older program between two editions goes to the next year of the line, never back, and the starts with a World Cup in November are out of it.

## Head `0fc070f5`

**READY as code. It waits for the owner's word** (the Copa America of a World Cup year a year later, and what the author's answer to C615 adds). C615 and C616 are Fixed. C617 is a crash that main has too: it is not against this branch, but it is urgent. Native CI is green.

It merges with main `6430bdcb` without a conflict. With `claude/world-cup-48-last-rounds` it has two, in the row F195 of `faults.tsv` and in the text of `world_cup_days_run.py`: the one that goes in second has to join them.

Runs of my own, rules off, `RECOMP_GUARD=1`:

| Run | Result |
|---|---|
| Start 2022 to 2031 | as main again: Copa America in 2026, 2028 and 2030, OFC Nations Cup in June, World Cup in November. No match of the two moved, none of the Gold Cup after 2023 |
| Starts 2024 to 2034, 2026 to 2036, 2017 to 2021, 2003 to 2010 | Japan and Australia are the guests in every year in which the two cups meet (2031, 2033, 2035; 2021; 2007, 2009). No nation in both, no match of the Copa America moved, and no other match of a team of it on its days. In 2021 Japan and Australia have a qualifier the day before the cup begins, not moved |
| Start 2018 in main, saved on days 700, 900, 980, 1040 and 1070, played on here | days 700 and 900: Japan and Australia in 2021, nothing moved. From day 980 on the teams are chosen already: Mexico and Canada stay, both cups are played to the end, as in main. No box |
| Start 2019, here and in main | C617 |
| Same save, 2010 database, 720 days | equal to main, byte for byte |

The two weeks in `season_intl_copa_beside_gold`: right for every start that I played.

### C617. A career begun in 2019 with changing rules off stops for good in August 2024 (in main too)

`season_intl_copa.c`, `copa16` and `zones_edition`. Played twice, start 2019 with its season database, in main `cb4b09b2` and in this head: both end on day 226 of 2024 with "call to 0, which is not a recompiled function (from 0x689bd3)". What a save from before that day does stands below (corrected on 27 December).

The cause: with changing rules off this career keeps the shape of its first Copa America, 2020: two zones of six, and two stages in the object. `zones_edition` asks for the edition by the rules of the start (`season_intl_rule_edition`), and says yes in 2024. `copa16` asks for
the edition of the year itself (`season_intl_edition`), and says yes too, as the real cup of 2024 had 16 teams. The groups are played as zones, and then the knockout is made as that of 16 teams, at stage 3 of an object with two: "goldcup 2024: 2 stages, no room for the knockout". The cup never ends, and the season change
calls a stage that is not there.

Only the start of 2019 has the zones, and only with changing rules off can they meet a year of 16 teams. 2020 and 2022 are played right. A way: `copa16` says no when `zones_edition` says yes.

Played after that in the live version `2cc642fa`: four saves of such a career, each loaded and played on for 300 days.

| The save | Result |
|---|---|
| February 2024, before the draw; April, after it; 21 June, in the groups | all three stop on day 181 of 2024 (30 June), "call to 0" from 0x6848fb, as soon as the groups end. That is earlier than the career that was never loaded: there the place of the missing stage held an old address, here it holds 0 |
| July 2024, the groups over | goes on for the 300 days, and the Copa America of 2026 is set up. That of 2024 has no knockout and no winner |

So the live version has the fault, and every save from before the end of the groups that I played leads into it.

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

### Fix agent answer (C615)

Right, and fixed in `0fc070f5`. `world_cups_in_summer` (`season_intl_rules.c`) reads the career's first World Cup; both rules ask it. A start of 2018 needed it too, for the OFC Nations Cup only. The checks in `test_season_intl.c` (2019 to 2022) failed first.

Played, rules off, 3.9.68 data: starts 2021 and 2022 to 2027. Copa America 17 June to 5 July 2026, OFC Nations Cup 12 to 21 June 2026, World Cup from 18 November 2026, all as in main. Start 2023 again to 2031: World Cups to 18 July 2026 and 20 July 2030.

Also changed here: the OFC Nations Cup of 6 teams (start 2003) has its own days, so the rule leaves it alone. It was played on them before too, but the friendly days looked at November.

What every start year gets, rules off, main beside this head. It comes from the functions of both programs; "played" says which were also played.

| Start | Copa America | Its guests | OFC Nations Cup of a World Cup year | Editions to 2100 | Played |
|---|---|---|---|---|---|
| 2002 | 2004, 2007, 2009..., not 2004, 2006, 2008... | as before | July, as before | 48, not 49 | yes |
| 2003 | the same | Japan and Australia from 2007 | own days, as before | 48, not 49 | yes |
| 2004 | the same | as before | November, as before | 48, not 49 | no |
| 2005 to 2008 | as before | as before | November, as before | as before | no |
| 2009 to 2014 | as before | as before | November, not summer | as before | 2010 |
| 2015 | 2016, 2019, 2021..., not 2016, 2018, 2020... | as before | November, not summer | 42, not 43 | yes |
| 2016 | as before | as before | November, not summer | as before | no |
| 2017 | as before | Japan and Australia from 2021 | November, not summer | as before | to 2022 |
| 2018 | as before | Japan and Australia from 2021 | summer, as before | as before | yes |
| 2019 to 2022 | as before | as before | summer, as before | as before | 2021, 2022 |
| 2023 | 2024, 2027, 2029..., not 2024, 2026, 2028... | as before | November, not summer | 38, not 39 | yes |
| 2024, 2026 | 2028, 2031, 2033..., not 2028, 2030, 2032... | Japan and Australia from 2031 | November, not summer | 36, not 37 | yes |
| 2025, 2027 | the same | as before | November, not summer | 36, not 37 | 2025 |

What a player no longer sees, more than I said before: in the careers whose Copa America moves, main's editions of 2016, 2024, 2028, 2032 and so on have 16 teams and a host country. In the odd years they have 12 teams, and no host after 2019. That goes to the owner with the question.

Known limit, new with the odd years: in a 2015 career the Copa America meets the Confederations Cup. Argentina played both in 2019, two matches on 16 June. Main has the same overlap in starts of 2012, 2013, 2014 and 2016. It is in the row F195.

**Fixed**, on `0fc070f5`.

### C616. Starts of 2022 and 2024: the Copa America of the odd years meets the Gold Cup

`season_intl_rules.c`, `step_year`. With changing rules off a career has a Gold Cup when one was held in its start season. It is played in the odd years, in June and July. After 2024 the Copa America of 12 takes Mexico and Canada as guests, and both are in the Gold Cup too.

| Career, rules off | Main | This head |
|---|---|---|
| Start 2022 | no clash of the two cups | 2027: 8 matches of the Gold Cup and 4 of the Copa America moved, by up to a week. 2029: 9 and 2. In both years the match for third place of the Copa America is played three days after its final |
| Start 2024 | none of the two cups. But the World Cup of 2030 is moved by the Copa America of that summer and ends on 7 August | the World Cup of 2030 ends on its day. Mexico and Canada are in both cups of 2031: 3 matches of the Copa America and 1 of the Gold Cup moved |

It is smaller than the fault that it takes away: every match was played and both cups had a winner. Main has it as well where the first Copa America is of an odd year (start 2018: 2021 and 2023, 8 and 9 matches moved). `season_intl_copa.c:575` tells of
the same clash in 2019, where both cups once stalled, and of its answer: guests from outside CONCACAF. With C615 fixed as above, only the start of 2024 is left of the two. To fix it for the start of 2024, or to write it down as known and tell the owner with the question, is enough.

### Fix agent answer (C616)

Fixed in `0fc070f5`, and it is wider than the start of 2024: by the days of both cups the starts of 2003 and 2026 get it with the odd years, and 2017 and 2018 have it in main (F198, in this branch as the orchestrator asked).

`season_intl_copa_beside_gold`: rules off, the game has a Gold Cup, and the two cups start within two weeks of each other. Then the two guests are Japan and Australia. Not Qatar: it is itself a guest of the Gold Cups of 2021 and 2023, and in my first try (start 2018) it played both cups of 2021. The Copa America of 2019 keeps Japan and Qatar.

New check, `tests/seasons/summer_cups_check.py <save>`: no nation plays two of the World Cup, Copa America, Gold Cup and OFC Nations Cup at once. It fails on main's saves of starts 2002 and 2023 and on that try with Qatar. It passes on saves of starts 2003, 2010, 2015, 2017, 2018, 2021, 2022, 2024 and 2026. The saves of 2021 and 2022 are of the build before the guests changed, which does not touch them.

Still there: in the 2024 career one semi-final of the Gold Cup of 2031 goes from 2 to 5 July and its final to 9 July, because a semi-final of the Copa America is on the same ground that day. No nation is in both, and both cups have a winner.

Found on the way, in main too, F199 (open, its own branch later): in a 2003 career the Gold Cup of 2007 has 11 teams and ends after its groups with no winner.

Same save 2008 and 2021 (rules on): equal. ctest: only the 9 that always fail here.

**Fixed**, on `0fc070f5`.

### What holds

| Run, rules off | Result |
|---|---|
| Start 2023 to 2030, main beside this head | main: World Cups to 5 and 7 August, 26 and 21 matches moved. This head: 18 July 2026 and 20 July 2030, nothing moved in any of the cups. Copa America 2024, 2027, 2029; OFC Nations Cup in November 2026 and 2030 |
| Start 2025 to 2032 | World Cups on their days, Copa America 2028 and 2031, nothing moved |
| Start 2002 to 2010, main beside this head | World Cup finals on 9 July 2006 and 11 July 2010, in main 15 and 14 July. Copa America 2004, 2007, 2009. In 2007 and 2009 one and two nations are in the Confederations Cup of June too, and no match is moved |
| Saves of main's 2023 career on days 370, 400, 430 and 460, played on here for 740 to 800 days | day 370, before the next editions are made: the new years, World Cup to 18 July 2026. From day 400 on: the Copa America and the OFC Nations Cup of June 2026 are played to the end, as in main. No box |
| Same save against main, 2010 database, 720 days | equal, byte for byte |

`ofc_june`: in no career begun in this program did a draw of 2026 or 2030 go to the year before. That line of the log is there in main's careers only. In a 2002 start it is there for 2002, 2006 and 2010, where the rule is not asked. The save between the end of a Copa America and the season change is the one of day 370: right.
