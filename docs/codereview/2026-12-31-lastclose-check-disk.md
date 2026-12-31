# Review: claude/error-reports-sweep @ a79f633c

31 December 2026, by the second reviewer. Base: main a0b5d13f. One commit, one file: `web/test/lastclose-check.mjs`. A light review.

**Verdict: ready to merge. No finding.**

**Read:** the whole difference, the check around it, `web/lastvisit.js`, and each place of the page that goes over localStorage.

## The two questions asked

**Does any case prove less than before?** No. No expected answer changed, and the page was broken here in two ways, with the check of
main and this one run on each:

| The page broken so that | Failures, main's check | Failures, this check |
| --- | --- | --- |
| the note never says "away" or "closed" | 18 | 18, the same ones |
| a stop on screen is never told | 10 | 10, the same ones |

**Can the extra key `cm0102-check` affect a case?** No. Nothing in the page reads it. One place goes over all keys (web/loader.js:1435,
Replay the start), it picks its own by name, and no case here uses it. Each case has its own browser profile.

## The cause and the cure, seen here

The case with the refused note, its first visit long, three times each: with the fixed 7 seconds it fails 3 of 3 ("nothing" instead of a stop);
with the new wait it passes 3 of 3, in 62 seconds each.

## Small points (no answer needed)

- `onDisk` takes every fault as "not yet". Should a later Chromium keep localStorage elsewhere, about 16 cases fail with "the visit did not
  come to the disk", which points at the machine. CI pins the Playwright used here (1.63.0), so this can only come with an update of it.
- The head of the file says "About a minute"; it is about two now.

## What can a player no longer see or do after it?

Nothing: only a check changes.

## Run here

- `lastclose-check.mjs` whole: 67 of 67 ok in 1 min 49 s; with eight busy loops on four cores, 67 of 67 in 2 min 2 s (main's check passed there too,
  so that load does not show the fault).
- The new "not hidden" message, forced by putting the page back in front: it gives both tabs' windows, states and times as meant.
- Not run: CI on this head (none started). Main's job with this check took 9 of its 20 minutes; the new waits can add a few.
