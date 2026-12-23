# Adding leagues to a one-league career: the design (stage 2)

23 December 2026. Tools: `tools/research/merge_leagues/`. Places in the save, with addresses:
`2026-12-23-add-leagues-numbers.md`. Nothing here is on the site yet.

## Answer

**Proposed: go for a computer, on the preview, for the nations and careers of the tables below, with the checks of "What the page
checks" built in: a new save that fails one is not written. Phones: not decided**, because memory and time on an iPhone are
not measured; until they are, a phone gets one line that says so. **No-go today for 9 nations.**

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

**Corrected on 23 December, evening.** The second games of the first version were made without the seasons' rules table, so
their clubs stood in the database's divisions and not in those of the season; the engine said so in its log ("FAULT") and my
checks did not read it. Everything below was made again with right ones, and three guards were added: a second game without
the table is refused, a FAULT line of the engine is a failure, and the matches are compared with the second game's own calendar.

Own test games only; the computer played on holiday, nobody at the keys, on an engine built to stop loudly on a write past the
end of a block. "Clean" is every check of the last section, on the save as it is made and as the engine writes it back.

| Into an England career of | Nations | Result |
|---|---|---|
| June 2002 | 14 at once | clean, 500 days |
| September 2003 | 14 at once; Argentina, France and Australia; four of them for 800 days and 320 with the full match engine | clean |
| October, November, December 2003 | 14 at once; in October also Argentina and Australia; France on 30 September | clean, 300 days |
| March 2004 | 14 at once; the other three | clean, 500 days |
| November 2005 | 14 at once; Australia | clean, 300 days Australia; **Turkey's third tier crammed**, so refused now |
| September 2008 | 14 at once; the other three | clean, 300 days |
| 2002, 2003, 2008, no changing rules | Holland and France | clean, 300 days |

The 14: Belgium, Croatia, Denmark, Germany, Greece, Holland, Italy, Northern Ireland, Poland, Portugal, Scotland, Spain,
Turkey, Wales. England went into a Holland career (June 2002: 500 days, November 2003: 300). Leagues were also added again to
careers that had been given some before. As a control, the old wrecks of Norway and Sweden still fail the matches check.

| Fault found | Check that failed first |
|---|---|
| Brazil: the game stops on a history list | `check_lists.py` |
| Belgium, Croatia: an error box; in every other save, added players silently shared season figures with the career's own | `check_lists.py`, bad-write engine |
| National teams in the job lists not moved (seen in one career of 14; the builder now stops on any mismatch) | `national_ids.py` |
| **Nine nations with a wrecked season** (up to 44 matches of a club in a week) | `check_fixtures.py` |
| The second game had no rules table: other divisions, Turkey with 20 clubs instead of 18 | the engine's log |
| A second game without a manager has no scouting knowledge, and the new save stopped at the load | `check_masking.py` |
| Clubs that the season rules add have another number in each game: every A-League club would have got its neighbour's name and ground | `check_places.py` |
| Some clubs exist only in a game that starts in one season (Croatia 2002, Poland 2005, Northern Ireland 2008): the build stopped. They get a name row of their own now; their ground stays empty, as for 640 clubs of the original | `savio_test.py` |
| Australia from 2006: it has moved to Asia, but such a career keeps Oceania's list of bans; the load stopped | `web/test/addleagues.test.js` |
| Turkey from October, in the seasons whose third tier ends in December: a club twice on a day | `check_fixtures.py` |

Not tested: a person playing the new save (transfers, a change of club), which comes before the page opens to anyone.

## Nations

- **Can be added (18, less the career's own; 15 nations in a career at most, the game's limit):** Argentina, Australia,
  Belgium, Croatia, Denmark, England, France, Germany, Greece, Holland, Italy, Northern Ireland, Poland, Portugal, Scotland,
  Spain, Turkey, Wales. **Argentina and France not in November and December**: too few days are left, and clubs would play
  twice on a day. "Add them from 1 January."
  **Turkey not from October to December** when its third tier plays its groups in the autumn only (2001/02, 2005/06 to 2009/10,
  and every season without changing rules). France loses up to 6 of 34 matches in its fourth and fifth tier in October.
- **Cannot (9):** Brazil, Finland, Japan, Norway, Russia, South Korea, Sweden, United States: their season is a calendar
  year and is taken from the career's first day (0x83816f), so the game plays an old season in three weeks. Republic of
  Ireland: from 2003 its season is a calendar year too, and the rest of it is crammed in before December.
- **Perhaps later:** with the first day moved to the current year for that one load, Sweden added in March gets a right
  season, April to November. Only the load was tried.

## What the player is told before the button

- Which nations cannot be added, each with its reason.
- Added from July to December, a league plays its whole season from today. From January to June it starts next season.
- In a career many years on, the added players are older than the career's own (2008: 19 to 22% are 34 or more, England's
  3 to 4%). A warning, not a limit. A few old news items may name the wrong national team (text only).
- **Refused at once, before any work, each with its own line** (`careerAgainst` in `web/addleagues.js`): more or fewer than one
  manager (the load stops on a second one, human_manager.cpp 2710); a manager without a club; a manager with a national team; a nation
  that is in the career already or that cannot come at this date; more than 15 nations; without changing rules, any nation but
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
