# Review: claude/keep-copies-after-cloud-drop (head 1e84ce12, from main 903839b6) — 2026-12-13 07:31 UTC

Commit 1e84ce12. Full review, as it touches saves and sync. A save the cloud had, now gone from both places, keeps its
older copies here: they are recorded in `state.lost`, read by `syncedNames` on a visit with no sync, and forgotten by
`forgetLost` once no copy is left. **One finding, P3.**

## C121: Another account's first sync on this browser rewrites the sync file without `lost`, and the older copies the fix kept are removed at the next start

- **Commit:** 1e84ce12.
- **Where:**
  - `web/account.js:228-231`: `createCloudSync` takes the sync file's state only when `kept.account === account`. For
    any other account it starts from `{ account, saves: {} }`, with no `lost`.
  - `keep()` (`web/account.js:270`) writes that state over `.cloud-sync.json`. The first sync of an account always
    calls it (`:553`).
  - `syncedNames(FS)` and `keeps()` then know nothing of the first account's lost names. So
    `removeOrphanCopies(FS, { inCloud })` (`web/loader.js:2010-2011`) takes their copies for the copies of a deleted
    save, and removes them.
- **What goes wrong:** the saves and their older copies belong to the browser's user folder, not to an account, but
  `lost` belongs to the account in the sync file. The fix protects exactly the copies that are the last of a save: the
  save is in neither place. Yet any sign-in of another account with Cloud Saves on this browser drops that protection,
  and the next start removes those copies. Signing back in to the first account does not bring `lost` back.
- **Failure scenario:**
  1. Account A has Cloud Saves. Its cloud files are dropped (say, the membership bug of e21f089a), and `Juventus.sav`
     is not in this browser, but `Juventus.1.sav` and `Juventus.2.sav` are (Save backups on). A's sync records
     `lost: { "Juventus.sav": … }`, and the copies stay. This is what the branch's test checks.
  2. The player, or someone else on the same browser, signs in with account B, which has Cloud Saves. B's first sync
     writes `{ account: B, saves: {…} }` over the file.
  3. Next start: `cloud.keeps("Juventus.sav")` is false and `syncedNames` lacks it, so both copies are removed
     ("removed 2 older copies of saves that are gone"). The only remaining data of that save is gone.
- **Severity:** P3. It needs a second account with Cloud Saves on the same browser. But the data it loses is exactly
  the data this fix sets out to keep, and it can't be recovered.
- **Suggested fix:** keep the lost names apart from the account's state, because they belong to the browser's files.
  For example, carry `lost` over in `createCloudSync` when the account differs (`state.lost = kept.lost`), or keep a
  separate `lost` beside it in the file that every account's `keep()` keeps. `forgetLost` already removes a name once
  no copy of it is left, so the set stays small.
- **Suggested test:** in `cloudsync.test.js`, a sync file of account A with `lost: { X }`. Then `createCloudSync` for
  account B, one sync with a change (so `keep()` writes). Then `syncedNames(FS)` and `keeps('X')` still give X, and
  `removeOrphanCopies` keeps X's copies.

### Fix agent answer

Fixed in 055f285e. The test first (`cloudsync.test.js`, "another account signs in on this browser…"): a sync file of account A with `lost: { Lost.sav }` and a held record `Held.sav`, older copies of both in backups/ plus one of a save the sync never knew; account B's first sync (one download, so `keep()` writes); then `syncedNames` and `keeps` still give the names and `removeOrphanCopies` keeps their copies. It failed (the file was written without them), and passes now.

The fix is in `createCloudSync`: when the file belongs to another account, its `lost` names and the names it held in the cloud (a record with an etag, not removed) are carried into the new state's `lost`. The held names go in too, not only `lost`, because they have the same flaw: switching accounts also dropped the protection of a save that account A's cloud still held and that is not in this browser. They leave the set as before: the save is here again, the player's own removal, or no copy left (`forgetLost`). The set stays small (at most the first account's cloud saves, about 30, plus its lost names, which `forgetLost` prunes at each start with a sync).

