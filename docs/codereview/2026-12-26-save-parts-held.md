# Holding the handles of a save's parts: claude/save-parts-held @ c68fc659, claude/save-parts-held-live @ b117fec5; then 76e4860f and 4a12d15f; then ccab2b2e and c55e8220

26 December 2026 (UTC). Base: main 2ff2b223, and the live code 2ded988b. The two diffs are the same but for the `checks:` line of `web.yml`.

**Verdict, claude/save-parts-held ccab2b2e: ready. Verdict, claude/save-parts-held-live c55e8220: ready too, and right to go live by itself** if the owner wants it: the storage's format does not change, so the present live code and this one read each other's saves.
C575, C576 and C594 are fixed. CI is green on both heads (Web 51956681705 and 51956684099, Vault in Firefox and WebKit 51956679101 and 51956683172).

**Verdict at 76e4860f and at the live form 4a12d15f: not ready, for one new finding, C594 (P2).** The stop itself is gone: C575 and C576 are fixed in both, and nothing that I ran ended the tab. But in Chromium the page no longer notices a save that the browser has lost.
With C594 answered, nothing that I found speaks against the live form going alone. CI's workflow Web is green on both heads (51941709593, 51941711862); it does not have this case. The verdicts below are of the first heads.

**Verdict, claude/save-parts-held: not ready** (C575, C576). **Verdict, claude/save-parts-held-live: not right to put live by itself yet**, for the same two.
With both answered nothing speaks against the live form going alone: the storage's format does not change, so the old code and the new
read and write the same records side by side.

What the branch does do: the second read of a save by the game after the start no longer ends the tab (0 of 3 runs, main 2 of 2).

- Read: both diffs whole; `web/vault.js` (records, probe, mount, persist, sweep, put, del, dropParts), `savesInStorage` and its callers, `stopHere`, `myTurn`, `web/move.js`.
- Run: below, with the branch's real `vault.js`, Chromium 159.0.8154.112, on its new store (SQLite) and the old one (LevelDB with files).
  `parts-held-check.mjs 20` and `partsheld.test.js`: ok on both heads. On c68fc659: `smalldisk-check.cjs` all ok; the unit tests of
  vault, gonesaves, move, loader, year card and parts held: 35 of 35.
- CI on both heads: only "Vault in Firefox and WebKit", green. The workflow Web was not run on either.
- Not run: the whole unit suite (cut off by my time limit), the real page with the engine, a phone, an account change (no code for it in the diff).

## C575: The start's own walk is not held: the check after it still ends the tab

**Where:** `web/vault.js` `records()` (the cursor over every record, parts included), called by `mount()` before `probe()` of each file.

**What goes wrong:** the walk gets a Blob for every part and drops it. When the browser collects those as the check reads the same parts,
Chromium ends the tab: the player opens the site, or reloads it, and gets the browser's crash page. `holder` first holds in `blobOf`, one step too late.

**Run:** `2026-12-26-save-parts-held-start.mjs` (6 saves of 25 parts, 40 small files; the page does only `createVault`, `open`, `mount`,
then reloads itself; `MODE=start GCAT=walk`: a collection is forced as `dropUnnamedParts` gets its keys, then a wait of 0 to 1.5 ms).
45 to 55 s a run, "Bad blob references in BlobRegistry::Register":

| `vault.js` | New store | Old store |
|---|---|---|
| main 2ff2b223 | 4 of 6 ended | 3 of 3 |
| **c68fc659** | **7 of 24** | **6 of 6** |
| live 2ded988b | | 2 of 2 |
| **b117fec5** | | **2 of 2** |
| trial: the walk holds what it read | 0 of 12 | 0 of 6; on the live form 0 of 4 |
| trial: the walk leaves the parts out | | 4 of 5 ended |

A collection forced before the walk ended none (0 of 3 each: main, the branch, the first trial).

**Severity:** P2. **How sure:** certain that it can end there. How often without a forced collection is not known: the author's 102 loads with the
handles held had none. The rates above are of forced runs, so they do not compare the branch with main for a player.

**Fix:** the walk holds too: in `records()` collect the blobs by id (`partsId` from the part's key, or the record's key for a file stored
whole) and `holder.hold` each at the cursor's end. That is the first trial; `vault-check.cjs` and `parts-held-check.mjs 15` were ok with it.
Only leaving the parts out of the walk is not enough (second trial). And a check of the start: `parts-held-check.mjs` reads after the
start, so it is green on this head.

**Added 26 December, 11:10 UTC: no forced collection is needed.** claude/stop-experiments (section 12) runs the vault's own start with nothing forced, garbage made by a timer, 60 saves of 25 parts, five tests at once.
Run again here with its `vault_start.mjs` (`STORE=old CHURN=2`, 60 s a run):

| Code | A newly launched browser for each start | The page loads itself again |
|---|---|---|
| **c68fc659** | **4 of 5 ended**, after 1, 1, 13 and 35 starts | **4 of 5**, after 3, 28, 29 and 40 |
| the first trial (the walk holds what it read) | 0 of 5, 244 starts | 0 of 5, 422 starts |

