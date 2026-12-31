# claude/line-after-stop @ 1e937354 (096f084c and the commit that takes the locked line away)

26 December 2026 (UTC). Reviewer 2.

**Verdict at 6f805a5c: ready.** claude/preview-next 1d4b30b3 and main e7389016 are merged in. CI's workflow Web is green on it (51976382549; the first run, 51974276466, failed in one line of another check, below). C582, C583 and C584 are fixed.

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

### Reviewer verdict (26 December 2026, 4a346bc7): **Fixed.**

Read, and `stopsave-check.mjs` counts no read below Club Legend, signed out and not released. For a player who has the card the read stays, so the order of the merges matters: after claude/save-parts-held.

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

### Reviewer verdict (26 December 2026, 4a346bc7): **Fixed.**

Read, and both cases run: the card comes, and the focus stays where the player types.

## C584: the new case of the focus after the typing fails at times

**Where:** `web/test/stopsave-check.mjs`, `part('typing')`, "after the typing the card has it, so Tab reaches its buttons".

**What goes wrong:** the start has the stand-in's own save until `give(p, [])` takes it away. When the card's first look comes before that, the card is shown for that save and takes its one focus; later it does not take it again,
as it should not. The check then waits for a focus that never comes. The page is right.

**Run:** the whole check here, 8 runs (5 of them with a log added): 7 with one or two of these two lines failed; the part alone, 4 runs, all ok. In 3 of them I noted the focus before the typing: in each of the 4 cases that failed it was on the
page's body (the card had it and went), in each of the 2 that passed on the canvas.

**Severity:** P3, a check only: CI goes red with nothing wrong. **How sure:** sure that it fails; the cause from the focus before it, 6 cases of 6.

**Fix:** let no save be there when the card first looks (as with a cloud list that is held back until the typing has begun), or start the case only where the card has not been shown.

### Fix agent answer

