# Adding leagues to a one-league career: the design (stage 2)

23 December 2026. Tools: `tools/research/merge_leagues/`. Places in the save, with addresses:
`2026-12-23-add-leagues-numbers.md`. Nothing here is on the site yet.

## Answer

**Proposed: go for a computer, on the preview, for the nations and careers of the tables below, with the checks of "What the page
checks" built in: a new save that fails one is not written. Phones: not decided**, because memory and time on an iPhone are
not measured; until they are, a phone gets one line that says so. The first version is for Chrome, Edge and Firefox on a computer; Safari on a Mac gets that line too. **No-go today for 9 nations.**

Two earlier versions of this answer were withdrawn. The first copied numbers that meant something in the second game only. In the second
the review found national teams' numbers that my table lacked (C429 to C434). A list made by looking for such places was the fault, so
there is none now: the engine itself says which of its code wrote which bytes of the career, all 715 calls that write a save are
listed with what they hold, and anything not in the list stops the tool. Of these calls 143 were read only, no career of mine reached them.

## The ways compared

| Way | Result |
|---|---|
| Switch the nation on in the save | Works only for a save that holds every player (stage 1). A normal one-league save lacks the players: empty clubs. |
| Let the engine make the players inside the career | The engine makes the whole database only for a new game; no code of the original adds a nation's people later. Not tried. |
| **Take them from a second new game (chosen)** | The page makes a new game in the career's year with the chosen leagues (the donor) and copies its clubs' people into a copy of the career. |

## How it works

1. **Donor**: a new game, start season = the year of the career's date, the career's data set, the same changing rules setting,
   with the seasons' rules table, as the page always has it. One of another data set, year or setting is refused.
2. **Career**: loaded and saved twice by the engine, the second time with the national teams' numbers raised by 1000, and
   with a map of which code wrote which bytes (`RECOMP_SAVE_MAP`). The two files differ exactly where the game keeps a pointer to
   such a team; where it keeps the plain number, the map and the list of calls say so. They must all move: the original finds a national team by
   its place after the last club (0x53b3d0, 0x53b900), so added clubs cannot go after them.
3. **Copy**: missing clubs, players, staff, contracts and history are added, and every number is changed to the new one.
4. **Nation on**: stage 1's step. The engine makes the leagues and matches at the next load.

**Who is matched.** Clubs by their number in the original's tables. People by name and date of birth; when the date is another one
(the game draws it for people whose date the data lacks), by name with year and nation, or nation and club; each person once. Someone
already in the career keeps the career's version: club, age, skills, contract. A person who has moved stays where the career has them.
About 4 who had retired come back in a late career. People with no place left at a club are left out (57 of four nations, 161 of Brazil).

## What was run

Night of 23 to 24 December 2026, all of it after the review: the second game made as the page makes it, with the rules table, a complaint in the
engine's log counted as a fault, and the matches of each club compared with the second game's own calendar. Own test games only;
the computer played on holiday, on an engine built to stop on a write past the end of a block. The runs of the first version are not counted.

| Career | Nations added | Result |
|---|---|---|
| England, first day of 2001 | 14, and Argentina, France, Australia | clean, 300 days each |
| England, June 2002 and September 2003 | the same | clean, 300 days each |
| England, Italy and Spain, September 2005, November 2006, July 2007 (European qualifying under way) | 12, 11, 12; Holland and Scotland | clean, 300 days (60 for the two) |
| England, November 2005 | 13, without Turkey | clean, 60 days |
| England, September 2008 | 14; Argentina, France, Australia | clean, 300 days; **with Argentina the next Copa Libertadores fails** |
| Data of 2012, 2021 and 2026, England, September of that year | 14; Argentina, France and Australia (not with 2012); Holland and Scotland | the same nations fail as with the standard data; no stop in 300 days |
| England, started in each year of the table below, 20 September | 17 in two lots | the table |
| Holland, started in each year, 20 September | England | the table |
| England, 12 August 2001; 24 August 2010; 21 December 2005; 19 May 2020 on the data of 2012 | Scotland; six; Spain alone; six | clean, 60 days each (review C443 to C445) |
| England, 21 December 2005 | Italy with five others | **refused by the last check**: too many matches in a week in Italy's second league |
| England from 2001 without changing rules | Holland and France | September 2003: clean, 300 days. **Only that season is allowed**: my careers of other years had lost their manager's club, or France's clubs lacked players in the second game |

"300 days" is without the full match engine. **Not tested:** a person playing the new save (transfers, a change of club), a second addition to
the same career since the review, more than 300 days, the chain in a browser with the numbers map.

