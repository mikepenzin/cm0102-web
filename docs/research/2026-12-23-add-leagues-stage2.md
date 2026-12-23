# Adding leagues to a one-league career: the design (stage 2)

23 December 2026. Tools: `tools/research/merge_leagues/`. Places in the save, with addresses:
`2026-12-23-add-leagues-numbers.md`. Nothing here is on the site yet.

## Answer

**Go for a computer, on the preview, for the 18 nations below. Phones: not decided**, because memory and time on an
iPhone are not measured; that measurement is the first step of stage 3, and until it passes a phone gets one line that
says so. **No-go today for 9 nations.** The go holds only with the checks of "What the page checks" built in: a new save
that fails one is not written.

An earlier go was withdrawn. Its runs had no error box, but the saves were wrong: numbers copied from the second game
pointed into the career's own lists. Two things changed: every place is now read from the game's own code, and every
fault below has a check that failed on the faulty save. Faults were still being found today, the last one in a career I
had not used before; so expect the preview to find more, and keep the checks in the page for good.

## The ways compared

| Way | Result |
|---|---|
| Switch the nation on in the save | Works only for a save that holds every player (stage 1). A normal one-league save lacks the players: empty clubs. |
| Let the engine make the players inside the career | The engine makes the whole database only for a new game; no code of the original adds a nation's people later. Not tried. |
| **Take them from a second new game (chosen)** | The page makes a new game in the career's year with the chosen leagues (the donor) and copies its clubs' people into a copy of the career. |

## How it works

1. **Donor**: a new game, start season = the year of the career's date, the same changing rules setting.
2. **Career**: loaded and saved twice by the engine, the second time with the national teams' numbers raised by 1000. The
   two files differ exactly where the save holds such a number. They must all move: the original finds a national team by
   its place after the last club (0x53b3d0, 0x53b900), so added clubs cannot go after them.
3. **Copy**: missing clubs, players, staff, contracts and history are added, and every number is changed to the new one.
4. **Nation on**: stage 1's step. The engine makes the leagues and matches at the next load.

**Who is matched.** Clubs and people are matched by the original's data. Someone already in the career keeps the career's
version: club, age, skills, contract. A person who has moved stays where the career has them. About 4 who had retired
come back in a late career. People with no place left at a club are left out (57 of four nations, 161 of Brazil).

## What was run

Own test games only; the computer played on holiday, nobody at the keys. The engine was built to stop loudly on a write
past the end of a block.

- **Several careers:** four leagues at once, and Holland or France alone, into England careers of June 2002, September
  2003 and September 2008; England into a Holland career. 320 days with the full match engine and/or 800 days with quick
  results: no error, no bad write, all checks clean.
- **All 26 other nations, one at a time**, into the England career of September 2003: 17 right for 300 days, 9 wrong (below).
- **Leagues added again**, to careers that had been given leagues before: December 2003 (Greece; then Spain, Italy, Turkey
  and Scotland), November 2005 (Italy, Scotland, Spain, Northern Ireland). Right, 300 days. The clubs looked at have full
  2003/04 tables.
- **By date:** 14 nations at once in October, November and December 2003, England in November 2003 (these loaded, not
  played), six nations in March 2004 (300 days). Right, but for Argentina and France in November and December.

| Fault found | Check that failed first |
|---|---|
| Brazil: the game stops on a history list | `check_lists.py` |
| Belgium, Croatia: an error box; in every other save, added players silently shared season figures with the career's own | `check_lists.py`, bad-write engine |
| National teams in the job lists not moved (seen in one career of 14; the builder now stops on any mismatch) | `national_ids.py` |
| **Nine nations with a wrecked season** (up to 44 matches of a club in a week): seven played on with no error, the United States stopped after a day, Norway after four months. Stage 1's rule let some of them in too, until December 2001; both ways now refuse them | `check_fixtures.py` |

## Nations

- **Can be added (18, less the career's own; 15 nations in a career at most, the game's limit):** Argentina, Australia,
  Belgium, Croatia, Denmark, England, France, Germany, Greece, Holland, Italy, Northern Ireland, Poland, Portugal, Scotland,
  Spain, Turkey, Wales. **Argentina and France not in November and December**: too few days are left, and clubs would play
  twice on a day. "Add them from 1 January."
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
- Refused, with one line: a manager of a national team; changing rules off with a first season other than 2001. Neither
  was tested. Rules off was tested only with Holland and France added to England, so only those are offered there.

## What the page checks, and safety

- The original save is read, never written. The new one stands beside it under its own name.
- The player's own save is checked first: a career whose lists are damaged already is refused.
- All checks above run in the page on the new save. The last loads it in the engine, saves it again and looks at the
  matches. Any failure: "This career cannot take these leagues. Nothing was changed", no save, and a report if they agree.
- A Stop button at every step; stopping leaves nothing behind.

## Memory and time

- **More than two engine runs**: donor, career (both saves in one run, to be built), check; one more donor with changing
  rules off. One after the other, never beside an open game. Too little memory: said plainly, nothing written.
- **Measured in Chromium:** the donor takes 896 MB and about 66 s, mostly fixed waits of the test's clicks (the engine's
  own work is about 5 s). The copy is a Python prototype: 13 s and 591 MB. The whole chain in a page is not measured.
- **iPhone, not measured.** Safari may keep the memory of a finished run (`docs/web-port/ios-reload-memory.md`), and this
  needs three in a row, so it may well fail there. The page shows the step and the time passed, no promised end.

## Stage 3, in order

1. One engine option (off by default, same-save proven): make the donor without clicks, save with raised numbers.
2. The chain in a bare page: memory and time on a computer and on the owner's iPhone. **Phones: go or no-go here.**
3. The Python steps in JavaScript, compared byte for byte with the prototype on the test careers.
4. The page: Squad Hub's window, one button, its own key in `web/features.js`, Club Legends first, ten languages.

A player loses nothing: no screen, option or save changes for those who do not press the button.
