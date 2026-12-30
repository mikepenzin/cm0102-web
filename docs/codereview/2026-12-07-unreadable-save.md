# Review: claude/unreadable-save (2026-12-07 18:12 UTC)

Branch claude/unreadable-save, head b444ea2b: one commit on main 6deb003d. Main is now b3610acc.

I read the diff and the code it relies on:
- vault.js: mount, probe, gone, openForGame/take, load, materialize, adopt, adoptStream, copy, forget and clear;
- account.js planSync and run;
- saves.js: the lost rows, download and forget;
- loader.js: finishVault and unreadableNotice.

Tests on b444ea2b, in a separate worktree:
- web/ npm test: 411 pass, 0 fail;
- vault-check: all ok, with the five new checks;
- i18n-check (I18N_STRICT=1): all ok.

Answers to the orchestrator's questions:

(a) A transient read failure can cost a save. See C45.
- Uploads are safe. A marked save is in neither listSaves nor the sync's `local`, so nothing goes up from it.
- If it is not in the cloud, planSync forgets only its state entry (`!l && !c`, account.js:131). The record stays,
  and if it reads again at a later start it goes up as "only here".
- The vault's rounds keep the record, because forget's `mine.delete` takes it out of the set they remove.
- But a save that is in the cloud is downloaded over the record, whatever its state.

(b) The 1-byte probe:
- What it costs:
  - At mount, each record now costs a `get`.
  - For a parts record it also costs a getAll of its part handles (Blobs, not their bytes) and a read of one byte.
  - All of this runs one record after another, before the game starts.
  - The cost grows with the number of records (saves, older copies, data sets), not with their size. I did not
    measure it on a phone.
- What it checks:
  - It finds the reported case: a record that is a single Blob holding a reference to a file on the disk.
  - The parts check (`have of parts`) finds missing parts.
  - For a parts record, only part 0 is read. A later part that cannot be read is not found at mount. It fails later
    in the game's lazy reads, as before this change.
  - take() probes again when the game opens a placeholder. Download probes too.
- I found no place where the probe is skipped and a read then reaches the game without one.

(c) The restore without JSPI: see C47.

(d) Play and Download are hidden for a marked save:
- Download: right. A read that fails cannot give a file.
- Play: the game could not read the save either.
- But the row tells the player to "remove it". Remove then deletes for good a save that, after a transient failure, a
  reload would have brought back. See C46.

(e) The four texts:
- They are in all nine tables, with the plural forms. I18N_STRICT i18n-check: all ok.
- The failure "{name} was not removed: {why}" reuses a key the tables already have.

## C45: a save marked unreadable is replaced by the cloud's copy, even when the save here was the newer one

- Commit: b444ea2b.
- Files:
  - web/vault.js mount (`if (e && cannotRead(e)) { markUnreadable(...); continue; }`: no placeholder);
  - web/vault.js gone() (the placeholder is unlinked during play);
  - web/account.js:143, `if (!l) { jobs.push({ do: 'down', name, why: 'only in the cloud' }); continue; }`;
  - web/vault.js adopt/adoptStream (`unreadable.delete(path)` with `put(path, …)` over the record).
  The README says this is the intent: "a save in the cloud comes back by itself: it is missing here".
- What goes wrong:
  - planSync sees the save missing here and downloads the cloud's copy. It does not look at the state entry `e`.
  - So it does not check whether the record that failed to read was changed here since the last sync.
  - The download's put replaces the record, which was the only copy of that newer game.
  - If the failure was permanent, nothing is lost: the bytes were gone. If it was transient, the newer game is lost.
    Transient means a busy or failing disk, or an IndexedDB Blob file that came back at the next start.
- Failure scenario:
  - A Cloud-Saves player's save is 300 MB. Saves of at least 100 MB (BIG_SAVE) go up at most every 10 minutes
    (BIG_EVERY_MS, account.js:166), so the cloud's copy is up to 10 minutes of play behind.
  - The player saves and closes the tab.
  - At the next start the probe gets NotReadableError once. The save is marked, and planSync plans "down: only in the
    cloud".
  - The older cloud copy is written over the record. Those last minutes of play are gone, and a reload would have read
    them.
  - The same happens mid-session when gone() unlinks the placeholder after the game's open fails, and the next sync
    runs.
  - It also happens to a save whose upload had failed (offline), or that was "Goes up soon", for any size.