| Fault found | Check that failed first |
|---|---|
| Brazil: the game stops on a history list | `check_lists.py` |
| Belgium, Croatia: an error box; in every other save, added players silently shared season figures with the career's own | `check_lists.py`, bad-write engine |
| National teams' numbers that my table lacked (C429, C430) | the engine's map with `save_sites.py`; `national_ids.py --left` |
| **Nine nations with a wrecked season** (up to 44 matches of a club in a week) | `check_fixtures.py` |
| The second game had no rules table: other divisions, Turkey with 20 clubs instead of 18 | the engine's log |
| A second game without a manager has no scouting knowledge, and the new save stopped at the load | `check_masking.py` |
| Clubs that the season rules add have another number in each game | `check_places.py` |
| Some clubs exist only in a game that starts in one season: they get a name row of their own; their ground stays empty, as for 640 clubs of the original | `savio_test.py` |
| Australia from 2006 has moved to Asia, but such a career keeps Oceania's list of bans; the load stopped | `web/test/addleagues.test.js` |
| Turkey from October, in the seasons whose third tier ends in December: a club twice on a day | `check_fixtures.py` |
| Leagues that a load makes otherwise than a new game does: the marks x below | `check_fixtures.py`, the engine's log, `check_round.py` |
| The last past winners of the second game stand in its other file, so the last cups of the added nations lost theirs; with Spain alone the load stopped (C443) | `savio_test.py`, `web/test/addleagues.test.js`; now also `check_winners.py` |
| In August clubs that go straight to the groups have registered nobody yet; the check called that damage and refused every such career (C444) | `savio_test.py` |
| A career's player out on loan from an added nation's club lost his place in its list, and was in no squad after the loan (C445) | `savio_test.py`; now also `check_clubs.py` |
| A career without changing rules was refused because the game had renamed Yugoslavia in the second game | `savio_test.py` |

## Nations

**The page allows only what is + here, and Argentina to 2003 only** (`PROVEN` in `web/addleagues.js`; since 24 December by month, `web/addleaguesmonths.js`, made from the logs of these runs, 24 December 2026). The year is that of the
career's date; x is a fault. The seasons after 2025/26 are refused too: only 2030 was tried.

```
                  01 02 03 04 05 06 07 08 09 10 11 12 13 14 15 16 17 18 19 20 21 22 23 24 25  30
Argentina          +  +  +  +  +  +  +  +  +  +  +  +  +  +  x  +  +  +  +  x  x  x  x  x  x   x
Australia          +  +  +  +  +  +  +  +  +  +  +  +  +  +  +  +  +  +  +  +  +  +  +  +  +   +
Belgium            +  +  +  +  +  +  +  +  +  +  +  +  +  +  x  +  +  +  +  +  +  +  +  x  x   x
Croatia            +  +  +  +  +  +  +  +  +  +  +  +  +  +  +  +  +  +  +  +  +  +  +  +  +   +
Denmark            +  +  +  +  +  +  +  +  +  +  +  +  +  +  +  +  +  +  +  +  +  +  +  +  +   +
England            +  +  +  +  +  +  +  +  +  +  +  +  +  +  +  +  +  +  +  +  +  +  +  +  +   +
France             +  x  +  x  +  +  +  +  +  x  +  +  x  +  +  +  +  +  +  +  +  x  +  +  +   x
Germany            +  +  +  +  +  +  +  +  +  +  +  +  +  +  +  +  +  +  +  +  +  +  +  +  +   +
Greece             +  +  +  +  +  +  +  +  +  +  +  +  x  x  +  +  +  +  +  +  x  x  x  x  x   +
Holland            +  +  +  +  +  +  +  +  +  +  +  +  +  +  +  +  +  +  +  +  +  +  +  +  +   +
Italy              +  +  +  +  +  +  +  +  +  +  +  +  +  x  x  x  x  x  x  x  x  x  x  x  x   x
Northern Ireland   +  +  +  +  +  +  +  +  +  +  +  +  +  +  +  +  +  +  +  +  +  +  +  +  +   +
Poland             x  +  +  +  +  +  +  +  +  +  +  +  +  +  +  +  +  +  +  +  +  +  +  +  +   +
Portugal           +  +  +  +  +  +  +  +  +  +  +  +  +  +  +  +  +  +  +  +  +  +  +  +  +   +
Scotland           +  +  +  +  +  +  +  +  +  +  +  +  +  +  +  +  +  +  +  +  +  +  +  +  +   +
Spain              +  +  +  +  +  +  +  +  +  x  x  x  x  x  x  x  x  x  x  x  x  x  x  x  x   x
Turkey             +  +  +  +  +  +  +  +  +  +  +  +  x  x  +  +  +  x  +  +  +  x  +  +  +   +
Wales              +  +  +  +  +  +  +  +  +  +  +  +  +  +  +  +  +  +  +  +  +  +  +  +  +   +
```

