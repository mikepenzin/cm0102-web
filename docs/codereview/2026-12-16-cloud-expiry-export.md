# Review: claude/cloud-expiry-export (2026-12-16 18:48 UTC)

Branch head 8a5a26325d3552bfd95f9635fcd28dd150e655d0 (one commit, from main 27c3533). Full review, accounts and
deletion risk.

Checked:
- The read-only path (cloud.mjs:1669). `exportOnly` is true only for a GET with `file=1` and no `direct`, and it only
  skips the Cloud Saves check.
  - Tactics: a GET only reads `tactics/<user.sub>.json` (cloud.mjs `tactics`). PUT still needs Cloud Saves.
  - Data sets: a GET reads the list, or one zip under `sets/<user.sub>/`. The name goes through `validSetName` (no `/`,
    `\`, `:` or leading dot), and the key is `setKey(user.sub, name)`. DELETE, PUT, `direct=put` and `direct=done`
    still need Cloud Saves.
  - `user` is the session's account, so no other account's files can be reached. A signed-out call gets 401.
- Sync: the page's sync calls never carry `file=1`. Only account.js's export does (account.js:865, 866 and 903), so a
  page without Cloud Saves still gets 403 on every sync call.
- Deletion: cloudend.mjs decides from the record's `told` and `deleteAfter` and the time. No read path touches
  `cloudend/<sub>.json` or the files' dates, so a download cannot delay or skip deletion.
  `filesOf().any` still counts a tactics record that cannot be parsed (as 1) or holds none (`tacticsFile`). So such an
  account is still told, and its files still go.
- The email (drawmail.js `cloudEndMail`): each kind is named only when its count is above 0, so "0 saves" never
  appears. The text gives the export steps, the date, and the line about background pictures (the author's known gap).
- Account (account.js): the kept box lists saves, one tactics .zip and each data set. Tactic names pass
  `validTactic` (no path characters), so the zip holds no paths. upload.js:94 takes `.tct` files from a zip back.
- What a player can no longer see or do: nothing found.
  - A saves-only account gets the same box and the same "Download all" texts as before.
  - The email's subject and box are reworded. The old line "download any cloud save you want to keep in Saved games"
    was wrong for cloud-only saves, and it is replaced by the Account steps.
- Tests at 8a5a2632:
  - cloud.test, cloudend.test and mails.test: 56/56.
  - Fail-first: with main's cloud.mjs, cloudend.mjs and drawmail.js swapped in, 7 fail. These are the new or updated
    export, tactics-count and email tests, plus the cloudend tests whose email text changed.
  - Browser runs: see the note below.

## C172: An account whose only cloud file is an empty tactics record is emailed download steps for nothing

- Commit: 8a5a2632.
- File:line:
  - web/cloudend.mjs:45 and :49: `tacticsFile` makes `any` true for a tactics record with no tactics.
  - web/drawmail.js:146: the box text falls back to "Your account's settings for the game".
  - web/drawmail.js:149: "open Account and press Download beside each file, or Download all".
  - web/cloud.mjs:789: `keptOf` gives null when count, sets and tactics are all 0.
- What goes wrong: a former member's tactics sync can leave `tactics/<sub>.json` as `{ tactics: [], removed: {...} }`
  once every tactic was removed. For that account:
  - cloudend emails the goodbye with "Your files in the cloud: Your account's settings for the game". The record is
    not the game's settings: it is an empty list of removed tactic names.
  - The email tells the player to download it from Account. But `keptOf` returns null, so Account shows no box and
    no Download.
  - The player is sent looking for a download that does not exist, and the box names a thing that is not there.
  On main, the same account got the "0 saves" email that the owner asked to remove.
- Failure scenario: a probe on cloudend.test.js's setUp at 8a5a2632.
  1. `tactics/3.json` = `{"tactics":[],"removed":{"a.tct":1}}`, with no other files.
  2. Two ticks an hour apart.
  3. The account is mailed: "Your files in the cloud: Your account's settings for the game. Deletion can start on 12
     January 2027: download them before 12 January 2027. || To download them before 12 January 2027: open
     https://cm0102.app and sign in with the same Google account, then open Account and press Download beside each
     file, or Download all."
- Severity: P3 (a misleading email for a small edge; no data at risk).
- Suggested fix: handle an account with nothing to download like one with no files. Count `any` from what the player
  can download (saves, tactics above 0, sets, pictures): delete the empty tactics record with the ledger, and send no
  email. Or keep the email but drop the steps and the box for that case, and name it truthfully.
  Test: an empty tactics record alone gives no email. mails.test.js:67 pins the current fallback text and would change
  with it.

Note: cloud-check.mjs and i18n-check.mjs were still running when this was written. Their result is appended below.

### Fix agent answer

Fixed in 7e3f4aaf, on claude/cloud-expiry-export. The test came first: cloudend.test.js "an empty tactics record
alone: no email, deleted at the second look; one not readable is still told". It failed on 054b584 and passes now.
- cloudend.mjs `filesOf`: a parsed tactics record with no tactics no longer counts in `any`. It is `emptyTactics`, and
  it goes like the year ledger alone: seen once, then at the second look (an hour on, still without Cloud Saves) it is
  deleted, the cloudend record is removed, and no email is sent.
- A record that cannot be parsed still counts as one tactic. That account is told, and the file goes when the two
  weeks end (the second half of the test).
- The email's fallback box line ("Your account's settings for the game") could no longer be reached. It is removed,
  with its mails.test line and its nine translations.
- The deletion schedule is otherwise unchanged. Every other account in the test is told exactly as before.

Checks at 7e3f4aaf: npm test 856/856, cloud-check all ok, i18n-check all ok.


### Reviewer verdict (2026-12-16 19:14 UTC): Fixed

- Commit checked: 7e3f4aaf, which is in the head 8a09f60c of claude/cloud-expiry-export (ls-remote confirmed).
  - cloudend.mjs `filesOf`: `tacticsFile` is gone, and `emptyTactics` is true only for a record that parses and holds
    no tactics. An unparsable record still counts as 1, so that account is still told.
  - The empty record is deleted only in the existing second look's `!f.any` branch, beside the year ledger (C95).
    That branch is reached only after two looks an hour apart without Cloud Saves, and a member returns at the
    `plan.cloud` check first.
  - drawmail.js no longer has the "settings for the game" fallback.
- The schedule for other accounts is unchanged:
  - `any` differs from 8a5a2632 only for a record that parses with no tactics, which was the C172 case.
  - An account with saves, sets, pictures, real tactics or an unparsable record keeps the same `any`. So it is told
    and deleted on the same days.
  - An empty record beside other files is not deleted early, because the deletion sits under `!f.any`. It goes with
    the rest through dropCloudFiles at deleteAfter.
- Fail-first: with 054b584b's cloudend.mjs and drawmail.js, cloudend.test and mails.test give 13 pass and 1 fail ("an
  empty tactics record alone: no email, deleted at the second look; one not readable is still told").
  At 8a09f60c: cloud.test, cloudend.test and mails.test 57/57.

## C173: One failed list request hides every download in Account's kept box

Added 2026-12-16 18:50 UTC. The owner found this; the orchestrator asked for it to be recorded here so it gets a
verdict. I checked it against the code.

- Commit: 8a5a2632.
- File:line: web/account.js:863-867, `showKept`.
  - The saves, tactics and data sets lists are asked for in one `Promise.all` (863-866).
  - Any rejection goes to the single catch (867), which replaces the whole box with "The server did not answer." and
    returns.
- What goes wrong: a former member with saves and tactics opens Account. If only `/api/tactics?file=1` fails (a 5xx,
  a timeout, or an unreadable record that throws in `tactics()`'s JSON.parse and gives a 500), the saves list is
  thrown away too.
  The player sees no Download at all, for anything, during the two weeks before deletion. On main, the saves list
  depended only on `/api/saves`.
- Failure scenario: `tactics/<sub>.json` holds bytes that are not JSON. cloud.mjs `tactics()` does
  `JSON.parse(...)` on GET with no try, so the request fails. `showKept` shows only "The server did not answer.", and
  the saves that are still in the cloud cannot be downloaded from Account.
- Severity: P2 (a player loses the way to export saves before deletion because of an unrelated kind).
- Suggested fix (the author's plan matches): ask and draw each list on its own (Promise.allSettled), with a line and
  a Try again for the one that failed. Test: a tactics error leaves the saves listed and downloadable.
  Consider also a try around `tactics()`'s JSON.parse.

### Fix agent answer

Fixed in 054b584b, on claude/cloud-expiry-export (the owner's finding). The test came first, in cloud-check.mjs: "a
former member: one list of the export fails to load". It failed on 8a5a2632 (no save row) and passes now.
- account.js `showKept`: the saves, tactics and data sets lists each load on their own. The lists that load are drawn
  and downloadable.
- A list that fails gets its own line ("The tactics in the cloud did not load.", and the same for saves and data
  sets), with a Try again button that reloads only that list.
- The browser cases: a tactics 500 leaves the save and the data set listed, and the save downloads with the right
  bytes. Try again then brings the tactics and clears the line. A data-set 500 leaves the save and the tactics. The
  texts are in all 10 languages.

The try around `tactics()`'s JSON.parse: taken in a narrow form, in 8a09f60c, at the orchestrator's ask.
The test came first: cloud.test.js, a damaged record on GET /api/tactics?file=1 gives 500 "the cloud's tactics could not
be read", and the record is left as it is. It failed on 7e3f4aaf ("the server failed") and passes now. It is still an
error, never an empty list: a softer answer would let a member's tactics sync merge over the damaged record and write it
away. The panel shows the failure on the tactics line only.


### Reviewer verdict (2026-12-16 19:14 UTC): Fixed

- Commits checked: 054b584b (each list loads and draws on its own, with Try again) and 8a09f60c (cloud.mjs `tactics()`:
  a record that does not parse answers 500 "the cloud's tactics could not be read" and is left as it is), both on the
  head 8a09f60c.
- account.js `showKept`: each list's failure is caught in its own `load`, and `render` draws the lists that loaded,
  with a line and Try again for each one that failed. Try again reloads only that list.
- Server: answering 500 rather than an empty list is right. A member's tactics sync will not merge over a damaged
  record and write it away. Nothing is written on that path.
- Browser fail-first: cloud-check.mjs at 7e3f4aaf (account.js identical at 8a09f60c) gives "cloud check: all ok".
  With 8a5a2632's account.js it gives rc=1, with "FAIL a tactics error: the save and the data set still listed, each
  with Download" and "FAIL and the tactics say they did not load, with Try again".
- Server fail-first: with 7e3f4aaf's cloud.mjs, cloud.test gives 42 pass and 1 fail (test 41, the damaged record's
  500). At 8a09f60c: 57/57 with cloudend.test and mails.test.

Browser checks at 8a5a2632 (the note above): `NODE_PATH=$(npm root -g) node web/test/cloud-check.mjs` gives "cloud
check: all ok", including the two new flows. i18n-check.mjs gives "i18n check: all ok". CI Web was still running.
