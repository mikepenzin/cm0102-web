# claude/download-all-vault 5e8c0e6a: Download all says when the saves' store did not open

Reviewed 23 December 2026, 5e8c0e6a against origin/main (it merges with main 7e9a07d1 without a conflict).

**Verdict: ready to merge. No finding.**

## What it does

Saved games' Download all took what is in the game's folder. When the store of the saves (the vault) did not open at the
start, or its files did not come back, those saves were not in the folder and the zip lacked them without a word. It now
says that saves may be missing. The install sheet's Download all uses the same condition (`folderWhole`, web/loader.js).

## What was read

- `vaultAway` is set in the two places where the vault's files stay behind: the open that fails (`prepareVault`) and the
  restore that fails (`finishVault`). A vault that opens and then fails at the mount goes to the restore, and is whole only
  if that works. A single save that cannot be read is still named, as before (`unreadableSaves`).
- The install sheet asked for `vaultMode === 'on'` before; an engine without the vault that got every file back is now
  whole there too. That is right: the files are in the folder.
- What can a player no longer see or do: nothing. The zip has the same files; only a line is added.

## What was run

On 5e8c0e6a merged with origin/main 7e9a07d1:

- `npm test` 1574 pass, 0 fail; notkept-check, install-check and move-check all ok. CI on 5e8c0e6a is green.
- The new check with main's loader.js and saves.js: it fails on "the saves' store did not open", as it should.
- An edge of my own, which the check does not have: the store opens but the restore fails (the stand-in folder without
  nodes). Download all gives the zip and says that saves may be missing.
