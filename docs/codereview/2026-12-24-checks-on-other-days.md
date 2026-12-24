# Review: claude/checks-on-other-days @ 16ca6fb4

24 December 2026 (UTC), by the second reviewer. One test file, web/test/planner-check.mjs; a light pass.

**Verdict:** ready to merge once its CI is green. No finding.

**Read:** the difference; painted.ts and the first opening in hub-planner.ts, which it looks at.

**Run here:**

- The check alone, and three copies side by side: 4 of 4 pass, 53 results each. The check as it was, three side by side: 3 of 3 fail, with the waits that ran out.
- The author's question, whether it can pass when a player would not see the gaps. A ResizeObserver's first call comes after the frame's callbacks and just before the picture is drawn, so what it finds is what that picture shows. With no wait after the gaps in the page, the check fails 2 of 2, on a laptop and a phone. With a wait for the next frame's callback alone it passes 2 of 2, and rightly by the order of the steps: the gaps are in that frame, the positions come after it.

**Not run:** the other days.

## Small points (no answer needed)

- The first-opening lines ask whether the gaps are in the page, not whether they can be seen. With `visibility: hidden` on them those lines pass, as before, but the check still fails: its later lines read the gaps' text and click on one.
- Other checks hand a save over as a list of numbers too (tabs-check). If one of them runs out of time beside others, this is the first thing to try.

## What can a player no longer see or do after it?

Nothing: no code of the site changes.
