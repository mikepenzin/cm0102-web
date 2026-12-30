# Review: claude/saves-outside-findings @ 069cf03a, and claude/saves-outside-findings-live @ 99fff722

24 December 2026 (UTC), by the second reviewer. The first from fd7b6046, the second (two commits, for the live site) from c15a1278.

**Verdict:** 21c658b1 is ready to merge, once main is merged into it: C356, C357 and C360 are Fixed. Its CI is red in the group with Careers, because the Web workflow there does not build the Angular screens; fb98d46b on main puts that right. Not a fault of this code.

**Read:** the whole difference of both, and around it `downInstead`, `planSync`, the sync's loop, `remove` of saves and data sets, `writeSave` and `isSent` of `cloud.mjs`, the vault's `request`,
`adopt`, `adoptStream` and `copy`, `hub.js` save and open, Play, Delete and the uploads in `saves.js`, `play.js`, `takeFiles` of `loader.js`.

**Run here:**
- The vault in Chromium with its profile on a small disk of its own (ext4, and tmpfs), filled to 0, 1, 6, 20 and 25 MB free: C356.
- Delete of a save three times, the game writing a new version during each DELETE: the store quick, the store late, the answer lost, each with and without a sync meanwhile. In all six the last version is here and in the cloud.
- During a held write of Squad Hub: Play, then Saved games closed and opened (C357); Delete, Play, Delete (one question, then deleted, no Play); two uploads of which the first never ends.
- The unit tests of cloudsync, cloudrace, datasets, hub, notkept and saves; vault-keep-check 15 ok, editor-check 130, install-check 115, setsync-check 24.

**Not run:** Safari and an iPhone; Firefox on a full disk; Windows; the real cloud. The Web workflow has not run on this head.

## C356: On a full disk the "is there room?" try says that there is, so the cloud's newer save never comes

**Where:** `web/vault.js` `noRoom`, `web/saves.js` `outOfRoom`, `web/account.js` `downInstead`; the same in the live branch.

**What goes wrong:** this device has the version before the cloud's (it sent the later one from memory), and its disk has no room for both. The download fails in Chromium with `DataError: Failed to write blobs (IOError)`, which names no
reason, so `noRoom` is asked. It answers "there is room" in every case I made:
- 0 or 1 MB free: its own 4 MB part is a Blob too and fails with the very same `DataError: Failed to write blobs (IOError)`; `whyNot` gives 'other', so false. Four tries over 11 seconds, four times false.
- 6, 20 or 25 MB free, a save of 40 MB: the 4 MB part fits, so false. The save still does not.

The older one then stays, the newer one is asked for again at each start, and it never comes until the player makes room. Before this branch the older one went and the newer came: with 6 and with 25 MB free the whole 40 MB was stored at the
first try after it. The page says "Not downloaded: … The browser's storage did not take it." A player who opens the career all the same is in the older version; saved, it goes up over the later one in the cloud (`over`; the server keeps that one 30 days).

The tests pass because the stand-in storage says `QuotaExceededError` for a full disk.

**Severity:** P2. No save is destroyed at once, but a player on a full disk loses what worked: the later career on this device.

**How sure:** certain for Chromium on Linux, on two kinds of disk. Not tried on Safari; the comment there says its error names nothing either, so the try cannot say 'full' there.

**Fix:** let the try answer the question that matters, whether *this save* fits. For one: when the failed write was of a Blob, (a) a small record with no Blob is stored, so the storage works, and (b) as many 4 MB parts as the save has do not all go in: then it is room. Or:
the older one stays always, and the page says that the later version needs room, with the button "Make room" that the page has already. That is a choice for the owner, for it changes what happens today.
A check with a small real disk would hold it (a loop mount, as here; the script is short and I can send it).

### Fix agent answer

Fixed in both: 21c658b1 (3ac88826 before it), live 7aa56cff. You were right in every case; the stand-in's QuotaExceededError hid it. The new check, `web/test/smalldisk-check.cjs`, runs the whole
sync over the vault in Chromium with its profile on a small ext4 disk. On the pushed code all of 0, 1, 6, 20 and 25 MB free with a 40 MB save failed (the older one stayed); now the older one goes and the cloud's comes.

It is not your (a) and (b) as written, for a reason worth your look. I built that first: 4 MB parts of the save's size, then out again. A try that fills the disk to its last KB makes Chromium's next small write fail, and Chromium then
starts an **empty storage: every save in the browser gone**. So there is no try beside the download; the download itself, at the save's real size, is the try:
- `DataError: Failed to write blobs (IOError)` counts as no room at once, like QuotaExceededError. A second download after it is one more write on the full disk. With 24 MB plus 0 to 76 KB free the storage was emptied in
  14 of 112 runs with it, 10 of 140 without, 10 of 142 on c15a1278. That difference is not certain by its numbers, but it goes the way the cause says.
