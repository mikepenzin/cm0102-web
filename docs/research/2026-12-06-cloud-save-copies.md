# Cloud saves kept making "(other device)" copies

6 December 2026. Asked by Mike through the orchestrator session. A player's Save Game listed "<name> (other device)
(2)", "<name> (other device)", "<name> part 1 (other device)", "<name> part 1" and "<name>". Mike has seen it too.
Code: web/account.js (`planSync`, `keepBoth`, `createCloudSync`), web/cloud.mjs, web/loader.js.

## Answer

The copies come from three defects, and the iPhone and iPad make them frequent:

1. **Each cut sync made one more copy.** A save changed on two devices is kept twice (`keepBoth`). The other
   device's version comes down as "<name> (other device).sav", and then two uploads go: that copy, then this device's
   version over the cloud's. The sync's state of the save was written only when the last upload finished. A sync cut
   anywhere after the download left the old etag in the state. The next sync then found the save changed on both
   sides again, and brought the same version down as "(other device) (2)", then "(3)". An iPhone stops a page seconds
   after it is left (home screen, lock, another app), and the uploads are 100 to 300 MB packed, so this is common there.
2. **The kept copy could stay on one device only.** `keepBoth` wrote `{ etag: null, size, mtime }` for the copy before
   sending it. When that upload was cut, the next sync read "the same file, and not in the cloud" as "removed from the
   cloud" and never sent it. The other device's game was then only in this browser.
3. **The two devices diverged in the first place because an upload never finished.** A large save (100 MB and more)
   waits up to 10 minutes between uploads (`BIG_SAVE`, `BIG_EVERY_MS`) and is sent "when the tab is left". On iOS that
   send is cut as soon as the page is stopped. The other device then starts with the older copy, the player plays on,
   and both devices have a changed save: a real conflict, which then goes through 1.

A fourth, smaller gap: "the same save" was decided by the length and the save time only. The same bytes sent again
(a new etag) looked like a change made elsewhere. Two saves with other bytes but the same length and time to the
millisecond would have been taken for one. Only a fingerprint of the bytes settles both.

## Evidence

**Defect 1, reproduced.** web/test/cloud-check.mjs, new part "Kept twice, then the sync is cut", run against main's
account.js, loader.js and index.html (the check itself from this branch). Another device saves a newer
"Cut 2001-09-01.sav", this device saves it too, and the store fails this device's upload (as a cut would). The page's
log, as the old code ran:

```
page: cloud saves: Cut 2001-09-01.sav: kept twice (changed here and in the cloud; the cloud's is the newer)
page: Cut 2001-09-01.sav came from the cloud (0.3 MB, straight from the store, unpacked whole)
page: Cut 2001-09-01 (other device).sav is in the cloud (0.0 MB compressed, straight to the store)
page: cloud saves: Cut 2001-09-01.sav up: HTTP 502; it goes at the next sync
page: cloud saves: Cut 2001-09-01.sav: kept twice (changed here and in the cloud; the cloud's is the newer)
page: Cut 2001-09-01.sav came from the cloud (0.3 MB, straight from the store, unpacked whole)
page: Cut 2001-09-01 (other device) (2).sav is in the cloud (0.0 MB compressed, straight to the store)
page: cloud saves: Cut 2001-09-01.sav up: HTTP 502; it goes at the next sync
FAIL the next sync sends this device's version ...: Cut 2001-09-01 (other device) (2).sav,
     Cut 2001-09-01 (other device) (3).sav, Cut 2001-09-01 (other device).sav, Cut 2001-09-01.sav
```

These are the same copies the player had: one more "(other device) (n)" of the same version for each sync that did
not finish. With this branch the same run ends with "Cut 2001-09-01 (other device).sav, Cut 2001-09-01.sav", and this
device's version in the cloud.

**Defect 2, the code:** account.js `keepBoth` before this branch (`state.saves[other] = { etag: null, ... }` before
`up(other)`), and the "only here" branch of `planSync` (`if (e && !localChanged) ... removed: true`). The unit test "a
kept copy whose first upload was cut goes up at the next sync" failed on main.

**iOS cutting transfers, from the error reports** (`/api/admin/report`, the 200 newest, read on 6 December):
- An iPhone (Chrome, so WebKit) on 3 December: the sync brought down "Hertha BSC 2011-12-11 (other device) (2).sav"
  and "… (other device).sav", so the copies were already in that account's cloud. Its next lines are "cloud saves: Load
  failed" and "cloud data sets: Load failed": WebKit's error when a request is cut.
- The same account on 3 December: "sudden stop: the last visit stopped while getting Hertha BSC 2011-12-11.sav from
  the cloud": the page was stopped in the middle of a transfer.
- No report holds a "kept twice" line. A report carries the log of one visit that ended in an error, and the copies
  were made in visits that did not.

