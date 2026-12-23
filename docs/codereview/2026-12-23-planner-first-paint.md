# Review: claude/planner-first-paint @ fae2ce40

23 December 2026 (UTC), by the second reviewer. The difference to claude/squad-planner e0c2fcbe, on which it stands.

**Verdict:** at b90559a5 no finding: ready to merge after claude/squad-planner, once CI is green on it (run 51448216992 was going). Do not merge fae2ce40: its check is red in CI.

**Read:** the whole difference: painted.ts, hub-planner.ts, planner-squad.ts, `loadMembers` in planner.js, the checks.

**Run here:** planner and app-size checks: all ok. And my own probes in Chromium:

- **Left at every step:** on a real save, Squad Hub closed, or the tab changed, 0, 1, 2, 3, 5, 8 and 14 frames after the click on Planner. No error; the squad is whole when the player comes back; the save is out of memory after Close, in all 14 runs.
- **Slowed 4 times, a career of 39 MB** (August 2002), two runs: the reading line after 0.34 and 0.36 s, the positions after 0.74 and 0.87 s, the longest block 0.19 and 0.20 s. This fits the author's numbers.
- **"Show the reserves" ticked while it reads:** it stays ticked and the reserves are there.
- **A page in the background,** where the browser draws nothing: the squad is read all the same.
- **With claude/injuries-bans-board 8d93f055** (merged here only, no conflict): planner, unavailable and app-size checks all ok.

**Not run:** Safari, an iPhone.

**Since then, fae2ce40 to b90559a5:** only web/test/planner-check.mjs. CI had a movement on the screen that did not show here or at the author's. The cause given fits the code: the chosen tab of Squad Hub is bold (web/index.html, `.ed-tabs button[aria-selected="true"]`, on main already), so with a font that has a true bold the tabs beside it move. The check leaves out a movement only when all the browser names of it lies in the row of tabs before and after; anything else still fails, and is named. planner-check on b90559a5 here: all ok (53). My font has no true bold either, so only CI shows that the cause is the right one.

## Small points (no answer needed)

- The browser names at most five parts of one movement. If five tabs and something small in the Planner moved in the same picture, the check could miss it.

## What can a player no longer see or do after it?

Nothing.

## The old code beside the new

It writes nothing.
