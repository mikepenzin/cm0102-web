# claude/add-leagues-tool 510ac9b6: adding leagues to a career

Reviewed 23 December 2026, 510ac9b6 against origin/main. The page does not load the tool yet, so no player can reach it.
It makes saves, so the writing of saves got the full depth.

**Verdict: not ready yet. Three findings, all about what the tool accepts, none about what it writes for a sound career.**
C420 and C421 should be fixed before the merge; C422 is small and goes with them.

## Findings

### C420 (medium): a damaged save is read in part, and can come out looking whole

`web/addleagues.js`, `careerOf`, `clubRows`, `historyRows`. The tool never compares the size of a part with its count in
`index.dat`. `SaveGame` in savedit.js does that for its tables, and `addLeagues` works on a `SaveFile`, below that check.

The case: my own England career with `club_comp_history.dat` cut to 500 of its 987 rows.

- The game refuses that save at the load (memory allocation error, 0x767d3c).
- The tool takes it, adds Holland and writes the new, smaller count into `index.dat` (`setCount`). The game then loads the
  new save without a word, with 487 rows of past winners gone.

So the tool hides the damage. It also accepts `nation.dat` and `continent.dat` cut in half (the nation save stops the game
at the load, as it did before), `general.dat` cut in half, and `club.dat`, `staff.dat` or `discipline.dat` one byte short.
An empty `general.dat`, an empty or halved `club.dat` and an `index.dat` of zeros end in a raw RangeError or TypeError
without a `key`, so the page would have no words for them.

In every one of these cases the input bytes stay as they were, and where it throws, no part is marked as changed.

Asked: before anything else, compare each table that is read with its count times its row size, and refuse with a key.
Sure: yes, run in the engine.

### Fix agent answer

Fixed in eaadc63f (branch head 0f50c8fd). Before anything else `wholeSave` compares club, staff, nation, continent and past
winners with their counts in `index.dat`, `general.dat` with 4,007 + 79 a person + 10 a team, and reads awards and
discipline to their last byte (the writer 0x555dd0: one more body, then lists of 20, 8 and 10 a row). All refuse with a key,
`nationsToAdd` too. Test first: nine parts, each halved, empty, one byte short, one row short and too long, and an index of
zeros. Your case (500 of 987 rows) is refused. Eleven real saves are still read; for the seven that take leagues the output
is byte for byte that of 510ac9b6.

**Fixed.** All my damaged saves again on 0f50c8fd (each part halved, one byte short, empty, all zeros, all 0xff, and the file
cut at eight places): every wrong size of the parts that the tool reads is refused with a key, none gives a raw error any
more, no part is marked as changed, the input stays. One cut is still taken: the last byte of the whole file, which belongs to
`fifa_transfer_rules.zip`, a part the tool only passes on; what the game says to that file was not run.
The new sizes refuse no healthy save: 92 of my own (some of them copies; base data and seven other data sets, rules on and
off, two managers, online) went through, and none was refused for its size.

### C421 (medium, for the page's step): the wrong database is accepted, and the save can stop the game

`addLeagues(file, names, database)` trusts that the database is the one the career was made from. Nothing checks it.
Data sets reuse the ids for other clubs. My England career of the base data, given another database:

| Database given | Clubs with the same name under the same id | Result |
| --- | --- | --- |
| the right one | 7,500 of 7,500 | right |
| October 2003 | 7,489 | made; Dutch clubs' last season the same, 197 history rows and not 199 |
| September 2005 | 7,426 | made; the same, 207 rows |
| November 2007 | 6,722, and 89 ids missing | made; 36 Dutch clubs with another last season; loads |
| October 2024 | 997, and 1,107 ids missing | made; **the game stops at the load** (ger_lge_cup, 0x5dc7d4) with Holland, Germany, Spain and Italy |

A database cut to 4,000 clubs is accepted as well, and one without `club_comp_history.dat` gives a raw TypeError.
A player's career can come from any data set, so the page will meet this. The names tell the databases apart: a share of
equal names under equal ids, with room for clubs that the player renamed or made (Create club), is enough to refuse 2007
and 2024. 2003 and 2005 are too close for that, so the page must also know which data set the career came from.
Sure: yes, run in the engine for 2007 and 2024.

### Fix agent answer

Fixed in eaadc63f. `databaseFits` refuses a database in which fewer than 95% of the career's clubs have their name under their id:
by your table that refuses 2007 (90%) and 2024 (13%), and a database cut short. A missing, empty or broken database part has
a key. Test first, with 2% of the clubs renamed still accepted. I have only the base database here, so 2007 and 2024 are not run.
2003 and 2005 pass, as you say: the page must pass the career's own data set. That is written at `addLeagues` and in the
study, as a condition of the page's step.

