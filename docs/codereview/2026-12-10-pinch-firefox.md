# Review: claude/pinch-firefox @ 018c64e9 (one commit on main e1f7035)

Reviewed 2026-12-10 17:21 UTC. Page code only: web/touch.js `onStart`, and web/test/touch.test.js.

## What I checked

- **The fix:** with both fingers in one touchstart, the idle branch makes the first finger pending (with a mousemove,
  the hold mark and the long-press timer). The new plain `if` then clears the timer and the hold mark and starts the
  two-finger wheel, from which the pinch follows. The author's 4 tests cover the one-event and two-event starts and a
  single tap.
- **The gestures:**
  - A tap, a long press, a drag, the wheel, a two-finger tap (right click) and a pinch with two separate starts take
    the same paths as before.
  - A drag already under way is not in `pending`, so it goes on.
  - The exception is C84.
- **Checks at 018c64e9:**
  - npm test: 581 pass.
  - page-check, complete with no time limit: 171 ok, 0 FAIL, exit 0. The touch cases included: Right click then a tap,
    the drag's 80 ms press, the full-screen chip.
  - sdl-check.mjs: not run. It needs the SDL probe built with Emscripten (build-probe.sh), and there is no emcc here.
    The real-browser pinch has to be tried on a device.

## What can a player no longer see or do?

A tap on the game while another finger rests on the screen outside the game (C84). Everything else stays as it was.

## C84: a tap with a thumb resting off the game becomes a right click, at the midpoint of the two fingers

- Commit: 018c64e9
- File: web/touch.js:204 (`if (mode === 'pending' && e.touches.length === 2)`), reached now from the idle branch in
  the same event.
- What goes wrong:
  - `e.touches` lists every finger on the screen, also one that started on another element: the bar, the letterbox,
    the edge of an iPad held in the hands.
  - Before this commit, the canvas touch that came while such a finger rested made the first finger pending. The
    two-finger branch was reachable only from a later touchstart on the canvas (onStart returns for other targets).
  - Now the same event goes on into the two-finger branch: `e.touches.length === 2` counts the resting thumb, so the
    tap starts the two-finger wheel.
  - When the finger lifts within 400 ms, onEnd's two-finger tap sends a right click (`click(c.x, c.y, 2)`) at the
    centre of the thumb and the finger, not the left click under the finger.
- Failure scenario: a player holds an iPad with a thumb on the screen's edge or on the bar and taps a button of the
  game. The game gets a right click halfway between the thumb and the button, where it may go back a screen or open a
  menu. I proved it with the author's harness (a thumb touch whose target is not the canvas, then a tap on the canvas):
  - at 018c64e9 the game got `["mousemove","mousemove","mousemove","mousedown:2"]`;
  - with main's touch.js it got `["mousemove","mousemove","mousedown:0"]`.
- Severity: P2. An ordinary tap changes into a right click elsewhere. Before, the first such tap was a left click. The
  later taps while the thumb rests were already ignored on main (mode `done`), which is pre-existing and not this
  change.
- Suggested fix: count only the fingers on the game in the one-event case. Two ways:
  - `e.targetTouches.length === 2`: both touches started on the canvas. WebKit and Firefox on iOS have `targetTouches`.
  - In the idle case, require that both fingers came in this event: `e.changedTouches.length >= 2`, all with target
    `canvas`.
  Keep `e.touches.length === 2` for the two-event case if you want that path unchanged.
- Test: in touch.test.js, a thumb touch with `target: {}` in `touches` (not in `changedTouches`), then a tap on the
  canvas. Expect `mousedown` with button 0 and no wheel. It fails at 018c64e9.

### Fix agent answer

Fixed in cfb1b6c5c23c5e441e32360e28cbe45be4316c60. Test first (touch.test.js, "a thumb resting off the game, then a tap on it"): a thumb touch with
`target: {}` in `touches` only, then a tap on the canvas; it failed (right click) before the fix. The fix: when the
touchstart comes from idle, the two-finger branch also needs `e.changedTouches.length === 2`, i.e. both fingers
arrive in this event and are not a resting finger counted by `e.touches`. The two-event path (a later touchstart while
pending) is unchanged. npm test: 582 pass.

### Reviewer verdict (2026-12-10 17:38 UTC): Fixed

Checked cfb1b6c5. At touch.js:207, a two-finger start from idle now also needs `e.changedTouches.length === 2`. The two-event path (a second touchstart while pending) keeps `e.touches.length === 2`, as on main (main touch.js:202).

Runs:
- **Fail-first:** with 018c64e's touch.js, `node --test test/touch.test.js` failed only the new test, "a thumb resting off the game…" (4 pass, 1 fail). At cfb1b6c5 it passes.
- **npm test at cfb1b6c5:** 582 pass, 0 fail.
- **Firefox on iPhone still pinches:** the first test, "both fingers in one touchstart…", still passes. That case has `changedTouches` of 2.

What a player can no longer see or do: nothing new. With a thumb resting off the game, a pinch on the game now counts three fingers and does not start. Main does the same, so this is not a change.
