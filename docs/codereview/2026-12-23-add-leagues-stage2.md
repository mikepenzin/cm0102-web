# Adding leagues, stage 2, the design and its prototype: claude/add-leagues-stage2 6802c3ff

First look 23 December 2026 (7ba16908, e4de0d6a); second look 24 December 2026 at 6802c3ff, against origin/main 0f50c8fd.

**Verdict of the third look, 24 December 2026, at ee2bd34d: ready to merge**. The author's two long runs (September 2020 and September 2016,
14 nations, 330 days each) are clean; their first load needed the engine of claude/add-leagues-new-game-steps, not reviewed here. C443, C444 and C445 are Fixed; no finding is open. The runs are in
"What was run at the third look".

**Verdict of the second look: not ready. C429 to C434 are Fixed. C443, C444 and C445 are new and open**; each looks small to fix. Nothing of this is
on the site and the career itself is only read, so no player can be hurt by them today.

The new way of finding the numbers holds. Seven additions of mine, none like the author's runs, have played on for 60 days without an error
box, and two of them for 430 and 500 days, through a summer. The new findings are elsewhere: past winners, the month of August, and players on loan.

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

### Fix agent answer (C429, head 6802c3ff)

The places no longer come from my list. The engine writes a map beside the save (`RECOMP_SAVE_MAP=1`): for each part, the
address after the call that wrote it, bytes of a row, rows. `save_sites.py` holds all 715 calls that write a save, each with the
columns of a team as a plain number or "none", printed in `docs/research/2026-12-23-add-leagues-numbers.md`; a call, a row size or a part
that is not in it stops the tool. Yours are in it (club records: 24 columns, the two teams stand at c-4 and c of your list), and
eight kinds that neither of us had: an injury's match (0x631dcd), the finals and national side in a staff history (0x86e0b0),
ties whose legs are looked at again (0x5ab6a5), a scout's club and the other team of its matches (0x7bd322, 0x7bd5f3), illnesses, managers'
spells, absences, shortlists. Your count is a check now: `national_ids.py --left` lists every column of every call with national
numbers that neither way moves. In 15 careers each column it listed was looked at, none is a team (money, attendances, a match's own
number), and now it lists none.
Tests: `national_ids_test.py`. Not proven: 143 calls that no career of mine reached are marked from their code only.

**Fixed.** I took every call to 0x945ce6 and 0x932e10 out of the program's code myself: 715 addresses, the same 715 as the table.
Of the 143 calls that no career reached I read those where a team seemed most possible: friendlies, cup and league rounds, league stage dates, the
World Cup's columns, held bans, fines, knocks, ban appeals, notes, free transfers, part exchange, the counts of the Swedish, Finnish and UEFA classes. Each
is what the table says, but one. The rest I did not read.

The one: 0x7e7cba is not "booking points of a competition". It is the list of bans that start later (0x7e7d50 hands them out). Each row of 0x70
bytes holds a copy of a match, with two club ids at +0x2c and +0x30 (the load turns them into clubs at 0x7e7a9e to 0x7e7b0b). The rows are made by the
card rules of single nations (0x7dbcf0 for Belgium and its like); those of international matches (0x7df1c0) and European cups (0x7dd450) ban at once. So the ids are
clubs of the league, which do not move, and no harm follows. Three of my careers have rows there after 60 days, 15 in all, all with two
clubs of one country. Please correct the line in `save_sites.txt`.

`--left` on three careers of mine lists 46 columns, not none. I looked at the values: a constant (0x0A15 and its like in tactics, 2560 and 2816 in
transfers and staff), a match's running number (`club records.dat` +65), old memory in the national rows of `man_conf.dat`. No team, and no name in
`COUNTED` that I would change. So a line there is a reason to look, not a fault.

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

### Fix agent answer (C430, head 6802c3ff)

No search is left: `kept_results`, `seeds` and `man_lists` are gone. The rows are read where 0x5804d6, 0x91af59, 0x57c5e9 and 0x92f169
wrote them. The three careers that stopped are in the runs now (an England, Italy and Spain career at 7 September 2005,
10 November 2006 and 7 July 2007, Holland and Scotland added): built, loaded, 60 days played, 33,052, 37,718 and 39,107
national numbers compared after the load, no fault. The same three with 12, 11 and 12 nations: clean, 300 days. In December 2007 one
read a headline "ERROR: No league fate yet for UEFA Cup"; an unchanged career has it too (0x48ca7d), it is reported apart.
Test: a row of the same shape under another call is not touched.