What the x are, all of them found at 20 September:

- **Italy from 2014, Greece in the seasons with two second-tier groups:** a new game makes the extra group, a load does not
  (`season_comps_before_comp_table`: only when the save holds the group's file). The league has no matches.
- **Spain from 2010:** the play-off places of the second tier are set before the first division exists, and a load has no second pass
  ("no ladder" in the log; `sizes_new_game` does it at a new game).
- **Belgium in 2015, 2024 and 2025:** the load deals the clubs of the lowest tier again, so some change their league.
- **Argentina in 2015 and from 2020, France and Turkey in some seasons, Poland in 2001/02:** too many matches in too few days. (The first table had the column 2001 from
  a career on its first day, where Poland is clean; it is from 22 September now, like the others.) **Argentina is refused from 2004 on:** added in
  2008, the draw of the next Copa Libertadores fails, and an ordinary game of 2008 with the same four nations plays it. On the data of 2021 and
  2026 the log has a line about that cup too, not compared with an ordinary game. 2001 to 2003 were played 300 days without one.
- A repair of the first two (the same two steps at the load that adds a nation) looks small; it is not in this version.

Beside the table:

- **Argentina and France not in November and December**: too few days are left, and clubs would play twice on a day. "Add them from 1 January."
  **Turkey not from October to December** when its third tier plays its groups in the autumn only (2001/02, 2005/06 to 2009/10,
  and every season without changing rules).
- **Never (9):** Brazil, Finland, Japan, Norway, Russia, South Korea, Sweden, United States: their season is a calendar
  year and is taken from the career's first day (0x83816f), so the game plays an old season in three weeks. Republic of
  Ireland: from 2003 its season is a calendar year too, and the rest of it is crammed in before December.
- **15 nations in a career at most**, the tool's own limit: more was not tried.
- **Where the year alone says nothing:** the table was measured in September. Other months stand on the runs above and on the last check of the
  page, which looks at the matches of every new save before the player gets it. That check does refuse some: Italy with five others on 21 December
  2005 (four matches of a club in a week in the second league) comes out wrong, though September 2005 is clean. The player then has waited for nothing.
  A table by month is not made yet.

## What the player is told before the button

- Which nations cannot be added, each with its reason.
- Added from July to December, a league plays its whole season from today. From January to June it starts next season.
- In a career many years on, the added players are older than the career's own (2008: 19 to 22% are 34 or more, England's
  3 to 4%). A warning, not a limit. A few old news items may name the wrong national team (text only).
- **Refused at once, before any work, each with its own line** (`careerAgainst` in `web/addleagues.js`): more or fewer than one
  manager (the load stops on a second one, human_manager.cpp 2710); a manager without a club; a manager with a national team; a nation
  that is in the career already, that cannot come at this date or in this season (the table above); more than 15 nations; without changing rules, any nation but
  Holland and France, and any first season but 2001. A person who has left a job can add leagues again after taking the next one.

## What the page checks, and safety

- The original save is read, never written. The new one stands beside it under its own name.
- The player's own save is checked first: a career whose lists are damaged already is refused.
- **A line of the engine's log that says something is wrong stops it**, in the donor, the career or the last check, unless it is in a short list of
  known lines, each with its reason (`web/enginelog.js`): places of cups whose clubs the database lacks, for example. The rules table
  must be named in the log.
- **A place that is not in the list of calls stops it**, so a career with something no career of mine had is refused, not changed on a guess.
- All checks above run in the page on the new save. The last loads it in the engine, saves it again and looks at the
  matches. Any failure: "This career cannot take these leagues. Nothing was changed", no save, and a report if they agree.
- A Stop button at every step; stopping leaves nothing behind.

## Memory and time

- **More than two engine runs**: donor, career (both saves in one run, to be built), check; one more donor with changing
  rules off. One after the other, never beside an open game. Too little memory: said plainly, nothing written.
- **The chain in a page is measured in stage 3** (`2026-12-23-add-leagues-stage3.md`). The copy is a Python prototype: 13 s
  and 591 MB.
- **iPhone, not measured.** Safari may keep the memory of a finished run (`docs/web-port/ios-reload-memory.md`), and this
  needs three in a row, so it may well fail there. The page shows the step and the time passed, no promised end.

## Stage 3, in order

1. One engine option (off by default, same-save proven): make the donor without clicks, save with raised numbers.
2. The chain in a bare page: memory and time on a computer and on the owner's iPhone. **Phones: go or no-go here.**
3. The Python steps in JavaScript, compared byte for byte with the prototype on the test careers.
4. The page: Squad Hub's window, one button, its own key in `web/features.js`, Club Legends first, ten languages.

A player loses nothing: no screen, option or save changes for those who do not press the button.
