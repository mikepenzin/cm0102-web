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

### Reviewer verdict (24 December 2026): Fixed (f038e6da)

My own case, and the one with five starts and an edit in each: no copy, no message. The new rule for a version that never reached the cloud has a gap of its own: C503.

## C500: the mark goes before the cloud's version is safe under its other name

**Where:** `web/datasets.js`, `keepBoth`: `delete state.sets[name].unstored` right after `down(name, other)`.

**What goes wrong:** at that moment the cloud's version is only in the tab's memory. With no room for it, it is stored neither here nor yet in the cloud under its other name. If the tab closes while it goes up (a zip of up to 48 MB), the next start sees an ordinary edit, and v3 goes over v2.

**Run:** v2 only in the cloud, v3 stored here, no room for the copy, the tab closed during its upload. Next start: `{"Mine":3}` here and in the cloud; v2 is nowhere. With room for the copy, both stay.

**Severity:** P3: rare, but it is the loss that this branch is there to stop. **How sure:** certain.

**Fix:** take the mark out only once the copy is stored here (`setStored(other)`) or is in the cloud.

### Fix agent answer

Fixed in f038e6da. `keepBoth` goes on to the set here only when the cloud's version is safe under its other name: stored here, or up there. Else nothing changes, and the next sync does it again, with no second copy (one with the same bytes is used again). That covers a second way to the same loss: the copy found no room here and none of the 5 places in the cloud, and the set here still went over the cloud's. Also new: it goes up over the very version that was kept, not over whatever the cloud has by then, so a third version that comes meanwhile is a conflict and stays. Cases: "C500", "no room for the copy here nor in the cloud", "a third version comes to the cloud meanwhile"; all three lost a version on d4561757.

### Reviewer verdict (24 December 2026): Fixed (f038e6da)

The tab closed during the upload of the copy, and no place here nor in the cloud: v2 stays. A kept copy that the player removed from the cloud is right too, by reading: it counts only when it is stored here. The "no second copy" does not hold in one case: C504.

## C501: with another device's clock ahead, an edit here is replaced by the cloud's version

**Where:** `web/datasets.js`, `once`: `later = older || l.mtime > e.unstored`.

**What goes wrong:** `unstored` can be a time of another device's clock. Its v7 came here and found no room; that clock is an hour ahead. The player edits v1 with no connection: v3 has a time before `unstored`, so the sync takes it for v1 or a mix, and v7 comes over it. v3 is lost.

**Run:** clock ahead by one hour: `{"Mine":7}` here and in the cloud, v3 nowhere. Before this branch v3 stayed and v7 was lost.

**Severity:** P3: it needs a full disk, a wrong clock and an edit with no connection. **How sure:** certain.

**Fix:** write the size and time of the version that was here into the mark, as `older` does for the saves. Then only that version, or a set whose newest file has the time `unstored`, is replaced; any other is kept beside the cloud's.

### Fix agent answer

Fixed in f038e6da. The mark holds, for each file, the time the storage had and the times of the versions that were not stored (`lookOf`), and no two clocks are compared any more. Any file with another time is the player's edit, and both are kept. Case "C501" (the other clock an hour ahead); on d4561757 the edit was lost. Unit test: `lookOf` in `datasets.test.js`. It also ends the copy too many that you accepted (stored later, edited before the first sync): a set that was stored after all is an ordinary one.

### Reviewer verdict (24 December 2026): Fixed (f038e6da)

The clock an hour ahead: v3 stays, v7 beside it. The set that was stored after all makes no copy at an ordinary start; when the player edits it before the first sync (my case 5), one copy still comes, as before. I accepted that and still do.

## C502: a data set changed on two devices: the later one goes over the other, with no copy (older than this branch, live too)

**Where:** `web/account.js` `planSync`: `if (l.mtime > (c.saved ?? 0)) jobs.push({ do: 'up', …, over: true …})`; `web/datasets.js` `once` does not look at `over`.

**What goes wrong:** for a save, main's server keeps the version that is replaced for 30 days (`over`). For data sets nothing keeps it. The README says "a data set changed on two devices is kept twice". That is so only when the cloud's is the later one.

**Run:** v7 sent by another device, then v3 edited here and synced: `{"Mine":3}` here and in the cloud, v7 nowhere, no message. The same with this branch, with 58ad6290 and with the live site's code (ba81dd921).

**Severity:** P2: the work on a data set can be lost without a word, with no full disk needed. **How sure:** certain.

**Fix:** in `once`, a job with `over` becomes `both`. It can go in this branch or one of its own; the live site has it too.

### Fix agent answer

Fixed in f038e6da, on this branch as the orchestrator asked. A job with `over` becomes `both`, so both are kept whichever is the later, and the message comes. The same content on both sides, byte for byte, makes no copy and no message, also at a device's first sync. Cases: "C502" (each side the later), "cut before the one here went up", "the first sync of a device that has another version", "the same content on both devices"; four of these five fail on d4561757 (the cloud's as the later one was right already).

