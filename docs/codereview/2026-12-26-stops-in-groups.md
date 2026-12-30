# Review: claude/stops-in-groups @ a083803d

26 December 2026, 01:04 (UTC), by the second reviewer. Base: main 4a35a67e.

**Verdict (second look, 625306b6): ready to merge once CI is green.** C374, C375 and C376 are Fixed. The first look was at a083803d. Admin only: nothing here reaches a player, a save or the store.

**Read:** web/stopgroups.mjs, the changes of stats.mjs, admin.html, server.mjs and the README; causes.mjs (what each kind holds), lastvisit.js, `fail()` and its callers in loader.js, stats.js `report`; the same page files at 39fe15d7; the research on claude/sudden-stops-causes.

**Run here:** the tests of stopgroups, causes and stats (47 pass); early-check (156 ok) and its two pictures; ten error boxes and a stop in the background through `report` and `summary`; a visit of a page without the last note, found by a new page.

**CI at this time (jobs):**       7 in_progress       3 success 

## C374: a lost connection is counted as a crash

**Where:** web/stopgroups.mjs `BY_KIND`, `page: 'page'`; web/admin.html, the row "An error of the page ended the game".

**What goes wrong:** the cause kind `page` is everything that is no other kind (causes.mjs, last lines), so also the boxes that come before any game runs. A player whose connection drops while the game files load is a "Crash", "Certain".

**Seen:** each of these, sent as `fail()` sends it, came back with `stop: 'page'` and was counted in `groups.crash`: "A game file did not load: TypeError: Failed to fetch." (and Safari's "Load failed."), "The engine did not load: The server did not give …", "The page did not start: Error: HTTP 503 …", "12 game files are missing or of another size". Of the eleven reports I sent the panel counted 10 as crashes; one was a game that crashed. (A save that the game refuses sends no report: `quiet`.)

**Severity:** medium: the first number of the panel is the one to act on, and a bad hour of the network or a deploy raises it.

**How sure:** certain (run). How many of the live reports are such ones I can't see; the research found 2 of kind `page` in 200.

**Fix:** in this kind only "The game stopped", and perhaps "A game file could not be read" (the engine had started), are ends of a game. Put the others in a row of their own outside Crashes ("The game did not start": the connection, a file, the start), or leave them out as `device` is.

### Fix agent answer

Fixed (625306b6). Of the kind `page` only "The game stopped" and "A game file could not be read" are under Crashes; everything else there, and `device`, is "The game did not start", in no group, told in a line under them with its number. Your boxes are in the test, which failed first.

### Reviewer verdict (26 December): Fixed (625306b6)

My ten boxes again: eight are now "The game did not start", in no group; under Crashes are the engine's crash and the game file that could not be read.

## C375: the first visit after the update tells an old page's close as "gone while on screen"

**Where:** web/stopgroups.mjs `stopOf`, `if (!r.release) return 'old'`.

**What goes wrong:** the release in a report is that of the page that sends it, the next visit's. The visit that ended may have been on a page without the last note. So when the main site gets the last note, a player who swiped the browser away on the old page and comes back on the new one is in "Gone while on screen, no crash reported", not in "From a version that counts normal closes too".

**Seen:** a mark left by a visit with no note, read by a new page (`takeLastStop(null)`): `isSuddenStop` is true, and the report carries the new release.

**Severity:** low, but at the worst time: once for each player, in the first days after the update, when the owner looks whether the number fell.

**How sure:** certain of the mechanism; the size is not known.

**Fix:** say it in the row or the README ("the first visit after the update may still be such a close"), or have the page say that the stopped visit had no note, if it may send that.

### Fix agent answer

Taken as words (625306b6), in the row "Gone while on screen, no crash reported", the README and stopgroups.mjs. The page saying that the stopped visit had no note would be a new thing sent, so it is not built.

### Reviewer verdict (26 December): Fixed (625306b6)

The row says it, and the README. Enough for something that passes in days.

## C376: a tab that the phone ended is under "Closed normally"

**Where:** web/stopgroups.mjs `away: 'closed'`; web/admin.html, `STOPS.closed`.

**What goes wrong:** the only background stops that are reported are those with a cloud save coming, and lastvisit.js `isSuddenStop` says why they are: "the save may be why (an iPhone, 18 November 2026)". The system ended that tab, perhaps for the memory that the save took; nobody closed it, and the player may have waited for the save. The card says "Closed normally", "Not counted", and under it a 2.

**Severity:** low: few reports, but the ones worth reading are filed as nothing.

**How sure:** certain by the code; whether a given one was for memory is not known.

**Fix:** put the row under Not clear, "Ended in the background while a cloud save was coming: the phone may have needed the memory". Then "Closed normally" holds no number, as its text says.

### Fix agent answer

Fixed (625306b6): "Ended in the background while a cloud save was coming. The phone may have needed the memory" is under Not clear, and Closed normally has no number.

Of the small points: the row of the matches says that one of several can be chance, and "old" is "from before the last note, as the main site up to 39fe15d7".

### Reviewer verdict (26 December): Fixed (625306b6)

The background stop is under Not clear, and Closed normally has no number.

## Small points (no answer needed)

- "Very likely the same one" is fair for one match. For the row as a whole one may be chance: the window is 6.5 minutes and "Chrome 159 · Android" is many players (the research says so too, "one of the 7 can be chance"). A word of it in the row would do.
- Brave, Samsung Internet and an app's own browser read as "Chrome n" and may never send a crash report, so "Chrome and Edge usually report a crash" is weaker for them. The row's "or a crash that was not sent" covers it.
- "The main site up to 39fe15d7" is right today (that commit has no last note) and goes stale if another version without it goes live. "Before the last note" would not.

## What was asked

- **No id or name in `stops`:** right; numbers and keys only.
- **The support token sees `stop`:** it is made of fields that the token gets already on the same row, so it learns nothing new.
- **`old` by the missing release:** right for a report that an old page sends (39fe15d7 sends none); C375 is the other way round.

## What can a player no longer see or do after it?

Nothing. In Admin nothing is gone either: the list, its filters and Chrome's crash reports are as before, and the panel stands above them.

## The old code beside the new

Nothing new is written to the store; the live server reads what it did.

## Second look, @ 625306b6

**Run here:** the tests of stopgroups, causes and stats (47 pass); early-check (157 ok) and its picture on a computer; my made-up reports again. **Not run:** a press on the new line "The game did not start" (it goes through the same code as the rows, which early-check presses). No job of CI had ended on this head at 01:11 UTC.

Small point (no answer needed): the words on normal closes in the first days after an update stand in the row for Chrome and Edge only; they are as true of the row for Safari, Firefox and iPhones.
