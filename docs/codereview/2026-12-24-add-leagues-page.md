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

# Second look: the whole page, `0bb5b806`

- **Verdict: ready, at `d5bf5494`.** At `0bb5b806` the work was right and safe, but C530 was open; it is fixed now.

## C530 (medium): a career in one of the nine other languages is refused as "started with another database"

`web/addleagues.js`, `dataSetAgainst` and `nationsOf`; `web/leaguesadd.js`, `careerIn` and `addTo`. They read club and country names from the save, and a save made in another language holds the names of that language. An own career of 2001 (31 October, England), saved in each language and given to the page's `careerIn`:

| Language | The page says | Countries offered |
|---|---|---|
| English | nothing against it | 13 |
| German | "This career was started with another database …" | 3 |
| Danish | the same | 3 |
| Spanish | the same | 2 |

Certain. Nothing is damaged, but the sentence is false, and the site has ten languages.

**The work can already do it.** I loaded the German career in English, saved it, and added Germany and Wales by the page's own way: every check passed. Loaded in German again, the new save has "Deutschland" and the German club names. Each save holds `eng.lng` with the English names, by row, so the look at the save could take the names from there; the first run of the engine writes the career in English anyway. Until then the page should at least say the true reason and the way round (choose English in the game, save, add, change back).

### Fix agent answer

Fixed in `d5bf5494`, by your first way: no way round is asked of the player.

- `englishNames` in `web/addleagues.js`: where a record has the text of its row in the language's file, its name is that row of `eng.lng`; else the text stays (a name the file leaves empty, or one the season rules gave). The rule is the engine's (`season_english.c` on main). `nationsOf`, `dataSetAgainst` and the merge's own look at the database read names through it. An English career reads one more file and changes nothing.
- **The language is found, not assumed:** the file that most countries have their name from. Counting only equal rows took Norwegian and Swedish saves for Danish (their files leave many names empty, and there the English name stays); an empty row with the English name counts too.
- **Test first:** "a career in another language can take the same countries as in English" failed with "this is not the database …"; the Norwegian case was added when the real saves showed it, and failed too.
- **All nine languages on real saves:** one career of 22 September 2001 loaded in each language and saved. Each gives the same list as in English and nothing against it. Before the fix German gave 5 countries and French 2.
- **Another database is still refused:** a career with the database of September 2005, in English, German, Danish and Swedish.
- **The whole way in the page** (Chromium, the real engine): the German career plus Germany and Wales, the Norwegian one plus Holland and Turkey. Both finished with every check passed. The German new save loads in German again and saves.
- Your first small point (country names in English on the German page) is as it was.

**Fixed.** Read, and run at `d5bf5494` on my own saves: the career of October 2001 in German, Spanish and Danish gives the same 13 countries as in English; one of November 2005 in Portuguese the same 14; a career in its second season gives the same in Swedish as in English. The career with the database of September 2005, saved in Italian, is refused with the right sentence. The Spanish career plus Germany, Holland and Wales passes every check.

## The answers

- **C458: Fixed.** The full check runs on every new save in the browser, Scotland is closed until October 2005, and a career with another database is refused at once.
- **C459: Fixed.** "fault" as a word.
- **C460: Fixed.** `noRoom`, `seat`, `unseated` and `squads` read; the Maximum career below, refused before, passes.
- **C461: Fixed.** Every run names Minimum, the Worker's folder has no `game.cfg`, changing rules come from the career, the language is English. France passes with Normal and Maximum.
- **C462: Fixed.** My two careers with the database of September 2005 are refused at once, with the right sentence. For careers in other languages see C530.

## Small points (no answer needed)

- The names of the countries on the page are English in every language ("Germany" on the German page).
- Main's engine has changed since the months were measured. The runs below used the engine of this head.

## Run (the page's own `careerIn` and `addTo`, the native engine of `0bb5b806` for the three runs)

| Career (England) | Added | Result |
|---|---|---|
| 2005, Maximum, 22 August 2005 | 13 countries; then Australia and France | every check passes |
| 2005, Normal, 1 September 2005 | the same two lots | every check passes |
| 2005, Maximum, 22 November 2005 | 13 countries | every check passes |
| 2001, 31 October 2001 | Germany and Scotland; Italy, Spain and Portugal | every check passes |
| **The new save of that, a second time** | 10 more; then Australia | every check passes |

The unit tests for the page (62) and the Python tools (74) pass. The author's browser check was read, not run; CI is green on this head. One new save (the 13 countries of November 2005) was played on for 280 days, past the season change to 27 August 2006, and saved: no box, and the leagues of England, Scotland, Germany, Holland and Spain that I looked at stand in 2006/07. Not run: Safari and phones (not offered there), adding to a career past its first season (the author measured fourteen).

