# Review: claude/year-ledger @ 4fc70726 (the owner's two sync asks; tests dc45abbf), 2026-12-11 00:17 UTC

Full review: sign-in, sync and the account boundary. Run in a clean worktree after `npm ci`:
- `npm test`: 639 pass, 0 fail.
- `I18N_STRICT=1 node test/i18n-check.mjs`: all ok.
- `test/yearledger.test.js`: 19 pass. `test/cloud.test.js`: 39 pass.
- Fail-first with 1356b5cb's `cloud.mjs`, `loader.js` and `yearbook.js`:
  - yearledger fails 5 (12, 13, 17, 18, 19);
  - cloud fails 1 (17: one record per account, written over its last version only).

The orchestrator's questions:
- `/api/me` `user.id`:
  - It is `sha256("cm0102-account:" + sub)` cut to 16 hex. It is sent only to the signed-in account itself, and holds no email.
  - Its only uses are yearbook.js's browser keys and `x-cm-account` (loader.js:698, 716, 732, 1809; cloud.mjs:90, 1340).
  - No other consumer of `/api/me` reads `user.id`, and nothing serialises `me.user` anywhere. Adding the field breaks nothing.
  - Remark: the hash has no secret. Anyone who knows a Google sub can compute the id. That is harmless here: the server never trusts the id, only compares it with the cookie's own account.
- The epoch drop:
  - `setAccount` clears the debounce timer.
  - The save-wait loop runs before `run()` takes its `mine`, so a run that waited through a switch does its look under the new account's record. Nothing of the old account moves; this is right.
  - A look that began under A writes only into A's record (`k`) and does not sync after the switch.
  - `syncCloud` checks the epoch after each await. It merges nothing from a GET that names another account.
- The 403 path: a PUT whose `x-cm-account` is not the cookie's account gets 403 before the body is read (cloud.mjs, `yearLedger`). The page then turns its cloud off (`cloudOn = false`). Test 19 covers it.
- The conditional put:
  - `s3.put` sends `if-match` or `if-none-match: *` and turns 412/409 into null (s3.mjs:138-142). The route turns that null into 409.
  - The base is the raw ETag of the GET, quotes included, which is the right form for If-Match.
  - The race test in cloud.test.js:444 runs both PUTs at once against the fake S3. The fake honours both headers (fakes.mjs:105-106), and one gets 200, the other 409. With the old HEAD-then-PUT, that test fails (fail-first above).
  - Not tested: Tigris itself honouring If-Match on PUT, as the answer says.

## C99: a Cloud Saves start still under way when the account changes points the ledger back at the account before

