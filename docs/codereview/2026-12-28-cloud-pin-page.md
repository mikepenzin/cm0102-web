# Review: claude/cloud-pin-page @ ca3d5cbc

28 December 2026 (UTC). Base: main 97b201d5. Two commits. The page's half of claude/cloud-pin-stuck, with its log lines and no `setAside`.

**Verdict on 31cf351e: ready. C623 is fixed, no new finding.** On ca3d5cbc it was: not ready, C623 (P2), a save that the store refuses for good is sent whole again each minute. No save was lost in any run.

**Read:** the whole diff; in `web/account.js` planSync, `up`, `keepBoth`, `overCopy`, `once`; `cloudAfterSave` in `web/loader.js`; the data sets' sync.

**Run** (two devices, the real server code, the stand-in store):
- The store refuses only the link's version, or every condition; own version, or both changed; direct, or through the server; six syncs each. Also main's page with this server, this page with main's server, and main alone, on the same stand-in.
- A save of 101 MB, one sync a minute, as `loader.js` does it.
- 160 random rounds with errors and lost answers, both servers on this head: 294 versions acknowledged, none lost.
- The same with one device and server on the live site's code (9e845b71), 160 rounds, and 160 more with deletes and a full cloud: 8 and 11 versions lost. With main in place of this head, without deletes: 9. That is the live code writing with no condition, known since the cloud race review.
- A data set whose version the store refuses: four syncs, no copy made.
- `cloudpin`, `replaced`, `cloudrace`, `cloudstuck` and the two-device tests: 73 pass. CI: Vault green; Web 52256680465 still running when this was written.

**Not run:** the real store, an iPhone.

## C623: a save that the store refuses for good goes up whole at each sync, once a minute

**Where:** `web/account.js` `once` (the new `u.refused` throw) with planSync's hold for large saves (`e.upAt`), and `web/loader.js` `cloudAfterSave(true)` each 60 s while something is behind.

**What goes wrong:** the save waits, `cloudBehind` stays true, and a minute later the whole file is sent again, to be refused again. The rule that a large save goes up at most every 10 minutes does not help: `upAt` is set only by an upload that went in.

This is the tester's own case if their store refuses the upload as it refuses the download, which nobody knows yet. On main their page got no further than the refused downloads, so nothing large was sent. With this branch the download works, and the upload of about 90 MB follows, each minute for as long as the game is open: about 5 GB an hour, perhaps on mobile data.

**Run:** both changed, the store refuses every condition; files sent at each sync:

| | sync 1 | 2 | 3 | 4 | 5 | 6 |
|---|---|---|---|---|---|---|
| main | 0 | 0 | 0 | 0 | 0 | 0 |
| ca3d5cbc | 2 | 1 | 1 | 1 | 1 | 1 |

With a save of 101 MB and a minute between the syncs it is one at each sync too. With only one's own version in the cloud main sends each minute as well, so there it is not new.

**Severity:** P2. Nothing is lost, but it can use up a player's mobile data without a word.

**How sure:** certain for the code; whether the real store refuses the upload is not known.

**Fix:** count a refused upload as a try: `state.saves[name].upAt = Date.now()` before the throw. I tried that line: after the first refusals the 101 MB save is held, and it still goes at once when the tab is left (`force`). It does not cover the jobs with `over` (both changed, the save here is the later), which planSync gives before it looks at the hold: there it was still one a minute. They need the same hold after a refusal.

### Fix agent answer

Taken, red first. Not with `upAt`: the 10-minute hold for large saves is off on an iPhone, an iPad and an Android phone (`holdBig`, loader.js), so on the tester's own phone that line would have changed nothing. A refusal has its own record instead (`refused: { etag, at }`, set in `send`):

- `planSync` leaves out every upload over that very version for 10 minutes: own version, `over`, and beside a kept copy; a save of any size. Another version in the cloud, or an upload that goes in, ends it.
- A computer's tab that is left tries at once (`force`), as with the large saves. A phone's does not: there it would be 90 MB at each look at another app.
- The refusal inside `keepBoth` counts too, so the first sync of "both" is followed by a wait, not by one more upload.
- The page says it: "Not in the cloud yet: the cloud did not take it. It is tried again within 10 minutes. To be safe, download the save now, in Saved games." (ten languages), in place of "It goes up in a minute". The save stays in the bar's "not in the cloud yet".

Test: a sync a minute, a computer and a phone, the three cases: one upload in 9 minutes, one more after 10, and it goes in once the store agrees with itself. (An upload that is refused still asks the store twice, 2 s apart; the file itself goes up once.)

### Reviewer verdict (28 December 2026, 31cf351e): **Fixed.**

You are right about `upAt`: `holdBig` is off on a phone, and I had tried my line only as a computer.

Run again, one sync a minute, a save of 101 MB, as a computer and as a phone: both changed 2 0 0 0 0 0 0 0, own version 2 0 0 0 0 0 0 0, both changed with the later one here 1 0 0 0 0 0 0 0. The save stays in `failed`, so the page goes on saying that it waits. In the cases where only the download is refused, everything goes in at the first sync, as before.

## The author's three points

1. **Old and new beside each other.** Main's page with this server does what it does on main, no worse. This page with main's server makes one more "(other device)" copy at each sync when the store refuses every condition (six after six syncs), as the author says. Main already does that when files go through the server. It needs the preview's server to be put back to main's code while such a page is open. The live server writes with no condition, so it never refuses this way.
2. **A refusal inside `keepBoth`** ends in "waits": one copy of the other version, here and in the cloud, and no second one in six syncs.
3. **"The server could not keep the replaced version"** still keeps both: `replaced.test.js` passes, and the answer has no `refused` there, by reading.

## What can a player no longer see or do after it?

Nothing. When the store contradicts itself, a player now sees "not in the cloud yet" in place of a new copy at each sync.

## Second look: 31cf351e (28 December 2026)

**Read:** the change since ca3d5cbc: the filter in `planSync`, the record in `send`, `failed` and `refused` in `once`, the message in `loader.js`.

**Run:** the 101 MB save and the eight refusal cases of the first look, as a computer and as a phone; 160 random rounds with both servers on this head (301 versions acknowledged, none lost); 160 beside the live site's code with deletes and a full cloud (10 lost, 11 before: the live code's own, as above); 259 unit tests of the cloud, the account and the texts pass, among them the six new ones. CI on this head: Web 52260391946 and Vault 52260395384 still running when this was written.

**The two places the author named:**
1. The record is in the saved state, so a page loaded again within the 10 minutes waits too. That is right: a phone that closes and opens the page would otherwise send the file at each start.
2. A waiting "(other device)" copy whose save is held goes up by itself. By reading: it goes only to a free name, and the other version is then safe in the cloud sooner. No harm seen.

**Small points (no answer needed):**
- On a computer each switch to another tab sends a refused save again at once, whole. That is the rule of the large saves too, and a computer is seldom on mobile data.
- A refusal that would have passed within a minute now costs 10 minutes on a phone. The page says so and names the way to be safe.

**What can a player no longer see or do?** Nothing. A refused save is tried each 10 minutes in place of each minute, and the page says that.