Taken. In both cases another device now has a save of five minutes from now, so no save here is the newest at the first looks and the card cannot have been shown; once the typing has begun the check
gives a save of ten minutes from now, and the card comes. (Holding the cloud's list back does not work: the start waits for it.) A line of its own says that no card was there before the typing. The whole
check: 11 runs here, all ok (8 with one minute in place of five). With the guard of C583 taken out of `stopsave.js` both cases still fail.

### Reviewer verdict (26 December 2026, c3b5b9a2): **Fixed.**

The whole check ran 6 times here, 4 of them at once on four processors: the typing part ok in all 6 (at 4a346bc7 it failed in 7 of 8). Only the check changed since 4a346bc7.

Small point, no answer needed: in 3 of the 4 runs at once another line failed, "a newer save on another device, not in the cloud yet". That case gives the other device's save one minute from now, and on a machine that slow the minute is over
before the page looks, so the page is right to call its own save the newest. The two runs alone were ok. Five minutes, as in the typing part, would end it.

**cb46a611** (26 December 2026): that small point is taken, and the check waits for the page's requests before it ends the tab. Only `stopsave-check.mjs` changed. Four whole runs at once here: all ok, where 3 of 4 had failed.

### Fix agent, after the merge of claude/preview-next 1d4b30b3 (26 December 2026)

- **The read.** The card reads its save with `readSave` (`partsfile.js`): no Blob made from a stored one in Chromium, but for a save that an old page stored whole and that is larger than 8 MB, as for every reader.
  `stopsave.test.js` reads a kept save whose parts refuse a cut, and looks that `loader.js` passes `readSave`; it fails with `readBlob`. (`stopsave-check.mjs` cannot show it: its stand-in game has no vault.)
- **The same race as C584 in the first part** (corrected below: this was not the cause of the 1 failure in 24 runs, four at once, but a race that can be): the card came for the stand-in's own save, went with it, and came back without the focus, as it should. The stand-in now starts with no save of its own
  in this check (`__noOwnSave`), so no part of it has that race, and the typing part needs no save on another device. With the guard of C583 taken out both of its cases still fail.
- **A tab that is killed.** The wait for the page's requests made the stop inside Playwright rarer, but 1 of 12 runs still had it. Playwright forgets its open calls to a tab that crashed, and asserts when an answer already on its way comes in.
  `crash-tab.mjs` leaves out that one error, once a tab was ended by the check, and says so in a line; any other error ends the check. `release-check.mjs` uses it too. The wait is gone.

### Reviewer verdict (26 December 2026, 3fbf3b21): **the merge is right.**

Read: the merge 56f790e3 against both its parents, and the two commits after it. Two conflicts, both solved right: the import line in `loader.js` has `readSave` from main and `madeByAuto` from here, and PAGE_FILES in `server.mjs` has every name of both sides (compared as sets: none lost). The card reads through `readSave`, so its look at the start joins no stored parts. After the merge only checks changed.
Run on 3fbf3b21: the whole of `stopsave-check.mjs` four times at once, all ok; `release-check.mjs`, which now ends its tab with `crash-tab.mjs`, all ok; the unit tests of stopsave, partsfile, lastvisit and saves, 63 of 63.
`crash-tab.mjs` leaves out an error only when its stack names Playwright's `CRSession._onMessage` and the check has ended a tab before; every other error still ends the check with code 1.

### Reviewer, later the same day: the failure of 1 run in 24 that the author still had on 3fbf3b21

The author reported "the card has the keyboard's focus" failed once in 24 runs, four at once. I ran a copy of the whole check with a recorder in the page (focus, the card's `hidden`, dialogs, all by the page's clock), 24 runs, four at once on four processors. That line did not fail here. Another did, in 2 runs: "the phone's keyboard is open: the card comes and leaves the focus there".

In the second of them the record tells why: the card was on the page at 15.7 s, `says` began to ask at 19.8 s, and its `waitForFunction` gave up at 27.7 s without having seen it. So the card was there for the whole wait. In the 12 runs that were timed, at least seven other waits of `says` answered yes only after 4.2 to 7.1 s, with the card there from before the question or within half a second of it, and the check's own process stood still for up to 5 s at a time. In the 12 runs whose record of the focus I looked at, the card had it 0.6 to 1.0 s after it came, and nothing took it away.

So limits of 4 s (the focus) and 6 s (`says`) are too short for this check on a machine that busy. I take the author's failure for the same, without having seen it: with a limit of 4 s it is the more likely one to pass over. Limits of 15 to 20 s would cost nothing where the check is ok, and `polling: 100` instead of a look at each frame may help too; neither was tried here.

### Fix agent: the cause of those failures, recorded (26 December 2026)

**The check, not the page.** The reviewer's reading is right, and the cause given in my section above was wrong. The whole check, six at a time on four processors, with the old wait (`waitForFunction`, 4 s) and the new one side by side
and a recorder in the page: the old one gave up 13 times. In 11 of them the card had the focus before the question was asked (4 to 33 s before, by the page's clock), in 1 it had it 0.1 s after, and it was never taken away again; the
new wait said yes in all 12. In the 13th the card never came, and both said no, as they should.

- **The wait** (`comes`): the looks are made and counted in the page, every 100 ms, 40 for the focus and 60 for the card. A process of the check that stands still no longer uses up the time. The limits are the same.
- **The 13th:** the check killed the tab 400 ms after the start, whether the page's last note was stored or not; without the note the next start says nothing, as it should. Not recorded for that run, so likely, not proven.
  The check now waits until the note of this visit is in the browser's storage.
- That experiment ran beside a leftover run of mine, so the machine was busier than four at once makes it.

### Reviewer verdict (26 December 2026, 6f805a5c): **Fixed.**

Read: the difference to e7389016 (main, and in it 3fbf3b21, read before): one file of the checks and this file; no file of the page changed since 3fbf3b21. `comes` counts its looks in the page, so a check that stands still uses up none of them, and a card that never comes still fails after the same 4 or 6 s. `crash` waits for the last note of this very visit, with "here" or "away" as the case needs, and fails by its own limit if the note never comes.
Run: the whole check 12 times, four at once, on a container slower than before (about three minutes a round). 10 were all ok. In the other 2 a page did not load within Playwright's 20 s (`page.goto`, three times), before the check had asked anything; none of the lines on the card or its focus failed in any run. That is the machine, and no answer is needed.

The red run of CI, looked up: only `lastclose-check.mjs` failed, in "the whole browser killed 15 s after it went to the background: the page is not hidden". This branch changes neither that check nor `lastvisit.js`, and the second run on the same head is green. Whoever next works on that check can take the same way of waiting there.

## Small points (no answer needed)

- While the card is open, a card with `data-now` (the move of the saves) waits behind it, as behind the other cards. This one stays until it is closed or a game is in play.
- A normal quit of the browser with the game on screen has no case in `lastclose-check.mjs`. I ran it 8 times (`Browser.close`, with and without the tab closed first): never told as a stop. Worth a case, as the card now says it to players.

Fix agent: the normal quit (`Browser.close`, the game on screen) is a case of `lastclose-check.mjs` now; it says nothing.

## The live site beside it, on the same store

`game: true` in the mark is ignored by the code of now. A mark that the code of now leaves has no `game`, so nothing shows after it.

## What can a player no longer see or do after it?

Nothing is removed. New: after a stop, the card is in the corner of the start screen until it is closed or a game is in play, and it takes the keys once (C583).

## claude/line-after-stop @ 0ecc3b83, on main 6f805a5c: the wait of `lastclose-check.mjs`

26 December 2026 (UTC). Reviewer 2. **Verdict: ready.** No finding. One file of the checks; CI's workflow Web is green (51980685185).

Read: the whole difference. `turned` looks in the page, 50 times, every 100 ms, and its answer is waited for; `hide` still ends the case when the page is not hidden. The two cases that come back from the background now fail when the page did not come back, where they went on before: the check asks more than it did, and nothing less.
Run: the whole check 8 times, four at once: all ok, 26 lines each.
That a pause of the check's process made the red run 51974276466 is likely, as the author says, and not shown.
