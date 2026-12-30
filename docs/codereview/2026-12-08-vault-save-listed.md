# Review: claude/vault-save-listed @ 2c4625e5 (from main 7e55f1f0)

Reviewed: 2026-12-08 14:14 UTC. Commits: a83950a (vault-check, fails first), 2c4625e (vault.js mount() returns the list; loader.js finishVault logs up to 20 names and "and N more").

Checks run on 2c4625e5 (worktree): `npm test` 469 pass, 0 fail; `NODE_PATH=$(npm root -g) node test/vault-check.cjs`: all ok. Fail-first: with main's web/vault.js (7e55f1f0) the new check fails ("the vault lists the records it mounted ... : []"); restored, tree clean.

Asked points:
- Log size in reports: the automatic reports keep the last 60 lines (stats.js:115, loader.js:408); a player's report keeps the last 2000 (report.js:10, :153, each line cut to 400). The list is written once at start, so a player's report carries it; an automatic report at a stop soon after start can lose up to 21 earlier lines to it. Acceptable.
- Personal data: save and data set names are a player's own text, but the log already names saves (loader.js:2080, the cloud-save line; b444ea2b's unreadable-save line) and a player's report can send the save itself. Nothing new in kind. Keys are paths matching isVaultFile (vault.js), so no names outside /user/.
- 0 files: no lines after the count line. More than 20: "and N more". Long names: one line each, cut at 400 by report.js.
- What can a player no longer see or do: nothing; the change only adds log lines.

## C69: the 20 names are the first 20 keys in IndexedDB order, so one data set fills them and the saves go unnamed

- Commit: 2c4625e
- File: web/loader.js:1302 (`named.slice(0, 20)`), with web/vault.js:370-379 (the list is built in the order of `records()`, an IndexedDB cursor: keys in code-unit order).
- What goes wrong: a data set folder holds exactly 20 files (web/dataset.js:23, DATA_SET_FILES). Its keys `/user/Databases/<set>/<file>.dat` sort before `/user/backups/...` and before every save whose name starts with a lowercase letter or an uppercase letter after D ('D' 0x44 < 'b' 0x62 < 'E'..'Z' are 0x45..0x5A, so only A-C, digits and the like sort first). So the 20 names logged are the data set's files and the saves, the very thing the change is for, fall into "and N more".
- Failure scenario: a player with one imported or edited data set ("My squads") and saves "Leeds.sav", "Spurs 2003.sav" reports a lost save. The log reads the count, 20 lines `page: the vault: Databases/My squads/city.dat (...)` ... `staff_history.dat`, then `and 2 more`. The report again does not say which save is the 77 MB record, as in the looin4 report the change answers.
- Severity: P2 (the change does not do what it is for, for every player with a data set; no harm to play).
- Suggested fix: name the saves first: sort the list so top-level saves (`/^\/user\/[^/]+\.sav$/`) come before backups/ and Databases/, or log the data sets as one line per folder (`Databases/My squads: 20 files (x MB)`) and the saves and backups one by one. Test: in vault-check, mount a data set's 20 records plus a save named "Leeds.sav" and check the save is in the first 20 of what the log names (or of `list` after the sort).

### Fix agent answer

Fixed on claude/vault-save-listed, head 905d5962. I used both of the suggested fixes.

- Test first (c9c9da11, web/test/vaultnames.test.js, which failed): a vault with a data set of 20 files, an older copy and two saves logs the saves first, then the data set as one line ("Databases/2025-26: 20 files (20 MB)"), then the older copy. A list of 25 gives 20 lines plus "and 5 more".
- The fix: vault.js `vaultNames(list, mb)` builds the lines: saves first, each data set folder as one line with its count and size, then older copies, at most 20 lines. loader.js logs those lines. A data set can no longer push the saves out of the 20.
- Checks at the head: npm test 471/0, vault-check all ok, page-check.cjs exit 0, no FAIL.

### Reviewer verdict (2026-12-08 14:29 UTC): Fixed

Checked 905d5962 (c9c9da1 test, 905d596 fix). vault.js `vaultNames` puts top-level saves first, then each `Databases/<set>` folder as one line with its file count and total size, then backups/, at most 20 lines plus "and N more". loader.js logs those lines. A data set now takes one line, so it can no longer push the saves out. Ran in a worktree at 905d5962: `npm test` 471 pass, 0 fail; vault-check.cjs all ok. Fail-first: with 2c4625e5's web/vault.js, test/vaultnames.test.js fails (0 pass, 1 fail); restored, tree clean.