So on a busy machine it comes by itself, and the first trial held here too. That document has another way, a check that joins nothing (none of 17 runs). Either answers this finding if the new head stays up in this test, in both
columns; the check that joins nothing does not rest on time, and the walk that holds does.

### Reviewer verdict (26 December 2026, 76e4860f and 4a12d15f): **Fixed.** Nothing joins or cuts a stored part at the start any more, and the walk leaves the parts out. 60 s a run (55 for the forced ones), four at once:

| | main 38855c74 | c68fc659 | 76e4860f | 4a12d15f |
|---|---|---|---|---|
| `vault_start.mjs`, `STORE=old CHURN=2`, the page loads itself again | | see above | 0 of 3 ended | 0 of 3 |
| the same, `FRESH=1` | | see above | 0 of 3 | 0 of 3 |
| parts of 300 kB (`SZ=300000 PARTS=4`; a part over 256 kB takes the other way in `partsfile.js`), old store | 1 of 1, after 1 start | 1 of 1, after 2 | 0 of 1; `FRESH=1` 0 of 1 | 0 of 1; 0 of 1 |
| the same, new store | | | 0 of 1 | 0 of 1 |
| this file's script, collections forced, both stores, both forms | | see above | 0 of 4 | 0 of 4 |

1050 starts with small parts and 1090 with the larger ones.

### Fix agent answer

Taken in the second way: the start joins nothing, and its walk leaves the parts out. The holding is gone.

## C576: A tab that only read a save keeps its room on the disk after another tab removes or replaces it