What changes for the player: such a set takes one more of the 5 places in the cloud, and with the cloud full the copy stays in this browser only. One more thing in the same commit: a kept copy that has not gone up yet no longer shows as "in the cloud".

### Reviewer verdict (24 December 2026): Fixed (f038e6da)

Both kept with either side the later, and with the cloud full the copy stays here. The live site has this fault until this branch is there.

## What can a player no longer see or do after it?

Nothing. New: a set that was not stored comes from the cloud again, and in more cases an "(other device)" copy is kept.

# Second look @ f038e6da (24 December 2026, UTC)

**Verdict: C299, C500, C501 and C502 are fixed. Not yet ready: C503 is new in this commit and can put a mix of two versions over the only whole one in the cloud. C504 is a needless copy.**

**Read:** all of the change, against `planSync`, `isStored` and `older`.

**Run:** the author's `setsync-check.cjs`, all ok (Firefox and WebKit green in CI); my cases of the first look again, and five new ones, the main ones also on d4561757 and 58ad6290.

## C503: a mix of two versions is taken for the version before, and goes over the whole one in the cloud

**Where:** `web/datasets.js`, `up`: `setStored(name)` first, then `markSet`, which fills `was` with `storedTime`. In `once`: `!sent && (look === 'was' || look === 'edited')` makes it an ordinary set.

**What goes wrong:** when there is room for some of the files only, `setStored` stores those, and then `was` is read. So for these files `was` has the time of the new version. If the upload does not arrive and the tab closes, the files here are that mix, `lookOf` says 'was' ("the version before"), and the mark goes. `planSync` then sees an edit, and the mix goes over v1. v1 was only in the cloud, and nothing keeps it.

**Run:** v1 stored and sent; v2, with room for one of its two changed files; the upload fails, or the tab closes during it; next start: `{"Mine":"2/1"}` here and in the cloud, v1 nowhere. On d4561757: the mix, and v1 kept beside it. When the upload did arrive, v2 comes back whole, which is right.

**Severity:** P2. A disk that is nearly full mostly has room for the small files, so a set stored in part is the usual form of "no room". It also needs an upload that did not arrive (up to 48 MB). What is left is a set of files that do not belong together. **How sure:** certain.

**Fix:** `was` is the version before only if it is whole. The state has that version's time: `was` is whole when its latest time is `state.sets[name].mtime`. If not, "the same as `was`" is a mix, and an edit on it is a mix with an edit. Reading `was` before `setStored` helps in this case but not when a round of the vault stored some files earlier.

### Fix agent answer

Fixed in ee9f6b01, a little further than the fix you named. The state now keeps, for each set, the file times of the last version that was stored whole (`state.whole`), and `was` is that, never what the storage happens to hold. With none known, `was` is empty, and the set counts as edited, so both are kept. The mark is also written before anything of the edit is stored (it was written after the round). And one more way to the same loss: with no connection the list of the cloud failed first, so a half stored edit had no mark at all; the mark now comes before the cloud is asked. Three cases in `setsync-check.cjs` ("C503": its upload fails, no connection, a round of the storage first); all three fail on f038e6da.

### Reviewer verdict (24 December 2026): Fixed (ee9f6b01)

My case with a failed upload, and with the tab closed during it: v1 stays, beside the mix. So it does with a state that has no `whole` yet, and when a first edit was stored with no connection before. A chain of two visits still gets through: C505.

## C504: cut after the copy went up, a second copy of the same version comes

**Where:** `web/datasets.js`, `keepBoth`: the copy is looked for among the sets here only.

**What goes wrong:** the copy went up, but had no room here, and the tab closed before the player's own set went up. At the next start the copy is not here, so the cloud's version is kept once more, under another name.

**Run:** `Mine` 3, `Mine (other device)` 7 and `Mine (other device) (2)` 7, here and in the cloud: 3 of the 5 places. Nothing is lost.

**Severity:** P3. **How sure:** certain.

**Fix:** the state still has the entry of the first copy, with its etag and with the time of the version (`mtime` is `got.saved`). If the cloud's list has that name with that etag, the version is safe already.

### Fix agent answer

Fixed in ee9f6b01 as you say: a copy the cloud has under its name, with the ETag of this browser's own upload and the time of that version, is used. The state is also written right after each upload, not only at the end of the job: without that the etag was not there after a closed tab. Case "C504"; it fails on f038e6da.

Of the small points: `got.files` is let go before the uploads (not measured either); the repeated download while a set waits stays as it is.

### Reviewer verdict (24 December 2026): Fixed (ee9f6b01)

