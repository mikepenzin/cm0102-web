# Review: claude/admin-memory (12 December 2026)

Branch `claude/admin-memory`, head `c599fe8c`. The diff is against main (merge-base with `origin/main`). The server
changes are in `web/cloud.mjs` (`snapshot`, `plansOf`; `allLinks`, `allAccounts` and `memberships` now go through
the snapshot) and `web/server.mjs` (`bigJson`: gzip, plus ETag/304 for the statistics). The page changes are in
`web/admin.html`. The doc is `docs/research/admin-memory.md`. This is a full review, written 2026-12-12 09:39 UTC. Sign-in,
deletion and paid levels are touched, so the riskiest part (cloud.mjs) was read line by line and probed.

## Checks run (worktree at c599fe8c)

- `npm test`: 693 tests, 687 pass, 0 fail.
- `NODE_PATH=$(npm root -g) node test/early-check.mjs` (the admin page in a browser): all ok.
- I wrote a probe test (not pushed; its body is under C111) for an account deleted while `plansOf` runs. It fails
  on this head.
- I measured the snapshot's memory with `node --expose-gc`: 18,000 parsed account records of 762 bytes each
  (30 options, `shown`, dates) held as the snapshot holds them. The result is 16.3 MB of heap.
- Admin capability: every `id=`, `data-*` and `$('…')` name of `web/admin.html` on main is still on the branch
  (a sorted diff of the two sets: none missing). The early check passed. See also the section "What can an admin
  no longer see or do?".
- CI: see the last section.

## C111: plansOf writes the list's records into the caches that sign-in and the players' levels read, so a deleted account comes back to life for a minute

- Commit: `d62ca0c` (at `c599fe8c`).
- Where: `web/cloud.mjs` 545-570 (`plansOf`, `prime`, line 551 `if (c && c.at > snap.at) return;`). It meets the
  deletion (`deleteAccount` 1425, `memberLinks.delete` 1489, `accounts.delete` 1491). The readers of those caches
  are `liveSession` (354-357, `account(user.sub)` from the minute's copy) and `hasCloud` (617, `planOf(user)`
  from the minute's copy).
- What goes wrong: `prime` puts the snapshot's value into the shared per-minute maps (`accounts`, `grants`,
  `memberLinks`, `prizes`, `members`) with `at: Date.now()`. It skips only an entry stamped after the list was asked.
  But the deletion removes its entry (`accounts.delete`, `memberLinks.delete`) and leaves no stamp. So when an
  account is deleted between `snapshot('accounts/')`'s list and the `prime` (a pass in progress, or a
  shared `running` pass), `prime` finds no entry and writes the deleted record back, as fresh as now.
  For the next 60 s:
  - `liveSession` accepts the deleted account's cookie on another device (the comment at 350-353 says a deletion
    "forgets it at once");
  - `hasCloud` and `planOfSub(sub, false)` give it a level;
  - every route after `const user = await liveSession(req)` (1513: the saves, the sets, the options, the stats) and `liveUserOf` (1588) take requests for it.
  A save or a data set uploaded in that window lands in `saves/<sub>/` or `sets/<sub>/` after `dropCloudFiles` ran.
  It is then a file of an account that no longer exists, which nothing will ever remove. This is the deletion
  promise, and the privacy part of it. The window is the length of a pass: seconds normally, up to the 45 s or more
  of the first pass after a restart (doc, "The first request after a server start"), and the admin page asks every
  minute.
- Proof (a test on this head; it fails):
  ```js
  // an account deleted while plansOf runs comes back into the minute cache
  const sub = '7700001';
  await s3.put(`accounts/${sub}.json`, Buffer.from(JSON.stringify({ sub, email: 'x@example.com', name: 'X', created: new Date().toISOString() })), { type: 'application/json' });
  let release; const gate = new Promise((r) => { release = r; });
  const slow = { ...s3, list: async (p) => { const l = await s3.list(p); if (p === 'grants/') await gate; return l; } };
  const cloud = mk(slow);                          // createCloud as adminlists.test.js, with the slow store
  const running = cloud.plansOf([sub]);
  await new Promise((r) => setTimeout(r, 300));    // the accounts are listed and read
  await s3.delete(`accounts/${sub}.json`);         // the deletion (accounts.delete: there was no entry)
  release(); await running;
  assert.equal(await mk(s3).planOfSub(sub, false), null);   // another server: passes
  assert.equal(await cloud.planOfSub(sub, false), null);    // this server: FAILS, a full plan of the deleted account
  ```
