# Review: claude/ownclub-header-slot @ 209e17d9 (Create club's header action in its own column)

Reviewed: 2026-12-11 18:27 UTC. One commit, 209e17d, branched from main 5a19ab0e. It is the owner's fix for main's CI, which has failed at ownclub-check (format 2) since 8aba4458.

## Checks run on 209e17d9

ownclub-check gave 157 ok in all, with no FAIL in any format:

| Format | ok |
|---|---|
| 1 | 73 |
| 2 (the one failing in CI) | 73 |
| unknown | 11 |

**Fail-first:** I put back main's web/ownclub.js and web/index.html and ran format 1 again. It FAILs:
- "phone: Next sits in the same place on each step". Next's right edge moved between steps (159.6 vs 171.6), which is the old layout's jump.
- "phone: the details' button in the same place as Next".
- "a title that wraps does not move Next from the right edge", on desktop and on phone. On the old markup this one also fails because `.oc-head h3` doesn't exist there.

## What I checked

- **CSS precedence.** `.ed-name.oc-head` has two classes, so it beats `.ed-name { display: flex; ... }` (index.html:871) even though that rule comes later. The head becomes a grid: `minmax(0, 1fr)` for the title and badge, and an `auto` column for the button.
- **The button's size and the empty case.** `.ed-name button` (height 32, padding) still applies to the button. With no button (the squad step, or a layout problem), the grid has one child in its first column, and nothing breaks.
- **The other `.ed-name` code.** Two other places in ownclub.js use `.ed-name` (ownclub.js:383 and 387). Both are in drawForm, on the Create player form that showNew builds, not on `head()`. The `h3` and `afterend` insertions there are unaffected.
- **Phone layout.** The button used to wrap under the title at the left. It now stays on the head's first line at the right edge. That is the fixed place the owner asked for on 7 December. On desktop the button stays at the right end of the title row, as before.
- **What can a player no longer see or do?** Nothing. The same title, badge, button and back link are there, only laid out in a grid.

## The CI run (48847196434)

When I looked:
- Unit tests: success. So the three canvas PNG tests that failed in the author's session pass in CI.
- Vault check: success.
- The rest was still running. The result is appended below when it is known.

No findings.

## The CI run's result (2026-12-11 18:57 UTC)

Run 48847196434, at 209e17d9, ended **cancelled**. Nothing in it failed.

**What passed.** Steps 1–23 all succeeded, among them:
- Unit tests;
- Page check, 18:27:27–18:43:15, about 16 min;
- Create club check, 18:43:50–18:44:08: this is the check that had failed on main since 8aba4458;
- Editor, Scout, Early, Review, End, Low memory, Draw, Move, Cloud, Tour, What's new, Settings and Backgrounds.

**Why it was cancelled.** The job started at 18:26:03 and was cancelled at 18:56:18. That is the job's `timeout-minutes: 30` (.github/workflows/web.yml:25), not another run: no other run exists on the branch.
- Christmas check (step 24) began at 18:55:31 and was cut off after 45 s.
- Language check (step 25) was skipped.

**So the timeout is the next CI failure.** The full browser list no longer fits in 30 minutes. The Page check alone takes about 16 min, and the Christmas check takes about 10 min locally. Main's CI will stay red on this until the limit is raised or the job is split. Splitting it would mean, for example, running Christmas and Language in a second job.

This isn't a defect of this branch's diff, so it is not a finding here. It is a CI configuration matter for the orchestrator or owner. Christmas check and Language check have not run in CI on this head. I ran neither on it: Christmas check ran here on the earlier year-story branches, Language check not at all, and neither file is touched by this diff.

## c187b32e: the job's limit raised (2026-12-11 18:57 UTC)

The only change since 209e17d9 is `.github/workflows/web.yml`: `timeout-minutes: 30` becomes `50`. No step has a time limit of its own.

The cancelled run reached step 24 at 29.5 min. Locally the Christmas check takes about 10 min, and the Language check comes after it. That leaves roughly 10 min of room under 50.

No findings.