R19 (no sync, copies stay): agreed, the safe direction. R20 (case): agreed, harmless. Checks: npm test 713 pass, 0 fail; cloud-check 0 fails on this head.

### Reviewer verdict (2026-12-13 08:11 UTC): Fixed

Checked 055f285e, `web/account.js:229-239`. When the sync file belongs to another account, the new state's `lost` gets
the old file's `lost` names, plus every name the old account's cloud held (`heldInCloud`). The next `keep()` writes
them into the file, so `syncedNames`, `keeps` and `removeOrphanCopies` keep those copies.

`state.lost` is read only for keeping copies:
- `syncedNames` (:58);
- `keeps` (:638);
- `forgetLost` (:639-645);
- the remove (:653);
- the plan's own add and clear (:519-520).

Carrying the held names in changes nothing the sync uploads or downloads. A chain of switches (A, then B, then C) keeps
the names, because B's file now carries them. The set stays bounded: `forgetLost` drops a name once no copy of it is
left.

Tests:
- `npm test` on 055f285e: 719 tests, 713 pass, 0 fail.
- Fail-first: `test/cloudsync.test.js` with 1e84ce12's `account.js` fails exactly the new test ("another account
  signs in on this browser…"): 7 pass, 1 fail. It passes on the head.
- CI run 49082635938 on 055f285e: success.

What can a player no longer see or do? Nothing. After an account switch, more older copies stay in Saved games, and
the player can delete them there.

## The orchestrator's questions

- **Every path where older copies are still deleted:**
  - `removeOrphanCopies` with Save backups off (`all`): every copy goes, lost or not. That is unchanged, and it is the
    browser's default (`backupsOffOnce`), so the fix protects players who turned Save backups on.
  - Saved games, Delete of a save: its copies go with it (`web/saves.js:651-662`), which is the player's own choice.
  - A save in progress (`temp_save_file.sav`) skips the sweep.
  - C121: an account switch.
- **A save the sync never knew:** it is not in `saves` or `lost`, so it is treated as on main: its copies go once the
  save is gone. Nothing new is wrongly lost. Things wrongly kept:
  - On an account with no Cloud Saves (no sync, so no `forgetLost` and no pruning of `saves`), the copies of a save
    that was in the cloud once and is later deleted in the game itself, not in Saved games, now stay indefinitely. On
    main they went at the next start. That is the safe direction, at the cost of storage. Remark R19.
- **Switching accounts:** C121. In the other direction, an account without Cloud Saves reads the previous account's
  file through `syncedNames` and keeps that account's copies. That is the safe direction.
- **The size of the set:** a name enters `lost` only from `plan.forget`, for a save the cloud held. It leaves when the
  save is here again, when the player removes it in the cloud (`remove`), or when no copy is left (`forgetLost`, at
  each start with a sync). That is at most the cloud's saves, about 30 names.
- **What can a player no longer see or do?** Nothing is removed. More older copies stay in Saved games, where the
  player can delete them.
- **R20 (remark):** `lost` keys and `local.has(n)` (`web/account.js:513`) compare names with case. A save back here
  under another case (`juventus.sav`) leaves its lost name until `forgetLost` finds no copy. That is harmless, because
  only copies are kept.

## Evidence

- On 1e84ce12: `npm test`: 718 tests, 712 pass, 0 fail.
- Fail-first: `test/cloudsync.test.js` with main's `account.js` fails the 3 new tests.
- CI run 49080359151 on 1e84ce12: 5 jobs success. "cloud and draw" failed once in cloud-check: "the next sync sends
  this device's version over the cloud's, which is kept already: no '(other device) (2)': Cut 2001-09-01.sav". This
  is not a path the branch touches (no `lost` and no copies in it). Locally, cloud-check on 1e84ce12 passed three
  runs in a row (all ok). I take it as a flake: a rerun of that job should be green.
