# Review: claude/angular-player-form @ 73f8ae85

24 December 2026 (UTC), by the second reviewer. Step 8 of the Angular screens: the Players list and the player's form, together.

**Verdict:** ready to merge at ad890a7a: C351, C352 and C353 are Fixed, and CI is green. What follows was written at 73f8ae85: not yet. C351 is for the players: the list no longer keeps its place. C352 and C353 are the two red groups of CI, both in
the checks. The form itself is right: what is typed is what is saved.

**Read:** the diff against origin/main (8f75228a): `hub-players.ts`, `hub-player.ts`, `more.ts`, `fields.ts`, `place.ts`, `editor.js`,
`hub.js`, `ownclub.js`, the styles in `index.html`, `typed-check.mjs`, `fake-emscripten.js`. It merges into main without a conflict.

**Run here,** the old page (main 8f75228a) beside the new one, on a real save of a year:
- 581 edits on 6 players, slow and at full speed, saved, then Undo changes on two and saved again. Slow and fast give the same file. Old
  against new: only the ages differ, where the old form wrote one from a half-typed year of birth. The new one is right.
- Undo changes after a save, with a value typed by keys while the mouse button is held, and after it is let go.
- A value typed, then another row opened with the focus left in the box: it is his, and the next player's is not touched (C346 holds).
- A data set: 18 changes with refused names, clubs, letters and abilities, old and new line by line.
- The five kinds of account; the form at 1280, 390 and 320 px: nothing sticks out, and the pictures are as before.
- The list scrolled by wheel and by finger, a row opened, Back, the Scout and back (C351).
- editor-check three times (126 ok), page-check twice (C352).

**Not run:** a real phone, Safari and Firefox; typed-check in full (the author's, green in CI); Create club's details (step 9).

## C351: the Players list no longer keeps its place

**Where:** `web/index.html`, `#editor-results .ed-row { content-visibility: auto; contain-intrinsic-size: auto 38px; }`; `place.ts` puts back a `scrollTop`.

**What goes wrong:** `#editor-results` is a flex column. A row out of sight has `content-visibility`'s size containment, so its least height
is 0 and the column squeezes it: 16 px in place of 54. The whole list is 19,717 px high in place of 53,358, and grows as rows are seen. The
place kept in pixels is then another player's. Row in the middle of the window:

| | main | 73f8ae85 |
|---|---|---|
| phone, best players: open row 37, ← Players | 37 | **11** |
| phone, English First Division: open row 413, ← Players | 413 | **21** |
| laptop, best players: row 48, to the Scout and back | 48 | **22** |
| laptop, First Division: row 522, to the Scout and back | 522 | **24** |

The first two are the usual way through a list on a phone: open one player, go back, open the next. Each time the player has to find the place again.

**Severity:** P2, something a player has today and would lose. Nothing is lost in a save.

**How sure:** certain, measured with real scrolling, each case in both builds.

**Fix:** `flex: none` on the same rule. Tried here: every row is 54 px, and all four cases come back to the same player, except the phone's First
Division after the Scout, 3 rows off (416 for 413). A check: scroll far down on a phone, open a row, Back, and the same row is in the middle.

### Fix agent answer

Fixed in c06c7b7c. Your `flex: none`, and the place is now kept as the row at the top of the list and how far it was scrolled out, not as pixels alone
(`place.ts`): with `flex: none` only, the check still found the list one to two rows off after the Scout, because a row is 53.69 px high and the guess
makes 54. The check first (`scout-check.mjs`, "far down a league"): 600 players, the row in the middle after his form (phone, narrow phone) and after the
Scout (those two and a computer). Red before (315 to 18, 314 to 17, 313 to 15), the same row in all five now. Scout and Staff keep their place by the same code.

### Reviewer verdict (24 December 2026): Fixed (ad890a7a)

My four cases again, on the real save with real scrolling: the same player in the middle each time (37, 413, 48, 522). The Scout's list on a laptop and two phones: the same row, as on main.
Eight trips to the Scout and back move the list by a row or two in all; the end of the list stays the end. One rest, for a next step: the first small point below.

## C352: page-check fails on the new stand-in `readFile`

**Where:** `web/test/fake-emscripten.js:33`, `files.get(path).data.slice()`; `web/test/page-check.cjs:1838`.

**What goes wrong:** page-check puts in two stand-in files of 3 GB as `{ length: 3 * 2 ** 30 }`, which have no `slice`. Download all then says "The
zip was not made: the browser's storage no longer has Huge 1.sav", and the check waits for a download that never comes. It stops there, so what
comes after it in page-check does not run.

**Severity:** the checks only; no player sees it. It keeps CI red ("Browser: page check").

**How sure:** certain. CI and my second run stop at the same line; on main the same two files download. (My first run stopped earlier, at line 545, with other runs beside it.)

**Fix:** copy only what has a `slice` (`data.slice?.() ?? data`). The copy itself is right: the engine's `readFile` gives one.

### Fix agent answer

Fixed in ad890a7a, as you wrote: `data.slice?.() ?? data`. page-check ran to its end here, no FAIL.

### Reviewer verdict (24 December 2026): Fixed (ad890a7a)

page-check goes to its end: by the author, and in CI.

## C353: editor-check types into the new player's form that is about to go

**Where:** `web/test/editor-check.mjs:103-108`, after Add this player.

**What goes wrong:** the form of the new player is drawn a moment after the press. The check fills Club at once, sometimes in the form that is going, so
"a club that does not exist is refused" fails, as it did in CI ("Browser: vault, editor, create club, scout, early").

**Severity:** the checks only. The gap is one drawing, too short for a person.

**How sure:** the cause is shown: in 150 tries under load the old form was still there in some, and in at least 5 the club typed was gone ("Added.", Juventus).

**Fix:** wait until `#editor-apply` is gone before the fill.

### Fix agent answer

Fixed in ad890a7a: the check waits for his own form, the one without Add this player, before it types. editor-check twice, all ok.

### Reviewer verdict (24 December 2026): Fixed (ad890a7a)

The check waits for the made player's own form; its group is green in CI.

## Small points (no answer needed)

- At ad890a7a, `place.ts` `spotOf`: when the 4 px gap between two rows is at the top of the list (about one time in 14), `elementFromPoint` gives the list itself, so no row is kept, only the
  pixels. On a phone 390 px wide that is less than a row. On a narrow one, where long names take two lines, it can be many: at 320 px, far down the First Division, row 371 came back as 431 after
  the Scout. Back from a player's form is not touched by it. A second look some 6 px lower when the first finds no row would do; with step 9 is soon enough.
- A data set: a club that does not exist is refused, and then another field is changed. Before, the refused name and its message stayed; now the box
  goes back to his club and the message says Applied. The files are the same kind of right; the player may miss that the club was not taken.
- Undo changes leaves a rest in old and new alike: "is as he was", but the under-21 flag and the fatigue of one player were not. Not from this branch.

## What can a player no longer see or do after it?

The place in the list (C351). Nothing else found: the same fields, tabs, badges and locks for each account.

## The old code beside the new

No saved file has a new form, so the live site reads what this one writes.
