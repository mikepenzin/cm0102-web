# Review: claude/hub-tabs-phone @ 4bb21b56

24 December 2026 (UTC), by the second reviewer. One commit over da724388: on a phone Squad Hub's row of tabs fades on the side that has more, and the tab beside the chosen one stays in sight.

**Verdict:** ready to merge. No finding.

**Read:** the whole difference (index.html, editor.js, the check, the README line).

**Run here,** in Chromium:

- The branch's own question (each tab chosen, there and back) at widths it does not ask: 320, 360 and 430 px in all ten languages, 390 px as a Free player, and 667 and 768 px, where nothing is wider than the window and nothing fades. Nothing wrong, no page error.
- In Italian at 390 px: the row moved by hand (both sides fade), the phone turned and turned back, the language changed while open, the tabs' text at 24 px. The fade is right each time.
- In French at 360 px, the arrow keys along the row: the tab reached is whole, with its frame, and the next one shows. On a laptop no fade.
- tabs-check: 42 ok. With index.html and editor.js as before, it fails 15 times, in every language: the check does see the fault.
- CI on this commit: 7 of 7 green. Main merges in without a conflict.

**Not run:** a real iPhone or Safari; Chrome 109 and Firefox 115 (the author drew the fade there, on a page of its own).

## For the merge with the Angular branches (no answer needed)

claude/angular-staff 43ee4c77 changes the line just above `moreTabs` in editor.js, so the two conflict there. The three lines of `moreTabs` have to stay: without them nothing fails to run, only the fade is gone. tabs-check then fails, so it should run after that merge.

## What can a player no longer see or do after it?

Nothing found. The last 28 px of a side with more are fainter, and a tab there can still be tapped; it then comes into view whole.

## The old code beside the new

Nothing is stored or sent.
