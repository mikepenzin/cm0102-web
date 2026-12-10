# Review: claude/touch-own-fingers @ 032e7ad3 (2026-12-10 18:27 UTC)

Commit 032e7ad (web/touch.js, web/test/touch.test.js). Base main 426e9339.

What changed: touch.js now counts only fingers that started on the game canvas, in a set `own`. It follows on from the pre-existing issue noted under C84.

No findings.

What I checked:
- **touchcancel:** it goes through onEnd, the same as touchend. A cancel that carries only a finger off the game is ignored. One that carries the game's fingers deletes them; when none is left, the mode goes to idle and `own` is cleared. Harness cases at 032e7ad3, both pass:
  - **A:** a thumb rests, a finger is down on the game, a cancel of both arrives, then a new tap. Exactly one left click.
  - **B:** a cancel of the thumb only. The tap goes on and clicks left.
- **A finger whose touchend never comes** (its target removed, or the system took the gesture): recovery is as on main.
  - The next tap on the game ends with no fingers of its own left, so the mode goes to idle and `own` clears. That tap is swallowed, as on main.
  - `#canvas` is never removed (index.html:796). The listeners are on `window`, in the capture phase.
  - One edge stays as before: a lost touchend can leave `first.id` stale for one tap. Main does the same.
- **Identifier reuse:** Android reuses small identifiers.
  - Every lifted game finger is removed from `own` before any early return. `own` clears at idle. Only identifiers of live touches can match.
  - **C:** thumb 1 rests off the game, finger 0 taps, thumb 1 lifts, then a new finger 1 taps the game. Left clicks [0, 0]: pass.
- **Drags:** a long press goes to right; then a thumb lands and lifts off the game, the finger moves, then lifts.
  - **D:** the drag goes on and mouseup is sent: pass. On main, the thumb's lift would have reached `done` and changed nothing, so this is not a regression.
- **Firefox on iPhone (one touchstart with both fingers):** both go into `own`, `ts.length === 2`, and the existing "both fingers in one touchstart" test passes.
- **What can a player no longer see or do?** Nothing.
  - A second finger starting off the canvas (the letterbox, the bar) never started a two-finger gesture on main either: onStart returns when `e.target !== canvas` (touch.js:184 on both).
  - The only path where it did count was the one-event start from C84, and that was the bug.
  - Losing a resting thumb's lift as a "cancel" of the tap is the fix itself.

Runs at 032e7ad3:
- **Fail-first:** with main's touch.js, touch.test.js fails tests 6, 7 and 10 (the new ones; 7 pass, 3 fail).
- **npm test:** 587 pass, 0 fail.
- **The harness cases above** (A-D, kept out of the repo): 4 pass.
- **Not rerun:** page-check (the author ran it complete, 174 ok).
