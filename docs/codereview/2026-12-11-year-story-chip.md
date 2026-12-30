# Review: claude/year-story-chip @ b1ffe379 (the year story's strip under the bar)

Reviewed: 2026-12-11 15:13 UTC. This is the full code review of all four commits:
- d5145d7 and ef28056: the mockups;
- ec49b33: the strip;
- b1ffe37: the whole strip opens the story, and the ✕ only closes it.

The branch contains origin/main 41aa90ac.

Two things are the owner's decisions, so they are not findings:
- the strip is left out in full screen and on a phone held sideways;
- the start box's chip is replaced by the strip. The chip only ever reached the preview.

## Checks run on b1ffe379

- `npm test`: 656 pass, 0 fail.
- `I18N_STRICT=1 node test/i18n-check.mjs`: all ok.
- `christmas-check.mjs`: 252 ok, all ok. This includes the new checks: a click on the strip away from its words opens the story, and the ✕ does not open the story.

I also ran a probe in christmas-check's own harness, during a game, with the invite already had and a save in the browser's storage:

| Case | Strip | Canvas | Focus |
|---|---|---|---|
| iPhone 13, upright | Shown, bottom 90 | Top 244, bottom 484, inside the 664 px view, not covered | Canvas |
| Turned sideways (844 x 390) | Hidden | Top 20, bottom 390, width 592 | Canvas |
| Turned upright again (390 x 664) | Shown again | Same as the first upright case (top 244, bottom 484) | Canvas |
| Short laptop, 1366 x 650 | Shown, bottom 84 | Top 84, bottom 624, inside the view | Canvas |
| Laptop, after a click near the strip's left edge (x 30) opened the story and Escape closed it | Shown | Unchanged | `year-strip-open` (see the note under C103) |
| Laptop, after the ✕ | Hidden | Stage top 84 → 44, canvas width 864 → 928 | **BODY** (C103) |
| Saves lookup that never answers, invite had before | Hidden, as with the chip: no strip without a count | Takes the full height | Canvas |

## The points asked about

- **The stage resize, and the canvas never being covered:**
  - The strip is a flex item between the bar and `#stage`, not an overlay. When it appears or goes, `#stage` changes size, and layout.js's `ResizeObserver(layout).observe(stage)` (layout.js:162) lays out again.
  - The canvas was never under the strip, in every case of the probe.
- **A resize during a game:**
  - The engine's own resolution doesn't change; layout.js only scales the picture.
  - touch.js reads `stage` and `canvas` `getBoundingClientRect()` at each event (touch.js:70, 84, 144, 353). It keeps no stale rectangle, so the touch mapping follows the new size.
  - Turning a phone sideways and back during a game gave the same geometry as before (probe).
- **The strip vs the invite's timeout path:**
  - `yearStrip()` runs in `yearInvite`'s `finally`. It needs `yearSavesHere > 0`, which a timeout leaves at 0, so there is no strip that visit. That matches the chip's earlier rule, and it shows again on the next visit when the count works.
  - `had` comes from INVITE_KEY, so the strip never appears before the invite's choice. The test "not before the invite" covers it.
- **The off-label click:** fixed in b1ffe37. `.ystrip-open` now fills the strip (`position: absolute; inset: 0`), and the ✕ sits above it at z-index 1. Both are tested (christmas-check, and the probe's click at x 30).
- **What can a player no longer see or do?**
  - The start box chip is gone. It was preview-only, and the owner chose the strip.
  - The strip is left out in full screen and sideways on a phone, as the owner decided.
  - Help's line and the invite are still there.
  - One thing is lost: the keyboard, after the strip's ✕ during a game (C103).

## C103: After the strip's ✕ during a game, the keys no longer reach the game

- **Commit:** ec49b33, still present at b1ffe379.
- **Where:** web/loader.js, the `$('year-strip-x').onclick` handler (yearStrip block). Compare with loader.js:587-591.
- **What goes wrong:**
  - Keys reach the game only while the canvas has the focus. A real mouse-down on the canvas gives it the focus (loader.js:582-585).
  - After any page button, `backToGame` gives the focus back. It runs from a click listener on `#bar` and from every dialog's `close` event.
  - The strip is outside `#bar`, and the ✕ opens no dialog, so nothing gives the focus back.
  - The ✕ also hides the button that was just clicked, which leaves the focus on `<body>`.
- **Failure scenario:**
  1. A laptop player is in a game, with the canvas focused.
  2. They click the strip's ✕. In the probe, the focus moved from `canvas` to `BODY`.
  3. Their next key presses (the game's shortcuts, Enter on a dialog of the game) do nothing, until they click the picture.
  4. Before this branch, no element of the page's chrome left the keys away from the game like this.
- **Severity:** P3. It happens once per browser, since the ✕ closes the strip for good.
- **Suggested fix:**
  - At the end of the ✕ handler, call `setTimeout(backToGame)`, as the bar's listener does. Or add the same listener on `#year-strip` for its ✕.
  - Test: in a game, click `#year-strip-x`, and check that `document.activeElement` is `#canvas`.
- **Related, not a finding:** after the strip opens the story and the story closes, the focus goes back to `#year-strip-open`. That is the yearcard.js rule of the focus going back to the opener, the same as Help's button (review C98). A Space or Enter then reopens the story instead of going to the game. Help's path has the same behaviour today. If the owner would rather the keys went back to the game, the opener for an in-game strip could be the canvas.

### Fix agent answer

Fixed in 0e9ea44b (claude/year-story-chip).

- **Test first:** in christmas-check, "the strip: after its ✕ in a game, the keys go back to the game (the focus on its
  canvas)". It runs in the 1440 x 900 strip block, after Start the game and the ✕, and reads `document.activeElement`.
  A probe with the same steps on b1ffe379 gave `BODY`, as you found.
- **Fix (loader.js):** the ✕ handler ends with `if (running) setTimeout(backToGame)`. That is the same backToGame the
  bar's buttons and the dialogs' close use, and it gives the canvas the focus unless a dialog is open, the keyboard
  field has it, or the tour is up. On the start screen (no game running) nothing changes.
- **Not changed, as the orchestrator decided:** after the story opened from the strip closes, the focus returns to the
  strip's button, the same rule as Help.
- **Checks on 0e9ea44b:** christmas-check 253 ok, 0 FAIL (the new check gives `canvas`); `npm test` 656 pass, 0 fail.


### Reviewer verdict (2026-12-11 15:22 UTC): Fixed

This was a light look at claude/year-story-chip 0e9ea44b, commit 0e9ea44.
- **The fix:** the ✕ handler now ends with `if (running) setTimeout(backToGame)`.
  - `running` is the module's game flag (loader.js:523).
  - `backToGame` (loader.js:590) is the same function the bar uses. It leaves the focus alone while a dialog is open, while the on-screen keyboard has it, and during the tour.
  - On the start screen nothing changes, because the call only happens with a game running.
- **The new check:** it runs after `toGame` and `gameRuns` in the same block, so it really is during a game. It checks that `document.activeElement` is the canvas after the ✕.
- **Fail-first:** on b1ffe379, my own probe already showed `BODY`. That matches the author's fail-first result.
- **What I ran:** `npm test` on 0e9ea44b: 656 pass, 0 fail.
- **What I did not rerun:** christmas-check, since a light look was asked for. The author's run was 253 ok.