**Defect 3, the code:** account.js `planSync` holds a large save for `BIG_EVERY_MS` and loader.js sends it on
`pagehide` and `visibilitychange`. On an iPhone or an iPad the page is stopped seconds after either event, so an upload
of minutes does not finish. A request with `keepalive` would survive the page, but browsers limit its body to 64 KB.
Safari has no Background Fetch either.

## What changed (branch claude/cloud-save-copies)

- **A sync cut while keeping both makes no second copy.** Once the other device's version is here, `keepBoth` writes
  the cloud's etag into the save's state, so it is no longer a change to bring in. The save's own size and time stay,
  so this device's version still goes up at the next sync. `planSync` also finds the cloud's version among the save's
  "(other device)" copies, by fingerprint or else by length and time. Then this device's version goes up over it and
  nothing comes down; that also repairs an account left in the state above. The kept copy has no state until it is in
  the cloud, so a cut first upload sends it at the next sync. A save "removed from the cloud" is now one that was in
  the cloud (an etag), was removed in Saved games, or is too large for it.
- **Fingerprints.** Each save goes up with the SHA-256 of its bytes: metadata `sha256` beside `raw-size` and `saved`.
  The page sends it as `X-Save-SHA256` through the server, or as `sha256` in a direct put. The server keeps it and gives
  it in the list, a conflict, the download link and the download. The page works it out in a worker while the save is
  packed (web/sha256.js; `crypto.subtle.digest` wants the whole file in memory, 690 MB on an iPhone). About 180 MB/s
  in Node here, so a 690 MB save takes about 4 s on a desktop, and the game never waits for it.
  In `planSync`, two versions with fingerprints are the same save exactly when the fingerprints agree, whatever their
  times. The same bytes are never a conflict, and a new etag on the same bytes is not a change. Other bytes with the
  same length and time are never taken for the same save. A local version's fingerprint is read only when a decision
  needs it (the cloud's changed and has the same length) and kept in the sync's state (`prints`). Cloud saves sent
  before this have none, and the length and time decide, as before.
- **The last save into the cloud.** On an iPhone, an iPad or an Android phone a large save no longer waits its 10
  minutes (`holdBig: false`), so it goes right after each save, while the game is on screen. When the page comes back
  into view, what is behind goes at once (it used to wait for the next minute's try). On those devices a message also
  says it is not in the cloud yet; a computer kept sending while the tab was hidden.
- **The page shows a save that is not in the cloud.** While the last version of a save is only in this browser, the bar
  shows "Not in the cloud yet". It appears after 4 seconds, its title names the saves and says to keep the page open
  until "Saved to the cloud" before playing on another device, and a click opens Saved games. It goes as soon as all
  saves are up. With the cloud full, only new versions of saves it holds count: a save never in it cannot go, and the
  page has said the cloud is full. A bug fix for everyone: no early access. The texts are in the ten languages.
- **Unchanged:** when the saves really differ, nothing is lost. The cloud's newer version is kept as
  "(other device)"; this device's newer version goes up over the cloud's, and the store keeps the earlier versions.

## Tests

- web/test/cloud.test.js:
  - The cloud's version already kept as "(other device)", by length and time and by fingerprint.
  - A kept copy whose first upload was cut.
  - Fingerprints: the same bytes at other times, the same bytes under a new etag, other bytes with the same length
    and time, a first sync, and a cloud save without a fingerprint.
  - No waiting on phones and tablets.
  - The server keeps the fingerprint both ways and gives it in the list, a conflict and the links.
  - Each failed before the change.
- web/test/sha256.test.js: the digest against Node's, in parts of every size, and the worker's source made from it.
- web/test/cloud-check.mjs (in Chromium):
  - The cut sync above, and the bar's "Not in the cloud yet" while the save is not taken.
  - The fingerprint worked out in the browser and stored with the upload.
  - The same bytes saved on two devices at other times: no copy, nothing sent.

## Left open

- An upload of 100 to 690 MB cannot finish after iOS stops the page. This branch avoids the 10-minute wait there, sends
  again as soon as the page is back, and says when a save is not in the cloud. The other device still cannot know
  about a newer save that never left the first one. Built since, with the owner's yes (branch
  claude/cloud-unsent-note): a `keepalive` note to the server on `pagehide` (the save's name, the time of its version,
  the device; no save bytes), and the account's other devices show "<save> on <device> isn't in the cloud yet. Open the
  game there to finish uploading it." until that version or a newer one is in the cloud, or for 14 days at most
  (web/README.md, Cloud saves; for every player with Cloud Saves, no early access). "Newer replaces older" stays as it is.
- The copies already in players' clouds stay; Saved games' Remove takes them out. A later sync finds a copy whose
  fingerprint or length and time match the save's cloud version, and does not make another.