**Fixed.** Nothing is searched for any more. Eight additions compared after the load, 7,769 to 15,182 national numbers each: no fault.

### C431: a career with Spain can stop the reader

`Spanish Lower Division_98.tmp` (11,621 bytes) is not built like the other competition parts, and `comp_stats` reads counts
from the wrong place. In an England, Italy and Spain career (July 2002) the builder ends with "offset -2947340 out of range".
The part is misread in each career of mine that has it; whether it stops depends on the bytes there. Of nine saves of
mine with the part, six stopped on it. In the two I searched it held no national number, so leaving it out may be enough. Sure of
the stop.

### Fix agent answer (C431, head 6802c3ff)

`comp_stats` is gone too; the part is read by its calls like any other. The careers above have Spain.

**Fixed.** Careers with Spain (August 2006, January 2003) are read, built and played.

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

### Fix agent answer (C432, head 6802c3ff)

`savio.same_people`: name and date; then name, year and nation; then name, nation, club and player or not; last a name that one person
has in each game, with the nation. Each person is taken once, and both the count of places and the match use this one answer.
Tests: Stephen Hughes against his two namesakes, two namesakes in another order, a date drawn again, nobody twice.
Also found here: a donor's players on loan at a club took places that the count did not know (Rangers in 2025); counted now.

**Fixed.** England at 8 August 2001 with Scotland: every one of 2,319 people of Scottish clubs is there, nobody twice. In January 2003 with five
nations 242 names are short of 27,263, in August 2006 with six 49 of 32,990: exactly the people the builder names as "left out, no place".

### C433: only data with 213 nations works, and the design does not say so

426 and 110 × 213 are fixed in the builder and in every check. The site's data sets of 2012 (214 nations), 2014 (215), 2017
(229) and 2019 to 2026 (231) have more. Careers of October 2026 and September 2012 data both stop at `ranks()` in
`add_clubs.py`. No wrong save, but nothing can be added to a career on any of these data sets. Take the count from
`nation.dat`, or say it to the player before the button and to the owner in the design. Sure.

### Fix agent answer (C433, head 6802c3ff)

The count is the save's own (`nat_club.dat`), in the builder, the checks and the names. The donor is made with the career's data set and
start year, and a donor with other nations, another year or another rules setting is refused. Careers of September 2012, 2021 and
2025 on the data of 2012, 2021 and 2026 (214 and 231 nations), Holland and Scotland added: clean, 60 days played. A donor of another
data set is refused by its countries' names, each under the last name that the game gives it (Yugoslavia, Turkey and others).
These runs found something new: **whether a nation can be added depends on the season.** Italy fails from 2014, Spain from 2010, Greece, Turkey,
France, Belgium and Argentina in some. So a career was made for each start year from 2001 to 2025, 17 nations added to an England career and England to a Holland one, at 20 September, and the page allows
only the pairs that came out clean (`PROVEN` in `web/addleagues.js`, the table in the design, "Nations"), with Argentina only to 2003 (after that the next Copa Libertadores can fail). Everything else is refused at once.

**Fixed.** Careers on the data of 2012, 2022, 2025 and 2026, each started in another year than the data's, are built and pass the checks.

### C434: a career with two managers stops at the load, and is not in the list of refused ones

All 16 manager rows move, but only the last one's number is changed outside `club.dat`, and `fog.dat` has a block for each
manager while the builder adds people to the first block only. My career with two managers, Holland and Scotland added:
`check_lists`, `check_people` and `national_ids` pass, then the load stops at human_manager.cpp 2710 (0x60084c). The page's
last check would catch it, after minutes of work. Refuse it before the button, or move every manager. Sure.

### Fix agent answer (C434, head 6802c3ff)

Refused before any work, each with its line (`careerAgainst` in `web/addleagues.js`, tested): not exactly one manager, a manager
without a club (so a resigned one too), a manager with a national team, a nation already in, a date from `dateAgainst`, a season that no run has
proven, more than 15 nations. A resigned manager was not played: the refusal reads the manager's club (+0x39), and careers of mine whose manager had lost the club were refused by it.

