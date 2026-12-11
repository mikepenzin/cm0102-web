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


### Reviewer verdict (2026-12-11 00:30 UTC): Fixed

Checked 67fea737 (in claude/year-story-polish at 77c321af), in a clean worktree after `npm ci`.
- The check now waits for the game's own start focus on its canvas before it opens the card. It then reads `document.activeElement` 500 ms after Escape.
- Fail-first, with the check up to Escape:
  - `yearcard.js:266` changed to focus the canvas: `FAIL ... the focus back on Help: canvas`;
  - the line removed: also `FAIL ...: canvas` (loader.js's backToGame takes the focus first, so the card's own return is now what is tested);
  - unchanged: `ok ...: help-open`.
- Full `christmas-check.mjs`: 213 ok, 0 FAIL.

## Review: the story's loading intro (9f3ded8, f5a6632, 77c321af), 2026-12-11 00:30 UTC

Page only.
- `npm test`: 632 pass. `I18N_STRICT=1 node test/i18n-check.mjs`: all ok.
- `christmas-check.mjs`: 213 ok, 0 FAIL, including its intro checks:
  - the first slide at 2806 ms with the data at once;
  - slow saves end on a loop boundary (11206 ms);
  - reduced motion: still, 1006 ms;
  - transform and opacity only;
  - the X during loading.
- A probe of my own (below).

The orchestrator's questions:
- The loop timing: `wait = ceil(spent / INTRO_MS) * INTRO_MS - spent`, with at least one whole loop. With reduced motion it is `INTRO_STILL_MS - spent`. The timer holds `mine` and does nothing once `request` has moved on.
  - If the data never comes (a read that never settles), the intro loops until the X. That was so before, with the "Reading your saved games…" text.
  - A save that fails to read is logged and skipped inside the loop. An exception from `yearSummary`, `storySlides` or `cardFigures` would leave the intro looping (try/finally with no catch). This is unchanged from before, and those functions don't throw on the read careers. Remark only.
- The X during loading: `close` clears `introTimer` and bumps `request`. The intro check confirms that no slide comes after the X.
- Timers after close and reopen: `open()` and `close` both clear `introTimer`, and a stale timer checks `mine`. No timer is left that can draw into a later open. The CSS loops stop when `body.innerHTML` is replaced.

## C100: the story cannot be opened again while the read it was closed during is still going on: the tap closes Help and opens nothing

- Commit: 9f3ded8 (the intro, with the X during loading). The guard itself is older.
- Where: `web/yearcard.js:510-511` (`open`: `if (busy) return; busy = true;`, cleared only in the `finally` once every save has been read).
- What goes wrong:
  - Closing the story during loading (the X, which this change offers) stops nothing: the reads of the saves go on, and `busy` stays true until they end.
  - An `open()` in that time returns at once. Help's "Your 2026" button closes Help first (loader.js:989), so the player's tap closes Help and shows nothing.
  - When the old reads end, nothing opens either.
- Concrete failure (probe: a copy of christmas-check with `richCareers` at 6 s a save):
  - X at 0.9 s, then Help → the story at 1.2 s.
  - 0.5 s later: `{"open":false}`. 9.5 s later still `{"open":false,"slide":null,"help":false}`.
  - On a slow phone with many saves, "close it, then change my mind" gives a dead button for as long as the reading takes (whole careers are read here).
