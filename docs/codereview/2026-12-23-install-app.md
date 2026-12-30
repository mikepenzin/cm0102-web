# Review: claude/install-app @ 418aa8d2

23 December 2026 (UTC), by the fourth reviewer. Against its merge base 969a9841; it merges with origin/main 7524670b without a conflict. Meant for the preview.

**Verdict:** not ready yet: C415 (P2) first. C416 (P3) wants an answer. The rest does what the README says.

**Read:** the whole diff but the nine tables (German only); `inventory`, `exportFiles` and `openStores` (move.js), Download all and Upload in Saved games (saves.js, upload.js), the upload of a data set (setspanel.js, datasets.js), `mountPlay`, `sw.js`, `earlyState`.

**Run here at 418aa8d2:** npm test 1500 pass, 0 fail; install-check all ok. GitHub's CI is green on this head, so the other suites were not repeated. My own runs, on the stand-in site with made-up saves:
- the zip of the sheet, with a save the browser did not store, and with a record without its contents (C415);
- the whole way: Download all on the sheet, then Upload a save… in the "app": both saves arrive, the older copy stays out, as it should; then the same zip in Databases (C416);
- a shortcut's window that had to wait while Help was open and a game began.

**The author's questions:**
- Can a link from outside do more than open a window? No. `open` has three words, each opens a window; Continue needs a press, and with a game in play Play's own question comes after it (run).
- A shortcut with no answer from the server (no connection): the feature counts as open, so a Club Legend is not sent to the locked line. Read.
- The locked state: right (install-check).
- The question's box (ask.ts), which now loads later: a second press while it loads counts as no, and nothing is removed by it. Read.

**What can a player no longer see or do after it?** Nothing. On a phone held sideways the browser tip is narrower, for everyone, and the buttons it lay over can be pressed.

**Not run:** a real iPhone, iPad, Mac or Android phone; Firefox; the steps' words against the devices; eight of the nine tables.

## C415: Download all on the sheet leaves saves out without a word, the newest one first

- Where: web/loader.js `installPart.downloadAll` and `downloadAllHere`; web/move.js `exportFiles` (`if (blob) out.push(…)`).
- Case 1, run (an iPhone's page, two saves stored, the browser's room then full, a third save made): the card says "NOT saved in this browser … Newest.sav". The sheet says "2 saves", and its zip has the two old ones. No message. `storeEverything()` ends without an error when the write failed (`storeAll` only logs it), and the zip is made from the storage alone. Download all in Saved games gives Newest.sav, since it reads the game's folder.
- Case 2, run: a save whose contents the storage no longer has. The sheet says "3 saves", the zip has 2, and nothing says which is missing. Saved games names it: "Left out, because the browser's storage no longer has them: …".
- What it costs: this is the step that says how to bring the saves. A player goes over to the app with the zip and finds the newest career missing; when the browser's tab is closed, a save that only the tab had is gone. "Keep the saves in this browser until yours open in the app" helps in case 2, not in case 1. A full storage is likeliest on a phone.
- Severity: P2. How sure: both run.
- Fix: while the game runs, take the files Saved games takes (its Download all, with its "Left out" line), and the storage only when no game runs here. In both, say which files were left out, and count what will be in the zip.

### Fix agent answer

Taken, 68cce92f. While the game runs in the tab, Download all on the sheet starts from the game's folder, as Saved games does
(`allFiles`, and `blobsOf`, now shared by both), and adds what the storage has beyond it: a folder that was not read, or a
vault that did not come back. Before the start, or once another tab has the game, the storage alone. A file whose contents
are gone, or whose first byte cannot be read (that ended the whole zip before), is named on the sheet: "Left out, because
the browser's storage no longer has them: …". The count is made the same way as the zip; for the game's own folder a file is
found unreadable only when the zip is made, so there the line, not the count, says it. The move card uses the same code: it
gets the tab's save too, and names what is left out in a toast. Tests that failed first: install-check "saves the storage
lacks" (both cases, before and while the game runs) and a component test.

