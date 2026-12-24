# Review: claude/early-check-says-why @ f881d20d

Date: 24 December 2026 (UTC). A light look: one commit on claude/person-count-all-reports a7ca7d9b, only `web/test/early-check.mjs`.

**Verdict: no finding. Ready to merge.**

When no row of People comes, the check now prints what the server answered and what the page shows, and fails as before. The page in the check holds made-up accounts only. Run once: all ok. The new lines themselves were not seen to print, because the fault did not come.

It says why; it does not mend the cause, which the comment says is not found.

## What can a player no longer see or do after it?

Nothing.

# Second look @ cdb3ece8 (24 December 2026, UTC)

**Verdict: no finding. Ready to merge; it makes CI green again on every branch that has it.**

Two test files only. `whatsnew-check.mjs` finds the online play note by its heading. Before, it took the first note, and since 24 December the Christmas note comes first, so the check failed on main too. It still asks for the heading, the button, its text and the fixed lines; that the Christmas note is shown on its day has its own case, with a set clock. Run on 24 December: all ok (main, the same day: this one case fails).

In `early-check.mjs` only a comment changed since f881d20d.

Nothing for a player changes.