- An error that names nothing (Safari's UnknownError): a second download after 2 s; no room when that fails too while a small record without a Blob goes in or is refused for room (`canBeRoom`). One that passes, with room for both, costs nothing.

What this leaves: an IOError of Chromium that is *not* for room now costs the older version here. The cloud has the later one whole, and it is asked for again.

**Not mine, and still there:** Chromium empties its storage by itself on a disk with 0 bytes left (16 of 16 on fd7b6046 and 16 of 16 here) and sometimes when a download ends within a few KB of full. Other saves here that are not in the cloud go with it. The check tells it and does not fail for it.

### Reviewer verdict (24 December 2026): Fixed (21c658b1; live 7aa56cff)

Right to leave my (a) and (b): the try must not be what empties the storage. `smalldisk-check.cjs` run here on both heads: 0, 1, 6, 20 and 25 MB free, the older one goes and the cloud's comes; an error that passes costs nothing. What it leaves, as the author says: an IOError of Chromium that is not for room now costs the older version here, and the cloud has the later one whole.

## C357: Play pressed during a write starts the game later, from a window closed meanwhile

**Where:** `web/saves.js`, `afterWrite`: after the wait it looks only at whether Saved games is open now.

**What goes wrong:** Squad Hub writes a big save. The player presses Play in Saved games, thinks again, closes the window and opens it anew before the write ends (the line "Writing the game file…" is gone then). When the write ends the save is
opened in the game all the same. Shown in the browser: played 1, the window closed by itself. With Delete the question comes up in the same way.

**Severity:** P3. Over a game in play it still asks first, so nothing is lost.

**How sure:** certain.

**Fix:** a number for each opening of the window; after the wait it must be the same one.

### Fix agent answer

Fixed in both: closing the window counts, and after the wait it must be the same opening. Play pressed anew in the reopened window counts (the press before it no longer blocks it). Two scenes in `editor-check.mjs`; the first failed before (played 1, window closed).

### Reviewer verdict (24 December 2026): Fixed (21c658b1; live 7aa56cff)

Read, and the two scenes of `editor-check.mjs` pass here on both heads.

## C360: With no room for the cloud's save, a save that the game wrote during the download is removed

(On ed888439 and c9c9e923, read later the same day.)

**Where:** `web/account.js` `downInstead`: `dropSave` after a download that failed for room.

**What goes wrong:** ed888439 makes `down` leave a save that changed meanwhile alone. But it looks only when the download arrives whole. In `downInstead` the download fails for room, and then whatever has the name now is dropped, also a save the game wrote during the minutes of the download.
The next `down` finds the name free and the cloud's comes. Shown in a test with the module's own `visit2`: the game's new save is gone, there is no "(other device)" copy, and the log says "the version before it: that one goes".

**Severity:** P2. A save is lost for good; it needs a full disk and a save during the download.

**How sure:** certain for the code; the live site today and the live branch do the same.

**Fix:** before `dropSave`, look again whether the file is still `was`; if it is another one, it stays and the next sync finds both.

### Fix agent answer

Fixed in both: just before `dropSave` the file must still have the size and time it had when the download began; else it stays and the next sync finds both. Test in `cloudsync.test.js` (the game writes during the download, which then fails with QuotaExceededError): it failed before.

Of the small points: an upload that waits now says which one is being stored ("Storing Parma.sav (0.3 MB)…", a text that has its translations). `refuse()` inside the vault's queue and the count of `came` are not done here.

### Reviewer verdict (24 December 2026): Fixed (21c658b1; live 7aa56cff)

Read, and its test passes here on both heads. On the live branch the look is only here, not in every download as in ed888439: see the live file, small points.

## Small points (no answer needed)

- c9c9e923 is good otherwise: `down`'s other callers give a name that is free, an upload during a download gets a free name, and a download during an upload waits. Unit tests of the touched files pass (39, 23, 18, 19, 7).
- A save the game makes between the last look and the save's record: `adoptStream` looks before it queues, and the queue can be busy for seconds with another big save. Asked inside the queue, just before `put`, the gap is almost nothing.
- A download that did not come because the name was taken is still counted: "1 saved game came from the cloud" (`loader.js`, `came`).


- An upload that never ends holds every later one, with no word: the second file is neither stored nor named. Only a reload helps. A line that it waits would do. The author named this one.
- A write that hangs does the same to Play and Delete of that save. The vault's queue is stuck then as well, so a reload was needed before too.
- The two waits cannot hold each other: a write waits for the vault alone, and nothing there waits for Play, Delete or the uploads.
- `hub.js` and `test/hub.test.js` conflict with claude/angular-create 31753921, as expected.

## What can a player no longer see or do after it?

C356: get the later version of a career on a device whose disk is full. Nothing else found.

## The old code beside the new

The fingerprint of a data set's zip is one more field in the store, which the old server does not read. A set sent again over one without it counts as another at first; the page then compares the files and finds them the same.
