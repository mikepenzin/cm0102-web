# Adding leagues: which country in which month

24 December 2026. The results: `2026-12-24-add-leagues-by-month.tsv`, a line for each career, day and nation, made by
`tools/research/merge_leagues/months.py` with the engine of `2026-12-24-add-leagues-new-game-steps.md`. The page's list, `web/addleaguesmonths.js`,
is made from it by `proven.py`; `proven_test.py` fails when the two differ.

A test career goes on by itself, and on the 22nd of each month every nation is added and checked: the engine's log, the people, clubs, lists,
grounds and past winners, the divisions, and each club's matches against a new game of that season. A month is open for a nation only when all its runs
were right. A month without a run is closed, and so is one with a fault that no nation could be named for.

**Being measured again.** The merge was repaired on 24 December (the people and clubs, C458 to C462, and the clubs of one start season, below). The results
hold only runs of the merge after that; a month without one is closed, whatever an earlier run said, and more come as they are measured. Start years 2001 and
2002 ran on the engine of `0bb5b806`, from 2003 on that of `d5816292`, with main's changes for the ten languages in it.
Since then the merge itself has changed in one place only (the last scout ratings move with the manager's number), so these results stand. None of the runs of the
morning of 25 December loaded the finished save once more; the page does so on the player's own save, and `months.py` does since then.

**What it does not say.** The careers are in England, played by the computer, in their first season; the day is the 22nd but for the sample below. **All were
made with the game's own data (3.9.68).** A month that is open is therefore no promise, so the page checks every new save itself, on the player's own
career (`web/leagueschecks.js`, the same checks as the `check_*.py` of `tools/research/merge_leagues`), and keeps none with a fault. The three
faults that review C458 found (Argentina 31 October 2001, Scotland 1 September 2005, nine clubs in Australia's league) are its tests in
`web/test/leaguesmerge.test.js`.

**Other databases are refused.** The page compares the clubs of the career with those of the game's own data: more than one known club under another name is
another database. In over 20 of my careers, also in later seasons, none differs; with 3.9.60, 3.9.65, October 2003 and September 2005 the page refuses.
A player's own data set that keeps the clubs' names is not seen by this: the added countries then come with the game's own values.

**Careers in a later season** (`months.py`'s way, every country that the page offered at once; all started in July 2001):

| Day | Offered | Result |
|---|---|---|
| 12, 30 September, 21 November 2003 | 14 each | all right |
| 8, 11 September, 19 October, 16 November 2005 | 12 or 14 | all right |
| 10 April 2006 | 12 | all right |
| 8 September 2008 | 14 | all right |
| 18 October 2008 | 14 | all but France (its fourth league has 7 matches fewer than in a new game) |

With the four of review C458 that is 14 careers and one fault, which the check refuses. So later seasons stay open. Not measured: a career that
started in another year than 2001 and is past its first season, and later than 2010.

**The size of the database** (the game's own Game Settings; a first visit has Minimum, and so have the careers of the table). A new England career, 14 nations added on its
first day:

| Database | Players in the career | July 2001 | July 2005 |
|---|---|---|---|
| Minimum | 7,200 | all right | all right |
| Normal | 13,500 | all right | all right |
| Maximum | 31,900 | all right | all right |
| the rule option Load every player | 143,200 | divisions with more clubs than in a new game | Australia: five clubs without a squad |

Everyone is in a career with Load every player already, so the clubs that the game founds find nobody to bring. The page refuses such a career at once, in words
(`everyPlayer`, `addleagues.js`). Normal and Maximum first failed for France: of its fourth and fifth tier, which have more clubs than places, the engine takes the first ones, and the career's
own clubs stand first. They are clubs of that division, so the check now says so (`divisions`, `check_fixtures.py`; its test failed first). Other rule options of a new game were not measured.

**The first day.** A career's first days are before the 22nd, so they were measured on their own; see the sample.

## Other days than the 22nd

A sample on the 1st, 8th, 15th and last day of each month (`months.py --days 1,8,15,31`): the career that starts in July 2005, a whole season, all nations.

| Month | Open on the 22nd for | The other days |
|---|---|---|
| August 2005 | all but Scotland | the same: Scotland is wrong on the 15th and the 31st too (its fourth league plays 3 matches in a week, a new game 1), right on the 1st and the 8th |
| September 2005 | all, Scotland too | Scotland is wrong on the 1st, right on the 8th, 15th and 30th |
| October 2005 | all but Turkey and France | the same; France is wrong on the 31st |
| December 2005 | the month's own nations | Greece and Scotland are wrong on the 31st |
| July (31st), November, January to June 2006 | | nothing new |

So a month can hold a bad day beside good ones. The rule: **one wrong day closes the whole month** (`proven.py`), which closes Scotland in September and Greece and Scotland in December 2005. The
other start years have only the 22nd (the 21st in January); there a bad day in an open month is found by the checks of the finished save, which run on every save, and the player gets
no save and one sentence instead.

## In a browser

The page itself with the real engine and game files, in Chromium, a career of 22 July 2015. Each save passed every check of the page. For the first and the last the files of
the browser went through the Python tools as well: the same merged save, byte for byte, and all ten checks without a fault.

| Added | Engine | Whole work | Memory of the whole browser |
|---|---|---|---|
| France, Australia | JSPI (Chrome, Edge) | 2 min 25 s | 2.4 GB |
| 14 nations | JSPI | 5 min 25 s | 2.7 GB |
| 14 nations, a career with Database: Maximum | JSPI | 4 min | 3.4 GB |
| 14 nations, a career with Database: Normal, 21 February 2006 (the merge and the engine of the handover) | JSPI | 2 min | 4.0 GB |
| Italy | Asyncify (the one Firefox gets) | 1 min 45 s | 2.7 GB |

The machine was measuring months at the same time, so a player's computer should be faster.

**A real Firefox** (162.0.2, Mozilla's own build, 24 December 2026): the whole way in the page once, Italy added to the same career, 2 min 50 s, 2.7 GB, every
check passed and the new save in Saved games. Its reload was not tried. The page is closed in Firefox until the owner says otherwise.

**The way of a player** (Chromium, JSPI): Stop after 30 s and a page loaded again after 45 s leave nothing in the browser's storage that the game does not write by itself.
The new save is there after the page loads again, the old one has the same bytes, and Play loads the new one and the game goes on.

**What the page says of the cups** (`added`, `leagueschecks.js`): a cup whose part the new save has is played, also from a round whose day is past; one without a part waits for next season. Checked on
England 22 October 2023 with 14 nations, played on for 215 days: of 35 cups four were not made (the super cups of Croatia, Germany and Turkey, Portugal's league cup), the same
four that the engine names, and the others were played.

## Faults of the checks, found here

| Fault | Test that failed first |
|---|---|
| A club in a European cup with fewer than 14 registered players was a fault, also when all its players were registered. Ordinary games have such clubs (2015: Bangor City 13, Reggina 9, Varteks 6), and the game fills them for a match (0x90dae0; it counts players, not registered ones, 0x90d8f0). An ordinary game of 2015 and one with Wales, Italy and Croatia added in July: 130 days each, no fault | `savio_test.py` |
| Australia's cup of 32 was taken for its league, as all the league's clubs play in it | `check_fixtures_test.py` |
| The empty places of the second Asian cup count for nothing: an ordinary game with Australia alone has them | `web/test/enginelog.test.js` |
| A lowest tier has more clubs than places, and the engine takes the first ones: a career's own clubs of that division were "other clubs than the donor's" (France, Normal and Maximum careers) | `check_fixtures_test.py`, `web/test/leaguesmerge.test.js` |
| News that the load of a day writes, for an added country, was "read otherwise than written" (England, 14 July 2007: Wales). It goes into the next places of a ring of 100 items of 223 bytes, and nothing else may differ (`newNews`, `new_news`) | `savio_test.py`, `web/test/leaguesmerge.test.js` |
| A cup with the very clubs of the league was taken for the league (Wales, 21 September 2013, in a lot of 14): "league 2: no matches", though the league was right | `check_fixtures_test.py`, `web/test/leaguesmerge.test.js` |
| **A player counted as listed wherever he stood in the club's row, also as its chairman or manager** | `savio_test.py`, `web/test/leaguesmerge.test.js` |

**The last one hid a fault of the merge itself (review C460, and the owner's own reading), until 24 December.** The merge took +0xbf for the first of the 50 places of a squad. They begin at
+0xd7 (0x90d2f0); +0xbf to +0xd6 are the chairman, three directors, the manager and the assistant. So a career's own player who was not in the donor's list could get an empty chairman's or
manager's place, or none at all, and the check called that right. All 12 merged saves of the old merge that were still here have such players, from 1 to 467; 59 careers that were never merged have none.
Now:

- Each player gets a place in his own club's squad, one on loan in both clubs' (`seat`). Where a squad would be fuller than 50, the weakest newcomers stay out (`noRoom`). A man without a
  place ends the merge.
- The check asks each player's own club (`unseated`), in the merged save and in the one that the engine wrote, and that every lent player still stands in his own club's squad (`squads`).

**So the months above were measured with the old merge.** What they show, the calendars and the divisions, does not depend on a player's place. The squads were measured again with today's merge, on the
sample below, and the check runs on every new save. Every month has to be measured again before the main site gets this.

## The sample with today's merge

England careers, all countries that the page offers on that day (14 at most, 15 with England), added at once with the engine of this branch. Right: every check, and nobody without a place in his club's squad.

| Careers | Days | Result |
|---|---|---|
| Minimum, the 22 start years that offer something in late September: 2001 to 2003, 2005, 2007, 2008, 2010 to 2025 | one day from 18 to 24 September | right, but for Belgium in 2018 and France in 2013 and 2017, each for its own fixtures; those months are closed now, and the others were right again without them |
| Minimum, the first day of 2001 to 2003, 2005, 2007, 2009, 2010, 2012 to 2021, 2023 to 2025 | 8 to 15 July | right |
| Normal and Maximum, started in 2001 | 14 July (Normal only), 22 August, 22 November 2001, 24 March 2002 | right |
| Normal and Maximum, started in 2005 | 22 August, 22 November 2005, 21 February, 22 April 2006 | right (the last two after the repair of the clubs of one start season, below) |

A day on which nothing is offered has no row: September of 2004, 2006, 2009; July of 2004, 2006, 2008, 2011, 2022.

**Played on.** New saves of the sample, 190 days on holiday with the match engine, saved, loaded, and 190 days more, over a season change (`run.py`). No career stopped, and at each save nobody was without
a place in his club's squad. The log has no bad line, but for one of the game's own (below).

| Career | Countries added | From | To |
|---|---|---|---|
| Minimum | 14 | 22 September 2001 | 6 October 2002 |
| Minimum | 14 | 22 September 2012 | 7 October 2013 |
| Minimum | 14 | 23 September 2023 | 6 October 2024 |
| Maximum | 14 | 14 July 2001, the first day | 28 July 2002 |
| Normal | 14 | 22 August 2005 | 5 September 2006 |
| Maximum | 14 | 22 August 2005 | 5 September 2006 |

The career of 2023 says "Asian Club Championship 2023: 32 empty places have no history row": places of clubs that are not in the database, which the engine drops before it writes the cup's history
(0x442f44, `season_club_chain_game.c`). An ordinary new game of 2023 with every league says the same of 26 places. The page reads the log of the load only, where the line does not come.

**Played like a person.** Three careers with every country that could be added, played day by day through the game's own screens by the test manager
(`src/recomp_rt/win/monkey.c`: bids, answers, contracts, loans, the transfer list, Apply for Job, tactics), changing rules on, saved and loaded every half
year. At each save nobody was without a place in his club's squad.

| Career | Played | What came |
|---|---|---|
| Arsenal, Minimum, 14 countries | September 2001 to September 2004, three season ends | players bought from the added countries, one sold there |
| Arsenal, Minimum | September 2012 to September 2014, two season ends; the test stopped it in March 2015 at the log line below | players bought, one sold |
| Normal, 14 countries | August 2005 to July 2009, four season ends; the last year on the engine of `d5816292` | sacked, then with Easier jobs abroad: Marmaris, Solin, Nîmes, Anatoliko, Proodeftiki, all in added countries; players loaned out and in there |
| the first one from September 2002 on, loans only | to July 2003 | a man of Recreativo B, Spain, on loan at Arsenal, and home again after the season |

Not seen: a loan from an English club to an added country. The 2012 career's log says "AFC Champions League 2012: 15 empty places have no history row" in March 2014, and an ordinary new game of 2012 with
every league, without a merge, says it of 12 places in the same season: the engine's own line (`chain_record_comp_season`, 0x442e80), where it drops a cup's places without a club.

An ordinary career can have men without a place too: that game of 2023 has three on 26 October 2024, all of the American All-Star teams. So the check leaves out those whom the career had before (`withoutSquad`).

After the season change the regional groups of a lower tier are no longer equal: Belgium's four hold 17, 17, 15 and 15 clubs on 6 October 2002. That is the game's own: an ordinary new game of 2001 with
every league and no merge has 18, 17, 16 and 13 there on the same day. In all 15 countries every other division has as many clubs in both games, but for such groups in Croatia, Italy, Portugal and Spain
(one or two clubs more or less) and the clubs outside the divisions in England and Spain.


**Clubs of one start season, a second fault of the merge.** The season rules found three clubs in a game that starts in 2005 and in no other: Queensland Roar (Brisbane Roar in the other years), Drweca Nowe
Miasto Lubawskie and NK Naftas Ivanic-Grad. With Minimum the career has not got them; with Normal or Maximum it has. From January 2006 the second game is one of 2006, so Australia had nine clubs for
eight places, and Poland and Croatia one too many. The check refused each such save. Now Queensland Roar is Brisbane Roar (`clubName`), and a club that the new season's game does not have plays in no
division (`foundedElsewhere`). Normal, 21 February 2006, 14 countries: all right.

One fault was in the tool: a club missing from the career's names was guessed by its place between two others, so from January 2011 Iraklis Psachna got the name
and ground of NK Dugopolje. Now the guess needs a club that the career holds, of the same country (`savio_test.py`).

## A save that passed every check and did not load (25 December 2026)

An England career of 2002 with Germany and Holland added: all checks right, and the next load ended with "heap full: a block of 3992977408 bytes" at `0x5f4f47`.
`HolCup::HolCup` `0x5f3450` does not set its count of clubs `+0xf2`, and operator new `0x944cf1` does not clear. A new game sets the count before a save is made; a cup that
was added waits for the next season, and `HolCup::save_extra_data` `0x5f5070` writes what the memory held. So it was chance, not that pair of countries.

- The engine clears each block that it hands out while it makes the competitions, only with `RECOMP_ADD_LEAGUES=1` (`season_comps_making`).
- The page and `months.py` load the finished save once more, as the last check.

**What else is unset.** `RECOMP_TEST_COMP_BLOCKS=<byte>` fills those blocks, so two runs with 0 and 187 differ where a constructor sets nothing. Fourteen countries added in September
2002, without the clearing: rows of tables that are not in use (`0x4ac921`, `0x521523`, `0x6897ce` and the like), and three fields: the Dutch Cup's, and `+0xee` of the Belgian Second and Third Division
(`0x420edc`, `0x4242cc`), which an ordinary game leaves unset too and which only the save and the load read. The career with the fourteen, loaded with 187, went past its season's end.
