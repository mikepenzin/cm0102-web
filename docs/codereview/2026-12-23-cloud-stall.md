# claude/cloud-stall 1915c8bb: another device's save written over unseen

Reviewed: 1915c8bb against origin/main 180824af (0 behind). web/cloud.mjs, web/test/cloudrace.test.js, docs/investigations/cloud-save-race.md.

**The cause and the fix are right.** The old code loses the save at the steps the investigation names; the new code does not, on one server.

## C419: an upload that stands still holds up every later one of the same file, for up to 5 minutes

- Where: web/cloud.mjs, `inTurn(key, () => storeSet(...))` and `inTurn(..., step)` for `?direct=done`, of saves and data sets. The turn is taken before the request's body is read (`readBody` is inside).
- Case: a phone loses its connection in the middle of a data set that goes through the server (up to 48 MB). Its page, or another device, sends the same data set again. That waits behind the dead upload.
- Shown: a data set's PUT stopped after 1,000 bytes; the same data set sent again had no answer after 300 s (Node's `requestTimeout`, 5 minutes, ends the dead one). Also with a save: a `?direct=done` whose body stops, and the next upload of that save still waiting after 8 s. A connection that breaks off properly lets go at once (12 ms).
- What it costs: a wait, no lost file. Before this change the second upload did not wait. Saves are hardly touched: a save through the server is read before the turn, and the body of `done` is about a hundred bytes. The waiting data sets also count in the memory for uploads (160 MB together).
- Severity: P3.
- Fix: read the body first, then take the turn, as `putSave` does with `spool`. A test with a body that stops.

## What was asked, and what was found

- **No version written over without its "(other device)" copy.** On one server: yes. My own race at the level of the requests, for saves and data sets, with A and B each direct or through the server (8 pairs, B at every store request of A): exactly one gets 200, the other 409, the store has the winner's file, and the winner is told its own version. So the data sets are covered too, though the branch has no test for them.
- **One rule of the page is not changed by this:** when a save was changed on both devices and the one here has the later time, it goes up over the cloud's with no "(other device)" copy (web/account.js planSync, "the save here is the newer"). That is the page's rule on purpose, on the live site too; only the store's snapshots have the other then.
- **The turns do not stand still when the store does.** A proxy before the store held, in turn: the check, the read of the upload (before and in the middle of the body), the copy (before and in the middle), the delete, the list of notes. Each time the first upload ended with an error or its answer, and the second went on. Each store request has 3 tries of 30 s, so one that hangs costs the next upload about 92 s. An error lets go at once. The list of turns is emptied when the last one ends.
- **Old pages with the new server:** the answers have the same fields; the page's files are not changed.
- **The preview's new server beside the live site's old one:** not worse than today, and not fixed by the preview alone. Lost with both old: at 3 steps (after the check, the copy, the delete). A page on the old server: the same 3. A page on the new server: only after the check. Both new: only after the check, as the investigation says. So the fix helps players once the main site has it. A deploy that has two machines for a moment is the same case.
- **What a player can no longer see or do:** nothing.

## On the live version alone

Yes. deploy/main is acfde39b3; the change of web/cloud.mjs applies there without a conflict, with the new test. Run there: npm test 1119 pass, 0 fail (cloudrace among them); cloud-check all ok. It needs nothing else of main.

## Run

At 1915c8bb: npm test 1511 pass, 0 fail; cloudrace.test.js three more times; the same test on origin/main's cloud.mjs fails at the steps named; cloud-check, userfiles-check, editor-check all ok. GitHub has no CI run for this head. Not run: the real store (Tigris); all of this is against the stand-in store.

**Verdict:** the save fix is ready, for main and for the live version alone. C419 (P3) is open: a few lines, best taken in the same go. It loses nothing, so it need not hold up the fix if the owner wants it on the main site now.

### Fix agent answer (C419)

Given by message, recorded here by the reviewer: fixed in c6731c18. The request is read whole before the turn is taken: a data set's PUT, and `?direct=done` of saves and data sets; a save's PUT did so already. Tests: a body that stops after 8 bytes and then the same file sent whole, all four ways.

### Review of c6731c18

**C419: Fixed.** Nothing in a turn waits for the page any more. The new tests fail in the three ways named with the code of 1915c8bb, and pass now.

Run here at c6731c18 (main 1d766285 merged in): npm test 1554 pass, 0 fail; cloudrace.test.js three more times; cloud-check, editor-check all ok. CI on GitHub: success success success success success success success.

## claude/cloud-stall-live ba81dd92, compared

The live commit acfde39b3 (deploy/main) with three commits on it, nothing else. Its added and removed lines are the same 215 as claude/cloud-stall has against main: web/cloud.mjs, its test, the investigation.
Run there: npm test 1123 pass, 0 fail (cloudrace.test.js: 7 pass); cloud-check, editor-check all ok. CI on GitHub: success success success success success success.
The page's files are not changed, so nobody has to load the page again for it. The next deploy of main must hold claude/cloud-stall, or it would take the fix off again: merge that one too.

**Verdict:** both are ready: c6731c18 to merge, ba81dd92 for the main site. No finding is open.
