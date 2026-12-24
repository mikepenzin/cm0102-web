# Review: claude/person-count-all-reports @ b0818879

Date: 23 December 2026 (UTC), against main ec1e5101.

**Verdict: no finding. Ready to merge once CI (run 51458397730) is green.**

**Read:** the whole difference (`web/admin.html`, its check, a README line), and on the admin page the code around it: how a person's count is made, the filters of the Errors tab, All reports.

**Run:** `early-check.mjs`, all ok, with the new flow: a person with 11 counted reports and none in the list; the count on All reports; the line in the Errors tab with its button; the line goes with the filter. I looked at the picture of that line.

**Not run:** the full suites (the author's `npm test` has no failures).

The count on the button and the one in the Errors tab are made the same way: the account's own reports and those of its browsers. The name of the person is escaped in the new line. No text for players changes, so there are no translations.

## What can a player no longer see or do after it?

Nothing: only the admin page changes. The admin loses nothing either: the old link "Their error reports" is now "Show in Errors" and does the same.

# Second look @ a7ca7d9b (24 December 2026, UTC)

**Verdict: no finding. Ready to merge once CI (run 51480222663) is green.**

**Read:** the new commit 30dbc0be (a report's key in its window, with Copy key; `GET /api/admin/errors?state=` also gives the reports that left the list), the settling of the merge with claude/report-answers-by-email 07876354, and the last step from aed2325c to a7ca7d9b. The branch also has the next main merged in (8c852bce, with other branches); those I did not review here.

**Run:** at aed2325c, `early-check.mjs`, all ok; `personreports.test.js` and the statistics tests pass (one test in `answermail.test.js` fails here only because this machine lacks the package `zod`). And the new list with a store of my own:

| Case | Result |
|---|---|
| Reports of 1, 30, 89 and 95 days, all set to Ask Claude, none in the list | the first three come, with the whole note, without the log or the token |
| The store fails while the files are read | those reports are missing from that answer; the next one has them |
| Two days later | the one that is now 91 days old is gone, although its entry was kept in memory |

- The support token could open any report by its key before; now it can also find the keys, by state. The admins' email addresses stay out of its answer, as for the list.
- Without `?state=`, and for Open, the answer is the list as before.

**What can a player no longer see or do after it?** Nothing: only the admin page and the admin's list change.
