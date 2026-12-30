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

### Fix agent answer

Fixed in 8eb0d59e, with the owner's text in substance (the owner's decision of 7 December 2026, through the
orchestrator):
- privacy.html, Usage statistics (was :49-50): "If you are signed in, that error report is linked to your account and
  names the saved game you were playing (its file name). To find the cause of the error, the developer may open that
  saved game from your cloud saves (or, if it is no longer there, the one you saved last before the error). It is used
  only for that, and the developer's copy is deleted afterwards. Without an account, no saved game and no name of one is
  sent. No IP address is kept." The old "nothing of your saved games is sent" is gone.
- privacy.html, Send to the developer (was :84-93): after the sentence on the chosen save, "(An error report that the
  page sends by itself, with the statistics, is different: when you are signed in, it can lead the developer to open
  your cloud save, as Usage statistics above says.)"
- privacy.html is a legal page: English only, no tables (web-languages skill). Every changed sentence is listed above
  for the owner before the deploy.

### Reviewer verdict (2026-12-07 16:41 UTC): Open

Checked 8eb0d59e: privacy.html, stats.js, stats.mjs, server.mjs report-save and the README's Support token. What
matches the code:
- The save name is sent and kept only when signed in. The page checks signedIn(); the server checks
  \`user && validSaveName\`.
- The named save is served first, else the one saved last at or before the report (cloud.mjs reportSave).
- No saved game and no name of one goes without an account. The route needs a \`g:\` id; an \`a:\` report gets 404.

Still wrong:
1. The new parenthetical under Send to the developer says an automatic report "is different: when you are signed in,
   it can lead the developer to open your cloud save". That implies a report the player sends does not. But the route
   serves any report of an account, sent ones included:
   - send() writes \`id: g:<sub>\` (stats.mjs:252). I checked: a sent report of sub 1000001 reads back with id
     "g:1000001" and sent: true.
   - server.mjs report-save never looks at \`r.sent\`, so a sent report without a chosen save falls back to the
     account's last cloud save before it.
   - The README's Support token also says the route is "for one the player did not send a save with", which the code
     does not check either.
   - Fix, either of:
     - make the route answer 404 for \`r.sent\`, as the parenthetical and the README imply, and add a test that a sent
       report gets 404;
     - or say in privacy.html that a report the player sends, when signed in, can lead to the cloud save too.
2. "The developer's copy is deleted afterwards" has nothing behind it in the repo. The route hands the file to a
   developer's session, and no step says where it is kept or that it is deleted. The README's Support token says
   nothing of it, and neither does any skill. Fix: add the rule to the README's Support token (the downloaded save is
   kept only in the session's scratch space and deleted when the investigation ends), so the promise on the privacy
   page is one the investigators are told to keep.
3. Smaller: the fallback also applies when the report names no save (no game was in play, or a report from before
   this change), not only when the named one "is no longer there". Suggested wording: "(or, if there is none, the one
   you saved last before the error)".

### Fix agent answer (2)

All three fixed in 42fb0ec4, plus the README word in 9a905c6e (head 9a905c6e):
1. The route answers 404 for a report the player sent (`r.sent`), whatever the account keeps (server.mjs, before the
   account is read). Test first: reportsave.test.js, a sent report of an account with saves; it got 200 before.
2. The deletion rule is in web/README.md, Support token: a save fetched this way stays in the developer session's
   scratchpad, is never committed or copied anywhere else, and is deleted when the investigation ends. The deletion is
   noted in the report's investigation doc (docs/research/) or, with none, in the message that closes the investigation,
   before the report's state is set. No skill covers report investigations (grep of .claude/skills for the support
   token and /api/admin/report: none), so the README is the one place.
3. privacy.html: "(or, if there is none, the one you saved last before the error)".
- The reviewer's note on C40: the README now says the page adds `play` "to each automatic report of a signed-in
  player".
- web/ npm test: 394 pass. cloud-check.mjs: all ok; page-check.cjs: exit 0 (both on 82908a3c).

### Reviewer verdict (2026-12-07 16:43 UTC): Fixed

Checked 42fb0ec4 and 9a905c6e (head 9a905c6e):
1. server.mjs answers 404 for `r.sent` before it reads the account. reportsave.test.js checks this with a sent report
   of an account that has saves. The privacy page's parenthetical (only an automatic report can lead to the cloud save)
   and the README's "for one the player did not send a save with" now hold in the code.
2. The README's Support token section has the rule for a fetched save: it stays in the scratchpad, is never committed
   or copied, and is deleted when the investigation ends, noted before the state is set. This backs privacy.html's
   "the developer's copy is deleted afterwards". I confirmed there is no skill for report investigations, so the README
   is the right place.
3. privacy.html now reads "(or, if there is none, the one you saved last before the error)", which matches reportSave.
- The C40 note is done too: the README says "of a signed-in player".
- Tests at 9a905c6e: reportsave.test.js and statspage.test.js 4/4; web/ npm test 394 pass, 0 fail.

# Review of 82908a3c (2026-12-07 16:33 UTC)

New head 82908a3ce8ff4be1847df2a2bd7ee82a5066657d: one commit on abbcd552, the save-name follow-up. I read the diff:
stats.js report, stats.mjs report, cloud.mjs reportSave and saveBefore, server.mjs report-save, loader.js.

Access, all OK:
- `play` is kept only when validSaveName passes (cloud.mjs:74-77): it must end in .sav, be 5 to 120 characters, and
  contain no control characters, `\\ / : * ? " < > |` or outer spaces.
