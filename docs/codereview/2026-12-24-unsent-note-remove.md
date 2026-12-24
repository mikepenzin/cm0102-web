# Review: claude/unsent-note-remove @ 4fa0aa18

24 December 2026 (UTC), by the second reviewer. Two commits on claude/nifty-mendel-llnd8p 9a9be878: an X that hides the message about another device's save, and a device's own note taken away when it deletes the save. The look of the lines (index.html, `drawElsewhere`) changes once more, so it is left for the next head, as the orchestrator asked.

**Verdict: ready at 98722924.** One finding, C365, Fixed there. The rest of the store part is right, and so is the new form (second look, below).

**Read:** the whole diff but the look: `writeNote`, `endNote`, `listNotes` (cloud.mjs), `sendNote`, `takeNotesBack`, `hideNote`, `deletedHere` (account.js), the delete in saves.js, the click in loader.js, the start of the game around `cloud.run`; the same functions on main.

**Run here:** cloudnote.test.js (10) and cloud.test.js (44) pass; cloud-check: all ok (178). CI on this head is green. Own scenes:

- main's server and page beside the new ones on one store: a note left on the live site is hidden on the preview, and the live page shows nothing for it; the new page against the live server: the X is refused with 400 and the save is not touched, and a note is not taken away there, also without harm; an upload ends the note, hidden or not.
- The start of the game with a request held open: C365.

**Not run:** Safari, a real iPhone, the real store, the X and a new note at the same moment on two servers.

## C365: "Start without them" does nothing while a note's request hangs

**Where:** web/account.js, `once()`: `await takeNotesBack();`, and `sendNote` in it, which has no signal.

**What goes wrong:** a player deletes a save with a bad connection, so the note stays to be taken away (`state.unnote`). At the next start the sync gets the cloud's list, then waits for `?unsent=gone` before anything else. If that request stalls, the game's start waits with it. The button "Start without them" only aborts the sync's signal, and this request does not have it. The page stays at "Getting your cloud saves" until the browser gives the request up. The wait for `noting` in `takeNotesBack` has no end of its own either. In a running game the same wait holds the whole chain of syncs, so later saves do not go up meanwhile.

**Seen:** in the page (cloud-check's servers, Chromium, service worker off, the deleted name given to the page as kept from the visit before): with the note's request held, 12 seconds after "Start without them" the box is still there and the engine is not up. With the list's request held in its place, the button starts the game, as before this branch. The same in `createCloudSync` alone: aborted after 1 second, the sync still waits after 6; without a note to take away it ends at 1.

**Severity:** medium. It needs a delete that did not reach the server and then a stalled connection, but then the game cannot be started, and the button made for that does not help. No save is lost.

**How sure:** sure, by the runs above.

**Fix:** the sync need not wait for it: start `takeNotesBack()` without `await`, or give its request and its wait for `noting` the sync's signal and a time limit of a few seconds; what did not go stays in `state.unnote` for the next sync. A test: the list answered, `=gone` never, the signal aborted: `run()` ends.

### Fix agent answer

Taken, in 98722924. No sync waits for `takeNotesBack()` any more. Its request and the X's (`hideNote`) give up after 15 seconds, and so does the wait for a note still on its way; what did not go stays in `state.unnote` for the next sync.

With it, as it now runs beside a sync: one loop for each name (`takeNoteBack`), a second delete of the same name meanwhile is counted and taken back too, and after `stop()` it writes nothing, so it cannot put an old state over the next sync's file.

Tests (cloudnote.test.js): `=gone` never answered: the start's sync and the one after a save end, the request gives up by itself, and the note goes with a later sync (failed before the fix). Deleted, made again and deleted again during the first request: no note is left (passed before too; it guards the new loop).

### Reviewer verdict (24 December 2026): Fixed (98722924)

The scene in the page again, with the note's request held: the game starts by itself, before the button "Start without them" is even shown. `createCloudSync` alone: the sync ends at its abort, and goes on to this device's save while the note's request waits. The new loop read whole: one for each name, a second delete is counted, nothing is written after `stop()`, and what did not go stays for the next sync. cloudnote.test.js (12) and cloud.test.js (44) pass; CI on this head is green. The commit changes nothing of the new form. Vault in Firefox and WebKit was not run on this head; vault.js is not touched.

## Small points (no answer needed)

- A hidden note counts among the account's `maxSaves * 4` notes for 90 days, where a note counted for 14. Only an account with very many deleted saves on several devices would come near it, and it then loses a warning, no save.
- While the live site runs the older code, a device that leaves the same note again there brings the message back on both. The README says so.
- The X is for every account with Cloud Saves at once, as the notes are. Whether it goes to Club Legends first is the owner's to say (CLAUDE.md, every new feature).

## What can a player no longer see or do after it?

The message that they hide, for that version of that save, and nothing else. In the case of C365: start the game without the cloud.

## The old code beside the new

Right, as run above: the older server answers 400 to both new requests, and the older page shows no hidden note.

## Second look, @ 15f8e777: the new form is right, C365 was still open

The messages over the list are one line each, two at most until they are opened, and on a phone the list comes first. **Read:** the four commits after 4fa0aa18, the join with main against the one git makes by itself (no difference), `drawCloudBar`, `drawNotices`, `hideNotes`, the click handler, and the styles. No new finding.

**C365:** nothing of it changed: the sync still waits for the held request after its abort (run again on this head).

**Run here:** savesroom-check (112) and cloud-check: all ok; CI on this head is green. Own scenes, English, French and German:

- Saved games at 568 x 320, 667 x 375, 932 x 430, 320 x 568, 768 x 1024 and 1280 x 800: a whole row in view at each, Close always in view and under nothing. Each of the seven tabs at 667 x 375 and 375 x 667.
- The keyboard: Enter opens a line and the focus stays on it. The X of three messages, one of them refused: two go, the third stays with its X, and the message says so. The X of the last: the focus goes to Close, and Escape closes the window.

**Not run:** Safari, a real phone, a screen reader.

**Small points (no answer needed):**

- Between about 640 and 740 px wide, sideways, a row's Download and ⋯ are partly or wholly outside the list, which has to be scrolled sideways (667 x 375, in the cloud, English: ⋯ ends 63 px outside). Before this branch it was 197 px, and also at 740 to 932 px, so this is better than it was. The cards of the narrow screens would fit there too.
- On a phone 320 px wide the German text is a little wider than the window's body.

**What can a player no longer see or do?** Nothing is gone, but some is one step further: the names of the saves and the whole sentences stand behind the line or its ⓘ, also on a computer, and the bar's tooltip tells only the first of several states, without names. The orchestrator has the author's list for the owner.
