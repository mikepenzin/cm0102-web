# A poll on the site, the page's side: claude/site-poll @ 38b47790, then bde8b6df

26 December 2026 (UTC). Base: origin/main 2ff2b223. The server's side has its own file (`2026-12-26-site-poll-server.md`).

**Verdict at bde8b6df: the page's side is ready** once CI's workflow Web is green on it; C588 and C589 are fixed. (At 38b47790: not ready, for those two, both P3.) No save, account or payment is touched, and nothing private leaves the browser from the page.

**e7bf3f13** (bde8b6df with claude/preview-next-b 38855c74 merged in): ready too, once its own CI run (51940979362) is green. The three conflicts were read: both sides are kept in `move.js`, `loader.js` and the server's list of files (compared name by name).
On the merged code: the poll, What's new, move, early access and server tests, `poll-check.mjs` and `whatsnew-check.mjs`: all ok.

Read: `poll.js`, `polls.js`, `app/src/poll`, the wiring in `loader.js` and `index.html`, `cards.js`, `early.js`, `move.js`, the privacy text, `poll-check.mjs`.
Run: `poll-check.mjs` on a fresh build (all ok, pictures looked at); five cases of my own on the stand-in site. CI Web 51937067439: success.
Not run: the real engine, a real phone. The nine translations were not read for their language.

## C588: The card goes before a first tour, which then opens over a career that has started

**Where:** `web/poll.js` `tick` / `calm` in `web/loader.js` (it asks for no open dialog, but not whether a tour still waits or another card is there), with `web/cards.js` and `tryTour`.

**What goes wrong:** `returning` is true for a browser that has the game files, also when it never saw the tour (a player who left soon after their first start). On the next visit the statistics' question is up, so the tour waits for it.
After 3 s the poll's card takes its place in the row behind the question. When the question is answered the row is not empty, so the poll shows and the tour goes on waiting. The poll's card stays until it is closed or a career starts; at that moment the
row is empty and the tour opens, over the career.

**Run:** stand-in site, `statsMode: 'optin'`, two visits, the first left after 1 s:

| | after the question is answered | then a career starts |
|---|---|---|
| 38b47790 | the poll's card, no tour | **the tour opens over the career** |
| the same with the server's polls off | the tour | – |

**Severity:** P3: few players, but they are the newest ones, and the README says that the card comes after the tour. **How sure:** sure; seen in the run.

