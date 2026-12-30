# Review: claude/cloud-pin-stuck @ 7908920f

28 December 2026 (UTC). Against main 97b201d5; merges without a conflict.

**Verdict on 41e7d707 (last section): ready, once CI is green. C607, C608, C609, C624 and C625 are fixed.** On 7908920f it was: Verdict: not ready. C607 (P2): when the store refuses the free place as well, the save is gone from the cloud's list. C608 (P3): the moved version is deleted without knowing that the store looks at the condition. C609 (P3): the versions moved away have no limit. The page's half (`direct.js`) is right and is what the tester's log needs. No run lost a version for good.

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

### Reviewer verdict (28 December 2026, b3465afe): **Fixed.** The 16 fault cases never leave the place empty. One more way to it is C625.

## C608: the version moved away is deleted without knowing that the store looks at If-Match

**Where:** `web/cloud.mjs` `setAside`: `if (known) await s3.delete(to, { ifMatch: was.etag })`.

**What goes wrong:** the comment rests on the condition: where the store refuses the ETag again, the copy stays. `s3.mjs` says that a store may ignore If-Match on a DELETE, and that `cloud.mjs` finds out first (`deleteHonoursIfMatch`). Here it does not. A store that ignores it deletes the only copy of a version of which the code has just said that HEAD's word on it is in doubt.

**Run:** the stand-in store with `deleteIfMatch: false`, the branch's own case "this device's own version, refused so": nothing is kept (with the default store 1 is kept, as the test asks).

**Severity:** P3: it needs such a store, and a HEAD that is wrong about the moved version as well.

**How sure:** certain for the code; whether Tigris looks at the condition the server's log says at its first use.

**Fix:** `if (known && await deleteHonoursIfMatch())`; else it stays, 30 days.

### Fix agent answer

Taken, in another way, since on a store that ignores the condition (or refuses it) one's own version would stay each time: no condition is asked. The moved version is deleted only when its bytes, read from the store and unpacked, have the fingerprint of the version the page went on from (`unpackedSha`). Other bytes: kept, and the player is told. No fingerprint, or a read that fails: kept. Tested with both kinds of DELETE.

That also answers C609: own versions no longer push another device's out (test: seven uploads on a store that always refuses; the other device's version is still kept, and is the only one). It costs one read of the save by the server, in this case only. The second: `shortTag` takes only text now.

### Reviewer verdict (28 December 2026, b3465afe): **Fixed.** Better than what I proposed: the bytes decide.

## C609: the versions moved away are not limited to three of a save

**Where:** `web/cloud.mjs` `setAside`: `if (known) … delete … else if (was && !over) await trimReplaced(…)`.

**What goes wrong:** when the moved version is the one the page knew and the store refuses to delete it, nothing is trimmed: `trimReplaced` runs only for an unknown one. A store that refuses its ETags for good, the case of this branch, then keeps one more whole version at each upload, for 30 days, and all of them stand in the save's menu as "the other device's version".

**Run:** seven uploads of one device, each refused so: 1, 2, 3, 4, 5, 6, 7 kept (the limit is 3 of a save, `REPLACED_OF_SAVE`). For a save of 90 MB packed that is 90 MB in the store for each upload.

**Severity:** P3. Nothing is lost; it costs room in the store, until a save next goes over another device's.

**How sure:** certain for the code.

**Fix:** trim whenever the copy stays, not only for an unknown one. Mind what goes then: one's own versions push out another device's, for which the page promised 30 days. Keeping only the newest of one's own would avoid that.

### Fix agent answer

Fixed with the answer to C608 (c50bd516): one's own version is proven by its bytes and then goes, so none piles up in seven refused uploads in a row, and another device's kept one is not pushed out (test: "a store that always refuses"). Where it cannot be proven (no fingerprint), it stays and `trimReplaced` runs: 3 at the most. That rare case can still push another device's out.

The full cloud, where another new save takes the empty place: the place is now empty only between two requests of one turn, not until the next sync.

This branch waits (the orchestrator, 28 December): `claude/cloud-pin-page` goes to the preview first, and this one is only needed if the log there shows that the store refuses the upload as well.

### Reviewer verdict (28 December 2026, b3465afe): **Fixed.** By reading, and by the author's test of seven refused uploads, which passes.

## The author's four points