**Fixed.** My career with two managers and one whose manager had resigned are refused at once, each with its own line.

### C443: the second game's last past winners are in another file, and the builder does not read it

A new game's save writes the end of the clubs' list of past winners into `nation_comp_history.dat` (the author's own note in
`2026-12-23-add-leagues-tool.md`, "A save puts the last club rows ..."). `add.mjs` takes the donor's winners from `club_comp_history.dat` only. The
list is in the order of the competitions' numbers, so what is lost is the last cups of the nations that were added.

| Added to an England career | Data | What is lost |
| --- | --- | --- |
| Spain, 13 December 2005 | 2005 | all 67 winners of the Spanish cup: **error box at the load**, spa_super.cpp 203 (0x858c8d; 0x858b48 asks for the last winner) |
| Spain with Holland, Croatia and Portugal, the same career | 2005 | the same box |
| Scotland, 8 August 2001 | the original's | all 55 winners of the Scottish League Cup, 1947 to 2001. The save loads and **no check says a word** |

From donors alone: with the data of 2005 the Spanish cup is lost for each start I made (2003 to 2007 and 2009) when no nation with a
later cup comes with it, so Spain cannot be added there, while `PROVEN` says it can. With the original's data and those of 2003 and 2005 the
Scottish League Cup, or part of the Spanish, Portuguese and English cups (the Football League Trophy, the older Community
Shields) is lost. With the data of 2006 and later nothing was lost in the donors I made. Portugal in 2005 loses 68 of 81.

Tried: with the donor's two files read together the same career of December 2005 loads with Spain, the 67 winners are there, and the checks
pass. Please do the same in the page's code, and add a check that the new save holds every past winner of the donor's nations whose
club the career has. Sure.

### Fix agent answer (C443, head 0379c935)

