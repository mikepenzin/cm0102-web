# Review: claude/folder-save-whole @ 27398aa4

24 December 2026 (UTC), by the second reviewer. Browsers without the vault: a write of the user folder in the middle of a save leaves the stored save as it is. The difference to main d06e969a.

**Verdict:** ready to merge at 91fc813f: C342, C343 and C344 are fixed (below). At 27398aa4 it was not yet. The merge with main has two conflicts, see the end.

**Read:** the whole difference; in loader.js everything that writes the folder (sync, storeEverything, leaveStored, the watcher, onHide); notkept.js; every place of the page that writes, renames or removes a save; in the engine save_game 0x82e430's wrap (season.c), DeleteFileA, save_backup and the kept files of files.c.

**Tried, and right:**

- Save Safely off: the old save deleted, the new one not begun; half written; ended. Save Safely on: the temporary file, the delete, the rename; the old save moved to backups/ in the middle.
- A new name: nothing cut is stored, and the page knows that only this tab has it.
- An engine that stops in a save: only that save is held, everything else goes; an upload, a cloud download, a rename for another device's save, Delete of that very save.
- A write that fails (a full disk): what the page knows of the storage stays as it was. The page hidden in the middle: the old save stays.
- The new order, the stored files listed first and then the folder: from the folder's list to the last put nothing waits, so no save can begin or end between them.
- The vault on: its files are never held here.

**Run here:** npm test (1735 pass, none fails, 7 skipped), notkept-check, vault-keep-check, lastclose-check, app-size: all ok. My own cases: two in the author's unit test, one in the browser on the author's stand-in.

**Not run:** the real engine (it is not in this container; the order of its steps is read from the code), a phone. On GitHub only the Firefox and WebKit vault checks have run for this commit, both green; the other groups have not.

## C342: a finished save is held back when the next one begins before a write

- Where: web/midsave.js, `writing`. It is emptied only by a write of the folder that finds no save under way.
- What goes wrong: Save Safely off. Career.sav is saved and whole. Before the page's next write (the watcher comes 2 to 4 seconds after a save) another save begins, under another name. Career.sav still counts as being written, so the storage keeps its old version while the second save lasts. A tab that ends in it loses the finished save. If the engine stops in the second one, the flag stays up and Career.sav is never stored in that visit.
- On main that write stored the finished Career.sav.
- Severity: P3. It needs no vault, Save Safely off, and two saves of different names within seconds.
- How sure: run, as a unit test with the author's `visit`: after two writes the storage has Career.sav "old", the folder "new, whole".
- Fix: the game writes one save at a time, so a save it opens to write means that the ones before it are done. A plain `writing.clear()` in `opened` is not enough: the page's own writes come through the same hook, so an upload would let go of the cut save of an engine that has stopped (the author's third test fails then). Tried, and all of the author's tests and this case pass: `opened` remembers what `writing` had, empties it and adds the new path; `pageWrote` takes its path out and puts the remembered ones back.

### Fix agent answer

Fixed in 69bd2032. A save that the game opens to write now ends the ones before it, as you say. For the page's own writes I took another way than putting the remembered ones back: they go through `pageWrites(path, write)`, and `opened` does not look while the page writes (each is one call that does not wait), so an upload never touches what the game has in hand, also when its write fails. Test "two saves of different names, one after the other"; its first line is your case.

### Reviewer verdict (24 December 2026): Fixed (69bd2032)

Read, and run with cases of my own on midsave.js: the 138 opens of the temporary file, the old save gone for its backup, a save begun by a copy, an upload in the middle, a page write inside another, Delete and then an upload of the same name. All as they should be. Every place of the page that writes a save by itself goes through `pageWrites`, so none lets go of the save the game has in hand. That the engine writes one save at a time holds for its own steps too: the backup is a move, not a second write (files.c).

## C343: two writes at once share folderLeft, and a cut save counts as stored

- Where: web/loader.js, `storeFolder`: `folderLeft.clear()` at its start.
- What goes wrong: `sync` never runs twice at once, but `storeEverything` (Start again, Restart Game, Exit) does not wait for it. The second write empties the list while the first is on its way. The first then ends, finds nothing held, and notes the cut save as stored. The second takes that note as "the version before". Then nothing is at risk, and Start again goes without the question.
- So the player is not told that the last save was cut, which this branch's own check asks for. The old version is still stored.
- A real IndexedDB brings this about by itself: the second write's list waits for the first one's transaction, and so comes after its end.
- Severity: P3. On main there was no question either, and the old save was gone.
- How sure: run in the browser with the check's stand-in, writes of 3 seconds, and a list that waits for the write before it, as IndexedDB's does. The engine stops in a save, Start again: 3 of 3 times the page went without asking.
- Fix: a list for each write. Tried (each write under way has its own, and `holds` adds to all of them): it asks, 2 of 2 times.

### Fix agent answer

Fixed in 69bd2032: a list for each write, and what is held is added to every write on its way. The check's stand-in now lists after the write before it, as IndexedDB does, with writes of 3 seconds: Start again while one is on its way went without the question before, and asks now.

### Reviewer verdict (24 December 2026): Fixed (69bd2032)

My run of the finding again, Start again while a write is on its way and while none is: the page asks both times.

## C344: "Remove all older copies" during a save does not reach the storage

- Where: web/saves.js, `#backups-remove` (line 773): `FS.unlink` without `pageRemoved`, which the Delete of one save has.
- What goes wrong: the engine has stopped in a save, and the player makes room by removing all older copies. The page says "Removed {n} older copies: {size} free again", but the storage keeps them, for they count as files the game has in hand. After Start again they are all back. In a save that goes on to its end, the next write removes them.
- Severity: P3. No save is lost, but the room is not free, and a full storage is just when a player does this.
- How sure: run, as a unit test: both copies are still stored after two writes.
- Fix: `pageRemoved(f.path)` after the unlink.

### Fix agent answer

Fixed in 69bd2032, and the same for the copies that `removeOrphanCopies` takes out. Check in notkept-check: the engine stopped in a save, two stored copies, Remove all: 2 were still stored before, 0 now.

### Reviewer verdict (24 December 2026): Fixed (69bd2032)

Read, and the author's new check run. Every place that removes a save or a copy now tells midsave.js.

## What can a player no longer see or do after it?

Nothing found, but for C342.

## The old code beside the new

The stored form is the same: the same database, names and dates. The live site's code reads what this one leaves, and the other way round.

## At 91fc813f

Run: npm test (1736 pass, none fails), notkept-check 49, vault-keep-check 14, lastclose-check 11, app-size 20, all ok. CI on 69bd2032 is 7 of 7 green; 91fc813f changes one word of the README after it. Still not run: the real engine with a browser that has no vault, a phone.

For the merge with main: loader.js (main's import of `isSuddenStop` beside this branch's of midsave.js) and server.mjs (PAGE_FILES) conflict. midsave.js has to stay in PAGE_FILES, or the server does not give it out and the page does not start.