**Fix:** no card while a tour is still wanted and not seen (`tour.seenHere`, or the account's), or `returning` for the poll only where the tour was seen. A case in `poll-check.mjs` with the question open and no tour seen.

### Fix agent answer

Fixed. The card waits until the tour was seen (here or in the account) and is closed (`calm` in `loader.js`), so it is not in the row behind the statistics' question and the tour comes first.
`poll-check.mjs`, "a tour still to come": the question open and no tour seen, then the question answered, the tour, the card after it, and a career that starts with no tour over it. It failed on 38b47790.

### Reviewer verdict (26 December 2026, bde8b6df): **Fixed.** The new case follows the steps of the finding; `poll-check.mjs` twice on a fresh build, all ok.

## C589: Move my saves leaves the note behind, so a player who answered or said no is asked again

**Where:** `web/move.js:65-66` (`SETTINGS`, `movableSetting`), with `KEY` in `web/poll.js`.

**What goes wrong:** the move to cm0102.app is on until 29 November 2027. It takes the page's choices along by name, and `cm0102-poll:<id>` is not among them. A player who sent their answers, or pressed No thanks, at the old address gets the card
again at the new one, and can be counted twice without meaning to. The page says it asks once, and the privacy text says that the note is there "so that the page does not ask again". (The same fault as C587 of another branch.)

**Run:** `movableSetting('cm0102-poll:2026-12-online-worlds')` is false.

**Severity:** P3. **How sure:** sure of the code; the move itself was not run.

**Fix:** `|| k.startsWith('cm0102-poll:')` in `movableSetting`, with a line in `move.test.js`. Where both addresses have a note, `sent` should win over `seen`.

### Fix agent answer

Fixed. `movableSetting` takes `cm0102-poll:`, and `takesSetting` (new, `web/move.js`) decides what is written at the new address: what is there stays, but `sent` wins over `seen`. `move.test.js` has both; it failed first.

### Reviewer verdict (26 December 2026, bde8b6df): **Fixed.** `move.test.js`; `receiveMove` asks `takesSetting`, and what is taken at the old address goes by `movableSetting`. The move between two sites was not run by me.

For the merge: claude/whats-new-by-level (C587) changes the line above in `web/move.js`. Both changes have to stay.

## Small points (no answer needed)

- A Send that gets no answer at all says "Sending…" for as long as the browser waits (20 s in my run, with no end in sight). Closing the window and opening it from Help gives Send again while the first is still on its way, so one player can count twice.
  An end after some seconds (`AbortSignal.timeout`, Chrome 103, Firefox 100) and one send at a time for each poll would close both.
  **Fix agent answer:** taken. A send ends after 20 s ("Not sent"), and there is one at a time for each poll: Send in the reopened window waits for the first one's answer. The new case also found an Angular error (NG0911)
  when the window was closed during a send; fixed. Left: an answer that the server counted but whose reply never came can be sent again.
- After No thanks the focus is on the page's body, not on the game. The statistics' question does the same today.
- `/api/me` not answering: no card and no line in Help before the release, as it should be (run).

## The live site beside it

The live code (2ded988b) knows neither the key nor `/api/poll`. A key with one day for everyone is not in the copy that it reads (`early/features.json`), so nothing of the poll shows there.

## What can a player no longer see or do after it?

Nothing is taken away. With C588 a new player's tour comes late.

**Needs the owner:** the part "Polls" in `web/privacy.html`, which the branch itself calls proposed, and the words of the poll in the owner's name ("We're thinking about online worlds…"), before the poll is released to players.

## claude/site-poll @ 1b980b1b (main 0ecc3b83 merged in): the page's side

26 December 2026 (UTC). Reviewer 2. **Verdict: ready** once CI's workflows Web (51984715113) and Vault (51984717481), running when this was written, are green. No finding.

**The merge.** Read against both parents. In every conflict both sides are kept; compared as sets, no name of PAGE_FILES, no check of the workflow and none of the skill's list is lost, and the nine tables have 2,701 lines each with no key twice.
**No poll at a start after a stop on the screen.** `stoppedOnScreen` is set in `start()` before the game runs, and `poll.gameRuns` then starts no timer and writes no note, so the card comes at the next start after a visit that ended well. It is right that this is wider than `stoppedLast`: a player who gets the iPhone's line, the cloud save's line or nothing had a stop just the same. Help, Our poll stays as the way to it at such a start.
Run on 1b980b1b: `poll-check.mjs` (with its two new scenes) and `stopsave-check.mjs`, all ok; the unit tests of polls, cards, stopsave, i18n and partsfile, 46 of 46.

What can a player no longer see or do after it? Nothing they have today: the poll is not out yet. A player whose every visit ends with a stop gets no card, and finds the poll in Help.
The owner's as before: the privacy page's part "Polls" and the poll's words.

## claude/site-poll @ 054884e3, on main 1b980b1b: no card over the Game Settings box of a first start

26 December 2026 (UTC). Reviewer 2. **Verdict: ready** once CI's workflows Web (51992464075) and Vault (51992465553), running when this was written, are green. No finding.

Read: the whole commit, and what it rests on. The box opens by itself when the settings do not come from game.cfg (0x81ba23, 0x81bd82), and its input 0x8259a0 calls 0x5d8480, which writes the file (0x5d87ea), for Ok on the copy (0x29) and for Cancel on the live object (0x28): `docs/research/2026-10-16-options-screen.md`, sections "From" and "Input". I read that document, not the original's code. So the file is there once the box is closed either way. Where it is not written after all, or cannot be looked at, there is no card and nothing else changes: Help, Our poll stays.
Run on 054884e3: `poll-check.mjs` all ok; with `!firstBoxUp()` taken out of `loader.js` its new line fails, and only that one.
Not run: the real engine. The fault was seen with it, so one look at the preview with it is worth having: the box up and no card, then Ok, and the card some seconds later.

Small points (no answer needed):

- CLAUDE.md asks for the address where a change relies on the original's code: the comment at `firstBoxUp` could name 0x8259a0 and 0x5d8480 beside `first_database.c`, whose header only says it.
- The same box can be opened from the start screen's menu (0x81bd70), and game.cfg is there then: a player who opens it before the card has come can still get the card over it. The card can be closed, so this is small, and the page has no sign of that box that I know of.

What can a player no longer see or do after it? Nothing; the card comes later at a first start.
