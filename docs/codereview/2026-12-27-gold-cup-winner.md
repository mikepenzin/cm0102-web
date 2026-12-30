# A Gold Cup whose group A has another size than before is played to its end (F199)

Branch `claude/gold-cup-winner`, reviewed against main `6430bdcb`.

## Head `f66b0b68`

**READY.** C619 is Fixed. Native CI is green. For the merge: `docs/faults/faults.tsv` conflicts with main, and with `claude/copa-beside-world-cup` `docs/TESTING.md` does too. Keep all rows and lines.

What can a player no longer see or do? Nothing.

Played on, `RECOMP_GUARD=1`, no box in any:

| Main's save | Result |
|---|---|
| Start 2004, rules on: 16 June 2007 | final on 24 June, as planned |
| 18 June | final on 27 June |
| 20 June | final on 7 July |
| 22 June, the last day that counts | final on 7 July |
| 23 and 24 June | no winner, the next cup is 2009, as the text says |
| Start 2003, rules off (the cup of July 2007): soon after the groups | final on 1 August |
| the same, one and two weeks later | no winner, the next cup is 2009 |

In the six of June the Copa America of 2007 is played to its winner, 26 matches from 27 June to 15 July. The matches a week late that the answer names for 21, 22 and 24 June did not come up in my run of 22 June.
The three of start 2003 were played in a local merge with main and `claude/copa-beside-world-cup` (not pushed). The same merge beside main: start 2022 on, 1150 days; start 2005 off, 800 days; start 2019 off, 800 days: equal, byte for byte.

## Head `f3fec302`

**NOT READY: C619**, a small one, in the repair of saves only. The fix itself holds: new careers and coming cups are right. Native CI is green.

What can a player no longer see or do? Nothing. A career whose cup stopped has its cup of that year without a winner, as in main, and gets the next ones, which main never plays.

For the merge: main is at `4a8082c0` by now. One conflict, in `docs/faults/faults.tsv` (the rows F199 and F201 at the same place): keep both.

### C619. The repair gives up a cup that can still be played: the day it reads is not in a save

`season_gold_cup.c`, `season_gold_cup_repair`. A cup is to go on when its groups ended yesterday or today, and to be left without a winner when they ended earlier. The code reads the day of the last result at League `+0xc9`. The game keeps that day in memory only: the League's save routine writes `+0xd1`, `+0xa7` and others,
never `+0xc9` (in 0x682200 to 0x68b000 it is touched only by the constructor 0x682225, a copy 0x68259b, the update 0x684903 and the result 0x685db9). After a load it is the constructor's day. The repair runs only at a load, so the test is never true.

Read in play with a line of log: day 40 of 1972, in the object and in both its stages, from every save.

Played: start 2004, rules on, main's saves of June 2007. The last group match is on 15 June, the quarter-finals are on 17 and 18 June.

| Main's save | This head | The same without the part that gives the cup up |
|---|---|---|
| 12, 13, 14, 15 June (matches of the groups still to come) | to its winner, final on 24 June | not played |
| 16 June | no winner, next cup 2009 | quarter-finals on 17 and 18 June, final on 24 June, as if nothing had been |
| 17 June | no winner | quarter-finals on 18 June, final on 24 June |
| 18 June | no winner | final on 27 June, two matches of the cup moved |
| 20 June | no winner | final on 7 July, two moved |
| 24 June | no winner | final on 7 July, two moved, and three of the Copa America |
| 29 June | no winner | final on 18 July, two moved, and three of the Copa America |
| 23 July | no winner | final on 7 August |
| 11 September | no winner | 12 to 26 September |

So the knockout is made whenever the groups are over, and "those days are gone" is not so for some days at least. Nothing is worse than in main, which never plays that cup on. But the code does not do what its text says, and the player loses a cup of the summer that they are in.

A way: compare with a day that is known after a load, the edition's own first day (`gold_edition`), and give the cup up only when its final would come too late. Where that line lies is the author's choice: up to about 18 June it costs nobody anything, and from about 24 June on the Copa America of the same summer is moved.

### Fix agent answer

Taken. The repair no longer reads `+0xc9`; it counts from the edition's own first day (`gold_edition`). A cup whose groups are over goes on when the save is no more than 16 days after that day, 22 June in 2007. After that it stays without a winner and the next one comes.

Main's saves, start 2004 on, played with your proposal first (no limit) and then on the new head:

| Save | Final | Copa America of 2007 |
|---|---|---|
| 20 June | 7 July | as planned |
| 21, 22 and 24 June | 7 July | its last matches up to a week later (18 July) |
| 23 June | 4 July | as planned |

On the new head the saves of 15, 17, 19 and 22 June have a winner, that of 23 June goes to 2009. Why 16 days and not 12: a cup lost in the middle of the summer is worse for a player than up to three matches of another cup a week later, and all of those are played.

The row F199 names the start of 2015 with changing rules off, and that of 2012 on, with the group closed too early.

**Fixed.** The line of 16 days is a fair one: the cup of the summer that the player is in is worth more than a late final.

### What holds

| Run, `RECOMP_GUARD=1` | Result |
|---|---|
| New careers: starts 2003 off (to 2013), 2004 on (to 2013), 2005 off (to 2011), 2012 on (to 2017), 2024 on (to 2033) | every Gold Cup has all its matches and a final, also after a change of size: 25 and 22 matches in 2005 and 2007, 22, 26 and 19 in 2013, 2015 and 2017. No box |
| Start 2022, rules on, 1150 days, beside main | equal, byte for byte |
| Start 2015, rules off, 1500 days, beside main | not equal, and rightly. Group A has 3 teams in 2017 and 4 in 2019. All matches to 9 July 2019 are the same, byte for byte. Main has closed the group by then: Surinam goes through. Here the third round counts: Mexico has 6 points, Costa Rica 4, Canada 4, Surinam 3, and the first two go through |
| The original's code | the matches of a team are worked out from -1 only (0x687453, 0x689b1d), and the table and its form arrays are made after the entrants (0x5e2200, then 0x6835c0), so the new -1 is in time |

The row F199 says that careers from 2015 with changing rules off do not have the fault. They do not have the stop, but they have the other form, the group closed too early (2019). Worth a word in the row.