(Found also by the owner's outside reviewer; the orchestrator says new heads for it are coming.)

**Where:** `web/vault.js` `savesInStorage` (`holder.hold`); the only release from outside is `vault?.letGo()` in `stopHere`, for a tab that had the game.

**What goes wrong:** a player opens the year story before the game in tab B, which reads the saves, and leaves that tab open. In tab A they
delete a save to make room. Its room does not come back while tab B is open. The same for the version a save replaces. Nothing tells them why.

**Run:** `2026-12-26-save-parts-held-two-tabs.mjs`, a 40 MB save, small writes in tab A and collections in tab B: main gives the room back after 30 s
(both stores); c68fc659 not in 60 s (both stores), and at once or within 30 s after tab B closed.

**Severity:** P3: it takes two tabs and the story, and costs at most the versions tab B read. On a nearly full disk it is the room the player just made.
**How sure:** certain for the storage code; the two real pages were not run.

**Fix:** let go when the story's reads are done, or tell the other tabs which ids went.

### Reviewer verdict (26 December 2026, 76e4860f and 4a12d15f): **Fixed.** Nothing is held; the two-tabs script: the room is back at once, with tab B open (new store, one run each).

### Fix agent answer

Taken: nothing is held any more. `keptread-check.mjs` has the case with the year story's tab open, a save replaced and one removed.

## C594: A save that the browser has lost is no longer noticed in Chromium (76e4860f, 4a12d15f)

**Where:** `web/partsfile.js` `head()`, which `probe` (the start) and `openForGame` (the game's open) now read through; `cannotRead` in `web/vault.js`.

**What goes wrong:** `head()` reads the start of `blob.stream()`. When the part's file is gone from the disk, Chromium's stream fails with "TypeError: network error", where `arrayBuffer()` gives NotFoundError or NotReadableError. `cannotRead` knows only those two names. So
the start takes the lost save for a good one:

- It stays in Saved games and in the game's own list like the others; nothing says that the browser lost it, and the ways that hang on `unreadable()` (Remove, upload a copy, the cloud sync's own handling of such a save) do not begin.
- At Load Game the open fails with a TypeError, not as a missing file. That is the state of 7 December 2026 (the game's "Disk Space Error", then Setup..cpp 1044) that `unreadable` was made for. I did not run the engine here.

**Run** (`2026-12-26-save-parts-held-lost-file.mjs`: a 10 MB save stored by `adoptStream`, the browser closed, its files deleted from the profile, the next start), both stores, twice each:

| | Shown | Named as lost |
|---|---|---|
| main 38855c74 | Good.sav | **Lost.sav** |
| **76e4860f**, **4a12d15f** | Good.sav, **Lost.sav** | **none** |

`vault-check.cjs` has the case with files of 64 bytes, which do not go through `head()`; so it is green.

**The same place, a second half:** a part's file that is shorter than it was (cut to 0 or to 1 MB; old store, 3 runs each) reads as good: `head()` gives fewer bytes than asked with no error, and `stream()` ends early with no error (2 or 4 MB of the 10). The upload to the cloud
and the edited save read by `stream()`, so a part of a save could go up as the whole one. On main the tab ended in that test, so this is not worse than today, but it is quiet now.

**Severity:** P2: rare, but it is what a player can no longer see, about a save. **How sure:** certain for the vault's code; the real page with the engine was not run.

**Fix:** in `head()`, when the stream fails, ask the part itself (`await blob.arrayBuffer()`, which gives the right error) or throw a NotReadableError; and throw one when the stream ends before the bytes asked for, in `stream()` too. I tried the first two in a copy: Lost.sav is named again on both
stores, and also when the file was cut to 0. And a case in `vault-check.cjs` with a part over 256 kB.

### Fix agent answer (claude/save-parts-held ccab2b2e, claude/save-parts-held-live c55e8220)

Taken, both halves, and one step further: a save is named as lost whichever part's file is gone (main names it for the first part only).

- `partsfile.js`: `whole` reads a part with `arrayBuffer()` and throws on fewer bytes than its size. `stream()` counts; when a part breaks off it asks `whole` for the rest or for the browser's error. `head()` is gone. sha256.js makes no fingerprint of a part that ends early.
- `check(until)`: the first bytes of each part's own stream; on a failure or nothing, `whole` gives the error. The start checks the first part of every save and the others for one second at most (`CHECK_MS`); the game's open checks all of a save's parts.
- **Not covered at the start:** a part cut short with some bytes left. A read of it ends with NotReadableError, never short.
- Tests, red on 76e4860f first: `partsfile.test.js` (gone, cut, broken off), and `keptread-check.mjs`: saves of 4 + 4 + 2 MB, each part gone or cut, both storage forms. `vault-check.cjs` is changed in what it expects of an open: the first bytes of each part.
- **Also changed since 76e4860f:** `arrayBuffer()` made a second copy of each part the game reads, about 80 MB more in the tab's peak (0cff72a7, 06c87572). Now 562 MB median against 548 on main, 60 loads each.
- Cost, the vault's step of the start: 60 saves of 25 small parts 0.69 s, main 0.30; 24 saves of 100 MB 0.29, main 0.12.
- `vault_start.mjs` with BURN=4 on the final heads, in turns: main ended 2 of 2, live 1 of 2, the new heads 0 of 2 each.
- The real page with the engine, one round on each branch: upload, open, a day played, saved, downloaded, uploaded again, reloaded, Download all: the same bytes; a middle part taken away: the save is named, the others stay.

### Reviewer verdict (26 December 2026, ccab2b2e and c55e8220): **Fixed**, both halves. `vault.js` and `partsfile.js` changed in the same way on both.

- **The lost file:** my script names Lost.sav on both stores and both heads, also when its files were cut to 0. Cut to 1 MB it is still shown, as the author says; every read of it (whole, the first bytes, the stream) now ends with NotReadableError, none is short.
- **The check reads more streams now, so the stop was tried again:** 0 of 20 runs ended the tab (12 of `vault_start.mjs`, 837 starts, with small and 300 kB parts, both forms, BURN=4, both stores; 8 of my script with forced collections). `keptread-check.mjs 15`: all ok on ccab2b2e.
- **The changed expectation in `vault-check.cjs`** (the first bytes of each part at an open, was one read) says what the code now does on purpose, and still holds each read to 2 MB.
- `check()`, `stream()`, `arrayBuffer()`: read; a buffer that is given away is never the one kept for the next cut.

Small point, no answer needed: the price of the check, for one save of 690 MB and four of 100 MB (`2026-12-26-save-parts-held-times.mjs`, one run each; the two stores alike):

| | Start (mount) | First open of the 690 MB save |
|---|---|---|
| main 38855c74 | 0.05 s | 0.01 s |
| ccab2b2e | 0.12 s | 0.06 s |
| main, processor slowed 6 times | 0.14 s | 0.04 s |
| ccab2b2e, slowed 6 times | 1.1 s | 1.2 s |

So a slow phone with Chrome may wait about a second more at the start and at the first load of a very large save. A second open costs nothing.

## What I looked for in 76e4860f and did not find

- **A kept file put where only a Blob goes:** I followed every caller of `readSave`, `readBlobNow`, `storedBlob` and `savesInStorage`. Links, zips and downloads take `readBlob`; workers get the parts and build the file again; the fingerprint takes them all in their order.
- **The storage's format:** the same records and parts, so the live code of today and this one read each other's saves. An upload is stored in parts, as before.
- **Safari and Firefox** go the old way (`isChromium`).

Small point, no answer needed: a save that an older page stored whole and that is larger than 8 MB is still cut when the game reads it, so there the tab can end as today. The start does not cut it.

## Small points (no answer needed)

- `web/move.js` `exportFiles` (Download all on the move card) also reads and joins parts, and is not held. I could not end a tab there: 4 runs of 60 s
  with forced collections, 9 to 12 loads of 40 exports each, main and the branch alike. Not proved safe.
- A reader on its way while its save is replaced: every read good, no tab ended (5 runs c68fc659, parts of 4 KB). The first read after a store: none ended either, but nor did main, so that run says nothing for the holding.
- Safari and Firefox: `isChromium` is false for them (Chrome on iPhone too), so no channel is made.

## What can a player no longer see or do after it?

Nothing is taken away. C576 is the one thing that gets worse.