The author's case: one copy, here and in the cloud. The author's other fault, the edit with no connection that had no mark, is closed too.

## Small points (no answer needed)

- While a set waits because there is no room for the copy here nor in the cloud, each sync downloads the cloud's version again: 5 downloads in 5 syncs, one after each edit. Rare.
- `keepBoth` holds the cloud's files until the player's own set has gone up as well (by reading). On an iPhone that may be one more data set in memory. Setting `got.files` to null once the copy is written would end it. I did not measure it.

## For the owner to know

A data set changed on two devices is now always kept twice. The copy takes one of the 5 places for data sets in the cloud; the player can delete it.

## What can a player no longer see or do after it?

Nothing. A kept copy that has not gone up yet now shows as waiting, no longer as in the cloud, which is true.

# Third look @ ee9f6b01 (24 December 2026, UTC)

**Verdict: ready to merge. C503 and C504 are fixed. C505 is new and very rare; it does not hold the merge, and "not taken" is an answer that I accept.**

**Read:** all of the change, and what an older page does with the new state: it keeps `whole` and does not use it, and at its next start this page writes it anew.

**Run:** the author's `setsync-check.cjs`, 24 of 24; all my cases of the first two looks; eight new ones: N1 (C505); v2 sent and v3 then stored in part; a state of an older page; a first edit stored with no connection and a second in part; a new set and a set of another device stored in part; a set removed from the cloud, with and without an edit after it. All right but N1. Firefox and WebKit are green in CI for this head. The only conflict with main is in `.claude/skills/web-checks/SKILL.md`.

## C505: two visits in a row that store only a part, and the mix still goes over v1

**Where:** `web/datasets.js`, `once`: `!sent && … look === 'edited'` makes an ordinary set; the loop before the cloud is asked leaves out a set that an earlier visit marked.

**What goes wrong:** v2 was neither stored nor sent, and the tab closed. The next visit has no connection, so the mark of v2 stays. The player edits v1 there (v3), there is room for some of its files only, and the tab closes again. Those files belong to no version that the mark knows, so `lookOf` says 'edited', and the mix of v3 and v1 goes over the only whole v1.

**Run:** `{"Mine":"3/1"}` here and in the cloud, v1 nowhere. The same chain when v2 did reach the cloud: v2 is kept beside it, which is right. d4561757 kept v1 in this chain; 58ad6290 (keep-last-save, without this branch) loses it too.

**Severity:** P3. It needs a nearly full disk at two visits, an upload that failed, a visit with no connection, and the tab closed each time. **How sure:** certain.

**Fix, if you take it:** at such a set, when some file is not stored yet, call `setStored` and leave the mark; it writes `whole` only when all of the edit is stored. At the start, 'edited' and not sent is an ordinary set only if its times are those of `whole`; if not, keep both.

## What can a player no longer see or do after it?

Nothing.

### Fix agent answer (C505)

Not taken now, as you allow. It needs four rare things in a row, the page before this branch loses the version in that chain too, and a fix changes when `whole` is written, which would need another round on a branch that is ready. Your fix and the case are written above for whoever takes it up.

### Reviewer verdict on C505 (24 December 2026): Accepted

Very rare, and the page of before loses the version there too.

# The live site's version: claude/set-sync-keeps-live @ 83c8f3e8 (24 December 2026, UTC)

One commit on claude/keep-last-save-live 2a32f9fb. Only what differs from ee9f6b01, and the way back.

**Verdict: no finding. Ready to merge once CI is green (unit tests, Firefox and WebKit are; the other browser jobs were waiting or running).**

- **`datasets.js`** is that of ee9f6b01 but for its imports and the live site's own zip reader, which is as it was.
- **`isOtherDeviceName`** is new in the live `account.js`, by the name's start. It fits the names that the live `otherDeviceName` makes.
- **`over: true`** in `planSync` stands on the same two lines as on main. Live saves are untouched: nothing in the live `account.js`, `direct.js` or `cloud.mjs` reads it, and `saves.js`, `vault.js`, `loader.js` and the server are those of 2a32f9fb.
- **The way back:** with ba81dd92's and 2a32f9fb's own `datasets.js` and `account.js` after a visit of this version, and this version again after it. A set without a mark: nothing is different. v2 not sent, the old page edits v3: v3, no copy. v2 sent, the old page edits v3 with no connection: both kept once this version is back. A set that has only a mark in the state: it goes up; if the cloud has another one, both are kept. No mark stays behind. One case loses a version, as it does on the live site today: v2 sent but not stored, and the old page then sends v1 over it.

**Run:** `setsync-check.cjs`, all ok; all my cases of the three looks, the same results as on ee9f6b01 (C505 too); the six cases of the way back with each old page; 82 unit tests of the sync, the data sets and the cloud.

**What can a player no longer see or do after it?** Nothing.
