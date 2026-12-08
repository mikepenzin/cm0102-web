# Review: claude/stats-flush-if-match @ 28064b37 (from main 1470c7ae)

Reviewed: 2026-12-08 18:12 UTC. Commit: 28064b3 (stats.mjs flush with If-Match / If-None-Match and up to 3 tries; statsStore passes getWithEtag and put options; README; test/statsflush.test.js). No findings.

Checks on 28064b37 (worktree): `npm test` 495 pass, 0 fail. With main's stats.mjs, all 3 statsflush tests fail. Restored, tree clean. I did not run end-check or cloud-check here.

- Counts under contention: on a 412, `lost()` sets base to the version read (theirs). The next try merges mergeStats(theirs₁, data, theirs₂), so the delta added to theirs₂ is exactly this machine's changes since theirs₁: nothing is doubled or dropped.
  - Beats that land during an await go into `data` (merged), not into `base`, so they count at the next try or flush.
  - If-None-Match lost (no object at the read): base becomes the merged object with people, days and reports emptied, as the old failure path did. The whole of this machine's data is added to the new object once. Test 3.
- State after failures:
  - After 3 lost tries: dirty = true, and base and data are the last read and merge. The next flush starts from there. Test 2.
  - A read error returns before anything changes (dirty = true).
  - A put error that is not 412/409 throws from s3.put (s3.mjs:142-143), goes through lost() and dirty, and returns false, as before. A 412 never throws: s3.put returns null for it when ifMatch or ifAbsent is set.
- Store without versions (no getWithEtag): get, then put with no options, as before. statsStore's new `put(key, buf, opts = {})` keeps the other callers (stats.mjs:244, 275, 312, 349, 412: two arguments) unchanged. statsStore has one caller (server.mjs:846).
- The scrub: a machine's write over a scrubbed object now gets 412 and merges. With mergeStats' stored-wins rule for unchanged entries, the names do not come back. Test 1. This closes the note in 2026-12-08-scrub-stored-reports.md.
- What can the owner no longer see: nothing; only how the object is written changes. A flush that loses 3 times logs one line, and its counts wait for the next flush.
