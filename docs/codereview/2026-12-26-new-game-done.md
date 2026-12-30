# claude/new-game-done @ 72b6e90e: a small new game counts as made too

26 December 2026 (UTC). Reviewer 2. On claude/visit-end-real-engine b232b621, which is ready (`2026-12-26-visit-end-numbers-page.md`). **Verdict: ready.** No finding. CI is green: Web 52006915867, Vault 52006918007.

Read: the whole diff (one real change in `web/loader.js`), `lastvisit.js`, and in the engine `display.c:345-415` (the steps' lines and `rt_web_progress`).

**A big new game cannot count as made while it is still being made.** Two things hold it. In `create_game` 0x828110 the days are run first (0x5cc850, called at 0x829fd9; "Creating Shortlists" is at its end), and only then is the word "in play" set (0x829fe3; `docs/research/2026-10-14-game-creation-inventory.md`, section 3). So when `madeHere` says yes, that work is done; the second that the author saw is the step staying open until the game next waits for the player. And while a named step is open, `rt_web_progress` is 0 or more, so `followMade` waits. A step not named yet (under 2 s) gives -1, but by then the first reason holds. On top come the two minutes of `lastvisit.js`.

**Twice is not possible:** the log's line and the engine's word both go through `newGameMade`, which asks `makingNew` first. An engine without these two functions behaves as before.

Run on 72b6e90e: `app-check.mjs`, all ok. With the progress condition taken out, "its last step still runs: marked" fails, as it should. Two visits of my own with the stand-in: a second small new game in one visit is marked while it is made and counted when made; a small new game after a save was loaded stays marked, as before this change.

Not run: the real engine (no game files here).

Small points (no answer needed):

- After a save was loaded in the visit, `madeHere` stays no, so a small new game made then keeps its mark: a later stop is still told as one of a new game. As before the change.
- `newGame()` in `lastvisit.js` does not take back a `newGameDone()` whose two minutes still run. A new game begun within two minutes of another one loses its mark while it is made. Also from before, but a small game can now start those two minutes too. `doneAt = null` in `newGame()` ends it.

What can a player no longer see or do after it? Nothing. An iPhone player who made a small game no longer reads the line about stops during new games for a stop that was none, and the screens are kept for a start without a connection after a small new game too.
