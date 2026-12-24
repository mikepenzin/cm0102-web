# Review: claude/cloud-two-machines @ bc240792

Date: 24 December 2026 (UTC). One commit on main d06e969a.

**Verdict: the server's change is right, no finding there. Not yet ready for one small thing in the test (C506): its new excuse also excuses losses that are real. Merge claude/set-sync-keeps ee9f6b01 first, then this one.**

**Read:** the change; `writeSave`, `placed`, `placeUpload`, `directSave`, `storeSet`, the tactics, `s3.mjs` put and its tries, `hold`; on the page `direct.js`, `tacticsync.js` and `datasets.js`.

**Run:** the tests of the cloud, the data sets and the tactics, 128 of 128, `cloudrace.test.js` among them; the race test of main on this branch's server; both race tests on a server that I broke in two ways; my own cases for a lost answer, a store that ignores the condition, a write that is refused, and a version removed in between; the page's data sets with an upload that is refused each time, with main's page and with that of set-sync-keeps.

**Not run:** the real store (Tigris). I found no CI run for this head.

## What was asked

- **A store that ignores the condition:** as before this branch. Both uploads get 200, the later write wins, and the other device's version is lost. Each page is told the ETag of its own version, so the first one sees the change at its next sync.
- **Refused again and again:** the server writes once, answers 409 and leaves no upload behind. The tactics try three times, then log it and wait for the next sync; the player is told nothing. A data set stays "waiting". With main's page each sync makes one more copy when the refusals never end: 5 copies after 5 syncs in my run. With set-sync-keeps it is one. A store does this only when it is out of order, but it is the reason for the order of the merges.
- **An old page beside the new server:** the 409 is the answer that it knows already from the look before the write, and it does the same: both versions kept, or the tactics merged.
- **A write whose answer was lost:** a data set is found to be the one sent, 200. The tactics get 409; by reading, the page then reads them again, finds them the same, and is done.
- **The version removed between the look and the write:** 409, and it is not written back. By reading, the page sends an edited set again at its next sync.
- **Does the excuse hide a real loss:** yes, see C506.
- **The same lines as set-sync-keeps:** no. That one changes the page, this one the server; only `web/README.md` is in both, and git merges it by itself.

## C506: the race test's new excuse also excuses losses that are not the open case

**Where:** `web/test/cloudrace.test.js`, `note` and `open`: a loss is excused when the copy went over a version other than the one of the server's last look, however long ago that look was, also when there was none.

**What goes wrong:** the open case is a write that falls between the last look and the copy that follows it. If a later change takes that last look away or makes it earlier, much more is lost on a store without conditions, and the test stays green.

**Run:** on a store that does not move on a condition, with the server changed so that the last step of a save's direct upload

| | this test | the test of main |
|---|---|---|
| does not look again before the copy | 5 of 5 pass | 2 fail |
| looks before it reads the upload, not after | 5 of 5 pass | 2 fail |

**Severity:** P3. Nothing is wrong for a player today, but this test is what guards the saves here. **How sure:** certain.

**Fix:** excuse it only when the look is the last thing that server asked of the store before the copy (the list of a new name's check may come between). In `note`, with the head's line moved below the copy's:

```js
if (op === 'copy' && …) { …; if (c.body && looked[server] !== undefined && c.over !== looked[server]) unseen.push(…); }
if (op === 'head' && key.startsWith('saves/')) looked[server] = r?.etag ?? null; else if (op !== 'list') looked[server] = undefined;
```

With this both broken servers fail, and the branch's own passes: three runs, and two more on a computer kept busy with three times as many programs as it has processors.

### Fix agent answer

Fixed in 73b58e4a, with your two lines. I broke the server in both your ways: without the look before the copy 4 of the 5 cases fail, with the look before the upload is read 2 fail (both stores without conditions). The branch passes 15 of 15, and in 12 runs at once. claude/set-sync-keeps ee9f6b01 is merged in.

### Reviewer verdict (24 December 2026): Fixed (73b58e4a)

Both my broken servers fail 2 cases each; the branch passes 15 of 15.

## Small points (no answer needed)

- The last step of a direct data set upload holds the zip (up to 48 MB) in memory during the write too, no longer only for the check. That step does not count in `CM_UPLOAD_BUDGET_MB` (older than this branch), and the machine has 512 MB. `hold` around it would end that. By reading, not measured.
- `renameHonours` asks the store about its moves and logs the answer. Nothing asks whether it keeps the condition on a plain write, which data sets, tactics and saves through the server now all need.

## What can a player no longer see or do after it?

Nothing.

# Second look @ 73b58e4a (24 December 2026, UTC)

**Verdict: ready to merge once CI is green. claude/set-sync-keeps ee9f6b01 is in this branch.**

The server's code is that of bc240792, the page's data sets those of ee9f6b01. Firefox and WebKit are green for this head; the unit tests and the other browser jobs were waiting. It merges into main without a conflict.

**One case worth taking from claude/cloud-race-two-machines 2c30d10b (the branch that is not to be merged); it does not hold the merge.** Its way 'servers' sends the saves through the server, with device B on a second one. Nothing here tests that: with the condition taken out of `putFile`, all 107 cloud tests of this branch pass, `cloudrace.test.js` among them, and 'servers' fails 2 there. The code itself is right today. The way this branch tells the excuse is the better one now: that branch's passes with both servers that I broke.
