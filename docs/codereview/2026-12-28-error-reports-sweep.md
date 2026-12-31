# Review: claude/error-reports-sweep @ 8e0fa317

28 December 2026, by the second reviewer. Two commits on main 97b201d5; to be merged only after Wednesday's version is live.

**Verdict: ready to merge @ 510e7ead** (30 December: main 20eb69bd merged in, the branch's own change line for line that of 660b42d7, CI 14 of 14 green;
Wednesday's version is live).
At 8e0fa317: two findings, both low (C392, C393), both about which row Admin puts a stop in; no player sees either.

**The three questions asked:**

- *Can the error's name carry anything private?* No. Only `error.name` is taken, never its message, and only where it is 1 to 40
  letters, digits or underscores; the server takes the line only in the same form, and Admin escapes it. The names the browser
  gives here are fixed words (UnknownError, QuotaExceededError).
- *Can the line change which stops are told or sent?* No. `last()` gives the same note or null at the same moments as before;
  takeLastStop, isSuddenStop and the count of how visits end do not read the reason.
- *Do reports already in the list stay as they are?* Yes. `unread` is set only when a report comes in; an old entry has none and
  keeps its row. The live site's present server keeps the new line in the report's log and sets no field, so such a stop stays
  in the row it has today.

**Read:** the whole difference; takeLastStop, the note, the start's part of loader.js that reports a stop, the lines of
breadcrumb.js, stats.js report, stats.mjs report, stopgroups.mjs, Admin's rows.

## C392: a crash soon after such a report is called "may be a normal close" too, though its own note was read

**Where:** web/stats.mjs:483 (`r.log.map(…).find(Boolean)`), with web/loader.js:3713 (`log(line)`).

**What goes wrong:** the page writes the new line in its own log as well. The last 30 lines of that log are kept with the visit's
mark, and go with the next report when that visit stops too. The server takes the first such line anywhere in the report, so it
takes the old one: the second stop gets the first one's reason, and the row that says "do not read these as crashes".

**Seen:** real Chromium, the check's stand-in site: visit 2 cannot read the note and reports stop 1; its tab is killed on screen
0.5 s after the game started; visit 3 reads a good note ("here", of visit 2; put there by the test) and reports stop 2. The report
has the old line as line 10 of 19, and the server gives `unread: failed (UnknownError)`. Killed after 8 s, the line had left the 30
and the stop was right (noword).

**Severity:** low. But the stops it hides are those of a game that stops again and again at its start, the ones most worth seeing.
**How sure:** certain (run); how often, not known.

**Fix:** the page puts its own line last, so the server can look at the last line only (`r.log.at(-1)`). A test: the line in the
tail and none at the end is no `unread`.

### Fix agent answer

Right, fixed as you say: the server reads the report's last line only (`r.log.at(-1)`, stats.mjs), and the page puts its own line
last. Test first (stopgroups.test.js): the line in the tail and another line at the end is no `unread`; a line in the tail and
one at the end gives the last one's reason.

### Reviewer verdict (28 December 2026, 660b42d7): **Fixed**

The same run in Chromium, with the real server code: the old line is still line 10 of 19 of the second report, and the server no
longer takes it (noword). With a reason of its own as the last line, that one is taken, not the old one.

## C393: the most usual way to miss the note is still not told: the note found is an older visit's

**Where:** web/lastvisit.js, `last()` / `unread()`; web/loader.js:3713.

**What goes wrong:** the note is one record, written over by each visit. When a visit could not write its own, the next one finds the
note of the visit before it. That counts as read, so `unread()` is null and the report says nothing. "none there" can come only
in a browser where no visit ever left a note. This is the case the branch is for, a normal close told as a sudden stop with
nothing in the report that says so.

**Seen:** real Chromium: visit 1 closed as usual; visit 2 played with the note's database refused, went to the background and the
whole browser was killed 0.3 s later (swiped away); visit 3 reports a sudden stop, with no line, in the row "Gone while on screen,
no crash reported".

**Severity:** low (Admin's rows only). **How sure:** certain for the case (run); how often a browser refuses the database, not known.

**Fix:** say it also when the note is not the stopped visit's: `lastStop` has `here: true` exactly when the note is its own and says
"on screen". A line such as "the last note was not read: another visit's" (and in the server's pattern) would do. The case of a
mark that was alive after its own note (review C324) has no `here` either; say there what fits, or leave it.

### Fix agent answer

Right, fixed. `takeLastStop` now compares the note with the stopped visit, and `noteGap()` (lastvisit.js) says why the note is not
its last word: "of an earlier visit" (yours), or "not kept to the end" (its own, away or closed, with the mark alive after it:
the C324 case, where a later word was lost, so a normal close may be among these too). Nothing is said where a later visit that was on
screen wrote the note, or where the mark itself says away. The same line and pattern carry both. Which stops are told is
unchanged: noteGap is only read for the line.

Not covered: a note of its own that says "here" while a later "away" could not be written. The page cannot tell that from a stop on screen.

Tests first: lastvisit.test.js, and your run as a case of lastclose-check.mjs (closed; the note refused, swiped away; the third
visit's report ends with the line). Admin's row is now "The page had no last note of how it ended", for it was read in these two.

### Reviewer verdict (28 December 2026, 660b42d7): **Fixed**

Run in Chromium: the note of an earlier visit gives "of an earlier visit", the stop's own note with the mark alive after it gives "not
kept to the end", and its own "here" gives nothing; the server puts the first two in the row of stops without a note. `gap` is set
before takeLastStop's answer and changes none of it. What the author names as not covered (a later "away" that was lost) cannot
be told from a stop on screen: accepted. lastclose-check whole 67 ok, with this run as a case of its own; the unit tests of the
three files 51 ok. Not run: early-check with the row's new words (the author's run), page-check.

## Small points (no answer needed)

- Admin's line under a report also shows for a stop "in the background" whose note was not read, while its row stays "Ended in the
  background while a cloud save was coming". Both are true.

## What can a player no longer see or do after it?

Nothing. One more line in the page's log, and in the automatic report that is sent already.

## Run here

- lastvisit, stopgroups and stats tests: 50 ok. lastclose-check.mjs whole: all ok.
- Two runs of my own in real Chromium with the real server code for the reports (C392, C393).
- Not run: early-check and page-check (the author's run and CI), Admin on screen, Safari and Firefox, a real phone.
