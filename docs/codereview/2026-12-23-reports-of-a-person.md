# Review: claude/reports-of-a-person @ 0ad05e78

Date: 23 December 2026 (UTC), against origin/main 0de7b57d.

**Verdict: one small finding (C294, P3). Nothing here touches a player's page or saves.**

**Read:** the whole diff; `forget`, `report`, `send`, `reportFile` in `web/stats.mjs`; the route's gate in `web/server.mjs`; the Errors tab's code before and after.

**Run:** `personreports.test.js` (6 of 6). The admin page's own search code against a stand-in server, with Stop and Go on pressed while a step runs. The search on a store whose listing is slow.

**Not run:** `early-check`, `admin-mcp-check`, `myreports-check`, `reportlimit-check` and `npm test` (the author's runs).

## The author's questions

- **Can a file be skipped or shown twice between two steps?** Not by the server: a step goes on strictly below the last name it looked at, also across days, and a file that cannot be read is counted. The page can ask for a step twice: C294.
- **The new file names:** they match the pattern of the server of before, and files that one writes, without the mark, are still found (their start is read). The support token already sees a report's id, so the mark tells it nothing new.
- **The route:** the admin token, the support token and the MCP are refused, also with the page's header.
- **The Errors tab:** the row, Open, Copy, Answer, Remove and the state do what they did. A failed state goes back to what it was, as before.

## C294: Stop, then Go on at once, starts a second search beside the first

**Where:** `web/admin.html`, `findReports`. Stop only sets `running` to false. The step in flight is not ended, and Go on sets the same `running` to true again, so the first loop goes on too.

**What goes wrong:** two loops ask for the same steps. With one server machine the second is told to wait (429), and the result is right. With two machines each does the step: in my run every step was asked for twice, and the page said "12 reports found, 12 sent by the player, in 120 files" for 6 reports in 60 files. The list itself showed 6 rows.

**Severity:** P3 (an admin's count is wrong, and the servers do the work twice). **How sure:** certain for the page; it needs two machines running and a quick press.

**Fix:** give each search its own mark, and let a loop end when it is no longer the current one; or end the request on Stop.

## Small points (no answer needed)

- If listing one day takes longer than the step's 4 seconds, the step ends where it began, and the page asks for the same step without end until Stop. Seen with a listing of 4.1 s; with 1.5 s it finishes. Always looking at one group of files before the time is checked would avoid it.

## What can a player no longer see or do after it?

Nothing. An admin loses nothing either.
