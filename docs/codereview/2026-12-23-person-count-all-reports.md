# Review: claude/person-count-all-reports @ b0818879

Date: 23 December 2026 (UTC), against main ec1e5101.

**Verdict: no finding. Ready to merge once CI (run 51458397730) is green.**

**Read:** the whole difference (`web/admin.html`, its check, a README line), and on the admin page the code around it: how a person's count is made, the filters of the Errors tab, All reports.

**Run:** `early-check.mjs`, all ok, with the new flow: a person with 11 counted reports and none in the list; the count on All reports; the line in the Errors tab with its button; the line goes with the filter. I looked at the picture of that line.

**Not run:** the full suites (the author's `npm test` has no failures).

The count on the button and the one in the Errors tab are made the same way: the account's own reports and those of its browsers. The name of the person is escaped in the new line. No text for players changes, so there are no translations.

## What can a player no longer see or do after it?

Nothing: only the admin page changes. The admin loses nothing either: the old link "Their error reports" is now "Show in Errors" and does the same.
