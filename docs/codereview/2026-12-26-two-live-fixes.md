# Two fixes for the live site: claude/false-stops-live @ 3d9540e8, claude/null-dataset-live @ 58f09b73

26 December 2026 (UTC). Base of both: the live code 2ded988b, one commit each.

**Verdict, claude/null-dataset-live: ready**, once CI's workflow Web is green on the head (queued as this was written). No finding.

**Verdict, claude/false-stops-live: ready once C581 is answered** and CI is green (queued). C581 is about how Admin counts, not about players.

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

## What can a player no longer see or do after it?

- null-dataset-live: nothing. A save that was not stored is now told where it was not.
- false-stops-live: an Android player no longer reads "Your phone closed the game while it was in the background, to free memory" a second time for one stop, nor where
  only the note knows of the background. The start waits at most 1 s for the note. The line itself still names memory as the cause: main's new words (C578, claude/error-reports-sweep) are not in this branch.

## The two joined: claude/live-pair-1226 @ a19bd639

The orchestrator's merge of the two heads. Its content is the same, file for file, as the merge I ran the checks above on. Verdict as for its parts: ready once C581 is
answered and CI is green on a19bd639 (queued).

**Different from the forms on main?** For a player, no:

- The start's block (what is told, reported and left in the cloud), `closedInBackground` and `lastclose-check.mjs` are the same line for line as on main 2ff2b223.
- `lastvisit.js` differs only in how names are cut: main takes names out before it cuts a long line, and also out of the step. The live code keeps its present way, no worse than now.
- The card is made the same way as on main; the text around it stays the live site's own (main has a newer keeper of unsaved saves).
