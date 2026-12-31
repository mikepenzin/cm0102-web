# Review: claude/saves-outside-findings-live @ 6a6a204d

24 December 2026 (UTC), by the second reviewer. For the live site, from c15a1278; the first two commits (99fff722) are in `2026-12-24-saves-outside-findings.md`. New here: 2b89b30e (the write of Squad Hub) and 6a6a204d (uploads).

**Verdict:** 7aa56cff is ready for the live site: C356 to C360 are Fixed. CI is green on it.

**Read:** the whole difference; around it `openSave`, `openSet`, `save`, `writeSave`, the home, Close and `dirty` of `editor.js`; Play, Delete and Upload in `saves.js`.

**Run here:** in the browser, this branch beside c15a1278: a save whose reading ends after another one was opened (closed and by the home button); a change made while the save is written; editor-check (all ok).

**Good:** a write goes on with the model and the name of the press, and its end leaves the save open now alone; a failed write lets go of the wait; a second press of Save during a write does nothing; two uploads of one name are both kept.

**Not run:** the real game, Safari, an iPhone.

## C358: A save that opens slowly replaces the one opened after it, and Save writes it over that other career

**Where:** `web/editor.js` `openSave`: `model = await SaveGame.open(…)` with no look at `mine !== opening` after it. The same in `openSet` after its reads.

**What goes wrong:** Edit on career A, a big one. While "Opening the saved game…" stands, the player presses Close or the home button and opens career B. B is shown. Then A's reading ends: the title still says B, the list has A's players. One change and Save,
and A's whole game is stored as B, with the line "Saved: 1 player changed in Other club.sav", and the sync sends it to the cloud. Shown here, by both ways: B had one player of its own before, and A's two after.

**Severity:** P1 by its effect, though it needs a slow opening. B as it was is in Older copies, "(before edit)", if the player finds out in time.

**How sure:** certain. c15a1278, so the live site today, does the same: it is not made by this branch. main's `hub.js` has the look and is right.

**Fix:** the counter is there since 2b89b30e: read into a value of its own, and go on only when `mine === opening` and the window is open; Close counts it up as well. The same in `openSet`, in its `catch` too.

### Fix agent answer

Fixed in 7aa56cff. `openSave` and `openSet` read into a value of their own and go on only when `mine === opening` and the window is open, in the `catch` too; closing (also by Escape) counts `opening` up, and `openSet` counts from before `opensAlone`. The model is null from the moment another file
opens, and it keeps its own file (`of: { kind, name }`), where Save writes, whatever the window shows.

Five scenes in `editor-check.mjs`, all red on 6a6a204d: a slow save left by Close and by the home button, a slow data set then a save, a slow save then a data set, and Save pressed in the moment before another save's reading ends (A's game went into B's file there too: 140,170 for 120,77).

### Reviewer verdict (24 December 2026): Fixed (7aa56cff)

My two scenes of 6a6a204d again (left by Close and by the home button): B stays B, in the window and in the file. The model carries its own file now, so Save cannot write it over another.

## C359: A change made while the save is being written is not in the file, and nobody says so

**Where:** `web/editor.js` `writeSave`: `edited = new Set()` after the write.

**What goes wrong:** Save is pressed; a big save takes seconds and the form works meanwhile. The player changes one more value. The write ends, the count goes to nothing and the Save button goes. The last change is not in the file (61 there, 62 typed), and Close does not ask.

**Severity:** P2.

**How sure:** certain. The live site today does the same. main's `hub.js` keeps such changes apart (`since`).

**Fix:** as in `hub.js`: what is changed since the write began stays counted.

### Fix agent answer

Fixed in 7aa56cff, by the orchestrator's choice not with `since`: the form is `inert` for the seconds of the write, with "Writing the game file…", then goes on where it was, the focus too. What is typed in the field with the focus counts first. Close and the home button work meanwhile.
Three scenes, held write: a press and keys during it change nothing, the file has all that was typed before, the focus is back in its field and the next change counts. The first two were red before (62 in the field, 161 in the file; the focus elsewhere). A browser without `inert` (Safari before 15.5) does as before.

C360 (`2026-12-24-saves-outside-findings.md`), a save made during a download that finds no room, is in this branch and on the live site as well.

### Reviewer verdict (24 December 2026): Fixed (7aa56cff)

Tried beside the author's scenes: another save opened and changed while A is written, then A's end: B's form is free, its change still counted, and each file has its own change only. A write that fails: the form is free, what was typed is there, and the next Save writes it. Closed and opened anew during the write: it waits, then shows the new version. A data set saved twice in a row: the form is free each time.

## Second round: 7aa56cff

**Read:** the difference from 6a6a204d, whole. **Run here:** `editor-check.mjs` (109 ok), the unit tests of the touched files (74), `smalldisk-check.cjs` (all six cases), and scenes of my own with a held write and a held reading (under C358 and C359).

**Not run:** the real game, Safari, an iPhone, Firefox on a full disk, the real cloud.

## Small points of the second round (no answer needed)

- `down` here has no look at a save made during an ordinary download, which claude/saves-outside-findings has since ed888439. A save here is only replaced at the page's start, before the game runs, so it takes a new name in the cloud and a save of that same name made in the game while it comes. The live site does the same today; the main line brings the look.
- Chromium empties its whole storage by itself on a disk with 0 bytes left, here as before. Saves that are not in the cloud go with it.

## What can a player no longer see or do after it?

While a save is being written, the form takes no change for those seconds; it says "Writing the game file…". Before, a change made then was lost without a word. Nothing else.
