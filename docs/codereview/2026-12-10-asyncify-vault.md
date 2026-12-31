# Review: claude/asyncify-vault @ 60aa601b (one commit on main d4e33770)

Reviewed 2026-12-10 14:19 UTC. Full review (saves). Page code only: engine.js `savesInVault`, `choicePromising`;
loader.js `prepareVault(savesInVault(…))` and the data set choice; vault.js (comments). `git merge-tree` against
origin/main 79acb875 gives a clean merge. No findings.

## What I checked, by the orchestrator's points

1. **Writes:**
   - The open hook (vault.js `instantiate`, `env.__syscall_openat`) is the same code for JSPI and Asyncify. Only the
     wrapper differs (`asyncifyImport`, vault.js:104-110).
   - An open to write (`opensWhole`: an access mode other than read-only, without O_TRUNC) waits for the whole save.
     The fd comes from `open()` in the promise. On the rewind, the import is called again, and
     `handleSleep(() => {})` gives back the kept answer, so `orig` runs once.
   - The FS.close wrap keeps a changed file in memory as a file of its own (`node.vault = undefined`), and the vault's
     round stores it. This is unchanged from JSPI.
   - Under Asyncify a wait has the 30 s `WAIT_LIMIT`. A save the browser takes longer to give fails its open (ENOENT)
     or read (EIO) with a log line, and is not lost.
   - vault-check: "opened to be written, the whole save comes in with its bytes" (9 MB + 77) and "the next visit
     (JSPI or Asyncify) finds every save, the written one with what the game wrote" are both ok.
2. **No page call into the sleeping engine can open a save:**
   - `canWait` is false while `A.currData` is set, which it is while the game is asleep. A placeholder that needs a
     wait then gets EIO at once, with a log line.
   - I read each page entry point in the C:
     - `rt_web_play` (play.c:82-108) only records the name and `stage = AT_START`; the game loop opens the save later.
     - `rt_web_type`/`rt_web_key`, `rt_web_option*`, `rt_web_attribute_scheme`, `rt_web_progress`, `rt_web_picture`,
       `rt_web_in_game`, `rt_web_save_loaded`, `rt_web_saving` and the heap marks open no file.
     - `rt_web_choose_data_set` (season_screen.c:1188) calls `folder_fault` (a name check), `dbfolders_path`
       (`host_stat`, `host_opendir`/`readdir` only, dbfolders.c:18-79 and :207-219) and `options_set`, which writes
       settings.txt. settings.txt is IDBFS's, not a vault file, so the hook passes it through.
   - So the choice never opens a vault file, and the plain call under Asyncify (`choicePromising`) is right.
   - The defect the author guarded was hidden before: `vault.active` was never true on an Asyncify engine until this
     change.
   - The editor, Season review, the year card and Saved games read saves through the vault on the page side
     (`readBlob`), not through the engine.
   - vault-check "a page call while the game sleeps cannot open a save: EIO at once, no wait, a log line" is ok.
3. **Speed:** vault-check "a load of 100 opens reads the right bytes with one wait for the Blob and one per piece" is ok:
   4 unwinds for a 9 MB save in 4 MB pieces.
4. **Migration:**
   - A hooked Asyncify engine now opens the vault `on` (prepareVault), as JSPI does, so `migrateFrom` moves IDBFS's saves
     into the vault.
   - An earlier forced-Asyncify visit left its saves in IDBFS (restore, then `vault.clear()`). Those now move back.
   - Unhooked engines (production's mxehdqhs, which has no `Module.Asyncify`; see the iphone-user-folder review) and
     `asyncifyReads=memory` (`lazy` false, so no `instantiateWasm` and `hooked` stays false) keep `restore`, as today.
   - vault-check: "the two saves IDBFS kept move into the vault …", "the user folder lists all three saves … none in
     memory" and "a save in both stores (a visit stopped mid-move) moves again and is listed once" are ok.
- **Checks at 60aa601b:** npm test 564 pass (savesvault.test.js); vault-check 53 ok, 0 FAIL, exit 0. I did not rerun
  page-check or i18n; the author reports 171 ok and 0/0.

## The limit of these checks

vault-check plays Asyncify with a stand-in object (vault-check.cjs:628-641): `handleSleep` with its states, `currData`
and a rewind. It follows Emscripten's contract: the rewinding call gets the value given to wake, and `currData` is
cleared on the rewind. But it is not the engine's own Asyncify. The game-file path already runs the same
`asyncifyImport` on the preview's hooked engine (mxhaetog). The orchestrator's planned runs on the preview with
`?engine=asyncify` and saves are the real proof: the vault line, load, save, reload, Saved games, Download, and the
breadcrumb-check with the Asyncify build. Add one more there: a save while the 30 s limit is near, which a large save on
an iPhone could reach.

## What can a player no longer see or do?

Nothing:
- On a hooked Asyncify engine, the saves are listed, loaded, saved, downloaded and edited as on JSPI. They are just
  not held in memory any more.
- Unhooked engines keep today's behaviour.
- The one thing that changes is how the data set choice is called, and it still works: a plain call, which opens no
  file.
