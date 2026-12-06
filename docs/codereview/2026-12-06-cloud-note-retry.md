# Review: claude/cloud-note-retry (2026-12-06 11:23 UTC)

Branch head 0fe85719cb7bc28851df09cdcdb2d50d5c2bc297 (one commit, 0fe8571), from main at 53a1132.
Changes: `web/account.js` `leaveNotes`, `web/test/cloudnote.test.js`, `web/README.md`.

Nothing actionable.

Checked:
- `npm test` (web/) on 0fe8571: 370 pass, 0 fail.
- The test fails first: with `web/account.js` from origin/main, `cloudnote.test.js` test 4 fails ("the note is sent
  again after a 503"); with the branch's file it passes.
- Per-version keys: `noted` and `noting` both hold `'<name> <mtime>'` (account.js leaveNotes, `id`). A 2xx for an
  older version adds only that version's id, so a newer version is still sent at the next hide.
- A keepalive whose promise never settles: `noting` is page memory. If the page is gone, the set goes with it. If the
  page is frozen or kept in the back/forward cache, the promise settles when it runs again, `.finally` clears the
  mark, and the next hide retries. No case leaves a mark on a live page with nothing pending.
- Hide then pagehide (loader.js onHide runs on both): the second event sees `noting` and sends nothing. If that first
  request then fails and the tab is closing, no third event follows, so the note is not sent. This is the
  "no retry loop" design, not a regression: before the change, the second event was skipped too, because `noted` was
  already set.
- Not a regression, no action: an older version's POST still in flight can reach the server after a newer one's and
  overwrite the note (`cloud.mjs` writeNote puts `saved` without comparing to the stored note). The warning still
  shows, and an upload of the newer version still deletes the note (`saved <= uploaded`, cloud.mjs:775). The same
  could happen before this change.
- No player-facing text changed: the new string is a log line only.
