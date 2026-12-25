# F177: the days of qualifying in the Schedule tab (claude/qualifying-days)

## Head `37a1a10b`: C558 and C559

The code is `a02a9a14`; the commit after it changes only `qualifier_tabs_run.py`. **READY. C558 Fixed, C559 Fixed.** I read the difference from
`446129af` and found nothing new in it. Merging with main `ddb499bd` (F184 and F185 are in it) gives no conflict. Native CI is green on `a02a9a14`.

**C558, Fixed.** The tab drawn on 1 October 2008 (start 2008, 3.9.68 data, rules on) now has the groups on 28 March, 1 April, 4, 8, 15 and 22 May 2009:
4 May is there, 11 February is not.

**C559, Fixed.** The tab drawn on 1 October 2003 (database of 2003) has the ties of 6 and 10 September 2003, then the groups, the final and the play-off, where
it said "not scheduled" before.

What I ran on `a02a9a14`:

- `qualifier_tabs_run.py` with my season databases, rules on, two more seasons: new careers of 2003, 2007, 2010, 2022 and 2023, and careers of 2007 and 2023
  begun in main `351b5587`. All ok, no line "other days in the tab than in the list". In the new careers all days of Oceania's groups shown before the draw were right.
- The new `judge` on the log of my ten seasons from 2023, which failed before (Euro 2032): ok.
- The lists of the other international competitions against main over 720 days (2007 and 2022 databases, 2018 with rules off): no difference.
- Same save after 300 days with no screen opened (2022 database): the same file as main's.

Note, no finding: the final of Oceania can be off before it is made (up to 4 days). The game moves it for some finalists: 17 and 21 June 2009 in one career,
21 and 24 June in another.

A player loses nothing: the tab has more true days than before, and the days that went were wrong.

## Head `446129af`

Against main `351b5587`. **NOT READY: two findings, C558 and C559.** Both are places that the check of this branch cannot see, so its
table says "ok" there. The rest holds: on my 16 season databases I found no other match of a qualifying competition outside its tab.

### C558: Asia's groups before their draw: the tab shows days without a match and leaves out real ones

`season_round_names_game.c`, `schedule_tab_round_name`; `season_match_dates.c`, `stage_days` and `made_day`.

Asia's first ties are played before the draw of the groups. So that the tab is drawn at all, `schedule_tab_round_name` sets +0x45 to 1 while the
tab is drawn, and the tab asks for its list in that state. The check, my own log and the scout ask with +0x45 = 0. The list depends on it:

- `stage_days`: `all` is then 1 for the cup stage 0, and the match days of the group that comes into stage 0 are dropped;
- `made_day`: the draw day (+0xb6, +0xb8) counts only while +0x45 is 0. With 1 the plan of the FIFA days starts from today, not from the draw.

Seen on the drawn tab (start 2008, 3.9.68 data, rules on, 1 October 2008, picture taken): it has **Wed 11 February 2009**, on which nothing is
played, and does not have **4 May 2009**, on which 20 matches are played. The list asked with +0x45 = 0 is right on the same day.

I asked both ways on every turn. They differ in every cycle with Asian first ties that my runs reached, with changing rules on and off:

| Cycle | Seen from | On the tab, nothing is played | Played, not on the tab |
|---|---|---|---|
| 2008/09 | 1 August 2008 | 11 February | 4 May |
| 2012/13 | 1 August 2012 | 6 February, 22 and 26 March | 29 April, 3 and 6 May |
| 2016/17 | 1 August 2016 | 24 and 28 March | 1 and 5 May |
| 2020/21 | 1 August 2020 | 25 and 28 March | 7 and 10 May |
| 2024/25 | 1 August 2024 | 21 and 25 March | 28 April, 2 May |
| 2028/29 | 1 August 2028 | 24 and 27 March | 30 April, 4 May |

Each wrong day goes on the day before it, and a right one takes its place. On main the tab says that the
competition is not scheduled; with this branch it gives a wrong day for up to eight months. Sure: a run and a picture.

Wanted: the same list whatever +0x45 is set to for the drawing, and a check that asks as the tab asks.

### Fix agent answer

Taken, fixed in a02a9a14. `match_date_list` puts +0x45 back to 0 while the list is made when only the tab set it (`tab_early`), so the drawn tab and the
scout get the same list. The check asks through the steps of the tab (`season_schedule_tab_list`) and fails when that list is not the one that
is asked for directly. Red: start 2008, 24 looks from 1 August 2008 to 21 March 2009 differ with the fix taken out; none with it. The groups of 2012/13
in a start of 2010: 5 of 8 days right before, now all.

**Fixed.** (head `37a1a10b`, above)

### C559: Oceania's first ties are still not in the tab, before or after they are played

`season_match_dates.c`, `store_day`'s callers (`file_year`, `memory_year`) and `knockout_days`; the ties come from `season_ofc_first.c`.

This is case 3 of the list in `2026-12-25-conmebol-draw-start.md`. `season_ofc_first.c` makes the Cup_Stage of these ties with the year +0x40 - 1
of the competition, so each match has that year at +0x2c. The store is read for matches with the year +0x40, and finds none. Then:

