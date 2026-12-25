# F182: South America's World Cup qualifying in a new game (claude/conmebol-draw-start)

## Head `da4a17b1`

Against `38a6351f` (claude/schedule-own-days, reviewed). **READY, no finding.** Merge it after schedule-own-days.

What changes: on the first running day of a season, and after a load, `season_intl_conmebol_day` (`src/recomp_rt/win/season_intl_qual.c`)
gives a section that is not drawn yet the real days and the day of the draw, when its first real round is still ahead. The original sets the
day of the draw to January of the campaign year (`set_up_rules` 0x921040: 0x921118 and 0x921133), the draw compares today with it
(0x921195 to 0x9211f6) and +0x45 says that it is made. I read those addresses; they do what the comment says.

### What I ran

Whole careers on season databases, with a log of my own in a throwaway copy: on each day, for every World Cup qualifying competition, the
days of the tab's list (0x48d500) beside the days of the matches in the fixture store.

| Start | Rules | Days | South America |
|---|---|---|---|
| 2003 | on | 850 | 18 rounds, 90 matches, each real day; one match (Chile v Brazil) goes from 9 September to 11 October 2003, because a club of the Copa Sudamericana plays the day after |
| 2006, 2007 | on | 1200, 850 | 90 matches from 13 October 2007 to 14 October 2009, all on the tab's days |
| 2010 | on | 1200 | 72 matches (nine teams, Brazil is the host) from 7 October 2011 to 15 October 2013, all on the tab's days |
| 2014 | on | 1200 | 90 matches from 8 October 2015 to 10 October 2017, all on the tab's days |
| 2019 | on | 850 | 90 matches from 8 October 2020 to 10 October 2021, all on the tab's days |
| 2022 | on | 1200 | 90 matches from 7 September 2023 to 9 September 2025, all on the tab's days |
| 2023 | on, off | 850 each | six rounds in the autumn of 2023, six in 2024, then 2025: the same with rules on and off |
| 2023, old build | on | 850 | the fault: first round on 22 March 2024 |
| 2022, old build for 300 days, then this build for 700 | on | 1000 | the save of 11 May 2023 has the draw in January 2024; the new build moves it to August 2023 and the first round is on 7 September 2023 |
| 2005, 2012, 2020, 2024 | on | 500 to 600 | not touched by this change, as the author says |

The start of 2005 goes over into the next cycle (July 2006): its draw is in September 2007 and its days are the real ones. All runs end with
code 0; no fault, no access out of a block, no message box. CI is green on this head.

### What can a player no longer see or do?

Nothing. In a new game of the twelve start years the ten rounds of 2024 (or the year that matches it) become the real ones, from the
autumn before. A career whose draw is made stays as it was.

### Limit, known

A game that starts in the second year of a cycle (2004, 2008, 2012, 2016, 2020, 2024) has its section drawn at the start on the original's
table, so its Schedule tab and its days are not the real ones (2020: 50 of 60 matches are more than 3 days from every day of the tab). The
author names it; it belongs to F177 (below).

## For F177: every qualifying competition in these runs

Rules on, this head. "Off" is the distance from a match to the nearest day in the tab's list, whatever its stage, on the eve of the match.
The last column counts days that the tab gave as days to come and on which nothing was played.