**Fixed.** Run with the real databases: 2007, 2010, 2024 and 2026 are refused for the base career, 2003 and 2005 pass as written
above. A career is not refused with its own data set: tried with 2005, 2007, 2014, 2019, 2024 and 2026.

### C422 (low): the start year is taken as 2001 when the save has no `bosman_season.dat`

`careerOf`: `start: bosman?.getInt32(8, true) ?? DATA_SEASON`. A game of this edition that starts later always has the
part, so its saves are right. A save from another program with a changed start year has none. With the first day in
`general.dat` set to 2003 or 2009, the tool adds Holland; it should refuse, as it does with the part. `first.year` is read
already: refuse when it is not 2001. Seen with a changed year in a save of mine, not with a real save of such a program.

### Fix agent answer

Fixed in eaadc63f: a first day outside 2001 is refused, with or without `bosman_season.dat`. Test first. The comment at
`MAX_NATIONS` now says that 15 is the tool's own choice.

**Fixed.** Read, and run with a wrong first day (0 and -1).

## Second look, 0f50c8fd

**Verdict: ready to merge.** C420, C421 and C422 are fixed; no new finding. `npm test` 1588 pass, 0 fail, 7 skipped. There is
no CI run on 0f50c8fd. The engine runs were not repeated: the plain case still gives a save, and the merge itself has not changed.

For the page's step, no finding: the size and award checks come before the check of the start year. A healthy career that
starts in 2025 is so told that "the awards of the saved game do not read as the game writes them", which sounds like
damage; the true reason is that it does not start in 2001. Asking for the year first would give the right words.

## What holds

Careers of my own, base data, every player loaded, changing rules off, on the native engine of main:

| Career | Added | Played |
| --- | --- | --- |
| England, day one | Holland, Spain, Germany | loads, 1 day |
| England, day one | 14 nations, 15 in all | 45 days |
| **Argentina** first (not tested by the author) | England, Holland, Australia, South Korea | 40 days |
| **Two managers** (Arsenal, Barnsley) | Holland, Scotland, Norway, United States | 40 days |
| the same, a **second time**, 21 August 2001 | Portugal, Belgium, Russia | 60 days |
| **A manager who resigned**, no club | Greece, Argentina, Wales | 4 days |
| **An online game's save** (its host) | Holland, Belgium | loads |
| England after a year, July 2002 | Belgium, Germany, Holland, Italy, Scotland | 50 days, results made quickly |

No error box in any of them.

- **The player's own club** (own_club.py, before and after, both loaded and saved once by the engine): club, squad,
  contracts, money, board, history, records, past winners and fixtures are byte for byte the same in the Argentina, two
  managers (Arsenal), online and July 2002 careers.
- **The input** is never changed: the bytes given have the same checksum after every call, the refused ones included. Nor is
  the database.
- **Only six parts change**: club, club_comp_history, nation, index, discipline and awards. Every other part has its bytes.
- **Refusals come before any write**: an unknown nation, one that is in already, too few clubs, no players, the dates, more
  than 15 nations, awards that do not read. No part is marked as changed.
- **A second time** gives the same rows of past winners as all at once, none double. The rows that a save puts into
  `nation_comp_history.dat` are not lost: the game reads both parts into one table and sorts it before each lookup
  (0x4afd80).
- The order of the names does not matter; bytes and Blob give the same file; a Blob whose parts are not loaded is refused.
- `npm test` 1558 pass, 0 fail. There is no CI run on 510ac9b6.

Read in the original's code: 0x539ae0 (the filter of a new game, and the count at 0xae2384 that it leaves), 0x4afce0 and
0x4afd80 (the winners' table), 0x4224ec (Belgium joins its divisions with 2001 only), 0x832682 (the season is the year of the
save's date), 0x81d5dd. That last one only decides whether Select All can be pressed: a button when fewer than 15 nations are
selected ([0xae2d04]) and the memory is enough, else a label. It does not ask anything, and Select All itself goes past 15.
So 15 is a careful choice of the tool, not a limit found in the engine there; the comment at `MAX_NATIONS` ("asks before it
goes past 15") should say so. 15 nations loaded and played here.

## Not tested

The browser build; the second manager's club part by part; an online save with friends in it; a save with changing rules on
(the author has one); a career on a data set other than the base one.
