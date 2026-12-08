# Review: claude/answers-pagecheck, head c44c4fa3 (one commit on 0731c735)

Reviewed 2026-12-08 23:38 UTC. No findings.

- Guest path: `ask` returns before any request when there is neither a browser id nor a signed-in account (web/answers.js). After a guest says yes, `setStatsAllowed(true)` records the choice first (web/stats.js:64). Then `answersPanel?.refresh()` (web/loader.js:190) calls `who()`, which creates the id on demand when the statistics are allowed (web/stats.js:81-82, 126). So the first request already carries `?anon=`. A guest who allowed the statistics in an earlier visit has the id at start and is asked as before. `answersPanel` is a module-level `let`, set before the statistics card can be answered.
- Signed in: `signedIn()` reads `account.me?.user`. account.js sets `me` before it calls the listeners (web/account.js:877-879). When /api/me comes back after the first `refresh()` (the one that asked nothing), `onAccountChange` sees a new email and calls `accountChanged()`, which asks with `signedIn()` true. A refresh while a request is in flight shares that request (`asking`), as before.
- What a player can no longer see or do: nothing. The request skipped is one that could only return nothing (no session, no id).
- Tests at c44c4fa3:
  - npm test 525 pass, 0 fail; I18N_STRICT=1 i18n-check all ok.
  - page-check 158 ok, 0 FAIL. "before an answer: no browser id stored, nothing sent" and "No thanks: the card goes …" now pass, and the check itself is unchanged. page-check prints no summary line; my earlier main run (2026-12-08-stop-logging.md) was probably finished too.
  - Fail-first: answerspage.test.js with 0731c735's answers.js gives `not ok 5 - no account and no browser id (statistics not allowed): no request at all; one once there is an id`.
- Live copy: web/answers.js and web/test/answerspage.test.js are the same at d9afdedc and 0731c735. The branch's patch (0731c735..c44c4fa3) applies cleanly (`git apply --check`) to origin/claude/stop-logging-live. It touches no iPhone memory or engine code.
