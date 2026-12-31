# claude/chance-checks @ ca18a9fc: two checks that failed by chance

26 December 2026 (UTC). Reviewer 2. Tests only, two files, on main c964e8fe. **Verdict: ready** once CI Web 52005151702, running when this was written, is green. No finding.

Both are the test's fault, not the page's. A list that is left before its players are read reads them when it is back, on purpose (`seasons.ts`, `turn`), so the check must let the first reading end; and the invitation came late, never not at all, by the author's 14 slowed runs. No check asks less than before, and the timeline's now counts late enough to see a second reading.

Run: `scout-check.mjs` and `timeline-check.mjs` with this branch merged into claude/firefox-115-timeout 96d4e8c6 (no conflict), all ok.

Small point (no answer needed): where a locked line is awaited now, "no lists" and "no values" are looked at as soon as the line stands, no longer after 600 or 800 ms. A list that wrongly came after the line would be missed.

What can a player no longer see or do after it? Nothing: no code of the page changes.

## claude/chance-checks @ 81ec4a17: ready once its CI is green

26 December 2026 (UTC). Five lines against ca18a9fc, all in `scout-check.mjs`: after the wait for what must be there comes the old fixed time, so what must not be there is looked for as late as before. The small point above is taken. Run: `scout-check.mjs`, all ok. CI Web 52007054085 was running. This commit is not in main 51643436, which holds ca18a9fc.
