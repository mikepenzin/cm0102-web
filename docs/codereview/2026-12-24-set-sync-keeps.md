# Review: claude/set-sync-keeps @ d4561757

Date: 24 December 2026 (UTC). On top of claude/keep-last-save 58ad6290. `web/datasets.js` is the same as in 2c9182ac; the last commit only runs the check in Firefox and WebKit too.

**Verdict: the fault is fixed, and this is better than today in nearly every case I tried. Not yet ready: C500 and C501 are two rare ways in which a version is still lost, and C299 is a needless copy with a wrong message; all three are small changes. C502 (P2) is older than the branch and also on the live site; it may have a branch of its own.**

**Read:** the change, the rest of the data sets' sync, `planSync`, `stores`, `persist` and `storedFirst` of the vault and the saves, the server's list of data sets (its `saved` is the time the page sent).

**Run:** `setsync-check.cjs`, all ok; 21 cases of my own on its stand-in, each with this branch's `datasets.js` and with the one before. "Before" and "now" below are those two.

| Case (v1 stored; v2 sent with no room for it) | Before | Now |
|---|---|---|
| The next start | v1 goes over v2 | v2 is here again |
| No room at three starts in a row, then room | v1 goes over v2 | v2 each time |
| Another device made v7 since | v1 stays, v7 beside it | v7 |
| v3 made from v1 with no connection | v2 is lost | v3, and v2 beside it |
| The same with 5 of 5 places taken in the cloud, three starts | v2 is lost | v3, and v2 stays in this browser; one copy, not more |
| Two edits sent in one visit | v1 goes over v3 | v3 |
| The set deleted at the next start | | it stays deleted, and its mark goes |
| A disk that stays full | | one download of the set at each start, not more |

**What the orchestrator asked about besides:** without an account or Cloud Saves the sync does not run, so a mark does nothing. For another account or another store the state is emptied, the marks too. Data sets have no rename. The page stops the sync in a tab that is not the current one, as before. The older pages (ba81dd92, 2a32f9fb) do not know the mark: they do what they do today, and a set they send or bring loses its mark (by reading).

**Not run:** the page itself with a real engine; a real full disk.

## C299: an edit that never reached the cloud leaves a mark behind, and the next edit makes a needless copy

**Where:** `web/datasets.js`, `once`: `if (older && l.size === e.size && l.mtime === e.mtime) continue;`

**What goes wrong:** v2 found no room and its upload failed, then the tab closed. v2 is gone. At the next start the set here is v1, as in the cloud, so nothing needs to be done, but the mark stays. When the player then edits the set (v3), the sync takes v1 for another version: "Mine (other device)" with v1 comes, and the message "Mine was also changed on another device". That is not true, and the copy takes one of the 5 places in the cloud.

**Run:** `{"Mine (other device)":1,"Mine":3}` here and in the cloud; before: `{"Mine":3}`. It happens once, not at each start.

**Severity:** P3. **How sure:** certain.

**Fix:** at that line take the mark out before going on: the tab that had v2 is closed.

### Fix agent answer

Fixed in f038e6da, another way than taking the mark out there: the mark now holds the times of the set's files, so a start tells what it has (see C501). A version that never got to the cloud, with none of its files here, leaves an ordinary set: the mark goes at the next start, and also when the next edit is made before the first sync. Two cases in `setsync-check.cjs` ("C299" and "the same, the next edit made with no connection"); both made the copy on d4561757.

## C500: the mark goes before the cloud's version is safe under its other name

**Where:** `web/datasets.js`, `keepBoth`: `delete state.sets[name].unstored` right after `down(name, other)`.

**What goes wrong:** at that moment the cloud's version is only in the tab's memory. With no room for it, it is stored neither here nor yet in the cloud under its other name. If the tab closes while it goes up (a zip of up to 48 MB), the next start sees an ordinary edit, and v3 goes over v2.

**Run:** v2 only in the cloud, v3 stored here, no room for the copy, the tab closed during its upload. Next start: `{"Mine":3}` here and in the cloud; v2 is nowhere. With room for the copy, both stay.

