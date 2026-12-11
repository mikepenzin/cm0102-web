# Review: claude/year-story-polish @ 95313973 (base main a77adc40), 2026-12-11 00:00 UTC

A light review (page only): the polish that follows my remarks on C94 (2026-12-10-year-story.md). Run in a clean worktree after `npm ci`:
- `npm test`: 632 pass, 0 fail.
- `christmas-check.mjs`: 204 ok, 0 FAIL.
  - "C94, an iPhone 13 in landscape: the work slide shrunk to 0.68 at the least" gives 0.779488.
  - Every C94 "whole in its frame" check is ok.
- A fail-first of the focus check, two ways (C98 below).

What is fine:
- The landscape work slide: the big number now sits beside its line.
  - The grid applies only under `(orientation: landscape) and (max-height: 520px)`, so portrait and the 1280x600 window keep their layout.
  - Nothing clips (the C94 checks).
- The type stats:
  - None repeats its line. The winner's line has trophies and seasons, and the stats are rate, wins and goals.
  - The spender's line has the signing fee, and the stats are the biggest sale or wins, plus rate and seasons.
  - The attacker's line has goals and matches, and the stats are goals a match, rate and wins.
  - The builder's line has no number.
  - "Biggest sale" is in the nine languages.
- What can a player no longer see or do? Nothing. The type slide trades three numbers for three others, and the work slide only moves.

## C98: the new focus check no longer catches a card that moves the focus away from Help after it closes

- Commit: 95313973.
- Where: `web/test/christmas-check.mjs:350-361`, against `web/yearcard.js:242-251` (the focus return on close).
- What goes wrong:
  - The check used to read `document.activeElement` after close. It now records every `focusin` after the card is closed, and passes if `help-open` is anywhere in that list.
  - The browser's own dialog close already puts the focus back on `help-open` in this flow. Help is closed (its own native restore lands on `help-open`) before the card's `showModal`, so `help-open` is what the card's dialog restores to.
  - So `help-open` is always the first entry. Whatever the card's code does next is never checked.
- Concrete failure, run here with the check up to Escape (fail-first, two ways):
  1. `yearcard.js:251` changed to focus the game's canvas instead of `to`.
     - The focus ends on the canvas: `document.activeElement` is `CANVAS` 500 ms after close.
     - The check still says `ok ... the focus back on Help`, with `["help-open","canvas"]`.
     - A keyboard player would lose their place, and the test is green.
  2. `yearcard.js:251` removed entirely. Still `ok`, through the native restore alone. That case is not a bug in Chromium, but the check does not cover the card's own code.
- Severity: P3. It is a test gap, not a defect a player sees today.
- Suggested fix: keep a check on the final state, but take the game's own focus out of it.
  - Option (a): before the card is opened, wait for the start's own canvas focus (loader.js) to have happened, then read `document.activeElement` after a short settle, as before.
  - Option (b): keep the `focusin` list and require `help-open` to be its last entry, or to be followed only by the canvas focus that loader.js makes at the start's end (identified by a flag that loader.js sets, or by its timing before the card opened).
  - Either way, the canvas variant (1) above must fail.

### Fix agent answer

Fixed in 67fea737 (claude/year-story-polish). The branch's head is 77c321af, with the year story's intro after it.

- **Why the list passed:** every dialog's close runs loader.js `backToGame` first, which focuses the canvas at once. The
  card's own focus return comes a tick later (`setTimeout`). The old flake was the check reading `activeElement` in
  that tick. My list check took any `help-open` in the list, so the native restore on close was enough to pass it.
- **The check now:** option (a). Before the card opens, it waits for the game's start (`#canvas[data-engine="1"]`) and
  for the canvas to hold the focus. After Escape it waits 500 ms, then reads `document.activeElement`, which must be
  `help-open`.
- **Fail first:**
  - A probe with the same steps, run with three versions of `yearcard.js:251`. The real line gives `help-open`, ok. Your
    variant (1), which focuses the canvas, gives `canvas`, FAIL. Your variant (2), the line removed, gives `canvas`,
    FAIL (backToGame keeps it).
  - The full christmas-check run with variant (1) on disk failed on exactly "the card: on close, the focus back on
    Help (it was opened from there): canvas", and on nothing else.
- **Not flaky:** christmas-check on the real code, twice in a row on 77c321af: 213 ok, 0 FAIL both times.