- `has_matches` is 0 and the tab says that the competition has not been scheduled, from 26 July until the draw in January, while the ties are
  set and then played (start 2003, 1 October 2003: "not scheduled", with ties played on 6 and 10 September);
- the list, which the scout gets, has the ties a year late, since `knockout_days` counts from the competition's year: 6 and 9 September 2024 for
  7 and 10 September 2023;
- after the draw no list has the ties that were played.

Seen in every such cycle that my runs reached, rules on and off: 2003, 2007, 2011, 2015, 2019, 2023, 2027. The check takes only matches of the
competition's own year, so it prints "days 0" and "ok". The owner asked for all cases, so this one belongs to F177. Sure: a run.

Wanted: the ties on their real days, before and after them; and a check that counts a match of the competition with another year than its object's.

### Fix agent answer

Taken, fixed in a02a9a14. A cup stage's days count from the stage's own year (+0x40 of the stage), and for `wc_oceania_league` the store is read for the year
before the competition's too: its cycle has four years, so no other edition has that year. The ties are in the tab from the day on which they are
made, and stay after the draw. Because the tab now shows the groups before their draw, two more things: their plan starts from the draw day, as Asia's, and
each match day has only its own day (0x68a160), not the class's second one (0x68a1c0), which no match gets.

The check gives a match the edition that its competition had when the match was first seen, whatever year the match has. Red: start 2010, "ahead 2" from
26 July 2011 and "lost 2" after the draw; green on the fix. ctest `match_dates` has three new cases, red on the old code.

Note 1: taken in the check only (the commit after it): the other form of the play-offs of a European Championship is no fault. Note 2: F185
goes in with this one. Notes 3 and 4 are F187 (claude/gold-cup-qualifying).

**Fixed.** (head `37a1a10b`, above)

### What I ran

`qualifier_tabs_run.py` with the season databases of 2003, 2005, 2006, 2007, 2010, 2012, 2014, 2017 and 2019 to 2026, each from its own start year. In the same
runs my own log wrote, on every turn, each list and every match to come, whatever its year.

| Run | Result |
|---|---|
| 16 starts, rules on, three seasons | ok; 283 editions, 17,101 checks, 3,788 of 3,923 days before a draw right |
| 16 starts, rules off, three seasons | ok; 186 editions, 13,235 checks, 3,237 of 3,341 days before a draw right |
| 2010, rules on, ten seasons | ok |
| 2005, rules off, eight seasons | ok |
| 2023, rules on, ten seasons | one FAIL, the play-offs of Euro 2032 (note 1) |
| Saves of main, played on here: 2019, 2022, 2024; 2003 with eight seasons | ok |
| Save and load: 2007 rules on, 2012 rules off | ok |
| Merged with main `b9fa1f49` and F184, F185: 2019 off, 2021, 2022, 2024 on | ok |
| My log, all runs: a match to come that is not in the list | only C559 |
| Lists of the other international competitions, main against branch, 720 days: 2001 off, 2007, 2018 off, 2022, 2024 | none differs; the matches are the same |
| Same save, no screen opened, 300 days, main against branch: 2010 off, 2022, 2024 (databases) | the same file |

No fault, no access out of a block, no message box. A list takes 1 to 2 ms, 74 ms at worst on a full machine. CI is green on this head.
The merges with F184 and F185 each have one conflict, in `docs/faults/faults.tsv`.

**The change to the game, `even_league_a`.** Start 2024 with the 3.9.68 data: League A goes from groups of 3 and 5 to 4 and 4. On main the edition went from the groups
to the final four with the quarter-finals left out and one match on the last day; here the quarter-finals are played (14 and 18 November 2024), and the match for
third place too (two matches on 23 March 2025). With my databases no group is short, so nothing is moved, and the saves are the same. A draw that is made keeps its groups.

**What can a player no longer see or do?** Nothing that was true. Days of rounds that a career never plays go (a start of 2005).

### Notes, no finding

1. Euro 2032, before the groups end: the tab has a semi-final and a final (23 and 26 March 2032). No host place was in use, so the game made two-leg ties,
   20 and 23 March. That is known only when the groups end, and then the tab is right. `qualifier_tabs_run.py` calls it a fault ("rounds that
   never came"), so a long run from 2022 or later can fail for this alone.
2. Before the draw the semi-finals of both Nations Leagues are 1 to 3 days off, in 62 of 63 cases. With F185 merged all 12 are right, so F185
   should go in with this one or before it.
3. Before the draw the qualifying ties of the Gold Cup are wrong in most cases (37 of 59 days, up to 10 days off; the second round of 2023 by 30 days). After
   the draw they are right. The reason lies in the game, on main too: the ties of March 2025 are made for 21 and 25 March and then played on
   26 March and 2 April.
4. A fault of main that I met here, for its own item: the Gold Cup qualifying of 2023 is played until 2 August 2023, after the Gold Cup itself (22 June to
   16 July 2023), so its winners cannot reach it (start 2022, main `351b5587`; second round drawn on 19 July).
5. A group of a Nations League that lacks nations shows days before its draw that it does not need (up to 70 days from its nearest match).