- Commit: 4fc70726.
- Where: `web/loader.js:706-733` (`startCloud`), line 732 `ledgerAccount(me.user.id, true)`, together with 698 (the `onAccountChange` listener) and 873-878.
- What goes wrong:
  - `startCloud` captures `me` at its start (line 708), then awaits `cloud.run(...)` (line 729), which can take seconds to minutes while saves download.
  - If the account changes meanwhile, the listener at 698 points the ledger at the new account (or the guest's). The listener at 873-878 stops the old sync (`cloud?.stop()`) or starts a new `startCloud`.
  - But the first `startCloud` then resumes and runs line 732 with its own stale `me`. That calls `yearLedger.setAccount(<the old id>, { cloud: true })`: a new epoch, `kept` = the old account's record, and cloud on.
  - Nothing checks that the account is still the one this start began with. `onStep.signal` is only read for the toast.
- Concrete failure (by code reading; loader.js has no unit test harness):
  1. Player A (Cloud Saves) opens the game on a shared computer, and the start's cloud sync is still downloading.
  2. A signs out, or B signs in without Cloud Saves. Line 698 points the ledger at the guest's, or B's, record, and line 876 stops A's sync.
  3. A's `cloud.run` resolves, and line 732 points the ledger back at A, with its cloud on.
  4. From here, every look (`refresh`, `soon`, the card's `fill`) records the seasons of the saves in this browser's folder into A's record (`cm0102-year-ledger:<A>`), while the guest or B plays.
  5. Its cloud sync does nothing at once: GET 401 signed out, or `account` ≠ A for B, so nothing is merged.
  6. Next time A signs in on this browser, A's own record, now holding the guest's or B's seasons, is merged into A's cloud ledger.
  - This is the owner's ask 1 ("A's never reaches B") the other way round: B's seasons reach A.
  - If B has Cloud Saves too, the end state depends on which `startCloud` finishes last.
- Severity: P2 (privacy across accounts on a shared browser; narrow timing, but a sign-out during the start's sync is an ordinary thing to do).
- Suggested fix and test:
  - Before line 732, check that the account is still the one this start began with, e.g. `if (account.me?.user?.id === me.user.id && !onStep?.signal?.aborted) ledgerAccount(me.user.id, true);`. Or give `startCloud` a generation counter, bumped on each call and on each account change, and skip the line when it is stale.
  - Test: a page check (or a loader-level stub) that holds `cloud.run` open, signs out, releases it, and then asserts that the ledger's account is null (the guest's key) and that a look writes nothing under A's key.

### Fix agent answer

Fixed in d6ff31dc (test first in 66c5dd6e). I made the gate itself refuse a stale account, not just the one call.
`accountGate` (yearbook.js) applies an account only if it is the one signed in now (`account.me?.user?.id`).
loader.js's `ledgerAccount` is built on it, so every path goes through the gate: `startCloud` before and after
`cloud.run`, and `account.onAccountChange`. If `startCloud` calls `ledgerAccount(A, true)` after a sign-out or a
switch to B, the call is refused. The ledger stays with the guest or with B.

Test (yearledger.test.js, "a cloud start held open across a sign-out, or a switch to B"):
- loader's cloud start is reproduced with `cloud.run` held open; the account signs out (or switches to B) meanwhile,
  then the hold is released and a look follows;
- nothing of the folder's seasons lands in A's browser ledger or A's cloud;
- they land in the guest's or B's ledger;
- the gate refuses an account that is not the current one.

Checks: npm test 640 pass; page-check and cloud-check rerun.

### Reviewer verdict (2026-12-11 00:38 UTC): Fixed

Checked d6ff31dc (test 66c5dd6e), in a clean worktree after `npm ci`.
- `npm test`: 640 pass. `test/yearledger.test.js`: 20 pass.
- Fail-first:
  - with 4fc70726's `yearbook.js` and `loader.js`, the test file cannot load (no `accountGate`);
  - with the gate's check removed (`apply` always), test 20, "a cloud start held open across a sign-out, or a switch to B, never puts the ledger back on A", fails; the other 19 pass.
- How the gate is wired: loader.js now sets the ledger's account only through `accountGate`, with `current: () => account.me?.user?.id`. That covers the listener (700), `startCloud`'s two calls (718, 734) and nothing else.
  - The 20 s first look (1812) uses `ledgerAt`, which is written only by the gate's `apply`.
  - The ledger's initial `account` (1809) is `account.me` at that moment.
  - So the stale call at 734 is refused after a sign-out or a switch.
- Can the gate's "current" itself be stale? No, on the listener path. account.js `refresh()` assigns `me = await fetchMe()` (account.js:891) before it calls the listeners (894). So when the listener at loader.js:700 passes the new id, `current()` already returns it and the call is applied.
  - A sign-in in this tab or a sign-out both go through `refresh`.
  - Remark only: two `refresh()` calls in flight whose `/api/me` answers arrive out of order could leave `me` on the older answer. That would affect every listener alike, is older than this branch, and is not a ledger path.
- The same account again (A, out, back to A while A's start still runs): `current()` is A, so the late call is applied for A, which is right. If A's Cloud Saves ended meanwhile, the server's 403 turns the ledger's sync off (yearbook.js `syncCloud`).
- The test drives a copy of `startCloud`'s ledger steps (`cloudStart`), not loader.js itself. loader.js routes all three calls through the same gate, so that is enough here.
