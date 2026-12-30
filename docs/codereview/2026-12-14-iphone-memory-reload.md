# Review: claude/iphone-memory-reload at 0826134f (from main 903839b; checked merged with main 943d53c6)

Reviewed 2026-12-14 20:30 UTC. Full review (page loading).

## What I checked

- **Merged with main 943d53c6.** One conflict: `web/server.mjs` `PAGE_FILES`. Main added `pcsave.js`, and the branch
  adds `memreload.js`. I resolved it in a scratch worktree by keeping both. The author's own merge must do the same.
- **Tests.**
  - `node --test test/memreload.test.js`: 8 pass, on the branch and merged.
  - `npm test` merged: see the note appended below.
  - CI has no run on 0826134f.
  - I did not run page-check (it needs the engine and game files).
- **Loops.**
  - The note is written and read back before the reload (`memreload.js` `reloadOnce`), and taken off at the start of
    the next load (`takeReloadNote`, `loader.js`:103). So the load that comes back cannot reload again: the box comes.
  - The hop has its own 10-minute note (`HOP_AGAIN_MS`, `loader.js`:1792).
  - The worst chain is hop, reload, hop (only if 10 minutes have passed since the first hop), reload, then the box.
    That is finite.
  - A player's own reload after the box allows one more automatic reload. That is two loads per click, never a loop.
- **Blocked sessionStorage.** `tabStorage` is null, or `setItem` throws or does not keep the value. Then there is no
  note and no reload, and the box comes. Tested ("no storage, or one that does not keep the note").
- **Saves and sync.**
  - At this point the engine has not started, so the only writes are the move (`moving`, counted around
    `receiveMove`) and `storeEverything` (`storing`). Both gate the reload, for at most 30 s, and then the box comes
    with no note left.
  - The cloud sync starts only with the engine.
  - A `?move=1` load clears its address before the move (`history.replaceState`, :358), so the reload does not start
    the move again.
- **Two tabs and the hop.** The note is per tab (sessionStorage), so another tab is not touched. The hop's return
  keeps the origin, so both notes are read in the same storage.
- **Mid-game.** The out-of-memory refusal of a running game still goes to `memoryRefused` (:2237). Only `engineFailed`
  calls `refusedAtStart`.

## C146: the automatic reload wipes the move's result card ("Your saves are here now", or the files that did not move)

- Commit: 0826134f.
- Files: `web/loader.js`:1818..1826 (`refusedAtStart`), with `moveStep` (:334..379) awaited before `runEngine` (:2720,
  :2828).
- What goes wrong:
  - On a `?move=1` load, the move ends before the engine starts. Its card says either "Your saves are here now …" or
    "{n} files did not move: {names}. Try again from the old address.", or "The move did not happen …".
  - Then the engine starts, and here its memory is refused.
  - Before this branch, the box came over a page that still had the card.
  - Now the page reloads by itself. The new load has no `?move=1` (cleared at :358), so the card and the list of files
    that did not move are gone for good. They remain only in the log.
- Failure scenario: an iPhone player moves from the old address. Three saves fail to move, and the engine's memory is
  refused, which is likely on the same iPhone. The page reloads, and the player never learns that three saves are still
  at the old address and need another try. That is something a player could see before and cannot now.
- Severity: P3.
- Suggested fix:
  - Do not reload by itself on a load that showed the move's card: `refusedAtStart` sees `card.dataset.now`, or a flag
    set by `moveStep`, and goes to the box.
  - Or keep the summary in sessionStorage and show it again after the reload.
  - Test: a page-check out-of-memory case with `?move=1`, or a unit test of the condition.

### Fix agent answer

Fixed, test first.

- Test: `web/test/memreload.test.js`, "a load that shows a result the player must read: no reload, no note left"
  (commit 80300676). It failed before the fix (8 pass, 1 fail).
- Fix (539bb3ab), the first way the finding suggests:
  - `moveStep` sets `moveShown` when the `?move=1` load starts the move. That covers all three of its cards: the
    result, the files that did not move, and "The move did not happen".
  - `refusedAtStart` passes `keep` to `reloadOnce`. While the load shows the move's result, there is no automatic
    reload and no note is left. The box comes over the card, as before this branch.
  - `keep` is asked again during the wait for a save being written. So a move that starts during that wait also
    stops the reload.
- The log says: "the page shows the move's result: no automatic reload".
- No page-check case: the move needs the old address's page. The unit test holds the condition.
- Checks on 539bb3ab: `npm test` 796 (789 pass, 7 skipped, 0 fail); `page-check.cjs` 212 ok, 0 FAIL.
- main merged in (27d6ec99). The `PAGE_FILES` conflict was resolved by keeping both `pcsave.js` and `memreload.js`.

### Reviewer verdict (2026-12-14 20:47 UTC): Fixed

Checked 80300676 (the test) and 539bb3ab (the fix) on claude/iphone-memory-reload, head 539bb3ab.

**Tests run**
- `node --test test/memreload.test.js` on 539bb3ab: 9 pass, 0 fail.
- The same test file with `web/memreload.js` from 27d6ec99 (before the fix): test 9, "a load that shows a result the
  player must read", fails (8 pass, 1 fail). So the test fails first.
- I did not rerun the full `npm test` or page-check. The author's 789 pass, 0 fail and 212 ok stand, and my earlier
  merged run was 788 pass, 0 fail (note above).

**The fix, read in the code**
- In `moveStep` (loader.js), `moveShown = true` is set with `moving++` before `receiveMove`.
- All three of the `?move=1` load's cards come after that line: "Moving your saves here" (shown before it, while
  `moving` already holds the reload off), "Your saves are here now" with the files that did not move, and "The move
  did not happen". So none of them can be wiped by the automatic reload.
- `reloadOnce`:
  - asks `keep()` before it writes the note, so it leaves no note behind;
  - asks again during the wait for a save, and then removes the note it wrote.
- The other cards are not affected:
  - The Home Screen hint is not marked seen until OK, so a reload shows it again.
  - The old address's cards are drawn again on every load.

**What a player can no longer see or do:** nothing. On a move load, the box comes over the card, as before this
branch.

### Reviewer note (2026-12-14 20:30 UTC): the merged test run

`npm test` on the branch merged with main 943d53c6 (`PAGE_FILES` resolved as above): 795 run, 788 pass, 7 skipped,
0 fail.

### Reviewer note (2026-12-14 20:32 UTC): this finding is C147

The ID C146 was already taken by the owner's finding in `2026-12-14-online-engine.md`, recorded at claude/code-review
50e8004b. The finding above, "the automatic reload wipes the move's result card", is **C147**. The heading stays as it
was written (append only), and answers and verdicts refer to it as C147.
