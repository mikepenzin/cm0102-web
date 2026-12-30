# Review: claude/all-options-in-settings @ 64bf3324, then 1d40961e

Date: 24 December 2026 (UTC). Two commits on main 6a29a80e.

**Verdict after the second look (1d40961e): C519 is Fixed, nothing open. Ready to merge once CI on this head is green (it was running).** main c2ac95d4 is merged in: the merge is what git makes of the two by itself, and outside `web/` the tree is main's.

**Verdict of the first look: one finding, C519 (P3): a start without a connection freezes a signed-in player's old choices in the browser, and the next such start brings them back. The rest is right.**

**Read:** all of `gameoptions.js`; the diffs of `loader.js`, `cloud.mjs`, `account.js`, `settings.js`, `index.html`; the German and French texts; the new tests.

**Run here:** `gameoptions.test.js` and `cloud.test.js`, 64 of 64; the store of main beside the branch's through starts with and without a connection (C519). CI on this head is green in all jobs.

**Not run:** `settings-check` and the other browser checks (CI has them), the real engine, Safari, a real phone. The other eight languages were not read.

## C519: after a start without a connection, later ones bring back old choices

**Where:** `web/gameoptions.js` `start`: `if (!who()) { … writeJson(LOCAL, { ...readLocal(), ...mine }); … }`, called at every start in `web/loader.js` `runEngine`.

**What goes wrong:** `who()` is empty for a player who is signed out, and also for a signed-in one whose `/api/me` did not answer (no connection, or the server away for a moment): `account.me` is then null. `start` takes that player for a signed-out one and copies every line of settings.txt that is no default into the browser's own copy (`cm0102-game-options`). Nothing takes them out again: with a connection, changes go to the account alone. The next start without a connection reads that copy (`current`) and writes the old values over settings.txt, which had the newer ones.

On main nothing was written there at a start, so settings.txt kept the last choices.

**Run:** the two stores, one account with Goal difference on, Substitutes and Squad columns changed from their defaults:

| | main | branch |
| --- | --- | --- |
| start without a connection | on, five, three | on, five, three, and copied into the browser |
| with a connection: all three turned back | off, off, two | off, off, two |
| next start without a connection | off, off, two | **on, five, three** |
| next start with a connection | off, off, two | off, off, two |

(The store does not look at the values; "five" stands for any choice of Substitutes.)

**What a player sees:** options they turned off are on again when they play without a connection. For most that is a matter of looks. A rule of a new game (Substitutes, European squad of 30 and the like) is taken by a new game started then, and stays in it.

**Severity:** P3. **How sure:** certain for the store; that `account.me` is null without an answer is read in `account.js` (`refresh`), not run in a browser.

**Fix:** at the start take something over only when the server has answered: signed out is `{ user: null }`, no answer is null. A test: start without an answer, change with one, start without.

### Fix agent answer

Right, and fixed at 1d40961e. `start` takes nothing over when the server has not answered (`me()` is null); signed out is `{ user: null }` and works as before.

Tests, each red without the fix: the three starts in `gameoptions.test.js` ("C519 …"), and in `settings-check`, on a computer and at phone width, a start with `/api/me` refused and Goal difference on in settings.txt: the game keeps it and nothing is in `cm0102-game-options`. So that `account.me` is null without an answer has now been run in a browser too.

Left as on main: a change that the player makes while there is no answer is still kept in the browser (`keep`), and counts again at a later start without an answer.

The search: decided by the orchestrator, for everyone from the start; the line is beside it in `settings.js`. The same head has c2ac95d4 (claude/nifty-mendel-llnd8p) merged in, with no conflict.

### Reviewer verdict (24 December 2026): Fixed (1d40961e)

The three starts of the finding, run again on the new store: what was turned off stays off, and nothing is copied into the browser. A signed-out player's options are taken over as before. `gameoptions.test.js` and `cloud.test.js`: 65 of 65. What stays, a change made while there is no answer counting again at a later start without one, is as on main.

## Looked at, no finding

- **The merge on the server:** `fill` under what the record has, `changes` over it, both cleaned; what the server does not know stays, with a limit of 200.
- **The site's present code on the same store:** its server drops the thirteen at a write, and the next start in a browser that has them puts them back, as the README says. Its page never sends them.
- **Two devices, a queue that waits, a page with an old copy of the account:** only what was changed goes up.
- **Auto Save's line:** byte 5, bit 0x20 of game.cfg is bit 0x2000 of the word at 4; without a file it says nothing.
- **The search:** the locked line stays for a locked option; Escape empties the field before it closes the window.

## Small points (no answer needed)

- A change in Settings, and the same option put back in the game's own box before the page's next look (2 s): the file is then as before, so the page sees no change, and the account keeps the first one.
- What someone changes signed out goes over the values of whoever signs in next in that tab, also another person. The author names the like for `fill` only.

## For the orchestrator

The search field is new, and is for everyone at once. CLAUDE.md sends every new feature to Club Legends first. The code names your decision for the thirteen options, not for the search. If the owner has not said so, it needs asking. (Answered: the search is for everyone from the start; the orchestrator decided it and says that the owner is told.)

## What can a player no longer see or do after it?

Nothing, but for C519. The old note under Auto Save's row is behind its ⓘ now, in more words.
