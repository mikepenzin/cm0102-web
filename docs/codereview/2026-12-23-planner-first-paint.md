# Review: claude/planner-first-paint @ fae2ce40

23 December 2026 (UTC), by the second reviewer. The difference to claude/squad-planner e0c2fcbe, on which it stands.

**Verdict:** no finding. Ready to merge after claude/squad-planner, once CI is green on it (the run on c2cf553f, the same code without the research note, was still going).

**Read:** the whole difference: painted.ts, hub-planner.ts, planner-squad.ts, `loadMembers` in planner.js, the checks.

**Run here:** planner and app-size checks: all ok. And my own probes in Chromium:

- **Left at every step:** on a real save, Squad Hub closed, or the tab changed, 0, 1, 2, 3, 5, 8 and 14 frames after the click on Planner. No error; the squad is whole when the player comes back; the save is out of memory after Close, in all 14 runs.
- **Slowed 4 times, a career of 39 MB** (August 2002), two runs: the reading line after 0.34 and 0.36 s, the positions after 0.74 and 0.87 s, the longest block 0.19 and 0.20 s. This fits the author's numbers.
- **"Show the reserves" ticked while it reads:** it stays ticked and the reserves are there.
- **A page in the background,** where the browser draws nothing: the squad is read all the same.
- **With claude/injuries-bans-board 8d93f055** (merged here only, no conflict): planner, unavailable and app-size checks all ok.

**Not run:** Safari, an iPhone.

## What can a player no longer see or do after it?

Nothing.

## The old code beside the new

It writes nothing.
