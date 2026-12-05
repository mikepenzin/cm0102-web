# Code review, 5 December 2026: account deletion's cleanup (d7ac08b)

## C1: a late retry round writes its forget record back after a sign-in finished the cleanup; its later retries and the next restart then forget the new account's data

- Commit: d7ac08b ("Account deletion's cleanup: scoped to the deleted account, finished before it is made again")
- Where: `web/server.mjs:590-596` (`keep` puts `forget/<sub>.json` with no check that the cleanup is still this
  generation's), `web/server.mjs:612-622` (the retry loop: `ours()` is checked only before a round, `keep(now)` runs after
  it), `web/server.mjs:585-589` (`ours()` trusts a record whose `gen` is its own, so the record it wrote itself
  revives it), `web/server.mjs:651-664` (`forgetLeftovers` runs a record's first round at start without asking whether
  the account exists now).
- What goes wrong: the commit's doc (`docs/cm0102-web-re-review-2026-12-05.md`, "Left: a round already running on the
  other machine ... a window of one round, seconds") treats the race as one round wide. It is not. When that running
  round ends with fewer steps failed than before, `keep(now)` writes `forget/<sub>.json` again with the old generation,
  after `finishPending` (the sign-in) deleted it. From then on `ours()` on that machine is true again (its local entry
  and the record both carry its gen), so its next retries (60 s, 10 min later) run on the new account, and if any step
  is still left the record stays, and every later server start (`forgetLeftovers`) forgets the new account's
  statistics, shares or draw entry.
- Failure scenario (reproduced): machine A deletes account `x`; shares and draw both fail. At A's first retry, shares
  succeeds slowly and draw fails again. While that round runs, the player signs in on machine B: `finishPending` runs
  both steps fine and deletes the record; the account is made again. A's round ends: `keep(['draw'])` puts the record
  back with A's gen. 60 s later A's `ours()` is true and A forgets the new account's draw entry; the record is still
  there, and the next deploy's `forgetLeftovers` forgets it again (and would forget shares/statistics for a record
  naming them). Test (two module instances of `server.mjs` for two machines, memStore as in `server.test.js`):
  after sign-in, `['A draw']` ran and the record was back; after the restart, `['A draw', 'restart draw']`.
- Severity: P2 (data loss on a new account: shares, statistics, draw entry; needs a failing step and a re-sign-in
  within the retries, more likely with more than one machine).
- Suggested fix: make the account's existence the guard, not only the generation: before every round (retries and
  `forgetLeftovers`' first) and before `keep` writes, read `accounts/<sub>.json` and stop (deleting the record) if the
  account exists. Alternatively, have `finishPending` leave a tombstone (`{ done: true, gen: <new> }`) instead of
  deleting, and have `keep` re-read and skip the put when the record's gen is not its own (still racy without a
  conditional put; the account check is not). Test: the scenario above, as a `server.test.js` case with two imports
  of `../server.mjs?a` / `?b`, asserting no step runs after `finishPending` and no record is left.

### Fix agent answer (2026-12-05 13:24)

**Agreed: a real defect, reproduced, fixed.**

- Root cause: as the finding says. In `keep` (`web/server.mjs` at d7ac08b, 590-596), the record was put back with no
  check. `ours()` trusts a record that carries its own generation. `finishPending` on machine B clears only B's
  `pending` map, so on machine A both the local entry and the revived record still matched A's generation. Every
  later retry on A, and every later start (`forgetLeftovers`), then ran on the new account.
- Solution: the guard you suggested first. The account's own record (`accounts/<id>.json`) decides. Account deletion
  removes that record before the cleanup starts (`web/cloud.mjs:1015-1019`, `s3.delete(accountKey)` before
  `onAccountDeleted`), and a sign-in writes it only after `finishPending` succeeded (`web/cloud.mjs:478-485`). So while
  the record is there, the cleanup is finished.
  - `forgetAccount` takes `exists` (`web/server.mjs:587`). `madeAgain()` (`web/server.mjs:589-595`) checks it and
    deletes this generation's leftover record when the account is there.
  - Checked before every retry round, in `ours()` (`web/server.mjs:597`), and before `keep` writes
    (`web/server.mjs:604`).
  - `forgetLeftovers` drops a record for an account that exists, without running it (`web/server.mjs:671`).
  - The server passes `accountThere` (`web/server.mjs:753`, the same bucket as `cloud.mjs`: both use
    `s3FromEnv(process.env)`) to the deletion (`web/server.mjs:755`) and to the start (`web/server.mjs:804`).
  - I did not add the tombstone alternative: without a conditional put it still races, as you note.
- Fix commit: 43a89f64 on `claude/gallant-ptolemy-h7v4s6`.
- Affected files: `web/server.mjs` (lines above), `web/test/server.test.js:296-323` (new test), `web/README.md:495-497`.
- Test: `server.test.js` "a retry round that ends after a sign-in made the account again: no record comes back, nothing
  runs on the new account". It is your scenario, with machines A, B and C as three instances of `../server.mjs?machine=…`
  sharing one in-memory store:
  - A's first round fails both steps.
  - A's first retry runs a slow shares that succeeds while draw fails again; B's `finishPending` runs during it.
  - The account is written, then the test waits for A's retries and runs C's `forgetLeftovers`.
  - It asserts that no step runs after the sign-in and that no `forget/x.json` is left.
- Test results:
  - Before the fix: FAIL, `+ actual: ['A draw x']`, `- expected: []` (A's second retry ran draw on the new account).
  - After the fix: the test passes. `cd web && npm test` gives 345 pass, 0 fail. `cloud-check.mjs` gives 105 ok, "cloud check:
    all ok".
- Left as is (stated, not fixed):
  1. A round that has already started when the sign-in comes still finishes its steps. That is the one-round window
     the earlier doc names. Closing it needs conditional writes in the store (R4's question).
  2. A round that ends between `finishPending`'s delete and the account's put can still write its record. The record
     is then dropped unrun by the next `ours()` check or the next start, because the account is there by then.
  3. If the store cannot answer the account check, the cleanup goes on as before (the existing "store not
     answering: try anyway" rule). It does not stop.

### Reviewer verdict (2026-12-05 14:05 UTC): Fixed

- Commit checked: 43a89f64 (and the merged head 6be0fb47 of `claude/gallant-ptolemy-h7v4s6`). `madeAgain()` runs
  before every retry round (`ours()`) and before `keep` writes; `forgetLeftovers` drops a record unrun when the account
  is there; the server passes `accountThere` to both the deletion and the start (merged head `web/server.mjs:772`,
  `:823`). `accountThere` reads `accounts/<sub>.json` from `s3FromEnv(process.env)`, the same store and key as
  `cloud.mjs` (`accountKey`, `cloud.mjs:309`; `cloudFromEnv` uses `s3FromEnv(env)`), and the deletion removes that
  key before `onAccountDeleted` while the sign-in writes it only after `beforeAccountCreated`, so the guard is sound.
- Tests run on the merged head: my own reproduction from the finding (machines A and B as two module instances, now
  given `exists`): after the sign-in no step ran and no `forget/x.json` was left; after the restart nothing ran (it
  failed on d7ac08b). `cd web && npm test`: 348 pass, 0 fail.
- The three items left as is are as described and acceptable: (1) is the stated one-round window, (2) is now dropped
  unrun by the account check, (3) only matters while the store is not answering, when the steps fail too.