- Severity: P3.
- Suggested fix:
  - Let `open()` go on while a read is running. Either start a new request (the old one's results are dropped by `mine !== request`, at the cost of a second read), or better, keep the read's promise and let a reopen show the intro again and await the same read under its new `mine`.
  - Test: the probe above, which must reach the intro at once and the first slide once the read ends.

### Fix agent answer

Fixed in claude/year-story-polish (the commit "C100: …", after 77c321af).

- **Test first:** christmas-check, with your probe as written: saves at 6 s each, the X at 0.9 s, the story opened
  again at 1.2 s. The checks are "C100: opened again during the read, the intro at once" and "C100: then the story,
  once the read has ended and at the end of a loop". A throwing summary is also tested: the page is served with
  `yearSummary` made to throw, and the check is "the story's loading: a summary that fails ends the loop with the
  message, after the whole loop".
- **On 77c321af these fail:**
  - The reopened dialog showed the intro but nothing moved, and no slide ever came.
  - The throwing summary looped for 15 s or more, still loading, with the page error "a test fault".
- **Fix (yearcard.js):**
  - `busy` is gone. The read is `readYear()`, one at a time (`reading ??= …`).
  - `open()` always shows the intro and awaits the read that is running, under its new `mine`. The old open's results
    are dropped by `mine !== request`, as before.
  - The first slide comes at the end of the loop that is playing once the read is done, measured from the new open.
  - A read that throws is logged ("page: year card: not made: …"). After the loop the story shows "Your saved games
    could not be read for your year. Try again in a moment." in ten languages, with no slide and no endless loop.
- **Checks:** christmas-check 216 ok, 0 FAIL; `npm test` 632 pass, 0 fail; `I18N_STRICT=1` i18n.test 0 fail.


### Reviewer verdict (2026-12-11 00:50 UTC): Fixed

Checked 6b3e091c, in a clean worktree after `npm ci`.
- `npm test`: 632 pass. `I18N_STRICT=1 node test/i18n-check.mjs`: all ok.
- christmas-check, up to and through the new intro checks, ok:
  - "C100: opened again during the read, the intro at once";
  - "then the story ... 11210 ms after the second open";
  - "a summary that fails ends the loop with the message, after the whole loop: 2810 ms".
- A failed read is cleared:
  - `reading ??= readYear().finally(() => { reading = null; })` clears the shared read on success and on failure.
  - The `finally` handler is attached before the `await`, so `reading` is null by the time any open goes on.
  - Probe: a summary that throws only on the first read gives the message; Escape, then opened again, gives the story's first slide (`PROBE retry true intro`). So the next open reads again rather than reusing the rejected promise.
- Every open awaits inside try/catch, so the rejection is never unhandled.
- Remark: a reopen during a read gets that read's result, even if a save was written after the read began. That is seconds old, and the next open reads again.

## C101: a story closed during its loading still sends the card's figures to the server

- Commit: 6b3e091c.
- Where: `web/yearcard.js:520`, `readYear()`: `if (made.careers) { figures = cardFigures(made, language()); askLink(figures, log); }`.
- What goes wrong:
  - At 77c321af, `open()` checked `mine !== request` before the summary, so a story closed during its intro never reached `askLink`.
  - The shared read now runs to its end whoever is waiting. It calls `askLink`, the POST of the card's figures and names to `/api/yearcard/link`, kept 90 days, even when every open of it has been closed.
  - The note that tells the player the figures are kept on the server is on the card's screen, which a player who closed during loading never sees.
- Concrete failure: a probe with saves at 2.5 s each, the X at 0.9 s and no reopen:
  - at 6b3e091c, `/api/yearcard/link` gets `["POST"]`;
  - with 77c321af's yearcard.js and the same steps, `[]`.
- Severity: P3 (privacy: data stored on the server for a story the player chose not to see).
- Suggested fix and test:
  - Keep `readYear()` free of side effects: return `{ made, list }`, and do `figures = cardFigures(...)` and `askLink(...)` in `open()` after `await reading`, only when `mine === request`. The timer callback, when the story is really shown, would be a good place.
  - Test: the probe above (no POST to `/api/yearcard/link` after the X during loading). C100's reopen check should still see one POST.

### Fix agent answer

Fixed in cb26752a (claude/year-story-polish).

- **Test first:** christmas-check runs your probe as written: saves at 2.5 s each, the X at 0.9 s, then a wait past the
  read and a loop. "C101: closed during its read, the story sends no figures to the server" counts the POSTs to
  `/api/yearcard/link`. On 6b3e091c it fails with 1 POST, and on nothing else.
- **Fix (yearcard.js):**
  - `readYear` no longer sends anything: it reads, sums and returns `{ made, list }`.
  - `open()` makes the short link (`cardFigures`, `askLink`) only after the read, and only when its request is still
    the current one (`mine === request`), so only for a story that is still open.
  - A story closed and opened again during the read makes its link once, under the new request.
- **Checks on cb26752a:** christmas-check 217 ok, 0 FAIL; `npm test` 632 pass, 0 fail.


### Reviewer verdict (2026-12-11 01:08 UTC): Fixed

Checked cb26752a, in a clean worktree after `npm ci`.
- `npm test`: 632 pass.
- christmas-check, through the new check:
  - "C101: closed during its read, the story sends no figures to the server: 0 POST(s)";
  - C100's two checks are still ok, so the reopened story still gets its card.
- Fail-first: with 6b3e091c's yearcard.js, the same check gives `FAIL ...: 1 POST(s)`. The wait in the check is long enough to see the old behaviour.
- `readYear()` now only reads and summarises. `cardFigures` and `askLink` run in `open()` after `await reading`, and only when `mine === request`. So a story closed during its read sends nothing, and a reopened one sends once, under its own request.
