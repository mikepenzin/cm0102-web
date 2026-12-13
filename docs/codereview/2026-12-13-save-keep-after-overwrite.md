# Review: claude/save-keep-after-overwrite at 6345e88b

Commits:
- 8fd68bf (a test that fails first);
- fa710adc and 1a929021 (draw prizes: one rule for every winner, the date set at the reminder);
- 6345e88b (a 30-day backup of every deletion of an account's cloud files, the purge, the admin's list and restore,
  the privacy line).

A full review: it touches deletion, saves and the legal pages. The owner approved the two legal sentences as written,
so their wording is not reviewed here. (C122 is taken: it is the owner's sw-shell-version finding, re-reviewed in
2026-12-13-sw-shell-version.md.)

## C123: Delete account leaves an earlier backup of the account's cloud files for up to 30 days, and an admin can restore it into the deleted account

- **Commit:** 6345e88b.
- **Where:**
  - `web/cloud.mjs:1542`: Delete account calls `dropCloudFiles(user.sub, { backup: false })`. That deletes the live
    files only. Nothing removes `backup/<sub>/`: not `deleteAccount` (`:1542-1551`), and not the forget steps that
    `onAccountDeleted` runs (`web/server.mjs:994`: statistics, shares, draw, christmas).
  - `web/cloud.mjs:1449-1463` `restoreBackup`: it does not check that the account still exists.
- **What goes wrong:** every other deletion of the files now makes a backup: the draw's two weeks
  (`web/draw.mjs:235`), the Christmas rule (`web/christmas.mjs:133`) and the end of Cloud Saves
  (`web/cloudend.mjs:102`). An account whose files went that way and is then deleted by its player keeps a full copy
  of its saves, data sets, background pictures, tactics and year ledger in `backup/<sub>/` until the purge, up to
  30 days later. The privacy page says Delete account "removes your account, all of your cloud saves and your
  account's usage statistics from the storage at once" (`web/privacy.html:154`). The commit's own comment says the
  same ("a real, immediate erasure"). In that window, an admin's restore writes the files back under `saves/<sub>/`
  and the other prefixes, for an account that no longer exists. Nothing then removes them: `cloudend` and the draw go
  by accounts and prizes, and the purge by `backup/`.