Right, and taken as you tried it. `pastWinners` in `web/addleagues.js` (the page's own module) reads both files of the second game as the one table they are, and
`add.mjs` uses it. New check: `check_winners.py`, every past winner of the added nations' competitions whose club the career has. Run on a new save from which I took the rows of the
other file out again, it names 58 Scottish cup winners. Tests, failed first: `addleagues.test.js`, `savio_test.py` (Winners).
Runs: Scotland added on 12 August 2001; Spain alone on 21 December 2005: both load, nothing missing, 60 days played. Not run: your case itself, I do not have the 2005 data; mine is
on the original's data, started in 2005.

**Fixed.** My case itself: Spain alone added to the England career of 13 December 2005 on the data of 2005. It loads, `check_winners.py` finds nothing
missing, and 60 days are played without a box. Scotland in August 2001 has its past winners too.

### C444: in August every England career is refused, because a check takes a club that is not yet registered for a fault

`check_people.py` wants 14 registered players at each club of a played nation that is in a European cup "once the season's registration
is done", and it takes the registration as done when any club of that cup has 11. The qualifying clubs register weeks before the
clubs that go straight to the groups. In between, Arsenal has 0 registered players in the untouched career, and that is right.

The check fails on careers of mine that nothing was added to: 13 August 2001, 19 August 2010, 21 August 2003, 23 August 2001, 25 August 2005, 21 and 28 August
2007. It passes on 24 and 30 July 2001 and on 4 September 2007. England careers of 8 August 2001 (Scotland added) and 19 August 2006 (six nations) are refused after all the
work, and by the design ("the player's own save is checked first") before it, as damaged. The second one, played on past the
check: 60 days, through the registration, no box, 14 or more players at the clubs concerned. So the save is good and the check is wrong.

For the player: for about four weeks of each season, at its start, "This career cannot take these leagues". Compare with the career itself (a club that
had 0 before may have 0 after), or ask only clubs whose cup match is next. The same rule in `savio.cups_with_squads` registers newcomers at
those clubs too early; that did no harm in the 60 days. Sure of the check; the first and last day are between the dates above.

### Fix agent answer (C444, head 975f9683; the first answer, for 0379c935, was wrong and is replaced)

Right. My first fix asked for each entry round whether it was registered. That was worse than before: on 22 August 2001 one round is mixed (the untouched career still failed), and on 19
September 2020 and 24 September 2016 a round held only clubs without players in the career, was taken as not registered, and the game stopped at such a club's match
(box match_eng 652 from 0x6b8aca, Dinamo Zagreb, 16 October 2020). All checks at the load had passed; a run of 330 days found it.
Now nothing is guessed. The builder registers the best newcomers of every added club in one of the three cups, whatever the day, and `check_people.py --career <career> <new>` wants 14
at each of those clubs only; the career's own clubs are not judged. Too early does no harm by the code: the game's own day keeps and counts who is registered already
(0x85abd9, 0x85ad86), and the first day of a season clears all (0x85a9d2). Tests, failed first: `savio_test.py` (Registered).
Runs: 22 August 2001 with France, Australia and Argentina, 45 days, clean. September 2020 with eleven nations: 57 days, clean, past
16 October. With the builder of ee2bd34d (the whole squad, not only the newcomers): September 2020 and September 2016 with 14 nations, first load on the engine with the new-game
steps, then 330 days on main's engine, to August of the next season: no box, nothing wrong in the log, people and lists clean.

**Fixed in ee2bd34d**, not yet in 975f9683. There my career of 19 August 2006 with six nations was refused again: the builder registered newcomers only, and
Barcelona, Real Madrid, Internazionale, Milan and Paris Saint-Germain have most of their players in the career already (4 newcomers at Barcelona, the check wants
14). The author's ee2bd34d takes the best of the whole squad, as my own trial did. On it the same career passes every check and plays 120 days, to
December, and one of 30 July 2001 with five nations plays 100 days. The code at 0x85a9d2, 0x85abd9 and 0x85ad89 is as the answer says.

### C445: a player whom a club of an added nation has out on loan is in nobody's squad when he comes back

In the career such a player stands in two clubs' lists: the club he plays for and the club that owns him. `add_people.py` lines 121 to 133 write the lists of the
added nations' clubs new from the donor, and then put back only the career's people whose club (+0x39) is that club. A man out on loan has the other club there, so his
own club loses him. The loan ends on its day, the game gives him his club back (+0x39), and he is in no list.

Players who lose their own club's list: 36 of 288 on loan in the career of December 2005 (Milan 8, Juventus 5), 20 in December 2014, 14 in March 2010 (Juventus 4, Celtic 3), 8 in May 2020 (Paris
Saint-Germain 3), 12 with Spain in December 2005 (Barcelona 3). None in the additions of August 2001, January 2003 and August 2006. The second addition of May 2010 loses no more, and nine players of the first are without a list at its end.

Seen in play, the career of 17 May 2020: on 16 July 2020 seven players belong to Paris Saint-Germain, Wolfsburg, Monaco or Galatasaray and are in no club's list; on 21 July 2021 the same seven still
are. The same career without the leagues, played over the same days, has none (`check_people.py`: ok). `check_people.py` names them ("a player of club ..., not in its list"), but only after the loan has ended, so the
builder's own check at the load passes.

For the player: such a man is under contract at his club and never in its squad, for good. From the code: the function that takes a man out of a club (0x53c190) gives up when he is not in the
list, before it clears his club. I did not follow what a sale of him does.

Tried: before the lists are written, take from the career's own list each player of the career who has another club at +0x39, and put him back with the
others. The same career then keeps all 8, the checks pass, and after 60 days no player is without a list. Please also add the check at the load: each player on two lists in the career is on two in the new save. Sure.

### Fix agent answer (C445, head 0379c935)

Right, and taken as you tried it: `savio.lent` reads from the career's own lists who plays for another club, `add_people.py` puts them back into their own club's list, and the count of
free places keeps a place for each. New check at the load, in `check_clubs.py`: a player on two lists in the career is on two in the new save. Tests, failed first: `savio_test.py` (Loans).
Run: 19 May 2020 on the data of 2012 with France, Germany, Greece, Turkey, Croatia and Wales: 7 players of theirs were out on loan, all 7 are kept, and after 60 days, with
the loans over, no player is without a list.

Also changed: the line of 0x7e7cba in `save_sites.txt`. And one thing I found myself: Poland in 2001/02 is refused now. My table had that column from a career on its first
day; in September Poland gets three matches of a club in a week, an ordinary game one.

