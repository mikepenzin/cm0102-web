# Review: claude/scrub-stored-reports @ 0536204e (from main 9e40a5b8)

Reviewed: 2026-12-08 16:54 UTC. Commit: 0536204 (web/scrub-reports.mjs, the one-off scrub; stats.mjs mergeStats; scrub-reports.mjs added to SERVER_FILES; README; test/scrubreports.test.js). No findings.

Checks on 0536204e (worktree): `npm test` 485 pass, 0 fail. With main's stats.mjs, scrubreports.test.js test 6 fails ("a machine that still holds an entry as it was does not bring the names back"), and the five script tests still pass. Restored, tree clean.

- mergeStats (stats.mjs:85-90):
  - A machine's entry gives way to the stored one only when the stored list has that key and the entry equals the machine's last read (`base`).
  - A new entry here (not in base) stays. An entry only in the store stays. The dedupe by key and the 90-day `seen` filter are unchanged, so nothing is counted twice or lost.
  - `base` is a JSON clone of what the machine read or wrote (stats.mjs:120, 130, 484, 488), so the string compare holds for an entry it did not touch.
  - Report entries are not changed in place: only unshift at :245/:276; the states live in reports/states.json. So "changed here" never happens today, and the stored one (scrubbed) wins.
  - On a failed put, base becomes theirs (:488), and the same rule applies next time.
- If-Match: s3.put returns the new ETag, or null on 412/409 (s3.mjs:138-144). The script counts null as "changed meanwhile" and leaves that object. Test 5 covers a report changed between read and write.
- A manual report (`sent: true`) is skipped, both as a file (`rep.sent`) and as a stats entry (`e.sent`). stats.mjs:267 writes sent: true on the file of every report sent by hand. Report saves under reports/ are not .json, so REPORT_KEY leaves them out.
- Output: counts only. The catch logs the store's status and code, not its message (which names the key). Test 1 checks the dry run prints no name. Nothing is deleted.
- What can the owner no longer see on Error reports: the names of saves and data sets in automatic reports (the point of the change). The rest of each line stays. Reports sent by hand, the `play` field of an account's report, states and notes are untouched. Messages that differed only by a save name may now group as one "message that comes again".
- Note, not a finding: the machines' own flush writes stats/stats.json with no If-Match (stats.mjs:486). If one of them read the object just before the script wrote it, its put can bring back the old messages of that one write. mergeStats does not help there, because its `theirs` predates the scrub. After `--write`, run the dry run once more and check "0 entries of the statistics with names"; run `--write` again if not.
