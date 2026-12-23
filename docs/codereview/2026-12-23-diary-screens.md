# Review: claude/diary-screens @ 83afc19f

23 December 2026 (UTC), by the second reviewer. The Career diary's screens and their place in the page (S4, S6). First handed in as 6a98fd39; 83afc19f adds the seven tabs in two rows on a phone.
Only what this branch adds. The diary's own code (reading, keeping, syncing) is the other reviewer's, the Angular foundation has its own reviews.

**Verdict:** not ready to merge: C313 and C314 first, C315 in the same push. C316 is small. It also waits for the last heads of claude/angular-f4 and -f5, which must be merged into it.

**Read:** web/app/src/careers whole; diarybook.js, diarystore.js, diarycard.js and sharing.js as far as the screens use them; the versions, totals and milestones of diary.js; the changes of loader.js, saves.js, review.js, index.html, features.js, whatsnew.js, privacy.html; the
German texts; the design, sections 5 to 9.

**Run** (Chromium, the stand-in engine; my cases use careers-site.mjs):
- careers-check.mjs: 72 ok. npm test: no failure. userfiles-check.mjs: 26 ok. page-check.cjs: 212 ok. Component tests: 28 pass. (No CI run on GitHub for this head.)
- My cases: Delete account before the game's files are there; Delete of a save on an iPhone that was never opened in Careers; bringing back with a save that can't be read; a note while the browser can't write, one of 5,000 letters, one left at once by reload, another page and a closed
  tab; another account while a note is open; a start without a connection; names, clubs, players and a save's name as HTML; names of 60 wide letters; arrows, Tab and End; Sign in from the list; 41 careers and one of 60 seasons on a phone, the processor slowed 4 times; the seven tabs in ten
  languages at 390, 360, 320 and 844 px.

**Not run:** a real iPhone and Safari (only Chromium is here); a real save of full size; the real server's sync.

## C313: Delete account leaves the diary in this browser when the game isn't loaded yet

- Where: loader.js:711, `onDeleted: () => diary?.forget()`. `diary` is made in runEngine, once the game's files are there.
- What goes wrong, run: a player with three careers and Cloud Saves opens the page and is at "Start the game" (first download, or new game files after a release). Account, Delete account. The page says that the account is deleted. IndexedDB still holds all three careers under the
  account: names, seasons, notes. The same must happen in a tab that says "The game is open in another tab" and after a start that failed, as there is no `diary` there either (read, not run).
- Nobody is told and nothing removes it later: this account never signs in again. The privacy page promises: "The career diary is removed from the browser you delete the account in."
- Severity: P2, privacy. How sure: run.
- Fix: don't go through `diary` for this. Without one, empty the store for the account's id (`createDiaryStore({ log }).clear(id)`, with `account.me.user.id` from before the refresh) and drop `cm0102-diary-who`. A check: delete at the start box, then no key of that account is in cm0102-diary.

## C314: Delete of a save says "Its career stays in Careers." when most of it goes

- Where: saves.js:758, `inDiary` in loader.js:2380.
- What goes wrong, run on an iPhone: a save with three finished seasons, never opened in Careers. The look by itself reads no results and no players there. Delete asks: "Delete Harbour 2003.sav? This cannot be undone; Download keeps a copy first. Its career stays in Careers." After it, each
  season says "The save went before the diary read this season's results and players." Left are the places. Gone for good: matches, cups, scorers, signings, the hall of fame.
- On a computer the look reads results, so there "only" the players go. Also a season finished since the last look (45 seconds after a save) goes.
- The sentence stands at the one moment when the player could still open the career and lose nothing, and it tells them that there is no need. For the owner's first wish, a career that outlives its save, this is the worst place to be wrong.
- Smaller, the same cause: "Open it once to keep its players too." in the list is short of the truth on an iPhone: results and cups are not kept either.
- Severity: P2, a loss that can't be undone after a text that says there is none. How sure: run.
- Fix: say it by what is still to read. `diary.toRead(id) > 0` for a career of this save, or the save changed since its look: "Careers has only part of its career: open it there first to keep results and players." Else the sentence as it is. The same in the list where results are missing.

## C315: "Kept in this browser." also when the browser keeps nothing

- Where: note.ts, the line under the box; diarybook.js `writeDraft`, which only logs a failed write.
- What goes wrong, run: writes to IndexedDB fail (a full disk or quota; the page knows this case, as saves of hundreds of MB fill it). A half-written note says "Not saved yet. Kept in this browser." After a reload the note is gone. After Save note it says that and "Your browser did not
  keep this. Try again." at once. `status().kept` only says whether the database opened.