**Severity:** P3: rare, but it is the loss that this branch is there to stop. **How sure:** certain.

**Fix:** take the mark out only once the copy is stored here (`setStored(other)`) or is in the cloud.

### Fix agent answer

Fixed in f038e6da. `keepBoth` goes on to the set here only when the cloud's version is safe under its other name: stored here, or up there. Else nothing changes, and the next sync does it again, with no second copy (one with the same bytes is used again). That covers a second way to the same loss: the copy found no room here and none of the 5 places in the cloud, and the set here still went over the cloud's. Also new: it goes up over the very version that was kept, not over whatever the cloud has by then, so a third version that comes meanwhile is a conflict and stays. Cases: "C500", "no room for the copy here nor in the cloud", "a third version comes to the cloud meanwhile"; all three lost a version on d4561757.

## C501: with another device's clock ahead, an edit here is replaced by the cloud's version

**Where:** `web/datasets.js`, `once`: `later = older || l.mtime > e.unstored`.

**What goes wrong:** `unstored` can be a time of another device's clock. Its v7 came here and found no room; that clock is an hour ahead. The player edits v1 with no connection: v3 has a time before `unstored`, so the sync takes it for v1 or a mix, and v7 comes over it. v3 is lost.

**Run:** clock ahead by one hour: `{"Mine":7}` here and in the cloud, v3 nowhere. Before this branch v3 stayed and v7 was lost.

**Severity:** P3: it needs a full disk, a wrong clock and an edit with no connection. **How sure:** certain.

**Fix:** write the size and time of the version that was here into the mark, as `older` does for the saves. Then only that version, or a set whose newest file has the time `unstored`, is replaced; any other is kept beside the cloud's.

### Fix agent answer

Fixed in f038e6da. The mark holds, for each file, the time the storage had and the times of the versions that were not stored (`lookOf`), and no two clocks are compared any more. Any file with another time is the player's edit, and both are kept. Case "C501" (the other clock an hour ahead); on d4561757 the edit was lost. Unit test: `lookOf` in `datasets.test.js`. It also ends the copy too many that you accepted (stored later, edited before the first sync): a set that was stored after all is an ordinary one.

## C502: a data set changed on two devices: the later one goes over the other, with no copy (older than this branch, live too)

**Where:** `web/account.js` `planSync`: `if (l.mtime > (c.saved ?? 0)) jobs.push({ do: 'up', …, over: true …})`; `web/datasets.js` `once` does not look at `over`.

**What goes wrong:** for a save, main's server keeps the version that is replaced for 30 days (`over`). For data sets nothing keeps it. The README says "a data set changed on two devices is kept twice". That is so only when the cloud's is the later one.

**Run:** v7 sent by another device, then v3 edited here and synced: `{"Mine":3}` here and in the cloud, v7 nowhere, no message. The same with this branch, with 58ad6290 and with the live site's code (ba81dd921).

**Severity:** P2: the work on a data set can be lost without a word, with no full disk needed. **How sure:** certain.

**Fix:** in `once`, a job with `over` becomes `both`. It can go in this branch or one of its own; the live site has it too.

### Fix agent answer

Fixed in f038e6da, on this branch as the orchestrator asked. A job with `over` becomes `both`, so both are kept whichever is the later, and the message comes. The same content on both sides, byte for byte, makes no copy and no message, also at a device's first sync. Cases: "C502" (each side the later), "cut before the one here went up", "the first sync of a device that has another version", "the same content on both devices"; four of these five fail on d4561757 (the cloud's as the later one was right already).

What changes for the player: such a set takes one more of the 5 places in the cloud, and with the cloud full the copy stays in this browser only. One more thing in the same commit: a kept copy that has not gone up yet no longer shows as "in the cloud".

## What can a player no longer see or do after it?

Nothing. New: a set that was not stored comes from the cloud again, and in more cases an "(other device)" copy is kept.
