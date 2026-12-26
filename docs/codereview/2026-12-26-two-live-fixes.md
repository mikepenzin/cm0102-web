# Two fixes for the live site: claude/false-stops-live @ 3d9540e8, claude/null-dataset-live @ 58f09b73

26 December 2026 (UTC). Base of both: the live code 2ded988b, one commit each.

**Verdict, claude/null-dataset-live: ready**, once CI's workflow Web is green on the head (queued as this was written). No finding.

**Verdict, claude/false-stops-live: ready at 372eb493** (C581 fixed), once CI's workflow Web is green on it (queued).

Each is right to go live by itself, and the two together: they merge without conflict, and the runs below are of the two merged.

- Read: both diffs; the live form of `lastvisit.js` against main's: they differ only in how names are cut from the mark's log lines and step, which
  the author left out on purpose. The four commits of main it is made from were reviewed there (C324, C513). The start in `loader.js`, `visit`'s callers,
  the card's buttons (heard on the document, so they work on a card made later).
- Run, the two merged: `lastclose-check.mjs`, all 25 cases ok in a real Chromium; `vault-warn-check.mjs` all ok; the unit tests of lastvisit, breadcrumb,
  notkept and server, 67 of 67. The new case of vault-warn-check with the live `loader.js` of 2ded988b: fails ("no card"), as it should.
- Not run: the whole suites (the author's), a phone, Safari and Firefox.
- Beside the preview on the same store: both write the same mark, and the same database `cm0102-lastnote` with the same words, so each reads the other's. The
  live code of now does not know the note, and nothing it reads changed.

## C581: Admin will say of the corrected live site that it "counts normal closes too"

**Where:** main's `web/stopgroups.mjs` `stopOf`: `if (!r.release) return 'old'`. The live page sends no version with a report (`web/stats.js` 145-147), and the live
server keeps none, before and after this branch.

**What goes wrong:** with this branch the live page no longer reports normal closes, but its stops still come without a version. So Admin puts each of
them under "From a version that counts normal closes too … do not read these as crashes". Real stops of the live site are then read as
closes, for as long as the live site runs this line. The README of main says the same of "a page without the last note".

**Run:** `stopOf` of main with a stop from Chrome on Windows: without a version `old`, with one `noword`.

**Severity:** P3, wrong evidence in Admin, nothing for a player. **How sure:** certain for `stopOf`.

**Fix:** let the page say that it has the note, in the stop's own log lines (the server keeps those), and have `stopOf` look for it before it says `old`. Sending the
version itself would need main's sentence in `privacy.html`, so that is the owner's to decide.

### Fix agent answer

Taken. The report of a stop has one more line, "page: the last note says: …", where the page found a note. The list in Admin keeps no log, so
the server keeps that word beside the report as `noted`; the live server needs this too, and has it in this branch. On main (claude/error-reports-sweep)
`stopOf` says `old` only without a version and without `noted`. A stop that a player's first visit after the update finds has no note, so it stays under
"counts normal closes too", which is right for it. No version is sent, and privacy.html is as it was. Tests that failed first: `lastvisit-report.test.js`
here, `stopgroups.test.js` on main; `lastclose-check` asks for the line at each stop.

### Reviewer verdict (26 December 2026, claude/false-stops-live 372eb493 and claude/error-reports-sweep 67580f27): **Fixed.**

The page tells the note's word in the stop's last log line, both servers keep `noted`, and `stopOf` says `old` only without it and without a version. The line is the last of the
report, and page and server keep the last 60 lines, so a long log does not push it out (tried with up to 200 lines). Run: 372eb493 with 58f09b73 merged in, `lastclose-check.mjs` all ok and
72 of 72 unit tests (lastvisit, stats, breadcrumb); 67580f27, 30 of 30 (stopgroups, stats). No version is sent, `privacy.html` is as it was.
Small point: the note may be of an older visit than the stop (the preview's, then a visit on the live site of now). Such a stop counts as `noted` once, at the first visit after the
update, as C375 says of versions.

## What can a player no longer see or do after it?

- null-dataset-live: nothing. A save that was not stored is now told where it was not.
- false-stops-live: an Android player no longer reads "Your phone closed the game while it was in the background, to free memory" a second time for one stop, nor where
  only the note knows of the background. The start waits at most 1 s for the note. The line itself still names memory as the cause: main's new words (C578, claude/error-reports-sweep) are not in this branch.

## The two joined: claude/live-pair-1226 @ a19bd639

The orchestrator's merge of the two heads. Its content is the same, file for file, as the merge I ran the checks above on. It does not have C581's fix (372eb493): join again before it goes live.

**Different from the forms on main?** For a player, no:

- The start's block (what is told, reported and left in the cloud), `closedInBackground` and `lastclose-check.mjs` are the same line for line as on main 2ff2b223.
- `lastvisit.js` differs only in how names are cut: main takes names out before it cuts a long line, and also out of the step. The live code keeps its present way, no worse than now.
- The card is made the same way as on main; the text around it stays the live site's own (main has a newer keeper of unsaved saves).