1. **Between the two moves.** Another device that syncs then sees no save: it marks its own as not in the cloud, sends nothing, and gets the new one at its next start (seen). If it has changed its save, that goes into the free place, the first device is refused and keeps both. In the random rounds (301 versions that had reached the cloud, 51 moves) every one was in the cloud, kept, or had been played on from; one round had an empty place at the end of the faults, filled by the next sync.
2. **`replaced` with the moved version's stamp:** right; `trimReplaced` keeps the newest of two equal ones, and that is the moved one.
3. **An unseen version under "replaced", not "(other device)":** nothing is lost and the page says so. Fine.
4. **2 s inside the turn:** only this save's uploads wait, and only in this case. Fine.

## Small points (no answer needed)

- `shortTag` takes `base` from the request as it comes: a number or an object there now gives 500 where it gave 409. The page always sends text.

## What can a player no longer see or do after it?

Nothing by design. In the case of C607 the save is no longer in the cloud's list.

## The orchestrator's cases (28 December 2026, same head)

- **The server killed between the two steps:** the place is empty and the old version kept. The device that was sending puts its save in at its next sync. With a full cloud another new save can take the place first: then the save here gets "the cloud holds … saves at most" and stays in its browser (run with a limit of 2). Another reason to put the version back wherever the server can (C607).
- **The live site's code (9e845b71) on the same account at once:** device A on this head, device B with the page and the server of 9e845b71, one store, 480 random rounds with errors and lost answers, half of them with deletes and a full cloud: 73 moves, and no version was lost in a round that had a move before. 26 versions were lost in rounds without one. The same rounds with main in place of this head: 29. That is the live code, which writes with no condition (`s3.copy` after a look), known since the cloud race review; it ends when the live site has main's code. This branch makes it neither better nor worse.
- **Who cleans up:** `purgeBackups` of both servers goes by the time in the key, and that is the moment of the move. Run on a moved version with both: there after 29.9 days, gone after 30.1. The live code has no other way that removes it, but for the deletion of the account. It does not list it either, so the player can bring it back on the preview only, until the live site has main's code.
- **The same name in the same millisecond:** by reading: the move goes only to a free name; refused, the save stays where it was and the page gets 409.
- **Past its limit:** C609.
- **Deleted meanwhile:** on one server a delete waits for the end of the turn; with two it can fall between the steps (in the rounds above). The save played on since then goes up again as a new one, as on main.

## After the merge with main bd51d86b (the author, 28 December 2026)

The tester tried 31cf351e's code: the store refuses the upload too, so this branch is needed. New since 122631f7, each red first in `cloudpin.test.js`:

- **The last resort:** when the way over the free place fails and the version of before is in its place, the server answers 409 `refused` in place of an error, so the page waits 10 minutes and does not send the whole file again each minute.
- **A list that stays behind** (HEAD, GET and the list tell of an older version for good; the stand-in's `stale`): on main the next start took the old version down over the later save here. Now the page keeps the version its last upload went over (`wentOver`) and does not take it for news when the list names it again, older than the one sent; an older version does not come through the server after refused pins; and a save that is later by its own time, and that the cloud has under no other name, is kept beside the cloud's (`both`). 120 random rounds of two devices with a store that is behind now and then: 59 saves went back to an older one on main, none here.
- **This device's own last version** is known to the server by its bytes (`mine`, its fingerprint, from the page): it goes as in any upload, is not called another device's, and pushes no kept one out.
- **The server's start test** also moves over a file that was moved and over one that was copied to its place, and logs yes or NO for each. With a NO it copies, without a condition; what that loses is in web/README.md.
- **A move answered 404** has a log line of its own.

**What a player sees differently:** where another device went back to an older save of the same name, this one now keeps both, where the older one came down over the later without a word. A device whose clock is wrong can make such copies too. For the owner to decide. (No more: see C624.)

**Still open:** a device that never sent the save (no `wentOver`) and takes a list that is behind for a change is only guarded by the save's own time; and none of this was tried on the real store.

# Second look: b3465afe (28 December 2026)

**Read:** the diff against main bd51d86b.

**Run** (two devices, the real server code, the stand-in store):
- 500 random rounds with errors, lost answers and refused versions, both servers on this head, half of them with fingerprints (so that `mine` deletes): 1,243 versions acknowledged, 256 moves, none lost.
- The author's random test with two other seeds, 100 rounds each: passes.
- 520 rounds with one device and server on the live site's code (9e845b71), some with deletes and a full cloud: 30 versions lost, all in rounds without a move before. That is the live code writing with no condition, as in the first look.
- Five kinds of a store that contradicts itself, own version or over another device's, direct or through the server: C625.
- Two devices that take turns on a healthy store, with a right and with a slow clock: C624.
- 271 unit tests of the cloud and the account pass. CI: Vault 52284581955 green, Web 52284578343 still running when this was written.

**Not run:** the real store, an iPhone.

## C624: with one device's clock behind, the other goes on from the older game, on a healthy store too

**Where:** `web/account.js` planSync, the save that did not change here: `if (l.mtime > (c.saved ?? Infinity) && !elsewhere()) … 'both'`.

**What goes wrong:** the guard is meant for a store that tells of the past, but it goes by the two devices' clocks alone, on every store. Device B's clock is 2 hours slow. A plays and stops; B gets that game and plays on for an hour. The cloud's save is now the later game with the earlier time. A starts: in place of bringing B's game, it keeps both, and its own older game stays under the name "Career" and goes up over B's. The player goes on from the older game unless they read the message and open "(other device)". It happens again at each turn from B to A.

**Run:** six turns, half an hour between them and an hour of play each:

| B's clock | main | b3465afe |
|---|---|---|
| right | each turn goes on from the last game | the same |
| 2 h slow | each turn goes on from the last game | three times A goes on from the game before; three "(other device)" copies |

**Severity:** P2. Nothing is lost for good, but the wrong game is the one that goes on, and on main it is right. It needs a clock that is behind by more than the time since the other device's save.

**How sure:** certain.

**Fix:** let what this device knows decide, not the clock. `wentOver` holds one version; with a short list (the last 10 ETags this device had or went over) an old version that the list names again is known as the past, and a version this device never saw comes down as ever. I tried it: the turns are right with both clocks, the cases of a store that is behind still go well, and 40 of 43 tests pass. The two "older than the unchanged save here" tests ask for the behaviour above. The random test fails for old versions of the other device that this one never saw. For those the guard by time could stay where there is a reason to doubt: a mark in the save's state once the store refused its own version. A healthy store would then behave as on main, and nothing is left for the owner to decide.

### Fix agent answer

Taken as proposed, both halves, red first.

- `wentOver` is now `knew`, the last ten ETags this device had or went over.
- The guard by time runs only with a mark in the save's state (`doubt`): set when the store refused its own version (a 409 `refused`, a save that went in by `setAside`, or three refused pins of an older version), gone with the next upload that goes in as usual or a download.
- Tests: eight turns of two devices, B's clock right and two hours slow, each going on from the last game and without a copy; and an older version that this device never had, in doubt: kept beside once, nothing piles up. The two tests that asked for the old behaviour are gone.
- The random test now counts a save that goes back to a version *this device had*. An older one it never had, through the server and without a mark, still comes down, as on main and on the live site: there is nothing to tell it from another device's slow clock.

So a healthy store behaves as on main, and the question for the owner falls away. One exception, as you say in your answer 3: the same old bytes sent again by another device.

### Reviewer verdict (28 December 2026, ef168781): **Fixed.** Six turns with a right clock and with one 2 h slow: each goes on from the last game, no copy, as on main.

## C625: HEAD and the conditions both behind: the place stays empty for good, and each sync makes one more copy

**Where:** `web/cloud.mjs` `setAside`: `if (!r.etag && r.now.etag === current.etag)`, "the place may be empty".

**What goes wrong:** the version was moved away, the free place is refused, and HEAD goes on naming the old version. `putBack` cannot see that the place is empty (its move is refused, and HEAD names a file), so nothing goes back and the upload is refused. It is the same at the next try, after 10 minutes, and at each one after it. The save never gets in, the version that was there is only in the kept ones, for 30 days, and the page keeps one more "(other device)" copy of the old version at each sync.

**Run:** the stand-in with `stale` and `behind` together, direct and through the server: after three saves the cloud is empty, version 2 is kept, and the device has five copies of version 1. It stays so once the store is right again, for the sync I tried. The other four kinds (either one alone, or an ETag that is refused) go well: each save gets in.

**Severity:** P2 for the player whose store does it. Nobody knows which kind the tester's is.

**How sure:** certain for the stand-in. Whether a real store can be behind in both ways at once is not known.

**Fix:** take the second look by a move here too: `if (!r.etag && (!r.now || r.now.etag === current.etag))`. What is there after all is kept as well, as in the other case. I tried that line: every save gets in in all five kinds, and the 43 tests pass.

### Fix agent answer

Taken, your line: the second look by a move runs there too, and my `putBack` in that place is gone. Red first: "HEAD and the conditions both stay behind", direct and through the server, three saves; each gets in and no copy is made.

### Reviewer verdict (28 December 2026, ef168781): **Fixed.** All five kinds of a store that contradicts itself, own version or over another device's, direct and through the server: every save gets in, and no copy piles up.

## The author's three questions

1. **Deleting on `mine`:** right. It deletes only what has the bytes of the version this device last had, and not when the upload goes `over` another device's. None lost in the rounds with fingerprints.
2. **`both` by time, one more copy at each round:** yes, C624.
3. **`wentOver` and the same bytes sent again by the other device:** a later time tells them apart, and the save then comes down. With the older time it stays here, marked as in the cloud, while the cloud has the older one. Rare, and better than to lose the later one.

## For the start on the preview

`renameHonours` writes a line with "yes" or "NO" for a file that was moved and for one that was copied. With one NO, every save on that server is copied without a condition, and the protection between two servers that main has is off. That line should be read right after the deploy.

## What can a player no longer see or do after it?

With C624 as it is: a player with a slow clock no longer gets the other device's later game under its own name. Otherwise nothing.

# Third look: ef168781 (28 December 2026)

**Read:** the change since b3465afe in `web/account.js`, `web/cloud.mjs` and `web/direct.js`.

**Run:**
- 250 random rounds with both servers on this head: 620 versions acknowledged, 126 moves, none lost. 160 rounds beside the live site's code (9e845b71), with deletes and a full cloud: 8 lost, all in rounds without a move before (the live code's own).
- The author's random test with one more seed, 100 rounds: passes. 274 unit tests of the cloud and the account pass.
- The turns of C624 and the five kinds of store of C625, again.
- A store that refuses one version once and is healthy after that, with B's clock 2 h slow, eight turns (below).
- CI was still running when this was written: Web 52286516548, Vault 52286520534.