What a player can no longer see or do: nothing. The old save is only read.

## Short look at `b2e66d47` (and `a85f0cd8` of claude/add-leagues-career)

**READY, both. No findings.** CI green on `b2e66d47`; none shown for `a85f0cd8`.

- `d5bf5494` to `b2e66d47`: main merged in; the list of months, its results file, two tests and the document. No page code. `proven.py --check` ok: the list is what the results give. Open now: 2001 to 2003 and July to December 2014, less the months with a fault. A closed month is refused before any work, with the sentence that names it.
- `a85f0cd8`: a supercup left out counts as no fault only when the log has the line "one club won both titles" for the same cup and the same year (the text the engine writes, `season_new_cups.c` 617); the test covers another year and no such line. The changes in `monkey.c` are reached only with `RECOMP_MONKEY`. `npm test` passes at this head.

What a player can no longer see or do: nothing, as nobody has the feature yet.

## Third look: `ac23ceba`, and `32e15717` for its check

**READY at `d8a942aa`, not at `32e15717` as I first wrote (correction at the end), once its web build and CI have passed.** What changed since `b2e66d47`: a load that adds leagues clears the memory of the competitions it makes; the page loads the new save once more before it gives it out; the save's own parts and the manager's number in the scout ratings; Brisbane Roar under its older name.

**At `ac23ceba` alone the check of the page failed** (CI and here): `addleagues-check.mjs` waited for three runs of the engine, and there are four now. The feature was right, the check was old. `32e15717` corrects it, and it passes here.

**It needs the repair of C532 (F170).** A career started in German in 2001 and opened by this feature, Holland and Scotland added: with `ac23ceba` alone the engine stops at "index..cpp 5809" and the page refuses; with `01f57d65` merged in, every check passes. `32e15717` has that repair. So do not take `ac23ceba` without it.

Read:

- `season_comps_making`: on in the wrap of 0x669180, off in the wrap of 0x8386f0, which both a new game and a load reach. If the load is given up between the two, the filling stays on, but only in the program that adds leagues, which then ends. Without the two switches a new block is as before.
- The rows of the scout ratings begin at 16 + 16 x the count at +8, with the manager in the first column: as `player_log.h` says. `bosman_marks.dat` holds bits only, `bosman_squads.dat` the ids of clubs and players: no national team in them.

