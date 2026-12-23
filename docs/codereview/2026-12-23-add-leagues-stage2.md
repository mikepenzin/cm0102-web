# Adding leagues, stage 2, the design and its prototype: claude/add-leagues-stage2 e4de0d6a

Reviewed 23 December 2026: 7ba16908 read and run, then its follow-up e4de0d6a (the dates in `web/addleagues.js`).

**Verdict: not ready. C429 to C434 are open.** Steps 1 and 2 of stage 3 (engine option, memory and time) do not depend on
them; steps 3 and 4 (the code in the page, the page) should wait. The follow-up e4de0d6a itself: no finding.

The approach holds: two careers of mine took leagues and played on. But of five careers of mine that had been played for
some months to two years, the builder stopped on four, and the fifth gave a save that the author's own `check_people.py`
refuses, with wrong names in it that no check sees.

## Findings

### C429: national teams' records name other teams, and no check notices

The table lacks these places. All are plain numbers, so the save with raised numbers does not show them either.

| Place | Columns | Read by the game at | Not moved in my career of November 2003 |
| --- | --- | --- | --- |
| `club records.dat`, both lists, rows of 907 bytes | the two teams of a match, +c and +c+4, c = 39, 74, 109, 146, 177, 208, 239, 270, 460, 688, 751, 815, 856 | 0x449bb3 (+0x27) to 0x44c2ad (+0x358), in 0x449810 | 4,196 of 4,196 |
| `club records history.tmp`, rows of 913 bytes | the same, 2 further on | not looked up | 1,689, the file is unchanged |
| competition parts, both records blocks of 617 bytes | +1, +300, +348 | 0x4a5754, 0x4a6d16, 0x4a6ed1 | 53 of 53 |
| `comp records history.tmp` | the same, 2 further on | not looked up | 14 of 14 |

Case: England's match record was England and Belarus; in the new save the same numbers are Bari and Alessandria. Brazil in
the World Cup qualifying records becomes Annan Athletic. 181 national teams have a record row. `national_ids.py` says
"faults none", `check_round.py` "none". Seen in the saves and in the code that turns the number into a team; not looked at on
the screen. The second column of each pair is from the values; the code was read for the first. Sure.

Found by counting, in each part, the values in the national teams' range that neither way moves, against the same count in
the ranges beside it, in careers that have been played: a first-day save shows nothing. Worth keeping as a check of its own,
because it does not start from the table.

### C430: the kept qualifying results are looked for by their shape, and the wrong place is found

`national_ids.kept_results` takes the first place where a count is followed by that many rows with two national numbers. A
count of 1 fits by chance. In three of my four careers with such a list it stops at one row inside the season's players,
and the real list is not covered:

| Career | Part | Real list | Builder |
| --- | --- | --- | --- |
| September 2005 | `_442.tmp` | 216 matches at 34526 | stops: "the number at 9096 is 2875, not 2458" |
| November 2006 | `_443.tmp` | 92 at 27972 | stops: "the number at 8393 is 2926, not 2379" |
| July 2007 | `_443.tmp` | 154 at 31094 | stops: "the number at 8770 is 3075, not 2535" |

It stops only because the chance row shares a number with another list of the table. Without that, one wrong number would be
changed and the real results left with other teams, and `national_ids.py` uses the same function, so it would not see it.
Read the part in the order of its save routine instead of searching. `seeds()` searches in the same way. Sure.

### C431: a career with Spain can stop the reader

`Spanish Lower Division_98.tmp` (11,621 bytes) is not built like the other competition parts, and `comp_stats` reads counts
from the wrong place. In an England, Italy and Spain career (July 2002) the builder ends with "offset -2947340 out of range".
The part is misread in each career of mine that has it; whether it stops depends on the bytes there. Of nine saves of
mine with the part, six stopped on it. In the two I searched it held no national number, so leaving it out may be enough. Sure of
the stop.

### C432: people are matched by name only, so players go missing and a good career is refused

`key` is the three name numbers. A donor's player whose namesake is in the career is taken to be that person and is not added.

- England, first day of 2001, Holland and Scotland added: 48 people missing, 28 of them players. The best is Stephen Hughes
  of Rangers (ability 120, born 1982): the career has two others of that name, born 1984 and 1976. With Italy in 2003: 71, 32
  of them players. One and two people are there twice.
- The count of free places (`taken`) and the match itself (`byKey`) use up namesakes in a different order. In the 2003 career
  29 players were added that the count had left out, two of them at Celtic. Two of the career's own players then had no place, and
  `check_people.py` fails. The player would be told that the career cannot take these leagues.

The birth date alone does not solve it: 1,915 of 7,409 people whose name is unique in both games have another one, it seems
drawn at each new game. Name and exact date first, then name with the same nation and club, and one match used for both
counts. Sure of the cases, not of the best rule.

### C433: only data with 213 nations works, and the design does not say so

426 and 110 × 213 are fixed in the builder and in every check. The site's data sets of 2012 (214 nations), 2014 (215), 2017
(229) and 2019 to 2026 (231) have more. Careers of October 2026 and September 2012 data both stop at `ranks()` in
`add_clubs.py`. No wrong save, but nothing can be added to a career on any of these data sets. Take the count from
`nation.dat`, or say it to the player before the button and to the owner in the design. Sure.

### C434: a career with two managers stops at the load, and is not in the list of refused ones

All 16 manager rows move, but only the last one's number is changed outside `club.dat`, and `fog.dat` has a block for each
manager while the builder adds people to the first block only. My career with two managers, Holland and Scotland added:
`check_lists`, `check_people` and `national_ids` pass, then the load stops at human_manager.cpp 2710 (0x60084c). The page's
last check would catch it, after minutes of work. Refuse it before the button, or move every manager. Sure.

## The questions asked

- **Is a place missing from the table?** Yes, C429, and C430 for one that is in it.
- **Would the page's checks notice?** Not C429. The others end in a stop, but only after the donor and both saves are made.
  Reading the career (C430, C431, C433, C434) can come first and cost nothing.
- **People and clubs in the copied rows:** right. In the first-day career I compared, in the added rows, every place that the
  game writes from a club or a person in memory with the donor's: 0 wrong. Plain numbers were only looked over.
- **The original save:** the prototype never writes it, and the design says so for the page. No page code to check yet.
- **What the player sees when a check fails:** one general line. Fine for a fault nobody knows; the known cases should
  each have their own reason.
- **18 nations:** not backed yet. After this review was written the author reported that the donors of these runs were made
  without the seasons' rules table, so they had the wrong divisions, and is running them all again. Apart from that, the runs named cover
  September 2003 for each nation, spring for six nations in March 2004 only, and October to December mostly by loads.

## What was run

Native engine, my own test careers, a private build that raises club or person numbers before a save. The donors for the 2001 data
were made with the seasons' rules table, and no log of a new save has a FAULT line.

- First day of 2001 + Holland and Scotland: built, loaded, 60 days played, no box; `check_lists`, `check_people`,
  `national_ids`, `check_round`, `check_fixtures` clean.
- November 2003 + Holland, Scotland and Italy: built, loaded, 45 days played, no box; all clean but `check_people` (C432).
- The builder on careers of July 2002, September 2005, November 2006 and July 2007, on two managers, and on first-day
  careers of 2012 and 2026 data.
- e4de0d6a: the 15 tests of `addleagues.test.js` pass. No page loads the module, so no player loses a nation by the
  stricter dates.

## Not tested

A resigned manager; an own club; a manager of a national team; changing rules off; more than 60 days after the adding; the
browser. No CI checks showed on this head.
