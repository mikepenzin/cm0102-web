# Review: claude/hub-early-with-create @ 974e3bf6

24 December 2026 (UTC), by the second reviewer. Against 02f46ea4 (the orchestrator's join); it takes the place of claude/hub-early-screens and claude/hub-small-points.

**Verdict: ready to merge.** No finding that needs an answer; one small point is worth a line of code.

**Read:** the whole diff: appscreens.js (open, end, failed, ahead), editor.js (open, nameBeside, drawEmpty, opening), loader.js (hubStartAhead, hubStartWhenQuiet), ui.js, index.html, README; web/app/src/main.ts openScreen; the German and Spanish texts.

**Run here:** app-check, editor-check, early-check: all ok; hub-look-check in Spanish, German and Portuguese: all ok, pictures looked at; appscreens and i18n unit tests: 42 pass, 0 fail. typed-check: 23 lines ok and none failed, then stopped by my time limit; oldbrowsers-check needs a package this machine has not: both are green in CI on this head, as are all its 9 jobs. Own scenes, Chromium, the screens' files held back at the server:

- Squad Hub pressed, Escape while it is still unseen, pressed again: unseen at 30 ms, seen by 180 ms, with the files still held. Closed, then the files come: it stays closed, `opening` and aria-busy are gone. The next opening shows its start.
- The start still on its way, the window closed, a save opened from Saved games: its line, then its players; the start does not come over them, no error.
- A double press on the button: the window is open with its start.
- The head on an iPhone 15 and at 320, 360, 390, 393, 600 and 844 wide, a long and a short name, three languages, turned and back: nothing cut, `one-line` settles.

**Not run:** Firefox and Safari by hand, a real phone, the real engine beside the early fetch.

The three places the author named:

- `opening`: its animation ends by itself after 0.1 s, so the window is seen whatever becomes of the class. A class left by an earlier opening does no harm.
- `busy`: a load, a new game, a store, a hidden page and a screen on its way all put it off, and each sets the count back to 0. A match does not put it off; the files are small and come at an idle moment.
- The `.ed-form:empty` rules: a browser without `:has()` drops the first one only, and says the words as before.
- ahead(): an opening always ends drawn, failed or taken away before `over` settles, so the wait cannot spin.

## Small points (no answer needed)

- On a phone, each opening of a save makes the browser report "ResizeObserver loop completed with undelivered notifications." once: nameBeside changes the head inside its own ResizeObserver. The page's error listener writes it to the engine log as an error of the page. Nothing is seen on the screen, and 02f46ea4 has none. Calling nameBeside in a requestAnimationFrame ends it.
- The shared ring is copied from claude/no-visible-loading-2, which is not reviewed yet: a change there has to come here too.
- If the two run at once on one place (a second opening while the first is on its way), the first takes the page's line away with it; the ring then stands there.

## What can a player no longer see or do after it?

- Beside Staff and Clubs without Membership, "Pick a player from the list to change him" is no longer said: there is no list there. With a list, Staff and Clubs now have words of their own.
- "Opening the saved game…" comes after 0.3 s, in the middle, instead of at once; Squad Hub's window up to 0.1 s later.
- Nothing else: every tab, button and field is still there.

## The old code beside the new

It writes one key, `cm0102-hub-used`, in localStorage, which the old code does not read. Saves, data sets and the sync are not touched.

## Second look, claude/hub-early-check-fix @ d7091df4: ready (its CI has ended green)

What came after 974e3bf6: the merge f14dab44 (claude/nifty-mendel-llnd8p c2ac95d4 taken in) and four commits, 963f3bdf (a save opens faster), 6ada9d95 (the small point on the ResizeObserver), 3db34c6d and d7091df4 (checks). No new finding.

**Read:** the merge against the one git makes by itself: hub.js's imports and hub.test.js only, both sides kept. The four commits whole. Every use of the three name tables in web/: none is left that reads them as arrays. decodeRuns: the array is always a new one, so a run of zeros can be passed over. writeManagerName: the old name is read before anything is written; the row and the kept name are changed together; a name not asked for yet comes from the bytes as they are then.

**Run here:** savedit.js, career.js and shortlist.js of f14dab44 and of d7091df4 side by side:

- decodeRuns on 60,000 random and cut streams: the same bytes, the same count, the same errors.
- Six careers made by the native game (English, French, Spanish and Portuguese, 16 to 32 MB): every member, the players, the staff, all names of the three tables, the human manager renamed four times (with letters beyond a to z, and back) with the file after each, some players changed, the written file and that file opened again: all the same. The names of every staff row as Season review reads them: the same in the one career old enough to have one. Opening and listing the players: 137 to 198 ms before, 47 to 74 ms now (node, this machine).
- The scenes of the ResizeObserver on two phones and a laptop: no error any more, the head as before.
- editor-check (132), unavailable-check (42), hub-look-check in English and French (31): none failing. 151 unit tests of the modules touched, none failing.

**Not run:** Safari, a real phone, a save with several human managers. At 15:40 UTC CI on this head had its unit tests, Angular and one browser group green and the other browser groups running.

**What can a player no longer see or do?** Nothing. **The old code beside the new:** the written files are byte for byte the same.

## Third look, claude/names-managers-test @ 2867231e: ready

One test in web/test/savedit.test.js on top of d7091df4, for the case named above as not run: a save of three human managers, names with accents, an apostrophe and "&". No finding. No code of the site changes, so nothing changes for a player.

**Run here:** savedit.test.js: 24 pass, none failing. The new test against four faults put into a copy of savedit.js (the new name not kept, a name cut short, the wrong row kept, the wrong row written): it fails at each.

**Told by the author, not run again here:** three careers of 2 to 3 managers, old code against new, the written files the same, and the engine playing on with them.

CI on d7091df4 has ended: all nine green. On 2867231e there was no CI run at 16:02 UTC.