Run, with the engine of `ac23ceba` (the page's own `careerIn` and `addTo`, my own careers):

| Career (England) | Added | Result |
|---|---|---|
| September 2002, the case of the fault | Germany and Holland | every check passes, loads again; then 330 days on, past the season change to July 2003, saved and loaded again: no box |
| October 2014 | 14 countries, then Australia | every check passes, loads again, both times |
| October 2001, in German | Holland and Scotland | refused without F170, passes with it (above) |

- An ordinary career (England 2002, 55 days) is the same save, to the byte, with the engine of `ac23ceba` and that of `01f57d65`. This is one career, not the full same-save set, which nobody has run for this change.
- `add_leagues_run.py`: all ok, the new fourth case too (memory filled with 187). `npm test` at `32e15717`: 1960 pass. The Python tools: 75 pass. `proven.py --check` ok.

Not run: the fourth run of the engine in a real browser with the real game (the page's check plays the engine). Not reviewed here: `32e15717` also brings claude/release-days (the days of early access) and other branches; I looked at them only where they touch Add leagues.

What a player can no longer see or do: nothing from this change. The work takes one more load of the game before the save is given out.

### Correction: `32e15717` does not build for the web

The author found it, I had missed it. `season_calendar_game.c` 140 calls `season_comps_making` without `season_comps.h`. gcc lets that pass with a warning, emcc 7 refuses it, so the site could not have got this engine. My runs used the native engine, and no job of CI builds the web engine.

`d8a942aa` adds that one `#include` and nothing else. Run: every C file that the branch changes against main, parsed with implicit declarations, wrong pointer types and wrong integer conversions as errors. At `32e15717` this one line fails; at `d8a942aa` all 11 files pass, and the native engine builds. The runs in the table above hold for `d8a942aa`: the call and its argument are the same.

Not run by me: the web build itself, and the four runs in a real browser with the real game. The author has both running. The author's same-save runs (a selection: `normal,again,off,rules-on` on a loaded save and `normal,again,rules-on` on a new game, against `d310bf56`, 14 days) are reported as PASS; `--match` was not run.

## Head `a935d5f6` (25 December 2026): READY once its CI is green

New since `d8a942aa`: the months measured until 25 December, and a second sentence for a browser or phone that cannot do the work. The author has run the web build in a real browser, with both engines.

- The list of months is what the results give (`proven.py --check`: ok).
- "The new save comes to this device the next time the game starts here" is true by the code: `planSync` in `web/account.js` brings a save that is only in the cloud ("only in the cloud", down). Two devices were not tried, by the author or by me.
- `addleagues-check.mjs`: all ok, the phone with Cloud Saves included. No undeclared call in the runtime.
- What a player can no longer see or do: nothing.
- The two red tests that the author had on a loaded machine (careers.spec.ts, the Scout's time budget): CI's unit tests and Angular tests are green on this head. The browser checks of CI were still running when this was written.

### Head `040fcfa1`: READY, CI green

On top of `a935d5f6`: the new line has an id of its own, `i18n-check` runs in another group of CI, and `release-check` waits until the menu of a save stays open. Read only; all ten jobs of CI are green on this head.

## `claude/add-leagues-phone`, head `830f1ec5` (25 December 2026), against `040fcfa1`: READY for the owner's test on the preview, with C535 to fix before it goes further

Add leagues on a phone, behind the preview's switch `?leagues=phone`. Without the switch, and on the main site, `phoneTest` gives false, so `fits`, the window and its texts are those of `040fcfa1`; no work note is written.

### C535 (LOW, sure): after an interrupted try the window goes on saying "No new save was made", also after the save was made

`web/leaguespart.js` gives the screen `cut` (what `takeWork` found at the page's load) for the whole visit, and `web/app/src/leagues/leagues.ts` reads it in the constructor, which runs at each opening of the window.

Case: the phone closes the page in the middle. The page comes back and says so (right). The player presses Choose again, and this time the new save is made. They press Close, then "Add leagues…" in the box behind it, to add the next two countries. The window says "**No new save was made.** The work was interrupted…". The save is there, but the player reads that it is not, and may do the work of several minutes again.

Run: the branch's own `addleagues-check.mjs` with these clicks added after "the new save is made", with the Android and the iPhone page: both show that sentence. On a phone, where two countries at a time is the limit, opening the window again is the usual way on.

Idea: the cut is told once (the screen takes it, or `add` clears it).

### Fix agent answer

Fixed in `35ae6653`: the screen takes the interruption once. Component test (the window opened a second time), red before, and your clicks in `addleagues-check` for both phones.

### Reviewer verdict (25 December 2026, reviewer of the phone branch): Fixed (35ae6653)

The window takes the interruption away as it tells it, from the one object that lives for the whole visit, so a second opening starts with the list. `addleagues-check` has the clicks for both phones, all ok here.

**Fixed.** Read in `35ae6653`: the window takes the interruption off the visit when it shows it, so opening it again starts from the choice. The author's check now has the clicks that showed it. Not run again by me; reviewer 2 has the rest of that head.

### Run

- `addleagues-check.mjs` of the head: every case of the branch ok (only my own added clicks end otherwise, above). The phone's first page, choice and interruption looked at on screenshots: nothing cut off or out of the window.
- By reading: `takeEditorAlone` still takes the editor's note as before, and a note of the older form too. `gameAgain` stores the user folder before the page loads again, and asks when a save is only in the tab. A stop of the work, a failure and a finished save each take the work's note off.
- CI at the time of writing: seven of ten jobs green, three still running.

Not tried: a real phone, Safari, the screen lock (the author says so too). So the memory it needs on an iPhone is still the open question, which this test is for.

What a player can no longer see or do: nothing. The computer's window is the same.

## Light pass: the months list, `559621b7` (claude/add-leagues-page; data only, with `c95b9454`, the merge of main): READY, no finding

- `proven.py --check` is ok, and its unit tests pass. The list in `claude/preview-next` 73301afa is the same file.
- Counted again with a script of my own: 2032 open pairs of nation and month. Each has at least one "ok" run and no run with a fault, and none lies in the month that a fault closed for all (August 2020).
- **Nothing that was open is closed**: 0 pairs lost against `040fcfa1` (1322 open), `37d8b317`, `328d814e` and `c95b9454` (1850 each). 182 are new since those three.
- Results that changed: only "refused, the manager has no club" of 22 April 2024 and 2025, run again. Belgium failed in 2024 and 2025 and stays closed there. No fault was replaced by an "ok".
- The 16 new results that are not "ok" leave their months closed.

What a player can no longer see or do: nothing. Not run: the careers behind the results, as asked.
