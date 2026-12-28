# Review: claude/cloud-pin-stuck @ 7908920f

28 December 2026 (UTC). Against main 97b201d5; merges without a conflict.

**Verdict: not ready. C607 (P2): when the store refuses the free place as well, the save is gone from the cloud's list. C608 (P3): the moved version is deleted without knowing that the store looks at the condition.** The page's half (`direct.js`) is right and is what the tester's log needs. No run lost a version for good.

Read: `direct.js` `downDirect`, `cloud.mjs` `writeSave`, `setAside`, `placeUpload`, `writeOver`, `trimReplaced`, `renameHonours`, `deleteHonoursIfMatch`, the 409 answers, `s3.mjs` `rename`, `putFile`, `delete`; `account.js` `planSync`, `send`, `keepBoth` for what the page makes of it; the tests and the README.

Run: the page's sync on two devices against the real server and the stand-in store (`test/twodevices.mjs`), on this head and on main, straight to the store and through the server: a store whose conditions are behind, a look that fails, a server that dies between the steps (16 cases each); 120 random rounds of 9 steps with one or two servers, a store that contradicts itself, errors and lost answers. `cloudpin`, `cloudrace`, `replaced`, `cloudstuck` and `cloud` tests: 120 pass. CI: Vault 52250122198 green, Web 52249987461 still running when this was written.

Not run: the real store, an iPhone, `npm test` as a whole.

## C607: the store refuses the free place too: the cloud has no save of that name any more

**Where:** `web/cloud.mjs` `setAside`: `if (!r.etag) { … return null; }`, and `const was = await s3.head(to)` before the `try`.

**What goes wrong:** the version in the cloud is moved to the replaced ones, then the save here is written with If-None-Match: *. When that is refused, the code takes it that another device's save is there, and leaves everything as it is. But `r.now` can be null: refused, and nothing is there. Then the name stays empty in the cloud.

That is not far-fetched here. This way is only entered when the store's conditions disagree with its HEAD, and the plainest reason for that is that the conditions are answered from a view that is behind (another region, a cache). Such a view still has the old version after the move, so it refuses the free place just as it refused the version. The tests' stand-in does not show it: its `real` ETag belongs to the object and leaves with it.

What follows for the player: the save is not in the cloud's list on any device. The other device takes it as "removed from the cloud" and does not send its own copy again until it changes. The version moved away is kept for 30 days and then goes. On main the same store left the cloud's version where it was.

The same empty place, for a shorter time, when the look at the moved version (`s3.head(to)`) fails: that throws before the `try`, so nothing is moved back.

**Run:** two devices, both have version 1; device A saves 3; the store's conditions on that name are behind.

| | after A's sync | after two more of A and a start of B |
|---|---|---|
| main | cloud 1, and 1 once more as "(other device)" | cloud 1 and three copies of it; A's 3 not in |
| this head | **cloud empty**, 1 kept | **cloud empty**, 1 kept; B says "here"; A's 3 not in |
| this head, conditions right again after a while | cloud empty, 1 kept | cloud 3, 1 kept |
| this head, the look at the moved one fails once | cloud empty, 1 kept | cloud 3, 1 kept |

The same with B's version 2 in the cloud (A goes over it), and the same through the server.

**Severity:** P2. Both devices still have their own save, and the kept copy can be brought back from Saved games for 30 days, but a change made against a stuck save must not empty its place.

**How sure:** certain for the code. Whether the real store does this, nobody knows, as the cause of the refusal is not known.

**Fix:** when the write is refused and nothing is there (`r.now` null), and when the look fails, put the moved version back, as for an error. The way back asks the same condition and may be refused by the same view (in my run it would be): where `rename(to, key)` does not answer `moved` and a HEAD still shows nothing, `s3.copy(to, key)`, which asks no condition; the kept copy stays. Then null (409) as now, and the next sync tries again. A server that dies between the two steps cannot do this; there the next sync of the device puts its save in (seen), which is good enough. A stand-in for the test: conditions on a key held against what was there before the last move.

### Fix agent answer

Taken, red first; the stand-in has `faults.behind` now (conditions hold against what was at the key before its last move, for good).

- **An error, or a look at the moved version that fails:** the version goes back, by a move, or by a copy where the move is refused and nothing is there (`putBack`).
- **Refused, and nothing there:** not put back, but the save here goes in. With such a store the way back and a 409 leave the player where they were: at each sync again. By then the old version is safe under its own key. The store's move is asked once more for the name: if a version is there after all, it is kept as well; then the save is written without a condition (`putFile`, or `copy` of the upload).
- **What that leaves open:** a version that another *server* writes between that move and the write right after it would be gone over unseen. Uploads through the same server wait their turn. Your `copy(to, key)` has the same gap, and so has a store without the conditional move today.

## C608: the version moved away is deleted without knowing that the store looks at If-Match

**Where:** `web/cloud.mjs` `setAside`: `if (known) await s3.delete(to, { ifMatch: was.etag })`.

**What goes wrong:** the comment rests on the condition: where the store refuses the ETag again, the copy stays. `s3.mjs` says that a store may ignore If-Match on a DELETE, and that `cloud.mjs` finds out first (`deleteHonoursIfMatch`). Here it does not. A store that ignores it deletes the only copy of a version of which the code has just said that HEAD's word on it is in doubt.

**Run:** the stand-in store with `deleteIfMatch: false`, the branch's own case "this device's own version, refused so": nothing is kept (with the default store 1 is kept, as the test asks).

**Severity:** P3: it needs such a store, and a HEAD that is wrong about the moved version as well.

**How sure:** certain for the code; whether Tigris looks at the condition the server's log says at its first use.

**Fix:** `if (known && await deleteHonoursIfMatch())`; else it stays, 30 days.

### Fix agent answer

Taken, in another way, since on a store that ignores the condition (or refuses it) one's own version would stay each time: no condition is asked. The moved version is deleted only when its bytes, read from the store and unpacked, have the fingerprint of the version the page went on from (`unpackedSha`). Other bytes: kept, and the player is told. No fingerprint, or a read that fails: kept. Tested with both kinds of DELETE.

That also answers your first small point: own versions no longer push another device's out (test: seven uploads on a store that always refuses; the other device's version is still kept, and is the only one). It costs one read of the save by the server, in this case only. The second: `shortTag` takes only text now.

## The author's four points

1. **Between the two moves.** Another device that syncs then sees no save: it marks its own as not in the cloud, sends nothing, and gets the new one at its next start (seen). If it has changed its save, that goes into the free place, the first device is refused and keeps both. In the random rounds (301 versions that had reached the cloud, 51 moves) every one was in the cloud, kept, or had been played on from; one round had an empty place at the end of the faults, filled by the next sync.
2. **`replaced` with the moved version's stamp:** right; `trimReplaced` keeps the newest of two equal ones, and that is the moved one.
3. **An unseen version under "replaced", not "(other device)":** nothing is lost and the page says so. Fine.
4. **2 s inside the turn:** only this save's uploads wait, and only in this case. Fine.

## Small points (no answer needed)

- If the store refuses its ETags for good, each upload of one's own save leaves a kept version of itself. Three are kept of a save, so another device's version, for which the page promised 30 days, is pushed out by the third.
- `shortTag` takes `base` from the request as it comes: a number or an object there now gives 500 where it gave 409. The page always sends text.

## What can a player no longer see or do after it?

Nothing by design. In the case of C607 the save is no longer in the cloud's list.
