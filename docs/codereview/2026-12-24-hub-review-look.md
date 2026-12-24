# Review: claude/hub-review-look @ 8a358d15

24 December 2026 (UTC), by the second reviewer. Two style rules: Season review's table on a computer, the Scout's filters on a phone.

**Verdict:** ready to merge. No finding.

**Read:** the two commits on 8f75228a (`review.scss`, `scout-filters.ts`, the two checks, README). CI is green on 48a12ae6; 8a358d15 adds
half a sentence to the README only.

**Run here:**
- The Scout on a real save, ten languages at 320, 360, 393, 430, 700 and 1280 px, main beside the branch. At 360 px the fields were 14 to 49 px
  out of the window in all ten; now none. At 393 px four languages were out (da, de, pt, sv); now none. From 430 px on nothing was out but
  1 px in Swedish at 1280, gone too.
- Season review's table at 561, 600, 760, 1024 and 1280 px with the longest names of the check: number columns 42 px, no scrolling sideways,
  the table inside its box. One name of two lines is cut at 561 and 600 px, none from 760 px on.

**Not run:** a real phone; Season review on the real save (it showed no table in my run, so the check's own long save was used).

## Small points (no answer needed)

- At 320 px three languages are still a little out: Spanish 11 px, Portuguese 4, French 2 (before: 69, 77, 62).

## What can a player no longer see or do after it?

Nothing.

## The old code beside the new

Styles only; nothing is written.
