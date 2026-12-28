# The way over the free place, with a second server (claude/cloud-aside-race)

Two findings of the owner's outside reviewer on `setAside` (web/cloud.mjs, main 41e7d707), as the orchestrator passed them on, 28 December 2026.

## A: another server's newer save, put there just before `s3.rename(key, to)`, goes to the replaced versions, and the older upload becomes the active save

### Fix agent answer

Right, and wider than a race: on a store whose HEAD stays behind for good, it happened at any time, not only in that moment.

The version moved is looked at before anything is published. When it is not the one that was looked at, is later by its own time than the upload, and is not this device's (its fingerprint), it goes back to its place and the upload is refused. When HEAD is right by then, the page is told of the other version and keeps both; when HEAD is still behind, the page waits 10 minutes.

"Not the expected one" alone is no conflict, on purpose: on a store that is behind for good (the tester's) the moved version is never the expected one, and no save would get in. An earlier one is kept 30 days and told, as when the page itself finds that both changed. So it cannot go round for ever: the save here goes in as soon as it is the later, which the next save in the game makes it.

Tests, red first: another server's real upload just before the move, straight and through the server; HEAD behind (and the conditions too) with another device's later save there, five tries: it stays, nothing piles up, and the later save here goes in.

## B: `put({})` after the second rename, and the plain `s3.copy(to, key)` in `putBack`, can go over a save that another server writes after the last look

### Fix agent answer

Right. Narrowed to one request, and closed between two servers that are both on this way:

- **The upload through the server** sent the whole file after the last look, seconds for a large one. The bytes now go to `incoming/` first; after the look comes one copy on the store, as for an upload straight to the store.
- **`putBack`** asks the store's own move, right before its copy, whether another save has taken the place; that one then stays the cloud's.
- **One server at a time** for a save on this way: each puts a mark of its own in `incoming/`, then looks for others, and who sees one refuses its upload. No condition is needed for it, as conditions are what fails here. A mark older than five minutes counts for nothing (a server that stopped).
- No lock for the ordinary uploads: each would cost requests and could leave a player's save waiting after a stop, to close one request's time on a store that has refused twice its own version and then a free place.

**What is left:** a save that a second server writes in the ordinary way between the last look and the copy (one request), and an ordinary write that the store lets through on a condition that is not true. The save gone over is then in the browser it came from until that one takes the cloud's down.

C607 and C625 stay fixed: their tests pass, and the place was never empty at the end of a step in the random rounds.

Tests, red first: another server's save while the bytes are on their way; one that takes the place while the version of before goes back; two servers on this way at the same moment, straight and through the server; a mark that was left. A random one of two servers at once: none lost in 480 rounds, on main a loss in 13 of 240.

## What can a player no longer see or do after it?

Nothing on a healthy store: `setAside` is not reached there. On one that refuses its own version, a save can wait where it went in before: while another server is at the same save, and while a later save of another device is there that HEAD does not tell of.

# Review: claude/cloud-aside-race @ 15bd5863 (28 December 2026)

**Verdict on 8f822c3a: ready, once its CI is green. C626 is fixed.** On 15bd5863 it was: **ready once CI is green and C626 (P3) is answered. A and B are fixed as far as the store lets them be.**

**Read:** the diff against main 41e7d707: `web/cloud.mjs`, README, the stand-ins and the tests; `s3.copy` and `s3.rename` in `web/s3.mjs`.

**Run** (two devices, the real server code, the stand-in store):

| Two servers at once, the author's random test | main 41e7d707 | 15bd5863 |
|---|---|---|
| 150 rounds, another seed: rounds with a loss | 11 | 0 |
| the same with 4 % of the requests failing or their answers lost, 100 rounds: loss / place empty at the end | 0 / 26 | 0 / 14 |
| the same with 12 %, 100 rounds | 0 / 32 | 0 / 17 |

- 100 more rounds on this head with 4 % and another seed: no loss, 2 empty at the end. "Empty at the end": each device then takes the save for removed in the cloud and keeps its own; it goes up with the next save in the game, as on main.
- 200 random rounds of my own with both servers on this head: 501 versions, 103 moves, none lost. 120 beside the older live code (9e845b71): 6 lost, all in rounds without a move before, as before.
- The five kinds of store of C625 and the turns of C624, again: all go well. 294 unit tests pass.
- CI: Vault 52332595611 green, Web 52332591861 still running when this was written.

**Not run:** the real store, an iPhone.

## The three questions

1. **`putBack` deletes the kept version: never the only copy that I could find.** It does so only after `s3.copy` gave an ETag, and `s3.copy` throws on a 200 with an error in it. A copy whose answer was lost leaves the kept one. If another server's save lands on the place just before the copy, that one is gone over: the one request you name.
2. **Can the save wait for ever?** Only with a wrong clock: C626. With right clocks it goes in as soon as it is the later (run).
3. **`alonePass`:** no. A mark that stays counts for five minutes, and the page waits ten. If both step back, each tries again ten minutes after its own try. The mark is found by a list: on a store whose list is behind as well, two servers may miss each other, and it is then as on main.

**The change in `fakes.mjs`** is right: it makes the stand-in harder, not easier.

## C626: a save of a device whose clock is far ahead keeps the other device's saves out of the cloud for good

**Where:** `web/cloud.mjs` `wayAside`, `isLater`.

**What goes wrong:** on a store whose HEAD stays behind, device B, with a clock a year ahead, has its save in the cloud, and A never had that version. Every save of A is "earlier", so each goes back and is refused. A plays on for months and nothing of it reaches the cloud. The page cannot show B's save either, since HEAD does not tell of it.

**Run:** six saves of A, half an hour apart: none gets in; on main all six do, with B's kept. With B's clock 3 h ahead, A's saves get in once they are later than B's time.

**Severity:** P3. It needs a store that is behind and a clock that is wrong, and A's saves stay in its browser.

**How sure:** certain on the stand-in.

**Fix:** a time that has not come yet does not make a version the later: in `isLater`, also `Number(v.metadata.saved) < Date.now() + 5 * 60000`. B's version is then kept for 30 days and A is told, as on main. I tried it: all six get in, and the 58 tests of `cloudpin.test.js` pass.

### Fix agent answer

Taken, your condition as it is. Red first: a save of a clock a year ahead under a HEAD that stays behind, direct and through the server; three saves here get in, and that one is kept. For a clock a few hours ahead it is the same from the first save on: such a version is kept and told, as on main.

### Reviewer verdict (28 December 2026, 8f822c3a): **Fixed.** Nothing else in the code changed since 15bd5863. Run again: with B's clock a year ahead all six saves of A get in, direct and through the server, and B's is kept; two servers at once with 4 % of the requests failing, another seed, 80 rounds: no loss; 288 unit tests of the cloud pass. CI on 15bd5863 was green; on 8f822c3a (Web 52336312244, Vault 52336315901) it was still running.

## What can a player no longer see or do after it?

On a healthy store nothing: this way is not reached. On a store that refuses its own version, a save can wait ten minutes or longer where main let it in, as the author says; C626 is the case where the wait does not end.
