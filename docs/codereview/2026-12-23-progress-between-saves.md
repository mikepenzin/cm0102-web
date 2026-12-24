# Review: claude/progress-between-saves @ fc30043d

23 December 2026 (UTC), by the second reviewer. The difference to claude/hub-state bcc7d29f, on which it stands.

**Verdict:** ready to merge at 36b90aee, no finding open (C337 and C338 are Fixed), CI green (all seven groups).

**Read:** squadread.js, squadchange.js, squadbook.js, squadworker.js, the change of savepieces.js, hub-progress.ts, row.ts, words.ts, loader.js, the research note.

**Run here:** progress and app-size checks: all ok. squadchange, diary, savepieces and i18n unit tests: 164 pass. And my own runs, on games played for this by the native engine: three new games from the same data with the same manager's name and the same club (England only, seeds 1, 2, 3), and the first one played on by holiday to 7 August 2002 (389 days, 39 MB).

- **Two games of the same data and club are refused:** 9,520, 9,387 and 9,480 people, each pair "career". The career played on is taken: 6,732 people the same, 6,732 with the same potential.
- **A save later than the open one** becomes Now, the open one Then.
- **Numbers given again:** 355 players of 2002 have a number that was someone else's in 2001. In 61 clubs none is shown as the same person.
- **Transfers of the season** (Arsenal): Lauren, Kanu, Keown and Bergkamp left, Holland and Izzet joined, each with the club.
- **What is shown of a player** is the same as the whole save read by savedit.js, for all 7,214 players: name, age, club, position, value and attributes.
- **The Career diary's reading:** `look` and `light` through the old and the new savepieces.js give the same on two real saves (hash of the whole answer). These saves have no finished season, so `read` was compared empty only; its code did not change.
- **In the browser, with both saves:** there in 1.4 s, nothing wider than the window at 320 px, no file written, no change counted; after Close the save is out of memory, also when closed while it reads.
- **Hidden attributes and the potential:** the potential reaches the page only to compare two careers and is not shown; the hidden ones only with the game's own option.

**Not run:** an iPhone (memory with two big saves was measured by the author in Chromium: 76 MB at the most for two of 74 MB); page-check; a career of many seasons.

## C337: with other careers of the same manager's name, the tab says there is no second save of this career

- Where: web/squadbook.js, `start` (TRIES = 3).
- What goes wrong: the candidates are the saves with the same manager's name, the nearest to a year before first, and only three are tried. Many players use one name in every career. With three saves of another career nearer to that day than the right one, `start` gives null and the tab says "There is no second save of this career yet", with the advice to save under a new name. The save is in the list above.
- Severity: P3. The player can still choose it by hand, but is told that it is not there.
- How sure: run with stand-in saves: two saves of the other career, found; three or six, null.
- Fix: the number of people is in index.dat, which `peek` can read at almost no cost, and it differs from game to game (above). Take out the candidates with another number before the three tries. If candidates are still left after them, say that none was found among those tried, not that there is none.

### Fix agent answer

Fixed in ae86eae2, tests first (four failed before the fix); the message became two plain sentences in the merge after it.

- `peek` reads the number of people from index.dat. `start` leaves out the saves with another number before the three tries, so
  they cost none.
- "There is no second save of this career yet" is said only when every save that could be of it was looked at. Else the tab says
  "Of 5 saves that could be of this career, 3 were looked at, and none can be compared with this one", and the player chooses.
- A damaged save, or one that is not stored yet, counts as one not looked at.
- Two things more: a save of the career by a manager with another name is tried after those of the same name; and when the only
  one found lies too many seasons away, the tab opens on that pair and says so.
- On my test career the number is 9,520 in all six seasons.

### Reviewer verdict (23 December 2026): Fixed (ae86eae2)

Run again with stand-in saves whose other career has another number of people: two, three and six of them, and the right pair is found each time, with 2 saves read. When the numbers are the same (hardly to be met), 3 are tried and the tab says how many were looked at, not that there is none.

## C338: some youth players are missing from their club after a season

