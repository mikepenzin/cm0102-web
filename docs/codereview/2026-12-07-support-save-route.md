# Review: claude/support-save-route (2026-12-07 16:29 UTC)

Branch claude/support-save-route, head abbcd552a0d4555181ab88fbf97649685789e3ea: one commit on main 68f4dcb2. It adds
GET /api/admin/report-save?key=. I read the diff and the code it relies on: stats.mjs report, send, reportFile and
REPORT_KEY; cloud.mjs saveKey and saveBefore; s3.mjs get; server.mjs statsRoute's gate.

Access and privacy, the orchestrator's questions:
- A tampered key or path:
  - The key must match REPORT_KEY (stats.mjs:22, `^reports/\d{4}-\d{2}-\d{2}/\d+-[a-z0-9]+\.json$`) before the
    store is read (stats.mjs:369-371). So no `..`, no `saves/…` and no states.json.
  - The account comes only from the report file's `id`, as `^g:([0-9A-Za-z_-]{1,64})$`. saveBefore checks the sub
    again (cloud.mjs:756).
  - The list prefix is `saves/<sub>/` with its slash, so one sub cannot match another that starts with it.
  - No other query parameter is read.
- The report's id: set by the server only. In report() (stats.mjs:227) and send() (stats.mjs:252) it is
  `g:${user.sub}` from the signed-in session, or `a:<anon>`. Nothing of the body goes into id. `...tagged`, spread
  after it, is the server's own channel and game (stats.mjs:108).
- Timing and headers: the route is answered only after the admin/support gate (server.mjs:306-310). A player or an
  unknown bearer gets 401/403 before any store read, so no timing reaches them. The headers give only the name, the
  time, the raw size and no-store.
- The gate: for the support token it lets any method through on this one path. The route then answers 405 to all but
  GET. It widens nothing else: POST or PUT to /api/admin/report is still refused.
- The log line (server.mjs:445) holds the report key, the save's name and time, and who asked. It holds no email.
- Tests: reportsave.test.js passes (1/1). It covers the support token and the admin token, a report without an
  account, another account's report getting its own save, seven tampered keys, extra parameters, POST, no save before
  the report, no token, another bearer, and a player's session. web/ npm test: 392 pass, 0 fail.

## C39: the privacy page still says no saved game goes with an error report, and that a save goes only when the player picks one

- Commit: abbcd552.
- File: web/privacy.html:49-50, 84-93 (unchanged on this branch); server.mjs:433-450.
- What goes wrong:
  - privacy.html tells players two things:
    - of the automatic error reports (usage statistics): "If the game stops on an error, its message and the last
      lines of the game's log go to the server too. No IP address is kept, and nothing of your saved games is sent."
    - of Send to the developer: "If you choose a saved game in the dialog, that file goes too", and "We use reports
      only to find and fix errors".
  - The new route lets the developer (the support token, used from a developer's session, or the admin) download the
    cloud save of the account named on any report, automatic ones included. The player chose no save, and the page
    never says so.
  - The follow-up the owner approved (automatic reports carry the name of the save in play, and the route serves it)
    widens this further.
- Failure scenario: a signed-in member with Cloud Saves and statistics on has the game stop on an error. The page sends
  the automatic report. The support token then downloads that member's latest cloud save from before the report, with
  the manager's name as they typed it. Under the privacy page, the player was told nothing of their saved games goes
  with such a report.
- Severity: P2 (privacy: the published policy no longer matches what the site does). The owner approved the route,
  but the policy text is still the old one.
- Suggested fix:
  - Add a sentence to privacy.html, under the statistics' error reports and under Cloud saves. For example: "When
    your account has cloud saves and an error report names it, the developer may open the cloud save you saved last
    before the error, only to find and fix that error."
  - Mirror it in the nine tables if privacy.html is translated, per the web-languages skill.
  - Do the same for the follow-up, which names the save in play.
  - Alternatively, if the owner prefers, limit the route to reports the player sent (`sent: true`), which the
    current text covers better.
