# Review: claude/site-poll @ 38b47790, the server side

26 December 2026, 11:10 (UTC), by the second reviewer. Base of the branch: 2ff2b223. The page's side (the card, the window, the languages) is not in this review.

**Verdict: the server side is READY, no finding.** Two things before the merge:
1. **main has moved** (now d779b7f7), and the merge has one conflict, in web/server.mjs (line 63: one of the long lists of files). The green CI (10 of 10, run 51937067439) is of the branch without it, so CI is needed once more on the merged head. In that list, every file of both sides must stay.
2. **The privacy page's new part needs the owner's yes,** as the branch says itself. It is right, sentence by sentence, against the code.

**Read:** polls.mjs, polls.js, poll.js, `pollRoute` and the admin's route, sharedfile.mjs, early.mjs (`stand`, `allows`, `plan`), `liveSession`, `ownLevel`, admin-polls.js, the MCP tool, the privacy part, the window's `send`.

**Run here:** polls, early and server tests: 70 pass. And the real polls.mjs with the real early.mjs on one store, main site and preview side by side:

| | A player on the main site | An admin on the main site | The preview |
|---|---|---|---|
| Before the release | 410 | taken, in the tests' file | taken, in the tests' file |
| Released | taken, in the result | taken, in the result | taken, in the tests' file |
| Taken back | 410, the result stays | taken, in the tests' file | taken, in the tests' file |

300 answers at once on one machine: all counted. No address in the log or in the store.

**Not run:** the real bucket, a browser, the merge with main.

## What was asked

- **Nothing identifying is kept or logged:** right. Every name in the files is from a fixed list, the request's other fields are not read, the browser's name gives only computer or phone, the address is only in memory, scrambled with a salt of the process, and goes with its hour by a timer. The page writes no line of the log about the poll, so an error report does not say it either.
- **The level** is the account's own; not read, it is `unread`, also when the account's record itself can't be read.
- **410 after Take back:** right, within a minute (early.mjs keeps its days that long).
- **The live code beside it:** it reads neither `polls/` nor the new key.

## Small points (no answer needed)

- **Take back closes the main site's poll only.** On the preview it stays open, because the preview shows every feature. Its answers go to the tests' file, so the result is safe; the README says "closes the poll" without that.
- **An answer can count twice** when the store takes a write but its answer comes too late (30 s): the player reads "Not sent. Try again" and sends again (run: 503, and the count had gone up). Rare, and one answer.
- **The limit does not stop someone who wants to bend the result:** it counts an IPv6 home network as one, and one person can have many of those. For a question of taste that is fine; the owner should not take a sudden jump on one day for players. "By day" shows it.

## What can a player no longer see or do after it?

Nothing on the server's side.