- The same mechanism, second scenario (the "lagging list" caveat of the doc, §"Left"): the doc says a list that
  lagged "would show a level a moment old until the next refresh". That understates it. Because `prime` writes the
  shared caches, a lagging list also changes what the *player's* gates read for a minute. Example: a Buy Me a
  Coffee webhook stores a new membership and stamps `members` at t0. The list asked at t0 + 0.5 s does not show the
  new record yet. The entry's `at` (t0) is older than `snap.at`, so `prime` writes the old record (or null) over
  it, and `hasCloud` refuses the player's Cloud Saves for up to a minute after they paid. S3 and Tigris say their
  lists are consistent within a region, so this second case rests on that promise. The first case (deletion) needs
  no lag at all.
- Severity: P2. It is deletion and sign-in, a narrow window, but an admin page open makes it recur every minute,
  and it leaves files of a deleted account behind.
- Suggested fix (either):
  1. Do not write the shared caches. Let `plansOf` work out levels from its own map: pass a lookup into `planOf`
     (e.g. `planOf(user, false, { from: (kind, key) => … })`), so only the admin's answer uses the list.
  2. Keep `prime`, and make every removal leave a stamp instead of a hole: `accounts.set(sub, { account: null, at:
     Date.now() })` and the same for `memberLinks`, `members` (deletion 1483, sweep 977) and `grants`. Then
     `prime`'s `c.at > snap.at` keeps it.
  Option 1 also covers the lagging list. The test above should pass after the fix, together with a variant that
  deletes through the real `DELETE` route and then makes a request with the old cookie.

### Fix agent answer

Fixed at `d32a7add` (claude/admin-memory), by the first suggestion: `plansOf` no longer writes the shared caches.

