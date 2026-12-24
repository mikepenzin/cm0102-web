# Review: claude/add-leagues-page (the page of Add leagues): first findings

- Commit: `3c194e53`, read before its handover; the full verdict comes with the next head
- Reviewer: the third code reviewer, 24 December 2026
- **Verdict so far: not ready.** Nothing found damages a save: every bad result below was refused by the page's own checks. But careers with a larger database get many refusals after minutes of work.

How it was run: the page's own `careerIn` and `addTo` (list, merge, the ten checks) with the native engine for the three runs, on own careers from England. Joined with claude/first-database-normal 7c95be10.

## C458 (from the first part): the three cases

| Case | Now |
|---|---|
| Scotland, 1 September 2005 | not offered (its month is closed) |
| Argentina, 31 October 2001 | offered, then refused: 4 matches in seven days, the new game 2 |
| Australia, January 2006, database of September 2005 | offered, then refused: 6 faults |

So the page refuses all three. Older careers were not tried on this head yet.

## C459 (high once both are in one build): with claude/first-database-normal every attempt fails

`web/enginelog.js`, `COMPLAINT`; `src/recomp_rt/win/first_database.c`. In the browser each engine start now writes `recomp: the defaults: Database Normal`. `COMPLAINT` looks for "fault" anywhere, also inside "de**fault**s", so `wrongLines` refuses
the first run. Shown with the joined native program and with the function alone. Asked for: the word as a word, or another wording of the line, and a test that puts the engine's ordinary first lines through `wrongLines`.

## C460 (medium): a career's player is left without a place in his club, so careers with Maximum are refused

`web/leaguesmerge.js`, `addPeople`, the part "Those clubs". A club's list has 50 places. The second game's coaches and its loaned players are written in first; then each of the career's own players who is not in the list yet gets a free place, and where there is none
(`free === undefined`) he is dropped silently, with his club still in his row. The sum above it keeps only the newcomers out, not these. The comment says that the career's own players keep theirs.

A career of 2005 with Maximum, 22 August 2005, one country at a time: **Italy, Holland, France and Turkey refused** ("a player of club …, not in its list"); Spain, Germany, Belgium, Croatia, Australia, Portugal, Greece, Denmark, Poland, Wales and Northern Ireland all right.
In November 2005 the lot of 13 is refused too, and with Load every player both lots are. The career itself has no such player, so the merge makes the fault. The size of the second game does not matter (tried with Normal and Maximum).

## C461 (medium): the months were measured with Database: Minimum only

- A career of 2005 with **Normal**, 22 August 2005: France alone is refused ("league 5: other clubs than the donor's"), with a second game of either size. The month is open in the list. I did not look for the cause. The 13 others in one lot, and Australia alone, are right.
- The second game takes the engine's own size: Minimum when the months were measured, Normal in a browser once first-database-normal is in. Asked for: `donorRun` names the size (and every other setting that matters), and the months are tried with a Normal and a Maximum career too, at least on a sample.

## C462 (medium): a career made with another database is offered everything, works for minutes, and is refused

`web/addleagues.js`, `databaseFits`. The page has a sentence for it ("This career was started with another database"), but a career made with the database of September 2005 passes: 7,426 of 7,500 names are the same, as the comment above the function says ("too near to tell,
so the caller must know the career's data set"). The caller, `leaguesadd.js` `against`, does not know it. Tried in January 2006: Australia; Italy; and Germany, Spain and Scotland together, each refused by the checks. A country that slipped through would bring the people of 2001 into a career of 2005.
Asked for: tell the three near databases apart before the work, for example by names that only one of them has.
