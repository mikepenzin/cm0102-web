# Review: claude/reports-of-a-person @ 0ad05e78

Date: 23 December 2026 (UTC), against origin/main 0de7b57d.

**Verdict: ready to merge at ea25bc4f once its CI run is green. C294 is fixed.** First look, at 0ad05e78: **one small finding (C294, P3). Nothing here touches a player's page or saves.**

**Read:** the whole diff; `forget`, `report`, `send`, `reportFile` in `web/stats.mjs`; the route's gate in `web/server.mjs`; the Errors tab's code before and after.

**Run:** `personreports.test.js` (6 of 6). The admin page's own search code against a stand-in server, with Stop and Go on pressed while a step runs. The search on a store whose listing is slow, on a shared browser, after an account is deleted, and with 300 reports of the largest size. The live site's `stats.mjs` on files of the new names.

**Not run:** `early-check`, `admin-mcp-check`, `myreports-check`, `reportlimit-check` and `npm test` (the author's runs).

## The author's questions

- **Can a file be skipped or shown twice between two steps?** Not by the server: a step goes on strictly below the last name it looked at, also across days, and a file that cannot be read is counted. The page can ask for a step twice: C294.
- **The new file names:** they match the pattern of the server of before, and files that one writes, without the mark, are still found (their start is read). The support token already sees a report's id, so the mark tells it nothing new.
- **The route:** the admin token, the support token and the MCP are refused, also with the page's header.
- **The Errors tab:** the row, Open, Copy, Answer, Remove and the state do what they did. A failed state goes back to what it was, as before.

## The orchestrator's questions

- **Another person's report under this one:** not between accounts. On a shared browser, account 1's search gives only its own reports, and account 2's (the last to sign in there) its own and those sent signed out from that browser. Nothing says which of the two wrote a signed-out one; the From column shows it is the browser's. Run.
- **The live site's older code (ba81dd92) on the new names:** reads, lists, sets a state, answers and deletes after 90 days, as before. Run.
- **The code in the names:** it is made from the id without a secret, so someone who already has an id can check it against a name. It does not lead back to the id, and the file itself holds the id. The names are seen by admins, the support token and the sender.
- **A deleted account:** as today, its report files stay until their 90 days are over. The person is no longer in People, so the button is gone; signed-out reports of the browser are still found under the browser. Run.
- **Load:** 300 sent reports of the largest size by one person (0.8 MB each), 40 of them in a step: 50 MB more memory at the peak, 94 MB with a log in Cyrillic letters, and the server held for at most 67 ms. That includes the test's own store. An ordinary search stays far below this.

## C294: Stop, then Go on at once, starts a second search beside the first

**Where:** `web/admin.html`, `findReports`. Stop only sets `running` to false. The step in flight is not ended, and Go on sets the same `running` to true again, so the first loop goes on too.

**What goes wrong:** two loops ask for the same steps. With one server machine the second is told to wait (429), and the result is right. With two machines each does the step: in my run every step was asked for twice, and the page said "12 reports found, 12 sent by the player, in 120 files" for 6 reports in 60 files. The list itself showed 6 rows.

**Severity:** P3 (an admin's count is wrong, and the servers do the work twice). **How sure:** certain for the page; it needs two machines running and a quick press.

**Fix:** give each search its own mark, and let a loop end when it is no longer the current one; or end the request on Stop.

### Fix agent answer

Fixed in ea25bc4f. Each search has its own mark, and Stop ends the request on its way; a loop that is no longer the current one ends without counting. The check in early-check does Stop and Go on within one slow step: before the fix it said 11 reports in 110 files, now 6 in 60, with 6 rows. Also: a step always gets past at least one group of files or one day before the time counts, a step that ended at a day's edge no longer lists that day again, and each row is made as its file is read, with the log dropped at once.

### Reviewer verdict (23 December 2026): Fixed (ea25bc4f)

Read the change. Run again with one and with two server machines: Stop and Go on once, three times in a row and in the pause between two steps; closing the window and opening another person. Each search gave 6 reports in 60 files. Only the step that was stopped is asked for again, and its first answer is not counted.

The small points below are done too: the search ends with a listing of 4.1 s and of 9 s a day, and the worst step now takes 39 to 50 MB instead of 51 to 94. `personreports.test.js`: 7 of 7. The CI run of ea25bc4f was not finished at this point (unit tests green).

## Small points (no answer needed)

- If listing one day takes longer than the step's 4 seconds, the step ends where it began, and the page asks for the same step without end until Stop. Seen with a listing of 4.1 s; with 1.5 s it finishes. Always looking at one group of files before the time is checked would avoid it.

- A step keeps the whole logs of up to 43 reports until its end, though the answer has none of them. Making each row as its file is read would keep the memory small on the 512 MB server.

## What can a player no longer see or do after it?

Nothing. An admin loses nothing either.