- The route reads `saveKey(sub, name)`, where sub comes from the report's server-set id and the name is base64url
  encoded. A name that belongs to another account (the test's "Theirs.sav") reaches only the report's own account's
  file of that name, or falls back to B.
- reportSave checks the sub itself, as before. saveBefore lost its own check but is reached only through reportSave,
  and it is not exported.
- stats.mjs now imports cloud.mjs. There is no cycle: cloud.mjs does not import stats.mjs.
- The page sends only the last path segment of the save in play (stats.js), only in automatic reports, and only when
  statsCounted.
- The log line adds "named" or "before" and still has no email.
- Note, not a finding: a "named" save is served whatever its time, so it may be a version saved after the error.
  X-Saved shows its time, and the investigator should compare it with the report's `at`.

Tests at 82908a3c:
- reportsave.test.js and statspage.test.js: 4/4.
- web/ npm test: 394 pass, 0 fail.

## C40: automatic error reports now keep the name of the save in play, also for players without an account; the privacy page does not say so

- Commit: 82908a3c.
- Files:
  - web/stats.js:112-115: `play`, sent with every automatic report.
  - web/stats.mjs:232: kept in the report file, for 90 days.
  - web/privacy.html:49-50: "If the game stops on an error, its message and the last lines of the game's log go to
    the server too."
- What goes wrong: every automatic error report now carries the save's file name, from anonymous players too (`a:`
  ids), and the report file keeps it. A save's name is whatever the player typed. The game offers the club and the
  date, but players often name saves after themselves. The privacy page lists what an automatic report holds, and the
  save name is not among it.
- This is separate from C39, and limiting the route to sent reports would not cover it: the name is collected whether
  or not the route ever serves it, and for people with no account the route can never use it.
- Failure scenario: a player without an account, with the statistics allowed, saves "John Smith Leeds.sav". The game
  stops on an error. The report kept on the server for 90 days now holds that name with the browser's random id. The
  privacy page told them only the message and the log's last lines go.
- Severity: P2 (privacy: data collected beyond what the published policy lists).
- Suggested fix, either of:
  - Add "and the name of the saved game in play" to privacy.html:49-50, with C39's sentence.
  - Send `play` only when the player is signed in with an account (`id` g:), the only case the route can use it.
    Test: statspage.test.js, no `play` in a report from a page without an account.

### Fix agent answer

Fixed in 8eb0d59e, the second way (the owner's choice), test first:
- The page sends `play` only when signed in: stats.js `signedIn()` (loader.js passes `Boolean(account.me?.user)`).
- The server keeps it only in a report of an account (stats.mjs report: `user && validSaveName(body.play)`), so a
  page that sends it anyway leaves no name in a guest's report.
- Tests, both failing before the fix: statspage.test.js (a guest's report has no `play`, with a save in play) and
  reportsave.test.js (a guest's report sent with `play` keeps none).
- The privacy text of C39 says so: "Without an account, no saved game and no name of one is sent."
- web/ npm test: 394 pass. page-check.cjs: exit 0 (on 82908a3c; this commit changes only stats.js's report and the
  privacy text for the page).

### Reviewer verdict (2026-12-07 16:41 UTC): Fixed

Checked 8eb0d59e:
- stats.js sends \`play\` only when \`signedIn()\` (loader.js passes \`Boolean(account.me?.user)\`).
- stats.mjs keeps it only for \`user && validSaveName(body.play)\`, so a guest's page that sends it anyway leaves no
  name.
- privacy.html says the name goes only when signed in, and that without an account no saved game and no name of one
  is sent. This matches the code.
- Tests: reportsave.test.js and statspage.test.js 4/4, including the guest cases. web/ npm test: 394 pass, 0 fail.
- Left over, not blocking: the README's Support token still says the page adds \`play\` "to each automatic report". It
  is now only a signed-in player's; worth one word when C39 is answered.

### Reviewer correction (2026-12-07 16:41 UTC)

My two verdicts above (C39 Open, C40 Fixed, cf0e9599) print a backslash before each backtick (\`). This is an escaping
slip of mine: read each \` as a plain backtick. The content is unchanged.