- The same with a very long text: 5,000 letters come back as 4,000 (`setDraft` cuts), under the same line.
- Severity: P3. How sure: run.
- Fix: let the diary say when a draft's last write failed (the season's `draft` or `status()`), and show "Not saved yet." alone then, as the design says for a browser without IndexedDB. For the long text: keep it whole, or cut the box too.

## C316: a career brought back from a save that can't be read becomes a nameless, empty one

- Where: diarybook.js `bringBack` empties the record before the save is read; list.ts and career.ts show what is left.
- What goes wrong, run with a damaged save: Bring back. The list gets a row without a name: "0 seasons · no trophies yet", "Its save is not on this device. The diary keeps this career." It opens, and its Share makes a public link with "0 seasons in Championship Manager 01/02:  at ." It is
  no longer under "Bring back a career", so the only way out is to remove it.
- For a moment the same row is there in every bringing back, until the save is read. When the game saves just then, that lasts 45 seconds or more.
- Severity: P3, rare. How sure: run.
- Fix: leave a career without seasons out of the list (`list()`), with the line "Reading…" or the error in its place, and keep it under "Bring back" until its first season is there.

## Small points (no answer needed)

- **End and Home:** after a click on a text of a career, End doesn't scroll down: it goes to the last tab, Databases, and the career closes. The dialog has the focus then, and Saved games' keys take it. It is so in the other tabs too, but this is the first one long enough to scroll.
  A draft is kept.
- **More to load for everybody:** the page now loads about 40 KB more of scripts (packed) at every start, for diary, reader and picture, also for players who can't open Careers. Loading them once the diary is open to the player would save it.
- **German:** "{clubs} und {n} mehr" should be "{clubs} und {n} weitere", as in two older texts.
- **Two sites, two diaries:** the preview has its own address, so Delete account on the main site leaves the preview's diary in the same browser, and the other way round. Only for the time of the preview; the next sign-in there clears it if the account was made anew.
- A guest's notes don't come along at the sign-in. The design has it as the second step, before the feature opens to everyone. The list then asks a guest to sign in, so please don't forget it.

## What was asked

- **Saved games without the diary:** the seventh tab shows the locked line; nothing is asked, read or kept (the author's check, and read). Arrow keys: the focus stays on the tabs while the screen loads; passing over Careers opens and ends it cleanly. Two rows of tabs in all ten languages at 390 px;
  at 360 px three in French; at 320 px three in German, French, Spanish and Italian; nothing cut or sideways. Delete's text: C314.
- **A lost note:** kept over Escape, reload, another page, a closed tab, another account, a start without a connection. Only what was typed in the last milliseconds before a tab is killed can be missing. A failed Save note keeps the text in the box. Two tabs can't both have the diary: the
  second one says that the game is open elsewhere. Two devices: the other one's text is offered (author's tests). C315 is the exception.
- **Said as fact:** the counts, "first cup" and the wins stop at a season whose results are not certain; "no trophies yet" comes only when all results are known; the hall names the seasons it lacks. Wrong are C314 and C315.
- **Sign-out and another account:** the open career closes, and the next account sees nothing of it, a draft neither. Without an answer of the server the last player's diary is shown, as the design says; after a sign-out it is not.
- **A shared computer:** the next account's diary reads the saves in that browser, as the saves there are for whoever plays. The privacy page says that the diary stays there after a sign-out.
- **iPhone with the game running:** asks first, reads after the yes, Stop and Not now work. The memory on a real one is not measured.
- **Text of a save as HTML:** nothing runs, no element is made; list, career, hall, picture and shared text show it as letters. Names of 60 wide letters: nothing sticks out.
- **Speed** on a slowed phone: the list of 41 in 0.6 s, a career of 60 seasons in 0.4 s, no stop longer than 0.3 s; typing a note there stays under 0.12 s a letter.
- **Privacy text against the code:** right but for C313. "Your notes are never in a picture or its text": right.

## What can a player no longer see or do after it?

Nothing is taken away. Season review, its picture and its links work through sharing.js as before (npm test, and one opened from a career). Saved games opens on Saves, as before.

## The old code beside the new

The main site doesn't know the tab, and its own address keeps its own IndexedDB, so nothing there meets the diary's. What the diary writes to the account is the other reviewer's part. shares.mjs and the deletion of careers are in main.