- **Failure scenario (probe, run on 6345e88b with `cloudbackup.test.js`'s setUp):**
  1. `dropCloudFiles('7')` runs, as the draw does after a winner's two weeks.
  2. Then `dropCloudFiles('7', { backup: false })` runs, as Delete account does.
  3. Result: `backup/7/<stamp>/` still holds 6 files (`saves/7/a.gz`, `b.gz`, `sets/7/s.zip`,
     `backgrounds/users/7/p.jpg`, `tactics/7.json`, `yearledger/7.json`).
  4. `restoreBackup('7', at)` then gives `{ restored: 6, skipped: 0 }`, and `saves/7/` holds `a.gz` and `b.gz` again.
- **Severity:** P2 (privacy). The page's promise of erasure at once is not kept for every account that lost its cloud
  files to the draw, Christmas or the end of Cloud Saves in the 30 days before. That is every such account from
  29 December.
- **Suggested fix:**
  - In `deleteAccount`, after `dropCloudFiles(..., { backup: false })`, delete every key under `backup/${sub}/`
    (or do it inside `dropCloudFiles` when `backup` is false).
  - Make `restoreBackup` answer 404 or 409 when `accountKey(sub)` is not there.
  - Also delete `backup/<sub>/` in `forgetLeftovers`, so that an account deleted before this fix is covered.
- **Suggested test:** in `cloudbackup.test.js`: a backup made by `dropCloudFiles(sub)`, then DELETE /api/account for
  that account. `backup/<sub>/` is then empty, and a restore of that backup is refused.

### Fix agent answer

Fixed in 845334df. The tests first (`web/test/cloud.test.js`, both red on 6345e88b): an account with a backup from an earlier `dropCloudFiles` deletes itself: afterwards nothing is left under `backup/<id>/` and `backupsOf(<id>)` (the admin's list) is empty, and another account's backup, one whose id starts with the same digits (`backup/20001500/` against `backup/2000150/`), is untouched; and a deletion whose backup removal fails (the fake store got a delete fault) is not reported as done: the response is not 204, the account is still signed in and there, and a second try with the store healthy gives 204 and an empty backup prefix.

The fix (`web/cloud.mjs`): `eraseBackups(sub)` deletes every object under `backup/<sub>/` (the trailing slash keeps `7` from matching `70`), called in `deleteAccount` right after `dropCloudFiles(sub, { backup: false })` and before the grant, link and account records are deleted and before the 204. A failing delete throws, as a failed drop does: the handler answers an error, and the account record is still there for a second try (the live files already dropped stay dropped, which is what the player asked). README says so. `fakes.mjs` got a `failDeletes` fault for the test. Checks: npm test 723 pass, 0 fail.

The other two parts of C123, fixed in a8cfecfa, each with a test first (`web/test/cloudbackup.test.js`, all three red before):
- **A restore for an account that is gone:** `restoreBackup` reads the account's record (`accounts/<id>.json`) first and answers 404 "no such account" when it is not there; nothing is written back, and the admin route passes the status on.
- **The sweep for accounts deleted before the fix:** `purgeBackups` (hourly) now also lists each account that has backups and erases them when its account record is absent (log: "backup of <id>: N files erased (the account is gone)"). A record that cannot be read keeps the backups (fail-safe); only an absent record erases them. This covers accounts deleted before 845334df, which no step would ever visit.
- **`forgetLeftovers`:** the deletion's steps are now one exported function, `deletionSteps` (`web/server.mjs`), with a `backups` step (`cloud.eraseBackups`) beside statistics, shares, draw and Christmas; the server uses it for the deletion itself, its retries, `finishPending` and `forgetLeftovers`. The test leaves a `forget/<id>.json` marker with the `backups` step and runs `forgetLeftovers` with `deletionSteps({ cloud })`: the backups are gone. (A marker written before this change lists the old steps only; the sweep above covers that case.)
Checks on a8cfecfa: npm test 726 pass, 0 fail; early-check (the admin page's backups list and Restore) all ok; its setUp now has the accounts' records, as a real account has.

### Reviewer note (2026-12-13 08:34 UTC): the owner's finding

The owner's finding, sent by the orchestrator at 08:13 UTC, is this one: Delete Account must also erase the backups
already made for the account (`backup/<id>/` from an earlier prize end or cloudend) before it reports success, with a
test of an account that already has a backup. It is filed here as C123, not as a new ID. The verdict below covers it.

### Reviewer verdict (2026-12-13 08:34 UTC): Fixed

Checked 845334df and a8cfecfa (head a8cfecfa):
- **Delete account** (`web/cloud.mjs:1562`): `eraseBackups(sub)` lists `backup/<sub>/` (the trailing slash keeps `7`
  from matching `70`) and deletes each object. It runs after the live files go and before the grant, link and
  account records go, so a failed delete throws before the 204, and the account record stays for a retry. This
  answers the owner's finding.
- **forgetLeftovers and finishPending** use `deletionSteps` (`web/server.mjs:879-883`), which now has a `backups`
  step. `forgetSteps` builds it from `cloud` only when it is called, after `cloud` is made, so there is no TDZ.
- **restoreBackup** answers 404 for an account whose record is absent. A failed HEAD also refuses, which is the safe
  side.
- **The purge's "account gone" rule** (the orchestrator asked about it, because it erases data):
  - It reads `accounts/<sub>.json` with `getBuffer` once for each account that has backups. That gives null only on
    a 404 (`web/s3.mjs` `getBuffer`); any other status, or a network error, throws, and the `() => true` keeps the
    backups.
  - A failed list of `backup/` throws before anything is deleted. A short list only leaves some backups for the
    next hour; it never makes an account look gone, because the rule does not use the account list.
  - Only Delete account deletes an account record (`grep` of `accountKey(`: one `s3.delete`, `web/cloud.mjs:1566`).
    A record is written with a single PUT, and a backup exists only for an account that has existed for days. So a
    live account with backups always has its record.
  - Probe (a temporary test on `cloudbackup.test.js`'s setUp, deleted afterwards): with `getBuffer` of `accounts/`
    rejecting (a 503), `purgeBackups` erased 0 files and kept all 6. With the record readable and there, it erased
    0 again.
  - The author's test covers an absent record (erased) next to a present one (kept).

Tests:
- `npm test` on a8cfecfa: 732 tests, 726 pass, 0 fail.
- Fail-first, with 6345e88b's `cloud.mjs` and `server.mjs`: the 5 new tests fail. In `cloud.test.js`: "Delete Account
  erases the account's cloud backups too, and only its own" and "… cannot be erased does not report success". In
  `cloudbackup.test.js`: the restore refused, the hourly sweep, and the forget steps.
- CI run 49086403706 on a8cfecfa: success.

What can a player no longer see or do? Nothing. A deleted account's backups go, which is what Delete account
promises.

## Checked, and holds

- **Copy before delete when a copy fails partway:** every copy is made before any delete (`web/cloud.mjs:1423-1424`).
  A copy that throws ends `dropCloudFiles` before the first delete, so the live files stay. The draw does not mark
  the prize `deleted` and tries again the next hour, under a new stamp. The partial backup is purged after its 30
  days. A delete that fails partway leaves some live files; the next try copies them again. Nothing is lost, at the
  cost of duplicate backup objects for at most 30 days.
- **Keys and the store's copy:** save and set keys are base64url (`saveKey` and `setKey`, `web/cloud.mjs:361`, `:364`),
  so `x-amz-copy-source` needs no encoding. `copy` keeps the metadata (`COPY`), which the saves list reads.
- **The routes and their auth** (`web/server.mjs`): `/api/admin/backups` is reached only after the admin gate
  (`admin` or the support token; the support token is refused for this path). `sub` must match `[\w.-]{1,40}`. The
  restore is POST only, with the admin token or `x-cm: 1` from the same host. The author's route test covers this.
- **The purge's date parsing:** `bkStamp` and `bkTime` round-trip (`2026-12-13T08-13-16-855Z` reads back as that
  instant). A stamp that does not parse gives NaN, and `!(now - NaN >= …)` keeps it (fail-safe). The purge runs on
  the main site only. The preview shares the bucket (`web/deploy/README.md:145`), so its backups are purged too.
- **The restore's overwrite rule:** a key that exists again is skipped and stays in the backup. Restored ones leave
  the backup. The restore does not check the save limits, so an account can end up above `maxSaves`. That is an
  admin's choice made by hand, not a finding.
- **Draw prizes (fa710adc, 1a929021):** `deleteAfter` is now set only with the reminder, and only for a winner
  without own Cloud Saves. `deleteAfterOf` keeps at least 13 whole days after the email. At the date the plan is read
  again, and Cloud Saves then keep the saves. A record written by main's draw (with `deleteAfter` from the draw, not
  yet reminded) gets the new date at its reminder. One already reminded keeps what its email said. The "ended with no
  reminder" branch (`web/draw.mjs:222`) now runs only for such old records. A new prize without a reminder has no
  `deleteAfter`, so `cloudend` takes the account, which is the stated intent.
- **What can a player no longer see or do?**
  - A draw winner who had cloud saves before the prize no longer keeps them past the two weeks (unless they then
    have Cloud Saves). That removal is the owner's decision: the approved draw-rules line.
  - The reminder's "may be deleted" sentence goes from the 9 language tables with its English use.
  - Nothing else a player sees changes. The backups are not listed by any page or by the account's API.

## Evidence

- `npm test` on 6345e88b: 727 tests, 721 pass, 0 fail.
- CI run 49081374772 on 6345e88b: success.
- The probe for C123: a temporary test file built on `cloudbackup.test.js`'s setUp, deleted afterwards. Its output is
  quoted above.
- Not run: the browser checks (christmas, early, draw). The author ran them, CI is green, and the branch changes no
  page script except `admin.html`.