| Start | Competition | Matches played | On a day of the tab | 1 to 3 days off | More than 3 days off | Farthest | Days of the tab with no match within 3 days |
|---|---|---|---|---|---|---|---|
| 2003 | wc_african_cup | 194 | 89 | 15 | 90 | 32 (2005-06-08) | 6: 2004-07-11, 2005-01-29, 2005-02-26 … |
| 2003 | wc_asia_league | 169 | 113 | 20 | 36 | 205 (2004-10-09) | 3: 2005-05-02, 2005-08-26, 2005-09-16 |
| 2003 | wc_concacaf_cup | 126 | 80 | 9 | 37 | 17 (2004-02-18) | 9: 2004-07-14, 2004-07-28, 2005-02-13 … |
| 2003 | wc_europe_league | 240 | 240 | 0 | 0 | 0 | 0 |
| 2003 | wc_oceania_league | 26 | 9 | 1 | 16 | 581 (2003-09-06) | 4: 2005-04-09, 2005-04-10, 2005-04-11 … |
| 2003 | wc_south_american_league | 90 | 89 | 0 | 1 | 32 (2003-10-11) | 0 |
| 2005 | wc_african_cup | 0 | 0 | 0 | 0 | 0 | 3: 2005-09-03, 2005-10-08, 2005-10-12 |
| 2005 | wc_asia_league | 43 | 23 | 20 | 0 | 2 (2005-08-17) | 0 |
| 2005 | wc_concacaf_cup | 0 | 0 | 0 | 0 | 0 | 5: 2005-08-03, 2005-08-24, 2005-09-25 … |
| 2005 | wc_europe_league | 0 | 0 | 0 | 0 | 0 | 5: 2005-09-03, 2005-09-07, 2005-10-08 … |
| 2005 | wc_oceania_league | 0 | 0 | 0 | 0 | 0 | 2: 2005-12-03, 2005-12-10 |
| 2005 | wc_south_american_league | 0 | 0 | 0 | 0 | 0 | 4: 2005-08-03, 2005-09-03, 2005-10-05 … |
| 2006 | wc_african_cup | 192 | 102 | 0 | 90 | 39 (2009-06-10) | 6: 2008-07-06, 2009-01-24, 2009-02-21 … |
| 2006 | wc_asia_league | 173 | 93 | 20 | 60 | 198 (2008-10-11) | 3: 2009-04-27, 2009-08-21, 2009-08-28 |
| 2006 | wc_concacaf_cup | 126 | 59 | 12 | 55 | 24 (2008-02-06) | 12: 2008-07-09, 2008-07-23, 2008-08-13 … |
| 2006 | wc_europe_league | 220 | 66 | 88 | 66 | 10 (2008-08-20) | 3: 2008-08-30, 2008-10-04, 2009-03-21 |
| 2006 | wc_oceania_league | 24 | 10 | 4 | 10 | 574 (2007-09-08) | 2: 2009-04-05, 2009-04-06 |
| 2006 | wc_south_american_league | 90 | 90 | 0 | 0 | 0 | 0 |
| 2007 | wc_african_cup | 192 | 102 | 0 | 90 | 39 (2009-06-10) | 6: 2008-07-06, 2009-01-24, 2009-02-21 … |
| 2007 | wc_asia_league | 175 | 95 | 20 | 60 | 198 (2008-10-11) | 3: 2009-04-27, 2009-08-21, 2009-08-28 |
| 2007 | wc_concacaf_cup | 126 | 59 | 12 | 55 | 24 (2008-02-06) | 12: 2008-07-09, 2008-07-23, 2008-08-13 … |
| 2007 | wc_europe_league | 220 | 66 | 88 | 66 | 10 (2008-08-20) | 3: 2008-08-30, 2008-10-04, 2009-03-21 |
| 2007 | wc_oceania_league | 24 | 9 | 5 | 10 | 574 (2007-09-08) | 3: 2009-04-05, 2009-04-06, 2009-06-17 |
| 2007 | wc_south_american_league | 90 | 90 | 0 | 0 | 0 | 0 |
| 2010 | wc_african_cup | 194 | 44 | 30 | 120 | 38 (2012-08-15) | 7: 2012-06-16, 2012-07-08, 2013-01-26 … |
| 2010 | wc_asia_league | 172 | 143 | 9 | 20 | 199 (2012-10-12) | 2: 2013-08-23, 2013-08-30 |
| 2010 | wc_concacaf_cup | 126 | 73 | 11 | 42 | 16 (2013-06-11) | 11: 2012-07-11, 2012-07-25, 2012-09-01 … |
| 2010 | wc_europe_league | 220 | 0 | 132 | 88 | 17 (2013-08-14) | 3: 2012-09-01, 2012-10-06, 2013-08-31 |
| 2010 | wc_oceania_league | 24 | 10 | 0 | 14 | 582 (2011-09-02) | 3: 2013-04-06, 2013-04-07, 2013-04-08 |
| 2010 | wc_south_american_league | 72 | 72 | 0 | 0 | 0 | 0 |
| 2012 | wc_african_cup | 135 | 30 | 15 | 90 | 38 (2012-08-15) | 5: 2013-01-26, 2013-02-23, 2013-03-09 … |
| 2012 | wc_asia_league | 175 | 147 | 8 | 20 | 199 (2012-10-12) | 2: 2013-08-23, 2013-08-30 |
| 2012 | wc_concacaf_cup | 66 | 15 | 9 | 42 | 16 (2013-06-11) | 10: 2012-07-25, 2012-09-01, 2013-02-10 … |
| 2012 | wc_europe_league | 236 | 6 | 104 | 126 | 45 (2013-02-06) | 4: 2012-09-01, 2012-10-06, 2013-08-31 … |
| 2012 | wc_oceania_league | 24 | 8 | 4 | 12 | 15 (2013-03-22) | 6: 2013-04-07, 2013-04-08, 2013-04-09 … |
| 2012 | wc_south_american_league | 48 | 0 | 8 | 40 | 33 (2013-06-07) | 7: 2012-08-01, 2012-09-01, 2013-02-20 … |
| 2014 | wc_african_cup | 194 | 59 | 45 | 90 | 53 (2016-09-01) | 7: 2016-06-18, 2016-07-10, 2017-01-28 … |
| 2014 | wc_asia_league | 172 | 142 | 10 | 20 | 171 (2016-11-11) | 2: 2017-08-18, 2017-08-25 |
| 2014 | wc_concacaf_cup | 126 | 63 | 28 | 35 | 23 (2017-06-13) | 9: 2016-07-13, 2016-07-27, 2016-08-17 … |
| 2014 | wc_europe_league | 250 | 75 | 175 | 0 | 3 (2017-06-10) | 0 |
| 2014 | wc_oceania_league | 24 | 14 | 0 | 10 | 583 (2015-09-03) | 0 |
| 2014 | wc_south_american_league | 90 | 90 | 0 | 0 | 0 | 0 |
| 2019 | wc_african_cup | 198 | 78 | 15 | 105 | 98 (2020-10-11) | 7: 2020-06-20, 2020-07-05, 2021-01-30 … |
| 2019 | wc_asia_league | 171 | 109 | 16 | 46 | 208 (2020-10-07) | 6: 2021-05-03, 2021-08-20, 2021-08-27 … |
| 2019 | wc_concacaf_cup | 126 | 75 | 15 | 36 | 16 (2021-03-30) | 13: 2020-07-15, 2020-07-29, 2020-08-19 … |
| 2019 | wc_europe_league | 200 | 200 | 0 | 0 | 0 | 0 |
| 2019 | wc_oceania_league | 24 | 10 | 0 | 14 | 583 (2019-09-05) | 3: 2021-04-10, 2021-04-11, 2021-04-12 |
| 2019 | wc_south_american_league | 90 | 90 | 0 | 0 | 0 | 0 |
| 2020 | wc_african_cup | 135 | 30 | 2 | 103 | 94 (2020-10-07) | 5: 2021-01-30, 2021-02-27, 2021-03-13 … |
| 2020 | wc_asia_league | 173 | 109 | 18 | 46 | 208 (2020-10-07) | 6: 2021-05-03, 2021-08-20, 2021-08-27 … |
| 2020 | wc_concacaf_cup | 66 | 15 | 15 | 36 | 16 (2021-03-30) | 13: 2020-07-15, 2020-07-29, 2020-08-19 … |
| 2020 | wc_europe_league | 250 | 250 | 0 | 0 | 0 | 0 |
| 2020 | wc_oceania_league | 24 | 6 | 4 | 14 | 23 (2021-11-11) | 6: 2021-04-11, 2021-04-12, 2021-04-13 … |
| 2020 | wc_south_american_league | 60 | 5 | 5 | 50 | 35 (2020-11-11) | 9: 2020-07-29, 2020-08-29, 2021-02-17 … |
| 2022 | wc_african_cup | 198 | 18 | 72 | 108 | 38 (2025-06-10) | 7: 2024-06-15, 2024-07-07, 2025-01-25 … |
| 2022 | wc_asia_league | 173 | 145 | 8 | 20 | 233 (2024-09-07) | 2: 2025-08-15, 2025-08-22 |
| 2022 | wc_concacaf_cup | 88 | 4 | 6 | 78 | 23 (2025-06-06) | 20: 2024-03-03, 2024-03-17, 2024-03-31 … |
| 2022 | wc_europe_league | 156 | 72 | 84 | 0 | 2 (2025-09-09) | 0 |
| 2022 | wc_oceania_league | 24 | 14 | 0 | 10 | 576 (2023-09-07) | 0 |
| 2022 | wc_south_american_league | 90 | 90 | 0 | 0 | 0 | 0 |
| 2023 | wc_african_cup | 198 | 18 | 72 | 108 | 38 (2025-06-10) | 7: 2024-06-15, 2024-07-07, 2025-01-25 … |
| 2023 | wc_asia_league | 173 | 146 | 7 | 20 | 233 (2024-09-07) | 2: 2025-08-15, 2025-08-22 |
| 2023 | wc_concacaf_cup | 88 | 4 | 6 | 78 | 23 (2025-06-06) | 20: 2024-03-03, 2024-03-17, 2024-03-31 … |
| 2023 | wc_europe_league | 156 | 72 | 84 | 0 | 2 (2025-09-09) | 0 |
| 2023 | wc_oceania_league | 24 | 14 | 0 | 10 | 576 (2023-09-07) | 0 |
| 2023 | wc_south_american_league | 90 | 90 | 0 | 0 | 0 | 0 |
| 2024 | wc_african_cup | 162 | 7 | 65 | 90 | 60 (2024-09-05) | 5: 2025-01-25, 2025-02-22, 2025-03-08 … |
| 2024 | wc_asia_league | 173 | 145 | 8 | 20 | 233 (2024-09-07) | 2: 2025-08-15, 2025-08-22 |
| 2024 | wc_concacaf_cup | 60 | 0 | 18 | 42 | 23 (2025-06-06) | 13: 2024-07-24, 2024-08-14, 2024-08-31 … |
| 2024 | wc_europe_league | 192 | 144 | 48 | 0 | 1 (2025-06-10) | 0 |
| 2024 | wc_oceania_league | 22 | 6 | 4 | 12 | 15 (2025-03-21) | 6: 2025-04-06, 2025-04-07, 2025-04-08 … |
| 2024 | wc_south_american_league | 70 | 5 | 25 | 40 | 10 (2025-10-14) | 8: 2024-07-20, 2024-07-27, 2024-08-14 … |

Cases that a table by competition and start year can leave out:

1. **A start in the last season of a cycle** (2005; 2009, 2013, 2017, 2021 and 2025 have the same place in the cycle, not run). Africa, Europe,
   North America and South America are never drawn, and play nothing; their lists still give days to come (South America: 3 September
   and 5 October 2005). A check that compares matches with days has no match to compare there. In that same start Asia does play (43 matches).
2. **The time before the draw.** The list also answers then; compare it with the days played later, not only from the draw on.
3. **Oceania's first ties**, two or four matches in September two years before the finals: 574 to 583 days from every day of the tab.
4. **Asia's first round** in September or October of the campaign year: 171 to 233 days off; the list has only the year of the groups.
5. **The rounds after the first phase.** North America's list changes by phase, and the last phase is off by up to 23 days. A check of the next
   round alone does not see it.
6. **A single match moved for a club match** (Chile v Brazil above): 32 days from the round's day. The tab can give the round's day or the
   match's; the check needs to know which.
7. **2020**: the FIFA days from March to September 2020 do not exist, so Africa is 94 to 98 days off.
8. **A cycle later**: the same competition in the same career (2005 into 2008, above) does not have the same faults as in its first cycle.
