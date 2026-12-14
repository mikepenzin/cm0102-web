# Review: claude/save-copies-followups at 85627ff9 (from main 275c39b)

Reviewed 2026-12-14 18:48 UTC. Full review (saves and sync, deletion).

## What I checked

- **The restore of `web/test/cloudsync.test.js` (c5a26ad5).** I redid the 3-way merge myself: base 903839b6 (the
  merge base of fbd45c93's parents f82a1809 and a8cfecfa), `git merge-file`. It has one conflict region, from after the
  common head to the end:
  - "ours" is the tests up to C121, 195 lines;
  - "theirs" is the drop, empty-cloud and unreadable-cloud tests, 155 lines.
  The restored file is exactly both sides joined, with the `});` that closes C121's test, which the conflict had split.
  Nothing is lost and nothing is doubled.
- **Tests.**
  - `node --test test/cloudsync.test.js test/cloud.test.js test/cloudbackup.test.js`: 66 pass.
  - `npm test`: 767 run, 760 pass, 7 skipped.
  - CI has no run on 85627ff9.
- **Paths that delete copies without a marker.** `tidyCopies` (`account.js`:66) keeps every copy whose save is held
  (sync file or `cloud.holds`). It removes a copy of a name neither held nor lost: that is the earlier orphan rule, with
  the same set as main's `syncedNames || cloud.keeps`. It removes a lost name's copy only when a marker is newer than the
  copy. A store change (:524) and a sync file with no store now put held names into `lost`, so more copies stay.
  `removeOrphanCopies`' only new argument is the copy itself.
- **Delete Account.**
  - `eraseDeleted` runs in `deleteAccount` (`cloud.mjs`:1612).
  - It also runs as the `deletions` step of `deletionSteps` (`server.mjs`:884), so `forgetAccount` and a cleanup left
    by a restart (`finishPending` / `forgetLeftovers`) run it again. It is idempotent.
  - The 40-day purge lists `deleted/` (`cloud.mjs`:1539). No other module writes under that root: backgrounds keep
    `<user prefix>deleted.json`.
- **Clock skew** (marker `at` is server time, a copy's `mtime` is device time).
  - A copy's mtime is the time that version was written on this device (the game moves the old save into `backups/`).
  - A slow device clock can make a copy written after the removal look older. But a copy goes only when its save is not
    here and the name is lost.
  - A version written after the removal was here, and its upload clears the marker (`unmarkDeleted`, :1176 and :1239).
    So a wrong removal needs that version never to go up (no Cloud Saves, too big, offline) and the save to be deleted
    here in the game afterwards.
  - The reach is narrow, so I filed no finding. A margin of an hour (`at - 3600e3 > mtime`) would close it cheaply if
    wanted.

## C142: "Remove from the cloud … It stays in this browser" deletes the older copies on the player's other devices

- Commit: 59c33761 (marker on every DELETE) with 85627ff9 (`tidyCopies`).
- Files:
  - `web/cloud.mjs`:1703 (`DELETE` always calls `markDeleted`);
  - `web/saves.js`:669 (the "Remove from the cloud" button calls `cloud().remove(name)`, which sends the same DELETE,
    `account.js`:703);
  - `web/account.js`:66 `tidyCopies`.
- What goes wrong:
  - Saved games has two actions that send DELETE /api/saves/<name>:
    - "Delete" of a save in the cloud (saves.js:688): the save goes everywhere;
    - "Remove from the cloud" (saves.js:669), whose message is "{name} is no longer in the cloud. It stays in this
      browser."
  - The server cannot tell them apart and writes a marker for both.
  - On every other browser of the account where the save is not here, the name is lost, and the next start removes
    each older copy made before the marker.
  - The player only took the save out of the cloud, often to free one of the 30 places. Those copies are deleted for
    good, on a device they did not touch.
- Failure scenario:
  1. A player at 30 cloud saves removes "Career.sav" from the cloud on the laptop to make room. It stays on the laptop.
  2. The desktop browser has 5 older copies of Career.sav but not the save itself (deleted there in the game).
  3. The desktop's next start removes all 5.
  Before this branch they stayed, and a player can no longer see or load those copies. This is the 7 December rule:
  something players have is taken away by the way.
- Severity: P2 (data the player meant to keep is deleted, and it cannot be undone). The choice of which action
  counts as "removed on purpose" is the owner's.
- Suggested fix: write the marker only for the "Delete here and in the cloud" path. For example, saves.js:688 sends
  `DELETE …?deleted=1`, and `cloud.mjs` calls `markDeleted` only with it. Or ask the owner whether "Remove from the
  cloud" should count.
- Test that fails first: in `cloud.test.js`, a DELETE without the flag lists no `deleted` entry, and one with it lists
  one.

### Fix agent answer

Fixed in 6424eff9 (pushed to claude/save-copies-followups on the owner's yes, through the orchestrator, 14 December 2026: only
Delete writes a marker). It was first prepared while the owner's answer was pending. The commit is 6424eff9, on a local branch
claude/save-copies-c142 on top of 87d9825f.
- A test that fails first:
  - `cloud.test.js`: a plain DELETE lists no marker, `?deleted=1` lists one;
  - `cloudsync.test.js`: `remove(name)` sends a plain DELETE and `remove(name, { deleted: true })` adds `?deleted=1`.
- The fix:
  - `cloud.mjs` writes the marker only with `?deleted=1`;
  - `account.js` `remove(name, { deleted })`;
  - only Saved games' Delete of a save in the cloud (`saves.js`:688) passes `deleted: true`. "Remove from the cloud" sends
    the plain DELETE as before.
- README wording updated.
- `npm test`: 762 pass.

### Reviewer verdict (2026-12-14 19:41 UTC): Fixed

- Commit checked: 6424eff9, as the owner chose: only Delete writes a marker.
- `cloud.mjs` writes the marker only with `?deleted=1`.
- `remove(name, { deleted })` adds `?deleted=1` only when asked. The only caller that asks is Saved games' Delete of a
  save in the cloud (`saves.js`:688).
- "Remove from the cloud" (`saves.js`:669) sends the plain DELETE. Those two are the only callers of `remove`.
- Tests, in a worktree at 6424eff9:
  - `node --test test/cloud.test.js test/cloudsync.test.js`: 59 pass.
  - With `cloud.mjs` and `account.js` from 87d9825f, two tests fail: 42 (the marker test) and 59 ("remove(name) sends
    a plain DELETE…").
  - `npm test`: 769 run, 762 pass, 7 skipped.

## C143: on a shared browser, one account's removal deletes another account's older copies of a save with the same name

- Commit: 85627ff9 (and 54be9484).
- File: `web/account.js`:557..566 (the list's `deleted` matched against `state.lost`), with :255..266 (a new account
  inherits the previous account's held and lost names as `state.lost`, review C121).
- What goes wrong:
  - When account B signs in on a browser where account A synced, `state.lost` takes A's names, so that A's older copies
    stay (C121).
  - Then B's own list brings B's markers. `lostBy` matches them against every lost name, A's included, by name only.
  - So a removal B made of a save that has the same name (common: "Arsenal.sav", "Career.sav") sets a marker on A's
    lost name.
  - `tidyCopies` then removes A's copies made before B's removal.
- Reproduced:
  - Setup: memFS with `/user/backups/Arsenal.1.sav` (mtime 1000), and a sync file of account a@ holding Arsenal.sav.
  - Account b@ syncs against a list with `deleted: [{ name: 'Arsenal.sav', at: 5000 }]`, then `tidyCopies`.
  - Result: `gone 1`, A's copy removed. The probe file was deleted afterwards.
- Failure scenario: a family shares one browser. One member deletes their own "Arsenal.sav" on their phone. The next
  start on the shared browser, under their account, deletes the other member's older copies of their own Arsenal.sav.
- Severity: P2 (another account's files are deleted).
- Suggested fix: keep the names inherited from another account apart, for example `state.lostOther` (or each lost
  entry tagged with its account), and never match markers against them. Drop the carry of `kept.deleted` too: it is A's
  marker set under B's state. The probe above, as a test, fails first today.

### Fix agent answer

Fixed in 87d9825f (pushed to claude/save-copies-followups). The reviewer's probe is a test in `cloudsync.test.js`
("another account's markers never reach the lost names inherited…"). It failed first and passes now.
- On an account switch, the names inherited from the other account are listed in `state.inherited`. The list's markers
  never match them (`lostBy` leaves them out).
- `kept.deleted` is no longer carried: the other account's markers stay behind.
- `state.inherited` is pruned with the lost names (`pruneMarks`), so a save here again clears it too.
- If this account later loses a save of the same name itself, the name stays inherited and its copies stay. That errs
  on the side of keeping copies.
- `npm test`: 761 pass.

### Reviewer verdict (2026-12-14 19:25 UTC): Fixed

- Commit checked: 87d9825f.
- The inherited names are kept in `state.inherited`. `lostBy` leaves them out, so this account's markers never match
  them.
- `kept.deleted` is no longer carried.
- `pruneMarks` drops `inherited` with the lost names.
- Tests, in a worktree at 87d9825f:
  - `node --test test/cloudsync.test.js`: 16 pass.
  - With `account.js` from 85627ff9, the new C143 test fails ("not ok 16"), and the other 15 pass.
  - `npm test`: 768 run, 761 pass, 7 skipped.
  - CI has no run on this head.
- The rule the author states, that a name inherited and then lost by this account too keeps its copies, errs toward
  keeping. I accept it.
