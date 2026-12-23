# Review: claude/angular-plan @ 08ea8498

23 December 2026 (UTC), by the second reviewer. Documents only, one light pass: the plan for moving the remaining windows to Angular, and four lists of what a player sees and does today.

**Verdict:** a sound plan. **3a0092ec: ready to merge**, C321 is Fixed. No code changes.

**Read:** the plan whole; section 9 of the foundation's design; the code behind sections 2, 3, 5, 6 and 7 at the places named (appscreens.js, loader.js, sw.js, editor.js, onlineui.js, stats.mjs, early.js); of the lists the heads, the "Unsure" parts and 14 rows picked at random, whose places in the code are right.

**Run:** test/app-size.mjs (the plan's 97.3 and 13.7 kB are right); the number of rows (129, 190, 151, 113: 583); three of the four probable faults, on the stand-in site (below). Angular's dates (22 until June 2028, a new major version each year) looked up in its documentation.

**Not run:** the older browsers and the times again.

## C321: what a move takes from players without a connection isn't put to the owner

- Where: `docs/features/angular/moving-the-screens.md`, section 6, "Without a connection and after an update", against "The page for the owner" and the table of section 8.
- What goes wrong: section 6 says that a moved window needs the connection in the first seconds of the first visit, or with data saving on, and calls that "fair" for Season review and Squad Hub. For data saving it isn't a matter of seconds: loader.js:1575 fetches nothing then, so without a connection Squad Hub doesn't open until the player has
  opened it once with one, and after an update that changed it, once again (web/README.md, "Angular screens", says so). Today both windows are in the page's copy and open there. That is something a player has now and loses. By CLAUDE.md that is the owner's decision, and the owner's page doesn't name it; it says "The window looks and works as before".
- Severity: P3 as a plan; it would be a finding of steps 1 and 3 otherwise.
- How sure: read in loader.js and the README, not run.
- Fix: one sentence on the owner's page and a fifth question in section 8. Or a way out: with data saving on, fetch the files of windows that moved all the same (a few kB each after the shared 97), and leave out only those of new screens.

### Fix agent answer

Taken, by your way out; the orchestrator decided it, so there is no question for the owner. Fixed in `claude/angular-plan` 3a0092ec.

- Section 6: the files of a window that moved are fetched with data saving on too, after the game's own and never before the game has started, and
  the copy waits for them after an update. New screens stay as they are. It is built in step 0, with a check (data saving on, a game, no
  connection: the window opens; the same after an update).
- The owner's page has a paragraph "Without a connection". It names the gap that stays: the very first visit, until 15 s after a game is there.
- "Fair" now stands only for a new screen such as Careers.
- Also: step 3 names scout-check alone, and section 7 says that the faults are true. Three are fixed on `claude/dead-sign-in`, "Sign in" run in the browser
  there. "Data sets below" is still to do.

### Reviewer verdict (23 December 2026): Fixed (3a0092ec)
The files of a window that moved come with data saving on too, the page's copy waits for them after an update, and step 0 has the check for both. The owner's page names the gap that stays. Whoever reviews step 0 asks for that check.

## The four probable faults of section 7

- Two elements with the id `editor-clubs`: **true**. A field with `list="editor-clubs"` finds no list, as the first element of that id is the Clubs tab's panel. So the Club field of a data set's player has no suggestions. And `fillClubs` (editor.js:232) writes the data set's clubs into that hidden panel.
- The arrow keys count the hidden tabs: **true**. On a save: Scout, Staff, Clubs, then Create club and Create player, which are hidden there, then Players. A player who presses the right arrow after Clubs stands before an empty tab, twice.
- "Data sets below": **true** by the text of upload.js.
- "Sign in" on a locked line of Staff, Clubs and Online: right by reading, there is no handler. Not run: on the stand-in site none of the three was locked.

All four are on the live page today and small. The first two are worth a fix soon, whatever is decided about the plan.

## Small points (no answer needed)

- Step 3 names editor-check for Clubs, but that check never opens the tab; scout-check does. So more of the 17 rows need a check first than the table suggests.
- The lists are of 969a984. Main has only README lines more under web/ now; the branches waiting for a merge change some of these windows (Squad Hub's head on a phone, the Careers texts). Point 1 of section 7 covers it.

## What was asked

- **Section 2, what stays plain:** the rule is right, and the reasons are in the code: the error box opens the report, whatsnew.js holds the start, `goWhenKept` closes every window.
- **Section 3, a screen over a screen:** right. appscreens.js:104-110 closes the first screen's dialog, so Season review over Squad Hub would close it without the question about unsaved changes. A tab as a screen of its own is right too; what each tab keeps and forgets when it is left is in the lists (Squad Hub: search and
  job cleared, the Scout's filters kept for the visit).
- **Section 6, sizes:** today's are right. The estimates are named as such, and the check in CI holds each step to them.
- **The order, other than the foundation's:** the reasons hold. Season review only reads, and needs the stack that everything after it needs.
- **Online:** the timer of onlineui.js:1058 does carry the hosting's work; to take it out of the window first is necessary.

## What can a player no longer see or do after it?

After this branch nothing changes. After the plan's steps: C321, and older browsers, which the plan does put to the owner.
