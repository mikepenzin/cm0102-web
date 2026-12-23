# Review: claude/angular-stack @ f966eaf8

23 December 2026 (UTC), by the second reviewer.

**Verdict:** ready to merge once CI is green on this head (it has not run there). No finding.

**Read:** the whole diff: appscreens.js, modal.js, in-screen.ts, app-size.mjs, the changed expectations.

**Run here:** app, careers and install checks and app-size: all ok. The unit tests of appscreens, modal, app and install: 47 pass. Merged with claude/hub-state a5e72aa2 (no conflict): app-check and scout-check all ok, app-size ok, all 1672 unit tests pass.

**Not run:** page-check, app-measure, ng test (the author: 51 pass), an old browser, Safari.

## The changed expectations

They follow from what the branch is for, and none hides a fault: a screen over another now leaves the lower one open, so "the first one's dialog closes" had to go. The late close event, the case those tests were made for, is still held, now for two places in one dialog too.

## Small points (no answer needed)

- Opening a screen whose dialog already lies under another one draws it there, out of sight (run with the samples: sample, sample2 over it, sample again; sample2 stays on top). Before, the upper one closed. No screen on the site does it today, but a link from Season review to Careers would: it must close its own dialog first. A line in the README would save the next author the search.
- Of two screens in one dialog, menus go to the one made last, also when its panel is hidden. Squad Hub and Saved games take a screen away when its tab is left, so it does not happen now. Read, not run.

## What can a player no longer see or do after it?

Nothing. Careers and Install the game open and close as before. In a browser without URL.canParse, a screen that breaks after its files came now says that it needs a newer browser, and has no Try again, which could not have helped.
