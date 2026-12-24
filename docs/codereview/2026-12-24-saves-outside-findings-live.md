# Review: claude/saves-outside-findings-live @ 6a6a204d

24 December 2026 (UTC), by the second reviewer. For the live site, from c15a1278; the first two commits (99fff722) are in `2026-12-24-saves-outside-findings.md`. New here: 2b89b30e (the write of Squad Hub) and 6a6a204d (uploads).

**Verdict:** not ready. C356 is still in it, and C357 is now in it too. C358 and C359 are faults that the live site has today, in the very lines this branch rewrites; C358 can put one career over another, so it should go with this.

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

## C359: A change made while the save is being written is not in the file, and nobody says so

**Where:** `web/editor.js` `writeSave`: `edited = new Set()` after the write.

**What goes wrong:** Save is pressed; a big save takes seconds and the form works meanwhile. The player changes one more value. The write ends, the count goes to nothing and the Save button goes. The last change is not in the file (61 there, 62 typed), and Close does not ask.

**Severity:** P2.

**How sure:** certain. The live site today does the same. main's `hub.js` keeps such changes apart (`since`).

**Fix:** as in `hub.js`: what is changed since the write began stays counted.

C360 (`2026-12-24-saves-outside-findings.md`), a save made during a download that finds no room, is in this branch and on the live site as well.