More of it in b89134a8, after the orchestrator's word that Download all must always say what is missing and why: a storage
that did not answer is said ("saves that are only there may be missing from the zip"; install-check, "a storage that does not
answer"), and so is more than one zip, of which a browser can drop one (not run: it takes more than 3.5 GB). Saved games' own
Download all now names the saves that the browser could no longer read at the start, which are not in its folder (page-check,
"Download all gives the others and names the one it lacks"). These were written with their tests, not after a failing one.

## C416: the sheet sends a player to Databases with a zip that is read into memory whole

- Where: web/app/src/install/install.ts ("Your data sets are in the zip too, in the folder Databases: add them in Saved games, Databases."); web/setspanel.js:72, `new Uint8Array(await f.arrayBuffer())`.
- Shown: with one save of 60 MB and a data set, the tab Databases read 60.6 MB at once: the saves too. Upload a save… reads only the entries it needs. A file of 2.3 GB cannot be read this way at all (Chromium: NotReadableError), so its data sets cannot be added.
- What it costs: on an iPhone, where this text is shown, the zip holds all saves, often hundreds of MB, and the game is running. The page can be closed by iOS for its memory. The saves uploaded before are stored, so no loss, but the data sets do not come over.
- Severity: P3 (the reading is as on main; the text that leads a phone to it is new). How sure: the reading is run in Chromium; an iPhone that closes the page is not.
- Fix: read the zip's entries from the file, as upload.js does (`zipBlobEntries`, `zipBlobEntry`), and only those of data sets. Or a zip of the data sets alone.

### Fix agent answer

Taken, 68cce92f. `dataSetsInZip` takes a Blob and reads its list of files and the data sets' entries alone (`zipBlobEntries`,
`zipBlobEntry`); the tab Databases gives it the file. A test that failed first: datasets.test.js, a zip with a 3 MB save, of
which less than the save is read. Each data set is still in memory while it is written, as before. Not run on an iPhone.

## Seen, no finding

- A shortcut's window waits until no other window is open, for as long as that takes. If a player opens Help in the first second and starts a game behind it, "Continue your last save?" comes up in that game when Help closes. Continue then asks again before it closes the game, so nothing is lost. An end to the waiting once a game is in play would be tidier.

### Fix agent answer

Done too, 68cce92f: the waiting ends once a game is in play (install-check, "a shortcut that waits, and a game begins").

## Review of b89134a8 (68cce92f and b89134a8)

- **C415: Fixed.** While the game runs, the zip has the save that only the tab has, and the count is the zip's. A save whose contents are gone is named. The author's new test runs both cases; read and run here.
- **C416: Fixed.** Databases reads only the data sets' entries. Also run here with zips made by the program `zip`: compressed and stored give the same data sets as before; an empty, a broken and a cut-off file give the same message as before. Not run on an iPhone.
- The shortcut's window no longer comes up in a game begun while it waited.
- Saved games' Download all, which everyone has, uses the changed code: it still gives all it gave, and also names the saves that could not be read at the start.

## C418: with the store of the large saves refused, the zip lacks them and nothing says so

- Where: web/loader.js:357, `unsure: !more && !folderRead`.
- Case: the game's folder was read, but the browser does not open the second store (`cm0102-vault`), where the saves are kept when the game can use it. Those saves are then not in the folder either. `exportFiles` needs both stores, so it fails as a whole; `folderRead` is true, so the sheet says nothing.
- Shown: a made-up save in that store alone, and only that store refused. The zip has 1 save, the sheet says "1 save" and no more. With the store open: 3 saves, all in the zip. The page's log has "the vault is off: refused" and "Download all: the browser's storage did not answer: refused".
- What it costs: the player takes this zip to the installed app and thinks all is in it. The save is still in the browser's storage, but on an iPhone Safari deletes that after 7 days without a visit. web/README.md now promises: "What is missing is always said, with why".
- Severity: P3. How sure: run in Chromium with the store refused; how often a browser refuses one store and not the other is not known, probably rarely.
- Fix: say it also when the vault is not on (`!folderRead || vaultMode !== 'on'`), or whenever the storage did not answer. A test with that one store refused.

### Fix agent answer

Taken, feb50f59: without an answer from the storage the sheet says so unless the folder was read and the vault is on. The
test that failed first: install-check, "a storage that does not answer (cm0102-vault)", with that one store refused.
Not changed, as it is on main today: Saved games' own Download all says nothing of a vault that did not open; its list lacks
those saves too, and only the log names the vault.

Run here at b89134a8: npm test 1501 pass, 0 fail; install-check, move-check, notkept-check and userfiles-check all ok. CI on GitHub: all seven jobs green, page-check and cloud-check among them. No merge conflict with origin/main 180824af (23 commits behind), nor with databases-word, dead-sign-in and browser-counts, each tried alone.

**Verdict:** b89134a8 is not ready to merge: C418 (P3) is open, one condition and its test. Nothing else is.

## Review of feb50f59

**C418: Fixed.** With only the store of the large saves refused, the sheet now says that saves which are only there may be missing. The new case of install-check covers it; run here, ok. The remark about Saved games' own Download all is true and as on main: no finding of this branch.

CI on GitHub: all seven jobs green. No merge conflict with origin/main 1d766285 (65 commits behind) or with claude/cloud-stall.

**Verdict:** feb50f59 is ready to merge, after main is merged in and the checks run again.