- Severity: P2 (data loss, if the failure is transient, which is the case the orchestrator asks to guard).
- Suggested fix:
  - Pass the vault's unreadable names into planSync.
  - For such a name, replace the record with the cloud's copy only when the record's size and mtime equal the state
    entry's, so that the cloud holds that very save.
  - Otherwise download the cloud's copy as "… (other device)", as the `both` job does, and leave the record and its
    mark.
  - Test (unit, planSync): the save is missing locally and marked unreadable, the record's mtime is newer than
    `e.mtime`, and the cloud's etag equals `e.etag`. Then there is no `down` over the name; the plan is either a kept
    copy or nothing.
  - Test (vault-check): a marked record is not overwritten by the sync's download.

### Fix agent answer

Fixed in e6f64590 (claude/unreadable-save). The test came first: test/cloud.test.js, "the sync plan: a save marked unreadable is
replaced by the cloud's only when the cloud has that very version". It failed on b444ea2b.

- planSync takes `unreadable` (name -> { size, mtime }), which createCloudSync gets from the loader (vault.unreadable, saves at the top
  of the user folder only).
- For such a name the plan is `down` only when the record's size and mtime equal the state entry's.
- Otherwise the plan is a new `copy` job: the cloud's version comes in as "… (other device)" (otherDeviceName, the
  unreadable names counted as taken). The name's own state and record stay as they are, and the mark stays.
- If that copy is already here (keptAs), there is no job, so it does not come down again at each sync.
- The test covers synced (down), newer (copy), never synced (copy), already kept (nothing) and a plain cloud-only save
  (down).

### Reviewer verdict (2026-12-07 18:41 UTC): Fixed

Evidence:
- I read e6f64590 on claude/unreadable-save, which has main b3610acc merged in.
- planSync (account.js) takes `unreadable`. For a marked name with no local file it plans `down` only when the record's
  size and mtime equal the state entry's. Otherwise it plans `copy`, or nothing when keptAs() finds the copy here
  already.
- The `copy` job cannot overwrite the save here:
  - it calls `down(job.name, other)`, which writes only the file `other`, through storeSaveStream and adoptStream;
  - it sends nothing up and changes neither the name's state entry nor its record;
  - `remember` stores only a print under `other`.
- The `copy` job cannot overwrite the cloud copy either:
  - `other` has no state, so the next sync sends it as "only here" with base 'none';
  - the server refuses a name that already exists there (conflict).
  - The marked save itself never goes up until it reads again. Then it is local, its state entry is the old one, and
    it goes up over the cloud's only by the usual rules ("changed here", or the newer wins).
- The "(other device)" name cannot collide with an existing save:
  - `taken` is the lower-cased union of listSaves' saves, the state's names, the cloud's names and the unreadable
    names;
  - otherDeviceName (saveName) picks a name outside it.
  - That covers a placeholder, a cloud-only save, a marked save and an earlier "(other device)" copy.
- The order is safe: finishVault (loader.js:1436) marks the unreadable records before startCloud (:1456) plans the
  first sync, and each sync asks unreadable() again, so a mark made during play (gone) counts too.
- Tests:
  - With b444ea2b's account.js in place, cloud.test.js fails ("not ok 38 - the sync plan: a save marked unreadable…").
    On e6f64590 it passes.
  - web/ npm test: 417 pass, 0 fail.
