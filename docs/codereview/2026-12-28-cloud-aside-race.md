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