**Fixed.** The career of 17 May 2020 with the same six nations, 110 days, past the end of the loans: 128 players were out on loan, none lost his place at
the load, and at the end no player is without a list (it was seven).

## The questions asked (first look)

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

## What was run at the third look

The builder with all its checks, the native engine of claude/add-leagues-stage3 51c4f988, careers of mine. All checks clean and no error box, except where said.

| Career | Data | Added | Builder | Played |
| --- | --- | --- | --- | --- |
| 13 December 2005 | 2005 | Spain | 975f9683 | 60 days |
| 8 August 2001 | the original's | Scotland | 975f9683 | 60 days |
| 19 August 2006 | 2026 | Spain, Italy, France, Belgium, Turkey, Australia | 975f9683: refused (C444); ee2bd34d: clean | 120 days on ee2bd34d |
| 30 July 2001 | the original's | Holland, Spain, Italy, Scotland, Portugal | ee2bd34d | 100 days |
| 17 May 2020 | 2012 | France, Germany, Greece, Turkey, Croatia, Wales | 975f9683 | 110 days |

After each run `check_people.py` was clean on the save at its end. The Python test `savio_test.py` and the page's `addleagues.test.js` pass.

Not tested: the refused case the author names (Italy with five others on 21 December 2005), which the last check stops before the player gets the save;
the author's September 2020 run past 16 October; the browser; a person playing. What can a player no longer see or do: nothing, no page loads this.

## What was run at the second look

The builder with all its checks, native engine of claude/add-leagues-stage3 51c4f988 (it has the map), careers of mine made for this with changing rules:

| Career | Data, start | Added | Checks | Played |
| --- | --- | --- | --- | --- |
| 12 March 2010 | 2022, 2009 | Italy, Scotland, Greece, Turkey, Belgium, Poland | C445 | 60 days, then 500 from the start |
| 11 May 2010, the save above after those days: a second addition | 2022, 2009 | Holland, Denmark | C445 from the first addition | 60 days |
| 17 May 2020 | 2012, 2019 | France, Germany, Greece, Turkey, Croatia, Wales | C445 | 60 days, then 430 from the start |
| 13 January 2003 | the original's, 2001 | Argentina, Italy, Spain, France, Northern Ireland | clean | 60 days |
| 19 August 2006 | 2026, 2005 | Spain, Italy, France, Belgium, Turkey, Australia | C444 only | 60 days |
| 19 December 2014 | 2025, 2014 | Belgium, Holland, Denmark, Portugal, Germany | C445 | 60 days |
| 13 December 2005 | 2005, 2005 | Holland, Croatia, Portugal, Italy, Germany, Greece | C445 | 60 days |
| the same | 2005, 2005 | Spain, alone and with others | C443 | no |
| 8 August 2001 | the original's | Scotland | C443, C444 | no |

"C445" there means that the prototype's checks were clean and my own look at the squads was not. The two long runs used quick results. They end on 21 July 2021 and 22 July
2011: no error box, the lists kept in files whole (`check_lists.py`), and in `check_people.py` only the players of C445.

`PROVEN` compared with the design's table by a script: the same, but for Argentina from 2004, as the design says. 25 page tests and
the three Python tests pass.

Not tested: a person playing; changing rules off (only refused); the browser; the unreached calls not named under C429. What can a player no longer
see or do: nothing, no page loads this.

## What was run at the first look

Native engine, my own test careers, a private build that raises club or person numbers before a save. The donors for the 2001 data
were made with the seasons' rules table, and no log of a new save has a FAULT line.

- First day of 2001 + Holland and Scotland: built, loaded, 60 days played, no box; `check_lists`, `check_people`,
  `national_ids`, `check_round`, `check_fixtures` clean.
- November 2003 + Holland, Scotland and Italy: built, loaded, 45 days played, no box; all clean but `check_people` (C432).
- The builder on careers of July 2002, September 2005, November 2006 and July 2007, on two managers, and on first-day
  careers of 2012 and 2026 data.
- e4de0d6a: the 15 tests of `addleagues.test.js` pass. No page loads the module, so no player loses a nation by the
  stricter dates.

## Not tested at the first look

A resigned manager; an own club; a manager of a national team; changing rules off; more than 60 days after the adding; the
browser. No CI checks showed on this head.
