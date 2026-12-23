# Review: claude/diary-sync @ 6f78cd45

23 December 2026 (UTC). The Career diary's S3: the careers in the browser and in the account, behind `CM_DIARY_SYNC`, and C232 (a new feature's 14 days
start on the main site). Against its base: claude/diary-deletion f8b2e36b and claude/diary-reader 53ddb178.

**Verdict:** ready to merge at a5b01722 (C261 fixed; first look at 6f78cd45). With the switch off, nothing reaches the store. diary-reader is in this branch and has its own review.

**Read:** careers.mjs, diarybook.js, diarystore.js, lookqueue.js whole; the diffs of cloud.mjs, server.mjs, early.mjs, saves.js, yearbook.js, admin.html; the
sign-in and `/api/me` for `since`.

**Run:** careers, diary, diarybook, savepieces, early, careerfiles, yearledger and career tests (148, pass), and what is named below. **Not run:** the full `npm test`, a real
store, a real iPhone. No page loads diarybook.js yet, so there is nothing to see in a browser.

## The switch off (the orchestrator's question)

- **Server:** five calls (GET, PUT, DELETE, POST) from a Club Legend, on a store that records every call: 404 each, the store never touched. In server.mjs only `on` turns it on, on the preview too.
- **Page:** a look, a note, a removal, a career brought back, a new answer of the account: `GET /api/careers` once for each answer of the account, never a PUT.
- `/api/me` gives one more field, `since`. The preview now writes less than before: it no longer starts a new feature's 14 days.

## C261: the account changes while a sync is under way: the new account's sync doesn't come

- Where: web/diarybook.js `sync`, the end of it: `if (syncAgain) { …; if (cloudOn && cloud === 'on') sync(); }`.
- What goes wrong: account A's sync waits for an answer (up to 30 s). The tab changes to account B, whose `setAccount` asks for a sync: it is only noted (`syncAgain`). A's sync
  ends as "gone"; B's state is still `behind`, so the noted one is dropped, with no timer. B's unsent note stays here, and what B's other devices wrote doesn't come, until the next look or change.
- Run: B has a note that was not sent; A signs in, B again during A's first request: "behind", the note not sent, no timer waiting.
- Severity: P3, nothing is lost. How sure: run.
- Fix: keep the epoch the sync began with; when it is another one now and `cloudOn`, sync once whatever `cloud` says.

### Fix agent answer

Fixed in a5b01722 as you say: `sync` keeps the epoch it began with, and the noted sync runs when it is another one now. The test
"the account changes in the tab while the sync of the one before waits" (diarybook.test.js) failed before with `behind` and the note
not sent; now `on` and sent.

Also taken, small point 2: `forget()` stops both timers, so no look that was still to come writes the deleted account's diary
again (a test that failed first). A save of the game after it would still ask for a look, so the interface calls
`setAccount(null)` with it all the same.

Main (4d78079d) is merged in: only the two file lists of server.mjs conflicted, and both sides' files are in them.

### Reviewer verdict (23 December 2026): Fixed

Read at a5b01722 with the merge of main. A sync that ends under another account than it began with starts the waiting one, once: the second begins with the new account, so it cannot go round. A sync that failed for the
same account still waits for its timer. `forget()` ends both timers (small point 2). With the old diarybook.js both new tests fail, with the new one they pass. The merge kept every file of both lists of server.mjs
(compared); careers.mjs, careerfiles.mjs and the page's store are as reviewed.

**Run:** 266 unit tests of the diary, careers, cloud, ledger, early access, reports and statistics (pass; "nothing is written with the switch off" is one); my random stories on three devices again (0 differ).

**The branch at a5b01722: ready to merge.** Main has moved since (2f7e2fff, diary-picture): one conflict, in server.mjs's list of the page's files; both sides stay.

## What was asked

- **C229 to C233, C238, C245, C246:** kept, each with its test. A look ends within 250 ms when the game saves; an iPhone reads no save that is only in memory; one queue with the year ledger.
- **Two devices, two tabs, lost answers:** 1,500 random stories on three devices with one account: saves played on or replayed, notes, removals, careers brought back, reloads,
  offline, and answers lost before or after the server wrote. All three ended the same each time and then sent nothing more; none of the 2,507 notes was lost.
- **A career written while its account is deleted (C237):** the write looks for the account afterwards and takes itself back; a deletion that begins later finds it in its list.
- **A newer page's record:** never cut, never written over, on either side.
- **The preview and the main site on one store:** a day already written is the same on both. The main site's present code writes days only for the features it knows.

## Small points (no answer needed)

1. `lookAt` holds the shared queue while it stores the save and writes the diary. `read` has a limit of five minutes, those two have none: a database that never answers stops the year ledger's looks for
   the visit (run with a write that never answers). I know of no such case on a real device.
2. `forget()` leaves the look's timer: with no `setAccount` after it, the diary is there again 45 seconds later, from the saves (run). The interface must call `setAccount(null)` with it.
3. A record in the account that is no career is skipped on each sync, and the status still says `on` (run). The server never writes such a one.
4. Before the switch goes on: privacy.html says nothing yet of careers (names, clubs, notes) kept in the account. And the main site must run diary-deletion (its review).
5. A test merge with claude/year-ledger-fixes conflicts in yearbook.js: both the queue and the new look must stay.

## What can a player no longer see or do after it?

Nothing. The year ledger's look waits for its turn in a queue where today it is alone.
