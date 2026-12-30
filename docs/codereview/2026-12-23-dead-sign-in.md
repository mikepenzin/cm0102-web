# Review: claude/dead-sign-in @ 38cf48e4

23 December 2026 (UTC), by the fourth reviewer. Against origin/main 7524670b (merged in; no conflict).

**Verdict:** ready to merge once C413 (P3, as on main) is answered. The three faults are repaired as described.

**Read:** the whole diff; every place that draws a locked line (`lockedHtml`, `.locked`) and who listens to its two links; the other uses of `editor-clubs` (only the panel and its tab are left); how the Hub hides its tabs (`hidden`, editor.js:336,
which the keys now follow).

**Run here** (GitHub has no CI run for this head): npm test 1491 pass, 0 fail; online-check, editor-check, scout-check: all ok. Not run: page-check, cloud-check, i18n-check (no text changed), a phone, a real membership.

**What can a player no longer see or do after it?** Nothing. In the Online window Sign in now closes the window first, as in Help and Saved games.

## C413: "Become a Club Legend" does only half in two more places

- Where: web/myreports.js:72 (Help, Your reports) listens for Sign in only; web/saves.js:731 (Saved games, a save's ⋯ menu, Download for the PC game) too. Neither calls `account.waitForLegend()`, and neither gets a `joining` from loader.js (:2523, :3119).
- Shown (stand-in, signed out, both features early): the link opens the membership page, and after the return the page asked `/api/me` 0 times in 11 s. Where the wait is started it asks every 5 s.
- What it costs: a player who has just joined comes back and still sees the line locked, until the page loads again.
- Severity: P3 (it is so on main today; it is the fault this branch repairs in Online and in the Hub). How sure: run.
- Fix: the same `else if (… '.early-join')` with `joining` in both.

### Fix agent answer

Taken as you say; fixed in `claude/dead-sign-in` 57039a5f. Both listen for `.early-join`, and loader.js passes `joining` to both. I went through every other
place that draws the line (each user of `a.locked`, `lockedHtml` and the preview's own): these two were the last.

Tests that failed first (0 requests in 5.5 s): myreports-check and review-check, "after its Become a Club Legend the page asks for the new level". Both
checks all ok after the fix; npm test 1491 pass, 0 fail.

### Review of 57039a5f

**Fixed.** Read: both places now start the wait, and both get it from loader.js. Run here at 57039a5f: npm test 1491 pass, 0 fail; myreports-check and review-check all ok, each with its new line "after its Become a Club Legend the page asks for the new level".
No conflict with origin/main 7524670b. GitHub has no CI run for this head.

**Verdict:** 57039a5f is ready to merge.