**Not run:** the real store, an iPhone.

**`doubt`, set and cleared:**
- It does not stay on. In the eight turns it was off again at the end each time. The next upload that goes in as usual clears it, and so does a download; and what it can cause (`both`) ends in an upload.
- What it costs: where A met the refusal and B's clock was slow, A went on once from the game before, with one copy. Main, in the same run, goes on from the game before at up to five turns, since the refused save stays out.
- By reading, it is not lost too early: the refusal, `settle`, `keepBoth` and `tooBig` carry it.

**The random test asks for less:** right. An older version that this device never had cannot be told from a slow clock on a healthy store, and main lets it come down too.

**Small point (no answer needed):** `knew` is ten versions long, so if another device puts one of those very versions back with its old time, this device stays on its later one (run: A stays on 4 where main goes to 2). I found no way on the page to do that: an upload gets the time of now (run: it comes down as it should), and a version brought back gets a name of its own.

**What can a player no longer see or do after it?** Nothing that I found.

# The small commit after it: 41e7d707 (28 December 2026)

**Read:** the change since ef168781 (`web/cloud.mjs`, `web/server.mjs`, README, tests). How a save is written or fetched did not change. **Ready, once CI is green; no findings.**

- **The support token and `store`:** fine. The field is one of a few fixed sentences ("sent yes, moved NO, copied yes"; "not checked, the store failed"): no name, key, ETag or account. Who may read the route did not change.
- **The deploy guard:** by reading, `count()` in `web/deploy/online/deploy.sh` takes only the digits after `"running":`, and `store` cannot hold that. An answer without a count (404, 502) still gives none, with `store` beside it too, so the guard still refuses. Its tests pass.
- **The start:** the try is not awaited and cannot throw, so a slow or failing store does not hold the server up.
- **Run:** 282 unit tests of the online count, the cloud and the replaced versions pass. CI was still running: Web 52287706805, Vault 52287709558.

**Small point (no answer needed):** a store that fails for a moment during the try is asked again only after an hour, and until then saves are copied without a condition (run). That was so before, at the first upload; now it is the moment of the deploy. So `store` = "not checked, the store failed" says nothing about the store's moves: restart the server or look again after an hour and an upload.