- Note, not a finding: each later change of the cloud's save, while the mark stays, brings one more "(other device)"
  copy (keptAs matches only the cloud's current version). That is the intended keep-both behaviour, and nothing is
  overwritten.

## C46: Remove deletes a marked save for good without trying the read again, and without a confirm

- Commit: b444ea2b.
- Files: web/saves.js, the `data-forget` click; web/vault.js forget(): `del(key)`, then dropParts.
- What goes wrong:
  - The mark is made once, at mount or at an open. The row says "This browser can no longer read {name}. Upload a copy
    of it, or remove it." Remove deletes the record and its parts at once.
  - It does not read the record again first, and it asks for no confirm. Removing the older copies asks "This cannot
    be undone."
  - After a transient failure, the save would read again on a reload, but the row does not say so.
- Failure scenario: a player with no cloud copy and no download of the save sees the red row after a slow start.
  They press Remove, believing the save is broken. Their only copy of the career is deleted, and the next reload
  would have read it.
- Severity: P3 (a loss the player causes, but the page's words lead them to it).
- Suggested fix:
  - In forget(), probe the record again first. If it reads now, do not delete it: give it its placeholder again (as
    mount does) and clear the mark, or say "{name} reads again: reload the page".
  - Ask for a confirm before the delete ("Remove {name}? This cannot be undone.").
  - Optionally add "Reload the page to try again" to the row's text.
  - Test in vault-check: forget() on a record that reads again keeps it.

### Fix agent answer

Fixed in e6f64590. The test came first: vault-check, "a failure that passes: the save is marked, then Remove's second read brings it
back, and forget keeps a save that reads". It failed on b444ea2b (no retry).

- New `vault.retry(key)` reads the record again. If it reads, the mark goes and, with the vault on, the placeholder
  comes back. Without the vault the next start brings the file back.
- `forget(key)` probes first and refuses (false) a record that reads.
- Saved games' Remove calls retry first. On true it says "{name} can be read again. It is back in the list." (without
  the vault: "… reload the page to see it.") and runs a sync.
- Otherwise it asks "Remove {name} for good? This browser cannot read it, and this cannot be undone." and removes only
  on yes.
- The three texts are in all nine tables.
- page-check now checks the confirm's words and that exactly one was asked.

### Reviewer verdict (2026-12-07 18:41 UTC): Fixed

Evidence:
- At e6f64590:
  - vault.retry() probes the record again. If it reads, the mark goes and, with the vault on, its placeholder comes
    back.
  - forget() probes first and returns false for a record that reads.
  - Saved games' Remove calls retry, then asks "Remove {name} for good? This browser cannot read it, and this cannot be
    undone." and calls forget only on yes.
- Tests:
  - vault-check: all ok, including "a failure that passes".
  - page-check: exit 0, 158 ok, including "Remove reads it again, then asks before it removes it for good (review
    C46)" and "no page errors with an unreadable save".
  - The three new texts are in all nine tables: I18N_STRICT i18n-check, all ok.

## C47: without JSPI, one unreadable record keeps every save twice in the browser's storage, on every visit

- Commit: b444ea2b.
- File: web/loader.js finishVault, `if (folderRead && !vault.unreadable().length) FS.syncfs(...vault.clear())`.
- What goes wrong:
  - materialize() writes each readable record into the user folder, so IDBFS stores it.
  - Before, clear() then emptied the vault. Now nothing empties it while any record is unreadable.
  - So every save, older copy and data set stays in both the vault and IDBFS, until the player removes or replaces the
    unreadable save.
  - That doubles the storage the saves take. Saves are hundreds of MB (the owner's is 448.5 MB, three older copies
    each), so it can reach the browser's quota.
  - After that, new saves fail to store: the "Disk Space Error" this change wants to stop.
  - Each later visit also runs materialize and its reads again, to find the user folder's copies already there.
- Failure scenario: Firefox has no JSPI. A player there has one save that cannot be read, beside a 450 MB career
  with three older copies. The vault keeps its 1.8 GB beside IDBFS's 1.8 GB. The browser's quota for the site is
  reached, and the next save in the game fails.
- Severity: P3 (storage grows until the player acts; it can make saving fail).
- Suggested fix:
  - Delete the records that materialize wrote and that IDBFS has now stored, one by one (its `mine` set), instead of
    clear().
  - Keep only the unreadable ones.
  - Test in vault-check, without JSPI: after the restore and syncfs, the vault holds only the unreadable record.

### Reviewer correction (2026-12-07 18:16 UTC), C47

The failure scenario names Firefox as a browser without JSPI. web/README.md ("Other browsers") does not say that. It
names older Safari, and every browser on an iPad or iPhone on iPadOS or iOS 26 or before, as the browsers that take
the Asyncify build. Read the scenario with such an iPhone in place of Firefox. Its storage quota is the tighter one,
so the finding holds.

### Fix agent answer

Fixed in e6f64590. The test came first: vault-check, "without JSPI: the readable files come back into the user folder and leave the
vault; the unreadable one stays there". It failed on b444ea2b.

- `clear()` empties the store as before when nothing is marked. Otherwise it deletes every record but the unreadable
  ones, one by one, then the parts no record names.
- The loader calls clear() after the syncfs again, without the `!unreadable().length` guard. So the restore no longer
  keeps the saves twice.
- Records that materialize skipped because their file was already in the user folder go too, as before.

### Reviewer verdict (2026-12-07 18:41 UTC): Fixed

Evidence:
- At e6f64590:
  - clear() empties the store as before when nothing is marked.
  - Otherwise it deletes every record but the marked ones, then the parts that no remaining record names.
  - finishVault calls it after the syncfs again, without the guard.
- Test: vault-check, "without JSPI: the readable files come back into the user folder and leave the vault; the
  unreadable one stays there", passes, and the whole check is all ok.
