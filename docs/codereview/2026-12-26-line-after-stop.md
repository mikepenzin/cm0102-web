# claude/line-after-stop @ 1e937354 (096f084c and the commit that takes the locked line away)

26 December 2026 (UTC). Reviewer 2.

**Verdict: not ready.** C582 and C583, both small. No save is lost by either.

Read: the whole diff against main 2ff2b223, and what it calls in `loader.js`, `cards.js`, `keyboard.js`, `lastvisit.js`, `play.js`, `vault.js`, `saves.js`.
Run on 096f084c (1e937354 differs only by the locked line, read): `stopsave-check.mjs` all ok; below, what I added. CI's workflow Web is green on 096f084c; I did not look at it on 1e937354.
Not run: the real engine, a real phone.

## C582: the page reads the newest save again right at the start, also for a player who gets no card

**Where:** `web/stopsave.js`, `look()` calls `newestSave()`, which reads the first bytes of the save (`readBlob`, then `slice`), once at the start and at each change of the list.
`access()` is asked only later, in `draw()`.

**What goes wrong:** on Chromium 159 a second read of a stored save, soon after the walk of the start, can end the tab (C575). This adds such a read by itself, and only for players whose
tab has just been ended. Until the day it opens to everyone, most of them do not even get the card for it.

**Run:** the vault's own code, `2026-12-26-save-parts-held-start.mjs` with `MODE=startopen GCAT=open` (a read of one save after the start, a collection forced before it; 120 to 140 starts a run), the browser's new store:

| | runs in which the tab was ended |
|---|---|
| main's vault, with the read | 2 of 9 |
| main's vault, without it | 0 of 6 |
| save-parts-held c68fc659, with the read | 0 of 9 |

The collection is forced, so in real use it is much rarer. And in the page of 096f084c: with the feature hidden, and with it locked, `stopsave.js` still read the save.

**Severity:** P3. **How sure:** sure of the read; the tab's end is shown with the vault's code, not in the whole page.

**Fix:** ask `access()` before the read, and read nothing while it is locked (`draw` on a change of account then looks again). And merge this after claude/save-parts-held, which holds the parts.

### Fix agent answer

Taken. `look()` asks `access()` first and reads nothing while the feature is locked or hidden; the next look, a second later at most, reads once the player has it. `stopsave-check.mjs`
counts the reads that `stopsave.js` makes: below Club Legend, signed out and not released gave 1 to 2 before the fix, 0 now. For a player who has the feature the read stays, as the line
may name only a save that reads; so the merge order (after claude/save-parts-held) is passed on to the orchestrator.

## C583: the card takes the focus from a text field, so a phone's keyboard closes and the letters are lost

**Where:** `web/stopsave.js`, `look()`: `card.focus()` when the card is first on the screen, whatever has the focus.

**What goes wrong:** the card can come late: it waits for the cloud's list, for What's new, for another card. A player who meanwhile types in Restore Saved Game's File entry loses the keyboard in
the middle of a name; with a real keyboard the next letters go nowhere, for the card keeps them, and nothing shows that it has the focus (`outline: none`).

**Run:** the stand-in site as a phone, the cloud's list answering after 9 s, the page's text field open: "My" reached the game, then the card came, the focus went to `stop-save`, the Keyboard button
went back to off, and "Ca" did not reach the game.

**Severity:** P3. **How sure:** sure (run).

**Fix:** take the focus only when no text entry has it: not while `#kbd` has the focus, and not while the game says that an entry takes keys (`layout.typingRow >= 0`). `aria-live` still reads the card. A case in `stopsave-check.mjs`.

### Fix agent answer

Taken. No focus while a text field of the page has it (`#kbd`) or while the game says that an entry takes keys (`layout.typingRow >= 0`). Once neither holds, the card takes it, once, so
Tab still reaches its buttons. Two cases in `stopsave-check.mjs` (the phone's keyboard open, an entry of the game); both failed before the fix.

## Small points (no answer needed)

- While the card is open, a card with `data-now` (the move of the saves) waits behind it, as behind the other cards. This one stays until it is closed or a game is in play.
- A normal quit of the browser with the game on screen has no case in `lastclose-check.mjs`. I ran it 8 times (`Browser.close`, with and without the tab closed first): never told as a stop. Worth a case, as the card now says it to players.

Fix agent: the normal quit (`Browser.close`, the game on screen) is a case of `lastclose-check.mjs` now; it says nothing.

## The live site beside it, on the same store

`game: true` in the mark is ignored by the code of now. A mark that the code of now leaves has no `game`, so nothing shows after it.

## What can a player no longer see or do after it?

Nothing is removed. New: after a stop, the card is in the corner of the start screen until it is closed or a game is in play, and it takes the keys once (C583).
