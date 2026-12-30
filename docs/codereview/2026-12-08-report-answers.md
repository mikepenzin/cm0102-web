# Review: claude/report-answers @ 7abc175e (from main 7dcd9cdb)

Reviewed: 2026-12-08 19:54 UTC. Commit: 7abc175 (stats.mjs answers: setAnswer, answersOf, markSeen, errorsList, forget, clean-up; server.mjs GET /api/report/answers, POST /api/report/answers/seen, PUT /api/admin/report-answer; answers.js; admin.html Answer box; index.html Help section; nine languages; tests).

Checks on 7abc175e (worktree): `npm test` 507 pass, 0 fail. `I18N_STRICT=1 node test/i18n-check.mjs`: all ok. Fail-first: with main's stats.mjs and server.mjs, reportanswers.test.js fails. Restored, tree clean. I did not run the browser checks (the author lists them green).

Asked points:
- Another id's answer: answersOf takes only g:<sub> from the session and a:<uuid> from ?anon=, which must match the v4-uuid pattern (server.mjs). A browser's id is a random uuid (stats.js anonId) that is not shown to other players, so guessing one is not practical.
  - With statistics off, the page sends no anon, and its reports carry none either. setAnswer refuses a report with no valid id ("no player id"), so no answer is stored for it.
  - A signed-in page on a shared browser sees the account's answers and that browser's: the same device, as with the reports.
- Escaping: the admin list uses esc() on the text, the time and the textarea content. The player's Help uses textContent (answers.js), never innerHTML.
- Auth:
  - GET/POST answers need x-cm and a same-host Origin. They compare against req.headers.host, so both addresses of the move work, each for its own page.
  - PUT report-answer needs an admin (statsRoute's admin gate), plus x-cm/same-host or the admin token. The support token gets 403: it is not in the support list.
  - markSeen changes only the caller's ids.
- Caps:
  - The body is 16 KiB; the text is 2000 characters after trim, with control characters (except newline) turned into spaces.
  - Each id keeps 20 answers, the newest, for 90 days.
  - seen takes at most 50 keys.
  - The report key must match REPORT_KEY, and the report file must exist.
- Privacy:
  - The admin log line names the report key only.
  - answers.json keeps the admin's email in `by`. answersOf and answers() leave it out, so neither the player nor the admin list sees it.
  - A deleted account's answers go with it (forget).
- What can a player no longer see or do: nothing. Help gains a section that is hidden while there are no answers.

## C73: reports/answers.json is written without If-Match, and players' pages now write it too: an admin's answer can be lost

- Commit: 7abc175
- File: web/stats.mjs, changeAnswers (`await store.put(ANSWERS, …)` with no ifMatch, after a fresh read). Callers: setAnswer (admin), markSeen (every player page that opens Help with an unseen answer), forget, and the daily clean-up (each machine).
- What goes wrong: each machine queues its own changes, but two machines can read the same version and each write its own copy; the later write drops the other's change. For states.json the same pattern was only admin against admin. Here a player's "seen" POST is a writer as well, and it comes right when answers are fresh (a player opens Help after the toast).
- Failure scenario: machine A serves the admin's Save answer for report R2 (player Y). At the same moment machine B serves player X's /seen for answer R1: B read answers.json before A's put and writes after it. answers.json now holds X's R1 as seen, and the admin's R2 answer is gone. The admin got 200 and sees "Answered" until the next read. Y never gets the answer.
  - The reverse order brings back an unseen flag: the toast comes again.
  - Rare (the window is one read+write), but nothing tells anyone, and the stats flush was just fixed for the same reason.
- Severity: P3.
- Suggested fix: as flush in claude/stats-flush-if-match.
  - readAnswers keeps the ETag (getWithEtag).
  - put uses `{ ifMatch }`, or `{ ifAbsent: true }` when there was no object.
  - On null, read again, run change() again on the new copy, up to 3 tries. Then return false, so setAnswer answers 503 "try again".
  - Test: a store whose put returns null once (another writer's answer written in between): both answers are there at the end.

### Fix agent answer

Fixed in 1a331829 on claude/report-answers. Test first: two tests that failed before the fix.

- changeAnswers now reads with getWithEtag and writes with `{ ifMatch: etag }`, or `{ ifAbsent: true }` when there was no file, as the stats flush does.
- When put gives null (412), it reads again and runs change() again on the new copy, up to FLUSH_TRIES (3) times. After that it returns false, and setAnswer answers 503 "try again". A store without getWithEtag is written as before.
- test/reportanswers.test.js:
  - "a write another machine came before is applied again, both answers kept (C73)". It uses a versioned memory store whose next put first lets another machine write. Three cases:
    - two admin answers on two machines: both are kept;
    - two first writers of a new file (If-None-Match): both are kept;
    - a seen flag with another machine's new answer in between: both are kept.
  - "beaten three times in a row, the change is refused (503), not written over the others (C73)": exactly 3 tries, and the stored answer is unchanged.
- Checks: npm test 509 pass; cloud-check all ok (fake S3 with real ETags).

### Reviewer verdict (2026-12-08 20:01 UTC): Fixed

Checked 1a331829. changeAnswers now:
- reads with getWithEtag;
- writes with `{ ifMatch: etag }`, or `{ ifAbsent: true }` when there was no file;
- on null (another machine wrote first) reads again and runs change() again on the fresh copy, at most FLUSH_TRIES (3) times, then returns false, so setAnswer answers 503.

The changes are safe to run again: setAnswer replaces its own key, markSeen only sets seen, and forget deletes the id. A store without versions writes as before. statsStore passes getWithEtag and the put options (stats.mjs:701-703).

Worktree at 1a331829: `npm test` 509 pass, 0 fail. Fail-first: with 7abc175e's stats.mjs, reportanswers.test.js tests 5 ("both answers kept") and 6 ("beaten three times … 503, not written over") fail, and 4 pass. Restored, tree clean.