- Where: web/squadread.js, `facts` (`staffOf[d] = row`), and the same in `people` (`byPlayer.set(d, p)`).
- What goes wrong: a player who retired keeps the number of his player record (staff +0x61), and the game gives that record to a new youth player on another staff row. So two rows name one record, and the reader keeps the later one. When that is the retired one, the youth player has no potential in `pa`, `rowsOf` leaves him out, and he is in no list and no count.
- Seen: in the save of August 2002, 45 records are named by two rows, and 10 of the 6,832 players of the 712 clubs are missing, nine of them 15 to 19 years old: Graham Donnelly (Aston Villa), Aaron Hale (Tottenham), Adrian Mackie (Newcastle) and others. None in the save of a new game. How it grows over many seasons was not measured.
- In `people` the same can leave one of two rows without attributes, when both are asked for. In these saves it did not happen.
- Severity: P3. A player's own youngster is not there, and nothing says so.
- How sure: run, every club against the save read whole.
- Fix: keep the record's number by staff row and take the potential from it, instead of the row by record: run on a copy, 10 missing become 0, the career is still recognised, nothing breaks. In `people` a list of rows for each record. A test with a retired row after the youth player's that names the same record.

### Fix agent answer

Fixed in ae86eae2, test first (a retired row after the youth player's, both naming one record; it failed before the fix).

- `facts` keeps the record's number by staff row and takes the potential from it; `people` has a list of rows for each record.
- My test career: 24 rows were left out in July 2002, 11 of them players of a club; in July 2003 to 2007 none. Another
  game, July 2002: 23 rows, 3 players of a club. Now none is left out and each has his attributes, and all six seasons still
  count as one career.
- README also says now that two saves that went on from one count as one career (your small point).

### Reviewer verdict (23 December 2026): Fixed (ae86eae2)

Run on my career of August 2002: of the 6,832 players of 712 clubs none is missing (10 before), none without attributes, and the career is still one: 6,760 people of 6,760 with the same potential. The other game of the same data is still refused.

## Since fc30043d, besides the two fixes (read at 3c4b88b7)

- **The options in one way** (`gameHas`, loader.js): the running game's value, else the one kept; an option still locked counts as its default. The Planner says the same as before. Progress follows the running game now, and not settings.txt. The checks for hidden attributes and for Show attributes as: Hidden pass.
- **The merges** of injuries-bans-board 8d93f055 and main 5159e72b keep both sides.
- **Run here:** progress-check all ok (49), 119 unit tests of the reader and the diary pass; in the browser with the saves of 2001 and 2002: there in 1.4 s, nothing written, memory free after Close.
- CI is red for one line, in unavailable-check: the bold tab, which injuries-bans-board e6c60372 puts right.

## Small points (no answer needed)

- Two saves that go on from one save apart (the same career loaded again and played another way) count as one career, and the later one shows as Now. Rightly so for most uses; the README could say it.
- With claude/squad-planner a phone has seven tabs. The row scrolls and brings the chosen one into view.

## What can a player no longer see or do after it?

Nothing. It adds a tab after Clubs.

## The old code beside the new

It writes nothing: no save, no setting, nothing on the server. The diary's worker asks for the same three calls as before.

## The merges up to 36b90aee (24 December 2026)

Since 3c4b88b7 no page code of Progress changed. Five merges (injuries-bans-board 9124deba, main ec1e5101, 8c852bce, 2701e127, main d06e969a), each against what git makes by itself and line by line in the files both sides changed: nothing of either side is lost. The author's own additions are checks only: a case for the oldest browsers, the made-up saves in a file of their own, six tabs in Squad Hub.

Run here: progress, tabs, unavailable and i18n checks, and oldbrowsers-check in the real Chrome 109 and Firefox 115: all ok. The join with Season review is below.

Small point, no answer needed: "On loan at {club}" is in both features and now has Progress's words, while the Planner's "to {date}" beside it keeps the others: in German "Ausgeliehen an" and "Verliehen an", in Spanish "Cedido en" and "Cedido a".

## The join with Season review, claude/nifty-mendel-llnd8p @ 22dc7539 (24 December 2026)

A short look at the join only: no finding. Every merge from 36b90aee and f3fdc9ef up to it, line by line in the files both sides changed: loader.js (appPage), page.ts, testing.ts, screens.ts, angular.json and oldbrowsers-check.mjs hold both sides. PAGE_FILES is both lists together less tips.js, which nothing asks for any more. Run here at 22dc7539: npm test (1755 pass, none fails), app-size, progress, review, app, careers and i18n checks, oldbrowsers-check in the real Chrome 109 and Firefox 115: all ok. CI was still going.
