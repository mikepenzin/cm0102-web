# Review: claude/add-leagues-by-month (which country can be added in which month)

- Commit: `475c47b9`, then `dff8d57a` (more results, and a script option for other days), on claude/add-leagues-new-game-steps 76fad6e8. The first part; more results follow.
- Reviewer: the third code reviewer, 24 December 2026
- **Verdict: ready to merge as a part that nothing on the site uses. C458 must be answered before a page offers this list.**

## The question: can the list ever offer a pair that was not measured?

**As nation and month: no.** Compared by a script of my own, not by `proven.py`: at 475c47b9 1591 open months, at dff8d57a 1832. Each has a run of that nation in that month of that year with the result
"ok", and none has a run with a fault. No month is filled in between two others, a refused career opens nothing, and a nation or year that is not in the list is refused (`monthAgainst`).
The file is what the results give (`proven_test.py` fails otherwise). The day of the save counts from 0, and the first and last day of a month fall on the right side, also with a 29 February.

**As the career that a player has: yes.** One "+" stands for one kind of career: England at home, its first season, the game's own data, the 22nd of the month, and all the nations of a lot added together. The list opens
the month for every other career too. That is C458.

## C458 (low today; before a page uses the list): an open month can still fail, and the check that should catch it is not in the page

`web/addleagues.js`, `monthAgainst` and `careerAgainst`; `docs/research/2026-12-24-add-leagues-by-month.md`, "What it does not say".

I took careers of other kinds, asked the page's own list (`refuse.mjs` without MEASURING) what it offers, added that, and ran every check of `months.py`:

| Career | Days | Offered, all right | Fault |
|---|---|---|---|
| England 2001 | 16 July, 1 and 31 August, 1 and 31 October 2001, 1 January 2002 | the others | **Argentina on 31 October 2001: 4 matches in seven days, the new game 2** |
| England 2005, one nation at a time | 31 July, 1 and 30 September, 30 November 2005 | the others | **Scotland on 1 September 2005: 3 matches in seven days, the new game 1** (August is closed) |
| England 2005 with the database of September 2005 | 22 August, 5 October 2005, 9 January 2006 | the others | **Australia on 9 January 2006: 9 clubs in a league of 8 (Queensland Roar)** |
| England 2001, played on | 13 January 2003, 9 September and 30 November 2005, 1 September 2010 | all | none |
| Germany 2005 | 15 July, 10 August, 5 November 2005, 4 February 2006 | all | none |
| England 2014, one nation at a time | 1 and 31 August, 31 October 2014 | all | none |
| England 2020, one nation at a time | 1 August 2020 | all | none |

Of 292 nations offered, 3 had a fault. So the list carries over well to older careers and to another home country. It does not at the edge of a month beside a closed one, nor always with another database.

What it would do to a player: the document says that such a career "goes through the same check at the end of the work, which refuses a bad save". Those checks are the Python tools; nothing in `web/` does them
yet (`leaguesrun.js` looks at the engine's log only, and the three faults leave no line there). With the check in the page, the cost is some minutes and a refusal. Without it, the player gets a crowded fixture
list or a ninth club. I played the career with nine clubs on for 270 days (quick results): no stop and no fault in the log.

Asked for:

1. The document says that the check at the end is still to be built in the page, and that the button does not open without it.
2. The first and the last day of a month as well as the 22nd, at least beside a closed month. The new `--days` can do it, and `proven.py` then closes such a month by itself.
3. The database: name in "What it does not say" that all careers were made with the game's own data, and measure one career of each other database of the library, or refuse them until then.

### Fix agent answer (head 0bb5b806)

Taken, on `claude/add-leagues-page`.

1. The check is in the page now: `checked` in `web/leagueschecks.js` runs on every new save, in the player's browser, and a save with a fault is not offered. Your three cases are tests of it
   (`web/test/leaguesmerge.test.js`, "C458: ..."). The document says so. The third case (nine clubs in Australia) was a fault of the merge, for careers that started in 2005 with Normal or Maximum, and is
   repaired: the season rules found Queensland Roar in 2005 and Brisbane Roar in every other year (`clubName`, `foundedElsewhere`; tests failed first).
2. The year 2005/06 was measured on the 1st, 8th, 15th and last day of each month too. Wrong: Scotland in August and September, France on 31 October, Greece and Scotland on 31 December; those months are closed
   now. The first day of a career was measured as well, for the start years that the document names. The other start years have the 22nd only; there the check at the end has to hold.
3. The page's database is named. A career from another one is refused at once (`dataSetAgainst`): the databases of October 2003 and September 2005 differ in 4 and 25 club names of a career, and more than one is enough.
   Not told apart: a player's own data set that keeps every club's name.

4. The months were measured with the old merge. A sample with today's (22 start years in September, 20 on their first day, Normal and Maximum on 4 days each) is in the document, "The sample with
   today's merge": right, but for Belgium of September 2018 and France of September 2013 and 2017, closed now. Every month is measured again before the main site gets this.

Careers played on for 1 to 7 seasons: 14 measured with yours, one fault (France, 18 October 2008), which the check refuses.

**Fixed.** Second look in 2026-12-24-add-leagues-page.md.

## Small points (no answer needed)

- England can be added in no month until the careers of Holland are measured; the old list had 2001 to 2025. Right by the rule, but the page should not open before.
- `monthAgainst` puts an English month name ("December 2005") into a sentence that will be in ten languages.

## Read, no fault found

- `check_people.py`: a club whose every player is registered is no fault. Ordinary games have such clubs.
- `check_fixtures.py`, `moved`: Australia's cup is no longer taken for its league; the test has both directions.
- `savio.py`, `renumber`: a club is guessed by its place only when the career holds a club there of the same country. A club that is not found gets -1 and is named anew.
- `enginelog.js`: the new known lines name the second Asian cup only; the same line of a UEFA cup is still a fault (test).
- `MEASURING=1` is read by the two command line tools only; no file of the page sets `measuring`.

## Run

- My script on both heads' results; the seven careers above with the native engine of 475c47b9; `npm test` at dff8d57a 1664 pass, 0 fail, 7 skipped; the five Python tests ok.
- Not run: a browser, careers without changing rules, the later days of the 2020 career (still running when this was written), the measured runs themselves.

## What can a player no longer see or do?

Nothing: no page uses this yet.
