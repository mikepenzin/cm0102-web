# Code review, 5 December 2026: account deletion's cleanup (d7ac08b)

## C1: a late retry round writes its forget record back after a sign-in finished the cleanup; its later retries and the next restart then forget the new account's data

- Commit: d7ac08b ("Account deletion's cleanup: scoped to the deleted account, finished before it is made again")
- Where: `web/server.mjs:593-595` (`keep` puts `forget/<sub>.json` with no check that the cleanup is still this
  generation's), `web/server.mjs:612-617` (the retry loop: `ours()` is checked only before a round, `keep(now)` runs after
  it), `web/server.mjs:584-588` (`ours()` trusts a record whose `gen` is its own, so the record it wrote itself
  revives it), `web/server.mjs:653-661` (`forgetLeftovers` runs a record's first round at start without asking whether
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
