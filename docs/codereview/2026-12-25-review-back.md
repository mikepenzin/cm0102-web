# Review: claude/review-back @ 576de75d (Season review: one way back at its top left)

25 December 2026 (UTC). One commit, 203e45f0, with origin/main c9c3ab0a merged in.

- **Verdict: no finding. Ready once CI is green on this head** (no run exists yet).
- Read: the whole change; every caller of the review; what listens when Saved games opens and when a window closes; the new text in the nine tables (each is the window's own title there).
- Run, on a merge with today's main 1b1a8a72 (no conflict):
  - `review-check` 157 lines, `careers-check` 152, `timeline-check` 65, all ok; ng test 204; 52 unit tests of the saves, the languages and the staging.
  - My own, on a computer, a phone 320 wide and a phone on its side, with the timeline on: the way back stays in sight and on top at every place of the scrolling, on the list and on a season. On a phone, stepping through the buttons of the list from its foot upwards leaves none of them under it. A double press leads to Saved games and presses nothing there. Escape after it closes Saved games, with no page error.
  - Looked at the pictures of the list, the season and the share picture at these sizes.
- Not run: a real iPhone, Safari, Firefox, the back gesture on Android.

## Small points (no answer needed)

- From a season's button in Careers the review opens on that season, so the way back to Careers takes two presses: "← Seasons", then "← Careers". The step to the seasons was there before.
- Not from this branch, the same on main: on a phone the list of seasons can be pushed sideways, by 73 px at 320 wide and 18 px at 375, because the Manager field is wider than the window. The way back does not make it worse.
- The merge with claude/career-timeline (a7ac9ca9) has one conflict, in `web/app/src/review/review.spec.ts`. The branch that is merged second has to keep the cases of both.

## What can a player no longer see or do after it?

Nothing goes. "← Seasons" and "← Review" move from the right of the head to the top left, and they stay in sight. Close and Escape do what they did.
