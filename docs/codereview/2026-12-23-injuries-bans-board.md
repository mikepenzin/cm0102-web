# Review: claude/injuries-bans-board @ 8d93f055

23 December 2026 (UTC), by the second reviewer. The difference to claude/squad-planner, on which it stands.

**Verdict:** no finding. Ready once claude/hub-state and claude/squad-planner are in main and CI is green on the merged head; CI has not run on it.

**Read:** the whole diff and web/unavailable.js; the original's words for the time left (0x7e5780 to 0x7e5949: the same limits, 1, 6, 9, 14, 28, 40, 365 and 450 days, and the same sums), and the addresses named in the review of the planner.

**Run here,** merged with claude/squad-planner dc57992d (no conflict): unavailable, planner, i18n and app-size checks: all ok. And my own runs on two real careers:

- The reader finds the bans in both, and the next match (a friendly, away, in 10 days and in 1).
- The board on a real career in the browser: six injured with the game's words and no exact days; at 320 px in German nothing is wider than the window; another tab and back keeps the view; after Close the save is out of memory, also when closed while it reads.

**Not run:** page-check, a real phone, Safari.

There is one reader for injuries and bans, web/unavailable.js, and both views use it. The board does not look at Membership, only at its own early access, as asked.

## Small points (no answer needed)

- After the early access every player has this view, but the tab opens on Squad, which for a Free player is the invitation of Membership. What is free for that player is behind the second button. Opening on Injuries and bans for whom Squad is shut would show it; the owner may see it otherwise.
- In English the board writes "July 14, 2001" and the squad beside it "14 Jul 2001" (`date` in unavailable/words.ts takes `en`, planner-words.ts `en-GB`).

## What can a player no longer see or do after it?

Nothing. It adds a view, shows no attribute, and says of the next opponent only what the game's own screens say of any club.

## The old code beside the new

It writes nothing.