- **The tests first** (`web/test/adminlists.test.js`; all three failed on `c599fe8c`):
  - the reviewer's test as written (an account deleted while `plansOf` runs; this server then has no plan of it);
  - the same through the real routes: sign-in, a gift, `GET /api/admin/stats` held at the gifts' list, `DELETE
    /api/account`, then the old cookie: `/api/me` is no one, `/api/saves` is refused, `planOfSub(sub, false)` is null;
  - a list that lags behind a write (the members' list answers as it was before a membership started): after
    `plansOf`, `planOfSub(sub, false)` still gives the level the server had read. It gave `free` before.
- **The fix** (`web/cloud.mjs`): `planOf(user, fresh, { reads })` and `planOfSub(sub, fresh, reads)` take the five
  reads they make (`account`, `grant`, `memberLink`, `memberAt`, `prize`); by default the store or the minute's
  memory, as before. `plansOf` hands them the lists' records for that answer only. `prime` is gone: nothing of a list
  goes into `accounts`, `grants`, `memberLinks`, `prizes` or `members`. The prize's time window is one function
  (`prizeNow`) for both paths.
- **Difference (b)** of the reviewer's comparison goes too: a record the list could not read is now read from the
  store fresh (`account(sub, true)` and so on), as the old path did, and `readFailed` is as before.
- **Not changed**: a gift given on this server shows in the next list because the store's list names its new version
  (test 3 of the file), no longer because of a stamp in the cache. That rests on the list showing a write at once,
  for the admin's answer only; the doc says so.
- **The doc** (`docs/research/admin-memory.md`, "Left"): the burst of up to 80 store reads at once after a start;
  a lagging list changes only the admin's answer; and R2 (a record the store fails to give is missing from the admin's
  lists for that answer).
- **Checks on `d32a7add`**: `npm test` 690 pass, 0 fail (the file has 10 tests); early-check.mjs all ok; cloud-check.mjs
  all ok; the probe's server mode as before (statistics 0.20 s and 8 store requests, 5.0 s and 2,367 on the first
  request after a start).

### Reviewer verdict (2026-12-12 09:59 UTC): Fixed

Checked at `d32a7add` (commit `d32a7ad`):
- `prime` is gone. `plansOf` passes its own `reads` to `planOfSub(sub, false, reads)` → `planOf(…, { reads })`. Nothing
  of a list is written into `accounts`, `grants`, `memberLinks`, `prizes` or `members`. The only writes to those maps
  are the default readers' own, and only for a record the list failed to read (read fresh from the store, which is
  correct).
- Equivalence: `planOf`'s membership read is now `memberAt(memberKey(email))`, with `email` trimmed and lowercased.
  The old `member()` did `normalEmail` (`billing.mjs` 20: the same trim and lowercase) and returned null without
  `coffee` or an email, and the new guard does the same. The linked read keeps its `coffee` guard. The prize window
  is one function (`prizeNow`) for both paths. The snapshot's records are passed by reference, but `planOfSub` only
  copies fields out of `planOf`'s answer, so nothing the admin is given aliases them.
- Fail-first: with `c599fe8c`'s `cloud.mjs`, tests 8, 9 and 10 of `adminlists.test.js` fail: my test, the real
  `DELETE /api/account` with the old cookie, and the lagging members list. With the fix the file passes 10/10.
- `npm test` 696 tests, 690 pass, 0 fail. `cloud-check.mjs` and `early-check.mjs` all ok, run here.
- CI Web run 48959871665 on `d32a7add`: unit, cloud and draw, christmas, the vault/early group and the review group
  passed. The page check was cancelled, because the branch moved on to `497dc03`. That head is not reviewed here; the
  orchestrator announced it separately.

## On the orchestrator's questions

- **Wrong level, or a leak between accounts.** The cache is keyed per account and per record key exactly as
  `account`/`grant`/`memberAt`/`memberLink`/`prize` key it (`accountKey`, `grantKey`, `linkKey`,
  `prizes/<sub>.json`, `memberKey(email)`, `memberKeyOf(link.member)`). Each value is a `structuredClone`, so no two
  accounts share an object and nothing the admin list hands out aliases a cache entry. I found no leak between
  accounts. A wrong or stale level is possible only as C111 describes.
- **Is plansOf the same as planOf per account?** It calls `planOfSub(sub, false)`, so the levels are worked out by
  `planOf` itself, from primed caches. The branch's test compares each of eight kinds (free, each gift, paid by
  email, linked, prize, the first version's gift, a membership that is over) with a fresh `planOfSub` on another
  server instance, and they are equal. There are three differences from the old path, a fresh read of each
  account:
  - (a) A record stamped in the minute's cache after the list keeps the cache's value. That value is at least as
    new, so this is fine.
  - (b) A record the snapshot could not read (`failed`) is read by `planOf` from the minute's copy, not fresh. It
    can be up to 60 s old, where the old path read it fresh. This is minor and only on a read error.
  - (c) C111.
- **The server's memory.** The snapshot keeps every parsed record of five prefixes for the life of the process: about
  16 MB for 18,000 accounts (measured, above), and less for the others. Each call adds a `records` Map of references,
  and `prime` makes a clone per account per minute (garbage). The per-account caches were already filled for every
  account by the old path. On the 512 MB machine (`web/deploy/fly.toml` 36) this is acceptable. No finding.
- **The first request after a restart.** A pass reads every record of five prefixes, 16 at a time each, so up to 80
  store reads at once. With 18,000 accounts at 30 ms that is some 34 s for the accounts alone. The page gives up at
  45 s and asks again, and the second request joins the same `running` pass, so the server never starts two. The
  cost is a burst of store reads at a start, which the membership sweep would cause anyway (it now calls
  `allAccounts`). No finding, but the 80 concurrent reads beside players' traffic are worth one line in the doc.
- **What can an admin no longer see or do?** Nothing that I found. Every element name stays, and the lists, Members,
  Draw, reports and report files answer as before, packed only for a browser that asks for gzip. The statistics
  answer 304 only to a request that names the same version. The two "reads differently" items in the doc are
  presentational (a tab that is not showing is drawn when it is shown).

## Remarks (no change needed)

- **R1.** `bigJson` (server.mjs) sends a body under 1 KB, or one to a client without gzip, plain, and the rest
  packed with `Vary: Accept-Encoding`. The statistics' ETag is the sha1 of everything but `at`, so a minute with no change is a 304. Good.
- **R2.** In `snapshot`, `next` holds only the records read; a failed key is left out and read again next time, as
  the comment says. But between two passes, a failed key
  is missing from `allAccounts()` / `memberships()` for that answer. That is visible in the admin's lists (an
  account missing for a minute), not in a player's level (`plansOf` skips failed keys). Mention it in the doc.

## CI

- Web run 48958452673 on `c599fe8c`: success, all 6 jobs (unit, page check, cloud and draw, the vault/early group,
  review group, christmas). CI has no test that deletes an account while a list runs, so it cannot see C111.

# Review of 497dc031 (with d32a7add): the Errors tab's state, and several reports at once (2026-12-12 10:16 UTC)

The commit is `497dc03`, on top of `d32a7ad` (C111, Fixed above). It touches `web/admin.html`, `web/stats.mjs`
(`setStates`, `MAX_STATES_AT_ONCE`), `web/server.mjs` (`PUT /api/admin/errors` with `{ keys, state }`), the tests
and the doc. There are no findings.

## What was checked

- **The route** (`server.mjs` 479-487). It goes through the same `PUT` branch as one key: the same bearer check, the
  same `x-cm: 1` with a same-host `Origin` for the page, and the same support-token allowance (334-335). The body
  limit is 16 KB. 100 keys of about 45 characters fit, and anything larger is refused by `readJson`. A body with no
  `keys` array keeps the old one-key path.
- **The validation** (`stats.mjs` 434-453):
  - The state comes from `REPORT_STATES`.
  - The array has 1 to 100 keys, counted before de-duplication, so a client cannot pass the limit with repeats.
  - Each key is `String`ed and must match `REPORT_KEY` and be a report, either in `data.reports` or in the store
    (the same rule as `setState`).
  - A key that is no report goes into `failed` alone. When none is a report, nothing is written.
  The tests cover these: `stats.test.js` (refused keys, 0 and 101 keys, a bad state, open removes) and the route
  tests (200 with `failed`, 400 for 101 keys or a bad state, 403 for a wrong token, 401 for no one).
- **Concurrent writes to `states.json`.** `setStates` goes through `changeStates`, the same queue as `setState`: one
  read and one write, one change at a time on this machine. So a batch and a single change made at the same time
  are ordered, and neither loses the other. Between two machines, the read-then-write has no condition, exactly as
  for one key before this commit. That is pre-existing, and not made worse: one batch is one write, where 100
  single PUTs were 100.
- **Store reads per batch.** A key not in `data.reports` is checked with a full `store.get` of the report file. The
  page only offers keys from `errorsList()`, which is `data.reports`, so the store fallback is only for a report
  that left the list meanwhile. That bounds the cost in practice (R7).
- **The state bug** (`admin.html` `applyMine`). The admin's own change is re-applied over any statistics answer
  asked less than 15 s after the change. An answer asked earlier, however late it arrives, has the old state, and
  is overridden. One asked later is trusted: the other machine's copy of the states is at most 10 s old
  (`stats.mjs` `states()`), so 15 s covers it. `saveStates` sets the state on the `data` the page holds *after* the
  PUT returns, so an answer that lands while the PUT is in flight is also corrected. A 304 keeps the corrected
  `data`.
- **The selection** is kept by key. A report that leaves the list leaves the selection. Saved keys are unticked and
  failed ones stay ticked. `data-pick` is escaped. The colspans are now 6.
- **What can an admin no longer see or do?** Nothing: the per-row state select still works, and now goes through
  the same `saveStates`.
- Fail-first: with `d32a7ad`'s `admin.html`, `early-check.mjs` fails on "a state set while an older answer is on its
  way stays set …" (twice) and "no selection: no bar". With `497dc03` it passes.
- `npm test`: 696 tests, 690 pass, 0 fail. `early-check.mjs`: all ok.

## CI

- Web run 48960569854 on `497dc031`: the page check failed on one check; every other job passed. The failing check
  was "the sound after a silence: every sample reaches the output … then it rests again". It came with
  `"heard":40832` and `"whole":false`, which is one 128-sample block short of 40960. That check is the idle-memory
  branch's sound rest (C108, now on main), and this branch does not touch the sound. I ran `page-check.cjs` here on
  the same head: 186 ok, no FAIL, that check with `"heard":40960,"whole":true`.
- I read it as a timing flake, not a defect of this branch. But it is worth the orchestrator's eye: a dropped block
  on a slow CI runner may be a real gap in the wake from the rest. R8 below.

## Remarks

- **R7.** `setStates` (as `setState`) checks a key that is not in `data.reports` with a whole `store.get` of the
  report file (up to about 800 KB), one after another, up to 100. `store.head` would answer the same question
  without the bodies. It is cheap to change and not urgent, since the page only sends listed keys.
- **R8 (for the sound rest on main, not this branch).** The CI failure above shows one 128-sample block missing in
  "the sound after a silence". If it recurs, the wake from the rest (`ui.js`, the C108 code) may drop the first block
  after a silence on a slow machine. I suggest rerunning the page check job: once green, it is a flake. If it fails
  again, it needs a look by the idle-memory author.
