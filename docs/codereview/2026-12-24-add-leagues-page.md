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

### Fix agent answer (head 0bb5b806)

Fixed: `COMPLAINT` looks for "fault" as a word. The test in `web/test/enginelog.test.js` puts the three lines of `first_database.c` through `wrongLines` and failed first.

## C460 (medium): a career's player is left without a place in his club, so careers with Maximum are refused

`web/leaguesmerge.js`, `addPeople`, the part "Those clubs". A club's list has 50 places. The second game's coaches and its loaned players are written in first; then each of the career's own players who is not in the list yet gets a free place, and where there is none
(`free === undefined`) he is dropped silently, with his club still in his row. The sum above it keeps only the newcomers out, not these. The comment says that the career's own players keep theirs.

A career of 2005 with Maximum, 22 August 2005, one country at a time: **Italy, Holland, France and Turkey refused** ("a player of club …, not in its list"); Spain, Germany, Belgium, Croatia, Australia, Portugal, Greece, Denmark, Poland, Wales and Northern Ireland all right.
In November 2005 the lot of 13 is refused too, and with Load every player both lots are. The career itself has no such player, so the merge makes the fault. The size of the second game does not matter (tried with Normal and Maximum).

### Fix agent answer (head 0bb5b806)

Fixed, and it was worse than the refusals. The merge took +0xbf for the first of the 50 places of a squad; they begin at +0xd7 (0x90d2f0). +0xbf to +0xd6 are the chairman, directors, manager and assistant.
So a career's player could get an empty chairman's or manager's place, and both checks (Python and page) counted him as listed there. You saw only those for whom the wrong places were full too. All 12 saves of
the old merge that I still had have such players, 1 to 467 each; 59 careers that were never merged have none.

The owner read the first repair (2a93adbe) and found two more faults in it, both right: the check put all squads into one set, so a player of club A who stood only in club B's squad passed; and the merge
dropped whoever found no place, without a word. In the code now:

- `seat` gives a place in the squad only, and ends the merge (club and number in the log) when one of the career's own or lent players finds none.
- `noRoom` decides before the merge who stays out: the career's own players and those it has out on loan keep their places, the weakest newcomers go. One whom the second game has lent counts at both clubs.
- `unseated` asks each player's own club (+0x39). A player: a player's row and job 11 to 15; a coach who played once has such a row too (1860 München) and stands in no squad.
- `squads` asks the same of the save that the engine wrote, and that every lent player, also one whom the second game brought, still stands in his own club's squad.
- Tests in both languages failed first: only in another club's squad, a full club with one more of its own, the same with one on loan, a player-manager, the coach, the last place of the 50.
- The page's merge and the Python make the same save, byte for byte (Maximum, 22 August 2005: Italy, Holland, France, Turkey). The same lot went through the page itself in Chromium, with the engine
  built from the branch: the new save in 2 minutes, nobody without a place.
- The new saves were played on with the repaired merge: six careers (started in 2001, 2005, 2012 and 2023; Minimum, Normal, Maximum; 14 countries each), 380 days over a season change with a save and a load between: at
  each save nobody without a place, no career stopped (the document, "Played on").
- In that last step a lost name in the page's merge showed only after minutes. `web/test/leaguesnames.test.js` finds such a name now (CI: the Angular job).

## C461 (medium): the months were measured with Database: Minimum only

- A career of 2005 with **Normal**, 22 August 2005: France alone is refused ("league 5: other clubs than the donor's"), with a second game of either size. The month is open in the list. I did not look for the cause. The 13 others in one lot, and Australia alone, are right.
- The second game takes the engine's own size: Minimum when the months were measured, Normal in a browser once first-database-normal is in. Asked for: `donorRun` names the size (and every other setting that matters), and the months are tried with a Normal and a Maximum career too, at least on a sample.

### Fix agent answer (head 0bb5b806)

- France: fixed. Its fourth and fifth tier have more clubs than places, and the engine takes the first ones, here the career's own clubs of that division. The check called them strangers. It knows the division now
  (`divisions` and `compare` in `check_fixtures.py`, `compareLeagues` in `web/leagueschecks.js`; tests failed first).
- `engineRun` names the size, Minimum as measured, for every run. Nothing else of the player's reaches a run: the Worker's user folder holds only the settings.txt that the run writes, and no game.cfg. A test holds both.
- Normal and Maximum careers were measured on a sample; the tables are in the document, "The size of the database" and "The sample with today's merge". A career with the option Load every player is refused at once, in words.

## C462 (medium): a career made with another database is offered everything, works for minutes, and is refused

`web/addleagues.js`, `databaseFits`. The page has a sentence for it ("This career was started with another database"), but a career made with the database of September 2005 passes: 7,426 of 7,500 names are the same, as the comment above the function says ("too near to tell,
so the caller must know the career's data set"). The caller, `leaguesadd.js` `against`, does not know it. Tried in January 2006: Australia; Italy; and Germany, Spain and Scotland together, each refused by the checks. A country that slipped through would bring the people of 2001 into a career of 2005.
Asked for: tell the three near databases apart before the work, for example by names that only one of them has.

### Fix agent answer (head 0bb5b806)

Fixed on a later head than the one you read: `dataSetAgainst` compares the names of the career's own clubs. A career of the original's data has none under another name, also ten seasons on; the databases of October
2003 and September 2005 have 4 and 25. More than one is refused at once, with the page's sentence. Tested in `web/test/addleagues.test.js` ("why nothing can be added ...").
