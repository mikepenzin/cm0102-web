# Review: claude/engine-switch, head ec274f95 (one commit on 4b9b7501)

Reviewed 2026-12-09 05:45 UTC. No findings, with two caveats for the owner's test.

- Defaults unchanged:
  - Without the option, `forcedEngine()` is null, and `pickEngine` returns exactly the old expression. `readsFromCache` reaches `chosen.forced` only for an Asyncify engine, and only an engine chosen by the switch carries `forced`.
  - JSPI browsers, Asyncify browsers and CM_ASYNCIFY_READS (webkit, all, memory) behave as before.
  - `pickEngine` has one caller (web/loader.js:2041).
  - `?engine=` with any word but asyncify is the normal choice and overrides a stored value.
  - With no Asyncify build offered, the switch does nothing and the log says so.
- localStorage `cm0102-engine`: only read (web/engine.js:15). Nothing in web/ writes it; it is set by hand only.
- Tests: npm test 541 pass, 0 fail (engineswitch.test.js 5 of 5); I18N_STRICT=1 i18n-check all ok.

## The vault round trip: can a save be lost or duplicated?

Lost: I found no path. A forced visit runs `prepareVault(hooked && !asyncify)`, which leaves the vault at 'restore'. That is the same path every Asyncify visit already takes:
- `materialize` (web/vault.js) writes each record into the user folder.
- `FS.syncfs(false)` stores the user folder in IndexedDB.
- `vault.clear()` runs only in that sync's success callback (web/loader.js:1324), keeps unreadable records, and runs only when `folderRead` is set.
- So a tab closed at any point (during materialize, during the sync, or before clear) leaves the vault's records in place. IDBFS writes its changes in one transaction, so it holds either nothing of them or all of them.
- At the next normal visit, `migrateFrom('/user')` moves each IDBFS file into the vault and deletes it from IDBFS. A save written during the forced visit is in IDBFS, so it goes in over the older record of the same name.
- A name in both places is never overwritten the wrong way. `materialize` skips a name the user folder already has (`if (lookup(r.key)) continue`). `migrateFrom` puts the user folder's copy, the one the forced visit played with, over the record.

Duplicated: no two copies of one name can exist, because both stores key by path. One edge brings a save back, the same as with `?vault=0` today:
- If the forced visit's first `syncfs` fails, `clear()` does not run, and the vault keeps every record.
- A save the player then deletes in that visit is gone from IDBFS but still in the vault, so it shows again at the next normal visit.
- It needs a failed sync, and it brings a save back rather than losing one.

Caveats for the test:
1. The memory of the restore. `materialize` reads every vault file (saves, older copies, data sets) whole into the page's memory at the start, and then into IDBFS. On an iPhone whose vault holds large saves, that alone can make iOS close the tab, before the Asyncify cache reads are tried. Read the log line "N files came back from the vault into the user folder". For a clean test of the engine, use a device or profile with a small vault. A stop report from such a visit may blame the engine for the restore.
2. Every forced visit after a normal one moves the whole vault twice: vault to memory to IDBFS, then IDBFS to the vault at the next normal visit. That costs time and storage writes for large saves, but loses nothing.
